# Spec 13 – Exercise browsing, favourites and a calmer Me

> Status: **Approved v2 (user, 2026-12-22).** The user answered all §0 questions of Draft v1 on 2026-12-22 (decisions in **§0**). v2 changes: decisions folded into the body; **favourites now** (Q9, against the advisor's "later"): new owner-only table `exercise_favourites` + RPC `set_exercise_favourite` (§6.5, §9, §10, §18); **LOG CARDIO's activity selection reworked** by the same principles (L1, §2.4, §4.4, §6.6), replacing the Draft v1 line "LOG CARDIO stays unchanged"; Q4 B / Q5 "no" branches removed; bundle budget, acceptance criteria, smoke tests, iPhone checklist and build order updated. Nothing is open.
> Author: advisor · Date: 2026-12-22 (v1, v2) · Branch: `feature/exercise-browsing` (from `staging`) · Release: **1.4.0** (MINOR, feature)
> Sources: `CLAUDE.md` · PLAN.md §1, §4, §6, §7.1, §9.1, §10, §14 · `docs/NEXT.md` · `docs/decisions.md` · specs 01 (§5.3 type, §6 spacing / touch, §7 motion, §8 components), 02 (§6.1 sheets one level, swap), 03 (tiers, side sheet), 06 (§4.3 start sheet, §7.3 seed, §10 outbox), 07 (§0.2 routines optional, §3.1 sheet swaps, §4.3 Me, §4.12 dashboard, §6 D3, §8 RLS pattern), 08 (§8.3 crew privacy), 12 (§3 cardio catalog, §6.1 LOG CARDIO, §6.4 Me) · code: `src/features/exercises/ExercisePicker.tsx`, `StartFrom.tsx`, `useCatalog.ts`, `catalog.ts`, `types.ts`, `src/features/workouts/StartSheet.tsx`, `OutboxSync.tsx`, `outbox.ts`, `localData.ts`, `src/features/routines/RoutineEditorSheet.tsx`, `src/features/me/MePanel.tsx`, `src/features/progress/ExerciseList.tsx`, `ExerciseDetailSheet.tsx`, `useRecords.ts`, `src/features/profile/ProfileSheet.tsx`, `src/features/cardio/CardioSheet.tsx`, `src/features/crew/CrewPanel.tsx`, `MemberSheet.tsx`, `src/app/sheets.ts`, `SheetHost.tsx`, `src/components/Card.tsx`, `src/lib/cacheStore.ts`, `src/lib/motion.ts` · migrations `20261217000400_focus_flow.sql`, `20261218000500_progress_goals.sql` (owner-only table pattern), `20261222000900_cardio.sql` · `supabase/snippets/smoke_test_all_in_one.sql` · web research §3 (sources in §21).
> User feedback (2026-12-22, translated): (1) the exercise picker after START WORKOUT: search and REPEAT LAST are fine, but the muscle-group chip row is cumbersome and the list below it is very long; idea: categories, e.g. "bento boxes". (2) Me → exercises at the bottom: gets too long; SHOW ALL EXERCISES is again one endless list. (3) Me → Profile, Weekly goal, Routines, Body weight, Invites get lost between the stats and the exercises; wants a clearer separation. (4, answers to Draft v1) favourites now; LOG CARDIO's activity row must follow the same principles.

---

## 0. Decisions (user, 2026-12-22)

All questions of Draft v1 were answered on 2026-12-22. Q1–Q8 as recommended; **Q9 changed** (favourites now, not later); the advisor's line "LOG CARDIO stays unchanged" was **rejected** (L1). Nothing is open.

| # | Topic | Decision | Why | Sections |
|---|---|---|---|---|
| Q1 | Exercise list after START WORKOUT | **Boxes:** one box per muscle group (CHEST, BACK, …, CARDIO). Tap a box → only that group's exercises | All 12 groups visible at once, no sideways scrolling; a group has only 2–10 exercises, so every exercise is 2 taps away without typing | §4.1, §6.1 |
| Q2 | Above the boxes | **MOST USED:** your 5 most used exercises of the last 3 months (91 days). With favourites (Q9), FAVOURITES sits above it and MOST USED skips exercises that are already favourites (still up to 5) | Your staple exercises stay in a stable place; RECENT would mostly repeat REPEAT LAST | §6.1.2, §6.1.3 |
| Q3 | Order of the boxes | **Always the same order** (`muscle_groups.sort_order`, CARDIO last) | You learn where a box is; moving boxes make you search again (Garmin complaint, §3.3) | §6.1.4 |
| Q4 | Order inside a box | **Done exercises first (most sessions first), then "NOT DONE YET" A–Z** | Your usual exercises are at the top; the rest stays easy to find | §6.1.5, §6.2.2 |
| Q5 | Picks after an accidental close | **Kept in memory** until START / ADD, logout or the app is closed (reload) | A swipe down or the iPhone back swipe would otherwise throw away 4–5 picks. Routines are still never pre-selected (spec 07 §0.2) | §6.1.8 |
| Q6 | Me → exercises | **Me shows the 5 latest exercises + ALL EXERCISES**, which opens an **Exercises** sheet with the same boxes | Me stays short; one pattern for picker and Me | §4.2, §6.2 |
| Q7 | Profile, goal, routines, body weight, invites | **SETUP block on Me** (Weekly goal, Routines, Body weight) + **gear → Settings** (Profile, app settings, Invites) and a SETTINGS button at the end of Me | Training things stay visible but grouped; rare settings go behind the gear like Strava and Hevy | §4.3, §6.3, §6.4 |
| Q8 | Name of that screen | **"Settings"** | Short; everyone knows the gear. Name, avatar and email stay at its top | §6.4 |
| Q9 | Favourites | **Now** (user, against the advisor's "later"). A star on an exercise. Private, owner-only table `exercise_favourites`; set with a **FAVOURITE** button (never gesture-only); shown as a **FAVOURITES** section above MOST USED in the picker and the Exercises sheet, marked ★ in group views, first in LOG CARDIO's quick activities; works offline through a small queue; never visible to the crew | The user wants a fixed personal shortlist that does not depend on usage counts | §6.5, §9, §10, §11.3, §18 |
| L1 | LOG CARDIO activity selection | **Reworked by the same principles** (user rejected "stays unchanged"): no horizontal scroll; up to 4 **quick activities** (favourites, then most used, the preselected one always included) + **ALL ACTIVITIES**, which shows all activities **grouped** (ON FOOT, BIKE & SWIM, MACHINES, WORKOUTS, YOURS); any activity in ≤ 2 taps. **Fast path kept:** last activity preselected, ~5 taps for new values, 2 when repeating | Consistency with the picker; 10 global + own activities in one sideways row hid most of them | §2.4, §4.4, §6.6 |

**Decided by the advisor, accepted by the user:** no body diagram as the main picker (§3.3); no A–Z letter bar (§3.3); no new gestures, everything new is a button (§7).

**Decided by the advisor in v2 (details of Q9 / L1, inside the approved direction):**

| # | Topic | Decision | Why |
|---|---|---|---|
| D1 | Where you star | **Exercise detail sheet** (FAVOURITE toggle button) and **Exercises sheet rows** (star button per row). **Not** on picker rows | Picker rows already have one trailing control (the selection circle); a second one next to it invites mis-taps while picking with sweaty fingers. Browse mode has no selection, so a star fits there |
| D2 | Order of favourites | **A–Z**, never by usage | A shortlist you made yourself should not reshuffle (same reason as Q3) |
| D3 | How many favourites on the picker's home view | **Up to 5**, then **ALL FAVOURITES · n** (a view like a group). No limit on how many you can star | Keeps the boxes within about one screen of scrolling |
| D4 | Star colour | **Chalk** (filled `--primary` when on, outline `--text-low` when off). **No gold** | Gold is reserved for achievements (PLAN §4.2) |
| D5 | Cardio categories | Client-side by slug: **ON FOOT** (Running, Walking, Hiking), **BIKE & SWIM** (Cycling, Swimming), **MACHINES** (Rowing machine, Elliptical, Stair stepper), **WORKOUTS** (Jump rope, HIIT), **YOURS** (own activities), **MORE** (a future global slug not yet mapped). No database column | Strava groups its sport picker the same way (Foot / Cycle / Water / Strength / Other, §3.7); 10 activities do not justify a schema change |

---

## 1. Goal & scope

**Goal:** finding an exercise is fast and calm. After START WORKOUT you see your favourites, your usual exercises and all muscle groups at once, as big boxes; one tap opens a short list. LOG CARDIO shows your few usual activities as buttons and everything else, grouped, one tap away. Me becomes a short page with three clear parts: your stats, your exercises (short, with a full browser behind one button), and your setup; account and app settings live behind a gear.

**Done when:** on the iPhone (1) a member picks a push day (2 chest, 2 shoulder, 1 triceps exercise) without typing and without any sideways scrolling; (2) every exercise of the catalog is reachable in at most 2 taps from the picker's start view; (3) a starred exercise appears under FAVOURITES in the picker, also after starring it offline; (4) LOG CARDIO selects any activity in at most 2 taps without sideways scrolling, and a repeat run still takes 2 taps; (5) Me ends after the 5 latest exercises, the SETUP block and a SETTINGS button; (6) ALL EXERCISES opens a browser with the same boxes, and an exercise's detail opens from it and goes back to the same group; (7) the gear opens Settings with Profile, crew sharing, workout preferences, password, Invites (admin) and LOG OUT.

| In | Out |
|---|---|
| Picker (start sheet, add sheet `/workout/add`, routine editor): group boxes, group view, FAVOURITES, MOST USED, search unchanged, START FROM unchanged, footer with a one-line summary of the picks, picks kept after an accidental close (Q5) | Star buttons on picker rows (D1) |
| Favourites: table, RPC, offline queue, star in the exercise detail and the Exercises sheet, FAVOURITES sections, ★ marker in group views | Favourites for the crew (never: favourites are private) |
| LOG CARDIO: quick activities + ALL ACTIVITIES grouped view (L1) | Changes to LOG CARDIO's inputs, day chips, SAVE, record moment (spec 12 §6.1 unchanged) |
| Me: 5 latest exercises + ALL EXERCISES; new **Exercises** sheet (browse mode of the same boxes); archived own exercises inside it | Equipment filter (MOVA has no equipment data; would need a schema change) |
| Me: SETUP block (Weekly goal, Routines, Body weight) as one grouped list | Body diagram, A–Z letter bar (§0) |
| Settings: gear in Me's header + SETTINGS row at Me's end → the Profile sheet, renamed "Settings" and grouped into labelled sections; Invites moves into it | Changes to the stats dashboard (spec 07 §4.12, spec 12 §6.5) |
| One shared browsing module for picker, Exercises sheet and LOG CARDIO | Cardio sub-headings inside the picker's CARDIO group view (Q4 order applies there) |

**Data model changes (§9):** one new table `exercise_favourites (user_id, exercise_id, created_at)` and one new function `set_exercise_favourite(uuid, boolean)` in migration `<date>001000_exercise_favourites.sql` (run after 0900). **Purely additive:** no existing table, column, function, policy or grant changes, so the released **1.3.0 client keeps working unchanged** on the shared database (§9.4). MOST USED, "done first" and the quick activities use the existing `exercise_records` cache (`mova.records`) and the catalog cache.

**RLS impact (§10):** the new table is **owner-only** (read, insert, delete own rows; no update; no admin exception; anon nothing). Only global or own exercises can be starred. The RPC is `security invoker`, so RLS applies to it. No crew or Wrapped function reads favourites (smoke test FV6). Everything else reads the same rows through the same rules as today.

---

## 2. Problem analysis: what the code does today

### 2.1 Catalog size (migrations)

| Source | Rows |
|---|---|
| `20261217000400_focus_flow.sql` §7.3 seed | 50 strength exercises in 11 muscle groups: chest 8, back 8, shoulders 5, biceps 3, triceps 3, forearms 2, core 6, legs 9, glutes 2, calves 2, full body 2 |
| `20261222000900_cardio.sql` seed | 10 cardio activities in the group `cardio` (sort 120) |
| Custom exercises | any number per member, with a group or none ("Other") |

**Total: 60 global exercises in 12 groups**, plus customs. Largest group: 10 (cardio), smallest: 2. 12 groups fit on one screen as boxes, and no group list needs scrolling.

### 2.2 Picker (`ExercisePicker.tsx`, used by `StartSheet`, `/workout/add` and the routine editor)

Order top to bottom today:
1. Search field (good, user keeps it).
2. START FROM row (`StartFrom.tsx`): routine chips + REPEAT LAST, only with no search, no filter, nothing selected (good, user keeps it).
3. **Muscle chip row:** ALL + 12 group chips (13 buttons) in **one horizontally scrolling row** on compact (`overflow-x-auto`, wraps only from 768 px). At 390 px roughly the first 3–4 chips are visible; BICEPS … CARDIO are off-screen, **CARDIO is the very last**. Single select, tap again to clear.
4. **RECENT:** up to 8 exercises, most recent first (`lastSets[].date`).
5. **The full catalog**, grouped by muscle group with a heading each, A–Z inside.

**Length:** a new member sees 60 rows (min 56 px) + 12 headings ≈ **3 700 px**, a member with history ≈ 4 200 px, i.e. **about 6 screen heights** inside the sheet. Exercises in RECENT appear twice.

**Why the chips feel cumbersome:** horizontal scrolling is not expected and its cues have weak information scent (NN/g, §3.2); horizontally scrolled tabs hidden by the viewport cost "significant time and effort" (Baymard, §3.2); chip guidance moves to a list once there are more than ~8 values (§3.2). 13 values is past that.

### 2.3 Me (`MePanel.tsx`, `ExerciseList.tsx`)

Order: header → **STATS** dashboard (several screens tall) → **five cards without a heading** (Profile, Weekly goal, Routines, Body weight, Invites for the admin) → **EXERCISES** (the same horizontal chip row, every exercise you ever did, then **SHOW ALL EXERCISES** which appends all never-done and archived ones).

- The cards have no heading, look like the stats cards above them and sit between two long sections, so they read as "more dashboard" (feedback 3).
- **Profile** also holds crew sharing, "Tap to log", "Times and rest timer", password and LOG OUT (`ProfileSheet.tsx`): the app's settings hide behind a card called "Profile".
- The exercise list grows with every new exercise; SHOW ALL turns it into ~60+ rows (feedback 2).

### 2.4 LOG CARDIO activity row (`CardioSheet.tsx`, spec 12 §6.1)

- All cardio activities (10 global + own) sit in **one horizontally scrolling chip row** (`overflow-x-auto`), ordered by **last used date**, then catalog order. At 390 px about 3 chips are visible; the rest are off-screen with the same weak cue as the picker's muscle row (§2.2).
- The order changes after every log (recency), so an activity's position is never learned (Garmin complaint, §3.3).
- No grouping: Running, Rowing machine, HIIT and an own "Skipping rope" sit side by side.
- What works and must stay: the **last used activity is preselected** (2 taps to repeat: LOG CARDIO, SAVE), the form remembers values after an accidental close, the inputs, day chips and SAVE (spec 12 §6.1).

---

## 3. Research

### 3.1 How strong apps let you pick an exercise

| App | Library size | How you find an exercise | Notes | Source |
|---|---|---|---|---|
| **Hevy** | 400+ | Search bar + filter buttons for **equipment** and **target muscles**; add several at once; library also reachable from Profile → Exercises | Filters, not a scrolling chip row | [HV1] |
| **StrengthLog** | 600+ | Start view = **your most used exercises**; "All exercises" split into Strength / Cardio / Mobility, grouped by muscle; tap a **small body image** to filter; sort **A–Z or most used** | "Most used first"; body picker only as a filter | [SL1] |
| **Fitbod** | large | Tabs by muscle group, a Categories tab, own exercises under "Added By Me"; sort **alphabetically or by most logged** | Categories as entry points | [FB1] |
| **JEFIT** | 1 400+ | Select **by muscle** or **by equipment** | Categories first | [JF1] |
| **Apple Workout (watch)** | ~80 types | Short personal list ordered by your use; the rest behind **Add Workout** | Short personal list + full library behind one button | [AP1] |
| **Google Fit** | ~100 types | "Recent" and "most used" lists | Recent + most used | [GF1], [GF2] |
| **Strong** | – | Help center documents creating / hiding / merging exercises, not the picker layout | Not used as evidence | [ST1] |

### 3.2 General guidance on long lists and filters on mobile

- **Sideways scrolling is missed.** "People expect to scroll vertically for additional content, but they don't expect to scroll sideways." [NN1]. On mobile carousels a hurried user may never notice hidden items [NN2].
- **Horizontally scrolled tabs** cost "significant time and effort" when the needed one is off-screen [BM1].
- **Chips are for a few values;** switch to a list picker above about eight [SAP1], [EB1].
- **Alphabetical as the only order** is a weak default; search plus usage order is better [EB1].
- **Settings:** "Put general, infrequently changed settings in your custom settings area"; task-specific options stay on the screen they affect [AP3].

### 3.3 Patterns evaluated for MOVA

| Pattern | Fit for 60 exercises / 12 groups | Verdict |
|---|---|---|
| **Category tiles ("bento") + drill-in** | 12 groups visible at once; each group ≤ 10 rows; 2 taps to any exercise | **Chosen** (Q1). Uniform tiles, fixed order: bento layouts "don't stack gracefully" on small screens [BG1], so one tile size + a full-width CARDIO tile |
| Accordion | Several open groups get long again | Not chosen |
| Filter panel + long list (Hevy) | Built for 400+ items and 2 filter dimensions | Not chosen |
| Search-first only | Stays at the top, not alone | Kept |
| Recent / most used on top | Strong evidence (StrengthLog, Fitbod, Apple, Google) | **MOST USED** (Q2) |
| Stable vs. usage-based order | Garmin user on recency sorting: "everything will always be at a different position every-time" [GR1] | Fixed tile order (Q3); usage order only in short lists (MOST USED, inside a group, quick cardio activities) |
| A–Z index bar | Apple: avoid an index when rows have trailing controls [AP2] | Not used |
| Body diagram | Tiny targets for forearms / calves at 375 px, no place for cardio, weak with VoiceOver | Not used |
| Favourites | Requested by users of several apps [GR2] | **Now** (Q9) |

### 3.4 What MOVA takes from it

1. **Show all categories at once**, never in a sideways row.
2. **A short personal list first:** FAVOURITES (chosen by you) + MOST USED (from your data).
3. **Stable positions** for everything learned by place: fixed tile order, favourites A–Z; usage order only where the list is short.
4. **Same pattern in picker, Me and LOG CARDIO:** learn once.

### 3.5 Where apps put settings

| App | Profile / stats screen | Settings |
|---|---|---|
| **Strava** | "You" tab with stats and profile | Gear icon in the upper right of the You tab [SV1] |
| **Hevy** | Profile tab holds Statistics, Exercises, Measures, Calendar | Gear icon top right of Profile [HV2] |
| **Garmin Connect** | Home with customizable cards | More → Settings [GC1] |
| **Apple Fitness / Health** | Summary | Your picture or initials at the top right [AF1] |

MOVA follows this (Q7), plus a SETTINGS row at the end of Me because the top right is far from the thumb.

### 3.6 Favourites in other apps

Garmin users ask for favourites next to frequency sorting in the strength exercise selector [GR2]; StrengthLog and Fitbod offer "most used / most logged" sorting [SL1], [FB1]. MOVA combines both: a list you control (favourites, A–Z, never reshuffled) on top of a list MOVA computes (MOST USED).

### 3.7 Grouping cardio activities

Strava's sport list is grouped under headings: **Foot Sports** (Run, Hike, Walk, …), **Cycle Sports** (Ride, …), **Water Sports** (Swim, Rowing, …), **Strength** (Workout, HIIT, …) and **Other Sports** (Elliptical, Stair Stepper, …) [SV2]. MOVA's 10 activities map onto a smaller version of the same idea (D5). Gym machines get their own group because MOVA members log them often and Strava's "Other Sports" would hide them.

---

## 4. Directions (decided)

### 4.1 Area 1 – Picker after START WORKOUT: group boxes + group view (Q1)

```
 Start workout                               ✕
 ┌──────────────────────────────────────────┐
 │ ⌕  Search exercises                      │
 └──────────────────────────────────────────┘
 START FROM
 [↻ REPEAT LAST  Chest & triceps · Tue] [PUSH  NEXT 5] →     ← unchanged
 FAVOURITES                                          ← only with ≥ 1 favourite (Q9)
 Bench press        Chest · last 80 × 8          ◯
 Running            Cardio · last 5.20 km · 28:30 ◯
 MOST USED                                           ← favourites are skipped here
 Squat              Legs · last 100 × 5          ①
 Pull-up            Back · last +10 kg × 8       ◯
 Lateral raise      Shoulders · last 10 × 12     ◯
 …
 MUSCLE GROUPS
 ┌────────────────────┐ ┌────────────────────┐
 │ CHEST            8 │ │ BACK             8 │
 └────────────────────┘ └────────────────────┘
 │ SHOULDERS        5 │ │ BICEPS           3 │
 │ TRICEPS          3 │ │ FOREARMS         2 │
 │ CORE             6 │ │ LEGS         ①   9 │      ① = 1 picked in this group
 │ GLUTES           2 │ │ CALVES           2 │
 ┌─────────────────────────────────────────────┐
 │ FULL BODY                                 2 │      lonely last strength box spans both columns
 └─────────────────────────────────────────────┘
 ┌─────────────────────────────────────────────┐
 │ CARDIO                                   10 │      always full width, after the strength groups
 │ Running · Walking · Hiking · +7             │
 └─────────────────────────────────────────────┘
            ALL EXERCISES A–Z
 ─────────────────────────────────────────────
 Squat                                             ← one-line summary of the picks
 [            START WORKOUT · 1               ]
```

Tap **CHEST** → the group view replaces the home view inside the same sheet:

```
 ⌕  Search exercises
 [‹ GROUPS]
 CHEST                                       8
 Bench press        ★ · last 80 × 8          ①      ← done before, most sessions first (Q4); ★ = favourite
 Incline dumbbell press last 30 × 10         ②
 Dip                   last +10 kg × 8       ◯
 NOT DONE YET
 Chest fly                                   ◯      ← A–Z
 Dumbbell bench press                        ◯
 …
 ─────────────────────────────────────────────
 Squat · Bench press · Incline dumbbell press
 [ ‹ GROUPS ]  [      START WORKOUT · 3      ]      ← back also in the thumb zone
```

Push day: CHEST → 2 taps → ‹ → SHOULDERS → 2 → ‹ → TRICEPS → 1 → START = 11 taps, no scrolling, no typing. Not chosen: accordion (B), filter panel + long list (C) (Draft v1 §4.1).

### 4.2 Area 2 – Me → exercises: short list + Exercises sheet (Q6)

```
 EXERCISES
 Bench press    14 sessions · best 102.5 × 3      Tue
 Running        8 sessions · longest 12.10 km     Mon
 Squat          11 sessions · best 120 × 5   15 Dec
 Pull-up        9 sessions · best +20 kg × 5 12 Dec
 Plank          6 sessions · best 1:30       10 Dec
 [ ALL EXERCISES · 23 TRAINED ›             ]
```

ALL EXERCISES → sheet **Exercises** (`/me/exercises`): search, FAVOURITES, the same group boxes with "5 TRAINED", then ARCHIVED. Not chosen: boxes directly on Me (B), STATS · EXERCISES tabs (C).

### 4.3 Area 3 – Me → SETUP block + gear → Settings (Q7, Q8)

```
 ┌──────┐                                    (⚙)   ← 48 px icon button "Settings"
 │ blob │
 └──────┘
 VASSJA
 @vassja
 STATS                                              ← unchanged dashboard
 …
 EXERCISES                                          ← §4.2
 …
 SETUP
 ┌─────────────────────────────────────────────┐
 │ Weekly goal          3 a week, every week ›│
 ├─────────────────────────────────────────────┤
 │ Routines       Optional · Push / Pull / Legs ›│
 ├─────────────────────────────────────────────┤
 │ Body weight           78.5 kg · since 15 Dec ›│
 └─────────────────────────────────────────────┘
 [ ⚙  SETTINGS ›                              ]   ← same sheet as the gear
```

Settings sheet (today's Profile sheet, regrouped, title "Settings"):

```
        (blob)  @vassja  v@example.com
 NAME        [ Vassja            ] [SAVE]
 CREW        Share my training with the crew  (●)
             … what the crew sees …  [SEE WHAT THEY SEE ›]
 WORKOUT     Tap to log instead of hold        ( )
             Times and rest timer              ( )
 ACCOUNT     New password  [ ••••••• ]  [CHANGE PASSWORD]
             [ LOG OUT ]
 ADMIN       [ Invites › ]                       (admin only)
                   MOVA 1.4.0
```

Not chosen: everything into Settings (B), STATS · EXERCISES · SETTINGS tabs (C).

### 4.4 Area 4 – LOG CARDIO activity selection (L1)

**Chosen: quick activities + ALL ACTIVITIES view**

```
 Log cardio                                   ✕
 ACTIVITY
 [★ Running ●] [Cycling] [Rowing machine]          ← wrapped, never scrolls sideways
 [Walking] [ALL ACTIVITIES ›]                         ● = selected (preselected: last used)
 [ OUTDOOR | TREADMILL ]                             ← unchanged from here on (spec 12 §6.1)
 DISTANCE · KM        TIME
 …
 DAY  [TODAY] [YESTERDAY] [MON]
 [                SAVE                 ]
```

Tap **ALL ACTIVITIES** → the activities view replaces the form inside the same sheet:

```
 [‹ BACK]
 ACTIVITIES                                  12
 ON FOOT
 [Running ●] [Walking] [Hiking]
 BIKE & SWIM
 [★ Cycling] [Swimming]
 MACHINES
 [Rowing machine] [Elliptical] [Stair stepper]
 WORKOUTS
 [Jump rope] [HIIT]
 YOURS
 [Skipping rope] [Boxing bag]
```

Tap an activity → it is selected and the form comes back (2 taps). Everything fits one screen at 390 × 844 for the 10 global + a few own activities.

- Pros: same idea as the picker (personal shortlist first, everything grouped one tap away, no sideways scroll); fast path unchanged (repeat = LOG CARDIO, SAVE); the form stays short because only ≤ 5 chips sit above it.
- Cons: an activity outside the quick four costs one extra tap.

**Not chosen:**
- **B – all activities grouped inline** (headings + wrapped chips above the inputs, always visible): no extra tap, but 5 headings and 12+ chips (~400 px) push the inputs and SAVE down on every log, also for the 2-tap repeat.
- **C – a native select / iOS wheel** for the activity: compact, but a wheel of 12+ names is slow to scan, has no grouping or favourites, and looks foreign in MOVA's style.

---

## 5. User flows

### 5.1 Spontaneous push day
1. Today → START WORKOUT → sheet: search, START FROM, FAVOURITES (Bench press), MOST USED → tap **Bench press** (①).
2. Tap **CHEST** → **Incline dumbbell press** (②) → **‹ GROUPS** (footer) → **SHOULDERS** → **Overhead press** (③), **Lateral raise** (④) → ‹ GROUPS → **TRICEPS** → **Triceps pushdown** (⑤).
3. Footer reads "Bench press · Incline dumbbell press · +3" → **START WORKOUT · 5**.

### 5.2 Cardio warm-up + strength
START WORKOUT → **CARDIO** box → **Cycling** → ‹ GROUPS → **LEGS** → **Squat**, **Leg press** → START.

### 5.3 Search still wins for known names
Type "lat" → flat results across all groups (as today); FAVOURITES, MOST USED and the boxes hide while searching; clear the field → back to the view you were in.

### 5.4 Accidental close (Q5)
Three picks, swipe the sheet down by accident → START WORKOUT again → the same three picks, the same view. After START, after logout, or after the app is reloaded, the picker opens empty.

### 5.5 Check an exercise's progress
Me → EXERCISES shows the 5 latest; the one you want is older → **ALL EXERCISES** → **BACK** box → **Deadlift** → detail sheet with **‹ EXERCISES** → back in BACK.

### 5.6 Star an exercise (Q9)
- Me → ALL EXERCISES → **CHEST** → tap the **☆** on Bench press → it turns **★**; FAVOURITES appears at the top of the Exercises sheet and of the picker.
- Or: any exercise detail (from Me or the Exercises sheet) → **FAVOURITE** button → on.
- Unstar the same way. Offline: the star changes at once and is saved when the phone is online again (§6.5.4).

### 5.7 Log a run (LOG CARDIO, L1)
- **Repeat:** Today → LOG CARDIO (Running preselected, last values filled) → **SAVE**. 2 taps.
- **New values:** LOG CARDIO → (Running preselected) → distance → time → SAVE. ~5 taps (spec 12 §6.1).
- **Another quick activity:** LOG CARDIO → **Cycling** chip → values → SAVE.
- **Rare activity:** LOG CARDIO → **ALL ACTIVITIES** → MACHINES → **Stair stepper** → back in the form → time → SAVE.

### 5.8 Change a setting
Me → gear (or SETTINGS at the end) → Settings → WORKOUT → "Times and rest timer". From Crew, "Settings" links open the same sheet (unchanged route `profile`).

---

## 6. Screens

All screens use only tokens, `type-*` utilities and existing components (`Button`, `Card`, `TextField`, `RollingNumber`, `Switch`, `SheetShell`, `ArmedButton`, `MorphLabel`, `SegmentedControl`). One chalk-filled primary button per view. Touch targets ≥ 48 px. **No gold anywhere in this spec** (stars are chalk, D4).

### 6.1 Picker (`ExercisePicker`, modes `start` and `add`; also the routine editor)

#### 6.1.1 Views
The picker has four views, held in component state (not in the URL, §6.1.8): **home**, **group** (`groupKey`), **favourites**, **all** (A–Z). Searching shows **results** on top of whichever view is active; clearing the search returns to it.

#### 6.1.2 Home view (top to bottom)

| Block | Content |
|---|---|
| Search | Unchanged (spec 06 §4.3) |
| START FROM | Unchanged (spec 06 §4.3, spec 07 §4.10): mode `start` only, hidden while searching or once something is selected |
| FAVOURITES | Only with ≥ 1 favourite among the picker's rows. `label` `--text-mid` "FAVOURITES", up to **5** rows A–Z (D2, D3). With more than 5: a `ghost m` button **ALL FAVOURITES · 8** under the rows → view **favourites** (all favourites A–Z) |
| MOST USED | `label` `--text-mid` "MOST USED", up to **5** rows (§6.1.3), favourites skipped. Hidden when empty |
| MUSCLE GROUPS | `label` `--text-mid` "MUSCLE GROUPS", then the box grid (§6.1.4) |
| ALL EXERCISES A–Z | `ghost m` button, centered, under the grid → view **all**: every exercise A–Z, custom exercises with YOURS |
| Footer | §6.1.6 |

The muscle chip row is **removed**. RECENT is **replaced** by MOST USED (Q2).

#### 6.1.3 MOST USED (pure function `mostUsed(rows, bests, today, exclude, limit = 5)`, §11.1)
- Candidates: exercises in the picker's rows (not archived, **not a favourite**) whose `bests.lastDate` is within the last **91 days** (incl. today).
- Order: `sessionCount` desc, then `lastDate` desc, then name A–Z. Take 5.
- Data: the `mova.records` cache (already refreshed once per session by the start sheet, spec 07). No extra request.
- No records cache yet (first session, offline): fall back to the RECENT rule (`lastSets` date, newest first), 5 rows, heading **"RECENT"**, favourites skipped as well.
- Known limit, accepted: `session_count` is all-time; the 91-day window only removes exercises you stopped doing (§20).
- Rows are the normal picker rows (§6.1.5 row), so a pick here shows its number everywhere.

#### 6.1.4 Group boxes ("tiles")

| Part | Spec |
|---|---|
| Which boxes | One per muscle group that has ≥ 1 exercise in the picker's rows, in `muscle_groups.sort_order`; then **OTHER** for custom exercises without a group (only if any); **CARDIO** last (wide layout) |
| Grid | CSS grid, `grid-template-columns: repeat(auto-fill, minmax(9rem, 1fr))`, gap `--stack-gap`. **2 columns in every sheet** (bottom and side sheets are ≤ 480 px wide, so 3 columns never fit; review 13 S4). Amended by spec 15 S2: 2 columns at 480, 3 at 560; no lonely-box span at 3 columns. A lonely last strength box always spans the full row (`grid-column: 1 / -1`) |
| Strength box | `<button>` with the `Card pressable nested` look (`--surface-2` on the sheet's `--surface-1`, radius-l, press = scale 0.98 + `--surface-3`, existing). Min height **64 px**. Left: group label `type-display-xs` (Bebas 24, uppercase; must not wrap at 2 columns on 375 px; longest labels "SHOULDERS" / "FULL BODY"). Right: a **24 px column** with the badge slot (always reserved, so nothing shifts and the badge never covers the label; review 13 S5) and the exercise count `label` tabular under it, `--text-mid` (`--text-low` at 0) |
| CARDIO box | Full width, min height **72 px**, same look; under the label one `body-s` `--text-low` line with the first three activity names in catalog order + " · +7" |
| Picked badge | When ≥ 1 exercise of that group is selected: a 24 px chalk disc (`--primary`, `--primary-ink`, `label` tabular) with the count, in the reserved slot above the exercise count. Animation V2 (§8) |
| Mode `add` | Count shows only exercises not already in the workout; a group whose exercises are all in the workout still shows (count "0", `--text-low`), tapping it lists them as IN WORKOUT |
| aria | `aria-label="Chest, 8 exercises, 2 picked"` (no "picked" part at 0) |

#### 6.1.5 Group view (also used for the **favourites** and **all** views)

| Block | Content |
|---|---|
| Back | **‹ GROUPS** (`ghost s`, 48 px hit area) at the top, left. A second **‹ GROUPS** in the footer (§6.1.6) |
| Heading | `<h2 tabIndex={-1}>` group label `type-display-s` ("FAVOURITES" / "ALL EXERCISES" for those views), count `label` `--text-low` on the same line, right |
| Done first (Q4) | Exercises with `sessionCount > 0`: `sessionCount` desc, then name. No sub-heading. (Favourites view: A–Z only; all view: A–Z only) |
| NOT DONE YET | `label` `--text-low` "NOT DONE YET", then the rest A–Z. If nothing was done yet: no sub-heading, plain A–Z |
| Row | **Unchanged** picker row (spec 06 §4.3): name `title-s`, meta `body-s` (in the group view without the group name: "last 80 × 8", "Time", cardio "last 5.20 km · 28:30"), YOURS tag, the 28 px selection circle with the order number, IN WORKOUT / IN ROUTINE disabled. **New:** a favourite shows `★` (`--text-mid`, `aria-hidden`) as the first part of the meta, and the row's accessible name ends with ", favourite". No star button on picker rows (D1) |
| Create | When the search has no result while a group view is active, CREATE "…" opens the create form with that group's chip pre-selected; from CARDIO the type CARDIO is pre-selected (spec 12 §3) |

#### 6.1.6 Footer (sticky, unchanged position and look)
- New **summary line** above the button, only when ≥ 1 is selected: `body-s` `--text-mid`, one line, the picked names in pick order joined with " · ", "+n" when the line would overflow (computed by fitting names, not CSS truncation). `aria-hidden="true"` (the button label says the count; the rows say their order).
- In the **group**, **favourites** and **all** views the footer is a row: **‹ GROUPS** (`secondary l`, auto width) + **START WORKOUT · n** / **ADD n EXERCISES** (`primary l`, fills the rest). In the home view only the primary button, as today.
- `MAX_EXERCISES` note unchanged.

#### 6.1.7 Search
Unchanged matching (name and group label, NFD, case-insensitive). While the field has text: START FROM, FAVOURITES, MOST USED, the boxes and the view's own list hide; results show grouped by muscle group as today. The live region keeps "n exercises". Clearing returns to the active view and its scroll position.

#### 6.1.8 View and pick memory (Q5)
- The view lives in component state. **Not in the URL:** `SheetHost` keys a sheet by its path, and a pushed `?group=` entry would make the sheet's own close (`navigate(-1)`) step back to the home view instead of closing. One level, no history entries inside a sheet (spec 02 §6.1).
- A module-level memory per picker use keeps `{ selected, planned, repeatOf, routine, view, query }` when the picker unmounts without submitting; the next mount restores it. **The caller passes the key** (`memoryKey` prop): the start sheet `"start"`, the add sheet `"add:<draftId>"` (so picks of one workout never show in another), the routine editor **none** (it has its own unsaved state). Cleared on START / ADD (that key), on logout and session end (all keys); stale `add:` keys are dropped when a draft is cleared or created. (A draft is only ever created by the start sheet's START, which already forgets `start`.) Memory only, no localStorage: a reload starts empty. START FROM stays hidden while a restored selection exists (as today with a selection).

#### 6.1.9 Scroll and focus
- Into a group / favourites / all: the sheet body scrolls to its top **instantly before** V1 starts; focus moves to the heading (`preventScroll`).
- Back to home: the home view's previous scroll offset is restored instantly; focus moves to the box (or button) that was opened.
- The search field never loses its text on a view change.

### 6.2 Me → EXERCISES and the Exercises sheet

#### 6.2.1 On Me (`ExerciseList` becomes a short block)

| Block | Content |
|---|---|
| Heading | `display-s` "EXERCISES" |
| Rows | The **5** most recently trained exercises (spec 07 §4.3 order), same row as today (name, meta by kind, relative date). No filter chips, no star |
| Button | **ALL EXERCISES** (`secondary m`, full width) with `body-s` `--text-mid` "23 trained" in the label → `openSheet('exercises')` |
| Empty | "Your exercises show up here after your first workout." + the ALL EXERCISES button |
| Loading / offline | As today (cache first, placeholders, TRY AGAIN) |

SHOW ALL EXERCISES, the filter chip row and the inline archived list are **removed** from Me.

#### 6.2.2 Exercises sheet (new, `/:tab/exercises`, id `exercises`, title "Exercises", lazy)

| Block | Content |
|---|---|
| Search | As the picker (same component) |
| FAVOURITES | As the picker (§6.1.2): up to 5 rows A–Z + ALL FAVOURITES · n; browse rows (below) |
| Hint | Only while the member has **no** favourite: `body-s` `--text-low` "Tap ☆ to keep an exercise at the top of the list." above the boxes. Gone after the first star. No other nudge anywhere |
| Boxes | The same grid (§6.1.4) without picked badges; under each label `label-s` `--text-low` "5 TRAINED" (hidden at 0); count right |
| ARCHIVED | Only with archived own exercises: `ghost m` "ARCHIVED · 2" under the grid → view **archived** (A–Z). Fetched once when the sheet opens (`fetchArchivedExercises`, existing). No star on archived rows |
| Group view | ‹ GROUPS + heading as §6.1.5. **Browse row:** a row container with two sibling buttons: (1) the main button (name `title-s`, meta `body-s` "14 sessions · best 102.5 × 3" / "Not done yet", relative date, chevron `›` `--text-low`), (2) the **star button** (§6.5.2) at the right edge. Order: trained (last session newest first, spec 07 rule), then NOT DONE YET A–Z |
| Row tap | Swap to `exercise/:id` with `state.from = { sheet: 'exercises', search: '?view=<key>' }` (spec 07 §3.1 precedent); `<key>` = `home`, `group:<groupKey>`, `favourites`, `archived` (URL-encoded) |
| Exercise detail | Shows **‹ EXERCISES** (`ghost s`) when `from.sheet === 'exercises'`; it swaps back (replace, no history entry) to `exercises?view=<key>`, and the sheet opens in that view (`viewFromKey`, unknown keys → home). Also works as a deep link and after a reload. Changed from `state.restore` in review 13 (deviation 2) |
| No footer | Browse only; no primary button |
| Loading / offline | Catalog + records caches at once; without both: placeholders / "Can't load exercises. Check your connection." + TRY AGAIN |

### 6.3 Me → SETUP

| Part | Spec |
|---|---|
| Position | After EXERCISES. Me order: header → STATS → EXERCISES → **SETUP** → SETTINGS button |
| Heading | `display-s` "SETUP" |
| Group | One static `Card` (`--surface-1`) holding three **rows**, separated by a 1 px `--line` hairline. Each row is a full-width `<button>`, min height 56 px, padding `--card-pad` horizontally: title `title-s` left, meta `body-s` `--text-low` under it (texts unchanged from spec 07 §4.3), chevron `›` `--text-low` right. Press: row background `--surface-2` (existing `pressable` behaviour, no scale on rows inside a group card) |
| Targets | Weekly goal → `goal`; Routines → `routines`; Body weight → `body-weight` (unchanged sheets) |
| Wide tiers | Same single grouped card, reading width (36 rem) |

Why a grouped list and not cards: the stats are cards; a grouped list reads as "your things to set up", not as more stats [AP2].

### 6.4 Settings (the existing `profile` sheet, regrouped)

| Part | Spec |
|---|---|
| Route | **Unchanged** id and path `profile`. Title **"Settings"** (Q8). `LINKS.md` row renamed |
| Entry 1 | Me header: a **gear icon button** (`ghost`, `size="icon"`, 48 px, inline SVG gear, `aria-label="Settings"`) at the top right of the header row |
| Entry 2 | Last element on Me: **SETTINGS** (`secondary m`, full width, gear icon) |
| Removed | The **Profile** and **Invites** cards on Me |
| Content order | Identity (avatar, @username, email) → **NAME** → **CREW** (sharing switch, shared list, never-shared line, SEE WHAT THEY SEE) → **WORKOUT** (Tap to log, Times and rest timer) → **ACCOUNT** (password, LOG OUT with the existing draft warning) → **ADMIN** (only for `role = 'admin'`: **Invites ›** `secondary m`, swaps to `invites` with `state.from = { sheet: 'profile' }`, shows **‹ SETTINGS**) → version line |
| Section headings | `label` `--text-mid` `<h3>` ("CREW", "WORKOUT", "ACCOUNT", "ADMIN"), `--section-gap` between sections. **NAME has no own heading:** it is one field whose visible label "Name" is the heading (a heading over a field labelled "Name" would print the word twice; review 13 deviation 4) |
| Body weight row | **Removed** from Settings (it lives in SETUP and on the dashboard tile) |
| Back labels | "‹ PROFILE" labels of sheets opened from here read **"‹ SETTINGS"** |
| Crew privacy texts | Unchanged. Favourites are not added to "What your crew sees" because the crew never sees them; no new line |

### 6.5 Favourites (Q9)

#### 6.5.1 What a favourite is
A per-member mark on one exercise (global or own, strength or cardio). It changes only **order and shortcuts**: FAVOURITES sections, the ★ marker, LOG CARDIO's quick activities. It never changes stats, records, the crew or Wrapped. Private to the member (§10).

#### 6.5.2 Star button (Exercises sheet browse rows)
- `<button>` 48 × 48 px, inline SVG star 20 px: off = outline `--text-low`, on = filled `--primary` (D4).
- `aria-pressed`, `aria-label="Favourite: Bench press"` (VoiceOver reads "Favourite: Bench press, toggle button, selected / not selected").
- Separate from the row's main button (siblings, never nested); at least 8 px from the chevron.
- Hidden on archived rows.

#### 6.5.3 FAVOURITE button (exercise detail sheet)
- In the meta block under the title (next to the YOURS / ARCHIVED tags): `secondary s` toggle with the star icon + text **"FAVOURITE"**, `aria-pressed`. Off: outline star; on: filled star + `bg-surface-3` (the existing pressed-chip look).
- Hidden for archived exercises (they are not in any list where a favourite would show).
- Available wherever the detail opens (Me's 5 rows, Exercises sheet, Crew links to own exercises if any).

#### 6.5.4 Behaviour (optimistic, offline-safe)
1. Tap → the star changes **at once** (V9) and every list (picker, Exercises sheet, LOG CARDIO) updates through the shared store.
2. The wish is written to a per-user queue `mova.favouritesQueue` (`{ userId, ops: { [exerciseId]: boolean } }`; a second tap on the same exercise overwrites the first, so toggling on-off-on sends one call).
3. The queue is sent with `rpc('set_exercise_favourite', { p_exercise_id, p_favourite })`, one op at a time, **right away** and again by the existing `OutboxSync` triggers (signed in, `online`, page visible).
4. Success → the cache `mova.favourites` is updated (created if missing, so the star never flickers off) and the op is removed (only if it was not changed meanwhile). Every read carries a **generation**; a settled op bumps it, so a read that started earlier is dropped instead of overwriting the newer state. A tap while a flush runs triggers one more pass right after it (review 13 S2).
5. Network trouble, timeout, 5xx, paused project, expired session → the op stays; no message (the star already shows the wish; the next trigger retries).
6. Refused by the server (4xx: RLS `42501`, `22023`/`P0001` invalid input) → the op is dropped silently and the list is re-read, so the star falls back to the server state. Happens only for exercises the member can no longer see.
7. Reading: `select exercise_id from exercise_favourites` (RLS returns own rows) once per app session when the start sheet, the Exercises sheet or LOG CARDIO opens (with the existing records refresh), and after every successful flush. Visible set = server cache with queued ops applied on top.
8. Table missing (1.4.0 client before the migration ran, PostgREST `PGRST205` / `42P01`): treated as "no favourites", ops stay queued, no error shown.
9. Logout (manual): cache and queue are cleared (like the outbox, `clearWorkoutData`). Session ending by itself: the cache is cleared with the other caches, the queue stays for the same user (like the outbox). In both cases the "read once per session" flag is reset (`clearWorkoutCaches`), so the next sign-in reads the favourites again without a reload (review 13 S3; the records flag likewise).

#### 6.5.5 Where favourites show

| Place | How |
|---|---|
| Picker home (start, add, routine editor) | FAVOURITES section above MOST USED, ≤ 5 + ALL FAVOURITES · n (§6.1.2); MOST USED skips them |
| Picker group / all views | ★ in the row meta (§6.1.5); order unchanged (Q4) |
| Exercises sheet | FAVOURITES section above the boxes (same rules); star buttons on browse rows |
| Exercise detail | FAVOURITE toggle (§6.5.3) |
| LOG CARDIO | Cardio favourites first among the quick activities (§6.6); ★ on their chips |
| Me's 5 latest | Nothing (keeps Me short) |
| Crew, Wrapped, stats | Never |

### 6.6 LOG CARDIO activity selection (L1; replaces the "Activity" row of spec 12 §6.1)

Everything else in the sheet (switch, inputs, derived line, last time, DAY, SAVE, offline, record moment, form memory) is **unchanged** (spec 12 §6.1).

#### 6.6.1 Views
Two views in component state (not in the URL, same reason as §6.1.8): **form** (default) and **activities**. The form memory of spec 12 §6.1 also keeps the view only as "form" (an accidental close in the activities view reopens the form).

#### 6.6.2 Form view: ACTIVITY block

| Part | Spec |
|---|---|
| Label | `label` `--text-mid` "ACTIVITY" (unchanged) |
| Quick activities | `role="group" aria-label="Activity"`, **`flex-wrap`** (never `overflow-x-auto`), gap 8 px, up to **4** chips (`secondary s`, ≥ 48 px hit area, `aria-pressed`, selected = `bg-surface-3`, as today), then **ALL ACTIVITIES ›** (`ghost s`, `aria-label="All activities, 12"`) |
| Which 4 (pure `quickActivities(cardio, favourites, bests, lastSets, preselected, today)`, §11.1) | 1. cardio favourites (not archived), A–Z; 2. most used cardio (lastDate within 91 days; sessionCount desc, lastDate desc; fallback without records: lastSets date desc), not already included; 3. fill with global activities in catalog order (Running, Walking, Hiking, Cycling) for new members. Take 4. **The preselected activity is always included:** if it is not among the 4, it takes the 4th slot |
| Order stability | Computed **once when the sheet opens**; it does not change while the sheet is open. An activity picked in the activities view that is not in the quick set replaces the 4th slot for this open (so the selection is always visible) |
| Chip content | Name; `★` (`--text-mid`, `aria-hidden`) before the name for favourites; `label-s` "YOURS" for own activities (as today) |
| Preselection | **Unchanged:** form memory → last used activity → Running (spec 12 §6.1) |
| Picking a quick chip | As today: selects, clears touched values, crossfades the inputs (C4) |

#### 6.6.3 Activities view

| Part | Spec |
|---|---|
| Back | **‹ BACK** (`ghost s`, 48 px) top left; returns to the form unchanged |
| Heading | `<h2 tabIndex={-1}>` "ACTIVITIES" `type-display-s`, count `label` `--text-low` right |
| Groups (D5) | In this order, each only if not empty: **ON FOOT** (running, walking, hiking), **BIKE & SWIM** (cycling, swimming), **MACHINES** (rowing-machine, elliptical, stair-stepper), **WORKOUTS** (jump-rope, hiit), **MORE** (any global cardio slug not in the map, catalog order), **YOURS** (own cardio activities, A–Z). Heading `label` `--text-mid` (`<h3>`), then a wrapped chip group (`role="group"`, `aria-labelledby` the heading). Inside a group: catalog order (globals), A–Z (own). **Fixed order, never by usage** (Q3 principle) |
| Chips | Same chip as the quick row (★ for favourites, the current selection pressed) |
| Tap a chip | Selects it (clears touched values like `pickActivity`), switches back to the form (V1 back direction), focus moves to that chip in the quick row |
| No SAVE here | SAVE belongs to the form; the view has no primary button |
| Wide tiers | Same layout in the side sheet |

Tap count: quick activity = 1 tap; any other = 2 taps (ALL ACTIVITIES, chip). Fast path unchanged: repeat = 2 taps (LOG CARDIO, SAVE).

---

## 7. Gestures & button alternatives

**No new gestures.** Every new interaction is a button.

| Interaction | Gesture | Button / keyboard |
|---|---|---|
| Open a group / favourites / all | – | Tap the box or button; Enter / Space |
| Back to the groups | – (no swipe-back inside a sheet: Safari's edge swipe and the sheet's own back already mean "close") | **‹ GROUPS** at the top and in the footer |
| Close the picker / Exercises / Settings / LOG CARDIO | Swipe down (spec 02 §6) | ✕, Esc, scrim, browser back (picks kept, Q5; LOG CARDIO form kept, spec 12) |
| Pick an exercise | – | Tap the row (unchanged) |
| Star / unstar | – (no long-press, no swipe on rows) | Star button (Exercises sheet rows), FAVOURITE button (detail); Enter / Space |
| LOG CARDIO: all activities and back | – | **ALL ACTIVITIES ›**, **‹ BACK** |
| Scroll START FROM | Native horizontal scroll (unchanged, spec 07 §5) | Every chip is a focusable button |
| Exercise detail ⇄ Exercises | – | Row tap; **‹ EXERCISES** |
| Settings | – | Gear button; SETTINGS button |

---

## 8. Animations

Frequency check (Emil): the picker views change several times per workout start (tens of times a week), so motion is short and only for orientation; Me's blocks are visited often (spec 07 D3) and get none; the star is occasional and gets one small confirmation.

New one-off values in `motion.ts`:

```ts
browse: {
  shiftX: 12,    // V1 / V10: view change travel in px (deeper = from the right)
  starFrom: 0.85, // V9: scale the filled star grows from (never from 0)
},
```

| # | Animation | Trigger | Properties | Duration | Easing | Reduced motion |
|---|---|---|---|---|---|---|
| V1 | **View change** home ⇄ group / favourites / all / archived (picker, Exercises sheet) | Box tap, ALL A–Z, ALL FAVOURITES, ‹ GROUPS, ARCHIVED | The outgoing view is removed at once (no overlap); the incoming view: opacity 0 → 1 and `x` +`shiftX` → 0 (deeper) or −`shiftX` → 0 (back). One element, transform + opacity only, interruptible (a quick second tap retargets) | `base` (240 ms) | `snappy` | opacity 0 → 1 only, `fast` |
| V2 | **Picked badge** on a box | First pick in a group / last unpick | badge opacity 0 ↔ 1 + `scale` 0.9 ↔ 1 (origin: badge center); digits use `RollingNumber` | `fast` | `snappy` | opacity only; digits swap |
| V3 | Footer summary line | Pick / unpick | text swap, **not animated** | – | – | – |
| V4 | Search results | Typing | **none** (keyboard-driven, frequent) | – | – | – |
| V5 | Row selection circle | Pick / unpick | existing (spec 06, CSS opacity + scale 0.9) | `fast` | `snappy` | existing |
| V6 | Box / chip press | Touch | existing `pressable` (scale 0.98, `press` in / `fast` out) | – | – | colour change only (existing) |
| V7 | Exercises ⇄ exercise detail, Settings ⇄ Invites / member | Row / button | existing sheet swap M14 (body opacity crossfade) | `fast` | `snappy` | same |
| V8 | Me: EXERCISES, SETUP, gear, SETTINGS | – | **none** (Me is visited often) | – | – | – |
| V9 | **Star on** | Star / FAVOURITE tap that turns it on | filled star: opacity 0 → 1 + `scale` `starFrom` → 1, origin center; the outline is removed at once. **Star off:** instant swap (exit faster than enter) | `fast` | `snappy` | instant swap (fill change only) |
| V10 | **LOG CARDIO form ⇄ activities** | ALL ACTIVITIES, ‹ BACK, chip in the activities view | same as V1 (deeper = activities from the right; back from the left); when the activity changed, the existing C4 input crossfade runs **inside** it (same moment, nested opacity, reads as one fade-in; review 13) | `base` | `snappy` | opacity only, `fast` |
| V11 | FAVOURITES section appears / disappears in an open list | Star on / off while a list is open | **none** (the section is built from the store; a layout jump in a list you are editing is clearer than a height animation) | – | – | – |

**Quality gate (0.25× in `/dev/ui` and on device):** V1 / V10 never show two views at once; the scroll reset happens before the first frame (no visible jump); direction matches depth; a tap during a running V1 retargets without a flash; V2 and V9 never scale from 0; V9 is never gold.

---

## 9. Data model

### 9.1 Decisions, on purpose
- **A table, not a column or a profile array:** one row per (member, exercise); RLS works per row; cascades clean up on account deletion; no JSON parsing.
- **Primary key `(user_id, exercise_id)`:** a favourite exists or not; no duplicates; no surrogate id.
- **Writes through one small `security invoker` RPC** (`set_exercise_favourite`): idempotent "set to on / off" fits the offline queue (the last wish wins, retries are harmless) and RLS still applies because it runs as the caller. Direct `insert` / `delete` stay possible under the same policies.
- **No update grant:** a favourite is on or off.
- **No limit on the number of favourites:** bounded by the exercises a member can see (60 global + own); D3 limits only what the home view shows.
- **Archived own exercises keep their favourite row;** it is hidden (they are not in any list) and shows again after UNARCHIVE.
- **No index on `exercise_id`:** exercises are never deleted through the API; the cascade from `exercises` only runs in migrations. The primary key covers every read (`user_id = auth.uid()`).

### 9.2 Migration `supabase/migrations/<date>001000_exercise_favourites.sql` (run after 0900)

```sql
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
```

Notes for the coder: keep the file re-runnable (`if not exists`, `drop policy if exists`, `create or replace`). `on conflict (user_id, exercise_id)` needs `select` on those columns, which the table grant gives. Starring an exercise the caller cannot see (another member's custom one, an unknown id) fails the insert policy with "new row violates row-level security policy" (`42501`) before any foreign key check, so it never reveals whether the id exists.

### 9.3 Types
`src/lib/database.types.ts` (hand-written): table `exercise_favourites` (`Row { user_id, exercise_id, created_at }`, `Insert { exercise_id }`), function `set_exercise_favourite` (`Args { p_exercise_id: string; p_favourite: boolean }`, `Returns: undefined`).

### 9.4 Shared database and 1.3.0 compatibility
- Staging and production use one database (spec 05 F7). The migration only **adds** a table and a function; no existing table, column, function, trigger, policy or grant changes. The released **1.3.0** client never touches the new objects and keeps working; there is **no transition window** (unlike spec 12 §9.9).
- The migration may run any time before the feature branch reaches `staging` (§16 step 1). If a 1.4.0 build runs before it, favourites read as empty and stars stay queued (§6.5.4 step 8); nothing breaks.
- `save_workout`, the outbox payload, drafts and all read functions are unchanged; `mova.workoutOutbox` and drafts from 1.3.0 load unchanged.

---

## 10. RLS & privacy

- **`exercise_favourites`: owner-only.** Select / insert / delete only `user_id = auth.uid()`; insert only for global or own exercises; no update; anon has no privileges; **no admin exception** (an admin cannot read others' favourites, like `body_weight_log`).
- **`set_exercise_favourite`: `security invoker`**, executable by `authenticated` only. It cannot do anything the caller could not do with direct SQL under RLS.
- **Crew privacy (spec 08 §8.3):** favourites are **never** part of any crew output. No security definer function reads the table (smoke test FV6 scans every function in `public` and `private`). Wrapped, stats and records ignore it. The "What your crew sees" list needs no new line.
- **Everything else: no impact.** Global exercises stay readable by every member and writable by nobody; custom exercises stay owner-only; records are computed by the security-invoker `exercise_records` for the caller only.
- **Client:** the favourites cache and queue are stored per user id (`createCacheStore` never returns another user's value) and cleared on logout (§6.5.4 step 9).

---

## 11. Client integration

### 11.1 Pure modules (unit-tested, no React)
- `src/features/exercises/browse.ts`:
  - `groupTiles(rows, groups, options)` → ordered tiles `{ key | 'other', label, count, trained?, picked? }`, CARDIO last, OTHER only when needed, the "span full row" flag for a lonely last strength tile.
  - `favouriteRows(rows, favourites, limit?)` → favourites among the rows (not archived), A–Z.
  - `mostUsed(rows, bests, today, exclude, limit = 5)` (§6.1.3) and `recentFallback(rows, lastSets, exclude, limit = 5)`.
  - `groupRows(rows, key, bests, order: 'picker' | 'me')` → `{ done, notDone }` (Q4).
  - `pickSummary(names, fits)` → visible names + "+n".
- `src/features/cardio/activities.ts`:
  - `CARDIO_CATEGORIES` (D5: `{ key, label, slugs[] }[]`) and `groupActivities(cardioRows)` → ordered groups incl. MORE and YOURS.
  - `quickActivities(cardioRows, favourites, bests, lastSets, preselectedId, today, limit = 4)` (§6.6.2).
- `src/features/exercises/favouritesLogic.ts` (pure, testable in node without Supabase or storage): `applyOps(serverIds, ops)`, `setOp(queue, id, on)`, `settleOp(queue, id, sentValue)` (removes only if unchanged). The store, queue and network part is `favourites.ts` (§11.3).
- `src/features/cardio/catalogOrder.ts`: `catalogOrder(cardioRows)` (global slugs in seed order, own A–Z); used by the picker's CARDIO preview and by `activities.ts`, so `activities.ts` stays in the lazy LOG CARDIO chunk.

### 11.2 Components
- `src/features/exercises/browse/GroupGrid.tsx` (tiles, both modes), `GroupHeader.tsx` (‹ GROUPS + heading), `useBrowseView.ts` (view state, scroll offset per view, focus targets, V1), `StarButton.tsx` (§6.5.2, V9; used in browse rows and, as a text variant, in the detail).
- `ExercisePicker.tsx`: home / group / favourites / all views; chip row and RECENT removed; FAVOURITES + MOST USED; ★ in row meta; footer summary + ‹ GROUPS; memory (§6.1.8) in `pickerMemory.ts` (module-level `Map<string, Memory>`, key passed by the caller as `memoryKey`: `"start"`, `"add:<draftId>"`, none for the routine editor; cleared by logout / session end, stale `add:` keys dropped with the draft).
- `src/features/progress/ExerciseList.tsx`: 5 rows + ALL EXERCISES (filter, SHOW ALL and archived removed).
- New `src/features/progress/ExercisesSheet.tsx` (lazy), registered in `sheets.ts` as `{ id: 'exercises', path: 'exercises', title: () => 'Exercises', load: … }`, added to the after-boot prefetch.
- `ExerciseDetailSheet.tsx`: FAVOURITE toggle (§6.5.3); ‹ EXERCISES for `from.sheet === 'exercises'` (pass the view back).
- `MePanel.tsx`: header gear, SETUP grouped card, SETTINGS button; Profile / Invites cards removed.
- `ProfileSheet.tsx`: section headings, ADMIN → Invites, body weight row removed; `sheets.ts` title "Settings"; `InvitesSheet` and `MemberSheet` show "‹ SETTINGS" for `from.sheet === 'profile'`.
- `CardioSheet.tsx`: ACTIVITY block → quick activities (wrapped) + ALL ACTIVITIES; activities view (§6.6.3); V10. Inputs, day chips, SAVE, record line and form memory unchanged.
- Unchanged: `StartFrom.tsx`, `useCatalog.ts`, `catalog.ts`, `useRecords.ts`, `outbox.ts`, `save_workout` payload.

### 11.3 Favourites store and sync (`src/features/exercises/favourites.ts`)
- `favouritesStore = createCacheStore<{ ids: string[] }>(CACHE_KEYS.favourites)`; new key `favourites: 'mova.favourites'` in `CACHE_KEYS` (cleared with all caches).
- Queue `mova.favouritesQueue` (`{ userId, ops }`), read / written like the outbox; removed by `clearWorkoutData` (manual logout) only.
- `useFavourites(userId): Set<string>` = `applyOps(cache, ops)`, re-renders on store and queue changes.
- `toggleFavourite(userId, exerciseId, on)`: `setOp` → notify → `flushFavourites(userId)`.
- `flushFavourites(userId)`: one flush at a time (like `flushOutbox`); per op `rpc('set_exercise_favourite')`; outcome per §6.5.4 steps 4–6; afterwards `refreshFavourites`.
- `refreshFavourites(userId)`: `from('exercise_favourites').select('exercise_id')`; replaces the cache; tolerant of a missing table (§6.5.4 step 8). Called once per session by the start sheet, the Exercises sheet and LOG CARDIO (next to `refreshRecordsOnce`).
- `OutboxSync.tsx`: its existing triggers also call `flushFavourites(userId)`.

### 11.4 Calls

| Action | Call |
|---|---|
| Star / unstar | `rpc('set_exercise_favourite', { p_exercise_id, p_favourite })` |
| Read favourites | `from('exercise_favourites').select('exercise_id')` |
| Everything else | Unchanged (catalog, `last_sets`, `exercise_records`, `fetchArchivedExercises`, `save_workout`) |

---

## 12. Accessibility

- Boxes are real `<button>`s with the full `aria-label` (§6.1.4); the grid is a `<ul>` of buttons in a section `aria-label="Muscle groups"`.
- View change (picker, Exercises sheet, LOG CARDIO): focus moves to the new heading (deeper) or to the opened box / chip / button (back); VoiceOver reads the heading. No extra live region.
- The picker's existing live region ("n exercises" while searching; "5 exercises selected from your last workout.") stays.
- Footer: ‹ GROUPS and START are separate buttons with ≥ 8 px gap; the summary line is `aria-hidden`.
- Star button: `aria-pressed` + `aria-label="Favourite: <name>"`; FAVOURITE in the detail: visible text + `aria-pressed`. The ★ in row meta and chips is `aria-hidden`; rows / chips add ", favourite" to their accessible name. No colour-only state: on / off differ by fill shape (filled vs. outline) as well as colour.
- LOG CARDIO: quick row `role="group"` "Activity"; ALL ACTIVITIES `aria-label="All activities, 12"`; activity groups `role="group"` labelled by their `<h3>`; chips `aria-pressed`.
- SETUP rows: one button each, `aria-label` "Weekly goal: 3 a week, every week" etc.; chevrons `aria-hidden`.
- Gear: `aria-label="Settings"`, 48 px; Settings section headings `<h3>`.
- Bebas only for box labels and view headings (≥ 24 px), never for counts under 24 px (they use `label`).
- Contrast: `--text-low` on `--surface-2` is AA for `body-s` / `label` (spec 01 §3.4); the outline star uses `--text-low` at 20 px on a 48 px target (non-text contrast ≥ 3:1, spec 01 §3.4).
- Reduced motion: §8.

## 13. Edge cases

| Case | Behaviour |
|---|---|
| New member, no records, no last sets, no favourites | No FAVOURITES / MOST USED / RECENT; home = search, (START FROM if routines exist), boxes. LOG CARDIO quick activities = Running, Walking, Hiking, Cycling; Running preselected |
| Records cache missing but last sets exist | MOST USED falls back to RECENT (5, heading "RECENT"); quick activities use last-set dates |
| Offline without catalog cache | Existing "Can't load exercises…" + TRY AGAIN (picker and Exercises sheet); LOG CARDIO "Loading activities…" (unchanged) |
| Custom exercises without a group | OTHER box, after the last strength group, before CARDIO |
| Custom cardio activities | Inside CARDIO with YOURS (picker); YOURS group in LOG CARDIO's activities view |
| A group whose only exercises are archived | No box; in the Exercises sheet they appear only under ARCHIVED |
| Mode `add`, all of a group already in the workout | Box shows "0", list shows them disabled as IN WORKOUT; same for favourites rows |
| `MAX_EXERCISES` reached | Unchanged rule; ‹ GROUPS stays enabled |
| Search typed inside a group view, then cleared | Back in the same view and scroll position |
| CREATE from a group view | Form pre-selects that group (CARDIO: type CARDIO); after CREATE the new exercise is selected and the view stays |
| Picks restored (Q5) but an exercise was archived meanwhile | Dropped silently from the restored selection (same rule as REPEAT LAST) |
| Picks restored while a workout draft exists | The start sheet redirects to `/workout` as today; memory for `start` is cleared |
| More than 5 favourites | Home shows 5 A–Z + ALL FAVOURITES · n |
| All favourites are also the most used | MOST USED shows the next ones (≤ 5) or hides when none are left |
| Starred exercise gets archived | Row stays in the table, hidden everywhere; after UNARCHIVE it is a favourite again |
| Star while offline, then reload offline | Star still shown (queue in localStorage); sent when online |
| Star on device 1, unstar on device 2 | Each device sends its own ops; the server keeps the last one; each device shows the server state after its next refresh (once per session on opening a list) |
| Starring a custom exercise of another member (forged request) | Refused by RLS (FV3); the client never offers it |
| Server refuses a queued op | Op dropped, list re-read, star returns to the server state; no message |
| 1.4.0 build before the migration ran | No favourites shown, stars stay queued, no error (§9.4) |
| Favourite exercise in the routine editor | FAVOURITES section shows; IN ROUTINE rows disabled |
| LOG CARDIO: preselected activity not among favourites / most used | It takes the 4th quick slot |
| LOG CARDIO: activity picked in the activities view, not in the quick set | It replaces the 4th slot for this open, shown selected |
| LOG CARDIO: more than 4 cardio favourites | First 4 A–Z as quick chips; the rest in the activities view with ★ |
| LOG CARDIO: a new global activity added by a later migration and not in `CARDIO_CATEGORIES` | Appears under MORE until the map is updated |
| LOG CARDIO: closed by accident in the activities view | Reopens in the form with the remembered activity and values (spec 12 form memory) |
| LOG CARDIO while a draft exists | Unchanged: hidden / redirect (spec 12 §6.1) |
| Long group label in another language later | Box text uses `overflow-wrap: anywhere`, may wrap to 2 lines (min height grows) |
| Exercise detail opened from Me's 5 rows | No `from` → no ‹ EXERCISES (unchanged); FAVOURITE button shown |
| Exercise renamed / archived in the detail, then ‹ EXERCISES | The sheet re-reads the catalog cache; an archived exercise moves to ARCHIVED |
| Non-admin | No ADMIN section, no Invites anywhere on Me |
| Deep link `/me/profile` | Opens Settings (same route) |
| Wide tiers (side sheet) | 3 box columns; footer row unchanged; Me SETUP single column at reading width |
| Logout and another member logs in on the same phone | Favourites cache and queue of the first member are gone; nothing leaks (per-user stores) |

## 14. Performance & bundle

- The start sheet is eager (spec 10 §3), so the picker changes and the favourites store ship in the `/today` entry. **Budget (amended after review 13): ≤ +4.5 kB gzip** for the entry vs 1.3.0 (43.33 kB). The first measurement of +2.92 kB missed a separate `useBrowseView` chunk that loads statically with the entry; the honest figure was ≈ +4.2 kB (47.53 kB). **Required trim:** `CreateExerciseForm` is loaded lazily by the picker (`React.lazy`, prefetched after boot with the lazy sheets; the CREATE button shows its normal loading state for the rare first-time wait). It only opens after a search without an exact match, and creating needs a connection anyway ("Can't create exercises offline"), so neither the first tap on START WORKOUT nor offline picking is affected. Everything else stays eager on purpose: boxes, views, favourites store and sync are what the first START WORKOUT tap renders, and must work offline. Record before / after in the PR (spec 12 §14 rule).
- `ExercisesSheet` is lazy and joins the post-boot prefetch (spec 10 §3.3). The LOG CARDIO changes (`activities.ts`, activities view) live in the existing lazy `CardioSheet` chunk.
- MOST USED, favourites rows, quick activities and tile counts are `useMemo` over cached arrays (≤ ~100 rows). One small extra request per session (favourites read), sent with the existing records refresh; star calls are one tiny RPC each.
- SQL: the favourites read uses the primary key prefix (`user_id`); the insert policy's `exists` uses the exercises primary key.

## 15. Doc and config updates
- `LINKS.md` (coder): new row **Exercises** `/me/exercises` ("Sheet: browse all exercises by muscle group, favourites, archived"); rename **Profile** → **Settings** (`/me/profile`, "name, crew sharing, workout preferences, password, invites for the admin, log out"); Me's description "stats, latest exercises, setup, settings"; Log cardio description "+ all activities grouped".
- `docs/decisions.md` (advisor, done with v2): entries for Q1–Q9, L1, D1–D5.
- `docs/NEXT.md` (advisor): spec 13 approved v2 → building.
- Spec 06 §4.3, spec 07 §4.3 and spec 12 §6.1 (Activity row) get a one-line pointer "superseded for layout by spec 13" (advisor, when building starts).
- PLAN.md §9 / §9.1 (main session, optional): `exercise_favourites` (owner-only, spec 13) in the RLS list.

## 16. Build order
1. Migration `<date>001000_exercise_favourites.sql` (§9.2) + smoke tests FV1–FV7 appended to the all-in-one script (§18). The user runs the migration in the Supabase SQL Editor, then the full smoke script (all earlier tests must still pass). Safe for production 1.3.0 (§9.4).
2. `database.types.ts` (§9.3). Pure modules + unit tests: `browse.ts`, `cardio/activities.ts`, favourites logic (§11.1).
3. Favourites store, queue, sync, `OutboxSync` hook (§11.3); `StarButton` + V9 in `/dev/ui`.
4. `GroupGrid`, `GroupHeader`, `useBrowseView` with V1 / V2; check at 0.25× in `/dev/ui`.
5. Picker rework (home with FAVOURITES + MOST USED, group / favourites / all views, results, footer, memory); verify start, `/workout/add` and the routine editor.
6. Me: short EXERCISES + `ExercisesSheet` (FAVOURITES, star rows, hint, ARCHIVED) + detail FAVOURITE and ‹ EXERCISES.
7. LOG CARDIO: quick activities, activities view, V10; verify the 2-tap repeat and the form memory.
8. Me: SETUP grouped card, gear, SETTINGS button; Settings regrouping, ADMIN → Invites, back labels.
9. `LINKS.md`, bundle check (§14), advisor review, `staging`, iPhone test (§19), release **1.4.0**.

## 17. Acceptance criteria
1. The picker has **no horizontally scrolling chip row** for muscle groups (START FROM keeps its row).
2. Home view at 390 × 844 for a member without history and favourites: search and **all group boxes** are visible after at most one scroll of ≤ 1 screen height.
3. Every catalog exercise can be selected in **≤ 2 taps** from the home view without typing (box, row).
4. Box order equals `muscle_groups.sort_order`; OTHER only with ungrouped customs; CARDIO last and full width; a lonely last strength box spans the row.
5. A box shows its exercise count and, with picks in it, a chalk badge with the pick count (V2); its `aria-label` says both.
6. Group view lists done exercises first (sessions desc) and NOT DONE YET A–Z (Q4).
7. MOST USED shows ≤ 5 non-favourite exercises done in the last 91 days, ordered by sessions; falls back to RECENT without a records cache; hidden when empty.
8. ‹ GROUPS exists at the top of the group / favourites / all views and in the footer; going back restores the home scroll position and focuses the opened box or button.
9. Search shows results across all groups in every view; clearing returns to the previous view and position.
10. Footer shows a one-line summary of the picks with "+n" overflow; START / ADD keep their labels and counts.
11. Picks, view and search survive an accidental close within the app session (Q5); START / ADD, logout and reload clear them. START FROM never pre-selects anything.
12. Mode `add` and the routine editor use the same views; IN WORKOUT / IN ROUTINE rows stay disabled.
13. Creating an exercise from a group view pre-selects that group (CARDIO → type CARDIO).
14. **Favourites:** the migration adds only `exercise_favourites` and `set_exercise_favourite`; FV1–FV7 and all earlier smoke tests pass; the 1.3.0 production client works unchanged after the migration.
15. A member can star / unstar with the star button (Exercises sheet rows) and the FAVOURITE button (detail), never only by a gesture; picker rows have no star button (D1).
16. Favourites show as FAVOURITES (≤ 5 A–Z + ALL FAVOURITES · n) above MOST USED in the picker and above the boxes in the Exercises sheet, with ★ in group views and on LOG CARDIO chips; stars and ★ are chalk, never gold.
17. Starring works offline: the star changes at once, survives a reload, and is on the server after the phone is online again; a refused op falls back silently; logout clears cache and queue.
18. No crew, Wrapped or stats output contains favourites (FV6); another member cannot read, add or remove a member's favourites (FV3–FV5).
19. **LOG CARDIO:** no horizontal scrolling in the sheet; ≤ 4 quick activities (favourites A–Z, then most used, filled with catalog order) + ALL ACTIVITIES; the preselected activity is always among them; quick order does not change while the sheet is open.
20. LOG CARDIO's activities view groups all cardio activities as ON FOOT, BIKE & SWIM, MACHINES, WORKOUTS, (MORE), YOURS in a fixed order; any activity is selectable in ≤ 2 taps from the form.
21. LOG CARDIO's fast path is unchanged: last activity preselected, repeat = 2 taps (LOG CARDIO, SAVE), new values ≈ 5 taps; inputs, days, SAVE, record line and form memory behave as spec 12 §6.1.
22. Me shows at most 5 exercises under EXERCISES plus ALL EXERCISES; no filter chips and no SHOW ALL toggle on Me.
23. The Exercises sheet shows FAVOURITES, the same boxes with "n TRAINED", group views with trained-first order, the one-line star hint only without favourites, and ARCHIVED only when archived own exercises exist.
24. A row in the Exercises sheet opens the detail with ‹ EXERCISES, which returns to the same view.
25. Me order: header (with gear) → STATS → EXERCISES → SETUP (Weekly goal, Routines, Body weight as one grouped card) → SETTINGS button. No Profile or Invites card on Me.
26. Gear and SETTINGS open the same sheet titled "Settings" at `/me/profile`; sections NAME, CREW, WORKOUT, ACCOUNT, ADMIN (admin only, with Invites ›); Crew's existing settings links still open it; sheets opened from it show "‹ SETTINGS".
27. V1, V2, V9, V10 follow §8 incl. reduced motion; nothing on Me animates.
28. All new targets ≥ 48 px; focus order and VoiceOver labels as §12; no gold anywhere new.
29. `/today` entry grows ≤ 4.5 kB gzip (§14, amended after review 13) with `CreateExerciseForm` lazy in the picker; `ExercisesSheet` is lazy and prefetched; LOG CARDIO changes (`activities.ts`) stay in its lazy chunk.

## 18. Smoke tests (SQL, append to `supabase/snippets/smoke_test_all_in_one.sql`)

Append after CA13, before "write the results". Same rules as the existing script: placeholders only (`<ADMIN_UUID>`, `<B_UUID>`, …), never real IDs; every check runs in its own sub-transaction and is rolled back (P0099). Update the header line to "… phase 9 (cardio, CA1-CA13), phase 10 (favourites, FV1-FV7): ALL IN ONE." Uses the existing variables `a`, `b`, `ex`, `ex2`, `n`, `n2`, `t`, `ok`, `detail`, `res`.

| # | As | Check | Expect |
|---|---|---|---|
| FV1 | anon | read `exercise_favourites`; call `set_exercise_favourite` | permission denied for both |
| FV2 | A | star `ex` twice, count; unstar twice, count | 1, then 0 (idempotent) |
| FV3 | A / B | B creates an own exercise; A stars it; A stars an unknown id; B stars its own | RLS refusal, RLS refusal, ok |
| FV4 | B | A stars `ex`; B reads A's rows, deletes them, unstars `ex` itself | B sees 0 of A's rows; A's row still exists |
| FV5 | B / A | insert with `user_id`; update any column | permission denied for both |
| FV6 | postgres | `set_exercise_favourite` is security invoker; no other function in `public` / `private` mentions `exercise_favourites` | 1 invoker function; 0 other matches (crew, Wrapped, stats never read favourites) |
| FV7 | postgres | RLS enabled on the table; anon has no table privilege | true; no privilege |

```sql
  ------------------------------------------------------------------ phase 10 (favourites, spec 13 §18)
  -- Needs the migration <date>001000_exercise_favourites.sql. Every check is rolled back.
  t := 'FV1 anon cannot read or set favourites';
  n := 0;
  begin
    set local role anon;
    perform 1 from public.exercise_favourites;
    raise exception using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
    when others then if sqlerrm like 'permission denied%' then n := n + 1; end if; end;
  begin
    set local role anon;
    perform public.set_exercise_favourite(ex, true);
    raise exception using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
    when others then if sqlerrm like 'permission denied%' then n := n + 1; end if; end;
  res := res || array[t, (n = 2)::text, n || ' of 2 denied'];

  t := 'FV2 star and unstar are idempotent';
  begin
    set local role authenticated; perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', a), true);
    perform public.set_exercise_favourite(ex, false);   -- clean start (A may have starred it for real)
    perform public.set_exercise_favourite(ex, true);
    perform public.set_exercise_favourite(ex, true);
    select count(*) into n from public.exercise_favourites where exercise_id = ex;
    perform public.set_exercise_favourite(ex, false);
    perform public.set_exercise_favourite(ex, false);
    select count(*) into n2 from public.exercise_favourites where exercise_id = ex;
    ok := n = 1 and n2 = 0;
    detail := format('rows after star x2: %s, after unstar x2: %s', n, n2);
    raise exception using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
    when others then ok := false; detail := sqlerrm;
  end;
  res := res || array[t, ok::text, detail];

  t := 'FV3 only global or own exercises can be starred';
  begin
    n := 0;
    set local role authenticated; perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', b), true);
    insert into public.exercises (name, kind) values ('FV3 Private press', 'weighted') returning id into ex2;
    perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', a), true);
    begin   -- B's own exercise
      perform public.set_exercise_favourite(ex2, true);
    exception when others then if sqlerrm like '%row-level security%' then n := n + 1; end if; end;
    begin   -- an id nobody has
      perform public.set_exercise_favourite('00000000-0000-4000-8000-000000000000', true);
    exception when others then if sqlerrm like '%row-level security%' then n := n + 1; end if; end;
    perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', b), true);
    perform public.set_exercise_favourite(ex2, true);   -- B may star its own
    select count(*) into n2 from public.exercise_favourites where exercise_id = ex2;
    ok := n = 2 and n2 = 1;
    detail := format('refused for A: %s of 2; B''s own starred: %s', n, n2);
    raise exception using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
    when others then ok := false; detail := sqlerrm;
  end;
  res := res || array[t, ok::text, detail];

  t := 'FV4 favourites are private: others cannot read or remove them';
  begin
    set local role authenticated; perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', a), true);
    perform public.set_exercise_favourite(ex, true);
    perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', b), true);
    select count(*) into n from public.exercise_favourites where user_id = a;
    delete from public.exercise_favourites where user_id = a;
    perform public.set_exercise_favourite(ex, false);   -- B's unstar must not touch A's row
    perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', a), true);
    select count(*) into n2 from public.exercise_favourites where exercise_id = ex;
    ok := n = 0 and n2 = 1;
    detail := format('A''s rows seen by B: %s; A''s row after B''s delete / unstar: %s', n, n2);
    raise exception using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
    when others then ok := false; detail := sqlerrm;
  end;
  res := res || array[t, ok::text, detail];

  t := 'FV5 user_id is not insertable, no update';
  n := 0;
  begin   -- B tries to write a favourite for A
    set local role authenticated; perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', b), true);
    insert into public.exercise_favourites (user_id, exercise_id) values (a, ex);
    raise exception using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
    when others then if sqlerrm like 'permission denied%' then n := n + 1; end if; end;
  begin   -- nobody may update
    set local role authenticated; perform set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', a), true);
    update public.exercise_favourites set created_at = now();
    raise exception using errcode = 'P0099';
  exception when sqlstate 'P0099' then null;
    when others then if sqlerrm like 'permission denied%' then n := n + 1; end if; end;
  res := res || array[t, (n = 2)::text, n || ' of 2 denied'];

  t := 'FV6 setter is invoker; no other function reads favourites';
  select count(*) into n from pg_proc p join pg_namespace ns on ns.oid = p.pronamespace
  where ns.nspname = 'public' and p.proname = 'set_exercise_favourite' and not p.prosecdef;
  select count(*) into n2 from pg_proc p join pg_namespace ns on ns.oid = p.pronamespace
  where ns.nspname in ('public', 'private') and p.proname <> 'set_exercise_favourite'
    and p.prosrc ~* 'exercise_favourites';
  res := res || array[t, (n = 1 and n2 = 0)::text, format('invoker setter %s; other functions mentioning the table %s', n, n2)];

  t := 'FV7 RLS on, anon without privileges';
  select count(*) into n from pg_class where oid = 'public.exercise_favourites'::regclass and relrowsecurity;
  select count(*) into n2 from information_schema.role_table_grants
  where table_schema = 'public' and table_name = 'exercise_favourites' and grantee = 'anon';
  res := res || array[t, (n = 1 and n2 = 0)::text, format('rls %s; anon grants %s', n, n2)];
```

Run after the migration; all earlier checks (C1–C13, W1–W8, IC1–IC8, CA1–CA13) must stay PASS. Nothing needs deleting afterwards (every check is rolled back).

## 19. iPhone test checklist (staging)
1. Push day without typing: 5 exercises from 3 groups, no sideways scrolling.
2. Cardio + strength: CARDIO box → Cycling, LEGS → Squat → START.
3. MOST USED shows your usual exercises (no favourites in it).
4. Swipe the start sheet down with 3 picks → reopen → picks still there (Q5); START → next open is empty.
5. Safari edge swipe back inside a group view closes the sheet (expected) and the picks survive.
6. `/workout/add` and the routine editor: boxes and FAVOURITES work, IN WORKOUT / IN ROUTINE disabled.
7. Search "row" from inside BACK → results from all groups → clear → back in BACK.
8. Star Bench press in Me → ALL EXERCISES → CHEST; open START WORKOUT → FAVOURITES shows it; unstar in its detail → gone.
9. Airplane mode: star Running → reload → still starred → airplane off → open on another device / after a refresh → still starred.
10. LOG CARDIO: no sideways scrolling; Running preselected; repeat with 2 taps; ALL ACTIVITIES → MACHINES → Stair stepper → back in the form with it selected; a starred cardio activity is among the quick chips with ★.
11. Me is short: STATS, 5 exercises, SETUP, SETTINGS; the gear is reachable.
12. ALL EXERCISES → BACK → Deadlift → ‹ EXERCISES → still in BACK.
13. Settings: sections readable; Tap to log toggles; Invites (admin) and ‹ SETTINGS; LOG OUT warning with a draft.
14. Crew: nothing about favourites anywhere (also in a friend's view of you).
15. Reduce Motion on: view changes fade only; the star switches without scaling.
16. VoiceOver: a box reads "Chest, 8 exercises, 2 picked"; after opening, the heading is read; the star reads "Favourite: Bench press, toggle button".
17. Production (1.3.0) still logs a workout after the migration (before the release).

## 20. Later / not planned
- **True 3-month frequency** for MOST USED and the quick activities: extend `exercise_records` with `sessions_91d` (security invoker, read-only). Only if the all-time approximation feels wrong in use.
- **Reordering favourites by hand** (drag + buttons): only if A–Z feels wrong in use.
- **Equipment filter**: needs an `equipment` column and data for 60 exercises; not planned.
- **Body diagram, A–Z index bar, star buttons on picker rows**: not planned (§0, D1).

## 21. Sources
- [HV1] Hevy Help, "Hevy Exercise Library: 400+ Exercises and Custom Exercises": https://help.hevyapp.com/hc/en-us/articles/35688251991575-Hevy-Exercise-Library-400-Exercises-and-Custom-Exercises (search summary; the page refused automated fetches)
- [HV2] Hevy Help, Settings section and "Hevy Statistics Explained": https://help.hevyapp.com/hc/en-us/sections/34136262177559-Settings · https://help.hevyapp.com/hc/en-us/articles/35702030346903-Hevy-Statistics-Explained-Track-Your-Training-Progress-and-Muscle-Growth (search summary)
- [SL1] StrengthLog Help (exercise list: most used first, All exercises, body image filter, A–Z / most used sort): https://help.strengthlog.com/?p=1673
- [FB1] Fitbod Help, "Editing Workouts in Fitbod": https://help.fitbod.me/hc/en-us/articles/360006335593-Editing-Workouts-in-Fitbod (search summary)
- [JF1] JEFIT exercise library: https://www.jefit.com/features/exercise-library
- [ST1] Strong Help Center, Exercises category: https://help.strongapp.io/category/96-exercises
- [AP1] Apple Support, "Start a workout on Apple Watch": https://support.apple.com/en-us/101171
- [AP2] Apple HIG, Lists and tables: https://developer.apple.com/design/human-interface-guidelines/lists-and-tables
- [AP3] Apple HIG, Settings: https://developer.apple.com/design/human-interface-guidelines/settings
- [AF1] Apple iPhone User Guide (Fitness / Health: picture or initials at the top right): https://support.apple.com/guide/iphone/fill-out-your-health-details-iph08022b194/16.0
- [GF1] Google Fit Help, "Add & edit fitness activities": https://support.google.com/fit/answer/6223934
- [GF2] Fitbit Community (recent and most used activity lists): https://community.fitbit.com/t5/Android-App/Adding-manual-activity-is-broken-beyond-comprehension/td-p/5779603
- [GR1] Garmin Forums, "I don't like the new recently used strength exercises sorting": https://forums.garmin.com/apps-software/mobile-apps-web/f/garmin-connect-mobile-andriod/386892/i-don-t-like-the-new-recently-used-strength-exercises-sorting
- [GR2] Garmin Forums, request for favourites and frequency sorting: https://forums.garmin.com/apps-software/mobile-apps-web/f/garmin-connect-mobile-ios/283141/request-strength-training-activity-bulk-edit-exercises-and-remove-recent-exercises-from-the-selector
- [GC1] DC Rainmaker, Garmin Connect redesign walk-through (2024): https://www.dcrainmaker.com/2024/01/garmin-connect-through.html
- [SV1] Strava Support, iPhone / Android App Settings: https://support.strava.com/hc/en-us/articles/216917327-iPhone-App-Settings · https://support.strava.com/hc/en-us/articles/216919067-Strava-App-Settings-Android
- [SV2] Strava Support, "What sport types does Strava support?" (sport types grouped as Foot / Cycle / Water / Winter / Strength / Other Sports): https://support.strava.com/en-us/articles/15402005-what-sport-types-does-strava-support
- [NN1] Nielsen Norman Group, "Beware Horizontal Scrolling…": https://www.nngroup.com/articles/horizontal-scrolling/
- [NN2] Nielsen Norman Group, "Mobile Carousels": https://www.nngroup.com/articles/mobile-carousels/
- [BM1] Baymard Institute, "Avoid Horizontal Tabs": https://baymard.com/research-articles/avoid-horizontal-tabs
- [EB1] eBay Playbook, Filtering patterns: https://playbook.ebay.com/design-system/patterns/filtering-patterns
- [SAP1] SAP Fiori for Android, Sort and filter: https://www.sap.com/design-system/fiori-design-android/v26-4/patterns/sort-and-filter/usage (search summary)
- [BG1] Bento grid practice notes: https://www.saasframe.io/md/blog/designing-bento-grids-that-actually-work-a-2026-practical-guide · https://www.freecodecamp.org/news/bento-grids-in-web-design/ (design blogs, not usability studies)

Evidence note: Hevy, Fitbod, SAP and some Hevy settings details come from search summaries because the pages refused automated fetches; StrengthLog, Apple, NN/g, Baymard, Garmin forum, Strong and Strava's sport type list were read directly. The recommendations do not depend on any single unverified source.
