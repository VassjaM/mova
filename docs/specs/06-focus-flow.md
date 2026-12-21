# Spec 06 – Focus Flow (Phase 4)

> Status: **Approved (2026-12-18).** v2 applied the user's answers to the 18 questions of v1 (now §0 "Answers") plus web research (§19). v3 applies the answers to §0.1: P1, P3, P4 as recommended; **P2 changed**: an optional, owner-only **body weight** in the Profile sheet makes bodyweight sets count toward volume (§0.1, §4.9, §7, §9.4).
> Author: advisor · Date: 2026-12-17, v2 2026-12-18, v3 2026-12-18 · Branch: `feature/focus-flow` (from `staging`)
> Sources: PLAN.md §2, §6, §7, §9, §9.1, §10, §13, §14 (rows 4–5), §16 · `docs/NEXT.md` · `docs/decisions.md` · specs 01–05 · `src/styles/tokens.css`, `src/lib/motion.ts`, `src/animations/gesture.ts`, `src/components/HoldToLogButton.tsx`, `Stepper.tsx`, `RollingNumber.tsx`, `Button.tsx`, `src/app/sheets.ts`, `SheetHost.tsx`, `AppShell.tsx`, `src/features/today/TodayPanel.tsx`, `src/features/me/MePanel.tsx`, `src/features/placeholder/*`, `src/features/auth/AuthProvider.tsx`, `src/lib/database.types.ts`, `supabase/migrations/20261217000100–000300`, `supabase/snippets/rls_smoke_test.sql`
> Resolves the `TODO(spec)` in PLAN §7.2 (exact animations, rest-timer defaults, edit/delete after saving) and the open item "Rest-timer defaults and editing workouts afterwards" in PLAN §16.

---

## 0. Answers (user decisions, 2026-12-18)

| # | Topic | Decision | Sections |
|---|---|---|---|
| Q1 | Rest timer | **Off by default.** You log what you did, no time pressure, nothing starts by itself after a set. The device setting **"Times and rest timer"** (Profile sheet, next to "Tap to log") turns it on. **When on:** rest starts after every logged set at the exercise's rest time (default 90 s), SKIP and −15 s / +15 s while it runs, the adjusted value is remembered per exercise on this device. No sound, no push notification | §4.4.5, §4.8, §6, §10.1 |
| Q2 | Saved workouts | **Delete in v1** (two-tap in the read-only detail sheet), **always allowed**, also in closed weeks. **Editing later** (phase 5 or 8; the week lock of Q8 applies to it). Logged sets can always be edited or deleted *during* the workout | §4.2, §4.7, §8 |
| Q3 | Exercise catalog | **50 global exercises** (§7.3). New global exercises come later through a new migration that only inserts rows (slug-keyed, re-runnable). No schema change needed. Everyone can add their own | §7.3, §16.6 |
| Q4 | Muscle groups | **11 groups** in a **lookup table `muscle_groups`** (key, label, sort order), referenced by FK from `exercises`. A new group = one inserted row, no schema change. The client reads the groups from the database. One group per exercise; custom exercises may leave it empty ("Other") | §4.3, §7.2 |
| Q5 | Repeat last workout | **Yes, but subtle:** one small chip in a "START FROM" row of the start sheet that fills the selection with the last workout. Phase 5 puts routines and splits into the same row (§4.3.1, research §19.1) | §4.3 |
| Q6 | Draft on logout | As proposed: manual logout with local workout data asks first, then deletes it; an involuntary session end keeps it for the same account | §4.8, §10.4 |
| Q7 | Other device | As proposed: drafts are device-local, no sync | §10.4, §13 |
| Q8 | Abandoning, week model | **No time limits. Week model, Monday–Sunday, the user's local time.** An unfinished workout can be resumed on any day of the **same week**. After **Sunday 23:59** that week is **locked**: no adding, editing or resuming workouts in it. **Deleting is always allowed.** The 2-hour end-time rule is gone. The lock is enforced in the client **and** in the database (`save_workout`, §7.4). A workout's week is the week of its first logged set. A draft whose week ended can only be saved as it is or discarded (§10.6, §0.1 P1). Weekly frequency (x workouts per week) and optional splits are **phase 5**; phase 4 keeps schema and UI open for them | §2.6, §4.1, §4.6, §7, §10.6 |
| Q9 | New PRs | As proposed: phase 5. Phase 4 shows "vs last time" in chalk, never gold | §4.6 |
| Q10 | Extra weight on bodyweight exercises | **Optional "+ KG" field** (default 0) only for bodyweight exercises where it makes sense, controlled by the per-exercise flag `allows_added_weight` (pull-up, chin-up, dip, push-up: yes; plank, crunch and others: no). Stored in `added_weight_kg`. **Volume counts (body weight + added weight) × reps** (§0.1 P2, decided). The separate "weighted" variants are gone from the catalog | §4.4, §7.2, §7.3, §9.4 |
| Q11 | Dumbbells | As proposed: per dumbbell, hint "per dumbbell" | §4.4, §9.4 |
| Q12 | Weight steps | As proposed: ± and drag 2.5 kg, typed values on a 0.25 kg grid; reps 1; time 5 s | §4.4.3 |
| Q13 | Timed sets, cardio | Timed holds (plank) stay: duration with the stepper. **Cardio (running, stair stepper, cycling) is out of v1** and needs its own planning later (distance, pace, machines, how to operate it sensibly) | §1, §4.4.2 |
| Q14 | Workout title | Auto title as proposed ("Chest & triceps"), **manually editable**: nullable `title` column, null = auto title. Editable in the summary before saving | §4.1, §4.6, §7.2, §9.1 |
| Q15 | Fake goal ring | As proposed: removed until phase 5 | §4.1, §11 |
| Q16 | "Tap to log" | As proposed: toggle in the Profile sheet, device-local | §4.8 |
| Q17 | Keep the screen awake | **Dropped.** MOVA is a website; no keep-awake API is used | – |
| Q18 | Start values, times | Start values as proposed (planned sets = last time's count, else 3; first time 20 kg × 8, 10 reps, 0:30). **No times by default:** a workout has a **date, no duration**. The summary shows sets, volume and exercises. The workout screen has no clock. With "Times and rest timer" on: rest timer, a clock in the top bar, and a DURATION tile (only when the workout started and finished on the same day). `started_at` / `finished_at` are nullable; the 24-hour check is gone | §4.4, §4.6, §7.2, §9.3, §10.6 |

### 0.1 Follow-up points (decided by the user, 2026-12-18)

| # | Question | Decision | Sections |
|---|---|---|---|
| P1 | **A draft from a week that has ended.** Save it or only discard it? | **Decided as recommended: save as it is or discard**, until the end of the *following* Sunday; after that only discard. Reason: every set in it was logged inside its week, only the FINISH tap was missing (same situation as an offline upload). It cannot be resumed or changed (title and note are read-only). A draft without sets has no week and never closes | §2.6, §10.6 |
| P2 | **Volume of bodyweight sets.** | **Decided, changed from the recommendation:** the user can enter an **optional body weight (kg) in the Profile sheet** (Me → Profile). A bodyweight set counts **(body weight + added weight) × reps**. Without a body weight it behaves as before: only added weight × reps. The value is **visible only to its owner** (own table `profiles_private`, not the crew-readable `profiles`). Each saved workout keeps a **snapshot** (`workouts.body_weight_kg`), so changing the body weight later never changes old volumes. **Factor 1.0 for every bodyweight exercise in v1** (no per-exercise factor; possible later, §9.4). Timed sets stay 0 | §4.2, §4.6, §4.9, §7, §8, §9.4, §10 |
| P3 | **A hidden timestamp per set**, also when times are off. | **Decided as recommended: yes.** Every set keeps the moment it was logged (`logged_at`). It is never shown while times are off. The database needs it to check that every set belongs to the workout's week (the lock); it also orders "last time" | §7.2, §7.4 |
| P4 | **RECENT on Today grouped by week**, with a count per week ("THIS WEEK · 2 WORKOUTS"). | **Decided as recommended: yes.** It makes the week model visible and is the place where phase 5 puts the weekly goal. It is a plain count, not a goal | §4.1 |

No open points remain.

---

## 1. Goal & scope

**Goal:** logging a workout becomes the core loop of MOVA, and it has to feel good with sweaty fingers. You start a workout, see one exercise at a time with last time's values already filled in, log each set with one deliberate hold, move between exercises by swipe or buttons, and finish with a short reward moment. No clock pushes you: by default a workout has a date, not a duration. The workout is saved atomically, never lost on a reload or a dead gym network.

**Done when (PLAN §14):** a workout is logged and saved. Concretely: a member logs a workout with at least two exercises on the iPhone, finishes it, sees it in Today's list, and the rows exist in Supabase. A reload or an airplane-mode phase in the middle loses nothing.

| In phase 4 | Out of phase 4 |
|---|---|
| Tables `muscle_groups`, `exercises`, `workouts`, `workout_sets`; seed of 11 groups and 50 global exercises; RLS | `weekly_goals`, the goal ring, the weekly frequency goal (phase 5) |
| Week model Mon–Sun with the week lock (client + `save_workout`) | Routines/templates and splits (PPL, upper/lower, full body): phase 5, plugs into the start sheet's "START FROM" row (§4.3.1) |
| Start sheet: search, muscle filter, recently used, repeat last (chip), create custom exercise | Exercise detail, progress chart, PR history (phase 5) |
| Focus screen: steppers (± with auto-repeat) and tap-to-type on numbers, "+ kg" for suitable bodyweight exercises, hold-to-log, logged-set editing, swipe/buttons between exercises | "New PR" detection and the gold PR moment (phase 5, §4.6.1) |
| Optional rest timer and duration behind the "Times and rest timer" setting | Editing a saved workout (later, §0 Q2) |
| Overview sheet: jump, reorder, add, remove, planned sets, finish, discard | Renaming or archiving custom exercises in the UI (phase 5, column exists now) |
| Summary with volume / sets / exercises (+ duration with times on), "vs last time", editable title, note, save | **Cardio** (running, stair stepper, cycling): later, needs its own planning (distance, pace, machines, operation). Not even as a `kind` in v1 |
| Today: resume card, closed-week card, upload queue card, RECENT grouped by week, workout detail sheet with delete | Crew stats (phase 6), Wrapped (phase 7), push notifications, sounds, keeping the screen awake |
| Local draft + upload queue (outbox), idempotent `save_workout` RPC | Server-side drafts, multi-device sync |
| "Tap to log" and "Times and rest timer" toggles in the Profile sheet | A full settings screen |
| Optional body weight (kg) in the Profile sheet, owner-only, snapshotted per workout for volume (§4.9) | Body weight history, chart or trend; per-exercise body weight factors (phase 5 at the earliest) |

**Data model changes:** new tables `muscle_groups`, `exercises`, `workouts`, `workout_sets`, `profiles_private` (body weight); seed data; three RPCs; one trigger (§7). **RLS impact:** own rows only for workouts and sets, and the only way to write them is `save_workout` (which enforces the week lock); global exercises and muscle groups readable by every logged-in member and writable by nobody through the API; custom exercises private to their owner; delete of own workouts always allowed; `profiles_private` readable and writable only by its owner, never by the crew or the admin (§8).

---

## 2. User flows

### 2.1 Log a workout (happy path, default settings)
1. **Today → START WORKOUT** → the **Start** sheet opens (`/today/start`).
2. Tap exercises in the order you want to do them (each gets a numbered badge), or tap the small **REPEAT LAST** chip (it fills the selection). → **START WORKOUT · 3**.
3. The sheet is replaced by the full-screen **workout** (`/workout`).
4. **Focus screen**, exercise 1: name huge, "SET 1 / 3", "LAST TIME 80 × 8", weight and reps already set to the suggestion (§9.3).
5. Values unchanged → **hold LOG for 0.7 s** → check, set chip "1 · 80 × 8" appears. That is **one** interaction per set; **two** if a value changes (PLAN §7.2). Nothing else starts; take the rest you need.
6. Repeat. After the last planned set the counter shows "3 / 3 · DONE". **Swipe left** or tap **›** (or **NEXT: ROWS** in the strip) for the next exercise.
7. Optional: **swipe up on the strip** (or tap it) → **overview**: jump, reorder, add or remove exercises, change planned sets.
8. **FINISH** (top bar, or FINISH WORKOUT in the overview) → **Summary** (`/workout/summary`): headline, volume, sets, exercises roll in; per exercise "vs last time"; the title field shows the auto title as placeholder; optional note.
9. **SAVE WORKOUT** → label morphs to **SAVED** → back on Today, where the new card slides into the top of THIS WEEK.

With **"Times and rest timer" on**, step 3 also starts a clock in the top bar, step 5 starts the rest timer (default 90 s), and the summary adds DURATION.

### 2.2 Interrupted, resumed on another day
- **Leave the workout** (⌄ button, browser back, or switching apps): the draft stays in localStorage. Today shows **RESUME WORKOUT** with "Bench press · 2 of 5 · 6 sets". Reloading `/workout` restores it exactly (current exercise, values, rest timer when on).
- **No time today:** come back tomorrow (or any day until Sunday) and tap RESUME. The workout keeps its date (the day of its first set); the RESUME line says "Started Mon".
- **Offline at SAVE:** the workout moves to the upload queue; the summary says "Saved on this phone. It uploads when you're back online." → DONE. It uploads by itself later (§10.3).

### 2.3 Fix a mistake during the workout
Tap a set chip → the screen switches to **editing set N**: the steppers show that set's values → **SAVE CHANGES** / **DELETE SET** (two-tap) / **CANCEL**.

### 2.4 Look at or delete a saved workout
Today → tap a card → **workout detail** sheet (`/today/workout/:id`), read-only → **DELETE WORKOUT** → **TAP AGAIN TO DELETE** (3 s) → the sheet closes and the card leaves the list. Works for every saved workout, also in closed weeks.

### 2.5 Create a custom exercise
In the Start sheet (or Add sheet), search "Landmine press" → no result → **CREATE "LANDMINE PRESS"** → choose type (Weights / Bodyweight / Time), muscle group and, for Bodyweight only, "Extra weight possible (+ kg)" → **CREATE** → it is selected immediately. Needs a connection.

### 2.6 The week closes on an unfinished workout (§0 Q8, P1)
1. A workout has sets from Sunday; the user never tapped FINISH. On Monday, Today shows the **closed-week card** instead of RESUME: "UNFINISHED WORKOUT", "Chest & triceps · 12 sets", `body-s` "Week 51 is closed. You can save what you logged or discard it." + **REVIEW AND SAVE** (`primary l`).
2. REVIEW AND SAVE → summary in **closed mode**: stats and sets as logged, title and note read-only, **SAVE WORKOUT** + **DISCARD WORKOUT** (two-tap). No KEEP GOING.
3. SAVE → as in §2.1 step 9; the card lands in LAST WEEK. After the following Sunday the summary offers only DISCARD ("Too late to save: week 51 closed more than a week ago.").
4. If the week ends while the workout screen is open (Sunday 24:00), the screen switches to the closed-mode summary at once (§4.4.6).

---

## 3. Routes & navigation

### 3.1 Route table (additions to spec 02 §2.1 / spec 05 §4.1)

| URL | Renders | Access / rules |
|---|---|---|
| `/:tab/start` | Sheet `start` (Start workout) over the tab | Signed in. **If a draft exists → redirect `/workout` (replace)** (which forwards a closed draft to the summary). Normally opened from Today |
| `/:tab/workout/:id` | Sheet `workout` (Workout detail, read-only) | Signed in. Unknown or foreign id → "This workout doesn't exist anymore." (RLS returns nothing) |
| `/workout` | `WorkoutPage`, **outside the shell** (no pager, no bar), wrapped in `RequireAuth` | No draft → redirect `/today` (replace). **Closed draft → redirect `/workout/summary` (replace)** |
| `/workout/overview` | `WorkoutPage` + overview sheet | Same as `/workout` |
| `/workout/add` | `WorkoutPage` + add-exercise sheet (the Start picker in "add" mode) | Same |
| `/workout/summary` | `SummaryPage`, outside the shell | No draft → redirect `/today` (replace). Closed draft → closed mode (§4.6) |

Document titles: `Start workout · MOVA`, `Workout · MOVA` (detail sheet uses the workout title, e.g. `Chest & triceps · MOVA`), `Workout · MOVA` for `/workout` while a workout runs, `Overview · MOVA`, `Add exercises · MOVA`, `Summary · MOVA`.

Why the workout is **outside the shell**: the focus screen owns the horizontal swipe (exercises), so it cannot live inside the tab pager, and a sheet is one level only (spec 02 §6.1), so the overview cannot be a sheet inside a sheet. A full-screen route also removes the bottom bar, which leaves the thumb zone to the hold button.

### 3.2 History

| Action | History op |
|---|---|
| Today → START WORKOUT | push `/today/start` (normal sheet, `state.sheet`) |
| START in the sheet | `navigate('/workout', { replace: true, state: { inApp: true } })`: the sheet entry becomes the workout, so back from the workout goes to Today, never back into the picker |
| ⌄ (leave) on the focus screen | `state.inApp` → `navigate(-1)`; otherwise (`/workout` was a deep link or reload) → `navigate('/today', { replace: true })` |
| RESUME WORKOUT on Today | push `/workout` with `state: { inApp: true }` |
| REVIEW AND SAVE on Today (closed draft) | push `/workout/summary` with `state: { inApp: true }` |
| Overview / Add | push `/workout/overview` / `/workout/add` with `state.sheet`; close = back (same rules as spec 02 §2.2: `navigate(-1)` if in-app, else replace) |
| FINISH | push `/workout/summary` with `state.inApp`. Back / KEEP GOING returns to `/workout` |
| Week closes while `/workout*` is open | `navigate('/workout/summary', { replace: true })` (§4.4.6) |
| SAVE success / DONE | `navigate('/today', { replace: true })`. If the user later goes back to the old `/workout` entry, it has no draft and redirects to `/today` (replace) |
| Discard | `navigate('/today', { replace: true })` |

The overview and add sheets reuse `SheetShell` with the same open/close/pop behaviour as `SheetHost` (spec 02 §6.2–6.4, spec 03 §2.2: slide in-app, instant after a Safari edge swipe, fade when unknown). **Implementation note:** extract the open/close/history logic of `ShellInner` + `SheetHost` into a reusable hook (`useRouteSheets(base, registry)`) rather than copying it. The behaviour is the contract; the shape is the coder's choice if it stays readable.

### 3.3 `LINKS.md` (coder updates it, §15)
New rows: **Start workout** `/today/start`; **Workout** `/workout` ("only while a workout runs; otherwise redirects to Today"); **Workout overview** `/workout/overview`; **Summary** `/workout/summary` ("only while a workout runs"); **Workout detail** `/today/workout/<id>`. Remove the **Demo sheet** row's mention of Today (it still exists for Crew and Me, §11). Update Today's description: "Start/resume workout, recent workouts by week".

---

## 4. Screens

All screens use only tokens, `type-*` utilities and the existing components. One chalk-filled (primary) button per view (spec 01 §8.1). Touch targets ≥ 48 px; workout-critical ones 56 px (spec 01 §6.5).

**Times setting.** `prefs.showTimes` (§4.8) decides every time-related element. Off (default): no clock, no rest timer, no duration anywhere. On: the elements marked "times on" below appear. The setting is read live; toggling it mid-workout shows or hides them at once.

### 4.1 Today (`src/features/today/TodayPanel.tsx`)

| Block | Content |
|---|---|
| Header | `label` "WEEK 51" (real ISO week of today; ISO weeks run Monday–Sunday, matching the week model), `<h1 id="title-today">` "TODAY" (`type-display-title`) |
| Upload queue card (only if the outbox has items) | `Card` static: "1 workout waiting to upload" (`title-s`) + `body-s` `--text-low` "It uploads by itself when you're online." + **TRY NOW** (`secondary s`). If an item was **rejected** by the server: "1 workout couldn't be saved" + **TRY AGAIN** (`secondary s`) + **DISCARD** (`danger s`, two-tap). For the code `week_locked` there is no TRY AGAIN; the text reads "Its week closed too long ago to upload it." |
| CTA (exactly one of three) | **No draft:** **START WORKOUT** (`primary l`, full width of its column) → `openSheet('start')`. **Open draft:** **RESUME WORKOUT** (`primary l`) with a `body-s` `--text-mid` line directly below: "Bench press · 2 of 5 · 6 sets"; if the first set was on an earlier day, prefixed "Started Mon · "; on a Sunday with sets: suffixed " · Week closes tonight" → `/workout`. **Closed draft (§2.6):** `Card` static with `label` "UNFINISHED WORKOUT", `title-s` title (own or auto), `body-s` "12 sets", `body-s` `--text-mid` "Week 51 is closed. You can save what you logged or discard it." + **REVIEW AND SAVE** (`primary l`) → `/workout/summary` |
| RECENT | `display-s` "RECENT", then **one section per week that has workouts**, newest first. Section header `label` `--text-mid`: "THIS WEEK · 2 WORKOUTS", "LAST WEEK · 3 WORKOUTS", otherwise "WEEK 49 · 1 WORKOUT" (a different year: "WEEK 52 · 2025"). The count includes not-uploaded workouts of that week. Below each header a `card-grid`. Inside a week: not-yet-uploaded workouts first, with a `label-s` tag "NOT UPLOADED" (`--text-mid`), not pressable; then saved workouts, newest date first |
| Workout card | `Card pressable` → `openSheet('workout', id)`. Title `title-s`: own title, else auto title (§9.1). Meta `body-s` `--text-low`: "Today · 18 sets · 4250 kg" ("Today", "Yesterday", else "Tue 15 Dec"; volume only when > 0). Times on and the workout has a duration: " · 52 min" appended |
| Paging | The first load returns the **4 most recent weeks that have workouts**; **SHOW MORE** (`secondary m`) loads 4 more (cursor = the oldest loaded `week_start`). Whole weeks per page, so a section count is always complete. No infinite scroll |
| Loading (first visit, no cache) | 3 placeholder cards (`--surface-1`, no shimmer) |
| Empty | `body-m` `--text-mid`: "No workouts yet. Your first one starts with the button above." |
| Error | "Couldn't load your workouts." + **TRY AGAIN** (`secondary m`). A cached list stays visible above a small `body-s` line "Showing saved copy." |

**Removed:** the fake goal ring card (§0 Q15), the `WORKOUTS` placeholder list, `Filler` (§11). **Phase 5 hook:** the "THIS WEEK" section header is where the weekly goal ring and "2 of 3" go; nothing of that is built now.

**Wide tiers (spec 03 §6.3):** header full width; aside (`--aside-w`, sticky) holds the upload queue card and the CTA; the right column holds RECENT, sections stacked, each with its `card-grid`.

**Caching:** the first page is cached in `localStorage['mova.recentWorkouts']` (per user id) and shown at once on the next start; the network result replaces it (stale-while-revalidate). No new dependency (no query library): a small hook in `src/features/workouts/`.

### 4.2 Workout detail sheet (`/:tab/workout/:id`, `WorkoutDetailSheet.tsx`)
Registered as `{ id: 'workout', path: 'workout/:id', title: (p) => <own or auto title, or 'Workout'> }`. The title comes from the cached list row when available, else "Workout" until loaded.

| Block | Content |
|---|---|
| When | `body-m` `--text-mid` "Tue 15 Dec · Week 51". Times on and the workout has times: " · 18:04 – 18:56" appended |
| Stats | Tiles in a row: SETS "18", VOLUME "4250 KG", EXERCISES "5" (`display-xs` value, `label` caption). VOLUME hidden when 0. Times on and the workout has a duration: a DURATION "52 MIN" tile first. If the workout has bodyweight sets and a body weight snapshot: `body-s` `--text-low` line below the tiles "Volume includes your body weight of 78.5 kg." (the snapshot, §9.4) |
| Exercises | Per exercise: name (`title-s`), then one `body-m` line per set, tabular: "1   80 × 8", "2   82.5 × 8" / "1   12 reps" / "1   +10 kg × 8" / "1   0:45" |
| Note | If present: `label` "NOTE" + `body-m` |
| Delete | At the end: **DELETE WORKOUT** (`danger s`, trash icon). First tap → label morph **TAP AGAIN TO DELETE** (spec 05 A8, armed `sequence.auth.revokeArm` = 3 s, `aria-live`). Second tap → delete → `closeSheet()` → the card leaves the list (F21). Available for every workout, also in closed weeks (§0 Q2) |
| Loading / missing / error | Loading: two placeholder blocks. Missing (0 rows): "This workout doesn't exist anymore." Error: "Couldn't load this workout." + **TRY AGAIN** |

No primary button in this sheet (nothing to do but read).

### 4.3 Start sheet (`/:tab/start`, `StartSheet.tsx`) and Add sheet (`/workout/add`)
One component, `ExercisePicker`, with `mode: 'start' | 'add'`.

| Block | Content |
|---|---|
| Search | `TextField` with a leading search icon, `type="search"`, `enterKeyHint="search"`, `autoCorrect="off"`, placeholder "Search exercises". Filters by name and muscle group label, case- and accent-insensitive (NFD) |
| START FROM (mode `start` only; shown when no search text, no filter, nothing selected, and a source exists) | `label` `--text-low` "START FROM", then a horizontal row of chips (`secondary s`, 48 px tall hit area, wraps on wide tiers). **Phase 4 has one chip:** a repeat icon + "REPEAT LAST" + `body-s` `--text-mid` "Chest & triceps · Tue" (title of the last saved workout, own or auto; "Tue" = its date). Tap → the selection becomes the last workout's exercises in its order, with its set counts as planned sets (§9.2); archived/missing exercises are skipped; live region "5 exercises selected from your last workout." The row hides because the selection is no longer empty; the user can still change the selection and then taps START. This row is the slot for phase 5 (§4.3.1) |
| Muscle filter | Horizontal chip row: **ALL** + one chip per row of `muscle_groups` in `sort_order` (`secondary s`, the active one `aria-pressed="true"` with `--surface-3` + `--text-hi`), wraps on wide tiers. Single select |
| RECENT | Up to 8 exercises, most recently done first (from `last_sets`, §9.2) |
| ALL | Every non-archived exercise grouped by muscle group (`sort_order`, "Other" last), alphabetical inside. Custom exercises carry a `label-s` tag "YOURS" |
| Row | 56 px min, full-width button: name (`title-s`), meta `body-s` `--text-low`: "Chest · last 80 × 8", "Back · last +10 kg × 8" or "Core · Time". Right: a 28 px selection circle (`--surface-3` ring) → when selected, a chalk disc with the order number (1, 2, 3, …) in `--primary-ink`. `aria-pressed`. In mode `add`, exercises already in the workout show "IN WORKOUT" and are disabled |
| No result | `body-m`: 'No exercise called "Landmine press".' + **CREATE "LANDMINE PRESS"** (`secondary m`) → inline form (below) |
| Create form | Name `TextField` (prefilled, `maxLength={40}`); **Type** segmented control (three `secondary s` buttons with `aria-pressed`: WEIGHTS / BODYWEIGHT / TIME; default WEIGHTS); for BODYWEIGHT only a `Switch` row "Extra weight possible (+ kg)" (default off); **Muscle group** chips (optional, default none = "Other"); **CREATE** (`secondary m`) + **CANCEL** (ghost m). Duplicate name → field error "You already have an exercise with this name." / "This exercise already exists." (if it matches a global one, which the search would have shown) |
| Footer | Sticky at the bottom of the sheet body, `--surface-1` background with a `--line` top border: mode `start`: **START WORKOUT · 3** (`primary l`, disabled until ≥ 1 selected; the count uses `RollingNumber`). Mode `add`: **ADD 2 EXERCISES** (`primary l`) |
| Loading | Rows from `localStorage['mova.exercises']` immediately if cached; otherwise 6 placeholder rows |
| Offline, no cache | "Can't load exercises. Check your connection." + **TRY AGAIN** |

Selection order = workout order. Tapping a selected row deselects it and renumbers the rest.

#### 4.3.1 Phase 5 slot: routines and splits (not built now)
Research (§19.1) shows the common pattern: **routines** (saved templates) are started by hand from one list, often grouped as a **split** (PPL, upper/lower, full body); some apps also point at the next routine of the rotation; "repeat/copy last" is a secondary shortcut. MOVA keeps one entry point, the start sheet, and the "START FROM" row is the place for it:
- Phase 5 adds chips for the user's routines before REPEAT LAST; with a split, the routine that is "next up" (rotation order, not tied to weekdays, because the week model counts frequency) comes first and is marked.
- A routine chip behaves exactly like REPEAT LAST: it fills the selection with exercises and planned sets; START stays the one primary action.
- The draft already records where it came from (`source`, §10.1), so phase 5 can add `{ kind: 'routine', routineId }` and a nullable `workouts.routine_id` column with a non-breaking migration.
- More than ~4 chips: the row scrolls horizontally (`data-pager-ignore` is not needed inside a sheet) and gets a "ALL ROUTINES" chip at its end.

### 4.4 Focus screen (`/workout`, `WorkoutPage.tsx`)

#### 4.4.1 Layout (compact, 390 × 844; must also fit 375 × 667 without scrolling)

```
┌────────────────────────────────────┐  pt-safe
│ [⌄]       (times on: 24:13) FINISH │  top bar, 56 px
│                                    │
│ BENCH PRESS                        │  exercise name, ≤ 2 lines
│ SET 2 / 4        LAST TIME 80 × 8  │  label row
│ (1 · 80 × 8)                       │  set chips row, 40 px
│                                    │
│ WEIGHT · KG          REPS          │
│   82.5                 8           │  two column steppers
│ [ − ]  [ + ]        [ − ]  [ + ]   │
│                                    │
│ REST 1:24 ▬▬▬▬▬▬░░  −15  +15  SKIP │  status row, 48 px (times on only)
│              ( LOG )               │  hold-to-log, 112 px
│            HOLD TO LOG             │
│ [‹]    ⌃  2 / 5 · NEXT: ROWS   [›] │  strip, 56 px
└────────────────────────────────────┘  pb-safe
```

| Part | Spec |
|---|---|
| Page | `<main>`, `min-height: 100dvh`, flex column, `px-safe pt-safe pb-safe`, content column `max-width: var(--column-max)` centered on every tier. The document does not scroll at ≥ 667 px height |
| Top bar | Left: ⌄ icon button (48, ghost, `aria-label="Back to Today. Your workout stays open."`). Right: **FINISH** (`ghost s`) → summary. Center: empty by default. **Times on:** the workout clock `display-xs`, tabular, `role="timer"`, `aria-label="Workout time 24 minutes"` (updated once a minute for AT, every second visually), counted from `draft.startedAt`; hidden when the workout was started on an earlier day |
| Exercise area (**slides**, §5.2) | Name: `type-display-l` (64 px) when it fits in 2 lines at the column width, else `type-display-m` (44 px); at viewport height < 700 px always `display-m`. `text-wrap: balance`, `overflow-wrap: anywhere`. `<h1>` |
| Label row | Left `label`: "SET 2 / 4" (the "2" is a `RollingNumber`); when all planned sets are logged: "4 / 4 · DONE" with a 16 px check. Right `label` `--text-mid`: "LAST TIME 80 × 8" or "FIRST TIME" (§9.3) |
| Set chips | Horizontal row of `secondary s` chips "1 · 80 × 8" (tabular), newest at the right, auto-scrolls to the end (instant). Own horizontal scroller (`data-swipe-ignore`). Tap → edit mode (§4.4.4). Empty: nothing (the row keeps its height) |
| Steppers | `weighted`: two **column steppers** (§4.4.3) side by side, WEIGHT · KG (step 2.5, 0–999.75) and REPS (step 1, 1–999). `bodyweight`: one row stepper REPS (`display-xl`, existing layout); if the exercise `allows_added_weight`, a **compact** stepper "+ KG" below it (step 2.5, 0–500, default 0, §4.4.3). `timed`: one row stepper TIME (`display-xl`, value "0:45", step 5 s, 5 s – 60:00). Hint below the weight for "Dumbbell …" exercises: `body-s` `--text-low` "per dumbbell" (§0 Q11) |
| Status row | **Times on only:** a fixed 48 px slot directly above the hold button for the rest timer (§4.4.5), reserved while times are on so the hold button never jumps. Times off: no slot |
| Hold-to-log | Existing `HoldToLogButton` (spec 01 §9), centered. `label` = "Log set 2 of 4, 82.5 kilograms, 8 reps" (with added weight: "Log set 2 of 4, 8 reps, plus 10 kilograms"). `announcement` = "Set 2 logged." (times on: "Set 2 logged. Rest 90 seconds." with the exercise's actual rest). `mode` from the Tap-to-log setting (§4.8). Helper "HOLD TO LOG"; after all planned sets: "HOLD TO LOG AN EXTRA SET" |
| Strip | Bottom, above the safe area. Left **‹** icon button (48, `aria-label="Previous exercise: Squat"`), right **›** (`"Next exercise: Rows"`), disabled at the ends. Center: the overview handle, a full-height button (`aria-label="All exercises, 2 of 5"`) with a 36 × 5 grabber above `label` "2 / 5 · NEXT: ROWS" and a row of small segments (one per exercise: done = `--primary-text`, current = 1 px chalk outline, open = `--surface-3`). Tap or swipe up → overview. On the last exercise the text reads "5 / 5 · LAST EXERCISE" |
| Empty workout | All exercises removed → exercise area shows "NO EXERCISES" (`display-m`) + **ADD EXERCISE** (`secondary l`); the hold button is hidden |

**Landscape compact (height < 500 px):** two columns: left the exercise area (name `display-m`), right the steppers, status row (times on) and hold button; strip full width at the bottom. The document may scroll here; vertical scrolling works everywhere except on the number zones (§5.3).

**Medium / expanded:** the same layout as a centered 480 px column; overview and add open as side sheets (spec 03 §8); ← / → keys switch exercises (§12).

**Splash:** `WorkoutPage` and `SummaryPage` call `markAppReady()` on mount (a reload on `/workout` must not keep the splash). Entrance animations wait for `whenSplashLeaving()` (spec 04 §7). The draft is read synchronously from localStorage, so the first render is complete.

#### 4.4.2 Values by kind

| Kind | Inputs | Chip text | Logged columns |
|---|---|---|---|
| `weighted` | weight (kg) + reps | "1 · 82.5 × 8" | `weight_kg`, `reps` |
| `bodyweight` | reps (+ added kg if the exercise allows it) | "1 · 12 reps"; with added weight "1 · +10 kg × 8" | `reps` (+ `added_weight_kg` when > 0, else null) |
| `timed` | duration | "1 · 0:45" | `duration_sec` |

Cardio has no kind in v1 (§0 Q13). Do not model running or cycling as `timed`.

#### 4.4.3 Steppers on the focus screen (changes to the base `Stepper`)
New props, all optional, so `/dev/ui` keeps working:

| Prop | Meaning |
|---|---|
| `layout: 'row' \| 'column' \| 'compact'` | `row` = today's layout (− value +). `column` = label, value (`display-l`, 64 px), then − and + side by side (56 px each, 8 px gap). The unit moves into the label ("WEIGHT · KG"), because "102.5" + "KG" does not fit 167 px. `compact` = one 48 px row: `label` caption left ("+ KG"), then − (48 px icon button), value (`display-xs`, tabular), + (48 px); for the optional added weight, so it never competes with REPS |
| `draggable` | Vertical drag on the value (§5.3). Not used with `compact` (its value is too small to be a comfortable drag zone; ± and tap-to-type cover it) |
| `editable` | Tap on the value opens inline typing (below) |
| `autoRepeat` | Holding − or + for 400 ms repeats the step every 80 ms until release (spec 01 §8.4 listed this for phase 4). `pointercancel` or moving > 10 px stops it |
| `format?: (v: number) => string` | Display formatter (time "0:45"); `RollingNumber` gets the same prop. Non-digit characters (":") sit in their own slot and do not roll |

**Tap-to-type:** a tap on the value (no movement over 10 px, released within 500 ms) swaps it for an `<input inputMode="decimal">` (weight, added weight) / `numeric` (reps, seconds) with the same type size, value selected. Enter / blur commits, Esc cancels. Input accepts "," and "." as the decimal separator (German iOS keyboards show ","). Weights round to the nearest 0.25, everything clamps to min/max. Invalid input (empty, letters) → keeps the old value. The input is announced as "Weight in kilograms" / "Extra weight in kilograms".

#### 4.4.4 Editing a logged set
- Tap a chip → **edit mode**: the chip gets `--surface-3` + a 2 px chalk ring; the label row reads "EDITING SET 1"; the steppers load that set's values; the hold button and status row are replaced by a row of three buttons: **DELETE** (`danger s`, two-tap "TAP AGAIN TO DELETE", 3 s), **CANCEL** (`ghost m`), **SAVE CHANGES** (`secondary m`).
- Exercise swipe, prev/next and the strip are disabled in edit mode (`aria-disabled`). Esc = CANCEL.
- DELETE renumbers the following sets (set numbers are always 1..n, §7.2). The rest timer (times on) is not touched. Deleting the only set of the whole workout clears the workout's date and week again (§10.6).
- After SAVE / DELETE / CANCEL: back to logging; the steppers show the suggestion for the next set again (§9.3).

#### 4.4.5 Rest timer (times on only, §0 Q1)
Everything in this section exists only while `prefs.showTimes` is on. Turning the setting off during a rest ends the rest silently (no "GO", `rest` cleared in the draft); turning it on does not start a rest until the next logged set.
- **Start:** right after each logged set (also extra sets), for `restSec` of that exercise (default **90 s**). It replaces a running rest.
- **Row:** `label` "REST" + remaining time `display-xs` tabular ("1:24") + a 4 px bar (`--surface-3` track, `--primary-text` fill, `--radius-full`) that drains linearly + **−15** and **+15** (`ghost s`, `aria-label="15 seconds less rest"` / "more") + **SKIP** (`ghost s`).
- −15 / +15 change the running rest and `restSec` of that exercise; the new value is stored in `localStorage['mova.restSec']` (map exerciseId → seconds, 15–600 s) and used next time. Minimum remaining 0 → ends the rest.
- **End:** time reaches 0 → "REST" morphs to "GO" (label morph, F13), the bar is empty, `haptics.success()` (Android only), live region "Rest over" (polite). The row empties after 2 s (the slot stays).
- **Logging during rest** is allowed; the hold ends the rest and starts a new one.
- **Truth is a timestamp:** `rest.endsAt` in the draft. The display is computed from `Date.now()` on every animation frame for the bar and once per second for the digits, so backgrounding, locking the phone or reloading never drifts. Coming back after it ended shows the "GO" state for 2 s, then nothing.
- Switching exercises keeps the rest running (it is a pause between sets, not tied to the screen).

#### 4.4.6 When the week closes during the workout (§0 Q8)
- The client knows the draft's week end (`weekEndOf(draft)`, §10.6). While `/workout*` is mounted it re-checks the lock on `visibilitychange` → visible and with a timeout to the next local midnight (re-armed each time, at most 1 h ahead so a sleeping phone cannot drift it).
- When the lock is reached: an open sheet closes instantly, edit mode is cancelled, then `navigate('/workout/summary', { replace: true })` (closed mode, §4.6). Live region (assertive): "Week 51 is closed. You can save what you logged or discard it."
- A hold that completes after the boundary does **not** log the set (the completion handler checks the lock first) and triggers the same switch.
- Drafts without sets never close.

### 4.5 Overview sheet (`/workout/overview`, `OverviewSheet.tsx`)

| Block | Content |
|---|---|
| Header line | `body-m` `--text-mid`: "9 sets · 2450 kg" (volume only when > 0, computed with the **current** body weight setting, §9.4); times on and the clock is visible: "24:13 · " in front |
| List | One row per exercise (64 px min): status icon (check when done, chalk outline circle when current, empty circle otherwise), name `title-s`, meta `body-s` `--text-low` "2 of 3 sets · 80 × 8" / "Not started". Tap → close the sheet and jump to that exercise (instant jump behind the closing sheet) |
| EDIT / DONE | `ghost s` toggle in the list header (`aria-pressed`). **Edit mode** per row: drag handle (grip icon, 48 px, `aria-hidden`; §5.4), **↑** / **↓** icon buttons (48, `aria-label="Move Bench press up"`), planned sets stepper (`−` 3 `+`, small: `secondary s` icon buttons, `label` value; min = logged sets, max 20), **remove** ✕ (`ghost`, `aria-label="Remove Bench press"`). Remove with logged sets is two-tap ("TAP AGAIN · 3 SETS ARE DELETED"); without sets it is one tap |
| Add | **+ ADD EXERCISE** (`secondary m`) → `/workout/add` (sheet swap, spec 02 §6.1 crossfade) |
| Finish | **FINISH WORKOUT** (`primary l`, the one chalk button) → `/workout/summary` |
| Discard | At the very end, after a `--line` divider: **DISCARD WORKOUT** (`danger s`), two-tap "TAP AGAIN TO DISCARD" (3 s) → draft deleted → `/today` (replace) |

Reordering keeps the **current exercise** the same exercise (its index follows it). Removing the current exercise moves to the next one (or the previous one if it was last).

### 4.6 Summary (`/workout/summary`, `SummaryPage.tsx`)

| Block | Content |
|---|---|
| Top | ← **KEEP GOING** (`ghost s`, back to `/workout`). Hidden in closed mode |
| Headline | "WORKOUT DONE." (`type-display-title`, SplitText words, F18). Closed mode: "WEEK CLOSED." without the reward animation (F18 reduced variant) |
| Date | `body-m` `--text-mid` "Tue 15 Dec · Week 51" (the workout's date, §10.6) |
| Stats | **Times off:** VOLUME on the first row across both columns ("4250" + `label` "KG"), then SETS "18" and EXERCISES "5" side by side. **Times on with a duration:** 2 × 2 grid VOLUME, DURATION ("52" + "MIN"; ≥ 60 min: "1:04" + "H"), SETS, EXERCISES. Numbers `display-l` tabular, count up (F18). VOLUME shows "–" when 0 (only timed sets, or plain bodyweight sets without a body weight). Times on without a duration (workout spread over several days): no DURATION tile, `body-s` `--text-low` "Spread over several days: no duration." under the stats. **Body weight hint:** if the workout has bodyweight sets and no body weight is set, `body-s` `--text-low` under the stats: "Bodyweight sets count only extra weight. Add your body weight in Me → Profile to count it." (plain text, no link: leaving the summary would interrupt the save). With a body weight: no hint (the detail sheet explains it later, §4.2) |
| Per exercise | Name `title-s` + sets compact `body-s` ("80 × 8, 82.5 × 8, 82.5 × 6" / "+10 kg × 8, 12") + right-aligned delta `label` vs last time (§9.4): "+2.5 KG", "+2 REPS", "+0:15", "SAME", or "FIRST TIME". Chalk (`--text-hi` for gains, `--text-mid` otherwise), **never gold** |
| Closed-mode notice | `body-m` `--text-mid`: "Week 51 is closed. You can save what you logged or discard it." After the upload window (§10.6): "Too late to save: week 51 closed more than a week ago." |
| Title | `TextField` "Title (optional)", **placeholder = the auto title** (§9.1), `maxLength={40}`, `enterKeyHint="done"`. Empty = auto title. Stored in the draft on every change. Read-only (shown as text) in closed mode |
| Note | `TextField` "Note (optional)", placeholder "How did it feel?", `maxLength={200}`. Read-only in closed mode |
| Save | **SAVE WORKOUT** (`primary l`, full width, in flow at the end). States in §10.3. Closed mode adds **DISCARD WORKOUT** (`danger s`, two-tap) below it; after the upload window SAVE is gone and DISCARD WORKOUT is the only action (`secondary l`) |
| Zero sets | Stats show 0; text "No sets logged."; SAVE is replaced by **DISCARD WORKOUT** (`secondary l`) + KEEP GOING |

#### 4.6.1 Why "new PRs" waits for phase 5 (§0 Q9)
1. **A PR needs a definition first:** heaviest weight? best estimated 1RM? most reps at a weight? longest plank? heaviest added weight on pull-ups? Each kind needs its own rule, and that is exactly the phase 5 "PRs" topic, together with `get_exercise_progress`.
2. **The gold moment is reserved** for achievements (spec 01 §3.2.2). Shipping a half-defined PR now would either be wrong or have to be redefined in phase 5, which would silently change the history of "records" people already saw.
3. **Offline:** the focus flow only caches *last* values per exercise. A correct PR check needs each exercise's all-time best; that belongs with the phase 5 data work.
4. **Nothing is lost by waiting:** PRs are derived from `workout_sets`, so phase 5 can compute them retroactively and add the badge to the summary without a schema change.
Phase 4 still rewards progress with the "vs last time" deltas, which need only the cached last values.

### 4.7 Saved-workout policy (§0 Q2)
Saved workouts are read-only in v1 except **delete** (§4.2), which is always allowed. The data model already allows editing later (sets have their own ids). A later edit feature must go through an RPC that applies the week lock (§10.6): no edits once the workout's week has ended.

### 4.8 Profile sheet additions (§0 Q1, Q16)
Between "Password" and "Log out", two switch rows (`Switch`: `<button role="switch" aria-checked>`, 48 px row, `body-m` label, `body-s` `--text-low` hint):
- **"Tap to log instead of hold"**, hint "Hold to log stays safer against accidental sets." Default off.
- **"Times and rest timer"**, hint "Rest timer after each set, workout clock and duration." Default off.

Both stored in `localStorage['mova.prefs']` as `{ tapToLog: boolean, showTimes: boolean }` (device settings, not synced, not per user). Missing keys = off.

**Logout confirmation (§0 Q6):** if a draft or outbox items exist for this user, **LOG OUT** first morphs (A8) to **TAP AGAIN: DELETES YOUR WORKOUT** with a `body-s` line above it: "You have a workout in progress on this phone. Logging out deletes it." Second tap within 3 s → clear the draft, outbox and caches (§10.4) → logout.

### 4.9 Body weight in the Profile sheet (§0.1 P2)
**Goal:** bodyweight exercises count toward volume with the user's real body weight, without exposing that number to anyone else.

**Where:** Me → **Profile** card → Profile sheet, its own small form **directly below the Name form, above Password** (it is personal data like the name; the two device toggles of §4.8 stay further down). No new route, no new sheet.

| Part | Spec |
|---|---|
| Field | `TextField` label **"Body weight · kg"**, `name="body-weight"`, `inputMode="decimal"`, `enterKeyHint="done"`, `autoComplete="off"`, placeholder "Not set". Value shown with one decimal ("78.5"); an empty field = not set |
| Hint | `body-s` `--text-low` (`TextField` `hint`): "Optional. Counts toward volume on bodyweight exercises. Only you can see it." |
| Input rules | Accepts "," and "." (German keyboard). Rounded to **0.1 kg**. Range **30–300 kg**. Outside the range or not a number → field error "Enter a weight between 30 and 300 kg." (nothing is saved). Empty + SAVE → clears it (stored as null) |
| Save | **SAVE** (`secondary m`, the same pattern as the Name form): disabled until the value differs from the stored one; `loading` while saving; then `MorphLabel` SAVE → **SAVED** (spec 05 A8) and a polite live region "Body weight saved" / "Body weight removed". Enter in the field submits |
| Loading | The field shows the cached value at once (`mova.bodyWeight`, §10.5) and is refreshed from the server when the sheet opens. Before the first answer without a cache: the field is `disabled` with placeholder "Loading…" (no layout shift) |
| Offline / error | Save fails → field error "Couldn't save. Check your connection." The typed value stays in the field. No offline queue (it is a rarely changed setting) |

**Why a typed field, not a stepper:** the value is entered rarely and spans a large range (30–300 kg at 0.1 kg); a stepper would need dozens of taps, and the Profile sheet's other fields are typed too. There is no gesture here, so no button alternative is needed beyond the SAVE button and the keyboard's Enter.

**Animation:** only the existing SAVE → SAVED label morph (A8: opacity + `blur(--blur-morph)`, `fast`, `ease`; reduced motion: opacity only, no blur) and the existing `pressable` scale on the button. No new motion values.

**What it changes:** the current value is used live for the volume on the focus screen's overview header (§4.5) and the summary (§4.6). At SAVE the summary's value is stored with the workout (`workouts.body_weight_kg`, §7.2), so a later change never touches saved workouts (§9.4).

---

## 5. Gestures & button alternatives

### 5.1 Overview

| Gesture | Where | Button / keyboard alternative |
|---|---|---|
| Swipe left / right = next / previous exercise | Exercise area of the focus screen | **‹ / ›** in the strip; **NEXT** text in the strip; ← / → keys; tap a row in the overview |
| Vertical drag on a number | The value of each `draggable` stepper (number zone) | **− / +** (with auto-repeat), tap-to-type, ↑ / ↓ / PageUp / PageDown / Home / End on the spinbutton |
| Hold to log | Hold button | **Tap to log** setting; Enter / Space (spec 01 §9.7) |
| Swipe up on the strip = overview | Center of the strip | Tap the strip handle |
| Drag to reorder | Grip handle in the overview edit mode | **↑ / ↓** buttons per row |
| Swipe down to close | Overview / add / start / detail sheets | ✕, Esc, scrim, back (spec 02 §6) |

The REPEAT LAST chip, the switches and all closed-mode actions are plain buttons (no gesture).

**No edge gestures:** every gesture ignores touches that start within `EDGE_ZONE` (24 px) of the left or right window edge (Safari back/forward). Nothing starts at the bottom edge: the strip sits above `env(safe-area-inset-bottom)` + 8 px, away from the home indicator.

**Vertical scroll priority:** the focus screen fits the viewport, so normally there is nothing to scroll. Where it does scroll (landscape, very small windows), the exercise area has `touch-action: pan-y pinch-zoom` and a horizontal swipe only triggers inside 30° of horizontal after 10 px (same axis rule as the pager, spec 02 §4.2). Number zones are the only exception (`touch-action: none`): they are small, bounded and visibly marked (§5.3).

**Mouse:** no swipe with a mouse (spec 02 §9.3); number drag **does** work with a mouse (it is a bounded control, like a slider); reorder drag works with a mouse.

### 5.2 Exercise swipe (focus screen)
- **Recognizer:** raw pointer events on the exercise area, the same state machine and constants as the pager (`src/animations/gesture.ts`: `AXIS_LOCK_PX` 10, `AXIS_MAX_ANGLE_DEG` 30, `COMMIT_RATIO` 0.25, `FLICK_VELOCITY` 400 px/s, `createVelocityTracker`, `rubberBand`, `settleDuration`, `CLICK_SUPPRESS_MS`). Factor the shared parts out of `Pager.tsx` into a hook (`useHorizontalSwipe`) instead of copying them.
- **Ignored when** the touch starts in the edge zone, on `[data-swipe-ignore]` (chips row, inputs), on the hold button, in edit mode, with a second pointer, or with a mouse.
- **What moves:** only the exercise area (name, label row, chips, steppers). Top bar, status row, hold button and strip stay. The track renders the previous, current and next exercise (others unmounted); inactive slides are `inert` + `aria-hidden`.
- **Commit:** 25 % of the area width or a flick ≥ 400 px/s, max one exercise per gesture; rubber band (`rubberBand`, dimension = width) before the first and after the last exercise.
- The hold button is disabled while a swipe is in progress (`dragging-x` or `settling`) and becomes active again at the settle's end.
- A tap within 400 ms after a swipe release is swallowed (spec 02 §4.7), so a swipe that starts on − / + never changes a value.

### 5.3 Number drag – removed (2026-12-18)
> **Not used in the app (user decision after the iPhone test):** dragging a number fought with page scrolling. Focus Flow steppers are not `draggable`; numbers change only with − / + (auto-repeat) and tap-to-type. The `draggable` prop stays in `Stepper` for possible later use; the text below is kept for reference.
- **Zone:** the value element of a stepper with `draggable`, padded to at least 88 px tall and the full column width. Small chevrons (12 px, `--text-low`) above and below the number show that it can be dragged; they turn `--text-hi` while dragging.
- **Axis:** in the shared recognizer, a gesture that starts on a number zone and locks **vertical** (outside 30° of horizontal) becomes a number drag; a **horizontal** lock becomes the exercise swipe. Before the lock nothing changes.
- **Mapping:** `value = clamp(startValue + round(−dy / NUMBER_DRAG_STEP_PX) × step, min, max)`, `NUMBER_DRAG_STEP_PX = 12` (new constant in `gesture.ts`). Up = more. No acceleration (predictable: 40 kg = 192 px). At min/max the value just stops.
- Pointer capture on start; only the first pointer counts; `pointercancel` keeps the value reached.
- `onChange` fires on every step (the `RollingNumber` rolls); the draft is written to localStorage on release only.
- A press that never moves more than 10 px and releases within 500 ms is a **tap** → tap-to-type (§4.4.3).

### 5.4 Strip swipe up and overview reorder
- **Strip:** a vertical gesture on the strip handle (touch/pen) moves the handle up with `rubberBand(dy, 64)` (max ≈ 30 px; downward is ignored). Release with `dy ≤ −48 px` (`STRIP_COMMIT_PX`, new in `gesture.ts`) or an upward velocity ≥ 400 px/s → open the overview with the normal sheet animation; otherwise the handle snaps back. A tap opens it too. The sheet does **not** follow the finger (drag-to-open is not part of `SheetShell`; not worth the complexity here).
- **Reorder:** GSAP `Draggable` (`type: 'y'`, `trigger` = the grip handle, `bounds` = the list, `autoScroll: 1` near the sheet body edges). The handle has `touch-action: none` and `data-sheet-drag-ignore`, which `useSheetDrag` must respect (it may not start a sheet drag from inside it, §14). While dragging, other rows move out of the way when the dragged row's center crosses their midpoint. Drop commits the new order. Keyboard / VoiceOver use ↑ / ↓.

---

## 6. Animations

All values from `motion.ts` / `tokens.css`; GSAP code in `useGSAP` with a scope ref; every path branches on `useReducedMotion()`. Only `transform` and `opacity` are animated (plus the existing hold-button colors/SVG and the bar's `scaleX`).

New one-off values go into `sequence.focus` in `motion.ts` (spec 01 §9 pattern):

```ts
focus: {
  switchTap: 0.3,          // F4: prev/next button slide (same feel as a bar tap, spec 02 §4.6)
  enterY: 16,              // F1: workout screen entrance travel in px
  enterDelays: [0, 0.05, 0.09], // F1: top bar / exercise area / hold+strip
  checkHold: 0.5,          // F8: the check stays this long after completion before reset()
  chipScale: 0.9,          // F10: new set chip start scale
  restEnterY: 8,           // F11: rest row travel in px (times on only)
  goHold: 2,               // F13: "GO" stays this long, then the row empties (times on only)
  numberLift: 1.04,        // F6: value scale while dragging
  statDelays: [0, 0.06, 0.1, 0.13], // F18: non-uniform count-up delays; 3 tiles use the first three
  headlineDelay: 0.12,     // F18: stats start this long after the headline
  rowLift: 1.02,           // F15: dragged overview row scale
  savedHold: 0.6,          // F20: "SAVED" stays this long before navigating to Today
  newCardY: 12,            // F20: new workout card travel in px
},
```

Gesture constants (`NUMBER_DRAG_STEP_PX = 12`, `STRIP_COMMIT_PX = 48`, `AUTO_REPEAT_DELAY_MS = 400`, `AUTO_REPEAT_INTERVAL_MS = 80`, `TAP_MAX_MS = 500`) go into `src/animations/gesture.ts`, not into the motion tokens.

| # | Animation | Trigger | Properties | Duration | Easing | Reduced motion |
|---|---|---|---|---|---|---|
| F1 | Workout screen entrance | Mount of `/workout` from START / RESUME (after `whenSplashLeaving()`); not on overview close | 3 groups (top bar; exercise area; status + hold + strip): opacity 0 → 1, `y` 16 → 0, delays 0 / 50 / 90 ms | `base` each | `snappy` | opacity only, `fast`, no delays |
| F2 | Exercise drag | Finger | exercise track `x` 1:1, rubber band at the ends | – | – | **kept** (direct manipulation, spec 02 §8) |
| F3 | Exercise settle | Swipe release | track `x` | `settleDuration(remaining, v, base, slow)` = 0.24–0.40 s | `drawer` | `fast` `snappy` from the release point |
| F4 | Exercise switch by button | ‹ / › / NEXT / overview row tap while the screen is visible | track `x`, one step | `sequence.focus.switchTap` 0.30 s | `drawer` | instant jump + incoming slide opacity 0 → 1, `fast` |
| F5 | Exercise switch by key / jump from overview | ← / →, overview row (screen hidden behind the closing sheet) | – | instant | – | instant |
| F6 | Number drag feedback | Number drag starts / ends | value `scale` 1 → 1.04 (start), → 1 (end); chevrons color `--text-low` → `--text-hi` (CSS) | `press` in, `fast` out | `snappy`; color `ease` | no scale; color only |
| F7 | Value change | Stepper tap, auto-repeat, drag step, typed commit (all layouts incl. `compact`) | existing `RollingNumber` digit roll | `fast` | `snappy` | instant swap (existing) |
| F8 | Log a set | Hold completes | existing hold-to-log timeline (spec 01 §9.4 C), then after `checkHold` 0.5 s `reset()` (§9.4 D) | ≈ 0.5 s + 0.5 s + reset | existing | existing (spec 01 §9.8) |
| F9 | Set counter | Set logged / deleted | "SET n" digit roll (`RollingNumber`) | `fast` | `snappy` | instant |
| F10 | New set chip | Set logged | chip opacity 0 → 1, `scale` 0.9 → 1, `transform-origin: left center` | `base` | `snappy` | opacity only, `fast` |
| F11 | Rest row enter / leave (**times on only**) | Rest starts / ends (+ `goHold`) / SKIP | enter: opacity 0 → 1, `y` 8 → 0; leave: opacity → 0 (the 48 px slot stays) | enter `base`, leave `fast` | `snappy` | opacity only, `fast` |
| F12 | Rest bar (**times on only**) | Each frame while resting | bar fill `scaleX` = remaining / total (`transform-origin: left`), written directly to the element (no React state per frame) | real time | `linear` (it is time) | **kept** (time indicator, spec 01 §7.3); digits change once per second without animation in both modes |
| F13 | Rest over (**times on only**) | Remaining reaches 0 | "REST" → "GO" label morph (spec 05 A8: opacity + `blur(--blur-morph)`) | `fast` each | `ease` | opacity only, no blur |
| F14 | Strip lift | Finger on the strip handle | handle `y` = `rubberBand(dy, 64)`; snap back on release | 1:1; back `fast` | back `snappy` | lift kept (direct); snap back instant |
| F15 | Reorder (drag) | Drag on a grip handle | dragged row `scale` 1.02 + background `--surface-3` (`press`, `snappy`); others `y` to their new slot | others `base` | `soft` (on-screen move between two states) | dragged row follows the finger (direct), no scale; others jump instantly |
| F16 | Reorder (↑ / ↓) / remove / add row | Button | Flip of all rows (`Flip.getState` before the state update, `Flip.from` after); removed row opacity → 0 first; added row opacity 0 → 1, `y` 8 → 0 | Flip `base`; remove `fast`; add `base` | Flip `soft`; fades `snappy` | no Flip, rows jump; fades opacity only `fast` |
| F17 | Edit mode | Chip tap / CANCEL / SAVE | hold area ⇄ edit buttons crossfade (opacity); stepper values roll (F7) | `fast` | `snappy` | same (opacity only) |
| F18 | Summary reward | Mount of `/workout/summary` (normal mode) | Headline: SplitText words `yPercent` 100 → 0 inside a clip mask, `stagger` 40 ms. Stats: start `headlineDelay` 0.12 s after the headline; each tile (3 or 4, §4.6) opacity 0 → 1 + `y` 8 → 0 and its number counts up from 0 (a tween on the value, written as text, tabular) with delays from `statDelays`. Per-exercise rows, title and note fade in (opacity, `base`) after the last stat starts | headline `base`; tiles `base`; count-up `emphasis` 0.6 s | `snappy` | final values instantly, everything opacity only `fast`, no split, no stagger. **Closed mode always uses this reduced variant** (no reward for a forced close) |
| F19 | Picker selection badge | Row tapped, or REPEAT LAST fills the selection | badge opacity 0 → 1 + `scale` 0.9 → 1; deselect: opacity → 0 `fast`; renumbered badges roll (`RollingNumber`). REPEAT LAST: all badges at once (no stagger, it is one action); the START FROM row leaves with opacity → 0 `fast` | `fast` | `snappy` | opacity only |
| F20 | Saved → Today | SAVE succeeds | SAVE label → "SAVED" + check (A8); after `savedHold` 0.6 s `navigate('/today')`. On Today the new card enters at the top of its week section: opacity 0 → 1, `y` 12 → 0, the other cards move down with Flip. If the section is new, the header fades in with the card | morph `fast`; card `base`; Flip `base` | `snappy` | morph opacity only; card opacity only; no Flip |
| F21 | Card leaves (delete / upload done swap) | Delete succeeds, or a "NOT UPLOADED" card becomes a saved card | leaving card opacity → 0, then Flip for the rest; a swapped card crossfades its tag (opacity); a section that becomes empty fades out with its last card | `fast` + Flip `base` | `snappy` | opacity only, no Flip |
> Amended by spec 10 §6 (phase 8): F20/F21 are played with GSAP Flip on Today (new card held back for two frames, leaving card fades after the sheet exit); the NOT UPLOADED to saved swap crossfades the whole card body in one grid cell.
| F22 | Week count | A save or delete changes a section's count | the number in "THIS WEEK · 3 WORKOUTS" rolls (`RollingNumber`); "WORKOUT"/"WORKOUTS" swaps without animation | `fast` | `snappy` | instant |
| – | Sheets (start, detail, overview, add) | open / close / drag / swap | existing (spec 02 §6.4, spec 03 §8.4) | – | – | existing |
| – | Body weight SAVE → SAVED (§4.9) | Save succeeds | existing label morph (spec 05 A8: opacity + `blur(--blur-morph)`) | `fast` | `ease` | opacity only, no blur |
| – | Buttons, cards, chips, switches | `:active` / toggle | existing `pressable` (spec 01 §8.1–8.2); `Switch` thumb `x` `fast` `snappy` | – | – | thumb jumps |

**Not animated, on purpose:** the workout clock (times on) and the rest digits (they tick every second for an hour; a roll each second would be noise, Emil's frequency rule), the chips row auto-scroll (instant), keyboard-initiated exercise switches (F5), the muscle filter (instant list change), search typing, tap-to-type swap, the empty states, the closed-week switch (§4.4.6: an instant route replace plus an announcement; an animation would dress up a lock as a reward), showing or hiding time elements when the setting changes. The "workout card flies into the week overview" idea from PLAN §10.2 is reduced to F20, because a Flip across two routes (summary → Today mounting the shell) would measure a not-yet-laid-out list under the splash rules; it can be revisited in phase 8 polish.

**Quality gate for the reviewer (0.25× slow-mo in `/dev/ui` and on device):** F3 has no jolt at release (velocity hand-off); F4 and F3 use the same curve, so swipe and button feel related; F8's reset never overlaps the next hold; F18's count-up ends on the exact value (no float artifacts, rounded per §9.4); F20's card never jumps when the list mounts with the cached first page; with times off, the hold button sits at the same place on every exercise (no empty status slot).

---

## 7. Data model (migration `20261217000400_focus_flow.sql`)

One file in `supabase/migrations/`, run after 0100–0300 (§16). Every statement is idempotent (`create … if not exists`, `create or replace`, `drop … if exists`, `on conflict`), so a second run after a partial failure is safe.

### 7.1 Changes compared with the PLAN §9 draft, on purpose
- New lookup table `muscle_groups` (§0 Q4): `exercises.muscle_group` is an FK to it, so a new group is one inserted row.
- `exercises` gets `slug` (stable key for global rows, makes the seed re-runnable and extendable), `allows_added_weight` (§0 Q10), `archived_at` (custom exercises are archived, never deleted while used), `created_at`, and constraints for kind and name.
- `workouts` (§0 Q8, Q14, Q18): **`workout_date date not null`** (local date of the first set) + **`time_zone`** (IANA name, decides when the week ends) + generated **`week_start`** (the Monday) instead of required timestamps. `started_at` / `finished_at` are **nullable** and filled only with the times setting; no maximum duration. New nullable `title`. A workout reaches the server only when it is finished (drafts are local, §10). `id` is supplied by the client (idempotent retries, §10.3).
- `workout_sets` gets `user_id` (with a composite FK to the workout, so it always matches the owner), which gives phase 5 a direct index (user, exercise). Also `added_weight_kg` and a required technical `logged_at` (§0.1 P3).
- **The only write path for workouts and sets is `save_workout`** (`security definer`, §7.4), because it is the one place that can check the week lock for a whole workout. Direct inserts are not granted.
- `weight_kg numeric(6,2)` on a 0.25 kg grid; `position`/`set_number` are `smallint` with ranges; uniqueness rules that make an exercise appear at most once per workout.
- **Body weight (§0.1 P2):** new 1:1 table **`profiles_private`** (`user_id` PK → `profiles`, `body_weight_kg numeric(4,1)` 30–300, nullable), own row only. **Not a column on `profiles`:** `profiles` is readable by every member with a table-wide `select` grant (spec 05 §6, the crew sees names and avatars); hiding one column there would need column-level select grants that break `select('*')` and silently re-open with any later `grant select on profiles`. A separate table is deny-by-default and makes "private" obvious in its name. **No history table:** v1 needs only the current value; the history that matters (which weight a workout used) lives in the snapshot below. Phase 5 can add a body weight log if a chart is wanted.
- **Snapshot per workout, not per set:** `workouts.body_weight_kg numeric(4,1)` (nullable), written by `save_workout` from the payload. Body weight does not change inside one workout, so a per-set column would repeat the same value up to 300 times and make the volume formula ambiguous. The client takes the value shown on the summary (§10.6), so offline uploads days later still carry the weight of the workout, not of the upload day.
- `weekly_goals` stays in the draft for phase 5; it will count workouts per `week_start` (the index below already serves that). Routines/splits (phase 5) add their own tables and a nullable `workouts.routine_id` later.

### 7.2 Tables, constraints, indexes, trigger

```sql
-- Phase 4: muscle groups, exercises, workouts, workout_sets, profiles_private, RPCs, RLS, seed (spec 06 §7, §8). Run after 0300.

-- ---------- muscle_groups (lookup, extend by inserting rows) ----------
create table if not exists public.muscle_groups (
  key text primary key
    check (key ~ '^[a-z]+(_[a-z]+)*$'),
  label text not null
    check (label = btrim(label) and char_length(label) between 1 and 30),
  sort_order smallint not null                  -- order of the filter chips and list groups
);

-- ---------- exercises ----------
create table if not exists public.exercises (
  id uuid primary key default gen_random_uuid(),
  user_id uuid default auth.uid()                 -- null = global default exercise
    references public.profiles (id) on delete cascade,
  slug text unique                                -- only global rows have one (stable seed key)
    check (slug is null or slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null
    check (name = btrim(name) and char_length(name) between 1 and 40),
  kind text not null
    check (kind in ('weighted', 'bodyweight', 'timed')),
  muscle_group text                               -- null = "Other" (custom exercises only)
    references public.muscle_groups (key),
  allows_added_weight boolean not null default false, -- shows the "+ KG" stepper (bodyweight only)
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  -- A row is global exactly when it has a slug; global rows always have a muscle group
  check ((user_id is null) = (slug is not null)),
  check (user_id is not null or muscle_group is not null),
  check (not allows_added_weight or kind = 'bodyweight')
);

-- One name per owner (globals among themselves, each user among their own), case-insensitive
create unique index if not exists exercises_name_per_owner
  on public.exercises (user_id, lower(name)) nulls not distinct;

-- ---------- workouts ----------
create table if not exists public.workouts (
  id uuid primary key default gen_random_uuid(),  -- the client sends its draft id (idempotent save)
  user_id uuid not null default auth.uid()
    references public.profiles (id) on delete cascade,
  workout_date date not null,                     -- local date of the first logged set
  time_zone text not null                         -- IANA name at the first set; decides when the week ends
    check (char_length(time_zone) between 1 and 64),
  -- Monday of the workout's week (weeks run Monday to Sunday, local time)
  week_start date generated always as
    (workout_date - (extract(isodow from workout_date)::int - 1)) stored,
  title text                                      -- null = auto title from muscle groups
    check (title is null or (title = btrim(title) and char_length(title) between 1 and 40)),
  note text check (note is null or char_length(note) <= 500),
  started_at timestamptz,                         -- only with the "Times" setting; no maximum duration
  finished_at timestamptz,
  -- Snapshot of the owner's body weight at FINISH; bodyweight sets count (this + added) × reps.
  -- Null = no body weight set: bodyweight sets count only added weight.
  body_weight_kg numeric(4,1)
    check (body_weight_kg is null or body_weight_kg between 30 and 300),
  created_at timestamptz not null default now(),
  check ((started_at is null) = (finished_at is null)),
  check (finished_at >= started_at),
  unique (id, user_id)                            -- target of the composite FK below
);

create index if not exists workouts_user_week
  on public.workouts (user_id, week_start desc, workout_date desc);

-- ---------- workout_sets ----------
create table if not exists public.workout_sets (
  id uuid primary key default gen_random_uuid(),
  workout_id uuid not null,
  user_id uuid not null default auth.uid(),
  -- The set always belongs to the workout's owner; deleting the workout deletes its sets
  foreign key (workout_id, user_id)
    references public.workouts (id, user_id) on delete cascade,
  -- Deferred to commit: when a user is deleted, the exercise cascade and the workouts->sets
  -- cascade run in trigger order, and only a check at commit sees both finished. It still
  -- blocks deleting an exercise that sets use ("no action", not "cascade").
  exercise_id uuid not null
    references public.exercises (id) deferrable initially deferred,
  position smallint not null check (position between 0 and 49),    -- exercise order in the workout
  set_number smallint not null check (set_number between 1 and 50),
  reps int check (reps is null or reps between 1 and 999),
  weight_kg numeric(6,2)                                            -- unit is always kg
    check (weight_kg is null or (weight_kg between 0 and 999.75 and mod(weight_kg * 4, 1) = 0)),
  added_weight_kg numeric(5,2)                                      -- extra load on a bodyweight set, kg
    check (added_weight_kg is null or (added_weight_kg between 0.25 and 500 and mod(added_weight_kg * 4, 1) = 0)),
  duration_sec int check (duration_sec is null or duration_sec between 1 and 3600),
  logged_at timestamptz not null,                 -- technical: proves the week lock, orders "last time"; hidden without "Times"
  check (reps is not null or duration_sec is not null),
  unique (workout_id, position, set_number),
  unique (workout_id, exercise_id, set_number)    -- an exercise appears only once per workout
);

create index if not exists workout_sets_user_exercise
  on public.workout_sets (user_id, exercise_id);

-- ---------- profiles_private (owner-only personal data; never readable by the crew) ----------
create table if not exists public.profiles_private (
  user_id uuid primary key default auth.uid()
    references public.profiles (id) on delete cascade,
  body_weight_kg numeric(4,1)                     -- kg, 0.1 grid; null = not set
    check (body_weight_kg is null or body_weight_kg between 30 and 300)
);

alter table public.muscle_groups enable row level security;
alter table public.exercises enable row level security;
alter table public.workouts enable row level security;
alter table public.workout_sets enable row level security;
alter table public.profiles_private enable row level security;

-- Columns must match the exercise kind, and the exercise must be global or the set owner's own.
-- The check is explicit (not via RLS) because sets are written by the security definer save_workout.
create or replace function public.workout_set_matches_kind()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_kind text;
  v_allows boolean;
begin
  select e.kind, e.allows_added_weight into v_kind, v_allows
  from public.exercises e
  where e.id = new.exercise_id
    and (e.user_id is null or e.user_id = new.user_id);
  if not found then
    raise exception 'exercise_not_found';
  end if;
  if (v_kind = 'weighted'
        and (new.reps is null or new.weight_kg is null or new.duration_sec is not null
             or new.added_weight_kg is not null))
  or (v_kind = 'bodyweight'
        and (new.reps is null or new.weight_kg is not null or new.duration_sec is not null
             or (new.added_weight_kg is not null and not v_allows)))
  or (v_kind = 'timed'
        and (new.duration_sec is null or new.reps is not null or new.weight_kg is not null
             or new.added_weight_kg is not null)) then
    raise exception 'set_does_not_match_kind';
  end if;
  return new;
end;
$$;

drop trigger if exists workout_sets_match_kind on public.workout_sets;
create trigger workout_sets_match_kind
  before insert on public.workout_sets
  for each row execute function public.workout_set_matches_kind();
```

**Kind is immutable:** there is no update grant on `exercises.kind` (§8), and the seed's `on conflict` never updates `kind`, so existing sets can never stop matching their exercise. `allows_added_weight` is not updatable through the API either; a migration may only switch it **on** (the seed's `on conflict` does `old or new`), so sets that already have added weight stay valid.

### 7.3 Seed: 11 muscle groups, 50 global exercises (§0 Q3, Q4, Q10)

```sql
-- Muscle groups. Re-runnable: labels and order can be corrected later; keys never change.
insert into public.muscle_groups (key, label, sort_order) values
  ('chest', 'Chest', 10), ('back', 'Back', 20), ('shoulders', 'Shoulders', 30),
  ('biceps', 'Biceps', 40), ('triceps', 'Triceps', 50), ('forearms', 'Forearms', 60),
  ('core', 'Core', 70), ('legs', 'Legs', 80), ('glutes', 'Glutes', 90),
  ('calves', 'Calves', 100), ('full_body', 'Full body', 110)
on conflict (key) do update
  set label = excluded.label, sort_order = excluded.sort_order;

-- Global default exercises. Re-runnable: name and muscle group can be corrected later,
-- kind never changes (existing sets depend on it), allows_added_weight can only be switched on.
insert into public.exercises (user_id, slug, name, kind, muscle_group, allows_added_weight)
select null, v.slug, v.name, v.kind, v.muscle_group, v.allows_added_weight
from (values
  -- chest
  ('bench-press',                'Bench press',                'weighted',   'chest',     false),
  ('incline-bench-press',        'Incline bench press',        'weighted',   'chest',     false),
  ('dumbbell-bench-press',       'Dumbbell bench press',       'weighted',   'chest',     false),
  ('incline-dumbbell-press',     'Incline dumbbell press',     'weighted',   'chest',     false),
  ('machine-chest-press',        'Machine chest press',        'weighted',   'chest',     false),
  ('chest-fly',                  'Chest fly',                  'weighted',   'chest',     false),
  ('push-up',                    'Push-up',                    'bodyweight', 'chest',     true),
  ('dip',                        'Dip',                        'bodyweight', 'chest',     true),
  -- back
  ('deadlift',                   'Deadlift',                   'weighted',   'back',      false),
  ('barbell-row',                'Barbell row',                'weighted',   'back',      false),
  ('dumbbell-row',               'Dumbbell row',               'weighted',   'back',      false),
  ('lat-pulldown',               'Lat pulldown',               'weighted',   'back',      false),
  ('seated-cable-row',           'Seated cable row',           'weighted',   'back',      false),
  ('pull-up',                    'Pull-up',                    'bodyweight', 'back',      true),
  ('chin-up',                    'Chin-up',                    'bodyweight', 'back',      true),
  ('inverted-row',               'Inverted row',               'bodyweight', 'back',      false),
  -- shoulders
  ('overhead-press',             'Overhead press',             'weighted',   'shoulders', false),
  ('dumbbell-shoulder-press',    'Dumbbell shoulder press',    'weighted',   'shoulders', false),
  ('lateral-raise',              'Lateral raise',              'weighted',   'shoulders', false),
  ('face-pull',                  'Face pull',                  'weighted',   'shoulders', false),
  ('rear-delt-fly',              'Rear delt fly',              'weighted',   'shoulders', false),
  -- biceps
  ('barbell-curl',               'Barbell curl',               'weighted',   'biceps',    false),
  ('dumbbell-curl',              'Dumbbell curl',              'weighted',   'biceps',    false),
  ('hammer-curl',                'Hammer curl',                'weighted',   'biceps',    false),
  -- triceps
  ('triceps-pushdown',           'Triceps pushdown',           'weighted',   'triceps',   false),
  ('overhead-triceps-extension', 'Overhead triceps extension', 'weighted',   'triceps',   false),
  ('skull-crusher',              'Skull crusher',              'weighted',   'triceps',   false),
  -- forearms
  ('wrist-curl',                 'Wrist curl',                 'weighted',   'forearms',  false),
  ('dead-hang',                  'Dead hang',                  'timed',      'forearms',  false),
  -- core
  ('plank',                      'Plank',                      'timed',      'core',      false),
  ('side-plank',                 'Side plank',                 'timed',      'core',      false),
  ('hanging-leg-raise',          'Hanging leg raise',          'bodyweight', 'core',      false),
  ('crunch',                     'Crunch',                     'bodyweight', 'core',      false),
  ('cable-crunch',               'Cable crunch',               'weighted',   'core',      false),
  ('ab-wheel-rollout',           'Ab wheel rollout',           'bodyweight', 'core',      false),
  -- legs
  ('squat',                      'Squat',                      'weighted',   'legs',      false),
  ('front-squat',                'Front squat',                'weighted',   'legs',      false),
  ('leg-press',                  'Leg press',                  'weighted',   'legs',      false),
  ('romanian-deadlift',          'Romanian deadlift',          'weighted',   'legs',      false),
  ('lunge',                      'Lunge',                      'weighted',   'legs',      false),
  ('bulgarian-split-squat',      'Bulgarian split squat',      'weighted',   'legs',      false),
  ('leg-extension',              'Leg extension',              'weighted',   'legs',      false),
  ('leg-curl',                   'Leg curl',                   'weighted',   'legs',      false),
  ('wall-sit',                   'Wall sit',                   'timed',      'legs',      false),
  -- glutes
  ('hip-thrust',                 'Hip thrust',                 'weighted',   'glutes',    false),
  ('glute-bridge',               'Glute bridge',               'bodyweight', 'glutes',    false),
  -- calves
  ('standing-calf-raise',        'Standing calf raise',        'weighted',   'calves',    false),
  ('seated-calf-raise',          'Seated calf raise',          'weighted',   'calves',    false),
  -- full body
  ('kettlebell-swing',           'Kettlebell swing',           'weighted',   'full_body', false),
  ('burpee',                     'Burpee',                     'bodyweight', 'full_body', false)
) as v (slug, name, kind, muscle_group, allows_added_weight)
on conflict (slug) do update
  set name = excluded.name,
      muscle_group = excluded.muscle_group,
      allows_added_weight = public.exercises.allows_added_weight or excluded.allows_added_weight;
```

Counts: chest 8, back 8, shoulders 5, biceps 3, triceps 3, forearms 2, core 6, legs 9, glutes 2, calves 2, full body 2 = **50** (by kind: 36 weighted, 10 bodyweight, 4 timed; `allows_added_weight`: push-up, dip, pull-up, chin-up).

**Extending later (§0 Q3, Q4):** a new migration file with an `insert … on conflict (slug) do nothing` (exercises) or `on conflict (key) do nothing` (muscle groups). No `alter table`, no client release needed: the client reads both lists from the database (§9.1).

### 7.4 RPCs

```sql
-- Saves a finished workout with all its sets in one transaction (the function call is one
-- statement, so any exception rolls everything back). Idempotent on the client-supplied id.
-- security definer: it is the only write path for workouts and sets (no insert grants), because
-- it is the one place that checks the week lock for the whole workout. Every row gets the
-- caller's id explicitly; the set trigger checks exercise ownership explicitly.
create or replace function public.save_workout(p_workout jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_id uuid := (p_workout ->> 'id')::uuid;
  v_date date := (p_workout ->> 'workout_date')::date;
  v_tz text := p_workout ->> 'time_zone';
  v_started timestamptz := (p_workout ->> 'started_at')::timestamptz;
  v_finished timestamptz := (p_workout ->> 'finished_at')::timestamptz;
  -- Body weight snapshot from the summary (null = not set); range checked by the column
  v_body_weight numeric := (p_workout ->> 'body_weight_kg')::numeric;
  v_week_start date;
  v_local_now timestamp;
  v_first timestamptz;
  v_last timestamptz;
  v_exercise jsonb;
  v_set jsonb;
  v_position int := 0;
  v_number int;
  v_total int := 0;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;
  if v_id is null or v_date is null or v_tz is null then
    raise exception 'invalid_workout';
  end if;

  -- A retry after a lost response: already saved by this user, so it is done (even after the lock)
  if exists (select 1 from public.workouts where id = v_id and user_id = v_uid) then
    return v_id;
  end if;

  if not exists (select 1 from pg_catalog.pg_timezone_names where name = v_tz) then
    raise exception 'invalid_time_zone';
  end if;

  v_week_start := v_date - (extract(isodow from v_date)::int - 1);
  v_local_now := now() at time zone v_tz;

  if v_date > v_local_now::date then
    raise exception 'date_in_future';
  end if;
  -- Week lock with an upload window: a workout whose sets were all logged inside its week
  -- (checked below) may still arrive until the end of the following Sunday (offline outbox,
  -- "save as it is"). Later it is refused for good.
  if v_local_now >= (v_week_start + 14)::timestamp then
    raise exception 'week_locked';
  end if;

  -- Optional times ("Times" setting): both or none, both on the workout's local date
  if (v_started is null) <> (v_finished is null)
     or (v_started is not null and (
          v_finished < v_started
          or (v_started at time zone v_tz)::date <> v_date
          or (v_finished at time zone v_tz)::date <> v_date)) then
    raise exception 'invalid_times';
  end if;

  insert into public.workouts
    (id, user_id, workout_date, time_zone, title, note, started_at, finished_at, body_weight_kg)
  values (
    v_id, v_uid, v_date, v_tz,
    nullif(btrim(p_workout ->> 'title'), ''),
    nullif(btrim(p_workout ->> 'note'), ''),
    v_started, v_finished,
    v_body_weight
  )
  on conflict (id) do nothing;

  if not found then
    -- Same id inserted concurrently by our own second call, or someone else's id
    if exists (select 1 from public.workouts where id = v_id and user_id = v_uid) then
      return v_id;
    end if;
    raise exception 'workout_id_conflict';
  end if;

  for v_exercise in
    select value from jsonb_array_elements(coalesce(p_workout -> 'exercises', '[]'::jsonb))
  loop
    v_number := 0;
    for v_set in
      select value from jsonb_array_elements(coalesce(v_exercise -> 'sets', '[]'::jsonb))
    loop
      v_number := v_number + 1;
      insert into public.workout_sets
        (workout_id, user_id, exercise_id, position, set_number,
         reps, weight_kg, added_weight_kg, duration_sec, logged_at)
      values (
        v_id,
        v_uid,
        (v_exercise ->> 'exercise_id')::uuid,
        v_position,
        v_number,
        (v_set ->> 'reps')::int,
        (v_set ->> 'weight_kg')::numeric,
        (v_set ->> 'added_weight_kg')::numeric,
        (v_set ->> 'duration_sec')::int,
        (v_set ->> 'logged_at')::timestamptz
      );
    end loop;
    -- Exercises without sets take no position
    if v_number > 0 then
      v_position := v_position + 1;
    end if;
    v_total := v_total + v_number;
  end loop;

  if v_total = 0 then
    raise exception 'empty_workout';
  end if;
  if v_total > 300 then
    raise exception 'too_many_sets';
  end if;

  -- The lock itself: every set was logged inside the workout's Monday–Sunday week (local time)
  select min(s.logged_at), max(s.logged_at) into v_first, v_last
  from public.workout_sets s where s.workout_id = v_id;
  if (v_first at time zone v_tz)::date < v_week_start
     or (v_last at time zone v_tz)::date >= v_week_start + 7 then
    raise exception 'set_outside_week';
  end if;
  if v_last > now() + interval '5 minutes' then
    raise exception 'logged_in_future';
  end if;

  return v_id;
end;
$$;

-- Last time's sets per exercise (the most recent workout that contains it). Null = all exercises.
create or replace function public.last_sets(p_exercise_ids uuid[] default null)
returns table (
  exercise_id uuid, set_number smallint, reps int, weight_kg numeric,
  added_weight_kg numeric, duration_sec int, workout_date date
)
language sql
stable
security invoker
set search_path = ''
as $$
  with latest as (
    select distinct on (s.exercise_id) s.exercise_id, s.workout_id, w.workout_date
    from public.workout_sets s
    join public.workouts w on w.id = s.workout_id
    where s.user_id = (select auth.uid())
      and (p_exercise_ids is null or s.exercise_id = any (p_exercise_ids))
    order by s.exercise_id, w.workout_date desc, s.logged_at desc
  )
  select s.exercise_id, s.set_number, s.reps, s.weight_kg, s.added_weight_kg,
         s.duration_sec, l.workout_date
  from latest l
  join public.workout_sets s on s.workout_id = l.workout_id and s.exercise_id = l.exercise_id
  order by s.exercise_id, s.set_number;
$$;

-- Today's list: all workouts of the most recent p_weeks weeks that have workouts, newest first.
-- Paged by whole weeks (cursor = the oldest week_start already shown), so per-week counts are complete.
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
  select
    w.id, w.workout_date, w.week_start, w.title, w.started_at, w.finished_at,
    count(distinct s.exercise_id)::int,
    count(s.id)::int,
    -- weighted: weight × reps; bodyweight: (body weight snapshot + added weight) × reps,
    -- a missing snapshot counts 0 (§0.1 P2); timed: 0 (reps is null)
    coalesce(sum(
      case
        when s.weight_kg is not null then s.weight_kg * s.reps
        when s.reps is not null
          then (coalesce(w.body_weight_kg, 0) + coalesce(s.added_weight_kg, 0)) * s.reps
        else 0
      end), 0),
    -- muscle group keys by number of sets, most first (ties: catalog order)
    (select array_agg(g.muscle_group order by g.n desc, g.sort_order)
       from (select e.muscle_group, mg.sort_order, count(*) as n
               from public.workout_sets s2
               join public.exercises e on e.id = s2.exercise_id
               join public.muscle_groups mg on mg.key = e.muscle_group
              where s2.workout_id = w.id
              group by e.muscle_group, mg.sort_order) g),
    -- exercise names in workout order
    (select array_agg(x.name order by x.position)
       from (select distinct on (s3.position) s3.position, e.name
               from public.workout_sets s3
               join public.exercises e on e.id = s3.exercise_id
              where s3.workout_id = w.id
              order by s3.position) x)
  from public.workouts w
  join weeks k on k.week_start = w.week_start
  left join public.workout_sets s on s.workout_id = w.id
  where w.user_id = (select auth.uid())
  group by w.id
  order by w.workout_date desc, w.created_at desc;
$$;
```

`volume_kg`: weighted sets count `weight_kg × reps`, bodyweight sets count `(workouts.body_weight_kg + added_weight_kg) × reps` with null treated as 0, timed sets 0. The trigger guarantees that a set with `weight_kg` is weighted and a set with `reps` but no `weight_kg` is bodyweight, so the `case` needs no join to `exercises`. `w.body_weight_kg` may appear inside the aggregate because the query groups by `w.id` (primary key). Volume is computed at read time from the stored snapshot, never stored; that keeps old workouts stable when the profile value changes and would let a later per-exercise factor (§9.4) apply consistently.

---

## 8. RLS & privileges (deny by default)

Same pattern as spec 05 §6: revoke everything Supabase grants by default, grant back column by column, then RLS filters rows. This block goes **at the end of the migration**, after the functions and before the seed.

```sql
revoke all on public.muscle_groups from anon, authenticated;
revoke all on public.exercises     from anon, authenticated;
revoke all on public.workouts      from anon, authenticated;
revoke all on public.workout_sets  from anon, authenticated;
revoke all on public.profiles_private from anon, authenticated;

-- muscle_groups: everyone logged in reads; nobody writes through the API (migrations only)
grant select on public.muscle_groups to authenticated;

drop policy if exists "muscle groups readable" on public.muscle_groups;
create policy "muscle groups readable" on public.muscle_groups
  for select to authenticated using (true);

-- exercises: read global + own; create and edit own (name, muscle group, archive). user_id and
-- slug are not insertable, so nobody can create a global exercise through the API. kind and
-- allows_added_weight are fixed after creation. No delete.
grant select on public.exercises to authenticated;
grant insert (name, kind, muscle_group, allows_added_weight) on public.exercises to authenticated;
grant update (name, muscle_group, archived_at) on public.exercises to authenticated;

drop policy if exists "exercises readable: global or own" on public.exercises;
create policy "exercises readable: global or own" on public.exercises
  for select to authenticated
  using (user_id is null or user_id = (select auth.uid()));

drop policy if exists "own exercises insertable" on public.exercises;
create policy "own exercises insertable" on public.exercises
  for insert to authenticated
  with check (user_id = (select auth.uid()));

drop policy if exists "own exercises updatable" on public.exercises;
create policy "own exercises updatable" on public.exercises
  for update to authenticated
  using (user_id = (select auth.uid()))          -- global rows (user_id null) never match
  with check (user_id = (select auth.uid()));

-- workouts: own rows only. Read and delete (delete is always allowed, also in closed weeks,
-- §0 Q2/Q8). No insert or update grant: saving goes through save_workout (week lock, §7.4).
grant select, delete on public.workouts to authenticated;

drop policy if exists "own workouts readable" on public.workouts;
create policy "own workouts readable" on public.workouts
  for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists "own workouts deletable" on public.workouts;
create policy "own workouts deletable" on public.workouts
  for delete to authenticated using (user_id = (select auth.uid()));

-- workout_sets: own rows only, read only. Written by save_workout, deleted by the workout's cascade.
grant select on public.workout_sets to authenticated;

drop policy if exists "own sets readable" on public.workout_sets;
create policy "own sets readable" on public.workout_sets
  for select to authenticated using (user_id = (select auth.uid()));

-- profiles_private: the owner only (read, create, change). Clearing = setting null, so no delete.
-- user_id is not insertable or updatable: the default auth.uid() always fills it.
-- No admin exception: the admin cannot read anyone's body weight. Phase 6 crew functions must
-- never select from this table or expose workouts.body_weight_kg.
grant select on public.profiles_private to authenticated;
grant insert (body_weight_kg) on public.profiles_private to authenticated;
grant update (body_weight_kg) on public.profiles_private to authenticated;

drop policy if exists "own private profile readable" on public.profiles_private;
create policy "own private profile readable" on public.profiles_private
  for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists "own private profile insertable" on public.profiles_private;
create policy "own private profile insertable" on public.profiles_private
  for insert to authenticated with check (user_id = (select auth.uid()));

drop policy if exists "own private profile updatable" on public.profiles_private;
create policy "own private profile updatable" on public.profiles_private
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- Functions. Supabase grants EXECUTE on new public functions to anon by default: close them.
revoke all on function public.save_workout(jsonb) from public, anon;
grant execute on function public.save_workout(jsonb) to authenticated;
revoke all on function public.last_sets(uuid[]) from public, anon;
grant execute on function public.last_sets(uuid[]) to authenticated;
revoke all on function public.workout_summaries(date, int) from public, anon;
grant execute on function public.workout_summaries(date, int) to authenticated;
revoke all on function public.workout_set_matches_kind() from public, anon, authenticated;
```

### 8.1 Matrix

| Who → what | `muscle_groups` | `exercises` | `workouts` | `workout_sets` | `profiles_private` | RPCs |
|---|---|---|---|---|---|---|
| `anon` | nothing | nothing | nothing | nothing | nothing | none |
| `authenticated` (any member, incl. admin) | read all | read global + own; insert own (`name`, `kind`, `muscle_group`, `allows_added_weight`); update own `name`, `muscle_group`, `archived_at` | read / delete **own** (incl. its `body_weight_kg` snapshot); create **only via `save_workout`** | read **own** | read / insert / update **own** row (`body_weight_kg` only) | `save_workout` (own rows, week lock), `last_sets`, `workout_summaries` (own rows only) |
| Anyone via API | **cannot** write | **cannot** create a global exercise, change any global exercise, change `kind`, `allows_added_weight`, `user_id` or `slug`, delete exercises, or see someone else's custom exercises | **cannot** insert or update directly, read or delete others' workouts, set `user_id`, or save into a closed week (beyond the upload window) | **cannot** insert, update or delete directly, read others' sets, use someone else's custom exercise | **cannot** read or change someone else's body weight, set `user_id`, or delete rows | – |
| Admin | **no** extra rights here: the admin's workouts and body weight are as private as everyone's | | | | | |
| SQL Editor (`postgres`) | everything (seed, future catalog changes) | everything | everything | everything | everything | – |

**Body weight privacy (§0.1 P2):** the body weight exists in two places, both owner-only: `profiles_private.body_weight_kg` (current value) and `workouts.body_weight_kg` (snapshot). `profiles` stays unchanged, so nothing new becomes crew-readable. **Phase 6 note:** a crew volume number that includes body weight lets others estimate it (a workout of only push-ups: volume ÷ reps ≈ body weight). Phase 6 must decide; the simplest safe option is that crew aggregates count only lifted weight (`weight_kg` and `added_weight_kg`), never the snapshot.

**Why `security definer` for `save_workout`:** with an invoker function, the table insert grants it needs would also allow direct REST inserts that skip the week check (for example adding sets to an old workout). With no insert grants at all, the RPC is the single gate. The price is that RLS no longer filters inside it, so the function sets `user_id` from `auth.uid()` itself, and the trigger checks that the exercise is global or the caller's own (a guessed UUID of another member's custom exercise raises `exercise_not_found`). The composite FK on `workout_sets` stays as a second layer.

**Honest limit:** the week check trusts the client's `logged_at` values (no server clock exists while offline). A member who tampers with their own payload could backdate a workout into last week during the upload window. This only affects their own data; phase 6 (crew) should keep it in mind for fairness and may add a server-side `created_at` rule then.

**Crew (phase 6):** other members' workouts stay invisible through these policies. Phase 6 reads aggregates through its own `security definer` function (PLAN §9.1).

---

## 9. Client integration

### 9.1 Calls

| Action | Call |
|---|---|
| Catalog | `from('exercises').select('id, user_id, name, kind, muscle_group, allows_added_weight').is('archived_at', null).order('name')` + `from('muscle_groups').select('key, label, sort_order').order('sort_order')` → cache `mova.exercises` (§10.5). No hard-coded group list in the client |
| Last values (all) | `rpc('last_sets')` (no argument) → group by exercise → cache `mova.lastSets` |
| Last values (some) | `rpc('last_sets', { p_exercise_ids })` (after adding exercises mid-workout, if online) |
| Last workout (repeat) | `from('workouts').select('id, workout_date, title, workout_sets(position, set_number, exercise_id)').order('workout_date', { ascending: false }).order('created_at', { ascending: false }).limit(1).maybeSingle()` |
| Create custom exercise | `from('exercises').insert({ name, kind, muscle_group, allows_added_weight }).select('id, user_id, name, kind, muscle_group, allows_added_weight').single()`. `23505` → duplicate name message |
| Save | `rpc('save_workout', { p_workout })` → uuid (§10.3) |
| Today list | `rpc('workout_summaries', { p_before_week, p_weeks: 4 })` |
| Body weight (read) | `from('profiles_private').select('body_weight_kg').maybeSingle()` → null row = not set → cache `mova.bodyWeight`. When: Profile sheet opens, Start sheet opens (with the catalog refresh, §9.2) |
| Body weight (save) | `from('profiles_private').upsert({ body_weight_kg }, { onConflict: 'user_id' }).select('body_weight_kg').single()` (`user_id` comes from the column default `auth.uid()`; `null` clears). Success → update `mova.bodyWeight` |
| Workout detail | `from('workouts').select('id, workout_date, week_start, title, started_at, finished_at, note, body_weight_kg, workout_sets(position, set_number, reps, weight_kg, added_weight_kg, duration_sec, exercise:exercises(id, name, kind, muscle_group))').eq('id', id).maybeSingle()`, sets sorted by position, set_number on the client |
| Delete workout | `from('workouts').delete().eq('id', id).select('id')`. 0 rows → already gone → treat as success |

**Auto title (§0 Q14):** used when `title` is null. `muscle_groups[0..1]` mapped to their labels (from the cached lookup) and joined with " & " ("Chest & triceps", one group → "Legs", "Full body"); the second label is lower-cased after the first. No groups (only "Other" exercises) → first two `exercise_names` joined with ", ", plus " +N" when more. An unknown key (a group added after the cache was written) falls back to the key with "_" → " ".

**Types:** extend the hand-written `src/lib/database.types.ts` in the `supabase gen types` format for the five tables and three RPCs (decision 2026-12-17). `week_start` is a generated column (not insertable).

### 9.2 Starting a workout
1. On START, build the draft (§10.1) from the selected exercises in order. For each: name, kind, muscle group and `allowsAddedWeight` snapshot from the catalog; `last` = its cached last sets (may be empty); `targetSets` per §9.3 (if the selection came from REPEAT LAST: the last workout's set count per exercise); `restSec` from `mova.restSec` or 90 (only used with times on). `source` = `{ kind: 'repeat', workoutId }` when REPEAT LAST filled the selection and it was not changed, else `{ kind: 'new' }`.
2. Write the draft, then navigate (§3.2). `startedAt` = now. `workoutDate` and `timeZone` stay null until the first set (§10.6).
3. If the catalog / last-values cache is older than the current app session, refresh it in the background when the Start sheet opens; the sheet renders from cache first.
4. Adding exercises mid-workout uses the same cache; if online, it also refreshes `last` for the new ones.

### 9.3 Suggested values and "last time" (§0 Q18)
For exercise E with logged sets `S` (this workout), last time's sets `L` (ordered by set number) and next set number `n = S.length + 1`. A "value" is the full set of inputs of the kind (weight + reps, reps + added weight, or duration):

| Priority | Suggestion for set n |
|---|---|
| 1 | `pending` values the user already set for set n (kept in the draft, so a reload or swipe away and back keeps them) |
| 2 | `S` empty → `L[0]` if it exists |
| 3 | `S` not empty and `L[n−1]` exists and `S[last]` equals `L[n−2]` → `L[n−1]` (you are following last time's progression, e.g. a pyramid) |
| 4 | `S` not empty → `S[last]` (your current working values) |
| 5 | Defaults: `weighted` 20 kg × 8, `bodyweight` 10 reps (+ 0 kg), `timed` 30 s |

"LAST TIME" shows `L[n−1]`, else `L[last]`, else "FIRST TIME" (with added weight: "LAST TIME +10 × 8"). `targetSets` = `L.length` if > 0, else 3; logging beyond the target raises the target to match. After logging, `pending` for that exercise is cleared.

### 9.4 Summary numbers
- **Duration (times on only):** `finished_at − started_at` when both exist (§10.6), shown in whole minutes (≥ 60: h:mm).
- **Volume:** Σ `weight_kg × reps` over weighted sets + Σ `(bodyWeight + addedWeightKg) × reps` over bodyweight sets (§0.1 P2), null counted as 0, timed sets 0; rounded to whole kg for display. Example: body weight 80, pull-ups +10 kg × 8 and push-ups 20 reps → 90 × 8 + 80 × 20 = 2320 kg. Which `bodyWeight`:
  - **during the workout** (overview header) and **on the summary:** the current setting (`mova.bodyWeight`, §10.5);
  - **saved workouts** (Today cards, detail sheet, outbox card meta): the workout's snapshot `body_weight_kg` (server: `workout_summaries`; client: the payload). A later change in the Profile never changes them.
  - **One formula in one place:** `summary.ts` exports `setVolume(set, bodyWeightKg)` used by overview, summary, outbox meta and detail sheet; it must match the SQL `case` in `workout_summaries` (§7.4).
- **Body weight factor (decided for v1: none).** Every bodyweight exercise counts the full body weight (factor 1.0). Real loads differ (a push-up moves roughly two thirds of body weight, a crunch much less), so crunches, burpees and similar inflate volume. Accepted for v1 because it is simple, predictable and consistent from week to week, which is what a personal volume number needs. **Later option** (phase 5 or later, not now): a nullable `exercises.body_weight_factor numeric(3,2)` (default 1.0) with a non-breaking migration and a factor in `setVolume` / the SQL `case`; because volume is computed at read time, old workouts would follow the new factors consistently. Thousands get a thin space (U+2009) from 10 000 ("12 450"); below that no separator ("4250"). Decimal separator "." (decision 2026-12-16).
- **Sets / exercises:** counts of logged sets / exercises with ≥ 1 set.
- **vs last time** (per exercise, compared with `L`): the **top set** this time vs last time. Weighted: heavier weight wins, ties by reps → "+2.5 KG" or "+2 REPS" or "SAME" or a decrease shown neutrally ("−2.5 KG", `--text-mid`). Bodyweight: higher added weight wins, ties by reps (without added weight: max reps). **Body weight is deliberately not part of this comparison:** gaining 2 kg of body weight must not show as "+2 KG" on pull-ups; "vs last time" compares what you did (added weight, reps), volume reflects what you moved. Timed: max duration. No `L` → "FIRST TIME". This is a comparison, not a PR (§4.6.1).

---

## 10. Saving strategy

### 10.1 Local draft (`localStorage['mova.workoutDraft']`)

```ts
interface WorkoutDraft {
  v: 1                       // schema version; anything else is not loaded (moved to mova.workoutDraft.broken)
  id: string                 // crypto.randomUUID(); becomes workouts.id (idempotent save)
  userId: string             // the owner; other users never see or load it
  startedAt: string          // ISO, START tap; only used for the workout clock and duration (times on)
  workoutDate: string | null // 'YYYY-MM-DD', local date of the first logged set; null while there are no sets
  timeZone: string | null    // IANA name at the first logged set (Intl.DateTimeFormat().resolvedOptions().timeZone)
  source: { kind: 'new' } | { kind: 'repeat'; workoutId: string } // phase 5 adds { kind: 'routine'; routineId }
  updatedAt: string          // ISO, every write
  current: number            // index of the visible exercise
  rest: { endsAt: string; totalSec: number } | null  // always null with times off
  title: string              // '' = auto title
  note: string
  bodyWeightKg: number | null // snapshot written when the summary mounts (§10.6); null while logging and when not set
  exercises: DraftExercise[]
}

interface SetValues {
  reps: number | null
  weightKg: number | null
  addedWeightKg: number | null   // bodyweight with allowsAddedWeight only; 0 is stored as null
  durationSec: number | null
}

interface DraftExercise {
  exerciseId: string
  name: string               // snapshot, so the screen works offline
  kind: 'weighted' | 'bodyweight' | 'timed'
  muscleGroup: string | null
  allowsAddedWeight: boolean
  targetSets: number
  restSec: number
  last: SetValues[]
  lastDate: string | null    // date of "last time"
  pending: SetValues | null
  sets: (SetValues & { loggedAt: string })[]
}
```

- **Written synchronously on every change** (log, edit, delete, reorder, add, remove, switch exercise, rest start/adjust, stepper release, title, note). It is a few KB; no debounce, so a crash right after a log loses nothing. Number drag writes on release; auto-repeat writes on release.
- **Read synchronously** on `/workout`, `/workout/summary` and Today mount. Missing, wrong `userId` → no draft. Parse error or wrong `v` → move the raw string to `mova.workoutDraft.broken` (never silently delete user data), `console.error`, no draft.
- **Two tabs:** listen to the `storage` event and replace the in-memory draft with the new value (last write wins). Rare; acceptable.
- **Quota error on write:** keep going in memory and show a `body-s` line on the focus screen: "Can't save progress on this phone. Don't reload." (Practically never with a few KB.)
- One draft per device. Starting is only possible when there is none (`/today/start` redirects to `/workout`).

### 10.2 Outbox (`localStorage['mova.workoutOutbox']`)
An array of finished workouts waiting for the server:

```ts
interface OutboxItem {
  userId: string
  payload: SaveWorkoutPayload   // exactly the JSON for save_workout (below)
  title: string                 // own or auto title, for the "NOT UPLOADED" card
  meta: string                  // "3 sets · 1 200 kg", no date: the date is composed at render, so "Today" never goes stale
  weekStart: string             // 'YYYY-MM-DD', to sort the card into its week section
  status: 'pending' | 'rejected'
  error?: string                // server error code when rejected
}
```

Payload for `save_workout`:
```json
{
  "id": "<draft id>",
  "workout_date": "2026-12-17",
  "time_zone": "Europe/Berlin",
  "title": null,
  "note": "Felt strong",
  "started_at": null,
  "finished_at": null,
  "body_weight_kg": 78.5,
  "exercises": [
    { "exercise_id": "<uuid>", "sets": [
      { "reps": 8, "weight_kg": 80, "added_weight_kg": null, "duration_sec": null, "logged_at": "2026-12-17T17:10:12.000Z" }
    ] }
  ]
}
```
Exercises without sets are dropped on the client (the RPC also skips them). Weights are sent rounded to 0.25. `title` is the trimmed draft title or `null`. `started_at` / `finished_at` and `body_weight_kg` follow §10.6 (`body_weight_kg` is `null` when no body weight is set). The outbox `meta` volume is computed with this snapshot.

### 10.3 SAVE (atomic, idempotent)
1. **SAVE WORKOUT** (button `loading`, disabled against double taps): build the payload from the draft (§10.6, title and note trimmed), **append it to the outbox, then delete the draft** (in this order: a crash in between leaves both, and the duplicate is harmless because the id is the same).
2. Flush the outbox item: `rpc('save_workout', { p_workout: payload })`.
3. Results:

| Result | Outbox | Summary shows |
|---|---|---|
| uuid returned (also when it was saved before: idempotent) | item removed; `mova.recentWorkouts`, `mova.lastSets` and `mova.lastWorkout` updated from the payload (no refetch needed for "last time") | F20: **SAVED** → Today |
| Network error, timeout (15 s), 5xx, project paused, `401`/JWT error | item stays `pending` | "Saved on this phone. It uploads when you're back online." (`body-m`) + **DONE** (`primary l`) → Today |
| Server rejected (Postgres error `P0001` with a code from §7.4, `23xxx` constraint / FK errors, `42501` permission) | item becomes `rejected` with `error` | "Couldn't save this workout (`<code>`). It stays on this phone." + **TRY AGAIN** (`primary l`) + **DISCARD** (`danger s`, two-tap). For `week_locked`: "Its week closed too long ago to upload it." + **DISCARD** only. `console.error` with the full error |

4. **Automatic flush** of `pending` items: after sign-in / app start once the auth state is `signedIn`, on the window `online` event, on `visibilitychange` → visible, and after any successful save. One flush at a time (a module-level promise); items are sent one after the other. No timers, no exponential backoff needed for this volume. `rejected` items are only retried by the user (TRY AGAIN on Today or the summary).
5. Items of another `userId` are never sent (they stay until that user logs in again on this device).

**Why the outbox and not "retry on the summary":** at the gym the network drops exactly at the end; the user must be able to leave, start the next workout tomorrow, and still get both uploaded. The client-side id makes every retry safe. The upload window (until the end of the following Sunday, §10.6) covers normal offline phases.

### 10.4 Logout, session end, other devices (§0 Q6, Q7)
- **Manual logout** with a draft or outbox items of this user → confirmation in the Profile sheet (§4.8) → then delete the draft, this user's outbox items and the caches `mova.exercises`, `mova.lastSets`, `mova.lastWorkout`, `mova.recentWorkouts`, `mova.restSec`, `mova.bodyWeight` → normal logout (spec 05 §3.3).
- **Manual logout without local workout data:** delete the caches, no confirmation.
- **Involuntary session end** (`SIGNED_OUT` from a revoked token, deleted user): keep draft and outbox (keyed by `userId`); the same user gets them back after logging in. Caches are cleared. Another user on this device never sees them (§10.1).
- **Other device:** drafts are not synced; each device has its own draft and outbox. Two workouts at the same time on two devices are saved as two workouts.
- `mova.prefs` is never cleared (device settings).

### 10.5 What is cached for offline use

| Key | Content | Written | Cleared |
|---|---|---|---|
| `mova.exercises` | `{ userId, at, rows, groups }` catalog + muscle groups | catalog load, custom exercise created | logout |
| `mova.lastSets` | `{ userId, at, byExercise }` | `last_sets` load, successful save | logout |
| `mova.lastWorkout` | `{ userId, workoutId, title, workoutDate, exercises: [{ exerciseId, sets }] }` for REPEAT LAST | last-workout load, successful save | logout |
| `mova.recentWorkouts` | `{ userId, rows }` first page of `workout_summaries` | list load, successful save (insert into its week), delete | logout |
| `mova.restSec` | `{ userId, byExercise }` | ±15 s during rest (times on) | logout |
| `mova.bodyWeight` | `{ userId, at, kg: number \| null }` (§4.9) | body weight load, body weight save | logout (also involuntary: private data) |
| `mova.prefs` | `{ tapToLog, showTimes }` | Profile toggles | never (device setting) |
| `mova.workoutDraft`, `mova.workoutOutbox` | §10.1, §10.2 | – | §10.3, §10.4 |

Every cache read checks `userId` against the signed-in user and ignores mismatches.

### 10.6 Dates, weeks, the lock, and optional times (§0 Q8, Q18)
All week logic lives in one pure module `src/features/workouts/week.ts` (unit-testable): `weekStartOf(date)`, `isoWeek(date)`, `localDateIn(timeZone, instant)`, `isDraftClosed(draft, now)`, `canSaveClosed(draft, now)`.

**Date and week of a workout**
- On the **first logged set**, the draft gets `workoutDate` = that set's local date and `timeZone` = the device's IANA zone. Both stay fixed afterwards (travel does not move the workout). If every set is deleted again, both go back to null.
- The workout's week is Monday–Sunday containing `workoutDate`, evaluated in `timeZone`. ISO weeks give the label ("Week 51").
- A draft without sets has no week: it never closes, and a later first set dates it.

**The lock**
| Draft state | When | What the user can do |
|---|---|---|
| Open | no sets, or `localDateIn(timeZone, now) < weekStart + 7` | everything: resume on any day of the week, log, edit, reorder, finish |
| Closed | `localDateIn(timeZone, now) ≥ weekStart + 7` (after Sunday 23:59) | no resume, no logging, no edits, title and note read-only. Summary in closed mode: SAVE WORKOUT (as logged) or DISCARD (§0.1 P1) |
| Closed, too late | `localDateIn(timeZone, now) ≥ weekStart + 14` (after the following Sunday) | DISCARD only (the server would answer `week_locked`) |

- The client checks the state on Today mount, on `/workout*` mount, on `visibilitychange` → visible, and with the midnight timeout of §4.4.6.
- The server checks the same rules in `save_workout`: every `logged_at` inside the week (`set_outside_week`), no date in the future, and the upload window (`week_locked`). Retries of an already saved workout always succeed (idempotent).
- **Deleting** a saved workout is never locked.

**Optional times (setting "Times and rest timer")**
- Off at FINISH (default): `started_at` and `finished_at` are sent as `null`. Nothing time-related is stored except the technical `logged_at` per set.
- On at FINISH: `started_at` = `draft.startedAt`, `finished_at` = the moment the summary opened (FINISH). Both are sent **only if both fall on `workoutDate` in `timeZone`**; otherwise both are `null` and the summary says "Spread over several days: no duration." (a resumed workout). No other limits: a long session is a long session.
- The summary computes these when it mounts and shows the resulting numbers, so what you see is what is saved.

**Body weight snapshot (§0.1 P2)**
- When the summary mounts (normal and closed mode), it reads the current `mova.bodyWeight` and writes it to `draft.bodyWeightKg` (null when not set). The summary's volume uses that value, and the payload sends it as `body_weight_kg`. KEEP GOING and FINISH again take the then-current value; a reload on the summary re-reads it. What you see is what is saved.
- The snapshot is sent for every workout, also without bodyweight sets (harmless, owner-only, and gives a later body weight chart real data points).
- If the cache is older than this app session and the device is online, the summary refreshes it in the background once; a changed value updates the snapshot and the VOLUME tile before SAVE (no animation beyond the normal value swap).

---

## 11. Placeholders removed

| Placeholder | Action |
|---|---|
| `WORKOUTS`, `FakeWorkout` (`src/features/placeholder/data.ts`) | **Delete.** Today uses real data |
| `demoTitle()` branches for `'start'` and workout ids | **Delete** (the start and detail sheets are real) |
| Today: `Filler`, fake ring card, "WEEK 51" literal, START → `openSheet('demo', 'start')`, cards → `openSheet('demo', id)` | **Replace** per §4.1 (§0 Q15 removes the ring) |
| `MUSCLE_CHIPS` and the chip row in `MePanel` | **Delete.** They did nothing; the real groups come from the `muscle_groups` table and appear in the picker. Phase 5's exercise list can bring a filter back |
| `DemoSheet`, `CREW`, `ME_ROWS` (Exercises, Goals), `Filler` in Crew and Me, `FILLER_TEXT` | **Stay** until phases 5 and 6 (they still serve the Me rows and the Crew panel) |
| `/dev/ui` | Gets sections for the new pieces with **local fake data only** (no Supabase): column and compact steppers with drag + tap-to-type + auto-repeat, rest row (start 20 s, ±15, skip), set chips, the summary stats count-up for 3 and 4 tiles (replay button), the `Switch`, a week-lock simulator (pick "now" and a draft date, shows open / closed / too late) |

---

## 12. Accessibility

- **Focus screen:** one `<main>`; the exercise name is the `<h1>` (`tabIndex={-1}`). On an exercise switch, a polite live region announces "Exercise 2 of 5: Rows. Set 1 of 3." Focus stays where it was (a button), unless it was inside the slide that left: then it moves to the new `<h1>` (`preventScroll`).
- **Keyboard (desktop):** ← / → switch exercises (instant), ignored while focus is in an input, a spinbutton, `[data-swipe-ignore]`, or in edit mode, or with a modifier key. Enter / Space on the hold button logs (spec 01 §9.7). Esc closes a sheet or cancels edit mode / tap-to-type. Tab order: top bar → exercise area → steppers → status row (times on) → hold button → strip.
- **VoiceOver:** swipes are taken by VoiceOver, so the strip buttons are the way between exercises. Spinbuttons have `aria-valuetext` ("82.5 kilograms", "45 seconds", "plus 10 kilograms"); the − / + buttons say "Decrease weight by 2.5 kilograms" / "Decrease extra weight by 2.5 kilograms". The hold button announces "Set 2 logged." (times on: "Set 2 logged. Rest 90 seconds."). Rest end announces "Rest over".
- **Timers (times on):** the workout clock has `role="timer"` and is not live (it would talk every second); its accessible name updates per minute. The rest row has `aria-live="off"` for the digits; start and end are announced through the live region.
- **Week lock:** the switch to closed mode is announced assertively (§4.4.6); the closed-week card and the closed summary say in text what happened and what is possible.
- **Chips:** `aria-label="Set 1, 80 kilograms, 8 reps. Edit."` / "Set 1, 8 reps, plus 10 kilograms. Edit."
- **Picker:** rows are toggle buttons (`aria-pressed`) with the order in the name ("Bench press, selected, 1st"); the filter chips use `aria-pressed`; the result count is announced politely after typing ("12 exercises"); REPEAT LAST is a plain button with the name "Repeat last workout: Chest and triceps, Tuesday".
- **Switches:** `role="switch"`, `aria-checked`, the visible label is the accessible name, the hint is `aria-describedby`.
- **Body weight field (§4.9):** a real `<label>` ("Body weight · kg"; the visible label stays the accessible name, no overriding `aria-label`), the hint and the privacy note via `aria-describedby`, errors via the existing `TextField` error wiring (`aria-invalid`, `aria-describedby`); the save result is announced in a polite live region.
- **Overview:** in edit mode each row's ↑ / ↓ / remove buttons have explicit labels; after a move, focus stays on the moved row's button and a live region says "Bench press moved to position 2".
- **Summary:** the headline is the `<h1>`; count-up numbers have their final value as accessible text from the start (`aria-label`), so VoiceOver never reads intermediate values. The title field's label is "Title (optional)", its placeholder is not the only hint (the auto title is also in `aria-describedby`: "Leave empty to use Chest & triceps").
- **Today:** week section headers are `<h2>` (`label` style), so VoiceOver's heading rotor jumps by week.
- **Contrast:** `--text-low` only for meta text on `--bg` / `--surface-1` (spec 01 §3.4); the "per dumbbell" hint and chip meta follow that.
- **Targets:** all ≥ 48 px; − / + and the hold button 56 / 112 px (compact stepper buttons 48 px); strip buttons 48 × 56.
- **Reduced motion:** every row of §6 has its fallback; `useReducedMotion()` is read live.

---

## 13. Edge cases

| Case | Behaviour |
|---|---|
| Reload on `/workout`, `/workout/overview`, `/workout/summary` | Draft restored synchronously; same exercise, values, chips, rest (times on, from `endsAt`); summary recomputes |
| `/workout` without a draft (old history entry, shared link) | Redirect `/today` (replace) |
| App killed during a hold | Nothing logged (the set is written at completion only) |
| Times on: rest running while the phone is locked / app in background | Continues by timestamp; no notification; on return the correct remaining time or the "GO" state |
| Times toggled off during a rest / on mid-workout | Rest ends silently / clock appears (if started today); no rest until the next set |
| Logging during rest (times on) | Allowed; ends the rest and starts a new one |
| Tap to log on, sweaty palm | Spec 01 §9.5 rules (movement > 10 px cancels); the setting is the user's choice |
| Swipe that starts on − / + | Axis lock decides; a committed swipe swallows the click (§5.2) |
| Number drag past min / max | Value stops at the bound |
| Typed "82,5" (German keyboard) / "82.3" / "abc" | 82.5 / rounded to 82.25 / old value kept |
| Added weight 0 | Stored as null; chip shows "12 reps"; volume = body weight × reps (0 without a body weight) |
| No body weight set | Exactly the old behaviour: bodyweight sets count only added weight; the summary shows the hint (§4.6); `body_weight_kg` is saved as null |
| Body weight changed during a workout | The overview header and the summary use the new value; the workout saves the value shown on the summary |
| Body weight changed after saving | Saved workouts keep their snapshot; Today cards and the detail sheet do not change |
| Body weight changed while a workout waits in the outbox | The payload already carries the summary's snapshot; the upload does not re-read the setting |
| Closed draft reviewed days later (§2.6) | The summary takes the body weight current at review time (the only value known); accepted, the difference is tiny |
| Body weight changed on another device | This device uses its cache until the next refresh (Profile sheet, Start sheet, summary when online, §10.6) |
| Body weight typed "78,5" / "78.46" / "25" / "abc" / empty | 78.5 / 78.5 / error "between 30 and 300 kg" / same error / clears the value |
| Saving body weight offline | Error "Couldn't save. Check your connection."; the typed value stays; the old value stays in use |
| Tampered payload with `body_weight_kg` 500 | Column check fails (`23514`) → the save rolls back and the outbox item is `rejected` (only possible with a modified client) |
| Workout with only weighted / timed sets | The snapshot is saved but has no effect on volume |
| Another member or the admin tries to read a body weight | 0 rows (`profiles_private` RLS) / no column (`profiles` unchanged); workouts of others are invisible anyway |
| Crunches / burpees with a body weight | Count full body weight (factor 1.0, §9.4); accepted for v1 |
| Added weight on an exercise without `allows_added_weight` (tampered client) | Trigger raises `set_does_not_match_kind`; the whole save rolls back |
| Edit mode open and the user taps ⌄ | Edit mode is cancelled (nothing saved), then leave |
| Remove the current exercise | Show the next one (or the previous if it was last); removing the last remaining exercise shows the empty state |
| Exercise added twice | Impossible: the picker disables exercises already in the workout; the DB unique `(workout_id, exercise_id, set_number)` is the second line |
| More than 50 exercises or 50 sets per exercise | UI: ADD disabled at 30 exercises ("30 exercises max"); the hold button is disabled after set 50 of an exercise ("50 sets max"). DB limits (§7.2) are the backstop |
| Finish with 0 sets | Summary offers only DISCARD / KEEP GOING (§4.6) |
| Workout started Monday, resumed Wednesday | Allowed (same week); date stays Monday; times on: no duration ("Spread over several days") |
| START tapped Sunday 23:55, first set Monday 00:05 | The workout belongs to the new week (the first set dates it); nothing closes |
| Sets on Sunday, phone off until Tuesday | Today shows the closed-week card; REVIEW AND SAVE → closed summary → SAVE works (upload window) |
| Week ends while the hold is being pressed | The completion handler checks the lock first: no set is logged, the screen switches to the closed summary (§4.4.6) |
| Week ends while on the summary (normal mode) | The summary switches to closed mode in place (title/note become read-only with their current values; KEEP GOING hides); SAVE still works |
| Offline save on Sunday evening, upload on Tuesday | Accepted: all `logged_at` are inside the week and the upload window is open |
| Outbox item still not uploaded after the following Sunday | Server answers `week_locked` → rejected card with DISCARD only |
| Travel across time zones during the week | The draft keeps its `timeZone` from the first set; the lock follows that zone. A workout started abroad closes at that zone's Sunday midnight |
| Device clock wrong by minutes | Accepted; the RPC rejects only `logged_at` more than 5 min in the future |
| Device clock wrong by days | The lock may close or keep open a week wrongly on this device; the server's `date_in_future` / `week_locked` / `set_outside_week` checks catch the extreme cases (rejected card) |
| SAVE tapped twice | Button is `loading`/disabled; even a duplicate request is idempotent |
| Response lost after the server committed | Item stays `pending`; the next flush returns the same id → removed. No duplicate |
| Two tabs flushing the same outbox | Idempotent by id; the second call returns the existing id |
| Session expired while offline, then back online | supabase-js refreshes the token; the flush then succeeds. If the session really ended → login; draft/outbox survive for the same user (§10.4) |
| Supabase project paused (free plan) | Like offline: the item waits in the outbox (mind the upload window); restore the project (spec 05 §16.9) |
| Custom exercise archived later (phase 5) while used in a draft | Saving still works (archived exercises stay readable and referable) |
| Custom exercise creation offline | "Can't create exercises offline. Pick an existing one." |
| Catalog cache missing and offline at START | Start sheet shows the offline message; RESUME of an existing draft always works offline |
| Another member's custom exercise id sent by a tampered client | Trigger rejects (`exercise_not_found`) |
| Direct REST insert into `workouts` / `workout_sets` | `permission denied` (no insert grant) |
| A new muscle group added by a later migration | Appears after the next catalog refresh; an old cache shows the key as a fallback label (§9.1) |
| Weight 0 kg on a weighted exercise (empty machine) | Allowed (DB range 0–999.75) |
| Very long custom name (40 chars, no spaces) | `display-m` + `overflow-wrap: anywhere`, max 2 lines, then ellipsis via `line-clamp: 2` |
| Custom title of only spaces | Trimmed to empty → auto title |
| Name or title with emoji or non-Latin characters | Bebas falls back to the system font (accepted, spec 05 §9.5) |
| User deleted in the dashboard | Cascades delete profile → workouts → sets, and custom exercises (`exercise_id` FK is deferred to commit, §7.2) |
| Staging and production share the database | Test workouts are real; delete them in the app (detail sheet) or via SQL (§16.5) |
| Landscape rotation mid-swipe | Like the pager (spec 02 §4.7): kill the tween, snap to the current exercise |
| `prefers-reduced-motion` toggled mid-workout | Read live; the next animation uses the new mode |
| localStorage blocked (very rare) | The workout works in memory with the warning line (§10.1); SAVE still works online |

---

## 14. Files for the coder

| File | Change |
|---|---|
| `supabase/migrations/20261217000400_focus_flow.sql` | New: §7.2 + §7.4 + §8 block + §7.3 seed (in this order; the seed is last. The SQL Editor runs the script as one transaction, so an error anywhere rolls everything back; the file is idempotent, so fix and run again) |
| `supabase/snippets/rls_smoke_test.sql` | Append Appendix A |
| `src/lib/database.types.ts` | Five tables (incl. `profiles_private` and `workouts.body_weight_kg`) + three RPCs (§9.1) |
| `src/lib/motion.ts` | `sequence.focus` (§6) |
| `src/animations/gesture.ts` | `NUMBER_DRAG_STEP_PX`, `STRIP_COMMIT_PX`, `AUTO_REPEAT_DELAY_MS`, `AUTO_REPEAT_INTERVAL_MS`, `TAP_MAX_MS` |
| `src/animations/useHorizontalSwipe.ts` | New: the axis-lock / commit / settle logic shared by `Pager.tsx` and the exercise track (refactor, no behaviour change for the pager) |
| `src/animations/useSheetDrag.ts` | Respect `[data-sheet-drag-ignore]` (no sheet drag from inside it) |
| `src/animations/focusMotion.ts` | F1, F10, F11, F16, F18, F20, F21 helpers |
| `src/components/Stepper.tsx`, `RollingNumber.tsx` | `layout` (incl. `compact`), `draggable`, `editable`, `autoRepeat`, `format` (§4.4.3) |
| `src/components/RestTimer.tsx`, `SetChip.tsx`, `Switch.tsx` | New |
| `src/app/sheets.ts` | Ids `'start'` and `'workout'` (§3.1) |
| `src/app/useRouteSheets.ts` (+ `SheetHost.tsx`, `AppShell.tsx`) | Extracted sheet history logic, reused by the workout route (§3.2) |
| `src/App.tsx` | Routes `/workout/*` and `/workout/summary` inside `RequireAuth`, outside the shell |
| `src/features/exercises/` | `useCatalog.ts` (exercises + muscle groups, cache §10.5), `ExercisePicker.tsx`, `StartFrom.tsx` (the START FROM row, phase 5 slot), `CreateExerciseForm.tsx` |
| `src/features/workouts/` | `draft.ts` (§10.1, pure functions + storage), `week.ts` (§10.6, pure), `outbox.ts` (§10.2–10.3), `suggest.ts` (§9.3, unit-testable), `summary.ts` (§9.4, §10.6, incl. `setVolume(set, bodyWeightKg)`), `title.ts` (§9.1), `useRecentWorkouts.ts`, `StartSheet.tsx`, `WorkoutPage.tsx`, `FocusScreen.tsx`, `ExerciseTrack.tsx`, `OverviewSheet.tsx`, `SummaryPage.tsx`, `WorkoutDetailSheet.tsx`, `useWeekLock.ts` (§4.4.6) |
| `src/features/today/TodayPanel.tsx` | §4.1 (CTA states, week sections) |
| `src/features/me/MePanel.tsx`, `src/features/placeholder/data.ts` | §11 |
| `src/features/profile/ProfileSheet.tsx`, `src/features/auth/AuthProvider.tsx` | Body weight form (§4.9), two toggles, logout confirmation and local cleanup incl. `mova.bodyWeight` (§4.8, §10.4) |
| `src/features/profile/bodyWeight.ts` | New: `mova.bodyWeight` cache, load / save calls (§9.1), parsing ("," / ".", 0.1 rounding, 30–300), a small `useBodyWeight()` hook with subscribe so the overview and summary read it live |
| `src/lib/prefs.ts` | `mova.prefs` read/write (`tapToLog`, `showTimes`), with a small subscribe so screens react live |
| `src/features/dev-ui/*` | New sections (§11) |
| `LINKS.md`, `docs/decisions.md` | §15 |

Commits (Conventional), for example: `feat(db): muscle groups, exercises, workouts, sets with RLS and seed`, `refactor(gesture): share horizontal swipe between pager and focus flow`, `feat(stepper): drag, tap-to-type, auto-repeat, compact layout`, `feat(workouts): start sheet and exercise picker`, `feat(workouts): focus screen, overview, optional rest timer`, `feat(workouts): week lock, summary, outbox and save`, `feat(profile): optional private body weight`, `feat(today): recent workouts by week and detail sheet`, `docs: …`.

**Suggested build order** (each step testable on staging): migration + types → draft/week/suggest/summary pure modules → Stepper upgrades in `/dev/ui` → Start sheet → focus screen without swipe → swipe → overview → summary + outbox → week lock → Today list + detail → profile toggles, body weight + logout cleanup → rest timer and clock behind the toggle.

---

## 15. Doc and config updates

**`LINKS.md`:** §3.3.

**`docs/decisions.md`:** the user decisions of §0 are logged on 2026-12-18 (advisor). After approval, add (dated on the approval day; one line each):
- Focus Flow runs on a full-screen route `/workout` outside the shell; the overview and add picker are URL-backed sheets on that route.
- Drafts are device-local (`mova.workoutDraft`); finished workouts go through a local outbox and the idempotent `save_workout` RPC (client-generated id). No server-side drafts.
- `save_workout` is `security definer` and the only write path for workouts and sets (no insert grants), so the week lock cannot be bypassed through REST.
- PR detection and the gold PR moment are phase 5; the phase 4 summary shows "vs last time" in chalk (§4.6.1).
- Weight: steppers 2.5 kg, typed values on a 0.25 kg grid; dumbbells per dumbbell (§0 Q11, Q12).
- (The answers to §0.1 P1–P4 were logged on 2026-12-18 with v3.)

**`PLAN.md`** (by the main session after approval): §7.1 "timer runs" / "Rest timer starts automatically" → "optional, see spec 06 §4.4.5"; §7.1 step 5 "duration" → "volume, sets (duration only with the times setting)"; §7.2 `TODO(spec)` → "see spec 06"; §9 draft note → "final schema for muscle_groups/exercises/workouts/workout_sets: spec 06 §7". (The §16 open items and the phase 5 row were updated on 2026-12-18 with the §0 answers.)

**`docs/NEXT.md`:** update after release.

---

## 16. Running the migration in the Supabase SQL Editor (step by step)

> All in the browser on **supabase.com**, logged in, project **mova** open. Button labels can change slightly; pick the one with the same meaning. **You never need the `service_role` / secret key.**
>
> **When:** as soon as the coder says the migration file is on GitHub (branch `feature/focus-flow`). Running it early is safe: the current app does not use the new tables. Staging and production share this database, so the tables exist for both at once.

### 16.1 Run the migration
1. In the left sidebar, click **SQL Editor**.
2. Top left, click **+** / **New query**. An empty editor opens.
3. On GitHub, open `supabase/migrations/20261217000400_focus_flow.sql` (branch `feature/focus-flow`) and click **Copy raw file** (the two-sheets icon at the top right of the file).
4. Back in Supabase: click into the editor, press **Ctrl+V** (Mac: Cmd+V).
5. Click **Run** at the bottom right (or Ctrl+Enter).
6. Expected: **Success. No rows returned**. If a "destructive operation" dialog appears, check that it is about `drop policy if exists` / `drop trigger if exists` (harmless), then confirm with **Run this query**.
7. If a red error appears: do nothing else, copy the full text and send it to Claude. The file can safely be run again after a fix.

### 16.2 Check the tables
1. Left sidebar → **Table Editor**.
2. There are now **muscle_groups**, **exercises**, **workouts**, **workout_sets** and **profiles_private**, each marked **RLS enabled** (no red "RLS disabled").
3. Click **muscle_groups**: 11 rows. Click **exercises**: 50 rows, all with an empty **user_id** and a filled **slug**.

### 16.3 Check the seed
**SQL Editor** → **New query** → paste → **Run**:
```sql
select muscle_group, count(*) from public.exercises where user_id is null group by 1 order by 1;
```
Expected: 11 rows (back 8, biceps 3, calves 2, chest 8, core 6, forearms 2, full_body 2, glutes 2, legs 9, shoulders 5, triceps 3) = 50.
```sql
select slug from public.exercises where allows_added_weight order by 1;
```
Expected: chin-up, dip, pull-up, push-up.

### 16.4 Run the RLS smoke test (for the reviewer, or with Claude's help)
1. Get the two ids: **New query** → `select id, username, role from public.profiles;` → **Run**. Note your admin id and a member test account's id (create a member test account via an invite first if none exists, spec 05 §3.4).
2. Open `supabase/snippets/rls_smoke_test.sql` on GitHub, copy only the **phase 4 part** (from the line `-- ===== Phase 4`), paste it into a new query, and replace `<MEMBER_UUID>` and `<ADMIN_UUID>` everywhere (Ctrl+H in the editor).
3. Run the blocks **one at a time**: select a block from `begin;` to `rollback;` with the mouse, then **Run selected**. Every block rolls back, so nothing changes.
4. Compare each result with the `expect` comment above the block. Any difference: copy the block and the result and send it to Claude.

### 16.5 Delete test workouts (shared database)
In the app: Today → the workout → **DELETE WORKOUT** (twice). Or for all workouts of a test account (**SQL Editor**, insert the username, **Run**):
```sql
delete from public.workouts
where user_id = (select id from public.profiles where username = 'test_username');
```
Expected: "DELETE n". The sets are removed with them. Never run this with your own username unless you mean it.

### 16.6 Later catalog changes
New or renamed global exercises and new muscle groups come as a **new** migration file from the advisor/coder (same steps as 16.1); they only insert or update rows. Do not edit global exercises by hand in the Table Editor: a kind change would break saved sets (§7.2).

---

## 17. Acceptance criteria

**Data & security (the "done when"):**
1. [ ] The migration runs on the project without errors, twice in a row (idempotent); the seed yields exactly 11 muscle groups and 50 global exercises, 4 of them with `allows_added_weight`.
2. [ ] A member logs a workout with ≥ 2 exercises on the iPhone and saves it; `workouts` has 1 row (correct `workout_date`, `time_zone`, `week_start` = its Monday, `started_at`/`finished_at` null with times off) and `workout_sets` the exact sets (position, set_number, values, `logged_at`, `user_id`) of that member.
3. [ ] `save_workout` is atomic: a payload with one invalid set (e.g. a bench press set without weight, or added weight on a crunch) saves **nothing** and returns `set_does_not_match_kind`.
4. [ ] `save_workout` is idempotent: calling it twice with the same id returns the same id and does not duplicate sets.
5. [ ] Week lock in the DB: a payload whose week ended more than a week ago returns `week_locked`; a set logged outside the workout's week returns `set_outside_week`; a future date returns `date_in_future`.
6. [ ] Appendix A passes: anon has no access; members see global + own exercises only, cannot change or delete global exercises or muscle groups, cannot create global exercises, cannot insert into `workouts` or `workout_sets` directly, cannot read or delete others' workouts or sets, cannot use others' custom exercises; the admin sees no other member's workouts; members can delete their own workouts in any week; `profiles_private` is readable and writable only by its owner (not by other members, not by the admin), and `profiles` has no body weight column.
7. [ ] Weights are stored in kg only, on the 0.25 grid; no other unit appears anywhere in the UI.
8. [ ] No `service_role` / secret key in the repo or bundle (search the build for `service_role` and `sb_secret_`).
8a. [ ] Body weight volume: with body weight 80 kg, a workout with pull-ups +10 kg × 8 and push-ups 20 reps shows and stores volume 2320 kg (summary, Today card, detail sheet, `workout_summaries`); `workouts.body_weight_kg` = 80. After changing the body weight to 90 kg, that workout still shows 2320 kg. Without a body weight the same workout shows 80 kg and the summary shows the hint.

**Flow:**
9. [ ] Start sheet: search (accent-insensitive), muscle filter from the `muscle_groups` table, RECENT, ALL grouped, numbered multi-select in tap order, the REPEAT LAST chip fills the selection (and hides), create custom exercise (with the "+ kg" switch for bodyweight, and the duplicate-name error).
10. [ ] Focus screen fits 375 × 667 and 390 × 844 without scrolling for names up to 2 lines, with times off and on; landscape works.
11. [ ] Values are pre-filled per §9.3, incl. the "follow last time's progression" rule and added weight; "LAST TIME" / "FIRST TIME" correct.
12. [ ] Logging a set with unchanged values takes exactly one hold; with one changed value, two interactions. With times off nothing starts after the hold.
13. [ ] Steppers: ± with auto-repeat, vertical drag (12 px per step, up = more), tap-to-type with "," and "." and 0.25 rounding, keyboard spinbutton keys; the compact "+ KG" stepper appears only for pull-up, chin-up, dip, push-up (and custom exercises with the switch on).
14. [ ] Times setting **off** (default): no clock, no rest row, no DURATION anywhere. **On:** clock in the top bar, rest timer after every set at the exercise's rest (default 90 s) with −15 / +15 / SKIP, the adjusted value is used next time for that exercise, survives lock / background / reload, "GO" at the end; DURATION in summary, detail and cards for same-day workouts.
15. [ ] Set chips: tap → edit → SAVE CHANGES / DELETE (two-tap, renumbers) / CANCEL.
16. [ ] Exercise swipe with the pager's axis rule, commit, rubber band and settle; no swipe from the 24 px edge zones; ‹ / › / NEXT / ← / → do the same.
17. [ ] Strip: tap or swipe up opens the overview; the overview jumps, reorders (drag handle and ↑ / ↓), adds, removes (two-tap with sets), changes planned sets, finishes, discards (two-tap).
18. [ ] Summary shows volume, sets, exercises (count-up; + duration with times on), "vs last time" per exercise in chalk (no gold anywhere in phase 4), title field with the auto title as placeholder (a typed title is saved and shown on Today and in the detail sheet), note; KEEP GOING returns.
19. [ ] SAVE online → SAVED → Today with the new card on top of its week section and the week count rolled; SAVE offline → "Saved on this phone", card "NOT UPLOADED" on Today, uploads by itself when online (online event, app start, becoming visible), then turns into a normal card.
20. [ ] Reloading at any point of the flow (focus, overview, summary, during rest, mid-edit) loses nothing that was logged.
21. [ ] Leaving the workout shows RESUME WORKOUT on Today (with "Started Mon" on a later day); resuming on another day of the same week works; `/today/start` redirects to `/workout` while a draft exists.
22. [ ] Week lock in the client (tested with the `/dev/ui` simulator and a real Sunday → Monday): a draft with sets from a past week cannot be resumed or changed; Today shows the closed-week card; the closed summary saves or discards; after the following Sunday only DISCARD; the week ending while the focus screen is open switches to the closed summary and never logs a set after the boundary.
23. [ ] Today: RECENT grouped by week with correct counts ("THIS WEEK · 2 WORKOUTS"), auto or own titles, 4 weeks per page + SHOW MORE, cached first page on start, empty / loading / error states; the fake ring, `WORKOUTS` and Today's `Filler` are gone.
24. [ ] Workout detail sheet shows all sets read-only (incl. "+10 kg × 8"); DELETE WORKOUT needs two taps and removes the card (F21), also for a workout of a closed week.
25. [ ] Profile: the body weight field accepts "78,5" and "78.5", rounds to 0.1, rejects values outside 30–300 kg, clears when emptied, shows SAVE → SAVED, survives a reload and a re-login on another device (server value), and is cleared from localStorage on logout; both toggles work live on the focus screen and survive a reload; manual logout with a draft or outbox asks first and then clears local workout data; involuntary sign-out keeps it for the same account.

**Quality:**
26. [ ] All animations follow §6 including the reduced-motion column; nothing animates under the splash; timers do not roll; the closed-week switch is not animated.
27. [ ] Only tokens (no color, duration or easing literals outside `tokens.css` / `motion.ts`); one primary button per view.
28. [ ] Accessibility per §12 (VoiceOver can log a full workout using only buttons).
29. [ ] `suggest.ts`, `summary.ts`, `week.ts` and `draft.ts` are pure and covered by unit tests if the project has a test runner; otherwise the reviewer checks the tables in §9.3 / §10.6 by hand in `/dev/ui`.
30. [ ] `LINKS.md` and `docs/decisions.md` updated (§15).

---

## 18. Verification checklist

**Desktop (staging or localhost):**
- [ ] Network tab: SAVE sends one `rpc/save_workout` with the payload of §10.2; offline (DevTools "Offline") → outbox in localStorage; back online → one request, outbox empty.
- [ ] Kill the response (DevTools request blocking after send is hard; instead call the RPC twice in the console) → same id, no duplicate.
- [ ] Console: `from('workouts').insert(...)` → permission denied.
- [ ] Week lock: in `/dev/ui` simulate Monday after a Sunday draft → closed; and two Mondays later → too late. Then with DevTools Sensors (time zone override) check that the lock follows the draft's zone.
- [ ] Keyboard only: start a workout, change values with arrows, log with Enter, switch exercises with ← / →, open the overview with the strip button, reorder with ↑ / ↓, finish, type a title, save.
- [ ] Reduce motion emulation: F1–F22 follow the reduced column.
- [ ] Animations panel at 25 %: F3 release hand-off, F8 reset timing, F18 count-up ends exactly (3 and 4 tiles), F20 Flip without a jump.
- [ ] Wide tiers: focus screen as a 480 px column; overview / add / start / detail as side sheets.

**iPhone (Safari, staging):**
- [ ] A full real workout at the gym (or at home): ≥ 3 exercises, one of each kind plus a pull-up with "+ kg", ≥ 10 sets, with sweaty hands; the hold never fires by accident while swiping.
- [ ] The same once with "Times and rest timer" on: rest after each set, clock, DURATION in the summary.
- [ ] Leave a workout unfinished, resume it the next day (same week), finish it.
- [ ] Airplane mode in the middle and at SAVE; reconnect; the workout uploads without opening the summary again.
- [ ] Times on: lock the phone during rest for 2 min; unlock → correct state.
- [ ] Reload during rest and in edit mode.
- [ ] Number drag feels predictable (no page scroll, no Safari toolbar movement); the chips row scrolls horizontally without switching exercises.
- [ ] Swipe from the left edge on the focus screen = Safari back (leaves the workout; RESUME works), never an exercise switch.
- [ ] Swipe up on the strip opens the overview; reorder by drag inside the sheet does not close the sheet.
- [ ] German keyboard: typing "82,5" works (also in "+ KG" and in the body weight field).
- [ ] Set a body weight in Me → Profile, do a few push-ups, check the summary volume; change the body weight, check that the saved workout's volume on Today did not change.
- [ ] VoiceOver: log one set and switch exercises using only the buttons.
- [ ] Delete the test workouts afterwards (§16.5).

---

## 19. Research notes

Help pages of the apps block automated fetching, so the notes rely on the vendors' public pages and help-center excerpts found by search (December 2026). Behaviour of the apps may change.

### 19.1 Routines, splits and "repeat last"
- **Hevy:** routines are reusable templates, started by hand with "Start Routine"; folders group routines, often as a split (PPL, 5×5); at the end Hevy asks whether changes should update the routine. A past workout can be copied to start a new one, described as an alternative to routines; "Start Empty Workout" for free sessions. No automatic "next routine" found. [hevyapp.com/features/gym-routines](https://www.hevyapp.com/features/gym-routines/), [Build a workout program (help)](https://help.hevyapp.com/hc/en-us/articles/34953606698903-Build-a-Workout-Program-Create-Organize-Routines), [How to log a workout (help)](https://help.hevyapp.com/hc/en-us/articles/35361530647959-How-to-Log-a-Workout-in-the-Hevy-App-Step-by-Step-Guide), [Start empty workout](https://www.hevyapp.com/features/start-empty-workout/)
- **Strong:** start from a template or an empty workout; templates are the main reuse tool (limited count in the free tier per user reviews). [Strong on the App Store](https://apps.apple.com/us/app/strong-workout-tracker-gym-log/id464254577)
- **Fitbod:** splits are Push/Pull/Legs, Upper/Lower, Full Body (plus muscle-group splits); the recommended split follows the **weekly workout frequency**. [Fitbod help: app features](https://help.fitbod.me/hc/en-us/sections/360012732693-App-Features)
- **JEFIT:** routines are organised as N-day splits (3-day, 4-day upper/lower, 5–6 day), i.e. a split is defined by days per week. [JEFIT split programs](https://jefit.com/workout-tips/get-strong-with-jefits-latest-split-programs), [4 day split](https://www.jefit.com/routines/475484/4-day-split)
- **wger** (open source): a routine tells you which workout is next in the rotation. [wger manual: routines](https://wger.readthedocs.io/en/latest/manual/routines.html)
- **Styrka:** "Repeat Recent" lists recent unique workouts with their weights. [Styrka on the App Store](https://apps.apple.com/app/id6761281378)

**What MOVA takes:** one entry point (the start sheet) with a "START FROM" chip row; phase 4 only has REPEAT LAST as a small chip that *fills the selection* (so it can be adjusted) instead of starting at once; phase 5 adds routines as chips in the same row, a split = an ordered set of routines with a "next up" pointer (rotation, wger-style, not weekday-bound), and the recommended frequency ties into the weekly goal (Fitbod). No "update the routine?" prompt in phase 4 (there are no routines yet).

### 19.2 Weekly goals with and without time tracking
- **Fitbod:** a weekly target of N workouts; the streak counts consecutive weeks that reach the total; it counts workouts, not days or minutes; no grace period. [Fitbod help: workout streaks](https://help.fitbod.me/hc/en-us/articles/360013245993)
- **Hevy:** the weekly streak needs ≥ 1 workout per week; the first day of the week is configurable; a workout dated into a missed week restores the streak (backdating is allowed). [Hevy help: weekly streak](https://help.hevyapp.com/hc/en-us/articles/34467766576279), [Hevy: gym consistency](https://www.hevyapp.com/features/gym-consistency/)
- **Hevy with time tracking:** the summary shows duration, volume and sets; start time and duration are editable afterwards (because a running clock is often wrong). [Hevy: workout log](https://www.hevyapp.com/features/workout-log/)
- **Rest timers:** Hevy, Jefit and StrongLifts all have a default rest plus per-exercise overrides; StrongLifts has it on by default (3 min after a successful set). [Hevy: rest timer (help)](https://help.hevyapp.com/hc/en-us/articles/35385404949143-Rest-Timer-Default-Rest-Timer-How-to-Add-Adjust-Volume-and-Sound), [Jefit: rest timer](https://www.jefit.com/features/rest-timer), [StrongLifts: rest timer](https://support.stronglifts.com/article/25-rest-timer)

**What MOVA takes:** frequency (workouts per week) and volume/sets need no clock, and duration is the one metric that breaks when a workout is resumed on another day (and that Hevy users have to correct by hand). So MOVA shows by default: per workout date, exercises, sets, volume; per week the number of workouts (Today's sections, the base for phase 5's Fitbod-style "N workouts per Monday–Sunday week" goal). The times setting adds: rest timer (with per-exercise memory, like Hevy/Jefit), workout clock, duration for same-day workouts. Unlike Hevy, MOVA does **not** allow backdating into a closed week (the week lock).

---

## Appendix A – RLS smoke test additions (append to `supabase/snippets/rls_smoke_test.sql`)

Same rules as spec 05 Appendix A: run the blocks one at a time (select from `begin;` to `rollback;`, **Run selected**); every block rolls back; an error aborts the rest of its block, so each check that expects an error has its own block. Replace `<MEMBER_UUID>` and `<ADMIN_UUID>`. The fixed UUIDs below (`1111…`, `2222…`, `3333…`) exist only inside the rolled-back blocks. Payloads use the time zone `UTC` and today's UTC date, so they are always inside the current week.

```sql
-- ===== Phase 4: muscle groups, exercises, workouts, workout_sets (spec 06 Appendix A) =====

-- E1 anon: expect "permission denied for table exercises"
begin; set local role anon;
select count(*) from public.exercises;
rollback;

-- E2 anon: expect "permission denied for function save_workout"
begin; set local role anon;
select public.save_workout('{}'::jsonb);
rollback;

-- E3 member: expect global = 50 and own = 0 (or the number of the member's own custom exercises)
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
select count(*) filter (where user_id is null) as global,
       count(*) filter (where user_id is not null) as own
from public.exercises;
rollback;

-- E4 member: expect "UPDATE 0" (global exercises are read-only)
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
update public.exercises set name = 'Hacked' where slug = 'bench-press';
rollback;

-- E5 member: expect "permission denied for table exercises" (user_id is not insertable: no global exercises via the API)
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
insert into public.exercises (user_id, name, kind, muscle_group) values (null, 'Global hack', 'weighted', 'chest');
rollback;

-- E6 member: expect "permission denied for table exercises" (no delete)
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
delete from public.exercises where slug = 'bench-press';
rollback;

-- E7 member: expect "permission denied for table exercises" (kind is not updatable)
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
update public.exercises set kind = 'timed' where slug = 'bench-press';
rollback;

-- E8 member: expect 1 row with the member's id as user_id, an empty slug and allows_added_weight = true
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
insert into public.exercises (name, kind, muscle_group, allows_added_weight)
values ('Smoke ring dip', 'bodyweight', 'chest', true)
returning user_id, slug, allows_added_weight;
rollback;

-- E9 member: expect 0 (another user's custom exercise is invisible)
begin;
insert into public.exercises (id, user_id, name, kind)
values ('22222222-2222-4222-8222-222222222222', '<ADMIN_UUID>', 'Admin secret', 'weighted');
set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
select count(*) from public.exercises where id = '22222222-2222-4222-8222-222222222222';
rollback;

-- E10 member: expect "new row violates check constraint" (added weight only for bodyweight)
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
insert into public.exercises (name, kind, allows_added_weight) values ('Smoke press', 'weighted', true);
rollback;

-- M1 member: expect 11 rows
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
select key, label from public.muscle_groups order by sort_order;
rollback;

-- M2 member: expect "permission denied for table muscle_groups"
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
insert into public.muscle_groups (key, label, sort_order) values ('neck', 'Neck', 120);
rollback;

-- W1 member: expect first = second = 11111111-…, then 2 and the Monday of this week (idempotent, no duplicate sets)
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
select public.save_workout(p.j) as first, public.save_workout(p.j) as second
from (select jsonb_build_object(
  'id', '11111111-1111-4111-8111-111111111111',
  'workout_date', (now() at time zone 'UTC')::date, 'time_zone', 'UTC',
  'exercises', jsonb_build_array(jsonb_build_object(
    'exercise_id', (select id from public.exercises where slug = 'bench-press'),
    'sets', jsonb_build_array(
      jsonb_build_object('reps', 8, 'weight_kg', 80, 'logged_at', now()),
      jsonb_build_object('reps', 8, 'weight_kg', 82.5, 'logged_at', now()))))) as j) as p;
select count(*) from public.workout_sets where workout_id = '11111111-1111-4111-8111-111111111111';
select week_start, started_at from public.workouts where id = '11111111-1111-4111-8111-111111111111';
rollback;

-- W2 admin cannot see or delete a member's workout: expect a uuid, then 0, then "DELETE 0"
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
select public.save_workout(jsonb_build_object(
  'id', '11111111-1111-4111-8111-111111111111',
  'workout_date', (now() at time zone 'UTC')::date, 'time_zone', 'UTC',
  'exercises', jsonb_build_array(jsonb_build_object(
    'exercise_id', (select id from public.exercises where slug = 'plank'),
    'sets', jsonb_build_array(jsonb_build_object('duration_sec', 60, 'logged_at', now()))))));
set local request.jwt.claims = '{"sub": "<ADMIN_UUID>", "role": "authenticated"}';
select count(*) from public.workouts where id = '11111111-1111-4111-8111-111111111111';
delete from public.workouts where id = '11111111-1111-4111-8111-111111111111';
rollback;

-- W3 member: expect "set_does_not_match_kind" (bench press without weight); nothing is saved
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
select public.save_workout(jsonb_build_object(
  'id', '11111111-1111-4111-8111-111111111111',
  'workout_date', (now() at time zone 'UTC')::date, 'time_zone', 'UTC',
  'exercises', jsonb_build_array(jsonb_build_object(
    'exercise_id', (select id from public.exercises where slug = 'bench-press'),
    'sets', jsonb_build_array(jsonb_build_object('reps', 8, 'logged_at', now()))))));
rollback;

-- W4 member: expect "exercise_not_found" (another user's custom exercise cannot be used)
begin;
insert into public.exercises (id, user_id, name, kind)
values ('22222222-2222-4222-8222-222222222222', '<ADMIN_UUID>', 'Admin secret', 'weighted');
set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
select public.save_workout(jsonb_build_object(
  'id', '11111111-1111-4111-8111-111111111111',
  'workout_date', (now() at time zone 'UTC')::date, 'time_zone', 'UTC',
  'exercises', jsonb_build_array(jsonb_build_object(
    'exercise_id', '22222222-2222-4222-8222-222222222222',
    'sets', jsonb_build_array(jsonb_build_object('reps', 5, 'weight_kg', 50, 'logged_at', now()))))));
rollback;

-- W5 member: expect "permission denied for table workout_sets" (no direct inserts; save_workout is the only path)
begin;
insert into public.workouts (id, user_id, workout_date, time_zone)
values ('33333333-3333-4333-8333-333333333333', '<ADMIN_UUID>', current_date, 'UTC');
set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
insert into public.workout_sets (workout_id, exercise_id, position, set_number, reps, weight_kg, logged_at)
values ('33333333-3333-4333-8333-333333333333',
        (select id from public.exercises where slug = 'bench-press'), 0, 1, 5, 50, now());
rollback;

-- W6 member: expect "permission denied for table workouts" (no direct insert)
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
insert into public.workouts (workout_date, time_zone) values (current_date, 'UTC');
rollback;

-- W7 member: expect "permission denied for table workouts" (no update in v1)
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
update public.workouts set note = 'x';
rollback;

-- W8 member: expect "empty_workout"
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
select public.save_workout(jsonb_build_object(
  'id', '11111111-1111-4111-8111-111111111111',
  'workout_date', (now() at time zone 'UTC')::date, 'time_zone', 'UTC',
  'exercises', '[]'::jsonb));
rollback;

-- W9 member deletes own workout: expect a uuid, "DELETE 1", then 0 (sets go with the cascade)
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
select public.save_workout(jsonb_build_object(
  'id', '11111111-1111-4111-8111-111111111111',
  'workout_date', (now() at time zone 'UTC')::date, 'time_zone', 'UTC',
  'exercises', jsonb_build_array(jsonb_build_object(
    'exercise_id', (select id from public.exercises where slug = 'push-up'),
    'sets', jsonb_build_array(jsonb_build_object('reps', 20, 'logged_at', now()))))));
delete from public.workouts where id = '11111111-1111-4111-8111-111111111111';
select count(*) from public.workout_sets where workout_id = '11111111-1111-4111-8111-111111111111';
rollback;

-- W10 member: expect "new row violates check constraint" (82.3 kg is not on the 0.25 grid)
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
select public.save_workout(jsonb_build_object(
  'id', '11111111-1111-4111-8111-111111111111',
  'workout_date', (now() at time zone 'UTC')::date, 'time_zone', 'UTC',
  'exercises', jsonb_build_array(jsonb_build_object(
    'exercise_id', (select id from public.exercises where slug = 'bench-press'),
    'sets', jsonb_build_array(jsonb_build_object('reps', 8, 'weight_kg', 82.3, 'logged_at', now()))))));
rollback;

-- W11 member: expect rows only for the member's own sets (here: the pull-up set with +10 kg),
-- then one summary row with volume_kg = 80 (no body weight in the payload: only added weight counts)
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
select public.save_workout(jsonb_build_object(
  'id', '11111111-1111-4111-8111-111111111111',
  'workout_date', (now() at time zone 'UTC')::date, 'time_zone', 'UTC',
  'exercises', jsonb_build_array(jsonb_build_object(
    'exercise_id', (select id from public.exercises where slug = 'pull-up'),
    'sets', jsonb_build_array(jsonb_build_object('reps', 8, 'added_weight_kg', 10, 'logged_at', now()))))));
select * from public.last_sets(array[(select id from public.exercises where slug = 'pull-up')]);
select id, week_start, volume_kg from public.workout_summaries() where id = '11111111-1111-4111-8111-111111111111';
rollback;

-- W12 member: expect "set_does_not_match_kind" (crunch does not allow added weight)
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
select public.save_workout(jsonb_build_object(
  'id', '11111111-1111-4111-8111-111111111111',
  'workout_date', (now() at time zone 'UTC')::date, 'time_zone', 'UTC',
  'exercises', jsonb_build_array(jsonb_build_object(
    'exercise_id', (select id from public.exercises where slug = 'crunch'),
    'sets', jsonb_build_array(jsonb_build_object('reps', 20, 'added_weight_kg', 5, 'logged_at', now()))))));
rollback;

-- W13 member, body weight snapshot: expect a uuid, then body_weight_kg = 80.0 and volume_kg = 2320
-- ((80 + 10) × 8 + 80 × 20), then after changing the profile body weight to 90: still 80.0 and 2320
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
select public.save_workout(jsonb_build_object(
  'id', '11111111-1111-4111-8111-111111111111',
  'workout_date', (now() at time zone 'UTC')::date, 'time_zone', 'UTC',
  'body_weight_kg', 80,
  'exercises', jsonb_build_array(
    jsonb_build_object(
      'exercise_id', (select id from public.exercises where slug = 'pull-up'),
      'sets', jsonb_build_array(jsonb_build_object('reps', 8, 'added_weight_kg', 10, 'logged_at', now()))),
    jsonb_build_object(
      'exercise_id', (select id from public.exercises where slug = 'push-up'),
      'sets', jsonb_build_array(jsonb_build_object('reps', 20, 'logged_at', now()))))));
select w.body_weight_kg, s.volume_kg
from public.workouts w join public.workout_summaries() s on s.id = w.id
where w.id = '11111111-1111-4111-8111-111111111111';
insert into public.profiles_private (body_weight_kg) values (90)
on conflict (user_id) do update set body_weight_kg = excluded.body_weight_kg;
select w.body_weight_kg, s.volume_kg
from public.workouts w join public.workout_summaries() s on s.id = w.id
where w.id = '11111111-1111-4111-8111-111111111111';
rollback;

-- W14 member: expect "new row for relation "workouts" violates check constraint" (body weight 500); nothing is saved
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
select public.save_workout(jsonb_build_object(
  'id', '11111111-1111-4111-8111-111111111111',
  'workout_date', (now() at time zone 'UTC')::date, 'time_zone', 'UTC',
  'body_weight_kg', 500,
  'exercises', jsonb_build_array(jsonb_build_object(
    'exercise_id', (select id from public.exercises where slug = 'push-up'),
    'sets', jsonb_build_array(jsonb_build_object('reps', 20, 'logged_at', now()))))));
rollback;

-- B1 anon: expect "permission denied for table profiles_private"
begin; set local role anon;
select count(*) from public.profiles_private;
rollback;

-- B2 member saves own body weight: expect the member's id and 78.5 (rounded to 0.1)
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
insert into public.profiles_private (body_weight_kg) values (78.46)
on conflict (user_id) do update set body_weight_kg = excluded.body_weight_kg
returning user_id, body_weight_kg;
rollback;

-- B3 member cannot see or change the admin's body weight: expect 0, then "UPDATE 0"
begin;
insert into public.profiles_private (user_id, body_weight_kg) values ('<ADMIN_UUID>', 90)
on conflict (user_id) do update set body_weight_kg = excluded.body_weight_kg;
set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
select count(*) from public.profiles_private where user_id = '<ADMIN_UUID>';
update public.profiles_private set body_weight_kg = 50 where user_id = '<ADMIN_UUID>';
rollback;

-- B4 admin cannot see the member's body weight: expect 0 (no admin exception)
begin;
insert into public.profiles_private (user_id, body_weight_kg) values ('<MEMBER_UUID>', 80)
on conflict (user_id) do update set body_weight_kg = excluded.body_weight_kg;
set local role authenticated;
set local request.jwt.claims = '{"sub": "<ADMIN_UUID>", "role": "authenticated"}';
select count(*) from public.profiles_private where user_id = '<MEMBER_UUID>';
rollback;

-- B5 member: expect "permission denied for table profiles_private" (user_id is not insertable)
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
insert into public.profiles_private (user_id, body_weight_kg) values ('<ADMIN_UUID>', 80);
rollback;

-- B6 member: expect "new row for relation "profiles_private" violates check constraint" (25 kg is below 30)
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
insert into public.profiles_private (body_weight_kg) values (25);
rollback;

-- B7 member: expect "permission denied for table profiles_private" (no delete; clearing = null)
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
delete from public.profiles_private;
rollback;

-- B8 the crew-readable profiles table has no body weight: expect 0
select count(*) from information_schema.columns
where table_schema = 'public' and table_name = 'profiles' and column_name like '%weight%';

-- U1 postgres: needs a throwaway member with one custom exercise used in one saved workout.
-- Expect "DELETE 1" and no error (the deferred exercise_id FK is checked at SET CONSTRAINTS).
begin;
delete from public.profiles where id = '<THROWAWAY_UUID>';
set constraints all immediate;
rollback;

-- L1 member: expect "week_locked" (a workout three weeks ago; its upload window is over)
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
select public.save_workout(jsonb_build_object(
  'id', '11111111-1111-4111-8111-111111111111',
  'workout_date', (now() at time zone 'UTC')::date - 21, 'time_zone', 'UTC',
  'exercises', jsonb_build_array(jsonb_build_object(
    'exercise_id', (select id from public.exercises where slug = 'push-up'),
    'sets', jsonb_build_array(jsonb_build_object('reps', 20, 'logged_at', now() - interval '21 days'))))));
rollback;

-- L2 member: expect "set_outside_week" (dated today, but a set logged 8 days ago)
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
select public.save_workout(jsonb_build_object(
  'id', '11111111-1111-4111-8111-111111111111',
  'workout_date', (now() at time zone 'UTC')::date, 'time_zone', 'UTC',
  'exercises', jsonb_build_array(jsonb_build_object(
    'exercise_id', (select id from public.exercises where slug = 'push-up'),
    'sets', jsonb_build_array(jsonb_build_object('reps', 20, 'logged_at', now() - interval '8 days'))))));
rollback;

-- L3 member: expect "date_in_future"
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
select public.save_workout(jsonb_build_object(
  'id', '11111111-1111-4111-8111-111111111111',
  'workout_date', (now() at time zone 'UTC')::date + 2, 'time_zone', 'UTC',
  'exercises', jsonb_build_array(jsonb_build_object(
    'exercise_id', (select id from public.exercises where slug = 'push-up'),
    'sets', jsonb_build_array(jsonb_build_object('reps', 20, 'logged_at', now()))))));
rollback;

-- L4 member: expect "invalid_time_zone"
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
select public.save_workout(jsonb_build_object(
  'id', '11111111-1111-4111-8111-111111111111',
  'workout_date', (now() at time zone 'UTC')::date, 'time_zone', 'Mars/Olympus',
  'exercises', '[]'::jsonb));
rollback;

-- L5 member deletes an own workout of a long-closed week: expect "DELETE 1" (delete is never locked)
begin;
insert into public.workouts (id, user_id, workout_date, time_zone)
values ('33333333-3333-4333-8333-333333333333', '<MEMBER_UUID>', current_date - 60, 'UTC');
set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
delete from public.workouts where id = '33333333-3333-4333-8333-333333333333';
rollback;
```
