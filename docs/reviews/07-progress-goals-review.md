# Review – Spec 07 Progress & Goals (`feature/progress-goals`)

> Reviewer: advisor · Date: 2026-12-18 · Against: `docs/specs/07-progress-goals.md` (approved v2), CLAUDE.md, `.claude/skills/emil-design-eng`
> Scope: `96a7cc2..HEAD` (10 commits). I read the files directly. I started with `supabase/migrations/20261218000500_progress_goals.sql`, compared it with the spec (§7–§8) and with `20261217000400_focus_flow.sql`, then went through the data path (`goal.ts`, `GoalCard.tsx`, `TodayPanel.tsx`, `SummaryPage.tsx`, `outbox.ts`, `records.ts`, `bodyWeight.ts`, `chartData.ts`, `stats.ts`, `calendar.ts`, `useCalendarMonth.ts`, `useRoutines.ts`, `next.ts`, `templates.ts`, `catalog.ts`, `localData.ts`), and finished with the UI and motion code (`LineChart.tsx`, `BarChart.tsx`, `CalendarGrid.tsx`, `CalendarSheet.tsx`, `WeekDetail.tsx`, `StatsDashboard.tsx`, `BodyWeightSheet.tsx`, `GoalSheet.tsx`, `RoutinesSheet.tsx`, `RoutineEditorSheet.tsx`, `StartFrom.tsx`, `ExerciseDetailSheet.tsx`, `ExerciseChart.tsx`, `ExerciseList.tsx`, `NewRecords.tsx`, `SetChip.tsx`, `MePanel.tsx`).
> I had no shell, so I ran no diff, lint, build, SQL or browser. I did not check the commit bodies for Co-Authored-By. I checked the SQL by reading it against PostgreSQL semantics only.

**Verdict: CHANGES REQUIRED. Do not run the migration as it is.** It fails on its first run because of a stray Markdown fence (**M1**). Fixing that takes one line.

Apart from M1, the migration is sound:
- It matches spec §7.2–§8 statement for statement.
- The order is right and it is idempotent.
- Privileges are deny-by-default.
- No admin exception.
- `save_workout` differs from 0400 by exactly the three planned changes.
- `workout_summaries` keeps its signature and columns, so the phase-4 production client keeps working.

I recommend one more change to the backfill while the file is open anyway (**S9**).

On the client, the pure rule modules are correct and match the spec:
- `goal.ts`: `shouldCelebrate` is exactly §9.6.
- `records.ts`: first session is the baseline, a tie is not a PR, Epley only for 1–12 reps.
- `bodyWeight.ts`: `bodyWeightAt` equals the SQL `body_weight_at`.

What goes wrong is how events and caches are wired around these modules:
- An offline save never celebrates (M2).
- A reload can celebrate a goal edit (M3).
- The calendar week line breaks Q3 and omits the Q2 note (M4).
- In-memory caches can show the previous account's data after a logout without a reload (M5).

---

## 1. Findings by severity

### Must-fix

**M1 – The migration does not parse: a stray Markdown fence.** `supabase/migrations/20261218000500_progress_goals.sql:452`

Line 452 is the text `` ```sql `` (copied from the spec's code block). PostgreSQL reads backticks as operator characters, so the statement after `delete_body_weight` becomes `` ```sql create or replace function public.e1rm_kg … `` and fails with a syntax error.
- The SQL Editor sends the script as one query string, so the parser rejects the whole script before anything runs. Nothing is applied and nothing is broken, but the run fails.
- If a tool ever ran it statement by statement, everything up to line 451 would be applied: tables with RLS on but no policies, functions without the revoke/grant block. That is still not a data leak (RLS with no policies denies everything), but it would be a half-migrated database. Treat the file as unsafe until this is fixed.

*Fix:*
1. Delete line 452.
2. In the same edit, repair the `save_workout` header comment (lines 215–220). It starts in the middle of a sentence (`-- statement, so any exception rolls everything back).`) because its first line was lost. Restore it from 0400 line 151: `-- Saves a finished workout with all its sets in one transaction (the function call is one`.
3. Search the file once for `` ``` `` to make sure no other fence is left (I found none).

**M2 – A workout saved offline never plays G3.** `src/features/workouts/SummaryPage.tsx:355` (and `:192`)

Only the `saved` path navigates with `state: { savedId, savedWeek }`. The `pending` path ("Saved on this phone…" → **DONE**) navigates to `/today` without state, so `GoalCard` never receives the save event. §9.6, table row "Workout saved offline → G3 as online (the outbox item counts)", and acceptance 7 both require the celebration. The same happens when the upload only times out.

*Fix:* DONE navigates exactly like `settle('saved')`:
```ts
navigate('/today', { replace: true, state: { savedId: payload.id, savedWeek: weekStartOf(draft.workoutDate) } })
```
Keep the id from `save()` in the `pending` outcome (`{ kind: 'pending'; id }`) so DONE can use it. Use the frozen draft for the week.

**M3 – The save event survives a reload, so a goal edit can celebrate.** `src/features/today/TodayPanel.tsx:133-134, 219`, `GoalCard.tsx:44-50`

React Router keeps `location.state` in `history.state`, so a reload of that history entry restores `savedWeek`. `bornAt` is reset on mount, which reopens the 5 s window. Steps that reproduce it:
1. Goal 4. Save workout 2 (no G3).
2. Lower the goal to 2 in the goal sheet. The ring turns gold quietly (G4), which is correct. Closing the sheet goes back to the same entry, which still has the state.
3. Reload.
4. G3 plays.

This breaks §9.6 point 1 ("Mount, reload … a goal edit … never produce this event") and acceptance 7 ("no G3 on edits, reloads").

*Fix:* make the event one-shot and keep it out of history:
1. `goal.ts` (or a tiny `saveEvent.ts`) holds a module variable `let pending: { id: string; week: string; at: number } | null`. Add `markWorkoutSaved()`, called by SummaryPage right before it navigates (both paths, M2), and `takeWorkoutSaved()`, which returns the event once and clears it.
2. Today reads it once on mount. Module memory is empty after a reload, which is exactly the rule. Keep `savedId` in the router state only for the F20 card entrance (harmless on replay).

**M4 – The calendar week line shows "GOAL N" for missed weeks and never shows the goal change.** `src/features/calendar/WeekDetail.tsx:23-29`

- `goalText` adds ` · GOAL 3` to every week that has a goal. A missed past week therefore reads "2 WORKOUTS · GOAL 3". That is the "2 of 3" the user ruled out (Q3: "missed weeks show only their plain count, never '2 of 3'"; §4.11 week detail; acceptance 8).
- `week.change` is computed in `weekState` but never rendered. §4.11 and acceptance 7a require "Goal set to 3" / "Goal changed to 4 (was 3)" / "Goal removed (was 3)" here. For weeks without workouts the calendar is the **only** place where the change is visible (§13).

*Fix:* build the line exactly per §4.11. The shapes below are for the selected week:
```ts
const isCurrent = week.weekStart === weekStartOf(today)
const line =
  week.count === 0 ? 'No workouts this week.'
  : isCurrent && week.goal !== null && !week.met ? `${n} so far · goal ${week.goal}`
  : week.met ? `${n} · goal met`
  : n                                   // past missed or no goal: plain count, never "of N"
```
Here `n` = "3 workouts". Below the line, render `pastWeekNote(week.change)` for past weeks and `ringNote(week.change)` for the current week (`body-s`, `--text-low`).

**M5 – In-memory caches are not per user and are not cleared on logout (privacy).** `src/features/calendar/useCalendarMonth.ts:12`, `src/features/progress/useExerciseProgress.ts:19, 34`, `src/features/workouts/localData.ts:11-15`

Logout does not reload the page (`AuthProvider.tsx:71, 160`). Two module-level maps survive it:
- `months` is keyed by month only.
- `memory` is keyed by exercise id only, and global exercises share ids across users.

When member B signs in on the same tab after A, B's calendar months and exercise detail show A's data until the refetch replaces it, and indefinitely while offline. That data includes volumes computed from A's body weight. It breaks §10 ("calendar months … cleared reload / logout") and BW8, and it touches the priority "nothing body-weight-related reachable by other users".

*Fix:*
1. Key both maps by user (`Map<string /* userId */, Map<…>>`, or prefix keys with `${userId}|`).
2. Export `clearCalendarMonths()` and `clearProgressMemory()`, and call both from `clearWorkoutCaches()`.
3. Reset `statsRevealed` (`StatsDashboard.tsx:26`) there too, so the next user gets D1 once.

### Should-fix

**S1 – G3 can get stuck or be missed.** `src/features/goals/GoalCard.tsx:44-74`, `TodayPanel.tsx:147-156`

1. The decision effect also owns the timer. Its dependencies are `[count, goal, savedWeek, thisWeek, userId, reduced]`. If any of them changes while the timer runs (≈ `emphasis + ring.mountDelay`), the cleanup clears the timer. The rerun then returns early (`decided.current`), so `phase` stays `'wait'` forever. The ring then stays chalk (`gold = reached && phase !== 'wait'`) and the caption shows the old text until the next remount. This can be triggered by an older outbox item that uploads, a list refetch, or toggling reduced motion.
2. After an online save the outbox item is removed before the recent list refetch arrives. Today first renders count − 1, and if the refetch takes more than `EVENT_WINDOW_MS` (5 s, measured from mount) the celebration is lost.

*Fix:*
1. Split the effect in two. Effect A decides once and sets `phase = 'wait'` (flag written there). Effect B depends only on `[phase === 'wait', reduced]` and runs the `whenSplashLeaving` + timer to `'played'`.
2. Count the saved workout explicitly: if `savedId` is in neither the rows nor the outbox, add 1 to `weekCount` for the current week. Once M3 is in place, measure the window from `event.at`, not from mount.

**S2 – The K3 swipe commit jumps back towards the centre.** `src/features/calendar/CalendarGrid.tsx:63-77, 186-187`

`go(target, d.dx)` animates from the finger position (e.g. −150 px) to `-dir × calendarShift` (16 px). The outgoing grid therefore travels **back** towards the centre while it fades. Spec K3 says the outgoing grid continues to ∓40 % of the width, and the quality gate says "hands over the finger's velocity without a jump".

*Fix:* when `fromX !== 0`, use `x: -dir * 0.4 * width`. Take the duration from the release velocity, clamped to `duration.fast`, as the pager's `settleDuration` does. Button and key switches keep the 16 px shift.

**S3 – The swipe can scroll the sheet sideways at 375 px.** `CalendarGrid.tsx:227-240`

The grid is translated with `x` during the drag and the commit. Transforms count towards the scrollable overflow of the sheet body. With `overflow-y: auto`, the x axis computes to `auto` as well. A right swipe can therefore make the sheet body scroll horizontally or jiggle on iOS, which is the phase-4 iPhone issue.

*Fix:* wrap the weekday header and the grid in a `div` with `overflow-x-clip` (`overflow-x: clip`, which keeps vertical overflow and does not create a scroll container). Check on the iPhone with a slow right drag.

**S4 – The calendar has no legend, and the error state hides the dates.** `CalendarSheet.tsx:63-84`, `CalendarGrid.tsx`

1. §4.11 and acceptance 8a require the legend line ("Goal met · Trained · 2+ workouts" with small samples, `body-s` `--text-low`). It also serves accessibility, because the band and the ring are otherwise unexplained.
2. On error the grid is replaced by the message. §4.11 requires the dates to stay visible: "Can't load this month. Check your connection." + TRY AGAIN, with the dates still shown.

*Fix:*
1. Add the legend below the grid.
2. On error, render the grid with empty `counts` and show the message and the button under it.

**S5 – Month-load race: a late response can paint the wrong month.** `src/features/calendar/useCalendarMonth.ts:41-47`

`load` writes `setRows(data)` without checking that its month is still the one shown. Sequence: switch A → B while A is loading, with B already cached. B renders, then A's late response replaces B's rows.

*Fix:* keep `const shown = useRef(month)` in sync with `month`. In `load`, still always do `months.set(month, data)`, but only call `setRows` / `setStatus` when `shown.current === month`.

**S6 – After a month switch, Tab cannot reach the grid.** `CalendarGrid.tsx:268`

The roving `tabIndex` is 0 only for `focusDay`. After ‹ / › / TODAY / a swipe, `focusDay` is still a date of the previous month, so no cell in the grid has `tabIndex=0`.

*Fix:* `const tabDay = inThisMonth(focusDay) ? focusDay : inThisMonth(selected) ? selected : firstInMonthDay`, and use `tabDay` for the `tabIndex`.

**S7 – Templates depend on a catalog cache that may be old or missing.** `src/features/routines/RoutinesSheet.tsx:32, 74-75`, `RoutineEditorSheet.tsx:50`

The sheet only reads `readCatalogCache`. Two cases fail:
- A cache from before this release has no `slug`.
- A device that never opened the start sheet has no cache at all.

In both cases every template answers "Couldn't find the exercises for this template.", the row meta has no muscle groups, and the editor shows "Exercise" as the name.

*Fix:*
1. On mount, if the cache is missing, or any global row (`userId === null`) has `slug === null`, call `fetchCatalog(userId)` when online and use its result. Keep it in state, or subscribe if `useCatalog` already does this; `ExerciseList` uses `useCatalog`, so reuse it.
2. Disable the template chips while it loads.

This is the condition under which deviation 5 is acceptable.

**S8 – `e1rmKg` can differ from SQL by 0.01 kg.** `src/features/progress/records.ts:39-45`

SQL computes in exact `numeric` and rounds half away from zero. The client computes `weight × (1 + reps/30)` in floating point and then rounds. Exact half-cent results happen only for weights on .25 / .75 with 3 or 9 reps (factors 1.1 and 1.3). There the float product can land just below the half, and the client then rounds down where SQL rounds up. The result is a false live PR on a tie, or a missed one. Acceptance 4's 10-input table will probably pass anyway, because it does not contain these cases.

*Fix:* compute in integer hundredths, exactly as SQL does:
```ts
// weight is on the 0.25 grid, so weight × 100 is an integer; the division is the only rounding step
return reps === 1 ? weight : Math.round((Math.round(weight * 100) * (30 + reps)) / 30) / 100
```
Add `e1rm_kg(102.25, 3)` → 112.48 and `e1rm_kg(60.75, 9)` → 78.98 to Appendix A P3 and to the client table.

**S9 – Running the backfill again later would bring back deleted entries.** `supabase/migrations/20261218000500_progress_goals.sql:864-878`

Backfill (1) rebuilds entries from `workouts.body_weight_kg`, which never changes. If the file is run again after members have used the body weight sheet (the user re-runs migrations by hand), every entry a member deleted on a snapshot date comes back. That silently changes their volumes. The spec's "a second run inserts nothing" is only true when nothing changed in between.

*Fix (with M1):* only seed members who have no log yet. On the first run (1) still runs before (2), so the result is identical:
```sql
where x.prev_kg is distinct from x.kg
  and not exists (select 1 from public.body_weight_log l where l.user_id = x.user_id)
```
Backfill (2) is already safe to re-run. Add a note to spec §16: after `main` is deployed, run backfill (2) once more. It picks up Profile values that the old production client wrote between the migration and the deploy (§13 row "Old client").

**S10 – Long names can force horizontal overflow at 375 px.** `src/features/progress/ExerciseList.tsx:68-71`, `src/features/progress/NewRecords.tsx:65-66`

- The exercise name is a text node inside a `flex` span with no `min-w-0` and no wrapping rule.
- The NEW RECORDS `h3` sits next to the badge in a non-wrapping flex row.

A 40-character custom name without spaces (e.g. "Kettlebell-swing-single-arm") cannot shrink below its longest word and pushes the row past the panel edge, the same kind of phase-4 iPhone finding.

*Fix:* put the name in its own `span` with `min-w-0 [overflow-wrap:anywhere]` (or `truncate` in the list row). Give the NEW RECORDS header row `flex-wrap`. Do the same for the RECENT RECORDS name; it already has `truncate`, which is fine.

**S11 – `/dev/ui` lacks the checkers that acceptance 4, 18 and 21 rely on.** `src/features/dev-ui/ProgressSection.tsx`

Already present: the LineChart and StepChart demos, the §9.6 rule checker, the records table, calendar K1–K3 and dashboard D1/D2.

Missing:
1. An `e1rmKg` / `bodyWeightAt` parity table with the SQL-expected values (Appendix A B and P3, plus the S8 inputs).
2. Goal ring states with G3 / G4 replay.
3. R1 chip and R2 NEW RECORDS replay, normal and closed.

Without 2 and 3, the 0.25× quality gate for G3 / R1 / R2 can only be checked by saving real workouts.

*Fix:* add the three blocks, with local fake data only.

### Nice-to-have

- **N1 – CALENDAR button variant.** `TodayPanel.tsx:230` uses `secondary s`. §4.1 says `ghost s`, which keeps RECENT quieter.
- **N2 – TODAY placement.** `CalendarSheet.tsx:86-92` puts TODAY below the grid. §4.11 puts it in the header, right side. The header has room at 375 px if the title is allowed to wrap.
- **N3 – Chart record point vs. PR flags.** `chartData.ts:82-87` returns no record point when the best is the first *point*. For STRENGTH the first point is not always the first session (sessions with only > 12 reps have no e1RM). In that case `exercise_progress.pr_e1rm` flags the session but the chart shows no gold. Use the first *row* of `rows` as the baseline instead of `points[0]`.
- **N4 – "0 kg" in the calendar rows.** `WeekDetail.tsx:46` prints `· 0 kg` for timed-only workouts. Hide the volume at 0, as Today does (`TodayPanel.tsx:73`).
- **N5 – B2 dashed stretch.** `LineChart.tsx:292-294`: the dashed last stretch (and the carry-only line) is visible before the step path has drawn. B2 says it fades in after the draw: add `data-dashed` and `tl.fromTo(dashed, { opacity: 0 }, { opacity: 1, duration: duration.fast }, duration.emphasis)`.
- **N6 – Haptic before the pop.** `SetChip.tsx:52-53`: `haptics.success()` fires at once, while the visual pop waits `checkHold`. Put the haptic in the timeline (`tl.call(haptics.success, [], 0)`) so feel and sight land together.
- **N7 – Double count in the ring.** `TodayPanel.tsx:147-156`: an outbox item that is still `pending` but already in the server list (response lost, retry pending) counts twice in the ring and in the header. Skip queued items whose `payload.id` is in `recent.rows`.
- **N8 – Body weight lookup per set.** `exercise_progress` calls `body_weight_at` once per **set** through the lateral join (migration line 505). Compute it once per workout in a CTE, as `workout_summaries_between` does. This is performance only; it does not change results.
- **N9 – iOS date field.** `BodyWeightSheet.tsx:237-245`: iOS Safari gives `type="date"` an intrinsic minimum width and its own appearance. Check at 375 px. If it overflows, add `min-w-0 appearance-none` (and a min height) to the input in `TextField`.
- **N10 – Pending volume without body weight.** `StatsDashboard.tsx:54-66` (deviation 7): the pending-workout volume counts weight × reps only. Use `workoutVolume`-style maths with `bodyWeightAt(log, date)` so B's VOLUME does not dip and then jump after the upload.
- **N11 – Same-day snapshot replaced by today's entry.** Backfill (2) dates its entry with the UTC day. A phase-4 workout saved today whose snapshot differs from the current Profile value gets its volume from the Profile value. This affects at most one day per member. Accept, but mention it in §13.
- **N12 – Hard-coded gutter.** `-mx-5 px-5` in `StartFrom.tsx:72`, `ExerciseList.tsx:107` and the sticky footers relies on `--page-x` being 20 px on compact. Use `-mx-(--page-x) px-(--page-x)` so a token change cannot create overflow.

### Security / RLS (highest priority)

The migration fails to parse until M1 is fixed. Once it is fixed, the checks below all pass.

| Check | Result |
|---|---|
| Migration vs spec §7.2–§8 | Identical except the stray fence (M1) and the truncated comment. Order: `weekly_goals` → routines + `routine_exercises` → `workouts.routine_id` → routine RPCs → `save_workout` → `body_weight_log` + body-weight functions → progress / summaries / dashboard functions → revoke / grant / policies → backfill ✅ |
| SQL validity (apart from M1) | SQL-language bodies are validated at creation, and every referenced object exists by then (`body_weight_log` before `body_weight_at`, `e1rm_kg` before `exercise_progress`, `workout_summaries_between` before `workout_summaries`). `group by w.id` in `exercise_progress` is legal (PK functional dependency on a base table). `workout_summaries_between` groups the CTE by every selected column. The `values` rows in `recent_records` have consistent types. Deferred unique `routines_rotation_unique` is never used as an `on conflict` arbiter ✅ |
| Idempotency | `if not exists` / `create or replace` / `drop policy if exists` / `on conflict`. `add column if not exists routine_id … references` skips the FK too on a re-run. The backfill is idempotent for an unchanged database (S9 for a database that changed) ✅ |
| `save_workout` | Byte-identical to 0400 except: `v_routine` declared; foreign or deleted routine → `null` after `invalid_times`; `routine_id` added to the insert. Still `security definer`, `search_path = ''`, idempotent early return before the lock. Grants repeated (`create or replace` keeps them anyway). The old client (no `routine_id`, still sends `body_weight_kg`) keeps working ✅ |
| `workout_summaries` | Same signature and columns, still invoker. The "N most recent weeks form one contiguous range" argument is correct: any week between min and max that has workouts ranks above min, so it is among the N. Members without log entries get exactly the 0400 volume (`body_weight_at` → null → 0), which satisfies acceptance 5a ✅ |
| Backfill | (1): one value per member and day (latest workout), kept only where it differs from the previous snapshot day; null snapshots skipped; explicit `user_id` (runs as `postgres`). (2): Profile value dated UTC today, only if it differs from the value in effect. Matches §7.4 and the §13 example 80, 80, 81, 80 → 80, 81, 80 ✅ (S9, N11) |
| RLS / grants | All four tables: `revoke all` from anon and authenticated, then grant back by column. `weekly_goals`: select only, writes only through `set_weekly_goal` (definer, `v_uid` from `auth.uid()`, current-week window, net-change logic). `routines` / `routine_exercises` / `body_weight_log`: owner-only policies for every verb. `user_id` is never grantable, defaults fill it, and the composite FK `(routine_id, user_id)` ties routine exercises to an own routine. The insert policy blocks other members' custom exercises. No admin exception anywhere ✅ |
| Body weight reachable by others | `body_weight_log` is owner-only. `body_weight_at` is invoker and filters `auth.uid()`. Every volume-bearing function (`exercise_progress`, `workout_summaries(_between)`, `training_days`) is invoker and owner-filtered. No definer function reads the log. Client side: M5 ✅ / ⚠️ |
| Functions exposed | 16 functions: `revoke … from public, anon` + `grant execute … to authenticated`. Definer only for `set_weekly_goal` and `save_workout`, as §8 decides. Invoker for every stats and calendar function, which is right: they return only the caller's rows, so calling them as another member or as the admin yields that caller's own data ✅ |
| Cascade on user deletion (review 06 M1) | New paths from `profiles`: `weekly_goals`, `routines` → `routine_exercises`, `body_weight_log` (all cascade). `routine_exercises.exercise_id` is `deferrable initially deferred`, like `workout_sets.exercise_id`, so the exercises cascade and the routines cascade cannot collide on the NO ACTION check. `workouts.routine_id … on delete set null` runs as an RI action that bypasses RLS: in either trigger order it updates rows that are later deleted, or finds them already gone. No error path. Appendix A has the delete smoke test (`rls_smoke_test.sql:699-700`) ✅ |
| Client ↔ SQL parity | `bodyWeightAt` = `body_weight_at` (latest ≤ date, else first, else null; entries sorted by `measured_on`) ✅. `e1rmKg` ≈ `e1rm_kg`: equal except the half-cent cases of S8. PR rules: baseline, strict `>`, reps only for bodyweight, extra weight > 0, round to 0.01 on both sides ✅ |

---

## 2. Spec conformance (§17)

| # | Status | Notes |
|---|---|---|
| 1 Migration twice, backfill | ❌ → ✅ after M1 | S9 recommended in the same edit |
| 2 Appendix A | ✅ | Phase 5 block appended (`rls_smoke_test.sql:438-700`), incl. B (body weight), P1/P3, the delete test. Add the S8 e1RM inputs |
| 3 / 3a PR flags, `recent_records` = `exercise_progress` | ✅ | Same CTE and window in both. N3 for the chart's record point |
| 4 Parity tables | ⚠️ | SQL side present. The client table is missing (S11), and S8 covers the inputs the table would miss |
| 5 / 5a Routine delete, `workout_summaries` unchanged | ✅ | By reading |
| 6 / 6a Goal sheet, carry-over | ✅ | Stepper without drag and without tap-to-type, carry-over text, "Your goal since …", two-tap remove |
| 7 Ring and §9.6 table | ❌ | Rule correct in `goal.ts`. Wiring: M2 (offline), M3 (reload), S1 (stuck / missed) |
| 7a Goal-change marker | ⚠️ | Ring note and RECENT headers ✅. Calendar week detail missing (M4) |
| 8 GOAL MET, never "of N" | ❌ | Today ✅; calendar shows "GOAL N" on missed weeks (M4) |
| 8a Calendar | ⚠️ | Discs, ring, today dot, bands, swipe, keys ✅. Legend missing (S4), K3 jump (S2), overflow (S3), race (S5), focus (S6) |
| 8b Dashboard | ✅ | Blocks A–E, shared scale, one gold NEW, D1 once per session via IntersectionObserver, D2 tweens. N10 |
| 9–11 Exercises list, detail, manage | ✅ | S10 for long names |
| 12 Live PR | ✅ | Gold chip with " · PR" suffix and spoken label, moves to a better set, recomputes on edit. N6 |
| 13 NEW RECORDS | ✅ | Bests frozen at mount (correct: SAVE folds the workout in). Closed mode opacity only |
| 14 Templates | ⚠️ | Correct when the catalog cache is fresh. S7 |
| 15 Routine editor | ⚠️ | No drag (deviation 1, accepted). Everything else ✅ |
| 16 START FROM | ✅ | NEXT first, rotation, others A–Z, REPEAT LAST last. A chip fills the selection; `routine_id` + title prefill; free routines do not move NEXT |
| 17 Body weight | ✅ | Text field for the first entry, stepper without drag after that, date ≤ today, replace with a second tap, edit / delete, change text, step chart with carry-in, dashed stretch, ≥ 4 kg span, no gold, no reminders. N5, N9 |
| 18 Animations | ⚠️ | See §4 |
| 19 Tokens, one primary, gold budget | ✅ | No color, duration or easing literals. The sparkline and calendar ring use `var(--primary-*)`. Tailwind's default transition is a token (`tokens.css:141-143`). Gold: Today ring, Me NEW badge, chart record point, focus chip only |
| 20 Accessibility | ⚠️ | S6. Everything else in §12 that I checked is present (readout live region debounced 300 ms, chart roles and keys, row labels, ring `valueText`, NEXT in the label) |
| 21 Pure modules | ✅ | `goal.ts`, `records.ts`, `chartData.ts`, `stats.ts`, `calendar.ts`, `next.ts`, `templates.ts` are side-effect free. `bodyWeight.ts` mixes the pure helpers with the store, but the pure part is clean (top of file) |
| 22 LINKS.md, decisions.md | ✅ LINKS.md | I did not check `docs/decisions.md` |
| 23 Routines optional (§0.2) | ✅ | Empty selection on open, START WORKOUT the only primary, chips only when routines exist, no routine prompts in Today, summary, goal sheet, dashboard or empty states. Copy says "Optional" (Routines sheet intro, Me card) |

**Mobile (phase-4 iPhone findings):** no stepper in phase 5 is `draggable` (`GoalSheet`, `BodyWeightSheet`; routine planned sets use − / + buttons) ✅. Horizontal overflow risks: S3 (calendar swipe), S10 (long names), N9 (date input), N12 (gutter). Chips and segmented controls wrap or scroll inside their own row ✅.

---

## 3. Coder's deviations – decisions

| # | Deviation | Decision |
|---|---|---|
| 1 | Split and routine reorder by ↑ / ↓ only, no drag | **Accept.** The CLAUDE.md rule is satisfied: the buttons are the complete path and VoiceOver uses them. Given the phase-4 drag issues on the iPhone, it is the safer choice. Log "drag reorder for split / routine editor" in `docs/NEXT.md`. Acceptance 15 "(drag)" stays open. Update spec §5 and S2 |
| 2 | `savedId` instead of `savedWorkoutId` | **Accept the name.** The way the event is delivered must change (M3): router state survives reloads. Update spec §9.6 point 1 to the one-shot event |
| 3 | Shortened body-weight labels ("REPLACE 3 DEC", "TAP AGAIN: REPLACE 3 DEC") | **Accept.** They fit 375 px on one line. Update spec §4.9.2 |
| 4 | `profiles.created_at` added to the profile cache | **Accept.** Old caches fall back sensibly (calendar: 12 months back; stats: first week with data) |
| 5 | `slug` added to the catalog cache; old caches lack it until refresh | **Accept only with S7.** Without it, templates fail with a misleading message on every device that has a phase-4 cache |
| 6 | D1 triggered by IntersectionObserver | **Accept; better than the spec.** The pager keeps Me mounted off screen, so "Me is the active panel" really means "the dashboard is visible" |
| 7 | Pending workouts' dashboard volume without body weight | **Accept for now.** It is transient until the upload. N10 |
| 8 | Partial `/dev/ui` | **Accept partially; S11.** The parity table and the G3 / R1 / R2 replays are needed to sign off acceptance 4 and the quality gate |
| 9a | Simplified routine editor (no grip, no kind meta) | **Accept.** See 1 |
| 9b | Simplified calendar week detail (the selected **day's** workouts instead of the week's) | **Accept the day list, but only with M4.** The week line and the goal note must follow §4.11 and Q2 / Q3. Update spec §4.11 |
| 10a | oxlint: `Date` in render, `SummaryPage.tsx:169` | **Accept.** It is only the fallback when `workoutDate` is missing (a draft without sets). Replacing it with `useToday()` would remove the warning. Optional |
| 10b | oxlint: ref reads in `FocusScreen.tsx` | **Accept with a one-line comment** at the ref, as in review 06 (9b): the ref merges synchronous patches, the state only triggers renders |

---

## 4. Animation review

| Before | After | Why |
|---|---|---|
| K3 commit animates from the finger to ±16 px (`CalendarGrid.tsx:76, 187`) | From the finger to ∓40 % of the width, duration from the release velocity | The grid must keep moving the way the finger threw it, without travelling back (S2) |
| Grid translated inside a scroll container without clipping | `overflow-x: clip` wrapper | A transform must never create a horizontal scroll at 375 px (S3) |
| G3 timer cleared by any count / goal change, phase stuck in `'wait'` (`GoalCard.tsx:46-74`) | Decision effect and timer effect separated | The rare celebration must not be killed by an unrelated refetch (S1) |
| Dashed last stretch visible before the step path draws (`LineChart.tsx:294`) | Fade it in after the draw | B2: "still counts" is the last thing to appear, not the first (N5) |
| Haptic fires before the R1 pop (`SetChip.tsx:53`) | Haptic inside the timeline at the pop | Feel and sight should land together (N6) |

What is good:
- G3 waits for the G1 draw and scales from the ring's centre. The stroke turns gold through a CSS color transition. Under reduced motion it turns gold at once, with no pulse, and the live region still announces.
- G4 is a quiet color change. G5 and G7 are opacity only and skip the first render.
- C1 draws the line with DrawSVG; the points appear at `pointFadeAt`, the record point last, from 0.9 with its origin at its centre. C2 crossfades and never redraws. A scrub (C4) and keys move the selection instantly, and ‹ / › tween it `fast` (C3).
- K1 runs per row with non-uniform delays: the discs from 0.9, the band as a `clip-path` reveal after the discs. Reduced K1 and K2 are opacity only, and a reduced swipe does not follow the finger.
- D1 is one container entrance with non-uniform block delays. The bars grow from their baseline (scaleY / scaleX, origin at the base), the goal line follows the last bar, and it plays once per session. D2 tweens between states with `soft`, and D3 is static.
- R2 starts `recordsAfter` after the last stat tile with non-uniform delays and `bouncy` badges. Closed mode and reduced motion are opacity only.
- B1 rolls the current value. B3 animates only new rows.
- All values come from `motion.ts` / `tokens.css` (`sequence.progress` is complete). There is no animation on frequent actions (records tiles, EXERCISES list, readout, START FROM order).

---

## 5. Before running the migration (for the user)

1. Wait until the coder has pushed M1 (delete line 452, restore the `save_workout` comment) and, in the same commit, S9 (the backfill guard).
2. In the SQL Editor, run `select version();` → PostgreSQL 15 or higher (already true since phase 4).
3. Follow spec §16.1–16.4 as written. Expected: "Success. No rows returned".
4. Run the file a second time. It must also report "Success", and `select count(*) from public.body_weight_log;` must be unchanged.
5. After `main` is deployed: run only backfill (2) once more (S9 note).

## 6. Only verifiable live (Supabase + iPhone)

- Appendix A incl. the phase-5 delete test: deleting a throwaway member who has a custom exercise in a routine **and** in a saved workout succeeds.
- Airplane mode: save the workout that reaches the goal → DONE → Today plays G3 (M2). Then reload → no G3 (M3).
- Goal 4, two workouts, lower to 2 (gold, quiet), reload → still quiet (M3).
- Calendar, slow right swipe at 375 px: no horizontal scroll, no jump back on commit (S2, S3). Tap ‹ quickly twice: the discs belong to the shown month (S5). Tab into the grid after a month switch (S6).
- Calendar on a past missed week with a goal: plain count only. A week with a goal change shows the note (M4).
- Log out and log in as a second member in the same tab: calendar and exercise detail show nothing of the first member, also offline (M5).
- Device with a phase-4 catalog cache: Routines → PUSH / PULL / LEGS creates three routines (S7).
- A custom exercise with a 40-character name without spaces: Me list and summary NEW RECORDS stay within 375 px (S10).
