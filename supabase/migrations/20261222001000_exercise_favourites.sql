-- Spec 13: exercise favourites. Private, owner-only. Run after 0900.
-- Purely additive: no existing object changes, so the released 1.3.0 client is unaffected.

create table if not exists public.exercise_favourites (
  user_id uuid not null default auth.uid()
    references public.profiles (id) on delete cascade,
  exercise_id uuid not null
    references public.exercises (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, exercise_id)
);

alter table public.exercise_favourites enable row level security;

-- Privileges: own rows only; user_id comes from the default and is not insertable; no update.
revoke all on public.exercise_favourites from anon, authenticated;
grant select, delete on public.exercise_favourites to authenticated;
grant insert (exercise_id) on public.exercise_favourites to authenticated;

drop policy if exists "own favourites readable" on public.exercise_favourites;
create policy "own favourites readable" on public.exercise_favourites
  for select to authenticated using (user_id = (select auth.uid()));

-- Only global or own exercises (the subquery runs with the caller's RLS on exercises,
-- which already hides other members' custom exercises; same pattern as routine_exercises)
drop policy if exists "own favourites insertable" on public.exercise_favourites;
create policy "own favourites insertable" on public.exercise_favourites
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.exercises e
                where e.id = exercise_id
                  and (e.user_id is null or e.user_id = (select auth.uid())))
  );

drop policy if exists "own favourites deletable" on public.exercise_favourites;
create policy "own favourites deletable" on public.exercise_favourites
  for delete to authenticated using (user_id = (select auth.uid()));

-- Sets one favourite on or off. Idempotent, so the client's offline queue can retry it.
-- security invoker: runs with the caller's privileges and RLS.
create or replace function public.set_exercise_favourite(p_exercise_id uuid, p_favourite boolean)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if p_exercise_id is null or p_favourite is null then
    raise exception 'invalid_favourite' using errcode = '22023';
  end if;
  if p_favourite then
    insert into public.exercise_favourites (exercise_id) values (p_exercise_id)
    on conflict (user_id, exercise_id) do nothing;
  else
    delete from public.exercise_favourites
    where user_id = (select auth.uid()) and exercise_id = p_exercise_id;
  end if;
end;
$$;

revoke all on function public.set_exercise_favourite(uuid, boolean) from public, anon;
grant execute on function public.set_exercise_favourite(uuid, boolean) to authenticated;
