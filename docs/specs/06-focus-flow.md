# Spec 06 – Focus Flow (Phase 4)

> Status: **Draft – waiting for the user's answers to §0.** The rest of the spec is written with the recommended defaults applied, so it is complete once §0 is answered. If an answer differs from the default, the advisor amends the affected sections (listed with each question) before the coder starts.
> Author: advisor · Date: 2026-12-17 · Branch: `feature/focus-flow` (from `staging`)
> Sources: PLAN.md §2, §6, §7, §9, §9.1, §10, §13, §14 (row 4), §16 · `docs/NEXT.md` · `docs/decisions.md` · specs 01–05 · `src/styles/tokens.css`, `src/lib/motion.ts`, `src/animations/gesture.ts`, `src/components/HoldToLogButton.tsx`, `Stepper.tsx`, `RollingNumber.tsx`, `Button.tsx`, `src/app/sheets.ts`, `SheetHost.tsx`, `AppShell.tsx`, `src/features/today/TodayPanel.tsx`, `src/features/me/MePanel.tsx`, `src/features/placeholder/*`, `src/features/auth/AuthProvider.tsx`, `src/lib/database.types.ts`, `supabase/migrations/20261217000100–000300`, `supabase/snippets/rls_smoke_test.sql`
> Resolves the `TODO(spec)` in PLAN §7.2 (exact animations, rest-timer defaults, edit/delete after saving) and the open item "Rest-timer defaults and editing workouts afterwards" in PLAN §16.

---

## 0. Open questions for the user

Each question has a **recommended default**. The spec below already uses it. "Affects" lists the sections to amend if you choose differently.

| # | Question | Recommended default | Affects |
|---|---|---|---|
| Q1 | **Rest timer defaults.** How long, does it start by itself, and can it differ per exercise? | **90 s, starts automatically after every logged set, SKIP and −15 s / +15 s while it runs.** The adjusted value is remembered **per exercise on this device** (localStorage, not synced). No sound, no push notification (a Safari tab cannot notify reliably). | §4.4.5, §6, §10.1 |
| Q2 | **Editing / deleting a workout after it is saved.** | **Delete in v1** (two-tap in the read-only workout detail sheet). **Editing later** (phase 5 or 8). Logged sets can always be edited or deleted *during* the workout. | §4.7, §7, §8 |
| Q3 | **Default exercise catalog: size and content.** | **50 global exercises**, one primary muscle group each, list in §7.3. Everyone can add their own exercises. You change the global list later through a new migration. | §7.3 |
| Q4 | **Muscle groups.** | **11 groups:** chest, back, shoulders, biceps, triceps, forearms, core, legs, glutes, calves, full body. One group per exercise (no secondary muscles). Custom exercises may leave it empty ("Other"). | §4.3, §7.2 |
| Q5 | **"Repeat last workout" in v1?** | **Yes.** One card at the top of the start sheet: same exercises, same order, same number of sets. Values pre-fill from last time anyway. | §4.3 |
| Q6 | **Local draft on logout.** | **Manual logout with a workout in progress (or one not uploaded yet) asks first** ("Logging out deletes it from this phone") and then deletes it. An *involuntary* logout (session ended) keeps it for the same account, so nothing is lost. | §10.4 |
| Q7 | **Draft on another device.** | **Device-local only, no sync.** Another device does not see a running workout. If you start one there too, both are saved separately. | §10.4, §13 |
| Q8 | **Abandoning a workout.** | **"Discard workout" (two-tap) in the overview.** A forgotten draft never expires by itself; Today shows **RESUME WORKOUT**. If you finish more than 2 h after your last set, the end time becomes the time of the last set. | §4.5, §10.6 |
| Q9 | **"New PRs" in the summary: phase 4 or 5?** | **Phase 5.** Phase 4 shows "vs last time" per exercise (for example "+2.5 kg") in chalk, never gold. Reason in §4.6.1. | §4.6 |
| Q10 | **Bodyweight exercises with extra weight** (weighted pull-ups, belt dips). | **Bodyweight = reps only.** For extra load, use the weighted variant: the catalog includes "Weighted pull-up" and "Weighted dip". | §7.2, §7.3 |
| Q11 | **Dumbbell weights: per dumbbell or total?** | **Per dumbbell** (the number printed on it). Volume uses the logged number as is. A hint under the weight says "per dumbbell" for exercises whose name starts with "Dumbbell". | §4.4, §9.4 |
| Q12 | **Weight steps.** | **± and drag move 2.5 kg.** Tapping the number lets you type any value in **0.25 kg** steps (for 1.25 kg plates or 22 kg dumbbells). Reps: 1. Time: 5 s. | §4.4.3, §7.2 |
| Q13 | **Timed sets (plank).** | **Enter the duration with the stepper** (pre-filled from last time). No built-in stopwatch in v1. | §4.4.2 |
| Q14 | **Workout title in the list** (workouts have no name). | **Automatic from the two muscle groups with the most sets**, e.g. "Chest & triceps". Fallback: the first exercise names. No custom names in v1. | §4.1, §9.1 |
| Q15 | **The fake goal ring on Today.** | **Remove it until phase 5** (it would show fake numbers next to real workouts). Phase 5 brings the real weekly goal ring. | §4.1, §11 |
| Q16 | **"Tap to log" setting** (decided in spec 01, UI was postponed). | **Add the toggle to the Profile sheet now**, stored on this device. Hold stays the default. | §4.8 |
| Q17 | **Keep the screen awake during a workout?** | **Yes**, while the workout screen is visible (Screen Wake Lock API; silently skipped where unsupported). | §4.4, §13 |
| Q18 | **Planned sets and first-time values.** | **Planned sets = last time's count, otherwise 3.** First time ever: 20 kg × 8 (weights), 10 reps (bodyweight), 0:30 (time). No auto-jump to the next exercise after the last set; the NEXT button and the swipe do it. | §9.3 |

---

## 1. Goal & scope

**Goal:** logging a workout becomes the core loop of MOVA, and it has to feel good with sweaty fingers. You start a workout, see one exercise at a time with last time's values already filled in, log each set with one deliberate hold, rest with a timer, move between exercises by swipe or buttons, and finish with a short reward moment. The workout is saved atomically, never lost on a reload or a dead gym network.

**Done when (PLAN §14):** a workout is logged and saved. Concretely: a member logs a workout with at least two exercises on the iPhone, finishes it, sees it in Today's list, and the rows exist in Supabase. A reload or an airplane-mode phase in the middle loses nothing.

| In phase 4 | Out of phase 4 |
|---|---|
| Tables `exercises`, `workouts`, `workout_sets`; seed of 50 global exercises; RLS | `weekly_goals` table and the goal ring (phase 5) |
| Start sheet: search, muscle filter, recently used, repeat last, create custom exercise | Exercise detail, progress chart, PR history (phase 5) |
| Focus screen: steppers, vertical drag and tap-to-type on numbers, hold-to-log, rest timer, logged-set editing, swipe/buttons between exercises | "New PR" detection and the gold PR moment (phase 5, §4.6.1) |
| Overview sheet: jump, reorder, add, remove, planned sets, finish, discard | Editing a saved workout (later, §0 Q2) |
| Summary with duration / volume / sets / "vs last time", note, save | Renaming or archiving custom exercises in the UI (phase 5, column exists now) |
| Today: resume card, upload queue card, real RECENT list, workout detail sheet with delete | Crew stats (phase 6), Wrapped (phase 7), push notifications, sounds |
| Local draft + upload queue (outbox), idempotent `save_workout` RPC | Server-side drafts, multi-device sync |
| "Tap to log" toggle in the Profile sheet | A full settings screen |

**Data model changes:** new tables `exercises`, `workouts`, `workout_sets`; seed data; three RPCs; one trigger (§7). **RLS impact:** own rows only for workouts and sets; global exercises readable by every logged-in member and writable by nobody through the API; custom exercises private to their owner (§8).

---

## 2. User flows

### 2.1 Log a workout (happy path)
1. **Today → START WORKOUT** → the **Start** sheet opens (`/today/start`).
2. Tap exercises in the order you want to do them (each gets a numbered badge), or tap **REPEAT LAST WORKOUT**. → **START WORKOUT · 3**.
3. The sheet is replaced by the full-screen **workout** (`/workout`). The workout timer starts at this moment.
4. **Focus screen**, exercise 1: name huge, "SET 1 / 3", "LAST TIME 80 × 8", weight and reps already set to the suggestion (§9.3).
5. Values unchanged → **hold LOG for 0.7 s** → check, set chip "1 · 80 × 8" appears, the rest timer starts (90 s). That is **one** interaction per set; **two** if a value changes (PLAN §7.2).
6. Repeat. After the last planned set the counter shows "3 / 3 · DONE". **Swipe left** or tap **›** (or **NEXT: ROWS** in the strip) for the next exercise.
7. Optional: **swipe up on the strip** (or tap it) → **overview**: jump, reorder, add or remove exercises, change planned sets.
8. **FINISH** (top bar, or FINISH WORKOUT in the overview) → **Summary** (`/workout/summary`): headline, duration, volume, sets, exercises roll in; per exercise "vs last time"; optional note.
9. **SAVE WORKOUT** → label morphs to **SAVED** → back on Today, where the new card slides into the top of RECENT.

### 2.2 Interrupted
- **Leave the workout** (⌄ button, browser back, or switching apps): the draft stays in localStorage. Today shows **RESUME WORKOUT · 24 min · 2 of 5**. Reloading `/workout` restores it exactly (current exercise, values, rest timer).
- **Offline at SAVE:** the workout moves to the upload queue; the summary says "Saved on this phone. It uploads when you're back online." → DONE. It uploads by itself later (§10.3).

### 2.3 Fix a mistake during the workout
Tap a set chip → the screen switches to **editing set N**: the steppers show that set's values → **SAVE CHANGES** / **DELETE SET** (two-tap) / **CANCEL**.

### 2.4 Look at or delete a saved workout
Today → tap a card → **workout detail** sheet (`/today/workout/:id`), read-only → **DELETE WORKOUT** → **TAP AGAIN TO DELETE** (3 s) → the sheet closes and the card leaves the list.

### 2.5 Create a custom exercise
In the Start sheet (or Add sheet), search "Landmine press" → no result → **CREATE "LANDMINE PRESS"** → choose type (Weights / Bodyweight / Time) and muscle group → **CREATE** → it is selected immediately. Needs a connection.

---

## 3. Routes & navigation

### 3.1 Route table (additions to spec 02 §2.1 / spec 05 §4.1)

| URL | Renders | Access / rules |
|---|---|---|
| `/:tab/start` | Sheet `start` (Start workout) over the tab | Signed in. **If a draft exists → redirect `/workout` (replace).** Normally opened from Today |
| `/:tab/workout/:id` | Sheet `workout` (Workout detail, read-only) | Signed in. Unknown or foreign id → "This workout doesn't exist anymore." (RLS returns nothing) |
| `/workout` | `WorkoutPage`, **outside the shell** (no pager, no bar), wrapped in `RequireAuth` | No draft → redirect `/today` (replace) |
| `/workout/overview` | `WorkoutPage` + overview sheet | Same as `/workout` |
| `/workout/add` | `WorkoutPage` + add-exercise sheet (the Start picker in "add" mode) | Same |
| `/workout/summary` | `SummaryPage`, outside the shell | No draft → redirect `/today` (replace) |

Document titles: `Start workout · MOVA`, `Workout · MOVA` (detail sheet uses the workout title, e.g. `Chest & triceps · MOVA`), `Workout · MOVA` for `/workout` while a workout runs, `Overview · MOVA`, `Add exercises · MOVA`, `Summary · MOVA`.

Why the workout is **outside the shell**: the focus screen owns the horizontal swipe (exercises), so it cannot live inside the tab pager, and a sheet is one level only (spec 02 §6.1), so the overview cannot be a sheet inside a sheet. A full-screen route also removes the bottom bar, which leaves the thumb zone to the hold button.

### 3.2 History

| Action | History op |
|---|---|
| Today → START WORKOUT | push `/today/start` (normal sheet, `state.sheet`) |
| START in the sheet | `navigate('/workout', { replace: true, state: { inApp: true } })`: the sheet entry becomes the workout, so back from the workout goes to Today, never back into the picker |
| ⌄ (leave) on the focus screen | `state.inApp` → `navigate(-1)`; otherwise (`/workout` was a deep link or reload) → `navigate('/today', { replace: true })` |
| RESUME WORKOUT on Today | push `/workout` with `state: { inApp: true }` |
| Overview / Add | push `/workout/overview` / `/workout/add` with `state.sheet`; close = back (same rules as spec 02 §2.2: `navigate(-1)` if in-app, else replace) |
| FINISH | push `/workout/summary` with `state.inApp`. Back / KEEP GOING returns to `/workout` |
| SAVE success / DONE | `navigate('/today', { replace: true })`. If the user later goes back to the old `/workout` entry, it has no draft and redirects to `/today` (replace) |
| Discard | `navigate('/today', { replace: true })` |

The overview and add sheets reuse `SheetShell` with the same open/close/pop behaviour as `SheetHost` (spec 02 §6.2–6.4, spec 03 §2.2: slide in-app, instant after a Safari edge swipe, fade when unknown). **Implementation note:** extract the open/close/history logic of `ShellInner` + `SheetHost` into a reusable hook (`useRouteSheets(base, registry)`) rather than copying it. The behaviour is the contract; the shape is the coder's choice if it stays readable.

### 3.3 `LINKS.md` (coder updates it, §15)
New rows: **Start workout** `/today/start`; **Workout** `/workout` ("only while a workout runs; otherwise redirects to Today"); **Workout overview** `/workout/overview`; **Summary** `/workout/summary` ("only while a workout runs"); **Workout detail** `/today/workout/<id>`. Remove the **Demo sheet** row's mention of Today (it still exists for Crew and Me, §11). Update Today's description: "Start/resume workout, recent workouts".

---

## 4. Screens

All screens use only tokens, `type-*` utilities and the existing components. One chalk-filled (primary) button per view (spec 01 §8.1). Touch targets ≥ 48 px; workout-critical ones 56 px (spec 01 §6.5).

### 4.1 Today (`src/features/today/TodayPanel.tsx`)

| Block | Content |
|---|---|
| Header | `label` "WEEK 51" (real ISO week of today), `<h1 id="title-today">` "TODAY" (`type-display-title`) |
| Upload queue card (only if the outbox has items) | `Card` static: "1 workout waiting to upload" (`title-s`) + `body-s` `--text-low` "It uploads by itself when you're online." + **TRY NOW** (`secondary s`). If an item was **rejected** by the server: "1 workout couldn't be saved" + **TRY AGAIN** (`secondary s`) + **DISCARD** (`danger s`, two-tap) |
| CTA | No draft: **START WORKOUT** (`primary l`, full width of its column) → `openSheet('start')`. Draft exists: **RESUME WORKOUT** (`primary l`) with a line directly below the button: `body-s` `--text-mid` "24 min · Bench press · 2 of 5" (elapsed updates once a minute) → `/workout` |
| RECENT | `display-s` "RECENT", then the list (`card-grid`). Not-yet-uploaded workouts first, with a `label-s` tag "NOT UPLOADED" (`--text-mid`), not pressable. Then saved workouts, newest first |
| Workout card | `Card pressable` → `openSheet('workout', id)`. Title `title-s`: auto title (§9.1). Meta `body-s` `--text-low`: "Today · 52 min · 18 sets · 4250 kg" ("Today", "Yesterday", else "Tue 15 Dec"; volume only when > 0) |
| Paging | 20 cards, then **SHOW MORE** (`secondary m`) loads 20 more (cursor = `started_at` of the last card). No infinite scroll |
| Loading (first visit, no cache) | 3 placeholder cards (`--surface-1`, no shimmer) |
| Empty | `body-m` `--text-mid`: "No workouts yet. Your first one starts with the button above." |
| Error | "Couldn't load your workouts." + **TRY AGAIN** (`secondary m`). A cached list stays visible above a small `body-s` line "Showing saved copy." |

**Removed:** the fake goal ring card (§0 Q15), the `WORKOUTS` placeholder list, `Filler` (§11).

**Wide tiers (spec 03 §6.3):** header full width; aside (`--aside-w`, sticky) holds the upload queue card and the CTA; the right column holds RECENT in a `card-grid`.

**Caching:** the first page is cached in `localStorage['mova.recentWorkouts']` (per user id) and shown at once on the next start; the network result replaces it (stale-while-revalidate). No new dependency (no query library): a small hook in `src/features/workouts/`.

### 4.2 Workout detail sheet (`/:tab/workout/:id`, `WorkoutDetailSheet.tsx`)
Registered as `{ id: 'workout', path: 'workout/:id', title: (p) => <auto title or 'Workout'> }`. The title comes from the cached list row when available, else "Workout" until loaded.

| Block | Content |
|---|---|
| When | `body-m` `--text-mid` "Tue 15 Dec · 18:04 – 18:56" |
| Stats | 3 tiles in a row: DURATION "52 MIN", SETS "18", VOLUME "4250 KG" (`display-xs` value, `label` caption). VOLUME hidden when 0 |
| Exercises | Per exercise: name (`title-s`), then one `body-m` line per set, tabular: "1   80 × 8", "2   82.5 × 8" / "1   12 reps" / "1   0:45" |
| Note | If present: `label` "NOTE" + `body-m` |
| Delete | At the end: **DELETE WORKOUT** (`danger s`, trash icon). First tap → label morph **TAP AGAIN TO DELETE** (spec 05 A8, armed `sequence.auth.revokeArm` = 3 s, `aria-live`). Second tap → delete → `closeSheet()` → the card leaves the list (F21) |
| Loading / missing / error | Loading: two placeholder blocks. Missing (0 rows): "This workout doesn't exist anymore." Error: "Couldn't load this workout." + **TRY AGAIN** |

No primary button in this sheet (nothing to do but read).

### 4.3 Start sheet (`/:tab/start`, `StartSheet.tsx`) and Add sheet (`/workout/add`)
One component, `ExercisePicker`, with `mode: 'start' | 'add'`.

| Block | Content |
|---|---|
| Search | `TextField` with a leading search icon, `type="search"`, `enterKeyHint="search"`, `autoCorrect="off"`, placeholder "Search exercises". Filters by name and muscle group label, case- and accent-insensitive (NFD) |
| Muscle filter | Horizontal chip row (`data-pager-ignore` is not needed in a sheet; wraps on wide tiers): **ALL** + 11 groups (`secondary s`, the active one `aria-pressed="true"` with `--surface-3` + `--text-hi`). Single select |
| Repeat last (mode `start`, no search text, no filter, nothing selected, and a last workout exists) | `Card pressable`: `label` "REPEAT LAST WORKOUT", `title-s` auto title, `body-s` "Tue 15 Dec · 5 exercises". Tap → starts immediately (§9.2). Archived/missing exercises are skipped |
| RECENT | Up to 8 exercises, most recently done first (from `last_sets`, §9.2) |
| ALL | Every non-archived exercise grouped by muscle group (fixed group order as in Q4, "Other" last), alphabetical inside. Custom exercises carry a `label-s` tag "YOURS" |
| Row | 56 px min, full-width button: name (`title-s`), meta `body-s` `--text-low`: "Chest · last 80 × 8" or "Core · Time". Right: a 28 px selection circle (`--surface-3` ring) → when selected, a chalk disc with the order number (1, 2, 3, …) in `--primary-ink`. `aria-pressed`. In mode `add`, exercises already in the workout show "IN WORKOUT" and are disabled |
| No result | `body-m`: 'No exercise called "Landmine press".' + **CREATE "LANDMINE PRESS"** (`secondary m`) → inline form (below) |
| Create form | Name `TextField` (prefilled, `maxLength={40}`); **Type** segmented control (three `secondary s` buttons with `aria-pressed`: WEIGHTS / BODYWEIGHT / TIME; default WEIGHTS); **Muscle group** chips (optional, default none = "Other"); **CREATE** (`secondary m`) + **CANCEL** (ghost m). Duplicate name → field error "You already have an exercise with this name." / "This exercise already exists." (if it matches a global one, which the search would have shown) |
| Footer | Sticky at the bottom of the sheet body, `--surface-1` background with a `--line` top border: mode `start`: **START WORKOUT · 3** (`primary l`, disabled until ≥ 1 selected; the count uses `RollingNumber`). Mode `add`: **ADD 2 EXERCISES** (`primary l`) |
| Loading | Rows from `localStorage['mova.exercises']` immediately if cached; otherwise 6 placeholder rows |
| Offline, no cache | "Can't load exercises. Check your connection." + **TRY AGAIN** |

Selection order = workout order. Tapping a selected row deselects it and renumbers the rest.

### 4.4 Focus screen (`/workout`, `WorkoutPage.tsx`)

#### 4.4.1 Layout (compact, 390 × 844; must also fit 375 × 667 without scrolling)

```
┌────────────────────────────────────┐  pt-safe
│ [⌄]           24:13        FINISH  │  top bar, 56 px
│                                    │
│ BENCH PRESS                        │  exercise name, ≤ 2 lines
│ SET 2 / 4        LAST TIME 80 × 8  │  label row
│ (1 · 80 × 8)                       │  set chips row, 40 px
│                                    │
│ WEIGHT · KG          REPS          │
│   82.5                 8           │  two column steppers
│ [ − ]  [ + ]        [ − ]  [ + ]   │
│                                    │
│ REST 1:24 ▬▬▬▬▬▬░░  −15  +15  SKIP │  status row, 48 px (reserved)
│              ( LOG )               │  hold-to-log, 112 px
│            HOLD TO LOG             │
│ [‹]    ⌃  2 / 5 · NEXT: ROWS   [›] │  strip, 56 px
└────────────────────────────────────┘  pb-safe
```

| Part | Spec |
|---|---|
| Page | `<main>`, `min-height: 100dvh`, flex column, `px-safe pt-safe pb-safe`, content column `max-width: var(--column-max)` centered on every tier. The document does not scroll at ≥ 667 px height |
| Top bar | Left: ⌄ icon button (48, ghost, `aria-label="Back to Today. The workout keeps running."`). Center: elapsed time `display-xs`, tabular, `role="timer"`, `aria-label="Workout time 24 minutes"` (updated once a minute for AT, every second visually). Right: **FINISH** (`ghost s`) → summary |
| Exercise area (**slides**, §5.2) | Name: `type-display-l` (64 px) when it fits in 2 lines at the column width, else `type-display-m` (44 px); at viewport height < 700 px always `display-m`. `text-wrap: balance`, `overflow-wrap: anywhere`. `<h1>` |
| Label row | Left `label`: "SET 2 / 4" (the "2" is a `RollingNumber`); when all planned sets are logged: "4 / 4 · DONE" with a 16 px check. Right `label` `--text-mid`: "LAST TIME 80 × 8" or "FIRST TIME" (§9.3) |
| Set chips | Horizontal row of `secondary s` chips "1 · 80 × 8" (tabular), newest at the right, auto-scrolls to the end (instant). Own horizontal scroller (`data-swipe-ignore`). Tap → edit mode (§4.4.4). Empty: nothing (the row keeps its height) |
| Steppers | `weighted`: two **column steppers** (§4.4.3) side by side, WEIGHT · KG (step 2.5, 0–999.75) and REPS (step 1, 1–999). `bodyweight`: one row stepper REPS (`display-xl`, existing layout). `timed`: one row stepper TIME (`display-xl`, value "0:45", step 5 s, 5 s – 60:00). Hint below the weight for "Dumbbell …" exercises: `body-s` `--text-low` "per dumbbell" (§0 Q11) |
| Status row | Fixed 48 px slot directly above the hold button: the rest timer (§4.4.5) or empty |
| Hold-to-log | Existing `HoldToLogButton` (spec 01 §9), centered. `label` = "Log set 2 of 4, 82.5 kilograms, 8 reps". `announcement` = "Set 2 logged. Rest 90 seconds." `mode` from the Tap-to-log setting (§4.8). Helper "HOLD TO LOG"; after all planned sets: "HOLD TO LOG AN EXTRA SET" |
| Strip | Bottom, above the safe area. Left **‹** icon button (48, `aria-label="Previous exercise: Squat"`), right **›** (`"Next exercise: Rows"`), disabled at the ends. Center: the overview handle, a full-height button (`aria-label="All exercises, 2 of 5"`) with a 36 × 5 grabber above `label` "2 / 5 · NEXT: ROWS" and a row of small segments (one per exercise: done = `--primary-text`, current = 1 px chalk outline, open = `--surface-3`). Tap or swipe up → overview. On the last exercise the text reads "5 / 5 · LAST EXERCISE" |
| Empty workout | All exercises removed → exercise area shows "NO EXERCISES" (`display-m`) + **ADD EXERCISE** (`secondary l`); the hold button is hidden |

**Landscape compact (height < 500 px):** two columns: left the exercise area (name `display-m`), right the steppers, status row and hold button; strip full width at the bottom. The document may scroll here; vertical scrolling works everywhere except on the number zones (§5.3).

**Medium / expanded:** the same layout as a centered 480 px column; overview and add open as side sheets (spec 03 §8); ← / → keys switch exercises (§12).

**Wake lock (§0 Q17):** request `navigator.wakeLock.request('screen')` while `WorkoutPage` is mounted and the document is visible; re-request on `visibilitychange` → visible; release on unmount. Failures are ignored.

**Splash:** `WorkoutPage` and `SummaryPage` call `markAppReady()` on mount (a reload on `/workout` must not keep the splash). Entrance animations wait for `whenSplashLeaving()` (spec 04 §7). The draft is read synchronously from localStorage, so the first render is complete.

#### 4.4.2 Values by kind

| Kind | Inputs | Chip text | Logged columns |
|---|---|---|---|
| `weighted` | weight (kg) + reps | "1 · 82.5 × 8" | `weight_kg`, `reps` |
| `bodyweight` | reps | "1 · 12 reps" | `reps` |
| `timed` | duration | "1 · 0:45" | `duration_sec` |

#### 4.4.3 Steppers on the focus screen (changes to the base `Stepper`)
New props, all optional, so `/dev/ui` keeps working:

| Prop | Meaning |
|---|---|
| `layout: 'row' \| 'column'` | `row` = today's layout (− value +). `column` = label, value (`display-l`, 64 px), then − and + side by side (56 px each, 8 px gap). The unit moves into the label ("WEIGHT · KG"), because "102.5" + "KG" does not fit 167 px |
| `draggable` | Vertical drag on the value (§5.3) |
| `editable` | Tap on the value opens inline typing (below) |
| `autoRepeat` | Holding − or + for 400 ms repeats the step every 80 ms until release (spec 01 §8.4 listed this for phase 4). `pointercancel` or moving > 10 px stops it |
| `format?: (v: number) => string` | Display formatter (time "0:45"); `RollingNumber` gets the same prop. Non-digit characters (":") sit in their own slot and do not roll |

**Tap-to-type:** a tap on the value (no movement over 10 px, released within 500 ms) swaps it for an `<input inputMode="decimal">` (weight) / `numeric` (reps, seconds) with the same `display-l` size, value selected. Enter / blur commits, Esc cancels. Input accepts "," and "." as the decimal separator (German iOS keyboards show ","). Weight rounds to the nearest 0.25, everything clamps to min/max. Invalid input (empty, letters) → keeps the old value. The input is announced as "Weight in kilograms".

#### 4.4.4 Editing a logged set
- Tap a chip → **edit mode**: the chip gets `--surface-3` + a 2 px chalk ring; the label row reads "EDITING SET 1"; the steppers load that set's values; the hold button and status row are replaced by a row of three buttons: **DELETE** (`danger s`, two-tap "TAP AGAIN TO DELETE", 3 s), **CANCEL** (`ghost m`), **SAVE CHANGES** (`secondary m`).
- Exercise swipe, prev/next and the strip are disabled in edit mode (`aria-disabled`). Esc = CANCEL.
- DELETE renumbers the following sets (set numbers are always 1..n, §7.2). The rest timer is not touched.
- After SAVE / DELETE / CANCEL: back to logging; the steppers show the suggestion for the next set again (§9.3).

#### 4.4.5 Rest timer (§0 Q1)
- **Start:** right after each logged set (also extra sets), for `restSec` of that exercise (default 90 s). It replaces a running rest.
- **Row:** `label` "REST" + remaining time `display-xs` tabular ("1:24") + a 4 px bar (`--surface-3` track, `--primary-text` fill, `--radius-full`) that drains linearly + **−15** and **+15** (`ghost s`, `aria-label="15 seconds less rest"` / "more") + **SKIP** (`ghost s`).
- −15 / +15 change the running rest and `restSec` of that exercise; the new value is stored in `localStorage['mova.restSec']` (map exerciseId → seconds, 15–600 s) and used next time. Minimum remaining 0 → ends the rest.
- **End:** time reaches 0 → "REST" morphs to "GO" (label morph, F13), the bar is empty, `haptics.success()` (Android only), live region "Rest over" (polite). The row disappears after 2 s.
- **Logging during rest** is allowed; the hold ends the rest and starts a new one.
- **Truth is a timestamp:** `rest.endsAt` in the draft. The display is computed from `Date.now()` on every animation frame for the bar and once per second for the digits, so backgrounding, locking the phone or reloading never drifts. Coming back after it ended shows the "GO" state for 2 s, then nothing.
- Switching exercises keeps the rest running (it is a pause between sets, not tied to the screen).

### 4.5 Overview sheet (`/workout/overview`, `OverviewSheet.tsx`)

| Block | Content |
|---|---|
| Header line | `body-m` `--text-mid`: "24:13 · 9 sets · 2450 kg" |
| List | One row per exercise (64 px min): status icon (check when done, chalk outline circle when current, empty circle otherwise), name `title-s`, meta `body-s` `--text-low` "2 of 3 sets · 80 × 8" / "Not started". Tap → close the sheet and jump to that exercise (instant jump behind the closing sheet) |
| EDIT / DONE | `ghost s` toggle in the list header (`aria-pressed`). **Edit mode** per row: drag handle (grip icon, 48 px, `aria-hidden`; §5.4), **↑** / **↓** icon buttons (48, `aria-label="Move Bench press up"`), planned sets stepper (`−` 3 `+`, small: `secondary s` icon buttons, `label` value; min = logged sets, max 20), **remove** ✕ (`ghost`, `aria-label="Remove Bench press"`). Remove with logged sets is two-tap ("TAP AGAIN · 3 SETS ARE DELETED"); without sets it is one tap |
| Add | **+ ADD EXERCISE** (`secondary m`) → `/workout/add` (sheet swap, spec 02 §6.1 crossfade) |
| Finish | **FINISH WORKOUT** (`primary l`, the one chalk button) → `/workout/summary` |
| Discard | At the very end, after a `--line` divider: **DISCARD WORKOUT** (`danger s`), two-tap "TAP AGAIN TO DISCARD" (3 s) → draft deleted → `/today` (replace) |

Reordering keeps the **current exercise** the same exercise (its index follows it). Removing the current exercise moves to the next one (or the previous one if it was last).

### 4.6 Summary (`/workout/summary`, `SummaryPage.tsx`)

| Block | Content |
|---|---|
| Top | ← **KEEP GOING** (`ghost s`, back to `/workout`) |
| Headline | "WORKOUT DONE." (`type-display-title`, SplitText words, F18) |
| Stats | 2 × 2 grid: DURATION "52" + `label` "MIN" (≥ 60 min: "1:04" + "H"), VOLUME "4250" + "KG", SETS "18", EXERCISES "5". Numbers `display-l` tabular, count up (F18). VOLUME tile shows "–" when 0 (bodyweight/time only) |
| Per exercise | Name `title-s` + sets compact `body-s` ("80 × 8, 82.5 × 8, 82.5 × 6") + right-aligned delta `label` vs last time (§9.4): "+2.5 KG", "+2 REPS", "+0:15", "SAME", or "FIRST TIME". Chalk (`--text-hi` for gains, `--text-mid` otherwise), **never gold** |
| Ended at (only when §10.6 clamps the end) | `body-s` `--text-mid`: "Ended at 19:42, your last set." |
| Note | `TextField` "Note (optional)", placeholder "How did it feel?", `maxLength={200}` |
| Save | **SAVE WORKOUT** (`primary l`, full width, in flow at the end). States in §10.3 |
| Zero sets | Stats show 0; text "No sets logged."; SAVE is replaced by **DISCARD WORKOUT** (`secondary l`) + KEEP GOING |

#### 4.6.1 Why "new PRs" waits for phase 5 (§0 Q9)
1. **A PR needs a definition first:** heaviest weight? best estimated 1RM? most reps at a weight? longest plank? Each kind needs its own rule, and that is exactly the phase 5 "PRs" topic, together with `get_exercise_progress`.
2. **The gold moment is reserved** for achievements (spec 01 §3.2.2). Shipping a half-defined PR now would either be wrong or have to be redefined in phase 5, which would silently change the history of "records" people already saw.
3. **Offline:** the focus flow only caches *last* values per exercise. A correct PR check needs each exercise's all-time best; that belongs with the phase 5 data work.
4. **Nothing is lost by waiting:** PRs are derived from `workout_sets`, so phase 5 can compute them retroactively and add the badge to the summary without a schema change.
Phase 4 still rewards progress with the "vs last time" deltas, which need only the cached last values.

### 4.7 Saved-workout policy (§0 Q2)
Saved workouts are read-only in v1 except **delete** (§4.2). The data model already allows editing later (sets have their own ids; an `update` grant can be added in a later migration).

### 4.8 Profile sheet addition (§0 Q16)
Between "Password" and "Log out": a row **"Tap to log instead of hold"** with a switch (`<button role="switch" aria-checked>`, 48 px row, `body-m` label, `body-s` `--text-low` hint "Hold to log stays safer against accidental sets."). Stored in `localStorage['mova.prefs']` as `{ tapToLog: boolean }` (device setting, not synced). Default off.

**Logout confirmation (§0 Q6):** if a draft or outbox items exist for this user, **LOG OUT** first morphs (A8) to **TAP AGAIN: DELETES YOUR WORKOUT** with a `body-s` line above it: "You have a workout in progress on this phone. Logging out deletes it." Second tap within 3 s → clear the draft, outbox and caches (§10.4) → logout.

---

## 5. Gestures & button alternatives

### 5.1 Overview

| Gesture | Where | Button / keyboard alternative |
|---|---|---|
| Swipe left / right = next / previous exercise | Exercise area of the focus screen | **‹ / ›** in the strip; **NEXT** text in the strip; ← / → keys; tap a row in the overview |
| Vertical drag on a number | The value of each stepper (number zone) | **− / +** (with auto-repeat), tap-to-type, ↑ / ↓ / PageUp / PageDown / Home / End on the spinbutton |
| Hold to log | Hold button | **Tap to log** setting; Enter / Space (spec 01 §9.7) |
| Swipe up on the strip = overview | Center of the strip | Tap the strip handle |
| Drag to reorder | Grip handle in the overview edit mode | **↑ / ↓** buttons per row |
| Swipe down to close | Overview / add / start / detail sheets | ✕, Esc, scrim, back (spec 02 §6) |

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

### 5.3 Number drag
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
  restEnterY: 8,           // F11: rest row travel in px
  goHold: 2,               // F13: "GO" stays this long, then the row leaves (a timer)
  numberLift: 1.04,        // F6: value scale while dragging
  statDelays: [0, 0.06, 0.1, 0.13], // F18: non-uniform count-up delays of the four stats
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
| F7 | Value change | Stepper tap, auto-repeat, drag step, typed commit | existing `RollingNumber` digit roll | `fast` | `snappy` | instant swap (existing) |
| F8 | Log a set | Hold completes | existing hold-to-log timeline (spec 01 §9.4 C), then after `checkHold` 0.5 s `reset()` (§9.4 D) | ≈ 0.5 s + 0.5 s + reset | existing | existing (spec 01 §9.8) |
| F9 | Set counter | Set logged / deleted | "SET n" digit roll (`RollingNumber`) | `fast` | `snappy` | instant |
| F10 | New set chip | Set logged | chip opacity 0 → 1, `scale` 0.9 → 1, `transform-origin: left center` | `base` | `snappy` | opacity only, `fast` |
| F11 | Rest row enter / leave | Rest starts / ends (+ `goHold`) / SKIP | enter: opacity 0 → 1, `y` 8 → 0; leave: opacity → 0 | enter `base`, leave `fast` | `snappy` | opacity only, `fast` |
| F12 | Rest bar | Each frame while resting | bar fill `scaleX` = remaining / total (`transform-origin: left`), written directly to the element (no React state per frame) | real time | `linear` (it is time) | **kept** (time indicator, spec 01 §7.3); digits change once per second without animation in both modes |
| F13 | Rest over | Remaining reaches 0 | "REST" → "GO" label morph (spec 05 A8: opacity + `blur(--blur-morph)`) | `fast` each | `ease` | opacity only, no blur |
| F14 | Strip lift | Finger on the strip handle | handle `y` = `rubberBand(dy, 64)`; snap back on release | 1:1; back `fast` | back `snappy` | lift kept (direct); snap back instant |
| F15 | Reorder (drag) | Drag on a grip handle | dragged row `scale` 1.02 + background `--surface-3` (`press`, `snappy`); others `y` to their new slot | others `base` | `soft` (on-screen move between two states) | dragged row follows the finger (direct), no scale; others jump instantly |
| F16 | Reorder (↑ / ↓) / remove / add row | Button | Flip of all rows (`Flip.getState` before the state update, `Flip.from` after); removed row opacity → 0 first; added row opacity 0 → 1, `y` 8 → 0 | Flip `base`; remove `fast`; add `base` | Flip `soft`; fades `snappy` | no Flip, rows jump; fades opacity only `fast` |
| F17 | Edit mode | Chip tap / CANCEL / SAVE | hold area ⇄ edit buttons crossfade (opacity); stepper values roll (F7) | `fast` | `snappy` | same (opacity only) |
| F18 | Summary reward | Mount of `/workout/summary` | Headline: SplitText words `yPercent` 100 → 0 inside a clip mask, `stagger` 40 ms. Stats: start `headlineDelay` 0.12 s after the headline; each tile opacity 0 → 1 + `y` 8 → 0 and its number counts up from 0 (a tween on the value, written as text, tabular) with delays 0 / 60 / 100 / 130 ms. Per-exercise rows and the note fade in (opacity, `base`) after the last stat starts | headline `base`; tiles `base`; count-up `emphasis` 0.6 s | `snappy` | final values instantly, everything opacity only `fast`, no split, no stagger |
| F19 | Picker selection badge | Row tapped | badge opacity 0 → 1 + `scale` 0.9 → 1; deselect: opacity → 0 `fast`; renumbered badges roll (`RollingNumber`) | `fast` | `snappy` | opacity only |
| F20 | Saved → Today | SAVE succeeds | SAVE label → "SAVED" + check (A8); after `savedHold` 0.6 s `navigate('/today')`. On Today the new card enters at the top of RECENT: opacity 0 → 1, `y` 12 → 0, the other cards move down with Flip | morph `fast`; card `base`; Flip `base` | `snappy` | morph opacity only; card opacity only; no Flip |
| F21 | Card leaves (delete / upload done swap) | Delete succeeds, or a "NOT UPLOADED" card becomes a saved card | leaving card opacity → 0, then Flip for the rest; a swapped card crossfades its tag (opacity) | `fast` + Flip `base` | `snappy` | opacity only, no Flip |
| – | Sheets (start, detail, overview, add) | open / close / drag / swap | existing (spec 02 §6.4, spec 03 §8.4) | – | – | existing |
| – | Buttons, cards | `:active` | existing `pressable` (spec 01 §8.1–8.2) | – | – | existing |

**Not animated, on purpose:** the elapsed workout timer and the rest digits (they tick every second for an hour; a roll each second would be noise, Emil's frequency rule), the chips row auto-scroll (instant), keyboard-initiated exercise switches (F5), the muscle filter (instant list change), search typing, tap-to-type swap, the empty states. The "workout card flies into the week overview" idea from PLAN §10.2 is reduced to F20, because a Flip across two routes (summary → Today mounting the shell) would measure a not-yet-laid-out list under the splash rules; it can be revisited in phase 8 polish.

**Quality gate for the reviewer (0.25× slow-mo in `/dev/ui` and on device):** F3 has no jolt at release (velocity hand-off); F4 and F3 use the same curve, so swipe and button feel related; F8's reset never overlaps the next hold; F18's count-up ends on the exact value (no float artifacts, rounded per §9.4); F20's card never jumps when the list mounts with the cached first page.

---

## 7. Data model (migration `20261217000400_focus_flow.sql`)

One file in `supabase/migrations/`, run after 0100–0300 (§16). Every statement is idempotent (`create … if not exists`, `create or replace`, `drop … if exists`, `on conflict`), so a second run after a partial failure is safe.

### 7.1 Changes compared with the PLAN §9 draft, on purpose
- `exercises` gets `slug` (stable key for global rows, makes the seed re-runnable), `archived_at` (custom exercises are archived, never deleted while used), `created_at`, and constraints for kind, muscle group and name.
- `workouts.finished_at` is **not null**: a workout reaches the server only when it is finished (drafts are local, §10). `id` is supplied by the client (idempotent retries, §10.3).
- `workout_sets` gets `user_id` (with a composite FK to the workout, so it always matches the owner), which keeps RLS cheap and gives phase 5 a direct index (user, exercise). Also `logged_at`.
- `weight_kg numeric(6,2)` on a 0.25 kg grid; `position`/`set_number` are `smallint` with ranges; uniqueness rules that make an exercise appear at most once per workout.
- `weekly_goals` stays in the draft for phase 5.

### 7.2 Tables, constraints, indexes, trigger

```sql
-- Phase 4: exercises, workouts, workout_sets, RPCs, RLS, seed (spec 06 §7, §8). Run after 0300.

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
    check (muscle_group is null or muscle_group in (
      'chest', 'back', 'shoulders', 'biceps', 'triceps', 'forearms',
      'core', 'legs', 'glutes', 'calves', 'full_body')),
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  -- A row is global exactly when it has a slug; global rows always have a muscle group
  check ((user_id is null) = (slug is not null)),
  check (user_id is not null or muscle_group is not null)
);

-- One name per owner (globals among themselves, each user among their own), case-insensitive
create unique index if not exists exercises_name_per_owner
  on public.exercises (user_id, lower(name)) nulls not distinct;

-- ---------- workouts ----------
create table if not exists public.workouts (
  id uuid primary key default gen_random_uuid(),  -- the client sends its draft id (idempotent save)
  user_id uuid not null default auth.uid()
    references public.profiles (id) on delete cascade,
  started_at timestamptz not null,
  finished_at timestamptz not null,               -- drafts are local; only finished workouts exist here
  note text check (note is null or char_length(note) <= 500),
  created_at timestamptz not null default now(),
  check (finished_at >= started_at),
  check (finished_at - started_at <= interval '24 hours'),
  unique (id, user_id)                            -- target of the composite FK below
);

create index if not exists workouts_user_started
  on public.workouts (user_id, started_at desc);

-- ---------- workout_sets ----------
create table if not exists public.workout_sets (
  id uuid primary key default gen_random_uuid(),
  workout_id uuid not null,
  user_id uuid not null default auth.uid(),
  -- The set always belongs to the workout's owner; deleting the workout deletes its sets
  foreign key (workout_id, user_id)
    references public.workouts (id, user_id) on delete cascade,
  -- "no action" (not "restrict"): when a user is deleted, the cascades remove sets and
  -- exercises in one statement, and "no action" is checked only at the statement's end
  exercise_id uuid not null references public.exercises (id),
  position smallint not null check (position between 0 and 49),    -- exercise order in the workout
  set_number smallint not null check (set_number between 1 and 50),
  reps int check (reps is null or reps between 1 and 999),
  weight_kg numeric(6,2)                                            -- unit is always kg
    check (weight_kg is null or (weight_kg between 0 and 999.75 and mod(weight_kg * 4, 1) = 0)),
  duration_sec int check (duration_sec is null or duration_sec between 1 and 3600),
  logged_at timestamptz,
  check (reps is not null or duration_sec is not null),
  unique (workout_id, position, set_number),
  unique (workout_id, exercise_id, set_number)    -- an exercise appears only once per workout
);

create index if not exists workout_sets_user_exercise
  on public.workout_sets (user_id, exercise_id);

alter table public.exercises enable row level security;
alter table public.workouts enable row level security;
alter table public.workout_sets enable row level security;

-- Columns must match the exercise kind. security invoker: reading exercises goes through RLS,
-- so another user's custom exercise is "not found" here as well.
create or replace function public.workout_set_matches_kind()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_kind text;
begin
  select kind into v_kind from public.exercises where id = new.exercise_id;
  if v_kind is null then
    raise exception 'exercise_not_found';
  end if;
  if (v_kind = 'weighted'   and (new.reps is null or new.weight_kg is null or new.duration_sec is not null))
  or (v_kind = 'bodyweight' and (new.reps is null or new.weight_kg is not null or new.duration_sec is not null))
  or (v_kind = 'timed'      and (new.duration_sec is null or new.reps is not null or new.weight_kg is not null)) then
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

**Kind is immutable:** there is no update grant on `exercises.kind` (§8), and the seed's `on conflict` never updates `kind`, so existing sets can never stop matching their exercise.

### 7.3 Seed: 50 global exercises (§0 Q3, Q4, Q10)

```sql
-- Global default exercises. Re-runnable: name and muscle group can be corrected later,
-- kind never changes (existing sets depend on it).
insert into public.exercises (user_id, slug, name, kind, muscle_group)
select null, v.slug, v.name, v.kind, v.muscle_group
from (values
  -- chest
  ('bench-press',                'Bench press',                'weighted',   'chest'),
  ('incline-bench-press',        'Incline bench press',        'weighted',   'chest'),
  ('dumbbell-bench-press',       'Dumbbell bench press',       'weighted',   'chest'),
  ('incline-dumbbell-press',     'Incline dumbbell press',     'weighted',   'chest'),
  ('chest-fly',                  'Chest fly',                  'weighted',   'chest'),
  ('push-up',                    'Push-up',                    'bodyweight', 'chest'),
  ('dip',                        'Dip',                        'bodyweight', 'chest'),
  ('weighted-dip',               'Weighted dip',               'weighted',   'chest'),
  -- back
  ('deadlift',                   'Deadlift',                   'weighted',   'back'),
  ('barbell-row',                'Barbell row',                'weighted',   'back'),
  ('dumbbell-row',               'Dumbbell row',               'weighted',   'back'),
  ('lat-pulldown',               'Lat pulldown',               'weighted',   'back'),
  ('seated-cable-row',           'Seated cable row',           'weighted',   'back'),
  ('pull-up',                    'Pull-up',                    'bodyweight', 'back'),
  ('chin-up',                    'Chin-up',                    'bodyweight', 'back'),
  ('weighted-pull-up',           'Weighted pull-up',           'weighted',   'back'),
  -- shoulders
  ('overhead-press',             'Overhead press',             'weighted',   'shoulders'),
  ('dumbbell-shoulder-press',    'Dumbbell shoulder press',    'weighted',   'shoulders'),
  ('lateral-raise',              'Lateral raise',              'weighted',   'shoulders'),
  ('face-pull',                  'Face pull',                  'weighted',   'shoulders'),
  ('rear-delt-fly',              'Rear delt fly',              'weighted',   'shoulders'),
  -- biceps
  ('barbell-curl',               'Barbell curl',               'weighted',   'biceps'),
  ('dumbbell-curl',              'Dumbbell curl',              'weighted',   'biceps'),
  ('hammer-curl',                'Hammer curl',                'weighted',   'biceps'),
  -- triceps
  ('triceps-pushdown',           'Triceps pushdown',           'weighted',   'triceps'),
  ('overhead-triceps-extension', 'Overhead triceps extension', 'weighted',   'triceps'),
  ('skull-crusher',              'Skull crusher',              'weighted',   'triceps'),
  -- forearms
  ('wrist-curl',                 'Wrist curl',                 'weighted',   'forearms'),
  ('dead-hang',                  'Dead hang',                  'timed',      'forearms'),
  -- core
  ('plank',                      'Plank',                      'timed',      'core'),
  ('side-plank',                 'Side plank',                 'timed',      'core'),
  ('hanging-leg-raise',          'Hanging leg raise',          'bodyweight', 'core'),
  ('crunch',                     'Crunch',                     'bodyweight', 'core'),
  ('cable-crunch',               'Cable crunch',               'weighted',   'core'),
  ('ab-wheel-rollout',           'Ab wheel rollout',           'bodyweight', 'core'),
  -- legs
  ('squat',                      'Squat',                      'weighted',   'legs'),
  ('front-squat',                'Front squat',                'weighted',   'legs'),
  ('leg-press',                  'Leg press',                  'weighted',   'legs'),
  ('romanian-deadlift',          'Romanian deadlift',          'weighted',   'legs'),
  ('lunge',                      'Lunge',                      'weighted',   'legs'),
  ('bulgarian-split-squat',      'Bulgarian split squat',      'weighted',   'legs'),
  ('leg-extension',              'Leg extension',              'weighted',   'legs'),
  ('leg-curl',                   'Leg curl',                   'weighted',   'legs'),
  ('wall-sit',                   'Wall sit',                   'timed',      'legs'),
  -- glutes
  ('hip-thrust',                 'Hip thrust',                 'weighted',   'glutes'),
  ('glute-bridge',               'Glute bridge',               'bodyweight', 'glutes'),
  -- calves
  ('standing-calf-raise',        'Standing calf raise',        'weighted',   'calves'),
  ('seated-calf-raise',          'Seated calf raise',          'weighted',   'calves'),
  -- full body
  ('kettlebell-swing',           'Kettlebell swing',           'weighted',   'full_body'),
  ('burpee',                     'Burpee',                     'bodyweight', 'full_body')
) as v (slug, name, kind, muscle_group)
on conflict (slug) do update
  set name = excluded.name, muscle_group = excluded.muscle_group;
```

Counts: chest 8, back 8, shoulders 5, biceps 3, triceps 3, forearms 2, core 6, legs 9, glutes 2, calves 2, full body 2 = **50** (by kind: 37 weighted, 9 bodyweight, 4 timed).

### 7.4 RPCs

```sql
-- Saves a finished workout with all its sets in one transaction (the function call is one
-- statement, so any exception rolls everything back). security invoker: RLS and the column
-- grants apply exactly as for direct inserts. Idempotent on the client-supplied id.
create or replace function public.save_workout(p_workout jsonb)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_id uuid := (p_workout ->> 'id')::uuid;
  v_started timestamptz := (p_workout ->> 'started_at')::timestamptz;
  v_finished timestamptz := (p_workout ->> 'finished_at')::timestamptz;
  v_exercise jsonb;
  v_set jsonb;
  v_position int := 0;
  v_number int;
  v_total int := 0;
begin
  if (select auth.uid()) is null then
    raise exception 'not_authenticated';
  end if;
  if v_id is null or v_started is null or v_finished is null then
    raise exception 'invalid_workout';
  end if;
  if v_finished > now() + interval '5 minutes' then
    raise exception 'finished_in_future';
  end if;

  insert into public.workouts (id, started_at, finished_at, note)
  values (v_id, v_started, v_finished, nullif(btrim(p_workout ->> 'note'), ''))
  on conflict (id) do nothing;

  if not found then
    -- A retry after a lost response: our own row exists already (RLS hides anyone else's)
    if exists (select 1 from public.workouts where id = v_id) then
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
        (workout_id, exercise_id, position, set_number, reps, weight_kg, duration_sec, logged_at)
      values (
        v_id,
        (v_exercise ->> 'exercise_id')::uuid,
        v_position,
        v_number,
        (v_set ->> 'reps')::int,
        (v_set ->> 'weight_kg')::numeric,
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

  return v_id;
end;
$$;

-- Last time's sets per exercise (the most recent workout that contains it). Null = all exercises.
create or replace function public.last_sets(p_exercise_ids uuid[] default null)
returns table (
  exercise_id uuid, set_number smallint, reps int, weight_kg numeric,
  duration_sec int, workout_started_at timestamptz
)
language sql
stable
security invoker
set search_path = ''
as $$
  with latest as (
    select distinct on (s.exercise_id) s.exercise_id, s.workout_id, w.started_at
    from public.workout_sets s
    join public.workouts w on w.id = s.workout_id
    where s.user_id = (select auth.uid())
      and (p_exercise_ids is null or s.exercise_id = any (p_exercise_ids))
    order by s.exercise_id, w.started_at desc
  )
  select s.exercise_id, s.set_number, s.reps, s.weight_kg, s.duration_sec, l.started_at
  from latest l
  join public.workout_sets s on s.workout_id = l.workout_id and s.exercise_id = l.exercise_id
  order by s.exercise_id, s.set_number;
$$;

-- One row per workout for Today's list, newest first, cursor-paged by started_at.
create or replace function public.workout_summaries(
  p_before timestamptz default null,
  p_limit int default 20
)
returns table (
  id uuid, started_at timestamptz, finished_at timestamptz, note text,
  exercise_count int, set_count int, volume_kg numeric,
  muscle_groups text[], exercise_names text[]
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    w.id, w.started_at, w.finished_at, w.note,
    count(distinct s.exercise_id)::int,
    count(s.id)::int,
    coalesce(sum(s.weight_kg * s.reps), 0),
    -- muscle groups by number of sets, most first
    (select array_agg(g.muscle_group order by g.n desc, g.muscle_group)
       from (select e.muscle_group, count(*) as n
               from public.workout_sets s2
               join public.exercises e on e.id = s2.exercise_id
              where s2.workout_id = w.id and e.muscle_group is not null
              group by e.muscle_group) g),
    -- exercise names in workout order
    (select array_agg(x.name order by x.position)
       from (select distinct on (s3.position) s3.position, e.name
               from public.workout_sets s3
               join public.exercises e on e.id = s3.exercise_id
              where s3.workout_id = w.id
              order by s3.position) x)
  from public.workouts w
  left join public.workout_sets s on s.workout_id = w.id
  where w.user_id = (select auth.uid())
    and (p_before is null or w.started_at < p_before)
  group by w.id
  order by w.started_at desc
  limit least(greatest(coalesce(p_limit, 20), 1), 50);
$$;
```

`volume_kg` counts weighted sets only (bodyweight and timed have no `weight_kg`, so `weight_kg * reps` is null and `sum` skips it).

---

## 8. RLS & privileges (deny by default)

Same pattern as spec 05 §6: revoke everything Supabase grants by default, grant back column by column, then RLS filters rows. This block goes **at the end of the migration**, after the functions.

```sql
revoke all on public.exercises    from anon, authenticated;
revoke all on public.workouts     from anon, authenticated;
revoke all on public.workout_sets from anon, authenticated;

-- exercises: read global + own; create and edit own (name, muscle group, archive). user_id and
-- slug are not insertable, so nobody can create a global exercise through the API. No delete.
grant select on public.exercises to authenticated;
grant insert (name, kind, muscle_group) on public.exercises to authenticated;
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

-- workouts: own rows only. Insert (via save_workout), read, delete (§0 Q2). No update in v1.
grant select, delete on public.workouts to authenticated;
grant insert (id, started_at, finished_at, note) on public.workouts to authenticated;

drop policy if exists "own workouts readable" on public.workouts;
create policy "own workouts readable" on public.workouts
  for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists "own workouts insertable" on public.workouts;
create policy "own workouts insertable" on public.workouts
  for insert to authenticated with check (user_id = (select auth.uid()));

drop policy if exists "own workouts deletable" on public.workouts;
create policy "own workouts deletable" on public.workouts
  for delete to authenticated using (user_id = (select auth.uid()));

-- workout_sets: own rows only. Insert only with an exercise you can see (global or own).
-- Deleted through the workout's cascade; no direct update/delete in v1.
grant select on public.workout_sets to authenticated;
grant insert (workout_id, exercise_id, position, set_number, reps, weight_kg, duration_sec, logged_at)
  on public.workout_sets to authenticated;

drop policy if exists "own sets readable" on public.workout_sets;
create policy "own sets readable" on public.workout_sets
  for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists "own sets insertable" on public.workout_sets;
create policy "own sets insertable" on public.workout_sets
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.exercises e where e.id = workout_sets.exercise_id)  -- RLS-filtered
  );

-- Functions. Supabase grants EXECUTE on new public functions to anon by default: close them.
revoke all on function public.save_workout(jsonb) from public, anon;
grant execute on function public.save_workout(jsonb) to authenticated;
revoke all on function public.last_sets(uuid[]) from public, anon;
grant execute on function public.last_sets(uuid[]) to authenticated;
revoke all on function public.workout_summaries(timestamptz, int) from public, anon;
grant execute on function public.workout_summaries(timestamptz, int) to authenticated;
revoke all on function public.workout_set_matches_kind() from public, anon, authenticated;
```

### 8.1 Matrix

| Who → what | `exercises` | `workouts` | `workout_sets` | RPCs |
|---|---|---|---|---|
| `anon` | nothing | nothing | nothing | none |
| `authenticated` (any member, incl. admin) | read global + own; insert own (`name`, `kind`, `muscle_group`); update own `name`, `muscle_group`, `archived_at` | read / insert / delete **own** | read / insert **own**, only into own workouts, only with visible exercises, columns must match the kind | `save_workout`, `last_sets`, `workout_summaries` (all act on own rows only) |
| Anyone via API | **cannot** create a global exercise, change any global exercise, change `kind`, `user_id` or `slug`, delete exercises, or see someone else's custom exercises | **cannot** read or delete others' workouts, update any workout, set `user_id` | **cannot** read others' sets, attach sets to someone else's workout (composite FK), use someone else's custom exercise, update or delete sets directly | – |
| Admin | **no** extra rights here: the admin's workouts are as private as everyone's | | | |
| SQL Editor (`postgres`) | everything (seed, future catalog changes) | everything | everything | – |

**Why the FK alone is not enough:** foreign-key checks ignore RLS. Without the insert policy's `exists` on `exercises` and the trigger's RLS-filtered lookup, a member who guessed another member's custom exercise UUID could reference it. Both layers close that.

**Crew (phase 6):** other members' workouts stay invisible through these policies. Phase 6 reads aggregates through its own `security definer` function (PLAN §9.1).

---

## 9. Client integration

### 9.1 Calls

| Action | Call |
|---|---|
| Catalog | `from('exercises').select('id, user_id, name, kind, muscle_group').is('archived_at', null).order('name')` → cache `mova.exercises` |
| Last values (all) | `rpc('last_sets')` (no argument) → group by exercise → cache `mova.lastSets` |
| Last values (some) | `rpc('last_sets', { p_exercise_ids })` (after adding exercises mid-workout, if online) |
| Last workout (repeat) | `from('workouts').select('id, started_at, workout_sets(position, set_number, exercise_id)').order('started_at', { ascending: false }).limit(1).maybeSingle()` |
| Create custom exercise | `from('exercises').insert({ name, kind, muscle_group }).select('id, user_id, name, kind, muscle_group').single()`. `23505` → duplicate name message |
| Save | `rpc('save_workout', { p_workout })` → uuid (§10.3) |
| Today list | `rpc('workout_summaries', { p_before, p_limit: 20 })` |
| Workout detail | `from('workouts').select('id, started_at, finished_at, note, workout_sets(position, set_number, reps, weight_kg, duration_sec, exercise:exercises(id, name, kind, muscle_group))').eq('id', id).maybeSingle()`, sets sorted by position, set_number on the client |
| Delete workout | `from('workouts').delete().eq('id', id).select('id')`. 0 rows → already gone → treat as success |

**Auto title (§0 Q14):** `muscle_groups[0..1]` as labels joined with " & " ("Chest & triceps", one group → "Legs", "Full body" spelled out). No groups (only "Other" exercises) → first two `exercise_names` joined with ", ", plus " +N" when more.

**Types:** extend the hand-written `src/lib/database.types.ts` in the `supabase gen types` format for the three tables and three RPCs (decision 2026-12-17).

### 9.2 Starting a workout
1. On START (or REPEAT LAST), build the draft (§10.1) from the selected exercises in order. For each: name, kind and muscle group snapshot from the catalog; `last` = its cached last sets (may be empty); `targetSets` per §9.3 (repeat last: last workout's set count per exercise); `restSec` from `mova.restSec` or 90.
2. Write the draft, then navigate (§3.2). `startedAt` = now.
3. If the catalog / last-values cache is older than the current app session, refresh it in the background when the Start sheet opens; the sheet renders from cache first.
4. Adding exercises mid-workout uses the same cache; if online, it also refreshes `last` for the new ones.

### 9.3 Suggested values and "last time" (§0 Q18)
For exercise E with logged sets `S` (this workout), last time's sets `L` (ordered by set number) and next set number `n = S.length + 1`:

| Priority | Suggestion for set n |
|---|---|
| 1 | `pending` values the user already set for set n (kept in the draft, so a reload or swipe away and back keeps them) |
| 2 | `S` empty → `L[0]` if it exists |
| 3 | `S` not empty and `L[n−1]` exists and `S[last]` equals `L[n−2]` → `L[n−1]` (you are following last time's progression, e.g. a pyramid) |
| 4 | `S` not empty → `S[last]` (your current working values) |
| 5 | Defaults: `weighted` 20 kg × 8, `bodyweight` 10 reps, `timed` 30 s |

"LAST TIME" shows `L[n−1]`, else `L[last]`, else "FIRST TIME". `targetSets` = `L.length` if > 0, else 3; logging beyond the target raises the target to match. After logging, `pending` for that exercise is cleared.

### 9.4 Summary numbers
- **Duration:** `finished_at − started_at` (§10.6), shown in whole minutes (≥ 60: h:mm).
- **Volume:** Σ `weight_kg × reps` over weighted sets, rounded to whole kg for display. Thousands get a thin space (U+2009) from 10 000 ("12 450"); below that no separator ("4250"). Decimal separator "." (decision 2026-12-16).
- **Sets / exercises:** counts of logged sets / exercises with ≥ 1 set.
- **vs last time** (per exercise, compared with `L`): the **top set** this time vs last time. Weighted: heavier weight wins, ties by reps → "+2.5 KG" or "+2 REPS" or "SAME" or a decrease shown neutrally ("−2.5 KG", `--text-mid`). Bodyweight: max reps. Timed: max duration. No `L` → "FIRST TIME". This is a comparison, not a PR (§4.6.1).

---

## 10. Saving strategy

### 10.1 Local draft (`localStorage['mova.workoutDraft']`)

```ts
interface WorkoutDraft {
  v: 1                       // schema version; anything else is not loaded (moved to mova.workoutDraft.broken)
  id: string                 // crypto.randomUUID(); becomes workouts.id (idempotent save)
  userId: string             // the owner; other users never see or load it
  startedAt: string          // ISO
  updatedAt: string          // ISO, every write
  current: number            // index of the visible exercise
  rest: { endsAt: string; totalSec: number } | null
  note: string
  exercises: DraftExercise[]
}

interface DraftExercise {
  exerciseId: string
  name: string               // snapshot, so the screen works offline
  kind: 'weighted' | 'bodyweight' | 'timed'
  muscleGroup: string | null
  targetSets: number
  restSec: number
  last: { reps: number | null; weightKg: number | null; durationSec: number | null }[]
  lastAt: string | null      // when "last time" was
  pending: { reps: number | null; weightKg: number | null; durationSec: number | null } | null
  sets: { reps: number | null; weightKg: number | null; durationSec: number | null; loggedAt: string }[]
}
```

- **Written synchronously on every change** (log, edit, delete, reorder, add, remove, switch exercise, rest start/adjust, stepper release, note). It is a few KB; no debounce, so a crash right after a log loses nothing. Number drag writes on release; auto-repeat writes on release.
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
  title: string                 // for the "NOT UPLOADED" card
  meta: string
  status: 'pending' | 'rejected'
  error?: string                // server error code when rejected
}
```

Payload for `save_workout`:
```json
{
  "id": "<draft id>",
  "started_at": "2026-12-17T17:04:00.000Z",
  "finished_at": "2026-12-17T17:56:00.000Z",
  "note": "Felt strong",
  "exercises": [
    { "exercise_id": "<uuid>", "sets": [
      { "reps": 8, "weight_kg": 80, "duration_sec": null, "logged_at": "2026-12-17T17:10:12.000Z" }
    ] }
  ]
}
```
Exercises without sets are dropped on the client (the RPC also skips them). Weights are sent rounded to 0.25.

### 10.3 SAVE (atomic, idempotent)
1. **SAVE WORKOUT** (button `loading`, disabled against double taps): build the payload from the draft (`finished_at` per §10.6, note trimmed), **append it to the outbox, then delete the draft** (in this order: a crash in between leaves both, and the duplicate is harmless because the id is the same).
2. Flush the outbox item: `rpc('save_workout', { p_workout: payload })`.
3. Results:

| Result | Outbox | Summary shows |
|---|---|---|
| uuid returned (also when it was saved before: idempotent) | item removed; `mova.recentWorkouts` and `mova.lastSets` updated from the payload (no refetch needed for "last time") | F20: **SAVED** → Today |
| Network error, timeout (15 s), 5xx, project paused, `401`/JWT error | item stays `pending` | "Saved on this phone. It uploads when you're back online." (`body-m`) + **DONE** (`primary l`) → Today |
| Server rejected (Postgres error `P0001` with a code from §7.4, `23xxx` constraint / FK errors, `42501` RLS) | item becomes `rejected` with `error` | "Couldn't save this workout (`<code>`). It stays on this phone." + **TRY AGAIN** (`primary l`) + **DISCARD** (`danger s`, two-tap). `console.error` with the full error |

4. **Automatic flush** of `pending` items: after sign-in / app start once the auth state is `signedIn`, on the window `online` event, on `visibilitychange` → visible, and after any successful save. One flush at a time (a module-level promise); items are sent one after the other. No timers, no exponential backoff needed for this volume. `rejected` items are only retried by the user (TRY AGAIN on Today or the summary).
5. Items of another `userId` are never sent (they stay until that user logs in again on this device).

**Why the outbox and not "retry on the summary":** at the gym the network drops exactly at the end; the user must be able to leave, start the next workout tomorrow, and still get both uploaded. The client-side id makes every retry safe.

### 10.4 Logout, session end, other devices (§0 Q6, Q7)
- **Manual logout** with a draft or outbox items of this user → confirmation in the Profile sheet (§4.8) → then delete the draft, this user's outbox items and the caches `mova.exercises`, `mova.lastSets`, `mova.recentWorkouts`, `mova.restSec` → normal logout (spec 05 §3.3).
- **Manual logout without local workout data:** delete the caches, no confirmation.
- **Involuntary session end** (`SIGNED_OUT` from a revoked token, deleted user): keep draft and outbox (keyed by `userId`); the same user gets them back after logging in. Caches are cleared. Another user on this device never sees them (§10.1).
- **Other device:** drafts are not synced; each device has its own draft and outbox. Two workouts at the same time on two devices are saved as two workouts.

### 10.5 What is cached for offline use

| Key | Content | Written | Cleared |
|---|---|---|---|
| `mova.exercises` | `{ userId, at, rows }` catalog | catalog load, custom exercise created | logout |
| `mova.lastSets` | `{ userId, at, byExercise }` | `last_sets` load, successful save | logout |
| `mova.lastWorkout` | `{ userId, exercises: [{ exerciseId, sets }] }` for REPEAT LAST | last-workout load, successful save | logout |
| `mova.recentWorkouts` | `{ userId, rows }` first page of `workout_summaries` | list load, successful save (prepend), delete | logout |
| `mova.restSec` | `{ userId, byExercise }` | ±15 s during rest | logout |
| `mova.prefs` | `{ tapToLog }` | Profile toggle | never (device setting) |
| `mova.workoutDraft`, `mova.workoutOutbox` | §10.1, §10.2 | – | §10.3, §10.4 |

Every cache read checks `userId` against the signed-in user and ignores mismatches.

### 10.6 Start and end times
- `started_at` = `draft.startedAt`, **except** when the first set was logged more than 2 h after it (started and forgot): then `started_at` = first set's `loggedAt`.
- `finished_at` = the moment SAVE is pressed, **except** when the last set is more than 2 h old (forgot to finish): then `finished_at` = last set's `loggedAt`, and the summary shows "Ended at 19:42, your last set."
- If the result still exceeds 24 h (the DB check), `started_at` is moved to `finished_at − 24 h`. Practically unreachable after the two rules above.
- The summary computes these when it mounts and shows the resulting duration, so what you see is what is saved.

---

## 11. Placeholders removed

| Placeholder | Action |
|---|---|
| `WORKOUTS`, `FakeWorkout` (`src/features/placeholder/data.ts`) | **Delete.** Today uses real data |
| `demoTitle()` branches for `'start'` and workout ids | **Delete** (the start and detail sheets are real) |
| Today: `Filler`, fake ring card, "WEEK 51" literal, START → `openSheet('demo', 'start')`, cards → `openSheet('demo', id)` | **Replace** per §4.1 (§0 Q15 removes the ring) |
| `MUSCLE_CHIPS` and the chip row in `MePanel` | **Delete.** They did nothing; the real groups live in `src/features/exercises/muscleGroups.ts` and appear in the picker. Phase 5's exercise list can bring a filter back |
| `DemoSheet`, `CREW`, `ME_ROWS` (Exercises, Goals), `Filler` in Crew and Me, `FILLER_TEXT` | **Stay** until phases 5 and 6 (they still serve the Me rows and the Crew panel) |
| `/dev/ui` | Gets sections for the new pieces with **local fake data only** (no Supabase): column stepper with drag + tap-to-type + auto-repeat, rest row (start 20 s, ±15, skip), set chips, the summary stats count-up (replay button) |

---

## 12. Accessibility

- **Focus screen:** one `<main>`; the exercise name is the `<h1>` (`tabIndex={-1}`). On an exercise switch, a polite live region announces "Exercise 2 of 5: Rows. Set 1 of 3." Focus stays where it was (a button), unless it was inside the slide that left: then it moves to the new `<h1>` (`preventScroll`).
- **Keyboard (desktop):** ← / → switch exercises (instant), ignored while focus is in an input, a spinbutton, `[data-swipe-ignore]`, or in edit mode, or with a modifier key. Enter / Space on the hold button logs (spec 01 §9.7). Esc closes a sheet or cancels edit mode / tap-to-type. Tab order: top bar → exercise area → steppers → status row → hold button → strip.
- **VoiceOver:** swipes are taken by VoiceOver, so the strip buttons are the way between exercises. Spinbuttons have `aria-valuetext` ("82.5 kilograms", "45 seconds"); the − / + buttons say "Decrease weight by 2.5 kilograms". The hold button announces "Set 2 logged. Rest 90 seconds." Rest end announces "Rest over".
- **Timers:** the elapsed timer has `role="timer"` and is not live (it would talk every second); its accessible name updates per minute. The rest row has `aria-live="off"` for the digits; start and end are announced through the live region.
- **Chips:** `aria-label="Set 1, 80 kilograms, 8 reps. Edit."`
- **Picker:** rows are toggle buttons (`aria-pressed`) with the order in the name ("Bench press, selected, 1st"); the filter chips use `aria-pressed`; the result count is announced politely after typing ("12 exercises").
- **Overview:** in edit mode each row's ↑ / ↓ / remove buttons have explicit labels; after a move, focus stays on the moved row's button and a live region says "Bench press moved to position 2".
- **Summary:** the headline is the `<h1>`; count-up numbers have their final value as accessible text from the start (`aria-label`), so VoiceOver never reads intermediate values.
- **Contrast:** `--text-low` only for meta text on `--bg` / `--surface-1` (spec 01 §3.4); the "per dumbbell" hint and chip meta follow that.
- **Targets:** all ≥ 48 px; − / + and the hold button 56 / 112 px; strip buttons 48 × 56.
- **Reduced motion:** every row of §6 has its fallback; `useReducedMotion()` is read live.

---

## 13. Edge cases

| Case | Behaviour |
|---|---|
| Reload on `/workout`, `/workout/overview`, `/workout/summary` | Draft restored synchronously; same exercise, values, chips, rest (from `endsAt`); summary recomputes |
| `/workout` without a draft (old history entry, shared link) | Redirect `/today` (replace) |
| App killed during a hold | Nothing logged (the set is written at completion only) |
| Rest running while the phone is locked / app in background | Continues by timestamp; no notification; on return the correct remaining time or the "GO" state |
| Logging during rest | Allowed; ends the rest and starts a new one |
| Tap to log on, sweaty palm | Spec 01 §9.5 rules (movement > 10 px cancels); the setting is the user's choice |
| Swipe that starts on − / + | Axis lock decides; a committed swipe swallows the click (§5.2) |
| Number drag past min / max | Value stops at the bound |
| Typed "82,5" (German keyboard) / "82.3" / "abc" | 82.5 / rounded to 82.25 / old value kept |
| Edit mode open and the user taps ⌄ | Edit mode is cancelled (nothing saved), then leave |
| Remove the current exercise | Show the next one (or the previous if it was last); removing the last remaining exercise shows the empty state |
| Exercise added twice | Impossible: the picker disables exercises already in the workout; the DB unique `(workout_id, exercise_id, set_number)` is the second line |
| More than 50 exercises or 50 sets per exercise | UI: ADD disabled at 30 exercises ("30 exercises max"); the hold button is disabled after set 50 of an exercise ("50 sets max"). DB limits (§7.2) are the backstop |
| Finish with 0 sets | Summary offers only DISCARD / KEEP GOING (§4.6) |
| Started yesterday, finishing today | §10.6 rules |
| Device clock wrong by minutes | Accepted; the RPC rejects only `finished_at` more than 5 min in the future |
| SAVE tapped twice | Button is `loading`/disabled; even a duplicate request is idempotent |
| Response lost after the server committed | Item stays `pending`; the next flush returns the same id → removed. No duplicate |
| Two tabs flushing the same outbox | Idempotent by id; the second call returns the existing id |
| Session expired while offline, then back online | supabase-js refreshes the token; the flush then succeeds. If the session really ended → login; draft/outbox survive for the same user (§10.4) |
| Supabase project paused (free plan) | Like offline: the item waits in the outbox; restore the project (spec 05 §16.9) |
| Custom exercise archived later (phase 5) while used in a draft | Saving still works (archived exercises stay readable and referable) |
| Custom exercise creation offline | "Can't create exercises offline. Pick an existing one." |
| Catalog cache missing and offline at START | Start sheet shows the offline message; RESUME of an existing draft always works offline |
| Another member's custom exercise id sent by a tampered client | Insert policy and trigger reject (`exercise_not_found` / RLS error) |
| Weight 0 kg on a weighted exercise (empty machine) | Allowed (DB range 0–999.75) |
| Very long custom name (40 chars, no spaces) | `display-m` + `overflow-wrap: anywhere`, max 2 lines, then ellipsis via `line-clamp: 2` |
| Name with emoji or non-Latin characters | Bebas falls back to the system font (accepted, spec 05 §9.5) |
| User deleted in the dashboard | Cascades delete profile → workouts → sets, and custom exercises (`no action` FK passes at statement end, §7.2) |
| Staging and production share the database | Test workouts are real; delete them in the app (detail sheet) or via SQL (§16.5) |
| Wake lock unsupported or denied | Ignored; the phone may dim as usual |
| Landscape rotation mid-swipe | Like the pager (spec 02 §4.7): kill the tween, snap to the current exercise |
| `prefers-reduced-motion` toggled mid-workout | Read live; the next animation uses the new mode |
| localStorage blocked (very rare) | The workout works in memory with the warning line (§10.1); SAVE still works online |

---

## 14. Files for the coder

| File | Change |
|---|---|
| `supabase/migrations/20261217000400_focus_flow.sql` | New: §7.2 + §7.4 + §8 block + §7.3 seed (in this order; the seed is last so a seed typo does not block the schema) |
| `supabase/snippets/rls_smoke_test.sql` | Append Appendix A |
| `src/lib/database.types.ts` | Three tables + three RPCs (§9.1) |
| `src/lib/motion.ts` | `sequence.focus` (§6) |
| `src/animations/gesture.ts` | `NUMBER_DRAG_STEP_PX`, `STRIP_COMMIT_PX`, `AUTO_REPEAT_DELAY_MS`, `AUTO_REPEAT_INTERVAL_MS`, `TAP_MAX_MS` |
| `src/animations/useHorizontalSwipe.ts` | New: the axis-lock / commit / settle logic shared by `Pager.tsx` and the exercise track (refactor, no behaviour change for the pager) |
| `src/animations/useSheetDrag.ts` | Respect `[data-sheet-drag-ignore]` (no sheet drag from inside it) |
| `src/animations/focusMotion.ts` | F1, F10, F11, F16, F18, F20 helpers |
| `src/components/Stepper.tsx`, `RollingNumber.tsx` | `layout`, `draggable`, `editable`, `autoRepeat`, `format` (§4.4.3) |
| `src/components/RestTimer.tsx`, `SetChip.tsx`, `Switch.tsx` | New |
| `src/app/sheets.ts` | Ids `'start'` and `'workout'` (§3.1) |
| `src/app/useRouteSheets.ts` (+ `SheetHost.tsx`, `AppShell.tsx`) | Extracted sheet history logic, reused by the workout route (§3.2) |
| `src/App.tsx` | Routes `/workout/*` and `/workout/summary` inside `RequireAuth`, outside the shell |
| `src/features/exercises/` | `muscleGroups.ts`, `useCatalog.ts` (cache §10.5), `ExercisePicker.tsx`, `CreateExerciseForm.tsx` |
| `src/features/workouts/` | `draft.ts` (§10.1, pure functions + storage), `outbox.ts` (§10.2–10.3), `suggest.ts` (§9.3, unit-testable), `summary.ts` (§9.4, §10.6), `title.ts` (§9.1), `useRecentWorkouts.ts`, `StartSheet.tsx`, `WorkoutPage.tsx`, `FocusScreen.tsx`, `ExerciseTrack.tsx`, `OverviewSheet.tsx`, `SummaryPage.tsx`, `WorkoutDetailSheet.tsx`, `useWakeLock.ts` |
| `src/features/today/TodayPanel.tsx` | §4.1 |
| `src/features/me/MePanel.tsx`, `src/features/placeholder/data.ts` | §11 |
| `src/features/profile/ProfileSheet.tsx`, `src/features/auth/AuthProvider.tsx` | Tap-to-log toggle, logout confirmation and local cleanup (§4.8, §10.4) |
| `src/lib/prefs.ts` | `mova.prefs` read/write |
| `src/features/dev-ui/*` | New sections (§11) |
| `LINKS.md`, `docs/decisions.md` | §15 |

Commits (Conventional), for example: `feat(db): exercises, workouts, sets with RLS and seed`, `refactor(gesture): share horizontal swipe between pager and focus flow`, `feat(stepper): drag, tap-to-type, auto-repeat`, `feat(workouts): start sheet and exercise picker`, `feat(workouts): focus screen, rest timer, overview`, `feat(workouts): summary, outbox and save`, `feat(today): recent workouts and detail sheet`, `docs: …`.

**Suggested build order** (each step testable on staging): migration + types → draft/suggest/summary pure modules → Stepper upgrades in `/dev/ui` → Start sheet → focus screen without swipe → swipe → overview → summary + outbox → Today list + detail → profile toggle + logout cleanup.

---

## 15. Doc and config updates

**`LINKS.md`:** §3.3.

**`docs/decisions.md`** (after approval, dated on the approval day; one line each):
- Focus Flow runs on a full-screen route `/workout` outside the shell; the overview and add picker are URL-backed sheets on that route.
- Drafts are device-local (`mova.workoutDraft`); finished workouts go through a local outbox and the idempotent `save_workout` RPC (client-generated id). No server-side drafts.
- Exercise catalog: 50 global exercises (slug-keyed seed), 11 muscle groups, one group per exercise; custom exercises per user; kind is immutable.
- Rest timer: 90 s default, auto-start, ±15 s remembered per exercise on the device (§0 Q1).
- Saved workouts: delete in v1, editing later (§0 Q2).
- PR detection and the gold PR moment are phase 5; the phase 4 summary shows "vs last time" in chalk (§4.6.1).
- Weight: steppers 2.5 kg, typed values on a 0.25 kg grid; dumbbells per dumbbell (§0 Q11, Q12).
- Fake goal ring removed from Today until phase 5 (§0 Q15). "Tap to log" toggle lives in the Profile sheet (§0 Q16).
- Manual logout with local workout data asks and deletes it; an involuntary session end keeps it (§0 Q6).

**`PLAN.md`** (by the main session after approval): §7.2 `TODO(spec)` → "see spec 06"; §9 draft note → "final schema for exercises/workouts/workout_sets: spec 06 §7"; §16 open item "Rest-timer defaults and editing workouts afterwards" → done (spec 06 §0 Q1, Q2).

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
2. There are now **exercises**, **workouts** and **workout_sets**, each marked **RLS enabled** (no red "RLS disabled").
3. Click **exercises**: 50 rows, all with an empty **user_id** and a filled **slug**.

### 16.3 Check the seed
**SQL Editor** → **New query** → paste → **Run**:
```sql
select muscle_group, count(*) from public.exercises where user_id is null group by 1 order by 1;
```
Expected: 11 rows (back 8, biceps 3, calves 2, chest 8, core 6, forearms 2, full_body 2, glutes 2, legs 9, shoulders 5, triceps 3) = 50.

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
New or renamed global exercises come as a **new** migration file from the advisor/coder (same steps as 16.1). Do not edit global exercises by hand in the Table Editor: a kind change would break saved sets (§7.2).

---

## 17. Acceptance criteria

**Data & security (the "done when"):**
1. [ ] The migration runs on the project without errors, twice in a row (idempotent); the seed yields exactly 50 global exercises in 11 groups.
2. [ ] A member logs a workout with ≥ 2 exercises on the iPhone and saves it; `workouts` has 1 row and `workout_sets` the exact sets (position, set_number, values, `user_id`) of that member.
3. [ ] `save_workout` is atomic: a payload with one invalid set (e.g. a bench press set without weight) saves **nothing** and returns `set_does_not_match_kind`.
4. [ ] `save_workout` is idempotent: calling it twice with the same id returns the same id and does not duplicate sets.
5. [ ] Appendix A passes: anon has no access; members see global + own exercises only, cannot change or delete global exercises, cannot create global exercises, cannot read, update or delete others' workouts or sets, cannot attach sets to others' workouts or use others' custom exercises; the admin sees no other member's workouts.
6. [ ] Weights are stored in kg only, on the 0.25 grid; no other unit appears anywhere in the UI.
7. [ ] No `service_role` / secret key in the repo or bundle (search the build for `service_role` and `sb_secret_`).

**Flow:**
8. [ ] Start sheet: search (accent-insensitive), muscle filter, RECENT, ALL grouped, numbered multi-select in tap order, REPEAT LAST, create custom exercise (and duplicate-name error).
9. [ ] Focus screen fits 375 × 667 and 390 × 844 without scrolling for names up to 2 lines; landscape works.
10. [ ] Values are pre-filled per §9.3, incl. the "follow last time's progression" rule; "LAST TIME" / "FIRST TIME" correct.
11. [ ] Logging a set with unchanged values takes exactly one hold; with one changed value, two interactions.
12. [ ] Steppers: ± with auto-repeat, vertical drag (12 px per step, up = more), tap-to-type with "," and "." and 0.25 rounding, keyboard spinbutton keys.
13. [ ] Rest timer: starts after every set at the exercise's rest (default 90 s), −15 / +15 / SKIP, the adjusted value is used next time for that exercise, survives lock / background / reload, "GO" at the end.
14. [ ] Set chips: tap → edit → SAVE CHANGES / DELETE (two-tap, renumbers) / CANCEL.
15. [ ] Exercise swipe with the pager's axis rule, commit, rubber band and settle; no swipe from the 24 px edge zones; ‹ / › / NEXT / ← / → do the same.
16. [ ] Strip: tap or swipe up opens the overview; the overview jumps, reorders (drag handle and ↑ / ↓), adds, removes (two-tap with sets), changes planned sets, finishes, discards (two-tap).
17. [ ] Summary shows duration, volume, sets, exercises (count-up), "vs last time" per exercise in chalk (no gold anywhere in phase 4), note; KEEP GOING returns.
18. [ ] SAVE online → SAVED → Today with the new card on top; SAVE offline → "Saved on this phone", card "NOT UPLOADED" on Today, uploads by itself when online (online event, app start, becoming visible), then turns into a normal card.
19. [ ] Reloading at any point of the flow (focus, overview, summary, during rest, mid-edit) loses nothing that was logged.
20. [ ] Leaving the workout shows RESUME WORKOUT on Today; `/today/start` redirects to `/workout` while a draft exists.
21. [ ] Today: real RECENT list with auto titles, 20 per page + SHOW MORE, cached first page on start, empty / loading / error states; the fake ring, `WORKOUTS` and Today's `Filler` are gone.
22. [ ] Workout detail sheet shows all sets read-only; DELETE WORKOUT needs two taps and removes the card (F21).
23. [ ] Profile: "Tap to log" toggle works on the focus screen; manual logout with a draft or outbox asks first and then clears local workout data; involuntary sign-out keeps it for the same account.
24. [ ] Screen stays awake on the focus screen (iPhone, where supported).

**Quality:**
25. [ ] All animations follow §6 including the reduced-motion column; nothing animates under the splash; timers do not roll.
26. [ ] Only tokens (no color, duration or easing literals outside `tokens.css` / `motion.ts`); one primary button per view.
27. [ ] Accessibility per §12 (VoiceOver can log a full workout using only buttons).
28. [ ] `suggest.ts`, `summary.ts` (incl. §10.6) and `draft.ts` are pure and covered by unit tests if the project has a test runner; otherwise the reviewer checks the tables in §9.3 / §10.6 by hand in `/dev/ui`.
29. [ ] `LINKS.md` and `docs/decisions.md` updated (§15).

---

## 18. Verification checklist

**Desktop (staging or localhost):**
- [ ] Network tab: SAVE sends one `rpc/save_workout` with the payload of §10.2; offline (DevTools "Offline") → outbox in localStorage; back online → one request, outbox empty.
- [ ] Kill the response (DevTools request blocking after send is hard; instead call the RPC twice in the console) → same id, no duplicate.
- [ ] Keyboard only: start a workout, change values with arrows, log with Enter, switch exercises with ← / →, open the overview with the strip button, reorder with ↑ / ↓, finish, save.
- [ ] Reduce motion emulation: F1–F21 follow the reduced column.
- [ ] Animations panel at 25 %: F3 release hand-off, F8 reset timing, F18 count-up ends exactly, F20 Flip without a jump.
- [ ] Wide tiers: focus screen as a 480 px column; overview / add / start / detail as side sheets.

**iPhone (Safari, staging):**
- [ ] A full real workout at the gym (or at home): ≥ 3 exercises, one of each kind, ≥ 10 sets, with sweaty hands; the hold never fires by accident while swiping.
- [ ] Airplane mode in the middle and at SAVE; reconnect; the workout uploads without opening the summary again.
- [ ] Lock the phone during rest for 2 min; unlock → correct state.
- [ ] Reload during rest and in edit mode.
- [ ] Number drag feels predictable (no page scroll, no Safari toolbar movement); the chips row scrolls horizontally without switching exercises.
- [ ] Swipe from the left edge on the focus screen = Safari back (leaves the workout; RESUME works), never an exercise switch.
- [ ] Swipe up on the strip opens the overview; reorder by drag inside the sheet does not close the sheet.
- [ ] German keyboard: typing "82,5" works.
- [ ] VoiceOver: log one set and switch exercises using only the buttons.
- [ ] Screen does not dim during a workout.
- [ ] Delete the test workouts afterwards (§16.5).

---

## Appendix A – RLS smoke test additions (append to `supabase/snippets/rls_smoke_test.sql`)

Same rules as spec 05 Appendix A: run the blocks one at a time (select from `begin;` to `rollback;`, **Run selected**); every block rolls back; an error aborts the rest of its block, so each check that expects an error has its own block. Replace `<MEMBER_UUID>` and `<ADMIN_UUID>`. The fixed UUIDs below (`1111…`, `2222…`, `3333…`) exist only inside the rolled-back blocks.

```sql
-- ===== Phase 4: exercises, workouts, workout_sets (spec 06 Appendix A) =====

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

-- E8 member: expect 1 row with the member's id as user_id and an empty slug
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
insert into public.exercises (name, kind, muscle_group) values ('Smoke curl', 'weighted', 'biceps')
returning user_id, slug;
rollback;

-- E9 member: expect 0 (another user's custom exercise is invisible)
begin;
insert into public.exercises (id, user_id, name, kind)
values ('22222222-2222-4222-8222-222222222222', '<ADMIN_UUID>', 'Admin secret', 'weighted');
set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
select count(*) from public.exercises where id = '22222222-2222-4222-8222-222222222222';
rollback;

-- W1 member: expect first = second = 11111111-…, then 2 (idempotent, no duplicate sets)
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
select public.save_workout(p.j) as first, public.save_workout(p.j) as second
from (select jsonb_build_object(
  'id', '11111111-1111-4111-8111-111111111111',
  'started_at', now() - interval '1 hour',
  'finished_at', now(),
  'exercises', jsonb_build_array(jsonb_build_object(
    'exercise_id', (select id from public.exercises where slug = 'bench-press'),
    'sets', jsonb_build_array(
      jsonb_build_object('reps', 8, 'weight_kg', 80),
      jsonb_build_object('reps', 8, 'weight_kg', 82.5))))) as j) as p;
select count(*) from public.workout_sets where workout_id = '11111111-1111-4111-8111-111111111111';
rollback;

-- W2 admin cannot see or delete a member's workout: expect a uuid, then 0, then "DELETE 0"
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
select public.save_workout(jsonb_build_object(
  'id', '11111111-1111-4111-8111-111111111111',
  'started_at', now() - interval '1 hour', 'finished_at', now(),
  'exercises', jsonb_build_array(jsonb_build_object(
    'exercise_id', (select id from public.exercises where slug = 'plank'),
    'sets', jsonb_build_array(jsonb_build_object('duration_sec', 60))))));
set local request.jwt.claims = '{"sub": "<ADMIN_UUID>", "role": "authenticated"}';
select count(*) from public.workouts where id = '11111111-1111-4111-8111-111111111111';
delete from public.workouts where id = '11111111-1111-4111-8111-111111111111';
rollback;

-- W3 member: expect "set_does_not_match_kind" (bench press without weight); nothing is saved
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
select public.save_workout(jsonb_build_object(
  'id', '11111111-1111-4111-8111-111111111111',
  'started_at', now() - interval '1 hour', 'finished_at', now(),
  'exercises', jsonb_build_array(jsonb_build_object(
    'exercise_id', (select id from public.exercises where slug = 'bench-press'),
    'sets', jsonb_build_array(jsonb_build_object('reps', 8))))));
rollback;

-- W4 member: expect "exercise_not_found" or "new row violates row-level security policy"
-- (another user's custom exercise cannot be used)
begin;
insert into public.exercises (id, user_id, name, kind)
values ('22222222-2222-4222-8222-222222222222', '<ADMIN_UUID>', 'Admin secret', 'weighted');
set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
select public.save_workout(jsonb_build_object(
  'id', '11111111-1111-4111-8111-111111111111',
  'started_at', now() - interval '1 hour', 'finished_at', now(),
  'exercises', jsonb_build_array(jsonb_build_object(
    'exercise_id', '22222222-2222-4222-8222-222222222222',
    'sets', jsonb_build_array(jsonb_build_object('reps', 5, 'weight_kg', 50))))));
rollback;

-- W5 member: expect "violates foreign key constraint" (sets cannot be attached to someone else's workout)
begin;
insert into public.workouts (id, user_id, started_at, finished_at)
values ('33333333-3333-4333-8333-333333333333', '<ADMIN_UUID>', now() - interval '1 hour', now());
set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
insert into public.workout_sets (workout_id, exercise_id, position, set_number, reps, weight_kg)
values ('33333333-3333-4333-8333-333333333333',
        (select id from public.exercises where slug = 'bench-press'), 0, 1, 5, 50);
rollback;

-- W6 member: expect "permission denied for table workouts" (no update in v1)
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
update public.workouts set note = 'x';
rollback;

-- W7 member: expect "empty_workout"
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
select public.save_workout(jsonb_build_object(
  'id', '11111111-1111-4111-8111-111111111111',
  'started_at', now() - interval '1 hour', 'finished_at', now(),
  'exercises', '[]'::jsonb));
rollback;

-- W8 member deletes own workout: expect a uuid, "DELETE 1", then 0 (sets go with the cascade)
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
select public.save_workout(jsonb_build_object(
  'id', '11111111-1111-4111-8111-111111111111',
  'started_at', now() - interval '1 hour', 'finished_at', now(),
  'exercises', jsonb_build_array(jsonb_build_object(
    'exercise_id', (select id from public.exercises where slug = 'push-up'),
    'sets', jsonb_build_array(jsonb_build_object('reps', 20))))));
delete from public.workouts where id = '11111111-1111-4111-8111-111111111111';
select count(*) from public.workout_sets where workout_id = '11111111-1111-4111-8111-111111111111';
rollback;

-- W9 member: expect "new row violates check constraint" (82.3 kg is not on the 0.25 grid)
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
select public.save_workout(jsonb_build_object(
  'id', '11111111-1111-4111-8111-111111111111',
  'started_at', now() - interval '1 hour', 'finished_at', now(),
  'exercises', jsonb_build_array(jsonb_build_object(
    'exercise_id', (select id from public.exercises where slug = 'bench-press'),
    'sets', jsonb_build_array(jsonb_build_object('reps', 8, 'weight_kg', 82.3))))));
rollback;

-- W10 member: expect rows only for the member's own sets (here: the bench press sets just saved)
begin; set local role authenticated;
set local request.jwt.claims = '{"sub": "<MEMBER_UUID>", "role": "authenticated"}';
select public.save_workout(jsonb_build_object(
  'id', '11111111-1111-4111-8111-111111111111',
  'started_at', now() - interval '1 hour', 'finished_at', now(),
  'exercises', jsonb_build_array(jsonb_build_object(
    'exercise_id', (select id from public.exercises where slug = 'bench-press'),
    'sets', jsonb_build_array(jsonb_build_object('reps', 8, 'weight_kg', 80))))));
select * from public.last_sets(array[(select id from public.exercises where slug = 'bench-press')]);
select * from public.workout_summaries();
rollback;
```
