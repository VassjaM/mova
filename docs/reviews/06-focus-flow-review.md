# Review – Spec 06 Focus Flow (`feature/focus-flow`)

> Reviewer: advisor · Date: 2026-12-18 · Against: `docs/specs/06-focus-flow.md` (approved v3), CLAUDE.md, `.claude/skills/emil-design-eng`
> Scope: `eebd005..HEAD` (6 commits). I read the files directly, with priority on `supabase/migrations/20261217000400_focus_flow.sql`, then the data path (`draft.ts`, `outbox.ts`, `localData.ts`, `week.ts`, `summary.ts`, `useWeekLock.ts`, `SummaryPage.tsx`, `WorkoutPage.tsx`, `FocusScreen.tsx`, `TodayPanel.tsx`, `AuthProvider.tsx`, `ProfileSheet.tsx`, `bodyWeight.ts`), then the motion code (`ExerciseTrack.tsx`, `OverviewSheet.tsx`, `RestTimer.tsx`, `SetChip.tsx`, `Stepper.tsx`, `index.css`, `motion.ts`). I had no shell, so I ran no diff, lint, build, SQL or browser. I did not check the commit bodies for Co-Authored-By. The SQL was checked by reading against PostgreSQL semantics only.

**Verdict: CHANGES REQUIRED. One small fix to the migration is needed before it is run.** The migration is otherwise clean:
- It is identical to spec §7.2–§8, valid, correctly ordered and idempotent.
- The privileges are deny-by-default.
- `save_workout` is the only write path: it is `security definer` with `search_path = ''`, takes `user_id` only from `auth.uid()`, and the trigger checks that the exercise is global or the caller's own.
- The week lock and the upload window match the client's `week.ts` exactly.
- The volume formula in `summary.ts` and in `workout_summaries` is the same.

The one migration problem (**M1**) is a foreign-key ordering issue. It is in the spec itself (my mistake, §7.2 and §13), and the coder copied it faithfully. It does not affect saving workouts. It can break **deleting a user**. It must be fixed before the first run, because afterwards it needs an `alter table` on the shared production database.

The client is in good shape. There are no must-fix data-loss bugs. The should-fix items harden SAVE against a full or blocked storage and close small gaps in the week lock and accessibility.

---

## 1. Findings by severity

### Must-fix

**M1 – Deleting a user can fail: the `NO ACTION` check on `workout_sets.exercise_id` can run before the cascade has removed the sets.** `supabase/migrations/20261217000400_focus_flow.sql:75-77` (and spec §7.2, §13 row "User deleted")

Setup: a member has a custom exercise and a saved workout that uses it. The member is deleted (dashboard, or `auth.users` → `profiles` cascade). Two cascade paths start at `profiles`:
1. `profiles → exercises` (custom exercises, `on delete cascade`);
2. `profiles → workouts → workout_sets` (`on delete cascade` twice).

The FK `workout_sets.exercise_id → exercises` is `NO ACTION`. Its comment (and the spec) says "checked only at the statement's end". That is only partly true. PostgreSQL runs cascades as RI triggers. The triggers queued during one statement run in queue order, and the RI triggers on `profiles` fire in name order (`RI_ConstraintTrigger_a_<oid>`), which here is creation order. `exercises` is created before `workouts`, so the steps run like this:
1. The exercise cascade runs first. It queues the `NO ACTION` check for each deleted custom exercise.
2. The workouts cascade then queues the delete of the sets.
3. The `NO ACTION` check runs **before** that queued delete. It still finds sets that reference the exercise.
4. Result: `update or delete on table "exercises" violates foreign key constraint … on table "workout_sets"`. The whole user deletion is refused.

This kind of failure with several cascade paths is a known PostgreSQL behaviour (pgsql-bugs "ON DELETE CASCADE with multiple paths", bug #18064). Supabase's cascade docs recommend a **deferred** constraint for this case. I could not run it, so treat the exact order as "very likely". The fix is harmless either way.

*Fix (one line, before the first run):*
```sql
exercise_id uuid not null
  references public.exercises (id) deferrable initially deferred,
```
1. Update the comment above it. Suggested wording: "Deferred to commit: when a user is deleted, the exercise cascade and the workouts→sets cascade run in trigger order, and only a check at commit sees both finished. It still blocks deleting an exercise that sets use." Keep `no action` (do not use `cascade`): deleting a used global exercise by hand in the SQL Editor must still fail.
2. Add a smoke-test block to Appendix A. It needs a throwaway member with one custom exercise used in one saved workout:
   ```sql
   -- U1 postgres: expect "DELETE 1" and no error (deferred FK checked at SET CONSTRAINTS)
   begin;
   delete from public.profiles where id = '<THROWAWAY_UUID>';
   set constraints all immediate;
   rollback;
   ```
3. *Spec note for the main session:* in §7.2, change the comment above `exercise_id`. In §13, change the row "User deleted in the dashboard" to "… (`exercise_id` FK is deferred to commit, §7.2)". I did not edit the spec.

### Should-fix

**S1 – SAVE trusts storage and the network call too much.** `src/features/workouts/outbox.ts:104-109, 182-200, 227-230`, `SummaryPage.tsx:166-179`
1. `commit()` writes through `writeJson`, which swallows errors. If the outbox write fails (storage full or blocked, §13 last row), `save()` still runs `clearDraft()`. The workout then lives only in memory: a reload while it is `pending` loses it. That breaks the order "queue first, then delete the draft" (§10.3).
2. `sendOne` has no `try/catch`. Any exception stops the flow:
   - `AbortSignal.timeout` is missing before Safari 16;
   - a fetch polyfill can throw;
   - so can an unexpected supabase-js error.
   The exception rejects `saveToOutbox`, `await sending` throws, and the summary keeps spinning (`saving` stays true). `flushOutbox` breaks on the same item every time.

*Fix:*
1. Make `commit()` return whether the write succeeded (use `localStorage.setItem` in a `try` directly). In `save()`, call `clearDraft()` only when `enqueue` succeeded. Otherwise keep the draft and show `"Can't save on this phone. Stay online and try again."` while still sending.
2. Wrap the body of `sendOne` in `try { … } catch (e) { console.error(e); return 'pending' }`.

**S2 – Reorder by drag may keep stale Draggables after the first reorder.** `src/features/workouts/OverviewSheet.tsx:70-130`
The `useGSAP` that creates one `Draggable` per row depends on the exercise order. It runs with the default `revertOnUpdate: false`. After a drop changes the order, it runs again and creates new Draggables on the same rows, but the old instances are never reverted. If GSAP keeps both, each instance has its own closure over the old `from` index and `slots`. A second drag then moves the wrong row, or fires two `moveExercise` calls. `Flip.from` is in a separate hook, so this is independent of F16.

*Fix:* add `revertOnUpdate: true` to that hook. Each run then kills the previous Draggables. Check on the iPhone: drag row 3 to 1, then drag the new row 2 to 3.

**S3 – Rest ±15 changes the exercise on screen, not the one that rests.** `src/features/workouts/FocusScreen.tsx:186, 231-243`, `draft.ts:47`, `RestTimer.tsx:10-14`
This is the coder's deviation. Spec §4.4.5 says that ±15 changes "`restSec` of that exercise", meaning the one whose set started the rest. After a switch (rest keeps running, §4.4.5), the wrong exercise learns the new rest time and stores it in `mova.restSec`.

*Fix:* store the owner in the rest as `rest: { endsAt, totalSec, exerciseId? }`. Set `exerciseId` in `onLog`. In `adjustRest`, look up that exercise by id (fall back to the current one when the field is missing). The field is optional, so `v` stays 1 and old drafts still load.

**S4 – A too-late draft still offers "REVIEW AND SAVE".** `src/features/today/TodayPanel.tsx:148-158`
This is the coder's deviation. The card text says "You can only discard it", but the one primary button promises SAVE. Also, the card title falls back to `'Workout'` instead of the auto title that §4.1 asks for.

*Fix:*
1. Label the button **REVIEW** when `lock === 'tooLate'`.
2. For the title, use `draft.title.trim() || autoTitle(...)`, exactly as `SummaryPage` does (lines 150-152). Extract a `draftTitle(draft, groups)` helper so the two cannot drift apart.

**S5 – The week-lock switch is not announced.** `src/features/workouts/WorkoutPage.tsx:89`, `FocusScreen.tsx:173-175`, `SummaryPage.tsx:256-260`
§4.4.6 and §12 require an assertive announcement: "Week 51 is closed. You can save what you logged or discard it." Today both redirects are silent. The closed-mode `<p>` on the summary is plain text, so VoiceOver users land on a new screen without hearing why.

*Fix:*
1. Navigate with `state: { inApp: true, lockSwitch: true }`.
2. In `SummaryPage`, when `lockSwitch` is set, render the closed notice with `role="alert"` once, and move focus to the `h1` (`preventScroll`).

**S6 – Edits can land after the boundary.** `src/features/workouts/FocusScreen.tsx:193-209`
`onLog` checks `closedNow()`, but `saveEdit` and `removeSet` do not. With the 30 s poll, SAVE CHANGES or DELETE at Monday 00:00:10 still changes a closed week. §0 Q8 says "no … editing". The server accepts it, because `logged_at` is kept.

*Fix:* start both handlers with the same `if (closedNow()) { navigate('/workout/summary', { replace: true, state: { inApp: true, lockSwitch: true } }); return }`.

### Nice-to-have

- **N1 – One swipe recognizer.** (**Done in 1.8.0, spec 19.**) The pager still has its own copy of the state machine that now lives in `useHorizontalSwipe.ts`. Move the pager onto the hook the next time you touch `Pager.tsx` (phase 8 at the latest). Until then, add a one-line comment in `Pager.tsx` that points to the hook, so constant changes reach both.
- **N2 – Another user's draft is overwritten on START.** `StartSheet.tsx:29` → `draft.ts:198`. After an involuntary sign-out, user A's draft stays on the device (§10.4). If user B logs in there and taps START, `saveDraft` replaces it without a trace. Before writing, move a foreign draft to `mova.workoutDraft.broken` (or a per-user key), following the "never silently delete user data" rule of §10.1.
- **N3 – Flush after a successful save.** `outbox.ts:187-191`. §10.3 step 4 lists "after any successful save" as a flush trigger. Call `void flushOutbox(item.userId)` after `savedListeners`, so older pending items follow at once.
- **N4 – Check the status before the error code.** `outbox.ts:195`:
  - A 401 that carries `42501` (request sent with the anon key while the session refreshes) is classified as rejected today. Make `status === 401` always `pending`.
  - Treat `PGRST202` (function not found, the migration was not run yet) as `pending` too, so a deploy before the migration does not turn every save into a "couldn't be saved" card.
- **N5 – Client cap of 300 sets.** `draft.ts:14-15`. 30 exercises × 50 sets passes the client limits, but the server raises `too_many_sets` above 300 total. Disable the hold button at 300 sets in total ("300 sets max"), like the per-exercise cap.
- **N6 – Detail sheet with a malformed id.** `WorkoutDetailSheet.tsx:97-105`. `/today/workout/abc` returns `22P02` and shows "Couldn't load" instead of "doesn't exist anymore" (§3.1). Check the UUID format first; when it fails, set `missing`.
- **N7 – Caches after delete.** `WorkoutDetailSheet.tsx:114-124`. After deleting the most recent workout, `mova.lastWorkout` (REPEAT LAST) and `mova.lastSets` (LAST TIME) still point at it. Remove the two keys, or refetch `last_sets` in the background when online.
- **N8 – F18 replays when the volume changes.** `SummaryPage.tsx:41-74`. The tile hook depends on `[value, animate]`. When the background body-weight refresh changes the volume (§10.6), the tile fades out and counts up from 0 again. §10.6 asks for a plain value swap. Play the entrance only once (`const played = useRef(false)`); later changes set `textContent` directly.
- **N9 – Its own token for the stat travel.** `SummaryPage.tsx:51` uses `sequence.focus.rowY` (documented as F16). Add `statY: 8 // F18` to `sequence.focus` so retuning one does not move the other.
- **N10 – Seed comment.** Migration line 464 (and spec §14) says that putting the seed last means a seed typo never blocks the schema. The Supabase SQL Editor sends the whole script as one implicit transaction, so any error rolls back everything. This is harmless, because the file is idempotent and is simply run again after a fix, but the comment should say that.
- **N11 – Today across midnight.** `TodayPanel.tsx:109-111`. `today` is computed from `new Date()` during render, so the lint flags purity, and without a draft the screen never re-renders at midnight. A small `useToday()` hook would fix both: re-render on `visibilitychange` and with a timeout to the next local midnight. It can share code with `useWeekLock`.
- **N12 – RESUME line with no exercises.** `TodayPanel.tsx:126` shows "No exercises yet · 1 of 0 · 0 sets". Drop the "n of m" part when `exercises.length === 0`.
- **N13 – RestTimer reset by key.** `RestTimer.tsx:59, 97-98`. Render `<RestRow key={shown.endsAt} …/>` instead of calling `setOver(false)` and `setAnnounce('')` in the effect. A new rest then remounts the row, and the set-state-in-effect warning goes away.

### Security / RLS (highest priority): checked, one finding (M1, integrity, not access)

| Check | Result |
|---|---|
| Migration vs spec §7.2, §7.3, §7.4, §8 | Identical, statement for statement. Order: tables → RLS on → trigger → RPCs → revoke/grant/policies → seed ✅ |
| SQL validity | `nulls not distinct` needs **PostgreSQL 15+** (run `select version();` first; Supabase projects are 15 or 17). The generated `week_start` uses only immutable expressions. The bare `null` in `insert … select` is resolved to the target type. `group by w.id` with `w.*` columns and `w.body_weight_kg` inside `sum()` is legal (PK functional dependency). Return types of both SQL functions match their `returns table` ✅ |
| Idempotency | `if not exists`, `create or replace`, `drop … if exists`, `on conflict` everywhere. A second run gives the same state. The seed never updates `kind` and only switches `allows_added_weight` on ✅ |
| Seed | 11 groups. 50 exercises: chest 8, back 8, shoulders 5, biceps 3, triceps 3, forearms 2, core 6, legs 9, glutes 2, calves 2, full body 2. By kind: 36 weighted, 10 bodyweight, 4 timed. `allows_added_weight` only on push-up, dip, pull-up, chin-up. All slugs and names pass their checks, and names are unique ✅ |
| Existing tables (0100–0300) | Not altered. New FKs reference `profiles(id)` with `on delete cascade`, so deleting a profile now also removes workouts, sets, custom exercises and `profiles_private` (that is where M1 applies). No grant or policy on `profiles` / `invites` changes ✅ |
| `profiles_private` | `revoke all`, then `select` plus `insert`/`update (body_weight_kg)` only. Owner-only policies for select, insert and update; no delete. The default fills `user_id`, which is not grantable. The upsert `on conflict (user_id)` works: it needs insert and update on `body_weight_kg` and select for the conflict target, and all three are there. No admin exception ✅ |
| Direct writes to workouts and sets | No insert or update grant on either. `workouts`: select and delete own rows. `workout_sets`: select own rows. The cascade on delete runs as the table owner ✅ |
| `save_workout` | `security definer`, `set search_path = ''`, every name schema-qualified (`pg_catalog` is implicit). `v_uid` comes from `auth.uid()`, and null raises an error. Every row gets `v_uid`. An existing id that belongs to someone else → `workout_id_conflict`. A retry of one's own saved id returns early, before the lock (idempotent), and a concurrent duplicate falls back through `on conflict do nothing` + `found`. Order of checks: zone valid → `date_in_future` → `week_locked` (≥ week start + 14 local) → `invalid_times` → insert → sets → `empty_workout` / `too_many_sets` → `set_outside_week` / `logged_in_future`. Any raise rolls back the single statement ✅ |
| Trigger `workout_set_matches_kind` | Invoker. Inside the definer RPC it runs as the owner, so it reads `exercises` without RLS and checks `user_id is null or = new.user_id` explicitly. Column rules match §4.4.2. `added_weight_kg` 0 is impossible (check ≥ 0.25), and the client sends null for 0 ✅ |
| Read RPCs | `last_sets` and `workout_summaries` are invoker, filter `auth.uid()` and are also covered by RLS. `p_weeks` is clamped to 1–12 ✅ |
| Function exposure | All three RPCs revoked from `public, anon` and granted to `authenticated`. The trigger function is revoked from everyone ✅ |
| Client ↔ DB week lock | `week.ts lockState` (`< +7` open, `< +14` closed, else too late, in the draft's zone) = SQL (`>= week_start + 14` locked, sets inside `[week_start, +7)` local). The hold checks synchronously (S6 adds the same check to edits) ✅ |
| Volume formula | `setVolume`: weight → `weight × reps`; else reps → `(bodyWeight ?? 0 + added ?? 0) × reps`; else 0. SQL `case` has the same three branches with `coalesce(…, 0)`. Snapshot used for saved workouts (detail sheet, outbox meta, `workout_summaries`) and the live value for the overview and summary, as §9.4 says ✅ |
| Keys | No secret key in `src/`. Acceptance #8 must still be checked on the build output |

---

## 2. Spec conformance (§17)

| # | Status | Notes |
|---|---|---|
| 1 Migration runs twice, seed counts | ⚠️ | Correct and idempotent, but needs the M1 fix first |
| 2–5 Save, atomic, idempotent, DB lock | ✅ | Verified by reading. Live: Appendix A + §18 console checks |
| 6 Appendix A | ✅ | Appended to `rls_smoke_test.sql` (Phase 4 section incl. `profiles_private` B1–B7). Add U1 from M1 |
| 7 kg only | ✅ | No other unit anywhere. Payload weights on the 0.25 grid (`gridWeight`) |
| 8a Body weight volume | ✅ | One formula, snapshot written when the summary mounts, sent in the payload. N8 is cosmetic |
| 9 Start sheet | ✅ | Not tested live. The selection badge transition is opacity + scale, and the reduced-motion safety net in `index.css:110` strips the scale |
| 10–13 Focus screen, values, steppers | ✅ | Needs a device check (375 × 667) |
| 14 Times setting | ⚠️ | Clock, rest, GO, DURATION present. S3 (±15 on the wrong exercise) |
| 15 Set chips edit | ⚠️ | S6 (lock check) |
| 16 Swipe | ✅ | `useHorizontalSwipe`: edge zone, primary pointer only, no mouse, click suppression. Settle velocity hand-off, rubber band, ResizeObserver snap |
| 17 Strip and overview | ⚠️ | S2 (stale Draggables) |
| 18 Summary | ✅ | Count-up ends on `final`, `aria-label` holds the final value, chalk deltas, no gold |
| 19 SAVE online/offline, NOT UPLOADED, auto flush | ⚠️ | Works. S1 (storage or exception edge), N3 |
| 20 Reload loses nothing | ✅ | Synchronous draft writes; the number drag writes on release; the pending values persist |
| 21 Resume, `/today/start` redirect | ✅ | |
| 22 Client week lock | ⚠️ | Correct state machine and hold guard. S4, S5, S6 |
| 23 Today | ✅ | Weeks, counts incl. queued items, SHOW MORE, cache, states. Placeholders removed |
| 24 Detail and delete | ⚠️ | Two-tap delete works in any week. F21 not built (accepted deviation). N6, N7 |
| 25 Profile | ✅ | Parse, 30–300, clear, SAVE → SAVED, live toggles. Logout asks when a draft or outbox item exists and clears everything. Involuntary sign-out keeps the draft and outbox and clears the caches incl. `mova.bodyWeight` |
| 26 Animations | ⚠️ | See §4. Deviations accepted. N8 |
| 27 Tokens only | ✅ | No color, duration or easing literal outside `tokens.css` / `motion.ts` in the new code. The one Tailwind transition uses `duration-(--dur-fast) ease-snappy` |
| 28 Accessibility | ⚠️ | S5. Everything else in §12 that I checked is present (exercise announcements, focus rescue from inert slides, chip labels, timer `role`, rest live region) |
| 29 Pure modules | ✅ | `week.ts`, `summary.ts`, `draft.ts` (pure part) are side-effect free. Checked by hand in `/dev/ui` |
| 30 LINKS.md, decisions.md | ✅ | |

---

## 3. Coder's deviations – decisions

| # | Deviation | Decision |
|---|---|---|
| 1 | Pager not refactored onto `useHorizontalSwipe` | **Accept for phase 4.** Leaving a stable, reviewed Pager untouched is the lowest-risk reading of "no behaviour change for the pager". N1 tracks the merge |
| 2 | `WorkoutPage` has its own small sheet host | **Accept.** §3.2 made the shape the coder's choice. The behaviour matches: push with `state.sheet`, one-level swap by replace, close = back or replace, pop variants via `lastPopVisual`, exit kept mounted |
| 3 | Week-lock recheck every 30 s + `visibilitychange` instead of a midnight timeout | **Accept.** It is simpler and cannot drift after the phone sleeps. The hold path checks synchronously, so no set slips through. S6 adds the same check to edits |
| 4 | F20/F21 Flip on Today not built; several animation simplifications | **Accept for phase 4.** The F20 card entrance exists (`EnterOnce`, reduced fallback ✅). The F22 roll exists. Log "F20 Flip, F21 leave + Flip, F18 row/title/note fade" in `docs/NEXT.md` as phase 8 polish. Acceptance #24 "(F21)" stays open until then |
| 5 | `OutboxItem.meta` without the date | **Accept.** Better than the spec: the date is composed at render, so "Today" never goes stale. Update the comment in spec §10.2 |
| 6 | Rest ±15 applies to the exercise on screen | **Should-fix (S3).** Small, backwards compatible |
| 7 | A too-late draft still shows REVIEW AND SAVE on Today | **Should-fix (S4).** The label contradicts the card text |
| 8 | `TextField` `leading` slot | **Accept.** §4.3 needs a leading search icon. Show the slot in `/dev/ui` |
| 9a | oxlint `react(purity)` in `TodayPanel.tsx` | **Accept now.** N11 removes it and also fixes midnight |
| 9b | oxlint `react(refs)` in `FocusScreen.tsx` | **Accept, with a comment.** The ref merges auto-repeat patches synchronously; the state only triggers renders. Explain this in one line at `liveRef` (line 101 already starts to) |
| 9c | oxlint set-state-in-effect in `RestTimer.tsx` | **Accept.** N13 removes it with a `key` |

---

## 4. Animation review

| Before | After | Why |
|---|---|---|
| Stat tile hook re-runs on every `value` change (`SummaryPage.tsx:73`) | Play F18 once; later changes swap the text | A body-weight refresh must not replay the reward (§10.6) (N8) |
| F18 travel reuses `sequence.focus.rowY` (`SummaryPage.tsx:51`) | Own `statY` in `sequence.focus` | One token per role, so tuning F16 never moves F18 (N9) |
| Draggables created again without revert (`OverviewSheet.tsx:129`) | `revertOnUpdate: true` | Old closures with a stale `from` index must not survive a reorder (S2) |
| Silent route replace on week close (`WorkoutPage.tsx:89`) | Keep it unanimated, add an assertive announcement | The lock is not a reward (no motion), but it must be heard (S5) |

What is good:
- F1 waits for `whenSplashLeaving()`, uses non-uniform delays and has an opacity-only reduced path with `clearProps`.
- F3 hands off velocity through `settleDuration` on `drawer`, and F4 uses the same curve. Swipe and button switches therefore feel related, as the quality gate asks. The reduced F3 is `fast` from the release point, and the reduced F4 is an opacity fade of the track.
- F5 (keys, overview jump) is instant via `instantRef`.
- F10 scales from `left center`, from 0.9 (never from 0), and is opacity only under reduced motion.
- F11 enters `base` and leaves `fast`: the exit is faster than the entrance.
- F12 writes `scaleX` straight to the element on every frame, with no React state. The rest digits tick without a roll, and the clock is not animated.
- F15/F16 use `soft` for on-screen moves. Under reduced motion there is no scale and the rows jump.
- F18 counts up with `Math.round` and ends on the exact `final`, and closed mode always takes the reduced variant.
- The global reduced-motion net in `index.css:110` covers every CSS transition (selection badge, Switch thumb, pressable).
- Everything comes from `motion.ts` / `tokens.css`.

---

## 5. Before running the migration (for the user)

1. Wait until the coder has pushed the M1 fix: one line in the migration, plus the comment.
2. In the SQL Editor, run `select version();` first. It must say PostgreSQL 15 or higher.
3. Then follow spec §16.1–16.4 as written.

## 6. Only verifiable live (Supabase + iPhone)

- Run the migration twice. The second run also says "Success" (acceptance #1).
- Appendix A with U1 (M1): deleting a throwaway member who has a custom exercise in a saved workout succeeds.
- Reorder by drag twice in a row in the overview (S2).
- Times on: start a rest on exercise 1, switch to exercise 2, then tap +15. Exercise 1's next rest is 105 s, and exercise 2's is unchanged (S3).
- `/dev/ui` week simulator: a too-late draft shows REVIEW, the closed switch is announced by VoiceOver, and SAVE CHANGES after the boundary goes to the closed summary (S4, S5, S6).
- Airplane mode at SAVE, reload, back online: the workout uploads once (acceptance #19, #20).
