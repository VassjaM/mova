-- MOVA smoke tests phase 6 (crew), phase 7 (Wrapped), invites clear, phase 9 (cardio, CA1-CA13), phase 10 (favourites, FV1-FV7), spec 17 (exercise_progress, EP1-EP3), spec 18 (manage own exercises, ME1-ME12), spec 21 (cardio in Wrapped, WR1-WR8): ALL IN ONE.
-- Paste everything into the Supabase SQL Editor and press Run once. Result: one table with PASS / FAIL.
-- Nothing is changed: every check runs in its own sub-transaction that is always rolled back.
-- Fill in the 4 UUIDs and <MONDAY> in the declare block. The Wrapped checks need migration 20261229001300_wrapped_cardio.sql.
-- Window open (1 Dec - 31 Jan): the Wrapped checks call the deployed functions. Window closed: they call copies in pg_temp
-- with only the "wrapped_closed" raise removed (row W0 says which). The copies are dropped again, nothing is deployed.
-- The editor warns about destructive operations and RLS on the temp table: choose "Run without RLS".
-- Year literals (2025, 2026, 2027), '2026-01-01'..'2026-12-31' and yr assume the 2026 window: shift them by one per year.

create temp table if not exists smoke_result (nr serial, test text, result text, detail text);
truncate smoke_result;

-- Test helper (phase 9): a one-exercise, one-set workout for today (UTC); logged_at is added here.
create or replace function pg_temp.cw(p_id text, p_ex uuid, p_set jsonb) returns jsonb
language sql as $fn$
  select jsonb_build_object('id', p_id, 'workout_date', (now() at time zone 'UTC')::date, 'time_zone', 'UTC',
    'exercises', jsonb_build_array(jsonb_build_object('exercise_id', p_ex,
      'sets', jsonb_build_array(p_set || jsonb_build_object('logged_at', now())))))
$fn$;

-- Test helper (spec 21): one set, written directly (as the editor role) so any date of the reviewed year works.
-- Sets with the same p_workout form one workout. Only used inside rolled-back checks.
create or replace function pg_temp.wset(p_workout int, p_user uuid, p_date date, p_slug text, p_pos int,
                                        p_reps int, p_kg numeric, p_sec int, p_m int) returns void
language plpgsql as $fn$
declare
  v_id uuid := ('c0ffee00-0000-4000-8000-' || lpad(p_workout::text, 12, '0'))::uuid;
begin
  insert into public.workouts (id, user_id, workout_date, time_zone)
  values (v_id, p_user, p_date, 'UTC') on conflict (id) do nothing;
  -- p_slug is a catalog slug, or the name of an own exercise of p_user
  insert into public.workout_sets
    (workout_id, user_id, exercise_id, position, set_number, reps, weight_kg, duration_sec, distance_m, indoor, logged_at)
  select v_id, p_user, e.id, p_pos, 1, p_reps, p_kg, p_sec, p_m,
         case when e.indoor_option is not null then false end, now()
  from public.exercises e
  where e.slug = p_slug or (e.user_id = p_user and e.name = p_slug);
  if not found then
    raise exception 'smoke: exercise % not found', p_slug;
  end if;
end
$fn$;

do $smoke$
declare
  a uuid := '<ADMIN_UUID>';  -- admin, shares (A)
  b uuid := '<B_UUID>';  -- B: a sharing member with at least 1 workout this week
  c uuid := '<C_UUID>';  -- C: a member with show_on_dashboard = false and 1 workout
  d uuid := '<D_UUID>';  -- D: a third sharing member (W3 counts who trained this year: 3+ = rounded totals, fewer = null)
  noprof uuid := '00000000-0000-4000-8000-000000000000';
  mon date := '<MONDAY>';  -- current Monday, 'YYYY-MM-DD'
  ub text; uc text;
  ex uuid;
  res text[] := '{}';
  t text; ok boolean; detail text;
  n bigint; n2 bigint; x numeric; y numeric; j jsonb; j2 jsonb; j3 jsonb;
  td date := (now() at time zone 'UTC')::date;
  ex_run uuid; ex_ell uuid; ex_hike uuid; ex_plank uuid; ex2 uuid; ex3 uuid; me_r uuid; m1 int; m2 int;
  s text; k int;
  yr int := 2026;          -- the reviewed year of the Wrapped checks
  closed boolean := false; -- true when that year's window is over (or not open yet)
  needle text := 'raise exception ''wrapped_closed'';';
  src text; head text;
begin
  select username into ub from public.profiles where id = b;
  select username into uc from public.profiles where id = c;
  select id into ex from public.exercises where user_id is null and kind = 'weighted' order by name limit 1;
  select id into ex_run from public.exercises where slug = 'running';
  select id into ex_ell from public.exercises where slug = 'elliptical';
  select id into ex_hike from public.exercises where slug = 'hiking';
  select id into ex_plank from public.exercises where slug = 'plank';

  -- Each check: body sets t/ok/detail, then raises P0099 so everything inside is undone.
  -- Checks that expect an error land in "when others".

  ------------------------------------------------------------------ phase 6
  t := 'C1 anon cannot call crew_overview';
  begin
    set local role anon;
    perform * from public.crew_overview(mon);
    ok := false; detail := 'no error';
    raise exception using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
    when others then ok := sqlerrm like 'permission denied%'; detail := sqlerrm;
  end;
  res := res || array[t, ok::text, detail];

  t := 'C2 private helpers unreachable';
  begin
    set local role authenticated; perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', a), true);
    perform * from private.member_records(b, mon);
    ok := false; detail := 'no error';
    raise exception using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
    when others then ok := sqlerrm like 'permission denied%'; detail := sqlerrm;
  end;
  res := res || array[t, ok::text, detail];

  t := 'C3 as admin: test2 shares with stats, test3 private without stats';
  begin
    set local role authenticated; perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', a), true);
    select count(*) filter (where (user_id = a and shares and week_counts is not null)
                              or (user_id = b and shares and week_counts is not null)
                              or (user_id = c and shares = false and week_counts is null))
      into n from public.crew_overview(mon);
    ok := n = 3; detail := n || ' of 3 rows as expected';
    raise exception using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
    when others then ok := false; detail := sqlerrm;
  end;
  res := res || array[t, ok::text, detail];

  t := 'C4 private member sees own stats';
  begin
    set local role authenticated; perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', c), true);
    select count(*) into n from public.crew_overview(mon) where is_me and week_counts is not null;
    ok := n = 1; detail := n || ' own row with stats';
    raise exception using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
    when others then ok := false; detail := sqlerrm;
  end;
  res := res || array[t, ok::text, detail];

  t := 'C5 crew_member: private, unknown, record names';
  begin
    set local role authenticated; perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', a), true);
    j := public.crew_member(uc, mon);
    j2 := public.crew_member('nobody_here', mon);
    select count(*), count(*) filter (where r ->> 'exercise_name' is null)
      into n, n2 from jsonb_array_elements(coalesce(public.crew_member(ub, mon) -> 'records', '[]')) r;
    ok := j = '{"shares": false}'::jsonb and j2 is null and n2 = 0;
    detail := format('private=%s, unknown=%s, test2 records=%s (without name: %s, all catalog exercises -> expect 0)', j, coalesce(j2::text, 'null'), n, n2);
    raise exception using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
    when others then ok := false; detail := sqlerrm;
  end;
  res := res || array[t, ok::text, detail];

  t := 'C6 crew source has no body weight / times';
  select count(*) into n from pg_proc p join pg_namespace ns on ns.oid = p.pronamespace
  where (ns.nspname, p.proname) in (('public', 'crew_overview'), ('public', 'crew_member'),
                                    ('private', 'assert_crew_call'), ('private', 'member_records'))
    and p.prosrc ~* '(body_weight|profiles_private|workout_summaries|training_days|exercise_progress|exercise_records|recent_records|\.title|\.note|started_at|finished_at|logged_at|time_zone|indoor)';
  res := res || array[t, (n = 0)::text, n || ' matches'];

  t := 'C7 crew kg = lifted-only sum';
  begin
    select coalesce(sum(coalesce(s.weight_kg, s.added_weight_kg, 0) * coalesce(s.reps, 0)), 0) into y
      from public.workout_sets s join public.workouts w on w.id = s.workout_id where w.user_id = b and w.week_start = mon;
    set local role authenticated; perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', a), true);
    select week_lifted_kg into x from public.crew_overview(mon) where user_id = b;
    ok := x = y; detail := format('crew %s, direct %s', x, y);
    raise exception using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
    when others then ok := false; detail := sqlerrm;
  end;
  res := res || array[t, ok::text, detail];

  t := 'C8 invalid week is refused';
  begin
    set local role authenticated; perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', a), true);
    perform * from public.crew_overview('2020-01-06');
    ok := false; detail := 'no error';
    raise exception using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
    when others then ok := sqlerrm like '%invalid_week%'; detail := sqlerrm;
  end;
  res := res || array[t, ok::text, detail];

  t := 'C9 member_records = recent_records';
  begin
    perform set_config('request.jwt.claims', format('{"sub":"%s"}', b), true);
    select count(*) into n from (
      (select exercise_id, workout_id, pr_type, value, reps, previous from public.recent_records(mon - 28)
       except select exercise_id, workout_id, pr_type, value, reps, previous from private.member_records(b, mon - 28))
      union all
      (select exercise_id, workout_id, pr_type, value, reps, previous from private.member_records(b, mon - 28)
       except select exercise_id, workout_id, pr_type, value, reps, previous from public.recent_records(mon - 28))) q;
    ok := n = 0; detail := n || ' differences';
    raise exception using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
    when others then ok := false; detail := sqlerrm;
  end;
  res := res || array[t, ok::text, detail];

  t := 'C10 others'' rows not readable directly';
  begin
    set local role authenticated; perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', a), true);
    select (select count(*) from public.workouts where user_id = b)
         + (select count(*) from public.weekly_goals where user_id = b)
         + (select count(*) from public.body_weight_log where user_id = b) into n;
    ok := n = 0; detail := n || ' rows visible';
    raise exception using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
    when others then ok := false; detail := sqlerrm;
  end;
  res := res || array[t, ok::text, detail];

  t := 'C11 private member sees no stats of others';
  begin
    set local role authenticated; perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', c), true);
    select count(*) filter (where (user_id in (a, b) and not is_me and shares is null and week_counts is null and last_workout_date is null)
                              or (user_id = c and is_me and shares = false and week_counts is not null))
      into n from public.crew_overview(mon);
    ok := n = 3; detail := n || ' of 3 rows as expected';
    raise exception using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
    when others then ok := false; detail := sqlerrm;
  end;
  res := res || array[t, ok::text, detail];

  t := 'C12 private member: others locked, own complete';
  begin
    set local role authenticated; perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', c), true);
    j := public.crew_member(ub, mon);
    ok := j = '{"locked": true}'::jsonb and (public.crew_member(uc, mon) ? 'days');
    detail := 'test2 seen by test3: ' || coalesce(j::text, 'null');
    raise exception using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
    when others then ok := false; detail := sqlerrm;
  end;
  res := res || array[t, ok::text, detail];

  t := 'C12b no profile row = locked';
  begin
    set local role authenticated; perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', noprof), true);
    j := public.crew_member(ub, mon);
    ok := j = '{"locked": true}'::jsonb; detail := coalesce(j::text, 'null');
    raise exception using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
    when others then ok := false; detail := sqlerrm;
  end;
  res := res || array[t, ok::text, detail];

  t := 'C13 log then delete leaves crew unchanged';
  begin
    perform set_config('request.jwt.claims', format('{"sub":"%s"}', a), true);
    select to_jsonb(o) into j from public.crew_overview(mon) o where user_id = b;
    perform set_config('request.jwt.claims', format('{"sub":"%s"}', b), true);
    perform public.save_workout(jsonb_build_object(
      'id', 'c0ffee00-0000-4000-8000-000000000613', 'workout_date', mon, 'time_zone', 'UTC',
      'exercises', jsonb_build_array(jsonb_build_object('exercise_id', ex,
        'sets', jsonb_build_array(jsonb_build_object('reps', 5, 'weight_kg', 60, 'added_weight_kg', null, 'duration_sec', null, 'logged_at', now()))))));
    perform set_config('request.jwt.claims', format('{"sub":"%s"}', a), true);
    select to_jsonb(o) into j2 from public.crew_overview(mon) o where user_id = b;
    perform set_config('request.jwt.claims', format('{"sub":"%s"}', b), true);
    delete from public.workouts where id = 'c0ffee00-0000-4000-8000-000000000613';
    perform set_config('request.jwt.claims', format('{"sub":"%s"}', a), true);
    select to_jsonb(o) into j3 from public.crew_overview(mon) o where user_id = b;
    ok := (j2 -> 'week_counts' ->> 0)::int = (j -> 'week_counts' ->> 0)::int + 1 and j3 = j;
    detail := format('week count before %s, during %s, after equal: %s', j -> 'week_counts' ->> 0, j2 -> 'week_counts' ->> 0, j3 = j);
    raise exception using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
    when others then ok := false; detail := sqlerrm;
  end;
  res := res || array[t, ok::text, detail];

  ------------------------------------------------------------------ phase 7
  -- Pick the functions under test: pg_temp.ws / pg_temp.wc point at the deployed ones, or at copies.
  begin
    perform set_config('request.jwt.claims', format('{"sub":"%s"}', a), true);
    perform public.get_wrapped_stats(yr);
    raise exception using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
    when others then closed := sqlerrm = 'wrapped_closed';
  end;
  if closed then
    foreach s in array array['get_wrapped_stats', 'wrapped_crew_stats'] loop
      src := pg_get_functiondef(format('public.%I(int)', s)::regprocedure);
      head := 'FUNCTION public.' || s || '(';
      -- exactly one match each, so we never test something else by accident
      if (length(src) - length(replace(src, needle, ''))) / length(needle) <> 1
         or (length(src) - length(replace(src, head, ''))) / length(head) <> 1 then
        raise exception 'smoke: cannot copy %, the window guard did not match exactly once', s;
      end if;
      execute replace(replace(src, head, 'FUNCTION pg_temp.' || s || '('), needle, 'null;');
    end loop;
  end if;
  s := case when closed then 'pg_temp' else 'public' end;
  execute format('create or replace function pg_temp.ws(p_year int) returns jsonb language plpgsql as %L',
                 format('begin return %s.get_wrapped_stats(p_year); end', s));
  execute format('create or replace function pg_temp.wc(p_year int) returns jsonb language plpgsql as %L',
                 format('begin return %s.wrapped_crew_stats(p_year); end', s));
  res := res || array['W0 functions under test', 'true',
    case when closed then 'window closed: pg_temp copies' else 'window open: deployed functions' end];

  t := 'W1a anon cannot call get_wrapped_stats';
  begin
    set local role anon;
    perform public.get_wrapped_stats(2026);
    ok := false; detail := 'no error';
    raise exception using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
    when others then ok := sqlerrm like 'permission denied%'; detail := sqlerrm;
  end;
  res := res || array[t, ok::text, detail];

  t := 'W1b anon cannot call wrapped_crew_stats';
  begin
    set local role anon;
    perform public.wrapped_crew_stats(2026);
    ok := false; detail := 'no error';
    raise exception using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
    when others then ok := sqlerrm like 'permission denied%'; detail := sqlerrm;
  end;
  res := res || array[t, ok::text, detail];

  t := 'W2 own Wrapped: count matches, no crew key';
  begin
    select count(*) into n2 from public.workouts where user_id = a and workout_date between '2026-01-01' and '2026-12-31';
    set local role authenticated; perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', a), true);
    j := pg_temp.ws(2026);
    ok := (j ->> 'totalWorkouts')::bigint = n2 and not (j ? 'crew');
    detail := format('totalWorkouts %s, direct %s, crew key: %s', j ->> 'totalWorkouts', n2, j ? 'crew');
    raise exception using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
    when others then ok := false; detail := sqlerrm;
  end;
  res := res || array[t, ok::text, detail];

  t := 'W2b year 2025 closed';
  begin
    set local role authenticated; perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', a), true);
    perform public.get_wrapped_stats(2025);
    ok := false; detail := 'no error';
    raise exception using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
    when others then ok := sqlerrm like '%wrapped_closed%'; detail := sqlerrm;
  end;
  res := res || array[t, ok::text, detail];

  t := 'W2b year 2027 closed';
  begin
    set local role authenticated; perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', a), true);
    perform public.get_wrapped_stats(2027);
    ok := false; detail := 'no error';
    raise exception using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
    when others then ok := sqlerrm like '%wrapped_closed%'; detail := sqlerrm;
  end;
  res := res || array[t, ok::text, detail];

  t := 'W2b year null closed';
  begin
    set local role authenticated; perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', a), true);
    perform public.get_wrapped_stats(null);
    ok := false; detail := 'no error';
    raise exception using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
    when others then ok := sqlerrm like '%wrapped_closed%'; detail := sqlerrm;
  end;
  res := res || array[t, ok::text, detail];

  t := 'W2b crew stats 2025 closed';
  begin
    set local role authenticated; perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', a), true);
    perform public.wrapped_crew_stats(2025);
    ok := false; detail := 'no error';
    raise exception using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
    when others then ok := sqlerrm like '%wrapped_closed%'; detail := sqlerrm;
  end;
  res := res || array[t, ok::text, detail];

  t := 'W3 crew totals (3 sharing members trained?)';
  begin
    -- Counted from the data, not assumed: A, B or D may have no 2026 workout
    select count(distinct w.user_id) into n
    from public.workouts w join public.profiles p on p.id = w.user_id and p.show_on_dashboard
    where w.workout_date between '2026-01-01' and '2026-12-31';
    set local role authenticated; perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', a), true);
    j := pg_temp.wc(2026);
    if n >= 3 then
      ok := j is not null
        and (select array_agg(jk.key order by jk.key) from jsonb_object_keys(j) as jk(key)) = array['cardioHours', 'liftedKg', 'members', 'workouts']
        and (j ->> 'members')::int = n
        and (j ->> 'workouts')::numeric % 10 = 0 and (j ->> 'liftedKg')::numeric % 1000 = 0
        and (j ->> 'cardioHours')::numeric % 10 = 0;
      detail := format('%s sharing members trained in 2026, expect rounded totals: %s', n, coalesce(j::text, 'null'));
    else
      ok := j is null;
      detail := format('only %s sharing members trained in 2026, expect null: %s', n, coalesce(j::text, 'null'));
    end if;
    raise exception using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
    when others then ok := false; detail := sqlerrm;
  end;
  res := res || array[t, ok::text, detail];

  t := 'W3b fewer than 3 sharing members = null';
  begin
    delete from public.workouts where user_id = d and workout_date between '2026-01-01' and '2026-12-31';
    set local role authenticated; perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', a), true);
    j := pg_temp.wc(2026);
    ok := j is null; detail := coalesce(j::text, 'null');
    raise exception using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
    when others then ok := false; detail := sqlerrm;
  end;
  res := res || array[t, ok::text, detail];

  t := 'W4 private member gets no crew totals';
  begin
    set local role authenticated; perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', c), true);
    j := pg_temp.wc(2026);
    ok := j is null; detail := coalesce(j::text, 'null');
    raise exception using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
    when others then ok := false; detail := sqlerrm;
  end;
  res := res || array[t, ok::text, detail];

  t := 'W4b no profile row gets no crew totals';
  begin
    set local role authenticated; perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', noprof), true);
    j := pg_temp.wc(2026);
    ok := j is null; detail := coalesce(j::text, 'null');
    raise exception using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
    when others then ok := false; detail := sqlerrm;
  end;
  res := res || array[t, ok::text, detail];

  t := 'W5 Wrapped source has no body weight / times';
  select count(*) into n from pg_proc p join pg_namespace ns on ns.oid = p.pronamespace
  where ns.nspname = 'public' and p.proname in ('get_wrapped_stats', 'wrapped_crew_stats')
    and p.prosrc ~* '(body_weight|profiles_private|logged_at|started_at|finished_at|time_zone|\.title|\.note|workout_summaries|training_days|exercise_progress|exercise_records|indoor)';
  res := res || array[t, (n = 0)::text, n || ' matches'];

  t := 'W6 Wrapped kg = lifted-only sum';
  begin
    select round(coalesce(sum(coalesce(s.weight_kg, s.added_weight_kg, 0) * coalesce(s.reps, 0)), 0)) into y
      from public.workout_sets s join public.workouts w on w.id = s.workout_id
      where w.user_id = a and w.workout_date between '2026-01-01' and '2026-12-31';
    set local role authenticated; perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', a), true);
    x := (pg_temp.ws(2026) ->> 'totalLiftedKg')::numeric;
    ok := x = y; detail := format('wrapped %s, direct %s', x, y);
    raise exception using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
    when others then ok := false; detail := sqlerrm;
  end;
  res := res || array[t, ok::text, detail];

  t := 'W7 log then delete leaves Wrapped unchanged';
  begin
    perform set_config('request.jwt.claims', format('{"sub":"%s"}', a), true);
    j := pg_temp.ws(2026);
    perform public.save_workout(jsonb_build_object(
      'id', 'c0ffee00-0000-4000-8000-000000000707', 'workout_date', (now() at time zone 'UTC')::date, 'time_zone', 'UTC',
      'exercises', jsonb_build_array(jsonb_build_object('exercise_id', ex,
        'sets', jsonb_build_array(jsonb_build_object('reps', 5, 'weight_kg', 60, 'added_weight_kg', null, 'duration_sec', null, 'logged_at', now()))))));
    update public.workouts set workout_date = make_date(yr, 12, 31)
      where id = 'c0ffee00-0000-4000-8000-000000000707' and extract(year from workout_date) <> yr;
    j2 := pg_temp.ws(2026);
    delete from public.workouts where id = 'c0ffee00-0000-4000-8000-000000000707';
    j3 := pg_temp.ws(2026);
    ok := (j2 ->> 'totalWorkouts')::int = (j ->> 'totalWorkouts')::int + 1 and j3 = j;
    detail := format('workouts before %s, during %s, after equal: %s', j ->> 'totalWorkouts', j2 ->> 'totalWorkouts', j3 = j);
    raise exception using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
    when others then ok := false; detail := sqlerrm;
  end;
  res := res || array[t, ok::text, detail];

  t := 'W8 others'' workouts invisible';
  begin
    set local role authenticated; perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', a), true);
    select count(*) into n from public.workouts where user_id = b;
    ok := n = 0; detail := n || ' rows';
    raise exception using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
    when others then ok := false; detail := sqlerrm;
  end;
  res := res || array[t, ok::text, detail];

  ------------------------------------------------------------------ invites clear
  t := 'IC1 admin removes deleted-account invite';
  begin
    insert into public.invites (code, note, created_by, used_at, used_by) values ('ZZTESTA2', 'ic1', a, now(), null);
    set local role authenticated; perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', a), true);
    delete from public.invites where code = 'ZZTESTA2'; get diagnostics n = row_count;
    ok := n = 1; detail := 'DELETE ' || n;
    raise exception using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
    when others then ok := false; detail := sqlerrm;
  end;
  res := res || array[t, ok::text, detail];

  t := 'IC2 admin removes revoked + expired invite';
  begin
    insert into public.invites (code, note, created_by, revoked_at) values ('ZZTESTA3', 'ic2a', a, now());
    insert into public.invites (code, note, created_by, expires_at) values ('ZZTESTA4', 'ic2b', a, now() - interval '1 day');
    set local role authenticated; perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', a), true);
    delete from public.invites where code in ('ZZTESTA3', 'ZZTESTA4'); get diagnostics n = row_count;
    ok := n = 2; detail := 'DELETE ' || n;
    raise exception using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
    when others then ok := false; detail := sqlerrm;
  end;
  res := res || array[t, ok::text, detail];

  t := 'IC3 open invite cannot be removed';
  begin
    insert into public.invites (code, note, created_by) values ('ZZTESTA5', 'ic3', a);
    set local role authenticated; perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', a), true);
    delete from public.invites where code = 'ZZTESTA5'; get diagnostics n = row_count;
    ok := n = 0; detail := 'DELETE ' || n;
    raise exception using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
    when others then ok := false; detail := sqlerrm;
  end;
  res := res || array[t, ok::text, detail];

  t := 'IC4 admin''s own bootstrap invite stays';
  begin
    set local role authenticated; perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', a), true);
    delete from public.invites where note = 'Admin-Bootstrap'; get diagnostics n = row_count;
    ok := n = 0; detail := 'DELETE ' || n;
    raise exception using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
    when others then ok := false; detail := sqlerrm;
  end;
  res := res || array[t, ok::text, detail];

  t := 'IC5 member cannot remove invites';
  begin
    insert into public.invites (code, note, created_by, revoked_at) values ('ZZTESTA6', 'ic5', a, now());
    set local role authenticated; perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', b), true);
    delete from public.invites where code = 'ZZTESTA6'; get diagnostics n = row_count;
    ok := n = 0; detail := 'DELETE ' || n;
    raise exception using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
    when others then ok := false; detail := sqlerrm;
  end;
  res := res || array[t, ok::text, detail];

  t := 'IC6 anon cannot remove invites';
  begin
    set local role anon;
    delete from public.invites where code = 'ZZTESTA2';
    ok := false; detail := 'no error';
    raise exception using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
    when others then ok := sqlerrm like 'permission denied%'; detail := sqlerrm;
  end;
  res := res || array[t, ok::text, detail];

  t := 'IC8 revoked invite of an existing member stays';
  begin
    insert into public.invites (code, note, created_by, used_at, used_by, revoked_at) values ('ZZTESTA8', 'ic8', a, now(), b, now());
    set local role authenticated; perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', a), true);
    delete from public.invites where code = 'ZZTESTA8'; get diagnostics n = row_count;
    ok := n = 0; detail := 'DELETE ' || n;
    raise exception using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
    when others then ok := false; detail := sqlerrm;
  end;
  res := res || array[t, ok::text, detail];

  t := 'IC7 removed code is unknown at sign-up';
  begin
    insert into public.invites (code, note, created_by, used_at, used_by) values ('ZZTESTA7', 'ic7', a, now(), null);
    delete from public.invites where code = 'ZZTESTA7';
    detail := public.invite_status('ZZTESTA7');
    ok := detail = 'unknown';
    raise exception using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
    when others then ok := false; detail := sqlerrm;
  end;
  res := res || array[t, ok::text, detail];

  ------------------------------------------------------------------ phase 9 (cardio, spec 12 §18)
  -- Needs the migration 20261222000900_cardio.sql. B must have no earlier Running / Plank history
  -- (CA8, CA13 count on a baseline session). Workouts are saved for today (UTC) and rolled back.
  t := 'CA1 running set with reps / weight is refused';
  begin
    perform set_config('request.jwt.claims', format('{"sub":"%s"}', a), true);
    perform public.save_workout(pg_temp.cw('c0ffee00-0000-4000-8000-000000000901', ex_run,
      '{"reps": 5, "duration_sec": 600, "indoor": false}'));
    ok := false; detail := 'no error';
    raise exception using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
    when others then ok := sqlerrm like '%set_does_not_match_kind%'; detail := sqlerrm;
  end;
  res := res || array[t, ok::text, detail];

  t := 'CA2 cardio columns must match the exercise';
  n := 0;
  perform set_config('request.jwt.claims', format('{"sub":"%s"}', a), true);
  begin   -- Running without indoor
    perform public.save_workout(pg_temp.cw('c0ffee00-0000-4000-8000-000000000911', ex_run, '{"duration_sec": 600}'));
    raise exception using errcode = 'P0099';   -- saved = not refused; undo it
  exception when sqlstate 'P0099' then null;
    when others then if sqlerrm like '%set_does_not_match_kind%' then n := n + 1; end if; end;
  begin   -- Elliptical (time only) with a distance
    perform public.save_workout(pg_temp.cw('c0ffee00-0000-4000-8000-000000000912', ex_ell, '{"duration_sec": 600, "distance_m": 2000}'));
    raise exception using errcode = 'P0099';   -- saved = not refused; undo it
  exception when sqlstate 'P0099' then null;
    when others then if sqlerrm like '%set_does_not_match_kind%' then n := n + 1; end if; end;
  begin   -- Bench press with a distance
    perform public.save_workout(pg_temp.cw('c0ffee00-0000-4000-8000-000000000913', ex, '{"reps": 5, "weight_kg": 60, "distance_m": 100}'));
    raise exception using errcode = 'P0099';   -- saved = not refused; undo it
  exception when sqlstate 'P0099' then null;
    when others then if sqlerrm like '%set_does_not_match_kind%' then n := n + 1; end if; end;
  begin   -- Hiking (no switch) with indoor
    perform public.save_workout(pg_temp.cw('c0ffee00-0000-4000-8000-000000000914', ex_hike, '{"duration_sec": 600, "indoor": true}'));
    raise exception using errcode = 'P0099';   -- saved = not refused; undo it
  exception when sqlstate 'P0099' then null;
    when others then if sqlerrm like '%set_does_not_match_kind%' then n := n + 1; end if; end;
  res := res || array[t, (n = 4)::text, n || ' of 4 refused'];

  t := 'CA3 duration limits: plank 1 h, cardio 24 h';
  n := 0;
  perform set_config('request.jwt.claims', format('{"sub":"%s"}', a), true);
  begin   -- plank 3601 s: refused
    perform public.save_workout(pg_temp.cw('c0ffee00-0000-4000-8000-000000000921', ex_plank, '{"duration_sec": 3601}'));
    raise exception using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
    when others then if sqlerrm like '%set_does_not_match_kind%' then n := n + 1; end if; end;
  begin   -- running 5400 s: saved (undone right away)
    perform public.save_workout(pg_temp.cw('c0ffee00-0000-4000-8000-000000000922', ex_run, '{"duration_sec": 5400, "indoor": false}'));
    n := n + 10;
    raise exception using errcode = 'P0099';
  exception when others then null; end;
  begin   -- running 86401 s: refused by the column check
    perform public.save_workout(pg_temp.cw('c0ffee00-0000-4000-8000-000000000923', ex_run, '{"duration_sec": 86401, "indoor": false}'));
    raise exception using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
    when others then if sqlerrm like '%workout_sets_duration_sec_check%' then n := n + 100; end if; end;
  res := res || array[t, (n = 111)::text, 'code ' || n || ' (111 = refused / saved / refused)'];

  t := 'CA4 own cardio activity: group, metric, indoor_option';
  n := 0;
  begin   -- ok
    set local role authenticated; perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', a), true);
    insert into public.exercises (name, kind, muscle_group, cardio_metric) values ('CA4 Skipping', 'cardio', 'cardio', 'km_pace');
    n := n + 1;
    raise exception using errcode = 'P0099';
  exception when others then null; end;
  begin   -- wrong muscle group: check violation
    set local role authenticated; perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', a), true);
    insert into public.exercises (name, kind, muscle_group, cardio_metric) values ('CA4 Skipping', 'cardio', 'legs', 'km_pace');
    raise exception using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
    when others then if sqlerrm like '%exercises_cardio_group%' then n := n + 10; end if; end;
  begin   -- indoor_option is not insertable: permission denied
    set local role authenticated; perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', a), true);
    insert into public.exercises (name, kind, muscle_group, cardio_metric, indoor_option) values ('CA4 Skipping', 'cardio', 'cardio', 'km_pace', 'pool');
    raise exception using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
    when others then if sqlerrm like 'permission denied%' then n := n + 100; end if; end;
  res := res || array[t, (n = 111)::text, 'code ' || n || ' (111 = ok / check violation / permission denied)'];

  t := 'CA5 summaries: strength sets only, cardio listed, no cardio group';
  begin
    perform set_config('request.jwt.claims', format('{"sub":"%s"}', a), true);
    perform public.save_workout(jsonb_build_object(
      'id', 'c0ffee00-0000-4000-8000-000000000931', 'workout_date', td, 'time_zone', 'UTC',
      'exercises', jsonb_build_array(
        jsonb_build_object('exercise_id', ex, 'sets', jsonb_build_array(
          jsonb_build_object('reps', 5, 'weight_kg', 60, 'logged_at', now()),
          jsonb_build_object('reps', 5, 'weight_kg', 60, 'logged_at', now()),
          jsonb_build_object('reps', 5, 'weight_kg', 60, 'logged_at', now()))),
        jsonb_build_object('exercise_id', ex_run, 'sets', jsonb_build_array(
          jsonb_build_object('duration_sec', 1800, 'distance_m', 5200, 'indoor', true, 'logged_at', now()))))));
    set local role authenticated; perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', a), true);
    select s.set_count, s.volume_kg, s.cardio,
           (select count(*) from unnest(coalesce(s.muscle_groups, '{}')) g where g = 'cardio')
      into k, x, j, n
      from public.workout_summaries_between(td, td) s where s.id = 'c0ffee00-0000-4000-8000-000000000931';
    ok := k = 3 and x = 900 and n = 0 and jsonb_array_length(j) = 1
          and (j -> 0 ->> 'distance_m')::int = 5200 and (j -> 0 ->> 'duration_sec')::int = 1800;
    detail := format('set_count %s, volume %s, cardio group entries %s, cardio %s', k, x, n, j);
    raise exception using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
    when others then ok := false; detail := sqlerrm;
  end;
  res := res || array[t, ok::text, detail];

  t := 'CA6 crew_overview: cardio seconds, sets / kg unchanged, reciprocity';
  begin
    perform set_config('request.jwt.claims', format('{"sub":"%s"}', a), true);
    select to_jsonb(o) into j from public.crew_overview(mon) o where user_id = b;
    perform set_config('request.jwt.claims', format('{"sub":"%s"}', b), true);
    perform public.save_workout(pg_temp.cw('c0ffee00-0000-4000-8000-000000000941', ex_run, '{"duration_sec": 1800, "indoor": false}'));
    perform set_config('request.jwt.claims', format('{"sub":"%s"}', a), true);
    select to_jsonb(o) into j2 from public.crew_overview(mon) o where user_id = b;
    select to_jsonb(o) into j3 from public.crew_overview(mon) o where user_id = c;
    ok := (j2 ->> 'week_sets') = (j ->> 'week_sets')
      and (j2 ->> 'week_lifted_kg') = (j ->> 'week_lifted_kg')
      and (j2 -> 'week_cardio_sec' ->> 0)::int = coalesce((j -> 'week_cardio_sec' ->> 0)::int, 0) + 1800
      and j3 -> 'week_cardio_sec' = 'null'::jsonb;
    -- a caller who does not share sees no cardio of anybody else
    set local role authenticated; perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', c), true);
    select count(*) into n from public.crew_overview(mon) o where not o.is_me and o.week_cardio_sec is not null;
    ok := ok and n = 0;
    detail := format('B cardio sec before %s, after %s; C (private) %s; rows with cardio seen by non-sharing C: %s',
                     j -> 'week_cardio_sec' ->> 0, j2 -> 'week_cardio_sec' ->> 0, j3 -> 'week_cardio_sec', n);
    raise exception using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
    when others then ok := false; detail := sqlerrm;
  end;
  res := res || array[t, ok::text, detail];

  t := 'CA7 crew source has no indoor / logged_at / body weight';
  select count(*) into n from pg_proc p join pg_namespace ns on ns.oid = p.pronamespace
  where (ns.nspname, p.proname) in (('public', 'crew_overview'), ('public', 'crew_member'),
                                    ('private', 'assert_crew_call'), ('private', 'member_records'))
    and p.prosrc ~* '(indoor|logged_at|body_weight|profiles_private)';
  res := res || array[t, (n = 0)::text, n || ' matches'];

  -- CA8, CA9, CA13 save two workouts in one transaction: created_at (= now()) is equal, so the
  -- workout ids (...951 < ...952) decide which one is the baseline. Do not renumber them.
  t := 'CA8 distance record: 10.00 km then 12.10 km';
  begin
    perform set_config('request.jwt.claims', format('{"sub":"%s"}', b), true);
    perform public.save_workout(pg_temp.cw('c0ffee00-0000-4000-8000-000000000951', ex_run, '{"duration_sec": 3000, "distance_m": 10000, "indoor": false}'));
    perform public.save_workout(pg_temp.cw('c0ffee00-0000-4000-8000-000000000952', ex_run, '{"duration_sec": 4000, "distance_m": 12100, "indoor": false}'));
    perform set_config('request.jwt.claims', format('{"sub":"%s"}', a), true);
    select count(*), max((r ->> 'value')::numeric), max((r ->> 'previous')::numeric)
      into n, x, y from jsonb_array_elements(public.crew_member(ub, mon) -> 'records') r
      where r ->> 'pr_type' = 'distance';
    ok := n = 1 and x = 12100 and y = 10000;
    detail := format('distance records %s, value %s, previous %s', n, x, y);
    -- C9 again with the new type: member_records(B) = recent_records as B
    perform set_config('request.jwt.claims', format('{"sub":"%s"}', b), true);
    select count(*) into n2 from (
      (select exercise_id, workout_id, pr_type, value, reps, previous from public.recent_records(mon - 28)
       except select exercise_id, workout_id, pr_type, value, reps, previous from private.member_records(b, mon - 28))
      union all
      (select exercise_id, workout_id, pr_type, value, reps, previous from private.member_records(b, mon - 28)
       except select exercise_id, workout_id, pr_type, value, reps, previous from public.recent_records(mon - 28))) q;
    ok := ok and n2 = 0; detail := detail || format('; C9 differences %s', n2);
    raise exception using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
    when others then ok := false; detail := sqlerrm;
  end;
  res := res || array[t, ok::text, detail];

  t := 'CA9 own cardio activity has no name in crew records';
  begin
    set local role authenticated; perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', b), true);
    insert into public.exercises (name, kind, muscle_group, cardio_metric) values ('CA9 Skipping rope', 'cardio', 'cardio', 'time') returning id into ex2;
    perform public.save_workout(pg_temp.cw('c0ffee00-0000-4000-8000-000000000961', ex2, '{"duration_sec": 1200}'));
    perform public.save_workout(pg_temp.cw('c0ffee00-0000-4000-8000-000000000962', ex2, '{"duration_sec": 1800}'));
    perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', a), true);
    select count(*) into n from jsonb_array_elements(public.crew_member(ub, mon) -> 'records') r
      where r ->> 'exercise_name' is null and r ->> 'kind' = 'cardio' and r ->> 'pr_type' = 'duration' and r ? 'metric';
    ok := n = 1; detail := n || ' cardio duration record(s) without a name';
    raise exception using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
    when others then ok := false; detail := sqlerrm;
  end;
  res := res || array[t, ok::text, detail];

  t := 'CA10 Wrapped: hold time and sets exclude cardio';
  begin
    perform set_config('request.jwt.claims', format('{"sub":"%s"}', a), true);
    j := pg_temp.ws(2026);
    perform public.save_workout(jsonb_build_object(
      'id', 'c0ffee00-0000-4000-8000-000000000971', 'workout_date', td, 'time_zone', 'UTC',
      'exercises', jsonb_build_array(
        jsonb_build_object('exercise_id', ex_plank, 'sets', jsonb_build_array(
          jsonb_build_object('duration_sec', 60, 'logged_at', now()))),
        jsonb_build_object('exercise_id', ex_run, 'sets', jsonb_build_array(
          jsonb_build_object('duration_sec', 3600, 'distance_m', 10000, 'indoor', false, 'logged_at', now()))))));
    update public.workouts set workout_date = make_date(yr, 12, 31)
      where id = 'c0ffee00-0000-4000-8000-000000000971' and extract(year from workout_date) <> yr;
    j2 := pg_temp.ws(2026);
    ok := (j2 ->> 'totalHoldSec')::bigint = (j ->> 'totalHoldSec')::bigint + 60
      and (j2 ->> 'totalSets')::bigint = (j ->> 'totalSets')::bigint + 1;
    detail := format('hold %s -> %s, sets %s -> %s', j ->> 'totalHoldSec', j2 ->> 'totalHoldSec', j ->> 'totalSets', j2 ->> 'totalSets');
    raise exception using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
    when others then ok := false; detail := sqlerrm;
  end;
  res := res || array[t, ok::text, detail];

  t := 'CA11 anon cannot call the re-created functions';
  n := 0;
  foreach s in array array[
    'select * from public.last_sets()',
    'select * from public.workout_summaries()',
    'select * from public.workout_summaries_between(''2026-01-01'', ''2026-01-02'')',
    'select * from public.training_days(''2026-01-01'')',
    'select * from public.muscle_group_sets(''2026-01-01'')',
    'select * from public.exercise_progress(''00000000-0000-4000-8000-000000000000'')',
    'select * from public.exercise_records()',
    'select * from public.recent_records(''2026-01-01'')',
    'select * from public.crew_overview(''' || mon || ''')',
    'select public.crew_member(''x'', ''' || mon || ''')',
    'select public.get_wrapped_stats(2026)',
    'select public.save_workout(''{}''::jsonb)'] loop
    begin
      set local role anon;
      execute s;
      raise exception using errcode = 'P0098';
    exception when others then if sqlerrm like 'permission denied%' then n := n + 1; end if; end;
  end loop;
  res := res || array[t, (n = 12)::text, n || ' of 12 denied'];

  t := 'CA12 pre-cardio payload saves and is idempotent';
  begin
    perform set_config('request.jwt.claims', format('{"sub":"%s"}', a), true);
    j := jsonb_build_object(
      'id', 'c0ffee00-0000-4000-8000-000000000981', 'workout_date', td, 'time_zone', 'UTC',
      'exercises', jsonb_build_array(jsonb_build_object('exercise_id', ex,
        'sets', jsonb_build_array(jsonb_build_object('reps', 5, 'weight_kg', 60, 'added_weight_kg', null, 'duration_sec', null, 'logged_at', now())))));
    j2 := to_jsonb(public.save_workout(j));
    j3 := to_jsonb(public.save_workout(j));
    ok := j2 = j3 and j2 = to_jsonb('c0ffee00-0000-4000-8000-000000000981'::uuid);
    detail := format('first %s, second %s', j2, j3);
    raise exception using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
    when others then ok := false; detail := sqlerrm;
  end;
  res := res || array[t, ok::text, detail];

  t := 'CA13 records by kind: hold vs longest time, none without distance';
  begin
    perform set_config('request.jwt.claims', format('{"sub":"%s"}', b), true);
    perform public.save_workout(jsonb_build_object(
      'id', 'c0ffee00-0000-4000-8000-000000000991', 'workout_date', td, 'time_zone', 'UTC',
      'exercises', jsonb_build_array(
        jsonb_build_object('exercise_id', ex_plank, 'sets', jsonb_build_array(jsonb_build_object('duration_sec', 60, 'logged_at', now()))),
        jsonb_build_object('exercise_id', ex_run, 'sets', jsonb_build_array(jsonb_build_object('duration_sec', 1200, 'indoor', false, 'logged_at', now()))))));
    perform public.save_workout(jsonb_build_object(
      'id', 'c0ffee00-0000-4000-8000-000000000992', 'workout_date', td, 'time_zone', 'UTC',
      'exercises', jsonb_build_array(
        jsonb_build_object('exercise_id', ex_plank, 'sets', jsonb_build_array(jsonb_build_object('duration_sec', 90, 'logged_at', now()))),
        jsonb_build_object('exercise_id', ex_run, 'sets', jsonb_build_array(jsonb_build_object('duration_sec', 1800, 'indoor', false, 'logged_at', now()))))));
    perform set_config('request.jwt.claims', format('{"sub":"%s"}', a), true);
    j := public.crew_member(ub, mon) -> 'records';
    select count(*) filter (where r ->> 'pr_type' = 'duration' and r ->> 'kind' = 'timed' and r ->> 'exercise_name' = 'Plank'),
           count(*) filter (where r ->> 'pr_type' = 'duration' and r ->> 'kind' = 'cardio' and r ->> 'exercise_name' = 'Running'),
           count(*) filter (where r ->> 'kind' = 'cardio' and r ->> 'pr_type' in ('reps', 'distance'))
      into n, n2, k from jsonb_array_elements(j) r;
    ok := n = 1 and n2 = 1 and k = 0;
    detail := format('plank hold records %s, running time records %s, running reps/distance records %s', n, n2, k);
    -- the same through recent_records as B
    perform set_config('request.jwt.claims', format('{"sub":"%s"}', b), true);
    select count(*) into n from public.recent_records(mon - 28) r
      where r.exercise_id = ex_run and r.pr_type in ('reps', 'distance');
    ok := ok and n = 0;
    detail := detail || format('; recent_records running reps/distance rows %s', n);
    raise exception using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
    when others then ok := false; detail := sqlerrm;
  end;
  res := res || array[t, ok::text, detail];

  ------------------------------------------------------------------ phase 10 (favourites, spec 13 §18)
  -- Needs the migration 20261222001000_exercise_favourites.sql. Every check is rolled back.
  t := 'FV1 anon cannot read or set favourites';
  n := 0;
  begin
    set local role anon;
    perform 1 from public.exercise_favourites;
    raise exception using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
    when others then if sqlerrm like 'permission denied%' then n := n + 1; end if; end;
  begin
    set local role anon;
    perform public.set_exercise_favourite(ex, true);
    raise exception using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
    when others then if sqlerrm like 'permission denied%' then n := n + 1; end if; end;
  res := res || array[t, (n = 2)::text, n || ' of 2 denied'];

  t := 'FV2 star and unstar are idempotent';
  begin
    set local role authenticated; perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', a), true);
    perform public.set_exercise_favourite(ex, false);   -- clean start (A may have starred it for real)
    perform public.set_exercise_favourite(ex, true);
    perform public.set_exercise_favourite(ex, true);
    select count(*) into n from public.exercise_favourites where exercise_id = ex;
    perform public.set_exercise_favourite(ex, false);
    perform public.set_exercise_favourite(ex, false);
    select count(*) into n2 from public.exercise_favourites where exercise_id = ex;
    ok := n = 1 and n2 = 0;
    detail := format('rows after star x2: %s, after unstar x2: %s', n, n2);
    raise exception using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
    when others then ok := false; detail := sqlerrm;
  end;
  res := res || array[t, ok::text, detail];

  t := 'FV3 only global or own exercises can be starred';
  begin
    n := 0;
    set local role authenticated; perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', b), true);
    insert into public.exercises (name, kind) values ('FV3 Private press', 'weighted') returning id into ex2;
    perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', a), true);
    begin   -- B's own exercise
      perform public.set_exercise_favourite(ex2, true);
    exception when others then if sqlerrm like '%row-level security%' then n := n + 1; end if; end;
    begin   -- an id nobody has
      perform public.set_exercise_favourite('00000000-0000-4000-8000-000000000000', true);
    exception when others then if sqlerrm like '%row-level security%' then n := n + 1; end if; end;
    perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', b), true);
    perform public.set_exercise_favourite(ex2, true);   -- B may star its own
    select count(*) into n2 from public.exercise_favourites where exercise_id = ex2;
    ok := n = 2 and n2 = 1;
    detail := format('refused for A: %s of 2; B''s own starred: %s', n, n2);
    raise exception using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
    when others then ok := false; detail := sqlerrm;
  end;
  res := res || array[t, ok::text, detail];

  t := 'FV4 favourites are private: others cannot read or remove them';
  begin
    set local role authenticated; perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', a), true);
    perform public.set_exercise_favourite(ex, true);
    perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', b), true);
    select count(*) into n from public.exercise_favourites where user_id = a;
    delete from public.exercise_favourites where user_id = a;
    perform public.set_exercise_favourite(ex, false);   -- B's unstar must not touch A's row
    perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', a), true);
    select count(*) into n2 from public.exercise_favourites where exercise_id = ex;
    ok := n = 0 and n2 = 1;
    detail := format('A''s rows seen by B: %s; A''s row after B''s delete / unstar: %s', n, n2);
    raise exception using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
    when others then ok := false; detail := sqlerrm;
  end;
  res := res || array[t, ok::text, detail];

  t := 'FV5 user_id is not insertable, no update';
  n := 0;
  begin   -- B tries to write a favourite for A
    set local role authenticated; perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', b), true);
    insert into public.exercise_favourites (user_id, exercise_id) values (a, ex);
    raise exception using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
    when others then if sqlerrm like 'permission denied%' then n := n + 1; end if; end;
  begin   -- nobody may update
    set local role authenticated; perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', a), true);
    update public.exercise_favourites set created_at = now();
    raise exception using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
    when others then if sqlerrm like 'permission denied%' then n := n + 1; end if; end;
  res := res || array[t, (n = 2)::text, n || ' of 2 denied'];

  t := 'FV6 setter is invoker; no other function reads favourites';
  select count(*) into n from pg_proc p join pg_namespace ns on ns.oid = p.pronamespace
  where ns.nspname = 'public' and p.proname = 'set_exercise_favourite' and not p.prosecdef;
  select count(*) into n2 from pg_proc p join pg_namespace ns on ns.oid = p.pronamespace
  where ns.nspname in ('public', 'private') and p.proname <> 'set_exercise_favourite'
    and p.prosrc ~* 'exercise_favourites';
  res := res || array[t, (n = 1 and n2 = 0)::text, format('invoker setter %s; other functions mentioning the table %s', n, n2)];

  t := 'FV7 RLS on, anon without privileges';
  select count(*) into n from pg_class where oid = 'public.exercise_favourites'::regclass and relrowsecurity;
  -- has_*_privilege sees every grant, also those hidden from information_schema (spec 13 review N6)
  select (has_table_privilege('anon', 'public.exercise_favourites', 'SELECT,INSERT,UPDATE,DELETE')::int
        + has_any_column_privilege('anon', 'public.exercise_favourites', 'SELECT,INSERT,UPDATE')::int
        + has_function_privilege('anon', 'public.set_exercise_favourite(uuid, boolean)', 'EXECUTE')::int) into n2;
  res := res || array[t, (n = 1 and n2 = 0)::text, format('rls %s; anon grants %s', n, n2)];

  ------------------------------------------------------------------ spec 17 (1.6.1)
  t := 'EP1 exercise_progress: same signature, invoker, stable, search_path, anon blocked';
  select count(*) into n from pg_proc p join pg_namespace ns on ns.oid = p.pronamespace
  where ns.nspname = 'public' and p.proname = 'exercise_progress' and not p.prosecdef
    and p.provolatile = 's' and p.proconfig = array['search_path=""']
    and pg_get_function_identity_arguments(p.oid) = 'p_exercise_id uuid'
    and pg_get_function_result(p.oid) = 'TABLE(workout_id uuid, workout_date date, set_count integer, top_weight_kg numeric, top_weight_reps integer, best_e1rm_kg numeric, max_reps integer, max_added_kg numeric, max_added_reps integer, max_duration_sec integer, volume_kg numeric, pr_weight boolean, pr_e1rm boolean, pr_reps boolean, pr_added boolean, pr_duration boolean, max_distance_m integer, best_sec_per_km numeric, pr_distance boolean)';
  select has_function_privilege('anon', 'public.exercise_progress(uuid)', 'EXECUTE')::int into n2;
  res := res || array[t, (n = 1 and n2 = 0)::text, format('matching invoker function %s; anon execute %s', n, n2)];

  t := 'EP2 exercise_progress: bodyweight volume uses the body weight of the date';
  begin
    perform set_config('request.jwt.claims', format('{"sub":"%s"}', b), true);
    delete from public.body_weight_log where user_id = b;
    insert into public.body_weight_log (user_id, measured_on, body_weight_kg) values (b, td - 30, 70.0), (b, td, 80.0);
    select id into ex2 from public.exercises where user_id is null and kind = 'bodyweight' order by name limit 1;
    perform public.save_workout(pg_temp.cw('c0ffee00-0000-4000-8000-000000001701', ex2, '{"reps": 10}'));
    -- dated td - 10: only the 70 kg entry (td - 30) is on or before it, so "of the date" differs from "latest".
    -- Inserted directly (editor role): save_workout refuses a past week for good (week_locked / set_outside_week).
    insert into public.workouts (id, user_id, workout_date, time_zone)
    values ('c0ffee00-0000-4000-8000-000000001702', b, td - 10, 'UTC');
    insert into public.workout_sets (workout_id, user_id, exercise_id, position, set_number, reps, logged_at)
    values ('c0ffee00-0000-4000-8000-000000001702', b, ex2, 0, 1, 5, (td - 10) + time '12:00' at time zone 'UTC');
    select count(*) filter (where workout_id = 'c0ffee00-0000-4000-8000-000000001701' and volume_kg = 800),
           count(*) filter (where workout_id = 'c0ffee00-0000-4000-8000-000000001702' and volume_kg = 350)
      into n, n2 from public.exercise_progress(ex2);
    ok := n = 1 and n2 = 1; detail := format('800 kg row %s, 350 kg row %s', n, n2);
    raise exception using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
    when others then ok := false; detail := sqlerrm;
  end;
  res := res || array[t, ok::text, detail];

  t := 'EP3 exercise_progress volume = per-set reference for every exercise of B';
  begin
    perform set_config('request.jwt.claims', format('{"sub":"%s"}', b), true);
    -- two-way EXCEPT (as C9): rows of the function vs. a plain per-set reference
    with fn as (
      select p.workout_id, x.exercise_id, p.volume_kg
      from (select distinct exercise_id from public.workout_sets where user_id = b) x
      cross join lateral public.exercise_progress(x.exercise_id) p
    ), ref as (
      select s.workout_id, s.exercise_id,
             sum(case when s.weight_kg is not null then s.weight_kg * s.reps
                      when s.reps is not null then (coalesce(public.body_weight_at(w.workout_date), 0) + coalesce(s.added_weight_kg, 0)) * s.reps
                      else 0 end) as volume_kg
      from public.workout_sets s join public.workouts w on w.id = s.workout_id
      where s.user_id = b
      group by s.workout_id, s.exercise_id
    )
    select (select count(*) from (select * from fn except select * from ref) a)
         + (select count(*) from (select * from ref except select * from fn) z) into n;
    select count(*) into n2 from (select p.workout_id
      from (select distinct exercise_id from public.workout_sets where user_id = b) x
      cross join lateral public.exercise_progress(x.exercise_id) p) r;
    -- an empty comparison would pass vacuously, so zero rows fails
    ok := n = 0 and n2 > 0; detail := format('differences %s of %s rows', n, n2);
    raise exception using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
    when others then ok := false; detail := sqlerrm;
  end;
  res := res || array[t, ok::text, detail];

  ------------------------------------------------------------------ spec 18 (1.7.0)
  -- Needs the migration 20261223001200_manage_own_exercises.sql. Before it is run, ME1-ME12 FAIL by design
  -- (the function and the column grants are missing): run this file before and after the migration.
  -- Every check is rolled back.
  -- Setups that need a logged set save today's workout through save_workout as the editor role (the current
  -- week is never locked); the checks themselves run as role authenticated so grants and RLS apply.
  t := 'ME1 own unused exercise: weighted -> bodyweight with + kg in one update';
  begin
    set local role authenticated; perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', a), true);
    insert into public.exercises (name, kind) values ('ME1 Test lift', 'weighted') returning id into ex2;
    update public.exercises set kind = 'bodyweight', allows_added_weight = true where id = ex2;
    get diagnostics n = row_count;
    select count(*) into n2 from public.exercises where id = ex2 and kind = 'bodyweight' and allows_added_weight;
    ok := n = 1 and n2 = 1; detail := format('rows updated %s, row now bodyweight + kg %s', n, n2);
    raise exception using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
    when others then ok := false; detail := sqlerrm;
  end;
  res := res || array[t, ok::text, detail];

  t := 'ME2 logged exercise: type change refused (exercise_type_locked), row unchanged';
  begin
    set local role authenticated; perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', a), true);
    insert into public.exercises (name, kind) values ('ME2 Test push', 'bodyweight') returning id into ex2;
    reset role; perform set_config('request.jwt.claims', format('{"sub":"%s"}', a), true);
    perform public.save_workout(pg_temp.cw('c0ffee00-0000-4000-8000-000000001801', ex2, '{"reps": 5}'));
    set local role authenticated; perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', a), true);
    s := 'no error';
    begin
      update public.exercises set kind = 'timed' where id = ex2;
    exception when others then s := sqlstate || ' ' || sqlerrm; end;
    select count(*) into n from public.exercises where id = ex2 and kind = 'bodyweight';
    ok := s = 'P0001 exercise_type_locked' and n = 1; detail := format('%s; row still bodyweight %s', s, n);
    raise exception using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
    when others then ok := false; detail := sqlerrm;
  end;
  res := res || array[t, ok::text, detail];

  -- "Same exercise" as ME2 cannot hold literally (a weighted exercise cannot have + kg), so a
  -- bodyweight exercise with one logged set is used here as well.
  t := 'ME3 logged exercise: + kg off -> on allowed, on -> off refused';
  begin
    set local role authenticated; perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', a), true);
    insert into public.exercises (name, kind) values ('ME3 Test pull', 'bodyweight') returning id into ex2;
    reset role; perform set_config('request.jwt.claims', format('{"sub":"%s"}', a), true);
    perform public.save_workout(pg_temp.cw('c0ffee00-0000-4000-8000-000000001802', ex2, '{"reps": 5}'));
    set local role authenticated; perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', a), true);
    update public.exercises set allows_added_weight = true where id = ex2;
    get diagnostics n = row_count;
    s := 'no error';
    begin
      update public.exercises set allows_added_weight = false where id = ex2;
    exception when others then s := sqlstate || ' ' || sqlerrm; end;
    select count(*) into n2 from public.exercises where id = ex2 and allows_added_weight;
    ok := n = 1 and s = 'P0001 exercise_type_locked' and n2 = 1;
    detail := format('turned on: %s row; turning off: %s; still on %s', n, s, n2);
    raise exception using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
    when others then ok := false; detail := sqlerrm;
  end;
  res := res || array[t, ok::text, detail];

  t := 'ME4 unused strength -> cardio needs kind, muscle_group and cardio_metric together';
  begin
    set local role authenticated; perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', a), true);
    insert into public.exercises (name, kind) values ('ME4 Test one', 'weighted') returning id into ex2;
    insert into public.exercises (name, kind) values ('ME4 Test two', 'weighted') returning id into ex3;
    update public.exercises set kind = 'cardio', muscle_group = 'cardio', cardio_metric = 'km_pace' where id = ex2;
    get diagnostics n = row_count;
    s := 'no error';
    begin   -- without muscle_group the cardio group check fails
      update public.exercises set kind = 'cardio', cardio_metric = 'km_pace' where id = ex3;
    exception when others then s := sqlstate; end;
    ok := n = 1 and s = '23514'; detail := format('full update rows %s; without muscle_group: %s (23514 = check violation)', n, s);
    raise exception using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
    when others then ok := false; detail := sqlerrm;
  end;
  res := res || array[t, ok::text, detail];

  t := 'ME5 kind of a global exercise and of B''s own exercise: 0 rows updated for A';
  begin
    set local role authenticated; perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', b), true);
    insert into public.exercises (name, kind) values ('ME5 B private', 'weighted') returning id into ex2;
    perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', a), true);
    update public.exercises set kind = 'bodyweight' where id = ex;
    get diagnostics n = row_count;
    update public.exercises set kind = 'bodyweight' where id = ex2;
    get diagnostics n2 = row_count;
    ok := n = 0 and n2 = 0; detail := format('global rows updated %s, B''s rows updated %s', n, n2);
    raise exception using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
    when others then ok := false; detail := sqlerrm;
  end;
  res := res || array[t, ok::text, detail];

  t := 'ME6 delete_own_exercise on an unused exercise removes it, its favourite and its routine row';
  begin
    set local role authenticated; perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', a), true);
    insert into public.exercises (name, kind) values ('ME6 Test delete', 'weighted') returning id into ex2;
    perform public.set_exercise_favourite(ex2, true);
    insert into public.routines (name) values ('ME6 Test routine') returning id into me_r;
    insert into public.routine_exercises (routine_id, position, exercise_id, target_sets) values (me_r, 0, ex2, 3);
    -- The setup must have worked, or "0 / 0" below could pass for another reason
    select count(*) into m1 from public.exercise_favourites where exercise_id = ex2;
    select count(*) into m2 from public.routine_exercises where exercise_id = ex2;
    perform public.delete_own_exercise(ex2);
    select count(*) into n from public.exercises where id = ex2;
    select count(*) into n2 from public.exercise_favourites where exercise_id = ex2;
    select count(*) into k from public.routine_exercises where exercise_id = ex2;
    ok := m1 = 1 and m2 = 1 and n = 0 and n2 = 0 and k = 0;
    detail := format('before: favourite rows %s, routine rows %s; after: exercise rows %s, favourite rows %s, routine rows %s', m1, m2, n, n2, k);
    raise exception using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
    when others then ok := false; detail := sqlerrm;
  end;
  res := res || array[t, ok::text, detail];

  t := 'ME7 delete_own_exercise on a logged exercise: exercise_in_use, row intact';
  begin
    set local role authenticated; perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', a), true);
    insert into public.exercises (name, kind) values ('ME7 Test logged', 'bodyweight') returning id into ex2;
    reset role; perform set_config('request.jwt.claims', format('{"sub":"%s"}', a), true);
    perform public.save_workout(pg_temp.cw('c0ffee00-0000-4000-8000-000000001803', ex2, '{"reps": 5}'));
    set local role authenticated; perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', a), true);
    s := 'no error';
    begin
      perform public.delete_own_exercise(ex2);
    exception when others then s := sqlstate || ' ' || sqlerrm; end;
    select count(*) into n from public.exercises where id = ex2;
    ok := s = 'P0001 exercise_in_use' and n = 1; detail := format('%s; exercise rows %s', s, n);
    raise exception using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
    when others then ok := false; detail := sqlerrm;
  end;
  res := res || array[t, ok::text, detail];

  t := 'ME8 delete_own_exercise on B''s exercise and on a global one: returns, both intact';
  begin
    set local role authenticated; perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', b), true);
    insert into public.exercises (name, kind) values ('ME8 B private', 'weighted') returning id into ex2;
    perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', a), true);
    s := 'no error';
    begin
      perform public.delete_own_exercise(ex2);
      perform public.delete_own_exercise(ex);
    exception when others then s := sqlstate || ' ' || sqlerrm; end;
    select count(*) into n from public.exercises where id = ex;
    perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', b), true);
    select count(*) into n2 from public.exercises where id = ex2;
    ok := s = 'no error' and n = 1 and n2 = 1; detail := format('%s; global rows %s, B''s rows %s', s, n, n2);
    raise exception using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
    when others then ok := false; detail := sqlerrm;
  end;
  res := res || array[t, ok::text, detail];

  t := 'ME9 delete_own_exercise twice: the second call returns quietly';
  begin
    set local role authenticated; perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', a), true);
    insert into public.exercises (name, kind) values ('ME9 Test twice', 'weighted') returning id into ex2;
    perform public.delete_own_exercise(ex2);
    s := 'no error';
    begin
      perform public.delete_own_exercise(ex2);
    exception when others then s := sqlstate || ' ' || sqlerrm; end;
    select count(*) into n from public.exercises where id = ex2;
    ok := s = 'no error' and n = 0; detail := format('second call: %s; exercise rows %s', s, n);
    raise exception using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
    when others then ok := false; detail := sqlerrm;
  end;
  res := res || array[t, ok::text, detail];

  t := 'ME10 anon cannot execute delete_own_exercise; nobody has a table DELETE grant';
  -- In a block like the others: before the migration the function does not exist, and the check must FAIL, not abort the run
  begin
    select (has_function_privilege('anon', 'public.delete_own_exercise(uuid)', 'EXECUTE')::int
          + has_table_privilege('authenticated', 'public.exercises', 'DELETE')::int
          + has_table_privilege('anon', 'public.exercises', 'DELETE')::int) into n;
    ok := n = 0 and has_function_privilege('authenticated', 'public.delete_own_exercise(uuid)', 'EXECUTE');
    detail := format('forbidden grants found %s', n);
  exception when others then ok := false; detail := sqlerrm;
  end;
  res := res || array[t, ok::text, detail];

  t := 'ME11 exercise_type_guard is a trigger function only (not executable through the API)';
  begin
    select (has_function_privilege('authenticated', 'private.exercise_type_guard()', 'EXECUTE')::int
          + has_function_privilege('anon', 'private.exercise_type_guard()', 'EXECUTE')::int) into n;
    select count(*) into n2 from pg_trigger
    where tgrelid = 'public.exercises'::regclass and tgname = 'exercises_type_guard' and not tgisinternal;
    -- Both new functions run as definer, so a lost fixed search_path would be a real hole
    select count(*) into k from pg_proc p
    where p.oid in ('private.exercise_type_guard()'::regprocedure, 'public.delete_own_exercise(uuid)'::regprocedure)
      and p.prosecdef and p.proconfig = array['search_path=""'];
    ok := n = 0 and n2 = 1 and k = 2;
    detail := format('API execute grants %s; trigger rows %s; definer functions with search_path %s of 2', n, n2, k);
  exception when others then ok := false; detail := sqlerrm;
  end;
  res := res || array[t, ok::text, detail];

  -- What release 1.6.x still sends for a LOGGED own exercise must keep working: rename + regroup, archive,
  -- restore, and an unchanged kind (the guard compares values, not the SET list).
  t := 'ME12 logged own exercise: rename, regroup, archive, restore and unchanged kind still pass';
  begin
    set local role authenticated; perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', a), true);
    insert into public.exercises (name, kind) values ('ME12 Test logged', 'bodyweight') returning id into ex2;
    reset role; perform set_config('request.jwt.claims', format('{"sub":"%s"}', a), true);
    perform public.save_workout(pg_temp.cw('c0ffee00-0000-4000-8000-000000001804', ex2, '{"reps": 5}'));
    set local role authenticated; perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', a), true);
    s := 'no error'; k := 0;
    begin
      update public.exercises set name = 'ME12 Renamed', muscle_group = 'core' where id = ex2;
      get diagnostics n = row_count; k := k + n;
      update public.exercises set archived_at = now() where id = ex2;
      get diagnostics n = row_count; k := k + n;
      update public.exercises set archived_at = null where id = ex2;
      get diagnostics n = row_count; k := k + n;
      update public.exercises set kind = 'bodyweight' where id = ex2;
      get diagnostics n = row_count; k := k + n;
    exception when others then s := sqlstate || ' ' || sqlerrm; end;
    select count(*) into n2 from public.exercises
    where id = ex2 and name = 'ME12 Renamed' and muscle_group = 'core' and archived_at is null and kind = 'bodyweight';
    ok := s = 'no error' and k = 4 and n2 = 1; detail := format('%s; rows updated %s of 4; row as expected %s', s, k, n2);
    raise exception using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
    when others then ok := false; detail := sqlerrm;
  end;
  res := res || array[t, ok::text, detail];

  ------------------------------------------------------------------ spec 21 (cardio in Wrapped)
  -- Each check replaces the test users' workouts of the year with its own (rolled back like everything else).
  t := 'WR1 run + ride + swim + HIIT + plank';
  begin
    delete from public.workouts where user_id = a and extract(year from workout_date) = yr;
    perform pg_temp.wset(2101, a, make_date(yr, 3, 2), 'running', 0, null, null, 1800, 5000);
    perform pg_temp.wset(2101, a, make_date(yr, 3, 2), 'plank', 1, null, null, 60, null);
    perform pg_temp.wset(2102, a, make_date(yr, 3, 9), 'running', 0, null, null, 3600, 10000);
    perform pg_temp.wset(2102, a, make_date(yr, 3, 9), 'bench-press', 1, 5, 60, null, null);
    perform pg_temp.wset(2103, a, make_date(yr, 3, 16), 'cycling', 0, null, null, 7200, 40000);
    perform pg_temp.wset(2104, a, make_date(yr, 4, 6), 'swimming', 0, null, null, 1800, 1500);
    perform pg_temp.wset(2105, a, make_date(yr, 4, 13), 'hiit', 0, null, null, 600, null);
    set local role authenticated; perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', a), true);
    j := pg_temp.ws(yr);
    ok := (j ->> 'totalCardioSec')::int = 15000 and (j ->> 'cardioSessions')::int = 5
      and j -> 'monthlyCardioMin' = '[0,0,210,40,0,0,0,0,0,0,0,0]'::jsonb
      and j -> 'strongestCardioMonth' = '{"month": 3, "minutes": 210}'::jsonb
      and jsonb_path_query_array(j, '$.cardioActivities[*].name') = '["Cycling", "Running", "Swimming", "HIIT"]'::jsonb
      and j -> 'cardioActivities' -> 1 = '{"name": "Running", "sessions": 2, "durationSec": 5400}'::jsonb
      and j -> 'topCardioDistance' = '{"name": "Running", "metric": "km_pace", "sessions": 2, "distanceM": 15000}'::jsonb
      and j -> 'longestCardio' = jsonb_build_object('name', 'Running', 'metric', 'km_pace', 'distanceM', 10000, 'date', make_date(yr, 3, 9));
    detail := format('cardio %s s / %s, top %s, longest %s', j ->> 'totalCardioSec', j ->> 'cardioSessions', j -> 'topCardioDistance', j -> 'longestCardio');
    raise exception using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
    when others then ok := false; detail := sqlerrm;
  end;
  res := res || array[t, ok::text, detail];

  t := 'WR2 strength favourites skip cardio, old keys keep it';
  begin
    delete from public.workouts where user_id = a and extract(year from workout_date) = yr;
    perform pg_temp.wset(2111, a, make_date(yr, 3, 2), 'running', 0, null, null, 1800, 5000);
    perform pg_temp.wset(2112, a, make_date(yr, 3, 9), 'running', 0, null, null, 1800, 5000);
    perform pg_temp.wset(2112, a, make_date(yr, 3, 9), 'bench-press', 1, 5, 60, null, null);
    set local role authenticated; perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', a), true);
    j := pg_temp.ws(yr);
    ok := j -> 'favoriteExercise' ->> 'name' = 'Running'
      and j -> 'favoriteStrength' = '{"name": "Bench press", "sessions": 1}'::jsonb
      and jsonb_path_query_array(j, '$.topStrength[*].name') = '["Bench press"]'::jsonb;
    detail := format('favorite %s, strength %s', j -> 'favoriteExercise', j -> 'topStrength');
    raise exception using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
    when others then ok := false; detail := sqlerrm;
  end;
  res := res || array[t, ok::text, detail];

  t := 'WR3 cardio only, own activity, tied months, no distance';
  begin
    delete from public.workouts where user_id = a and extract(year from workout_date) = yr;
    insert into public.exercises (user_id, name, kind, muscle_group, cardio_metric)
    values (a, 'WR3 Skipping', 'cardio', 'cardio', 'time');
    perform pg_temp.wset(2121, a, make_date(yr, 5, 4), 'WR3 Skipping', 0, null, null, 1200, null);
    perform pg_temp.wset(2122, a, make_date(yr, 6, 1), 'hiit', 0, null, null, 1200, null);
    set local role authenticated; perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', a), true);
    j := pg_temp.ws(yr);
    ok := (j ->> 'cardioSessions')::int = 2 and j -> 'strongestCardioMonth' = 'null'::jsonb
      and jsonb_path_query_array(j, '$.cardioActivities[*].name') = '["HIIT", "WR3 Skipping"]'::jsonb
      and j -> 'topCardioDistance' = 'null'::jsonb and j -> 'longestCardio' = 'null'::jsonb
      and j -> 'favoriteStrength' = 'null'::jsonb and j -> 'topStrength' = '[]'::jsonb;
    detail := format('activities %s, best month %s', j -> 'cardioActivities', j -> 'strongestCardioMonth');
    raise exception using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
    when others then ok := false; detail := sqlerrm;
  end;
  res := res || array[t, ok::text, detail];

  t := 'WR4 distance sessions tie: more distance wins';
  begin
    delete from public.workouts where user_id = a and extract(year from workout_date) = yr;
    perform pg_temp.wset(2131, a, make_date(yr, 3, 2), 'swimming', 0, null, null, 900, 1000);
    perform pg_temp.wset(2132, a, make_date(yr, 3, 9), 'running', 0, null, null, 1800, 5000);
    set local role authenticated; perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', a), true);
    j := pg_temp.ws(yr);
    ok := j -> 'topCardioDistance' ->> 'name' = 'Running' and (j -> 'longestCardio' ->> 'distanceM')::int = 5000;
    detail := format('top %s', j -> 'topCardioDistance');
    raise exception using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
    when others then ok := false; detail := sqlerrm;
  end;
  res := res || array[t, ok::text, detail];

  t := 'WR5 strength only: cardio keys empty';
  begin
    delete from public.workouts where user_id = a and extract(year from workout_date) = yr;
    perform pg_temp.wset(2141, a, make_date(yr, 3, 2), 'bench-press', 0, 5, 60, null, null);
    set local role authenticated; perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', a), true);
    j := pg_temp.ws(yr);
    ok := (j ->> 'totalCardioSec')::int = 0 and (j ->> 'cardioSessions')::int = 0
      and j -> 'monthlyCardioMin' = '[0,0,0,0,0,0,0,0,0,0,0,0]'::jsonb
      and j -> 'strongestCardioMonth' = 'null'::jsonb and j -> 'cardioActivities' = '[]'::jsonb
      and j -> 'topCardioDistance' = 'null'::jsonb and j -> 'longestCardio' = 'null'::jsonb
      and j -> 'favoriteStrength' ->> 'name' = 'Bench press';
    detail := format('cardio %s s, activities %s', j ->> 'totalCardioSec', j -> 'cardioActivities');
    raise exception using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
    when others then ok := false; detail := sqlerrm;
  end;
  res := res || array[t, ok::text, detail];

  t := 'WR6 crew: 2 with cardio and 2 lifters give 0';
  begin
    update public.profiles set show_on_dashboard = (id in (a, b, d));
    delete from public.workouts where user_id in (a, b, c, d) and extract(year from workout_date) = yr;
    perform pg_temp.wset(2151, a, make_date(yr, 3, 2), 'running', 0, null, null, 36000, null);
    perform pg_temp.wset(2151, a, make_date(yr, 3, 2), 'bench-press', 1, 10, 200, null, null);
    perform pg_temp.wset(2152, b, make_date(yr, 3, 2), 'running', 0, null, null, 36000, null);
    perform pg_temp.wset(2153, d, make_date(yr, 3, 2), 'bench-press', 0, 10, 200, null, null);
    perform pg_temp.wset(2154, c, make_date(yr, 3, 2), 'running', 0, null, null, 36000, null);
    set local role authenticated; perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', a), true);
    j := pg_temp.wc(yr);
    ok := (j ->> 'members')::int = 3 and (j ->> 'cardioHours')::int = 0 and (j ->> 'liftedKg')::int = 0;
    detail := coalesce(j::text, 'null');
    raise exception using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
    when others then ok := false; detail := sqlerrm;
  end;
  res := res || array[t, ok::text, detail];

  t := 'WR7 crew: 3 contributors, rounded, private member not counted';
  begin
    update public.profiles set show_on_dashboard = (id in (a, b, d));
    delete from public.workouts where user_id in (a, b, c, d) and extract(year from workout_date) = yr;
    perform pg_temp.wset(2161, a, make_date(yr, 3, 2), 'running', 0, null, null, 36000, null);
    perform pg_temp.wset(2161, a, make_date(yr, 3, 2), 'bench-press', 1, 10, 100, null, null);
    perform pg_temp.wset(2162, b, make_date(yr, 3, 2), 'running', 0, null, null, 36000, null);
    perform pg_temp.wset(2162, b, make_date(yr, 3, 2), 'bench-press', 1, 10, 100, null, null);
    perform pg_temp.wset(2163, d, make_date(yr, 3, 2), 'running', 0, null, null, 18000, null);
    perform pg_temp.wset(2163, d, make_date(yr, 3, 2), 'bench-press', 1, 10, 150, null, null);
    perform pg_temp.wset(2164, c, make_date(yr, 3, 2), 'running', 0, null, null, 36000, null);
    perform pg_temp.wset(2164, c, make_date(yr, 3, 2), 'bench-press', 1, 10, 900, null, null);
    set local role authenticated; perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', a), true);
    j := pg_temp.wc(yr);
    -- 25 h -> 20, 3500 kg -> 3000
    ok := (j ->> 'members')::int = 3 and (j ->> 'cardioHours')::int = 20 and (j ->> 'liftedKg')::int = 3000;
    detail := coalesce(j::text, 'null');
    raise exception using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
    when others then ok := false; detail := sqlerrm;
  end;
  res := res || array[t, ok::text, detail];

  t := 'WR8 crew: a set without weight makes nobody a lifter';
  begin
    update public.profiles set show_on_dashboard = (id in (a, b, d));
    delete from public.workouts where user_id in (a, b, c, d) and extract(year from workout_date) = yr;
    perform pg_temp.wset(2171, a, make_date(yr, 3, 2), 'bench-press', 0, 10, 200, null, null);
    perform pg_temp.wset(2172, b, make_date(yr, 3, 2), 'push-up', 0, 10, null, null, null);
    perform pg_temp.wset(2173, d, make_date(yr, 3, 2), 'bench-press', 0, 10, 0, null, null);
    set local role authenticated; perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', a), true);
    j := pg_temp.wc(yr);
    ok := (j ->> 'members')::int = 3 and (j ->> 'liftedKg')::int = 0 and (j ->> 'cardioHours')::int = 0;
    detail := coalesce(j::text, 'null');
    raise exception using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
    when others then ok := false; detail := sqlerrm;
  end;
  res := res || array[t, ok::text, detail];

  -- remove the test functions again (an error would have rolled them back anyway)
  drop function pg_temp.ws(int);
  drop function pg_temp.wc(int);
  drop function if exists pg_temp.get_wrapped_stats(int);
  drop function if exists pg_temp.wrapped_crew_stats(int);

  -- write the results (back as the editor's own role: every sub-transaction above was rolled back)
  for i in 1 .. array_length(res, 1) / 3 loop
    insert into smoke_result (test, result, detail)
    values (res[i * 3 - 2], case when res[i * 3 - 1]::boolean then 'PASS' else 'FAIL' end, res[i * 3]);
  end loop;
end
$smoke$;

select test, result, detail from smoke_result order by nr;
