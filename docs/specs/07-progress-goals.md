# Spec 07 – Progress & goals (Phase 5)

> Status: **Approved (2026-12-18).** §0.1 P1–P4 accepted as recommended.
> Author: advisor · Date: 2026-12-18 · Branch (after approval): `feature/progress-goals` (from `staging`)
> Sources: PLAN.md §2, §4.2, §6.1, §9, §9.1, §10.2, §14 (row 5), §16 · `docs/NEXT.md` · `docs/decisions.md` (all 2026-12-18 entries) · specs 01 (§3.2.2 gold, §3.3 chart rule, §7 motion, §8.5 ProgressRing), 02 (§4 pager gestures, §6.1 sheets: one level, swap), 03, 05, 06 (§4.1, §4.3.1, §4.6.1, §4.9, §7, §8, §9.3–9.4, §10, §19) · `supabase/migrations/20261217000400_focus_flow.sql` · `src/features/workouts/*`, `src/features/today/TodayPanel.tsx`, `src/features/me/MePanel.tsx`, `src/features/exercises/StartFrom.tsx`, `src/features/profile/*`, `src/components/ProgressRing.tsx`, `src/app/sheets.ts`, `src/lib/motion.ts`, `src/styles/tokens.css` · research §19 (v1 + v2: stats dashboards, calendars, streaks, sparse body weight).
> Builds on spec 06 without changing its rules: week model Mon–Sun local time, week lock, `save_workout` as the only write path, body weight owner-only, volume formula `setVolume` = SQL `case`. **One deliberate change to spec 06:** the body weight used for a workout's volume now comes from the dated body weight log ("last known value at the workout date", §0 Q13, §9.7) instead of the per-workout snapshot.
>
> **v3 (2026-12-18, after the iPhone test on staging):** amendments in §0.3. U1–U2 (calendar) are user decisions; A1 (body weight chart styling) and A2 (routines: remove = delete) were advisor recommendations, **approved by the user on 2026-12-18**.
>
> **v2 (2026-12-18):** applies the user's answers to §0 (now "Answers") incl. four extensions: the goal carries over to all later weeks (Q1), "goal changed" markers and an exact celebration rule (Q2), a training calendar (Q3, §4.11), a personal stats dashboard under Me (Q9, §4.12, research §19.4), a reworked sparse body weight log (Q13, §4.9, §9.7), and the principle that routines stay fully optional (§0.2). New questions: §0.1.

---

## 0. Answers (user, 2026-12-18)

| # | Topic | Final decision | Sections |
|---|---|---|---|
| Q1 | Weekly goal at the start | **No goal until you set one.** Today shows a small "Set a weekly goal" card with **3** pre-selected; range **1–7 workouts per week**; the goal can be removed. **The goal carries over:** a goal set in week W is the goal of W **and every later week** until you change or remove it (the stored row is "valid from week W on", §7.2). The goal sheet and the Me card say so in plain words ("Counts for this week and every week after, until you change it.") | §2.1, §4.1, §4.2, §4.3, §7.2, §9.1 |
| Q2 | Changing the goal mid-week | **A new goal counts from the current week on**; past weeks keep theirs. **A goal change is visible** in that week: a short note in the ring area ("Goal changed this week · was 3") and in the week history (Today's week header line, calendar week detail). **Celebration rule (exact, §9.6):** the gold celebration (G3) plays when **a saved workout** leaves the current week's count **≥ goal** and this week has not been celebrated yet **at this goal or a higher one**. A goal edit alone **never** celebrates; lowering into "already met" turns the ring gold quietly (G4). **Lower, then train:** the next saved workout of that week celebrates (you reached it by training). **Raise, then reach:** celebrates again, because the higher goal was reached by training. Raising and lowering back never celebrates twice for the same or a lower goal. **Reset (user decision):** removing the goal, or deleting workouts so the week's count drops below the celebrated target, forgets this week's celebration, so reaching the goal again by saving a workout celebrates again (also after removing and re-setting the same goal). Only lowering the goal (count stays ≥ goal) never resets | §2.2, §4.1, §4.2, §6 G3/G4/G7, §9.6, §13 |
| Q3 | Past weeks | Weeks that reached their goal get a **chalk check "GOAL MET"**; missed weeks show only their plain count, **never "2 of 3"**. **Plus:** a **training calendar** sheet (month grid, met weeks as a chalk band, swipe or ‹ › between months, week detail below), reachable from Today and from the stats dashboard | §4.1, §4.11, §5, §6 K1–K4 |
| Q4 | Weekly streak | **Later.** The data model supports it without a schema change. Research note for later: weekly streaks with forgiveness, not daily (§19.4) | §1 |
| Q5 | What is a PR | As proposed: heaviest weight + best e1RM (≤ 12 reps) for weights; most reps + heaviest extra weight for bodyweight; longest hold for time. Not volume, not body weight. First session = baseline, tie ≠ PR | §4.5, §4.6, §9.2 |
| Q6 | When the gold PR moment happens | Both: gold set chip right after the set, and NEW RECORDS on the summary | §4.5, §4.6, §6 R1–R2 |
| Q7 | Exercise chart default | STRENGTH (e1RM) first; HEAVIEST, VOLUME; bodyweight REPS (+ EXTRA KG, VOLUME); time TIME | §4.4, §9.3 |
| Q8 | Chart range | 3M default, 1Y, ALL; opens on ALL with fewer than 2 sessions in 3 months | §4.4 |
| Q9 | Where progress lives | Me → EXERCISES list → detail sheet (also from a workout's detail sheet). **Plus:** a **personal stats dashboard** at the top of Me with five focused blocks chosen from research (§4.12, §19.4): CONSISTENCY (workouts per week, 12 weeks, goal line), LAST 4 WEEKS (workouts, sets, volume), MUSCLE GROUPS (sets per muscle group, this week / 4-week average), RECENT RECORDS, BODY WEIGHT (only if you have entries) | §3, §4.3, §4.4, §4.12, §7.6 |
| Q10 | Splits | **One split** with a derived "next up", not tied to weekdays, as proposed. **May be revisited later** (e.g. several programs); the schema (`rotation_position`) does not block a later `splits` table | §2.4, §4.7, §4.8, §7.3 |
| Q11 | Templates | PPL, Upper/Lower, Full body, 3 sets each | §4.7.1, §9.5 |
| Q12 | Changing a routine mid-workout | Allowed; still counts as that routine; the routine is not changed and MOVA does not ask; title pre-filled | §4.8, §9.4 |
| Q13 | Body weight | **Reworked: sparse log.** You enter your weight **only when it changes or when you feel like it**, never daily, never per workout, **no reminders**. Each entry has a date (default today, earlier dates allowed); entries can be edited and deleted. Between entries the **last known value carries forward** (the chart draws steps, not slopes). **A workout's volume uses the last known value at the workout's date** (§9.7). Owner-only, no gold, no body weight goals. Lives in Me → Body weight; the Profile sheet links there. Full requirements: §4.9; one open detail in §0.1 P1 | §2.6, §4.9, §7.4, §9.7, §13 |
| Q14 | Editing own exercises | Rename, change muscle group, archive / unarchive in the exercise detail; globals not editable | §4.4.4 |

## 0.1 Open points for the user (new in v2)

Each has a recommended default; "all as recommended" is enough.

| # | Question | Recommended default | Affects |
|---|---|---|---|
| P1 | **Bodyweight workouts before your first weight entry.** If you log your first weight today, do older push-up / pull-up workouts get that weight for their volume? | **Yes:** before your first entry, your first entry counts (better an estimate than 0 kg volume). After that, always the last known value at the workout's date | §9.7, §7.4 `body_weight_at` |
| P2 | **Body weight on the dashboard.** Show the small body weight tile on Me's dashboard? | **Yes, only when you have at least one entry**, as a small tile at the end (value, "since" date, change over 3 months). Nobody else sees Me | §4.12 E |
| P3 | **Muscle groups chart: reference band** (e.g. "10–20 sets per week", the range studies often use for muscle growth)? | **No band in v1.** The study evidence for exact numbers is weak and MOVA counts only each exercise's main muscle group, so a target would be falsely precise (§19.4). The chart shows your sets only | §4.12 C |
| P4 | **Calendar entry on Today.** Where on Today? | A small **CALENDAR** text button next to the "RECENT" heading (nothing above START WORKOUT) | §4.1, §4.11 |

## 0.2 Principle: routines are fully optional (user, 2026-12-18)

Starting a workout spontaneously and picking the exercises from the list stays exactly as in phase 4, and nothing in phase 5 pushes towards routines:
- **START WORKOUT stays the one primary action** on Today and in the start sheet. The start sheet opens with an **empty selection**, the exercise list (search, recent, muscle filter) is unchanged and fully usable.
- Routine chips appear in START FROM **only if you created routines**; none is preselected, NEXT is a label, not a default. Without routines the row is exactly phase 4 (REPEAT LAST only).
- **No routine prompts anywhere:** no "create a routine" chip or card in the start sheet or on Today, no "save as routine?" after a workout, no routine hints in the goal sheet, the summary, the dashboard or empty states. Routines and templates live only in Me → Routines.
- The goal counts **every** saved workout, with or without a routine. Stats, records and the calendar treat both the same.
- Copy describes routines as optional ("Optional. Saved exercise lists…", §4.7).

Acceptance criterion 23 checks this.

## 0.3 Amendments after the iPhone test (v3, 2026-12-18)

| # | Topic | Decision | Status | Sections |
|---|---|---|---|---|
| U1 | **Calendar: today** | Today's cell shows the selected-day outline (2 px, radius-s) at **reduced strength** (`--primary-50` instead of `--primary-text`); it replaces the 4 px today dot. When today is the selected day, the full outline shows | User decision | §4.11, §17 8a |
| U2 | **Calendar: 2+ workouts on a day** | Trained days are marked by a **small dot** (6 px) under the number, not a filled disc (user correction after the first staging test). 1 workout: dot `--primary`; **2+ workouts: the same dot in the accent gold** (`--accent`). Nothing else (no disc, no ring): by user decision colour alone tells 1 from 2+; the day's aria-label still says the count. Legend samples updated. This is a deliberate, user-made exception to the calendar's "no gold" rule | User decision | §4.11, §12, §17 8a, 19 |
| A1 | **Body weight chart: keep steps, softer styling** | Steps stay: MOVA does not know values between sparse entries, and volume really uses the carried value (BW3, BW4), so the chart shows exactly what MOVA computes. A sloped line would invent a gradual change that was never measured; a smoothed trend needs frequent weigh-ins (§19.5), which BW1 rules out. What looked like "bars" are the full-strength vertical risers: they get **demoted** so the eye reads levels, not columns. **Holds** (a value in effect: carry-in, entry to next entry) = 2 px `--primary-60`, round caps; **risers** (the moment of change, not a value) = 1 px `--primary-30`; points on entries unchanged; the stretch since the last entry stays dashed. Dashboard sparkline (§4.12 E) unchanged (too small to matter) | Recommendation, approved 2026-12-18 | §4.4.2, §4.9 BW7, §4.9.2, §6 B2, §17 17 |
| A2 | **Routines: "remove from split" becomes "delete"** | Removing a routine no longer parks it under OTHER ROUTINES. In the routines sheet's **EDIT** mode every row has **DELETE** (two taps); the routine is gone, its workouts keep their data and title (`routine_id` set null). A template over an existing split **replaces** it: the old split's routines are deleted ("TAP AGAIN: REPLACE SPLIT"). OTHER ROUTINES only holds routines the user created outside the split on purpose (editor switch "Part of my split" off) and loses its per-row ADD TO SPLIT button (the switch in the editor does it). Recreating a routine or applying a template again is the way back. Still one split; several splits with one marked active stay a later option (Q10, needs a `splits` table). **No SQL, no RLS change** | Recommendation, approved 2026-12-18 | §4.7, §4.8, §6 S3/S4, §9.5, §12, §13, §17 14–15, §19.2 |

---

## 1. Goal & scope

**Goal:** you see that training works. Every exercise has a page with its records and a chart that draws your progress; a real record gets the gold moment that palette F reserved for it. Today shows the week as a ring: "2 of 3 workouts", gold when you reach your goal. Me opens with a small personal dashboard (consistency, muscle groups, records), and a calendar shows when you trained. Optional routines and one split let you start a planned workout with one tap, while a spontaneous workout stays exactly as easy as in phase 4 (§0.2).

**Done when (PLAN §14):** progress and goal are visible and animated. Concretely: a member sets a weekly goal, sees the ring on Today fill with each saved workout and turn gold at the goal; opens an exercise from Me and sees records, a drawn chart and the session history; sets a PR during a workout and sees the gold chip and the summary's NEW RECORDS; sees the stats dashboard and the calendar; logs a body weight once and sees it carried forward; creates a PPL split from a template and starts "next up" from the start sheet.

| In phase 5 | Out of phase 5 |
|---|---|
| Weekly frequency goal (1–7 per Mon–Sun week, local time) that carries over to later weeks, goal history, goal sheet, "goal changed" markers | Time-based goals (minutes per week). Times stay an optional device setting (spec 06 §4.8) |
| Goal ring on Today (replaces the ring removed in phase 4), celebration in gold by the exact rule of §9.6 | Weekly streaks, badges (later, Q4) |
| Past weeks: "GOAL MET" check; training calendar sheet (month grid) | Push notifications, reminders (also none for body weight) |
| PR definition (Q5), live PR chip, summary NEW RECORDS, PR flags in the exercise history | PR tags on Today cards and in the workout detail sheet (later; the data is derivable) |
| Exercise detail sheet: records, chart (metric + range), history, edit/archive own exercises | Comparing exercises, 1RM calculator, muscle recovery estimates, body diagram heatmap (§19.4) |
| Me: stats dashboard (5 blocks, §4.12), EXERCISES list, Weekly goal, Routines, Body weight cards; placeholders removed | Crew stats (phase 6), Wrapped (phase 7), time-of-day / weekday statistics (Wrapped material) |
| Routines (saved exercise lists with planned sets) and one split with "next up"; templates PPL / Upper-Lower / Full body; **all optional** (§0.2) | Several splits at once (may be revisited, Q10), weekday schedules, periodisation, auto-progression of weights, "update routine?" / "save as routine?" prompts |
| START FROM row: routine chips before REPEAT LAST (only when routines exist) | Starting a routine from anywhere except the start sheet |
| Sparse body weight log (dated entries, edit, delete, step chart, owner-only); volume uses the last known value at the workout date | Body weight goals, body fat, BMI, trend smoothing / moving averages, per-exercise body weight factors (spec 06 §9.4) |
| Custom chart components (SVG + GSAP): line chart (exercises), step chart (body weight), bar charts (dashboard), calendar grid | Editing saved workouts (still later, spec 06 §4.7) |

**Data model changes (§7):** new tables `weekly_goals` (history, a row is valid from its week on), `routines`, `routine_exercises`, `body_weight_log`; new column `workouts.routine_id`; `save_workout` replaced in place (same signature, reads `routine_id`); `workout_summaries` replaced in place (same signature, body weight as of the workout date); new functions `set_weekly_goal`, `save_routines`, `set_split_order`, `save_body_weight`, `delete_body_weight`, `body_weight_at`, `sync_current_body_weight`, `e1rm_kg`, `exercise_progress`, `exercise_records`, `training_weeks`, `muscle_group_sets`, `recent_records`. `workouts.body_weight_kg` (spec 06 snapshot) is no longer read; the backfill turns existing snapshots into log entries. One migration file `20261218000500_progress_goals.sql`.

**RLS impact (§8):** every new table is owner-only (read and write), no admin exception, nothing crew-readable. `weekly_goals` is written only through `set_weekly_goal` (security definer, current week only), so past goals cannot be rewritten (fairness for phase 6). Routines and body weight use security-invoker RPCs for atomicity; RLS still filters. All new read functions (incl. the dashboard's) are security invoker and return only the caller's rows. Volume that includes body weight stays owner-only; phase 6 must not use `exercise_progress`, `workout_summaries` or `training_weeks` volumes (spec 06 §8.1 note).

---

## 2. User flows

### 2.1 Set a weekly goal (first time)
1. Today shows, above START WORKOUT, a card **WEEKLY GOAL** · "How many workouts a week?" · "2 workouts this week" · **SET GOAL**.
2. SET GOAL (or tap on the card) → **Weekly goal** sheet (`/today/goal`): a big stepper "WORKOUTS PER WEEK" at **3**, hint "Monday to Sunday. Every saved workout counts." and "Counts for this week and every week after, until you change it."
3. **SAVE GOAL** → label morphs to SAVED → the sheet closes → Today's card becomes the **ring**: "2 / 3", "1 more to reach your goal.", below it the quiet note "Goal set this week." The ring draws from 0 to 2/3.
4. Next Monday the ring shows 0 / 3 without any action: the goal carried over. The note is gone (nothing changed that week).

### 2.2 Reach the goal
1. Save the third workout of the week → Today: the new card slides into THIS WEEK (spec 06 F20), the ring fills to 3/3, turns **gold**, pulses strongly, a gold light ring and sparks radiate out, "GOAL REACHED" builds letter by letter and the line reads "Goal reached." (G3). The week header gets "GOAL MET".
2. A fourth workout: ring stays full and gold, "Goal reached · 1 extra." No second celebration.
3. Next Monday: a new week, ring back to 0 / 3 in chalk; last week's header shows "LAST WEEK · 4 WORKOUTS · GOAL MET".

### 2.2.1 Change the goal mid-week (Q2)
- **Lower into "met":** goal 4, two workouts saved. Lower to 2 → the ring turns gold quietly (G4), caption "Goal reached.", note "Goal changed this week · was 4". No pulse, no haptic. Save a third workout → **G3 plays** ("Goal reached · 1 extra."): reached by training.
- **Raise after celebrating:** goal 3, three workouts, celebrated. Raise to 4 → ring turns chalk "3/4", "1 more to reach your goal.", note "· was 3". Save the fourth → **G3 plays again** (a higher goal reached by training).
- **Raise, then lower back:** goal 3 celebrated, raise to 4, lower to 3 → gold quietly (G4), no second celebration. The net change is zero, so the row is removed and the note disappears (§7.2).
- Last week's header later reads "LAST WEEK · 3 WORKOUTS · GOAL MET" with a second line "Goal changed to 2 (was 4)".

### 2.3 Set a PR
1. Bench press, last best 100 kg. Log 102.5 × 3 → hold completes (chalk check, spec 01 §9.4), then the new chip appears **gold**: "2 · 102.5 × 3 · PR"; VoiceOver: "Set 2 logged. New record: heaviest weight, 102.5 kilograms."
2. FINISH → summary: stats count up as before, then **NEW RECORDS**: "Bench press · NEW PR · Heaviest 102.5 kg (was 100)".
3. Later in Me → EXERCISES → Bench press: the chart's gold point is that session.

### 2.4 Create a split from a template, start "next up"
1. Me → **Routines** → empty state → template chip **PUSH / PULL / LEGS** → three routines "Push", "Pull", "Legs" appear under YOUR SPLIT (Push marked NEXT).
2. Optional: tap "Push" → routine editor: rename, add/remove/reorder exercises, planned sets → SAVE ROUTINE.
3. Today → START WORKOUT → START FROM shows **PUSH · NEXT**, PULL, LEGS, REPEAT LAST. Tap PUSH → the selection fills with its exercises → START WORKOUT · 5. Title field on the summary is pre-filled "Push".
4. After saving, the next start sheet shows **PULL · NEXT** first.

### 2.5 Look at an exercise's progress
Me → EXERCISES → Bench press → detail sheet: RECORDS tiles, chart (STRENGTH, 3M) draws itself, the latest point is selected and its value shows above the chart; scrub with a finger or ‹ / › to other sessions; HISTORY below lists sessions with their sets, PR sessions tagged; tap a session → its workout detail sheet.

### 2.6 Log body weight (only when it changes)
1. First time: Me → **Body weight** → "No entries yet. Add your weight once; it counts until you enter a new one." → stepper empty, type "78,5", date "Today" → **SAVE ENTRY** → big "78.5 KG · since today"; the list shows "Today · 78.5 kg".
2. Weeks later the user feels lighter: Me → Body weight → the stepper is prefilled with 78.5 → tap − once (78.0, step 0.5) or tap the number and type "77,8" → SAVE ENTRY. The step chart shows a flat line at 78.5 from the first entry, a step down to 77.8 today.
3. Forgot to note it last Tuesday: change the date field to Tuesday → SAVE ENTRY. Workouts from Tuesday on now count with that value (§9.7); older workouts keep theirs.
4. A typo: tap the entry in the list → the form switches to edit (value + date) → SAVE CHANGES, or DELETE (two-tap).
5. No reminders ever. If the last entry is old, the sheet only states it ("since 3 Mar").

### 2.7 Look at the calendar (Q3)
Today → **CALENDAR** (next to RECENT) or Me → dashboard CONSISTENCY → **Training calendar** sheet: the current month draws in (trained days as small chalk dots, met weeks as a band). The current week is selected below the grid: "WEEK 51 · 14–20 DEC · 3 WORKOUTS · GOAL MET", the goal note if it changed, and the week's workouts as rows (tap → workout detail). Swipe the grid right (or ‹) for November. Tap a day in another week → that week's detail.

### 2.8 Look at the stats (Q9)
Me opens with the dashboard: CONSISTENCY (12 bars, the dashed goal line), LAST 4 WEEKS tiles, MUSCLE GROUPS bars (THIS WEEK / 4-WEEK AVG), RECENT RECORDS (newest with a gold NEW badge if from the last 7 days), BODY WEIGHT tile (if entries). The first time per app session the blocks build in; later visits are static. Tap a record → exercise detail; tap the body weight tile → body weight sheet; tap CONSISTENCY → calendar.

### 2.9 Spontaneous workout (unchanged, §0.2)
Today → START WORKOUT → the start sheet opens with an empty selection, the exercise list as in phase 4 → pick exercises → START WORKOUT · 3. With routines, START FROM additionally shows routine chips; ignoring them changes nothing. The workout counts for the goal, stats and calendar like any other.

---

## 3. Routes & navigation

### 3.1 New sheets (additions to `src/app/sheets.ts`)

Sheets stay **one level** (spec 02 §6.1): opening a sheet from inside a sheet **swaps** it (replaces the history entry, `fast` crossfade). Where a sheet leads into another, the target has a visible "‹ BACK" button that swaps back, because system back would skip to the tab.

| Id | Path (relative to the tab) | Title | Opened from |
|---|---|---|---|
| `goal` | `goal` | "Weekly goal" | Today goal card / ring; Me → Weekly goal card |
| `exercise` | `exercise/:id` | exercise name from the catalog cache, else "Exercise" | Me → EXERCISES row; workout detail sheet (swap, exercise name) |
| `routines` | `routines` | "Routines" | Me → Routines card; routine editor "‹ ROUTINES" (swap) |
| `routine` | `routine/:id` (`new` = new routine) | routine name, or "New routine" | Routines sheet row / NEW ROUTINE (swap) |
| `body-weight` | `body-weight` | "Body weight" | Me → Body weight card; Me dashboard BODY WEIGHT tile; Profile sheet row (swap) |
| `calendar` | `calendar` (query `?m=2026-12`, written with `replace`, so month changes add no history entries and a reload keeps the month) | "Training calendar" | Today → CALENDAR button next to RECENT; Me dashboard CONSISTENCY block |

Unknown or foreign ids (`exercise/:id`, `routine/:id`) → "This exercise doesn't exist anymore." / "This routine doesn't exist anymore." (RLS returns nothing).

Back from the exercise detail opened via a workout detail goes to the tab (swap semantics); the exercise sheet shows **‹ WORKOUT** in that case (it knows its origin from `location.state.from = { sheet: 'workout', id }`), which swaps back. Same for routine editor → "‹ ROUTINES", body weight from Profile → "‹ PROFILE", and a workout detail opened from the calendar → "‹ CALENDAR" (`state.from = { sheet: 'calendar', month }`, swaps back to the same month).

### 3.2 `LINKS.md` (coder updates it, §15)
New rows: **Weekly goal** `/today/goal`; **Training calendar** `/today/calendar` (also `/me/calendar`, "`?m=2026-12` opens a month"); **Exercise detail** `/me/exercise/<id>`; **Routines** `/me/routines`; **Routine editor** `/me/routine/<id>` ("`new` for a new one"); **Body weight** `/me/body-weight`. Update Today ("weekly goal ring, start/resume workout, recent workouts by week, calendar") and Me ("stats dashboard, profile, weekly goal, routines, body weight, exercises with progress, invites for the admin"). Remove the Demo sheet mention for Me (it stays for Crew).

---

## 4. Screens

All screens use only tokens, `type-*` utilities and existing components (`Button`, `Card`, `Stepper`, `RollingNumber`, `ProgressRing`, `TextField`, `Switch`, `ArmedButton`, `MorphLabel`, `SheetShell`). One chalk-filled (primary) button per view. Touch targets ≥ 48 px. **Gold budget (spec 01 §3.2.2):** outside the summary (a celebration screen) at most **one** gold element is visible at a time; each screen below names its one gold element.

### 4.1 Today (changes to spec 06 §4.1)

| Block | Content |
|---|---|
| Goal block (new, above the CTA; in the aside on wide tiers) | **Goal set:** `Card pressable` → `openSheet('goal')`, `aria-label="Weekly goal: 2 of 3 workouts this week. Change goal"`. Left: `ProgressRing size="m"` (120 px), center `display-m` "2/3" (tabular; over the goal "4/3"), `tone="accent"` once reached. Right: `label` `--text-mid` "THIS WEEK", `body-m` `--text-hi` caption (below), `body-s` `--text-low` "Goal: 3 a week". **No goal (Q1):** `Card` with `label` "WEEKLY GOAL", `title-s` "How many workouts a week?", `body-s` `--text-low` "2 workouts this week" (0: "No workouts yet this week"), **SET GOAL** (`secondary s`) → `openSheet('goal')`. The goal was removed on purpose → the same card (it is small and dismissible only by setting a goal; see §13 for "remove goal") |
| Goal note (Q2, under the caption, only when the goal changed this week) | `body-s` `--text-low`, one line: first goal "Goal set this week." · changed "Goal changed this week · was 3" · removed (shown in the no-goal card under its title) "Goal removed this week · was 3". Derived from the goal history (§9.1 `goalChange(rows, week)`); no row for this week = no note |
| Caption | 0 done: "3 workouts to go." · remaining 1: "1 more to reach your goal." · remaining n: "n more to reach your goal." · reached: "Goal reached." · over: "Goal reached · 1 extra." / "· 2 extra." No day countdowns, no "only 2 days left" (no pressure) |
| Count | Saved workouts of the current local week (`week_start` = Monday of `useToday()`) **plus** pending outbox items of that week (they are done, just not uploaded). The open draft does **not** count until it is saved. Rejected outbox items do not count |
| Week section headers | Unchanged text (spec 06 §4.1, P4). New: a week whose count ≥ its goal (§9.1 goal lookup) gets ` · GOAL MET` with a 12 px chalk check icon (`--text-mid`, `aria-hidden`; the text says it). Missed weeks: unchanged (Q3). **Goal changed in that week** (past weeks only; the current week shows it in the ring card): a second line under the header, `body-s` `--text-low`, "Goal set to 3" / "Goal changed to 4 (was 3)" / "Goal removed (was 3)". Weeks without workouts are not listed in RECENT (spec 06), so their change is only visible in the calendar |
| RECENT heading | Spec 06 heading plus, right-aligned on the same line, **CALENDAR** (`ghost s`, 48 px hit area) → `openSheet('calendar')` (§0.1 P4) |
| CTA, cards | Unchanged. START WORKOUT stays the one primary action (§0.2) |

**Gold on Today:** only the ring at ≥ 100 %.

**Wide tiers:** the goal block sits in the sticky aside above the upload queue card and the CTA.

### 4.2 Weekly goal sheet (`/:tab/goal`, `GoalSheet.tsx`)

| Block | Content |
|---|---|
| Stepper | `Stepper layout="row"` "WORKOUTS PER WEEK", `display-xl`, step 1, min 1, max 7, start value = current goal or 3. ± with auto-repeat off (7 steps max). Tap-to-type off (range too small to need it) |
| Hint | `body-s` `--text-low`: "Monday to Sunday, your local time. Every saved workout counts, whatever you trained." Second line (`body-s` `--text-mid`, the carry-over rule in plain words, Q1): "Counts for this week and every week after, until you change it. Earlier weeks keep their goal." |
| Current state (only with a goal) | `body-s` `--text-low`: "Your goal since 2 Nov: 3 a week." (the `week_start` of the row in effect, so the carry-over is visible) |
| Save | **SAVE GOAL** (`primary l`), disabled while the value equals the current goal; `loading`; success → `MorphLabel` SAVED (A8), after `sequence.focus.savedHold` close the sheet. Live region "Weekly goal saved: 3 workouts a week from this week on" |
| Remove | Only with a goal: **REMOVE GOAL** (`ghost s`), two-tap (`ArmedButton`, "TAP AGAIN TO REMOVE", 3 s) → `set_weekly_goal(null, …)` → close |
| Offline / error | `body-s` error under the button: "Couldn't save. Check your connection." Value stays |

No gold in this sheet. No routine or split hint (goals and routines are independent, §0.2).

### 4.3 Me (`src/features/me/MePanel.tsx`)

Order top to bottom: header → **STATS dashboard** (§4.12) → cards → EXERCISES.

| Block | Content |
|---|---|
| Header | Unchanged (avatar, name, @username) |
| STATS | §4.12 |
| Cards (`card-grid`) | **Profile** (unchanged) · **Weekly goal** meta `body-s` `--text-low` "3 a week, every week" / "Not set" → `goal` · **Routines** meta "Optional · Push / Pull / Legs · next: Pull" (split names joined with " / ", max 3 then "…"), or "Optional · 4 routines", or "Optional · saved exercise lists" → `routines` · **Body weight** meta "78.5 kg · since 15 Dec" / "Not set" → `body-weight` · **Invites** (admin, unchanged) |
| EXERCISES (new section) | `display-s` "EXERCISES". Muscle filter chip row (as in the picker, spec 06 §4.3; only groups that have at least one listed exercise; single select; ALL first). Rows (56 px, full-width buttons): name `title-s`, meta `body-s` `--text-low` by kind: weighted "14 sessions · best 102.5 × 3"; bodyweight "9 sessions · best 15 reps" (with extra weight "best +20 kg × 5"); timed "6 sessions · best 1:30". Right: `body-s` `--text-low` relative date of the last session ("Today", "Tue 15 Dec"). Order: last session newest first. Custom exercises carry `label-s` "YOURS" |
| Show all | Below the list: **SHOW ALL EXERCISES** (`secondary m`, `aria-pressed`) toggles in the never-done exercises (meta "Not done yet", grouped after the done ones, alphabetical) and, at the end, own **archived** exercises under a `label` "ARCHIVED" header |
| Empty | No sessions at all: `body-m` `--text-mid` "Your exercises show up here after your first workout." + the SHOW ALL toggle |
| Loading / offline | Rows from caches (`mova.exercises` + `mova.records`, §10) at once; without cache 6 placeholder rows; offline without cache "Can't load exercises. Check your connection." + TRY AGAIN |

**Removed:** `ME_ROWS` (Exercises, Goals demo rows), `Filler` in Me (§11). **Gold on Me:** at most one element, the NEW badge of the newest record in the dashboard (§4.12 D).

### 4.4 Exercise detail sheet (`/:tab/exercise/:id`, `ExerciseDetailSheet.tsx`)

#### 4.4.1 Layout (top to bottom)

| Block | Content |
|---|---|
| Back (only when opened from a workout detail) | **‹ WORKOUT** (`ghost s`) → swap back to `workout/:id` |
| Meta | `body-m` `--text-mid` "Chest · Weights" ("Bodyweight", "Time"; with extra weight "Bodyweight + kg"); `label-s` "YOURS" for custom; "ARCHIVED" for archived |
| RECORDS | Tiles in a row (`display-s` value, `label` caption, `body-s` `--text-low` sub-line), wrap on narrow widths. **Weighted:** HEAVIEST "102.5 KG" / "× 3 · 15 Dec"; STRENGTH "116.5 KG" / "est. 1RM · 2 Dec" (rounded to 0.5 kg for display, §9.2); SESSIONS "14". **Bodyweight:** MOST REPS "15" / date; if it ever had extra weight: HEAVIEST EXTRA "+20 KG" / "× 5 · date"; SESSIONS. **Timed:** LONGEST "1:30" / date; SESSIONS. All chalk. Hidden when there are no sessions |
| CHART | §4.4.2 |
| HISTORY | `display-s` "HISTORY". One block per session, newest first: `label` `--text-mid` date ("TUE 15 DEC · WEEK 51"), `body-m` tabular sets ("80 × 8, 82.5 × 8, 82.5 × 6" / "12, +10 kg × 8" / "0:45, 1:00"), and if the session set a record: `label-s` "PR" chip (1 px chalk outline, `--text-hi`; **not** gold, budget). The whole block is a button → swap to `workout/:id` (`aria-label="Workout on Tuesday 15 December, 3 sets. Open"`). First 10 sessions, then **SHOW MORE** (`secondary m`) adds 10 |
| Manage (own exercises only, Q14) | §4.4.4 |
| Empty (no sessions) | `body-m` `--text-mid` "No sessions yet. Log it in a workout to see your progress here." Records, chart and history hidden |
| Loading / error | Records and history from `mova.records` / cached progress (§10) if present; otherwise 3 placeholder blocks. Error: "Couldn't load this exercise." + TRY AGAIN |

**Gold in this sheet:** only the chart's record point (one per chart).

#### 4.4.2 Chart block

```
 STRENGTH  HEAVIEST  VOLUME            ← metric (segmented, secondary s, aria-pressed)
 TUE 15 DEC · 116.5 KG        ‹  ›     ← readout (label + display-xs) + step buttons (48 px)
 ┌──────────────────────────────────┐
 │ 120 ┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄ │  gridlines --primary-20, labels label-s --text-low
 │         ●───●        ◆ (gold)    │  line --primary-60 2 px, points --primary-80
 │ 100 ┄●─┘     └──●──●┘   └──◉     │  ◉ = selected (chalk ring), latest point --primary
 │ SEP                         DEC  │  x labels: first and last month of the range
 └──────────────────────────────────┘
 3M   1Y   ALL                        ← range (segmented, secondary s)
```

| Part | Spec |
|---|---|
| Metrics (Q7) | **Weighted:** STRENGTH = best e1RM of the session (default) · HEAVIEST = top weight · VOLUME = session volume. **Bodyweight:** REPS = most reps in a set (default) · EXTRA KG (only if any session has added weight) · VOLUME (includes the body weight snapshot, owner-only). **Timed:** TIME = longest hold (only metric, no segmented control). Unit in the readout ("KG", "REPS", time "1:30") |
| Ranges (Q8) | 3M (default) / 1Y / ALL. Opens on ALL when 3M has fewer than 2 points. The range is remembered per sheet visit only |
| Scales | x = **time** (dates, so gaps are honest), from the range start (or the first session for ALL) to today. y = min/max of the visible points padded by 10 %, three "nice" gridlines (1, 2, 2.5, 5 × 10ⁿ steps). VOLUME and KG values formatted per spec 06 §9.4 |
| Marks | Straight segments, **no smoothing** (smoothing invents values). Points r 4 `--primary-80`; latest point r 5 `--primary`; the **record point** (the first session that reached the all-time best of the shown metric, ties → the earliest) r 6 `--accent` (only for STRENGTH, HEAVIEST, REPS, EXTRA KG, TIME; VOLUME is not a record, Q5, so no gold there). Points outside the range are not drawn; the line is clipped at the left edge |
| Selection | Default: the latest point. Selected point: 2 px `--primary-text` ring r 9 + a vertical 1 px `--primary-40` line. Readout shows its date + value (+ for HEAVIEST "× 3"). The ‹ / › buttons step to the previous / next point (disabled at the ends) |
| Size | Full sheet-body width, height 200 px (compact) / 240 px (medium+). Plot inset left 40 px for y labels |
| One point | A single point centred vertically, readout shown, `body-s` `--text-low` under the chart: "One more session to draw a line." |
| Implementation | `src/components/LineChart.tsx`: plain SVG + GSAP (PLAN §3), props `points: { x: string /* date */; y: number; id: string }[]`, `recordId?`, `selectedId`, `onSelect`, `format(y)`, `ariaLabel`, **`curve: 'linear' \| 'step'`** (default linear), `carryIn?: number` (step only: value at the range start), `extendToToday?: boolean` (step only: dashed `--primary-40` 1.5 px segment from the last point to today), `minSpan?: number` (y range at least this wide; body weight 4). Exported twice for readability: `LineChart` and `StepChart = (p) => <LineChart curve="step" … />`. Step path = step-after (horizontal to the next x, then vertical). **Step styling (v3, A1):** the step path is drawn as a thin **base** (1 px `--primary-30`, carries the risers and is the B2 draw target) plus one **hold** segment per value in effect (carry-in → first entry, entry → next entry) on top: 2 px `--primary-60`, `stroke-linecap: round`. Risers are therefore only the thin base. The dashed last stretch is unchanged |

#### 4.4.3 Chart interaction
- **Tap** on the plot selects the nearest point by x.
- **Horizontal scrub:** a pointer that moves horizontally (axis lock 10 px, 30° rule from `gesture.ts`) moves the selection to the nearest point under the finger, live. Vertical movement scrolls the sheet body (`touch-action: pan-y`); the plot carries `data-sheet-drag-ignore` so a sheet drag never starts on it. Mouse: click and drag also scrub (bounded control).
- **Button alternative:** ‹ / › next to the readout; the HISTORY list shows every value as text.
- **Keyboard:** the plot is focusable (`tabIndex=0`, `role="group"`, `aria-roledescription="chart"`); ← / → step, Home / End jump to first / latest.

#### 4.4.4 Manage own exercises (Q14)
At the end of the sheet, own exercises only, after a `--line` divider:
- **EDIT** (`secondary s`) → inline form (reuse `CreateExerciseForm` in an `edit` mode): name (`maxLength 40`), muscle group chips. Type and "+ kg" are shown read-only ("Type can't change after creation: saved sets depend on it."). **SAVE** (`secondary m`) / **CANCEL** (ghost m). Duplicate name → "You already have an exercise with this name."
- **ARCHIVE** (`ghost s`, two-tap "TAP AGAIN TO ARCHIVE") with `body-s` `--text-low` "Archived exercises leave the picker. Routines start without them. Your history stays." Archived → the button becomes **UNARCHIVE** (`secondary s`, one tap).
- Needs a connection; offline: "Can't change exercises offline."
- Global exercises show no manage block.

### 4.5 Focus screen additions (spec 06 §4.4): the live PR moment (Q6)

| Part | Spec |
|---|---|
| Detection | On hold completion (and on SAVE CHANGES of an edited set), `records.ts` (§9.2) compares the set with the exercise's best **before this workout** (`mova.records`) and with the earlier sets of this workout |
| Chip | The set chip that currently holds this workout's record for any PR type is shown **gold**: `--accent-20` background, `--accent` text and 1 px `--accent` border, text "2 · 102.5 × 3 · PR". At most one gold chip per exercise (the best one); when a later set beats it, the earlier chip turns back to a normal chalk chip (no "PR" suffix). Edit / delete recompute it |
| Announcement | The hold's `announcement` becomes "Set 2 logged. New record: heaviest weight, 102.5 kilograms." (types: "heaviest weight", "estimated one-rep max", "most reps", "heaviest extra weight", "longest hold"; with two types the first in that order) |
| Haptics | `haptics.success()` (Android only) when the gold chip appears |
| Not shown | No gold on the hold button (spec 01 §9.8), no badge in the label row, no overlay. A missing records cache (new device, offline) → no live PR (silent); the summary may still find it after refreshing online |

**Gold on the focus screen:** at most the one gold chip of the visible exercise.

### 4.6 Summary additions (spec 06 §4.6)

| Block | Content |
|---|---|
| NEW RECORDS (new, between stats and per-exercise rows; only if ≥ 1 PR) | `display-s` "NEW RECORDS". One row per exercise with PRs: name `title-s`, then a gold badge **NEW PR** (`--accent` fill, `--accent-ink` `label-s`), then one `body-m` line per PR type: "Heaviest 102.5 kg × 3 (was 100)", "Est. 1RM 116.5 kg (was 112.5)", "Most reps 15 (was 12)", "Extra weight +20 kg (was +15)", "Longest hold 1:30 (was 1:15)". The new value in `--accent`, "(was …)" in `--text-low` |
| Per exercise | Unchanged ("vs last time" chalk, spec 06 §9.4) |
| Closed mode | NEW RECORDS is shown (the records are real) but uses the reduced animation (no reward for a forced close, spec 06 F18) |
| Refresh | If `mova.records` is older than this app session and the device is online, the summary refreshes it once in the background; NEW RECORDS updates in place (no animation beyond the normal entrance if it was not shown yet) |

The summary is a celebration screen: several gold badges are allowed here.

### 4.7 Routines sheet (`/:tab/routines`, `RoutinesSheet.tsx`)

| Block | Content |
|---|---|
| Intro (only when there are no routines) | `body-m` `--text-mid`: "Optional. Routines are saved exercise lists you can start with one tap. Put them in a split and MOVA suggests the next one. You can always start a workout without one." (§0.2) |
| YOUR SPLIT (only if ≥ 1 routine in the split) | `label` "YOUR SPLIT", then rows in rotation order: name `title-s`, meta `body-s` `--text-low` "5 exercises · Chest, shoulders, triceps" (top 3 muscle groups by planned sets), the next one carries `label-s` "NEXT" (chalk outline). Row tap → swap to `routine/:id`. Edit mode: see EDIT below |
| EDIT (v3, A2) | **EDIT** / **DONE** (`ghost s`, `aria-pressed`) in the heading row of the first list section shown (YOUR SPLIT, else OTHER ROUTINES). Edit mode gives **every** row (split and other): split rows ↑ / ↓ (48 px; no drag handle, decided after the phase 4 iPhone test: the buttons are the complete path, drag reorder is logged in `docs/NEXT.md`), and all rows **DELETE** (`ArmedButton`, `danger s`, label "DELETE", armed "TAP AGAIN", 3 s; `aria-label="Delete Push"`). Delete = `deleteRoutine` (§9.1): the routine and its exercise list are gone, workouts keep their data and title. Live region "Push deleted."; focus moves to the next row's name button, else the previous one, else the EDIT button; when no routines are left edit mode ends and the intro shows. There is **no** "remove from split but keep" in the sheet any more (it parked routines under OTHER ROUTINES, which the user found cluttered); that path is the editor switch (§4.8) |
| OTHER ROUTINES (only if any) | Routines created outside the split on purpose (editor switch off). Same rows, alphabetical, **no per-row button** (v3: ADD TO SPLIT removed; the editor switch adds a routine to the split) |
| Templates | `label` "TEMPLATES" + chips (`secondary s`): **PUSH / PULL / LEGS**, **UPPER / LOWER**, **FULL BODY**. With an existing split: `body-s` `--text-low` under the chips "A template replaces your split. Its routines are deleted; your workouts keep their history." and the first tap arms: **"TAP AGAIN: REPLACE SPLIT"** (3 s). The second tap deletes the current split's routines (OTHER ROUTINES are untouched), then creates the template's routines (§9.5) and shows them at once |
| New | **NEW ROUTINE** (`primary l`, sticky footer like the picker) → swap to `routine/new` |
| Loading / offline | From `mova.routines` at once; edits need a connection (buttons show "Can't change routines offline." on tap when offline) |
| Limit | 20 routines; at 20 NEW ROUTINE and templates are disabled with `body-s` "20 routines max." |

#### 4.7.1 Templates (Q11)
Defined in `src/features/routines/templates.ts` (client constants keyed by catalog **slugs**, spec 06 §7.3; no DB rows). 3 planned sets each. Missing slugs are skipped.

| Template | Routines → exercises (slugs) |
|---|---|
| PUSH / PULL / LEGS | **Push:** bench-press, overhead-press, incline-dumbbell-press, lateral-raise, triceps-pushdown · **Pull:** deadlift, pull-up, barbell-row, face-pull, dumbbell-curl · **Legs:** squat, romanian-deadlift, leg-press, leg-curl, standing-calf-raise |
| UPPER / LOWER | **Upper:** bench-press, barbell-row, overhead-press, lat-pulldown, dumbbell-curl, triceps-pushdown · **Lower:** squat, romanian-deadlift, leg-press, leg-curl, standing-calf-raise, plank |
| FULL BODY | **Full body A:** squat, bench-press, barbell-row, overhead-press, plank · **Full body B:** deadlift, incline-dumbbell-press, lat-pulldown, lunge, hanging-leg-raise |

Name collisions with existing routines get " 2", " 3" appended.

### 4.8 Routine editor sheet (`/:tab/routine/:id`, `RoutineEditorSheet.tsx`)

| Block | Content |
|---|---|
| Back | **‹ ROUTINES** (`ghost s`) → swap to `routines` |
| Name | `TextField` "Name", `maxLength 40`, required, placeholder "e.g. Push". Duplicate → "You already have a routine with this name." |
| Split | `Switch` row "Part of my split", hint "MOVA suggests split routines in turn." Default **on** for a new routine. v3 (A2): this switch is the only way to move a routine in or out of the split without deleting it; off = it is listed under OTHER ROUTINES and still appears in START FROM |
| Exercises | One row per exercise (64 px): grip handle, name `title-s`, kind meta, planned sets (compact stepper `−` 3 `+`, 1–20), ↑ / ↓ (48 px, labelled), remove ✕ (one tap; nothing logged to lose). Empty: `body-m` "No exercises yet." |
| Add | **+ ADD EXERCISES** (`secondary m`) → the sheet body switches (`fast` crossfade, no URL change) to `ExercisePicker mode="add"` with header **‹ BACK TO ROUTINE** and footer **ADD 2 EXERCISES** (exercises already in the routine show "IN ROUTINE" and are disabled); ADD returns to the editor with the new rows at the end |
| Save | **SAVE ROUTINE** (`primary l`, sticky footer): enabled when name is non-empty, ≥ 1 exercise, and something changed; `loading`; success → `MorphLabel` SAVED, then after `savedHold` swap to `routines` |
| Delete (existing routines) | **DELETE ROUTINE** (`danger s`, two-tap, 3 s) at the end: "Workouts you did with it keep their data and title." |
| Unsaved changes | Kept in module memory per routine id until the app reloads: closing and reopening the editor restores them with `body-s` "Unsaved changes restored." + **DISCARD CHANGES** (ghost s). A reload loses them (rarely used editor; accepted) |
| Limits | 30 exercises per routine (same as a workout) |

### 4.9 Body weight (Q13, reworked in v2)

#### 4.9.1 Requirements

| # | Requirement |
|---|---|
| BW1 | **Sparse by design.** You enter your weight only when it changed or when you feel like it. MOVA never asks for it daily, before or after a workout, and sends **no reminders**. No streaks, no "last weighed 30 days ago!" warnings; an old entry is simply shown with its date |
| BW2 | **An entry = value + date.** Value 30–300 kg on a 0.1 grid ("78,5" and "78.5" both work). Date defaults to **today**, can be set to an earlier day (forgot to note it), never in the future. **One entry per day**; saving on a day that already has one replaces it (the button says so) |
| BW3 | **Carry forward.** Between two entries the earlier value holds. The current body weight = the entry with the latest date. Before your first entry: see §0.1 P1 (recommended: the first entry counts backward) |
| BW4 | **Volume** of a workout uses the **last known value at the workout's date** (entry date ≤ workout date). A new entry today never changes older workouts; a back-dated, edited or deleted entry changes the workouts from its date until the next entry (that is the point of correcting it) (§9.7) |
| BW5 | **Edit and delete** any entry: tap it → change value and/or date → SAVE CHANGES; DELETE ENTRY with two taps. Moving an entry onto a day that has one asks first ("TAP AGAIN: REPLACE 3 DEC") |
| BW6 | **History display:** the current value big, with "since <date>"; a list of entries newest first, each with the change to the previous entry ("−0.5 kg"), neutral chalk, no red / green, no arrows |
| BW7 | **Chart with sparse data:** a **step chart** (flat until the next entry, then a vertical step), never a sloped line between entries (a slope would invent values for days you did not measure). The stretch from the last entry to today is **dashed** ("still counts, no new entry"). Points only on real entries. The y scale spans at least 4 kg so a 0.3 kg change does not look dramatic. No smoothing, no trend line (they need frequent weigh-ins, §19.5). **v3 (A1):** the held values are the strong strokes, the vertical changes thin and quiet (§4.4.2 step styling), so the chart reads as levels, not bars |
| BW8 | **Privacy:** only you can see it. Not the admin, not the crew (phase 6 must never read it), not in Wrapped unless decided later. Local cache cleared on any logout |
| BW9 | **Where it lives:** Me → Body weight card → sheet; Profile sheet shows a row that opens the sheet; the dashboard tile (§4.12 E, if you have entries); the summary hint names the value in use. One place to edit: the sheet |
| BW10 | **Phase 4 snapshot:** `workouts.body_weight_kg` is no longer used for volume. The migration turns existing snapshots into dated log entries (only where the value changed), and the current Profile value into an entry dated today if it differs (§7.4). New workouts do not send a snapshot |
| BW11 | **Offline:** reading works from cache; saving, editing and deleting need a connection (inline error, the typed value stays). No queue (spec 06 §4.9 rule) |
| BW12 | **No gold, no goals, no BMI**, no body fat |

#### 4.9.2 Body weight sheet (`/:tab/body-weight`, `BodyWeightSheet.tsx`)

| Block | Content |
|---|---|
| Back (only from Profile) | **‹ PROFILE** (`ghost s`) |
| Current | `display-l` tabular "78.5 KG" (`RollingNumber`), `body-s` `--text-low` "since Tue 3 Dec" (no entries: `title-s` "No entries yet." + `body-m` `--text-mid` "Add your weight once. It counts until you enter a new one.") Hint `body-s` `--text-low`: "Only you can see it. It counts toward volume on bodyweight exercises." |
| Form (`label` "NEW ENTRY", edit mode: "EDIT ENTRY · 3 DEC") | **Value:** with entries `Stepper layout="row"` "KG", step **0.5**, min 30, max 300, tap-to-type (0.1 grid, spec 06 parsing), prefilled with the current value; without entries a `TextField` "Body weight · kg", `inputMode="decimal"`, placeholder "e.g. 78.5". **Date:** `TextField type="date"` "Date", default today (local), `max` = today, `min` 2000-01-01; `body-s` `--text-low` "Change it if you weighed yourself earlier." **Button:** **SAVE ENTRY** (`primary m`, the one primary of the sheet); when the date already has an entry (and it is not the one being edited) the label is **REPLACE 3 DEC** and needs a second tap (`ArmedButton`, 3 s). `loading`; success → `MorphLabel` SAVED; the form resets to "NEW ENTRY" with the new current value. Edit mode adds **DELETE ENTRY** (`danger s`, two-tap "TAP AGAIN TO DELETE", 3 s) and **CANCEL** (`ghost m`) |
| CHART (≥ 1 entry) | `StepChart` (§4.4.2 component family): ranges 3M / 1Y / ALL, opens on **1Y** (entries are sparse); if 1Y holds fewer than 2 entries it opens on ALL. The value in effect at the range start is carried in from the left edge (no point there). Readout "TUE 3 DEC · 78.5 KG", ‹ / › step between entries. With 1 entry: a flat dashed line from the entry to today + `body-s` "One entry so far. It counts until you add a new one." **Chalk only** |
| ENTRIES | Rows (56 px, full-width buttons) newest first: `title-s` tabular "78.5 kg", `body-s` `--text-low` "Tue 3 Dec 2026 · −0.5 kg" (the oldest: "first entry"); tap → edit mode for that entry (row gets `--surface-2` background, form scrolls into view). `aria-label="78.5 kilograms on Tuesday 3 December 2026, 0.5 less than before. Edit"`. First 30, then SHOW MORE |
| Offline / error | "Couldn't save. Check your connection." under the button; the form keeps its values. Server `date_in_future` → "The date can't be in the future." |

**Gold:** none.

**Profile sheet change:** the body weight form (spec 06 §4.9) is replaced by a row button "Body weight · 78.5 kg ›" ("Not set ›") (`secondary m`, full width) → swap to `body-weight` with `state.from = profile`.

**Summary (spec 06 §4.6) text changes:** "Volume includes your body weight of 78.5 kg (since 3 Dec)." (the value in effect at the workout date, §9.7). Without any entry: "Add your body weight in Me → Body weight to count it in volume."

### 4.10 Start sheet: START FROM row (spec 06 §4.3, §4.3.1)

| Part | Spec |
|---|---|
| Order | 1. the split's **next** routine: chip "PUSH" + `label-s` "NEXT" + `body-s` `--text-mid` "5 exercises". 2. the other split routines in rotation order, starting after the next one (wraps). 3. other routines, alphabetical. 4. **REPEAT LAST** (unchanged, last) |
| Chip | `secondary s`, 48 px hit area, routine name in the button label; `aria-label="Start from Push, next in your split, 5 exercises"` |
| Overflow | Compact tier: one horizontal scrolling row (no wrap), scroll snaps to chip starts, `data-sheet-drag-ignore` not needed (horizontal). Medium+: wraps |
| Tap | Exactly like REPEAT LAST (spec 06 §4.3): the selection becomes the routine's exercises in order with its planned sets; archived / missing exercises are skipped (live region "4 exercises selected from Push. 1 archived exercise skipped."); the row hides; START stays the one primary action |
| All exercises missing | The chip is not shown |
| No routines | Row as in phase 4 (REPEAT LAST only). No "create routine" chip (routines are set up in Me) |
| Selection on open | **Always empty**, also with a split (NEXT is a label, never preselected). The exercise list below (search, recent, muscle filter) is exactly phase 4 (§0.2) |

### 4.11 Training calendar sheet (`/:tab/calendar`, `CalendarSheet.tsx`) (Q3)

**Purpose:** see at a glance when you trained and which weeks met your goal, month by month, and jump into any workout. Information, not pressure: missed weeks look exactly like weeks without a goal.

```
 ‹   DECEMBER 2026   ›          TODAY      ← header (‹ › 48 px; TODAY only when not on the current month)
 M   T   W   T   F   S   S                 ← label-s --text-low, aria-hidden
             ·   ·   ·   ·   ·   ·         ← blank cells outside the month
 1  (2)  3  (4)  5   6   7                 ← (n) = trained: 6 px chalk dot under the number, number --text-hi
╭8   9 (10) 11 (12) 13 (14)╮               ← band = goal met (--primary-20, full row, radius-full)
 15 ((16)) 17 [18] 19  20  21              ← ((n)) = 2+ workouts (gold dot, v3); [n] = today (faint outline, v3)
 ▭ Goal met   • Trained   • 2+ workouts    ← legend, body-s --text-low (second dot gold, v3)
 WEEK 51 · 14–20 DEC                       ← week detail of the selected week
 1 workout so far · goal 3                 ← current week; past met: "3 workouts · goal met"
 Goal changed this week · was 4            ← only if changed
 [ Push · Tue 16 Dec · 18 sets ]           ← workout rows → workout detail
```

| Part | Spec |
|---|---|
| Header | ‹ / › `ghost` icon buttons 48 px (`aria-label` "Previous month" / "Next month"), month title `display-s` (polite live region on change), **TODAY** (`ghost s`) when another month is shown. › is disabled on the current month, ‹ on the first month (12 months back from the current month; earlier months are simply empty) |
| Grid | `role="grid"`, Monday first, one row per week touching the month (4–6), 7 columns; cell height 48 px, width = content width ÷ 7 (≈ 47 px at 375 px), so every cell is a ≥ 44 × 48 target. Days outside the month: empty cells, but the row still represents the whole week. **Trained:** a 6 px dot `--primary` centred below the number (bottom inset 4 px, like the band), number `label` tabular `--text-hi`. **2+ workouts (v3, U2):** the same dot in `--accent`; no ring, no disc (colour alone, by user decision; the aria-label has the count). **Not trained:** number `body-s` `--text-mid`. **Future days:** `--text-low`, not focusable. **Today (v3, U1):** the selection outline's shape (2 px, radius-s) in `--primary-50`, static (no K4 fade), replacing the old 4 px dot; when today is selected the normal full outline shows instead. Pending outbox workouts count as trained (like the ring) |
| Goal band | A week whose count ≥ that week's goal (goal history, §9.1) gets a band behind its cells: `--primary-20`, radius-full, inset 4 px top / bottom, spanning the row's in-month days. Weeks without a goal or missed: no band. The current week gets the band only once met. **No gold on bands** (many met weeks would break the gold budget; gold stays for the live moment on Today). v3 (U2): the only gold in the calendar is the 2+ workouts dot (user decision) |
| Legend | One line below the grid, `body-s` `--text-low`, small samples: band "Goal met", chalk dot "Trained", **gold dot "2+ workouts"** (v3) |
| Selection | Tap a past or today cell → that cell gets a 2 px `--primary-text` outline (radius-s) and the week detail shows its week. Default selection: today (current month) or the 1st (other months) |
| Week detail | `label` "WEEK 51 · 14–20 DEC". Line `body-m`: current week with goal "1 workout so far · goal 3" (met: "3 workouts · goal met"); past met: "3 workouts · goal met"; past missed or no goal: "2 workouts" (never "of 3", Q3); none: "No workouts this week." Goal note (`body-s` `--text-low`) if the goal changed in that week (Q2): "Goal set to 3" / "Goal changed to 4 (was 3)" / "Goal removed (was 3)". Then the selected day's workouts as compact rows (title or auto title, `body-s` "18 sets · 4250 kg", volume hidden at 0) → swap to `workout/:id` with `state.from = { sheet: 'calendar', month }` |
| Data | `workout_summaries_between(gridStart, gridEnd)` (§7.6) for the visible grid (Monday of the first row … Sunday of the last), merged with pending outbox items; goals from `mova.weeklyGoal`. Months already loaded are cached for the session (§10) |
| Loading / offline | The grid's dates render at once; dots and bands appear when the data arrive (K1). Offline without cache: `body-s` "Can't load this month. Check your connection." + TRY AGAIN; the dates stay visible |

**Gold:** only the 2+ workouts dots (v3, U2; a user-made exception to the one-gold-element budget, because the calendar is a look-back screen, not a live moment).

### 4.12 Stats dashboard on Me (`src/features/stats/`) (Q9)

**Purpose:** answer three questions a lifter actually has, at a glance: *Am I showing up?* (consistency), *Am I training everything I want to?* (muscle balance), *Am I getting stronger?* (records). Plus a quiet body weight tile. Chosen from research §19.4; everything else (recovery estimates, body diagrams, weekday trivia, streak counters) is deliberately out.

Layout: `display-s` "STATS" heading; compact = one column; medium+ = `card-grid` two columns (A | B, C | D, E). Each block is a `Card`. Numbers tabular. Chalk only, except one gold badge (D).

| Block | Content |
|---|---|
| **A · CONSISTENCY** (`Card pressable` → `calendar`) | `label` "CONSISTENCY", `body-s` `--text-low` "Workouts per week, last 12 weeks". Big `display-m` "2.6" + `label` "PER WEEK" (average over the shown weeks since your account started, zero weeks included). With a goal and ≥ 1 met week: `body-s` "Goal met in 9 of the last 12 weeks." (never a count of missed weeks). **Bar chart** (SVG, 12 slots, oldest left): bar height = workouts that week; bars `--primary-60`, the current week `--primary`; zero weeks a 2 px baseline tick `--primary-20`; weeks before your account existed empty. **Goal line:** dashed 1 px `--primary-50` step line at each week's goal (history), absent where no goal. A bar reaching the line = met, so no extra marks are needed. y max = max(counts, goals, 3). x labels `label-s` `--text-low`: first week's date ("29 SEP") left, "THIS WEEK" right. Height 96 px. `aria-label="Consistency: 2.6 workouts per week over 12 weeks, goal met in 9 weeks. Open the calendar"` |
| **B · LAST 4 WEEKS** | `label` "LAST 4 WEEKS". Three tiles in a row: WORKOUTS "11", SETS "184", VOLUME "38 240 KG" (spec 06 §9.4 formatting; hidden when 0). Sub-line per tile `body-s` `--text-low` "4 weeks before: 9". Rolling windows: the last 28 days incl. today vs the 28 days before. Neutral: no arrows, no colors, no percentages |
| **C · MUSCLE GROUPS** | `label` "MUSCLE GROUPS", `body-s` `--text-low` "Sets per week. Each exercise counts for its main muscle group." Segmented (`SegmentedControl`): **THIS WEEK** (default) / **4-WEEK AVG** (the 4 full weeks before this one ÷ 4, rounded to 0.5). One row per muscle group in catalog order (`muscle_groups.sort_order`; custom exercises without a group → "Other" last): name `body-m` (96 px column), track `--primary-20` 8 px radius-full, fill `--primary-70`, value `label` tabular right ("12", "4.5"). Shown groups: those with sets in the last 12 weeks; the rest in one line `body-s` `--text-low` "Not trained in 12 weeks: Forearms, Calves." Scale: the max over **both** views (min 10), so toggling shows real change. Zero rows keep an empty track (the gap *is* the balance information). Timed sets count as sets. No reference band (§0.1 P3). No gold |
| **D · RECENT RECORDS** | `label` "RECENT RECORDS". Up to 5 rows from the last 90 days, newest first, one row per exercise and workout (the first PR type in the order weight, e1RM, reps, extra, time): name `title-s`, `body-s` "Heaviest 102.5 kg × 3 · 15 Dec" (summary wording, §4.6). Right: `label-s` "PR" chip (1 px chalk outline). **The newest row, if from the last 7 days, shows a gold NEW badge instead** (`--accent` fill, `--accent-ink`) – the only gold on Me. Row → swap to `exercise/:id`. Empty: `body-s` `--text-mid` "No records yet. Your first session of an exercise sets the baseline – beat it next time." |
| **E · BODY WEIGHT** (only with ≥ 1 entry, §0.1 P2; `Card pressable` → `body-weight`) | `label` "BODY WEIGHT", `display-s` "78.5 KG", `body-s` `--text-low` "since 3 Dec · 3 months: −1.5 kg" (the change between the value in effect 91 days ago and now; omitted when there was none). Mini step sparkline 80 × 24 px, `--primary-60`, no points, last stretch dashed. No gold |
| Empty (no workouts at all) | Only `body-m` `--text-mid` "Your stats show up after your first workout." (E still shows if you have entries). No fake or zero charts |
| Few data | A–D render honestly with what exists (1 bar, 1 muscle group, "No records yet") |
| Loading / offline | From `mova.stats` at once (stale-while-revalidate); without cache static placeholder blocks (no shimmer); offline without cache `body-s` "Can't load your stats. Check your connection." + TRY AGAIN |
| Data | `training_days`, `muscle_group_sets`, `recent_records` (§7.6) + pending outbox items + `mova.weeklyGoal` + `mova.bodyWeightLog` (§9.8) |

**Gold on Me:** at most the one NEW badge in D.

---

## 5. Gestures & button alternatives

| Gesture | Where | Button / keyboard alternative |
|---|---|---|
| Tap / horizontal scrub on the chart | Exercise detail, body weight chart | **‹ / ›** next to the readout; ← / → / Home / End on the focused chart; the HISTORY / ENTRIES lists show every value |
| Drag to reorder (grip handle) | Routines sheet edit order; routine editor exercises | **↑ / ↓** buttons per row; VoiceOver uses them |
| Horizontal scroll of the START FROM row | Start sheet (compact) | Native scroll; every chip is also reachable by Tab / VoiceOver swipe |
| Horizontal swipe on the calendar grid (right = earlier month, left = later) | Calendar sheet | **‹ / ›** and **TODAY** buttons; keyboard: PageUp / PageDown = month, arrows move the focused day (crossing into the next / previous month switches it), Home / End = start / end of the week, Enter / Space = select the day |
| Tap a day | Calendar grid | Every day is a focusable gridcell; the week detail lists the workouts as buttons |
| Swipe down to close | All new sheets | ✕, Esc, scrim, back (spec 02 §6) |

**Calendar swipe:** raw pointer events like the pager (spec 02 §4): axis lock 10 px / 30°, 24 px edge zones ignored, first pointer only, pointer capture after the lock, `touch-action: pan-y` on the grid (vertical scroll of the sheet body still works) and `data-sheet-drag-ignore` (a sheet drag never starts on it). Commit at 25 % of the grid width or a flick ≥ 400 px/s (the pager constants from `gesture.ts`, no new values). Towards a month that does not exist (future, before the first month) the grid moves with damping (× 0.3) and always snaps back.

**Reorder** reuses the overview implementation (spec 06 §5.4: GSAP `Draggable` `type: 'y'`, `trigger` = grip, `bounds` = list, `autoScroll`, `touch-action: none` + `data-sheet-drag-ignore` on the grip). **Scrub** reuses the axis constants of `gesture.ts` (`AXIS_LOCK_PX`, `AXIS_MAX_ANGLE_DEG`); ignores touches in the 24 px edge zones; only the first pointer counts; pointer capture after the lock. No new gesture constants.

Everything else (goal stepper, SET GOAL, templates, routine chips, archive, body weight entries, dashboard blocks and toggles) is a plain button. The dashboard has no gestures.

---

## 6. Animations

All values from `motion.ts` / `tokens.css`; GSAP inside `useGSAP` with a scope ref; every path branches on `useReducedMotion()`. Only `transform`, `opacity`, SVG stroke (DrawSVG / `setArc`) and color transitions.

New one-off values in `sequence.progress` (`motion.ts`):

```ts
progress: {
  ringPulse: 1.12,          // G3: goal ring scale at the celebration peak
  goalNumberPop: 1.18, goalNumberDelay: 0.06,   // G3: number pop
  goalBurstScale: 1.6, goalBurstOpacity: 0.6, goalBurstDuration: 0.9, // G3: gold light ring
  goalSparkCount: 7, goalSparkOffset: 20, goalSparkFrom: 48, goalSparkTo: 80, goalSparkEndScale: 0.5, goalSparkDuration: 0.7, // G3: sparks
  goalLettersDelay: 0.2, goalLetterStagger: 0.045, goalLetterScale: 0.9, // G3: GOAL REACHED letters
  prScale: 0.9,             // R1, R2: gold chip / NEW PR badge start scale
  recordY: 8,               // R2: NEW RECORDS row travel in px
  recordDelays: [0, 0.06, 0.1, 0.13, 0.15], // R2: non-uniform; more rows reuse the last value
  recordsAfter: 0.1,        // R2: NEW RECORDS starts this long after the last stat tile starts
  pointFadeAt: 0.7,         // C1: points fade in when the line draw is this far (0..1)
  dotScale: 0.9,            // K1: trained-day dot start scale
  calendarRowDelays: [0, 0.04, 0.07, 0.09, 0.11, 0.12], // K1: per week row, non-uniform
  bandAfter: 0.06,          // K1: a row's goal band starts this long after its dots
  calendarShift: 16,        // K2: month switch travel in px
  swipeDamping: 0.3,        // K3: drag factor towards a month that does not exist
  blockY: 8,                // D1: dashboard block travel in px
  blockDelays: [0, 0.05, 0.09, 0.12, 0.14], // D1: blocks A–E, non-uniform
  barStagger: 0.025,        // D1: consistency bars, left to right
  rowStagger: 0.03,         // D1: muscle group bars, top to bottom
  barsAfter: 0.08,          // D1: bars start this long after their block starts
},
```

**Data marks grow from their baseline** (bars `scaleY` / `scaleX` from 0 with the origin at the baseline, like the ring draw). That is a quantity being drawn, not an element appearing from nothing; containers, badges and discs never start below `0.9`.

| # | Animation | Trigger | Properties | Duration | Easing | Reduced motion |
|---|---|---|---|---|---|---|
| G1 | Goal ring mount | Today mount (after `whenSplashLeaving()`) | existing `ProgressRing` mount draw 0 → value | `emphasis`, delay `ring.mountDelay` | `snappy` | instant draw (existing) |
| G2 | Ring value change | Count or goal changes (save, delete, upload, goal saved) | existing arc tween; center "2/3" numerator and denominator are `RollingNumber`s | arc `slow`; digits `fast` | `snappy` | instant arc; digits swap |
| G3 | **Goal reached** (exact rule §9.6, Q2) | Today renders right after a workout SAVE or DONE (spec 06 F20; the one-shot save event of §9.6) and the rule of §9.6 says "celebrate". Never on a goal edit, mount, reload, upload, delete or another device's workout | after G2 ends (ring chalk until then, decided at the first render): arc stroke chalk → gold (CSS transition on `stroke`); ring `scale` 1 → `ringPulse` (1.12) → 1 with a bouncy settle; the number in the ring pops (`goalNumberPop`) and back; a gold `--accent` light ring behind the ring grows 1 → `goalBurstScale` while `goalBurstOpacity` → 0; `goalSparkCount` gold dots fly out radially and fade; "GOAL REACHED" (Bebas `type-display-s`, `--accent`) builds letter by letter (SplitText chars, `goalLetterStagger`) in the label row, replacing "THIS WEEK" for this visit; caption `MorphLabel` → "Goal reached." / "Goal reached · 1 extra."; `haptics.success()`; polite live region "Weekly goal reached". About 1.5 s in total, then everything rests (no loop). Burst elements are `pointer-events-none`, `aria-hidden` and clipped by the card (`overflow-hidden`), so there is no horizontal scroll at 375 px | stroke `fast`; pulse up `fast`, settle `slow`; halo `goalBurstDuration`; sparks `goalSparkDuration`; letters `base` each | stroke `ease`; pulse up `snappy`, settle `bouncy`; halo and sparks `snappy` (rare moment, allowed by spec 01 §7) | gold immediately; "GOAL REACHED" fades in with opacity only (`fast`); no scale, light ring or sparks; the live region still announces |
| G4 | Ring gold without celebration | A goal edit makes count ≥ goal, or the week was already celebrated at this goal or higher, or the count reaches the goal without a save event (upload, other device) | stroke chalk → gold | `fast` | `ease` | same |
| G5 | Goal card ⇄ ring | Goal set the first time / removed | block content crossfade (opacity) inside the same card; the ring then plays G1 | `base` | `snappy` | opacity `fast` |
| G6 | GOAL MET in a week header | A save / upload / delete changes it | text + icon opacity 0 ↔ 1 | `fast` | `snappy` | same |
| G7 | Goal note appears / changes | Goal saved (sheet closes) | note line opacity 0 → 1 (text swap inside) | `fast` | `snappy` | same |
| K1 | **Calendar month reveal** | Sheet open, data arrive for a month not shown before in this sheet visit | trained-day dots opacity 0 → 1 + `scale` `dotScale` → 1 (origin: dot center), per week row with `calendarRowDelays`; each goal band `clip-path: inset(0 100% 0 0 round 9999px)` → `inset(0 0 0 0 round 9999px)` starting `bandAfter` after its row's dots; the today outline (v3) is static and not part of the reveal | dots `base`; band `base` | `snappy` | everything opacity 0 → 1 `fast`, no scale, no clip, no stagger |
| K2 | Month switch by button / key / TODAY | ‹ › TODAY, PageUp / PageDown, arrow crossing a month | outgoing grid opacity → 0 + `x` 0 → ∓`calendarShift`; incoming grid `x` ±`calendarShift` → 0 + opacity 0 → 1 (direction-aware: earlier month comes from the left). Dots of a month seen before in this visit come with the grid (no K1 replay); a month loaded for the first time plays K1 after landing. Title text swaps (not animated) | out `fast`; in `base` | `snappy` | crossfade opacity `fast`, no travel |
| K3 | Month swipe | Pointer on the grid (§5) | during the drag the grid follows the finger 1:1 (× `swipeDamping` towards a missing month); commit: the outgoing grid continues to ∓40 % width with opacity → 0, then the incoming grid as K2 "in"; no commit: snap back `x` → 0 | commit out `fast`; snap back `base` | `snappy` | the grid does **not** follow the finger; a committed swipe runs the reduced K2 crossfade |
| K4 | Day selection, week detail | Tap / Enter on a day | selection outline opacity 0 → 1; week detail content opacity 0 → 1 (instant text swap, no height animation) | `fast` | `snappy` | same |
| D1 | **Dashboard first reveal** (once per app session) | Me is the active panel, after `whenSplashLeaving()`, the dashboard has data, and it has not revealed yet in this session | blocks A–E opacity 0 → 1 + `y` `blockY` → 0 with `blockDelays` (one entrance for the dashboard container); `barsAfter` later: consistency bars `scaleY` 0 → 1 (origin bottom) with `barStagger`, goal line opacity after the last bar; tile numbers count up (`RollingNumber` as spec 06 F18); muscle bars `scaleX` 0 → 1 (origin left) with `rowStagger`; the NEW badge `scale` `prScale` → 1 + opacity after its row | blocks `base`; bars `base`; goal line `fast`; count-up `emphasis`; badge `base` | blocks / bars `snappy`; badge `bouncy` | blocks opacity `fast`, all at once; bars, numbers and badge appear in their final state |
| D2 | Dashboard values change | Refresh brings new values, a workout was saved, THIS WEEK ⇄ 4-WEEK AVG | bars tween `scaleX` / `scaleY` from old to new value (a morph between two states); numbers `RollingNumber` | bars `base`; digits `fast` | bars `soft`; digits `snappy` | instant |
| D3 | Later Me visits in the session | – | **none** (Me is visited often; frequency rule) | – | – | – |
| B1 | Body weight current value | Entry saved / edited / deleted | `RollingNumber` to the new current value | `fast` | `snappy` | digits swap |
| B2 | Body weight chart | Sheet open (C1 rules with `curve="step"`) | the thin step base draws (DrawSVG); **hold segments (v3, A1) and points** opacity 0 → 1 together when the draw reaches `pointFadeAt`; the dashed last stretch opacity 0 → 1 after the draw | base `emphasis`; holds / points `fast`; dashed `fast` | `snappy` | whole chart opacity `fast` |
| B3 | Entry list after save | Entry added / edited / deleted | new or changed row opacity 0 → 1 + `y` 8 → 0; a deleted row opacity → 0, the rest moves up with Flip | row `base`; Flip `base` | `snappy` / `soft` | opacity only, no Flip |
| R1 | **Live PR chip** | A logged / edited set becomes this workout's record set | the chip enters as F10 (spec 06) but gold; after it, the chip `scale` `prScale` → 1.04 → 1 once. The previous gold chip turns chalk (CSS color transition) | F10 `base`; pop `base` | pop up `snappy`, back `bouncy` | gold chip opacity only `fast`; color swap instant |
| R2 | **NEW RECORDS** on the summary | Summary mount (normal mode), `recordsAfter` after the last stat tile starts | section header opacity; each row opacity 0 → 1 + `y` `recordY` → 0 with `recordDelays`; each NEW PR badge `scale` `prScale` → 1 + opacity | rows `base`; badge `base` | rows `snappy`; badge `bouncy` | all opacity only `fast`, no stagger, no scale. **Closed mode always reduced** |
| C1 | Chart draw | Exercise or body weight sheet open (first data render) | line DrawSVG `0% 0%` → `0% 100%`; points opacity 0 → 1 when the draw reaches `pointFadeAt`; the gold record point last: opacity + `scale` 0.9 → 1 (`transform-origin` at its center) | line `emphasis`; points `fast`; record `base` | line `snappy`; points `snappy`; record `snappy` | no draw: whole chart opacity 0 → 1 `fast` |
| C2 | Metric / range switch | Segmented control | plot crossfade: old marks opacity → 0, new marks opacity 0 → 1 (y labels swap inside it). **No redraw** (frequent, Emil's frequency rule) | out `fast`, in `base` | `snappy` | opacity `fast` |
| C3 | Selection by button / key | ‹ / › / ← / → | selection ring + guide line `x` to the new point | `fast` | `snappy` | instant |
| C4 | Selection by scrub / tap | Pointer | ring and line follow the finger's nearest point directly | – | – | **kept** (direct manipulation) |
| C5 | Readout | Selection changes | text swap, **not animated** (changes many times during a scrub) | – | – | – |
| S1 | Routine chip fills the selection | Chip tap | as spec 06 F19 (badges at once, row fades out) | `fast` | `snappy` | opacity only |
| S2 | Reorder by drag | Grip | as spec 06 F15 | – / `base` | `soft` | as F15 |
| S3 | Reorder by ↑ / ↓, delete (v3) | Button | as spec 06 F16 (Flip): a deleted row opacity → 0, the rows below move up with Flip | out `fast`; Flip `base` | `snappy` / `soft` | as F16: opacity only, no Flip |
| S4 | Template creates routines | Template tap succeeds | v3: the replaced split's rows opacity → 0 (`fast`, no Flip, the section is rebuilt), then new rows: opacity 0 → 1 + `y` 8 → 0, stagger `duration.stagger` (one group entrance) | out `fast`; in `base` | `snappy` | opacity only, no stagger |
| S5 | Editor ⇄ picker inside the routine sheet | + ADD EXERCISES / ‹ BACK / ADD | body crossfade (same as the sheet swap M14) | `fast` | `snappy` | same |
| – | SAVE → SAVED (goal, routine, body weight, exercise edit) | Save succeeds | existing A8 label morph | `fast` | `ease` | opacity only |
| – | Sheets, swaps, buttons, chips, switches | – | existing (spec 02 §6.4, M14; spec 01 §8) | – | – | existing |

**Not animated, on purpose:** the records tiles (opened often, information; no count-up), the EXERCISES list and filter, the readout digits, the closed-mode summary records (reduced variant), the START FROM row order, the NEXT tag, the ring on Today when it is already gold at mount (G1 draws, no G3), the dashboard on every Me visit after the first in a session (D3), the calendar's month title and legend.

**Quality gate (0.25× in `/dev/ui` and on device):** G3 starts only after G2 has fully landed (the arc never turns gold while still moving); the pulse scales from the ring's center; R1 never overlaps the hold reset (it starts after `sequence.focus.checkHold`); C1's points appear as the line reaches them, not before; C2 never re-draws; the record point is exactly one per chart and never on VOLUME; K1's band never starts before its row's dots; K2/K3 never show two grids overlapping at full opacity; a K3 commit hands over the finger's velocity without a jump; D1 plays exactly once per session and the bars start at their baseline (no bar "pops" before growing); D2 never re-plays D1.

---

## 7. Data model (migration `20261218000500_progress_goals.sql`)

One file, run after 0400. Every statement idempotent. Order: tables → column → functions (§7.2–§7.6) → RLS/grants (§8) → backfill (§7.4).

### 7.1 Changes compared with the PLAN §9 draft and spec 06, on purpose
- **`weekly_goals` is a history, not one row per user** (PLAN §9 had `user_id` as primary key): one row per week in which the goal changed. **A row is valid from its week on, for every later week, until a newer row replaces it** (Q1 carry-over): the goal of week W = the row with the latest `week_start ≤ W`. Nothing is written on Mondays; setting 3 once means 3 for every following week. Past weeks keep their goal (Q2), "GOAL MET" for old weeks is correct, and phase 6 can compute goal fulfilment without trusting the current value. `target` null = "no goal from this week on".
- **A row exists exactly when the goal changed in that week** (net). `set_weekly_goal` removes this week's row when the new value equals the goal that was in effect before the week (e.g. 3 → 4 → 3), so the "goal changed" marker (Q2) is derived from the table alone: row at W present ⇔ changed in W; the old value = goal of week W − 7 days.
- **Written only by `set_weekly_goal`** (security definer, current week only, no table write grants). Otherwise a member could rewrite past goals and look better in phase 6.
- **One split without a `splits` table:** `routines.rotation_position` (null = not in the split, 0..19 = order). "Next up" is **derived**, never stored: the routine after the split routine of the most recent saved (or queued) workout (§9.4). Skipping, doing a free routine or deleting a routine therefore never corrupts a pointer.
- **`workouts.routine_id`** (nullable, `on delete set null`). Written by `save_workout`, which checks that the routine belongs to the caller and silently drops a foreign or deleted one (a workout is never rejected for a routine that disappeared while offline).
- **`body_weight_log`** (one entry per user and day) is the **single source** of body weight (Q13). Volume uses `body_weight_at(workout_date)` = the last entry on or before that date (before the first entry: the first entry, §0.1 P1). This **replaces the spec 06 snapshot rule**: `workouts.body_weight_kg` stays as a column (no destructive change) but is no longer read, and the new client stops sending it; `save_workout` still accepts it, so an old client cannot break. `workout_summaries` and `exercise_progress` read through `body_weight_at`. Logging today never changes older workouts (their date is earlier), so spec 06 acceptance 8a still holds; only back-dated, edited or deleted entries change the workouts they cover, which is the intent. `profiles_private.body_weight_kg` remains a mirror of the latest entry (`sync_current_body_weight`) for compatibility.
- **Dashboard aggregates are computed at read time** by three small invoker functions (§7.6); nothing is materialised.
- **PRs are not stored.** They are computed at read time from `workout_sets` (spec 06 §4.6.1 point 4), so deleting a workout or adding history recomputes records consistently. `e1rm_kg` is one SQL function, mirrored by one client function.

### 7.2 Weekly goals

```sql
-- Phase 5: weekly goals, routines, body weight log, progress functions (spec 07 §7, §8). Run after 0400.

-- ---------- weekly_goals (history: one row per week in which the goal changed) ----------
-- A row is valid from its week_start on, for every later week, until a newer row replaces it.
-- Goal of week W = target of the row with the latest week_start <= W (spec 07 Q1).
create table if not exists public.weekly_goals (
  user_id uuid not null default auth.uid()
    references public.profiles (id) on delete cascade,
  week_start date not null
    check (extract(isodow from week_start) = 1),        -- always a Monday
  target smallint
    check (target is null or target between 1 and 7),   -- null = no goal from this week on
  updated_at timestamptz not null default now(),
  primary key (user_id, week_start)
);

alter table public.weekly_goals enable row level security;

-- The only write path: the caller's current week only (past goals stay as they were, spec 07 Q2).
-- security definer because there are no table write grants (a member must not rewrite old weeks).
create or replace function public.set_weekly_goal(p_target int, p_week_start date)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_utc date := (now() at time zone 'UTC')::date;
  v_before smallint;                                    -- goal in effect before this week
  v_has_before boolean;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;
  -- The server has no time zone: a local "this week" Monday lies between UTC today - 7 and + 1
  if p_week_start is null
     or extract(isodow from p_week_start) <> 1
     or p_week_start < v_utc - 7
     or p_week_start > v_utc + 1 then
    raise exception 'invalid_week';
  end if;
  if p_target is not null and (p_target < 1 or p_target > 7) then
    raise exception 'invalid_target';
  end if;

  -- A clock-skewed earlier call may have written next week; the newest decision wins
  delete from public.weekly_goals where user_id = v_uid and week_start > p_week_start;

  select g.target, true into v_before, v_has_before
  from public.weekly_goals g
  where g.user_id = v_uid and g.week_start < p_week_start
  order by g.week_start desc
  limit 1;

  if (coalesce(v_has_before, false) and v_before is not distinct from p_target)
     or (not coalesce(v_has_before, false) and p_target is null) then
    -- Net no change this week (e.g. 3 -> 4 -> 3): no row, so no "goal changed" marker
    delete from public.weekly_goals where user_id = v_uid and week_start = p_week_start;
  else
    insert into public.weekly_goals (user_id, week_start, target)
    values (v_uid, p_week_start, p_target)
    on conflict (user_id, week_start)
      do update set target = excluded.target, updated_at = now();
  end if;
end;
$$;
```

### 7.3 Routines and the split

```sql
-- ---------- routines (saved exercise lists; rotation_position puts one into the split) ----------
create table if not exists public.routines (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid()
    references public.profiles (id) on delete cascade,
  name text not null
    check (name = btrim(name) and char_length(name) between 1 and 40),
  rotation_position smallint                            -- null = not in the split; 0.. = order in the split
    check (rotation_position is null or rotation_position between 0 and 19),
  created_at timestamptz not null default now(),
  unique (id, user_id),                                 -- target of the composite FK below
  -- Deferred so a reorder can swap positions inside one statement / transaction
  constraint routines_rotation_unique unique (user_id, rotation_position) deferrable initially deferred
);

create unique index if not exists routines_name_per_user
  on public.routines (user_id, lower(name));

create table if not exists public.routine_exercises (
  routine_id uuid not null,
  user_id uuid not null default auth.uid(),
  foreign key (routine_id, user_id)
    references public.routines (id, user_id) on delete cascade,
  -- Deferred like workout_sets.exercise_id (spec 06 §7.2): user deletion has two cascade paths
  exercise_id uuid not null
    references public.exercises (id) deferrable initially deferred,
  position smallint not null check (position between 0 and 29),
  target_sets smallint not null default 3 check (target_sets between 1 and 20),
  primary key (routine_id, position),
  unique (routine_id, exercise_id)
);

alter table public.routines enable row level security;
alter table public.routine_exercises enable row level security;

-- ---------- workouts.routine_id ----------
alter table public.workouts
  add column if not exists routine_id uuid
    references public.routines (id) on delete set null;

create index if not exists workouts_user_routine
  on public.workouts (user_id, workout_date desc, created_at desc)
  where routine_id is not null;

-- Saves one or more routines atomically (editor: one; template: several). Each item:
-- { id: uuid|null (null = new), name, in_split: bool, exercises: [{ exercise_id, target_sets }] }.
-- p_replace_split: true for a template, which becomes the whole split (old split routines stay as free routines).
-- security invoker: RLS applies (own rows; exercises must be global or own, see the insert policy).
create or replace function public.save_routines(p_routines jsonb, p_replace_split boolean default false)
returns uuid[]
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_r jsonb;
  v_e jsonb;
  v_id uuid;
  v_ids uuid[] := '{}';
  v_pos int;
  v_in_split boolean;
  v_current smallint;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;
  if p_replace_split then
    update public.routines set rotation_position = null where user_id = v_uid;
  end if;

  for v_r in select value from jsonb_array_elements(coalesce(p_routines, '[]'::jsonb)) loop
    v_id := (v_r ->> 'id')::uuid;
    v_in_split := coalesce((v_r ->> 'in_split')::boolean, false);

    if v_id is null then
      if (select count(*) from public.routines where user_id = v_uid) >= 20 then
        raise exception 'too_many_routines';
      end if;
      insert into public.routines (name) values (btrim(v_r ->> 'name')) returning id into v_id;
    else
      update public.routines set name = btrim(v_r ->> 'name') where id = v_id;
      if not found then
        raise exception 'routine_not_found';            -- foreign or deleted (RLS hides it)
      end if;
    end if;

    -- Split membership: joining appends at the end, leaving clears the position
    select rotation_position into v_current from public.routines where id = v_id;
    if v_in_split and v_current is null then
      update public.routines
        set rotation_position = (select coalesce(max(rotation_position) + 1, 0)
                                 from public.routines where user_id = v_uid)
        where id = v_id;
    elsif not v_in_split and v_current is not null then
      update public.routines set rotation_position = null where id = v_id;
    end if;

    -- Replace the exercise list
    delete from public.routine_exercises where routine_id = v_id;
    v_pos := 0;
    for v_e in select value from jsonb_array_elements(coalesce(v_r -> 'exercises', '[]'::jsonb)) loop
      insert into public.routine_exercises (routine_id, position, exercise_id, target_sets)
      values (v_id, v_pos, (v_e ->> 'exercise_id')::uuid, coalesce((v_e ->> 'target_sets')::int, 3));
      v_pos := v_pos + 1;
    end loop;
    if v_pos = 0 then
      raise exception 'empty_routine';
    end if;
    v_ids := v_ids || v_id;
  end loop;

  -- Keep split positions compact (0..n-1) after joins and leaves
  update public.routines r set rotation_position = o.n - 1
  from (select id, row_number() over (order by rotation_position) as n
        from public.routines where user_id = v_uid and rotation_position is not null) o
  where r.id = o.id;

  return v_ids;
end;
$$;

-- Sets the split to exactly these routines in this order; every other routine leaves the split.
create or replace function public.set_split_order(p_routine_ids uuid[])
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;
  if coalesce(array_length(p_routine_ids, 1), 0) > 20 then
    raise exception 'too_many_routines';
  end if;
  update public.routines set rotation_position = null
  where user_id = v_uid and not (id = any (coalesce(p_routine_ids, '{}')));
  update public.routines r set rotation_position = o.ord - 1
  from unnest(p_routine_ids) with ordinality as o (id, ord)
  where r.id = o.id and r.user_id = v_uid;
end;
$$;
```

**`save_workout` (replaced in place, same signature):** the coder copies the 0400 function into this migration with exactly three changes, so that nothing else drifts:
1. `declare` gets `v_routine uuid := (p_workout ->> 'routine_id')::uuid;`
2. After the `invalid_times` check: 
   ```sql
   -- A routine that is not the caller's (or was deleted while offline) is dropped, never an error
   if v_routine is not null
      and not exists (select 1 from public.routines r where r.id = v_routine and r.user_id = v_uid) then
     v_routine := null;
   end if;
   ```
3. The `insert into public.workouts` column list and values get `routine_id` / `v_routine`.

The idempotent early return, week lock and all other checks stay byte-identical. `revoke` / `grant` on it are repeated in §8 (re-creating keeps grants, but the block is idempotent).

### 7.4 Body weight log

```sql
-- ---------- body_weight_log (owner-only; sparse: one entry per day, only when it changes) ----------
-- The single source of body weight. Between entries the earlier value holds (carry forward).
create table if not exists public.body_weight_log (
  user_id uuid not null default auth.uid()
    references public.profiles (id) on delete cascade,
  measured_on date not null                             -- the user's local date
    check (measured_on >= date '2000-01-01'),
  body_weight_kg numeric(4,1) not null
    check (body_weight_kg between 30 and 300),
  primary key (user_id, measured_on)
);

alter table public.body_weight_log enable row level security;

-- Body weight in effect on a date for the caller: the last entry on or before it; before the
-- first entry the first entry counts (spec 07 §0.1 P1). Null = no entries at all.
-- Used for volume by workout_summaries_between, exercise_progress and training_days.
create or replace function public.body_weight_at(p_date date)
returns numeric
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce(
    (select l.body_weight_kg from public.body_weight_log l
      where l.user_id = (select auth.uid()) and l.measured_on <= p_date
      order by l.measured_on desc limit 1),
    (select l.body_weight_kg from public.body_weight_log l
      where l.user_id = (select auth.uid())
      order by l.measured_on asc limit 1)
  );
$$;

-- Mirrors the latest entry into profiles_private.body_weight_kg (compatibility with spec 06 code).
create or replace function public.sync_current_body_weight()
returns void
language sql
security invoker
set search_path = ''
as $$
  insert into public.profiles_private (body_weight_kg)
  values ((select l.body_weight_kg from public.body_weight_log l
           where l.user_id = (select auth.uid())
           order by l.measured_on desc limit 1))
  on conflict (user_id) do update set body_weight_kg = excluded.body_weight_kg;
$$;

-- Adds an entry, or edits one (p_old_date = the entry's current date; it may move to p_date).
-- An existing entry on p_date is replaced (the client asks first, spec 07 BW5).
create or replace function public.save_body_weight(p_kg numeric, p_date date, p_old_date date default null)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    raise exception 'not_authenticated';
  end if;
  -- The server has no time zone: a local "today" is at most UTC today + 1
  if p_date is null or p_date > (now() at time zone 'UTC')::date + 1 then
    raise exception 'date_in_future';
  end if;
  if p_old_date is not null and p_old_date <> p_date then
    delete from public.body_weight_log
    where user_id = (select auth.uid()) and measured_on = p_old_date;
  end if;
  insert into public.body_weight_log (measured_on, body_weight_kg)
  values (p_date, round(p_kg, 1))                       -- range and min date checked by the columns
  on conflict (user_id, measured_on) do update set body_weight_kg = excluded.body_weight_kg;
  perform public.sync_current_body_weight();
end;
$$;

create or replace function public.delete_body_weight(p_date date)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  delete from public.body_weight_log
  where user_id = (select auth.uid()) and measured_on = p_date;
  perform public.sync_current_body_weight();
end;
$$;
```

**Backfill (last statements of the migration, BW10):** (1) the phase 4 workout snapshots become dated entries, only where the value changed from the previous snapshot (sparse); (2) the current Profile value becomes an entry dated today (UTC) if it differs from the value in effect today. Saved volumes therefore stay as they were, and "latest entry = current" holds from the start. Idempotent: a second run inserts nothing. Backfill (1) only seeds members who have no log entries yet, so a re-run never brings back entries a member deleted. After `main` is deployed, run backfill (2) once more: it picks up Profile values the old production client wrote between the migration and the deploy.
```sql
-- (1) snapshots -> entries at the workout date, only where the value changed (latest workout per day)
insert into public.body_weight_log (user_id, measured_on, body_weight_kg)
select x.user_id, x.workout_date, x.kg
from (
  select d.user_id, d.workout_date, d.kg,
         lag(d.kg) over (partition by d.user_id order by d.workout_date) as prev_kg
  from (
    select distinct on (w.user_id, w.workout_date) w.user_id, w.workout_date, w.body_weight_kg as kg
    from public.workouts w
    where w.body_weight_kg is not null
    order by w.user_id, w.workout_date, w.created_at desc
  ) d
) x
where x.prev_kg is distinct from x.kg
  and not exists (select 1 from public.body_weight_log l where l.user_id = x.user_id)
on conflict (user_id, measured_on) do nothing;

-- (2) the current Profile value, if it is not already the value in effect today
insert into public.body_weight_log (user_id, measured_on, body_weight_kg)
select p.user_id, (now() at time zone 'UTC')::date, p.body_weight_kg
from public.profiles_private p
where p.body_weight_kg is not null
  and p.body_weight_kg is distinct from (
    select l.body_weight_kg from public.body_weight_log l
    where l.user_id = p.user_id and l.measured_on <= (now() at time zone 'UTC')::date
    order by l.measured_on desc limit 1)
on conflict (user_id, measured_on) do update set body_weight_kg = excluded.body_weight_kg;
```

### 7.5 Progress and records functions

```sql
-- Estimated one-rep max (Epley), only from sets with 1-12 reps; 1 rep = the weight itself.
-- Mirrored exactly by e1rmKg() in src/features/progress/records.ts (rounded to 0.01 kg).
create or replace function public.e1rm_kg(p_weight numeric, p_reps int)
returns numeric
language sql
immutable
set search_path = ''
as $$
  select case
    when p_weight is null or p_reps is null or p_reps < 1 or p_reps > 12 then null
    when p_reps = 1 then p_weight
    else round(p_weight * (1 + p_reps / 30.0), 2)
  end;
$$;

-- One row per workout that contains the exercise (oldest first), with its metrics and which
-- records it set. A record needs at least one earlier session (the first one is the baseline)
-- and must beat the best of all earlier sessions (a tie is not a record). Own rows only.
create or replace function public.exercise_progress(p_exercise_id uuid)
returns table (
  workout_id uuid, workout_date date, set_count int,
  top_weight_kg numeric, top_weight_reps int, best_e1rm_kg numeric,
  max_reps int, max_added_kg numeric, max_added_reps int, max_duration_sec int,
  volume_kg numeric,
  pr_weight boolean, pr_e1rm boolean, pr_reps boolean, pr_added boolean, pr_duration boolean
)
language sql
stable
security invoker
set search_path = ''
as $$
  with sessions as (
    select
      w.id as workout_id, w.workout_date, w.created_at,
      count(*)::int as set_count,
      max(s.weight_kg) as top_weight_kg,
      (array_agg(s.reps order by s.weight_kg desc nulls last, s.reps desc))[1] as top_weight_reps,
      max(public.e1rm_kg(s.weight_kg, s.reps)) as best_e1rm_kg,
      max(s.reps) as max_reps,
      max(s.added_weight_kg) as max_added_kg,
      (array_agg(s.reps order by s.added_weight_kg desc nulls last, s.reps desc))[1] as max_added_reps,
      max(s.duration_sec) as max_duration_sec,
      -- same formula as workout_summaries / setVolume (spec 06 §9.4); body weight as of the
      -- workout date from the log (spec 07 §9.7), not the old snapshot
      sum(case
            when s.weight_kg is not null then s.weight_kg * s.reps
            when s.reps is not null
              then (coalesce(b.kg, 0) + coalesce(s.added_weight_kg, 0)) * s.reps
            else 0
          end) as volume_kg
    from public.workout_sets s
    join public.workouts w on w.id = s.workout_id
    cross join lateral (select public.body_weight_at(w.workout_date) as kg) b
    where s.user_id = (select auth.uid())
      and s.exercise_id = p_exercise_id
    group by w.id
  ),
  prior as (
    select x.*,
      count(*) over p as prev_sessions,
      max(x.top_weight_kg) over p as prev_weight,
      max(x.best_e1rm_kg) over p as prev_e1rm,
      max(x.max_reps) over p as prev_reps,
      max(x.max_added_kg) over p as prev_added,
      max(x.max_duration_sec) over p as prev_duration
    from sessions x
    window p as (order by x.workout_date, x.created_at, x.workout_id
                 rows between unbounded preceding and 1 preceding)
  )
  select
    workout_id, workout_date, set_count, top_weight_kg, top_weight_reps, best_e1rm_kg,
    max_reps, max_added_kg, max_added_reps, max_duration_sec, volume_kg,
    coalesce(prev_sessions > 0 and top_weight_kg > coalesce(prev_weight, 0), false),
    coalesce(prev_sessions > 0 and best_e1rm_kg > coalesce(prev_e1rm, 0), false),
    -- most reps is a record type of bodyweight exercises only (weighted sets have a weight)
    coalesce(prev_sessions > 0 and top_weight_kg is null and max_duration_sec is null
             and max_reps > coalesce(prev_reps, 0), false),
    coalesce(prev_sessions > 0 and max_added_kg > coalesce(prev_added, 0), false),
    coalesce(prev_sessions > 0 and max_duration_sec > coalesce(prev_duration, 0), false)
  from prior
  order by workout_date, created_at, workout_id;
$$;

-- All-time bests per exercise of the caller (Me list, records tiles, live PR cache).
create or replace function public.exercise_records()
returns table (
  exercise_id uuid, session_count int, last_date date,
  best_weight_kg numeric, best_weight_reps int, best_e1rm_kg numeric,
  max_reps int, max_added_kg numeric, max_added_reps int, max_duration_sec int
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    s.exercise_id,
    count(distinct s.workout_id)::int,
    max(w.workout_date),
    max(s.weight_kg),
    (array_agg(s.reps order by s.weight_kg desc nulls last, s.reps desc))[1],
    max(public.e1rm_kg(s.weight_kg, s.reps)),
    max(s.reps),
    max(s.added_weight_kg),
    (array_agg(s.reps order by s.added_weight_kg desc nulls last, s.reps desc))[1],
    max(s.duration_sec)
  from public.workout_sets s
  join public.workouts w on w.id = s.workout_id
  where s.user_id = (select auth.uid())
  group by s.exercise_id;
$$;
```

Notes:
- `exercise_progress` returns all sessions of one exercise (a few hundred rows at most after years); the client filters by range. The existing index `workout_sets_user_exercise` serves it.
- Sets of a session for the HISTORY list come from a normal select (§9.1), so the function stays small.
- `top_weight_reps` / `max_added_reps` = the most reps done at that top weight.
- Volume here includes body weight (as of the workout date); it is owner-only (security invoker + RLS) and must never feed crew stats (spec 06 §8.1).
- `body_weight_at` runs once per set row here (the lateral join sits before `group by`); with the PK index on `(user_id, measured_on)` that is two index probes per row, fine for a few hundred sessions. If profiling ever shows otherwise, move it into a per-workout CTE as in §7.6.

### 7.6 Summaries, calendar and dashboard functions

```sql
-- Workout summaries for a date range (calendar grid; also the body of workout_summaries below).
-- Same columns as workout_summaries plus created_at for stable ordering. Own rows only.
create or replace function public.workout_summaries_between(p_from date, p_to date)
returns table (
  id uuid, workout_date date, week_start date, title text,
  started_at timestamptz, finished_at timestamptz,
  exercise_count int, set_count int, volume_kg numeric,
  muscle_groups text[], exercise_names text[], created_at timestamptz
)
language sql
stable
security invoker
set search_path = ''
as $$
  with ws as (
    -- one body weight lookup per workout (spec 07 §9.7)
    select w.*, public.body_weight_at(w.workout_date) as bw
    from public.workouts w
    where w.user_id = (select auth.uid())
      and w.workout_date between p_from and p_to
  )
  select
    w.id, w.workout_date, w.week_start, w.title, w.started_at, w.finished_at,
    count(distinct s.exercise_id)::int,
    count(s.id)::int,
    -- weighted: weight × reps; bodyweight: (body weight as of the date + added) × reps; timed: 0
    coalesce(sum(
      case
        when s.weight_kg is not null then s.weight_kg * s.reps
        when s.reps is not null
          then (coalesce(w.bw, 0) + coalesce(s.added_weight_kg, 0)) * s.reps
        else 0
      end), 0),
    -- the two array subqueries are copied unchanged from 0400 workout_summaries
    (select array_agg(g.muscle_group order by g.n desc, g.sort_order)
       from (select e.muscle_group, mg.sort_order, count(*) as n
               from public.workout_sets s2
               join public.exercises e on e.id = s2.exercise_id
               join public.muscle_groups mg on mg.key = e.muscle_group
              where s2.workout_id = w.id
              group by e.muscle_group, mg.sort_order) g),
    (select array_agg(x.name order by x.position)
       from (select distinct on (s3.position) s3.position, e.name
               from public.workout_sets s3
               join public.exercises e on e.id = s3.exercise_id
              where s3.workout_id = w.id
              order by s3.position) x),
    w.created_at
  from ws w
  left join public.workout_sets s on s.workout_id = w.id
  group by w.id, w.workout_date, w.week_start, w.title, w.started_at, w.finished_at, w.bw, w.created_at
  order by w.workout_date desc, w.created_at desc;
$$;

-- Replaced in place (same signature and columns as 0400): the N most recent weeks with workouts
-- form one contiguous date range (weeks in between have no workouts, or they would be among the N),
-- so the body is workout_summaries_between over that range.
create or replace function public.workout_summaries(
  p_before_week date default null,
  p_weeks int default 4
)
returns table (
  id uuid, workout_date date, week_start date, title text,
  started_at timestamptz, finished_at timestamptz,
  exercise_count int, set_count int, volume_kg numeric,
  muscle_groups text[], exercise_names text[]
)
language sql
stable
security invoker
set search_path = ''
as $$
  with weeks as (
    select distinct w.week_start
    from public.workouts w
    where w.user_id = (select auth.uid())
      and (p_before_week is null or w.week_start < p_before_week)
    order by w.week_start desc
    limit least(greatest(coalesce(p_weeks, 4), 1), 12)
  )
  select x.id, x.workout_date, x.week_start, x.title, x.started_at, x.finished_at,
         x.exercise_count, x.set_count, x.volume_kg, x.muscle_groups, x.exercise_names
  from public.workout_summaries_between(
         (select min(k.week_start) from weeks k),
         (select max(k.week_start) + 6 from weeks k)) x
  order by x.workout_date desc, x.created_at desc;
$$;

-- Dashboard: per training day since p_from (consistency bars, LAST 4 WEEKS). Own rows only.
create or replace function public.training_days(p_from date)
returns table (workout_date date, workout_count int, set_count int, volume_kg numeric)
language sql
stable
security invoker
set search_path = ''
as $$
  with ws as (
    select w.id, w.workout_date, public.body_weight_at(w.workout_date) as bw
    from public.workouts w
    where w.user_id = (select auth.uid()) and w.workout_date >= p_from
  )
  select
    w.workout_date,
    count(distinct w.id)::int,
    count(s.id)::int,
    coalesce(sum(
      case
        when s.weight_kg is not null then s.weight_kg * s.reps
        when s.reps is not null
          then (coalesce(w.bw, 0) + coalesce(s.added_weight_kg, 0)) * s.reps
        else 0
      end), 0)
  from ws w
  left join public.workout_sets s on s.workout_id = w.id
  group by w.workout_date
  order by w.workout_date;
$$;

-- Dashboard: sets per day and main muscle group since p_from (null group = "Other"). Own rows only.
create or replace function public.muscle_group_sets(p_from date)
returns table (workout_date date, muscle_group text, set_count int)
language sql
stable
security invoker
set search_path = ''
as $$
  select w.workout_date, e.muscle_group, count(*)::int
  from public.workout_sets s
  join public.workouts w on w.id = s.workout_id
  join public.exercises e on e.id = s.exercise_id
  where s.user_id = (select auth.uid()) and w.workout_date >= p_from
  group by w.workout_date, e.muscle_group
  order by w.workout_date;
$$;

-- Dashboard: every record (PR) set since p_since, newest first, with the value it beat.
-- Same rules as exercise_progress (baseline session, strict ">"), partitioned by exercise.
-- Keep both in sync; acceptance 3a compares them.
create or replace function public.recent_records(p_since date)
returns table (
  exercise_id uuid, workout_id uuid, workout_date date,
  pr_type text, value numeric, reps int, previous numeric
)
language sql
stable
security invoker
set search_path = ''
as $$
  with sessions as (
    select
      s.exercise_id, w.id as workout_id, w.workout_date, w.created_at,
      max(s.weight_kg) as top_weight_kg,
      (array_agg(s.reps order by s.weight_kg desc nulls last, s.reps desc))[1] as top_weight_reps,
      max(public.e1rm_kg(s.weight_kg, s.reps)) as best_e1rm_kg,
      max(s.reps) as max_reps,
      max(s.added_weight_kg) as max_added_kg,
      (array_agg(s.reps order by s.added_weight_kg desc nulls last, s.reps desc))[1] as max_added_reps,
      max(s.duration_sec) as max_duration_sec
    from public.workout_sets s
    join public.workouts w on w.id = s.workout_id
    where s.user_id = (select auth.uid())
    group by s.exercise_id, w.id
  ),
  prior as (
    select x.*,
      count(*) over p as prev_sessions,
      max(x.top_weight_kg) over p as prev_weight,
      max(x.best_e1rm_kg) over p as prev_e1rm,
      max(x.max_reps) over p as prev_reps,
      max(x.max_added_kg) over p as prev_added,
      max(x.max_duration_sec) over p as prev_duration
    from sessions x
    window p as (partition by x.exercise_id
                 order by x.workout_date, x.created_at, x.workout_id
                 rows between unbounded preceding and 1 preceding)
  )
  select r.exercise_id, r.workout_id, r.workout_date, t.pr_type, t.value, t.reps, t.previous
  from prior r
  cross join lateral (values
    ('weight',   r.top_weight_kg,              r.top_weight_reps, r.prev_weight,
       r.top_weight_kg > coalesce(r.prev_weight, 0)),
    ('e1rm',     r.best_e1rm_kg,               null::int,         r.prev_e1rm,
       r.best_e1rm_kg > coalesce(r.prev_e1rm, 0)),
    ('reps',     r.max_reps::numeric,          null::int,         r.prev_reps::numeric,
       r.top_weight_kg is null and r.max_duration_sec is null and r.max_reps > coalesce(r.prev_reps, 0)),
    ('added',    r.max_added_kg,               r.max_added_reps,  r.prev_added,
       r.max_added_kg > coalesce(r.prev_added, 0)),
    ('duration', r.max_duration_sec::numeric,  null::int,         r.prev_duration::numeric,
       r.max_duration_sec > coalesce(r.prev_duration, 0))
  ) as t (pr_type, value, reps, previous, is_pr)
  where r.prev_sessions > 0                             -- the first session is the baseline
    and t.is_pr                                         -- null (no value) counts as false
    and r.workout_date >= p_since
  order by r.workout_date desc, r.created_at desc;
$$;
```

Notes:
- `workout_summaries` keeps its signature and columns, so phase 4 code is untouched; only its volume now follows the log.
- `training_days` / `muscle_group_sets` return only days with workouts; the client fills empty weeks with 0.
- All five are security invoker: RLS on `workouts`, `workout_sets`, `exercises` and `body_weight_log` already limits them to the caller.

---

## 8. RLS & privileges (deny by default)

Same pattern as specs 05 and 06: revoke, grant back by column, then RLS. At the end of the migration, before the backfill.

```sql
revoke all on public.weekly_goals      from anon, authenticated;
revoke all on public.routines          from anon, authenticated;
revoke all on public.routine_exercises from anon, authenticated;
revoke all on public.body_weight_log   from anon, authenticated;

-- weekly_goals: read own; written only by set_weekly_goal (security definer, current week only)
grant select on public.weekly_goals to authenticated;
drop policy if exists "own weekly goals readable" on public.weekly_goals;
create policy "own weekly goals readable" on public.weekly_goals
  for select to authenticated using (user_id = (select auth.uid()));

-- routines: own rows, full control (no lock involved). user_id comes from the default.
grant select, delete on public.routines to authenticated;
grant insert (name, rotation_position) on public.routines to authenticated;
grant update (name, rotation_position) on public.routines to authenticated;
drop policy if exists "own routines readable" on public.routines;
create policy "own routines readable" on public.routines
  for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "own routines insertable" on public.routines;
create policy "own routines insertable" on public.routines
  for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists "own routines updatable" on public.routines;
create policy "own routines updatable" on public.routines
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists "own routines deletable" on public.routines;
create policy "own routines deletable" on public.routines
  for delete to authenticated using (user_id = (select auth.uid()));

-- routine_exercises: own rows; an exercise must be global or the caller's own (the subquery runs
-- with the caller's RLS on exercises, which already hides other members' custom exercises)
grant select, delete on public.routine_exercises to authenticated;
grant insert (routine_id, position, exercise_id, target_sets) on public.routine_exercises to authenticated;
drop policy if exists "own routine exercises readable" on public.routine_exercises;
create policy "own routine exercises readable" on public.routine_exercises
  for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "own routine exercises insertable" on public.routine_exercises;
create policy "own routine exercises insertable" on public.routine_exercises
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.exercises e
                where e.id = exercise_id
                  and (e.user_id is null or e.user_id = (select auth.uid())))
  );
drop policy if exists "own routine exercises deletable" on public.routine_exercises;
create policy "own routine exercises deletable" on public.routine_exercises
  for delete to authenticated using (user_id = (select auth.uid()));

-- body_weight_log: owner only, no admin exception (spec 06 §0.1 P2)
grant select, delete on public.body_weight_log to authenticated;
grant insert (measured_on, body_weight_kg) on public.body_weight_log to authenticated;
grant update (body_weight_kg) on public.body_weight_log to authenticated;
drop policy if exists "own body weight log readable" on public.body_weight_log;
create policy "own body weight log readable" on public.body_weight_log
  for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "own body weight log insertable" on public.body_weight_log;
create policy "own body weight log insertable" on public.body_weight_log
  for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists "own body weight log updatable" on public.body_weight_log;
create policy "own body weight log updatable" on public.body_weight_log
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists "own body weight log deletable" on public.body_weight_log;
create policy "own body weight log deletable" on public.body_weight_log
  for delete to authenticated using (user_id = (select auth.uid()));

-- Functions: close anon (Supabase grants EXECUTE on new public functions by default)
revoke all on function public.set_weekly_goal(int, date) from public, anon;
grant execute on function public.set_weekly_goal(int, date) to authenticated;
revoke all on function public.save_routines(jsonb, boolean) from public, anon;
grant execute on function public.save_routines(jsonb, boolean) to authenticated;
revoke all on function public.set_split_order(uuid[]) from public, anon;
grant execute on function public.set_split_order(uuid[]) to authenticated;
revoke all on function public.save_body_weight(numeric, date, date) from public, anon;
grant execute on function public.save_body_weight(numeric, date, date) to authenticated;
revoke all on function public.body_weight_at(date) from public, anon;
grant execute on function public.body_weight_at(date) to authenticated;
revoke all on function public.delete_body_weight(date) from public, anon;
grant execute on function public.delete_body_weight(date) to authenticated;
revoke all on function public.sync_current_body_weight() from public, anon;
grant execute on function public.sync_current_body_weight() to authenticated;
revoke all on function public.e1rm_kg(numeric, int) from public, anon;
grant execute on function public.e1rm_kg(numeric, int) to authenticated;
revoke all on function public.exercise_progress(uuid) from public, anon;
grant execute on function public.exercise_progress(uuid) to authenticated;
revoke all on function public.exercise_records() from public, anon;
grant execute on function public.exercise_records() to authenticated;
revoke all on function public.workout_summaries_between(date, date) from public, anon;
grant execute on function public.workout_summaries_between(date, date) to authenticated;
revoke all on function public.workout_summaries(date, int) from public, anon;
grant execute on function public.workout_summaries(date, int) to authenticated;
revoke all on function public.training_days(date) from public, anon;
grant execute on function public.training_days(date) to authenticated;
revoke all on function public.muscle_group_sets(date) from public, anon;
grant execute on function public.muscle_group_sets(date) to authenticated;
revoke all on function public.recent_records(date) from public, anon;
grant execute on function public.recent_records(date) to authenticated;
revoke all on function public.save_workout(jsonb) from public, anon;
grant execute on function public.save_workout(jsonb) to authenticated;
```

The `profiles_private` grants of spec 06 stay (the old direct upsert still works, so a client from before this release does not break; the new client writes only through `save_body_weight` / `delete_body_weight`).

### 8.1 Matrix

| Who → what | `weekly_goals` | `routines` / `routine_exercises` | `body_weight_log` | `workouts.routine_id` | New functions |
|---|---|---|---|---|---|
| `anon` | nothing | nothing | nothing | nothing | none |
| Member (incl. admin) | read **own**; write **only** via `set_weekly_goal` for the current week | read / create / rename / reorder / delete **own**; exercises in them must be global or own | read / insert / update / delete **own** | set by `save_workout` (own routine only, else null) | all, own rows only (invoker) or own week only (`set_weekly_goal`) |
| Anyone via API | **cannot** insert / update / delete rows directly, write a past or future week, read others' goals | **cannot** read or change others' routines, use another member's custom exercise, set `user_id` | **cannot** read or change others' entries, set `user_id` | **cannot** link a workout to someone else's routine | – |
| Admin | **no extra rights**: goals, routines and body weight of others are invisible | | | | |
| SQL Editor (`postgres`) | everything | everything | everything | everything | – |

**Why definer only for the goal:** routines and body weight have no rule beyond "own rows", so plain RLS is enough and invoker RPCs only add atomicity. The goal has a time rule (current week only) that RLS cannot express on upsert without fragile date maths in a policy; a definer RPC with no table grants is the single gate, like `save_workout`.

**Dashboard and calendar functions** (`workout_summaries_between`, `training_days`, `muscle_group_sets`, `recent_records`, `body_weight_at`) are security invoker and only ever see the caller's rows; called by another member or the admin they return the caller's own data, never someone else's (Appendix A S1–S3).

**Phase 6 notes:** (1) a crew function may read `weekly_goals` through its own security definer function to show goal fulfilment; the history makes that fair. (2) `exercise_progress`, `exercise_records`, `workout_summaries(_between)` and `training_days` volumes include body weight and are owner-only; crew volume must count lifted weight only and must never call `body_weight_at` or read `body_weight_log`. (3) Records (heaviest weights) are not private data per se, but sharing them is a phase 6 decision.

---

## 9. Client integration

### 9.1 Calls

| Action | Call |
|---|---|
| Goal history | `from('weekly_goals').select('week_start, target').order('week_start')` → cache `mova.weeklyGoal` |
| Set / remove goal | `rpc('set_weekly_goal', { p_target, p_week_start: weekStartOf(today) })` (null removes). Success → update the cache in place |
| Goal of week W | `goalFor(rows, W)` = `target` of the row with the latest `week_start ≤ W`, else null (pure, `src/features/goals/goal.ts`). This is the carry-over (Q1): no row per week is needed |
| Goal change in week W | `goalChange(rows, W)` = null if there is no row with `week_start = W`; else `{ from: goalFor(rows, W − 7 days), to: row.target }` → "set" (from null), "changed", "removed" (to null). Pure, `goal.ts` |
| Records (all exercises) | `rpc('exercise_records')` → cache `mova.records` `{ userId, at, byExercise }` |
| Progress of one exercise | `rpc('exercise_progress', { p_exercise_id })` → cache per exercise in memory (and the last 5 opened in `mova.progress`) |
| Session sets (HISTORY) | `from('workout_sets').select('workout_id, set_number, reps, weight_kg, added_weight_kg, duration_sec').eq('exercise_id', id).in('workout_id', pageIds).order('set_number')` |
| Own archived exercises | `from('exercises').select('id, name, kind, muscle_group, allows_added_weight, archived_at').not('archived_at', 'is', null)` (RLS: own only; globals are never archived) |
| Edit own exercise | `from('exercises').update({ name, muscle_group }).eq('id', id).select(...).single()`; archive: `update({ archived_at: new Date().toISOString() })`; unarchive: `update({ archived_at: null })` → refresh `mova.exercises` |
| Routines | `from('routines').select('id, name, rotation_position, routine_exercises(position, exercise_id, target_sets)').order('name')` → cache `mova.routines` |
| Last split routine done | `from('workouts').select('routine_id').in('routine_id', splitIds).order('workout_date', { ascending: false }).order('created_at', { ascending: false }).limit(1).maybeSingle()` (with the routines load) |
| Save routine(s) | `rpc('save_routines', { p_routines, p_replace_split })` → uuid[] → reload routines |
| Split order | `rpc('set_split_order', { p_routine_ids })` |
| Delete routine | `from('routines').delete().eq('id', id).select('id')` (0 rows = already gone = success) |
| Body weight log | `from('body_weight_log').select('measured_on, body_weight_kg').order('measured_on')` → cache `mova.bodyWeightLog` (also loaded when the Start sheet opens, replacing spec 06's `profiles_private` read) |
| Add / edit / delete body weight | `rpc('save_body_weight', { p_kg, p_date, p_old_date })` (`p_old_date` only when editing) / `rpc('delete_body_weight', { p_date })` → reload the log; `mova.bodyWeight` (spec 06 cache) becomes the latest entry |
| Calendar month | `rpc('workout_summaries_between', { p_from: gridStart, p_to: gridEnd })` → session cache per month |
| Dashboard | `rpc('training_days', { p_from })`, `rpc('muscle_group_sets', { p_from })` with `p_from` = Monday of the current week − 77 days (12 weeks for A; 56 days for B are inside), `rpc('recent_records', { p_since: today − 90 })` → cache `mova.stats`. Loaded when Me opens (stale-while-revalidate) and after a workout SAVE (local merge first, §9.8) |

**Types:** extend `src/lib/database.types.ts` (hand-written, `supabase gen types` format) with the four tables, `workouts.routine_id` and the fifteen new functions (`workout_summaries` keeps its type).

### 9.2 Records and PR detection (`src/features/progress/records.ts`, pure, Q5)

```ts
type PrType = 'weight' | 'e1rm' | 'reps' | 'added' | 'duration'

interface Bests {             // all-time bests before the current workout (from exercise_records)
  sessionCount: number
  weightKg: number | null; e1rmKg: number | null
  reps: number | null; addedKg: number | null; durationSec: number | null
}
```
- `e1rmKg(weight, reps)`: null outside 1–12 reps; reps 1 → weight; else `round2(weight × (1 + reps / 30))`. Must equal the SQL `e1rm_kg`.
- **Types per kind:** weighted → `weight`, `e1rm`; bodyweight → `reps`, `added` (added only when the exercise allows it); timed → `duration`.
- `liveRecordSet(bests, sets, kind)`: walks the workout's sets in order with a running best = max(bests, earlier sets). A set is a record for type T if `bests.sessionCount > 0` and its value **>** the running best (`coalesce 0`). Returns the index of the set that currently holds the best record value (for the gold chip; ties → the earliest), plus the types it beat.
- `workoutRecords(bests, sets, kind)` for the summary: per type, the best value of this workout if it beats `bests`; returns `{ type, value, reps?, previous }[]`.
- Comparisons on values rounded to 0.01 kg; display: weights as stored (0.25 grid), e1RM rounded to 0.5 kg ("116.5"), time as "1:30".
- **Body weight is never part of a record** (as "vs last time", spec 06 §9.4).
- **After SAVE** (also when queued): update `mova.records` from the payload (sessionCount + 1, new maxima), so the next workout on this device compares against it even before an upload.

### 9.3 Chart data (`src/features/progress/chartData.ts`, pure)
- `pointsFor(rows, metric, range, today)` → `{ x: workout_date, y, id: workout_id }[]`, dropping sessions where the metric is null (e.g. STRENGTH for sessions with only > 12 reps; EXTRA KG for sessions without added weight).
- `recordPointId(points, metric)` = earliest point with the max y (none for VOLUME).
- `niceTicks(min, max, 3)`; y padding 10 %; 3M = today − 91 days, 1Y = today − 365 days.

### 9.4 Routines in the start sheet (`src/features/routines/`)
- **Next up** (`nextRoutine(split, lastDoneId, queuedRoutineIds)`, pure): the last split routine done is the newest of (server "last split routine done", pending outbox payloads with a `routine_id` in the split, newest first). Next = the split routine after it (wraps); none done or not found → the first split routine.
- **Filling the selection:** as REPEAT LAST: routine exercises in position order with `target_sets` as planned sets; archived / not in the catalog cache → skipped.
- **Draft:** `source: { kind: 'routine'; routineId }` (the `DraftSource` union grows; `v` stays 1, old drafts stay valid). `title` pre-filled with the routine name (Q12). The source stays `routine` even if the selection is changed before START or exercises change during the workout.
- **Payload:** `routine_id` = `source.routineId` for routine drafts, else null (§7.3).
- **Offline:** routine chips work from `mova.routines`; the "next" may be off if another device did the last split workout (accepted, it corrects on the next refresh).

### 9.5 Templates (`templates.ts`)
`createFromTemplate(template, catalog, existingNames)` → payload for `save_routines(…, p_replace_split = true)`: slugs mapped to catalog ids (missing skipped; a routine left empty is skipped), names de-duplicated (" 2"), every routine `in_split: true`, `target_sets: 3`.

**Replacing a split (v3, A2), client only, two calls:** (1) `from('routines').delete().in('id', currentSplitIds).select('id')`; (2) `save_routines(payload, true)` with `existingNames` = the names of the routines that are left (so the new ones are "Push", not "Push 2", and the 20 limit counts the freed slots). Deleting first is intended: the user confirmed with the second tap that the old split goes. If (2) fails after (1), the sheet shows "Couldn't save. Check your connection." with no split; tapping the template again (no arm needed now) finishes it. No new SQL: `p_replace_split` stays as a harmless backstop.

### 9.6 Goal celebration rule (Q2, exact)
State per device: `mova.goalCelebrated = { userId, weekStart, target }` = the week and the goal value last celebrated.

`shouldCelebrate({ event, workoutWeek, currentWeek, count, goal, flag })` (pure, `goal.ts`) returns true **only if all hold**:
1. `event === 'workout-saved'`: a one-shot module-memory event (`markWorkoutSaved(id, week)` in `goals/saveEvent.ts`), set by the summary right before it navigates to Today, after an online save (SAVE) and after an offline save (DONE). Today reads it once on mount; router state (`savedId`) only drives the F20 card entrance, because it survives a reload. Mount, reload, upload, delete, a goal edit or data from another device never produce this event. The 5 s window counts from the save, and a saved workout that is in neither the list nor the outbox yet counts as +1 for the week.
2. `workoutWeek === currentWeek` (saving a draft of last week, spec 06 §0.1 P1, may add GOAL MET to last week's header via G6 but never celebrates).
3. `goal !== null && count ≥ goal` after the save (count as §4.1: saved + pending outbox).
4. `flag.weekStart !== currentWeek || goal > flag.target`: not yet celebrated this week, **or** celebrated at a lower goal.

When it returns true: play G3, then write `{ weekStart: currentWeek, target: goal }`. A goal edit never writes the flag.

**Reset (user decision, 2026-12-18):** `shouldResetCelebration({ currentWeek, goal, count, countSettled, flag })` (pure, `goal.ts`) clears the flag of the current week when (a) the goal of this week is null, or (b) the count is **settled** and `count < flag.target`. `countSettled` = the Today list was loaded from the network in this session and is not stale (plus the outbox), never a cache-only or loading count; otherwise a reload would reset wrongly and celebrate again on the next extra workout. The ring checks it after every goal or count change, except while a fresh save is being celebrated. Lowering the goal alone (count ≥ flag.target) keeps the flag.

| Situation | Result |
|---|---|
| Goal 3; the 3rd workout is saved | G3 |
| A 4th workout | no G3 (3 ≤ 3 celebrated) – caption "· 1 extra" |
| Goal 4, 2 done, lowered to 2 | G4 (gold, quiet); flag untouched |
| … then a 3rd workout is saved | **G3** (count 3 ≥ 2, nothing celebrated yet this week) |
| Goal 3 celebrated, raised to 5, workouts 4 and 5 saved | 4th: ring chalk 4/5; 5th: **G3** (5 > 3) |
| Goal 3 celebrated, raised to 4, lowered back to 3 | G4 quietly; no G3 (3 ≤ 3) |
| Goal 3 celebrated, a workout deleted (2/3), a new one saved (3/3) | **G3 again** (count fell below the celebrated 3: reset) |
| Goal 3 celebrated (3/3), goal removed, set to 3 again, a 4th workout saved | **G3** (removal reset the flag) |
| Goal 3 celebrated (3/3), goal lowered to 2 or raised to 4 and back to 3 | no reset, no G3 (count stays ≥ 3) |
| App reloaded while the list is still loading or only cached | no reset (count not settled) |
| Workout saved offline | G3 as online (the outbox item counts) |
| Workout saved on another device | this device shows the ring gold via G4 at its next render, no G3 |
| App reloaded right after G3 | no replay (no save event) |

### 9.7 Body weight as of a date (Q13, `src/features/profile/bodyWeight.ts`, pure)
- `bodyWeightAt(entries, date)` = the latest entry with `measured_on ≤ date`; none → the earliest entry (§0.1 P1); no entries → null. **Must equal SQL `body_weight_at`.**
- Draft volume (overview header, summary): `bodyWeightAt(log, draft.workoutDate)`. The summary hint shows that value and its entry date.
- Payload: the new client **omits** `body_weight_kg` (the server reads the log). Outbox `meta` volume uses the same as-of value.
- Saved workouts (Today cards, detail sheet, calendar rows): the server's `volume_kg` (already as of the date). After a back-dated or edited entry the next refresh of these lists shows the corrected volumes; no special invalidation beyond refetching `workout_summaries` when the body weight sheet closes after a change.
- Change sign in the list: `entry.kg − previousEntry.kg`, rounded to 0.1, "−0.5 kg" / "+1.0 kg" / "±0" ("no change" is possible when a user confirms the same value).

### 9.8 Dashboard data (`src/features/stats/stats.ts`, pure)
- `weeklyCounts(days, goals, currentWeek, createdAt, 12)` → 12 slots `{ weekStart, count, goal, met }` (weeks before the account's first week flagged `empty`: no bar, no tick).
- `average` = sum of counts ÷ number of non-empty slots, one decimal.
- `rolling(days, today, 28)` → `{ workouts, sets, volume }` for days `today−27 … today` and `today−55 … today−28`.
- `muscleRows(sets, groups, currentWeek)` → per group `{ key, label, thisWeek, avg4 }` (avg4 = the 4 weeks before the current one ÷ 4, rounded to 0.5), shown / hidden per §4.12 C, scale max over both views (min 10).
- `recordRows(records, catalog, today)` → grouped by `(exercise_id, workout_id)`, first type in the order weight, e1rm, reps, added, duration; newest 5; `isNew` only for the newest row and only if `workout_date ≥ today − 6`.
- **Pending outbox items** are merged into days and muscle sets from their payloads (catalog cache gives the muscle group), so a just-saved offline workout shows at once. Records from pending items appear after upload (the summary already celebrated them).

### 9.9 Calendar data (`src/features/calendar/calendar.ts`, pure)
- `monthGrid(month)` → week rows (Monday first) with in-month flags; `gridStart` / `gridEnd`.
- `dayStates(summaries, outbox, today)` → per date `{ count, isToday, isFuture }`.
- `weekStates(rows, goals, counts)` → per week `{ count, goal, met, change: goalChange(...) }`.
- First month = the month of `profiles.created_at` (no workout can be older than the account; already in `mova.profile`).

---

## 10. Caching & offline

| Key | Content | Written | Cleared |
|---|---|---|---|
| `mova.weeklyGoal` | `{ userId, at, rows: { weekStart, target }[] }` | goal load / save | logout |
| `mova.goalCelebrated` | `{ userId, weekStart, target }` (§9.6) | G3 only | logout |
| `mova.stats` | `{ userId, at, days, muscleSets, records }` (§9.8) | dashboard load, local merge after SAVE | logout |
| (memory) calendar months | `Map<month, summaries>` for the app session | calendar loads | reload / logout |
| (memory) `statsRevealed` | boolean: D1 played in this app session | D1 | reload |
| `mova.records` | `{ userId, at, byExercise: Record<id, Bests & { lastDate }> }` | `exercise_records` load (Start sheet open, Me open, summary when stale), local update after SAVE (§9.2) | logout |
| `mova.progress` | last 5 opened exercises' `exercise_progress` rows | detail sheet load | logout |
| `mova.routines` | `{ userId, at, routines, lastSplitRoutineId }` | routines load / save / delete, after a routine workout's SAVE | logout |
| `mova.bodyWeightLog` | `{ userId, at, entries }` | log load / save / delete | logout (also involuntary: private data, like `mova.bodyWeight`) |

All are stale-while-revalidate (show cache, refresh when online), checked against the signed-in user id. Logout cleanup (spec 06 §10.4) adds these keys. **Writes need a connection** (goal, routines, exercise edits, body weight) and show an inline error offline; **reading and starting a routine work offline** from cache. The goal ring works offline from `mova.weeklyGoal` + the cached recent list + the outbox. The dashboard works offline from `mova.stats` + the outbox; the calendar shows cached months of this session (the current month is also derivable from the recent list).

---

## 11. Placeholders removed

| Placeholder | Action |
|---|---|
| `ME_ROWS` (Exercises, Goals) and their `demoTitle` branch | **Delete** (§4.3) |
| `Filler` in `MePanel` | **Delete** |
| Body weight form in `ProfileSheet` | **Replace** by the row button (§4.9) |
| `DemoSheet`, `CREW`, `Filler` in Crew, `FILLER_TEXT` | **Stay** until phase 6 |
| `/dev/ui` | New sections with **local fake data only**: `LineChart` (metrics, ranges, 0 / 1 / 2 / 60 points, record point, scrub, replay C1) and `StepChart` (1 entry, sparse entries over a year, carry-in, dashed last stretch, B2 replay), goal ring states (no goal, 0/3, 2/3, 3/3 with G3 replay, 4/3, goal lowered → G4, goal note), a **celebration rule checker** (step through the §9.6 table: save / lower / raise / delete buttons, shows G3 or G4), live PR chip (R1 replay), NEW RECORDS (R2 replay, normal and closed), `records.ts` table checker (type a few sets + bests, see which set is gold), **calendar** (fake months incl. a 6-row month, met / missed / no-goal weeks, goal change, K1–K3 replay), **dashboard** (empty, few data, full; D1 replay, D2 toggle) |

---

## 12. Accessibility

- **Goal ring:** the card is one button; `ProgressRing` keeps `role="progressbar"` with `aria-valuetext="2 of 3 workouts this week"` (over: "4 workouts this week, goal 3 reached"). G3 announces "Weekly goal reached" (polite).
- **Week headers:** "GOAL MET" is real text inside the `<h2>`.
- **Chart:** `role="group"`, `aria-roledescription="chart"`, `aria-label` summary: "Strength, estimated one-rep max, 14 sessions in 3 months, from 100 to 116.5 kilograms. Record 116.5 kilograms on 15 December." The readout is a polite live region (debounced 300 ms during a scrub, so it does not chatter). ‹ / › have labels "Previous session" / "Next session". Marks are `aria-hidden`; the HISTORY list is the full accessible data.
- **Segmented controls:** buttons with `aria-pressed`, grouped with `role="group"` + `aria-label="Chart value"` / "Time range".
- **Records tiles:** each tile is one text block ("Heaviest, 102.5 kilograms, 3 reps, 15 December").
- **Live PR:** in the hold announcement (§4.5); chip `aria-label` "Set 2, 102.5 kilograms, 3 reps, personal record. Edit."
- **NEW RECORDS:** a `<h2>`; badge text "New PR" is real text, not only color.
- **Gold is never the only signal:** "PR", "NEW PR", "GOAL MET", "Goal reached." always accompany it (color-blind safe, spec 01 §3.5).
- **Routines:** reorder via ↑ / ↓ with "Push moved to position 2" announcements (as spec 06 §12); the NEXT tag is text in the row name ("Push, next"). v3: DELETE buttons name the routine ("Delete Push", armed "Tap again to delete Push"), "Push deleted." is announced and focus moves as §4.7 says.
- **Calendar 2+ days (v3, U2):** gold is not the only signal: the legend names the gold dot and the day's label says "2 workouts" (colour alone separates 1 from 2+ visually, user decision).
- **Body weight:** entry rows are buttons naming value, date and change ("78.5 kilograms on Tuesday 3 December 2026, 0.5 less than before. Edit"); the date field is a native, labelled date input; the step chart's `aria-label` says "Body weight, 6 entries in a year, from 80 to 78.5 kilograms, current 78.5 since 3 December"; the entry list is the full accessible data.
- **Goal note:** plain text in the card (and inside the card button's `aria-label`: "… Goal changed this week, was 3").
- **Calendar:** `role="grid"` with `aria-labelledby` = the month title; each in-month day is a `gridcell` button with a roving `tabIndex` and a label like "Tuesday 16 December, 2 workouts" / "Monday 15 December, no workout"; week rows carry `aria-label` "Week 51, 3 workouts, goal met" (or no goal phrase). The legend is real text. Month changes are announced through the title's polite live region. Future days are `aria-disabled`.
- **Dashboard:** each block is a `<section>` with a heading. Charts are `aria-hidden`; their meaning is in real text: A's `aria-label` (and the calendar for details), B's tiles are text, C is a `<ul>` with visible text per row ("Chest 12"; accessible "Chest, 12 sets this week"), D rows are buttons with full text, E's card label "Body weight 78.5 kilograms since 3 December". The THIS WEEK / 4-WEEK AVG control uses `aria-pressed`.
- **Targets** ≥ 48 px; chart step buttons 48 px.
- **Reduced motion:** every row of §6 has its fallback; read live.

---

## 13. Edge cases

| Case | Behaviour |
|---|---|
| No goal set | Today shows the "Set a weekly goal" card; week headers never show GOAL MET (no goal = nothing to meet) |
| Goal set once, many weeks pass | Every later week uses it without any write (carry-over, Q1); the note "Goal set this week." shows only in the week it was set |
| Goal removed mid-week (`target` null) | Ring disappears (G5 back to the card, note "Goal removed this week · was 3"); later weeks have no goal until a new one is set; past weeks keep their GOAL MET |
| Goal raised above the count after a celebration | Ring turns chalk again (arc shrinks, G2); reaching the new, higher goal **by a saved workout** plays G3 again (§9.6) |
| Goal lowered so it is reached | Gold at once (G4), no celebration (Q2); the next saved workout of the week plays G3 |
| Goal changed twice in one week | One row (upsert); the last value counts; the note shows "was" = the goal before this week |
| Goal changed and changed back in one week (3 → 4 → 3) | The row is deleted (net no change), no note, no marker in the history |
| Goal changed in a week without workouts | Visible in the calendar week detail only (RECENT lists only weeks with workouts) |
| Draft of last week saved on Monday (spec 06 §0.1 P1) | Last week's count and GOAL MET update (G6); no G3 (not the current week) |
| Goal set near midnight Sunday / in another time zone | The client sends the Monday of its local week; the server accepts Mondays within UTC −7…+1 days |
| Device clock wrong by days | `set_weekly_goal` may answer `invalid_week` → "Couldn't save. Check your phone's date." |
| Workout saved offline | Counts toward the ring at once (outbox pending); if later rejected it stops counting |
| Workout deleted | Ring and GOAL MET recompute (G2 / G6); no "un-celebration" |
| Two workouts on one day | Both count (frequency = saved workouts, not days) |
| Draft open, not saved | Does not count; the ring changes on SAVE |
| Week rolls over while Today is open | `useToday()` already re-renders at midnight; the ring resets to the new week (no animation beyond G2) |
| First session of an exercise | No PR (baseline). The summary per-exercise row still says FIRST TIME |
| Tie with the best | Not a PR |
| PR on a set later edited down / deleted | Gold chip recomputed; may disappear |
| Two sets beat the old best in one workout | Only the better one is gold at the end; the summary shows one line per type with the best value |
| Weighted set with > 12 reps | No e1RM from it; heaviest weight still counts |
| e1RM from a 1-rep set vs Epley jump between 1 and 2 reps | Accepted (standard practice); display rounds to 0.5 kg |
| New device, no records cache, offline | No live PR; the summary shows NEW RECORDS only after an online refresh; history and chart are always correct (server) |
| Records cache stale (workout saved on another device) | A false live PR is possible until the next refresh (Start sheet open refreshes it); the server-side history stays correct |
| Workout deleted that held a record | `exercise_progress` / `exercise_records` recompute; the previous best becomes the record again |
| Exercise archived | Leaves the picker and routine starts (skipped with a note); stays in Me under ARCHIVED (SHOW ALL), its detail and history work, drafts that contain it still save (spec 06 §13) |
| Rename to an existing name | `23505` → field error |
| Global exercise | No manage block; RLS blocks updates anyway (spec 06 E4) |
| Chart: 0 sessions / 1 session | Empty text / single point with hint |
| Chart: all values equal | y range ± 5 % around the value (never a zero-height scale) |
| Chart: STRENGTH with sessions that have only > 12 reps | Those sessions have no point on STRENGTH; they appear on HEAVIEST and VOLUME |
| Very long history (500 sessions, ALL) | Points are drawn; the line is one path; scrub picks the nearest by x (binary search) |
| Routine with an archived or another member's exercise | Archived: skipped at start with a note; another member's: impossible (RLS insert policy) |
| Routine deleted that was "last done" | Next = first split routine (or the one after the most recent remaining split routine done) |
| Routine deleted while a draft uses it / an outbox item references it | `save_workout` stores `routine_id` null; the workout keeps the routine name as title |
| Routine renamed | Old workouts keep their saved title |
| Free routine started | Does not move the split's NEXT |
| Spontaneous workout while a split exists | Exactly phase 4; counts for goal, stats, calendar; does not move NEXT (§0.2) |
| Template with existing names | " 2" appended (only against routines that are left after a split replacement, v3) |
| Routine deleted from the routines sheet (v3) | Same as the editor's DELETE ROUTINE: workouts keep data and title (`routine_id` null), NEXT recomputes (rows above), unsaved editor changes for that id are dropped, START FROM loses the chip after the reload |
| Template replaces a split, the delete succeeds and the save fails (v3) | No split, error under the templates; one more tap on the template creates it (no arm, the split is empty). OTHER ROUTINES are never touched |
| Routine parked under OTHER ROUTINES before v3 (e.g. "Legs") | Stays until the user deletes it (EDIT → DELETE or the editor); no automatic clean-up of user data |
| Delete offline (v3) | "Can't change routines offline."; nothing changes |
| 20 routines | NEW ROUTINE and templates disabled; server `too_many_routines` as backstop |
| Two devices reorder the split at once | Last write wins (`set_split_order` sets the whole order) |
| Routine editor closed with unsaved changes | Restored on reopen this session; lost on reload |
| Phase 4 workout saved today whose snapshot differs from the Profile value | Backfill (2) dates its entry with the UTC day, so that one day takes its volume from the Profile value. At most one day per member; accepted |
| Body weight saved twice on one day | The second replaces the first (the button said "REPLACE ENTRY OF …" and needed a second tap) |
| Same value as the current one saved again | Allowed (a confirmation, "±0" in the list); volumes do not change |
| Back-dated entry (e.g. last Tuesday) | Workouts from Tuesday until the next entry use it (BW4); Today / detail volumes update on the next refresh |
| Entry edited to another date that has an entry | Second tap needed; the target day's entry is replaced, the old date's entry removed (one transaction) |
| Latest body weight entry deleted | The previous entry becomes current (`sync_current_body_weight`); all deleted → no body weight (volume counts only added weight, spec 06 behaviour) |
| Only entry is newer than old bodyweight workouts | Those workouts use it (first entry counts backward, §0.1 P1) |
| Last entry many months old | Still the current value; the sheet and tile show "since <date>"; no warning, no reminder (BW1) |
| Body weight entry dated "today" in UTC+14 while UTC is still yesterday | Accepted (server allows up to UTC today + 1) |
| Date field set to the future (manipulated input) | Server `date_in_future` → "The date can't be in the future." |
| Old client (before this release) saves body weight in Profile / sends a snapshot | Writes `profiles_private` / `workouts.body_weight_kg`, which are no longer read; the log misses that value. Accepted (one release window; a reload gets the new client) |
| Migration backfill: snapshots 80, 80, 81, 80 on four dates | Entries 80 (first date), 81, 80: only changes are kept |
| Calendar: month with 6 week rows | Grid grows to 6 rows; the week detail moves down (no animation of the height) |
| Calendar: week spanning two months | Shown in both months; the band and the week status count the whole week; out-of-month cells stay blank |
| Calendar: two workouts on one day | Gold dot (v3, U2); label "2 workouts" |
| Calendar: today has 2+ workouts and is not selected (v3) | Gold dot + the faint today outline; both stay readable (outline at the cell edge, dot under the number) |
| Calendar: swipe beyond the current month / before the first month | Damped drag, snap back; ‹ / › disabled there |
| Calendar opened offline, month never loaded | Dates visible, "Can't load this month." + TRY AGAIN; the current month falls back to the recent list cache |
| Dashboard: new user | Only "Your stats show up after your first workout." |
| Dashboard: account younger than 12 weeks | Fewer bars, the rest empty slots; average over existing weeks |
| Dashboard: custom exercise without muscle group | Counted under "Other" (last row) |
| Dashboard: a record from 8 days ago is the newest | Chalk "PR" chip, no gold (NEW only within 7 days) |
| Dashboard: two records in one session (weight and e1RM) | One row (weight first); the exercise detail shows both |
| Dashboard: Me visited 20 times a day | D1 once per app session; afterwards static (D3), values update quietly (D2) |
| Body weight is never in records or the goal | By design (§9.2) |
| Admin / other member reads goals, routines, body weight log | 0 rows (Appendix A) |
| User deleted | Cascades: goals, routines (+ their exercises, deferred FK), body weight log, workouts (`routine_id` set-null on rows that are deleted anyway) |
| Reduced motion toggled while on Today | Next animation uses the new mode |

---

## 14. Files for the coder

| File | Change |
|---|---|
| `supabase/migrations/20261218000500_progress_goals.sql` | New: §7.2 → §7.3 (incl. `save_workout` with the three changes) → §7.4 → §7.5 → §7.6 (incl. `workout_summaries` replaced) → §8 → backfill (§7.4, two statements) |
| `supabase/snippets/rls_smoke_test.sql` | Append Appendix A |
| `src/lib/database.types.ts` | Four tables, `workouts.routine_id`, fifteen new functions |
| `src/lib/motion.ts` | `sequence.progress` (§6) |
| `src/components/LineChart.tsx` | New (§4.4.2–4.4.3, C1–C5), incl. `curve="step"` and `StepChart` (§4.9, B2) |
| `src/components/BarChart.tsx` | New, small: vertical bars with an optional step goal line (dashboard A) and a horizontal bar list variant (dashboard C); `div`s with `transform` for the bars (compositor), D1 / D2 |
| `src/features/calendar/` | `calendar.ts` (pure, §9.9), `useCalendarMonth.ts`, `CalendarSheet.tsx`, `CalendarGrid.tsx` (grid, swipe, keyboard, K1–K4), `WeekDetail.tsx` |
| `src/features/stats/` | `stats.ts` (pure, §9.8), `useStats.ts`, `StatsDashboard.tsx`, `ConsistencyBlock.tsx`, `RollingBlock.tsx`, `MuscleBlock.tsx`, `RecordsBlock.tsx`, `BodyWeightTile.tsx` |
| `src/components/SegmentedControl.tsx` | New, small: a `role="group"` of `secondary s` buttons with `aria-pressed` (used by chart metric / range; the create form's type control may adopt it) |
| `src/app/sheets.ts` | Ids `goal`, `exercise`, `routines`, `routine`, `body-weight`, `calendar` (§3.1) |
| `src/features/goals/` | `goal.ts` (pure: `goalFor`, `goalChange`, caption and note text, `shouldCelebrate` §9.6), `useWeeklyGoal.ts` (cache + load + save), `GoalSheet.tsx`, `GoalCard.tsx` (Today block incl. G3 / G4 / G5 / G7) |
| `src/features/progress/` | `records.ts`, `chartData.ts` (pure), `useRecords.ts`, `useExerciseProgress.ts`, `ExerciseDetailSheet.tsx`, `RecordsTiles.tsx`, `ExerciseHistory.tsx`, `ExerciseList.tsx` (Me section), `NewRecords.tsx` (summary block) |
| `src/features/routines/` | `templates.ts`, `next.ts` (pure), `useRoutines.ts`, `RoutinesSheet.tsx`, `RoutineEditorSheet.tsx` |
| `src/features/exercises/StartFrom.tsx` | Routine chips (§4.10) |
| `src/features/exercises/CreateExerciseForm.tsx` | `edit` mode (§4.4.4) |
| `src/features/exercises/ExercisePicker.tsx` | `mode="add"` reused in the routine editor (label "IN ROUTINE") |
| `src/features/workouts/draft.ts`, `outbox.ts`, `StartSheet.tsx` | `DraftSource` routine variant, title pre-fill, `routine_id` in the payload, **no `body_weight_kg` in the payload**, draft / outbox volume via `bodyWeightAt` (§9.7), update `mova.records` / `mova.routines` / `mova.stats` after SAVE, `markWorkoutSaved` + `navigate('/today', { state: { savedId } })` (§9.6). Start sheet selection stays empty on open (§0.2) |
| `src/features/workouts/FocusScreen.tsx` (+ `SetChip.tsx`) | Gold PR chip, announcement (§4.5) |
| `src/features/workouts/SummaryPage.tsx` | NEW RECORDS (§4.6), body weight hint text with the as-of value and date (§4.9.2) |
| `src/features/workouts/WorkoutDetailSheet.tsx` | Exercise names → swap to `exercise/:id` with `state.from`; ‹ CALENDAR when opened from the calendar |
| `src/features/today/TodayPanel.tsx` | Goal block incl. goal note, GOAL MET headers + goal-change line, CALENDAR button (§4.1), G3 trigger from the one-shot save event (§9.6) |
| `src/features/me/MePanel.tsx`, `src/features/placeholder/data.ts` | §4.3 (dashboard first), §11 |
| `src/features/profile/ProfileSheet.tsx`, `bodyWeight.ts` (`bodyWeightAt`, parsing), new `BodyWeightSheet.tsx`, `BodyWeightForm.tsx`, `useBodyWeightLog.ts` | §4.9 |
| `src/features/auth/AuthProvider.tsx` | Logout cleanup of the new cache keys (§10) |
| `src/features/dev-ui/*` | §11 sections |
| `LINKS.md`, `docs/decisions.md` | §15 |

Commits, e.g.: `feat(db): weekly goals, routines, body weight log, progress and stats functions`, `feat(goals): weekly goal sheet and ring on Today`, `feat(progress): line and step chart component`, `feat(progress): exercise detail with records, chart and history`, `feat(progress): live PR chip and new records on the summary`, `feat(calendar): training calendar sheet`, `feat(stats): dashboard on Me`, `feat(routines): routines, split and templates`, `feat(workouts): start from a routine`, `feat(profile): sparse body weight log`, `docs: …`.

**Suggested build order** (each step testable on staging): migration + types → pure modules (`goal.ts`, `records.ts`, `chartData.ts`, `stats.ts`, `calendar.ts`, `bodyWeight.ts`, `next.ts`, `templates.ts`) checked in `/dev/ui` → goal sheet + ring on Today (incl. §9.6) → `LineChart` / `StepChart` in `/dev/ui` → body weight sheet + Profile row + as-of volume → exercise detail + Me list → live PR + NEW RECORDS → calendar sheet → stats dashboard → routines sheet + editor + templates → START FROM chips + `save_workout` routine link.

---

## 15. Doc and config updates

- **`LINKS.md`:** §3.2.
- **`docs/decisions.md`:** the §0 answers are logged as 2026-12-18 user decisions (v2). After approval, add (dated that day, one line each): the §0.1 answers; "weekly goal is a history written only by `set_weekly_goal` (current week only, net changes only)"; "PRs are computed at read time, never stored; e1RM = Epley for 1–12 reps, mirrored in SQL and client"; "one split = routines with `rotation_position`; next up is derived from the last split workout, not stored and not weekday-based"; "body weight log is the single source; volume uses `body_weight_at(workout_date)`; the spec 06 snapshot is no longer read"; "dashboard aggregates computed at read time by invoker functions"; "gold budget per screen (§4)".
- **`PLAN.md`** (by the main session after approval): §9 draft note → "final schema for weekly_goals, routines, body_weight_log: spec 07 §7"; §9.1 `get_exercise_progress` → `exercise_progress` / `exercise_records` (+ dashboard functions §7.6); §16 tick "Weekly frequency goal and optional splits/routines".
- **`docs/NEXT.md`:** after release (not now).

---

## 16. Running the migration in the Supabase SQL Editor (step by step)

> As in spec 06 §16, in the browser on supabase.com, project **mova** open. **You never need the `service_role` / secret key.** Staging and production share the database, so the new tables exist for both at once. Running it before the app update is safe: the old app does not use the new tables, and `save_workout` keeps working for it (it ignores `routine_id` when the payload has none).

1. **Run:** left sidebar → **SQL Editor** → **+ New query** → on GitHub open `supabase/migrations/20261218000500_progress_goals.sql` (branch `feature/progress-goals`) → **Copy raw file** → paste → **Run**. Expected: "Success. No rows returned". A "destructive operation" dialog about `drop policy if exists` is harmless → **Run this query**. A red error: copy it to Claude; the file can be run again after a fix.
2. **Check the tables:** **Table Editor** shows `weekly_goals`, `routines`, `routine_exercises`, `body_weight_log`, each "RLS enabled". `workouts` has a new column `routine_id`.
3. **Check the backfill:** New query → `select user_id, measured_on, body_weight_kg from public.body_weight_log order by user_id, measured_on;` → one row per member for each date on which their workout snapshot changed, plus today if the Profile value differs. Then `select p.user_id, p.body_weight_kg, l.body_weight_kg from public.profiles_private p left join lateral (select body_weight_kg from public.body_weight_log where user_id = p.user_id order by measured_on desc limit 1) l on true where p.body_weight_kg is not null;` → both columns equal on every row.
4. **Smoke test:** as spec 06 §16.4, with the **phase 5 part** of `supabase/snippets/rls_smoke_test.sql` (from `-- ===== Phase 5`), blocks one at a time, compare with the `expect` comments.

---

## 17. Acceptance criteria

**Data & security**
1. [ ] The migration runs twice without errors; the backfill turns snapshots into change-only entries and adds today's Profile value only if it differs; a second run inserts nothing.
2. [ ] Appendix A passes: anon has no access; members read and write only their own goals (via `set_weekly_goal`, current week only; direct writes denied), routines (no foreign custom exercises), body weight log; the admin sees none of it; `save_workout` links only own routines and ignores foreign ones; the dashboard / calendar functions return only the caller's data.
3. [ ] `exercise_progress` flags: first session never a PR; a heavier session sets `pr_weight`; a tie does not; `exercise_records` returns the same bests as the chart's record point.
3a. [ ] `recent_records` returns exactly the sessions that `exercise_progress` flags (same exercise, same types) for the test data of Appendix A P1.
4. [ ] `e1rm_kg` and the client `e1rmKg` agree on a table of at least 10 inputs (incl. 1, 12, 13 reps, 0 kg); `body_weight_at` and `bodyWeightAt` agree on: before the first entry, on an entry date, between entries, after the last, no entries.
5. [ ] Deleting a routine keeps its workouts (title intact, `routine_id` null). Deleting a body weight entry updates `profiles_private`.
5a. [ ] `workout_summaries` returns the same rows and columns as before the migration for a member without body weight entries (phase 4 code unchanged).

**Goal**
6. [ ] No goal → Today card with SET GOAL; the goal sheet saves 1–7, removes with two taps, works from Today and from Me; the sheet states the carry-over ("Counts for this week and every week after…") and "Your goal since …".
6a. [ ] **Carry-over:** a goal set in one week is the goal of every later week without any new row (test by setting it, then checking next week's ring / the calendar); removing it removes it for later weeks only.
7. [ ] The ring counts saved + queued workouts of the current local week (not the draft), shows "2/3" and the right caption, and follows **every row of the §9.6 table** (lower → G4 then G3 on the next save; raise → G3 again on reaching it; no G3 on edits, reloads, deletes + re-saves, other devices, last week's draft).
7a. [ ] **Goal changed marker:** the ring card shows "Goal set / changed this week · was N" in the week of a net change; RECENT headers of past weeks and the calendar week detail show "Goal changed to N (was M)"; 3 → 4 → 3 in one week leaves no marker.
8. [ ] Past weeks: GOAL MET only where count ≥ that week's goal (history), missed weeks unchanged (never "of N").

**Calendar**
8a. [ ] Calendar from Today (CALENDAR) and from the dashboard: trained days as small chalk dots, 2+ workout days as small gold dots (v3, U2), today as a faint outline that turns into the full outline when selected (v3, U1), met weeks banded (chalk, no gold), legend with the gold 2+ sample; ‹ / › / TODAY, swipe with damping at the ends, keyboard grid navigation; week detail with count, goal note and workout rows that open the workout detail and return with ‹ CALENDAR; K1–K4 incl. reduced motion.

**Stats dashboard**
8b. [ ] Me shows the dashboard first: A (12 bars, goal step line, average, "Goal met in X of the last 12 weeks" only when X ≥ 1), B (rolling 28-day tiles with the 28 days before), C (sets per muscle group, THIS WEEK / 4-WEEK AVG, hidden-groups line, shared scale), D (≤ 5 records, gold NEW only for the newest within 7 days), E (only with entries); empty and few-data states as §4.12; a just-saved (also offline) workout appears at once; D1 once per app session, D2 on changes, nothing on later visits.

**Progress & PRs**
9. [ ] Me → EXERCISES lists done exercises with correct meta, filter and SHOW ALL (never-done + ARCHIVED).
10. [ ] Exercise detail: records tiles per kind, chart with the metrics and ranges of Q7 / Q8, record point gold (never on VOLUME), scrub + ‹ / › + keys, HISTORY with PR tags and SHOW MORE, tap → workout detail; from a workout detail the ‹ WORKOUT button returns.
11. [ ] Own exercises: rename, change group, archive / unarchive; global ones have no manage block.
12. [ ] Live PR: a set above the all-time best turns its chip gold with the announcement; a later better set moves the gold; first-ever session never gold; editing recomputes.
13. [ ] Summary NEW RECORDS lists each PR with "was" values in gold (normal mode animated, closed mode reduced).

**Routines**
14. [ ] Templates create the routines in a new split. With an existing split the hint says it is replaced, the first tap arms "TAP AGAIN: REPLACE SPLIT", the second deletes the old split's routines (their workouts keep data and title) and creates the new ones with clean names; OTHER ROUTINES are untouched (v3, A2).
14a. [ ] Routines sheet EDIT mode (v3, A2): split rows ↑ / ↓; every row DELETE with two taps; a deleted routine disappears from the sheet, START FROM and the Me card meta, never reappears under OTHER ROUTINES; its workouts keep data and title; announcement and focus as §4.7. OTHER ROUTINES shows only routines with the split switch off, without per-row buttons, and is hidden when empty.
15. [ ] Routine editor: name, split switch (the only "out of the split, but keep" path), add (picker inside the sheet), reorder (drag + ↑ / ↓), planned sets, remove, save, delete (two-tap), unsaved changes restored within the session.
16. [ ] Start sheet: NEXT routine first, then the rest of the split, other routines, REPEAT LAST; a chip fills the selection (archived exercises skipped with a note); the workout saves with `routine_id` and the title "Push"; the next start shows the following routine as NEXT; a free routine does not move NEXT.

**Body weight**
17. [ ] Body weight sheet meets BW1–BW12: add with today or an earlier date ("78,5" works), stepper prefilled with the current value, replace-on-same-day with a second tap, edit value and date, delete (two-tap), change shown per entry, step chart with dashed last stretch and ≥ 4 kg y span (v3, A1: holds 2 px `--primary-60`, risers 1 px `--primary-30`, B2 fades holds with the points), no gold, no reminder anywhere. A workout's volume uses the value in effect at its date: logging a new value today leaves older workouts unchanged; a back-dated entry changes the workouts it covers after the next refresh. Profile shows the row that swaps to the sheet; the summary hint names the value and its date.

**Quality**
18. [ ] All animations follow §6 incl. reduced motion; G3 / R1 / R2 / C1 / K1–K3 / D1 pass the quality gate; nothing animates under the splash.
19. [ ] Only tokens; one primary button per view; gold budget per screen (§4) holds (Me: at most the NEW badge; calendar: only the 2+ workout dots, v3 U2; body weight: none).
20. [ ] Accessibility per §12 (VoiceOver: read a chart via ‹ / ›, set a goal, start a routine, move through the calendar grid, read the dashboard).
21. [ ] `goal.ts`, `records.ts`, `chartData.ts`, `stats.ts`, `calendar.ts`, `bodyWeight.ts`, `next.ts`, `templates.ts` are pure (unit tests if a runner exists, else the `/dev/ui` checkers).
22. [ ] `LINKS.md`, `docs/decisions.md` updated.
23. [ ] **Routines stay optional (§0.2):** with and without a split, the start sheet opens with an empty selection, START WORKOUT is the one primary action, a spontaneous workout works exactly as in phase 4; no screen (Today, start sheet, summary, goal sheet, dashboard, empty states) shows a routine prompt or "save as routine".

---

## 18. Verification checklist

**Desktop (staging or localhost)**
- [ ] Network: SET GOAL sends one `rpc/set_weekly_goal`; console `from('weekly_goals').insert(...)` → permission denied.
- [ ] Save a routine workout → payload has `routine_id`; `workouts.routine_id` set.
- [ ] DevTools offline: Today ring still shows, starting a routine works, editing a routine / goal shows the offline error.
- [ ] Keyboard: chart ← / → / Home / End; routines ↑ / ↓; goal stepper.
- [ ] Reduced-motion emulation: G1–G7, R1–R2, C1–C5, K1–K4, D1–D2, B1–B3, S1–S5 use the reduced column.
- [ ] Animations panel at 25 %: G3 after G2, R1 after the hold reset, C1 point timing, K1 bands after dots, D1 bars from the baseline.
- [ ] Wide tiers: goal block in the aside; new sheets as side sheets; chart 240 px; dashboard in two columns.
- [ ] Network: Me sends `training_days`, `muscle_group_sets`, `recent_records` once per open (cache shown first); calendar month switch sends one `workout_summaries_between` per new month.
- [ ] Body weight: add an entry dated a week ago → the volume of a bodyweight workout from five days ago changes after refresh; one from ten days ago does not.

**iPhone (Safari, staging)**
- [ ] Set a goal of 2, save two short workouts → gold + pulse once; reload → stays gold, no second pulse. Raise to 3 → chalk, note "was 2"; save a third → pulse again.
- [ ] Calendar: swipe months with the thumb (no sheet drag, no Safari back swipe), tap days, open a workout and come back.
- [ ] Me: dashboard builds in once; switch tabs and back → static.
- [ ] A real PR set: gold chip right after the check, NEW RECORDS on the summary.
- [ ] Scrub the chart with a thumb inside the sheet: no sheet drag, vertical scroll still works, no Safari back swipe from the edge.
- [ ] PPL template → start NEXT twice on two days → NEXT moves on.
- [ ] German keyboard "78,5" in Body weight; the iOS date picker in the date field; edit an entry's date.
- [ ] VoiceOver: ring value, chart summary, ‹ / › readout.
- [ ] Delete test data afterwards (workouts via the app; routines, goals, body weight entries via their sheets).

---

## 19. Research notes (December 2026)

Help pages were read through search excerpts (they block automated fetching); app behaviour may change.

v2 (same day) added §19.4–§19.6 for the dashboard, the body weight log and the calendar; sources were read through search excerpts as well.

### 19.1 Personal records
- **Hevy** distinguishes PR types: heaviest weight, best (estimated) 1RM, best set volume, best session volume, most reps (set / session), best time for duration exercises; separate **set records** (heaviest weight for a given rep count) do not trigger the live announcement. Live PR notifications fire as each set is finished. [Hevy help: What is a PR?](https://help.hevyapp.com/hc/en-us/articles/35649367857175-Personal-Records-PRs-and-Set-Records-Explained-How-They-Work-in-the-Hevy-App), [Hevy help: Set records vs personal records](https://help.hevyapp.com/hc/en-us/articles/38279531346455-Set-Records-vs-Personal-Records), [Hevy: exercise performance](https://www.hevyapp.com/features/exercise-performance/)
- **e1RM formulas:** Epley and Brzycki agree at 10 reps; accuracy drops above about 10 reps for all formulas. [Wikipedia: One-repetition maximum](https://en.wikipedia.org/wiki/One-repetition_maximum), [PMC review on 1RM prediction](https://pmc.ncbi.nlm.nih.gov/articles/PMC9465738)

**What MOVA takes:** few record types, one per "kind of progress" (weight, strength estimate, reps, extra weight, time), so gold stays rare (spec 01 §3.2.2); no volume records (volume depends on body weight for bodyweight work and on how many sets you did, not on getting stronger); the live moment after a set (Hevy) but quieter (a chip, no overlay); Epley capped at 12 reps (simple, the common app formula, and honest about the high-rep error).

### 19.2 Routines and splits (updates spec 06 §19.1)
- **Strong:** one template = one training day; no multi-day program container per a Jefit comparison; the free tier limits templates. [Jefit: best workout planner apps 2026](https://www.jefit.com/blog/best-workout-planner-app-in-2026-for-weight-training), [Strong on the App Store](https://apps.apple.com/app/strong/id464254577)
- **Hevy:** routines in folders to switch between programs; no automatic "next routine" found. [Hevy help: build a workout program](https://help.hevyapp.com/hc/en-us/articles/34953606698903-Build-a-Workout-Program-Create-Organize-Routines)
- **wger:** a routine tells you which workout is next in the rotation. [wger manual: routines](https://wger.readthedocs.io/en/latest/manual/routines.html)
- **Fitbod:** splits PPL / Upper-Lower / Full body, chosen by weekly frequency. [Fitbod help: app features](https://help.fitbod.me/hc/en-us/sections/360012732693-App-Features)

**What MOVA takes:** routines as the reusable unit (all apps); the split as a rotation with a derived "next up" (wger), not weekday-bound because MOVA's goal is frequency; one split instead of folders (a group of friends rarely runs several programs at once; switching = new split; v3: the old split's routines are deleted rather than kept, after the iPhone test showed parked routines as clutter); the three common splits as templates (Fitbod) so the feature is useful on day one; no "update the routine?" prompt (Hevy has it; it interrupts the save moment MOVA keeps calm).

### 19.3 Weekly goal
Unchanged from spec 06 §19.2 (Fitbod: N workouts per week, counts workouts not minutes; Hevy: weekly streaks, configurable week start). MOVA adds a goal **history** so a changed goal never rewrites past weeks.

### 19.4 Personal stats dashboard (v2): what is useful, evaluated
What the common apps show, and what research says about it:
- **Hevy** – Statistics tab: **sets per muscle group** per week / month / year, a **muscle distribution** body diagram, "main exercises", a training **calendar** with highlighted days, and a **weekly streak** (consecutive weeks with ≥ 1 workout) next to "rest days since last workout". [Hevy: sets per muscle group per week](https://www.hevyapp.com/features/sets-per-muscle-group-per-week/), [Hevy help: statistics explained](https://help.hevyapp.com/hc/en-us/articles/35702030346903-Hevy-Statistics-Explained-Track-Your-Training-Progress-and-Muscle-Growth), [Hevy help: calendar and streak](https://help.hevyapp.com/hc/en-us/articles/35380117933207-Track-Your-Workout-Consistency-with-the-Calendar-and-Streak-Features), [Hevy: muscle group chart](https://www.hevyapp.com/features/muscle-group-workout-chart/)
- **Strong** – "Workouts per week" widget, volume and 1RM graphs, body measurements. [Strong on the App Store](https://apps.apple.com/gb/app/id464254577)
- **Fitbod** – a per-muscle **recovery percentage**; the formula is not published and Fitbod's own pages disagree on recovery time (48–72 h vs 6–7 days). [Fitbod help: muscle recovery](https://help.fitbod.me/hc/en-us/articles/360006269014-Muscle-Recovery), [Fitbod blog: muscle recovery](https://fitbod.me/blog/muscle-recovery/)
- **Apple Fitness Trends** – compares the last 90 days with the last 365 days, so one odd day neither ruins nor rescues a trend. [Apple: track your trends](https://apple.co/36ggRsf)
- **Science on volume** – a meta-analysis found a graded dose-response between **weekly sets per muscle** and muscle growth; the category effect (< 5, 5–9, 10+ sets) was only a trend (P = 0.074), so exact targets are uncertain. [Schoenfeld, Ogborn & Krieger 2017 (PDF)](https://researchgate.net/profile/Brad-Schoenfeld/publication/305455324_Dose-response_relationship_between_weekly_resistance_training_volume_and_increases_in_muscle_mass_A_systematic_review_and_meta-analysis/links/59dc0269458515e9ab4527d6/Dose-response-relationship-between-weekly-resistance-training-volume-and-increases-in-muscle-mass-A-systematic-review-and-meta-analysis.pdf); for strength: [Ralston et al. 2017](https://pubmed.ncbi.nlm.nih.gov/28755103/)
- **Science on habits** – in Lally et al. 2010, missing one opportunity did not materially affect habit formation; very inconsistent people did not form habits. [UCL summary](https://www.ucl.ac.uk/news/2009/aug/how-long-does-it-take-form-habit), [core.ac.uk PDF](https://core.ac.uk/download/70653523.pdf)

| Candidate | Useful? | v1 decision |
|---|---|---|
| Workouts per week (consistency) with the goal | **High.** It is MOVA's own goal; weekly framing matches the habit research (a missed day does not matter, regularity does) | **A · CONSISTENCY**, 12 weeks, goal as a line |
| Period summary (workouts, sets, volume) vs the period before | **Medium-high.** Gives the "big number" feeling; comparing two windows (Apple Trends idea) shows direction without day-to-day noise | **B · LAST 4 WEEKS**, rolling 28 days, neutral text instead of arrows |
| Sets per muscle group per week | **High** for anyone who wants to grow muscle: sets per muscle are the variable research ties to growth; also reveals neglected groups | **C · MUSCLE GROUPS**, sets (not kg: kg are not comparable between legs and arms) |
| Muscle balance radar / push-pull ratio | Covered by C; radar charts are hard to read, ratios need secondary muscles MOVA does not store | Folded into C (zero rows stay visible) |
| Records timeline | **High** motivation: proof of getting stronger, and it links into the exercise detail | **D · RECENT RECORDS**, 90 days, one gold NEW |
| Body weight trend | Medium, personal; only meaningful with entries | **E**, tiny, only with entries (§0.1 P2) |
| Total volume trend chart | Low: mixes exercises and depends on body weight for bodyweight work; a rising line can just mean more sets | Number only in B, no trend chart |
| Recovery percentages (Fitbod) | Low: undisclosed model, inconsistent recovery times, MOVA stores only the main muscle | **Out** |
| Body diagram heatmap (Hevy) | Attractive, but needs an anatomical asset and maps poorly to "Core / Full body" | **Out** (maybe Wrapped) |
| Weekday / time-of-day patterns | Trivia, not actionable | **Out** (Wrapped material, PLAN §11) |
| Streak counter | See §19.6 | **Out** (Q4 later) |

### 19.5 Sparse body weight (v2)
- Weight trend apps (MacroFactor, Happy Scale) smooth **daily** weigh-ins into a moving average to hide water swings; MacroFactor tolerates gaps but recommends weighing **daily or at least three times a week**. [MacroFactor help: weight trend](https://help.macrofactorapp.com/dashboard/weight_trend/), [Happy Scale on the App Store](https://apps.apple.com/us/app/happy-scale/id532430574), [Cleveland Clinic: weight fluctuations](https://health.clevelandclinic.org/weight-fluctuations)
- For values that hold until the next reading, a **step chart** shows how long a value held and when it changed; a sloped line implies a gradual change that was never measured. Carrying the last value forward suits such data, but the carried part should be marked. [Nightingale: step charts](https://nightingaledvs.com/step-charts/), [Timescale: last observation carried forward](https://docs.timescale.com/use-timescale/latest/hyperfunctions/gapfilling-interpolation/locf)

**What MOVA takes:** the user does not want to weigh in often, so smoothing is out (it needs frequent data). Entries are sparse, carried forward, drawn as steps; the stretch since the last entry is dashed; the y span has a minimum so tiny changes stay tiny. Volume uses the value in effect at the workout date.

### 19.6 Calendar and streaks (v2)
- Hevy's calendar highlights training days; its streak counts **weeks** with ≥ 1 workout. [Hevy help: calendar and streak](https://help.hevyapp.com/hc/en-us/articles/35380117933207-Track-Your-Workout-Consistency-with-the-Calendar-and-Streak-Features)
- **Broken streaks demotivate:** in Silverman & Barasch (Journal of Consumer Research, 2023) a broken streak lowered further engagement, more so when people blamed themselves, less when the streak could be repaired. [INSEAD summary](https://knowledge.insead.edu/marketing/consumer-streaks-are-motivating-key-keeping-them-alive), [Psychology Today](https://www.psychologytoday.com/us/blog/ulterior-motives/202306/how-broken-streaks-sap-motivation)
- **Accessible calendar heatmaps:** GitHub's contribution graph became a keyboard-navigable table (arrow keys cell by cell, a per-day summary read out). [GitHub changelog 2023-03-02](https://github.blog/changelog/2023-03-02-accessibility-improvements-for-the-contribution-graph/)

**What MOVA takes:** a month calendar (readable on a phone, unlike a year heatmap at 375 px), training days as small dots, goal weeks as a band, missed weeks look neutral (no red, no "broken" marks); a `role="grid"` with arrow keys like GitHub; no streak counter in v1, and if one comes later it counts weeks and forgives (Q4).

---

## Appendix A – RLS smoke test additions (append to `supabase/snippets/rls_smoke_test.sql`)

Same rules as spec 06 Appendix A: run blocks one at a time, every block rolls back; replace `<MEMBER_UUID>` / `<ADMIN_UUID>`. `:monday` below is written out as `(now() at time zone 'UTC')::date - (extract(isodow from (now() at time zone 'UTC')::date)::int - 1)`.

```sql
-- ===== Phase 5: weekly goals, routines, body weight log, progress (spec 07 Appendix A) =====

-- G1 anon: expect "permission denied for table weekly_goals"
begin; set local role anon;
select count(*) from public.weekly_goals;
rollback;

-- G2 member sets this week's goal: expect 1 row with target 3
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
select public.set_weekly_goal(3, (now() at time zone 'UTC')::date - (extract(isodow from (now() at time zone 'UTC')::date)::int - 1));
select week_start, target from public.weekly_goals;
rollback;

-- G3 member: expect "invalid_week" (three weeks ago)
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
select public.set_weekly_goal(3, (now() at time zone 'UTC')::date - (extract(isodow from (now() at time zone 'UTC')::date)::int - 1) - 21);
rollback;

-- G4 member: expect "invalid_target"
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
select public.set_weekly_goal(9, (now() at time zone 'UTC')::date - (extract(isodow from (now() at time zone 'UTC')::date)::int - 1));
rollback;

-- G5 member: expect "permission denied for table weekly_goals" (no direct writes)
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
insert into public.weekly_goals (week_start, target) values (date '2026-01-05', 1);
rollback;

-- G6 admin cannot see the member's goal: expect 0
begin;
insert into public.weekly_goals (user_id, week_start, target) values ('<MEMBER_UUID>', date '2026-12-14', 3);
set local role authenticated;
set local request.jwt.claims = '{"sub": "<ADMIN_UUID>", "role": "authenticated"}';
select count(*) from public.weekly_goals where user_id = '<MEMBER_UUID>';
rollback;

-- R1 member saves a routine: expect one uuid in the array, then 2 routine_exercises rows and position 0
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
select public.save_routines(jsonb_build_array(jsonb_build_object(
  'name', 'Smoke push', 'in_split', true,
  'exercises', jsonb_build_array(
    jsonb_build_object('exercise_id', (select id from public.exercises where slug = 'bench-press'), 'target_sets', 4),
    jsonb_build_object('exercise_id', (select id from public.exercises where slug = 'dip'))))));
select count(*) from public.routine_exercises;
select rotation_position from public.routines where name = 'Smoke push';
rollback;

-- R2 member cannot use the admin's custom exercise: expect "new row violates row-level security policy"
begin;
insert into public.exercises (id, user_id, name, kind)
values ('22222222-2222-4222-8222-222222222222', '<ADMIN_UUID>', 'Admin secret', 'weighted');
set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
select public.save_routines(jsonb_build_array(jsonb_build_object(
  'name', 'Smoke steal',
  'exercises', jsonb_build_array(jsonb_build_object('exercise_id', '22222222-2222-4222-8222-222222222222')))));
rollback;

-- R3 admin cannot see the member's routine: expect 0
begin;
insert into public.routines (id, user_id, name) values ('55555555-5555-4555-8555-555555555555', '<MEMBER_UUID>', 'Smoke private');
set local role authenticated;
set local request.jwt.claims = '{"sub": "<ADMIN_UUID>", "role": "authenticated"}';
select count(*) from public.routines where id = '55555555-5555-4555-8555-555555555555';
rollback;

-- R4 save_workout links an own routine and drops a foreign one: expect the own id, then null
begin;
insert into public.routines (id, user_id, name) values
  ('55555555-5555-4555-8555-555555555555', '<MEMBER_UUID>', 'Smoke own'),
  ('66666666-6666-4666-8666-666666666666', '<ADMIN_UUID>', 'Smoke foreign');
set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
select public.save_workout(jsonb_build_object(
  'id', '11111111-1111-4111-8111-111111111111', 'routine_id', '55555555-5555-4555-8555-555555555555',
  'workout_date', (now() at time zone 'UTC')::date, 'time_zone', 'UTC',
  'exercises', jsonb_build_array(jsonb_build_object(
    'exercise_id', (select id from public.exercises where slug = 'plank'),
    'sets', jsonb_build_array(jsonb_build_object('duration_sec', 60, 'logged_at', now())))))));
select public.save_workout(jsonb_build_object(
  'id', '44444444-4444-4444-8444-444444444444', 'routine_id', '66666666-6666-4666-8666-666666666666',
  'workout_date', (now() at time zone 'UTC')::date, 'time_zone', 'UTC',
  'exercises', jsonb_build_array(jsonb_build_object(
    'exercise_id', (select id from public.exercises where slug = 'plank'),
    'sets', jsonb_build_array(jsonb_build_object('duration_sec', 60, 'logged_at', now())))))));
select id, routine_id from public.workouts
where id in ('11111111-1111-4111-8111-111111111111', '44444444-4444-4444-8444-444444444444');
rollback;

-- R5 deleting a routine unlinks its workouts: expect "DELETE 1", then routine_id null
begin;
insert into public.routines (id, user_id, name) values ('55555555-5555-4555-8555-555555555555', '<MEMBER_UUID>', 'Smoke own');
set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
select public.save_workout(jsonb_build_object(
  'id', '11111111-1111-4111-8111-111111111111', 'routine_id', '55555555-5555-4555-8555-555555555555',
  'workout_date', (now() at time zone 'UTC')::date, 'time_zone', 'UTC',
  'exercises', jsonb_build_array(jsonb_build_object(
    'exercise_id', (select id from public.exercises where slug = 'plank'),
    'sets', jsonb_build_array(jsonb_build_object('duration_sec', 60, 'logged_at', now())))))));
delete from public.routines where id = '55555555-5555-4555-8555-555555555555';
select routine_id from public.workouts where id = '11111111-1111-4111-8111-111111111111';
rollback;

-- G7 net no change: last week's goal 3 (written as postgres), member sets 4 then 3 this week.
-- expect after the 4: one row for this week (target 4); after the 3: no row for this week
begin;
insert into public.weekly_goals (user_id, week_start, target)
values ('<MEMBER_UUID>', (now() at time zone 'UTC')::date - (extract(isodow from (now() at time zone 'UTC')::date)::int - 1) - 7, 3);
set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
select public.set_weekly_goal(4, (now() at time zone 'UTC')::date - (extract(isodow from (now() at time zone 'UTC')::date)::int - 1));
select week_start, target from public.weekly_goals order by week_start;
select public.set_weekly_goal(3, (now() at time zone 'UTC')::date - (extract(isodow from (now() at time zone 'UTC')::date)::int - 1));
select week_start, target from public.weekly_goals order by week_start;
rollback;

-- B1 member adds body weight: expect 78.5 in the log and in profiles_private
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
select public.save_body_weight(78.46, (now() at time zone 'UTC')::date);
select body_weight_kg from public.body_weight_log where measured_on = (now() at time zone 'UTC')::date;
select body_weight_kg from public.profiles_private;
rollback;

-- B2 deleting the only entry clears the current value: expect null
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
select public.save_body_weight(80, (now() at time zone 'UTC')::date);
select public.delete_body_weight((now() at time zone 'UTC')::date);
select body_weight_kg from public.profiles_private;
rollback;

-- B3 admin cannot read the member's log: expect 0
begin;
insert into public.body_weight_log (user_id, measured_on, body_weight_kg) values ('<MEMBER_UUID>', current_date, 80);
set local role authenticated;
set local request.jwt.claims = '{"sub": "<ADMIN_UUID>", "role": "authenticated"}';
select count(*) from public.body_weight_log where user_id = '<MEMBER_UUID>';
rollback;

-- B4 member: expect "date_in_future"
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
select public.save_body_weight(80, (now() at time zone 'UTC')::date + 5);
rollback;

-- B5 volume uses the body weight in effect at the workout date (spec 07 §9.7).
-- Entries 80 (today - 10) and 90 (today - 3); push-ups 10 reps on today - 5 and today - 12.
-- expect body_weight_at: 80 (today - 5), 90 (today), 80 (today - 12: before the first entry, B1);
-- workout_summaries_between: volume 800 for both workouts. After deleting the 80 entry: 900 for both.
begin;
insert into public.workouts (id, user_id, workout_date, time_zone) values
  ('b1111111-1111-4111-8111-111111111111', '<MEMBER_UUID>', (now() at time zone 'UTC')::date - 5,  'UTC'),
  ('b2222222-2222-4222-8222-222222222222', '<MEMBER_UUID>', (now() at time zone 'UTC')::date - 12, 'UTC');
insert into public.workout_sets (workout_id, user_id, exercise_id, position, set_number, reps, logged_at) values
  ('b1111111-1111-4111-8111-111111111111', '<MEMBER_UUID>', (select id from public.exercises where slug = 'push-up'), 0, 1, 10, now() - interval '5 days'),
  ('b2222222-2222-4222-8222-222222222222', '<MEMBER_UUID>', (select id from public.exercises where slug = 'push-up'), 0, 1, 10, now() - interval '12 days');
set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
select public.save_body_weight(80, (now() at time zone 'UTC')::date - 10);
select public.save_body_weight(90, (now() at time zone 'UTC')::date - 3);
select public.body_weight_at((now() at time zone 'UTC')::date - 5),
       public.body_weight_at((now() at time zone 'UTC')::date),
       public.body_weight_at((now() at time zone 'UTC')::date - 12);
select id, volume_kg from public.workout_summaries_between((now() at time zone 'UTC')::date - 30, (now() at time zone 'UTC')::date);
select public.delete_body_weight((now() at time zone 'UTC')::date - 10);
select id, volume_kg from public.workout_summaries_between((now() at time zone 'UTC')::date - 30, (now() at time zone 'UTC')::date);
rollback;

-- B6 editing an entry moves it to another date: expect one row dated today - 2 with 81.0
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
select public.save_body_weight(80, (now() at time zone 'UTC')::date - 4);
select public.save_body_weight(81, (now() at time zone 'UTC')::date - 2, (now() at time zone 'UTC')::date - 4);
select measured_on, body_weight_kg from public.body_weight_log;
rollback;

-- S1 dashboard / calendar functions as the admin over a member workout on 1 Jan 2001 (a date
-- on which nobody has real data): expect 0 rows from each of the four selects
begin;
insert into public.workouts (id, user_id, workout_date, time_zone)
values ('c1111111-1111-4111-8111-111111111111', '<MEMBER_UUID>', date '2001-01-01', 'UTC');
insert into public.workout_sets (workout_id, user_id, exercise_id, position, set_number, duration_sec, logged_at)
values ('c1111111-1111-4111-8111-111111111111', '<MEMBER_UUID>', (select id from public.exercises where slug = 'plank'), 0, 1, 60, timestamptz '2001-01-01 10:00+00');
set local role authenticated;
set local request.jwt.claims = '{"sub": "<ADMIN_UUID>", "role": "authenticated"}';
select * from public.workout_summaries_between(date '2001-01-01', date '2001-01-01');
select * from public.training_days(date '2001-01-01') where workout_date = date '2001-01-01';
select * from public.muscle_group_sets(date '2001-01-01') where workout_date = date '2001-01-01';
select * from public.recent_records(date '2001-01-01') where workout_id = 'c1111111-1111-4111-8111-111111111111';
rollback;

-- S2 anon: expect "permission denied for function training_days"
begin; set local role anon;
select * from public.training_days(current_date);
rollback;

-- S3 the same data as the member: expect training_days 1 workout, 1 set;
-- muscle_group_sets one row 'core' with 1 set
begin;
insert into public.workouts (id, user_id, workout_date, time_zone)
values ('c1111111-1111-4111-8111-111111111111', '<MEMBER_UUID>', date '2001-01-01', 'UTC');
insert into public.workout_sets (workout_id, user_id, exercise_id, position, set_number, duration_sec, logged_at)
values ('c1111111-1111-4111-8111-111111111111', '<MEMBER_UUID>', (select id from public.exercises where slug = 'plank'), 0, 1, 60, timestamptz '2001-01-01 10:00+00');
set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
select workout_count, set_count from public.training_days(date '2001-01-01') where workout_date = date '2001-01-01';
select muscle_group, set_count from public.muscle_group_sets(date '2001-01-01') where workout_date = date '2001-01-01';
rollback;

-- P1 records: three sessions of a throwaway custom exercise (100 x 5, 102.5 x 3, 102.5 x 3).
-- expect: session 1 all false (baseline); session 2 pr_weight true, pr_e1rm false (112.75 < 116.67);
-- session 3 all false (tie). Then exercise_records: best 102.5, reps 3, e1rm 116.67, 3 sessions.
begin;
insert into public.exercises (id, user_id, name, kind)
values ('77777777-7777-4777-8777-777777777777', '<MEMBER_UUID>', 'Smoke bench', 'weighted');
insert into public.workouts (id, user_id, workout_date, time_zone, created_at) values
  ('a1111111-1111-4111-8111-111111111111', '<MEMBER_UUID>', current_date - 21, 'UTC', now() - interval '21 days'),
  ('a2222222-2222-4222-8222-222222222222', '<MEMBER_UUID>', current_date - 14, 'UTC', now() - interval '14 days'),
  ('a3333333-3333-4333-8333-333333333333', '<MEMBER_UUID>', current_date - 7,  'UTC', now() - interval '7 days');
insert into public.workout_sets (workout_id, user_id, exercise_id, position, set_number, reps, weight_kg, logged_at) values
  ('a1111111-1111-4111-8111-111111111111', '<MEMBER_UUID>', '77777777-7777-4777-8777-777777777777', 0, 1, 5, 100,   now() - interval '21 days'),
  ('a2222222-2222-4222-8222-222222222222', '<MEMBER_UUID>', '77777777-7777-4777-8777-777777777777', 0, 1, 3, 102.5, now() - interval '14 days'),
  ('a3333333-3333-4333-8333-333333333333', '<MEMBER_UUID>', '77777777-7777-4777-8777-777777777777', 0, 1, 3, 102.5, now() - interval '7 days');
set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
select workout_date, top_weight_kg, best_e1rm_kg, pr_weight, pr_e1rm
from public.exercise_progress('77777777-7777-4777-8777-777777777777');
select session_count, best_weight_kg, best_weight_reps, best_e1rm_kg
from public.exercise_records() where exercise_id = '77777777-7777-4777-8777-777777777777';
-- acceptance 3a: expect exactly one row: session 2, pr_type 'weight', value 102.5, reps 3, previous 100
select workout_date, pr_type, value, reps, previous
from public.recent_records(current_date - 30) where exercise_id = '77777777-7777-4777-8777-777777777777';
rollback;

-- P2 admin cannot read the member's progress: expect 0 rows
begin;
insert into public.exercises (id, user_id, name, kind)
values ('77777777-7777-4777-8777-777777777777', '<MEMBER_UUID>', 'Smoke bench', 'weighted');
insert into public.workouts (id, user_id, workout_date, time_zone)
values ('a1111111-1111-4111-8111-111111111111', '<MEMBER_UUID>', current_date - 7, 'UTC');
insert into public.workout_sets (workout_id, user_id, exercise_id, position, set_number, reps, weight_kg, logged_at)
values ('a1111111-1111-4111-8111-111111111111', '<MEMBER_UUID>', '77777777-7777-4777-8777-777777777777', 0, 1, 5, 100, now() - interval '7 days');
set local role authenticated;
set local request.jwt.claims = '{"sub": "<ADMIN_UUID>", "role": "authenticated"}';
select count(*) from public.exercise_progress('77777777-7777-4777-8777-777777777777');
rollback;

-- P3 e1rm_kg: expect 100, 116.67, 140.00, null, null, 112.48, 78.98 (last two: exact half-cent cases)
select public.e1rm_kg(100, 1), public.e1rm_kg(100, 5), public.e1rm_kg(100, 12),
       public.e1rm_kg(100, 13), public.e1rm_kg(null, 5),
       public.e1rm_kg(102.25, 3), public.e1rm_kg(60.75, 9);

-- U2 postgres: throwaway member with a routine (using a custom exercise) and a workout linked to it.
-- expect "DELETE 1" and no error at SET CONSTRAINTS (deferred FKs, set-null on deleted rows)
begin;
delete from public.profiles where id = '<THROWAWAY_UUID>';
set constraints all immediate;
rollback;
```
