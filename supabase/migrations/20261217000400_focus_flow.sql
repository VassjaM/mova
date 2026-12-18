-- Phase 4: muscle groups, exercises, workouts, workout_sets, profiles_private, RPCs, RLS, seed (spec 06 §7, §8). Run after 0300.

-- ---------- muscle_groups (lookup, extend by inserting rows) ----------
create table if not exists public.muscle_groups (
  key text primary key
    check (key ~ '^[a-z]+(_[a-z]+)*$'),
  label text not null
    check (label = btrim(label) and char_length(label) between 1 and 30),
  sort_order smallint not null                  -- order of the filter chips and list groups
);

-- ---------- exercises ----------
create table if not exists public.exercises (
  id uuid primary key default gen_random_uuid(),
  user_id uuid default auth.uid()                 -- null = global default exercise
    references public.profiles (id) on delete cascade,
  slug text unique                                -- only global rows have one (stable seed key)
    check (slug is null or slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null
    check (name = btrim(name) and char_length(name) between 1 and 40),
  kind text not null
    check (kind in ('weighted', 'bodyweight', 'timed')),
  muscle_group text                               -- null = "Other" (custom exercises only)
    references public.muscle_groups (key),
  allows_added_weight boolean not null default false, -- shows the "+ KG" stepper (bodyweight only)
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  -- A row is global exactly when it has a slug; global rows always have a muscle group
  check ((user_id is null) = (slug is not null)),
  check (user_id is not null or muscle_group is not null),
  check (not allows_added_weight or kind = 'bodyweight')
);

-- One name per owner (globals among themselves, each user among their own), case-insensitive
create unique index if not exists exercises_name_per_owner
  on public.exercises (user_id, lower(name)) nulls not distinct;

-- ---------- workouts ----------
create table if not exists public.workouts (
  id uuid primary key default gen_random_uuid(),  -- the client sends its draft id (idempotent save)
  user_id uuid not null default auth.uid()
    references public.profiles (id) on delete cascade,
  workout_date date not null,                     -- local date of the first logged set
  time_zone text not null                         -- IANA name at the first set; decides when the week ends
    check (char_length(time_zone) between 1 and 64),
  -- Monday of the workout's week (weeks run Monday to Sunday, local time)
  week_start date generated always as
    (workout_date - (extract(isodow from workout_date)::int - 1)) stored,
  title text                                      -- null = auto title from muscle groups
    check (title is null or (title = btrim(title) and char_length(title) between 1 and 40)),
  note text check (note is null or char_length(note) <= 500),
  started_at timestamptz,                         -- only with the "Times" setting; no maximum duration
  finished_at timestamptz,
  -- Snapshot of the owner's body weight at FINISH; bodyweight sets count (this + added) × reps.
  -- Null = no body weight set: bodyweight sets count only added weight.
  body_weight_kg numeric(4,1)
    check (body_weight_kg is null or body_weight_kg between 30 and 300),
  created_at timestamptz not null default now(),
  check ((started_at is null) = (finished_at is null)),
  check (finished_at >= started_at),
  unique (id, user_id)                            -- target of the composite FK below
);

create index if not exists workouts_user_week
  on public.workouts (user_id, week_start desc, workout_date desc);

-- ---------- workout_sets ----------
create table if not exists public.workout_sets (
  id uuid primary key default gen_random_uuid(),
  workout_id uuid not null,
  user_id uuid not null default auth.uid(),
  -- The set always belongs to the workout's owner; deleting the workout deletes its sets
  foreign key (workout_id, user_id)
    references public.workouts (id, user_id) on delete cascade,
  -- Deferred to commit: when a user is deleted, the exercise cascade and the workouts->sets
  -- cascade run in trigger order, and only a check at commit sees both finished. It still
  -- blocks deleting an exercise that sets use ("no action", not "cascade").
  exercise_id uuid not null
    references public.exercises (id) deferrable initially deferred,
  position smallint not null check (position between 0 and 49),    -- exercise order in the workout
  set_number smallint not null check (set_number between 1 and 50),
  reps int check (reps is null or reps between 1 and 999),
  weight_kg numeric(6,2)                                            -- unit is always kg
    check (weight_kg is null or (weight_kg between 0 and 999.75 and mod(weight_kg * 4, 1) = 0)),
  added_weight_kg numeric(5,2)                                      -- extra load on a bodyweight set, kg
    check (added_weight_kg is null or (added_weight_kg between 0.25 and 500 and mod(added_weight_kg * 4, 1) = 0)),
  duration_sec int check (duration_sec is null or duration_sec between 1 and 3600),
  logged_at timestamptz not null,                 -- technical: proves the week lock, orders "last time"; hidden without "Times"
  check (reps is not null or duration_sec is not null),
  unique (workout_id, position, set_number),
  unique (workout_id, exercise_id, set_number)    -- an exercise appears only once per workout
);

create index if not exists workout_sets_user_exercise
  on public.workout_sets (user_id, exercise_id);

-- ---------- profiles_private (owner-only personal data; never readable by the crew) ----------
create table if not exists public.profiles_private (
  user_id uuid primary key default auth.uid()
    references public.profiles (id) on delete cascade,
  body_weight_kg numeric(4,1)                     -- kg, 0.1 grid; null = not set
    check (body_weight_kg is null or body_weight_kg between 30 and 300)
);

alter table public.muscle_groups enable row level security;
alter table public.exercises enable row level security;
alter table public.workouts enable row level security;
alter table public.workout_sets enable row level security;
alter table public.profiles_private enable row level security;

-- Columns must match the exercise kind, and the exercise must be global or the set owner's own.
-- The check is explicit (not via RLS) because sets are written by the security definer save_workout.
create or replace function public.workout_set_matches_kind()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_kind text;
  v_allows boolean;
begin
  select e.kind, e.allows_added_weight into v_kind, v_allows
  from public.exercises e
  where e.id = new.exercise_id
    and (e.user_id is null or e.user_id = new.user_id);
  if not found then
    raise exception 'exercise_not_found';
  end if;
  if (v_kind = 'weighted'
        and (new.reps is null or new.weight_kg is null or new.duration_sec is not null
             or new.added_weight_kg is not null))
  or (v_kind = 'bodyweight'
        and (new.reps is null or new.weight_kg is not null or new.duration_sec is not null
             or (new.added_weight_kg is not null and not v_allows)))
  or (v_kind = 'timed'
        and (new.duration_sec is null or new.reps is not null or new.weight_kg is not null
             or new.added_weight_kg is not null)) then
    raise exception 'set_does_not_match_kind';
  end if;
  return new;
end;
$$;

drop trigger if exists workout_sets_match_kind on public.workout_sets;
create trigger workout_sets_match_kind
  before insert on public.workout_sets
  for each row execute function public.workout_set_matches_kind();

-- ---------- RPCs (spec 06 §7.4) ----------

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

  insert into public.workouts
    (id, user_id, workout_date, time_zone, title, note, started_at, finished_at, body_weight_kg)
  values (
    v_id, v_uid, v_date, v_tz,
    nullif(btrim(p_workout ->> 'title'), ''),
    nullif(btrim(p_workout ->> 'note'), ''),
    v_started, v_finished,
    v_body_weight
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

-- Last time's sets per exercise (the most recent workout that contains it). Null = all exercises.
create or replace function public.last_sets(p_exercise_ids uuid[] default null)
returns table (
  exercise_id uuid, set_number smallint, reps int, weight_kg numeric,
  added_weight_kg numeric, duration_sec int, workout_date date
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
         s.duration_sec, l.workout_date
  from latest l
  join public.workout_sets s on s.workout_id = l.workout_id and s.exercise_id = l.exercise_id
  order by s.exercise_id, s.set_number;
$$;

-- Today's list: all workouts of the most recent p_weeks weeks that have workouts, newest first.
-- Paged by whole weeks (cursor = the oldest week_start already shown), so per-week counts are complete.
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
  select
    w.id, w.workout_date, w.week_start, w.title, w.started_at, w.finished_at,
    count(distinct s.exercise_id)::int,
    count(s.id)::int,
    -- weighted: weight × reps; bodyweight: (body weight snapshot + added weight) × reps,
    -- a missing snapshot counts 0 (§0.1 P2); timed: 0 (reps is null)
    coalesce(sum(
      case
        when s.weight_kg is not null then s.weight_kg * s.reps
        when s.reps is not null
          then (coalesce(w.body_weight_kg, 0) + coalesce(s.added_weight_kg, 0)) * s.reps
        else 0
      end), 0),
    -- muscle group keys by number of sets, most first (ties: catalog order)
    (select array_agg(g.muscle_group order by g.n desc, g.sort_order)
       from (select e.muscle_group, mg.sort_order, count(*) as n
               from public.workout_sets s2
               join public.exercises e on e.id = s2.exercise_id
               join public.muscle_groups mg on mg.key = e.muscle_group
              where s2.workout_id = w.id
              group by e.muscle_group, mg.sort_order) g),
    -- exercise names in workout order
    (select array_agg(x.name order by x.position)
       from (select distinct on (s3.position) s3.position, e.name
               from public.workout_sets s3
               join public.exercises e on e.id = s3.exercise_id
              where s3.workout_id = w.id
              order by s3.position) x)
  from public.workouts w
  join weeks k on k.week_start = w.week_start
  left join public.workout_sets s on s.workout_id = w.id
  where w.user_id = (select auth.uid())
  group by w.id
  order by w.workout_date desc, w.created_at desc;
$$;

-- ---------- RLS & privileges (spec 06 §8) ----------

revoke all on public.muscle_groups from anon, authenticated;
revoke all on public.exercises     from anon, authenticated;
revoke all on public.workouts      from anon, authenticated;
revoke all on public.workout_sets  from anon, authenticated;
revoke all on public.profiles_private from anon, authenticated;

-- muscle_groups: everyone logged in reads; nobody writes through the API (migrations only)
grant select on public.muscle_groups to authenticated;

drop policy if exists "muscle groups readable" on public.muscle_groups;
create policy "muscle groups readable" on public.muscle_groups
  for select to authenticated using (true);

-- exercises: read global + own; create and edit own (name, muscle group, archive). user_id and
-- slug are not insertable, so nobody can create a global exercise through the API. kind and
-- allows_added_weight are fixed after creation. No delete.
grant select on public.exercises to authenticated;
grant insert (name, kind, muscle_group, allows_added_weight) on public.exercises to authenticated;
grant update (name, muscle_group, archived_at) on public.exercises to authenticated;

drop policy if exists "exercises readable: global or own" on public.exercises;
create policy "exercises readable: global or own" on public.exercises
  for select to authenticated
  using (user_id is null or user_id = (select auth.uid()));

drop policy if exists "own exercises insertable" on public.exercises;
create policy "own exercises insertable" on public.exercises
  for insert to authenticated
  with check (user_id = (select auth.uid()));

drop policy if exists "own exercises updatable" on public.exercises;
create policy "own exercises updatable" on public.exercises
  for update to authenticated
  using (user_id = (select auth.uid()))          -- global rows (user_id null) never match
  with check (user_id = (select auth.uid()));

-- workouts: own rows only. Read and delete (delete is always allowed, also in closed weeks,
-- §0 Q2/Q8). No insert or update grant: saving goes through save_workout (week lock, §7.4).
grant select, delete on public.workouts to authenticated;

drop policy if exists "own workouts readable" on public.workouts;
create policy "own workouts readable" on public.workouts
  for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists "own workouts deletable" on public.workouts;
create policy "own workouts deletable" on public.workouts
  for delete to authenticated using (user_id = (select auth.uid()));

-- workout_sets: own rows only, read only. Written by save_workout, deleted by the workout's cascade.
grant select on public.workout_sets to authenticated;

drop policy if exists "own sets readable" on public.workout_sets;
create policy "own sets readable" on public.workout_sets
  for select to authenticated using (user_id = (select auth.uid()));

-- profiles_private: the owner only (read, create, change). Clearing = setting null, so no delete.
-- user_id is not insertable or updatable: the default auth.uid() always fills it.
-- No admin exception: the admin cannot read anyone's body weight. Phase 6 crew functions must
-- never select from this table or expose workouts.body_weight_kg.
grant select on public.profiles_private to authenticated;
grant insert (body_weight_kg) on public.profiles_private to authenticated;
grant update (body_weight_kg) on public.profiles_private to authenticated;

drop policy if exists "own private profile readable" on public.profiles_private;
create policy "own private profile readable" on public.profiles_private
  for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists "own private profile insertable" on public.profiles_private;
create policy "own private profile insertable" on public.profiles_private
  for insert to authenticated with check (user_id = (select auth.uid()));

drop policy if exists "own private profile updatable" on public.profiles_private;
create policy "own private profile updatable" on public.profiles_private
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- Functions. Supabase grants EXECUTE on new public functions to anon by default: close them.
revoke all on function public.save_workout(jsonb) from public, anon;
grant execute on function public.save_workout(jsonb) to authenticated;
revoke all on function public.last_sets(uuid[]) from public, anon;
grant execute on function public.last_sets(uuid[]) to authenticated;
revoke all on function public.workout_summaries(date, int) from public, anon;
grant execute on function public.workout_summaries(date, int) to authenticated;
revoke all on function public.workout_set_matches_kind() from public, anon, authenticated;

-- ---------- Seed (spec 06 §7.3); last. The SQL Editor runs the script as one transaction, so a seed
-- error rolls back everything; the file is idempotent, so fix the typo and run it again ----------

-- Muscle groups. Re-runnable: labels and order can be corrected later; keys never change.
insert into public.muscle_groups (key, label, sort_order) values
  ('chest', 'Chest', 10), ('back', 'Back', 20), ('shoulders', 'Shoulders', 30),
  ('biceps', 'Biceps', 40), ('triceps', 'Triceps', 50), ('forearms', 'Forearms', 60),
  ('core', 'Core', 70), ('legs', 'Legs', 80), ('glutes', 'Glutes', 90),
  ('calves', 'Calves', 100), ('full_body', 'Full body', 110)
on conflict (key) do update
  set label = excluded.label, sort_order = excluded.sort_order;

-- Global default exercises. Re-runnable: name and muscle group can be corrected later,
-- kind never changes (existing sets depend on it), allows_added_weight can only be switched on.
insert into public.exercises (user_id, slug, name, kind, muscle_group, allows_added_weight)
select null, v.slug, v.name, v.kind, v.muscle_group, v.allows_added_weight
from (values
  -- chest
  ('bench-press',                'Bench press',                'weighted',   'chest',     false),
  ('incline-bench-press',        'Incline bench press',        'weighted',   'chest',     false),
  ('dumbbell-bench-press',       'Dumbbell bench press',       'weighted',   'chest',     false),
  ('incline-dumbbell-press',     'Incline dumbbell press',     'weighted',   'chest',     false),
  ('machine-chest-press',        'Machine chest press',        'weighted',   'chest',     false),
  ('chest-fly',                  'Chest fly',                  'weighted',   'chest',     false),
  ('push-up',                    'Push-up',                    'bodyweight', 'chest',     true),
  ('dip',                        'Dip',                        'bodyweight', 'chest',     true),
  -- back
  ('deadlift',                   'Deadlift',                   'weighted',   'back',      false),
  ('barbell-row',                'Barbell row',                'weighted',   'back',      false),
  ('dumbbell-row',               'Dumbbell row',               'weighted',   'back',      false),
  ('lat-pulldown',               'Lat pulldown',               'weighted',   'back',      false),
  ('seated-cable-row',           'Seated cable row',           'weighted',   'back',      false),
  ('pull-up',                    'Pull-up',                    'bodyweight', 'back',      true),
  ('chin-up',                    'Chin-up',                    'bodyweight', 'back',      true),
  ('inverted-row',               'Inverted row',               'bodyweight', 'back',      false),
  -- shoulders
  ('overhead-press',             'Overhead press',             'weighted',   'shoulders', false),
  ('dumbbell-shoulder-press',    'Dumbbell shoulder press',    'weighted',   'shoulders', false),
  ('lateral-raise',              'Lateral raise',              'weighted',   'shoulders', false),
  ('face-pull',                  'Face pull',                  'weighted',   'shoulders', false),
  ('rear-delt-fly',              'Rear delt fly',              'weighted',   'shoulders', false),
  -- biceps
  ('barbell-curl',               'Barbell curl',               'weighted',   'biceps',    false),
  ('dumbbell-curl',              'Dumbbell curl',              'weighted',   'biceps',    false),
  ('hammer-curl',                'Hammer curl',                'weighted',   'biceps',    false),
  -- triceps
  ('triceps-pushdown',           'Triceps pushdown',           'weighted',   'triceps',   false),
  ('overhead-triceps-extension', 'Overhead triceps extension', 'weighted',   'triceps',   false),
  ('skull-crusher',              'Skull crusher',              'weighted',   'triceps',   false),
  -- forearms
  ('wrist-curl',                 'Wrist curl',                 'weighted',   'forearms',  false),
  ('dead-hang',                  'Dead hang',                  'timed',      'forearms',  false),
  -- core
  ('plank',                      'Plank',                      'timed',      'core',      false),
  ('side-plank',                 'Side plank',                 'timed',      'core',      false),
  ('hanging-leg-raise',          'Hanging leg raise',          'bodyweight', 'core',      false),
  ('crunch',                     'Crunch',                     'bodyweight', 'core',      false),
  ('cable-crunch',               'Cable crunch',               'weighted',   'core',      false),
  ('ab-wheel-rollout',           'Ab wheel rollout',           'bodyweight', 'core',      false),
  -- legs
  ('squat',                      'Squat',                      'weighted',   'legs',      false),
  ('front-squat',                'Front squat',                'weighted',   'legs',      false),
  ('leg-press',                  'Leg press',                  'weighted',   'legs',      false),
  ('romanian-deadlift',          'Romanian deadlift',          'weighted',   'legs',      false),
  ('lunge',                      'Lunge',                      'weighted',   'legs',      false),
  ('bulgarian-split-squat',      'Bulgarian split squat',      'weighted',   'legs',      false),
  ('leg-extension',              'Leg extension',              'weighted',   'legs',      false),
  ('leg-curl',                   'Leg curl',                   'weighted',   'legs',      false),
  ('wall-sit',                   'Wall sit',                   'timed',      'legs',      false),
  -- glutes
  ('hip-thrust',                 'Hip thrust',                 'weighted',   'glutes',    false),
  ('glute-bridge',               'Glute bridge',               'bodyweight', 'glutes',    false),
  -- calves
  ('standing-calf-raise',        'Standing calf raise',        'weighted',   'calves',    false),
  ('seated-calf-raise',          'Seated calf raise',          'weighted',   'calves',    false),
  -- full body
  ('kettlebell-swing',           'Kettlebell swing',           'weighted',   'full_body', false),
  ('burpee',                     'Burpee',                     'bodyweight', 'full_body', false)
) as v (slug, name, kind, muscle_group, allows_added_weight)
on conflict (slug) do update
  set name = excluded.name,
      muscle_group = excluded.muscle_group,
      allows_added_weight = public.exercises.allows_added_weight or excluded.allows_added_weight;
