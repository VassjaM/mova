-- Bootstrap (spec 05 §16.6). Run by hand in the Supabase SQL Editor, one step at a time:
-- not the whole file at once, because step 3 needs the account that step 2 creates.

-- Step 1: create the first invite (no admin exists yet). Copy the returned code.
insert into public.invites (note) values ('Admin-Bootstrap') returning code;

-- Step 2: open /signup?invite=<CODE> on your own MOVA (locally: http://localhost:5173) and sign up.

-- Step 3: make yourself admin (replace the username), then reload the app.
update public.profiles set role = 'admin' where username = 'your_username';
-- Expected: 1 row affected.

-- Step 4: check that the bootstrap invite is consumed (used_at is set).
select code, note, used_at, used_by from public.invites;
