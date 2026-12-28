-- Spec 18: manage own exercises (type change while never logged, delete while never logged).
-- Run after 20261223001100. Purely additive: no new table or column, no change to existing
-- functions or policies. The released 1.6.x client only updates name, muscle_group and archived_at,
-- so it never touches the new grants, the trigger or the function.

-- ---------- 9.1 column grants ----------
-- The type columns become updatable for own rows (RLS "own exercises updatable" still decides which
-- rows; globals and other members' rows match nothing). Switching to or from cardio sends kind,
-- muscle_group and cardio_metric in one update so the existing check constraints hold.
grant update (kind, allows_added_weight, cardio_metric) on public.exercises to authenticated;

-- ---------- 9.2 guard: the type of a logged exercise stays fixed ----------
-- security definer so the check sees every set regardless of RLS. Turning "+ kg" on is always fine.
-- It also applies to the editor role: a migration cannot retype a logged global exercise either.
-- Residual: a set saved in the same instant on another device can still commit with the old kind
-- (workout_set_matches_kind reads kind without a lock; accepted, spec 18 §9.5).
create or replace function private.exercise_type_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.kind is distinct from old.kind
     or new.cardio_metric is distinct from old.cardio_metric
     or (old.allows_added_weight and not new.allows_added_weight) then
    if exists (select 1 from public.workout_sets s where s.exercise_id = old.id) then
      raise exception 'exercise_type_locked' using errcode = 'P0001';
    end if;
  end if;
  return new;
end
$$;

-- Only the trigger runs it; nobody calls it through the API
revoke all on function private.exercise_type_guard() from public, anon, authenticated;

drop trigger if exists exercises_type_guard on public.exercises;
create trigger exercises_type_guard
  before update of kind, cardio_metric, allows_added_weight on public.exercises
  for each row execute function private.exercise_type_guard();

-- ---------- 9.3 delete an own exercise that was never logged ----------
-- No delete grant on the table: this function is the only way. Idempotent (a retry is safe).
create or replace function public.delete_own_exercise(p_exercise_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner uuid;
begin
  if (select auth.uid()) is null or p_exercise_id is null then
    raise exception 'invalid_request' using errcode = '22023';
  end if;
  -- Lock the row. With the deferred FK, a parallel save that commits after us fails its FK check,
  -- and one that commits before us is seen by the check below
  select e.user_id into v_owner from public.exercises e where e.id = p_exercise_id for update;
  if not found or v_owner is distinct from (select auth.uid()) then
    return;  -- gone already, global, or someone else's: nothing to do, nothing revealed
  end if;
  if exists (select 1 from public.workout_sets s where s.exercise_id = p_exercise_id) then
    raise exception 'exercise_in_use' using errcode = 'P0001';
  end if;
  delete from public.routine_exercises where exercise_id = p_exercise_id and user_id = (select auth.uid());
  delete from public.exercises where id = p_exercise_id;  -- favourites go by FK cascade
end
$$;

revoke all on function public.delete_own_exercise(uuid) from public, anon;
grant execute on function public.delete_own_exercise(uuid) to authenticated;

-- Rollback:
--   drop trigger exercises_type_guard on public.exercises;
--   drop function private.exercise_type_guard();
--   drop function public.delete_own_exercise(uuid);
--   revoke update (kind, allows_added_weight, cardio_metric) on public.exercises from authenticated;
