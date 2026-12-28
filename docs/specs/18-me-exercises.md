# Spec 18 – Me → EXERCISES as bento tiles, and managing your own exercises

> Status: **Approved by the user on 2026-12-23** (§0 answered; mockup approved as drawn). Build after 1.6.1 is released.
> Author: advisor · Date: 2026-12-23 · Branch: `feature/me-exercises` (from `staging` **after** the 1.6.1 review-fix release of spec 17) · Release: **1.7.0** (MINOR, feature)
> Mockup: `docs/design/18-me-exercises-mock.html` (static, phone 390 px + one wide variant, several states side by side).
> Sources: `CLAUDE.md` · PLAN.md §1, §4, §6, §7, §9 · `docs/NEXT.md` · `docs/decisions.md` · specs 01 (tokens, §8 components), 06 (§4.3 custom exercise form, §7 schema), 07 (§4.4.4 manage own exercises), 12 (§3 own cardio activities), 13 (boxes, Exercises sheet, favourites, V1–V11), 15 (tiers, side sheet 480 / 560, Me layout), 17 (parallel, overlaps §15) · code: `src/features/progress/ExerciseList.tsx`, `ExercisesSheet.tsx`, `ExerciseDetailSheet.tsx`, `src/features/exercises/CreateExerciseForm.tsx`, `catalog.ts`, `browse/GroupGrid.tsx`, `browse/useBrowseView.ts`, `ExercisePicker.tsx`, `src/features/me/MePanel.tsx`, `src/app/sheets.ts`, `src/features/workouts/outbox.ts` · migrations `20261217000400_focus_flow.sql` (exercises, grants, RLS), `20261218000500_progress_goals.sql` (routine_exercises FK), `20261222000900_cardio.sql` (kind constraints, set trigger, crew name masking), `20261222001000_exercise_favourites.sql` · research §3.
> User request (2026-12-23, translated): "Exercises you create yourself should also be manageable under EXERCISES on the Me page. Please make that view more readable too: there are still chips and the long vertical list of all exercises. That could be done better, perhaps in the direction of the bento boxes we made for the workout picker. Analyse what should be there, what it must be able to do and what would be good, then make a design, and bring the custom-exercise functionality into it."

---

## 0. Decisions (answered by the user on 2026-12-23)

Answers: **Q1** the user meant the filter tags (ALL, CHEST, …) and the long list of all exercises at the bottom of Me; this spec removes both from Me (M1). **Q2 A**, **Q3 A**, **Q4 A**. **Q5:** not planned (the user saw no reason to hide global exercises; favourites already give a shortlist); N2 is dropped.

| # | Question | Options | Recommendation | Why |
|---|---|---|---|---|
| Q1 | Where exactly did you still see **chips** and the **long list**? In 1.6.0, Me shows 5 rows + ALL EXERCISES, and the Exercises sheet already has the boxes. The chips that are left are in the **create / edit form** (TYPE and MUSCLE GROUP chips, 4 + 11 buttons) and the edit form sits **at the very bottom of the exercise detail**, below the whole history. The long lists are a group view, search results and ARCHIVED | (a) the form chips + the Me rows, as assumed in this spec · (b) another screen (please send a screenshot into a folder in the repo) | **(a)**, design below | If you meant another screen, the design changes only there; the rest still holds |
| Q2 | **Delete** an own exercise | A **only while it was never logged** (no saved set); otherwise ARCHIVE · B delete with its whole history (sets disappear from past workouts, volumes and records change) · C delete by moving its history into another exercise ("merge", StrengthLog) | **A** now, C as a later option | A can never change a past workout, a record, crew stats or Wrapped (§4.3). B silently rewrites history the crew has already seen. C needs a server function that rewrites sets across closed weeks: more risk than this feature should carry |
| Q3 | **Change the type** (Weights / Bodyweight / Time / Cardio) | A only while never logged; after that fixed, except "+ kg possible" can be switched **on** · B never (as today) | **A** | The usual reason is a typo right after creating it. Once sets exist, they are stored in the old type's columns (kg × reps vs. seconds vs. km), so changing it would break them; the database already refuses mismatched sets |
| Q4 | Me → EXERCISES on the phone | A **3 latest in one card + three tiles** (FAVOURITES, YOURS, ALL EXERCISES) · B keep 5 latest rows + tiles (≈ 110 px longer) | **A** (5 rows on medium and expanded, where there is room) | You asked for less list. Three rows still cover "what did I just do"; the rest is one tap away |
| Q5 | Hide a **global** exercise you never use (Strong has "hide") | now · later | **Later** | Needs a new owner-only table and touches the picker, MOST USED and LOG CARDIO; favourites already give you a personal shortlist |

Nothing else is open. Decisions the advisor took inside your request are marked **D1–D8** in the text.

---

## 1. Goal & scope

**Goal:** Me → EXERCISES reads at a glance: what you trained last, your favourites, your own exercises and the whole library, as a few big tiles in the style of the picker's boxes, never a long list or a chip row. Your own exercises get one home (**YOURS**) where you create, edit, archive, restore and (when safe) delete them, reachable from Me in one tap.

**Done when:** on the iPhone (1) Me → EXERCISES fits in about one screen height (≤ 560 px at 390 × 844) with no chip and no list longer than 3 rows; (2) a member creates an exercise from Me in ≤ 4 taps plus typing (+ NEW → name → muscle group tile → CREATE); (3) every own exercise, archived ones included, is reachable from Me in 2 taps (YOURS tile → row); (4) name, muscle group and (while never logged) type can be changed in a form without chips; (5) an archived exercise is restored in 3 taps from Me (YOURS → row → RESTORE); (6) DELETE is offered only for never-logged exercises, and no past workout, record, crew value or Wrapped value can change by any action in this spec except rename and regroup (which are meant to show everywhere, §4.3).

| In | Out |
|---|---|
| Me → EXERCISES: LATEST card + FAVOURITES / YOURS / ALL EXERCISES tiles + "+ NEW" (§6.1) | Changes to STATS, SETUP, SETTINGS on Me |
| Exercises sheet: new **YOURS** tile and **YOURS** view (own exercises + archived), ARCHIVED button removed (moved into YOURS) (§6.2) | New muscle groups, equipment data, exercise images or instructions |
| New sheets **New exercise** (`exercise-new`) and **Edit exercise** (`exercise-edit/:id`) (§6.4) | Merge / move history (Q2 C, later) |
| Exercise form without chips: TYPE, DISTANCE and MUSCLE GROUP as **radio tiles**; also used by the picker's inline create (§6.5) | Hiding global exercises (Q5: dropped) |
| Exercise detail: EDIT button at the top; RESTORE at the top for archived ones; the inline manage block at the bottom is removed (§6.3) | Picker layout (spec 13 unchanged apart from the restyled create form) |
| Type change while never logged; "+ kg possible" on later; delete while never logged (§9) | Changes to `save_workout`, crew or Wrapped functions |

**Data model (§9):** one migration `20261223001200_manage_own_exercises.sql`: column grants for `kind`, `allows_added_weight`, `cardio_metric`; a guard trigger that refuses type changes on logged exercises; one function `delete_own_exercise(uuid)`. **No new table, no new column, no change to existing functions or policies.** The live 1.6.0 client never sends these columns or calls the function, so it keeps working unchanged on the shared database (§9.5).

**RLS impact (§10):** none to existing policies. Updates still go through "own exercises updatable" (globals and other members' rows never match). Delete has **no table grant** (REST delete stays closed); it only exists as the `security definer` function with an explicit owner and "never logged" check.

---

## 2. Audit: what is there today (v1.6.0)

### 2.1 Me → EXERCISES (`ExerciseList.tsx`)
- Heading EXERCISES, the **5 latest** trained exercises as plain rows (name, YOURS tag, meta, relative date), then **ALL EXERCISES · n trained** (secondary, full width).
- Empty: one sentence + the button. Loading: 5 grey bars. Offline without cache: message + TRY AGAIN.
- **Readability:** five rows of the same weight; nothing tells you that favourites, your own exercises or archived ones exist. On a phone the block is ≈ 400 px of near-identical rows directly under the stats, which are also rows and tiles. No way to create an exercise from Me.

### 2.2 Exercises sheet (`ExercisesSheet.tsx`, `/me/exercises`)
- Search, FAVOURITES (≤ 5 rows) or the hint "Tap ☆ …", the group boxes (with "n TRAINED"), ARCHIVED · n (ghost button) → archived list.
- Group view: ‹ GROUPS, heading, done rows, NOT DONE YET rows; each row has a star.
- **Readability:** good on the home view. Long lists remain in search results and, for members with many own exercises, in OTHER and ARCHIVED. **Own exercises have no place of their own**: they are scattered over their muscle groups (or OTHER), and archived ones are behind a ghost button at the very end.

### 2.3 What own exercises can do today

| Action | Where | Rules today |
|---|---|---|
| **Create** | **Only** in the picker (start sheet, add sheet, routine editor) when a search has no result: CREATE "…" opens the inline form | Name (≤ 40, unique per owner, case-insensitive, **archived ones count**), TYPE chips (WEIGHTS / BODYWEIGHT / TIME / CARDIO, one **non-wrapping** row that overflows at 375 px with larger text), "Extra weight possible" switch, DISTANCE chips for cardio, MUSCLE GROUP chips (11, optional; none = "Other"). Needs a connection |
| **Edit** | Exercise detail → **bottom** of the sheet (below records, chart and full history) → EDIT → the same form inline | Name and muscle group. Type fixed ("saved sets depend on it"), also when never logged |
| **Archive / unarchive** | Same place: ARCHIVE (tap twice), UNARCHIVE | Leaves the picker; routines start without it; history stays everywhere |
| **Delete** | Not possible | No delete grant; the FK from `workout_sets` and `routine_exercises` would refuse it anyway |
| **Favourite** | Detail (FAVOURITE) and Exercises sheet rows | As globals; not on archived |
| **Crew / Wrapped** | – | Crew never sees own exercise names (`case when e.user_id is null then e.name end`); muscle groups of own exercises count in crew MUSCLE GROUPS, not in DAYS (spec 17 Q2). Wrapped is your own data and shows the name |

**Problems:** (1) you can only create an exercise while picking one for a workout; (2) the manage actions are hidden at the end of a long sheet; (3) a typo in the type can't be fixed even before the first set; (4) a mistaken exercise can never be removed, only archived, and its name stays taken; (5) creating a name that an archived exercise already has fails with "already exists" although you can't see it; (6) the form is two chip walls (15 buttons).

---

## 3. Research: exercise libraries and own exercises in other apps

| App | Where the library lives | Own exercises | Edit | Delete / history | Source |
|---|---|---|---|---|---|
| **Hevy** | Profile → Exercises (also from the picker) | Create from the library; free plan limits the number | Everything except the **exercise type** ("delete and create a new one") | Delete from the exercise's ⋯ menu | [HV3], [HV4] |
| **StrengthLog** | Settings / profile → My exercises | Own section "My exercises" | Edit via ⋯ → Edit | Delete; **if it has logged workouts you must move the data to another exercise first** (same variables only) | [SL2] |
| **Fitbod** | Add Exercise → Categories → **"Added By Me"** | Own category | **Not editable** after creation; delete and recreate | Delete in Preferences → Manage Exercises | [FB2] |
| **Strong** | Exercises tab | Create, hide, merge (help center, spec 13 [ST1]) | – | – | [ST1] |
| **Apple Workout** | Short personal list + Add Workout | No own exercises, only fixed workout types and "Other" | – | – | spec 13 [AP1] |

**What MOVA takes from it:**
1. **Own exercises get their own place** ("YOURS", like Fitbod's "Added By Me" and StrengthLog's "My exercises"), reachable from the profile area (Me), as in Hevy.
2. **Type is the one thing that locks** (Hevy), but only once sets exist: before that a typo should be fixable (Q3).
3. **History is never deleted by accident.** StrengthLog refuses to delete logged exercises without moving the data; MOVA does the same without the move (Q2 A) and offers archive instead.
4. Management sits **behind one EDIT button on the exercise**, not as a list of swipe actions (every action stays a button, PLAN §6.2).

---

## 4. Proposal

### 4.1 Must have (1.7.0)

| # | What | Why |
|---|---|---|
| M1 | Me → EXERCISES as **LATEST card (3 rows) + FAVOURITES, YOURS, ALL EXERCISES tiles** (Q4) | Readable at a glance, no chips, no long list; same box language as the picker |
| M2 | **+ NEW** on Me and **+ NEW EXERCISE** in YOURS → **New exercise** sheet | Create without starting a workout |
| M3 | **YOURS** view in the Exercises sheet: all own exercises A–Z, ARCHIVED section below | One home for your own exercises; archived ones are found where you look for them |
| M4 | **Edit exercise** sheet (from the detail's EDIT button): name, muscle group, type while never logged, "+ kg possible" on | Management at the top of the detail, not below the history |
| M5 | **ARCHIVE / RESTORE** in the edit sheet; **RESTORE** also at the top of an archived exercise's detail | Restore is the common action on an archived exercise |
| M6 | **DELETE** only while never logged (Q2 A), with a two-tap confirm; removes it from routines and favourites | Fixes mistakes without touching history |
| M7 | **Form without chips:** TYPE, DISTANCE, MUSCLE GROUP as radio tiles (also in the picker's inline create) | The last chip walls of the exercise flow |
| M8 | Name clash with an **archived** exercise → message with **RESTORE IT** | Today it says "already exists" about something you can't see |

### 4.2 Should have (1.7.0 if the budget holds, else 1.7.x)

| # | What |
|---|---|
| S1 | Search in the Exercises sheet with no result → **CREATE "…"** (as in the picker), opening New exercise with the name filled and, from a group view, that group preselected |
| S2 | A new exercise arrives in YOURS with a short highlight (A6) and a live-region message "Created Kettlebell swing" |
| S3 | YOURS rows show what they are: "Chest · Weights · 6 sessions" (group + type, because YOURS mixes groups) |

### 4.3 What each action does to history, records, crew and Wrapped (D1)

All MOVA stats are computed **at read time** from `workout_sets` joined to `exercises` (decisions 2026-12-18, 2026-12-21). So:

| Action | Past workouts | Records / chart | Crew | Wrapped | Routines | Favourites |
|---|---|---|---|---|---|---|
| **Rename** | Show the new name (workout cards, detail, summary of past workouts) | Unchanged (by id) | Nothing: crew never sees own names | New name (e.g. "favourite exercise") | New name | Kept |
| **Change muscle group** | Auto titles and muscle tags of past workouts use the new group | Unchanged | MUSCLE GROUPS of past weeks move to the new group (crew DAYS: catalogue groups only, spec 17 Q2) | Muscle-group slides use the new group | Unchanged | Kept |
| **Change type** (never logged only) | None exist | None exist | Nothing | Nothing | Routines start it with the new type's inputs | Kept |
| **Archive** | Unchanged | Unchanged | Unchanged (sets still count) | Unchanged | Routines start without it (as today) | Kept, hidden (spec 13 §6.5.3) |
| **Restore** | Unchanged | Unchanged | Unchanged | Unchanged | Back in its routines | Visible again |
| **Delete** (never logged only) | None exist | None exist | Nothing (no sets) | Nothing | **Removed** from every routine | Removed (FK cascade) |

Rename and regroup changing past views is **intended** (you are correcting the exercise, not a single workout) and is said once in the edit sheet: "Changes show in all your past workouts."

### 4.4 Nice to have (later, not in 1.7.0)
- N1 **Merge** an own exercise into another one (Q2 C).
- ~~N2 Hide global exercises~~ (Q5: dropped by the user).
- N3 **Duplicate** a global exercise as your own (Hevy), e.g. "Bench press (close grip)".
- N4 Notes per own exercise (machine settings, seat height).

---

## 5. User flows

### 5.1 See what you trained, open an exercise
Me → EXERCISES → LATEST shows Bench press, Running, Squat → tap **Squat** → exercise detail (unchanged). An older one: **ALL EXERCISES** tile → LEGS box → row.

### 5.2 Create an exercise from Me
Me → **+ NEW** → New exercise sheet: type "Kettlebell swing" → TYPE stays WEIGHTS → MUSCLE GROUP tile **GLUTES** → **CREATE** → the sheet closes back to Me; live region "Created Kettlebell swing"; the YOURS tile now reads 5. (From YOURS: **+ NEW EXERCISE** → same sheet → CREATE → back in YOURS, the new row highlighted, S2.)

### 5.3 Fix a typo right after creating
Me → YOURS → "Kettlebel swing" → detail → **EDIT** → fix the name, switch TYPE to BODYWEIGHT (allowed: never logged) → **SAVE** → back in the detail with the new name.

### 5.4 Archive and restore
- Archive: detail → EDIT → **ARCHIVE** → "TAP AGAIN TO ARCHIVE" → tap → back in the detail, ARCHIVED tag + RESTORE at the top.
- Restore: Me → **YOURS** → ARCHIVED section → row → **RESTORE** (top of the detail) → it is back in the picker and its routines.

### 5.5 Delete a mistake
Me → YOURS → "Test" (never logged) → detail → EDIT → **DELETE EXERCISE** → "TAP AGAIN · ALSO LEAVES 1 ROUTINE" → tap → the sheet swaps to YOURS; live region "Deleted Test".
A logged exercise shows no DELETE, only: "Logged in 14 sessions, so it stays. Archive hides it from the picker; your history stays."

### 5.6 Name clash with an archived exercise (M8)
New exercise "Hip thrust" while an archived "Hip thrust" exists → field error "You have an archived exercise with this name." + **RESTORE IT** (secondary s) → restores it and swaps to its detail.

---

## 6. Screens

Only tokens, `type-*` utilities and existing components (`Button`, `ArmedButton`, `TextField`, `Switch`, `SheetBack`, `GroupGrid` styles, `StarButton`, `pressable`, `row-hover`). One chalk-filled primary per view (only the edit / new sheet's SAVE / CREATE). Touch targets ≥ 48 px. **No gold** (nothing here is an achievement). No horizontal scrolling anywhere: every grid track is `minmax(0, 1fr)` (`grid-cols-[repeat(2,minmax(0,1fr))]`, never a bare `1fr` or `grid-cols-2` with nowrap text inside), every tile and box has `min-w-0`, and one-line texts truncate with an ellipsis. A long subtitle such as "Star the ones you use most" must never widen a tile or push + NEW out of the frame (seen in mockup v1, state 2; fixed in the mockup).

### 6.1 Me → EXERCISES (`ExerciseList.tsx`, compact = the reference)

```
 EXERCISES                                  [+ NEW]     ← ghost s, aria-label "New exercise"
 ┌─────────────────────────────────────────────────┐
 │ LATEST                                          │   card, --surface-1
 │ Bench press                              Tue    │
 │ 14 sessions · best 102.5 × 3                    │
 │─────────────────────────────────────────────────│   1 px --line
 │ Running                                  Mon    │
 │ 8 sessions · longest 12.10 km                   │
 │─────────────────────────────────────────────────│
 │ Squat                                 15 Dec    │
 │ 11 sessions · best 120 × 5                      │
 └─────────────────────────────────────────────────┘
 ┌───────────────────────┐ ┌───────────────────────┐
 │ FAVOURITES          3 │ │ YOURS               4 │   tiles, --surface-1, radius-l, min-h 88
 │ Bench press · Running │ │ 1 archived            │
 └───────────────────────┘ └───────────────────────┘
 ┌─────────────────────────────────────────────────┐
 │ ALL EXERCISES                                64 │   wide tile
 │ 23 trained · by muscle group                  › │
 └─────────────────────────────────────────────────┘
```

| Part | Spec |
|---|---|
| Heading row | `display-s` "EXERCISES" left; **+ NEW** `ghost s` right (48 px hit area, `aria-label="New exercise"`) → `openSheet('exercise-new')` |
| LATEST card | Static `card` `--surface-1`, radius-l, padding `--card-pad` horizontally. Top: `label` `--text-mid` "LATEST" (an `<h3>`). Rows: the **3** latest trained exercises (spec 07 §4.3 order; **5 on medium and expanded**, Q4). Each row a full-width `<button>` (min-h 56, `pressable` with `--press-scale: 1` like SETUP rows, press/hover `--surface-2`), name `title-s` + YOURS `label-s`, meta `body-s` `--text-low` (`exerciseMeta`, unchanged), relative date `body-s` `--text-low` right. Rows separated by 1 px `--line` → `openSheet('exercise', id)` |
| LATEST empty | No trained exercise: the card holds one `body-m` `--text-mid` line "Your exercises show up here after your first workout." (no rows). Tiles stay |
| Tiles grid | `grid-cols-[repeat(2,minmax(0,1fr))]`, tiles `min-w-0`, gap `--stack-gap`. Tile = `<button>` with the box look of `GroupGrid` (radius-l, `px-(--card-pad-compact) py-3`, `pressable` 0.98) but **`--surface-1`** (it sits on `--bg`, not in a sheet), hover / press `--surface-2`. Left: label `display-xs`; under it one `body-s` `--text-low` line (one line, ellipsis). Right column 24 px: count `label` tabular `--text-mid`. Min-h **88 px** (two lines + padding) |
| FAVOURITES tile | Count = favourites among active exercises. Line: first two favourites A–Z joined " · " ("Bench press · Running"), "+n" if more do not fit. At 0: count "0" `--text-low`, line "Star the ones you use most". Tap → Exercises sheet `?view=favourites` (≥ 1) or home (0, where the star hint is) |
| YOURS tile | Count = active own exercises. Line: "n archived" (≥ 1 archived), else "Made by you" (≥ 1 own), else "Create your own" (0). Tap → Exercises sheet `?view=yours` |
| ALL EXERCISES tile | Full width (`col-span-full`), min-h 72. Count = all active exercises. Line: "23 trained · by muscle group" (0 trained: "Browse by muscle group"). Chevron `›` `--text-low` under the count. Tap → Exercises sheet home |
| aria | Tiles: `aria-label="Favourites, 3: Bench press, Running"`, `"Yours, 4 exercises, 1 archived"` (amended 2026-12-28, review 18 S8: the name starts with the visible word), `"All exercises, 64, 23 trained"` |
| Loading | Same boxes as grey placeholders (card with 3 × 56 px bars, 2 tiles, 1 wide tile), `aria-busy`. No layout shift when data arrive |
| Offline, no cache | As today: message + TRY AGAIN instead of card and tiles; + NEW stays (the sheet explains offline) |
| Archived count | From the archived list (`fetchArchivedExercises`) cached as `mova.archivedExercises` (§11); until known the line reads "Made by you" |
| Animation | **None** on Me (spec 13 V8; Me is visited often). Only the existing press feedback |

**Medium and expanded (spec 15 rules):** the block sits where it is today (Me main column). From medium the block is a 2-column grid: **LATEST card left** (`minmax(0, 1fr)`, 5 rows, rows ≤ `--measure`), **tiles stacked right** in one column (`--aside-w` 320 px: FAVOURITES, YOURS, ALL EXERCISES, each full width of that column, min-h 88). No button wider than `--action-max`. Container query on the Me main column, so a narrow medium window (main column < 640 px) falls back to the compact stack. Hover only behind the fine-pointer gate (existing `hover:` variant).

### 6.2 Exercises sheet (`ExercisesSheet.tsx`)

#### 6.2.1 Home view
Unchanged (search, FAVOURITES / hint, group boxes), with two changes:
- After CARDIO (and OTHER, if present) a full-width **YOURS** box (same box look as CARDIO, `--surface-2`): label "YOURS", count of active own exercises, one `body-s` `--text-low` line "1 archived" / "Made by you" / "Create your own". Always shown, also at 0 (that is how members find creation). `data-browse-id="yours"`.
- The **ARCHIVED · n** ghost button is **removed** (archived ones live in YOURS).
- Old links with `?view=archived` open the YOURS view (`viewFromKey('archived')` → `yours`).

#### 6.2.2 YOURS view (new `BrowseView` kind `'yours'`, key `yours`)

```
 [‹ GROUPS]
 YOURS                                        4
 [ + NEW EXERCISE                             ]     ← secondary m, full width
 Cable kickback             ☆                       ← browse row: main button + star (spec 13)
 Glutes · Weights · 6 sessions        Tue  ›
 Hip airplane               ★
 Glutes · Time · not done yet              ›
 Skipping rope              ☆
 Cardio · km · pace · 3 sessions     12 Dec ›
 ARCHIVED · 1                                        ← label --text-low (h3)
 Old machine row
 Back · Weights · 9 sessions · archived    ›        ← no star (spec 13 §6.5.2)
```

| Part | Spec |
|---|---|
| Header | `GroupHeader` "YOURS" + count of active own exercises (`‹ GROUPS` as in every view) |
| NEW | `secondary m` full width "+ NEW EXERCISE" → `exercise-new` with `state.from = { sheet: 'exercises', search: '?view=yours' }` |
| Active rows | Own active exercises **A–Z** (D2: a list you made yourself does not reshuffle, as favourites, spec 13 D2). Browse row of spec 13 §6.2.2 with the star. Meta (S3): "<group or Other> · <type> · n sessions" or "· not done yet"; cardio "Cardio · km · pace · …" |
| ARCHIVED | Only with ≥ 1 archived: `<h3>` `label` `--text-low` "ARCHIVED · n", then archived rows A–Z, no star, meta ends "· archived" |
| Empty | No own exercise at all: `body-m` `--text-mid` "Nothing here yet. Create an exercise for anything the list misses, like a machine at your gym." + the NEW button (already above) |
| Row tap | Detail with `from = { sheet: 'exercises', search: '?view=yours' }` (spec 13 §6.2.2 mechanism) |
| Search | As today; while searching the view's list hides (spec 13 §6.1.7). S1: no result → `CREATE "…"` (`secondary m`) → `exercise-new?name=…` (+ `&group=<key>` from a group view) |

### 6.3 Exercise detail (`ExerciseDetailSheet.tsx`)

| Part | Spec |
|---|---|
| Meta row (own exercise, active) | `YOURS` tag · FAVOURITE chip (unchanged) · **EDIT** (`secondary s`, pencil-free text button, `aria-label="Edit <name>"`) → swap to `exercise-edit/:id` with `from = { sheet: 'exercise', param: id, search: <the detail's own from> }` so ‹ back returns to the detail, which still returns to the right Exercises view |
| Archived own exercise | Under the meta row a one-line `body-s` `--text-mid` "Archived: hidden from the picker and your routines. History stays." + **RESTORE** (`secondary s`) + **EDIT**. RESTORE works in place (no swap): the tag disappears, the FAVOURITE chip appears; live region "Restored <name>" |
| Bottom manage block | **Removed** (moved to the edit sheet) |
| Global exercise | Unchanged (no EDIT) |

### 6.4 New exercise and Edit exercise sheets (new)

| | New exercise | Edit exercise |
|---|---|---|
| Sheet id / path | `exercise-new` / `exercise-new` (query: `name`, `group`, `kind`) | `exercise-edit` / `exercise-edit/:id` |
| Title | "New exercise" | "Edit exercise" |
| Back | `SheetBack` to the origin (Me, YOURS, a group view) | `SheetBack` "‹ EXERCISE" to the detail |
| Lazy | yes, own chunk with the form (prefetched like other sheets) | same chunk |
| Primary | **CREATE** (`primary l`, full width) | **SAVE** (`primary l`, full width; disabled until something changed and the form is valid) |
| Secondary | CANCEL (`ghost m`) = back | CANCEL (`ghost m`) = back |
| Below | – | MANAGE section (§6.4.2) |
| After success | Swap back to the origin (replace); live region "Created <name>"; in YOURS the row gets A6 | Swap back to the detail (replace); live region "Saved" |

#### 6.4.1 The form (shared `ExerciseForm`, replaces `CreateExerciseForm`; the picker's inline create uses it too)

```
 NAME
 [ Kettlebell swing                          ]
 TYPE
 ┌────────────────────┐ ┌────────────────────┐
 │ WEIGHTS          ✓ │ │ BODYWEIGHT         │      radio tiles, 2 × 2
 │ kg × reps          │ │ reps, + kg optional│
 └────────────────────┘ └────────────────────┘
 │ TIME               │ │ CARDIO             │
 │ hold, e.g. plank   │ │ time, distance opt.│
 MUSCLE GROUP
 ┌──────────┐ ┌──────────┐ ┌──────────┐
 │ CHEST    │ │ BACK     │ │ SHOULDERS│                 radio tiles, 3 per row, 48 px
 │ BICEPS   │ │ TRICEPS  │ │ FOREARMS │
 │ CORE     │ │ LEGS     │ │ GLUTES ✓ │
 │ CALVES   │ │ FULL BODY│ │ NONE     │                 NONE = listed under "Other"
 └──────────┘ └──────────┘ └──────────┘
 Changes show in all your past workouts.               ← edit mode only, body-s --text-low
 [               CREATE / SAVE                ]
 [ CANCEL ]
```

| Part | Spec |
|---|---|
| NAME | `TextField` label "Name", max 40, `autoComplete="off"`. Errors: empty → CREATE disabled; duplicate active → "You already have an exercise with this name."; duplicate archived (M8) → "You have an archived exercise with this name." + **RESTORE IT** (`secondary s`) under the field |
| Radio tiles (D3) | A `role="radiogroup"` with `aria-labelledby` the section label (`label` `--text-mid`, `<h3>`); each tile `role="radio"` `aria-checked`, roving tabindex, arrow keys move, Space / Enter select. Look: `--surface-2` (sheet is `--surface-1`), radius-m, min-h 48, label `type-label` `--text-hi`, optional second line `body-s` `--text-low`. **Selected:** `--surface-3` + 2 px inset border `--primary-text` + a 16 px chalk check at the right (shape, not only colour). Not chalk-filled (one primary per view) |
| TYPE | 4 tiles 2 × 2 with a description line (texts above). Default WEIGHTS (or `kind` from the query, e.g. from CARDIO). **Locked** (edit mode, exercise has ≥ 1 saved set, or usage unknown): the grid is replaced by a read-only line `body-m` "Weights" + `body-s` `--text-low` "Fixed: logged in 14 sessions." |
| + kg | Bodyweight only: `Switch` "Extra weight possible (+ kg)". Locked type: still shown; can be turned **on**; when on and locked: disabled with "Can't turn off: sets with extra weight may exist." |
| DISTANCE | Cardio only, unlocked: 4 tiles 2 × 2 (KM · PACE "running, cycling" / KM · SPEED / METRES "swim, row" / NONE "time only"). Locked: read-only line (as today) |
| MUSCLE GROUP | Not for cardio. 12 tiles, 3 per row: the 11 strength groups in `sort_order`, then **NONE** (second line none; `aria-label="None, listed under Other"`). Default: NONE, or `group` from the query. Labels never wrap at 375 px (longest "SHOULDERS", "FULL BODY" in `type-label` ≈ 80 px in a ≈ 103 px tile); at very large text the grid falls back to 2 per row (`repeat(auto-fill, minmax(6.5rem, 1fr))`) |
| Offline | A `body-s` `--text-mid` note above the primary: "You're offline. Creating needs a connection." (or "Saving needs …"); primary disabled; re-enabled on `online` |
| Picker inline create | Same form component in the picker (spec 06 §4.3 flow unchanged: opens after a search without a match, the name filled, `CREATE` adds the new exercise to the selection). It keeps its own `secondary` CREATE there, because the picker's footer already holds the primary START |

#### 6.4.2 MANAGE section (edit sheet only)

Below a 1 px `--line`, `<h3>` `label` `--text-mid` "MANAGE".

| State | Content |
|---|---|
| Active | **ARCHIVE** (`ArmedButton` ghost s, "TAP AGAIN TO ARCHIVE") + `body-s` `--text-low` "Hides it from the picker. Routines start without it. Your history stays." |
| Archived | **RESTORE** (`secondary s`) + "Back in the picker and in its routines." |
| Never logged (both states) | **DELETE EXERCISE** (`ArmedButton` variant `danger` s; armed label "TAP AGAIN TO DELETE"; in routines: "TAP AGAIN · ALSO LEAVES 2 ROUTINES") + `body-s` `--text-low` "Gone for good. Only possible because it was never logged." |
| Logged | No DELETE. `body-s` `--text-low` "Logged in 14 sessions, so it can't be deleted. Archive it instead." |
| Usage unknown (no records cache and offline) or in this device's draft / outbox | No DELETE; "Can't delete right now: it's in an unsaved workout." (draft / outbox) or the offline note |

After ARCHIVE / RESTORE: stay in the edit sheet, the section swaps state, live region "Archived" / "Restored". After DELETE: swap (replace) to `exercises?view=yours`, focus the YOURS heading, live region "Deleted <name>".

---

## 7. Gestures & button alternatives

**No new gestures.** Every new action is a button.

| Interaction | Gesture | Button / keyboard |
|---|---|---|
| Open LATEST row / tile | – | Tap; Enter / Space |
| Create | – | + NEW (Me), + NEW EXERCISE (YOURS), CREATE "…" (search) |
| Edit | – (no long-press, no swipe actions on rows) | EDIT in the detail |
| Archive / delete | – (no swipe-to-delete) | ARCHIVE, DELETE EXERCISE (two taps each) |
| Restore | – | RESTORE (detail top, edit sheet), RESTORE IT (name clash) |
| Pick a type / group tile | – | Tap; arrow keys inside the radio group, Space / Enter |
| Close any sheet | Swipe down (spec 02 §6) | ✕, Esc, scrim, browser back, ‹ back |

---

## 8. Animations

Tokens only (`src/lib/motion.ts`, `tokens.css`). Transform and opacity only. Me stays still (spec 13 V8).

| # | What | Trigger | Properties | Duration | Easing | Reduced motion |
|---|---|---|---|---|---|---|
| A1 | Exercises sheet home ⇄ YOURS | YOURS box, ‹ GROUPS | Existing V1 (opacity + `x` `browse.shiftX`) | `base` | `snappy` | opacity only, `fast` |
| A2 | Detail ⇄ edit, origin ⇄ new, edit → YOURS after delete | EDIT, ‹ back, CREATE, SAVE, DELETE | Existing sheet swap M14 (body opacity crossfade) | `fast` | `snappy` | same |
| A3 | Radio tile selected | Tap / key | `background-color`, `border-color` (colour only); the check glyph opacity 0 → 1 + `scale` 0.9 → 1 (origin: glyph centre) | `fast` | `ease` (colour, Tailwind default) / `snappy` (check) | colour change only, check appears at once |
| A4 | Tile / row press | Touch | Existing `pressable` (tiles 0.98, card rows no scale) | `press` in / `fast` out | `snappy` | colour only (existing) |
| A5 | ARCHIVE / DELETE armed | First tap | Existing `ArmedButton` label morph | existing | existing | existing |
| A6 | New row arrives in YOURS (S2) | Return after CREATE | Row: opacity 0 → 1 and `y` 8 px → 0, then its background `--surface-2` → transparent over `slow` (colour) | `base` (move), `slow` (colour) | `snappy` / `ease` | opacity only, no move; colour fade kept |
| A7 | Archived ↔ active in the edit sheet's MANAGE | ARCHIVE / RESTORE done | Text swap, **not animated** (the live region says it) | – | – | – |
| A8 | Detail RESTORE | Tap | ARCHIVED tag removed at once; FAVOURITE chip appears with V9's enter (opacity + `scale` `starFrom` → 1) | `fast` | `snappy` | instant |
| – | Me tiles, LATEST, counts | – | **None** (frequent screen) | – | – | – |

Why A6 only: a new row in an A–Z list can land anywhere; the highlight tells you where it went (orientation). Everything else is frequent or already has motion.

---

## 9. Data model

Migration **`supabase/migrations/20261223001200_manage_own_exercises.sql`** (run after spec 17's `…001100`). Purely additive.

### 9.1 Column grants
```sql
-- Type columns become updatable for own rows; the guard below keeps logged exercises fixed.
grant update (kind, allows_added_weight, cardio_metric) on public.exercises to authenticated;
```
`muscle_group` is already updatable. Switching to / from cardio sends `kind`, `muscle_group` and `cardio_metric` in **one** update, so the existing checks (`exercises_cardio_metric_matches_kind`, `exercises_cardio_group`, `not allows_added_weight or kind = 'bodyweight'`) hold.

### 9.2 Guard trigger
```sql
create or replace function private.exercise_type_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  -- Only a change of what sets are stored as needs the check
  if new.kind is distinct from old.kind
     or new.cardio_metric is distinct from old.cardio_metric
     or (old.allows_added_weight and not new.allows_added_weight) then
    if exists (select 1 from public.workout_sets s where s.exercise_id = old.id) then
      raise exception 'exercise_type_locked' using errcode = 'P0001';
    end if;
  end if;
  return new;
end $$;

create trigger exercises_type_guard
  before update of kind, cardio_metric, allows_added_weight on public.exercises
  for each row execute function private.exercise_type_guard();
```
`security definer` so the check sees every set regardless of RLS (sets of an own exercise can only be the owner's anyway, the set trigger enforces it). Turning "+ kg" **on** is always allowed. The 1.6.0 client never updates these columns, so the trigger never fires for it. Lives in schema `private` (not exposed by the API, decision 2026-12-21); `revoke all … from public` on it.

### 9.3 `delete_own_exercise`
```sql
create or replace function public.delete_own_exercise(p_exercise_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_owner uuid;
begin
  if (select auth.uid()) is null or p_exercise_id is null then
    raise exception 'invalid_request' using errcode = '22023';
  end if;
  -- Lock the row so a parallel save cannot add a set between the check and the delete
  select e.user_id into v_owner from public.exercises e where e.id = p_exercise_id for update;
  if not found or v_owner is distinct from (select auth.uid()) then
    return;  -- gone already, global, or someone else's: nothing to do, nothing revealed
  end if;
  if exists (select 1 from public.workout_sets s where s.exercise_id = p_exercise_id) then
    raise exception 'exercise_in_use' using errcode = 'P0001';
  end if;
  delete from public.routine_exercises where exercise_id = p_exercise_id and user_id = (select auth.uid());
  delete from public.exercises where id = p_exercise_id;   -- favourites go by FK cascade
end $$;

revoke all on function public.delete_own_exercise(uuid) from public, anon;
grant execute on function public.delete_own_exercise(uuid) to authenticated;
```
- **Idempotent** (the second call returns quietly), so a retry after a timeout is safe.
- **No `delete` grant on the table**: REST `DELETE /exercises` stays refused.
- Routines may keep a gap in `position` after a removal; the routine editor renumbers on its next save (check in build step 1, §14). A routine left with 0 exercises stays and shows its existing empty state.

### 9.4 Client types and caches
- `database.types.ts`: add `delete_own_exercise` and the three updatable columns.
- `catalog.ts`: `updateExercise` takes an optional `{ kind, allowsAddedWeight, cardioMetric }`; new `deleteOwnExercise(userId, id)` (removes it from `mova.exercises`, `mova.favourites`, the favourites queue, picker memory and the cached routines); new cache `mova.archivedExercises` (per user, written by `fetchArchivedExercises`, cleared on logout with the other caches).
- Error mapping: `P0001 exercise_type_locked` → "This exercise was just logged, so its type is fixed now." and the form reloads usage; `P0001 exercise_in_use` → "It was just logged, so it can't be deleted. Archive it instead."; network → "Couldn't save. Check your connection."

### 9.5 Shared database and the live 1.6.0 client
- 1.6.0 sends `update (name, muscle_group)` and `update (archived_at)` only: unaffected by the new grants and the trigger.
- An exercise deleted or retyped on 1.7.0 may still be in a **1.6.0 cache or draft on another device**. Picking it there and saving makes `save_workout` refuse with `exercise_not_found` / a kind mismatch; the workout stays in that device's outbox as "rejected" (existing behaviour, spec 06 §10) and can be fixed by removing the exercise. Accepted: it needs the same member, two devices, an exercise that was never logged, and a workout started on the other device in between. The 1.7.0 client blocks delete / retype when the exercise is in **this** device's draft or outbox (§6.4.2).
- Migration timing: run it once the coder is done, before the staging iPhone test (same pattern as spec 17 Q3). 1.6.0 does not notice it.
- Rollback: `drop trigger exercises_type_guard on public.exercises; drop function private.exercise_type_guard(); drop function public.delete_own_exercise(uuid); revoke update (kind, allows_added_weight, cardio_metric) on public.exercises from authenticated;`

---

## 10. RLS and security

| Path | Who | Guard |
|---|---|---|
| Read exercises | own + global | unchanged policy |
| Update name / group / archive | own | unchanged policy + grants |
| Update type columns | own, never logged | "own exercises updatable" (globals and others' rows match no row → 0 rows updated) + `exercises_type_guard` |
| Delete | own, never logged | only `delete_own_exercise` (`security definer`, `search_path = ''`, owner check by `auth.uid()`, `for update` lock, no table grant) |
| Favourites / routines of the deleted exercise | own | deleted inside the function, scoped to `auth.uid()` (routines) or by FK cascade (favourites) |
| Crew / Wrapped | – | no change; never see own names (crew) |

No admin exception. `anon` cannot execute the function.

### 10.1 Smoke-test additions (`supabase/snippets/smoke_test_all_in_one.sql`, block "ME")

| ID | Check |
|---|---|
| ME1 | A (member) creates an own weighted exercise, changes it to bodyweight with `allows_added_weight` → 1 row updated |
| ME2 | A logs a set of it (via `save_workout`), then tries `kind = 'timed'` → `P0001 exercise_type_locked`, row unchanged |
| ME3 | Same exercise: `allows_added_weight` false → true allowed; true → false refused (`P0001`) |
| ME4 | A changes an unused own strength exercise to cardio in one update (`kind`, `muscle_group = 'cardio'`, `cardio_metric = 'km_pace'`) → OK; without `muscle_group` → check violation |
| ME5 | A updates `kind` of a **global** exercise and of **B's** own exercise → 0 rows updated |
| ME6 | A favourites an unused own exercise and adds it to a routine, then `delete_own_exercise` → exercise, favourite row and routine row gone |
| ME7 | `delete_own_exercise` on a logged own exercise → `P0001 exercise_in_use`, row intact |
| ME8 | A calls it on B's exercise and on a global one → returns, both rows intact |
| ME9 | Calling it twice → second call returns quietly |
| ME10 | `has_function_privilege('anon', 'public.delete_own_exercise(uuid)', 'EXECUTE')` = false; `has_table_privilege('authenticated', 'public.exercises', 'DELETE')` = false |
| ME11 | `private.exercise_type_guard` not executable by `authenticated` directly (only as trigger) |

---

## 11. State and data flow (client)

| Data | Source | Notes |
|---|---|---|
| Active catalog | `mova.exercises` (unchanged) | Own active = `rows.filter(r => r.userId)` |
| Archived own | `fetchArchivedExercises` → new cache `mova.archivedExercises` | Read when Me mounts (once per session, with the records refresh) and when the Exercises sheet opens; updated locally on archive / restore / delete |
| Usage (sessions) | `mova.records` (`sessionCount`) | Decides locked type / DELETE in the UI; the **server is the authority** (trigger, function). Unknown (no cache, offline) → treated as logged |
| In use on this device | draft (`mova.workoutDraft`) + outbox | Blocks delete and retype |
| Routines using it | cached routines | For "ALSO LEAVES 2 ROUTINES"; after delete the routines cache is refreshed |

---

## 12. Edge cases

| Case | Behaviour |
|---|---|
| Rename to the name of another own exercise (active or archived) | Field error (archived: + RESTORE IT); server `23505` mapped the same way |
| Rename to a global exercise's name | Allowed (unique per owner, as today) |
| Exercise logged on another device after this device loaded its usage | Type change / delete refused by the server (`P0001`), message, the form reloads and shows the locked state |
| Delete while offline | DELETE disabled with the offline note (never queued: a queued delete could hit an exercise that gets logged meanwhile) |
| Archive / restore / edit while offline | Disabled with the offline note (as today: "Can't change exercises offline") |
| Deleting the only exercise of a routine | Allowed; the confirm label says it; the routine stays empty |
| Deleted exercise in this device's picker memory (spec 13 Q5) | Removed from the memory on delete |
| Favourites queue holds an op for a deleted exercise | Server refuses (`42501`), dropped silently (spec 13 §6.5.4 step 6) |
| Cardio exercise | Muscle group section hidden; DISTANCE tiles while never logged; in YOURS and LOG CARDIO's YOURS group |
| A type change makes a routine's target inputs different | Fine: routines store exercise ids and set counts only |
| Archived exercise opened from a past workout | Detail shows ARCHIVED + RESTORE (as today plus RESTORE at the top) |
| Many own exercises (30+) | YOURS is A–Z with search above; no paging needed at MOVA's scale |
| Exercise gone (deleted on another device) and its detail URL opened | "This exercise doesn't exist anymore." (existing) |
| Very large text (Dynamic Type not supported yet, browser zoom 200 %) | Tiles grow in height, labels may wrap at `overflow-wrap: anywhere`; muscle tiles fall back to 2 per row |

---

## 13. Accessibility

- Tiles and rows are buttons with full accessible names (§6.1). Headings: EXERCISES `h2`, LATEST `h3`; YOURS view heading focusable (spec 13 §6.1.9).
- Radio tiles are real radio groups (keyboard, `aria-checked`), selected state carries a check shape, not colour only.
- Every result is announced in one polite live region: Created / Saved / Archived / Restored / Deleted <name>.
- Contrast: spec 01 §3.4 allows small `--text-low` only on `--bg` / `--surface-1`. Me's tiles are `--surface-1` (fine). Box second lines **inside sheets** sit on `--surface-2`, as spec 13's "n TRAINED" already does: #8F8A7F on #21201D ≈ 4.8 : 1, which passes AA for `body-s`; the review re-checks it. Radio tile second lines use the same pair.
- DELETE uses the danger look (tinted background, danger text) and the two-tap confirm; never colour alone.

---

## 14. Build order

1. **Read-only checks** (no code): routine editor and Today handle a position gap and an empty routine; `useRecords` gives `sessionCount` for own exercises; note results in the PR.
2. Migration + `database.types.ts` + smoke block ME (run on the shared DB only after step 7, §9.5).
3. `ExerciseForm` with radio tiles (replaces `CreateExerciseForm`; picker inline create switches to it, behaviour unchanged).
4. Sheets `exercise-new`, `exercise-edit/:id` (+ MANAGE section, error mapping, offline, draft / outbox check). `LINKS.md` rows.
5. Detail: EDIT, archived banner + RESTORE; remove the bottom manage block.
6. Exercises sheet: YOURS box + YOURS view, `archived` key → `yours`, ARCHIVED button removed, S1 CREATE "…", S2 highlight.
7. Me: LATEST card + tiles, + NEW, archived cache, medium / expanded grid.
8. Tests (unit: tile lines, usage / lock rules, `viewFromKey`), compact check, advisor review.

## 15. Overlaps with spec 17 (1.6.1, written in parallel)

- **08 N8 / spec 17 Q2:** spec 17 keeps crew DAYS to catalogue groups (no "Other"). This spec makes NONE a visible choice; the NONE tile's label says "listed under Other", which is true for Me, the picker and crew MUSCLE GROUPS. If spec 17 is changed to show "Other" in DAYS, nothing here changes.
- **Migrations:** spec 17 adds `20261223001100_exercise_progress_bw_once.sql`; this spec's file is `…001200` and must run after it. No shared object.
- **Files:** spec 17 touches `ExerciseChart.tsx` (inside the detail sheet) and `StatsDashboard.tsx`; this spec changes `ExerciseDetailSheet.tsx` around them, not the chart. Branch `feature/me-exercises` starts from `staging` **after** 1.6.1 is merged to avoid conflicts.
- Smoke test file: both add blocks (EP, ME); ME goes after EP.

## 16. Bundle impact

| Chunk | Budget |
|---|---|
| `/today` entry (Me panel is eager, spec 10) | **≤ +1.5 kB gzip**: the new Me block (tiles, card, archived cache). No form code in the entry |
| New lazy chunk "exercise form" (`exercise-new`, `exercise-edit`, picker inline create) | Replaces the existing lazy `CreateExerciseForm` chunk; ≤ +3 kB over it → **≤ +6.5 kB** (amended 2026-12-28 by the user: the form logic moved out of the entry into this lazy, prefetched code; measured about +6.1 kB) |
| Exercises sheet, detail sheet (lazy) | ≤ +1.5 kB each |
| No new dependency. No chunk > 500 kB |

## 17. Acceptance criteria

1. Me → EXERCISES at 390 × 844 shows heading + NEW, LATEST with 3 rows, FAVOURITES and YOURS tiles, ALL EXERCISES tile; total height ≤ 560 px; no chip, no horizontal scroll.
2. Medium / expanded: LATEST (5 rows) left, three tiles stacked right; narrow main column falls back to the stack.
3. Each tile opens the Exercises sheet in the stated view; ‹ GROUPS from there goes home; a detail opened from YOURS comes back to YOURS.
4. YOURS lists every own exercise A–Z, archived ones under ARCHIVED · n; the old `?view=archived` opens YOURS.
5. + NEW (Me) and + NEW EXERCISE (YOURS) open New exercise; CREATE returns to the origin, the exercise is in the picker at once (catalog cache) and offline later.
6. The form has no chips; TYPE, DISTANCE and MUSCLE GROUP are keyboard-operable radio groups; the picker's inline create uses the same form and still adds the exercise to the selection.
7. EDIT is at the top of an own exercise's detail; the bottom manage block is gone.
8. Type can be changed only while never logged; the server refuses it otherwise (ME2) and the UI then shows the locked state.
9. DELETE appears only for never-logged exercises that are not in this device's draft / outbox, confirms with two taps, removes routine and favourite rows (ME6) and lands in YOURS.
10. Name clash with an archived exercise offers RESTORE IT.
11. All results are announced; all animations follow §8 including reduced motion; Me itself has no animation.
12. Smoke ME1–ME11 PASS before and after the 1.6.0 regression check; the 1.6.0 client (production) still renames, regroups, archives and logs as before.
13. Bundle within §16.

## 18. Test checklist

**iPhone (staging):** Me block layout and height · each tile → right view → back · create from Me (online), then offline (disabled note) · fix a typo + type on a new exercise · log one set of it, then EDIT shows the type locked and no DELETE · archive → not in picker → YOURS → RESTORE · delete a never-logged exercise that is in a routine → routine still opens · name clash with an archived one → RESTORE IT · picker inline create still works and adds to the selection · reduced motion on (Settings → Accessibility → Motion): A1, A3, A6 fall back · VoiceOver: tiles, radio tiles, live messages.

**Desktop (staging, ≥ 1280 and 768–1279):** Me two-column block, hover on tiles only with a mouse · side sheet 560: YOURS box in the 3-column grid, form tiles (muscle 3 per row) · keyboard: Tab order tiles → sheet, arrow keys in radio groups, Esc closes, focus returns to the opener.

**Compact check (GitHub Actions):** Me and the Exercises sheet are **expected** to differ from the 1.6.0 baseline (intentional change); move the baseline to tag `v1.6.1` and list the expected screens in the PR. Every other screen: 0 differing pixels.

---

## 19. Sources

- [HV3] Hevy help: How to create, edit and duplicate custom exercises – https://help.hevyapp.com/hc/en-us/articles/34264544382615-How-to-Create-Edit-and-Duplicate-Custom-Exercises-in-Hevy
- [HV4] Hevy help: Exercise library, 400+ exercises and custom exercises – https://help.hevyapp.com/hc/en-us/articles/35688251991575-Hevy-Exercise-Library-400-Exercises-and-Custom-Exercises
- [SL2] StrengthLog help: How do I change / delete an exercise – https://help.strengthlog.com/help-article/how-do-i-change-delete-an-exercise/
- [FB2] Fitbod help: custom exercises (create, "Added By Me", delete) – https://help.fitbod.me/hc/en-us/articles/28062570249623
- [ST1], [AP1]: see spec 13 §21.
