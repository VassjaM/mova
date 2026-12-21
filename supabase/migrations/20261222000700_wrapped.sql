-- Phase 7: Wrapped (spec 09 §9). Run after 0600. No table, column, index or policy change;
-- every statement is idempotent (create or replace).
--
-- Both functions open with the SAME inline window guard (spec 09 §9.0): signed in, a plausible year,
-- and now() inside the widest real-world window of that year (UTC+14 start, UTC-12 end).
-- Keep the two guards in sync. There is no helper on purpose: no new grants on schema private.
--
-- Neither function reads the owner-only volume functions, the private profile table, per-workout
-- snapshots, times, titles or notes (spec 09 §10.2 W1, Appendix A W5 scans the sources).

-- ---------- get_wrapped_stats (own numbers, security invoker) ----------
create or replace function public.get_wrapped_stats(p_year int)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_from date;
  v_to date;
  v_result jsonb;
begin
  -- window guard (keep in sync with wrapped_crew_stats)
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;
  if p_year is null or p_year < 2026 or p_year > 9000
     or now() < ((p_year::text || '-12-01 00:00:00+14')::timestamptz)
     or now() >= (((p_year + 1)::text || '-02-01 00:00:00-12')::timestamptz) then
    raise exception 'wrapped_closed';
  end if;

  v_from := make_date(p_year, 1, 1);
  v_to := make_date(p_year, 12, 31);

  with
  yw as (            -- the year's workouts (workout_date in the year)
    select w.id, w.workout_date, w.created_at
    from public.workouts w
    where w.user_id = v_uid and w.workout_date between v_from and v_to
  ),
  ys as (            -- their sets, with the exercise
    select s.workout_id, s.exercise_id, s.reps, s.weight_kg, s.added_weight_kg, s.duration_sec,
           s.position, s.set_number, yw.workout_date,
           e.name as exercise_name, e.muscle_group
    from public.workout_sets s
    join yw on yw.id = s.workout_id
    join public.exercises e on e.id = s.exercise_id
    where s.user_id = v_uid
  ),
  -- weeks by the ISO rule: a week belongs to the year when its Thursday is in it
  weeks as (
    select w.week_start, count(*)::int as n
    from public.workouts w
    where w.user_id = v_uid and (w.week_start + 3) between v_from and v_to
    group by w.week_start
  ),
  streaks as (
    select count(*)::int as len
    from (
      select week_start,
             week_start - (row_number() over (order by week_start) * 7)::int as grp
      from weeks
    ) g
    group by g.grp
    order by len desc
    limit 1
  ),
  goals_met as (
    select count(*)::int as n
    from weeks k
    where coalesce((
      select g.target
      from public.weekly_goals g
      where g.user_id = v_uid and g.week_start <= k.week_start
      order by g.week_start desc
      limit 1
    ), 2147483647) <= k.n
  ),
  ex as (
    select s.exercise_id, s.exercise_name,
           count(distinct s.workout_id)::int as sessions,
           count(*)::int as sets
    from ys s
    group by s.exercise_id, s.exercise_name
  ),
  ex_ranked as (
    select e.*, row_number() over (order by e.sessions desc, e.sets desc, e.exercise_name) as rn
    from ex e
  ),
  groups as (
    select coalesce(mg.label, 'Other') as label, count(*)::int as sets,
           coalesce(mg.sort_order, 32767) as sort_order
    from ys s
    left join public.muscle_groups mg on mg.key = s.muscle_group
    group by coalesce(mg.label, 'Other'), coalesce(mg.sort_order, 32767)
  ),
  months as (
    select m.i, count(yw.id)::int as n
    from generate_series(1, 12) as m (i)
    left join yw on extract(month from yw.workout_date)::int = m.i
    group by m.i
  ),
  weekdays as (
    select d.i, count(yw.id)::int as n
    from generate_series(1, 7) as d (i)
    left join yw on extract(isodow from yw.workout_date)::int = d.i
    group by d.i
  ),
  heaviest as (
    select s.exercise_name, s.weight_kg, coalesce(s.reps, 0) as reps, s.workout_date
    from ys s
    where s.weight_kg is not null and s.weight_kg > 0
    order by s.weight_kg desc, s.reps desc nulls last, s.workout_date
    limit 1
  ),
  first_w as (
    select yw.id, yw.workout_date
    from yw
    order by yw.workout_date, yw.created_at
    limit 1
  ),
  records as (
    select count(distinct (r.exercise_id, r.workout_id))::int as n
    from public.recent_records(v_from) r
    where r.workout_date <= v_to
  )
  select jsonb_build_object(
    'year', p_year,
    'firstYear', coalesce((
      select (p.created_at at time zone 'UTC')::date between v_from and v_to
      from public.profiles p where p.id = v_uid
    ), false),
    'totalWorkouts', (select count(*) from yw),
    'trainingDays', (select count(distinct workout_date) from yw),
    'activeWeeks', (select count(*) from weeks),
    'activeMonths', (select count(*) from months where n > 0),
    'longestWeekStreak', coalesce((select len from streaks), 0),
    'goalWeeksMet', (select n from goals_met),
    'totalSets', (select count(*) from ys),
    'totalReps', coalesce((select sum(reps) from ys), 0)::bigint,
    -- lifted weight only: weight x reps, or the extra weight x reps (never the member weight)
    'totalLiftedKg', round(coalesce((
      select sum(coalesce(weight_kg, added_weight_kg, 0) * coalesce(reps, 0)) from ys
    ), 0))::bigint,
    'totalHoldSec', coalesce((select sum(duration_sec) from ys), 0)::bigint,
    'exerciseCount', (select count(*) from ex),
    'favoriteExercise', (
      select jsonb_build_object('name', e.exercise_name, 'sessions', e.sessions)
      from ex_ranked e where e.rn = 1
    ),
    'topExercises', coalesce((
      select jsonb_agg(jsonb_build_object('name', e.exercise_name, 'sessions', e.sessions) order by e.rn)
      from ex_ranked e where e.rn <= 5
    ), '[]'::jsonb),
    'topMuscleGroups', coalesce((
      select jsonb_agg(jsonb_build_object('label', g.label, 'sets', g.sets)
                       order by g.sets desc, g.sort_order, g.label)
      from (select * from groups order by sets desc, sort_order, label limit 5) g
    ), '[]'::jsonb),
    'monthlyWorkouts', (select jsonb_agg(n order by i) from months),
    -- a tie for the maximum has no clear winner: null
    'strongestMonth', (
      select jsonb_build_object('month', m.i, 'workouts', m.n)
      from months m
      where m.n > 0 and m.n = (select max(n) from months)
        and (select count(*) from months x where x.n = m.n) = 1
    ),
    'weekdayWorkouts', (select jsonb_agg(n order by i) from weekdays),
    'favoriteWeekday', (
      select jsonb_build_object('isodow', d.i, 'workouts', d.n)
      from weekdays d
      where d.n > 0 and d.n = (select max(n) from weekdays)
        and (select count(*) from weekdays x where x.n = d.n) = 1
    ),
    'heaviestLift', (
      select jsonb_build_object('exerciseName', h.exercise_name, 'weightKg', h.weight_kg,
                                'reps', h.reps, 'date', h.workout_date)
      from heaviest h
    ),
    'recordsCount', (select n from records),
    'firstWorkout', (
      select jsonb_build_object('date', f.workout_date, 'exerciseName', (
        select e.name
        from public.workout_sets s
        join public.exercises e on e.id = s.exercise_id
        where s.workout_id = f.id and s.user_id = v_uid
        order by s.position, s.set_number
        limit 1
      ))
      from first_w f
    )
  ) into v_result;

  return v_result;
end;
$$;

-- ---------- wrapped_crew_stats (rounded crew totals, security definer) ----------
-- Only for a caller who shares; null for fewer than 3 sharing members with a workout in the year.
-- Returns exactly { members, workouts, liftedKg }: no ids, names, per-member values or dates.
create or replace function public.wrapped_crew_stats(p_year int)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_shares boolean;
  v_members int;
  v_workouts bigint;
  v_lifted numeric;
begin
  -- window guard (keep in sync with get_wrapped_stats)
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;
  if p_year is null or p_year < 2026 or p_year > 9000
     or now() < ((p_year::text || '-12-01 00:00:00+14')::timestamptz)
     or now() >= (((p_year + 1)::text || '-02-01 00:00:00-12')::timestamptz) then
    raise exception 'wrapped_closed';
  end if;

  -- reciprocity; no profile row = not sharing (fail closed)
  select coalesce(p.show_on_dashboard, false) into v_shares
  from public.profiles p where p.id = v_uid;
  if not coalesce(v_shares, false) then
    return null;
  end if;

  select count(distinct w.user_id), count(*)
  into v_members, v_workouts
  from public.workouts w
  join public.profiles p on p.id = w.user_id and p.show_on_dashboard
  where w.workout_date between make_date(p_year, 1, 1) and make_date(p_year, 12, 31);

  -- too few people: the totals could identify one person
  if v_members < 3 then
    return null;
  end if;

  select coalesce(sum(coalesce(s.weight_kg, s.added_weight_kg, 0) * coalesce(s.reps, 0)), 0)
  into v_lifted
  from public.workouts w
  join public.profiles p on p.id = w.user_id and p.show_on_dashboard
  join public.workout_sets s on s.workout_id = w.id
  where w.workout_date between make_date(p_year, 1, 1) and make_date(p_year, 12, 31);

  return jsonb_build_object(
    'members', v_members,
    'workouts', (floor(v_workouts / 10.0) * 10)::bigint,
    'liftedKg', (floor(v_lifted / 1000.0) * 1000)::bigint
  );
end;
$$;

-- ---------- grants ----------
revoke all on function public.get_wrapped_stats(int) from public, anon;
grant execute on function public.get_wrapped_stats(int) to authenticated;
revoke all on function public.wrapped_crew_stats(int) from public, anon;
grant execute on function public.wrapped_crew_stats(int) to authenticated;
