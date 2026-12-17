-- Phase 3: helpers, sign-up check RPC, the new-user trigger and RLS (spec 05 §5.2, §6, §7). Run second.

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

-- ---------------------------------------------------------------------------
-- RLS and table privileges (spec 05 §6): deny by default.
-- Supabase grants `all` on new public tables to anon and authenticated, so revoke first and
-- grant back only what is listed. Both layers (privileges and policies) must allow an action.
-- ---------------------------------------------------------------------------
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
