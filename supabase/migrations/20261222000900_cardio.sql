-- Phase 9: cardio (spec 12 §9). Run after 0800.
-- New exercise kind 'cardio' (time required, distance optional), per-activity config on exercises,
-- distance + indoor switch on workout_sets, longer durations, and the read functions learn about
-- cardio. Also contains the required fixes F1, F2, F4, F5 of spec 12 §9.10 (F3 is client code).
-- Compatible with the released app (1.2.0): new columns are null for old rows and old payloads, and
-- the read functions only gain columns. Re-runnable: schema steps are guarded, functions use
-- create or replace (or drop + create), the seed is an upsert.
-- Never stored: pace / speed (derived at read time, like volume).

-- ---------- lookup row ----------
insert into public.muscle_groups (key, label, sort_order) values ('cardio', 'Cardio', 120)
on conflict (key) do update set label = excluded.label, sort_order = excluded.sort_order;

-- ---------- exercises: new kind + per-activity config ----------
alter table public.exercises drop constraint if exists exercises_kind_check;
alter table public.exercises add constraint exercises_kind_check
  check (kind in ('weighted', 'bodyweight', 'timed', 'cardio'));

alter table public.exercises
  add column if not exists cardio_metric text,
  add column if not exists indoor_option text;

alter table public.exercises drop constraint if exists exercises_cardio_metric_check;
alter table public.exercises add constraint exercises_cardio_metric_check
  check (cardio_metric in ('km_pace', 'km_speed', 'm_pace100', 'm_pace500', 'time'));
alter table public.exercises drop constraint if exists exercises_indoor_option_check;
alter table public.exercises add constraint exercises_indoor_option_check
  check (indoor_option in ('treadmill', 'indoor_bike', 'pool'));
-- kind 'cardio' <=> has a metric <=> has the muscle group 'cardio'; the indoor switch is cardio-only
alter table public.exercises drop constraint if exists exercises_cardio_metric_matches_kind;
alter table public.exercises add constraint exercises_cardio_metric_matches_kind
  check ((kind = 'cardio') = (cardio_metric is not null));
alter table public.exercises drop constraint if exists exercises_indoor_only_cardio;
alter table public.exercises add constraint exercises_indoor_only_cardio
  check (indoor_option is null or kind = 'cardio');
alter table public.exercises drop constraint if exists exercises_cardio_group;
alter table public.exercises add constraint exercises_cardio_group
  check ((kind = 'cardio') = (muscle_group is not distinct from 'cardio'));

-- ---------- workout_sets: distance + switch; durations up to 24 h (F4) ----------
alter table public.workout_sets
  add column if not exists distance_m int
    check (distance_m is null or distance_m between 1 and 1000000),
  add column if not exists indoor boolean;      -- true = treadmill / indoor bike / pool

alter table public.workout_sets drop constraint if exists workout_sets_duration_sec_check;
alter table public.workout_sets add constraint workout_sets_duration_sec_check
  check (duration_sec is null or duration_sec between 1 and 86400);

-- ---------- trigger: columns must match the kind (replaced; every old rule is kept) ----------
create or replace function public.workout_set_matches_kind()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_kind text;
  v_allows boolean;
  v_metric text;
  v_option text;
begin
  select e.kind, e.allows_added_weight, e.cardio_metric, e.indoor_option
    into v_kind, v_allows, v_metric, v_option
  from public.exercises e
  where e.id = new.exercise_id
    and (e.user_id is null or e.user_id = new.user_id);
  if not found then
    raise exception 'exercise_not_found';
  end if;
  if (v_kind = 'weighted'
        and (new.reps is null or new.weight_kg is null or new.duration_sec is not null
             or new.added_weight_kg is not null or new.distance_m is not null or new.indoor is not null))
  or (v_kind = 'bodyweight'
        and (new.reps is null or new.weight_kg is not null or new.duration_sec is not null
             or (new.added_weight_kg is not null and not v_allows)
             or new.distance_m is not null or new.indoor is not null))
  -- holds keep their 1 h limit here, the column allows 24 h for cardio (F4)
  or (v_kind = 'timed'
        and (new.duration_sec is null or new.duration_sec > 3600 or new.reps is not null
             or new.weight_kg is not null or new.added_weight_kg is not null
             or new.distance_m is not null or new.indoor is not null))
  or (v_kind = 'cardio'
        and (new.duration_sec is null or new.reps is not null or new.weight_kg is not null
             or new.added_weight_kg is not null
             or (v_metric = 'time' and new.distance_m is not null)
             or (v_option is not null and new.indoor is null)
             or (v_option is null and new.indoor is not null))) then
    raise exception 'set_does_not_match_kind';
  end if;
  return new;
end;
$$;

revoke all on function public.workout_set_matches_kind() from public, anon, authenticated;

-- ---------- save_workout: replaced in place (same signature) ----------
-- Copy of the 0500 version; the only change is that the set insert also writes distance_m and
-- indoor. Payloads without the keys (old outbox items) insert nulls, valid for non-cardio sets.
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
         reps, weight_kg, added_weight_kg, duration_sec, distance_m, indoor, logged_at)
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
        (v_set ->> 'distance_m')::int,
        (v_set ->> 'indoor')::boolean,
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

-- ---------- exercises grants: own cardio activities need cardio_metric ----------
-- Re-issued with cardio_metric. indoor_option is not insertable or updatable (global activities
-- only), and cardio_metric is not updatable (fixed after creation, like kind).
revoke insert on public.exercises from authenticated;
grant insert (name, kind, muscle_group, allows_added_weight, cardio_metric) on public.exercises to authenticated;

-- ---------- read functions ----------
-- Functions whose result columns change are dropped and re-created (create or replace cannot
-- change a return type), then their grants are re-applied at the end. Older clients ignore the
-- extra columns. workout_summaries calls workout_summaries_between, so it goes first.
drop function if exists public.workout_summaries(date, int);
drop function if exists public.workout_summaries_between(date, date);
drop function if exists public.last_sets(uuid[]);
drop function if exists public.training_days(date);
drop function if exists public.exercise_progress(uuid);
drop function if exists public.exercise_records();
drop function if exists public.crew_overview(date);

-- Last time's sets per exercise (+ distance and the indoor switch for cardio).
create or replace function public.last_sets(p_exercise_ids uuid[] default null)
returns table (
  exercise_id uuid, set_number smallint, reps int, weight_kg numeric,
  added_weight_kg numeric, duration_sec int, workout_date date,
  distance_m int, indoor boolean
)
language sql
stable
security invoker
set search_path = ''
as $$
  with latest as (
    select distinct on (s.exercise_id) s.exercise_id, s.workout_id, w.workout_date
    from public.workout_sets s
    join public.workouts w on w.id = s.workout_id
    where s.user_id = (select auth.uid())
      and (p_exercise_ids is null or s.exercise_id = any (p_exercise_ids))
    order by s.exercise_id, w.workout_date desc, s.logged_at desc
  )
  select s.exercise_id, s.set_number, s.reps, s.weight_kg, s.added_weight_kg,
         s.duration_sec, l.workout_date, s.distance_m, s.indoor
  from latest l
  join public.workout_sets s on s.workout_id = l.workout_id and s.exercise_id = l.exercise_id
  order by s.exercise_id, s.set_number;
$$;

-- Workout summaries for a date range. Changes versus 0500: set_count counts strength sets only
-- (F5, a cardio entry is not a set), muscle_groups leaves cardio out, and cardio (jsonb, null when
-- none) lists the cardio activities in workout order: entries, summed distance (null if none) and time.
create or replace function public.workout_summaries_between(p_from date, p_to date)
returns table (
  id uuid, workout_date date, week_start date, title text,
  started_at timestamptz, finished_at timestamptz,
  exercise_count int, set_count int, volume_kg numeric,
  muscle_groups text[], exercise_names text[], created_at timestamptz,
  cardio jsonb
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
    count(s.id) filter (where ex.kind <> 'cardio')::int,
    -- weighted: weight × reps; bodyweight: (body weight as of the date + added) × reps;
    -- timed and cardio: 0 (reps is null)
    coalesce(sum(
      case
        when s.weight_kg is not null then s.weight_kg * s.reps
        when s.reps is not null
          then (coalesce(w.bw, 0) + coalesce(s.added_weight_kg, 0)) * s.reps
        else 0
      end), 0),
    (select array_agg(g.muscle_group order by g.n desc, g.sort_order)
       from (select e.muscle_group, mg.sort_order, count(*) as n
               from public.workout_sets s2
               join public.exercises e on e.id = s2.exercise_id
               join public.muscle_groups mg on mg.key = e.muscle_group
              where s2.workout_id = w.id and e.kind <> 'cardio'
              group by e.muscle_group, mg.sort_order) g),
    (select array_agg(x.name order by x.position)
       from (select distinct on (s3.position) s3.position, e.name
               from public.workout_sets s3
               join public.exercises e on e.id = s3.exercise_id
              where s3.workout_id = w.id
              order by s3.position) x),
    w.created_at,
    (select jsonb_agg(jsonb_build_object(
              'exercise_id', c.exercise_id, 'name', c.name, 'metric', c.metric,
              'entries', c.entries, 'distance_m', c.distance_m, 'duration_sec', c.duration_sec)
            order by c.first_position)
       from (select s4.exercise_id, e.name, e.cardio_metric as metric,
                    min(s4.position) as first_position, count(*)::int as entries,
                    sum(s4.distance_m)::int as distance_m, sum(s4.duration_sec)::int as duration_sec
               from public.workout_sets s4
               join public.exercises e on e.id = s4.exercise_id
              where s4.workout_id = w.id and e.kind = 'cardio'
              group by s4.exercise_id, e.name, e.cardio_metric) c)
  from ws w
  left join public.workout_sets s on s.workout_id = w.id
  left join public.exercises ex on ex.id = s.exercise_id
  group by w.id, w.workout_date, w.week_start, w.title, w.started_at, w.finished_at, w.bw, w.created_at
  order by w.workout_date desc, w.created_at desc;
$$;

-- Today's list: same body as 0500 (the N most recent weeks with workouts), + cardio.
create or replace function public.workout_summaries(
  p_before_week date default null,
  p_weeks int default 4
)
returns table (
  id uuid, workout_date date, week_start date, title text,
  started_at timestamptz, finished_at timestamptz,
  exercise_count int, set_count int, volume_kg numeric,
  muscle_groups text[], exercise_names text[], cardio jsonb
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
         x.exercise_count, x.set_count, x.volume_kg, x.muscle_groups, x.exercise_names, x.cardio
  from public.workout_summaries_between(
         (select min(k.week_start) from weeks k),
         (select max(k.week_start) + 6 from weeks k)) x
  order by x.workout_date desc, x.created_at desc;
$$;

-- Dashboard: per training day. set_count = strength sets only (F5); + cardio_sec (cardio time).
create or replace function public.training_days(p_from date)
returns table (workout_date date, workout_count int, set_count int, volume_kg numeric, cardio_sec int)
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
    count(s.id) filter (where e.kind <> 'cardio')::int,
    coalesce(sum(
      case
        when s.weight_kg is not null then s.weight_kg * s.reps
        when s.reps is not null
          then (coalesce(w.bw, 0) + coalesce(s.added_weight_kg, 0)) * s.reps
        else 0
      end), 0),
    coalesce(sum(s.duration_sec) filter (where e.kind = 'cardio'), 0)::int
  from ws w
  left join public.workout_sets s on s.workout_id = w.id
  left join public.exercises e on e.id = s.exercise_id
  group by w.workout_date
  order by w.workout_date;
$$;

-- Dashboard: sets per day and main muscle group; cardio is not a muscle group (same signature).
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
    and e.kind <> 'cardio'
  group by w.workout_date, e.muscle_group
  order by w.workout_date;
$$;

-- One row per workout that contains the exercise (oldest first), with its metrics and which
-- records it set (same rules as 0500). New: max_distance_m (longest entry), best_sec_per_km (best
-- pace over entries of at least the metric's minimum distance: 1000 m for km metrics, 100 m for
-- m_pace100, 500 m for m_pace500, so a short sprint or typo does not win), pr_distance.
-- pr_duration now also covers cardio ("longest time"). Own rows only.
create or replace function public.exercise_progress(p_exercise_id uuid)
returns table (
  workout_id uuid, workout_date date, set_count int,
  top_weight_kg numeric, top_weight_reps int, best_e1rm_kg numeric,
  max_reps int, max_added_kg numeric, max_added_reps int, max_duration_sec int,
  volume_kg numeric,
  pr_weight boolean, pr_e1rm boolean, pr_reps boolean, pr_added boolean, pr_duration boolean,
  max_distance_m int, best_sec_per_km numeric, pr_distance boolean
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
          end) as volume_kg,
      max(s.distance_m) as max_distance_m,
      min(s.duration_sec::numeric / s.distance_m * 1000)
        filter (where s.distance_m >= case e.cardio_metric
                                        when 'm_pace100' then 100
                                        when 'm_pace500' then 500
                                        else 1000 end) as best_sec_per_km
    from public.workout_sets s
    join public.workouts w on w.id = s.workout_id
    join public.exercises e on e.id = s.exercise_id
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
      max(x.max_duration_sec) over p as prev_duration,
      max(x.max_distance_m) over p as prev_distance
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
    coalesce(prev_sessions > 0 and max_duration_sec > coalesce(prev_duration, 0), false),
    max_distance_m, best_sec_per_km,
    coalesce(prev_sessions > 0 and max_distance_m > coalesce(prev_distance, 0), false)
  from prior
  order by workout_date, created_at, workout_id;
$$;

-- All-time bests per exercise of the caller (+ longest distance and best pace for cardio).
create or replace function public.exercise_records()
returns table (
  exercise_id uuid, session_count int, last_date date,
  best_weight_kg numeric, best_weight_reps int, best_e1rm_kg numeric,
  max_reps int, max_added_kg numeric, max_added_reps int, max_duration_sec int,
  max_distance_m int, best_sec_per_km numeric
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
    max(s.duration_sec),
    max(s.distance_m),
    min(s.duration_sec::numeric / s.distance_m * 1000)
      filter (where s.distance_m >= case e.cardio_metric
                                      when 'm_pace100' then 100
                                      when 'm_pace500' then 500
                                      else 1000 end)
  from public.workout_sets s
  join public.workouts w on w.id = s.workout_id
  join public.exercises e on e.id = s.exercise_id
  where s.user_id = (select auth.uid())
  group by s.exercise_id;
$$;

-- Dashboard: every record (PR) set since p_since, newest first, with the value it beat.
-- Same as 0500 plus the type 'distance' (longest entry). The generic 'duration' type stays: for
-- cardio it is "longest time" (the client words it by kind, F1). Keep in sync with
-- private.member_records (smoke test C9) and exercise_progress.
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
      max(s.duration_sec) as max_duration_sec,
      max(s.distance_m) as max_distance_m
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
      max(x.max_duration_sec) over p as prev_duration,
      max(x.max_distance_m) over p as prev_distance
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
    ('distance', r.max_distance_m::numeric,    null::int,         r.prev_distance::numeric,
       r.max_distance_m > coalesce(r.prev_distance, 0)),
    ('duration', r.max_duration_sec::numeric,  null::int,         r.prev_duration::numeric,
       r.max_duration_sec > coalesce(r.prev_duration, 0))
  ) as t (pr_type, value, reps, previous, is_pr)
  where r.prev_sessions > 0                             -- the first session is the baseline
    and t.is_pr                                         -- null (no value) counts as false
    and r.workout_date >= p_since
  order by r.workout_date desc, r.created_at desc;
$$;

-- ---------- crew (spec 12 §9.5, §10): minutes and distance per activity, never indoor / logged_at ----------

-- Same as 0600 plus the type 'distance'. Keep in sync with public.recent_records (smoke test C9).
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
      max(s.duration_sec) as max_duration_sec,
      max(s.distance_m) as max_distance_m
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
      max(x.max_duration_sec) over p as prev_duration,
      max(x.max_distance_m) over p as prev_distance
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
    ('distance', r.max_distance_m::numeric,    null::int,         r.prev_distance::numeric,
       r.max_distance_m > coalesce(r.prev_distance, 0)),
    ('duration', r.max_duration_sec::numeric,  null::int,         r.prev_duration::numeric,
       r.max_duration_sec > coalesce(r.prev_duration, 0))
  ) as t (pr_type, value, reps, previous, is_pr)
  where r.prev_sessions > 0
    and t.is_pr
    and r.workout_date >= p_since;
$$;

-- crew_overview: week_sets counts strength sets only (F5); + week_cardio_sec (12 weeks, newest
-- first, null before joining), null for invisible members like every other stat (reciprocity).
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
  week_sets int,              -- strength sets this week (cardio entries are not sets)
  week_lifted_kg numeric,     -- lifted weight this week: weight × reps, extra weight × reps
  week_prs int,               -- record sessions this week (exercise × workout)
  last_workout_date date,     -- latest workout date (any week)
  prev_workout_date date,     -- latest workout date before this week (BACK AT IT)
  week_cardio_sec int[]       -- cardio seconds per week, 12 weeks, newest first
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
  cardio as (
    select w.user_id as uid, w.week_start, sum(s.duration_sec)::int as sec
    from public.workouts w
    join public.workout_sets s on s.workout_id = w.id
    join public.exercises e on e.id = s.exercise_id
    where w.week_start between p_week_start - 77 and p_week_start
      and e.kind = 'cardio'
    group by w.user_id, w.week_start
  ),
  this_week as (
    select w.user_id as uid,
           count(s.id) filter (where e.kind <> 'cardio')::int as sets,
           -- lifted weight only; body weight is never part of a crew number
           coalesce(sum(coalesce(s.weight_kg, s.added_weight_kg, 0) * coalesce(s.reps, 0)), 0) as lifted
    from public.workouts w
    join public.workout_sets s on s.workout_id = w.id
    join public.exercises e on e.id = s.exercise_id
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
    ) end,
    case when m.visible then (
      select array_agg(case when k.week_start + 6 >= m.joined_on then coalesce(cs.sec, 0) end
                       order by k.i)
      from weeks k
      left join cardio cs on cs.uid = m.id and cs.week_start = k.week_start
    ) end
  from members m
  left join this_week t on t.uid = m.id
  order by m.is_me desc, m.username;
end;
$$;

-- crew_member: same signature, replaced in place. Changes: days[].sets strength only,
-- days[].muscle_groups and muscle_sets without cardio, + days[].cardio and top-level cardio
-- (time and distance summed per activity; own activity names stay null), record rows carry kind
-- so the client can word 'duration' as "Longest time" vs "Longest hold" (F1) and metric (km vs m, null
-- for strength), records include
-- 'distance'. Never indoor, logged_at or per-entry rows (spec 12 §10 P3 amended).
-- metric is added to days[].cardio entries (not identifying) so the client can format km vs m.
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

    -- This week's training days (lifted weight only; cardio as time and distance per activity)
    'days', coalesce((
      select jsonb_agg(jsonb_build_object(
               'date', d.workout_date,
               'workouts', d.workouts,
               'sets', d.sets,
               'lifted_kg', d.lifted,
               'muscle_groups', d.groups,
               'cardio', d.cardio)
             order by d.workout_date)
      from (
        select w.workout_date,
               count(distinct w.id)::int as workouts,
               count(s.id) filter (where ex.kind <> 'cardio')::int as sets,
               coalesce(sum(coalesce(s.weight_kg, s.added_weight_kg, 0) * coalesce(s.reps, 0)), 0) as lifted,
               -- main muscle groups of the day, most sets first (ties: catalog order), no cardio
               (select array_agg(g.muscle_group order by g.n desc, g.sort_order)
                  from (select e.muscle_group, mg.sort_order, count(*) as n
                          from public.workout_sets s2
                          join public.workouts w2 on w2.id = s2.workout_id
                          join public.exercises e on e.id = s2.exercise_id
                          join public.muscle_groups mg on mg.key = e.muscle_group
                         where w2.user_id = v_id and w2.workout_date = w.workout_date
                           and e.kind <> 'cardio'
                         group by e.muscle_group, mg.sort_order) g) as groups,
               -- cardio of the day summed per activity; own activities have no name
               (select jsonb_agg(jsonb_build_object(
                         'exercise_name', c.exercise_name, 'metric', c.metric,
                         'distance_m', c.distance_m, 'duration_sec', c.duration_sec)
                       order by c.duration_sec desc, c.exercise_name nulls last)
                  from (select case when e3.user_id is null then e3.name end as exercise_name,
                               e3.cardio_metric as metric,
                               sum(s3.distance_m)::int as distance_m,
                               sum(s3.duration_sec)::int as duration_sec
                          from public.workout_sets s3
                          join public.workouts w3 on w3.id = s3.workout_id
                          join public.exercises e3 on e3.id = s3.exercise_id
                         where w3.user_id = v_id and w3.workout_date = w.workout_date
                           and e3.kind = 'cardio'
                         group by e3.id, e3.user_id, e3.name, e3.cardio_metric) c) as cardio
        from public.workouts w
        join public.workout_sets s on s.workout_id = w.id
        join public.exercises ex on ex.id = s.exercise_id
        where w.user_id = v_id and w.week_start = p_week_start
        group by w.workout_date
      ) d), '[]'::jsonb),

    -- Sets per main muscle group this week (null group = "Other"); strength only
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
          and e.kind <> 'cardio'
        group by e.muscle_group, mg.sort_order
      ) x), '[]'::jsonb),

    -- Cardio this week per activity: entries, summed distance (null if none) and time
    'cardio', coalesce((
      select jsonb_agg(jsonb_build_object(
               'exercise_name', c.exercise_name, 'metric', c.metric, 'entries', c.entries,
               'distance_m', c.distance_m, 'duration_sec', c.duration_sec)
             order by c.duration_sec desc, c.exercise_name nulls last)
      from (
        select case when e.user_id is null then e.name end as exercise_name,
               e.cardio_metric as metric,
               count(*)::int as entries,
               sum(s.distance_m)::int as distance_m,
               sum(s.duration_sec)::int as duration_sec
        from public.workout_sets s
        join public.workouts w on w.id = s.workout_id
        join public.exercises e on e.id = s.exercise_id
        where w.user_id = v_id and w.week_start = p_week_start and e.kind = 'cardio'
        group by e.id, e.user_id, e.name, e.cardio_metric
      ) c), '[]'::jsonb),

    -- Newest 5 record sessions since 4 weeks before this week; one per exercise and workout
    -- (first type in the order weight, e1rm, reps, added, distance, duration). Custom exercise
    -- names stay private; kind is not identifying.
    'records', coalesce((
      select jsonb_agg(jsonb_build_object(
               'exercise_name', r.exercise_name,
               'kind', r.kind,
               'metric', r.metric,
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
                 e.kind, e.cardio_metric as metric,
                 x.workout_date, x.created_at, x.pr_type, x.value, x.reps, x.previous
          from private.member_records(v_id, p_week_start - 28) x
          join public.exercises e on e.id = x.exercise_id
          order by x.exercise_id, x.workout_id,
                   array_position(array['weight', 'e1rm', 'reps', 'added', 'distance', 'duration'], x.pr_type)
        ) one_per_session
        order by one_per_session.workout_date desc, one_per_session.created_at desc
        limit 5
      ) r), '[]'::jsonb)
  );
end;
$$;

-- ---------- get_wrapped_stats: replaced in place (F2, spec 12 §9.10) ----------
-- Copy of the 0700 version. Changes: totalHoldSec sums timed sets only (it used to sum every
-- duration, which would count cardio), totalSets and topMuscleGroups leave cardio out. No new keys.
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
           e.name as exercise_name, e.muscle_group, e.kind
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
    where s.kind <> 'cardio'                  -- strength only (F2)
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
    'totalSets', (select count(*) from ys where kind <> 'cardio'),   -- strength sets only (F2)
    'totalReps', coalesce((select sum(reps) from ys), 0)::bigint,
    -- lifted weight only: weight x reps, or the extra weight x reps (never the member weight)
    'totalLiftedKg', round(coalesce((
      select sum(coalesce(weight_kg, added_weight_kg, 0) * coalesce(reps, 0)) from ys
    ), 0))::bigint,
    'totalHoldSec', coalesce((select sum(duration_sec) from ys where kind = 'timed'), 0)::bigint,   -- holds only (F2)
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

-- ---------- grants: functions that were dropped and re-created get them back ----------
-- (Supabase grants EXECUTE on new public functions to anon by default: close it.)
revoke all on function public.save_workout(jsonb) from public, anon;
grant execute on function public.save_workout(jsonb) to authenticated;
revoke all on function public.last_sets(uuid[]) from public, anon;
grant execute on function public.last_sets(uuid[]) to authenticated;
revoke all on function public.workout_summaries_between(date, date) from public, anon;
grant execute on function public.workout_summaries_between(date, date) to authenticated;
revoke all on function public.workout_summaries(date, int) from public, anon;
grant execute on function public.workout_summaries(date, int) to authenticated;
revoke all on function public.training_days(date) from public, anon;
grant execute on function public.training_days(date) to authenticated;
revoke all on function public.muscle_group_sets(date) from public, anon;
grant execute on function public.muscle_group_sets(date) to authenticated;
revoke all on function public.exercise_progress(uuid) from public, anon;
grant execute on function public.exercise_progress(uuid) to authenticated;
revoke all on function public.exercise_records() from public, anon;
grant execute on function public.exercise_records() to authenticated;
revoke all on function public.recent_records(date) from public, anon;
grant execute on function public.recent_records(date) to authenticated;
revoke all on function public.crew_overview(date) from public, anon;
grant execute on function public.crew_overview(date) to authenticated;
revoke all on function public.crew_member(text, date) from public, anon;
grant execute on function public.crew_member(text, date) to authenticated;
revoke all on function public.get_wrapped_stats(int) from public, anon;
grant execute on function public.get_wrapped_stats(int) to authenticated;
-- private helpers stay unreachable from the API
revoke all on all functions in schema private from public, anon, authenticated;

-- ---------- seed (last, re-runnable): the 10 global activities of spec 12 §3 ----------
-- Only the name is updated on conflict: kind, metric and switch never change once sets exist
-- (a later correction is its own migration).
insert into public.exercises (user_id, slug, name, kind, muscle_group, cardio_metric, indoor_option)
select null, v.slug, v.name, 'cardio', 'cardio', v.cardio_metric, v.indoor_option
from (values
  ('running',        'Running',        'km_pace',   'treadmill'),
  ('walking',        'Walking',        'km_pace',   'treadmill'),
  ('hiking',         'Hiking',         'km_pace',   null),
  ('cycling',        'Cycling',        'km_speed',  'indoor_bike'),
  ('swimming',       'Swimming',       'm_pace100', 'pool'),
  ('rowing-machine', 'Rowing machine', 'm_pace500', null),
  ('elliptical',     'Elliptical',     'time',      null),
  ('stair-stepper',  'Stair stepper',  'time',      null),
  ('jump-rope',      'Jump rope',      'time',      null),
  ('hiit',           'HIIT',           'time',      null)
) as v (slug, name, cardio_metric, indoor_option)
on conflict (slug) do update
  set name = excluded.name;
