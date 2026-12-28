-- Spec 17 (1.6.1), review 07 N8: exercise_progress looked up the body weight once per SET
-- (the lateral subquery was pulled up into the per-set aggregate). Now once per workout, in a
-- materialized CTE. Performance only: same name, argument, return columns, types and order, same
-- values, so the released 1.6.0 client is unaffected. 'create or replace' refuses a changed
-- return type, so any drift fails loudly. Run after 20261222001000.
-- Rollback: paste lines 444-518 of 20261222000900_cardio.sql (the create or replace) and run them.
-- Do not run the 'drop function' at line 258 of that file: it would break 1.6.0 and lose the grants.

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
  with ws as materialized (
    -- one body weight lookup per workout (R07-N8); only workouts that contain the exercise
    select w.id, w.workout_date, w.created_at, public.body_weight_at(w.workout_date) as bw
    from public.workouts w
    where exists (select 1 from public.workout_sets s0
                  where s0.workout_id = w.id
                    and s0.user_id = (select auth.uid())
                    and s0.exercise_id = p_exercise_id)
  ),
  sessions as (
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
              then (coalesce(w.bw, 0) + coalesce(s.added_weight_kg, 0)) * s.reps
            else 0
          end) as volume_kg,
      max(s.distance_m) as max_distance_m,
      min(s.duration_sec::numeric / s.distance_m * 1000)
        filter (where s.distance_m >= case e.cardio_metric
                                        when 'm_pace100' then 100
                                        when 'm_pace500' then 500
                                        else 1000 end) as best_sec_per_km
    from public.workout_sets s
    join ws w on w.id = s.workout_id
    join public.exercises e on e.id = s.exercise_id
    where s.user_id = (select auth.uid())
      and s.exercise_id = p_exercise_id
    group by w.id, w.workout_date, w.created_at, w.bw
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

revoke all on function public.exercise_progress(uuid) from public, anon;
grant execute on function public.exercise_progress(uuid) to authenticated;
