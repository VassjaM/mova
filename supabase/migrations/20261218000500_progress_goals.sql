-- Phase 5: weekly goals, routines, body weight log, progress functions (spec 07 §7, §8). Run after 0400.

-- ---------- weekly_goals (history: one row per week in which the goal changed) ----------
-- A row is valid from its week_start on, for every later week, until a newer row replaces it.
-- Goal of week W = target of the row with the latest week_start <= W (spec 07 Q1).
create table if not exists public.weekly_goals (
  user_id uuid not null default auth.uid()
    references public.profiles (id) on delete cascade,
  week_start date not null
    check (extract(isodow from week_start) = 1),        -- always a Monday
  target smallint
    check (target is null or target between 1 and 7),   -- null = no goal from this week on
  updated_at timestamptz not null default now(),
  primary key (user_id, week_start)
);

alter table public.weekly_goals enable row level security;

-- The only write path: the caller's current week only (past goals stay as they were, spec 07 Q2).
-- security definer because there are no table write grants (a member must not rewrite old weeks).
create or replace function public.set_weekly_goal(p_target int, p_week_start date)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_utc date := (now() at time zone 'UTC')::date;
  v_before smallint;                                    -- goal in effect before this week
  v_has_before boolean;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;
  -- The server has no time zone: a local "this week" Monday lies between UTC today - 7 and + 1
  if p_week_start is null
     or extract(isodow from p_week_start) <> 1
     or p_week_start < v_utc - 7
     or p_week_start > v_utc + 1 then
    raise exception 'invalid_week';
  end if;
  if p_target is not null and (p_target < 1 or p_target > 7) then
    raise exception 'invalid_target';
  end if;

  -- A clock-skewed earlier call may have written next week; the newest decision wins
  delete from public.weekly_goals where user_id = v_uid and week_start > p_week_start;

  select g.target, true into v_before, v_has_before
  from public.weekly_goals g
  where g.user_id = v_uid and g.week_start < p_week_start
  order by g.week_start desc
  limit 1;

  if (coalesce(v_has_before, false) and v_before is not distinct from p_target)
     or (not coalesce(v_has_before, false) and p_target is null) then
    -- Net no change this week (e.g. 3 -> 4 -> 3): no row, so no "goal changed" marker
    delete from public.weekly_goals where user_id = v_uid and week_start = p_week_start;
  else
    insert into public.weekly_goals (user_id, week_start, target)
    values (v_uid, p_week_start, p_target)
    on conflict (user_id, week_start)
      do update set target = excluded.target, updated_at = now();
  end if;
end;
$$;

-- ---------- routines (saved exercise lists; rotation_position puts one into the split) ----------
create table if not exists public.routines (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid()
    references public.profiles (id) on delete cascade,
  name text not null
    check (name = btrim(name) and char_length(name) between 1 and 40),
  rotation_position smallint                            -- null = not in the split; 0.. = order in the split
    check (rotation_position is null or rotation_position between 0 and 19),
  created_at timestamptz not null default now(),
  unique (id, user_id),                                 -- target of the composite FK below
  -- Deferred so a reorder can swap positions inside one statement / transaction
  constraint routines_rotation_unique unique (user_id, rotation_position) deferrable initially deferred
);

create unique index if not exists routines_name_per_user
  on public.routines (user_id, lower(name));

create table if not exists public.routine_exercises (
  routine_id uuid not null,
  user_id uuid not null default auth.uid(),
  foreign key (routine_id, user_id)
    references public.routines (id, user_id) on delete cascade,
  -- Deferred like workout_sets.exercise_id (spec 06 §7.2): user deletion has two cascade paths
  exercise_id uuid not null
    references public.exercises (id) deferrable initially deferred,
  position smallint not null check (position between 0 and 29),
  target_sets smallint not null default 3 check (target_sets between 1 and 20),
  primary key (routine_id, position),
  unique (routine_id, exercise_id)
);

alter table public.routines enable row level security;
alter table public.routine_exercises enable row level security;

-- ---------- workouts.routine_id ----------
alter table public.workouts
  add column if not exists routine_id uuid
    references public.routines (id) on delete set null;

create index if not exists workouts_user_routine
  on public.workouts (user_id, workout_date desc, created_at desc)
  where routine_id is not null;

-- Saves one or more routines atomically (editor: one; template: several). Each item:
-- { id: uuid|null (null = new), name, in_split: bool, exercises: [{ exercise_id, target_sets }] }.
-- p_replace_split: true for a template, which becomes the whole split (old split routines stay as free routines).
-- security invoker: RLS applies (own rows; exercises must be global or own, see the insert policy).
create or replace function public.save_routines(p_routines jsonb, p_replace_split boolean default false)
returns uuid[]
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_r jsonb;
  v_e jsonb;
  v_id uuid;
  v_ids uuid[] := '{}';
  v_pos int;
  v_in_split boolean;
  v_current smallint;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;
  if p_replace_split then
    update public.routines set rotation_position = null where user_id = v_uid;
  end if;

  for v_r in select value from jsonb_array_elements(coalesce(p_routines, '[]'::jsonb)) loop
    v_id := (v_r ->> 'id')::uuid;
    v_in_split := coalesce((v_r ->> 'in_split')::boolean, false);

    if v_id is null then
      if (select count(*) from public.routines where user_id = v_uid) >= 20 then
        raise exception 'too_many_routines';
      end if;
      insert into public.routines (name) values (btrim(v_r ->> 'name')) returning id into v_id;
    else
      update public.routines set name = btrim(v_r ->> 'name') where id = v_id;
      if not found then
        raise exception 'routine_not_found';            -- foreign or deleted (RLS hides it)
      end if;
    end if;

    -- Split membership: joining appends at the end, leaving clears the position
    select rotation_position into v_current from public.routines where id = v_id;
    if v_in_split and v_current is null then
      update public.routines
        set rotation_position = (select coalesce(max(rotation_position) + 1, 0)
                                 from public.routines where user_id = v_uid)
        where id = v_id;
    elsif not v_in_split and v_current is not null then
      update public.routines set rotation_position = null where id = v_id;
    end if;

    -- Replace the exercise list
    delete from public.routine_exercises where routine_id = v_id;
    v_pos := 0;
    for v_e in select value from jsonb_array_elements(coalesce(v_r -> 'exercises', '[]'::jsonb)) loop
      insert into public.routine_exercises (routine_id, position, exercise_id, target_sets)
      values (v_id, v_pos, (v_e ->> 'exercise_id')::uuid, coalesce((v_e ->> 'target_sets')::int, 3));
      v_pos := v_pos + 1;
    end loop;
    if v_pos = 0 then
      raise exception 'empty_routine';
    end if;
    v_ids := v_ids || v_id;
  end loop;

  -- Keep split positions compact (0..n-1) after joins and leaves
  update public.routines r set rotation_position = o.n - 1
  from (select id, row_number() over (order by rotation_position) as n
        from public.routines where user_id = v_uid and rotation_position is not null) o
  where r.id = o.id;

  return v_ids;
end;
$$;

-- Sets the split to exactly these routines in this order; every other routine leaves the split.
create or replace function public.set_split_order(p_routine_ids uuid[])
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;
  if coalesce(array_length(p_routine_ids, 1), 0) > 20 then
    raise exception 'too_many_routines';
  end if;
  update public.routines set rotation_position = null
  where user_id = v_uid and not (id = any (coalesce(p_routine_ids, '{}')));
  update public.routines r set rotation_position = o.ord - 1
  from unnest(p_routine_ids) with ordinality as o (id, ord)
  where r.id = o.id and r.user_id = v_uid;
end;
$$;

-- ---------- save_workout: replaced in place (spec 07 §7.3), three changes versus 0400 ----------
-- 1. v_routine in declare, 2. foreign or deleted routine is dropped, 3. routine_id is inserted.
-- Saves a finished workout with all its sets in one transaction (the function call is one
-- statement, so any exception rolls everything back). Idempotent on the client-supplied id.
-- security definer: it is the only write path for workouts and sets (no insert grants), because
-- it is the one place that checks the week lock for the whole workout. Every row gets the
-- caller's id explicitly; the set trigger checks exercise ownership explicitly.
create or replace function public.save_workout(p_workout jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_id uuid := (p_workout ->> 'id')::uuid;
  v_date date := (p_workout ->> 'workout_date')::date;
  v_tz text := p_workout ->> 'time_zone';
  v_started timestamptz := (p_workout ->> 'started_at')::timestamptz;
  v_finished timestamptz := (p_workout ->> 'finished_at')::timestamptz;
  -- Body weight snapshot from the summary (null = not set); range checked by the column
  v_body_weight numeric := (p_workout ->> 'body_weight_kg')::numeric;
  v_routine uuid := (p_workout ->> 'routine_id')::uuid;
  v_week_start date;
  v_local_now timestamp;
  v_first timestamptz;
  v_last timestamptz;
  v_exercise jsonb;
  v_set jsonb;
  v_position int := 0;
  v_number int;
  v_total int := 0;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;
  if v_id is null or v_date is null or v_tz is null then
    raise exception 'invalid_workout';
  end if;

  -- A retry after a lost response: already saved by this user, so it is done (even after the lock)
  if exists (select 1 from public.workouts where id = v_id and user_id = v_uid) then
    return v_id;
  end if;

  if not exists (select 1 from pg_catalog.pg_timezone_names where name = v_tz) then
    raise exception 'invalid_time_zone';
  end if;

  v_week_start := v_date - (extract(isodow from v_date)::int - 1);
  v_local_now := now() at time zone v_tz;

  if v_date > v_local_now::date then
    raise exception 'date_in_future';
  end if;
  -- Week lock with an upload window: a workout whose sets were all logged inside its week
  -- (checked below) may still arrive until the end of the following Sunday (offline outbox,
  -- "save as it is"). Later it is refused for good.
  if v_local_now >= (v_week_start + 14)::timestamp then
    raise exception 'week_locked';
  end if;

  -- Optional times ("Times" setting): both or none, both on the workout's local date
  if (v_started is null) <> (v_finished is null)
     or (v_started is not null and (
          v_finished < v_started
          or (v_started at time zone v_tz)::date <> v_date
          or (v_finished at time zone v_tz)::date <> v_date)) then
    raise exception 'invalid_times';
  end if;

  -- A routine that is not the caller's (or was deleted while offline) is dropped, never an error
  if v_routine is not null
     and not exists (select 1 from public.routines r where r.id = v_routine and r.user_id = v_uid) then
    v_routine := null;
  end if;

  insert into public.workouts
    (id, user_id, workout_date, time_zone, title, note, started_at, finished_at, body_weight_kg, routine_id)
  values (
    v_id, v_uid, v_date, v_tz,
    nullif(btrim(p_workout ->> 'title'), ''),
    nullif(btrim(p_workout ->> 'note'), ''),
    v_started, v_finished,
    v_body_weight,
    v_routine
  )
  on conflict (id) do nothing;

  if not found then
    -- Same id inserted concurrently by our own second call, or someone else's id
    if exists (select 1 from public.workouts where id = v_id and user_id = v_uid) then
      return v_id;
    end if;
    raise exception 'workout_id_conflict';
  end if;

  for v_exercise in
    select value from jsonb_array_elements(coalesce(p_workout -> 'exercises', '[]'::jsonb))
  loop
    v_number := 0;
    for v_set in
      select value from jsonb_array_elements(coalesce(v_exercise -> 'sets', '[]'::jsonb))
    loop
      v_number := v_number + 1;
      insert into public.workout_sets
        (workout_id, user_id, exercise_id, position, set_number,
         reps, weight_kg, added_weight_kg, duration_sec, logged_at)
      values (
        v_id,
        v_uid,
        (v_exercise ->> 'exercise_id')::uuid,
        v_position,
        v_number,
        (v_set ->> 'reps')::int,
        (v_set ->> 'weight_kg')::numeric,
        (v_set ->> 'added_weight_kg')::numeric,
        (v_set ->> 'duration_sec')::int,
        (v_set ->> 'logged_at')::timestamptz
      );
    end loop;
    -- Exercises without sets take no position
    if v_number > 0 then
      v_position := v_position + 1;
    end if;
    v_total := v_total + v_number;
  end loop;

  if v_total = 0 then
    raise exception 'empty_workout';
  end if;
  if v_total > 300 then
    raise exception 'too_many_sets';
  end if;

  -- The lock itself: every set was logged inside the workout's Monday–Sunday week (local time)
  select min(s.logged_at), max(s.logged_at) into v_first, v_last
  from public.workout_sets s where s.workout_id = v_id;
  if (v_first at time zone v_tz)::date < v_week_start
     or (v_last at time zone v_tz)::date >= v_week_start + 7 then
    raise exception 'set_outside_week';
  end if;
  if v_last > now() + interval '5 minutes' then
    raise exception 'logged_in_future';
  end if;

  return v_id;
end;
$$;

-- ---------- body_weight_log (owner-only; sparse: one entry per day, only when it changes) ----------
-- The single source of body weight. Between entries the earlier value holds (carry forward).
create table if not exists public.body_weight_log (
  user_id uuid not null default auth.uid()
    references public.profiles (id) on delete cascade,
  measured_on date not null                             -- the user's local date
    check (measured_on >= date '2000-01-01'),
  body_weight_kg numeric(4,1) not null
    check (body_weight_kg between 30 and 300),
  primary key (user_id, measured_on)
);

alter table public.body_weight_log enable row level security;

-- Body weight in effect on a date for the caller: the last entry on or before it; before the
-- first entry the first entry counts (spec 07 §0.1 P1). Null = no entries at all.
-- Used for volume by workout_summaries_between, exercise_progress and training_days.
create or replace function public.body_weight_at(p_date date)
returns numeric
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce(
    (select l.body_weight_kg from public.body_weight_log l
      where l.user_id = (select auth.uid()) and l.measured_on <= p_date
      order by l.measured_on desc limit 1),
    (select l.body_weight_kg from public.body_weight_log l
      where l.user_id = (select auth.uid())
      order by l.measured_on asc limit 1)
  );
$$;

-- Mirrors the latest entry into profiles_private.body_weight_kg (compatibility with spec 06 code).
create or replace function public.sync_current_body_weight()
returns void
language sql
security invoker
set search_path = ''
as $$
  insert into public.profiles_private (body_weight_kg)
  values ((select l.body_weight_kg from public.body_weight_log l
           where l.user_id = (select auth.uid())
           order by l.measured_on desc limit 1))
  on conflict (user_id) do update set body_weight_kg = excluded.body_weight_kg;
$$;

-- Adds an entry, or edits one (p_old_date = the entry's current date; it may move to p_date).
-- An existing entry on p_date is replaced (the client asks first, spec 07 BW5).
create or replace function public.save_body_weight(p_kg numeric, p_date date, p_old_date date default null)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    raise exception 'not_authenticated';
  end if;
  -- The server has no time zone: a local "today" is at most UTC today + 1
  if p_date is null or p_date > (now() at time zone 'UTC')::date + 1 then
    raise exception 'date_in_future';
  end if;
  if p_old_date is not null and p_old_date <> p_date then
    delete from public.body_weight_log
    where user_id = (select auth.uid()) and measured_on = p_old_date;
  end if;
  insert into public.body_weight_log (measured_on, body_weight_kg)
  values (p_date, round(p_kg, 1))                       -- range and min date checked by the columns
  on conflict (user_id, measured_on) do update set body_weight_kg = excluded.body_weight_kg;
  perform public.sync_current_body_weight();
end;
$$;

create or replace function public.delete_body_weight(p_date date)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  delete from public.body_weight_log
  where user_id = (select auth.uid()) and measured_on = p_date;
  perform public.sync_current_body_weight();
end;
$$;

-- Estimated one-rep max (Epley), only from sets with 1-12 reps; 1 rep = the weight itself.
-- Mirrored exactly by e1rmKg() in src/features/progress/records.ts (rounded to 0.01 kg).
create or replace function public.e1rm_kg(p_weight numeric, p_reps int)
returns numeric
language sql
immutable
set search_path = ''
as $$
  select case
    when p_weight is null or p_reps is null or p_reps < 1 or p_reps > 12 then null
    when p_reps = 1 then p_weight
    else round(p_weight * (1 + p_reps / 30.0), 2)
  end;
$$;

-- One row per workout that contains the exercise (oldest first), with its metrics and which
-- records it set. A record needs at least one earlier session (the first one is the baseline)
-- and must beat the best of all earlier sessions (a tie is not a record). Own rows only.
create or replace function public.exercise_progress(p_exercise_id uuid)
returns table (
  workout_id uuid, workout_date date, set_count int,
  top_weight_kg numeric, top_weight_reps int, best_e1rm_kg numeric,
  max_reps int, max_added_kg numeric, max_added_reps int, max_duration_sec int,
  volume_kg numeric,
  pr_weight boolean, pr_e1rm boolean, pr_reps boolean, pr_added boolean, pr_duration boolean
)
language sql
stable
security invoker
set search_path = ''
as $$
  with sessions as (
    select
      w.id as workout_id, w.workout_date, w.created_at,
      count(*)::int as set_count,
      max(s.weight_kg) as top_weight_kg,
      (array_agg(s.reps order by s.weight_kg desc nulls last, s.reps desc))[1] as top_weight_reps,
      max(public.e1rm_kg(s.weight_kg, s.reps)) as best_e1rm_kg,
      max(s.reps) as max_reps,
      max(s.added_weight_kg) as max_added_kg,
      (array_agg(s.reps order by s.added_weight_kg desc nulls last, s.reps desc))[1] as max_added_reps,
      max(s.duration_sec) as max_duration_sec,
      -- same formula as workout_summaries / setVolume (spec 06 §9.4); body weight as of the
      -- workout date from the log (spec 07 §9.7), not the old snapshot
      sum(case
            when s.weight_kg is not null then s.weight_kg * s.reps
            when s.reps is not null
              then (coalesce(b.kg, 0) + coalesce(s.added_weight_kg, 0)) * s.reps
            else 0
          end) as volume_kg
    from public.workout_sets s
    join public.workouts w on w.id = s.workout_id
    cross join lateral (select public.body_weight_at(w.workout_date) as kg) b
    where s.user_id = (select auth.uid())
      and s.exercise_id = p_exercise_id
    group by w.id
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
    window p as (order by x.workout_date, x.created_at, x.workout_id
                 rows between unbounded preceding and 1 preceding)
  )
  select
    workout_id, workout_date, set_count, top_weight_kg, top_weight_reps, best_e1rm_kg,
    max_reps, max_added_kg, max_added_reps, max_duration_sec, volume_kg,
    coalesce(prev_sessions > 0 and top_weight_kg > coalesce(prev_weight, 0), false),
    coalesce(prev_sessions > 0 and best_e1rm_kg > coalesce(prev_e1rm, 0), false),
    -- most reps is a record type of bodyweight exercises only (weighted sets have a weight)
    coalesce(prev_sessions > 0 and top_weight_kg is null and max_duration_sec is null
             and max_reps > coalesce(prev_reps, 0), false),
    coalesce(prev_sessions > 0 and max_added_kg > coalesce(prev_added, 0), false),
    coalesce(prev_sessions > 0 and max_duration_sec > coalesce(prev_duration, 0), false)
  from prior
  order by workout_date, created_at, workout_id;
$$;

-- All-time bests per exercise of the caller (Me list, records tiles, live PR cache).
create or replace function public.exercise_records()
returns table (
  exercise_id uuid, session_count int, last_date date,
  best_weight_kg numeric, best_weight_reps int, best_e1rm_kg numeric,
  max_reps int, max_added_kg numeric, max_added_reps int, max_duration_sec int
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    s.exercise_id,
    count(distinct s.workout_id)::int,
    max(w.workout_date),
    max(s.weight_kg),
    (array_agg(s.reps order by s.weight_kg desc nulls last, s.reps desc))[1],
    max(public.e1rm_kg(s.weight_kg, s.reps)),
    max(s.reps),
    max(s.added_weight_kg),
    (array_agg(s.reps order by s.added_weight_kg desc nulls last, s.reps desc))[1],
    max(s.duration_sec)
  from public.workout_sets s
  join public.workouts w on w.id = s.workout_id
  where s.user_id = (select auth.uid())
  group by s.exercise_id;
$$;

-- Workout summaries for a date range (calendar grid; also the body of workout_summaries below).
-- Same columns as workout_summaries plus created_at for stable ordering. Own rows only.
create or replace function public.workout_summaries_between(p_from date, p_to date)
returns table (
  id uuid, workout_date date, week_start date, title text,
  started_at timestamptz, finished_at timestamptz,
  exercise_count int, set_count int, volume_kg numeric,
  muscle_groups text[], exercise_names text[], created_at timestamptz
)
language sql
stable
security invoker
set search_path = ''
as $$
  with ws as (
    -- one body weight lookup per workout (spec 07 §9.7)
    select w.*, public.body_weight_at(w.workout_date) as bw
    from public.workouts w
    where w.user_id = (select auth.uid())
      and w.workout_date between p_from and p_to
  )
  select
    w.id, w.workout_date, w.week_start, w.title, w.started_at, w.finished_at,
    count(distinct s.exercise_id)::int,
    count(s.id)::int,
    -- weighted: weight × reps; bodyweight: (body weight as of the date + added) × reps; timed: 0
    coalesce(sum(
      case
        when s.weight_kg is not null then s.weight_kg * s.reps
        when s.reps is not null
          then (coalesce(w.bw, 0) + coalesce(s.added_weight_kg, 0)) * s.reps
        else 0
      end), 0),
    -- the two array subqueries are copied unchanged from 0400 workout_summaries
    (select array_agg(g.muscle_group order by g.n desc, g.sort_order)
       from (select e.muscle_group, mg.sort_order, count(*) as n
               from public.workout_sets s2
               join public.exercises e on e.id = s2.exercise_id
               join public.muscle_groups mg on mg.key = e.muscle_group
              where s2.workout_id = w.id
              group by e.muscle_group, mg.sort_order) g),
    (select array_agg(x.name order by x.position)
       from (select distinct on (s3.position) s3.position, e.name
               from public.workout_sets s3
               join public.exercises e on e.id = s3.exercise_id
              where s3.workout_id = w.id
              order by s3.position) x),
    w.created_at
  from ws w
  left join public.workout_sets s on s.workout_id = w.id
  group by w.id, w.workout_date, w.week_start, w.title, w.started_at, w.finished_at, w.bw, w.created_at
  order by w.workout_date desc, w.created_at desc;
$$;

-- Replaced in place (same signature and columns as 0400): the N most recent weeks with workouts
-- form one contiguous date range (weeks in between have no workouts, or they would be among the N),
-- so the body is workout_summaries_between over that range.
create or replace function public.workout_summaries(
  p_before_week date default null,
  p_weeks int default 4
)
returns table (
  id uuid, workout_date date, week_start date, title text,
  started_at timestamptz, finished_at timestamptz,
  exercise_count int, set_count int, volume_kg numeric,
  muscle_groups text[], exercise_names text[]
)
language sql
stable
security invoker
set search_path = ''
as $$
  with weeks as (
    select distinct w.week_start
    from public.workouts w
    where w.user_id = (select auth.uid())
      and (p_before_week is null or w.week_start < p_before_week)
    order by w.week_start desc
    limit least(greatest(coalesce(p_weeks, 4), 1), 12)
  )
  select x.id, x.workout_date, x.week_start, x.title, x.started_at, x.finished_at,
         x.exercise_count, x.set_count, x.volume_kg, x.muscle_groups, x.exercise_names
  from public.workout_summaries_between(
         (select min(k.week_start) from weeks k),
         (select max(k.week_start) + 6 from weeks k)) x
  order by x.workout_date desc, x.created_at desc;
$$;

-- Dashboard: per training day since p_from (consistency bars, LAST 4 WEEKS). Own rows only.
create or replace function public.training_days(p_from date)
returns table (workout_date date, workout_count int, set_count int, volume_kg numeric)
language sql
stable
security invoker
set search_path = ''
as $$
  with ws as (
    select w.id, w.workout_date, public.body_weight_at(w.workout_date) as bw
    from public.workouts w
    where w.user_id = (select auth.uid()) and w.workout_date >= p_from
  )
  select
    w.workout_date,
    count(distinct w.id)::int,
    count(s.id)::int,
    coalesce(sum(
      case
        when s.weight_kg is not null then s.weight_kg * s.reps
        when s.reps is not null
          then (coalesce(w.bw, 0) + coalesce(s.added_weight_kg, 0)) * s.reps
        else 0
      end), 0)
  from ws w
  left join public.workout_sets s on s.workout_id = w.id
  group by w.workout_date
  order by w.workout_date;
$$;

-- Dashboard: sets per day and main muscle group since p_from (null group = "Other"). Own rows only.
create or replace function public.muscle_group_sets(p_from date)
returns table (workout_date date, muscle_group text, set_count int)
language sql
stable
security invoker
set search_path = ''
as $$
  select w.workout_date, e.muscle_group, count(*)::int
  from public.workout_sets s
  join public.workouts w on w.id = s.workout_id
  join public.exercises e on e.id = s.exercise_id
  where s.user_id = (select auth.uid()) and w.workout_date >= p_from
  group by w.workout_date, e.muscle_group
  order by w.workout_date;
$$;

-- Dashboard: every record (PR) set since p_since, newest first, with the value it beat.
-- Same rules as exercise_progress (baseline session, strict ">"), partitioned by exercise.
-- Keep both in sync; acceptance 3a compares them.
create or replace function public.recent_records(p_since date)
returns table (
  exercise_id uuid, workout_id uuid, workout_date date,
  pr_type text, value numeric, reps int, previous numeric
)
language sql
stable
security invoker
set search_path = ''
as $$
  with sessions as (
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
    where s.user_id = (select auth.uid())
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
  select r.exercise_id, r.workout_id, r.workout_date, t.pr_type, t.value, t.reps, t.previous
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
  where r.prev_sessions > 0                             -- the first session is the baseline
    and t.is_pr                                         -- null (no value) counts as false
    and r.workout_date >= p_since
  order by r.workout_date desc, r.created_at desc;
$$;

-- ---------- RLS & privileges (spec 07 §8) ----------
revoke all on public.weekly_goals      from anon, authenticated;
revoke all on public.routines          from anon, authenticated;
revoke all on public.routine_exercises from anon, authenticated;
revoke all on public.body_weight_log   from anon, authenticated;

-- weekly_goals: read own; written only by set_weekly_goal (security definer, current week only)
grant select on public.weekly_goals to authenticated;
drop policy if exists "own weekly goals readable" on public.weekly_goals;
create policy "own weekly goals readable" on public.weekly_goals
  for select to authenticated using (user_id = (select auth.uid()));

-- routines: own rows, full control (no lock involved). user_id comes from the default.
grant select, delete on public.routines to authenticated;
grant insert (name, rotation_position) on public.routines to authenticated;
grant update (name, rotation_position) on public.routines to authenticated;
drop policy if exists "own routines readable" on public.routines;
create policy "own routines readable" on public.routines
  for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "own routines insertable" on public.routines;
create policy "own routines insertable" on public.routines
  for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists "own routines updatable" on public.routines;
create policy "own routines updatable" on public.routines
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists "own routines deletable" on public.routines;
create policy "own routines deletable" on public.routines
  for delete to authenticated using (user_id = (select auth.uid()));

-- routine_exercises: own rows; an exercise must be global or the caller's own (the subquery runs
-- with the caller's RLS on exercises, which already hides other members' custom exercises)
grant select, delete on public.routine_exercises to authenticated;
grant insert (routine_id, position, exercise_id, target_sets) on public.routine_exercises to authenticated;
drop policy if exists "own routine exercises readable" on public.routine_exercises;
create policy "own routine exercises readable" on public.routine_exercises
  for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "own routine exercises insertable" on public.routine_exercises;
create policy "own routine exercises insertable" on public.routine_exercises
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.exercises e
                where e.id = exercise_id
                  and (e.user_id is null or e.user_id = (select auth.uid())))
  );
drop policy if exists "own routine exercises deletable" on public.routine_exercises;
create policy "own routine exercises deletable" on public.routine_exercises
  for delete to authenticated using (user_id = (select auth.uid()));

-- body_weight_log: owner only, no admin exception (spec 06 §0.1 P2)
grant select, delete on public.body_weight_log to authenticated;
grant insert (measured_on, body_weight_kg) on public.body_weight_log to authenticated;
grant update (body_weight_kg) on public.body_weight_log to authenticated;
drop policy if exists "own body weight log readable" on public.body_weight_log;
create policy "own body weight log readable" on public.body_weight_log
  for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "own body weight log insertable" on public.body_weight_log;
create policy "own body weight log insertable" on public.body_weight_log
  for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists "own body weight log updatable" on public.body_weight_log;
create policy "own body weight log updatable" on public.body_weight_log
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists "own body weight log deletable" on public.body_weight_log;
create policy "own body weight log deletable" on public.body_weight_log
  for delete to authenticated using (user_id = (select auth.uid()));

-- Functions: close anon (Supabase grants EXECUTE on new public functions by default)
revoke all on function public.set_weekly_goal(int, date) from public, anon;
grant execute on function public.set_weekly_goal(int, date) to authenticated;
revoke all on function public.save_routines(jsonb, boolean) from public, anon;
grant execute on function public.save_routines(jsonb, boolean) to authenticated;
revoke all on function public.set_split_order(uuid[]) from public, anon;
grant execute on function public.set_split_order(uuid[]) to authenticated;
revoke all on function public.save_body_weight(numeric, date, date) from public, anon;
grant execute on function public.save_body_weight(numeric, date, date) to authenticated;
revoke all on function public.body_weight_at(date) from public, anon;
grant execute on function public.body_weight_at(date) to authenticated;
revoke all on function public.delete_body_weight(date) from public, anon;
grant execute on function public.delete_body_weight(date) to authenticated;
revoke all on function public.sync_current_body_weight() from public, anon;
grant execute on function public.sync_current_body_weight() to authenticated;
revoke all on function public.e1rm_kg(numeric, int) from public, anon;
grant execute on function public.e1rm_kg(numeric, int) to authenticated;
revoke all on function public.exercise_progress(uuid) from public, anon;
grant execute on function public.exercise_progress(uuid) to authenticated;
revoke all on function public.exercise_records() from public, anon;
grant execute on function public.exercise_records() to authenticated;
revoke all on function public.workout_summaries_between(date, date) from public, anon;
grant execute on function public.workout_summaries_between(date, date) to authenticated;
revoke all on function public.workout_summaries(date, int) from public, anon;
grant execute on function public.workout_summaries(date, int) to authenticated;
revoke all on function public.training_days(date) from public, anon;
grant execute on function public.training_days(date) to authenticated;
revoke all on function public.muscle_group_sets(date) from public, anon;
grant execute on function public.muscle_group_sets(date) to authenticated;
revoke all on function public.recent_records(date) from public, anon;
grant execute on function public.recent_records(date) to authenticated;
revoke all on function public.save_workout(jsonb) from public, anon;
grant execute on function public.save_workout(jsonb) to authenticated;

-- ---------- Backfill (spec 07 §7.4, BW10): last statements ----------
-- (1) snapshots -> entries at the workout date, only where the value changed (latest workout per day)
insert into public.body_weight_log (user_id, measured_on, body_weight_kg)
select x.user_id, x.workout_date, x.kg
from (
  select d.user_id, d.workout_date, d.kg,
         lag(d.kg) over (partition by d.user_id order by d.workout_date) as prev_kg
  from (
    select distinct on (w.user_id, w.workout_date) w.user_id, w.workout_date, w.body_weight_kg as kg
    from public.workouts w
    where w.body_weight_kg is not null
    order by w.user_id, w.workout_date, w.created_at desc
  ) d
) x
where x.prev_kg is distinct from x.kg
  and not exists (select 1 from public.body_weight_log l where l.user_id = x.user_id)
on conflict (user_id, measured_on) do nothing;

-- (2) the current Profile value, if it is not already the value in effect today
insert into public.body_weight_log (user_id, measured_on, body_weight_kg)
select p.user_id, (now() at time zone 'UTC')::date, p.body_weight_kg
from public.profiles_private p
where p.body_weight_kg is not null
  and p.body_weight_kg is distinct from (
    select l.body_weight_kg from public.body_weight_log l
    where l.user_id = p.user_id and l.measured_on <= (now() at time zone 'UTC')::date
    order by l.measured_on desc limit 1)
on conflict (user_id, measured_on) do update set body_weight_kg = excluded.body_weight_kg;
