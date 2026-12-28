# Spec 17 – Review fixes (1.6.1)

> Status: **Approved by the user (2026-12-23): Q1, Q2 and Q3 as recommended.**
> Author: advisor · Date: 2026-12-23 · Branch (after approval): `feature/review-fixes` (from `staging`) · Release: **PATCH 1.6.1**
> Sources: `CLAUDE.md` · `docs/NEXT.md` · reviews 05 (N8, N9), 07 (N3, N8, N10), 08 (N2, N3, N6, N8, N10), 10 (N2, N6) · specs 05 §11, 07 §9.3, 08 §4.0/§4.1.1/§4.3, 10 §7.2, 15 §12.2 · code on `staging` at `e75a8aa` (v1.6.0 + docs).
> Scope: the nice-to-haves the user picked on 2026-12-23. All other review nice-to-haves are dropped.

## 0. Open questions for the user

| # | Question | Recommendation |
|---|---|---|
| Q1 | **08 N2** – In the member sheet a member without a goal and 0 workouts shows "– WORKOUTS". The Crew row shows only "–". Which rule? | **Keep "– WORKOUTS" in the sheet and amend spec 08.** In the sheet the count is a *tile* next to the SETS and KG LIFTED tiles, which keep their label at "–" (the Crew totals do the same). The "no label" rule is for the compact count in a row. No code change. (Alternative: hide the label at 0 in the sheet, a one-line change in `MemberBlocks.tsx:94`.) |
| Q2 | **08 N8** – DAYS in the member sheet leaves out custom exercises without a muscle group. Show them as "Other" (DB migration of `crew_member`) or amend the spec? | **Amend spec 08 §4.3.** DAYS lists catalogue groups only, the same as your own workout cards on Today (`workout_summaries_between` also skips groups that are not in the catalogue). "Other" stays in MUSCLE GROUPS. A migration would re-create the largest `security definer` function (privacy-critical) to add one word. |
| Q3 | **Migration timing (07 N8)** – staging and production share one database, so the new `exercise_progress` goes live for 1.6.0 users the moment you run it. | **Run it once the coder is done, before your iPhone test.** Run the smoke test right before (EP1–EP3 must pass on the old function) and right after. Same signature and results, so 1.6.0 does not notice. Rollback in §2.3. |

Everything else is decided below. If you answer Q1/Q2 against the recommendation, only §2.4 / §2.6 change.

---

## 1. Ground rules for this release

- **Phones change only where an item below says so.** The phone screenshot check (spec 15 §12.2) runs on GitHub Actions for the branch. Change `.github/workflows/compact-check.yml`: add `feature/review-fixes` to `push.branches` and compare against **`--ref v1.6.0`**. Expected result: **no differences** (the mock data has display names, the record-point case, a late notice or a tag change mid-shot). If a difference shows up, stop and report it. The user decides whether it is intended.
- **Desktop (spec 15) must not regress.** Every change is in shared components (Crew row, login, chart, stats) and adds no tier-specific CSS. Desktop check on staging: §4.
- **No new routes or environments.** `LINKS.md` stays as it is.
- **Tokens only:** durations and easings from `src/lib/motion.ts`, colours from `tokens.css`. No literals.
- **Every animation respects reduced motion** (details per item).
- **No `database.types.ts` change:** the only migration keeps the function signature.
- **Write nothing outside the project folder.** No browsers, dev servers or Playwright on the user's PC.

---

## 2. Items

Legend: **Present?** = checked against the current code on `staging`.

### 2.1 05 N9 – Shake on an invalid invite code · **FIX**

- **Goal:** spec 05 §11 A4 lists "invalid code" as a shake trigger. The code field on `/signup` has no shake.
- **Present?** Yes. `SignupPage.tsx:138-145`: `submitCode` sets `codeError` and focuses the field, but there is no `useFieldErrorFeedback`. The field wrapper is `SignupPage.tsx:341-357`.
- **User flow:** `/signup` without `?invite` → type "K7MQ" → CHECK CODE (or the keyboard's Go) → the field shakes, the error "The code has 8 characters, for example K7MQ-4XRT." fades in, and focus stays in the field. Each new failed attempt shakes again. A well-formed code that the server rejects still goes to the "HMM." view with no shake. That is a separate view, not a field error.
- **Gestures / buttons:** none new (CHECK CODE button and keyboard Go, as today).
- **Fix:**
  - Add `const codeGroupRef = useRef<HTMLDivElement>(null)` and `const [codeTick, setCodeTick] = useState(0)`.
  - Call `useFieldErrorFeedback(codeGroupRef, codeTick)` next to `useAuthEntrance`.
  - Put `ref={codeGroupRef}` on the existing `<div data-enter>` around the code `TextField`. This is the same pattern as `fieldsRef` in `LoginPage.tsx:111`.
  - In `submitCode`, on the length error, call `setCodeTick((t) => t + 1)` before `focus()`.
- **Animation:** the existing A4/A5 helper is unchanged.
  - Trigger: `codeTick` increases.
  - A4: the field group moves along `x` through `sequence.auth.shakeX` (0, −6, 6, −4, 4, 0 px). The whole shake takes `sequence.auth.shake` (0.32 s), with each segment on `ease.soft`.
  - A5: the error text fades in with opacity and `y −auth.errorY → 0` over `duration.fast` on `ease.snappy`.
  - Interruption: `revertOnUpdate`, so a quick second submit restarts cleanly.
  - **Reduced motion:** no shake; the message fades only (built into the hook).
- **Data / RLS:** none.
- **Edge cases:**
  - Submitting during the A1 entrance behaves like the login page (the entrance clears `transform` afterwards).
  - After "USE ANOTHER CODE" the form remounts and the tick is unchanged, so it does not shake.
  - Offline gives the OFFLINE view and no shake.
- **Risk:** very low. One page, existing hook.
- **Test:**
  - iPhone: the steps in the user flow, once with Reduce Motion on (no shake, the message still appears).
  - Unit: none (UI only).
- **Acceptance:** a code with the wrong length shakes the field once per attempt and the error fades in. With Reduce Motion there is no movement. Nothing else on `/signup` changes.

### 2.2 07 N3 – Chart record point baseline · **FIX (rest of the original fix)**

- **Goal:** the gold record point on the exercise chart must agree with the server's PR flag (`exercise_progress.pr_e1rm`, …).
- **Present?** Partly fixed. `chartData.ts:112-113` already compares against the first *row* (`ExerciseChart.tsx:94` passes `rows[0]?.workout_id`). But the guard `points.length < 2` at `chartData.ts:109` still hides the point in the remaining case:
  - session 1 has only sets with more than 12 reps (no e1RM, so no STRENGTH point);
  - session 2 has an e1RM.
  - The server flags session 2 as a PR (`prev_sessions > 0`, `best > coalesce(prev, 0)`), but the chart has one point and shows no gold.
- **Fix:**
  - `chartData.ts:109`: change `points.length < 2` to `points.length === 0`. The `firstSessionId` check already covers "only the baseline session".
  - Update the doc comment.
  - Change the value import `'../workouts/week'` to `'../workouts/week.ts'`, so the module runs under `node --test` (the same style as `browse.ts`).
- **Animation:** none new. The existing record dot appears through the chart's existing draw.
- **Data / RLS:** none.
- **Edge cases:**
  - 0 points → null (no crash on `points[0]`).
  - 1 point that is the first row → null.
  - 1 point that is not the first row → gold.
  - VOLUME, PACE and SPEED → never gold (unchanged).
  - Ties → the earliest (unchanged, because of `>`).
  - The single-point chart still shows "One more session to draw a line."
- **Risk:** low. A gold dot appears only where the history list already shows a PR tag.
- **Test:**
  - Unit: new `src/features/progress/chartData.test.ts`, added to the `test` script in `package.json`. It covers `recordPointId`:
    - (a) empty → null;
    - (b) only point = first row → null;
    - (c) only point ≠ first row → that id (the R07-N3 case);
    - (d) best equals the first row → null;
    - (e) tie → earliest;
    - (f) `volume` / `pace` / `speed` → null;
    - (g) best later than the first point → its id.
  - iPhone:
    1. With a test account, create a custom weighted exercise.
    2. Workout 1: 20 kg × 15.
    3. Workout 2: 20 kg × 5.
    4. Exercise detail → STRENGTH: one gold point, and the history row of workout 2 has the PR tag.
    5. Delete both workouts afterwards.
- **Acceptance:** for every metric except volume, pace and speed, the chart shows gold exactly when the newest-best session carries the server PR flag. The unit tests pass.

### 2.3 07 N8 – `body_weight_at` once per workout in `exercise_progress` · **FIX (DB migration, backwards compatible)**

- **Goal:** performance only. Today the body-weight lookup runs once per **set**, so 20 sets cost 20 lookups.
- **Present?** Yes. `20261222000900_cardio.sql:486`: `cross join lateral (select public.body_weight_at(w.workout_date) as kg) b`. Postgres pulls that lateral subquery up, so the call runs for every joined set row. `body_weight_at` has `set search_path`, so it is never inlined.
- **Fix:** new migration `supabase/migrations/20261223001100_exercise_progress_bw_once.sql`:
  - `create or replace function public.exercise_progress(p_exercise_id uuid)` with a **byte-identical `returns table (…)`** and the same `language sql stable security invoker set search_path = ''`. `create or replace` refuses a changed return type, so any drift fails loudly instead of breaking 1.6.0.
  - Body: copy the cardio version and change only how `sessions` gets the body weight:

    ```sql
    with ws as materialized (
      -- one body weight lookup per workout (R07-N8); only workouts that contain the exercise
      select w.id, w.workout_date, w.created_at, public.body_weight_at(w.workout_date) as bw
      from public.workouts w
      where exists (select 1 from public.workout_sets s0
                    where s0.workout_id = w.id
                      and s0.user_id = (select auth.uid())
                      and s0.exercise_id = p_exercise_id)
    ),
    sessions as (
      select w.id as workout_id, w.workout_date, w.created_at, … -- same columns as today
             … (coalesce(w.bw, 0) + coalesce(s.added_weight_kg, 0)) * s.reps …
      from public.workout_sets s
      join ws w on w.id = s.workout_id
      join public.exercises e on e.id = s.exercise_id
      where s.user_id = (select auth.uid()) and s.exercise_id = p_exercise_id
      group by w.id, w.workout_date, w.created_at, w.bw
    ),
    prior as ( … unchanged … )
    select … unchanged …
    ```

  - `materialized` is required. Without it Postgres inlines the CTE and the call can move back into the per-set aggregate.
  - The filters stay on `s.user_id`, so the set of rows is exactly today's.
  - Repeat the `revoke all … from public, anon; grant execute … to authenticated;` lines. They are harmless and keep the file self-contained.
- **Backwards compatibility with live 1.6.0:**
  - Same name, argument, return columns and types, and order (`order by workout_date, created_at, workout_id`).
  - Same values: the volume formula is unchanged, and the body weight per workout is the same value.
  - No client or `database.types.ts` change.
- **RLS impact:** none. Still `security invoker`, so owner-only RLS on `workouts` / `workout_sets` / `body_weight_log` still applies. No new grants.
- **Rollback:** paste the `exercise_progress` block from `20261222000900_cardio.sql:444-518` into the SQL Editor and run it.
- **Smoke-test additions** (`supabase/snippets/smoke_test_all_in_one.sql`, new block "spec 17" before the result loop; update the header line):

  ```sql
  ------------------------------------------------------------------ spec 17 (1.6.1)
  t := 'EP1 exercise_progress: same signature, invoker, anon blocked';
  select count(*) into n from pg_proc p join pg_namespace ns on ns.oid = p.pronamespace
  where ns.nspname = 'public' and p.proname = 'exercise_progress' and not p.prosecdef
    and pg_get_function_identity_arguments(p.oid) = 'p_exercise_id uuid'
    and pg_get_function_result(p.oid) = 'TABLE(workout_id uuid, workout_date date, set_count integer, top_weight_kg numeric, top_weight_reps integer, best_e1rm_kg numeric, max_reps integer, max_added_kg numeric, max_added_reps integer, max_duration_sec integer, volume_kg numeric, pr_weight boolean, pr_e1rm boolean, pr_reps boolean, pr_added boolean, pr_duration boolean, max_distance_m integer, best_sec_per_km numeric, pr_distance boolean)';
  select has_function_privilege('anon', 'public.exercise_progress(uuid)', 'EXECUTE')::int into n2;
  res := res || array[t, (n = 1 and n2 = 0)::text, format('matching invoker function %s; anon execute %s', n, n2)];

  t := 'EP2 exercise_progress: bodyweight volume uses the body weight of the date';
  begin
    perform set_config('request.jwt.claims', format('{"sub":"%s"}', b), true);
    delete from public.body_weight_log where user_id = b;
    insert into public.body_weight_log (user_id, measured_on, body_weight_kg) values (b, td - 30, 70.0), (b, td, 80.0);
    select id into ex2 from public.exercises where user_id is null and kind = 'bodyweight' order by name limit 1;
    perform public.save_workout(pg_temp.cw('c0ffee00-0000-4000-8000-000000001701', ex2, '{"reps": 10}'));
    perform public.save_workout(pg_temp.cw('c0ffee00-0000-4000-8000-000000001702', ex2, '{"reps": 5}'));
    select count(*) filter (where workout_id = 'c0ffee00-0000-4000-8000-000000001701' and volume_kg = 800),
           count(*) filter (where workout_id = 'c0ffee00-0000-4000-8000-000000001702' and volume_kg = 400)
      into n, n2 from public.exercise_progress(ex2);
    ok := n = 1 and n2 = 1; detail := format('800 kg row %s, 400 kg row %s', n, n2);
    raise exception using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
    when others then ok := false; detail := sqlerrm;
  end;
  res := res || array[t, ok::text, detail];

  t := 'EP3 exercise_progress volume = per-set reference for every exercise of B';
  begin
    perform set_config('request.jwt.claims', format('{"sub":"%s"}', b), true);
    -- two-way EXCEPT (as C9): rows of the function vs. a plain per-set reference
    with fn as (
      select p.workout_id, x.exercise_id, p.volume_kg
      from (select distinct exercise_id from public.workout_sets where user_id = b) x
      cross join lateral public.exercise_progress(x.exercise_id) p
    ), ref as (
      select s.workout_id, s.exercise_id,
             sum(case when s.weight_kg is not null then s.weight_kg * s.reps
                      when s.reps is not null then (coalesce(public.body_weight_at(w.workout_date), 0) + coalesce(s.added_weight_kg, 0)) * s.reps
                      else 0 end) as volume_kg
      from public.workout_sets s join public.workouts w on w.id = s.workout_id
      where s.user_id = b
      group by s.workout_id, s.exercise_id
    )
    select (select count(*) from (select * from fn except select * from ref) a)
         + (select count(*) from (select * from ref except select * from fn) z) into n;
    ok := n = 0; detail := format('differences %s', n);
    raise exception using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
    when others then ok := false; detail := sqlerrm;
  end;
  res := res || array[t, ok::text, detail];
  ```

  - Run the smoke test **before** the migration (EP1–EP3 must pass on the 1.6.0 function, which proves the reference) and **after** it (they must still pass).
  - EP1's result string comes from `pg_get_function_result`. If the first run fails only on formatting, fix the string from that run's output, then compare again after the migration.
- **Edge cases:**
  - No body-weight log → `bw` null → 0 (unchanged).
  - Two workouts on the same date → one lookup each, same value.
  - Exercise never used → no rows.
  - A deleted exercise or workout → no rows (joins unchanged).
- **Risk:** low to medium. It is the only change that touches the shared DB and 1.6.0 users. It is mitigated by the unchanged signature (enforced by `create or replace`), EP1–EP3 before and after, and the one-paste rollback.
- **Test:**
  - SQL: EP1–EP3 PASS before and after, and every other check stays PASS.
  - iPhone (staging and production URL): open a bodyweight and a weighted exercise detail. Chart, VOLUME, PR tags and history must look the same as before the migration.
- **Acceptance:** the function definition contains exactly one `body_weight_at` call, inside the materialized `ws`. EP1–EP3 pass. Charts are unchanged on 1.6.0 and 1.6.1.

### 2.4 08 N2 – "– WORKOUTS" vs "–" · **NO CODE CHANGE, amend spec 08** (Q1)

- **Present?** Yes.
  - `MemberBlocks.tsx:92-95` (member sheet, no goal) renders "–" with the label "WORKOUTS".
  - `CrewRow.tsx:106-118` (row) renders "–" with no label.
- **Decision:** keep both. They are different elements:
  - the sheet value is a **tile** (`display-m` value + `label` underneath), next to the SETS and KG LIFTED tiles, which keep their labels at "–" (`MemberBlocks.tsx:41-48`);
  - the Crew totals tile "WORKOUTS" does the same (`CrewTotals.tsx:27,123`);
  - the row's inline count is not a tile.
- **Fix (docs only):**
  - Spec 08 §4.3 THIS WEEK: add "at 0 without a goal: '–' with the label 'WORKOUTS' (a tile keeps its label, §4.0)".
  - §4.1.1 Goal ring: add "(row only)" after "at 0: … and no label".
  - Add a line to `docs/decisions.md`.
- **Risk:** none. **Test:** none.
- **If the user picks the alternative:** in `MemberBlocks.tsx:94`, render the label only when `count > 0`. Phone check: the member sheet of a 0-workout member without a goal changes. That is intended.

### 2.5 08 N3 – `@` before the username fallback in Crew · **FIX**

- **Present?** Yes. `crew.ts:35`: `displayName = nameOf(row)` returns the bare username when `display_name` is empty. Spec 08 §4.1.1 / §13 say `@username`. `memberTitle` already uses `@${username}` when the row is missing (`useCrew.ts:150`), so the sheet title and the row can disagree today.
- **When it happens:** `profiles.display_name` may be null (constraint at `20261217000100_profiles_invites.sql:38-39`). The app cannot clear it (Profile requires 1–40 characters), so only old or SQL-edited accounts are affected.
- **Fix (`crew.ts` only; `nameOf` stays as it is for other screens):**
  - `displayName(row)` returns `row.display_name?.trim() || `@${row.username}``.
  - `byName` (line 86) keeps sorting by the **plain** name: `nameOf(a).localeCompare(nameOf(b), …)`. That way the `@` does not move unnamed members to the top. The order stays exactly as in 1.6.0.
  - Every Crew place picks up the change automatically:
    - row title;
    - names-only list;
    - break group;
    - private line;
    - member sheet title and "… keeps training private.";
    - aria labels;
    - live-region text;
    - the desktop summary column (same components).
- **Animation:** none. **Data / RLS:** none.
- **Edge cases:**
  - A name of only spaces → `trim()` gives "" → `@username`.
  - Your own row still shows "You" where it did before (sheet title, break group). The row title itself shows your name (unchanged).
  - VoiceOver reads "at anna". That is accepted: it matches what is on screen.
- **Risk:** very low. Text only, and the sort is unchanged.
- **Test:**
  - iPhone: in the SQL Editor set `display_name = null` for test account D. Open Crew on A: the row, the names-only view (if A stops sharing) and the member sheet title read "@<username>", and the order matches the order before the change. Then set D's name back.
  - Unit: none (`crew.ts` imports the Supabase client through `profileCache`, so it does not run under `node --test`).
- **Acceptance:** wherever Crew shows a member without a display name, it shows `@username`. The sort order is unchanged.

### 2.6 08 N8 – DAYS drops custom exercises without a muscle group · **NO MIGRATION, amend spec 08** (Q2)

- **Present?** Yes.
  - `20261222000900_cardio.sql:879` uses `join public.muscle_groups mg` (inner join) in the DAYS subquery.
  - MUSCLE GROUPS uses a `left join` (line 914), so "Other" works there (`MemberBlocks.tsx:183`).
- **Decision: amend, do not migrate.**
  - The same rule applies to your own workout cards. `workout_summaries_between` also uses an inner join (`cardio.sql:329`), so Today and DAYS stay consistent.
  - A fix means re-creating all of `crew_member` (≈ 170 lines, `security definer`, the privacy boundary of Crew) for one word in a summary line.
  - A day with only ungrouped exercises still reads "4 sets · 1 200 kg".
- **Fix (docs only):** spec 08 §4.3 DAYS: "muscle groups of the day = catalogue groups only; custom exercises without a group count in sets and kg but are not named; 'Other' appears in MUSCLE GROUPS". Add a line to `decisions.md`.
- **Smoke test:** none (no SQL change).
- **If the user picks the migration instead:**
  - It is backwards compatible: the 1.6.0 client already drops non-string entries (`crewMember.ts:84`), so it would show exactly today's text.
  - New migration: re-create `crew_member` from `cardio.sql:820-…` with `left join` at line 879. `array_agg` then holds `null` for "Other" (sorted last by `sort_order`).
  - Client: `parseDay` keeps `null` as `'other'`; `DaysBlock` maps `'other'` to "Other".
  - Smoke test C14: B saves a custom exercise without a group; `crew_member(ub, mon) -> 'days'` contains `null` in `muscle_groups`; C5/C6/C12 still pass.

### 2.7 10 N6 – Login notice latch (and 05 N8) · **FIX**

- **05 N8 – solved.** `LoginPage.tsx:42-43` captures the notice at mount, so the card no longer vanishes when the state turns `loadingProfile` after LOG IN.
- **10 N6 – present.** The capture runs **only** at mount. If the session ends while `/login` is already open, "You were logged out. Log in again." never appears. `/login` has no guard (`App.tsx:67-73`). Example:
  1. Open `/login` from a bookmark or the start page while a stored session has no cached profile (`loadingProfile`) or the device is offline (`profileError`).
  2. Then the profile turns out to be gone, or `SIGNED_OUT` arrives (`AuthProvider.tsx:72, 106`).
- **Fix (`LoginPage.tsx` only):** replace the mount-only `useState` with a latch that follows the auth state while the form is idle and freezes once LOG IN is pressed:

  ```ts
  const liveNotice = state.status === 'signedOut' ? state.notice : undefined
  const [notice, setNotice] = useState(liveNotice)
  // Follow the auth state while the form is idle; frozen from LOG IN on, so A9 has no jump (R05-N8, R10-N6)
  if (!loading && !submitted && state.status === 'signedOut' && liveNotice !== notice) setNotice(liveNotice)
  ```

  - `loading` is set **before** `await signInWithPassword`. auth-js emits `SIGNED_IN` before the promise resolves, so freezing on `submitted` alone would let the card flicker for one render.
  - After a failed login (`loading` false, still `signedOut`) the card stays.
- **Accessibility:** wrap the notice `Card` content in `role="status"`, so a notice that appears after mount is announced. A notice present at mount is not announced twice, because live regions only speak changes.
- **Animation:** only when the card appears **after** mount.
  - At mount, A1 already covers it.
  - After mount it fades in: `opacity 0 → 1`, `duration.fast` (0.16 s), `ease.snappy`, via `useGSAP` keyed on `notice`. A ref skips the first run.
  - The heading below moves down at once. Height is not animated (layout properties are never animated).
  - **Reduced motion:** the same opacity fade (no movement involved).
- **Edge cases:**
  - Manual log out → no notice (unchanged).
  - Wrong password → the card stays.
  - Success → the card stays until the A9 fade.
  - The notice arrives while LOG IN is loading → it is not shown. The login is in progress and its result decides.
- **Risk:** low. One page. The state adjustment during render is the same pattern as `CrewRow.tsx:41-44`.
- **Test (iPhone):**
  1. 05 N8 regression: on staging, end a session (SQL `reset_password` snippet, or sign out the test account elsewhere with scope global), then reopen the app → `/login` shows the card. LOG IN → the card stays until the page fades out.
  2. 10 N6: open `/login` in airplane mode with a stored session (profile error state), revoke the session from another device, then go online → the card fades in and VoiceOver announces it.
  3. Reduce Motion on → the card still fades in, with no movement.
- **Acceptance:** the notice shows whenever the auth state reports `sessionEnded` while the form is idle. It never disappears between LOG IN and navigation. A manual log out never shows it.

### 2.8 07 N10 – Pending volume without body weight · **YES, FIX**

- **Is it real?** Yes. `StatsDashboard.tsx:68` adds `(s.weight_kg ?? 0) * (s.reps ?? 0)` for queued (offline) workouts.
  - Bodyweight sets count 0, and the added weight of bodyweight sets is ignored.
  - Offline saving in a gym basement is MOVA's core case. Me → VOLUME shows a number that is too low and then jumps (with the digit roll) once the upload lands.
  - That number also differs from what the summary showed at SAVE (`setVolume` with body weight).
  - It is a wrong value, not only a cosmetic one.
- **Fix (`StatsDashboard.tsx` only):**
  - In the pending map, compute `const bw = bodyWeightAt(log, i.payload.workout_date)` once per item.
  - Add `setVolume({ reps: s.reps, weightKg: s.weight_kg, addedWeightKg: s.added_weight_kg, durationSec: s.duration_sec }, bw)` per strength set.
  - `setVolume` is the client's one formula and equals the SQL `case`; `bodyWeightAt` equals `body_weight_at`.
  - Import `bodyWeightAt` from `../profile/bodyWeight` and `setVolume` from `../workouts/summary`.
  - Add `log` to the `useMemo` dependencies.
- **Animation:** unchanged (RollingNumber as today; with the fix the value no longer jumps after upload).
- **Data / RLS:** none.
- **Edge cases:**
  - Empty body-weight log → `bw` null → 0, as the server does.
  - The log cache is not loaded yet → the same as today until it arrives, then the memo recomputes.
  - Cardio entries are skipped as before.
  - Timed sets → 0.
- **Risk:** very low. One memo, existing pure helpers.
- **Test (iPhone):**
  1. Make sure the test account has a body weight (e.g. 80 kg).
  2. Airplane mode → log pull-ups 3 × 10 → SAVE.
  3. Me → VOLUME rises by 2 400 kg.
  4. Go online, wait for the upload: VOLUME stays the same.
  5. Repeat with a weighted exercise: same before and after the upload.
  - Unit: none (`StatsDashboard` is a component).
- **Acceptance:** for a queued workout, VOLUME on Me equals the value after the upload.

### 2.9 08 N6 – Stale crew response after the sharing switch · **NO FIX**

- **Present?** Technically yes. In `useCrew.ts:26-68`, an in-flight `crew_overview` answer is written after `reloadCrew` cleared the store. The `waiting` follow-up keeps the first waiter's arguments.
- **Why no fix:**
  1. **Not visible.** The switch lives in the Profile sheet on Me. Crew is not on screen on phones or on desktop (one panel at a time; the side sheet sits over Me).
  2. **Self-healing within one round trip.** `reloadCrew` always queues a follow-up that replaces the stale rows (`crewStore.set` always replaces, never merges).
  3. **No privacy issue.** The stale answer is exactly what the server allowed the viewer to see a moment earlier.
  4. The stale arguments are the same `userId`; `weekStart` only differs across Monday midnight, and the next activation refreshes then anyway.
- A generation counter would add state to a module-level queue for no user-visible gain.

### 2.10 08 N10 – Small cleanups · **NO CHANGE (already done)**

| Cleanup | Current state |
|---|---|
| `MemberBlocks.tsx:159` indentation | Fine now (the file was reformatted with spec 12/16 changes). |
| `CrewPanel.tsx` `MOMENT_PLAY_MS` | Has a comment (`CrewPanel.tsx:35-36`). It governs only how long the gold line stays in its "play" state, not an animation timing. |
| `docs/NEXT.md` placeholder line | No longer in the file. |

Nothing left to do. Close the item.

### 2.11 10 N2 – CW3 tag cell width · **YES, FIX**

- **Still present?** Yes. `CrewRow.tsx:83-95`: during a tag change both chips sit in the same grid cell (`col-start-1 row-start-1`).
  - For `duration.fast` the cell is as wide as the **wider** chip (e.g. BACK AT IT → PR).
  - Then it snaps narrower when the ghost unmounts.
  - The name and sub-line column shifts twice (truncation changes after 160 ms).
  - Spec 10 §7.2 asks for an immediate snap to the new tag.
- **Real problem?** Yes, but small. It is a visible second layout shift on Crew, and the fix is two class names.
- **Fix:**
  - The cell becomes `relative grid shrink-0`.
  - The **old** layer gets `absolute right-0 top-0 pointer-events-none` when a new tag exists. The old chip then fades out on top, aligned right, and only the new tag sizes the cell.
  - When the tag disappears (new tag null), the old layer stays in the grid as today. "Disappear stays as is": the cell keeps its width during the fade, and nothing collapses under it.
  - The new layer is unchanged.
- **Animation (CW3, unchanged values):**
  - Trigger: the tag changes while the panel is visible.
  - The new chip fades in with `opacity 0 → 1`; the old chip fades out with `opacity 1 → 0`.
  - Both take `duration.fast` on `ease.snappy`; the ghost unmounts on complete.
  - The width now snaps at frame 0.
  - **Reduced motion:** identical (opacity only, as today).
- **Edge cases:**
  - A wider old chip briefly overlaps the end of the name or sub-line column while it fades (≤ 160 ms, fading). That is accepted: it is the spec's "snap".
  - Tag → no tag: unchanged.
  - No tag → tag: there is no ghost, unchanged.
  - Rapid changes: `setGhostTag` keeps only the last old tag (unchanged).
- **Risk:** low. Classes only. The phone check stays the same, because static screens never contain a ghost.
- **Test:**
  - iPhone and desktop: on staging `/dev/ui` → Crew → **CHANGE TAG (CW3)**. The row text never jumps a second time, the chip swaps at the right edge, and it looks the same with Reduce Motion on.
  - Unit: none.
- **Acceptance:** during a tag-to-tag change the cell has the new tag's width from the first frame. Tag removal looks exactly like 1.6.0.

---

## 3. Build order (one commit per item, Conventional Commits)

Branch `feature/review-fixes` from `staging`.

1. `chore(ci): phone check for feature/review-fixes against v1.6.0` – `compact-check.yml`.
2. `fix(auth): shake the invite code field on a format error` – 2.1.
3. `fix(auth): show a login notice that arrives after mount` – 2.7.
4. `fix(progress): gold record point when it is the only chart point` – 2.2, including `chartData.test.ts` and the `package.json` test script.
5. `refactor(db): body weight once per workout in exercise_progress` – 2.3, including the migration and smoke-test EP1–EP3. The user runs it in the SQL Editor (Q3).
6. `fix(stats): count body weight in queued workouts' volume` – 2.8.
7. `fix(crew): @ before the username fallback` – 2.5.
8. `fix(crew): CW3 tag cell takes the new tag's width at once` – 2.11.
9. `docs: spec 08 amendments for the dash label and DAYS groups` – 2.4, 2.6, `decisions.md`.

Before every commit: `npm run lint`, `npm test`, `npm run build`. After the last commit:

1. Push.
2. The user reads the compact-check result on GitHub Actions (expected: no differences).
3. Merge `--no-ff` into `staging`.
4. iPhone and desktop test (§4).
5. Release.

**Release (CLAUDE.md):**

1. On `staging`: `npm version 1.6.1 --no-git-tag-version` → `chore(release): v1.6.1`.
2. Merge `staging` → `main` with `--no-ff`.
3. Add an annotated tag `v1.6.1` on the merge commit and push the tag.
4. Afterwards, `docs:` on staging:
   - NEXT.md: the release row, and remove these items from "Small improvements";
   - spec 17 status → Released;
   - review files: mark the items done.
5. Remove `feature/review-fixes` from the `compact-check.yml` trigger in the docs commit, or leave it if the user prefers.

## 4. Test plan on staging (user)

**iPhone (https://mova-vm-staging.vercel.app):** 2.1 → 2.2 → 2.3 (after the migration) → 2.5 → 2.7 → 2.8 → 2.11, as described per item. Then a quick pass to confirm nothing else changed:

- Today;
- a workout from start to save;
- Crew list and a member sheet;
- Me stats and the SETUP block;
- Wrapped preview.

**Desktop (browser on a large screen):**

- Crew list and summary column with a tag change in `/dev/ui`;
- member sheet in the 560 px side sheet;
- `/login` centred, with the notice case if it is easy to reproduce;
- `/signup` code shake;
- Me two-column stats (VOLUME);
- exercise detail chart.

All must look like 1.6.0 except the intended fixes.

**SQL:** the smoke test before and after the migration (all PASS, including EP1–EP3).

## 5. Acceptance criteria (release)

- [ ] 2.1, 2.2, 2.3, 2.5, 2.7, 2.8 and 2.11 meet their own acceptance lines.
- [ ] Spec 08 is amended for 2.4 and 2.6 (or the alternatives are built if the user chose them in Q1 / Q2).
- [ ] `npm run lint`, `npm test` (including the new `chartData.test.ts`) and `npm run build` are clean.
- [ ] The compact check against v1.6.0 shows no differences.
- [ ] The smoke test is all PASS before and after the migration. Production 1.6.0 shows unchanged exercise charts after the migration.
- [ ] Desktop: no regression in the spec 15 layouts.
- [ ] Released as 1.6.1 with tag `v1.6.1`. NEXT.md and `decisions.md` are updated. `LINKS.md` is unchanged (no new route or environment).
