# Spec 07 – Progress & goals (Phase 5)

> Status: **Draft – waiting for answers to §0.**
> Author: advisor · Date: 2026-12-18 · Branch (after approval): `feature/progress-goals` (from `staging`)
> Sources: PLAN.md §2, §4.2, §6.1, §9, §9.1, §10.2, §14 (row 5), §16 · `docs/NEXT.md` · `docs/decisions.md` (all 2026-12-18 entries) · specs 01 (§3.2.2 gold, §3.3 chart rule, §8.5 ProgressRing), 02 (§6.1 sheets: one level, swap), 03, 05, 06 (§4.1, §4.3.1, §4.6.1, §7, §8, §9.3–9.4, §10, §19) · `supabase/migrations/20261217000400_focus_flow.sql` · `src/features/workouts/*`, `src/features/today/TodayPanel.tsx`, `src/features/me/MePanel.tsx`, `src/features/exercises/StartFrom.tsx`, `src/features/profile/*`, `src/components/ProgressRing.tsx`, `src/app/sheets.ts`, `src/lib/motion.ts`, `src/styles/tokens.css` · fresh research §19.
> Builds on spec 06 without changing its rules: week model Mon–Sun local time, week lock, `save_workout` as the only write path, body weight owner-only, volume formula `setVolume` = SQL `case`.

---

## 0. Open questions for the user

Each question has a recommended default. If you agree with all of them, "all as recommended" is enough. The sections named under "Affects" are written with the recommended default; a different answer changes them.

| # | Question | Recommended default | Affects |
|---|---|---|---|
| Q1 | **Weekly goal at the start.** Does a new user have a goal, and in what range? | **No goal until you set one.** Today shows a small "Set a weekly goal" card with **3** pre-selected; the range is **1–7 workouts per week**. You can remove the goal again later | §2.1, §4.1, §4.2, §7.2 |
| Q2 | **Changing the goal mid-week.** From when does a new goal count? | **From the current week on.** Past weeks keep the goal they had. Lowering the goal so that it is reached at once turns the ring gold, but **without** the celebration (no reward for moving the goalposts) | §4.2, §6 G3, §7.2, §13 |
| Q3 | **Past weeks in the RECENT list.** How do they show the goal? | Weeks that reached their goal get a **chalk check "GOAL MET"**; missed weeks show only their plain count ("2 WORKOUTS"), **never "2 of 3"** (no shaming). Only the current week shows "2 of 3" (in the ring) | §4.1 |
| Q4 | **Weekly streak** ("5 weeks in a row with your goal"). Now or later? | **Later** (PLAN lists streaks under "Later"). The data model already supports it (goal history + workouts per week), so it can come without a schema change | §1 |
| Q5 | **What counts as a personal record (PR)?** | **Weights:** heaviest weight, and best **estimated one-rep max** (a calculated "how much could I lift once", from sets with up to 12 reps). **Bodyweight:** most reps in one set, and heaviest extra weight ("+ kg"). **Time** (plank): longest hold. **Not records:** volume, body weight. **The first session of an exercise is never a PR** (it sets the baseline). A tie is not a PR | §4.5, §4.6, §9.2 |
| Q6 | **When does the gold PR moment happen?** | **Both:** a small gold moment **right after the set** on the workout screen (the set chip turns gold), and a **"NEW RECORDS"** list with gold badges on the summary | §4.6, §6 R1–R3 |
| Q7 | **Exercise chart, default view.** Which line do you see first for weight exercises? | **"Strength" = estimated one-rep max**, because it rises when you add weight *or* reps. Two more tabs: **HEAVIEST** (top weight) and **VOLUME**. Bodyweight: REPS (+ EXTRA KG, VOLUME); Time: TIME | §4.4, §9.3 |
| Q8 | **Chart time range.** | Default **3 months**, with **1 YEAR** and **ALL** as buttons. With fewer than 2 sessions in 3 months it opens on ALL | §4.4 |
| Q9 | **Where do exercises and their progress live?** | **Me → EXERCISES list** (the exercises you have done, newest first, with a muscle filter and "show all"). Tapping one opens its **detail sheet**. Also reachable by tapping an exercise name in a saved workout's detail sheet | §3, §4.3, §4.4 |
| Q10 | **Splits: one or several?** | **One split** ("your split") = an ordered list of routines that MOVA runs in turn (e.g. Push → Pull → Legs → Push …). The **next one is suggested** in the start sheet, **not tied to weekdays** (fits the "x workouts per week" goal). Other routines can exist outside the split. Switching programs = make a new split (old routines stay as free routines) | §2.4, §4.7, §4.8, §7.3 |
| Q11 | **Templates for splits.** | **Yes:** three ready templates, **Push/Pull/Legs, Upper/Lower, Full body**, filled with exercises from the catalog (3 sets each). They create normal routines that you can change freely | §4.7.1, §9.5 |
| Q12 | **Changing a routine during a workout.** | You can add, remove or reorder exercises during a routine workout as usual; it **still counts as that routine** (the split moves on). The routine itself is **not changed automatically** and MOVA **does not ask**; you edit routines in Me → Routines. The workout's title is pre-filled with the routine name ("Push") | §4.8, §9.4, §10 |
| Q13 | **Body weight history and chart.** | **Yes.** Me → **Body weight**: enter today's weight, see a chart and a list of entries; delete wrong entries. The **latest entry** is the body weight used for volume. The field moves **out of the Profile sheet** (one place only). Still **only visible to you**; no gold, no body weight goals | §4.9, §7.4, §8 |
| Q14 | **Editing your own exercises.** | **Yes, in the exercise detail:** rename, change muscle group, **archive** (it leaves the picker and routines, history stays) and un-archive. Global exercises cannot be edited | §4.4.4 |

---

## 1. Goal & scope

**Goal:** you see that training works. Every exercise has a page with its records and a chart that draws your progress; a real record gets the gold moment that palette F reserved for it. Today shows the week as a ring: "2 of 3 workouts", gold when you reach your goal. Optional routines and one split let you start a planned workout with one tap, and MOVA knows which one is next.

**Done when (PLAN §14):** progress and goal are visible and animated. Concretely: a member sets a weekly goal, sees the ring on Today fill with each saved workout and turn gold at the goal; opens an exercise from Me and sees records, a drawn chart and the session history; sets a PR during a workout and sees the gold chip and the summary's NEW RECORDS; creates a PPL split from a template and starts "next up" from the start sheet.

| In phase 5 | Out of phase 5 |
|---|---|
| Weekly frequency goal (1–7 per Mon–Sun week, local time), goal history, goal sheet | Time-based goals (minutes per week). Times stay an optional device setting (spec 06 §4.8) |
| Goal ring on Today (replaces the ring removed in phase 4), once-per-week celebration in gold | Weekly streaks, badges (later, Q4) |
| Past weeks: "GOAL MET" check | Push notifications, reminders |
| PR definition (Q5), live PR chip, summary NEW RECORDS, PR flags in the exercise history | PR tags on Today cards and in the workout detail sheet (later; the data is derivable) |
| Exercise detail sheet: records, chart (metric + range), history, edit/archive own exercises | Comparing exercises, muscle-group volume charts, 1RM calculator |
| Me: EXERCISES list, Weekly goal, Routines, Body weight cards; placeholders removed | Crew stats (phase 6), Wrapped (phase 7) |
| Routines (saved exercise lists with planned sets) and one split with "next up"; templates PPL / Upper-Lower / Full body | Several splits at once, weekday schedules, periodisation, auto-progression of weights, "update routine?" prompt |
| START FROM row: routine chips before REPEAT LAST | Starting a routine from anywhere except the start sheet |
| Body weight log + chart (owner-only), latest entry = current body weight | Body weight goals, body fat, BMI, per-exercise body weight factors (spec 06 §9.4) |
| Custom chart component (SVG + GSAP), reused for exercises and body weight | Editing saved workouts (still later, spec 06 §4.7) |

**Data model changes (§7):** new tables `weekly_goals` (history), `routines`, `routine_exercises`, `body_weight_log`; new column `workouts.routine_id`; `save_workout` replaced in place (same signature, reads `routine_id`); new functions `set_weekly_goal`, `save_routines`, `set_split_order`, `log_body_weight`, `delete_body_weight`, `sync_current_body_weight`, `e1rm_kg`, `exercise_progress`, `exercise_records`. One migration file `20261218000500_progress_goals.sql`.

**RLS impact (§8):** every new table is owner-only (read and write), no admin exception, nothing crew-readable. `weekly_goals` is written only through `set_weekly_goal` (security definer, current week only), so past goals cannot be rewritten (fairness for phase 6). Routines and body weight use security-invoker RPCs for atomicity; RLS still filters. The new read functions are security invoker and return only the caller's rows. Volume that includes body weight stays owner-only; phase 6 must not use `exercise_progress` / `workout_summaries` volumes (spec 06 §8.1 note).

---

## 2. User flows

### 2.1 Set a weekly goal (first time)
1. Today shows, above START WORKOUT, a card **WEEKLY GOAL** · "How many workouts a week?" · "2 workouts this week" · **SET GOAL**.
2. SET GOAL (or tap on the card) → **Weekly goal** sheet (`/today/goal`): a big stepper "WORKOUTS PER WEEK" at **3**, hint "Monday to Sunday. Every saved workout counts."
3. **SAVE GOAL** → label morphs to SAVED → the sheet closes → Today's card becomes the **ring**: "2 / 3", "1 more to reach your goal." The ring draws from 0 to 2/3.

### 2.2 Reach the goal
1. Save the third workout of the week → Today: the new card slides into THIS WEEK (spec 06 F20), the ring fills to 3/3, turns **gold**, pulses once, the line reads "Goal reached." (G3). The week header gets "GOAL MET".
2. A fourth workout: ring stays full and gold, "Goal reached · 1 extra." No second celebration.
3. Next Monday: a new week, ring back to 0 / 3 in chalk; last week's header shows "LAST WEEK · 4 WORKOUTS · GOAL MET".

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

### 2.6 Log body weight
Me → **Body weight** → type "78,5" → SAVE → the chart gets today's point; the list shows "Today · 78.5 kg". From now on bodyweight sets count with 78.5 kg (spec 06 §9.4, snapshot per workout unchanged).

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
| `body-weight` | `body-weight` | "Body weight" | Me → Body weight card; Profile sheet row (swap) |

Unknown or foreign ids (`exercise/:id`, `routine/:id`) → "This exercise doesn't exist anymore." / "This routine doesn't exist anymore." (RLS returns nothing).

Back from the exercise detail opened via a workout detail goes to the tab (swap semantics); the exercise sheet shows **‹ WORKOUT** in that case (it knows its origin from `location.state.from = { sheet: 'workout', id }`), which swaps back. Same for routine editor → "‹ ROUTINES" and body weight from Profile → "‹ PROFILE".

### 3.2 `LINKS.md` (coder updates it, §15)
New rows: **Weekly goal** `/today/goal`; **Exercise detail** `/me/exercise/<id>`; **Routines** `/me/routines`; **Routine editor** `/me/routine/<id>` ("`new` for a new one"); **Body weight** `/me/body-weight`. Update Today ("weekly goal ring, start/resume workout, recent workouts by week") and Me ("profile, weekly goal, routines, body weight, exercises with progress, invites for the admin"). Remove the Demo sheet mention for Me (it stays for Crew).

---

## 4. Screens

All screens use only tokens, `type-*` utilities and existing components (`Button`, `Card`, `Stepper`, `RollingNumber`, `ProgressRing`, `TextField`, `Switch`, `ArmedButton`, `MorphLabel`, `SheetShell`). One chalk-filled (primary) button per view. Touch targets ≥ 48 px. **Gold budget (spec 01 §3.2.2):** outside the summary (a celebration screen) at most **one** gold element is visible at a time; each screen below names its one gold element.

### 4.1 Today (changes to spec 06 §4.1)

| Block | Content |
|---|---|
| Goal block (new, above the CTA; in the aside on wide tiers) | **Goal set:** `Card pressable` → `openSheet('goal')`, `aria-label="Weekly goal: 2 of 3 workouts this week. Change goal"`. Left: `ProgressRing size="m"` (120 px), center `display-m` "2/3" (tabular; over the goal "4/3"), `tone="accent"` once reached. Right: `label` `--text-mid` "THIS WEEK", `body-m` `--text-hi` caption (below), `body-s` `--text-low` "Goal: 3 a week". **No goal (Q1):** `Card` with `label` "WEEKLY GOAL", `title-s` "How many workouts a week?", `body-s` `--text-low` "2 workouts this week" (0: "No workouts yet this week"), **SET GOAL** (`secondary s`) → `openSheet('goal')`. The goal was removed on purpose → the same card (it is small and dismissible only by setting a goal; see §13 for "remove goal") |
| Caption | 0 done: "3 workouts to go." · remaining 1: "1 more to reach your goal." · remaining n: "n more to reach your goal." · reached: "Goal reached." · over: "Goal reached · 1 extra." / "· 2 extra." No day countdowns, no "only 2 days left" (no pressure) |
| Count | Saved workouts of the current local week (`week_start` = Monday of `useToday()`) **plus** pending outbox items of that week (they are done, just not uploaded). The open draft does **not** count until it is saved. Rejected outbox items do not count |
| Week section headers | Unchanged text (spec 06 §4.1, P4). New: a week whose count ≥ its goal (§9.1 goal lookup) gets ` · GOAL MET` with a 12 px chalk check icon (`--text-mid`, `aria-hidden`; the text says it). Missed weeks: unchanged (Q3) |
| CTA, RECENT, cards | Unchanged |

**Gold on Today:** only the ring at ≥ 100 %.

**Wide tiers:** the goal block sits in the sticky aside above the upload queue card and the CTA.

### 4.2 Weekly goal sheet (`/:tab/goal`, `GoalSheet.tsx`)

| Block | Content |
|---|---|
| Stepper | `Stepper layout="row"` "WORKOUTS PER WEEK", `display-xl`, step 1, min 1, max 7, start value = current goal or 3. ± with auto-repeat off (7 steps max). Tap-to-type off (range too small to need it) |
| Hint | `body-s` `--text-low`: "Monday to Sunday, your local time. Every saved workout counts, whatever you trained." Second line: "A change counts from this week." |
| Split hint (only with a split) | `body-s` `--text-mid`: "Your split has 3 routines." (information only, nothing is linked) |
| Save | **SAVE GOAL** (`primary l`), disabled while the value equals the current goal; `loading`; success → `MorphLabel` SAVED (A8), after `sequence.focus.savedHold` close the sheet. Live region "Weekly goal saved: 3 workouts" |
| Remove | Only with a goal: **REMOVE GOAL** (`ghost s`), two-tap (`ArmedButton`, "TAP AGAIN TO REMOVE", 3 s) → `set_weekly_goal(null, …)` → close |
| Offline / error | `body-s` error under the button: "Couldn't save. Check your connection." Value stays |

No gold in this sheet.

### 4.3 Me (`src/features/me/MePanel.tsx`)

| Block | Content |
|---|---|
| Header | Unchanged (avatar, name, @username) |
| Cards (`card-grid`) | **Profile** (unchanged) · **Weekly goal** meta `body-s` `--text-low` "3 workouts a week" / "Not set" → `goal` · **Routines** meta "Push / Pull / Legs · next: Pull" (split names joined with " / ", max 3 then "…"), or "4 routines", or "No routines yet" → `routines` · **Body weight** meta "78.5 kg · 15 Dec" / "Not set" → `body-weight` · **Invites** (admin, unchanged) |
| EXERCISES (new section) | `display-s` "EXERCISES". Muscle filter chip row (as in the picker, spec 06 §4.3; only groups that have at least one listed exercise; single select; ALL first). Rows (56 px, full-width buttons): name `title-s`, meta `body-s` `--text-low` by kind: weighted "14 sessions · best 102.5 × 3"; bodyweight "9 sessions · best 15 reps" (with extra weight "best +20 kg × 5"); timed "6 sessions · best 1:30". Right: `body-s` `--text-low` relative date of the last session ("Today", "Tue 15 Dec"). Order: last session newest first. Custom exercises carry `label-s` "YOURS" |
| Show all | Below the list: **SHOW ALL EXERCISES** (`secondary m`, `aria-pressed`) toggles in the never-done exercises (meta "Not done yet", grouped after the done ones, alphabetical) and, at the end, own **archived** exercises under a `label` "ARCHIVED" header |
| Empty | No sessions at all: `body-m` `--text-mid` "Your exercises show up here after your first workout." + the SHOW ALL toggle |
| Loading / offline | Rows from caches (`mova.exercises` + `mova.records`, §10) at once; without cache 6 placeholder rows; offline without cache "Can't load exercises. Check your connection." + TRY AGAIN |

**Removed:** `ME_ROWS` (Exercises, Goals demo rows), `Filler` in Me (§11). No gold on Me.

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
| Implementation | `src/components/LineChart.tsx`: plain SVG + GSAP (PLAN §3), props `points: { x: string /* date */; y: number; id: string }[]`, `recordId?`, `selectedId`, `onSelect`, `format(y)`, `ariaLabel`. Reused by the body weight sheet (§4.9) |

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
| Intro (only when there are no routines) | `body-m` `--text-mid`: "Routines are saved exercise lists you start with one tap. Put them in a split and MOVA suggests the next one." |
| YOUR SPLIT (only if ≥ 1 routine in the split) | `label` "YOUR SPLIT", then rows in rotation order: name `title-s`, meta `body-s` `--text-low` "5 exercises · Chest, shoulders, triceps" (top 3 muscle groups by planned sets), the next one carries `label-s` "NEXT" (chalk outline). Row tap → swap to `routine/:id`. **EDIT ORDER** (`ghost s`, `aria-pressed`) toggles per-row grip handle (drag, §5) + ↑ / ↓ (48 px) + "REMOVE FROM SPLIT" (✕, `aria-label="Remove Push from the split"`, one tap: the routine stays under OTHER ROUTINES) |
| OTHER ROUTINES (only if any) | Same rows, alphabetical, each with **ADD TO SPLIT** (`ghost s`) appending it at the end |
| Templates | `label` "TEMPLATES" + chips (`secondary s`): **PUSH / PULL / LEGS**, **UPPER / LOWER**, **FULL BODY**. With an existing split the first tap arms: "TAP AGAIN: NEW SPLIT" (3 s, the old split's routines move to OTHER ROUTINES, nothing is deleted). Creates the routines (§9.5) and shows them at once |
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
| Split | `Switch` row "Part of my split", hint "MOVA suggests split routines in turn." Default **on** for a new routine |
| Exercises | One row per exercise (64 px): grip handle, name `title-s`, kind meta, planned sets (compact stepper `−` 3 `+`, 1–20), ↑ / ↓ (48 px, labelled), remove ✕ (one tap; nothing logged to lose). Empty: `body-m` "No exercises yet." |
| Add | **+ ADD EXERCISES** (`secondary m`) → the sheet body switches (`fast` crossfade, no URL change) to `ExercisePicker mode="add"` with header **‹ BACK TO ROUTINE** and footer **ADD 2 EXERCISES** (exercises already in the routine show "IN ROUTINE" and are disabled); ADD returns to the editor with the new rows at the end |
| Save | **SAVE ROUTINE** (`primary l`, sticky footer): enabled when name is non-empty, ≥ 1 exercise, and something changed; `loading`; success → `MorphLabel` SAVED, then after `savedHold` swap to `routines` |
| Delete (existing routines) | **DELETE ROUTINE** (`danger s`, two-tap, 3 s) at the end: "Workouts you did with it keep their data and title." |
| Unsaved changes | Kept in module memory per routine id until the app reloads: closing and reopening the editor restores them with `body-s` "Unsaved changes restored." + **DISCARD CHANGES** (ghost s). A reload loses them (rarely used editor; accepted) |
| Limits | 30 exercises per routine (same as a workout) |

### 4.9 Body weight sheet (`/:tab/body-weight`, `BodyWeightSheet.tsx`) (Q13)

| Block | Content |
|---|---|
| Back (only from Profile) | **‹ PROFILE** (`ghost s`) |
| Entry | `TextField` "Today · kg" (same parsing as spec 06 §4.9: "," / ".", 0.1 kg, 30–300), prefilled with today's entry if any, else empty with placeholder = latest value. **SAVE** (`secondary m`) → `log_body_weight(kg, today)` → `MorphLabel` SAVED. Saving again today replaces today's entry. Hint `body-s` `--text-low`: "Only you can see it. Your latest entry counts toward volume on bodyweight exercises." |
| Chart | `LineChart` with 3M / 1Y / ALL, readout "TUE 15 DEC · 78.5 KG", ‹ / ›. **No gold** (body weight is not an achievement). Chalk only |
| ENTRIES | Newest first: `body-m` tabular "Today · 78.5 kg", "Tue 15 Dec · 79.0 kg", each with a delete ✕ (`ghost`, 48 px, two-tap "TAP AGAIN" 3 s, `aria-label="Delete entry of Tuesday 15 December"`). First 30, then SHOW MORE |
| Empty | "No entries yet." (chart and list hidden) |
| Offline | Save / delete → "Couldn't save. Check your connection." (no queue; spec 06 §4.9 rule) |

**Profile sheet change:** the body weight form (spec 06 §4.9) is replaced by a row button "Body weight · 78.5 kg ›" (`secondary m`, full width) → swap to `body-weight` with `state.from = profile`. The summary hint "Add your body weight in Me → Profile" (spec 06 §4.6) becomes "Add your body weight in Me → Body weight."

### 4.10 Start sheet: START FROM row (spec 06 §4.3, §4.3.1)

| Part | Spec |
|---|---|
| Order | 1. the split's **next** routine: chip "PUSH" + `label-s` "NEXT" + `body-s` `--text-mid` "5 exercises". 2. the other split routines in rotation order, starting after the next one (wraps). 3. other routines, alphabetical. 4. **REPEAT LAST** (unchanged, last) |
| Chip | `secondary s`, 48 px hit area, routine name in the button label; `aria-label="Start from Push, next in your split, 5 exercises"` |
| Overflow | Compact tier: one horizontal scrolling row (no wrap), scroll snaps to chip starts, `data-sheet-drag-ignore` not needed (horizontal). Medium+: wraps |
| Tap | Exactly like REPEAT LAST (spec 06 §4.3): the selection becomes the routine's exercises in order with its planned sets; archived / missing exercises are skipped (live region "4 exercises selected from Push. 1 archived exercise skipped."); the row hides; START stays the one primary action |
| All exercises missing | The chip is not shown |
| No routines | Row as in phase 4 (REPEAT LAST only). No "create routine" chip (routines are set up in Me) |

---

## 5. Gestures & button alternatives

| Gesture | Where | Button / keyboard alternative |
|---|---|---|
| Tap / horizontal scrub on the chart | Exercise detail, body weight chart | **‹ / ›** next to the readout; ← / → / Home / End on the focused chart; the HISTORY / ENTRIES lists show every value |
| Drag to reorder (grip handle) | Routines sheet edit order; routine editor exercises | **↑ / ↓** buttons per row; VoiceOver uses them |
| Horizontal scroll of the START FROM row | Start sheet (compact) | Native scroll; every chip is also reachable by Tab / VoiceOver swipe |
| Swipe down to close | All new sheets | ✕, Esc, scrim, back (spec 02 §6) |

**Reorder** reuses the overview implementation (spec 06 §5.4: GSAP `Draggable` `type: 'y'`, `trigger` = grip, `bounds` = list, `autoScroll`, `touch-action: none` + `data-sheet-drag-ignore` on the grip). **Scrub** reuses the axis constants of `gesture.ts` (`AXIS_LOCK_PX`, `AXIS_MAX_ANGLE_DEG`); ignores touches in the 24 px edge zones; only the first pointer counts; pointer capture after the lock. No new gesture constants.

Everything else (goal stepper, SET GOAL, templates, routine chips, archive, entries) is a plain button.

---

## 6. Animations

All values from `motion.ts` / `tokens.css`; GSAP inside `useGSAP` with a scope ref; every path branches on `useReducedMotion()`. Only `transform`, `opacity`, SVG stroke (DrawSVG / `setArc`) and color transitions.

New one-off values in `sequence.progress` (`motion.ts`):

```ts
progress: {
  ringPulse: 1.04,          // G3: goal ring scale at the celebration peak
  prScale: 0.9,             // R1, R2: gold chip / NEW PR badge start scale
  recordY: 8,               // R2: NEW RECORDS row travel in px
  recordDelays: [0, 0.06, 0.1, 0.13, 0.15], // R2: non-uniform; more rows reuse the last value
  recordsAfter: 0.1,        // R2: NEW RECORDS starts this long after the last stat tile starts
  pointFadeAt: 0.7,         // C1: points fade in when the line draw is this far (0..1)
},
```

| # | Animation | Trigger | Properties | Duration | Easing | Reduced motion |
|---|---|---|---|---|---|---|
| G1 | Goal ring mount | Today mount (after `whenSplashLeaving()`) | existing `ProgressRing` mount draw 0 → value | `emphasis`, delay `ring.mountDelay` | `snappy` | instant draw (existing) |
| G2 | Ring value change | Count or goal changes (save, delete, upload, goal saved) | existing arc tween; center "2/3" numerator and denominator are `RollingNumber`s | arc `slow`; digits `fast` | `snappy` | instant arc; digits swap |
| G3 | **Goal reached** (once per week per device, Q2) | The count reaches the goal on Today for the first time this week, not caused by a goal change | after G2 ends: arc stroke chalk → gold (CSS transition on `stroke`), ring `scale` 1 → `ringPulse` → 1, caption `MorphLabel` → "Goal reached.", `haptics.success()` | stroke `fast`; pulse `base` total (up `fast`, back rest); morph `fast` | stroke `ease`; pulse up `snappy`, back `bouncy` (rare moment, allowed by spec 01 §7) | gold immediately, no pulse, caption opacity only |
| G4 | Ring gold without celebration | Goal lowered to ≤ count, or the week was already celebrated | stroke chalk → gold | `fast` | `ease` | same |
| G5 | Goal card ⇄ ring | Goal set the first time / removed | block content crossfade (opacity) inside the same card; the ring then plays G1 | `base` | `snappy` | opacity `fast` |
| G6 | GOAL MET in a week header | A save / upload / delete changes it | text + icon opacity 0 ↔ 1 | `fast` | `snappy` | same |
| R1 | **Live PR chip** | A logged / edited set becomes this workout's record set | the chip enters as F10 (spec 06) but gold; after it, the chip `scale` `prScale` → 1.04 → 1 once. The previous gold chip turns chalk (CSS color transition) | F10 `base`; pop `base` | pop up `snappy`, back `bouncy` | gold chip opacity only `fast`; color swap instant |
| R2 | **NEW RECORDS** on the summary | Summary mount (normal mode), `recordsAfter` after the last stat tile starts | section header opacity; each row opacity 0 → 1 + `y` `recordY` → 0 with `recordDelays`; each NEW PR badge `scale` `prScale` → 1 + opacity | rows `base`; badge `base` | rows `snappy`; badge `bouncy` | all opacity only `fast`, no stagger, no scale. **Closed mode always reduced** |
| C1 | Chart draw | Exercise or body weight sheet open (first data render) | line DrawSVG `0% 0%` → `0% 100%`; points opacity 0 → 1 when the draw reaches `pointFadeAt`; the gold record point last: opacity + `scale` 0.9 → 1 (`transform-origin` at its center) | line `emphasis`; points `fast`; record `base` | line `snappy`; points `snappy`; record `snappy` | no draw: whole chart opacity 0 → 1 `fast` |
| C2 | Metric / range switch | Segmented control | plot crossfade: old marks opacity → 0, new marks opacity 0 → 1 (y labels swap inside it). **No redraw** (frequent, Emil's frequency rule) | out `fast`, in `base` | `snappy` | opacity `fast` |
| C3 | Selection by button / key | ‹ / › / ← / → | selection ring + guide line `x` to the new point | `fast` | `snappy` | instant |
| C4 | Selection by scrub / tap | Pointer | ring and line follow the finger's nearest point directly | – | – | **kept** (direct manipulation) |
| C5 | Readout | Selection changes | text swap, **not animated** (changes many times during a scrub) | – | – | – |
| S1 | Routine chip fills the selection | Chip tap | as spec 06 F19 (badges at once, row fades out) | `fast` | `snappy` | opacity only |
| S2 | Reorder by drag | Grip | as spec 06 F15 | – / `base` | `soft` | as F15 |
| S3 | Reorder by ↑ / ↓, add, remove, add to split | Button | as spec 06 F16 (Flip) | `base` | `soft` / `snappy` | as F16 |
| S4 | Template creates routines | Template tap succeeds | new rows: opacity 0 → 1 + `y` 8 → 0, stagger `duration.stagger` (one group entrance) | `base` | `snappy` | opacity only, no stagger |
| S5 | Editor ⇄ picker inside the routine sheet | + ADD EXERCISES / ‹ BACK / ADD | body crossfade (same as the sheet swap M14) | `fast` | `snappy` | same |
| – | SAVE → SAVED (goal, routine, body weight, exercise edit) | Save succeeds | existing A8 label morph | `fast` | `ease` | opacity only |
| – | Sheets, swaps, buttons, chips, switches | – | existing (spec 02 §6.4, M14; spec 01 §8) | – | – | existing |

**Not animated, on purpose:** the records tiles (opened often, information; no count-up), the EXERCISES list and filter, the readout digits, the ENTRIES list, the closed-mode summary records (reduced variant), the START FROM row order, the NEXT tag, and the ring on Today when it is already gold at mount (G1 draws, no G3).

**Quality gate (0.25× in `/dev/ui` and on device):** G3 starts only after G2 has fully landed (the arc never turns gold while still moving); the pulse scales from the ring's center; R1 never overlaps the hold reset (it starts after `sequence.focus.checkHold`); C1's points appear as the line reaches them, not before; C2 never re-draws; the record point is exactly one per chart and never on VOLUME.

---

## 7. Data model (migration `20261218000500_progress_goals.sql`)

One file, run after 0400. Every statement idempotent. Order: tables → column → functions → RLS/grants (§8) → backfill.

### 7.1 Changes compared with the PLAN §9 draft and spec 06, on purpose
- **`weekly_goals` is a history, not one row per user** (PLAN §9 had `user_id` as primary key): one row per week in which the goal changed. The goal of week W = the row with the latest `week_start ≤ W`. Past weeks keep their goal (Q2), "GOAL MET" for old weeks is correct, and phase 6 can compute goal fulfilment without trusting the current value. `target` null = "no goal from this week on".
- **Written only by `set_weekly_goal`** (security definer, current week only, no table write grants). Otherwise a member could rewrite past goals and look better in phase 6.
- **One split without a `splits` table:** `routines.rotation_position` (null = not in the split, 0..19 = order). "Next up" is **derived**, never stored: the routine after the split routine of the most recent saved (or queued) workout (§9.4). Skipping, doing a free routine or deleting a routine therefore never corrupts a pointer.
- **`workouts.routine_id`** (nullable, `on delete set null`). Written by `save_workout`, which checks that the routine belongs to the caller and silently drops a foreign or deleted one (a workout is never rejected for a routine that disappeared while offline).
- **`body_weight_log`** (one entry per user and day). `profiles_private.body_weight_kg` stays the "current" value that spec 06 code reads; the log RPCs keep it equal to the latest entry. Workouts keep their own snapshot (spec 06 §9.4), unchanged.
- **PRs are not stored.** They are computed at read time from `workout_sets` (spec 06 §4.6.1 point 4), so deleting a workout or adding history recomputes records consistently. `e1rm_kg` is one SQL function, mirrored by one client function.

### 7.2 Weekly goals

```sql
-- Phase 5: weekly goals, routines, body weight log, progress functions (spec 07 §7, §8). Run after 0400.

-- ---------- weekly_goals (history: one row per week in which the goal changed) ----------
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

  insert into public.weekly_goals (user_id, week_start, target)
  values (v_uid, p_week_start, p_target)
  on conflict (user_id, week_start)
    do update set target = excluded.target, updated_at = now();

  -- A clock-skewed earlier call may have written next week; the newest decision wins
  delete from public.weekly_goals where user_id = v_uid and week_start > p_week_start;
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
-- ---------- body_weight_log (owner-only; one entry per day; latest entry = current body weight) ----------
create table if not exists public.body_weight_log (
  user_id uuid not null default auth.uid()
    references public.profiles (id) on delete cascade,
  measured_on date not null,                            -- the user's local date
  body_weight_kg numeric(4,1) not null
    check (body_weight_kg between 30 and 300),
  primary key (user_id, measured_on)
);

alter table public.body_weight_log enable row level security;

-- Keeps profiles_private.body_weight_kg (read by spec 06 code) equal to the latest log entry.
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

create or replace function public.log_body_weight(p_kg numeric, p_date date)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    raise exception 'not_authenticated';
  end if;
  if p_date is null or p_date > (now() at time zone 'UTC')::date + 1 then
    raise exception 'date_in_future';
  end if;
  insert into public.body_weight_log (measured_on, body_weight_kg)
  values (p_date, round(p_kg, 1))                       -- range checked by the column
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

**Backfill (last statement of the migration):** every existing current body weight becomes one log entry dated today (UTC), so the chart is not empty and "latest entry = current" holds from the start.
```sql
insert into public.body_weight_log (user_id, measured_on, body_weight_kg)
select p.user_id, (now() at time zone 'UTC')::date, p.body_weight_kg
from public.profiles_private p
where p.body_weight_kg is not null
on conflict (user_id, measured_on) do nothing;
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
      -- same formula as workout_summaries / setVolume (spec 06 §9.4)
      sum(case
            when s.weight_kg is not null then s.weight_kg * s.reps
            when s.reps is not null
              then (coalesce(w.body_weight_kg, 0) + coalesce(s.added_weight_kg, 0)) * s.reps
            else 0
          end) as volume_kg
    from public.workout_sets s
    join public.workouts w on w.id = s.workout_id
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
- Volume here includes the body weight snapshot; it is owner-only (security invoker + RLS) and must never feed crew stats (spec 06 §8.1).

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
revoke all on function public.log_body_weight(numeric, date) from public, anon;
grant execute on function public.log_body_weight(numeric, date) to authenticated;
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
revoke all on function public.save_workout(jsonb) from public, anon;
grant execute on function public.save_workout(jsonb) to authenticated;
```

The `profiles_private` grants of spec 06 stay (the old direct upsert still works, so a client from before this release does not break; the new client writes only through `log_body_weight`).

### 8.1 Matrix

| Who → what | `weekly_goals` | `routines` / `routine_exercises` | `body_weight_log` | `workouts.routine_id` | New functions |
|---|---|---|---|---|---|
| `anon` | nothing | nothing | nothing | nothing | none |
| Member (incl. admin) | read **own**; write **only** via `set_weekly_goal` for the current week | read / create / rename / reorder / delete **own**; exercises in them must be global or own | read / insert / update / delete **own** | set by `save_workout` (own routine only, else null) | all, own rows only (invoker) or own week only (`set_weekly_goal`) |
| Anyone via API | **cannot** insert / update / delete rows directly, write a past or future week, read others' goals | **cannot** read or change others' routines, use another member's custom exercise, set `user_id` | **cannot** read or change others' entries, set `user_id` | **cannot** link a workout to someone else's routine | – |
| Admin | **no extra rights**: goals, routines and body weight of others are invisible | | | | |
| SQL Editor (`postgres`) | everything | everything | everything | everything | – |

**Why definer only for the goal:** routines and body weight have no rule beyond "own rows", so plain RLS is enough and invoker RPCs only add atomicity. The goal has a time rule (current week only) that RLS cannot express on upsert without fragile date maths in a policy; a definer RPC with no table grants is the single gate, like `save_workout`.

**Phase 6 notes:** (1) a crew function may read `weekly_goals` through its own security definer function to show goal fulfilment; the history makes that fair. (2) `exercise_progress`, `exercise_records` and `workout_summaries` volumes include body weight and are owner-only; crew volume must count lifted weight only. (3) Records (heaviest weights) are not private data per se, but sharing them is a phase 6 decision.

---

## 9. Client integration

### 9.1 Calls

| Action | Call |
|---|---|
| Goal history | `from('weekly_goals').select('week_start, target').order('week_start')` → cache `mova.weeklyGoal` |
| Set / remove goal | `rpc('set_weekly_goal', { p_target, p_week_start: weekStartOf(today) })` (null removes). Success → update the cache in place |
| Goal of week W | `goalFor(rows, W)` = `target` of the row with the latest `week_start ≤ W`, else null (pure, `src/features/goals/goal.ts`) |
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
| Body weight log | `from('body_weight_log').select('measured_on, body_weight_kg').order('measured_on')` → cache `mova.bodyWeightLog` |
| Log / delete body weight | `rpc('log_body_weight', { p_kg, p_date: today })` / `rpc('delete_body_weight', { p_date })` → then refresh `mova.bodyWeight` (spec 06 cache) from the log's latest entry |

**Types:** extend `src/lib/database.types.ts` (hand-written, `supabase gen types` format) with the four tables, `workouts.routine_id` and the nine functions.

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

### 9.6 Goal celebration state
`mova.goalCelebrated = { userId, weekStart }`. G3 plays when Today renders `count ≥ goal` for the current week, the stored `weekStart` differs, and the last goal change did not cause it (the goal sheet writes the flag when a change makes the goal reached). After G3 (or G4 for a goal change) the flag is written.

---

## 10. Caching & offline

| Key | Content | Written | Cleared |
|---|---|---|---|
| `mova.weeklyGoal` | `{ userId, at, rows: { weekStart, target }[] }` | goal load / save | logout |
| `mova.goalCelebrated` | `{ userId, weekStart }` | G3 / G4 | logout |
| `mova.records` | `{ userId, at, byExercise: Record<id, Bests & { lastDate }> }` | `exercise_records` load (Start sheet open, Me open, summary when stale), local update after SAVE (§9.2) | logout |
| `mova.progress` | last 5 opened exercises' `exercise_progress` rows | detail sheet load | logout |
| `mova.routines` | `{ userId, at, routines, lastSplitRoutineId }` | routines load / save / delete, after a routine workout's SAVE | logout |
| `mova.bodyWeightLog` | `{ userId, at, entries }` | log load / save / delete | logout (also involuntary: private data, like `mova.bodyWeight`) |

All are stale-while-revalidate (show cache, refresh when online), checked against the signed-in user id. Logout cleanup (spec 06 §10.4) adds these keys. **Writes need a connection** (goal, routines, exercise edits, body weight) and show an inline error offline; **reading and starting a routine work offline** from cache. The goal ring works offline from `mova.weeklyGoal` + the cached recent list + the outbox.

---

## 11. Placeholders removed

| Placeholder | Action |
|---|---|
| `ME_ROWS` (Exercises, Goals) and their `demoTitle` branch | **Delete** (§4.3) |
| `Filler` in `MePanel` | **Delete** |
| Body weight form in `ProfileSheet` | **Replace** by the row button (§4.9) |
| `DemoSheet`, `CREW`, `Filler` in Crew, `FILLER_TEXT` | **Stay** until phase 6 |
| `/dev/ui` | New sections with **local fake data only**: `LineChart` (metrics, ranges, 0 / 1 / 2 / 60 points, record point, scrub, replay C1), goal ring states (no goal, 0/3, 2/3, 3/3 with G3 replay, 4/3, goal lowered → G4), live PR chip (R1 replay), NEW RECORDS (R2 replay, normal and closed), `records.ts` table checker (type a few sets + bests, see which set is gold) |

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
- **Routines:** reorder via ↑ / ↓ with "Push moved to position 2" announcements (as spec 06 §12); the NEXT tag is text in the row name ("Push, next").
- **Body weight entries:** delete buttons name the date.
- **Targets** ≥ 48 px; chart step buttons 48 px.
- **Reduced motion:** every row of §6 has its fallback; read live.

---

## 13. Edge cases

| Case | Behaviour |
|---|---|
| No goal set | Today shows the "Set a weekly goal" card; week headers never show GOAL MET (no goal = nothing to meet) |
| Goal removed mid-week (`target` null) | Ring disappears (G5 back to the card); past weeks keep their GOAL MET |
| Goal raised above the count after a celebration | Ring turns chalk again (arc shrinks, G2); reaching the new goal the same week plays **no** second G3 (flag), only G4 |
| Goal lowered so it is reached | Gold at once (G4), no celebration (Q2) |
| Goal changed twice in one week | One row (upsert); the last value counts |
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
| Template with existing names | " 2" appended |
| 20 routines | NEW ROUTINE and templates disabled; server `too_many_routines` as backstop |
| Two devices reorder the split at once | Last write wins (`set_split_order` sets the whole order) |
| Routine editor closed with unsaved changes | Restored on reopen this session; lost on reload |
| Body weight logged twice a day | Replaces today's entry |
| Latest body weight entry deleted | The previous entry becomes current (`sync_current_body_weight`); all deleted → no body weight (volume counts only added weight, spec 06 behaviour) |
| Body weight entry dated "today" in UTC+14 while UTC is still yesterday | Accepted (server allows up to UTC today + 1) |
| Old client (before this release) saves body weight in Profile | Writes `profiles_private` directly; the log misses that value until the next log entry. Accepted (one release window) |
| Body weight is never in records or the goal | By design (§9.2) |
| Admin / other member reads goals, routines, body weight log | 0 rows (Appendix A) |
| User deleted | Cascades: goals, routines (+ their exercises, deferred FK), body weight log, workouts (`routine_id` set-null on rows that are deleted anyway) |
| Reduced motion toggled while on Today | Next animation uses the new mode |

---

## 14. Files for the coder

| File | Change |
|---|---|
| `supabase/migrations/20261218000500_progress_goals.sql` | New: §7.2 → §7.3 (incl. `save_workout` with the three changes) → §7.4 → §7.5 → §8 → backfill (§7.4) |
| `supabase/snippets/rls_smoke_test.sql` | Append Appendix A |
| `src/lib/database.types.ts` | Four tables, `workouts.routine_id`, nine functions |
| `src/lib/motion.ts` | `sequence.progress` (§6) |
| `src/components/LineChart.tsx` | New (§4.4.2–4.4.3, C1–C5) |
| `src/components/SegmentedControl.tsx` | New, small: a `role="group"` of `secondary s` buttons with `aria-pressed` (used by chart metric / range; the create form's type control may adopt it) |
| `src/app/sheets.ts` | Ids `goal`, `exercise`, `routines`, `routine`, `body-weight` (§3.1) |
| `src/features/goals/` | `goal.ts` (pure: `goalFor`, caption text, celebration rule), `useWeeklyGoal.ts` (cache + load + save), `GoalSheet.tsx`, `GoalCard.tsx` (Today block incl. G3 / G4 / G5) |
| `src/features/progress/` | `records.ts`, `chartData.ts` (pure), `useRecords.ts`, `useExerciseProgress.ts`, `ExerciseDetailSheet.tsx`, `RecordsTiles.tsx`, `ExerciseHistory.tsx`, `ExerciseList.tsx` (Me section), `NewRecords.tsx` (summary block) |
| `src/features/routines/` | `templates.ts`, `next.ts` (pure), `useRoutines.ts`, `RoutinesSheet.tsx`, `RoutineEditorSheet.tsx` |
| `src/features/exercises/StartFrom.tsx` | Routine chips (§4.10) |
| `src/features/exercises/CreateExerciseForm.tsx` | `edit` mode (§4.4.4) |
| `src/features/exercises/ExercisePicker.tsx` | `mode="add"` reused in the routine editor (label "IN ROUTINE") |
| `src/features/workouts/draft.ts`, `outbox.ts`, `StartSheet.tsx` | `DraftSource` routine variant, title pre-fill, `routine_id` in the payload, update `mova.records` / `mova.routines` after SAVE |
| `src/features/workouts/FocusScreen.tsx` (+ `SetChip.tsx`) | Gold PR chip, announcement (§4.5) |
| `src/features/workouts/SummaryPage.tsx` | NEW RECORDS (§4.6), body weight hint text |
| `src/features/workouts/WorkoutDetailSheet.tsx` | Exercise names → swap to `exercise/:id` with `state.from` |
| `src/features/today/TodayPanel.tsx` | Goal block, GOAL MET headers (§4.1) |
| `src/features/me/MePanel.tsx`, `src/features/placeholder/data.ts` | §4.3, §11 |
| `src/features/profile/ProfileSheet.tsx`, `bodyWeight.ts`, new `BodyWeightSheet.tsx`, `useBodyWeightLog.ts` | §4.9 |
| `src/features/auth/AuthProvider.tsx` | Logout cleanup of the new cache keys (§10) |
| `src/features/dev-ui/*` | §11 sections |
| `LINKS.md`, `docs/decisions.md` | §15 |

Commits, e.g.: `feat(db): weekly goals, routines, body weight log, progress functions`, `feat(goals): weekly goal sheet and ring on Today`, `feat(progress): line chart component`, `feat(progress): exercise detail with records, chart and history`, `feat(progress): live PR chip and new records on the summary`, `feat(routines): routines, split and templates`, `feat(workouts): start from a routine`, `feat(profile): body weight history`, `docs: …`.

**Suggested build order** (each step testable on staging): migration + types → pure modules (`goal.ts`, `records.ts`, `chartData.ts`, `next.ts`, `templates.ts`) checked in `/dev/ui` → goal sheet + ring on Today → `LineChart` in `/dev/ui` → exercise detail + Me list → live PR + NEW RECORDS → routines sheet + editor + templates → START FROM chips + `save_workout` routine link → body weight sheet + Profile row.

---

## 15. Doc and config updates

- **`LINKS.md`:** §3.2.
- **`docs/decisions.md`** (after approval, dated that day, one line each): the §0 answers; "weekly goal is a history written only by `set_weekly_goal` (current week only)"; "PRs are computed at read time, never stored; e1RM = Epley for 1–12 reps, mirrored in SQL and client"; "one split = routines with `rotation_position`; next up is derived from the last split workout, not stored and not weekday-based"; "body weight log; latest entry = `profiles_private.body_weight_kg`"; "gold budget per screen (§4)".
- **`PLAN.md`** (by the main session after approval): §9 draft note → "final schema for weekly_goals, routines, body_weight_log: spec 07 §7"; §9.1 `get_exercise_progress` → `exercise_progress` / `exercise_records`; §16 tick "Weekly frequency goal and optional splits/routines".
- **`docs/NEXT.md`:** after release (not now).

---

## 16. Running the migration in the Supabase SQL Editor (step by step)

> As in spec 06 §16, in the browser on supabase.com, project **mova** open. **You never need the `service_role` / secret key.** Staging and production share the database, so the new tables exist for both at once. Running it before the app update is safe: the old app does not use the new tables, and `save_workout` keeps working for it (it ignores `routine_id` when the payload has none).

1. **Run:** left sidebar → **SQL Editor** → **+ New query** → on GitHub open `supabase/migrations/20261218000500_progress_goals.sql` (branch `feature/progress-goals`) → **Copy raw file** → paste → **Run**. Expected: "Success. No rows returned". A "destructive operation" dialog about `drop policy if exists` is harmless → **Run this query**. A red error: copy it to Claude; the file can be run again after a fix.
2. **Check the tables:** **Table Editor** shows `weekly_goals`, `routines`, `routine_exercises`, `body_weight_log`, each "RLS enabled". `workouts` has a new column `routine_id`.
3. **Check the backfill:** New query → `select count(*) from public.body_weight_log;` → equals `select count(*) from public.profiles_private where body_weight_kg is not null;`.
4. **Smoke test:** as spec 06 §16.4, with the **phase 5 part** of `supabase/snippets/rls_smoke_test.sql` (from `-- ===== Phase 5`), blocks one at a time, compare with the `expect` comments.

---

## 17. Acceptance criteria

**Data & security**
1. [ ] The migration runs twice without errors; the backfill creates one log entry per member with a body weight.
2. [ ] Appendix A passes: anon has no access; members read and write only their own goals (via `set_weekly_goal`, current week only; direct writes denied), routines (no foreign custom exercises), body weight log; the admin sees none of it; `save_workout` links only own routines and ignores foreign ones.
3. [ ] `exercise_progress` flags: first session never a PR; a heavier session sets `pr_weight`; a tie does not; `exercise_records` returns the same bests as the chart's record point.
4. [ ] `e1rm_kg` and the client `e1rmKg` agree on a table of at least 10 inputs (incl. 1, 12, 13 reps, 0 kg).
5. [ ] Deleting a routine keeps its workouts (title intact, `routine_id` null). Deleting a body weight entry updates `profiles_private`.

**Goal**
6. [ ] No goal → Today card with SET GOAL; the goal sheet saves 1–7, removes with two taps, works from Today and from Me.
7. [ ] The ring counts saved + queued workouts of the current local week (not the draft), shows "2/3" and the right caption, turns gold at the goal with G3 exactly once per week per device; lowering the goal gives G4 without G3.
8. [ ] Past weeks: GOAL MET only where count ≥ that week's goal (history), missed weeks unchanged.

**Progress & PRs**
9. [ ] Me → EXERCISES lists done exercises with correct meta, filter and SHOW ALL (never-done + ARCHIVED).
10. [ ] Exercise detail: records tiles per kind, chart with the metrics and ranges of Q7 / Q8, record point gold (never on VOLUME), scrub + ‹ / › + keys, HISTORY with PR tags and SHOW MORE, tap → workout detail; from a workout detail the ‹ WORKOUT button returns.
11. [ ] Own exercises: rename, change group, archive / unarchive; global ones have no manage block.
12. [ ] Live PR: a set above the all-time best turns its chip gold with the announcement; a later better set moves the gold; first-ever session never gold; editing recomputes.
13. [ ] Summary NEW RECORDS lists each PR with "was" values in gold (normal mode animated, closed mode reduced).

**Routines**
14. [ ] Templates create the routines in a new split (second split asks for the second tap; old ones become OTHER ROUTINES).
15. [ ] Routine editor: name, split switch, add (picker inside the sheet), reorder (drag + ↑ / ↓), planned sets, remove, save, delete (two-tap), unsaved changes restored within the session.
16. [ ] Start sheet: NEXT routine first, then the rest of the split, other routines, REPEAT LAST; a chip fills the selection (archived exercises skipped with a note); the workout saves with `routine_id` and the title "Push"; the next start shows the following routine as NEXT; a free routine does not move NEXT.

**Body weight**
17. [ ] Body weight sheet: log today ("78,5" works), replace today, delete entries (two-tap), chart without gold; the latest entry is the current body weight (overview / summary volume use it); Profile shows the row that swaps to it.

**Quality**
18. [ ] All animations follow §6 incl. reduced motion; G3 / R1 / R2 / C1 pass the quality gate; nothing animates under the splash.
19. [ ] Only tokens; one primary button per view; gold budget per screen (§4) holds.
20. [ ] Accessibility per §12 (VoiceOver: read a chart via ‹ / ›, set a goal, start a routine).
21. [ ] `goal.ts`, `records.ts`, `chartData.ts`, `next.ts`, `templates.ts` are pure (unit tests if a runner exists, else the `/dev/ui` checkers).
22. [ ] `LINKS.md`, `docs/decisions.md` updated.

---

## 18. Verification checklist

**Desktop (staging or localhost)**
- [ ] Network: SET GOAL sends one `rpc/set_weekly_goal`; console `from('weekly_goals').insert(...)` → permission denied.
- [ ] Save a routine workout → payload has `routine_id`; `workouts.routine_id` set.
- [ ] DevTools offline: Today ring still shows, starting a routine works, editing a routine / goal shows the offline error.
- [ ] Keyboard: chart ← / → / Home / End; routines ↑ / ↓; goal stepper.
- [ ] Reduced-motion emulation: G1–G6, R1–R2, C1–C5, S1–S5 use the reduced column.
- [ ] Animations panel at 25 %: G3 after G2, R1 after the hold reset, C1 point timing.
- [ ] Wide tiers: goal block in the aside; new sheets as side sheets; chart 240 px.

**iPhone (Safari, staging)**
- [ ] Set a goal of 2, save two short workouts → gold + pulse once; reload → stays gold, no second pulse.
- [ ] A real PR set: gold chip right after the check, NEW RECORDS on the summary.
- [ ] Scrub the chart with a thumb inside the sheet: no sheet drag, vertical scroll still works, no Safari back swipe from the edge.
- [ ] PPL template → start NEXT twice on two days → NEXT moves on.
- [ ] German keyboard "78,5" in Body weight.
- [ ] VoiceOver: ring value, chart summary, ‹ / › readout.
- [ ] Delete test data afterwards (workouts via the app; routines, goals, body weight entries via their sheets).

---

## 19. Research notes (December 2026)

Help pages were read through search excerpts (they block automated fetching); app behaviour may change.

### 19.1 Personal records
- **Hevy** distinguishes PR types: heaviest weight, best (estimated) 1RM, best set volume, best session volume, most reps (set / session), best time for duration exercises; separate **set records** (heaviest weight for a given rep count) do not trigger the live announcement. Live PR notifications fire as each set is finished. [Hevy help: What is a PR?](https://help.hevyapp.com/hc/en-us/articles/35649367857175-Personal-Records-PRs-and-Set-Records-Explained-How-They-Work-in-the-Hevy-App), [Hevy help: Set records vs personal records](https://help.hevyapp.com/hc/en-us/articles/38279531346455-Set-Records-vs-Personal-Records), [Hevy: exercise performance](https://www.hevyapp.com/features/exercise-performance/)
- **e1RM formulas:** Epley and Brzycki agree at 10 reps; accuracy drops above about 10 reps for all formulas. [Wikipedia: One-repetition maximum](https://en.wikipedia.org/wiki/One-repetition_maximum), [PMC review on 1RM prediction](https://pmc.ncbi.nlm.nih.gov/articles/PMC9465738)

**What MOVA takes:** few record types, one per "kind of progress" (weight, strength estimate, reps, extra weight, time), so gold stays rare (spec 01 §3.2.2); no volume records (volume depends on body weight for bodyweight work and on how many sets you did, not on getting stronger); the live moment after a set (Hevy) but quieter (a chip, no overlay); Epley capped at 12 reps (simple, the common app formula, and honest about the high-rep error).

### 19.2 Routines and splits (updates spec 06 §19.1)
- **Strong:** one template = one training day; no multi-day program container per a Jefit comparison; the free tier limits templates. [Jefit: best workout planner apps 2026](https://www.jefit.com/blog/best-workout-planner-app-in-2026-for-weight-training), [Strong on the App Store](https://apps.apple.com/app/strong/id464254577)
- **Hevy:** routines in folders to switch between programs; no automatic "next routine" found. [Hevy help: build a workout program](https://help.hevyapp.com/hc/en-us/articles/34953606698903-Build-a-Workout-Program-Create-Organize-Routines)
- **wger:** a routine tells you which workout is next in the rotation. [wger manual: routines](https://wger.readthedocs.io/en/latest/manual/routines.html)
- **Fitbod:** splits PPL / Upper-Lower / Full body, chosen by weekly frequency. [Fitbod help: app features](https://help.fitbod.me/hc/en-us/sections/360012732693-App-Features)

**What MOVA takes:** routines as the reusable unit (all apps); the split as a rotation with a derived "next up" (wger), not weekday-bound because MOVA's goal is frequency; one split instead of folders (a group of friends rarely runs several programs at once; switching = new split, old routines kept); the three common splits as templates (Fitbod) so the feature is useful on day one; no "update the routine?" prompt (Hevy has it; it interrupts the save moment MOVA keeps calm).

### 19.3 Weekly goal
Unchanged from spec 06 §19.2 (Fitbod: N workouts per week, counts workouts not minutes; Hevy: weekly streaks, configurable week start). MOVA adds a goal **history** so a changed goal never rewrites past weeks.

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

-- B1 member logs body weight: expect 78.5 in the log and in profiles_private
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
select public.log_body_weight(78.46, (now() at time zone 'UTC')::date);
select body_weight_kg from public.body_weight_log where measured_on = (now() at time zone 'UTC')::date;
select body_weight_kg from public.profiles_private;
rollback;

-- B2 deleting the only entry clears the current value: expect null
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
select public.log_body_weight(80, (now() at time zone 'UTC')::date);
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
select public.log_body_weight(80, (now() at time zone 'UTC')::date + 5);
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

-- P3 e1rm_kg: expect 100, 116.67, 140.00, null, null
select public.e1rm_kg(100, 1), public.e1rm_kg(100, 5), public.e1rm_kg(100, 12),
       public.e1rm_kg(100, 13), public.e1rm_kg(null, 5);

-- U2 postgres: throwaway member with a routine (using a custom exercise) and a workout linked to it.
-- expect "DELETE 1" and no error at SET CONSTRAINTS (deferred FKs, set-null on deleted rows)
begin;
delete from public.profiles where id = '<THROWAWAY_UUID>';
set constraints all immediate;
rollback;
```
