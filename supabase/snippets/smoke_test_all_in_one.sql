-- MOVA smoke tests phase 6 (crew), phase 7 (Wrapped), invites clear: ALL IN ONE.
-- Paste everything into the Supabase SQL Editor and press Run once. Result: one table with PASS / FAIL.
-- Nothing is changed: every check runs in its own sub-transaction that is always rolled back.
-- Fill in the 4 UUIDs and <MONDAY> in the declare block. Wrapped checks only pass inside the window (1 Dec - 31 Jan).
-- The editor warns about destructive operations and RLS on the temp table: choose "Run without RLS".
-- Year literals (2025, 2026, 2027) and '2026-01-01'..'2026-12-31' assume the 2026 window: shift them by one per year.

create temp table if not exists smoke_result (nr serial, test text, result text, detail text);
truncate smoke_result;

do $smoke$
declare
  a uuid := '<ADMIN_UUID>';  -- admin, shares (A)
  b uuid := '<B_UUID>';  -- B: a sharing member with at least 1 workout this week
  c uuid := '<C_UUID>';  -- C: a member with show_on_dashboard = false and 1 workout
  d uuid := '<D_UUID>';  -- D: a third sharing member (with a workout this year: W3 checks rounded totals, without: null)
  noprof uuid := '00000000-0000-4000-8000-000000000000';
  mon date := '<MONDAY>';  -- current Monday, 'YYYY-MM-DD'
  ub text; uc text;
  ex uuid;
  res text[] := '{}';
  t text; ok boolean; detail text;
  n bigint; n2 bigint; x numeric; y numeric; j jsonb; j2 jsonb; j3 jsonb;
  d_trained boolean;
begin
  select username into ub from public.profiles where id = b;
  select username into uc from public.profiles where id = c;
  select id into ex from public.exercises where user_id is null and kind = 'weighted' order by name limit 1;
  select exists (select 1 from public.workouts where user_id = d and workout_date between '2026-01-01' and '2026-12-31') into d_trained;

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
    and p.prosrc ~* '(body_weight|profiles_private|workout_summaries|training_days|exercise_progress|exercise_records|recent_records|\.title|\.note|started_at|finished_at|logged_at|time_zone)';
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
    j := public.get_wrapped_stats(2026);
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
    set local role authenticated; perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', a), true);
    j := public.wrapped_crew_stats(2026);
    if d_trained then
      ok := j is not null
        and (select array_agg(k order by k) from jsonb_object_keys(j) k) = array['liftedKg', 'members', 'workouts']
        and (j ->> 'workouts')::numeric % 10 = 0 and (j ->> 'liftedKg')::numeric % 1000 = 0;
      detail := 'test1 trained, expect rounded totals: ' || coalesce(j::text, 'null');
    else
      ok := j is null;
      detail := 'test1 has no 2026 workout, so only 2 sharing members trained: expect null, got ' || coalesce(j::text, 'null');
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
    j := public.wrapped_crew_stats(2026);
    ok := j is null; detail := coalesce(j::text, 'null');
    raise exception using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
    when others then ok := false; detail := sqlerrm;
  end;
  res := res || array[t, ok::text, detail];

  t := 'W4 private member gets no crew totals';
  begin
    set local role authenticated; perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', c), true);
    j := public.wrapped_crew_stats(2026);
    ok := j is null; detail := coalesce(j::text, 'null');
    raise exception using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
    when others then ok := false; detail := sqlerrm;
  end;
  res := res || array[t, ok::text, detail];

  t := 'W4b no profile row gets no crew totals';
  begin
    set local role authenticated; perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', noprof), true);
    j := public.wrapped_crew_stats(2026);
    ok := j is null; detail := coalesce(j::text, 'null');
    raise exception using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
    when others then ok := false; detail := sqlerrm;
  end;
  res := res || array[t, ok::text, detail];

  t := 'W5 Wrapped source has no body weight / times';
  select count(*) into n from pg_proc p join pg_namespace ns on ns.oid = p.pronamespace
  where ns.nspname = 'public' and p.proname in ('get_wrapped_stats', 'wrapped_crew_stats')
    and p.prosrc ~* '(body_weight|profiles_private|logged_at|started_at|finished_at|time_zone|\.title|\.note|workout_summaries|training_days|exercise_progress|exercise_records)';
  res := res || array[t, (n = 0)::text, n || ' matches'];

  t := 'W6 Wrapped kg = lifted-only sum';
  begin
    select round(coalesce(sum(coalesce(s.weight_kg, s.added_weight_kg, 0) * coalesce(s.reps, 0)), 0)) into y
      from public.workout_sets s join public.workouts w on w.id = s.workout_id
      where w.user_id = a and w.workout_date between '2026-01-01' and '2026-12-31';
    set local role authenticated; perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', a), true);
    x := (public.get_wrapped_stats(2026) ->> 'totalLiftedKg')::numeric;
    ok := x = y; detail := format('wrapped %s, direct %s', x, y);
    raise exception using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
    when others then ok := false; detail := sqlerrm;
  end;
  res := res || array[t, ok::text, detail];

  t := 'W7 log then delete leaves Wrapped unchanged';
  begin
    perform set_config('request.jwt.claims', format('{"sub":"%s"}', a), true);
    j := public.get_wrapped_stats(2026);
    perform public.save_workout(jsonb_build_object(
      'id', 'c0ffee00-0000-4000-8000-000000000707', 'workout_date', (now() at time zone 'UTC')::date, 'time_zone', 'UTC',
      'exercises', jsonb_build_array(jsonb_build_object('exercise_id', ex,
        'sets', jsonb_build_array(jsonb_build_object('reps', 5, 'weight_kg', 60, 'added_weight_kg', null, 'duration_sec', null, 'logged_at', now()))))));
    j2 := public.get_wrapped_stats(2026);
    delete from public.workouts where id = 'c0ffee00-0000-4000-8000-000000000707';
    j3 := public.get_wrapped_stats(2026);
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

  -- write the results (back as the editor's own role: every sub-transaction above was rolled back)
  for i in 1 .. array_length(res, 1) / 3 loop
    insert into smoke_result (test, result, detail)
    values (res[i * 3 - 2], case when res[i * 3 - 1]::boolean then 'PASS' else 'FAIL' end, res[i * 3]);
  end loop;
end
$smoke$;

select test, result, detail from smoke_result order by nr;
