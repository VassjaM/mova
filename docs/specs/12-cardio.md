# Spec 12 – Cardio

> Status: **Released in v1.3.0 (2026-12-22): smoke test 51/51 PASS, iPhone checklist passed; the user keeps the two Today buttons START WORKOUT + LOG CARDIO.** Amended after review 12 (`docs/reviews/12-cardio-review.md` §3–§4): §6.2.1 hold disabled at 0:00 (M2), §8 C4 wording (instant out, `fast` in), §9.5 `metric` in `crew_member` record rows and `days[].cardio` (M4, decision 7), §9.7 optional `SetValues` fields (decision 3), §11.1 `timeInput.ts` moved to `src/lib/` (N1), §11.3 quick sheet uses the shared record functions (M3), §12 ± labels (S2), §14 / acceptance 22 bundle budget ≤ 5 kB gzip for this phase (decision 1).
> Previous status: **Approved v2 (user, 2026-12-22).** All 13 questions of Draft v1 are answered (decisions in **§0**). v2 changes: decisions folded into the body; live tracking (GPS, live timer) and imports (Apple Health, Strava, …) are **permanent non-goals**, not later items (§1, §2.3, §21.3); the required fixes to existing behaviour are collected in §9.10; release number moved to 1.3.0 because the landing page (spec 11) ships as 1.2.0.
> Author: advisor · Date: 2026-12-21 (v1), 2026-12-22 (v2) · Branch: `feature/cardio` (from `staging`, after the landing page is merged to `staging`) · Release: **1.3.0** (MINOR, new feature; 1.2.0 is the landing page, spec 11. If the landing page is not released first, this becomes the next free MINOR version)
> Sources: `CLAUDE.md` (rule "Units: kg only") · PLAN.md §2 ("Later: Cardio/running"), §7, §8, §9, §16 ("Cardio … needs its own planning before any spec") · `docs/NEXT.md` · `docs/decisions.md` (2026-12-16 units, 2026-12-18 cardio out of v1, week model, volume, 2026-12-21 crew rules, 2026-12-22 no PWA / code-splitting) · specs 06 (§0 Q13, §4.4, §9.3–9.4, §10), 07 (§4.4, §4.12, §7.5–7.6, §9.2), 08 (§0 Q3, §4, §7, §8.3 P1–P7), 09 (§9.2), 10 (§3) · `supabase/migrations/20261217000400_focus_flow.sql`, `…0500_progress_goals.sql`, `…0600_crew.sql`, `…0700_wrapped.sql` · `src/features/exercises/{types,catalog}.ts` and the 20 files that branch on `ExerciseKind` · web research §2 (sources in §22).
> Numbering: spec 11 is the landing page (`docs/specs/11-landing.md`); nothing in this spec depends on it.

---

## 0. Decisions (user, 2026-12-22)

All 13 questions of Draft v1 were answered on 2026-12-22. Q1–Q10 and Q13 as recommended; Q11 and Q12 were made stricter by the user (permanent non-goals, not "later"). Nothing is open.

| # | Topic | Decision | Why | Sections |
|---|---|---|---|---|
| Q1 | Treadmill vs. outdoor run | **One activity "Running" with an OUTDOOR / TREADMILL switch per entry** (remembered from last time). Same for Walking (OUTDOOR / TREADMILL), Cycling (OUTDOOR / INDOOR) and Swimming (POOL / OPEN WATER). Totals, charts and records combine both sides; the switch is stored, so a filter can come later | Apple (one type + indoor flag) and Strava (one "Run" + `trainer` flag) do it this way; you think "I ran 5 km", not "I did a treadmill". One catalog row instead of two, no extra tap because the switch remembers. Health Connect and Garmin split them because their sensors measure differently; MOVA has no sensors | §2.2, §3, §6.2 |
| Q2 | Units rule | `CLAUDE.md` "Units: kg only." becomes **"Units: metric only. Weight in kg; distance in km (running, walking, hiking, cycling) or m (swimming, rowing); time as h:mm:ss; pace in min/km, min/100 m, min/500 m; speed in km/h. No miles, yards or pounds."** Applied by the main session (exact text in §16) | Cardio needs distance; staying metric keeps MOVA free of unit settings | §4, §16 |
| Q3 | Activities in the first version | **10 global activities:** Running, Walking, Hiking, Cycling, Swimming, Rowing machine, Elliptical, Stair stepper, Jump rope, HIIT. Plus own activities (custom exercises of type CARDIO) | Covers what the big trackers list under cardio for gym-goers and runners; anything else is one own activity away | §3 |
| Q4 | How to log | **Both:** (a) cardio exercises inside the normal Focus Flow (mixed session, e.g. 10 min bike warm-up + strength) and (b) a fast **LOG CARDIO** sheet on Today for a standalone run or swim (about 5 taps, 2 when repeating last time) | (a) is needed for mixed sessions; (b) makes "I just ran 5 km" quick | §5, §6.1, §6.2 |
| Q5 | Required fields | **Only the time is required.** Distance is optional and only offered for distance activities. Pace / speed is computed, never typed or stored. No calories, heart rate, incline or steps | Works technically: every entry has a time, pace appears as soon as a distance exists and is simply hidden without one (§6.1, §13). Strava's API needs elapsed time but not distance; Apple Health's manual form has distance as an optional field | §3, §4.2, §6.2 |
| Q6 | What the crew sees | **Cardio minutes per week** (totals + member sheet) and **distance per activity** ("Running 12.4 km"). Never summed across activities, no pace column, no treadmill flag, no per-entry rows. **Amends spec 08** ("not shown: durations"): the workout clock stays private, the logged time of a cardio entry is shared like reps. The "What your crew sees" card shows once more with the new line | Minutes are the one number that is fair across activities; distances are only comparable within one activity (Strava was criticised for lumping them) | §6.6, §10 |
| Q7 | Cardio records | **Longest distance** and **longest time** per activity get the gold record moment. **Best pace** is shown (records tile, chart) but is **not** a gold record. Best times for 5K / 10K are a later option | Same as Hevy. A typed pace record is too easy to get by accident (a short sprint, a typo) | §6.4, §9.5 |
| Q8 | "Sets" and cardio | A cardio entry is **not a set**. Set counts (Today cards, summary, dashboard, crew, Wrapped) count strength sets only; cardio shows minutes and distance instead | "1 set" for a 10 km run is meaningless and would inflate set totals | §6, §9 |
| Q9 | Weekly goal | **Unchanged: every saved workout counts**, also a cardio-only one (a run, a swim, a walk) | Spec 07: "Every saved workout counts, whatever you trained." | §6.3 |
| Q10 | Transition (staging and production share one database) | **Accept a short window:** run the migration, test on staging, release to production soon after. Until then the production version lists the cardio activities in its picker but cannot log them (the save is refused and stays on the phone as "couldn't be saved"; nothing is damaged). The user notes that nobody uses MOVA in production yet, so the window has no practical risk | Seeding the catalog in a second step would mean staging can only be tested with own activities, not the real catalog | §9.9, §17 |
| Q11 | Live tracking | **No GPS tracking and no live timer / stopwatch for cardio, permanently** (user: "not in general", not just "not in v1"). You type what the treadmill, watch or bike computer shows. This is a non-goal, not a later item | A browser page cannot track GPS reliably with the screen locked (WebKit stops background pages); a timer that only runs with the screen on is of little use outdoors; MOVA logs results, other devices measure | §1, §2.3, §21.3 |
| Q12 | Imports (Apple Health, Strava, …) | **Not needed, permanently out of scope** (also Garmin, Health Connect). Not a later item | Apple Health has no web API (native iOS apps only). Strava's API terms (since Nov 2024) forbid showing a user's Strava data to other users, which is exactly what the crew does | §1, §2.3, §21.3 |
| Q13 | Which days LOG CARDIO can use | **Today and earlier days of the current week** (Mon–Sun), nothing from a closed week | Same week lock as every workout (spec 06 §0 Q8) | §6.1, §13 |

---

## 1. Goal & scope

**Goal:** logging cardio is as easy as reading two numbers off the treadmill: activity, distance, time, done. Running, cycling, swimming and the gym machines sit in the same catalog as the lifts, a cardio entry can be part of any workout (warm-up bike, finisher on the rower) or a workout of its own, and MOVA shows what it means: pace or speed, minutes per week, longest run, and for the crew how many minutes everyone moved and how far each of them ran or rode. Lifted kg stays lifted-only; body weight is never involved.

**Done when:** on the iPhone a member (1) logs a 5.2 km treadmill run in about 5 taps from Today, (2) adds a 10 min bike warm-up to a strength workout, (3) sees pace on the entry, minutes and distance on Today, the summary, Me's new CARDIO block and the activity's chart, (4) sets a "longest run" record with the gold moment, (5) sees the crew's cardio minutes and a friend's running distance on Crew, and (6) nothing about strength (kg, sets, muscle groups, records) changed.

| In the first version (MVP) | Later (§21) |
|---|---|
| New exercise kind `cardio` with a per-activity metric (km + pace, km + speed, m + pace per 100 m, m + pace per 500 m, time only) | Extras: incline, resistance / level, calories, average heart rate, floors, jumps, pool length / laps |
| 10 global activities + own (custom) cardio activities | More activities (ski erg, air bike, skating, outdoor rowing, …) as row-only migrations |
| OUTDOOR / TREADMILL (and similar) switch per entry, stored | – |
| Cardio entries in the Focus Flow (steppers, tap-to-type, hold-to-log) | Outdoor-only / treadmill-only filter in charts and records (the flag is stored) |
| LOG CARDIO quick sheet on Today | Editing saved entries (comes with "edit saved workouts", spec 06 §4.7) |
| Pace / speed derived at read time | Best times for 5K / 10K / half marathon (distance brackets) |
| Records: longest distance, longest time; best pace shown (no gold) | A weekly cardio-minutes goal (e.g. WHO 150 min) next to the workout goal |
| Me: CARDIO dashboard block, cardio activities in the exercise list and detail (DISTANCE / TIME / PACE charts) | Wrapped cardio slides (km run, hours on the bike, …) – stats proposed in §21.2 |
| Crew: cardio minutes in totals and member sheet, distance per activity, cardio records | – |

**Never (permanent non-goals, user 2026-12-22, Q11 / Q12):** GPS tracking, maps and routes; a live timer or stopwatch for cardio; imports from Apple Health, Strava, Garmin or Health Connect. Also not planned: calorie estimates from body weight (§2.3). Specs and reviews must not reintroduce these as "later" items.

**Data model changes (§9):** `exercises.kind` gains `'cardio'`; new columns `exercises.cardio_metric`, `exercises.indoor_option`; new columns `workout_sets.distance_m`, `workout_sets.indoor`; the `duration_sec` limit rises from 1 h to 24 h (holds keep their 60 min limit in the trigger); one new muscle group row `cardio`; 10 seeded activities; the set trigger, `save_workout`, the read functions (summaries, last sets, progress, records, dashboard, crew, Wrapped) learn about cardio. One migration file.

**RLS impact (§10):** **no policy changes.** Cardio data lives in the existing owner-only rows; `save_workout` stays the only write path. The crew RPCs return new aggregates (cardio seconds, distance per activity, cardio records) under the same reciprocity and privacy rules; the treadmill flag and per-entry times never leave the owner. The privacy list shown to members grows by one line.

---

## 2. Research: how trackers handle cardio

### 2.1 What the popular apps do

| App | Treadmill vs. outdoor | What you enter by hand | Records / social | Source |
|---|---|---|---|---|
| **Strava** | One sport type `Run`; indoor runs are marked with a `trainer` flag (API: "Set to 1 to mark as a trainer activity"); `VirtualRun` / `VirtualRide` exist for virtual apps (Zwift) | Manual entry: date and time, sport type, gear, **distance, duration**, elevation, perceived exertion, notes. API minimum: name, sport type, start date, **elapsed time**; distance (metres) is **optional** | Best Efforts need GPS or power data; virtual activities do not count (except power). Members can hide pace/speed, start time, calories and heart rate from others. The **Weekly Snapshot** shows time and distance **across all sports added together**, which users criticised | [S1], [S2], [S3], [S4], [S5], [S6] |
| **Apple Watch / Health** | One type per sport with an **indoor / outdoor** choice: Running (Indoor / Outdoor), Walking, Cycling, Rowing, Swimming (Pool / Open Water), plus Elliptical, Stair Stepper, HIIT. HealthKit: `running` + `HKMetadataKeyIndoorWorkout` | Health app → Workouts → Add: activity type, calories, distance, start and end time | – | [A1], [A2], [A3] |
| **Android Health Connect** | **Separate types:** `RUNNING` / `RUNNING_TREADMILL`, `BIKING` / `BIKING_STATIONARY`, `SWIMMING_POOL` / `SWIMMING_OPEN_WATER`, `ROWING` / `ROWING_MACHINE`, `STAIR_CLIMBING` / `STAIR_CLIMBING_MACHINE`, plus `ELLIPTICAL`, `HIGH_INTENSITY_INTERVAL_TRAINING`, `WALKING`, `HIKING`, `OTHER_WORKOUT` | A session needs start and end time; title, notes, laps and perceived exertion (0–10) are optional | – | [H1] |
| **Garmin** | Separate treadmill activity; after a treadmill run the distance can be corrected by hand; indoor bike distance historically could not | Classic manual activity: time, distance, elevation, speed, heart rate, calories, temperature (forum report) | Forum reports: manually added activities did **not** count toward distance totals (a known annoyance) | [G1], [G2] |
| **Hevy** (strength app) | Cardio is an exercise **inside** a workout | Exercise types incl. **"distance & duration"** (example: rowing) and "duration" (plank) | Cardio graph: best pace, longest distance, longest time; **personal records: longest distance and longest time** | [V1], [V2] |
| **Strong** (strength app) | – | Exercise types incl. "Duration" and "Assisted Bodyweight"; distance not confirmed | – | [T1] |
| **Fitbod** (strength app) | – | Adds **one cardio exercise per strength workout**, at the start or the end, with a duration it picks | – | [F1] |
| **Nike Run Club** | – | Activity tab → "+" → "Enter your run details" (fields not documented) | – | [N1] |

### 2.2 What MOVA takes from it

1. **Minimum = time, distance optional.** Every app that allows manual entry needs a duration (or start + end); distance is optional in Strava's API and Apple Health. MOVA: time required, distance optional and only offered where it makes sense (§3).
2. **Treadmill: a flag, not a second activity.** Apple and Strava keep one activity with an indoor flag; Health Connect and Garmin separate them because their sensors behave differently (GPS vs. footpod / belt). MOVA has no sensors: you type the number the machine shows, so the split would only double the catalog. The flag is stored, so a later filter (e.g. "outdoor records only") needs no migration (Q1).
3. **Cardio inside a strength workout is normal.** Hevy and Fitbod model cardio as an exercise inside a session (Fitbod even adds it to the start or end). That matches MOVA's workout/exercise/set model: a cardio exercise with one or more entries (§9).
4. **Records: longest distance and longest time.** Hevy keeps exactly these as PRs and shows pace only in charts. Strava's pace "best efforts" need a GPS track, which manual entries do not have. MOVA follows Hevy (Q7).
5. **Never add up distances of different sports.** Strava's Weekly Snapshot adds running and cycling km into one number, and users complained. MOVA's cross-activity number is **minutes**; distance is always per activity (Q6).
6. **Pace conventions per sport:** running/walking in min/km, cycling in km/h, swimming in min/100 m (Garmin pool swims, pool length matters), rowing in min/500 m (Concept2: "split = 500 × time / distance") [C1], [G3].
7. **Pace and similar details can be sensitive:** Strava lets members hide pace/speed from others. MOVA's crew is invite-only friends, so distance and time are shared (pace is derivable), but no pace column, no per-entry list, and no treadmill flag reach others (Q6).

### 2.3 Platform limits (why no imports, GPS, live timer or calories)

| Topic | Finding | Consequence for MOVA |
|---|---|---|
| **Apple Health import** | HealthKit runs only inside native iOS apps; there is no web API. The only browser path is the manual "Export all health data" XML archive, which the user would have to upload by hand and which can be very large | Never (Q12, permanent non-goal) [A4] |
| **Strava import** | OAuth needs a server-side secret (an Edge Function); new API apps start in "Single Player Mode" (athlete capacity 1) and need a review for more; and **since November 2024 apps may not display a user's Strava data to other users** | The crew is the point of MOVA, so imported runs could not be shown to friends. Never (Q12, permanent non-goal) [S7], [S8] |
| **GPS tracking in the browser** | WebKit does not keep pages running in the background with the screen off; `watchPosition` works only in the foreground | No live run tracking and no live timer, permanently; MOVA logs results, the watch or treadmill measures (Q11) [W1] |
| **Decimal keyboard on iOS** | Safari's decimal keypad does not reliably follow the German comma convention (WebKit bug 247242, regression reports on iOS 26.2+) | Accept both "," and "." everywhere (already the MOVA rule, spec 06 §4.4.3) [W2] |
| **Colon on the number pad** | `inputmode="numeric"` / `"decimal"` keypads have no ":" key | Time is typed as digits that fill from the right (2-8-3-0 → 28:30), §6.2.3 |
| **Calories** | Calorie estimates use MET × body weight (kg) × time (Compendium of Physical Activities); the values are rough and need body weight | Not in MVP: MOVA's body weight is owner-only (spec 06 P2) and estimates would mislead [M1] |
| **Health guidelines** | WHO: adults 150–300 min of moderate (or 75–150 min vigorous) aerobic activity per week | Supports "minutes" as the shared cardio number; a minutes goal is a later option [W3] |

---

## 3. Activity catalog

All activities are **global exercises** (slug-keyed, like spec 06 §7.3) with `kind = 'cardio'` and the new muscle group `cardio` (label "Cardio"), so the picker's filter row gets a **CARDIO** chip without client changes.

| Slug | Name | Metric (`cardio_metric`) | Distance input | Shown as | Switch (`indoor_option`) | Notes |
|---|---|---|---|---|---|---|
| `running` | Running | `km_pace` | km, optional | pace min/km | `treadmill`: OUTDOOR / TREADMILL | – |
| `walking` | Walking | `km_pace` | km, optional | pace min/km | `treadmill`: OUTDOOR / TREADMILL | – |
| `hiking` | Hiking | `km_pace` | km, optional | pace min/km | – | elevation later |
| `cycling` | Cycling | `km_speed` | km, optional | speed km/h | `indoor_bike`: OUTDOOR / INDOOR | indoor = spin / stationary bike |
| `swimming` | Swimming | `m_pace100` | m, optional | pace min/100 m | `pool`: POOL / OPEN WATER (default POOL) | pool length / laps later |
| `rowing-machine` | Rowing machine | `m_pace500` | m, optional | pace min/500 m | – | outdoor rowing later |
| `elliptical` | Elliptical | `time` | – | – | – | machine distance is not comparable |
| `stair-stepper` | Stair stepper | `time` | – | – | – | floors later |
| `jump-rope` | Jump rope | `time` | – | – | – | jump count later |
| `hiit` | HIIT | `time` | – | – | – | – |

**Own activities:** "create exercise" gets a fourth type **CARDIO** (spec 06 §2.5). For CARDIO the form shows **DISTANCE** as a segmented choice: **KM · PACE** / **KM · SPEED** / **METRES** / **NONE** (→ `km_pace`, `km_speed`, `m_pace100`, `time`); the muscle group chips are hidden (always `cardio`); no indoor switch for own activities. Type and metric are fixed after creation (as `kind` is today).

**Fields per entry** (one entry = one `workout_sets` row):

| Field | Required | Range / grid | Stored |
|---|---|---|---|
| Time | **yes** | 1 s – 24 h, 1 s grid | `duration_sec` |
| Distance | no (only for distance metrics) | km: 0.01–1000 km, 0.01 km grid · m: 1–100 000 m, 1 m grid | `distance_m` (integer metres for both) |
| Switch | yes where offered (defaults from last time, else OUTDOOR / POOL) | – | `indoor` (true = treadmill / indoor bike / pool) |
| Pace / speed | – (computed) | – | not stored, derived at read time (like volume) |

---

## 4. Units, formats and input grids

### 4.1 Rule change (Q2)
`CLAUDE.md` "Units: kg only." becomes the sentence in Q2. PLAN.md gets the same rule plus the cardio scope and non-goals. The exact old → new text for both files is in §16; the main session applies it (the advisor only edits `docs/`). The coder starts only after these edits are in, so code and rules never disagree.

### 4.2 Display formats (one pure module `src/features/cardio/format.ts`)

| Value | Format | Examples |
|---|---|---|
| Distance km, single entry | 2 decimals below 100 km, 1 decimal from 100 km; "." separator | "5.20 km", "42.20 km", "112.5 km" |
| Distance km, totals (week, 4 weeks, crew) | 1 decimal; from 1000 km whole km with thin space (spec 06 §9.4) | "24.6 km", "1 204 km" |
| Distance m | whole metres; thin space from 10 000 | "1500 m", "12 400 m" |
| Time, single entry | under 1 h `m:ss`, from 1 h `h:mm:ss` | "28:30", "1:05:00" |
| Time, totals (summary tile, Today meta, dashboard, crew) | as spec 06 DURATION: under 60 min "52 MIN", from 60 min "1:04 H" | 185 min → "3:05 H" |
| Pace min/km | `m:ss /km`, rounded to whole seconds | "5:29 /km" |
| Pace per 100 m / 500 m | `m:ss /100 m`, `m:ss /500 m` | "1:52 /100 m", "2:01 /500 m" |
| Speed | 1 decimal km/h | "28.4 km/h" |

Pace = `duration_sec / distance_m × 1000` (or × 100, × 500); speed = `distance_m / duration_sec × 3.6`. One formula in one place (`pace.ts`), mirrored in SQL only where SQL needs it (best pace, §9.5).

### 4.3 Input grids
- **Stepper steps (± with auto-repeat, spec 06 §4.4.3):** `km_pace` 0.1 km · `km_speed` 1 km · `m_pace100` 25 m · `m_pace500` 100 m · time 1 min (from 0:00 up; the first + on an empty time gives 1:00).
- **Distance can be empty ("–"):** − at the smallest step goes to "–" (no distance); + from "–" starts at one step. Typing an empty value clears it.
- **Typed distance:** `inputMode="decimal"`, "," and "." accepted (§2.3), km rounded to 0.01, metres to 1.
- **Typed time:** `inputMode="numeric"`, digits fill from the right into `h:mm:ss` (§6.2.3).

---

## 5. User flows

### 5.1 Quick: a treadmill run (LOG CARDIO, Q4b)
1. Today → **LOG CARDIO** (`secondary m`, under START WORKOUT) → sheet **Log cardio** opens. The last used activity is preselected (first time: Running), the switch shows last time's choice (TREADMILL), distance and time show last time's values.
2. Tap the distance → type "5,2" → Enter. Tap the time → type 2-8-3-0 → "28:30". Pace line reads "5:29 /km".
3. **SAVE** → label morphs to SAVED → the sheet closes → the new card slides into THIS WEEK ("Running · Today · 5.20 km · 28 min"), the goal ring counts it.
Five interactions when the values are new; **two** (open, SAVE) when you repeat last time's run.

### 5.2 Mixed: bike warm-up + strength (Q4a)
1. START WORKOUT → filter **CARDIO** (or search "cyc") → select Cycling, then Bench press, Rows → START.
2. Focus screen "CYCLING": switch INDOOR, distance "–", time 10:00 → hold LOG → chip "1 · 10:00 · indoor". Swipe → bench press as usual.
3. Summary: VOLUME / SETS / EXERCISES as before plus a **CARDIO 10 MIN** tile; the cycling row says "10:00 · indoor".

### 5.3 A run with a record
Longest run so far 10.00 km. Quick sheet: Running, 12.10 km, 1:04:20 → SAVE → SAVED and a gold line **"NEW RECORD · LONGEST 12.10 KM"** for 1.2 s, then the sheet closes. In a workout the same record shows as the gold chip (spec 07 §4.5) and in NEW RECORDS on the summary.

### 5.4 Look at progress
Me → stats: **CARDIO · LAST 4 WEEKS** "3:20 H", rows "Running · 4× · 24.6 km · 2:18 h". Me → EXERCISES → Running → RECORDS (LONGEST, LONGEST TIME, BEST PACE, SESSIONS), chart DISTANCE / TIME / PACE, history with "TREADMILL" tags.

### 5.5 The crew
Crew → CREW THIS WEEK: WORKOUTS · SETS · KG LIFTED · **CARDIO 3:05 H**. Bea's member sheet: THIS WEEK tiles incl. CARDIO 1:35 H, a **CARDIO** block "Running · 2× · 12.4 km · 1:08 h", DAYS "Tue 15 Dec · Running 5.20 km · 28 min", records "Running · Longest 12.10 km".

---

## 6. Screens

All screens use only tokens, `type-*` utilities and existing components (`Stepper`, `RollingNumber`, `SegmentedControl`, `Button`, `Card`, `SheetShell`, `HoldToLogButton`, `LineChart`, `BarChart`, `HBarList`). One chalk-filled primary button per view. Touch targets ≥ 48 px (workout-critical 56 px). No new colours; gold only where spec 07/08 already allow a record.

### 6.1 LOG CARDIO sheet (`/:tab/cardio`, sheet id `cardio`, `CardioSheet.tsx`)

**Entry point:** Today's CTA area: **LOG CARDIO** (`secondary m`, full width, below START WORKOUT; in the aside on wide tiers). After the 1.3.0 iPhone test the user keeps these two buttons as they are (2026-12-22). Shown **only when START WORKOUT is shown** (no open or closed draft): with a draft, cardio goes into that workout instead, so one session never becomes two workouts by accident. A direct URL with a draft redirects like `/:tab/start` does (to `/workout`).

| Block | Content |
|---|---|
| Activity | `label` "ACTIVITY", a horizontal chip row (`secondary s`, `aria-pressed`, own scroller with `data-pager-ignore` not needed inside a sheet): cardio activities, **most recently used first**, then the rest in catalog order, own activities with `label-s` "YOURS". Single select; default = last used, else Running |
| Switch (only if the activity has `indoor_option`) | `SegmentedControl` two options, e.g. OUTDOOR / TREADMILL. Default = this activity's last entry, else OUTDOOR (POOL for swimming) |
| Inputs | `CardioInputs` (§6.2.2): DISTANCE · KM (or · M) and TIME as two column steppers; time-only activities show only TIME (row stepper, `display-xl`) |
| Derived line | `label` `--text-mid`, under the inputs: "5:29 /km" / "28.4 km/h" / "1:52 /100 m" / "2:01 /500 m"; hidden without distance. Plausibility hint (§6.2.4) below it if needed |
| Last time | `body-s` `--text-low`: "Last time · Tue · 5.20 km · 28:30" or "First time" |
| Day | `label` "DAY", chips **TODAY**, **YESTERDAY** (if in this week), then earlier days of this week as "MON", "TUE" … (Q13). `body-s` `--text-low` "Only days of this week." on Mondays it reads "Only today: last week is closed." |
| Save | **SAVE** (`primary l`). Disabled while time is empty. States: `loading` → MorphLabel **SAVED** (A8) → after `sequence.focus.savedHold` (0.6 s) `closeSheet()`; if the entry set a record, a gold line first (C6, §8) and the sheet closes after `sequence.cardio.prHold` (1.2 s) |
| Offline | SAVE works offline: the entry goes to the outbox like every workout; the sheet closes the same way and the card appears with NOT UPLOADED |
| Rejected | As spec 06 §10.3 (the card on Today shows TRY AGAIN / DISCARD) |

**What SAVE writes:** one workout through the existing outbox and `save_workout` payload (spec 06 §10.2): new client id, `workout_date` = chosen day, `time_zone` = device zone, `title` null (auto title = activity name, §11.4), `note` null, `started_at` / `finished_at` null, `routine_id` null, one exercise with one set `{ duration_sec, distance_m, indoor, logged_at: now }`. The week check holds because `logged_at` (now) and the chosen day are in the same open week.

**Form memory:** the chosen activity and values stay in memory for the app session if the sheet is closed without saving (swipe down by accident), and are cleared after SAVE. No localStorage for it (two numbers, low stakes).

### 6.2 Cardio on the focus screen (changes to spec 06 §4.4)

#### 6.2.1 Layout (compact, must still fit 375 × 667 without scrolling)

```
┌────────────────────────────────────┐
│ [⌄]                         FINISH │
│ RUNNING                            │  name, same rules as spec 06
│ ENTRY 1          LAST 5.20 KM · 28:30
│ (1 · 5.20 km · 28:30)              │  entry chips
│ [ OUTDOOR | TREADMILL ]            │  switch, 48 px (only if offered)
│ DISTANCE · KM        TIME · MIN:SEC│
│   5.20                 28:30       │
│ [ − ]  [ + ]        [ − ]  [ + ]   │
│ 5:29 /KM                           │  derived line, label --text-mid
│              ( LOG )               │
│            HOLD TO LOG             │
│ [‹]    ⌃  1 / 3 · NEXT: BENCH  [›] │
└────────────────────────────────────┘
```

| Part | Spec |
|---|---|
| Label row | Left `label`: "ENTRY 1" before the first entry; afterwards "1 LOGGED" with the 16 px check (no planned count: cardio has no "x / y"). Right: "LAST 5.20 KM · 28:30", "LAST 20:00" (time only) or "FIRST TIME" |
| Entry chips | As set chips (spec 06 §4.4.1): "1 · 5.20 km · 28:30", "1 · 1500 m · 32:10", "1 · 20:00"; the switch adds " · treadmill" / " · indoor" / " · open water" only when it is the non-default side. PR chip gold as spec 07 §4.5 |
| Switch | `SegmentedControl` (`secondary s` segments, `aria-pressed`), part of the sliding exercise area, `data-swipe-ignore` |
| Steppers | `CardioInputs` (§6.2.2), `layout="column"` for distance + time, `layout="row"` for time only |
| Derived line | As §6.1. Hidden while distance is "–". At viewport height < 700 px it is hidden (the chip and summary still show pace) so the hold button never moves |
| Hold button | `label` "Log entry, 5.2 kilometres in 28 minutes 30 seconds, treadmill". `announcement` "Entry logged. Pace 5 minutes 29 seconds per kilometre." Helper after the first entry: "HOLD TO LOG ANOTHER ENTRY". **Disabled while the time is 0:00** with the helper "ADD A TIME TO LOG"; in edit mode SAVE CHANGES is disabled the same way (amended after review 12 M2: a 0 s entry would make the server refuse the whole workout, strength sets included) |
| Planned sets | Cardio exercises have `targetSets = 1`; the overview's planned-sets stepper is hidden for them. Overview row meta: "5.20 km · 28:30" / "Not started" |
| Edit an entry | As spec 06 §4.4.4 (tap chip → edit mode with the entry's values, incl. the switch) |
| Rest timer (times on) | Not started after a cardio entry (a cardio entry is not a set between sets) |

**Suggested values (spec 06 §9.3 applies unchanged)** with the cardio "value" = distance + time + switch, and default (priority 5) = **distance "–", time 30:00, switch OUTDOOR (POOL)**. "LAST" shows last time's first entry.

**vs last time (summary, per exercise):** compares the **longest entry by distance** (or by time for time-only): distance up → "+0.40 KM" / "+100 M"; same distance (±0.5 %) → time "0:45 FASTER" / "SAME" / "+0:45"; no distance on either side → time delta "+5:00" / "SAME" / "−5:00" (neutral `--text-mid` for decreases, as spec 06). Never gold.

#### 6.2.2 `CardioInputs` (new component, `src/features/cardio/CardioInputs.tsx`)
Shared by the focus screen and the quick sheet. Props: `metric`, `distanceM`, `durationSec`, `onChange`, `size`. Uses the existing `Stepper` with `format` (§4.2) and `editable`. Value `null` distance renders "–" (`aria-valuetext` "no distance"). No drag (spec 06 §5.3).

#### 6.2.3 Typing a time
Tap the time → `<input inputMode="numeric" autoComplete="off">` (same size), empty with placeholder "h:mm:ss". **Digits fill from the right** (like a microwave): "2" → 0:02, "28" → 0:28, "283" → 2:83 is shown as typed and normalised on commit to 3:23, "2830" → 28:30, "10500" → 1:05:00. Backspace removes the last digit. Enter / blur commits, Esc cancels. Up to 6 digits; values over 24:00:00 clamp to 24:00:00 with the field error "Up to 24 hours." `aria-label="Time, type digits for hours, minutes and seconds"`. Why: the iOS number pad has no ":" (§2.3), and "1:05" would be ambiguous anyway.

#### 6.2.4 Plausibility hint (client only, non-blocking)
If the derived speed exceeds a per-metric limit, a `body-s` `--text-mid` line under the derived line: "That's very fast. Check distance and time." Limits: walking / hiking 12 km/h, running 30 km/h (2:00 /km), cycling 80 km/h, swimming 8 km/h, rowing 25 km/h (1:12 /500 m); own activities: none. Logging stays possible (a typo check, not a judge). It protects crew totals from "52 km" instead of "5.2 km".

### 6.3 Summary, Today, workout detail, calendar

| Place | Change |
|---|---|
| **Summary stats** (spec 06 §4.6) | **Strength only:** unchanged. **Mixed:** unchanged tiles + **CARDIO** "10" "MIN" (sum of cardio time, §4.2 totals format). **Cardio only:** first row **TIME** (total, e.g. "28:30"), then **DISTANCE** and **PACE** / **SPEED** side by side when exactly one activity with distance was logged, otherwise **ACTIVITIES** "2". VOLUME / SETS are left out (not "0"). Headline stays "WORKOUT DONE." |
| Summary per exercise | Name + entries "5.20 km in 28:30 · 5:29 /km" + vs last time (§6.2.1) |
| Summary NEW RECORDS | Cardio lines: "Longest 12.10 km (was 10.00)", "Longest time 1:04:20 (was 58:10)" |
| Summary body-weight hint | Unchanged (cardio is never part of volume) |
| **Today card meta** (spec 06 §4.1) | Strength sets and volume as before (sets count strength only, Q8), then cardio: one cardio activity with distance → "Running 5.2 km"; otherwise "25 min cardio". Cardio only, one activity: "Today · 5.20 km · 28 min". The weekly count, ring and celebration are unchanged (Q9) |
| Auto title | Only cardio → activity names ("Running", "Running & cycling", three or more: "Running, cycling +1"); mixed → the muscle-group title without cardio ("Chest & triceps"), as if the cardio exercise were not there (§11.4) |
| **Workout detail sheet** | Tiles: add CARDIO "28 MIN" (mixed) / TIME, DISTANCE, PACE (cardio only, as the summary). Entry lines "1   5.20 km · 28:30 · 5:29 /km · treadmill" |
| **Calendar week detail** | Rows use the Today meta. Dots and bands unchanged |
| Outbox card meta | Same as the Today meta, computed from the payload |

### 6.4 Me: exercise list and exercise detail (spec 07 §4.3–4.4)

| Place | Cardio version |
|---|---|
| EXERCISES row meta | "8 sessions · longest 12.10 km" / time only "6 sessions · longest 45:00" |
| Detail meta line | "Cardio · km · pace" / "Cardio · m · pace per 100 m" / "Cardio · time" |
| RECORDS tiles | **LONGEST** "12.10 KM" / date (distance metrics) · **LONGEST TIME** "1:04:20" / date · **BEST PACE** "4:58 /KM" (or **TOP SPEED** "31.2 KM/H") / date, from entries of at least 1 km (km metrics), 100 m (`m_pace100`), 500 m (`m_pace500`), so a short sprint or typo does not win · **SESSIONS**. All chalk |
| Chart metrics | Distance metrics: **DISTANCE** (default) · **TIME** · **PACE** (or **SPEED** for `km_speed`). Time only: **TIME** only. Per session = its longest entry. **PACE has an inverted y-axis** (faster is higher, the axis labels read "4:30" on top, "6:00" below) so "up = better" holds for every MOVA chart; the readout says "PACE 5:29 /KM". The gold record point exists for DISTANCE and TIME only (Q7) |
| History | "5.20 km · 28:30 · 5:29 /km" per entry, `label-s` "TREADMILL" / "INDOOR" / "OPEN WATER" tags (1 px outline, `--text-mid`) when that side was used; PR chip as before |
| Manage (own activity) | As spec 07 §4.4.4; type and distance metric read-only |

### 6.5 Me: stats dashboard (spec 07 §4.12)

| Block | Change |
|---|---|
| **New F · CARDIO** (after B · LAST 4 WEEKS; only if any cardio entry in the last 12 weeks) | `Card`, `label` "CARDIO · LAST 4 WEEKS". Big `display-m` total time ("3:20" + `label` "HOURS", under 60 min "45" + "MIN"), `body-s` `--text-low` "4 weeks before: 2:10 h" (neutral, no arrows). Then up to 4 rows by time: name `body-m`, right `label` tabular "4× · 24.6 km · 2:18 h" (time only: "2× · 40 min"); more activities: "+ 2 more" line. Rows not pressable in MVP (the exercise list has them). No gold, no goal line |
| B · LAST 4 WEEKS | SETS counts strength sets only (Q8); WORKOUTS includes cardio workouts |
| C · MUSCLE GROUPS | Cardio exercises are **excluded** (no "Cardio" bar); the footnote stays |
| A · CONSISTENCY, D · RECENT RECORDS | A unchanged (workouts). D includes cardio records with the summary wording |

### 6.6 Crew (amends spec 08, Q6)

| Place | Change |
|---|---|
| **CREW THIS WEEK** (§4.1.2) | A fourth tile **CARDIO** "45" + `label` "MIN" (from 60 min "3:05" + "H", §4.2 totals format), only when any sharing member logged cardio this week or last week (otherwise the tile is left out, §4.0 block rule). 0 this week → "–". Recap line gains " · 4:00 h cardio" (under 60 min: " · 45 min cardio") when last week had cardio |
| Footnote | Unchanged ("Lifted weight only…"); cardio adds no kg |
| Member row | Unchanged (the goal ring stays the one comparable number) |
| **Member sheet THIS WEEK** (§4.3) | Tiles SETS · KG LIFTED · **CARDIO** "1:35 H" / "45 MIN" (§4.2 totals format; tile only if the member has cardio in the 12-week array; "–" at 0) |
| **New block CARDIO** (member sheet, this week, only if ≥ 1 entry) | `label` "CARDIO", rows per activity: name (global name, own activities as "Own activity"), `body-m` "2× · 12.4 km · 1:08 h" (time only "2× · 40 min"). Not pressable |
| DAYS rows | Strength part as before (muscle groups without cardio, strength sets, kg), then cardio: "Running 5.2 km" (one activity with distance) or "25 min cardio". A cardio-only day: "Running 5.20 km · 28 min" |
| MUSCLE GROUPS | Cardio excluded |
| RECENT RECORDS | Cardio records: "Running · Longest 12.10 km · Sat 12 Dec (was 10.00)", "Longest time 1:04:20"; own activities "Own activity" |
| **Shared items list** (`SHARED_ITEMS`, intro card + Profile) | New line: **"Cardio: activity, distance and time"**. The "Never" line keeps its text and adds nothing (times of day, workout duration stay private). The intro card is shown **once more** to sharing members (storage version bump, §11.6) so everyone sees the new line |
| **Never shared** | Treadmill / indoor flag, per-entry times of day (`logged_at`), workout clock, pace as a column, own activity names, body weight (unchanged) |

---

## 7. Gestures & button alternatives

No new gestures. Everything new is a button.

| Interaction | Gesture | Button / keyboard alternative |
|---|---|---|
| Switch between exercises (incl. cardio) | Swipe on the exercise area (spec 06 §5.2) | ‹ / ›, strip, ← / → |
| Change distance / time | – (number drag is off, spec 06 §5.3) | − / + with auto-repeat; tap-to-type; ↑ / ↓ / PageUp / PageDown on the spinbutton |
| Treadmill / outdoor | – | Segmented buttons |
| Log an entry | Hold (0.7 s) | Tap-to-log setting; Enter / Space |
| Close the LOG CARDIO sheet | Swipe down (spec 02 §6) | ✕, Esc, scrim, back |
| Activity / day chips | Horizontal scroll of the chip row (native) | Every chip is a button reachable by Tab / VoiceOver |
| Chart scrub (PACE / DISTANCE / TIME) | Horizontal scrub (spec 07 §4.4.3) | ‹ / ›, ← / → / Home / End, the HISTORY list |

---

## 8. Animations

New values in `src/lib/motion.ts`:

```ts
cardio: {
  prHold: 1.2,   // C6: the gold "NEW RECORD" line stays this long before the quick sheet closes
  prEnterY: 4,   // C6: travel of the gold line in px
},
```

| # | Animation | Trigger | Properties | Duration | Easing | Reduced motion |
|---|---|---|---|---|---|---|
| C1 | Distance / time value change | ± tap, auto-repeat, typed commit, activity switch prefill | existing `RollingNumber` digit roll (spec 06 F7); ":" and "." slots do not roll | `fast` | `snappy` | instant swap (existing) |
| C2 | Derived pace / speed line | Any value change | **not animated** (text swap): it changes on every ± tap, Emil's frequency rule | – | – | – |
| C3 | Switch OUTDOOR / TREADMILL | Segment tap | existing `SegmentedControl` behaviour (background / colour) | existing | `ease.color` | existing (colour only) |
| C4 | Activity change in the quick sheet | Activity chip tap | chip background colour (`fast`, `ease.color`); the inputs block swaps: the old field set leaves **instantly** (opacity 0 at once), the new field set fades in opacity 0 → 1 (distance column / switch appear or disappear); no height animation, the content below moves at once (amended after review 12: exit faster than entry, never two field sets at once) | out instant, in `fast` | `snappy` | opacity only, same |
| C5 | New entry chip, gold PR chip | Hold completes | existing spec 06 F10 / spec 07 R1 | existing | existing | existing |
| C6 | Quick sheet saved (+ record) | SAVE succeeds | label morph SAVE → SAVED (A8: opacity + `blur(--blur-morph)`); with a record: gold `label` line "NEW RECORD · LONGEST 12.10 KM" opacity 0 → 1, `y` 4 → 0, then the sheet closes after `prHold` | morph `fast`; line `base` | morph `ease`; line `snappy` | morph opacity only; line opacity only; same hold time (the text must be readable) |
| C7 | Card arrives on Today | Quick sheet closes after SAVE | existing F20 (Flip, spec 10) | existing | existing | existing |
| C8 | Summary cardio tiles | Summary mount | existing F18 count-up for TIME (tween on seconds, formatted every frame, ends on the exact value), DISTANCE (count-up on metres, formatted) and CARDIO MIN; **PACE / SPEED does not count up** (a counting pace reads as "getting slower"), it fades in with its tile | `emphasis` count, `base` tile | `snappy` | final values instantly, opacity only `fast` |
| C9 | Dashboard F · CARDIO | First Me visit per app session | same block reveal as A–E (spec 07 D-rules) | existing | existing | existing |
| C10 | Crew CARDIO tile | Crew data arrive | same as the other total tiles (CW1, `RollingNumber`) | existing | existing | existing |
| C11 | Charts | Metric switch / first draw | existing `LineChart` draw; PACE uses the same draw on its inverted scale | existing | existing | existing |

**Not animated on purpose:** the derived line, the plausibility hint, typed digits filling from the right, the day chips' content, the "1 LOGGED" label (it swaps), the CARDIO tile appearing or disappearing when data change.

**Quality gate (0.25× slow motion):** C4 never shows two field sets at once (the old set is gone before the new one fades in); C6's gold line is fully readable before the sheet moves; C8's time count-up ends exactly on "28:30" (no "28:29.6"); the hold button sits at the same position on a cardio and a strength exercise of the same workout (layout check at 375 × 667 and 390 × 844).

---

## 9. Data model (migration `<date>000900_cardio.sql`, run after 0800)

### 9.1 Decisions, on purpose
- **Same tables, new kind** instead of a separate `cardio_sessions` table: a cardio entry is a row in `workout_sets` of an exercise with `kind = 'cardio'`. Why: mixed sessions, the week lock, `save_workout`, the outbox, the weekly goal, the calendar, delete, crew and Wrapped already work on workouts; a second table would duplicate all of it.
- **Distance in integer metres** for every activity (km activities too): no float drift, one column, km is a display unit.
- **Pace / speed never stored** (derived like volume).
- **`duration_sec`** is reused for the cardio time; its column limit rises from 3600 to 86 400; the trigger keeps holds (`timed`) at ≤ 3600.
- **Muscle group `cardio`**: global rows need a group (existing check), the picker gets a CARDIO chip for free, and `kind = 'cardio'` ⇔ group `cardio` is enforced.

### 9.2 Schema changes

```sql
-- lookup row (re-runnable)
insert into public.muscle_groups (key, label, sort_order) values ('cardio', 'Cardio', 120)
on conflict (key) do update set label = excluded.label, sort_order = excluded.sort_order;

-- exercises: new kind + per-activity config
alter table public.exercises drop constraint exercises_kind_check;   -- coder: verify the generated name
alter table public.exercises add constraint exercises_kind_check
  check (kind in ('weighted', 'bodyweight', 'timed', 'cardio'));
alter table public.exercises
  add column cardio_metric text
    check (cardio_metric in ('km_pace', 'km_speed', 'm_pace100', 'm_pace500', 'time')),
  add column indoor_option text
    check (indoor_option in ('treadmill', 'indoor_bike', 'pool')),
  add constraint exercises_cardio_metric_matches_kind check ((kind = 'cardio') = (cardio_metric is not null)),
  add constraint exercises_indoor_only_cardio check (indoor_option is null or kind = 'cardio'),
  add constraint exercises_cardio_group check ((kind = 'cardio') = (muscle_group is not distinct from 'cardio'));

-- workout_sets: distance + switch; longer durations
alter table public.workout_sets
  add column distance_m int check (distance_m is null or distance_m between 1 and 1000000),
  add column indoor boolean;   -- true = treadmill / indoor bike / pool; only where the exercise offers it
alter table public.workout_sets drop constraint workout_sets_duration_sec_check;  -- verify name
alter table public.workout_sets add constraint workout_sets_duration_sec_check
  check (duration_sec is null or duration_sec between 1 and 86400);
```

Existing rows are untouched (new columns null; no existing exercise has the `cardio` group).

### 9.3 Trigger `workout_set_matches_kind` (replaced)
Adds, keeping every current rule:
- `timed`: additionally `duration_sec <= 3600`; `distance_m` and `indoor` must be null.
- `weighted`, `bodyweight`: `distance_m` and `indoor` must be null.
- `cardio`: `duration_sec` not null; `reps`, `weight_kg`, `added_weight_kg` null; `distance_m` null when the exercise's `cardio_metric = 'time'`; `indoor` **not null** when the exercise has an `indoor_option`, **null** otherwise. Violations raise `set_does_not_match_kind` as today.

### 9.4 Write path
- **`save_workout`** replaced in place (same signature): copy the **0500 version** (with `routine_id`) and only add `distance_m` and `indoor` to the set insert (`(v_set ->> 'distance_m')::int`, `(v_set ->> 'indoor')::boolean`). Payloads without the keys (old outbox items) insert nulls, which is valid for non-cardio sets. Week lock, idempotency and limits unchanged.
- **Grants:** `grant insert (name, kind, muscle_group, allows_added_weight, cardio_metric) on public.exercises to authenticated;` (re-issue the column grant). `indoor_option` is **not** insertable or updatable (global activities only). `cardio_metric` is not updatable (fixed after creation, like `kind`).

### 9.5 Read functions

Functions whose **result columns change** must be dropped and re-created (`create or replace` cannot change a return type) **and their grants re-applied** (`revoke all … from public, anon; grant execute … to authenticated`). Pre-cardio clients (1.1.0 / 1.2.0) keep working: they ignore extra columns.

| Function | Change |
|---|---|
| `last_sets` | + `distance_m`, `indoor` (drop / create) |
| `workout_summaries_between`, `workout_summaries` | `set_count` counts **non-cardio** sets only; + `cardio jsonb` (null when none): `[{ "exercise_id", "name", "metric", "entries", "distance_m" (null if none), "duration_sec" }]` in workout order; `muscle_groups` excludes `cardio`. Drop `workout_summaries` first (it calls `_between`), then re-create both |
| `training_days` | `set_count` non-cardio only; + `cardio_sec int` (drop / create) |
| `muscle_group_sets` | excludes cardio exercises (same signature) |
| `exercise_progress` | per session + `max_distance_m int` (longest entry), `best_sec_per_km numeric` (min of `duration_sec / distance_m × 1000` over entries with distance ≥ the metric's minimum: 1000 m for `km_*`, 100 m for `m_pace100`, 500 m for `m_pace500`; null otherwise), `pr_distance boolean` (strict ">" against all earlier sessions, first session = baseline). `pr_duration` stays and now also covers cardio ("longest time"). Drop / create |
| `exercise_records` | + `max_distance_m`, `best_sec_per_km` (drop / create) |
| `recent_records` and `private.member_records` | new PR type **`'distance'`** (`max_distance_m > prev`); type order everywhere becomes `weight, e1rm, reps, added, distance, duration` (also in `crew_member`'s `array_position`). Keep both in sync (spec 08 C9 must still return 0 rows). The existing `'duration'` type stays generic in SQL (it already picks up cardio `duration_sec`, which is wanted: "longest time"), but the wording must depend on the kind (§9.10 F1) |
| `crew_overview` | `week_sets` non-cardio only; + `week_cardio_sec int[]` (12 weeks, newest first, null before joining, same rules as `week_counts`), **null for invisible members** (reciprocity, `case when m.visible`). `week_lifted_kg` formula unchanged (cardio has no reps → 0). Drop / create |
| `crew_member` | `days[].sets` non-cardio, `days[].muscle_groups` without cardio, + `days[].cardio` `[{ exercise_name, metric, distance_m, duration_sec }]` (per activity per day, summed; `exercise_name` null for own activities); `muscle_sets` without cardio; + top-level `cardio` `[{ exercise_name, metric, entries, distance_m, duration_sec }]` for this week; records incl. `'distance'` and + `kind` **and `metric`** per record row (also for own activities, whose name stays null; kind and metric are not identifying: they are the same for everyone using that activity) so the client can word `'duration'` as "Longest time" vs. "Longest hold" (§9.10 F1) and show km vs. m without guessing from the name (amended after review 12 M4 / decision 7; `metric` null for non-cardio rows, unknown values parsed as null). **Never** `indoor`, `logged_at` or per-entry rows. Same signature (`create or replace`) |
| `get_wrapped_stats` | `totalHoldSec` sums **timed** sets only (today it would sum cardio; required fix F2, §9.10); `totalSets` and `topMuscleGroups` exclude cardio. No new keys in MVP (§21.2). **Must ship in the same migration**: the Wrapped window is open until 31 Jan |
| `wrapped_crew_stats` | unchanged (lifted kg only; cardio adds 0) |

### 9.6 Seed (last, re-runnable)
The 10 activities of §3 with `user_id null`, slug, name, `kind 'cardio'`, `muscle_group 'cardio'`, `cardio_metric`, `indoor_option`. `on conflict (slug) do update set name = excluded.name` only (kind, metric and option never change once sets exist; a later correction is its own migration).

### 9.7 Types
`src/lib/database.types.ts` (hand-written): the new columns, the changed function results. `ExerciseKind` gains `'cardio'`; `CatalogExercise` gains `cardioMetric` and `indoorOption`; `SetValues` gains **optional** `distanceM?: number | null` and `indoor?: boolean | null` (amended after review 12 decision 3: drafts and outbox items from 1.1.0 / 1.2.0 do not have the keys, §9.8; always read them with `?? null`). **`toKind()` in `catalog.ts` must map `'cardio'`** (today any unknown kind becomes `'weighted'`; required fix F3, §9.10).

### 9.8 Outbox and draft compatibility
- Draft `v` stays **1**. New optional fields (`DraftExercise.cardioMetric`, `.indoorOption`; `SetValues.distanceM`, `.indoor`) default to null when missing, so drafts and outbox items written by pre-cardio versions (1.1.0 / 1.2.0) load unchanged.
- Payload sets gain `distance_m` and `indoor` (null for non-cardio).

### 9.9 Shared database and the transition window (Q10, accepted)
Staging and production use one database (spec 05 F7). After the migration, the production version before cardio (1.2.0, or 1.1.0 if the landing page is not released yet) shows the cardio activities in its picker under CARDIO and maps them to "weights" (`toKind()`); a set logged there is refused by the trigger and stays on the phone as "couldn't be saved" (DISCARD clears it). No data is damaged. Keep the window short (§17 step 2 → step 12). Accepted by the user: nobody uses MOVA in production yet, so the window has no practical risk. Only rule for the user himself: don't log cardio on the production URL until the Profile version line shows 1.3.0.

### 9.10 Required fixes to existing behaviour (must ship in the same migration / release)
Found while reading the current code (Draft v1 §9.5 / §9.7). Without these, cardio would be counted or labelled wrong the moment the first entry exists. Each one has a smoke test or acceptance criterion.

| # | Today's behaviour | Fix | Check |
|---|---|---|---|
| F1 | The PR functions (`exercise_progress`, `exercise_records`, `recent_records`, `private.member_records`, and `crew_member` through it) take `max(duration_sec)` for **any** kind, so a cardio entry becomes a `'duration'` record, and the client words every `'duration'` record as "Longest hold" (`src/features/progress/records.ts`) | SQL: keep the generic `'duration'` type (it is the wanted "longest time"), add `'distance'` (§9.5). Client: `prTypesFor()` (today cardio would fall into its bodyweight branch and get `['reps']`) gains the cardio metric as input and returns `['distance', 'duration']` for cardio (`['duration']` for the `time` metric); labels by kind: timed → "Longest hold", cardio → "Longest time" / "Longest" (distance). `crew_member` record rows carry `kind` (§9.5). The `'reps'` record condition (`top_weight_kg is null and max_duration_sec is null`) already excludes cardio (no reps); keep it | CA8, CA13; acceptance 12 |
| F2 | `get_wrapped_stats` sums **every** `duration_sec` into `totalHoldSec` and counts every set in `totalSets` / `topMuscleGroups` | `totalHoldSec` sums sets of `timed` exercises only; `totalSets` and `topMuscleGroups` exclude cardio. Ships in this migration because the Wrapped window is open until 31 Jan | CA10; acceptance 18 |
| F3 | `toKind()` in `src/features/exercises/catalog.ts` maps any unknown kind to `'weighted'` | Map `'cardio'` explicitly; keep `'weighted'` as the fallback for truly unknown values | Unit test; acceptance 2 |
| F4 | `workout_sets.duration_sec` is capped at 3600 s (1 h) by its column check | Column check 1 – 86 400 s (24 h); the trigger keeps `timed` at ≤ 3600 s (§9.2, §9.3) | CA3 |
| F5 | Set counts (`workout_summaries*`, `training_days`, `crew_overview.week_sets`, `crew_member` days) count every set | Count non-cardio sets only (Q8, §9.5) | CA5, CA6; acceptance 9 |

---

## 10. RLS, privileges and privacy

- **No policy changes.** `workouts`, `workout_sets`, `exercises` keep their owner-only / global-read policies; cardio rows are protected like every set. `save_workout` stays the only write path (security definer, week lock).
- **Grants:** column grant on `exercises` re-issued with `cardio_metric` (§9.4); re-created functions get their grants back (§9.5). `indoor_option` writable by nobody through the API.
- **Crew privacy rules (spec 08 §8.3), amended:**
  - **P3 (amended):** "No titles, notes, `started_at` / `finished_at`, `logged_at`, `created_at`, `time_zone`, exercise lists or custom exercise names in any crew output" **plus "no `indoor` flag and no per-entry cardio rows"**. **Allowed:** cardio time and distance **summed per activity per day / week** and cardio records (the logged value, like reps), for global activities by name, own activities as null name.
  - P1 (no body weight), P2 (lifted kg only), P4 / P4a (private members, reciprocity), P5–P7 unchanged. No body weight is used anywhere in cardio (no calories).
- **Smoke test C6** (source scan) stays green and is extended to fail on `indoor` in the crew function sources (§18 CA7).

---

## 11. Client integration

### 11.1 Pure modules (unit-tested, no React)
- `src/features/cardio/format.ts`: `formatDistance(m, metric, context)`, `formatEntryTime(sec)`, `formatTotalTime(sec)`, `formatPace(sec, m, metric)`, `formatSpeed(sec, m)`; all of §4.2.
- `src/features/cardio/pace.ts`: `secPerKm`, `paceFor(metric)`, `speedKmh`, `plausibilityLimit(slug)`; `PACE_MIN_DISTANCE_M` per metric (1000 / 100 / 500), matching SQL.
- `src/lib/timeInput.ts` (moved from `src/features/cardio/` after review 12 N1, because the generic `Stepper` component uses it): `digitsToSeconds('2830') = 1710`, `secondsToDigits`, clamping to 24 h.
- `src/features/cardio/indoor.ts`: `INDOOR_LABELS = { treadmill: ['OUTDOOR', 'TREADMILL'], indoor_bike: ['OUTDOOR', 'INDOOR'], pool: ['OPEN WATER', 'POOL'] }`, defaults (pool → true, others → false).

### 11.2 Changes to existing modules (all files that branch on `ExerciseKind`)
`catalog.ts` (`toKind`, columns incl. `cardio_metric, indoor_option`, `createExercise` with metric), `types.ts`, `draft.ts`, `suggest.ts` (cardio defaults, last-time text), `summary.ts` (`setVolume` returns 0 for cardio; new `strengthSetCount`, `cardioSeconds`; `vsLastTime` cardio branch), `outbox.ts` (payload + meta), `FocusScreen.tsx`, `SummaryPage.tsx`, `WorkoutDetailSheet.tsx`, `TodayPanel.tsx` (LOG CARDIO, card meta), `ExercisePicker.tsx` (CARDIO chip comes from data), `CreateExerciseForm.tsx` (type CARDIO + metric), `records.ts` (PrType `'distance'`; `prTypesFor` cardio branch: distance (unless `time`) and duration; labels by kind, "Longest time" for cardio vs. "Longest hold" for timed; `Bests.distanceM`; §9.10 F1), `ExerciseList.tsx`, `ExerciseDetailSheet.tsx`, `RecordsTiles.tsx`, `ExerciseChart.tsx` + `chartData.ts` (DISTANCE / TIME / PACE / SPEED, inverted pace), `ExerciseHistory.tsx`, `goal.ts` (no change in counting; verify), `stats.ts` / `StatsDashboard.tsx` (F block, C exclusion), crew `crew.ts` (`SHARED_ITEMS`, totals incl. cardio, own pending outbox cardio for your row), `MemberSheet.tsx`, `crewMember.ts`, `title.ts` (§11.4), `calendar` rows.

### 11.3 Live PR on cardio
`liveRecordSet` works per type as today; for cardio the compared values are the entry's `distance_m` and `duration_sec` against `mova.records` (`max_distance_m`, `max_duration_sec`). The quick sheet runs the same check before SAVE to decide C6 (the record must beat the best before this entry; first session = baseline, no record). It must reuse the shared functions (`liveRecordSet` for the decision, `recordHeadline` for the gold line and the spoken text), never its own rule: a missing earlier distance counts as 0, exactly like the focus screen and the SQL (amended after review 12 M3).

### 11.4 Auto title (`title.ts`)
1. Muscle groups of the workout **without** `cardio`; if any remain → the existing rule.
2. Otherwise (cardio only) → the cardio exercise names in workout order: one "Running", two "Running & cycling" (second lower-cased as today), three or more "Running, cycling +1".
SQL `muscle_groups` already excludes `cardio` (§9.5), so client and server agree.

### 11.5 Caches
`mova.exercises` rows gain `cardioMetric`, `indoorOption` (older caches without them are refreshed on the next catalog load; until then a cardio row without metric is treated as `time`). `mova.lastSets` sets gain `distanceM`, `indoor`. `mova.records` gains `maxDistanceM`, `bestSecPerKm`. `mova.stats` gains the F block data. No new keys except the in-memory quick-sheet form (§6.1).

### 11.6 Crew intro card
`mova.crewIntro` stores the dismissed version; bump the constant to 2. A member who dismissed version 1 sees the card once more with the new cardio line.

### 11.7 Calls
| Action | Call |
|---|---|
| Quick log SAVE | outbox → `rpc('save_workout', { p_workout })` (spec 06 §10.3) |
| Last values | `rpc('last_sets')` (now with `distance_m`, `indoor`) |
| Today / calendar | `workout_summaries`, `workout_summaries_between` (+ `cardio`) |
| Dashboard F | `training_days` (+ `cardio_sec`) for the 4-week total; per-activity rows from `workout_summaries_between(today − 55, today)` `cardio` arrays (no new RPC) |
| Exercise detail | `exercise_progress`, `exercise_records` |
| Crew | `crew_overview` (+ `week_cardio_sec`), `crew_member` (+ `cardio`) |

---

## 12. Accessibility

- Steppers are spinbuttons with `aria-valuetext`: "5.2 kilometres", "1500 metres", "no distance", "28 minutes 30 seconds", "1 hour 5 minutes". The time stepper's − / + buttons read "Decrease time by 1 minute" / "Increase time by 1 minute" (`Stepper` `stepText`, amended after review 12 S2; the step is 60 s, not "60 minutes").
- Derived line: plain text, read as "Pace 5 minutes 29 seconds per kilometre" / "Speed 28.4 kilometres per hour" via a visually hidden expansion; not a live region (it changes on every tap).
- Switch: a group with `aria-label="Where"` and two `aria-pressed` buttons ("Outdoor", "Treadmill").
- Activity and day chips: `aria-pressed`, the row has a `label` text as its group name.
- Time input: `aria-label` from §6.2.3; the field error is linked with `aria-describedby`.
- Hold-to-log label and announcement in full words (§6.2.1); a record adds "New record: longest distance, 12.1 kilometres."
- Quick sheet SAVE: polite live region "Running saved: 5.2 kilometres in 28 minutes 30 seconds." plus the record text.
- Charts: PACE readout says "faster is higher" once in the chart's `aria-label`.
- Contrast: only existing text tokens; tags use `--text-mid` on `--surface-*` (verified in spec 01 §3.4).
- Reduced motion: §8 column.

---

## 13. Edge cases

| Case | Behaviour |
|---|---|
| Distance left empty on a distance activity | Allowed. No pace, no distance record; time counts; crew distance sums skip it |
| Distance typed for a time-only activity | Impossible (no field); the trigger rejects it anyway |
| Two bike blocks in one workout (warm-up + cool-down) | One exercise, entries 1 and 2 (an exercise appears once per workout, spec 06 §7.2). Records use the longest entry; totals sum both |
| Treadmill and outdoor runs | Same activity; records, charts and totals combine them; entries are tagged in history and chips |
| Swimming in open water | Switch OPEN WATER (`indoor = false`); still metres and /100 m |
| Indoor bike without a distance display | Distance "–", time only |
| Value typo (52 km instead of 5.2) | Plausibility hint (§6.2.4); logging still possible; delete the workout and log again (editing saved workouts comes later) |
| Time over 24 h | Clamped in the input with "Up to 24 hours."; the server rejects > 86 400 |
| LOG CARDIO on Monday for Sunday's run | Not possible (Q13): only TODAY is offered, with "Only today: last week is closed." |
| LOG CARDIO while a workout draft exists | The button is hidden; add cardio inside the workout (§6.1) |
| LOG CARDIO offline | Saved to the outbox, NOT UPLOADED card, uploads later (spec 06 §10.3). The sheet's chunk is prefetched after boot (§14) |
| Quick sheet closed by accident | Values come back when it is reopened in the same app session (§6.1) |
| Cardio-only workout and the weekly goal | Counts as one workout (Q9); the gold celebration can play after a quick log |
| A run and a gym session on the same day | Two workouts (calendar shows the 2+ dot), as with two strength workouts |
| Own cardio activity in Crew | Name hidden ("Own activity"), values shown |
| Member not sharing / caller not sharing | No cardio data at all (null arrays, locked member sheet) – unchanged reciprocity |
| Wrapped during the window | Holds and set totals exclude cardio after the migration (§9.5, §9.10 F2); cardio slides come later |
| Plank (timed) and Running records side by side | Plank's record reads "Longest hold", Running's "Longest time" (§9.10 F1), on Me, in the summary and on Crew |
| Wish for a stopwatch / GPS / import | Not offered, by decision (Q11, Q12); the user types the values the device shows |
| Older outbox item or draft (1.1.0 / 1.2.0) | Loads and saves unchanged (§9.8) |
| Production (pre-cardio version) between migration and release | §9.9: cardio can't be saved there, nothing is damaged; accepted (Q10) |
| Catalog cache from before the migration | No CARDIO chip until the catalog refreshes (normal background refresh on opening the start sheet) |
| Routines / REPEAT LAST with a cardio exercise | Works: one planned entry; values from last time |
| Editing an own activity's muscle group | Hidden for cardio; the check constraint blocks it anyway |
| Archived own activity | Same as other exercises (history stays, leaves the picker and the quick sheet) |
| Pace for very short entries | Best pace ignores entries below the minimum distance (§6.4); the entry itself still shows its pace |

---

## 14. Performance and bundle (spec 10 rules)

- No new dependency. New code: `CardioSheet` (lazy sheet chunk like the other sheets, **added to the after-boot prefetch** so LOG CARDIO works offline, spec 10 §3 P4), `CardioInputs` + `src/features/cardio/*` (shared by the Focus Flow chunk and the cardio sheet chunk).
- P1 stays: no chunk over 500 kB. The `/today` cold-load entry chunk may grow by **at most 5 kB gzip for this phase** (amended after review 12 decision 1; Draft v2 said ≤ 1 kB). Shipped: **+4.7 kB gzip** (about +1.9 % on ~243 kB of `/today` JS). Why accepted: the extra code sits in the Today, Crew and Me **panels**, which spec 10 keeps in the entry on purpose so a pager swipe never hits a Suspense fallback; lazy-loading those cardio parts would show a blank block or a late pop-in on the first swipe. The heavy parts (LOG CARDIO sheet, Focus Flow, `/dev/ui`) stay lazy. Later phases return to the spec 10 rule: say the entry budget in the spec, record before/after numbers in the PR.
- SQL: the new joins on `exercises` (kind) in summaries and crew functions use the primary key; `explain analyze` of `crew_overview` before / after with real data goes into spec 08 §14's open item.

---

## 15. Files for the coder

| File | Purpose |
|---|---|
| `supabase/migrations/<date>000900_cardio.sql` | §9 (one file; run after 0800) |
| `supabase/snippets/smoke_test_all_in_one.sql` | Append CA1–CA13 (§18); update C6 and C9 for the new type order and the `indoor` scan |
| `src/features/cardio/{format,pace,indoor}.ts`, `src/lib/timeInput.ts` + tests | §11.1 |
| `src/features/cardio/CardioInputs.tsx` | §6.2.2 |
| `src/features/cardio/CardioSheet.tsx` | §6.1 |
| `src/app/sheets.ts` | sheet `cardio` (`cardio`, title "Log cardio"), lazy + prefetched |
| Files of §11.2 | Cardio branches |
| `src/lib/motion.ts` | `sequence.cardio` (§8) |
| `src/lib/database.types.ts` | §9.7 |
| `src/features/dev-ui/*` | A "Cardio" section: `CardioInputs` for each metric, time typing, the derived line, the plausibility hint |

---

## 16. Doc and config updates (now approved; before the coder starts)

### 16.1 `CLAUDE.md` (main session; the advisor may only edit `docs/`)

Replace the line

```
- Units: kg only.
```

with

```
- Units: metric only. Weight in kg; distance in km (running, walking, hiking, cycling) or m (swimming, rowing); time as h:mm:ss; pace in min/km, min/100 m, min/500 m; speed in km/h. No miles, yards or pounds.
```

### 16.2 `PLAN.md` (main session)

| Where (current text) | New text |
|---|---|
| §2 Scope → Later: `- Cardio/running (distance, pace) – **not in v1**` | `- Cardio (running, walking, cycling, swimming, gym machines; manual entry of time and optional distance): **spec 12** (approved 2026-12-22, release 1.3.0)` |
| §2 Scope → Not planned: add two lines after `- Payment features` | `- GPS tracking, maps or a live timer / stopwatch for cardio (spec 12 Q11, user 2026-12-22: not in general)` and `- Imports from Apple Health, Strava, Garmin or Health Connect (spec 12 Q12)` |
| §5.3 (the `CLAUDE.md` template block): `- Units: kg only.` | Same line as §16.1 |
| §9 Data model draft, `exercises`: `kind text check (kind in ('weighted','bodyweight','timed')),` | `kind text check (kind in ('weighted','bodyweight','timed','cardio')),   -- cardio: spec 12 (cardio_metric, indoor_option; workout_sets.distance_m, indoor)` |
| §16 Decided: `- [x] Units: kg only; no running/cardio in v1` | `- [x] Units: metric only (kg; km or m; h:mm:ss; min/km, min/100 m, min/500 m; km/h), no miles, yards or pounds. Cardio: spec 12 (2026-12-22)` |
| §16 Open: `- [ ] Cardio (running, stair stepper, cycling): out of v1. Needs its own planning before any spec: …` | `- [x] Cardio → spec 12 (approved 2026-12-22): one activity per sport with an indoor/outdoor switch, time required and distance optional, crew sees minutes and distance per activity, records = longest distance and longest time. Never: GPS, live timer, imports (Q11, Q12)` |

### 16.3 Other files

| File | Change | Who |
|---|---|---|
| `docs/decisions.md` | Entries for Q1–Q13 as decided (§0), incl. Q11 / Q12 as permanent non-goals | advisor |
| `docs/NEXT.md` | Replace the open-questions table under "2. Cardio (spec 12)" with "approved v2"; later a phase "Cardio (1.3.0)" row; open items (later list §21.1) | advisor / coder |
| `LINKS.md` | New row **Log cardio** `/today/cardio` ("Sheet: log a run, ride, swim or machine session: activity, distance, time"); Today description "+ log cardio" | coder |
| `docs/specs/08-crew-dashboard.md` | Note at §8.3 P3 and §4.1.4: "amended by spec 12 §10" | advisor |

---

## 17. Build order

1. Spec approved (§0, 2026-12-22). Main session applies the `CLAUDE.md` / PLAN changes (§16.1, §16.2); advisor updates `decisions.md`, `NEXT.md`, spec 08 note (§16.3). Landing page (spec 11) merged to `staging` first, so `feature/cardio` branches from a `staging` that already has it.
2. Coder writes the migration incl. the required fixes F1–F5 (§9.10) + smoke tests (CA1–CA13). User runs it in the Supabase SQL Editor (spec 06 §16 steps), then the all-in-one smoke script. **The release window of §9.9 starts here.**
3. Types, `toKind`, catalog columns, draft / payload fields (§9.7–9.8). Pure modules + unit tests (§11.1).
4. `CardioInputs` + `/dev/ui` Cardio section.
5. Focus Flow: focus screen cardio variant, chips, suggestions, edit, vs last time, overview rows, summary tiles and rows, payload.
6. LOG CARDIO sheet + Today button + outbox path + prefetch.
7. Today card meta, auto title, workout detail sheet, calendar rows, outbox card meta.
8. Records: live PR (focus + quick sheet), NEW RECORDS lines, exercise list meta, exercise detail (records tiles, DISTANCE / TIME / PACE charts, history tags), own-activity create form.
9. Me dashboard: F · CARDIO block, B and C changes.
10. Crew: totals tile + recap, member sheet tiles / CARDIO block / days / records, `SHARED_ITEMS` + intro card version.
11. Verify Wrapped numbers on `/wrapped` (holds / sets without cardio) and `/wrapped/preview` (unchanged).
12. Advisor review → `staging` → iPhone test (§20) → release **1.3.0** to `main` (closes the §9.9 window).

---

## 18. Smoke tests (SQL, append to the all-in-one script; run as in spec 07 / 08 with test members A, B, C)

| # | As | Check | Expect |
|---|---|---|---|
| CA1 | A | `save_workout` with a Running set that has `reps` or `weight_kg` | `set_does_not_match_kind` |
| CA2 | A | Running set without `indoor`; Elliptical set with `distance_m`; Bench press set with `distance_m`; Hiking set with `indoor` | each `set_does_not_match_kind` |
| CA3 | A | Plank set 3601 s / Running 5400 s / Running 86 401 s | rejected / saved / rejected |
| CA4 | A | insert own exercise `kind 'cardio', cardio_metric 'km_pace', muscle_group 'cardio'` / same with `muscle_group 'legs'` / insert with `indoor_option` | ok / check violation / permission denied |
| CA5 | A | `workout_summaries` for a mixed workout (3 bench sets + 1 run) | `set_count = 3`, `cardio` has one element with the right `distance_m` and `duration_sec`, `muscle_groups` without `cardio`, volume unchanged |
| CA6 | A (sharing) | `crew_overview` after B logs a 30 min run | B: `week_sets` unchanged, `week_lifted_kg` unchanged, `week_cardio_sec[1] = 1800`; C (private): null; as C (not sharing): everyone but C has null `week_cardio_sec` |
| CA7 | postgres | source scan of `crew_overview`, `crew_member`, `private.member_records`, `private.assert_crew_call` | no `indoor`, no `logged_at` in output builders, no body weight (C6 extended) |
| CA8 | A | B: run 10.00 km, then 12.10 km; `crew_member('b')` records | one `distance` record 12100 (previous 10000); `member_records(B) = recent_records` as B (C9) |
| CA9 | A | own cardio activity "Skipping rope" in B's records via `crew_member` | `exercise_name` null; the record row has a `metric` key (§9.5, review 12 M4) |
| CA10 | A | `get_wrapped_stats(2026)` after a 1 h run and a 60 s plank | `totalHoldSec = 60`; `totalSets` excludes the run |
| CA11 | anon | call every dropped-and-recreated function | permission denied for each |
| CA12 | A | `save_workout` with a pre-cardio payload (no `distance_m` / `indoor` keys) for a strength workout; then the same id again | saved; second call returns the id (idempotent) |
| CA13 | A (sharing) | B: plank 60 s then 90 s; running 20 min then 30 min (no distance); `crew_member('b')` records and `recent_records` as B | two `'duration'` records: plank with `kind = 'timed'`, running with `kind = 'cardio'`; no `'reps'` record for running; no `'distance'` record without distance (§9.10 F1) |

Delete the test workouts afterwards (shared database, spec 06 §16.5).

---

## 19. Acceptance criteria

> Release note (2026-12-22): all criteria were checked in review 12 (fix round M1–M4, S1–S3, N1–N6), by the smoke test (51/51 PASS) and the iPhone checklist on staging before 1.3.0. The boxes below stay as the original checklist.

1. [ ] Migration runs cleanly after 0800 and is re-runnable for the seed; it contains the required fixes F1, F2, F4, F5 (§9.10); CA1–CA13 and the existing smoke tests (C1–C13, W1–W8, IC1–IC8) pass.
2. [ ] The picker shows a **CARDIO** filter chip with the 10 activities of Q3 (Running, Walking, Hiking, Cycling, Swimming, Rowing machine, Elliptical, Stair stepper, Jump rope, HIIT), each treated as cardio by the client (`toKind()` maps `'cardio'`, F3); own CARDIO activities can be created with KM · PACE / KM · SPEED / METRES / NONE.
2a. [ ] Running and Walking offer OUTDOOR / TREADMILL, Cycling OUTDOOR / INDOOR, Swimming POOL / OPEN WATER (default POOL); the switch defaults to the activity's last entry; totals, charts and records combine both sides (Q1).
2b. [ ] Only the time is required: SAVE / LOG is possible with time and no distance; a distance field exists only for distance activities; pace / speed appears only when a distance is set and is never typed (Q5).
3. [ ] A treadmill run can be logged from Today with LOG CARDIO in ≤ 5 interactions (new values) and 2 (same as last time); it appears as a card with "5.20 km · 28 min" and counts for the weekly goal.
4. [ ] LOG CARDIO is hidden while a draft exists; its day chips offer only days of the current week; Monday offers only TODAY.
5. [ ] LOG CARDIO works offline (outbox, NOT UPLOADED card, uploads later) after the app was loaded online.
6. [ ] In a workout a cardio exercise shows distance + time steppers (or time only), the switch where offered, the derived pace / speed, and logs with hold-to-log; the focus screen fits 375 × 667 without scrolling and the hold button does not move between a cardio and a strength exercise.
7. [ ] Time can be typed as digits filling from the right ("2830" → 28:30, "10500" → 1:05:00); distance accepts "," and ".".
8. [ ] Pace / speed formats match §4.2 for all four distance metrics; pace is never stored.
9. [ ] Sets are counted without cardio entries on Today, summary, detail sheet, dashboard, crew and Wrapped; volume and crew kg are unchanged by cardio.
10. [ ] Summary shows CARDIO MIN (mixed) or TIME / DISTANCE / PACE (cardio only) with the C8 count-up ending on exact values.
11. [ ] Auto titles: cardio-only "Running" / "Running & cycling"; mixed unchanged.
12. [ ] Records: longest distance and longest time trigger the gold chip / summary line / quick-sheet line (C6) after a baseline session; a faster pace does not; best pace is shown in the records tile from entries ≥ the minimum distance. Cardio time records read "Longest time", timed records still "Longest hold", also on Crew for own activities (F1, CA13).
13. [ ] Exercise detail for cardio: records tiles, DISTANCE / TIME / PACE (or SPEED) charts with pace inverted, gold point only on DISTANCE / TIME, history with TREADMILL / INDOOR / OPEN WATER tags.
14. [ ] Me shows F · CARDIO only with cardio in the last 12 weeks; MUSCLE GROUPS has no cardio bar.
15. [ ] Crew totals show the CARDIO tile only when someone logged cardio this or last week; the member sheet shows CARDIO tiles / block / day parts / records; distances are never summed across activities.
16. [ ] No crew output contains `indoor`, per-entry rows, `logged_at` or own activity names (CA7, CA9); reciprocity hides all cardio from and for non-sharing members (CA6).
17. [ ] The "What your crew sees" card shows once more with "Cardio: activity, distance and time"; the Profile list says the same.
18. [ ] Wrapped: `totalHoldSec` and `totalSets` exclude cardio (CA10); `/wrapped/preview` unchanged.
19. [ ] Drafts and outbox items from pre-cardio versions (1.1.0 / 1.2.0) load and save after the update.
20. [ ] Every animation follows §8 incl. reduced motion; no new animation on the derived line.
21. [ ] VoiceOver reads distance, time, pace and the switch as in §12.
22. [ ] Bundle: no chunk > 500 kB; `/today` entry +≤ 5 kB gzip for this phase (§14, amended after review 12; shipped +4.7 kB); the cardio sheet is prefetched after boot.
23. [ ] `LINKS.md`, `decisions.md`, `NEXT.md` updated; `CLAUDE.md` / PLAN text changed by the main session exactly as §16.1–16.2 (before the coder starts).
24. [ ] No GPS, geolocation, live timer / stopwatch for cardio and no import code or dependency anywhere (Q11, Q12); `navigator.geolocation` is not referenced.
25. [ ] A cardio-only workout counts for the weekly goal (Q9); all cardio values use only the metric formats of §4.2, no miles, yards or pounds anywhere (Q2).
26. [ ] Staging was tested and 1.3.0 released to `main` within days of running the migration (Q10 window); the version line in Profile shows 1.3.0.

---

## 20. iPhone test checklist (staging)

1. [ ] Today → LOG CARDIO → Running, TREADMILL, type "5,2" and "2830" → pace "5:29 /km" → SAVE → card on top of THIS WEEK, ring counts it.
2. [ ] Repeat: LOG CARDIO → SAVE (values from last time) → second card.
3. [ ] Airplane mode: LOG CARDIO → SAVE → NOT UPLOADED → airplane mode off → uploaded.
4. [ ] Swimming: POOL, "1500" m, "3210" → "2:09 /100 m"; Rowing machine "2000" m, "800" → "2:00 /500 m"; Cycling INDOOR without distance.
5. [ ] Start a workout with Cycling + Bench press: hold position identical on both, switch remembered next time, summary CARDIO MIN tile.
6. [ ] Edit and delete a cardio entry during the workout.
7. [ ] Record: log a longer run than ever → gold line in the quick sheet; in a workout → gold chip + NEW RECORDS. Running's time record reads "Longest time", a plank record still "Longest hold".
8. [ ] Typo "52" km for a 28 min run → plausibility hint; logging still possible.
9. [ ] Me: F · CARDIO block, MUSCLE GROUPS without cardio, Running detail with PACE chart (faster = higher), TREADMILL tags.
10. [ ] German keyboard: "," and "." both work in distance; time keypad shows digits only and fills from the right.
11. [ ] Crew with a second (temporary) member: CARDIO tile, member sheet CARDIO block, days line, record; switch sharing off → no cardio visible either way.
12. [ ] Intro card shows once more with the cardio line; dismiss works.
13. [ ] Reduce Motion on: C4 / C6 / C8 opacity-only; everything still readable.
14. [ ] VoiceOver: steppers, switch, derived line, time input, LOG announcement.
15. [ ] Landscape and 375 × 667 (Safari toolbar visible): no scrolling on the focus screen.
16. [ ] `/wrapped` (window open): hold time and sets unchanged by the test run.
17. [ ] Delete the test workouts and the temporary account afterwards.

---

## 21. Later steps

### 21.1 Phase 2 candidates (each needs a short spec or amendment)
- **Extras per entry** (optional, collapsed under "MORE"): incline % and speed for treadmill, level / resistance, calories (typed from the machine, owner-only), average heart rate, floors, jumps, pool length (25 / 50 m) with laps.
- **Best times** for 5K / 10K / half marathon: entries whose distance is within +2 % of the bracket; shown as records (decide gold then).
- **Weekly cardio minutes goal** (optional, e.g. 150 min, WHO) as a second ring.
- **Outdoor-only / treadmill-only filter** in charts and records (data exists).
- More activities as row-only migrations (ski erg, air bike, skating, outdoor rowing, padel …).
- Editing saved cardio entries with the general "edit saved workouts" feature.

### 21.2 How cardio can feed Wrapped later (spec 09 registry)
New stats for `get_wrapped_stats` (owner-only, same window rules): `totalCardioSec`; `cardioByActivity [{ name, sessions, distanceM, durationSec }]` (≤ 5); `totalRunKm`, `totalRideKm`, `totalSwimM`; `longestRun { distanceM, date }`; `favoriteCardio { name, sessions }`. Crew: `wrapped_crew_stats.cardioHours` rounded down to 10 h (≥ 3 sharing members, as today). Slide ideas for the 2027 edition (`docs/wrapped-guide.md`): big-number "312 KM RUN" with a distance comparison from fixtures (e.g. "Berlin → Hamburg and back"), "41 HOURS ON THE BIKE", a chart of cardio minutes per month, and a crew slide "Together: 120+ hours of cardio". Every slide needs its condition (e.g. `totalRunKm ≥ 20`) so lifters never see empty cardio slides.

### 21.3 Never (permanent non-goals)
Decided by the user on 2026-12-22 as "not in general", so these are not candidates for a later phase and must not reappear in later lists:
- **Live tracking (Q11):** GPS tracking, maps, routes, segments, and a live timer / stopwatch for cardio. (The existing rest timer between strength sets, spec 06, is unaffected.)
- **Imports (Q12):** Apple Health, Strava, Garmin, Health Connect.
- Also not planned: calorie estimates from body weight (§2.3).

---

## 22. Sources

- [S1] Strava community hub, "Recording indoor activities" (manual entry fields): https://communityhub.strava.com/insider-journal-9/recording-indoor-activities-1499
- [S2] Strava API v3 reference, Create Activity (`sport_type`, `elapsed_time` required; `distance`, `trainer`, `commute` optional): https://developers.strava.com/docs/reference/
- [S3] Strava support, Uploading manual activities: https://support.strava.com/hc/en-us/articles/216917857-Uploading-Manual-Activities
- [S4] Strava support, Best Efforts overview (GPS / power; virtual activities excluded): https://support.strava.com/hc/en-us/articles/19685360245005-Best-Efforts-Overview
- [S5] Strava support, Hide details from your activities: https://support.strava.com/hc/en-us/articles/360028654291-Hide-Details-from-your-Activities
- [S6] road.cc, "Strava's 'Weekly Snapshot' makes me feel bad" (distances of different sports added together): https://road.cc/content/tech-news/stravas-weekly-snapshot-makes-me-feel-bad-307315
- [S7] Strava support, API agreement update – how data appears on third-party apps: https://support.strava.com/hc/en-us/articles/31798729397773-API-Agreement-Update-How-Data-Appears-on-3rd-Party-Apps
- [S8] Strava developers, Getting started (Single Player Mode, athlete capacity) and rate limits: https://developers.strava.com/docs/getting-started/ · https://developers.strava.com/docs/rate-limits/
- Strava supported sport types: https://support.strava.com/hc/en-us/articles/216919407-Supported-Sport-Types-on-Strava · Stationary, indoor and treadmill activities: https://support.strava.com/hc/en-us/articles/216919417-Stationary-Indoor-and-Treadmill-Activities
- [A1] Apple support, Workout types on Apple Watch: https://support.apple.com/en-us/ht207934 (also https://support.apple.com/en-lamr/105089)
- [A2] Apple developer, `HKMetadataKeyIndoorWorkout`: https://developer.apple.com/documentation/healthkit/hkmetadatakeyindoorworkout
- [A3] Apple support, Add a workout in the Health app manually: https://support.apple.com/en-us/HT213729 · https://www.imore.com/how-manually-add-workout-data-health-app-your-iphone
- [A4] Momentum, "Do you need a mobile app to access Apple Health data?": https://www.themomentum.ai/blog/do-you-need-a-mobile-app-to-access-apple-health-data · Terra FAQ, mobile-only sources: https://docs.tryterra.co/faq/help-topics/data-api-sdk/mobile-sdk-setup-permissions-and-crashes/mobile-only-sources-need-sdk-not-web-or-rest
- [H1] Android developers, Health Connect `ExerciseSessionRecord` (exercise types incl. `RUNNING_TREADMILL`, `BIKING_STATIONARY`, `SWIMMING_POOL`, `ROWING_MACHINE`, `STAIR_CLIMBING_MACHINE`): https://developer.android.com/reference/kotlin/androidx/health/connect/client/records/ExerciseSessionRecord
- [G1] Garmin forums, manual activities and distance totals: https://forums.garmin.com/apps-software/mobile-apps-web/f/garmin-connect-mobile-ios/345639/manual-activities-not-counting-towards-distance · entering treadmill / stationary bike mileage: https://forums.garmin.com/apps-software/mobile-apps-web/f/garmin-connect-web/42227/entering-indoor-treadmill-stationary-bike-milage
- [G2] Garmin forums, indoor bike distance: https://forums.garmin.com/sports-fitness/healthandwellness/f/venu-2/273209/bike-indoor-distance
- [G3] Garmin manual, swim pace alert per 100 m and pool size: https://www8.garmin.com/manuals/webhelp/garminswim2/EN-GB/GUID-728C60F9-7346-44AE-A4E8-3AEC13A217E7.html
- [V1] Hevy, custom exercises (exercise types incl. distance & duration): https://www.hevyapp.com/features/custom-exercises/
- [V2] Hevy, exercise performance (cardio graphs and records): https://www.hevyapp.com/features/exercise-performance/
- [T1] Strong on the App Store (exercise types incl. Duration, Assisted Bodyweight): https://apps.apple.com/app/strong/id464254577
- [F1] Fitbod help, cardio recommendations / exercise customisation: https://help.fitbod.me/hc/en-us/sections/31812780318743-Exercise-Workout-Customization
- [N1] Nike help, "Can I manually add a run in the NRC app?": https://www.nike.com/help/a/add-run-nrc
- [C1] Concept2, "500m split – what does it mean?": https://www.concept2.com/blog/500m-split-what-does-it-mean · pace calculator: https://archived.concept2.com/indoor-rowers/training/calculators/pace-calculator
- [W1] WebKit bug 193946 (background execution with the screen off) and related reports: https://bugs.webkit.org/show_bug.cgi?id=193946 · https://caniuse.com/mdn-api_geolocation_watchposition
- [W2] WebKit bug 247242 (decimal keyboard locale) and Apple forum thread on iOS 26.2: https://bugs.webkit.org/show_bug.cgi?id=247242 · https://developer.apple.com/forums/thread/818268
- [W3] WHO physical activity fact sheet / guidelines 2020: https://www.who.int/news-room/fact-sheets/detail/physical-activity · https://www.who.int/europe/publications/i/item/9789240014886
- [M1] Compendium of Physical Activities (MET values, kcal = MET × kg × h): https://pacompendium.com/corrected-mets/ · https://pubmed.ncbi.nlm.nih.gov/10993420/
