-- Bootstrap (spec 05 §16.6). Run by hand in the Supabase SQL Editor, step by step.

-- Step 1: create the first invite (no admin exists yet). Copy the returned code.
insert into public.invites (note) values ('Admin-Bootstrap') returning code;

-- Step 2: open https://mova-vm-staging.vercel.app/signup?invite=<CODE> and sign up.

-- Step 3: make yourself admin (replace the username).
update public.profiles set role = 'admin' where username = 'your_username';
-- Expected: 1 row affected.

-- Step 4: check that the bootstrap invite is consumed (used_at is set).
select code, note, used_at, used_by from public.invites;
