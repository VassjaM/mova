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
