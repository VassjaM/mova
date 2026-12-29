-- RLS smoke test (spec 05 Appendix A). Run in the SQL Editor after the bootstrap
-- (a member test account is needed too).
-- Replace the UUIDs (select id, username, role from public.profiles;).
-- Every block is a transaction that is rolled back, so nothing changes.
-- An error aborts the rest of its block, so each check that expects an error has its own block:
-- run the blocks one at a time (select the block, then "Run selected").

-- A1 anon: expect "permission denied for table profiles"
begin; set local role anon;
select count(*) from public.profiles;
rollback;

-- A2 anon: expect {"invite": "unknown"}
begin; set local role anon;
select public.check_signup('XXXXXXXX');
rollback;

-- A3 anon: expect "permission denied for function invite_status"
begin; set local role anon;
select public.invite_status('XXXXXXXX');
rollback;

-- M1 member: expect all profiles, 0 invites, and "UPDATE 0" for someone else's profile
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
select count(*) from public.profiles;
select count(*) from public.invites;
update public.profiles set display_name = 'X' where id = '<ADMIN_UUID>';
rollback;

-- M2 member: expect "permission denied for table profiles" (role is not updatable)
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
update public.profiles set role = 'admin' where id = '<MEMBER_UUID>';
rollback;

-- M3 member: expect "new row violates row-level security policy"
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
insert into public.invites (note) values ('hack');
rollback;

-- D1 admin: expect 1 row with a generated code, your id, expiry in 14 days; then "UPDATE 1"
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<ADMIN_UUID>", "role": "authenticated"}';
insert into public.invites (note) values ('smoke') returning code, created_by, expires_at;
update public.invites set revoked_at = now() where note = 'smoke';
rollback;

-- D2 admin: expect "permission denied for table invites" (used_at is not updatable)
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<ADMIN_UUID>", "role": "authenticated"}';
update public.invites set used_at = now() where note = 'Admin-Bootstrap';
rollback;

-- D3 admin: expect "DELETE 0" (the bootstrap invite is used by the admin account, so the delete policy of
-- spec 09 §22.3 filters it out; before that migration: "permission denied for table invites")
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<ADMIN_UUID>", "role": "authenticated"}';
delete from public.invites where note = 'Admin-Bootstrap';
rollback;

-- M4 member: expect "permission denied for table profiles" (username is not updatable)
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
update public.profiles set username = 'x' where id = '<MEMBER_UUID>';
rollback;

-- D4 admin: expect "permission denied for table invites" or "UPDATE 0" (a revoked invite cannot be un-revoked)
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<ADMIN_UUID>", "role": "authenticated"}';
update public.invites set revoked_at = null where revoked_at is not null;
rollback;

-- ===== Phase 4: muscle groups, exercises, workouts, workout_sets (spec 06 Appendix A) =====

-- E1 anon: expect "permission denied for table exercises"
begin; set local role anon;
select count(*) from public.exercises;
rollback;

-- E2 anon: expect "permission denied for function save_workout"
begin; set local role anon;
select public.save_workout('{}'::jsonb);
rollback;

-- E3 member: expect global = 50 and own = 0 (or the number of the member's own custom exercises)
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
select count(*) filter (where user_id is null) as global,
       count(*) filter (where user_id is not null) as own
from public.exercises;
rollback;

-- E4 member: expect "UPDATE 0" (global exercises are read-only)
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
update public.exercises set name = 'Hacked' where slug = 'bench-press';
rollback;

-- E5 member: expect "permission denied for table exercises" (user_id is not insertable: no global exercises via the API)
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
insert into public.exercises (user_id, name, kind, muscle_group) values (null, 'Global hack', 'weighted', 'chest');
rollback;

-- E6 member: expect "permission denied for table exercises" (no delete)
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
delete from public.exercises where slug = 'bench-press';
rollback;

-- E7 member: expect "permission denied for table exercises" (kind is not updatable)
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
update public.exercises set kind = 'timed' where slug = 'bench-press';
rollback;

-- E8 member: expect 1 row with the member's id as user_id, an empty slug and allows_added_weight = true
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
insert into public.exercises (name, kind, muscle_group, allows_added_weight)
values ('Smoke ring dip', 'bodyweight', 'chest', true)
returning user_id, slug, allows_added_weight;
rollback;

-- E9 member: expect 0 (another user's custom exercise is invisible)
begin;
insert into public.exercises (id, user_id, name, kind)
values ('22222222-2222-4222-8222-222222222222', '<ADMIN_UUID>', 'Admin secret', 'weighted');
set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
select count(*) from public.exercises where id = '22222222-2222-4222-8222-222222222222';
rollback;

-- E10 member: expect "new row violates check constraint" (added weight only for bodyweight)
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
insert into public.exercises (name, kind, allows_added_weight) values ('Smoke press', 'weighted', true);
rollback;

-- M1 member: expect 11 rows
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
select key, label from public.muscle_groups order by sort_order;
rollback;

-- M2 member: expect "permission denied for table muscle_groups"
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
insert into public.muscle_groups (key, label, sort_order) values ('neck', 'Neck', 120);
rollback;

-- W1 member: expect first = second = 11111111-…, then 2 and the Monday of this week (idempotent, no duplicate sets)
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
select public.save_workout(p.j) as first, public.save_workout(p.j) as second
from (select jsonb_build_object(
  'id', '11111111-1111-4111-8111-111111111111',
  'workout_date', (now() at time zone 'UTC')::date, 'time_zone', 'UTC',
  'exercises', jsonb_build_array(jsonb_build_object(
    'exercise_id', (select id from public.exercises where slug = 'bench-press'),
    'sets', jsonb_build_array(
      jsonb_build_object('reps', 8, 'weight_kg', 80, 'logged_at', now()),
      jsonb_build_object('reps', 8, 'weight_kg', 82.5, 'logged_at', now()))))) as j) as p;
select count(*) from public.workout_sets where workout_id = '11111111-1111-4111-8111-111111111111';
select week_start, started_at from public.workouts where id = '11111111-1111-4111-8111-111111111111';
rollback;

-- W2 admin cannot see or delete a member's workout: expect a uuid, then 0, then "DELETE 0"
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
select public.save_workout(jsonb_build_object(
  'id', '11111111-1111-4111-8111-111111111111',
  'workout_date', (now() at time zone 'UTC')::date, 'time_zone', 'UTC',
  'exercises', jsonb_build_array(jsonb_build_object(
    'exercise_id', (select id from public.exercises where slug = 'plank'),
    'sets', jsonb_build_array(jsonb_build_object('duration_sec', 60, 'logged_at', now()))))));
set local request.jwt.claims = '{"sub": "<ADMIN_UUID>", "role": "authenticated"}';
select count(*) from public.workouts where id = '11111111-1111-4111-8111-111111111111';
delete from public.workouts where id = '11111111-1111-4111-8111-111111111111';
rollback;

-- W3 member: expect "set_does_not_match_kind" (bench press without weight); nothing is saved
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
select public.save_workout(jsonb_build_object(
  'id', '11111111-1111-4111-8111-111111111111',
  'workout_date', (now() at time zone 'UTC')::date, 'time_zone', 'UTC',
  'exercises', jsonb_build_array(jsonb_build_object(
    'exercise_id', (select id from public.exercises where slug = 'bench-press'),
    'sets', jsonb_build_array(jsonb_build_object('reps', 8, 'logged_at', now()))))));
rollback;

-- W4 member: expect "exercise_not_found" (another user's custom exercise cannot be used)
begin;
insert into public.exercises (id, user_id, name, kind)
values ('22222222-2222-4222-8222-222222222222', '<ADMIN_UUID>', 'Admin secret', 'weighted');
set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
select public.save_workout(jsonb_build_object(
  'id', '11111111-1111-4111-8111-111111111111',
  'workout_date', (now() at time zone 'UTC')::date, 'time_zone', 'UTC',
  'exercises', jsonb_build_array(jsonb_build_object(
    'exercise_id', '22222222-2222-4222-8222-222222222222',
    'sets', jsonb_build_array(jsonb_build_object('reps', 5, 'weight_kg', 50, 'logged_at', now()))))));
rollback;

-- W5 member: expect "permission denied for table workout_sets" (no direct inserts; save_workout is the only path)
begin;
insert into public.workouts (id, user_id, workout_date, time_zone)
values ('33333333-3333-4333-8333-333333333333', '<ADMIN_UUID>', current_date, 'UTC');
set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
insert into public.workout_sets (workout_id, exercise_id, position, set_number, reps, weight_kg, logged_at)
values ('33333333-3333-4333-8333-333333333333',
        (select id from public.exercises where slug = 'bench-press'), 0, 1, 5, 50, now());
rollback;

-- W6 member: expect "permission denied for table workouts" (no direct insert)
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
insert into public.workouts (workout_date, time_zone) values (current_date, 'UTC');
rollback;

-- W7 member: expect "permission denied for table workouts" (no update in v1)
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
update public.workouts set note = 'x';
rollback;

-- W8 member: expect "empty_workout"
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
select public.save_workout(jsonb_build_object(
  'id', '11111111-1111-4111-8111-111111111111',
  'workout_date', (now() at time zone 'UTC')::date, 'time_zone', 'UTC',
  'exercises', '[]'::jsonb));
rollback;

-- W9 member deletes own workout: expect a uuid, "DELETE 1", then 0 (sets go with the cascade)
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
select public.save_workout(jsonb_build_object(
  'id', '11111111-1111-4111-8111-111111111111',
  'workout_date', (now() at time zone 'UTC')::date, 'time_zone', 'UTC',
  'exercises', jsonb_build_array(jsonb_build_object(
    'exercise_id', (select id from public.exercises where slug = 'push-up'),
    'sets', jsonb_build_array(jsonb_build_object('reps', 20, 'logged_at', now()))))));
delete from public.workouts where id = '11111111-1111-4111-8111-111111111111';
select count(*) from public.workout_sets where workout_id = '11111111-1111-4111-8111-111111111111';
rollback;

-- W10 member: expect "new row violates check constraint" (82.3 kg is not on the 0.25 grid)
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
select public.save_workout(jsonb_build_object(
  'id', '11111111-1111-4111-8111-111111111111',
  'workout_date', (now() at time zone 'UTC')::date, 'time_zone', 'UTC',
  'exercises', jsonb_build_array(jsonb_build_object(
    'exercise_id', (select id from public.exercises where slug = 'bench-press'),
    'sets', jsonb_build_array(jsonb_build_object('reps', 8, 'weight_kg', 82.3, 'logged_at', now()))))));
rollback;

-- W11 member: expect rows only for the member's own sets (here: the pull-up set with +10 kg),
-- then one summary row with volume_kg = 80 (no body weight in the payload: only added weight counts)
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
select public.save_workout(jsonb_build_object(
  'id', '11111111-1111-4111-8111-111111111111',
  'workout_date', (now() at time zone 'UTC')::date, 'time_zone', 'UTC',
  'exercises', jsonb_build_array(jsonb_build_object(
    'exercise_id', (select id from public.exercises where slug = 'pull-up'),
    'sets', jsonb_build_array(jsonb_build_object('reps', 8, 'added_weight_kg', 10, 'logged_at', now()))))));
select * from public.last_sets(array[(select id from public.exercises where slug = 'pull-up')]);
select id, week_start, volume_kg from public.workout_summaries() where id = '11111111-1111-4111-8111-111111111111';
rollback;

-- W12 member: expect "set_does_not_match_kind" (crunch does not allow added weight)
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
select public.save_workout(jsonb_build_object(
  'id', '11111111-1111-4111-8111-111111111111',
  'workout_date', (now() at time zone 'UTC')::date, 'time_zone', 'UTC',
  'exercises', jsonb_build_array(jsonb_build_object(
    'exercise_id', (select id from public.exercises where slug = 'crunch'),
    'sets', jsonb_build_array(jsonb_build_object('reps', 20, 'added_weight_kg', 5, 'logged_at', now()))))));
rollback;

-- W13 member, body weight snapshot: expect a uuid, then body_weight_kg = 80.0 and volume_kg = 2320
-- ((80 + 10) × 8 + 80 × 20), then after changing the profile body weight to 90: still 80.0 and 2320
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
select public.save_workout(jsonb_build_object(
  'id', '11111111-1111-4111-8111-111111111111',
  'workout_date', (now() at time zone 'UTC')::date, 'time_zone', 'UTC',
  'body_weight_kg', 80,
  'exercises', jsonb_build_array(
    jsonb_build_object(
      'exercise_id', (select id from public.exercises where slug = 'pull-up'),
      'sets', jsonb_build_array(jsonb_build_object('reps', 8, 'added_weight_kg', 10, 'logged_at', now()))),
    jsonb_build_object(
      'exercise_id', (select id from public.exercises where slug = 'push-up'),
      'sets', jsonb_build_array(jsonb_build_object('reps', 20, 'logged_at', now()))))));
select w.body_weight_kg, s.volume_kg
from public.workouts w join public.workout_summaries() s on s.id = w.id
where w.id = '11111111-1111-4111-8111-111111111111';
insert into public.profiles_private (body_weight_kg) values (90)
on conflict (user_id) do update set body_weight_kg = excluded.body_weight_kg;
select w.body_weight_kg, s.volume_kg
from public.workouts w join public.workout_summaries() s on s.id = w.id
where w.id = '11111111-1111-4111-8111-111111111111';
rollback;

-- W14 member: expect "new row for relation "workouts" violates check constraint" (body weight 500); nothing is saved
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
select public.save_workout(jsonb_build_object(
  'id', '11111111-1111-4111-8111-111111111111',
  'workout_date', (now() at time zone 'UTC')::date, 'time_zone', 'UTC',
  'body_weight_kg', 500,
  'exercises', jsonb_build_array(jsonb_build_object(
    'exercise_id', (select id from public.exercises where slug = 'push-up'),
    'sets', jsonb_build_array(jsonb_build_object('reps', 20, 'logged_at', now()))))));
rollback;

-- B1 anon: expect "permission denied for table profiles_private"
begin; set local role anon;
select count(*) from public.profiles_private;
rollback;

-- B2 member saves own body weight: expect the member's id and 78.5 (rounded to 0.1)
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
insert into public.profiles_private (body_weight_kg) values (78.46)
on conflict (user_id) do update set body_weight_kg = excluded.body_weight_kg
returning user_id, body_weight_kg;
rollback;

-- B3 member cannot see or change the admin's body weight: expect 0, then "UPDATE 0"
begin;
insert into public.profiles_private (user_id, body_weight_kg) values ('<ADMIN_UUID>', 90)
on conflict (user_id) do update set body_weight_kg = excluded.body_weight_kg;
set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
select count(*) from public.profiles_private where user_id = '<ADMIN_UUID>';
update public.profiles_private set body_weight_kg = 50 where user_id = '<ADMIN_UUID>';
rollback;

-- B4 admin cannot see the member's body weight: expect 0 (no admin exception)
begin;
insert into public.profiles_private (user_id, body_weight_kg) values ('<MEMBER_UUID>', 80)
on conflict (user_id) do update set body_weight_kg = excluded.body_weight_kg;
set local role authenticated;
set local request.jwt.claims = '{"sub": "<ADMIN_UUID>", "role": "authenticated"}';
select count(*) from public.profiles_private where user_id = '<MEMBER_UUID>';
rollback;

-- B5 member: expect "permission denied for table profiles_private" (user_id is not insertable)
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
insert into public.profiles_private (user_id, body_weight_kg) values ('<ADMIN_UUID>', 80);
rollback;

-- B6 member: expect "new row for relation "profiles_private" violates check constraint" (25 kg is below 30)
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
insert into public.profiles_private (body_weight_kg) values (25);
rollback;

-- B7 member: expect "permission denied for table profiles_private" (no delete; clearing = null)
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
delete from public.profiles_private;
rollback;

-- B8 the crew-readable profiles table has no body weight: expect 0
select count(*) from information_schema.columns
where table_schema = 'public' and table_name = 'profiles' and column_name like '%weight%';

-- U1 postgres: needs a throwaway member with one custom exercise used in one saved workout.
-- Expect "DELETE 1" and no error (the deferred exercise_id FK is checked at SET CONSTRAINTS).
begin;
delete from public.profiles where id = '<THROWAWAY_UUID>';
set constraints all immediate;
rollback;

-- L1 member: expect "week_locked" (a workout three weeks ago; its upload window is over)
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
select public.save_workout(jsonb_build_object(
  'id', '11111111-1111-4111-8111-111111111111',
  'workout_date', (now() at time zone 'UTC')::date - 21, 'time_zone', 'UTC',
  'exercises', jsonb_build_array(jsonb_build_object(
    'exercise_id', (select id from public.exercises where slug = 'push-up'),
    'sets', jsonb_build_array(jsonb_build_object('reps', 20, 'logged_at', now() - interval '21 days'))))));
rollback;

-- L2 member: expect "set_outside_week" (dated today, but a set logged 8 days ago)
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
select public.save_workout(jsonb_build_object(
  'id', '11111111-1111-4111-8111-111111111111',
  'workout_date', (now() at time zone 'UTC')::date, 'time_zone', 'UTC',
  'exercises', jsonb_build_array(jsonb_build_object(
    'exercise_id', (select id from public.exercises where slug = 'push-up'),
    'sets', jsonb_build_array(jsonb_build_object('reps', 20, 'logged_at', now() - interval '8 days'))))));
rollback;

-- L3 member: expect "date_in_future"
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
select public.save_workout(jsonb_build_object(
  'id', '11111111-1111-4111-8111-111111111111',
  'workout_date', (now() at time zone 'UTC')::date + 2, 'time_zone', 'UTC',
  'exercises', jsonb_build_array(jsonb_build_object(
    'exercise_id', (select id from public.exercises where slug = 'push-up'),
    'sets', jsonb_build_array(jsonb_build_object('reps', 20, 'logged_at', now()))))));
rollback;

-- L4 member: expect "invalid_time_zone"
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
select public.save_workout(jsonb_build_object(
  'id', '11111111-1111-4111-8111-111111111111',
  'workout_date', (now() at time zone 'UTC')::date, 'time_zone', 'Mars/Olympus',
  'exercises', '[]'::jsonb));
rollback;

-- L5 member deletes an own workout of a long-closed week: expect "DELETE 1" (delete is never locked)
begin;
insert into public.workouts (id, user_id, workout_date, time_zone)
values ('33333333-3333-4333-8333-333333333333', '<MEMBER_UUID>', current_date - 60, 'UTC');
set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
delete from public.workouts where id = '33333333-3333-4333-8333-333333333333';
rollback;

-- ===== Phase 5: weekly goals, routines, body weight log, progress (spec 07 Appendix A) =====

-- G1 anon: expect "permission denied for table weekly_goals"
begin; set local role anon;
select count(*) from public.weekly_goals;
rollback;

-- G2 member sets this week's goal: expect 1 row with target 3
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
select public.set_weekly_goal(3, (now() at time zone 'UTC')::date - (extract(isodow from (now() at time zone 'UTC')::date)::int - 1));
select week_start, target from public.weekly_goals;
rollback;

-- G3 member: expect "invalid_week" (three weeks ago)
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
select public.set_weekly_goal(3, (now() at time zone 'UTC')::date - (extract(isodow from (now() at time zone 'UTC')::date)::int - 1) - 21);
rollback;

-- G4 member: expect "invalid_target"
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
select public.set_weekly_goal(9, (now() at time zone 'UTC')::date - (extract(isodow from (now() at time zone 'UTC')::date)::int - 1));
rollback;

-- G5 member: expect "permission denied for table weekly_goals" (no direct writes)
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
insert into public.weekly_goals (week_start, target) values (date '2026-01-05', 1);
rollback;

-- G6 admin cannot see the member's goal: expect 0
begin;
insert into public.weekly_goals (user_id, week_start, target) values ('<MEMBER_UUID>', date '2026-12-14', 3);
set local role authenticated;
set local request.jwt.claims = '{"sub": "<ADMIN_UUID>", "role": "authenticated"}';
select count(*) from public.weekly_goals where user_id = '<MEMBER_UUID>';
rollback;

-- R1 member saves a routine: expect one uuid in the array, then 2 routine_exercises rows and position 0
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
select public.save_routines(jsonb_build_array(jsonb_build_object(
  'name', 'Smoke push', 'in_split', true,
  'exercises', jsonb_build_array(
    jsonb_build_object('exercise_id', (select id from public.exercises where slug = 'bench-press'), 'target_sets', 4),
    jsonb_build_object('exercise_id', (select id from public.exercises where slug = 'dip'))))));
select count(*) from public.routine_exercises;
select rotation_position from public.routines where name = 'Smoke push';
rollback;

-- R2 member cannot use the admin's custom exercise: expect "new row violates row-level security policy"
begin;
insert into public.exercises (id, user_id, name, kind)
values ('22222222-2222-4222-8222-222222222222', '<ADMIN_UUID>', 'Admin secret', 'weighted');
set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
select public.save_routines(jsonb_build_array(jsonb_build_object(
  'name', 'Smoke steal',
  'exercises', jsonb_build_array(jsonb_build_object('exercise_id', '22222222-2222-4222-8222-222222222222')))));
rollback;

-- R3 admin cannot see the member's routine: expect 0
begin;
insert into public.routines (id, user_id, name) values ('55555555-5555-4555-8555-555555555555', '<MEMBER_UUID>', 'Smoke private');
set local role authenticated;
set local request.jwt.claims = '{"sub": "<ADMIN_UUID>", "role": "authenticated"}';
select count(*) from public.routines where id = '55555555-5555-4555-8555-555555555555';
rollback;

-- R4 save_workout links an own routine and drops a foreign one: expect the own id, then null
begin;
insert into public.routines (id, user_id, name) values
  ('55555555-5555-4555-8555-555555555555', '<MEMBER_UUID>', 'Smoke own'),
  ('66666666-6666-4666-8666-666666666666', '<ADMIN_UUID>', 'Smoke foreign');
set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
select public.save_workout(jsonb_build_object(
  'id', '11111111-1111-4111-8111-111111111111', 'routine_id', '55555555-5555-4555-8555-555555555555',
  'workout_date', (now() at time zone 'UTC')::date, 'time_zone', 'UTC',
  'exercises', jsonb_build_array(jsonb_build_object(
    'exercise_id', (select id from public.exercises where slug = 'plank'),
    'sets', jsonb_build_array(jsonb_build_object('duration_sec', 60, 'logged_at', now())))))));
select public.save_workout(jsonb_build_object(
  'id', '44444444-4444-4444-8444-444444444444', 'routine_id', '66666666-6666-4666-8666-666666666666',
  'workout_date', (now() at time zone 'UTC')::date, 'time_zone', 'UTC',
  'exercises', jsonb_build_array(jsonb_build_object(
    'exercise_id', (select id from public.exercises where slug = 'plank'),
    'sets', jsonb_build_array(jsonb_build_object('duration_sec', 60, 'logged_at', now())))))));
select id, routine_id from public.workouts
where id in ('11111111-1111-4111-8111-111111111111', '44444444-4444-4444-8444-444444444444');
rollback;

-- R5 deleting a routine unlinks its workouts: expect "DELETE 1", then routine_id null
begin;
insert into public.routines (id, user_id, name) values ('55555555-5555-4555-8555-555555555555', '<MEMBER_UUID>', 'Smoke own');
set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
select public.save_workout(jsonb_build_object(
  'id', '11111111-1111-4111-8111-111111111111', 'routine_id', '55555555-5555-4555-8555-555555555555',
  'workout_date', (now() at time zone 'UTC')::date, 'time_zone', 'UTC',
  'exercises', jsonb_build_array(jsonb_build_object(
    'exercise_id', (select id from public.exercises where slug = 'plank'),
    'sets', jsonb_build_array(jsonb_build_object('duration_sec', 60, 'logged_at', now())))))));
delete from public.routines where id = '55555555-5555-4555-8555-555555555555';
select routine_id from public.workouts where id = '11111111-1111-4111-8111-111111111111';
rollback;

-- G7 net no change: last week's goal 3 (written as postgres), member sets 4 then 3 this week.
-- expect after the 4: one row for this week (target 4); after the 3: no row for this week
begin;
insert into public.weekly_goals (user_id, week_start, target)
values ('<MEMBER_UUID>', (now() at time zone 'UTC')::date - (extract(isodow from (now() at time zone 'UTC')::date)::int - 1) - 7, 3);
set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
select public.set_weekly_goal(4, (now() at time zone 'UTC')::date - (extract(isodow from (now() at time zone 'UTC')::date)::int - 1));
select week_start, target from public.weekly_goals order by week_start;
select public.set_weekly_goal(3, (now() at time zone 'UTC')::date - (extract(isodow from (now() at time zone 'UTC')::date)::int - 1));
select week_start, target from public.weekly_goals order by week_start;
rollback;

-- B1 member adds body weight: expect 78.5 in the log and in profiles_private
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
select public.save_body_weight(78.46, (now() at time zone 'UTC')::date);
select body_weight_kg from public.body_weight_log where measured_on = (now() at time zone 'UTC')::date;
select body_weight_kg from public.profiles_private;
rollback;

-- B2 deleting the only entry clears the current value: expect null
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
select public.save_body_weight(80, (now() at time zone 'UTC')::date);
select public.delete_body_weight((now() at time zone 'UTC')::date);
select body_weight_kg from public.profiles_private;
rollback;

-- B3 admin cannot read the member's log: expect 0
begin;
insert into public.body_weight_log (user_id, measured_on, body_weight_kg) values ('<MEMBER_UUID>', current_date, 80);
set local role authenticated;
set local request.jwt.claims = '{"sub": "<ADMIN_UUID>", "role": "authenticated"}';
select count(*) from public.body_weight_log where user_id = '<MEMBER_UUID>';
rollback;

-- B4 member: expect "date_in_future"
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
select public.save_body_weight(80, (now() at time zone 'UTC')::date + 5);
rollback;

-- B5 volume uses the body weight in effect at the workout date (spec 07 §9.7).
-- Entries 80 (today - 10) and 90 (today - 3); push-ups 10 reps on today - 5 and today - 12.
-- expect body_weight_at: 80 (today - 5), 90 (today), 80 (today - 12: before the first entry, B1);
-- workout_summaries_between: volume 800 for both workouts. After deleting the 80 entry: 900 for both.
begin;
insert into public.workouts (id, user_id, workout_date, time_zone) values
  ('b1111111-1111-4111-8111-111111111111', '<MEMBER_UUID>', (now() at time zone 'UTC')::date - 5,  'UTC'),
  ('b2222222-2222-4222-8222-222222222222', '<MEMBER_UUID>', (now() at time zone 'UTC')::date - 12, 'UTC');
insert into public.workout_sets (workout_id, user_id, exercise_id, position, set_number, reps, logged_at) values
  ('b1111111-1111-4111-8111-111111111111', '<MEMBER_UUID>', (select id from public.exercises where slug = 'push-up'), 0, 1, 10, now() - interval '5 days'),
  ('b2222222-2222-4222-8222-222222222222', '<MEMBER_UUID>', (select id from public.exercises where slug = 'push-up'), 0, 1, 10, now() - interval '12 days');
set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
select public.save_body_weight(80, (now() at time zone 'UTC')::date - 10);
select public.save_body_weight(90, (now() at time zone 'UTC')::date - 3);
select public.body_weight_at((now() at time zone 'UTC')::date - 5),
       public.body_weight_at((now() at time zone 'UTC')::date),
       public.body_weight_at((now() at time zone 'UTC')::date - 12);
select id, volume_kg from public.workout_summaries_between((now() at time zone 'UTC')::date - 30, (now() at time zone 'UTC')::date);
select public.delete_body_weight((now() at time zone 'UTC')::date - 10);
select id, volume_kg from public.workout_summaries_between((now() at time zone 'UTC')::date - 30, (now() at time zone 'UTC')::date);
rollback;

-- B6 editing an entry moves it to another date: expect one row dated today - 2 with 81.0
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
select public.save_body_weight(80, (now() at time zone 'UTC')::date - 4);
select public.save_body_weight(81, (now() at time zone 'UTC')::date - 2, (now() at time zone 'UTC')::date - 4);
select measured_on, body_weight_kg from public.body_weight_log;
rollback;

-- S1 dashboard / calendar functions as the admin over a member workout on 1 Jan 2001 (a date
-- on which nobody has real data): expect 0 rows from each of the four selects
begin;
insert into public.workouts (id, user_id, workout_date, time_zone)
values ('c1111111-1111-4111-8111-111111111111', '<MEMBER_UUID>', date '2001-01-01', 'UTC');
insert into public.workout_sets (workout_id, user_id, exercise_id, position, set_number, duration_sec, logged_at)
values ('c1111111-1111-4111-8111-111111111111', '<MEMBER_UUID>', (select id from public.exercises where slug = 'plank'), 0, 1, 60, timestamptz '2001-01-01 10:00+00');
set local role authenticated;
set local request.jwt.claims = '{"sub": "<ADMIN_UUID>", "role": "authenticated"}';
select * from public.workout_summaries_between(date '2001-01-01', date '2001-01-01');
select * from public.training_days(date '2001-01-01') where workout_date = date '2001-01-01';
select * from public.muscle_group_sets(date '2001-01-01') where workout_date = date '2001-01-01';
select * from public.recent_records(date '2001-01-01') where workout_id = 'c1111111-1111-4111-8111-111111111111';
rollback;

-- S2 anon: expect "permission denied for function training_days"
begin; set local role anon;
select * from public.training_days(current_date);
rollback;

-- S3 the same data as the member: expect training_days 1 workout, 1 set;
-- muscle_group_sets one row 'core' with 1 set
begin;
insert into public.workouts (id, user_id, workout_date, time_zone)
values ('c1111111-1111-4111-8111-111111111111', '<MEMBER_UUID>', date '2001-01-01', 'UTC');
insert into public.workout_sets (workout_id, user_id, exercise_id, position, set_number, duration_sec, logged_at)
values ('c1111111-1111-4111-8111-111111111111', '<MEMBER_UUID>', (select id from public.exercises where slug = 'plank'), 0, 1, 60, timestamptz '2001-01-01 10:00+00');
set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
select workout_count, set_count from public.training_days(date '2001-01-01') where workout_date = date '2001-01-01';
select muscle_group, set_count from public.muscle_group_sets(date '2001-01-01') where workout_date = date '2001-01-01';
rollback;

-- P1 records: three sessions of a throwaway custom exercise (100 x 5, 102.5 x 3, 102.5 x 3).
-- expect: session 1 all false (baseline); session 2 pr_weight true, pr_e1rm false (112.75 < 116.67);
-- session 3 all false (tie). Then exercise_records: best 102.5, reps 3, e1rm 116.67, 3 sessions.
begin;
insert into public.exercises (id, user_id, name, kind)
values ('77777777-7777-4777-8777-777777777777', '<MEMBER_UUID>', 'Smoke bench', 'weighted');
insert into public.workouts (id, user_id, workout_date, time_zone, created_at) values
  ('a1111111-1111-4111-8111-111111111111', '<MEMBER_UUID>', current_date - 21, 'UTC', now() - interval '21 days'),
  ('a2222222-2222-4222-8222-222222222222', '<MEMBER_UUID>', current_date - 14, 'UTC', now() - interval '14 days'),
  ('a3333333-3333-4333-8333-333333333333', '<MEMBER_UUID>', current_date - 7,  'UTC', now() - interval '7 days');
insert into public.workout_sets (workout_id, user_id, exercise_id, position, set_number, reps, weight_kg, logged_at) values
  ('a1111111-1111-4111-8111-111111111111', '<MEMBER_UUID>', '77777777-7777-4777-8777-777777777777', 0, 1, 5, 100,   now() - interval '21 days'),
  ('a2222222-2222-4222-8222-222222222222', '<MEMBER_UUID>', '77777777-7777-4777-8777-777777777777', 0, 1, 3, 102.5, now() - interval '14 days'),
  ('a3333333-3333-4333-8333-333333333333', '<MEMBER_UUID>', '77777777-7777-4777-8777-777777777777', 0, 1, 3, 102.5, now() - interval '7 days');
set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
select workout_date, top_weight_kg, best_e1rm_kg, pr_weight, pr_e1rm
from public.exercise_progress('77777777-7777-4777-8777-777777777777');
select session_count, best_weight_kg, best_weight_reps, best_e1rm_kg
from public.exercise_records() where exercise_id = '77777777-7777-4777-8777-777777777777';
-- acceptance 3a: expect exactly one row: session 2, pr_type 'weight', value 102.5, reps 3, previous 100
select workout_date, pr_type, value, reps, previous
from public.recent_records(current_date - 30) where exercise_id = '77777777-7777-4777-8777-777777777777';
rollback;

-- P2 admin cannot read the member's progress: expect 0 rows
begin;
insert into public.exercises (id, user_id, name, kind)
values ('77777777-7777-4777-8777-777777777777', '<MEMBER_UUID>', 'Smoke bench', 'weighted');
insert into public.workouts (id, user_id, workout_date, time_zone)
values ('a1111111-1111-4111-8111-111111111111', '<MEMBER_UUID>', current_date - 7, 'UTC');
insert into public.workout_sets (workout_id, user_id, exercise_id, position, set_number, reps, weight_kg, logged_at)
values ('a1111111-1111-4111-8111-111111111111', '<MEMBER_UUID>', '77777777-7777-4777-8777-777777777777', 0, 1, 5, 100, now() - interval '7 days');
set local role authenticated;
set local request.jwt.claims = '{"sub": "<ADMIN_UUID>", "role": "authenticated"}';
select count(*) from public.exercise_progress('77777777-7777-4777-8777-777777777777');
rollback;

-- P3 e1rm_kg: expect 100, 116.67, 140.00, null, null, 112.48, 78.98 (last two: exact half-cent cases)
select public.e1rm_kg(100, 1), public.e1rm_kg(100, 5), public.e1rm_kg(100, 12),
       public.e1rm_kg(100, 13), public.e1rm_kg(null, 5),
       public.e1rm_kg(102.25, 3), public.e1rm_kg(60.75, 9);

-- U2 postgres: throwaway member with a routine (using a custom exercise) and a workout linked to it.
-- expect "DELETE 1" and no error at SET CONSTRAINTS (deferred FKs, set-null on deleted rows)
begin;
delete from public.profiles where id = '<THROWAWAY_UUID>';
set constraints all immediate;
rollback;

-- ===== Phase 6: crew (spec 08 Appendix A) =====
-- Placeholders: <A> = a sharing member (use the admin), <B> = a second sharing member with a bodyweight
-- workout, a body weight entry and a custom-exercise record, <C> = a member with show_on_dashboard = false,
-- <monday> = the current local Monday as 'YYYY-MM-DD'. Test members and their rows must be removed afterwards.
-- Blocks that expect an error each have their own transaction.

-- C1 anon cannot call the crew RPCs: expect "permission denied for function crew_overview"
begin; set local role anon;
select * from public.crew_overview('<monday>');
rollback;

-- C2 private helpers are unreachable for members: expect "permission denied for schema private"
begin; set local role authenticated; set local request.jwt.claims = '{"sub":"<A>"}';
select * from private.member_records('<B>', '<monday>');
rollback;

-- C3 as A: B shares (stats present), C is private (stats null), A sees own stats
begin; set local role authenticated; set local request.jwt.claims = '{"sub":"<A>"}';
select username, shares, week_counts is not null as has_stats
from public.crew_overview('<monday>') order by username;
-- expect: a → true/true, b → true/true, c → false/false
rollback;

-- C4 as C (private): own stats present
begin; set local role authenticated; set local request.jwt.claims = '{"sub":"<C>"}';
select username, week_counts is not null as has_stats
from public.crew_overview('<monday>') where is_me;
-- expect: c → true
rollback;

-- C5 crew_member: private → {"shares": false}; unknown → null; B's custom record has no name
begin; set local role authenticated; set local request.jwt.claims = '{"sub":"<A>"}';
select public.crew_member('c', '<monday>');            -- expect {"shares": false}
select public.crew_member('nobody_here', '<monday>');  -- expect null
select r ->> 'exercise_name' from jsonb_array_elements(public.crew_member('b', '<monday>') -> 'records') r;
-- expect: null for the custom exercise's record, a name for global ones
rollback;

-- C6 no body weight or owner-only volume in the crew functions' source: expect 0 rows
select p.proname
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where (n.nspname, p.proname) in (('public', 'crew_overview'), ('public', 'crew_member'),
                                 ('private', 'assert_crew_call'), ('private', 'member_records'))
  and p.prosrc ~* '(body_weight|profiles_private|workout_summaries|training_days|exercise_progress|exercise_records|recent_records|\.title|\.note|started_at|finished_at|logged_at|time_zone)';

-- C7 lifted kg ignores body weight: B's week_lifted_kg equals the lifted-only sum
begin; set local role authenticated; set local request.jwt.claims = '{"sub":"<A>"}';
select week_lifted_kg from public.crew_overview('<monday>') where username = 'b';
rollback;
-- expect: equals (run as postgres)
select coalesce(sum(coalesce(s.weight_kg, s.added_weight_kg, 0) * coalesce(s.reps, 0)), 0)
from public.workout_sets s join public.workouts w on w.id = s.workout_id
where w.user_id = '<B>' and w.week_start = '<monday>';

-- C8 invalid week: expect "invalid_week"
begin; set local role authenticated; set local request.jwt.claims = '{"sub":"<A>"}';
select * from public.crew_overview('2020-01-06');
rollback;


-- C9 member_records = recent_records for the same member (acceptance 4): expect 0 rows.
-- Runs as postgres with B's claims, so auth.uid() inside recent_records is B (both directions, EXCEPT).
begin;
set local request.jwt.claims = '{"sub":"<B>"}';
(select exercise_id, workout_id, pr_type, value, reps, previous
   from public.recent_records('<monday>'::date - 28)
 except
 select exercise_id, workout_id, pr_type, value, reps, previous
   from private.member_records('<B>', '<monday>'::date - 28))
union all
(select exercise_id, workout_id, pr_type, value, reps, previous
   from private.member_records('<B>', '<monday>'::date - 28)
 except
 select exercise_id, workout_id, pr_type, value, reps, previous
   from public.recent_records('<monday>'::date - 28));
rollback;

-- C10 direct reads of others' rows stay blocked: expect 0
begin; set local role authenticated; set local request.jwt.claims = '{"sub":"<A>"}';
select count(*) from public.workouts where user_id = '<B>';
select count(*) from public.weekly_goals where user_id = '<B>';
select count(*) from public.body_weight_log where user_id = '<B>';
rollback;

-- C11 reciprocity: as C (not sharing), others have no shares flag and no stats; own row complete
begin; set local role authenticated; set local request.jwt.claims = '{"sub":"<C>"}';
select username, is_me, shares, week_counts is not null as has_stats, last_workout_date
from public.crew_overview('<monday>') order by username;
-- expect: a → false/null/false/null, b → false/null/false/null, c → true/false/true/<date or null>
rollback;

-- C12 reciprocity: as C, crew_member of anyone else is locked; own is complete
begin; set local role authenticated; set local request.jwt.claims = '{"sub":"<C>"}';
select public.crew_member('b', '<monday>');   -- expect {"locked": true}
select public.crew_member('c', '<monday>') ? 'days';   -- expect true
rollback;

-- C12b a valid JWT without a profile row is treated as not sharing (fail closed): expect {"locked": true}
begin; set local role authenticated; set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000000"}';
select public.crew_member('b', '<monday>');
rollback;


-- C13 log-then-delete leaves crew_overview unchanged (spec 08 §13.1).
-- Runs as postgres in one transaction. Needs an exercise id <EX> that exists for B (a global one is fine)
-- and a fresh workout id <W>. Expect: 0 rows from each EXCEPT.
begin;
set local request.jwt.claims = '{"sub":"<A>"}';
create temp table snap_before on commit drop as
  select * from public.crew_overview('<monday>') where username = 'b';
set local request.jwt.claims = '{"sub":"<B>"}';
select public.save_workout(jsonb_build_object(
  'id', '<W>', 'workout_date', '<monday>', 'time_zone', 'UTC',
  'exercises', jsonb_build_array(jsonb_build_object(
    'exercise_id', '<EX>',
    'sets', jsonb_build_array(jsonb_build_object(
      'reps', 5, 'weight_kg', 60, 'added_weight_kg', null, 'duration_sec', null, 'logged_at', now()))))));
set local request.jwt.claims = '{"sub":"<A>"}';
create temp table snap_during on commit drop as
  select * from public.crew_overview('<monday>') where username = 'b';
-- sanity: the workout is visible in the aggregates (expect 1 row)
select 1 from snap_before b, snap_during d where d.week_counts[1] = b.week_counts[1] + 1;
-- delete it as B
set local request.jwt.claims = '{"sub":"<B>"}';
delete from public.workouts where id = '<W>';
set local request.jwt.claims = '{"sub":"<A>"}';
create temp table snap_after on commit drop as
  select * from public.crew_overview('<monday>') where username = 'b';
select * from snap_before except select * from snap_after;
select * from snap_after except select * from snap_before;
rollback;


-- ===== Phase 7: Wrapped (spec 09 Appendix A) =====
-- Run INSIDE the window (2026: from 30 Nov 2026 10:00 UTC to 1 Feb 2027 12:00 UTC); outside it every call
-- correctly returns wrapped_closed (W2b). Placeholders: <A> = a sharing member with 2026 workouts incl. a
-- bodyweight-only workout and a body weight entry, <B> = a sharing member with 2026 workouts, <C> = a member
-- with show_on_dashboard = false, <D> = a sharing member with 2026 workouts (only needed for W3),
-- <NOPROFILE> = use 00000000-0000-4000-8000-000000000000 (no profile row, as in C12b). Remove test members and rows afterwards.
-- Blocks that expect an error each have their own transaction.
-- Needs migration 20261229001300_wrapped_cardio.sql. The spec 21 checks with test data (cardio keys,
-- crew contributor rule) are WR1-WR8 in smoke_test_all_in_one.sql.
-- WINDOW CLOSED (from 1 Feb 2027 12:00 UTC): in the block you want to run, paste the DO statement of block W0
-- right after "begin;" and call pg_temp. instead of public. (W2, W3, W3b, W4, W4b, W6, W7). W1 and W2b stay on public.

-- W0 second path, complete example: copies of the deployed functions without the "wrapped_closed" raise.
-- The rollback drops the copies, nothing is deployed. Expect: the stats of <A>.
begin;
do $copy$
declare
  s text; src text; head text; needle text := 'raise exception ''wrapped_closed'';';
begin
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
end
$copy$;
set local role authenticated; set local request.jwt.claims = '{"sub":"<A>"}';
select pg_temp.get_wrapped_stats(2026);
rollback;

-- W1 anon cannot call either function: expect "permission denied for function" twice (run separately)
begin; set local role anon;
select public.get_wrapped_stats(2026);
rollback;
begin; set local role anon;
select public.wrapped_crew_stats(2026);
rollback;

-- W2 as A: own numbers only
begin; set local role authenticated; set local request.jwt.claims = '{"sub":"<A>"}';
select public.get_wrapped_stats(2026);
-- expect: totalWorkouts equals the count below; keys exactly those of spec 09 §9.2 (no "crew")
select jsonb_object_keys(public.get_wrapped_stats(2026));
rollback;
-- expect: equals totalWorkouts above (run as postgres)
select count(*) from public.workouts where user_id = '<A>' and workout_date between '2026-01-01' and '2026-12-31';

-- W2b closed years: expect "wrapped_closed" for each (each in its own transaction)
begin; set local role authenticated; set local request.jwt.claims = '{"sub":"<A>"}';
select public.get_wrapped_stats(2025);
rollback;
begin; set local role authenticated; set local request.jwt.claims = '{"sub":"<A>"}';
select public.get_wrapped_stats(2027);
rollback;
begin; set local role authenticated; set local request.jwt.claims = '{"sub":"<A>"}';
select public.get_wrapped_stats(null);
rollback;
begin; set local role authenticated; set local request.jwt.claims = '{"sub":"<A>"}';
select public.wrapped_crew_stats(2025);
rollback;

-- W3 as A with A, B, D sharing and trained in 2026
begin; set local role authenticated; set local request.jwt.claims = '{"sub":"<A>"}';
select public.wrapped_crew_stats(2026),
       (select array_agg(k order by k) from jsonb_object_keys(public.wrapped_crew_stats(2026)) k) as keys;
-- expect: exactly members, workouts, liftedKg, cardioHours; workouts and cardioHours multiples of 10, liftedKg a
-- multiple of 1000; liftedKg / cardioHours are 0 with fewer than 3 members who lifted / logged cardio;
-- C's workouts are not included
rollback;

-- W3b only A and B trained (and no other sharing member trained in 2026: the admin and real members count too) (D's 2026 workouts removed inside the transaction): expect null (< 3 members)
begin;
delete from public.workouts where user_id = '<D>' and workout_date between '2026-01-01' and '2026-12-31';
set local role authenticated; set local request.jwt.claims = '{"sub":"<A>"}';
select public.wrapped_crew_stats(2026);
rollback;

-- W4 as C (not sharing): expect null (reciprocity)
begin; set local role authenticated; set local request.jwt.claims = '{"sub":"<C>"}';
select public.wrapped_crew_stats(2026);
rollback;

-- W4b a valid JWT without a profile row: expect null (fail closed)
begin; set local role authenticated; set local request.jwt.claims = '{"sub":"<NOPROFILE>"}';
select public.wrapped_crew_stats(2026);
rollback;

-- W5 source scan of both functions: expect 0 rows
select p.proname
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.proname in ('get_wrapped_stats', 'wrapped_crew_stats')
  and p.prosrc ~* '(body_weight|profiles_private|logged_at|started_at|finished_at|time_zone|\.title|\.note|workout_summaries|training_days|exercise_progress|exercise_records|indoor)';

-- W6 lifted kg ignores body weight: A's totalLiftedKg equals the lifted-only sum (bodyweight-only sets add 0)
begin; set local role authenticated; set local request.jwt.claims = '{"sub":"<A>"}';
select public.get_wrapped_stats(2026) -> 'totalLiftedKg';
rollback;
-- expect: equals (run as postgres)
select round(coalesce(sum(coalesce(s.weight_kg, s.added_weight_kg, 0) * coalesce(s.reps, 0)), 0))
from public.workout_sets s join public.workouts w on w.id = s.workout_id
where w.user_id = '<A>' and w.workout_date between '2026-01-01' and '2026-12-31';

-- W7 runs in December only (save_workout refuses other dates; in January a new workout is dated in the
-- next year and does not change the reviewed year). Computed at read time: a workout saved and deleted inside the transaction leaves no trace.
-- Needs an exercise id <EX> and a fresh workout id <W>. Expect: 0 rows from each EXCEPT.
begin;
set local request.jwt.claims = '{"sub":"<A>"}';
create temp table wrapped_before on commit drop as select public.get_wrapped_stats(2026) as j;
select public.save_workout(jsonb_build_object(
  'id', '<W>', 'workout_date', (now() at time zone 'UTC')::date, 'time_zone', 'UTC',
  'exercises', jsonb_build_array(jsonb_build_object(
    'exercise_id', '<EX>',
    'sets', jsonb_build_array(jsonb_build_object(
      'reps', 5, 'weight_kg', 60, 'added_weight_kg', null, 'duration_sec', null, 'logged_at', now()))))));
-- sanity: the workout is counted (expect 1 row)
select 1 from wrapped_before b
where (public.get_wrapped_stats(2026) ->> 'totalWorkouts')::int = (b.j ->> 'totalWorkouts')::int + 1;
delete from public.workouts where id = '<W>';
create temp table wrapped_after on commit drop as select public.get_wrapped_stats(2026) as j;
select * from wrapped_before except select * from wrapped_after;
select * from wrapped_after except select * from wrapped_before;
rollback;

-- W9 the 1.9.2 keys did not change: run this block BEFORE and AFTER the migration (back to back, inside the
-- window) and compare. Expect identical rows. Only allowed difference: crew liftedKg becomes 0 if fewer than 3
-- sharing members lifted. No placeholders; runs as postgres, one row per member.
begin;
create temp table w9 (username text, own_hash text, crew jsonb) on commit drop;
do $w9$
declare
  m record;
begin
  for m in select id, username from public.profiles order by username loop
    perform set_config('request.jwt.claims', format('{"sub":"%s"}', m.id), true);
    insert into w9 values (m.username,
      md5((public.get_wrapped_stats(2026) - array['totalCardioSec', 'cardioSessions', 'monthlyCardioMin',
        'strongestCardioMonth', 'cardioActivities', 'topCardioDistance', 'longestCardio', 'favoriteStrength',
        'topStrength'])::text),
      public.wrapped_crew_stats(2026) - 'cardioHours');
  end loop;
end
$w9$;
select * from w9 order by username;
rollback;

-- W8 B's workouts stay invisible: expect 0 rows
begin; set local role authenticated; set local request.jwt.claims = '{"sub":"<A>"}';
select * from public.workouts where user_id = '<B>';
rollback;


-- ===== Invites clear (spec 09 §22) =====
-- Placeholders: <ADMIN_UUID> as above, <MEMBER_UUID> a member. Codes must match the code check (no I, O, 0, 1). Test invites are created as postgres inside
-- each transaction (columns: note, created_by, used_at, used_by, revoked_at, expires_at) and rolled back.
-- Blocks that expect an error each have their own transaction.

-- IC1 admin removes an invite of a deleted account (used_at set, used_by null): expect "DELETE 1"
begin;
insert into public.invites (code, note, created_by, used_at, used_by) values ('ZZTESTA2', 'ic1', '<ADMIN_UUID>', now(), null);
set local role authenticated;
set local request.jwt.claims = '{"sub": "<ADMIN_UUID>", "role": "authenticated"}';
delete from public.invites where code = 'ZZTESTA2';
rollback;

-- IC2 admin removes a revoked and an expired invite: expect "DELETE 2"
begin;
insert into public.invites (code, note, created_by, revoked_at) values ('ZZTESTA3', 'ic2a', '<ADMIN_UUID>', now());
insert into public.invites (code, note, created_by, expires_at) values ('ZZTESTA4', 'ic2b', '<ADMIN_UUID>', now() - interval '1 day');
set local role authenticated;
set local request.jwt.claims = '{"sub": "<ADMIN_UUID>", "role": "authenticated"}';
delete from public.invites where code in ('ZZTESTA3', 'ZZTESTA4');
rollback;

-- IC3 admin tries to remove an open invite: expect "DELETE 0"
begin;
insert into public.invites (code, note, created_by) values ('ZZTESTA5', 'ic3', '<ADMIN_UUID>');
set local role authenticated;
set local request.jwt.claims = '{"sub": "<ADMIN_UUID>", "role": "authenticated"}';
delete from public.invites where code = 'ZZTESTA5';
rollback;

-- IC4 admin tries to remove the bootstrap invite (used by the admin): expect "DELETE 0" (same as D3)
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<ADMIN_UUID>", "role": "authenticated"}';
delete from public.invites where note = 'Admin-Bootstrap';
rollback;

-- IC5 a member tries to remove a revoked invite: expect "DELETE 0"
begin;
insert into public.invites (code, note, created_by, revoked_at) values ('ZZTESTA6', 'ic5', '<ADMIN_UUID>', now());
set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
delete from public.invites where code = 'ZZTESTA6';
rollback;

-- IC6 anon: expect "permission denied for table invites"
begin; set local role anon;
delete from public.invites where code = 'ZZTESTA2';
rollback;

-- IC8 an invite of an existing member stays undeletable even if revoked: expect "DELETE 0"
begin;
insert into public.invites (code, note, created_by, used_at, used_by, revoked_at) values ('ZZTESTA8', 'ic8', '<ADMIN_UUID>', now(), '<MEMBER_UUID>', now());
set local role authenticated;
set local request.jwt.claims = '{"sub": "<ADMIN_UUID>", "role": "authenticated"}';
delete from public.invites where code = 'ZZTESTA8';
rollback;

-- IC7 a cleared code is unknown (run as postgres): expect 'unknown'
begin;
insert into public.invites (code, note, created_by, used_at, used_by) values ('ZZTESTA7', 'ic7', '<ADMIN_UUID>', now(), null);
delete from public.invites where code = 'ZZTESTA7';
select public.invite_status('ZZTESTA7');
rollback;
