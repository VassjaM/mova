# Spec 05 – Auth & invites (Phase 3)

> **Amended 2026-12-21 (spec 09 §22): finished invites can be removed.** The admin can delete invites that are revoked, expired, or used by an account that no longer exists (new delete policy, migration `20261222000800_invites_clear.sql`); open invites and invites of existing members still cannot be deleted. This replaces "revoke = no delete" and acceptance 10 ("cannot ... delete") for finished rows only; smoke test D3 now expects "DELETE 0" instead of "permission denied".
> Status: **Approved (2026-12-17).** All open questions in §19 (F1–F9) answered with the recommended option.
> **Amended 2026-12-17 (review 05, M1): `INITIAL_SESSION` with `null` is not proof of a logout.** When the stored token is expired and the refresh fails for network reasons (offline start at the gym), auth-js keeps the session in storage and still reports `null`. §4.3 therefore reads: `INITIAL_SESSION` with `null` while `localStorage['mova.auth']` still holds a session → keep the cache and the state; a `loadingProfile` state becomes `profileError` (Retry + Log out). Only `SIGNED_OUT`, or `INITIAL_SESSION` with `null` **and** empty storage, ends the session. `TOKEN_REFRESHED` while the state is `profileError` / `loadingProfile` reloads the profile, so the app recovers once the network is back. Profile responses are applied only while the state still waits for the same user id (a late answer must not undo a logout or switch accounts).
> Note: `.env.example` already exists in the repo; update it instead of creating it (§15).
> Author: advisor · Date: 2026-12-17 · Branch: `feature/auth` (from `staging`)
> Sources: PLAN.md §2, §3, §6, §9, §9.1, §9.2, §12, §13, §14 (row 3), §15.3, §16 · `docs/decisions.md` · `docs/NEXT.md` · specs 01–04 · `src/lib/supabase.ts`, `src/App.tsx`, `src/app/AppShell.tsx`, `src/app/sheets.ts`, `src/components/Avatar.tsx`, `src/components/Button.tsx`, `src/features/me/MePanel.tsx`, `src/lib/motion.ts`, `src/styles/tokens.css`
> External facts checked on 2026-12-17: Supabase docs "Auth Hooks" and "Before User Created Hook" (payload = `{ metadata, user }`, `user` has the `auth.users` shape incl. `user_metadata`; reject = `{ "error": { "http_code", "message" } }`; hook available on the Free plan; 2 s timeout; docs advise **no** `security definer` for hook functions). Supabase "Custom SMTP": without custom SMTP, Supabase Auth **only delivers email to members of the project's team**, at a very low hourly rate. This fact drives the login decision in §2.

---

## 1. Goal & scope

**Goal:** MOVA becomes a private app. Nobody can create an account without a valid, unused, unexpired invite from the admin. Friends sign up from an invite link, get a profile with a Blobatar, log in and log out. The admin creates, shares and revokes invites inside the app.

**Done when (PLAN §14):** a friend can only sign up with my invite. Concretely: a sign-up without a code, with a wrong, used, expired or revoked code, or with a valid code used twice, is **rejected by the server**, not just by the UI.

| In phase 3 | Out of phase 3 |
|---|---|
| Tables `profiles`, `invites`; roles `member` / `admin`; RLS | `exercises`, `workouts`, … (phase 4+) |
| "Before User Created" hook + `auth.users` trigger | Email delivery (custom SMTP), password reset by email (§19 F2) |
| `/login`, `/signup`, welcome, auth gate, logout | Passkeys, OAuth, magic links, OTP codes |
| Profile sheet (display name, password change, logout) + Blobatar | `show_on_dashboard` toggle UI (phase 6, column exists now) |
| Invites sheet for the admin (create, share, copy, revoke) | Admin UI to change roles or delete users (SQL/dashboard only) |
| Me panel header with the real profile | Real Crew list (phase 6; the Crew panel keeps its placeholder) |
| `TextField` base component | PWA install (phase 8) |

**Data model changes:** new tables `profiles`, `invites` (§5). **RLS impact:** first RLS in the project, deny by default (§6).

---

## 2. Login method (decided recommendation: email + password, no confirmation email)

| | Magic link | Email OTP code | **Email + password** (recommended) |
|---|---|---|---|
| Needs email delivery to friends | yes, every login | yes, every login | **no** (with "Confirm email" off) |
| Works with Supabase's default mailer | **no**: it only delivers to team members | **no** | **yes** |
| iPhone: Safari tab | ok | ok | ok |
| iPhone: home-screen app (phase 8) | **broken**: the link opens Safari, which has separate storage, so the session lands in Safari and not in the home-screen app | ok (code typed in the app; iOS can autofill codes from Mail) | ok |
| iPhone: Keychain | – | – | **"Use Strong Password" at sign-up, Face ID autofill at login** |
| Login on a new device | wait for mail | wait for mail | one tap with Keychain/iCloud |
| Forgotten password | n/a | n/a | needs email (custom SMTP) **or** an admin reset via SQL (§16.8) |
| Matches PLAN §2 ("sign-in with email + password") | no | no | **yes** |

**Recommendation: email + password, "Confirm email" switched off.** The invite already proves that the person is wanted, so the confirmation mail adds nothing but a dependency on custom SMTP. A typo in the email only matters for a future password reset. The admin can fix that via SQL. A home-screen app (phase 8) cannot use magic links on iOS anyway. Custom SMTP (for example Resend or Brevo, both free for this volume) can be added later. Then password reset by email and an OTP fallback become possible without changing the data model (§19 F2).

---

## 3. User flows

### 3.1 Friend signs up (happy path)
1. The admin shares `https://mova-vm.vercel.app/signup?invite=K7MQ4XRT` through the iOS share sheet (§9.7).
2. The friend opens it. The splash dissolves into **Join** (§9.3). The app calls `check_signup(code)` and shows "**Vassja** invited you." (the inviter's display name) above the form.
3. **Step 1, "Who are you?":** Name (for example "Max") and Username (auto-suggested `max`, editable). A big **live Blobatar** (`xl`) changes as the username changes. **NEXT** checks the username on the server (`check_signup(code, username)`) and moves to step 2.
4. **Step 2, "Your account":** Email + Password (Safari offers a strong password and saves it to the Keychain). **CREATE ACCOUNT** calls `supabase.auth.signUp` with `invite_code`, `username` and `display_name` in `options.data`.
5. Server: the hook checks the invite and the username (friendly errors), the trigger creates the profile and consumes the invite in the **same transaction** as the user row (§7). The response contains a session.
6. **Welcome** (§9.4): "WELCOME, MAX." with the avatar → **LET'S GO** → `/today` (replace).

### 3.2 Login
`/login` → Email + Password → **LOG IN** → `next` (or `/today`). A wrong password shows an inline error with a shake (§11 A4).

### 3.3 Logout
Me → **Profile** (sheet) → **LOG OUT** → session cleared **on this device only** (`scope: 'local'`, §19 F6) → `/login` (replace).

### 3.4 Admin creates and shares an invite
Me → **Invites** (only visible for `role = 'admin'`) → optional note ("For Max") → **CREATE INVITE** → a new card appears on top with the code in big letters → **SHARE** (iOS share sheet) or **COPY LINK**. Revoke: **REVOKE** → **TAP AGAIN TO REVOKE** (3 s) → the card moves to History.

### 3.5 Bootstrap (once)
The first invite is inserted via SQL (no admin exists yet), the admin signs up with it, and then the admin's role is set via SQL. German click-by-click steps are in §16.6.

---

## 4. Routes & auth gate

### 4.1 Route table (changes to spec 02 §2.1)

> **Amended 2026-12-22 (spec 11 §3): start page for signed-out visitors.** The `/` row and the `/today` rule below are replaced by the route table in spec 11 §3.1:
> - **`/` signed out:** shows `LandingPage` through the new guard `SignedOutOnly`. Signed in, loading or with a profile error, it still goes to `/today` (replace). Unconfigured shows `NotConfiguredScreen`.
> - **`/?invite=CODE`:** forwards to `/signup?invite=CODE` (replace).
> - **`/today` signed out:** goes to `/` (replace) when the state has neither `manual` nor `notice`.
>
> Unchanged: deep links still go to `/login?next=…`, LOG OUT and "session ended" still go to `/login`, and `/login` / `/signup` are as described here.

| URL | Renders | Access |
|---|---|---|
| `/login` | `LoginPage`, outside the shell | public. Signed in → redirect to `next` or `/today` (replace) |
| `/signup` (`?invite=CODE` optional) | `SignupPage`, outside the shell | public. Signed in → "already signed in" state (§9.6), never auto-redirected |
| `/dev/ui` | unchanged | public (unlisted styleguide, no data) |
| `/` | redirect → `/today` | – |
| `/:tab/*` | `RequireAuth` → `AppShell` | signed in only, else `/login?next=<path>` (replace). `next` is omitted for `/today` |
| `/:tab/profile` | sheet `profile` (§9.8) | signed in |
| `/:tab/invites` | sheet `invites` (§9.9) | signed in **and** `profile.role === 'admin'`; otherwise redirect → `/:tab` (replace). The data is protected by RLS anyway |

Document titles: `Log in · MOVA`, `Join · MOVA`, `Profile · MOVA`, `Invites · MOVA`.

`next` is accepted only if it starts with `/`, does not start with `//` and contains no `\`. Otherwise `/today`. This prevents an open redirect (`safeNext()` in `src/features/auth/safeNext.ts`).

### 4.2 Supabase client (changes to `src/lib/supabase.ts`)

```ts
createClient(url, publishableKey, {
  auth: {
    storageKey: 'mova.auth',     // our own, documented key: the gate reads it synchronously (§4.3)
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: false,   // no magic links / OAuth redirects in v1
  },
})
```

The client stays `null` when the env vars are missing (decision 2026-12-16). The gate then shows a "Not configured" screen (§9.10) instead of crashing.

### 4.3 Boot and the gate (no network wait on a normal start)

`AuthProvider` (`src/features/auth/AuthProvider.tsx`) wraps the router content and exposes `useAuth()`:

```ts
type AuthState =
  | { status: 'unconfigured' }
  | { status: 'signedOut'; notice?: 'sessionEnded' }
  | { status: 'loadingProfile'; userId: string }
  | { status: 'signedIn'; userId: string; email: string; profile: Profile }
  | { status: 'profileError'; userId: string }   // fetch failed and there is no cache
```

**Initial state, decided synchronously before the first render:**
1. `supabase === null` → `unconfigured`.
2. `localStorage['mova.auth']` is missing → `signedOut`. `/login` renders at once and calls `markAppReady()`.
3. It exists → read `userId` from it (wrapped in `try/catch`; a parse error counts as signed out). If `localStorage['mova.profile']` holds a profile with the same `id` → `signedIn` **immediately** with the cached profile, and the shell renders under the splash without waiting for the network. Otherwise → `loadingProfile`, which renders `null` (the splash stays) until the profile query returns.

**Why optimistic:** the access token lives about 1 h. When MOVA is opened after that, supabase-js refreshes the token **before** its `INITIAL_SESSION` event. On a weak gym network, that refresh retries for up to about 30 s. Waiting for it would keep the splash up. Instead, the shell renders from the cached profile, and every data request waits for the refresh inside supabase-js on its own.

**Then, asynchronously:**
- Subscribe to `supabase.auth.onAuthStateChange` (one subscription; StrictMode-safe cleanup).
  - `SIGNED_OUT`, or `INITIAL_SESSION` with `null` **and no session left in storage** (see the amendment at the top) → clear `mova.profile`, state `signedOut` with `notice: 'sessionEnded'` (unless the user pressed Log out), navigate to `/login` (replace). A refresh token that was revoked or deleted ends here.
  - `SIGNED_IN` (after login or sign-up) → fetch the profile → `signedIn`.
  - `TOKEN_REFRESHED`, `USER_UPDATED` → no UI change.
- **Revalidate the profile** once per boot and after `SIGNED_IN`: `from('profiles').select('id, username, display_name, role, show_on_dashboard').eq('id', userId).single()`. Store it in state and in `mova.profile`. A role change via SQL therefore takes effect on the next app start.
  - 0 rows (the user was deleted, or the profile is missing) → sign out locally, `notice: 'sessionEnded'`.
  - Network error with a cache → keep the cache silently. Without a cache → `profileError` (§9.10: Retry + Log out).

**`RequireAuth`:** `signedOut` → `<Navigate to="/login?next=…" replace />`. `loadingProfile` → `null`. `profileError` / `unconfigured` → their screens. `signedIn` → `children`.

**Profile cache:** `localStorage['mova.profile']` = the JSON of the 5 columns above. It is used **only for the UI** (name, avatar, whether the Invites row shows). Security never depends on it: RLS decides on the server. It is removed on logout and on `SIGNED_OUT`.

**Splash (amends spec 04 §5):** `markAppReady()` is now also called on mount by `LoginPage`, `SignupPage`, and the gate's error/unconfigured screens. On a normal start the splash still waits for no network. The only network wait is `loadingProfile`: a session without a cached profile, which happens only if storage was partly cleared. The 10 s watchdog covers it.

---

## 5. Data model (SQL migrations)

Three files in `supabase/migrations/`, run **in this order** in the SQL Editor (§16.1). Every statement is idempotent where Postgres allows it (`create … if not exists`, `create or replace`, `drop policy if exists`), so a second run after a partial failure is safe.

Changes compared with the PLAN §9 draft, on purpose:
- `invites.created_by` is **nullable** (`null` = created in the SQL Editor). The very first invite has no admin to point to (bootstrap).
- New `invites.revoked_at`. Revoking keeps the row (history, and a revoked code can never come back).
- "Used" is decided by **`used_at`**, not `used_by`. `used_by` becomes `null` if that user is deleted later, and the invite must **not** become valid again.
- Constraints for `username`, `display_name`, `note` and the code format.

### 5.1 `20261217000100_profiles_invites.sql`

```sql
-- Phase 3: profiles + invites (spec 05 §5). Run first.
create extension if not exists pgcrypto with schema extensions;

-- 8 characters from an alphabet without 0/O/1/I (easy to read aloud).
-- 32 symbols and 256 % 32 = 0, so there is no modulo bias.
create or replace function public.generate_invite_code()
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  bytes bytea := extensions.gen_random_bytes(8);
  result text := '';
begin
  for i in 0..7 loop
    result := result || substr(alphabet, (get_byte(bytes, i) % 32) + 1, 1);
  end loop;
  return result;
end;
$$;

-- Lower-case "AB12-cd34 " style input to the stored form "AB12CD34"
create or replace function public.normalize_invite_code(p_code text)
returns text
language sql
immutable
set search_path = ''
as $$
  select upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
$$;

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null unique
    check (username ~ '^[a-z0-9_]{3,20}$'),            -- also the Blobatar seed
  display_name text
    check (display_name is null or char_length(btrim(display_name)) between 1 and 40),
  role text not null default 'member'
    check (role in ('member', 'admin')),
  show_on_dashboard boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.invites (
  code text primary key default public.generate_invite_code()
    check (code ~ '^[A-HJ-NP-Z2-9]{8}$'),
  created_by uuid default auth.uid()
    references public.profiles (id) on delete set null,  -- null = created in the SQL Editor
  created_at timestamptz not null default now(),
  expires_at timestamptz default (now() + interval '14 days'),  -- §19 F3
  used_by uuid references public.profiles (id) on delete set null,
  used_at timestamptz,                                  -- the "consumed" marker (see §5 intro)
  revoked_at timestamptz,
  note text check (note is null or char_length(note) <= 40)
);

alter table public.profiles enable row level security;
alter table public.invites enable row level security;
```

### 5.2 `20261217000200_auth_functions.sql`

```sql
-- Phase 3: helpers, sign-up check RPC and the new-user trigger (spec 05 §6, §7). Run second.

-- True when the caller is an admin. security definer: reads profiles without RLS recursion.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'admin'
  );
$$;

-- One place that decides whether a code is redeemable. Used by the hook and check_signup.
create or replace function public.invite_status(p_code text)
returns text   -- 'missing' | 'unknown' | 'revoked' | 'used' | 'expired' | 'valid'
language sql
stable
set search_path = ''
as $$
  select case
    when public.normalize_invite_code(p_code) = '' then 'missing'
    when i.code is null then 'unknown'
    when i.revoked_at is not null then 'revoked'
    when i.used_at is not null then 'used'
    when i.expires_at is not null and i.expires_at <= now() then 'expired'
    else 'valid'
  end
  from (select 1) as one
  left join public.invites i on i.code = public.normalize_invite_code(p_code);
$$;

-- Public RPC for the sign-up screen (anon may call it). Reveals only the status of the
-- given code, the inviter's name, and, only with a valid code, whether a username is free.
create or replace function public.check_signup(p_code text, p_username text default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_status text := public.invite_status(p_code);
  v_inviter text;
  v_username text;
begin
  if v_status <> 'valid' then
    return jsonb_build_object('invite', v_status);
  end if;

  select coalesce(p.display_name, p.username) into v_inviter
  from public.invites i
  join public.profiles p on p.id = i.created_by
  where i.code = public.normalize_invite_code(p_code);

  if p_username is not null then
    v_username := case
      when p_username !~ '^[a-z0-9_]{3,20}$' then 'invalid'
      when exists (select 1 from public.profiles where username = p_username) then 'taken'
      else 'available'
    end;
  end if;

  return jsonb_build_object('invite', 'valid', 'inviter', v_inviter, 'username', v_username);
end;
$$;

-- Runs in the same transaction as the insert into auth.users. Any exception here rolls the
-- new user back, so a user can never exist without a profile and a consumed invite.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
begin
  insert into public.profiles (id, username, display_name)
  values (new.id, meta ->> 'username', nullif(btrim(meta ->> 'display_name'), ''));

  -- Single statement = atomic: a parallel sign-up with the same code waits for the row lock,
  -- re-checks used_at, matches 0 rows and fails below.
  update public.invites
  set used_by = new.id, used_at = now()
  where code = public.normalize_invite_code(meta ->> 'invite_code')
    and used_at is null
    and revoked_at is null
    and (expires_at is null or expires_at > now());

  if not found then
    raise exception 'invite_not_redeemable';
  end if;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Function privileges. Supabase grants EXECUTE on new public functions to anon and
-- authenticated by default, so every internal function is closed explicitly.
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

revoke all on function public.invite_status(text) from public, anon, authenticated;
revoke all on function public.normalize_invite_code(text) from public, anon, authenticated;
revoke all on function public.handle_new_user() from public, anon, authenticated;

revoke all on function public.check_signup(text, text) from public;
grant execute on function public.check_signup(text, text) to anon, authenticated;

-- Needed because the column default of invites.code runs as the inserting admin
revoke all on function public.generate_invite_code() from public, anon;
grant execute on function public.generate_invite_code() to authenticated;
```

### 5.3 `20261217000300_before_user_created_hook.sql`

```sql
-- Phase 3: "Before User Created" auth hook (spec 05 §7). Run third, then enable it in
-- Authentication → Hooks (spec 05 §16.2). Not security definer, as the Supabase docs advise:
-- it runs as supabase_auth_admin with the explicit grants below.
create or replace function public.before_user_created(event jsonb)
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
declare
  meta jsonb := coalesce(event #> '{user,user_metadata}', '{}'::jsonb);
  v_status text := public.invite_status(meta ->> 'invite_code');
  v_username text := meta ->> 'username';
begin
  if v_status <> 'valid' then
    return jsonb_build_object('error', jsonb_build_object(
      'http_code', 403, 'message', 'invite_' || v_status));
  end if;

  if v_username is null or v_username !~ '^[a-z0-9_]{3,20}$' then
    return jsonb_build_object('error', jsonb_build_object(
      'http_code', 422, 'message', 'username_invalid'));
  end if;

  if exists (select 1 from public.profiles where username = v_username) then
    return jsonb_build_object('error', jsonb_build_object(
      'http_code', 422, 'message', 'username_taken'));
  end if;

  return '{}'::jsonb;   -- allow
end;
$$;

grant usage on schema public to supabase_auth_admin;
grant execute on function public.before_user_created(jsonb) to supabase_auth_admin;
grant execute on function public.invite_status(text) to supabase_auth_admin;
grant execute on function public.normalize_invite_code(text) to supabase_auth_admin;
revoke all on function public.before_user_created(jsonb) from public, anon, authenticated;

grant select on public.invites, public.profiles to supabase_auth_admin;

drop policy if exists "auth admin reads invites" on public.invites;
create policy "auth admin reads invites" on public.invites
  for select to supabase_auth_admin using (true);

drop policy if exists "auth admin reads profiles" on public.profiles;
create policy "auth admin reads profiles" on public.profiles
  for select to supabase_auth_admin using (true);
```

### 5.4 Snippets (not migrations; run by hand when needed)

`supabase/snippets/bootstrap_admin.sql`, `reset_password.sql` and `rls_smoke_test.sql` contain the SQL from §16.6, §16.8 and Appendix A, with comments, so the user can copy them from GitHub.

---

## 6. RLS & privileges (deny by default)

Supabase grants `all` on new public tables to `anon` and `authenticated` by default. Phase 3 therefore **revokes everything** first and grants back only what is listed here. RLS then filters the rows. Both layers must allow an action.

This block goes **at the end of `20261217000200_auth_functions.sql`**, because the policies use `is_admin()`, which is defined in that file:

```sql
revoke all on public.profiles from anon, authenticated;
revoke all on public.invites  from anon, authenticated;

-- profiles: the crew can read, you can edit your own name/visibility. Never role, username or id.
grant select on public.profiles to authenticated;
grant update (display_name, show_on_dashboard) on public.profiles to authenticated;

drop policy if exists "profiles readable by members" on public.profiles;
create policy "profiles readable by members" on public.profiles
  for select to authenticated using (true);

drop policy if exists "own profile editable" on public.profiles;
create policy "own profile editable" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- invites: admin only. Insert = note only (code, creator and expiry come from defaults).
-- Update = revoke only, and only while unused.
grant select on public.invites to authenticated;
grant insert (note) on public.invites to authenticated;
grant update (revoked_at) on public.invites to authenticated;

drop policy if exists "admin reads invites" on public.invites;
create policy "admin reads invites" on public.invites
  for select to authenticated using ((select public.is_admin()));

drop policy if exists "admin creates invites" on public.invites;
create policy "admin creates invites" on public.invites
  for insert to authenticated
  with check ((select public.is_admin()) and created_by = (select auth.uid()));

drop policy if exists "admin revokes unused invites" on public.invites;
create policy "admin revokes unused invites" on public.invites
  for update to authenticated
  using ((select public.is_admin()) and used_at is null and revoked_at is null)
  with check ((select public.is_admin()) and revoked_at is not null);
```

### 6.1 Matrix

| Who → what | `profiles` | `invites` | `check_signup()` | Hook / trigger |
|---|---|---|---|---|
| `anon` (not logged in) | nothing | nothing | ✅ execute | – |
| `authenticated` member | read all rows (id, username, display_name, role, show_on_dashboard, created_at); update **own** `display_name`, `show_on_dashboard` | nothing (0 rows, insert/update denied) | ✅ | – |
| `authenticated` admin | same as member | read all; insert (`note` only); set `revoked_at` on unused, unrevoked rows | ✅ | – |
| Anyone via API | **cannot** insert/delete profiles, change `role`, `username` or `id` | **cannot** delete, set `used_by`/`used_at`, change `code`/`expires_at`/`created_by`, or un-revoke | – | – |
| `supabase_auth_admin` | read (hook) | read (hook) | – | executes the hook |
| Trigger `handle_new_user` (owner `postgres`) | insert | update `used_by`/`used_at` | – | – |
| SQL Editor (`postgres`) | everything (role changes, bootstrap) | everything | – | – |

**What the crew sees of other profiles:** username (→ Blobatar), display name, role, `show_on_dashboard`, `created_at`. **Never** the email: it lives only in `auth.users`, which the API does not expose. `show_on_dashboard` does not hide the basic profile. It only controls the phase 6 dashboard aggregates (PLAN §9.1).

**Never trusted from the client:** `user_metadata`. Users can change it later with `updateUser`. It is read **only once**, at creation time, by the hook and the trigger, and it never decides the role.

---

## 7. Hook + trigger: how the invite is checked and consumed

Two layers, on purpose:

| Layer | When | Job | On failure the client sees |
|---|---|---|---|
| **Hook** `before_user_created` | Before GoTrue inserts the user | Friendly, early rejection: `invite_missing / _unknown / _revoked / _used / _expired`, `username_invalid`, `username_taken` | A 4xx `AuthApiError` whose `message` is that code (§8.2) |
| **Trigger** `on_auth_user_created` | `after insert on auth.users`, **same transaction** | **The real guarantee:** inserts the profile, consumes the invite in one atomic `update … where used_at is null …`, raises if 0 rows | 500 "Database error saving new user" → generic message (§8.2) |

Why both: the hook alone has a race (two people submit the same code within milliseconds, and both pass the check before either is consumed), and it does not run in the insert's transaction. The trigger alone works, but every failure looks like the same 500 error. Together: good messages in 99.9 % of cases, and correctness in all cases.

**Race walk-through:** A and B submit code X at the same time. Both hooks return "valid". A's trigger updates the invite row and holds the row lock. B's trigger waits on that lock. A commits. B's `update` re-reads the row (READ COMMITTED), now sees `used_at` set, matches 0 rows, and raises. B's user row is rolled back. B sees "This invite was just used."

**Which flows create users and are therefore gated:** email sign-up (the only enabled method), and also "Add user" / "Invite user" in the Supabase dashboard (no `invite_code` → rejected). That is intended: **users are only ever created through an invite**. Anonymous sign-ins and all OAuth providers stay disabled (§16.3).

**Payload check (PLAN §9.2 `TODO(spec)`, resolved):** the hook receives `event.user.user_metadata`, which is the `options.data` object of `signUp`. Verified in the docs: the `user` object has the `auth.users` shape including `user_metadata`. It is **also verified live** in the bootstrap (§16.6 step 4): if the admin's own sign-up with a valid code is rejected with `invite_missing`, the payload path differs. The fallback is then: disable the hook (Authentication → Hooks), and keep the trigger as the only gate (still secure, with generic error messages). Report it to the advisor.

**Hook HTTP codes:** 403 (invite) and 422 (username). GitHub issue supabase/auth#2235 reports that some 4xx codes from **HTTP** hooks turn into a 500 "unexpected_failure". The client therefore never relies on the status: it matches the `message` code and falls back to the generic text (§8.2). Acceptance check: §17 #4.

---

## 8. Client integration

### 8.1 Calls

| Action | Call |
|---|---|
| Check invite / username | `supabase.rpc('check_signup', { p_code, p_username })` → `{ invite, inviter?, username? }` |
| Sign up | `supabase.auth.signUp({ email, password, options: { data: { invite_code, username, display_name } } })` → expects `data.session` |
| Log in | `supabase.auth.signInWithPassword({ email, password })` |
| Log out | `supabase.auth.signOut({ scope: 'local' })` |
| Change password | `supabase.auth.updateUser({ password })` |
| Load own profile | `from('profiles').select('id, username, display_name, role, show_on_dashboard').eq('id', userId).single()` |
| Update display name | `from('profiles').update({ display_name }).eq('id', userId).select(…).single()` |
| List invites (admin) | `from('invites').select('code, note, created_at, expires_at, used_at, revoked_at, used_by:profiles!invites_used_by_fkey(username, display_name)').order('created_at', { ascending: false })`. Two FKs point to `profiles`, so the FK name is required |
| Create invite | `from('invites').insert({ note }).select(<same columns>).single()`. On a primary-key conflict (practically impossible), retry once |
| Revoke | `from('invites').update({ revoked_at: new Date().toISOString() }).eq('code', code).select(…).single()`. 0 rows → it was used or revoked in the meantime → reload the list |

**Types:** `src/lib/database.types.ts`, written by hand in the exact format of `supabase gen types typescript` for these two tables and two RPCs, with the header comment `// Hand-written for phase 3. Replace with \`supabase gen types\` once the CLI is linked.` (PLAN §13 asks for generated types. The CLI needs a personal access token, which is not set up yet. Logged in decisions.md.) `createClient<Database>(…)`.

### 8.2 Error mapping (`src/features/auth/authErrors.ts`)

One function `authMessage(error): { text: string; field?: 'code' | 'username' | 'email' | 'password' }`. All texts are in English (the UI language).

| Source (match on `error.code` or `message`) | Text | Field / action |
|---|---|---|
| `invite_missing`, `invite_unknown` | "This invite code doesn't exist. Check it or ask for a new one." | code |
| `invite_used` | "This invite was already used. Ask for a new one." | code |
| `invite_expired` | "This invite has expired. Ask for a new one." | code |
| `invite_revoked` | "This invite was cancelled. Ask for a new one." | code |
| `username_taken` | "That username is taken. Try another one." | username → back to step 1 |
| `username_invalid` | "3–20 characters: a–z, 0–9 and _." | username → back to step 1 |
| `user_already_exists` / "User already registered" | "This email already has an account." + link **Log in instead** | email |
| `weak_password` | "Use at least 8 characters." | password |
| `invalid_credentials` | "Email or password is wrong." | password (shake, §11 A4) |
| `over_request_rate_limit`, `over_email_send_rate_limit`, HTTP 429 | "Too many tries. Wait a minute and try again." | – |
| `AuthRetryableFetchError` / `TypeError: Failed to fetch` | "Can't reach MOVA's server. Check your connection." | – |
| 500 "Database error saving new user" during sign-up | "Sign-up didn't work. The invite may have just been used. Ask for a new one." | – |
| `signUp` returns no session (email confirmation is switched on by mistake) | "Almost there, but email confirmation is switched on in Supabase. Tell the admin." (and `console.error`) | – |
| anything else | "Something went wrong. Try again." (and `console.error(error)`) | – |

---

## 9. Screens

### 9.0 Shared layout of the auth pages (`/login`, `/signup`)
- Outside the shell: no pager, no bar, no side nav. `<main>` with `min-height: 100svh`, `px-safe pt-safe pb-safe`, content column `max-width: var(--column-max)` centered on every tier (480 px).
- Vertical structure: brand label "MOVA" (`label`, `--text-mid`) top-left; headline `type-display-title` (`--text-hi`); flexible space; form block **in the lower half** (thumb zone) with `--stack-gap` between fields; the primary button (`Button primary l`, full width) directly under the fields, **in flow, never fixed**, so the iOS keyboard never covers it and Safari scrolls the focused field into view.
- One chalk-filled primary button per view. Secondary actions are `ghost` buttons or underlined text links (`body-m`, `--text-mid`, min. 48 px hit area).
- Grain: the global layer (`App.tsx`) already covers these pages.

### 9.1 `TextField` (new base component, `src/components/TextField.tsx`)

| Part | Value |
|---|---|
| Label | `<label>` `type-label`, `--text-mid`, 8 px above the input |
| Input | height 56 px, `type-body-l` (17 px, so iOS never zooms), `--radius-m`, `bg-surface-2`, `--text-hi`, placeholder `--text-low`, `px-4` |
| Prefix (optional) | Static text inside the field, for example `@` for the username (`--text-mid`) |
| Trailing slot (optional) | 48 px ghost icon button, for example the password visibility toggle (`aria-label="Show password"` / "Hide password", `aria-pressed`) |
| Hint (optional) | `body-s`, `--text-low`, 6 px below, linked via `aria-describedby` |
| Error | 1 px `--danger` inset outline on the input, `aria-invalid="true"`; message `body-s` in `--danger` with a 16 px warning icon, replaces the hint, linked via `aria-describedby` |
| Focus | Text fields always show the focus ring (decision 2026-12-16): 2 px `--focus`, offset 2 px |
| Disabled | opacity 0.4 |

Passes through `type`, `autoComplete`, `inputMode`, `autoCapitalize`, `autoCorrect`, `spellCheck`, `enterKeyHint`, `maxLength`, `name`. Gets a section in `/dev/ui` (default, with hint, error, password toggle, prefix).

### 9.2 Login (`/login`)

| Element | Spec |
|---|---|
| Notice (optional) | If `notice === 'sessionEnded'`: a `Card` (static, `--surface-1`) on top: "You were logged out. Log in again." (`body-m`) |
| Headline | "LOG IN" |
| Form | `<form method="post" action="#" noValidate>` (a real form, so Safari offers Keychain autofill and save) |
| Email | `type="email"`, `name="email"`, `autoComplete="username"`, `inputMode="email"`, `autoCapitalize="none"`, `autoCorrect="off"`, `spellCheck={false}`, `enterKeyHint="next"` |
| Password | `type="password"`, `name="password"`, `autoComplete="current-password"`, `enterKeyHint="go"`, trailing visibility toggle |
| Submit | **LOG IN** (primary l). `loading` while the request runs. Enter submits |
| Below | "Forgot your password?" text button → an inline `body-m` paragraph expands: "Ask the admin to reset it for you." (no animation besides A5 opacity) · "New here? MOVA is invite-only. Ask a friend for an invite link." (`body-s`, `--text-low`) |
| Validation | Client: email not empty and contains `@`; password not empty. Errors only after submit, never while typing |
| Success | A9 (exit fade) → `navigate(safeNext(next) ?? '/today', { replace: true })` |

### 9.3 Sign-up (`/signup`): states

| State | When | Content |
|---|---|---|
| **Enter code** | no `invite` param, or the user taps "Use another code" | Headline "JOIN". `TextField` "Invite code" (`autoComplete="off"`, `autoCapitalize="characters"`, `autoCorrect="off"`, `spellCheck={false}`, `maxLength={9}`, placeholder "K7MQ-4XRT"). **CHECK CODE** (primary). Link "Already have an account? Log in" |
| **Checking** | RPC in flight (on mount with a param, or after CHECK CODE) | The button shows `loading`. With a URL param: an empty page under the splash, then the headline only. No skeleton flash: if the check takes < 300 ms, nothing intermediate is shown |
| **Invalid** | `invite !== 'valid'` | Headline "HMM." `body-l` message from §8.2 for the status. Buttons: **USE ANOTHER CODE** (secondary, → Enter code), link "Log in" |
| **Offline** | RPC network error | "Can't reach MOVA's server." + **TRY AGAIN** (secondary) |
| **Step 1 – Who are you?** | valid | see §9.3.1 |
| **Step 2 – Your account** | after NEXT | see §9.3.2 |
| **Welcome** | `signUp` returned a session | §9.4 |

The code from the URL is normalized (`normalize`: uppercase, strip everything but A–Z/0–9) and kept in component state. The URL keeps `?invite=` so a reload works. Codes are **displayed** as `XXXX-XXXX`.

#### 9.3.1 Step 1 – "Who are you?"
- Line above the headline: "**{inviter}** invited you." (`body-m`, inviter in `--text-hi`). If `inviter` is null (bootstrap invite): "You're invited."
- Headline "WHO ARE YOU?"
- **Live Blobatar** `xl` (96 px), centered above the fields, `animate="always"` (static under reduced motion, handled by blobatar itself). Seed = the current username. Empty or < 3 characters → the plain `--surface-3` circle (Avatar edge case, spec 01 §8.6). Updates after a 200 ms debounce (§11 A3).
- `TextField` **Name**: `autoComplete="given-name"`, `autoCapitalize="words"`, `maxLength={40}`, hint "Shown to your crew."
- `TextField` **Username**: prefix `@`, `autoComplete="off"`, `autoCapitalize="none"`, `autoCorrect="off"`, `spellCheck={false}`, `maxLength={20}`, hint "Your avatar is made from it. You can't change it later." (§19 F4). Input is lower-cased as typed; characters outside `[a-z0-9_]` are dropped as typed.
- **Auto-suggest:** while the user has not typed in Username, it mirrors Name: NFD, strip diacritics, lowercase, spaces → `_`, drop other characters, cut to 20. Once the user edits Username, the mirroring stops.
- **NEXT** (primary l): validates locally (name 1–40 after trim, username regex), then `check_signup(code, username)`. `taken` → field error. `valid`+`available` → step 2. If the invite turned invalid meanwhile → Invalid state.
- Step 1 is its own `<form>` (Enter = NEXT).

#### 9.3.2 Step 2 – "Your account"
- Headline "YOUR ACCOUNT". Small identity row on top: Avatar `s` + "@max" (`label`), so the user sees who they are signing up as.
- `TextField` **Email**: as on login, but `enterKeyHint="next"`.
- `TextField` **Password**: `type="password"`, `autoComplete="new-password"`, `passwordrules="minlength: 8;"` (Safari strong-password rules), `minLength={8}`, hint "At least 8 characters.", visibility toggle.
- **CREATE ACCOUNT** (primary l, `loading` during the request).
- **BACK** (ghost m) → step 1 (keeps all values).
- A separate `<form>` from step 1, so Safari's Keychain pairs exactly **email + new password** and does not mistake the username for the account name.
- **History:** entering step 2 pushes the same URL with `state: { signupStep: 2 }`. Browser back or the iOS edge swipe returns to step 1, like the BACK button. A reload on step 2 starts at step 1 (state is not restored; fields are empty again, which is acceptable).

### 9.4 Welcome (after sign-up, inside `SignupPage`)
- Avatar `xl`, animated, centered, `ring` (chalk).
- Headline "WELCOME, {DISPLAY NAME}." (`type-display-title`, Bebas, so uppercase). If it is longer than 2 lines at 390 px: "WELCOME." plus the name in `title-l` below.
- `body-m` (`--text-mid`): "You're in. Your crew can see your name and avatar."
- **LET'S GO** (primary l) → `navigate('/today', { replace: true })`.
- Never gold: joining is not an achievement (spec 01 §3.2.2).
- Uses a local `justSignedUp` flag, so the page does not jump to the "already signed in" state (§9.6) when the auth state turns `signedIn`.

### 9.5 Me panel changes (`src/features/me/MePanel.tsx`)
- Header: `Avatar size="xl"` with `username={profile.username}` (static; the panel lives in the pager), `<h1 id="title-me">` = display name (fallback username) in `type-display-title`, with `text-wrap: balance` and `overflow-wrap: anywhere`; `label` `@{username}`.
- Rows: **Profile** → `openSheet('profile')`; **Invites** → `openSheet('invites')` **only if** `profile.role === 'admin'`; Exercises, Goals stay demo rows. Remove the demo rows "Settings" and "Admin" from `ME_ROWS`.
- Chips and filler stay (placeholders).
- Display names with emoji or non-Latin characters fall back from Bebas to the system font. Accepted.

### 9.6 "Already signed in" (`/signup` while signed in)
Headline "YOU'RE IN." · "You're logged in as **@{username}**. To use this invite for someone else, send them the link. To create a new account, log out first." · **GO TO MOVA** (primary) · **LOG OUT** (secondary). The invite is untouched.

### 9.7 Sharing (used by the Invites sheet)
- Link = `${location.origin}/signup?invite=${code}`. On staging and localhost, the sheet shows a hint under the header: "Links from this environment only work for you. Share from mova-vm.vercel.app." (`body-s`, `--text-low`). The hint appears when `location.hostname !== 'mova-vm.vercel.app'` (one constant, `PRODUCTION_HOST`, in `src/features/invites/inviteLink.ts`).
- **SHARE** calls `navigator.share({ title: 'MOVA', text: 'Join my crew on MOVA. Code: K7MQ-4XRT', url })` **synchronously in the tap handler**. iOS requires transient user activation, so the invite must already exist. That is why "create" and "share" are two taps, never one. `AbortError` (the user closed the sheet) → nothing. Without `navigator.share` (desktop Firefox) the button is not rendered.
- **COPY LINK** → `navigator.clipboard.writeText(url)` → label morph to **COPIED** (§11 A8). If the clipboard fails → select the link text in a read-only field below the card.

### 9.8 Profile sheet (`/:tab/profile`, `src/features/profile/ProfileSheet.tsx`)
Registered in `SHEETS` as `{ id: 'profile', path: 'profile', title: () => 'Profile' }`.

| Block | Content |
|---|---|
| Identity | Avatar `xl` **animated** (`animate="always"`, the "single profile header" case from spec 01 §8.6), centered; `@username` (`label`); email (`body-m`, `--text-mid`, read-only) |
| Display name | `TextField` "Name" (`maxLength={40}`), **SAVE** (`secondary m`; enabled only when the trimmed value changed and is 1–40). Success → label morph **SAVED** (A8), Me header and cache update. |
| Password | `TextField` "New password" (`new-password`, min. 8, toggle) + **CHANGE PASSWORD** (`secondary m`). Success → morph **CHANGED**, field cleared. |
| Log out | **LOG OUT** (`secondary m`, full width, with a logout icon), at the end. No confirmation: nothing is lost, and logging in again is one Face ID tap. |

The sheet has **no** primary (chalk) button. The sheet's main action is editing, which is rare.

### 9.9 Invites sheet (`/:tab/invites`, `src/features/invites/InvitesSheet.tsx`, admin only)
Registered as `{ id: 'invites', path: 'invites', title: () => 'Invites', adminOnly: true }`. `SheetDef` gets `adminOnly?: boolean`. `AppShell` redirects an `adminOnly` match to `/:tab` (replace) when `profile.role !== 'admin'`.

| Block | Content |
|---|---|
| Create | `TextField` "Note (optional)" (`maxLength={40}`, placeholder "For Max") + **CREATE INVITE** (primary l, the one chalk button in this view). Caption: "Single use. Expires after 14 days." |
| Open | Section label "OPEN" + count. One `Card` per valid invite: code `XXXX-XXXX` in `display-s` (tabular, `user-select: all`), note (`title-s`), "Expires in 12 days" (`body-s`, `--text-low`; "Expires today" when < 24 h). Actions row: **SHARE** (secondary m, share icon) · **COPY LINK** (ghost m) · **REVOKE** (`danger` s, with icon) |
| Used | Section "USED": Avatar `xs` + display name + "@username · joined 14 Dec" (no actions). If `used_by` is null (the user was deleted): "Deleted account". |
| History | Section "EXPIRED & REVOKED", `body-s` rows "K7MQ-4XRT · For Max · Revoked 15 Dec". Collapsed behind a disclosure button "Show 4 older" (a `<button aria-expanded>`, no height animation) |
| Empty | "No invites yet. Create one and share the link." (`body-m`, `--text-mid`) |
| Loading | 2 placeholder cards (`--surface-1`, no shimmer) until the first response |
| Error | "Couldn't load invites." + **TRY AGAIN** |

Status is computed on the client with the same rules as `invite_status` (§5.2), from the row's timestamps. The server stays the authority at sign-up.

**Revoke:** first tap → the button label morphs to **TAP AGAIN TO REVOKE** (A8) and an `aria-live="polite"` region announces it; after 3 s without a second tap it morphs back. Second tap → `update` → the card leaves the Open section (A7 exit) and appears in History.

### 9.10 Gate screens
- **Not configured** (`supabase === null`): "MOVA isn't connected to its server." `body-s`: "Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY." No buttons.
- **Profile error** (`profileError`): "Couldn't load your profile." **TRY AGAIN** (primary) · **LOG OUT** (secondary).

---

## 10. Gestures & button alternatives

Phase 3 adds **no new gestures**, on purpose:

| Place | Gesture? | Why not / alternative |
|---|---|---|
| Sign-up steps | No swipe between steps | Every step is a form; a horizontal swipe would fight caret movement and text selection. **NEXT / BACK** buttons + browser back / iOS edge swipe (§9.3.2) |
| Invite cards | No swipe-to-revoke | Revoking is destructive and rare. A two-tap **REVOKE** button is safer and visible |
| Profile / Invites sheets | Existing swipe-down to close (spec 02 §6.5) | Close button, Esc, scrim tap, back (unchanged) |
| Auth pages | None | Outside the shell: no pager, so no swipe navigation |

Keyboard: Enter submits each form; Tab order follows the visual order; the visibility toggle is a real button.

---

## 11. Animations

All values from `motion.ts` / `tokens.css`. New one-off values go into `sequence.auth` in `motion.ts` (spec 01 §9 pattern). GSAP code uses `useGSAP` with a scope ref; first-paint animations wait for `whenSplashLeaving()` (spec 04 §7).

```ts
// motion.ts addition
auth: {
  shake: 0.32,       // A4: error shake, whole sequence
  copiedHold: 1.6,   // A8: how long "COPIED"/"SAVED" stays (a timer, kept here so it is tuned together with A8)
},
```

| # | Animation | Trigger | Properties | Duration | Easing | Reduced motion |
|---|---|---|---|---|---|---|
| A1 | Auth page entrance | Mount of Login / Enter code / Step 1 / Invalid, **after `whenSplashLeaving()`** | 4 groups (brand+headline, fields, button, footer): opacity 0 → 1, `y` 12 px → 0. Delays 0 / 50 / 90 / 120 ms (non-uniform, choreograph rule) | `base` 0.24 s each | `snappy` | opacity only, `fast`, no delays |
| A2 | Sign-up step change | NEXT / BACK / popstate | Out: opacity 1 → 0, `x` 0 → −24 px (forward) / +24 px (back). Then in: opacity 0 → 1, `x` ±24 → 0 | out `fast` 0.16 s, in `base` 0.24 s, sequential | `snappy` | crossfade opacity only, `fast` each |
| A3 | Live Blobatar change | Username debounce (200 ms) | Old avatar layer opacity → 0 (`fast`); new layer opacity 0 → 1 + `scale` 0.92 → 1 | in `base` 0.24 s | `snappy` | opacity only, `fast` |
| A4 | Error shake | Submit failed with a field error (wrong password, taken username, invalid code) | The **field group** `x`: keyframes 0, −6, 6, −4, 4, 0 px | `sequence.auth.shake` 0.32 s total | keyframe segments `soft` | **no shake**; only A5 |
| A5 | Error message appears | Same | message opacity 0 → 1, `y` −4 → 0 | `fast` | `snappy` | opacity only |
| A6 | Welcome | `signUp` success | Avatar: opacity 0 → 1, `scale` 0.9 → 1. Headline: SplitText **words**, `yPercent` 100 → 0 inside a clip mask, stagger `stagger` 40 ms, starts 120 ms after the avatar. Body + button: opacity 0 → 1, `y` 8 → 0, 200 ms after the headline starts | avatar `emphasis` 0.6 s; words `base`; rest `base` | avatar `bouncy` (rare, first-time moment); rest `snappy` | everything opacity only, `fast`, no stagger, no split |
| A7 | Invite card enter / leave | Create / revoke success | Enter: new card opacity 0 → 1, `y` 8 → 0; the cards below move with **Flip** (`Flip.getState` before the state update, `Flip.from` after). Leave: card opacity → 0, then Flip for the rest | enter `base`, Flip `base`, leave `fast` | `snappy` | opacity only, `fast`, no Flip (cards jump) |
| A8 | Label morph | COPY LINK → COPIED, SAVE → SAVED, CHANGE PASSWORD → CHANGED, REVOKE → TAP AGAIN TO REVOKE, and back | Old label opacity 1 → 0 + `filter: blur(2px)`; new label opacity 0 → 1 from blur(2px) → 0 (CSS transitions). The button width is locked to the wider label (both labels in one grid cell) | `fast` each | `ease` | opacity only, no blur |
| A9 | Auth page exit | Login success (before `navigate`) | `<main>` opacity 1 → 0 | `fast` | `snappy` | same |
| – | Button press | `:active` | existing `pressable` (spec 01 §8.1) | – | – | existing |
| – | Sheet open/close/drag | Profile, Invites | existing (spec 02 §6.4) | – | – | existing |
| – | Today ring after login | Shell mounts | existing ProgressRing mount draw (`whenSplashLeaving()` resolves immediately) | – | – | existing |

**Not animated, on purpose:** typing (no per-keystroke motion besides A3's debounce), password visibility toggle (instant icon swap), the History disclosure (no height animation; content just appears), logout (instant `navigate`, then A1 on the login page), keyboard-initiated step changes. NEXT via Enter still runs A2, because it is a page-like change, not a repeated action. Under 300 ms in total, so it never blocks typing.

A3 detail: render two stacked `Avatar` layers (`position: absolute` in a 96 px box) keyed by seed; keep at most 2 layers, and drop the old one at the end of its fade. A new change during a fade jumps the running fade to its end first (like RollingNumber).

---

## 12. Accessibility

- Every auth page: one `<main>`, one `<h1>` (the headline); `document.title` per §4.1.
- Step change, state change (Invalid, Welcome): focus moves to the new `<h1>` (`tabIndex={-1}`, `focus({ preventScroll: true })`), which announces it to VoiceOver.
- Form errors: on submit failure, focus the first invalid field. The message is linked with `aria-describedby`. A global error (network) is in a `role="alert"` region above the button.
- `aria-live="polite"` for COPIED / SAVED / TAP AGAIN TO REVOKE.
- The live Blobatar is decorative (`alt=""`); the username is the text.
- Invite codes: `aria-label="Code K 7 M Q 4 X R T"`, so VoiceOver spells it out.
- Contrast: `--danger` on `--bg` and `--surface-2` meets AA for 13 px text (spec 01 §3.4). Hints use `--text-low` only on `--bg` / `--surface-1`.
- Touch targets ≥ 48 px, including text links and the visibility toggle.
- No autofocus on page load (iOS would not open the keyboard anyway, and VoiceOver users lose context).

---

## 13. Edge cases

| Case | Behavior |
|---|---|
| Two friends submit the same code at the same moment | One succeeds; the other gets "Sign-up didn't work. The invite may have just been used." (§7 race) |
| The invite expires or is revoked between step 1 and submit | The hook rejects with `invite_expired` / `invite_revoked` → message, form state kept, link "Use another code" |
| Username taken between NEXT and submit | `username_taken` → back to step 1 with the field error; email/password are kept |
| Email already registered | "This email already has an account." + Log in link. The invite is **not** consumed |
| Opened in an in-app browser (WhatsApp, Instagram) | Works. The session lives in that in-app browser; the Keychain may not offer to save. The friend logs in once more in Safari. Accepted |
| Home-screen app (phase 8) | Separate storage on iOS → log in once there (Keychain autofill) |
| Signed in on another tab and logged out in one | supabase-js syncs storage → `SIGNED_OUT` in the other tab → `/login` |
| Refresh token revoked / user deleted in the dashboard | Next refresh fails → `SIGNED_OUT` → `/login` with "You were logged out." |
| Offline at app start, signed in | Shell renders from the cache; data calls fail with their own states (phase 4+); no forced logout on network errors |
| Offline on `/login` | "Can't reach MOVA's server." |
| Supabase project paused (Free plan, 7 days idle) | Requests fail → the network message. The admin restores the project (§16.9) |
| Non-admin opens `/me/invites` | Redirect to `/me` (replace). Even with a forged cached role, RLS returns 0 rows and denies insert/update |
| Admin's role is changed via SQL while the app is open | Takes effect on the next app start (profile revalidation) |
| `?invite=` with lower case, spaces or a dash | Normalized on the client and in SQL (`normalize_invite_code`) |
| `?next=//evil.example` | Ignored → `/today` (§4.1) |
| Email confirmation switched on by mistake | `signUp` returns no session → message in §8.2; fix in §16.3 |
| Dashboard "Add user" / "Invite user" | Rejected by hook and trigger (no invite). Intended |
| Sign-up rate limit (Supabase default per IP) | 429 → "Too many tries." |
| The cached profile belongs to another user id | Ignored → `loadingProfile` |
| A display name with only spaces | Client blocks (required); DB check rejects as a second line |
| A deleted user's invite | `used_by` → null, `used_at` stays → still "used", shown as "Deleted account" |
| Staging and production share one Supabase project | Accounts made while testing on staging are real. Delete test users afterwards (§16.7, §19 F7) |
| Blobatar major upgrade | Would change every avatar. The `blobatar` / `@blobatar/react` major stays pinned at 2 (their README: the major is the "generation") |

---

## 14. Files for the coder

| File | Change |
|---|---|
| `supabase/migrations/20261217000100_profiles_invites.sql` | New (§5.1) |
| `supabase/migrations/20261217000200_auth_functions.sql` | New (§5.2 + the §6 privileges/policies block at the end) |
| `supabase/migrations/20261217000300_before_user_created_hook.sql` | New (§5.3) |
| `supabase/snippets/bootstrap_admin.sql`, `reset_password.sql`, `rls_smoke_test.sql` | New (§16.6, §16.8, Appendix A) |
| `.env.example` | New (does not exist yet; PLAN §15.3 step 4) — see §15 |
| `src/lib/supabase.ts` | Auth options (§4.2), `createClient<Database>` |
| `src/lib/database.types.ts` | New, hand-written (§8.1) |
| `src/lib/motion.ts` (+ `tokens.css` only if a CSS twin is needed) | `sequence.auth` (§11) |
| `src/components/TextField.tsx` | New (§9.1) |
| `src/components/Avatar.tsx` | New prop `animated?: boolean` (only for `xl`): renders `animate="always"` and imports `blobatar/motion.css` |
| `src/features/auth/AuthProvider.tsx`, `useAuth.ts`, `RequireAuth.tsx`, `profileCache.ts`, `safeNext.ts`, `authErrors.ts` | New (§4.3, §8.2) |
| `src/features/auth/LoginPage.tsx`, `SignupPage.tsx` (+ `SignupIdentityStep.tsx`, `SignupAccountStep.tsx`, `WelcomeView.tsx`), `GateScreens.tsx` | New (§9) |
| `src/animations/authMotion.ts` | A1, A2, A4, A5, A6 helpers (§11) |
| `src/features/profile/ProfileSheet.tsx` | New (§9.8) |
| `src/features/invites/InvitesSheet.tsx`, `InviteCard.tsx`, `inviteLink.ts`, `inviteStatus.ts` | New (§9.7, §9.9) |
| `src/app/sheets.ts` | `id: 'demo' \| 'profile' \| 'invites'`, `adminOnly?` (§9.8, §9.9) |
| `src/app/AppShell.tsx` | `adminOnly` redirect (§9.9) |
| `src/App.tsx` | `AuthProvider`, `/login`, `/signup`, `RequireAuth` around `/:tab/*` (§4.1) |
| `src/features/me/MePanel.tsx`, `src/features/placeholder/data.ts` | Real header + rows (§9.5) |
| `src/features/dev-ui/ComponentSections.tsx` | `TextField` section (§9.1) |
| `LINKS.md`, `docs/decisions.md` | §15 |

Commits (Conventional): e.g. `feat(db): profiles, invites, auth hook migrations`, `feat(auth): login, signup, gate`, `feat(invites): admin invites sheet`, `feat(profile): profile sheet and Me header`, `docs: …`.

---

## 15. Doc and config updates

**`.env.example`** (new, committed):
```text
# Copy to .env.local and fill in (Supabase → Project Settings → API Keys).
# The publishable key is safe in the browser; RLS protects the data.
# NEVER put the service_role / secret key here or anywhere in the app.
VITE_SUPABASE_URL=
VITE_SUPABASE_PUBLISHABLE_KEY=
```
No new env vars in Vercel.

**`LINKS.md`:**
- Pages: Login `/login`; Sign up `/signup?invite=CODE` ("invite link; without a code it asks for one"); Profile sheet `/me/profile`; Invites sheet `/me/invites` ("admin only").
- Project links: Supabase → "supabase.com → project `mova` (region eu-west-1, Ireland)" instead of "not set up yet".

**`docs/decisions.md`** (after approval, dated on the approval day):
- Supabase region eu-west-1 (Ireland). It cannot be changed; accepted (PLAN §15.3 said Frankfurt).
- Login: email + password, "Confirm email" off, no custom SMTP in v1. Magic links rejected (iOS home-screen apps have separate storage from Safari; default mailer only reaches team members). Email OTP rejected (needs custom SMTP).
- Invite gate = "Before User Created" Postgres hook (friendly errors) + `after insert` trigger on `auth.users` (atomic consumption, the real guarantee).
- Invites: 8 characters from `A–Z`/`2–9` without `I`/`O`, single use, expire after 14 days (§19 F3), revoke = `revoked_at` (no delete), "used" = `used_at`.
- `invites.created_by` nullable (bootstrap invite from SQL).
- Privileges: revoke all on new tables from `anon`/`authenticated`, then column-level grants; `role` and `username` cannot be changed through the API.
- Crew sees username, display name and avatar of everyone; email never.
- Username is fixed after sign-up (Blobatar seed stays stable); display name is editable (§19 F4).
- Logout is local to the device (§19 F6).
- Auth boot is optimistic: storage key `mova.auth` + profile cache `mova.profile`; the splash waits for no network on a normal start (amends spec 04 §5).
- Supabase types are hand-written until the CLI is linked.

**PLAN.md** (by the main session after approval): §9 draft → point to spec 05 for the final schema (`created_by` nullable, `revoked_at`, `used_at` semantics); §9.2 step 1 URL → `mova-vm.vercel.app`; §9.2 `TODO(spec)` resolved; §15.3 step 1 region → eu-west-1 (Ireland), steps 6–8 → "see spec 05 §16".

**Spec 04:** add an amendment line to §5: the callers of `markAppReady` now include `LoginPage`, `SignupPage` and the gate screens; see spec 05 §4.3.

**`docs/NEXT.md`:** update after release.

---

## 16. Supabase-Einrichtung (Schritt für Schritt, für dich)

> Alle Schritte im Browser auf **supabase.com**, eingeloggt, Projekt **mova** geöffnet. Die Beschriftungen im Dashboard können sich leicht ändern. Wenn ein Knopf etwas anders heißt, nimm den mit der gleichen Bedeutung. **Den `service_role`- bzw. Secret-Key brauchst du nirgends.**
>
> **Reihenfolge:** 16.1 bis 16.5 kannst du sofort machen, sobald die Migrationsdateien auf GitHub liegen (der Coder sagt Bescheid). Danach kann sich niemand mehr ohne Einladung registrieren. Das ist gewollt. 16.6 machst du, wenn die neue Version auf **Staging** läuft.

### 16.1 Datenbank-Migrationen ausführen
1. Links in der Seitenleiste auf **SQL Editor** klicken.
2. Oben links auf **+** bzw. **New query** klicken. Es öffnet sich ein leeres Textfeld.
3. Auf GitHub die Datei `supabase/migrations/20261217000100_profiles_invites.sql` öffnen (Branch `feature/auth`), rechts oben auf **Copy raw file** (Symbol mit zwei Blättern) klicken.
4. Zurück in Supabase: in das Textfeld klicken, **Strg+V** (Mac: Cmd+V).
5. Unten rechts auf **Run** klicken (oder Strg+Enter).
6. Erwartet: unten erscheint **Success. No rows returned**. Falls ein Fenster "destructive operation" o. ä. erscheint: lies kurz, ob es um `drop policy if exists` / `drop trigger if exists` geht (das ist harmlos), dann **Run this query** bestätigen.
7. Schritte 2–6 wiederholen für `20261217000200_auth_functions.sql`, danach für `20261217000300_before_user_created_hook.sql`. **Genau in dieser Reihenfolge.**
8. Kontrolle: links **Table Editor** öffnen. Es gibt jetzt die Tabellen **profiles** und **invites**, beide mit dem Hinweis **RLS enabled** (kein rotes "RLS disabled").
9. Bei einer roten Fehlermeldung: nichts weiter tun, den Text kopieren und an Claude schicken. Alle Dateien können gefahrlos noch einmal ausgeführt werden.

### 16.2 Auth-Hook aktivieren
1. Links **Authentication** klicken.
2. Im Untermenü (Bereich *Configuration*) auf **Hooks** klicken.
3. **Add hook** (oder **Add a new hook**) klicken → **Before User Created** wählen.
4. **Hook type:** **Postgres** auswählen (nicht HTTPS).
5. **Postgres Schema:** `public`. **Postgres function:** `before_user_created`.
6. Mit **Create hook** bzw. **Save** bestätigen. Der Hook muss danach als **Enabled** angezeigt werden (Schalter an).

### 16.3 Anmelde-Einstellungen
1. **Authentication** → **Sign In / Providers** (früher "Providers").
2. Im Bereich **User Signups**:
   - **Allow new users to sign up**: **AN** (sonst können auch eingeladene Freunde nicht rein; die Einladung prüft der Hook).
   - **Allow anonymous sign-ins**: **AUS**.
   - **Confirm email**: **AUS** (siehe §2; ohne eigenen Mailserver kämen die Bestätigungsmails bei Freunden nicht an).
   - Unten **Save changes**.
3. In der Liste der Provider auf **Email** klicken:
   - **Enable Email provider**: AN.
   - **Secure email change**: egal (wird nicht genutzt).
   - **Secure password change**: **AUS** (sonst bräuchte "Passwort ändern" eine Mail).
   - **Minimum password length**: **8**.
   - **Save**.
4. Alle anderen Provider (Google, Apple, GitHub, …) bleiben **aus**. **Phone** bleibt aus.

### 16.4 URL-Konfiguration
1. **Authentication** → **URL Configuration**.
2. **Site URL**: `https://mova-vm.vercel.app` → **Save**.
3. Bei **Redirect URLs** dreimal **Add URL** und je eine Zeile eintragen, dann **Save URLs**:
   - `https://mova-vm.vercel.app/**`
   - `https://mova-vm-staging.vercel.app/**`
   - `http://localhost:5173/**`
4. (Diese URLs nutzt MOVA in Phase 3 noch nicht. Sie sind für spätere Mails, z. B. Passwort-Reset, schon richtig gesetzt.)

### 16.5 E-Mail-Vorlagen
Nichts zu tun. Mit "Confirm email: AUS" verschickt MOVA keine Mails.

### 16.6 Erste Einladung und erster Admin (Bootstrap)
Erst wenn die neue Version auf Staging läuft:
1. **SQL Editor** → **New query** → einfügen → **Run**:
   ```sql
   insert into public.invites (note) values ('Admin-Bootstrap') returning code;
   ```
   Unten erscheint eine Zeile mit dem **code**, z. B. `K7MQ4XRT`. Kopieren.
2. Auf dem iPhone in Safari öffnen: `https://mova-vm-staging.vercel.app/signup?invite=K7MQ4XRT` (deinen Code einsetzen).
3. Namen und Benutzernamen wählen (der Benutzername bleibt für immer und bestimmt deinen Avatar), dann E-Mail + Passwort (Safari-Vorschlag "Starkes Passwort verwenden" ist ideal) → **CREATE ACCOUNT**.
4. Erwartet: der Willkommens-Bildschirm. **Falls stattdessen "This invite code doesn't exist"** erscheint, obwohl der Code stimmt: das ist der Payload-Fall aus §7. Dann unter **Authentication → Hooks** den Hook ausschalten, erneut registrieren (mit neuem Code aus Schritt 1) und Claude Bescheid geben.
5. Dich zum Admin machen. **SQL Editor** → **New query** → (deinen Benutzernamen einsetzen) → **Run**:
   ```sql
   update public.profiles set role = 'admin' where username = 'dein_benutzername';
   ```
   Erwartet: **Success. 1 row affected** (bzw. "UPDATE 1"). Bei 0: Benutzername prüfen.
6. MOVA auf dem iPhone neu laden. Unter **Me** gibt es jetzt **Invites**.
7. Kontrolle im SQL Editor:
   ```sql
   select code, note, used_at, used_by from public.invites;
   ```
   Der Bootstrap-Code hat jetzt ein Datum bei **used_at**.

### 16.7 Test-Konten löschen
Staging und Produktion nutzen **dieselbe** Datenbank. Test-Konten sind also echt.
1. **Authentication** → **Users**.
2. Beim Test-Konto rechts auf **…** → **Delete user** → bestätigen.
3. Das Profil wird automatisch mitgelöscht. Die benutzte Einladung bleibt als "Deleted account" in der Liste und kann nicht wiederverwendet werden.
4. **Lösche niemals dein eigenes Admin-Konto.** Ohne Admin kannst du keine Einladungen mehr erstellen (dann wieder 16.6).

### 16.8 Notfall: Passwort eines Freundes zurücksetzen
Ohne eigenen Mailserver gibt es keinen "Passwort vergessen"-Link. So setzt du ein vorläufiges Passwort:
1. **SQL Editor** → **New query** → E-Mail und vorläufiges Passwort einsetzen → **Run**:
   ```sql
   -- Set a fresh random password each time; never commit it.
   update auth.users
   set encrypted_password = extensions.crypt('<temporary password>', extensions.gen_salt('bf'))
   where email = 'freund@example.com';
   ```
   Erwartet: **1 row affected**.
2. Dem Freund das vorläufige Passwort sagen (nicht per Gruppen-Chat). Er loggt sich ein und ändert es unter **Me → Profile → New password**.
3. Hinweis: Das ist ein bekannter, aber inoffizieller Weg (Supabase speichert bcrypt-Hashes). Sobald ein Mailserver eingerichtet ist (§19 F2), ersetzt ihn der normale Reset-Link.

### 16.9 Projekt pausiert (Free-Plan)
Nach 7 Tagen ohne Nutzung pausiert Supabase das Projekt; MOVA zeigt dann "Can't reach MOVA's server". Lösung: supabase.com → Projekt **mova** → **Restore project** (dauert ein paar Minuten).

---

## 17. Acceptance criteria

**Server-side gate (the "done when"):**
1. [ ] `signUp` without `invite_code` → rejected; no row in `auth.users`, `profiles` or a changed `invites` row.
2. [ ] `signUp` with an unknown / used / expired / revoked code → rejected with the matching message (§8.2).
3. [ ] Two sign-ups with the same valid code: only the first succeeds (test sequentially; for the race, at minimum review the single-statement update in §5.2).
4. [ ] Hook messages reach the client: an expired code shows "This invite has expired…", not the generic text. If the platform turns it into a 500, the generic text appears and the user still cannot sign up (note the result in the review).
5. [ ] A valid sign-up creates exactly one `profiles` row (username, display name, role `member`) and sets `used_by` + `used_at` on the invite.
6. [ ] Dashboard "Add user" without an invite fails.

**RLS (run Appendix A, plus app checks):**
7. [ ] `anon` cannot select `profiles` or `invites`; `check_signup` works for `anon`.
8. [ ] A member reads all profiles, updates only their own `display_name`, and gets an error for `role`, `username` or another user's row.
9. [ ] A member gets 0 invites and cannot insert or update invites.
10. [ ] An admin can create (note only), list and revoke unused invites; cannot revoke used ones, un-revoke, change `used_by`, `expires_at` or `code`, or delete.
11. [ ] `is_admin`, `invite_status`, `normalize_invite_code`, `before_user_created`, `handle_new_user` cannot be called by `anon` / `authenticated` via `/rest/v1/rpc/…` (except `is_admin` for `authenticated`).
12. [ ] No `service_role` / secret key anywhere in the repo or the bundle (search the build output for `service_role` and `sb_secret_`).

**App:**
13. [ ] Signed out: every `/:tab/*` URL redirects to `/login?next=…`; after login the user lands on `next`; `next=//x` lands on `/today`.
14. [ ] Signed in: `/login` redirects to `/today`; `/signup?invite=…` shows "already signed in".
15. [ ] Sign-up flow §3.1 works end to end incl. the live Blobatar, username suggestion, taken-username error, BACK, browser back from step 2, and Welcome → `/today`.
16. [ ] Me header shows the real avatar, display name and @username; Profile changes the display name (Me header updates without reload), changes the password (new password works on the next login), logs out to `/login`.
17. [ ] Invites row and sheet only for the admin; `/me/invites` as a member redirects to `/me`.
18. [ ] Create → card appears on top with code and expiry; Share opens the iOS share sheet with the link; Copy link → COPIED; Revoke needs two taps and moves the card to History; a revoked or used code is rejected at sign-up.
19. [ ] A reload on any signed-in route shows no login flash and no "YOU" placeholder (cached profile).
20. [ ] A user deleted in the dashboard is sent to `/login` with "You were logged out." on the next refresh/app start.
21. [ ] All animations follow §11, including the reduced-motion column; no animation runs under the splash (A1 waits for `whenSplashLeaving`).
22. [ ] Only tokens are used (no color, duration or easing literals outside `tokens.css` / `motion.ts`); one primary button per view.
23. [ ] `.env.example`, `LINKS.md`, `docs/decisions.md` are updated (§15).

---

## 18. Verification checklist

**Desktop (staging or localhost):**
- [ ] Network tab: `signUp` with a wrong code returns 4xx with `invite_unknown`; no profile created (SQL check).
- [ ] Keyboard only: Tab through Login and both sign-up steps; Enter submits; the focus ring shows in text fields; focus lands on the headline after a step change.
- [ ] VoiceOver (macOS) or the iOS screen reader: headlines are announced after state changes; errors are read; the code is spelled out.
- [ ] Devtools "Reduce motion" emulation: A1–A9 follow the reduced column (no shake, no Flip, no blur, no slide).
- [ ] Animations panel at 25 %: A2 out/in do not overlap; A7 Flip has no jump; A8 label width does not change.
- [ ] Wide tiers (≥ 768, ≥ 1280): auth pages are a centered 480 px column; Profile/Invites open as side sheets.

**iPhone (Safari, staging):**
- [ ] Open the invite link from Messages: the splash dissolves into "invited you" without a white flash.
- [ ] Step 1: typing a username changes the blob smoothly; no zoom when focusing any field (17 px).
- [ ] Step 2: Safari offers **"Use Strong Password"**; after CREATE ACCOUNT, iOS offers to save the password in the Keychain.
- [ ] The keyboard never covers CREATE ACCOUNT / LOG IN (scroll the field into view if needed).
- [ ] Edge swipe back on step 2 returns to step 1 (no double animation).
- [ ] Log out → Log in: Face ID autofill fills email + password; LOG IN works.
- [ ] Invites: SHARE opens the iOS share sheet; sending via Messages produces a working link; COPY LINK puts the link in the clipboard (paste in Notes).
- [ ] REVOKE two-tap works with sweaty-thumb speed; the second tap within 3 s revokes.
- [ ] Profile sheet: the animated blob runs; with "Reduce Motion" on (Settings → Accessibility → Motion) it is static.
- [ ] Reload on Today while signed in: no login screen flash.
- [ ] Airplane mode, then open MOVA: the shell shows (cached profile), no logout.
- [ ] Open an invite link in the WhatsApp in-app browser: sign-up works (then delete the test user, §16.7).

---

## 19. Offene Fragen

**F1 – Login-Methode.** E-Mail + Passwort (ohne Bestätigungsmail), E-Mail-Code (OTP) oder Magic Link?
→ **Empfehlung: E-Mail + Passwort, "Confirm email" aus.** Funktioniert ohne eigenen Mailserver, Safari schlägt ein starkes Passwort vor und füllt es per Face ID aus, und es funktioniert später auch in der Home-Bildschirm-App. Magic Links landen auf dem iPhone in Safari statt in der Home-Bildschirm-App. OTP braucht einen Mailserver.

**F2 – Passwort vergessen.** Jetzt schon einen eigenen Mailserver (z. B. Resend oder Brevo, kostenlos) für einen "Passwort vergessen"-Link einrichten, oder vorerst über dich (SQL, §16.8)?
→ **Empfehlung: vorerst über dich.** Bei einer Handvoll Freunden passiert das selten. Mailserver plus Domain-Einrichtung kostet ca. 30 Minuten und lohnt sich, wenn MOVA eine eigene Domain bekommt (PLAN §16 "Domain later").

**F3 – Ablauf von Einladungen.** Wie lange ist ein Link gültig: 7 Tage, 14 Tage, 30 Tage oder unbegrenzt?
→ **Empfehlung: 14 Tage**, fest (keine Auswahl im Admin-Bereich). Lang genug für Freunde, die nicht sofort reagieren. Ein vergessener Link wird nicht ewig gültig. Abgelaufen? Einfach einen neuen erstellen.

**F4 – Benutzername änderbar?** Der Benutzername erzeugt den Blobatar.
→ **Empfehlung: Benutzername bleibt fest, der Anzeigename ist jederzeit änderbar.** So bleibt jeder Avatar für immer gleich und die Crew erkennt sich wieder. Wenn sich jemand wirklich vertippt hat, änderst du es per SQL.

**F5 – Was sieht die Crew von anderen Profilen?**
→ **Empfehlung: Anzeigename, @Benutzername und Avatar von allen eingeloggten Mitgliedern, die E-Mail nie.** Was vom Training sichtbar ist, entscheiden wir in Phase 6 (`show_on_dashboard`).

**F6 – Logout: nur dieses Gerät oder überall?**
→ **Empfehlung: nur dieses Gerät.** Ein Logout am Laptop soll dich nicht auf dem iPhone abmelden.

**F7 – Eine Datenbank für Staging und Produktion?** Free-Plan erlaubt 2 Projekte. Ein zweites Projekt nur für Staging wäre sauberer, bedeutet aber doppelte Einrichtung und doppelte Migrationen.
→ **Empfehlung: vorerst eine gemeinsame Datenbank.** Test-Konten nach dem Testen löschen (§16.7). Wir trennen erst, wenn echte Trainingsdaten von Freunden drin sind und Tests sie gefährden könnten (frühestens Phase 4).

**F8 – Registrierung in 2 Schritten?** Schritt 1 "Wer bist du?" (Name, Benutzername, Live-Avatar), Schritt 2 "Konto" (E-Mail, Passwort), oder alles auf einer Seite?
→ **Empfehlung: 2 Schritte.** Der Avatar-Moment bekommt Platz, jedes Formular passt ohne Scrollen über die Tastatur, und Safaris Schlüsselbund ordnet E-Mail + Passwort sicher zu.

**F9 – Einlader anzeigen?** Soll auf der Einladungsseite "**Vassja** invited you." stehen (dein Anzeigename ist dann für jeden mit dem Code sichtbar)?
→ **Empfehlung: ja.** Es macht klar, dass der Link echt ist, und nur Leute mit einem gültigen Code sehen den Namen.

---

## Appendix A – RLS smoke test (`supabase/snippets/rls_smoke_test.sql`)

For the coder/reviewer, run in the SQL Editor after the bootstrap (a member test account is needed too). Replace the UUIDs (`select id, username, role from public.profiles;`). Every block is a transaction that is rolled back, so nothing changes. **An error aborts the rest of its block**, so each check that expects an error has its own block: run the blocks one at a time (select the block, then **Run selected**).

```sql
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
```
