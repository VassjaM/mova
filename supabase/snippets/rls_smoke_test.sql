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

-- D3 admin: expect "permission denied for table invites" (no delete)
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
