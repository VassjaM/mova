-- Phase 6: crew dashboard (spec 08 §7, §8). Run after 0500.
-- Other members' training is readable ONLY through crew_overview / crew_member (security definer).
-- They never read body_weight_log, profiles_private, workouts.body_weight_kg or body_weight_at(),
-- and never return titles, notes, times or custom exercise names (spec 08 §7.1, Appendix A C6).

-- ---------- private schema: helpers the API cannot call ----------
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- Crew queries scan one week range across all members
create index if not exists workouts_week_user
  on public.workouts (week_start, user_id);

-- Shared guard: signed in, and the week key is a plausible local Monday (same rule as set_weekly_goal)
create or replace function private.assert_crew_call(p_week_start date)
returns void
language plpgsql
stable
set search_path = ''
as $$
declare
  v_utc date := (now() at time zone 'UTC')::date;
begin
  if (select auth.uid()) is null then
    raise exception 'not_authenticated';
  end if;
  if p_week_start is null
     or extract(isodow from p_week_start) <> 1
     or p_week_start < v_utc - 7
     or p_week_start > v_utc + 1 then
    raise exception 'invalid_week';
  end if;
end;
$$;

-- Record sets of ONE member since p_since. Same rules as public.recent_records (spec 07 §7.6:
-- first session = baseline, strict ">", types weight / e1rm / reps / added / duration), but for a
-- given member, so it must stay unreachable from the API (schema private). Only exercises done
-- since p_since are scanned; their full history decides the baseline. Lifted values only.
-- Keep in sync with recent_records (acceptance 4).
create or replace function private.member_records(p_user uuid, p_since date)
returns table (
  exercise_id uuid, workout_id uuid, workout_date date, created_at timestamptz,
  pr_type text, value numeric, reps int, previous numeric
)
language sql
stable
set search_path = ''
as $$
  with scope as (
    select distinct s.exercise_id
    from public.workout_sets s
    join public.workouts w on w.id = s.workout_id
    where s.user_id = p_user and w.workout_date >= p_since
  ),
  sessions as (
    select
      s.exercise_id, w.id as workout_id, w.workout_date, w.created_at,
      max(s.weight_kg) as top_weight_kg,
      (array_agg(s.reps order by s.weight_kg desc nulls last, s.reps desc))[1] as top_weight_reps,
      max(public.e1rm_kg(s.weight_kg, s.reps)) as best_e1rm_kg,
      max(s.reps) as max_reps,
      max(s.added_weight_kg) as max_added_kg,
      (array_agg(s.reps order by s.added_weight_kg desc nulls last, s.reps desc))[1] as max_added_reps,
      max(s.duration_sec) as max_duration_sec
    from public.workout_sets s
    join public.workouts w on w.id = s.workout_id
    where s.user_id = p_user
      and s.exercise_id in (select sc.exercise_id from scope sc)
    group by s.exercise_id, w.id
  ),
  prior as (
    select x.*,
      count(*) over p as prev_sessions,
      max(x.top_weight_kg) over p as prev_weight,
      max(x.best_e1rm_kg) over p as prev_e1rm,
      max(x.max_reps) over p as prev_reps,
      max(x.max_added_kg) over p as prev_added,
      max(x.max_duration_sec) over p as prev_duration
    from sessions x
    window p as (partition by x.exercise_id
                 order by x.workout_date, x.created_at, x.workout_id
                 rows between unbounded preceding and 1 preceding)
  )
  select r.exercise_id, r.workout_id, r.workout_date, r.created_at,
         t.pr_type, t.value, t.reps, t.previous
  from prior r
  cross join lateral (values
    ('weight',   r.top_weight_kg,              r.top_weight_reps, r.prev_weight,
       r.top_weight_kg > coalesce(r.prev_weight, 0)),
    ('e1rm',     r.best_e1rm_kg,               null::int,         r.prev_e1rm,
       r.best_e1rm_kg > coalesce(r.prev_e1rm, 0)),
    ('reps',     r.max_reps::numeric,          null::int,         r.prev_reps::numeric,
       r.top_weight_kg is null and r.max_duration_sec is null and r.max_reps > coalesce(r.prev_reps, 0)),
    ('added',    r.max_added_kg,               r.max_added_reps,  r.prev_added,
       r.max_added_kg > coalesce(r.prev_added, 0)),
    ('duration', r.max_duration_sec::numeric,  null::int,         r.prev_duration::numeric,
       r.max_duration_sec > coalesce(r.prev_duration, 0))
  ) as t (pr_type, value, reps, previous, is_pr)
  where r.prev_sessions > 0
    and t.is_pr
    and r.workout_date >= p_since;
$$;

-- ---------- crew_overview (spec 08 §7.3) ----------
-- One row per crew member (every profile). Stats for the caller, and for members who share
-- IF the caller shares too (reciprocity, spec 08 Q12). A non-sharing caller gets names only.
-- Arrays: index 1 = the week of p_week_start, 2 = the week before, … 12. A count is null for weeks
-- that ended before the member joined. Lifted weight only (never body weight).
create or replace function public.crew_overview(p_week_start date)
returns table (
  user_id uuid,
  username text,
  display_name text,
  joined_on date,
  is_me boolean,
  shares boolean,             -- null for others when the caller does not share
  week_counts int[],          -- workouts per week, 12 weeks, newest first
  week_goals smallint[],      -- goal in effect per week (history), null = none
  week_sets int,              -- sets this week
  week_lifted_kg numeric,     -- lifted weight this week: weight × reps, extra weight × reps
  week_prs int,               -- record sessions this week (exercise × workout)
  last_workout_date date,     -- latest workout date (any week)
  prev_workout_date date      -- latest workout date before this week (BACK AT IT)
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_uid uuid := (select auth.uid());
  v_caller_shares boolean;
begin
  perform private.assert_crew_call(p_week_start);

  select p.show_on_dashboard into v_caller_shares
  from public.profiles p where p.id = v_uid;
  -- no profile row = not sharing (fail closed): a null here would make the checks below pass
  v_caller_shares := coalesce(v_caller_shares, false);

  return query
  with members as (
    select p.id, p.username, p.display_name,
           (p.created_at at time zone 'UTC')::date as joined_on,
           p.id = v_uid as is_me,
           -- even the sharing flag of others stays hidden from a non-sharing caller
           case when p.id = v_uid or v_caller_shares then p.show_on_dashboard end as shares,
           -- own numbers always; others only when both sides share (reciprocity)
           (p.id = v_uid or (v_caller_shares and p.show_on_dashboard)) as visible
    from public.profiles p
  ),
  weeks as (
    select k.i, p_week_start - 7 * k.i as week_start
    from generate_series(0, 11) as k (i)
  ),
  counts as (
    select w.user_id as uid, w.week_start, count(*)::int as n
    from public.workouts w
    where w.week_start between p_week_start - 77 and p_week_start
    group by w.user_id, w.week_start
  ),
  this_week as (
    select w.user_id as uid,
           count(s.id)::int as sets,
           -- lifted weight only; body weight is never part of a crew number
           coalesce(sum(coalesce(s.weight_kg, s.added_weight_kg, 0) * coalesce(s.reps, 0)), 0) as lifted
    from public.workouts w
    join public.workout_sets s on s.workout_id = w.id
    where w.week_start = p_week_start
    group by w.user_id
  )
  select
    m.id, m.username, m.display_name, m.joined_on, m.is_me, m.shares,
    case when m.visible then (
      select array_agg(case when k.week_start + 6 >= m.joined_on then coalesce(c.n, 0) end
                       order by k.i)
      from weeks k
      left join counts c on c.uid = m.id and c.week_start = k.week_start
    ) end,
    case when m.visible then (
      select array_agg((select g.target
                          from public.weekly_goals g
                         where g.user_id = m.id and g.week_start <= k.week_start
                         order by g.week_start desc
                         limit 1)
                       order by k.i)
      from weeks k
    ) end,
    case when m.visible then coalesce(t.sets, 0) end,
    case when m.visible then coalesce(t.lifted, 0) end,
    case when m.visible then (
      select count(distinct (r.exercise_id, r.workout_id))::int
      from private.member_records(m.id, p_week_start) r
    ) end,
    case when m.visible then (
      select max(w.workout_date) from public.workouts w where w.user_id = m.id
    ) end,
    case when m.visible then (
      select max(w.workout_date) from public.workouts w
       where w.user_id = m.id and w.week_start < p_week_start
    ) end
  from members m
  left join this_week t on t.uid = m.id
  order by m.is_me desc, m.username;
end;
$$;

-- ---------- crew_member (spec 08 §7.4) ----------
-- Extras for one member's sheet: this week's training days, sets per muscle group this week,
-- and recent records (since 4 weeks before this week). The 12-week arrays come from crew_overview.
-- null = no such member; {"locked": true} = the CALLER does not share and asks for someone else
-- (reciprocity, spec 08 Q12); {"shares": false} = the member does not share (and is not the caller).
-- Every key is built explicitly: no titles, notes, times, created_at or custom exercise names.
create or replace function public.crew_member(p_username text, p_week_start date)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_caller_shares boolean;
  v_id uuid;
  v_shares boolean;
begin
  perform private.assert_crew_call(p_week_start);

  select p.show_on_dashboard into v_caller_shares
  from public.profiles p where p.id = v_uid;
  -- no profile row = not sharing (fail closed): a null here would make the checks below pass
  v_caller_shares := coalesce(v_caller_shares, false);

  select p.id, p.show_on_dashboard
    into v_id, v_shares
  from public.profiles p
  where p.username = lower(btrim(p_username));

  if v_id is null then
    return null;
  end if;
  if v_id <> v_uid and not v_caller_shares then
    return jsonb_build_object('locked', true);           -- reciprocity: no data, not even "shares"
  end if;
  if v_id <> v_uid and not v_shares then
    return jsonb_build_object('shares', false);
  end if;

  return jsonb_build_object(
    'shares', true,

    -- This week's training days (lifted weight only)
    'days', coalesce((
      select jsonb_agg(jsonb_build_object(
               'date', d.workout_date,
               'workouts', d.workouts,
               'sets', d.sets,
               'lifted_kg', d.lifted,
               'muscle_groups', d.groups)
             order by d.workout_date)
      from (
        select w.workout_date,
               count(distinct w.id)::int as workouts,
               count(s.id)::int as sets,
               coalesce(sum(coalesce(s.weight_kg, s.added_weight_kg, 0) * coalesce(s.reps, 0)), 0) as lifted,
               -- main muscle groups of the day, most sets first (ties: catalog order)
               (select array_agg(g.muscle_group order by g.n desc, g.sort_order)
                  from (select e.muscle_group, mg.sort_order, count(*) as n
                          from public.workout_sets s2
                          join public.workouts w2 on w2.id = s2.workout_id
                          join public.exercises e on e.id = s2.exercise_id
                          join public.muscle_groups mg on mg.key = e.muscle_group
                         where w2.user_id = v_id and w2.workout_date = w.workout_date
                         group by e.muscle_group, mg.sort_order) g) as groups
        from public.workouts w
        join public.workout_sets s on s.workout_id = w.id
        where w.user_id = v_id and w.week_start = p_week_start
        group by w.workout_date
      ) d), '[]'::jsonb),

    -- Sets per main muscle group this week (null group = "Other")
    'muscle_sets', coalesce((
      select jsonb_agg(jsonb_build_object('muscle_group', x.muscle_group, 'sets', x.sets)
                       order by x.sort_order nulls last)
      from (
        select e.muscle_group, mg.sort_order, count(*)::int as sets
        from public.workout_sets s
        join public.workouts w on w.id = s.workout_id
        join public.exercises e on e.id = s.exercise_id
        left join public.muscle_groups mg on mg.key = e.muscle_group
        where w.user_id = v_id and w.week_start = p_week_start
        group by e.muscle_group, mg.sort_order
      ) x), '[]'::jsonb),

    -- Newest 5 record sessions since 4 weeks before this week; one per exercise and workout
    -- (first type in the order weight, e1rm, reps, added, duration). Custom exercise names stay private.
    'records', coalesce((
      select jsonb_agg(jsonb_build_object(
               'exercise_name', r.exercise_name,
               'date', r.workout_date,
               'pr_type', r.pr_type,
               'value', r.value,
               'reps', r.reps,
               'previous', r.previous)
             order by r.workout_date desc, r.created_at desc)
      from (
        select * from (
          select distinct on (x.exercise_id, x.workout_id)
                 case when e.user_id is null then e.name end as exercise_name,
                 x.workout_date, x.created_at, x.pr_type, x.value, x.reps, x.previous
          from private.member_records(v_id, p_week_start - 28) x
          join public.exercises e on e.id = x.exercise_id
          order by x.exercise_id, x.workout_id,
                   array_position(array['weight', 'e1rm', 'reps', 'added', 'duration'], x.pr_type)
        ) one_per_session
        order by one_per_session.workout_date desc, one_per_session.created_at desc
        limit 5
      ) r), '[]'::jsonb)
  );
end;
$$;

-- ---------- grants (spec 08 §8.1) ----------
-- Helpers: unreachable from the API (no schema usage, no execute)
revoke all on all functions in schema private from public, anon, authenticated;

-- Crew RPCs: signed-in members only
revoke all on function public.crew_overview(date) from public, anon;
grant execute on function public.crew_overview(date) to authenticated;
revoke all on function public.crew_member(text, date) from public, anon;
grant execute on function public.crew_member(text, date) to authenticated;
