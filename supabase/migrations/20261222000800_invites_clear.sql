-- Side fix (spec 09 §22): the admin can remove FINISHED invites (used by a deleted account, revoked,
-- expired). Run after 0700 (or on its own). No table or column change; idempotent.
--
-- A cleared code returns 'unknown' from invite_status and is rejected at sign-up (invite_unknown),
-- so it can never be redeemed. Open invites and invites of existing members stay undeletable.

grant delete on public.invites to authenticated;

drop policy if exists "admin deletes finished invites" on public.invites;
create policy "admin deletes finished invites" on public.invites
  for delete to authenticated
  using (
    (select public.is_admin())
    and used_by is null  -- never the record of an existing member
    and (
      revoked_at is not null
      or used_at is not null
      or (expires_at is not null and expires_at <= now())
    )
  );
