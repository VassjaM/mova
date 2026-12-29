/**
 * Runs every migration and smoke_test_all_in_one.sql against a throwaway in-memory Postgres (PGlite): npm run sql-check
 * No connection to Supabase. Its roles, auth.uid() and default grants are imitated, so the smoke test in the SQL
 * Editor still has the last word. Also checks: the newest Wrapped migration keeps the old keys, the smoke test
 * leaves the data unchanged, and it passes with the window open and closed. Exit code 1 on any failure.
 */
import { PGlite } from '@electric-sql/pglite'
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto'
import fs from 'node:fs'
const R=new URL('../../supabase/',import.meta.url), rd=p=>fs.readFileSync(new URL(p,R),'utf8')
const files=fs.readdirSync(new URL('migrations/',R)).filter(f=>f.endsWith('.sql')).sort(), NEW=files.find(f=>f.includes('wrapped_cardio'))
const db=await PGlite.create({extensions:{pgcrypto}})
const q=async(s,p)=>(await db.query(s,p)).rows
console.log((await q('select version()'))[0].version.slice(0,40))
await db.exec(`create role anon; create role authenticated; create role service_role bypassrls; create role supabase_auth_admin;
create schema extensions; create schema auth; grant usage on schema auth, public, extensions to anon, authenticated, service_role, supabase_auth_admin;
create table auth.users(id uuid primary key, email text, raw_user_meta_data jsonb, created_at timestamptz default now());
create function auth.uid() returns uuid language sql stable as $$ select nullif(coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb->>'sub','')::uuid $$;
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb $$;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;`)
for(const f of files) if(f!==NEW){try{await db.exec(rd('migrations/'+f))}catch(e){console.log('MIGRATION',f,e.message);process.exit(1)}}
console.log('migrations before 1300 ok:',files.length-1)
const U=['a','b','c','d'].map((n,i)=>[n,`00000000-0000-4000-8000-00000000000${i+1}`])
for(const [n,id] of U){const [{code}]=await q('insert into public.invites(created_by) values(null) returning code')
 await q('insert into auth.users(id,email,raw_user_meta_data) values($1,$2,$3)',[id,n+'@x.test',JSON.stringify({username:'test_'+n,display_name:'T '+n,invite_code:code})])}
await db.exec(`update public.profiles set role='admin' where username='test_a'; update public.profiles set show_on_dashboard=false where username='test_c';`)
const [{m}]=await q(`select (date_trunc('week',now() at time zone 'UTC'))::date::text m`)
let k=0
const w=async(u,date,sets)=>{const id=`d0000000-0000-4000-8000-${String(++k).padStart(12,'0')}`
 await q('insert into public.workouts(id,user_id,workout_date,time_zone) values($1,$2,$3,$4)',[id,u,date,'UTC'])
 let p=0; for(const [slug,o] of sets) await q(`insert into public.workout_sets(workout_id,user_id,exercise_id,position,set_number,reps,weight_kg,duration_sec,distance_m,indoor,logged_at)
  select $1,$2,e.id,$3,1,$4,$5,$6,$7,case when e.indoor_option is not null then false end,now() from public.exercises e where e.slug=$8`,[id,u,p++,o.r??null,o.kg??null,o.s??null,o.m??null,slug])}
const [A,B,C,D]=U.map(x=>x[1])
for(const [i,u] of [A,B,C,D].entries()) for(let mo=1;mo<=11;mo++) await w(u,`2026-${String(mo).padStart(2,'0')}-1${i}`,[['bench-press',{r:5,kg:60+mo*2.5}],['push-up',{r:20}],...(u!==B&&mo%2?[['cycling',{s:3600,m:20000+mo*100}]]:[])])
await w(A,m,[['bench-press',{r:5,kg:100}]]); await w(B,m,[['bench-press',{r:5,kg:80}]]); await w(C,m,[['push-up',{r:10}]])
const as=async(u,s)=>{await db.exec(`begin; set local role authenticated; select set_config('request.jwt.claims','{"sub":"${u}","role":"authenticated"}',true);`);try{return (await q(s))[0].j}finally{await db.exec('rollback')}}
const snap=async()=>{const o={};for(const [n,u] of U){o[n]=await as(u,'select public.get_wrapped_stats(2026) j');o['crew_'+n]=await as(u,'select public.wrapped_crew_stats(2026) j')}return o}
const pre=await snap()
await db.exec(rd('migrations/'+NEW)); await db.exec(rd('migrations/'+NEW)); console.log('1300 ran twice')
const post=await snap(); let diff=0
for(const n in pre) for(const key in pre[n]??{}) if(JSON.stringify(pre[n][key])!==JSON.stringify(post[n][key])){diff++;console.log('DIFF',n,key,pre[n][key],post[n][key])}
console.log('old keys different:',diff,'| new crew:',JSON.stringify(post.crew_a))
console.log('new keys A:',JSON.stringify(Object.fromEntries(Object.entries(post.a).filter(([x])=>!(x in pre.a)))))
const tables=(await q(`select tablename t from pg_tables where schemaname='public' order by 1`)).map(r=>r.t)
const dump=async()=>{const o={};for(const t of tables)o[t]=(await q(`select md5(coalesce(string_agg(x::text,'|' order by x::text),'')) h, count(*)::int n from public."${t}" x`))[0];o.fn=(await q(`select md5(string_agg(pg_get_functiondef(p.oid),'|' order by p.oid)) h from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.prokind='f'`))[0];return JSON.stringify(o)}
let smoke=rd('snippets/smoke_test_all_in_one.sql')
for(const [x,y] of [['<ADMIN_UUID>',A],['<B_UUID>',B],['<C_UUID>',C],['<D_UUID>',D],['<MONDAY>',m]]) smoke=smoke.replaceAll(x,y)
let failed=diff>0
const run=async label=>{const before=await dump();let r;try{r=(await db.exec(smoke)).at(-1).rows}catch(e){console.log(label,'ERROR',e.message);failed=true;return}
 const f=r.filter(x=>x.result!=='PASS'),same=before===await dump();if(f.length||!same)failed=true;console.log(`\n${label}: ${r.length-f.length}/${r.length} PASS; data unchanged: ${same}; ${r.find(x=>x.test.startsWith('W0'))?.detail}`);for(const x of f)console.log(' FAIL',x.test,'|',x.detail)}
await run('OPEN')
for(const fn of ['get_wrapped_stats','wrapped_crew_stats']){const [{s}]=await q(`select pg_get_functiondef('public.${fn}(int)'::regprocedure) s`);await db.exec(s.replace('p_year < 2026','p_year < 2027'))}
await run('CLOSED (2026 refused)')
await db.close()
process.exit(failed?1:0)
