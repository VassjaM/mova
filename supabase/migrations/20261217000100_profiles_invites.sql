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
  expires_at timestamptz default (now() + interval '14 days'),  -- spec 05 §19 F3
  used_by uuid references public.profiles (id) on delete set null,
  used_at timestamptz,                                  -- the "consumed" marker (see spec 05 §5 intro)
  revoked_at timestamptz,
  note text check (note is null or char_length(note) <= 40)
);

alter table public.profiles enable row level security;
alter table public.invites enable row level security;
