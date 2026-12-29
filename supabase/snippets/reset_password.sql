-- Emergency password reset (spec 05 §16.8). Run by hand in the Supabase SQL Editor.
-- There is no "forgot password" mail without custom SMTP, so the admin sets a temporary password.
-- Replace the email and the temporary password. Tell the friend privately (not in a group chat);
-- they change it under Me -> Profile -> New password.
-- Known but unofficial way: Supabase stores bcrypt hashes in auth.users.
-- Set a fresh random password each time; never commit it.
update auth.users
set encrypted_password = extensions.crypt('<temporary password>', extensions.gen_salt('bf'))
where email = 'friend@example.com';
-- Expected: 1 row affected.
