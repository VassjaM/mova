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
