# Spec 13 – Exercise browsing and a calmer Me

> Status: **Draft v1 (2026-12-22), waiting for the user's answers in §0.** Nothing is built before approval.
> Author: advisor · Date: 2026-12-22 · Branch (after approval): `feature/exercise-browsing` (from `staging`) · Release: **1.4.0** (MINOR, feature)
> Sources: `CLAUDE.md` · PLAN.md §1, §4, §6, §7.1, §10, §14 · `docs/NEXT.md` · `docs/decisions.md` · specs 01 (§5.3 type, §6 spacing / touch, §7 motion, §8 components), 02 (§6.1 sheets one level, swap), 03 (tiers, side sheet), 06 (§4.3 start sheet, §7.3 seed), 07 (§0.2 routines optional, §3.1 sheet swaps, §4.3 Me, §4.12 dashboard, §6 D3), 12 (§3 cardio catalog, §6.4 Me) · code: `src/features/exercises/ExercisePicker.tsx`, `StartFrom.tsx`, `useCatalog.ts`, `catalog.ts`, `types.ts`, `src/features/workouts/StartSheet.tsx`, `src/features/routines/RoutineEditorSheet.tsx`, `src/features/me/MePanel.tsx`, `src/features/progress/ExerciseList.tsx`, `useRecords.ts`, `src/features/profile/ProfileSheet.tsx`, `src/features/crew/CrewPanel.tsx`, `MemberSheet.tsx`, `src/app/sheets.ts`, `SheetHost.tsx`, `src/components/Card.tsx`, `src/lib/motion.ts` · migrations `20261217000400_focus_flow.sql`, `20261222000900_cardio.sql` · web research §3 (sources in §20).
> User feedback (2026-12-22, translated): (1) the exercise picker after START WORKOUT: search and REPEAT LAST are fine, but the muscle-group chip row is cumbersome and the list below it is very long; idea: categories, e.g. "bento boxes". (2) Me → exercises at the bottom: gets too long; SHOW ALL EXERCISES is again one endless list. (3) Me → Profile, Weekly goal, Routines, Body weight, Invites get lost between the stats and the exercises; wants a clearer separation.

---

## 0. Open questions for the user

Each question has a recommendation. "Alles wie empfohlen" is enough. The questions are short so they translate simply.

| # | Question (simple wording) | Options | Recommendation | Why | Sections |
|---|---|---|---|---|---|
| Q1 | **Exercise list after START WORKOUT: how should it look?** | **A** Boxes: one box per muscle group (CHEST, BACK, …, CARDIO). Tap a box → only that group's exercises. **B** Fold-out list: all groups as closed headers, tap one to open it. **C** Keep the long list, but a FILTER button opens all groups at once. | **A (boxes)** | All 12 groups are visible at once (no sideways scrolling), a group has only 2–10 exercises, so every exercise is 2 taps away without typing. B still gets long when several groups are open; C keeps the long list | §4.1, §6.1 |
| Q2 | **What should be at the top of the list, above the boxes?** | **A** "MOST USED": your 5 most used exercises of the last 3 months. **B** "RECENT": the last 8 you did (as today). **C** Nothing, only the boxes | **A (MOST USED, 5)** | Your staple exercises stay in a stable place. RECENT mostly repeats your last workout, and REPEAT LAST already does that | §4.1, §6.1.3 |
| Q3 | **Order of the boxes?** | **A** Always the same order (Chest, Back, Shoulders, … Cardio). **B** Your most trained groups first | **A (always the same)** | You learn where a box is. Moving boxes make you search again every time (Garmin users complained about exactly that, §3.4) | §6.1.4 |
| Q4 | **Order inside a box?** | **A** Exercises you have done first (most often first), then "NOT DONE YET" A–Z. **B** Simply A–Z | **A** | Your usual exercises are at the top; the rest stays easy to find | §6.1.5 |
| Q5 | **You closed the list by accident. Should your picks still be there when you open it again?** | **Yes** (until you start, or until the app is closed) / **No** (always start empty) | **Yes** | A swipe down or the iPhone back swipe would otherwise throw away 4–5 picks. Routines are still never pre-selected (spec 07 §0.2) | §6.1.8 |
| Q6 | **Me → exercises: how should it look?** | **A** Me shows only your 5 latest exercises plus a button **ALL EXERCISES**. That opens its own screen with the same boxes as Q1. **B** The boxes directly on Me. **C** Tabs on Me: STATS · EXERCISES | **A** | Me stays short. The full list gets the same boxes and search as the picker, so you learn one pattern. B makes Me long again; C hides the stats | §4.2, §6.2 |
| Q7 | **Me → Profile, Weekly goal, Routines, Body weight, Invites: where should they go?** | **A** Weekly goal, Routines, Body weight become one clear block "SETUP" on Me. Profile, app settings and Invites go into one **Settings** screen: a gear button top right on Me, and a SETTINGS button at the very bottom. **B** Everything (also goal, routines, body weight) into Settings. **C** Tabs on Me: STATS · EXERCISES · SETTINGS | **A** | Goal, routines and body weight are about your training and you use them now and then, so they stay visible but grouped. Profile and settings are rare, so they go behind the gear, like Strava and Hevy do it (§3.5) | §4.3, §6.3, §6.4 |
| Q8 | **Name of that screen?** | "Settings" / "Profile & settings" | **"Settings"** | Short; everyone knows the gear. Your name, avatar and email stay at its top | §6.4 |
| Q9 | **Favourites (a star on an exercise)?** | Now / later / never | **Later** | Needs a new database table. MOST USED (Q2) covers most of it without any database change | §19 |

**Decided by the advisor (tell me if you disagree):**
- **No body diagram** (tap on a body picture) as the main picker. It looks generic next to MOVA's type-only style, small groups (forearms, calves) become tiny targets on a 375 px phone, CARDIO does not fit on a body, and it is harder for VoiceOver. Words in boxes are faster for 12 groups (§3.3).
- **No A–Z letter bar** at the side. Apple advises against it when rows have a control on the right edge (our selection circle) (§3.3), and with boxes the lists are short anyway.
- **No new gestures.** Everything new is a button (§7).
- The **LOG CARDIO** sheet keeps its activity chip row (most-recent first, last one pre-selected). Most people use 1–3 activities, so it does not have the picker's problem (§19).

---

## 1. Goal & scope

**Goal:** finding an exercise is fast and calm. After START WORKOUT you see your usual exercises and all muscle groups at once, as big boxes; one tap opens a short list. Me becomes a short page with three clear parts: your stats, your exercises (short, with a full browser behind one button), and your setup; account and app settings live behind a gear.

**Done when:** on the iPhone (1) a member picks a push day (2 chest, 2 shoulder, 1 triceps exercise) without typing and without any sideways scrolling; (2) every exercise of the catalog is reachable in at most 2 taps from the picker's start view; (3) Me ends after the 5 latest exercises, the SETUP block and a SETTINGS button; (4) ALL EXERCISES opens a browser with the same boxes, and an exercise's detail opens from it and goes back to the same group; (5) the gear opens Settings with Profile, crew sharing, workout preferences, password, Invites (admin) and LOG OUT.

| In | Out |
|---|---|
| Picker (start sheet, add sheet `/workout/add`, routine editor): group boxes, group view, MOST USED, search unchanged, START FROM unchanged, footer with a one-line summary of the picks, picks kept after an accidental close (Q5) | Favourites / pinning (Q9, later, needs a table) |
| Me: 5 latest exercises + ALL EXERCISES; new **Exercises** sheet (browse mode of the same boxes); archived own exercises inside it | Equipment filter (MOVA has no equipment data; would need a schema change) |
| Me: SETUP block (Weekly goal, Routines, Body weight) as one grouped list | Body diagram, A–Z letter bar (§0) |
| Settings: gear in Me's header + SETTINGS row at Me's end → the Profile sheet, renamed "Settings" and grouped into labelled sections; Invites moves into it | Changes to the stats dashboard (spec 07 §4.12, spec 12 §6.5) |
| One shared browsing module for picker and Me | LOG CARDIO activity row (§0) |

**Data model changes: none.** MOST USED and "done first" use the existing `exercise_records` cache (`mova.records`: `session_count`, `last_date` per exercise) and the catalog cache. No migration, no new RPC.

**RLS impact: none.** No new tables, columns, policies or functions. The new screens read the same rows through the same owner-only / global-read rules as today (spec 06 §8, spec 07 §8).

---

## 2. Problem analysis: what the code does today

### 2.1 Catalog size (migrations)

| Source | Rows |
|---|---|
| `20261217000400_focus_flow.sql` §7.3 seed | 50 strength exercises in 11 muscle groups: chest 8, back 8, shoulders 5, biceps 3, triceps 3, forearms 2, core 6, legs 9, glutes 2, calves 2, full body 2 |
| `20261222000900_cardio.sql` seed | 10 cardio activities in the new group `cardio` (sort 120) |
| Custom exercises | any number per member, with a group or none ("Other") |

**Total: 60 global exercises in 12 groups**, plus customs. Largest group: 10 (cardio), smallest: 2. This size matters for the design: 12 groups fit on one screen as boxes, and no group list needs scrolling.

### 2.2 Picker (`ExercisePicker.tsx`, used by `StartSheet`, `/workout/add` and the routine editor)

Order top to bottom today:
1. Search field (good, user keeps it).
2. START FROM row (`StartFrom.tsx`): routine chips + REPEAT LAST, only with no search, no filter, nothing selected (good, user keeps it).
3. **Muscle chip row:** ALL + 12 group chips (13 buttons) in **one horizontally scrolling row** on compact (`overflow-x-auto`, wraps only from 768 px). At 390 px roughly the first 3–4 chips are visible (estimate from chip widths); BICEPS … CARDIO are off-screen, **CARDIO is the very last**, although it is a whole kind of training. Single select, tap again to clear.
4. **RECENT:** up to 8 exercises, most recent first (`lastSets[].date`).
5. **The full catalog**, grouped by muscle group with a heading each, A–Z inside, always rendered below RECENT (also with a filter it lists that group).

**Length:** a new member sees 60 rows (min 56 px) + 12 headings ≈ **3 700 px**, a member with history ≈ 4 200 px with RECENT, i.e. **about 6 screen heights** inside the sheet. Exercises in RECENT appear twice. The only ways to shorten it are typing or the sideways chip row.

**Why the chips feel cumbersome:** horizontal scrolling is not expected and its cues have weak information scent (NN/g, §3.2); Baymard found horizontally scrolled tabs hidden by the viewport cost "significant time and effort" (§3.2); chip guidance moves from chips to a list once there are more than ~8 values (§3.2). 13 values is past that.

### 2.3 Me (`MePanel.tsx`, `ExerciseList.tsx`)

Order: header (avatar, name, @username) → **STATS** dashboard (blocks A–F, spec 07 §4.12 + spec 12 §6.5, several screens tall) → **five cards without a heading** (`card-grid`: Profile, Weekly goal, Routines, Body weight, Invites for the admin) → **EXERCISES** (heading, the same horizontal chip row, **every exercise you ever did**, newest first, then **SHOW ALL EXERCISES** which appends all never-done exercises and the archived ones).

- The cards have no heading, look like the stats cards above them and sit between two long sections, so they read as "more dashboard". That is the "lost" feeling (feedback 3).
- **Profile** is not only a profile: the sheet also holds the crew sharing switch, "Tap to log", "Times and rest timer", password and LOG OUT (`ProfileSheet.tsx`). The app's settings are hidden behind a card called "Profile".
- The exercise list grows with every new exercise; SHOW ALL turns it into ~60+ rows (feedback 2). The filter row has the same sideways problem as the picker.

---

## 3. Research

### 3.1 How strong apps let you pick an exercise

| App | Library size | How you find an exercise | Notes | Source |
|---|---|---|---|---|
| **Hevy** | 400+ | Search bar + filter buttons for **equipment** and **target muscles**; add several at once; library also reachable from Profile → Exercises | Filters, not a scrolling chip row | [HV1] |
| **StrengthLog** | 600+ | Start view = **your most used exercises** (adapts to you, not to all users); "All exercises" = one long list split into Strength / Cardio / Mobility, grouped by muscle; tap a **small body image** to filter by muscle; sort **A–Z or most used** | Shows the "most used first" pattern and a body picker as a filter, not as the main view | [SL1] |
| **Fitbod** | large | Tabs by muscle group, a Categories tab (e.g. Bodyweight only, Cardio), own exercises under "Added By Me"; filter icon: sort **alphabetically or by most logged** | Categories as entry points; "most logged" sort | [FB1] |
| **JEFIT** | 1 400+ | Select **by muscle** or **by equipment**; 10 muscle groups, 38 muscles | Categories first | [JF1] |
| **Apple Workout (watch)** | ~80 types | Short personal list; "As you use the app and choose workouts, the order of workouts reflects your preferences."; the rest behind **Add Workout** | Short personal list + full library behind one button | [AP1] |
| **Google Fit** | ~100 types | Add → Add activity; community reports show "recent" and "most used" lists | Recent + most used | [GF1], [GF2] |
| **Strong** | – | Its public help center documents creating / hiding / merging exercises, not the picker layout | Not used as evidence | [ST1] |

### 3.2 General guidance on long lists and filters on mobile

- **Sideways scrolling is missed.** "People expect to scroll vertically for additional content, but they don't expect to scroll sideways." Cues for horizontal scrolling have weak information scent [NN1]. On mobile carousels, a hurried user may never notice them; critical items should be reachable another way [NN2].
- **Horizontally scrolled tabs** cost "significant time and effort" when the needed one is off-screen; practical limit ~2–3 tabs on mobile [BM1].
- **Chips are for a few values.** Design systems keep chips for a small set of frequent toggles and switch to a list picker when there are more than about eight values [SAP1], [EB1].
- **Alphabetical as the only order** is a weak default for long lists; search plus a stronger order (usage) is better [EB1].
- **Settings belong where people expect them:** "Put general, infrequently changed settings in your custom settings area"; task-specific options (like filtering a list) stay on the screen they affect; "Minimize the number of settings you offer." [AP3]

### 3.3 Patterns evaluated for MOVA

| Pattern | Fit for 60 exercises / 12 groups | Verdict |
|---|---|---|
| **Category tiles ("bento") + drill-in** | 12 groups visible at once; each group list ≤ 10 rows fits one screen; 2 taps to any exercise | **Recommended** (Q1 A). Keep tiles uniform and the order fixed: bento layouts "don't stack gracefully" on small screens and stacking erases a size hierarchy [BG1], so MOVA uses one tile size + one full-width CARDIO tile, not a size-per-importance collage |
| Accordion (collapsible group headers) | No view change, but several open groups make it long again; header rows are less scannable than tiles | Option B |
| Filter sheet / panel + long list (Hevy) | Good for 400+ items with 2 filter dimensions; MOVA has one dimension (group) and few items | Option C |
| Search-first only | Already there and stays at the top; but typing with sweaty fingers is slower than two taps for known names | Kept, not alone |
| Recent / most used on top | Strong evidence (StrengthLog, Fitbod, Apple, Google) | Kept as **MOST USED** (Q2) |
| Stable vs. usage-based order | A Garmin user on recency sorting: "everything will always be at a different position every-time" [GR1] | Fixed tile order (Q3); usage order only in the small MOST USED block and inside a group (Q4) |
| A–Z index bar | Apple: avoid an index when rows have trailing controls [AP2]; our rows have the selection circle on the right | Not used |
| Body diagram | StrengthLog uses it as a secondary filter [SL1]; tiny targets for forearms / calves at 375 px, no place for cardio, weak with VoiceOver | Not used |
| Favourites | Requested by users of several apps [GR2]; needs a per-user table in MOVA | Later (Q9) |

### 3.4 What MOVA takes from it

1. **Show all categories at once**, never in a sideways row (NN/g, Baymard, chip guidance).
2. **A short personal list first** (StrengthLog, Apple, Google): MOST USED, 5 rows, from data MOVA already has.
3. **Stable positions** for everything a user learns by place (Garmin complaint): fixed tile order; usage order only where the list is short.
4. **Same pattern in picker and Me** (Hevy reaches the same library from the picker and from Profile): learn once.

### 3.5 Where apps put settings

| App | Profile / stats screen | Settings |
|---|---|---|
| **Strava** | "You" tab with stats and profile | Gear icon in the upper right of the You tab [SV1] |
| **Hevy** | Profile tab holds Statistics, Exercises, Measures, Calendar as entries | Gear icon top right of Profile [HV2] |
| **Garmin Connect** | Home with customizable cards | More → Settings, unchanged by the 2024 redesign [GC1] |
| **Apple Fitness / Health** | Summary | Your picture or initials at the top right [AF1] |

Pattern: the profile / stats screen shows training content; **settings sit behind one icon at the top right**; personal data entries (measures, goals) stay as visible entries on the profile screen. MOVA follows this (Q7 A), plus a SETTINGS row at the end of Me because the top right is far from the thumb.

---

## 4. Directions and recommendation

### 4.1 Area 1 – Picker after START WORKOUT

**Direction A – Group boxes + group view (recommended, Q1 A)**

```
 Start workout                               ✕
 ┌──────────────────────────────────────────┐
 │ ⌕  Search exercises                      │
 └──────────────────────────────────────────┘
 START FROM
 [↻ REPEAT LAST  Chest & triceps · Tue] [PUSH  NEXT 5] →     ← unchanged
 MOST USED
 Bench press        Chest · last 80 × 8          ◯
 Squat              Legs · last 100 × 5          ①
 Pull-up            Back · last +10 kg × 8       ◯
 Running            Cardio · last 5.20 km · 28:30 ◯
 Lateral raise      Shoulders · last 10 × 12     ◯
 MUSCLE GROUPS
 ┌────────────────────┐ ┌────────────────────┐
 │ CHEST            8 │ │ BACK             8 │
 └────────────────────┘ └────────────────────┘
 ┌────────────────────┐ ┌────────────────────┐
 │ SHOULDERS        5 │ │ BICEPS           3 │
 └────────────────────┘ └────────────────────┘
 │ TRICEPS          3 │ │ FOREARMS         2 │
 │ CORE             6 │ │ LEGS         ①   9 │      ① = 1 picked in this group
 │ GLUTES           2 │ │ CALVES           2 │
 ┌─────────────────────────────────────────────┐
 │ FULL BODY                                 2 │      odd count: last tile spans both columns
 └─────────────────────────────────────────────┘
 ┌─────────────────────────────────────────────┐
 │ CARDIO                                   10 │      always full width, after the strength groups
 │ Running · Walking · Cycling · +7            │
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
 Bench press           last 80 × 8           ①      ← done before, most sessions first (Q4)
 Incline dumbbell press last 30 × 10         ②
 Dip                   last +10 kg × 8       ◯
 NOT DONE YET
 Chest fly                                   ◯      ← A–Z
 Dumbbell bench press                        ◯
 Incline bench press                         ◯
 Machine chest press                         ◯
 Push-up                                     ◯
 ─────────────────────────────────────────────
 Squat · Bench press · Incline dumbbell press
 [ ‹ GROUPS ]  [      START WORKOUT · 3      ]      ← back also in the thumb zone
```

- Pros: no sideways scrolling; all 12 groups visible; ≤ 10 rows per group (fits one screen); 2 taps to any exercise; the boxes are the "bento" the user asked for, in MOVA type (Bebas words, no icons).
- Cons: one extra tap (‹ GROUPS) when picking from several groups. Mitigated by the second ‹ GROUPS button in the footer (thumb zone) and by MOST USED / START FROM covering most repeat picks.
- Push day: CHEST → 2 taps → ‹ → SHOULDERS → 2 → ‹ → TRICEPS → 1 → START = 11 taps, no scrolling, no typing.

**Direction B – Fold-out groups (accordion)**

```
 ⌕ Search exercises
 MOST USED  (5 rows)
 ▸ CHEST                        8
 ▾ BACK                         8
     Deadlift … (8 rows)
 ▸ SHOULDERS                    5
 …
 ▸ CARDIO                      10
```
- Pros: no view change; several groups can be open together.
- Cons: with 2–3 open groups it is a long list again; 12 header rows (56 px) take more height than 6 tile rows; the open state must be remembered; headers scan worse than tiles.

**Direction C – FILTER panel + the long list (Hevy-like)**

```
 ⌕ Search exercises                [FILTER ▾]
 (FILTER opens an inline panel with all 12 groups as a wrapped grid)
 MOST USED …
 ALL (60 rows, A–Z or grouped)
```
- Pros: closest to today's code; familiar from big libraries.
- Cons: keeps the 6-screen list as the default view; the filter is hidden behind a button; built for 400+ items with several filter dimensions, MOVA has 60 and one dimension. A nested sheet is not allowed (spec 02 §6.1), so the panel would be inline.

**Recommendation: A.** It solves both complaints (sideways chips, long list) with the fewest new parts and matches the catalog size.

### 4.2 Area 2 – Me → exercises

**Direction A – Short list on Me + Exercises sheet with the same boxes (recommended, Q6 A)**

```
 EXERCISES                                  
 Bench press    14 sessions · best 102.5 × 3      Tue
 Running        8 sessions · longest 12.10 km     Mon
 Squat          11 sessions · best 120 × 5   15 Dec
 Pull-up        9 sessions · best +20 kg × 5 12 Dec
 Plank          6 sessions · best 1:30       10 Dec
 [ ALL EXERCISES · 23 TRAINED ›             ]
```
ALL EXERCISES → sheet **Exercises** (`/me/exercises`): search + the same group boxes, each with "5 TRAINED" under its name, then **ARCHIVED (2)** if you have archived own exercises. A box → group view (trained first, newest session first, then NOT DONE YET A–Z). A row → swap to the exercise detail with **‹ EXERCISES**, which swaps back into the same group.

- Pros: Me stays short; one pattern for picker and Me; SHOW ALL is gone (never-done exercises live in their groups, archived ones in their own view).
- Cons: one more sheet (lazy, small).

**Direction B – Boxes directly on Me.** Group boxes inline under EXERCISES, a box expands the group inline. Cons: Me gets long again with an open group; inline drill-in on a swipe panel fights per-tab scroll memory (spec 02 §3.3).

**Direction C – Segmented Me: STATS · EXERCISES.** Pros: each part short. Cons: hides the dashboard behind a tab; segments cannot be swiped (the pager owns horizontal swipes), so it is a button-only control at the top, far from the thumb; scroll memory per segment would be new.

**Recommendation: A.**

### 4.3 Area 3 – Me → profile and settings

**Direction A – SETUP block + gear → Settings (recommended, Q7 A)**

```
 ┌──────┐                                    (⚙)   ← 48 px icon button "Settings"
 │ blob │
 └──────┘
 VASSJA
 @vassja
 STATS                                              ← unchanged dashboard
 …
 EXERCISES                                          ← §4.2 A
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

- Pros: three clearly named parts on Me (STATS, EXERCISES, SETUP); settings where every app has them; the existing Profile sheet only gets headings and the Invites row, its route stays.
- Cons: Invites is one tap deeper for the admin (gear → Invites).

**Direction B – Everything into Settings.** Me = header, STATS, EXERCISES. Cons: weekly goal and routines are training content, hidden two levels deep (Settings → swap → goal); routines would look like an app option.

**Direction C – Segmented Me: STATS · EXERCISES · SETTINGS.** Cons: as §4.2 C, plus settings become a peer of stats although they are rare.

**Recommendation: A.**

---

## 5. User flows (recommended directions)

### 5.1 Spontaneous push day
1. Today → START WORKOUT → sheet: search, START FROM, MOST USED (Bench press is there) → tap **Bench press** (①).
2. Tap **CHEST** → group view → **Incline dumbbell press** (②) → **‹ GROUPS** (footer) → **SHOULDERS** → **Overhead press** (③), **Lateral raise** (④) → ‹ GROUPS → **TRICEPS** → **Triceps pushdown** (⑤).
3. Footer reads "Bench press · Incline dumbbell press · +3" → **START WORKOUT · 5**.

### 5.2 Cardio warm-up + strength
START WORKOUT → **CARDIO** box → **Cycling** → ‹ GROUPS → **LEGS** → **Squat**, **Leg press** → START.

### 5.3 Search still wins for known names
Type "lat" → flat results across all groups (as today), the boxes hide while searching; clear the field → back to the view you were in.

### 5.4 Accidental close (Q5 yes)
Three picks, swipe the sheet down by accident → START WORKOUT again → the same three picks, the same view. After START, or after the app is reloaded, the picker opens empty.

### 5.5 Check an exercise's progress
Me → EXERCISES shows the 5 latest; the one you want is older → **ALL EXERCISES** → **BACK** box → **Deadlift** → detail sheet with **‹ EXERCISES** → back in BACK.

### 5.6 Change a setting
Me → gear (or SETTINGS at the end) → Settings → WORKOUT → "Times and rest timer". From Crew, "Settings" links open the same sheet (unchanged route `profile`).

---

## 6. Screens

All screens use only tokens, `type-*` utilities and existing components (`Button`, `Card`, `TextField`, `RollingNumber`, `Switch`, `SheetShell`, `ArmedButton`, `MorphLabel`). One chalk-filled primary button per view. Touch targets ≥ 48 px. **No gold anywhere in this spec.**

### 6.1 Picker (`ExercisePicker`, modes `start` and `add`; also the routine editor)

#### 6.1.1 Views
The picker has three views, held in component state (not in the URL, see §6.1.8): **home**, **group** (`groupKey`), **all** (A–Z). Searching shows **results** on top of whichever view is active; clearing the search returns to it.

#### 6.1.2 Home view (top to bottom)

| Block | Content |
|---|---|
| Search | Unchanged (spec 06 §4.3) |
| START FROM | Unchanged (spec 06 §4.3, spec 07 §4.10): mode `start` only, hidden while searching or once something is selected |
| MOST USED | `label` `--text-mid` "MOST USED", up to **5** rows (§6.1.3). Hidden when empty |
| MUSCLE GROUPS | `label` `--text-mid` "MUSCLE GROUPS", then the box grid (§6.1.4) |
| ALL EXERCISES A–Z | `ghost m` button, centered, under the grid → view **all**: every exercise A–Z in one list, custom exercises with YOURS. The escape hatch for people who prefer a plain list |
| Footer | §6.1.6 |

The muscle chip row is **removed**. RECENT is **replaced** by MOST USED (Q2).

#### 6.1.3 MOST USED (pure function `mostUsed(rows, bests, today)`, §11)
- Candidates: exercises in the picker's catalog rows (not archived) whose `bests.lastDate` is within the last **91 days** (13 weeks, incl. today).
- Order: `sessionCount` desc, then `lastDate` desc, then name A–Z. Take 5.
- Data: the `mova.records` cache (`recordsStore`, already refreshed once per session by the start sheet, spec 07). No extra request from the picker.
- No records cache yet (first session, offline): fall back to today's RECENT rule (`lastSets` date, newest first), 5 rows, heading **"RECENT"**.
- Known limit, accepted: `session_count` is all-time; the 91-day window only removes exercises you stopped doing. A true "sessions in the last 3 months" count would need an RPC change (not worth it, §19).
- Rows are the normal picker rows (§6.1.5 row), so a pick here shows its number everywhere.

#### 6.1.4 Group boxes ("tiles")

| Part | Spec |
|---|---|
| Which boxes | One per muscle group that has ≥ 1 exercise in the picker's rows, in `muscle_groups.sort_order`; then **OTHER** for custom exercises without a group (only if any); **CARDIO** last (it is sort 120 anyway, and gets the wide layout) |
| Grid | CSS grid, `grid-template-columns: repeat(auto-fill, minmax(9rem, 1fr))`, gap `--stack-gap` (12 px). Compact (≤ 335 px content) = 2 columns; side sheet on medium+ = 3 columns. If the number of strength boxes leaves one box alone in the last row, that box spans the full row (`grid-column: 1 / -1`) |
| Strength box | `<button>` with the `Card pressable nested` look (`--surface-2` on the sheet's `--surface-1`, radius-l, press = scale 0.98 + `--surface-3`, existing). Min height **64 px**. Left: group label `type-display-xs` (Bebas 24, uppercase, e.g. "SHOULDERS"; must not wrap at 2 columns on 375 px, the longest label is "SHOULDERS" / "FULL BODY"). Right: exercise count `label` tabular `--text-low` |
| CARDIO box | Full width, min height **72 px**, same look; under the label one `body-s` `--text-low` line with the first three activity names in catalog order + " · +7" |
| Picked badge | When ≥ 1 exercise of that group is selected: a 24 px chalk disc (`--primary`, `--primary-ink`, `label` tabular) with the count, placed before the exercise count. Animation V2 (§8) |
| Mode `add` | Count shows only exercises not already in the workout; a group whose exercises are all in the workout still shows (count "0", `--text-low`), tapping it lists them as IN WORKOUT |
| aria | `aria-label="Chest, 8 exercises, 2 picked"` (no "picked" part at 0) |

#### 6.1.5 Group view

| Block | Content |
|---|---|
| Back | **‹ GROUPS** (`ghost s`, 48 px hit area) at the top, left. A second **‹ GROUPS** sits in the footer (§6.1.6) |
| Heading | `<h2 tabIndex={-1}>` group label `type-display-s`, exercise count `label` `--text-low` on the same line, right |
| Done first (Q4 A) | Exercises with `sessionCount > 0`: `sessionCount` desc, then name. No sub-heading |
| NOT DONE YET | `label` `--text-low` "NOT DONE YET", then the rest A–Z. If nothing was done yet: no sub-heading, plain A–Z. Q4 B = plain A–Z for everything, no sub-heading |
| Row | **Unchanged** picker row (spec 06 §4.3): name `title-s`, meta `body-s` (in the group view without the group name: "last 80 × 8", "Time", cardio "last 5.20 km · 28:30"), YOURS tag, the 28 px selection circle with the order number, IN WORKOUT / IN ROUTINE disabled |
| Create | When the search has no result while a group view is active, CREATE "…" opens the create form with that group's chip pre-selected; from CARDIO the type CARDIO is pre-selected (spec 12 §3) |

#### 6.1.6 Footer (sticky, unchanged position and look)
- New **summary line** above the button, only when ≥ 1 is selected: `body-s` `--text-mid`, one line, the picked names in pick order joined with " · ", ellipsis via "+n" when the line would overflow (computed by fitting names, not CSS truncation, so "+3" stays readable). `aria-hidden="true"` (the button label already says the count; the rows say their order).
- In the **group** and **all** views the footer is a row: **‹ GROUPS** (`secondary l`, auto width) + **START WORKOUT · n** / **ADD n EXERCISES** (`primary l`, fills the rest). In the home view only the primary button, as today.
- `MAX_EXERCISES` note unchanged.

#### 6.1.7 Search
Unchanged matching (name and group label, NFD, case-insensitive). While the field has text: START FROM, MOST USED, the boxes and the group view's own list hide; results show grouped by muscle group as today (headings per group). The live region keeps "n exercises". Clearing returns to the active view and its scroll position.

#### 6.1.8 View and pick memory (Q5)
- The view lives in component state. **Not in the URL:** `SheetHost` keys a sheet by its path, and a pushed `?group=` entry would make the sheet's own close (`navigate(-1)`) step back to the home view instead of closing. One level, no history entries inside a sheet (spec 02 §6.1).
- **Q5 yes:** a module-level memory per picker use (`start`, `add`; not the routine editor, which has its own unsaved state) keeps `{ selected, planned, repeatOf, routine, view, query }` when the picker unmounts without submitting; the next mount restores it. Cleared on START / ADD, on logout, and when the workout draft changes (a new workout started elsewhere). Memory only, no localStorage: a reload starts empty. START FROM stays hidden while a restored selection exists (as today with a selection).
- **Q5 no:** no memory; every open starts in the home view, empty.

#### 6.1.9 Scroll and focus
- Into a group / all: the sheet body scrolls to its top **instantly before** V1 starts; focus moves to the group heading (`preventScroll`).
- Back to home: the home view's previous scroll offset is restored instantly; focus moves to the box that was opened.
- The search field never loses its text on a view change.

### 6.2 Me → EXERCISES and the Exercises sheet

#### 6.2.1 On Me (`ExerciseList` becomes a short block)

| Block | Content |
|---|---|
| Heading | `display-s` "EXERCISES" |
| Rows | The **5** most recently trained exercises (spec 07 §4.3 order: last session newest first), same row as today (name, meta by kind, relative date right). No filter chips |
| Button | **ALL EXERCISES** (`secondary m`, full width) with `body-s` `--text-mid` "23 trained" in the label → `openSheet('exercises')` |
| Empty | "Your exercises show up here after your first workout." + the ALL EXERCISES button (so the catalog is still browsable) |
| Loading / offline | As today (cache first, placeholders, TRY AGAIN) |

SHOW ALL EXERCISES, the filter chip row and the inline archived list are **removed** from Me.

#### 6.2.2 Exercises sheet (new, `/:tab/exercises`, id `exercises`, title "Exercises", lazy)

| Block | Content |
|---|---|
| Search | As the picker (same component) |
| Boxes | The same grid (§6.1.4) without picked badges; under each label `label-s` `--text-low` "5 TRAINED" (hidden at 0); count right. CARDIO box as in the picker |
| ARCHIVED | Only when the member has archived own exercises: `ghost m` "ARCHIVED · 2" under the grid → view **archived** (list A–Z). Fetched once when the sheet opens (`fetchArchivedExercises`, existing) |
| Group view | ‹ GROUPS + heading as §6.1.5. Rows = Me rows (name, meta "14 sessions · best 102.5 × 3" / "Not done yet", relative date) + a chevron `›` `--text-low`. Order: trained (last session newest first, spec 07 rule), then NOT DONE YET A–Z |
| Row tap | Swap to `exercise/:id` with `state.from = { sheet: 'exercises', group }` (spec 07 §3.1 precedent) |
| Exercise detail | Shows **‹ EXERCISES** (`ghost s`) when `from.sheet === 'exercises'`; it swaps back to `exercises` with `state.restore = { group }`, and the sheet opens in that group view |
| No footer | Nothing to do but browse; no primary button |
| Loading / offline | Catalog + records caches at once; without both: placeholders / "Can't load exercises. Check your connection." + TRY AGAIN |

### 6.3 Me → SETUP

| Part | Spec |
|---|---|
| Position | After EXERCISES. Me order: header → STATS → EXERCISES → **SETUP** → SETTINGS button |
| Heading | `display-s` "SETUP" |
| Group | One static `Card` (`--surface-1`, no padding inside the card edges for rows) holding three **rows**, separated by a 1 px `--line` hairline. Each row is a full-width `<button>`, min height 56 px, padding `--card-pad` horizontally: title `title-s` left, meta `body-s` `--text-low` under it (texts unchanged from spec 07 §4.3: "3 a week, every week" / "Not set"; "Optional · Push / Pull / Legs · next: Pull"; "78.5 kg · since 15 Dec" / "Not set"), chevron `›` `--text-low` right. Press: row background `--surface-2` (existing `pressable` behaviour, no scale on rows inside a group card) |
| Targets | Weekly goal → `goal`; Routines → `routines`; Body weight → `body-weight` (unchanged sheets) |
| Wide tiers | Same single grouped card, reading width (36 rem) |

Why a grouped list and not cards: the stats are cards; a grouped list reads as "your things to set up", not as more stats (iOS grouped style, Apple HIG lists [AP2]).

### 6.4 Settings (the existing `profile` sheet, regrouped)

| Part | Spec |
|---|---|
| Route | **Unchanged** id and path `profile` (Crew and the member sheet already link there with "Settings" buttons). Title changes to **"Settings"** (Q8). `LINKS.md` row renamed |
| Entry 1 | Me header: a **gear icon button** (`ghost`, `size="icon"`, 48 px, inline SVG gear, `aria-label="Settings"`) at the top right of the header row (compact: right of the avatar, top-aligned; medium+: right end of the header) |
| Entry 2 | Last element on Me: **SETTINGS** (`secondary m`, full width, gear icon) |
| Removed | The **Profile** and **Invites** cards on Me |
| Content order | Identity (avatar, @username, email; unchanged) → **NAME** (field + SAVE) → **CREW** (sharing switch, shared list, never-shared line, SEE WHAT THEY SEE) → **WORKOUT** (Tap to log, Times and rest timer) → **ACCOUNT** (password + CHANGE PASSWORD, LOG OUT with the existing draft warning) → **ADMIN** (only for `role = 'admin'`: **Invites ›** `secondary m`, swaps to `invites` with `state.from = { sheet: 'profile' }` and shows **‹ SETTINGS**) → version line |
| Section headings | `label` `--text-mid` ("NAME", "CREW", "WORKOUT", "ACCOUNT", "ADMIN"), `--section-gap` between sections |
| Body weight row | **Removed** from Settings (it lives in SETUP and on the dashboard tile). Nothing opens the body weight sheet with `from: profile` any more, so its "‹ PROFILE" back button simply never shows (the code path may stay or be removed) |
| Back labels | Existing "‹ PROFILE" labels shown by sheets opened from this sheet (member sheet "SEE WHAT THEY SEE") read **"‹ SETTINGS"** |

No primary button in Settings (unchanged).

---

## 7. Gestures & button alternatives

**No new gestures.** Every new interaction is a button.

| Interaction | Gesture | Button / keyboard |
|---|---|---|
| Open a group | – | Tap the box; Enter / Space |
| Back to the groups | – (no swipe-back inside a sheet: Safari's edge swipe and the sheet's own back already mean "close") | **‹ GROUPS** at the top and in the footer |
| Close the picker / Exercises / Settings | Swipe down (spec 02 §6) | ✕, Esc, scrim, browser back (picks kept with Q5) |
| Pick an exercise | – | Tap the row (unchanged) |
| Scroll START FROM | Native horizontal scroll (unchanged, spec 07 §5) | Every chip is a focusable button |
| Exercise detail ⇄ Exercises | – | Row tap; **‹ EXERCISES** |
| Settings | – | Gear button; SETTINGS button |

---

## 8. Animations

Frequency check (Emil): the picker views change several times per workout start (tens of times a week), so motion is short and only for orientation; Me's blocks are visited often (spec 07 D3) and get none.

New one-off values in `motion.ts`:

```ts
browse: {
  shiftX: 12, // V1: view change travel in px (deeper = from the right)
},
```

| # | Animation | Trigger | Properties | Duration | Easing | Reduced motion |
|---|---|---|---|---|---|---|
| V1 | **View change** home ⇄ group / all / archived | Box tap, ALL A–Z, ‹ GROUPS, ARCHIVED | The outgoing view is removed at once (no overlap, no double content); the incoming view: opacity 0 → 1 and `x` +`shiftX` → 0 (into a group) or −`shiftX` → 0 (back to home). One element, transform + opacity only, interruptible (a quick second tap retargets) | `base` (240 ms) | `snappy` | opacity 0 → 1 only, `fast` |
| V2 | **Picked badge** on a box | First pick in a group / last unpick | badge opacity 0 ↔ 1 + `scale` 0.9 ↔ 1 (origin: badge center); digits use `RollingNumber` | `fast` | `snappy` | opacity only; digits swap |
| V3 | Footer summary line | Pick / unpick | text swap, **not animated** (changes on every tap) | – | – | – |
| V4 | Search results | Typing | **none** (keyboard-driven, frequent) | – | – | – |
| V5 | Row selection circle | Pick / unpick | existing (spec 06, CSS opacity + scale 0.9) | `fast` | `snappy` | existing |
| V6 | Box press | Touch | existing `pressable` (scale 0.98, `press` in / `fast` out) | – | – | colour change only (existing) |
| V7 | Exercises ⇄ exercise detail, Settings ⇄ Invites / member | Row / button | existing sheet swap M14 (body opacity crossfade) | `fast` | `snappy` | same |
| V8 | Me: EXERCISES, SETUP, gear, SETTINGS | – | **none** (Me is visited often, spec 07 D3) | – | – | – |

**Quality gate (0.25× in `/dev/ui` and on device):** V1 never shows two views at once; the scroll reset happens before the first frame of V1 (no visible jump); V1 direction matches depth (into a group from the right, back from the left); a box tap during a running V1 retargets without a flash; V2 never scales from 0.

---

## 9. Data model

**No changes.** No migration. Reads only:
- `exercises` + `muscle_groups` through the existing catalog cache (`mova.exercises`, spec 06 §9.1);
- `exercise_records()` through the existing records cache (`mova.records`, spec 07 §7.5);
- `last_sets()` through `mova.lastSets` (fallback for MOST USED and the row meta);
- own archived exercises through the existing `fetchArchivedExercises()`.

## 10. RLS & privacy

**No impact.** No new tables, policies, grants or functions. Global exercises stay readable by every member and writable by nobody; custom exercises stay owner-only; records are computed by the security-invoker `exercise_records` for the caller only. Nothing new reaches the crew. Settings keeps the existing sharing switch and its texts unchanged.

---

## 11. Client integration

### 11.1 New pure module `src/features/exercises/browse.ts` (unit-tested, no React)
- `groupTiles(rows, groups, options)` → ordered tiles `{ key | 'other', label, count, trained?, picked? }`, CARDIO last, OTHER only when needed, the "span full row" flag for a lonely last strength tile.
- `mostUsed(rows, bests, today, limit = 5)` (§6.1.3) and `recentFallback(rows, lastSets, limit = 5)`.
- `groupRows(rows, key, bests, order: 'picker' | 'me')` → `{ done, notDone }` (Q4 A) or one A–Z list (Q4 B).
- `pickSummary(names, fits)` → visible names + "+n".

### 11.2 Components
- `src/features/exercises/browse/GroupGrid.tsx` (tiles, both modes), `GroupHeader.tsx` (‹ GROUPS + heading), `useBrowseView.ts` (view state, scroll offset per view, focus targets, V1).
- `ExercisePicker.tsx`: uses the above; chip row and RECENT removed; footer summary + ‹ GROUPS; memory (§6.1.8) in `pickerMemory.ts` (module-level `Map<'start' | 'add', Memory>`, cleared by `logout` and by draft creation).
- `src/features/progress/ExerciseList.tsx`: 5 rows + ALL EXERCISES (filter, SHOW ALL and archived removed).
- New `src/features/progress/ExercisesSheet.tsx` (lazy), registered in `sheets.ts` as `{ id: 'exercises', path: 'exercises', title: () => 'Exercises', load: … }`.
- `ExerciseDetailSheet.tsx`: ‹ EXERCISES for `from.sheet === 'exercises'` (pass `group` back).
- `MePanel.tsx`: header gear, SETUP grouped card, SETTINGS button; Profile / Invites cards removed.
- `ProfileSheet.tsx`: section headings, ADMIN → Invites, body weight row removed; `sheets.ts` title "Settings"; `InvitesSheet` and `MemberSheet` show "‹ SETTINGS" for `from.sheet === 'profile'`.
- Unchanged: `StartFrom.tsx`, `useCatalog.ts`, `catalog.ts`, `useRecords.ts`, CardioSheet.

---

## 12. Accessibility

- Boxes are real `<button>`s with the full `aria-label` (§6.1.4); the grid is a `<ul>` of buttons with an `aria-label="Muscle groups"` section.
- View change: focus moves to the group heading (into a group) or to the opened box (back); the heading is announced by VoiceOver. No extra live region needed.
- The picker's existing live region ("n exercises" while searching; "5 exercises selected from your last workout.") stays.
- Footer: ‹ GROUPS and START are separate buttons with ≥ 8 px gap; the summary line is `aria-hidden` (the rows and the START label carry the information).
- SETUP rows: one button each, `aria-label` "Weekly goal: 3 a week, every week" etc.; the chevron is `aria-hidden`.
- Gear: `aria-label="Settings"`, 48 px; SETTINGS button with visible text. Settings section headings are `<h3>`.
- Bebas only for the box labels (≥ 24 px, display-xs minimum, spec 01 §5.3), never for counts under 24 px (they use `label`).
- Contrast: `--text-low` on `--surface-2` is already AA in spec 01 §3.4 for `body-s`/`label`.
- Reduced motion: §8.

## 13. Edge cases

| Case | Behaviour |
|---|---|
| New member, no records, no last sets | No MOST USED / RECENT; home = search, (START FROM if routines exist), boxes |
| Records cache missing but last sets exist | MOST USED falls back to RECENT (5, heading "RECENT") |
| Offline without catalog cache | Existing "Can't load exercises…" + TRY AGAIN (picker and Exercises sheet) |
| Custom exercises without a group | OTHER box (strength tiles), after the last strength group, before CARDIO |
| Custom cardio activities | Inside CARDIO with YOURS; counted in its tile |
| A group whose only exercises are archived | No box (archived exercises are not in the picker's rows); in the Exercises sheet they appear only under ARCHIVED |
| Mode `add`, all of a group already in the workout | Box shows "0", list shows them disabled as IN WORKOUT |
| `MAX_EXERCISES` reached | Unchanged rule; ‹ GROUPS stays enabled |
| Search typed inside a group view, then cleared | Back in the same group view and scroll position |
| CREATE from a group view | Form pre-selects that group (CARDIO: type CARDIO); after CREATE the new exercise is selected and the view stays |
| Picks restored (Q5) but an exercise was archived meanwhile | Dropped silently from the restored selection (same rule as REPEAT LAST) |
| Picks restored while a workout draft exists | The start sheet redirects to `/workout` as today; memory for `start` is cleared |
| Long group label in another language later | Labels come from `muscle_groups.label`; the box text uses `overflow-wrap:anywhere` and may wrap to 2 lines (min height grows) |
| Exercise detail opened from Me's 5 rows | No `from` → no ‹ EXERCISES (unchanged) |
| Exercise renamed / archived in the detail, then ‹ EXERCISES | The sheet re-reads the catalog cache; an archived exercise moves to ARCHIVED |
| Non-admin | No ADMIN section, no Invites anywhere on Me |
| Deep link `/me/profile` | Opens Settings (same route) |
| Wide tiers (side sheet) | 3 box columns; footer row unchanged; Me SETUP single column at reading width |

## 14. Performance & bundle

- The start sheet is eager (spec 10 §3), so the picker changes ship in the `/today` entry. **Budget: ≤ +2 kB gzip** for the entry (new tiles, browse logic, memory; the removed chip row and RECENT offset part of it).
- `ExercisesSheet` is lazy and joins the existing post-boot prefetch (spec 10 §3.3).
- MOST USED and the tile counts are `useMemo` over cached arrays (≤ ~100 rows); no network request is added to the picker.

## 15. Doc and config updates (after approval)
- `LINKS.md`: new row **Exercises** `/me/exercises`; rename **Profile** → **Settings** (`/me/profile`, "name, crew sharing, workout preferences, password, invites for the admin, log out"); update Me's description ("stats, latest exercises, setup, settings").
- `docs/decisions.md`: entries for Q1–Q9 answers.
- `docs/NEXT.md`: spec 13 in planning → building.
- Spec 06 §4.3 and spec 07 §4.3 get a one-line pointer "superseded for layout by spec 13" (advisor, after approval).

## 16. Build order
1. `browse.ts` + unit tests (tiles, most used, group order, summary fit).
2. `GroupGrid`, `GroupHeader`, `useBrowseView` with V1 / V2; check at 0.25× in `/dev/ui`.
3. Picker rework (home, group, all, results, footer, memory); verify start, `/workout/add` and the routine editor.
4. Me: short EXERCISES + `ExercisesSheet` + detail ‹ EXERCISES.
5. Me: SETUP grouped card, gear, SETTINGS button; Settings regrouping, ADMIN → Invites, back labels.
6. `LINKS.md`, bundle check (§14), advisor review, staging, iPhone test (§18), release **1.4.0**.

## 17. Acceptance criteria
1. The picker has **no horizontally scrolling chip row** for muscle groups (START FROM keeps its row).
2. Home view at 390 × 844 for a member without history: search and **all group boxes** are visible after at most one scroll of ≤ 1 screen height.
3. Every catalog exercise can be selected in **≤ 2 taps** from the home view without typing (box, row).
4. Box order equals `muscle_groups.sort_order`; OTHER only with ungrouped customs; CARDIO last and full width; a lonely last strength box spans the row.
5. A box shows its exercise count and, with picks in it, a chalk badge with the pick count (V2); its `aria-label` says both.
6. Group view lists done exercises first (sessions desc) and NOT DONE YET A–Z (Q4 A), or A–Z only (Q4 B).
7. MOST USED shows ≤ 5 exercises done in the last 91 days, ordered by sessions; falls back to RECENT without a records cache; hidden when empty.
8. ‹ GROUPS exists at the top of the group view and in the footer; going back restores the home scroll position and focuses the opened box.
9. Search shows results across all groups in every view; clearing returns to the previous view and position.
10. Footer shows a one-line summary of the picks with "+n" overflow; START / ADD keep their labels and counts.
11. With Q5 yes: picks, view and search survive an accidental close within the app session; START, logout and reload clear them. START FROM never pre-selects anything.
12. Mode `add` and the routine editor use the same views; IN WORKOUT / IN ROUTINE rows stay disabled.
13. Creating an exercise from a group view pre-selects that group (CARDIO → type CARDIO).
14. Me shows at most 5 exercises under EXERCISES plus ALL EXERCISES; no filter chips and no SHOW ALL toggle on Me.
15. The Exercises sheet shows the same boxes with "n TRAINED", group views with trained-first order, and ARCHIVED only when archived own exercises exist.
16. A row in the Exercises sheet opens the detail with ‹ EXERCISES, which returns to the same group.
17. Me order: header (with gear) → STATS → EXERCISES → SETUP (Weekly goal, Routines, Body weight as one grouped card) → SETTINGS button. No Profile or Invites card on Me.
18. Gear and SETTINGS open the same sheet titled "Settings" at `/me/profile`; it has the sections NAME, CREW, WORKOUT, ACCOUNT, ADMIN (admin only, with Invites ›); Crew's existing settings links still open it.
19. Sheets opened from Settings show "‹ SETTINGS".
20. No database migration, no RLS change, no new RPC in this release.
21. V1 / V2 follow §8 incl. reduced motion; nothing on Me animates.
22. All new targets ≥ 48 px; focus order and VoiceOver labels as §12; no gold anywhere new.
23. `/today` entry grows ≤ 2 kB gzip; `ExercisesSheet` is lazy.

## 18. iPhone test checklist (staging)
1. Push day without typing: 5 exercises from 3 groups, no sideways scrolling.
2. Cardio + strength: CARDIO box → Cycling, LEGS → Squat → START.
3. MOST USED shows your usual exercises; after a new exercise is done 3 times in a week it appears.
4. Swipe the start sheet down with 3 picks → reopen → picks still there (Q5); START → next open is empty.
5. Safari edge swipe back inside a group view closes the sheet (expected) and the picks survive (Q5).
6. `/workout/add` and the routine editor: boxes work, IN WORKOUT / IN ROUTINE disabled.
7. Search "row" from inside BACK → results from all groups → clear → back in BACK.
8. Me is short: STATS, 5 exercises, SETUP, SETTINGS; the gear is reachable.
9. ALL EXERCISES → BACK → Deadlift → ‹ EXERCISES → still in BACK.
10. Settings: sections readable; Tap to log toggles; Invites (admin) and ‹ SETTINGS; LOG OUT warning with a draft.
11. Reduce Motion on: view changes fade only.
12. VoiceOver: a box reads "Chest, 8 exercises, 2 picked"; after opening, the heading is read.

## 19. Later / not planned
- **Favourites** (Q9): a per-user `exercise_favorites (user_id, exercise_id)` table with owner-only RLS, a star in the detail sheet and a FAVOURITES block above MOST USED. Its own short spec.
- **True 3-month frequency** for MOST USED: extend `exercise_records` with `sessions_91d` (security invoker, read-only). Only if the all-time approximation feels wrong in use.
- **LOG CARDIO** activity row as boxes: only if members collect many own activities.
- **Equipment filter**: needs an `equipment` column and data for 60 exercises; not planned.
- **Body diagram, A–Z index bar**: not planned (§0, §3.3).

## 20. Sources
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
- [NN1] Nielsen Norman Group, "Beware Horizontal Scrolling…": https://www.nngroup.com/articles/horizontal-scrolling/
- [NN2] Nielsen Norman Group, "Mobile Carousels": https://www.nngroup.com/articles/mobile-carousels/
- [BM1] Baymard Institute, "Avoid Horizontal Tabs": https://baymard.com/research-articles/avoid-horizontal-tabs
- [EB1] eBay Playbook, Filtering patterns: https://playbook.ebay.com/design-system/patterns/filtering-patterns
- [SAP1] SAP Fiori for Android, Sort and filter: https://www.sap.com/design-system/fiori-design-android/v26-4/patterns/sort-and-filter/usage (search summary)
- [BG1] Bento grid practice notes: https://www.saasframe.io/md/blog/designing-bento-grids-that-actually-work-a-2026-practical-guide · https://www.freecodecamp.org/news/bento-grids-in-web-design/ (design blogs, not usability studies)

Evidence note: Hevy, Fitbod, SAP and some Hevy settings details come from search summaries because the pages refused automated fetches; StrengthLog, Apple, NN/g, Baymard, Garmin forum and Strong were read directly. The recommendations do not depend on any single unverified source.
