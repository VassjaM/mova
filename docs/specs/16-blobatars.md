# Spec 16 – Living Blobatars

> Status: **Draft v1 – waiting for the user's answers in §0.** Nothing here is built until approved.
> Author: advisor · Date: 2026-12-22 · Branch (after approval): `feature/living-blobs` (from `staging`)
> Suggested release: **MINOR** (1.4.x → **1.5.0**, or the next MINOR if specs 14/15 ship first).
> Sources: user request 2026-12-22 ("Blobatars more in the design, one on Today, animated on all pages, react to taps, show emotions") · PLAN.md §1, §4, §10 · `docs/NEXT.md` (topic 3) · `CLAUDE.md` · specs 01 (§3.2.2 gold, §7 motion, §8.6 Avatar, §13 Q7), 02 (§12.2 `usePanelActive`), 05 (§9.8 live blob, A3, A6), 07 (G3, frequency rule D3), 08 (§0 Q1–Q12, §4.1, §4.5, CW6), 10 (§3 budgets, §5 a11y), 11 (§4.6 demo blobs, L7), 13 (V8 "Me does not animate") · code: `src/components/Avatar.tsx`, `src/features/{today/TodayPanel,me/MePanel,profile/ProfileSheet,crew/CrewRow,crew/MemberSheet,workouts/SummaryPage,auth/WelcomeView,landing/*}`, `src/app/ShellContext.tsx`, `src/lib/{motion,prefs}.ts` · library: `node_modules/blobatar` **2.7.0** (`README.md`, `src/expression.ts`, `src/motion.css`, `src/react.tsx`) · external research in §18.
>
> **Parallel specs, kept compatible on purpose:** spec 14 (summary SAVE button position) and spec 15 (desktop / large-screen layouts). This spec places the summary blob **in the header only** (independent of where SAVE sits) and fixes blob placement **for phones (compact tier) only**; medium/expanded placement and sizes belong to spec 15, which must keep the rules of §7 (budget) and §8 (pausing).

---

## 0. Questions for the user

Short and simple on purpose, so they translate well. "Rec." is my recommendation.

| # | Question | Rec. | Why | Sections |
|---|---|---|---|---|
| Q1 | **Blob on Today:** your own blob sits at the top right, next to the big word TODAY. OK? | **Yes, next to TODAY** (option A). Not inside the goal card (option B) | The goal ring is the information; the blob is the mood. Side by side they don't fight. The header gets no taller | §4.1 |
| Q2 | **Which faces?** Your blob can look: normal, **happy**, **sleepy**, **winking**, **surprised ("wow")**. It is never sad, angry, scared or sick. OK? | **Yes, only these five** | Friendly, never blaming. The blob library has more faces (sad, angry …); we leave them out on purpose | §5 |
| Q3 | **Sleepy blob:** when you haven't trained for 7 days or more, your own blob looks sleepy. One tap wakes it up for the rest of the visit. Only you see this; friends never see a sleepy blob. OK, or leave sleepy out? | **Yes, but only on your own blob** | Gentle reminder without words or guilt. Never shown to others, so nobody is shamed | §5.2 |
| Q4 | **Friends' blobs on Crew:** a friend's blob looks happy when their row already says PR, ON FIRE, BACK AT IT or "Goal met", and winks when it says NEW. Otherwise normal. These faces stay still (no movement in the list). OK? | **Yes** | The face only repeats what the row already says, so it reveals nothing new (privacy) | §5.3, §10 |
| Q5 | **Moving blobs:** your blob breathes, blinks and looks around on Today, Me, Settings, the friend sheet and the workout summary. Only **one** blob moves at a time; list blobs stay still. OK? | **Yes** | Feels alive but stays calm and saves battery. This changes two earlier rules ("avatars never show a state", "nothing moves on Me") | §4, §7 |
| Q6 | **Switch in Settings:** "Animated blobs" (on by default). Off = blobs keep their faces but never move. OK? | **Yes** | An accessibility rule (WCAG 2.2.2) asks for a way to stop motion that runs longer than 5 seconds | §9.2 |
| Q7 | **Tap on your blob:** 1st tap = small hop + happy, 2nd tap = wink, several quick taps = giggle. It never gets annoyed. OK? | **Yes** | Playful, short, never punishes | §6 |
| Q8 | **Workout summary:** a blob next to "WORKOUT DONE." cheers once; with a new record it first looks "wow", then happy. OK? | **Yes** | The reward moment is where emotion fits best. Gold stays on the record itself | §4.4 |
| Q9 | **Crew moment:** when "EVERYONE HIT THEIR GOAL" appears, every blob in the list hops once. OK? | **Yes** | Rare (once a week at most), cooperative, fun | §6 BL8 |
| Q10 | **Start page (logged out):** the demo blobs get still faces (some happy, some winking), still no movement. OK, or leave the start page as it is? | **Yes, still faces only** | Shows the character at first sight without making the page heavy (spec 11 stays calm) | §4.7 |
| Q11 | **Workout screen** (while you log sets): no blob there. OK? | **No blob there** | That screen is for focus and the hold button | §3 |
| Q12 | **Eyes follow the mouse** (computer only): later, not now? | **Later** | Phones have no mouse; it adds code for little value now | §3 |

When the user answers, the main session logs the decisions in `docs/decisions.md` (this spec does not edit it). Decisions that **change earlier rules** (to be logged explicitly):
- spec 01 §8.6 / §13 Q7: "avatars never carry state" → **avatars may show a mood that repeats visible text** (§5, §10); "`animate="always"` only at xl on a single profile header" → replaced by the living-blob budget (§7).
- spec 13 V8: "Me: nothing animates" → **except the living blob** (idle loop only; no entrance).
- spec 11 §4.6: demo blobs get **static poses** (if Q10 = yes); still no motion beyond L7.

---

## 1. Goal and scope

**Goal:** the Blobatar becomes MOVA's quiet character. Your blob lives on Today and Me, breathes and blinks, reacts when you tap it, and shows a small, honest mood that comes only from real data: happy when you trained today or hit your goal, sleepy after a long break, a cheer after a workout, "wow" on a record. Friends' blobs on Crew show a still face that only repeats what their row already says. It must stay **calm, adult and cheap**: no mouth, no speech, no guilt, no gold, one moving blob at a time, and everything stops when nobody looks.

**Key finding (makes this small):** the installed `blobatar` 2.7 already ships **eye-only expressions** (`happy`, `sleepy`, `wink`, `surprised`, … 14 in total), an **idle loop** (breathe, bob, blink, glance) and a **CSS morph** between poses. Poses move only the eyes and a tiny body offset: shape, colour and silhouette stay exactly the seed's. So **no fork, no new dependency, no mouth drawing, no DB change** (§11).

| In | Out |
|---|---|
| `Avatar` gets `expression` and a `hero` size (64 px) | A mouth, eyebrows, accessories, outfits, speech bubbles |
| New `LivingBlob` (button + idle + pause rules + tap reactions) | Blob on the Focus Flow workout screen (Q11) |
| Mood model from real data: own (Today, Me), crew (rows, member sheet), summary | Eyes following the pointer (`blobatar/gaze`, desktop only) – later (Q12) |
| Today header blob, Me header blob, Settings blob, member sheet blob, summary blob, Welcome blob | Moods from time of day, weather, steps or any data MOVA doesn't have |
| Static crew moods + one crew hop on CW6 | Sounds, haptics for blob taps (iOS has none, spec 01 §9.6) |
| Settings switch "Animated blobs" (device pref) | Notifications with the blob |
| Start page demo poses (Q10) | Wrapped blob scenes (belongs to the Wrapped 2027 spec) |
| `/dev/ui` Avatars section: all poses, reactions, slow-mo | Medium/expanded placement and sizes (spec 15) |
| | Summary SAVE placement (spec 14) |
| | Tinted poses (`mad`, `love`, `shy`, `sick`): would change the blob's colour |

**Data model changes:** none (§11). **RLS impact:** none (§10, §11).

---

## 2. Research summary (what we take, what we avoid)

Full sources in §18.

| Source | What it shows | What MOVA takes |
|---|---|---|
| **Duolingo Duo** | Duo deliberately shows sad and angry emotions and guilt-trips in notifications; Duolingo itself says shame works for retention, the internet mocks it, users report quitting after a lost streak | **The opposite.** The blob never blames: no sad/angry faces, no "you missed" states, nothing shown to friends that looks negative |
| **Mailchimp Freddie** (voice & tone guide) | "Freddie smiles, winks, and sometimes high-fives, but he does not talk." Humour only when it fits the reader's state of mind | Blob **never talks**, never reacts to errors (offline, upload failed, week closed) – those moments stay serious text |
| **Finch** (self-care pet) | Low-pressure, no leaderboard, user-set goals; attachment carries motivation | Mood follows **your own goal**, never others'. No ranking faces |
| **Tamagotchi effect / virtual pets for activity** (BitPet 2026, UGA Virtual Fitness Buddy) | Attachment to a pet can motivate activity; the original Tamagotchi needed a pause feature because constant care was a burden | The blob has **no needs**, can't get hungry, sick or die. A break = a sleepy face that one tap wakes |
| **Headspace** | Characters drew "childish and cartoony" feedback; the brand carried emotion through colour, shape and restraint | Stay inside MOVA's look: no new colours, tiny motion amplitudes, few faces, no props |
| **Cuteness / Kindchenschema research** | Big eyes and round shapes trigger warmth and trust, but cuteness can feel childish when overused | The blob is already round with big eyes. We add **expression, not more cuteness**: no blush, no hearts, no bouncing loops |
| **Aarron Walter, Designing for Emotion** | Delight sits on top of function, reliability and usability; start with a single moment | Blob is decoration on top: it never blocks, never replaces information, and its big moments are rare (after a save, a record, the crew moment) |
| **Emil Kowalski / spec 01 frequency rule** | Things seen many times a day must not animate loudly | **No entrance animation** on Today/Me; only the very subtle library idle, and reactions on demand |
| **Apple HIG Motion** | Avoid gratuitous motion; frequent motion brief and subtle; respect Reduce Motion | Reduce Motion = blob is still, faces stay (they are the message) |
| **WCAG 2.2.2 Pause, Stop, Hide** | Auto-starting motion that lasts > 5 s next to other content needs a way to pause/stop, also when decorative | Settings switch "Animated blobs" (§9.2) |
| **Rive / Lottie** | Rive's web runtime is ~261 KB brotli (WASM); Lottie needs its player plus JSON files | Rejected. `blobatar` CSS motion costs ~0.5 KB extra |
| **WebKit SVG** | SVG animation in WebKit has a history of extra repaints and style work (e.g. repaints with `viewBox` in the layer-based SVG engine, fixed 2023; style recalcs for hidden animated SVG, fixed 2025). Which fixes are in the iOS Safari our users run is unknown | **Measure, don't assume:** keep living blobs **few and small**, put our own hops on the **HTML wrapper** (composited), pause everything off-screen (§8), check CPU on the iPhone (§15) |
| **MDN Page Visibility** | Browsers stop rAF and throttle timers in hidden tabs; CSS animation behaviour isn't specified there | We pause explicitly on `visibilitychange` instead of trusting the browser (§8) |

**Character rules (binding):**
1. **Real data only.** Every mood comes from data already on the same screen as text (§10.1). No random moods, no fake "the blob misses you".
2. **Never negative.** No sad, angry, scared, sick, ashamed. Sleepy is the only "low" face, and only on your own blob.
3. **Never talks, never blocks.** No speech bubbles, no text from the blob, no tap needed for anything.
4. **Never gold.** Gold stays for records and goals (spec 01 §3.2.2). The blob never turns gold, never sprays gold.
5. **Same blob always.** Poses move eyes and a tiny body offset only. Shape and colour are the seed's, always.
6. **Quiet by default.** One moving blob at a time, small amplitudes, still when nobody looks.

---

## 3. Where blobs appear (overview)

| Place | Who | Size | Living (moves)? | Mood source | Tap |
|---|---|---|---|---|---|
| **Today** header (new) | you | `hero` 64 px | yes | own mood (§5.2) | reactions (§6) |
| **Me** header (exists, xl) | you | `xl` 96 px | yes (new) | own mood | reactions |
| **Settings** sheet header (exists, xl, already animated) | you | `xl` | yes | always `idle` | reactions |
| **Crew** rows (exist, m) | everyone | `m` 40 px | **no** (static pose) | crew mood (§5.3) | none (row opens the sheet) |
| Crew "taking a break" rows / private line / names-only view | others | `s` / `xs` | no | always `idle` | none |
| **Member sheet** header (exists, l) | that member | `l` 56 px | yes (new) | crew mood | reactions |
| **Summary** header (new) | you | `l` 56 px | yes | summary mood (§5.4) | reactions |
| **Welcome** (sign-up end, exists, xl animated) | you | `xl` | yes | `happy` after A6 | none (one-time screen) |
| Sign-up live blob (exists) | you | `xl` | yes (unchanged) | `idle` | none |
| **Start page** demo blobs (exist) | made-up seeds | xs–m | no | fixed poses (Q10) | none |
| Invites sheet (xs), Wrapped intro (l) | – | – | no change | `idle` | none |
| **Workout screen, start sheet, other sheets** | – | – | **no blob** | – | – |

"Living" = inline SVG with `animate="always"` (the library's idle loop + morph). "Static" = the library's `<img>` mode, which can still wear a pose (baked into the image).

---

## 4. Screens and sketches

All sketches are compact tier (phones, 375–430 px).

### 4.1 Today (Q1)

**Option A – header (recommended):**
```
 WEEK 51                         ╭────╮
 TODAY                           │ ◕◕ │  ← your blob, hero 64 px, right-aligned,
                                 ╰────╯     vertically centred on the 2-line header
 ┌────────────────────────────────────────┐
 │  ◔ 2/3   THIS WEEK                     │   goal card unchanged (G1–G7)
 │          1 more to go                  │
 └────────────────────────────────────────┘
 [        START WORKOUT        ]
 [         LOG CARDIO          ]
```
**Option B – inside the goal card** (not recommended): the blob would sit next to the ring and compete with the one number that matters; the card's pressable area (opens the goal sheet) would also swallow taps on the blob.

Layout rules (A):
- `<header>` becomes a flex row: the existing text stack left (`min-w-0`), the blob button right (`shrink-0`). The blob's 64 px fits inside the current header height (label 16 px + gap + trimmed `display-title` cap height ≈ 61–64 px), so **nothing below moves** (acceptance §15).
- No chalk "me" ring (alone in the header it is obviously you; the ring means "you" only in lists).
- Not shown when the profile has no username (plain circle edge case of spec 01 §8.6 → render nothing here).

### 4.2 Me

The existing `Avatar xl` in the header becomes `LivingBlob size="xl"` with the own mood. Position, gear button and everything else stay (spec 13 §4.3). Me still has **no entrance animation**; the blob only idles and reacts.

### 4.3 Crew

```
┌──────────────────────────────────────────────────┐
│ (◠◠)  Bea                       [PR]    ◔  3/3   │  ← still happy face (repeats the PR tag)
│       Trained today · Goal met                   │
├──────────────────────────────────────────────────┤
│ (▮▮)  Alex                              ◔  1/4   │  ← normal
├──────────────────────────────────────────────────┤
│ (▮▬)  Dana                      [NEW]   –        │  ← wink (repeats NEW)
└──────────────────────────────────────────────────┘
 [ SHOW 2 TAKING A BREAK ]   ← these blobs: always normal
 Also in the crew: (▮▮) Ana   ← always normal
```
- Row avatars stay static `<img>` (spec 08 rendering rule: "Avatars in Blobatar's static `<img>` mode"); only the pose changes.
- Member sheet: the `Avatar l` in its header becomes `LivingBlob size="l"` with the same crew mood; it moves only while the sheet is open and on screen.

### 4.4 Summary (Q8) – compatible with spec 14

```
 ← KEEP GOING
 WORKOUT DONE.                    ╭───╮
 Tue 22 Dec · Week 52             │◠◠ │  ← your blob, l 56 px, top right of the header
                                  ╰───╯
 12 450 KG      18 SETS  …            stat tiles (F18) unchanged
 NEW RECORDS …                        (R2, gold) unchanged
 …                                    SAVE: wherever spec 14 puts it
```
- The blob belongs to the `<header>` block only. Spec 14 may move SAVE and reorder what is below the header; this spec does not depend on it.
- Week closed (`WEEK CLOSED.`), "too late", or 0 sets: blob shows `idle` and does **not** cheer (no reward moment, same rule as `rewardMotion`).

### 4.5 Settings sheet

The existing animated `Avatar xl` becomes `LivingBlob size="xl"` with `idle` (no data mood in a settings context) and tap reactions. New switch, see §9.2.

### 4.6 Welcome (sign-up end)

The existing animated `Avatar xl` keeps its A6 entrance (spec 05); after A6 lands it changes from `idle` to `happy` (library morph). Not tappable (one-time screen, nothing to teach).

### 4.7 Start page (Q10)

Demo blobs keep everything from spec 11 (static `<img>`, hyphen seeds, L7 pop once). New: each gets a **fixed pose** by index from a constant next to `DEMO_SEEDS` (e.g. hero cluster `[idle, happy, wink, idle, happy]`; crowd: every 3rd `happy`, every 5th `wink`, rest `idle`; closing row `idle`). No living blobs, no reactions. If Q10 = no, nothing changes on the start page.

### 4.8 What the poses look like (eyes only, body unchanged)

```
 idle        happy        sleepy       wink         surprised ("wow")
 ╭─────╮     ╭─────╮      ╭─────╮      ╭─────╮      ╭─────╮
 │ ▮ ▮ │     │ ⌒ ⌒ │      │     │      │ ▮ ▬ │      │ █ █ │
 │     │     │     │      │ ▬ ▬ │      │     │      │     │
 ╰─────╯     ╰─────╯      ╰─────╯      ╰─────╯      ╰─────╯
 seed's      flat arcs    level bars   one eye      eyes grow,
 own eyes    riding high  sitting low  closed       lifted
             body lifts   body sinks
```
(Library descriptions: `happy` "wide flat arcs riding high", `sleepy` "level lids low over a sunk body", `wink` "one eye shut", `surprised` "the only pose that grows the eyes". All untinted, so the blob's colour never changes.)

---

## 5. Mood model

### 5.1 Poses we use

| MOVA mood | Library value (`blobatar/expression`) | Used for |
|---|---|---|
| `idle` | `idle` | default, every unclear case |
| `happy` | `happy` | goal met, trained today, positive crew tags, cheers, tap reaction |
| `sleepy` | `sleepy` | own blob only, after a long break (Q3) |
| `wink` | `wink` | crew NEW tag, 2nd tap |
| `wow` | `surprised` | tap press, record on the summary |

**Never imported:** `sad`, `mad`, `scared`, `sick`, `shy`, `love`, `smug`, `unsure`, `thinking` (negative, tinted, or misleading: `thinking` is a loading look). Importing only these five keeps the bundle cost at ~0.5 KB (library: ~340 B for the first pose + ~35 B per further untinted pose).

### 5.2 Own mood (Today, Me) – `ownMood()`

Inputs (all already on the device, all already shown as text on Today):

| Input | Source | Note |
|---|---|---|
| `count` | **the same number as the Today ring**: saved + queued + just-uploaded workouts of this week (TodayPanel `weekCount` logic) | Extract into one shared hook `useWeekCount(userId)` used by Today, Me and the mood, so they can never disagree |
| `goal` | `useWeeklyGoal(userId).goalOf(thisWeek)` | `null` = no goal |
| `lastDate` | newest `workout_date` of `useRecentWorkouts` rows + pending outbox items | `null` = never trained |
| `today` | `useToday()` | device-local date, already used everywhere |
| `ready` | the recent list has loaded (fresh or cached) | not ready → `idle`, never guess |
| `awake` | session memory: you tapped a sleepy blob this app session | resets on reload |

Rule (first match wins):

| # | Condition | Mood | Text that already says it |
|---|---|---|---|
| 1 | not `ready` | `idle` | – |
| 2 | `goal !== null && count >= goal` | `happy` | ring caption / gold ring / GOAL REACHED |
| 3 | a workout dated `today` exists (saved or queued) | `happy` | first recent card "Today …" |
| 4 | `count === 0 && lastDate !== null && lastDate <= today − 7 days && !awake` | `sleepy` | recent list shows the last date; ring "0/3" or "No workouts yet this week" |
| 5 | otherwise (incl. never trained, a running draft, Monday after a good week) | `idle` | – |

- `RESTING_DAYS_OWN = 7` lives in `mood.ts` with a comment (not a motion token; it is a data rule).
- Never trained (new member) is **not** sleepy: nothing to rest from.
- An open draft does not change the mood (the RESUME button already says it; a "busy" face would read as loading).
- Errors never change the mood (offline, upload rejected, week closed): rule 2 of §2.

### 5.3 Crew mood (rows, member sheet, your own row on Crew) – `crewMood()`

A **pure function of what the same row shows as text**:

| # | Condition | Mood |
|---|---|---|
| 1 | viewer is in the names-only view (§4.5 of spec 08), or the row is private, in TAKING A BREAK, or `showCounts` is false (cache of an older week) | `idle` |
| 2 | the row's tag is **NEW** | `wink` |
| 3 | the row's tag is **PR**, **BACK AT IT** or **ON FIRE**, or the sub-line shows "Goal met" | `happy` |
| 4 | otherwise | `idle` |

- Input is the already-computed `tag` and `subline(row).goalMet` (`crew.ts`), never raw arrays. If a field is not displayed, it cannot change the face.
- **No sleepy on Crew, ever** (also not for your own row): a sleepy friend would read as "inactive", which spec 08 forbids.
- The member sheet uses the same function with the same row (the sheet shows the tag and "Goal met").

### 5.4 Summary mood

| Situation | Mood and motion |
|---|---|
| `closed` (week closed / too late) or `sets === 0` | `idle`, no cheer |
| normal, no records | cheer BL7 → `happy` (held) |
| normal, with `recordRows.length > 0` | cheer BL7 → `happy`; when NEW RECORDS starts (R2), `wow` for `wowHold`, then `happy` (held) |
| outcome `saved` / `pending` / `rejected` | mood unchanged (never reacts to errors; SAVED already has its own morph) |

### 5.5 Other places

Settings: `idle`. Welcome: `happy` after A6. Start page: fixed poses (§4.7). Sign-up live blob, Invites, Wrapped intro: `idle`.

---

## 6. Animations

Rules: tokens only (`duration`, `ease`, new `sequence.blob`); GSAP inside `useGSAP` with a scope ref; **our** motion runs on the **HTML wrapper** of the blob (`transform` / `opacity`, composited), never on SVG internals; the library animates the SVG internals with its own CSS. Every row has a reduced fallback.

### 6.0 Library-owned timings (documented exception)

The idle loop and the pose morph are the library's CSS (`blobatar/motion.css`): breathe 2.8 s (±2.2 % / ±1.8 %), bob 3.4 s (1.1 viewBox units), blink every ~3.5–6.5 s (seeded), glance ~5.6 s (seeded); pose morph **in 300 ms** `cubic-bezier(0.45, 0.05, 0.5, 1)`, **out 400 ms** `ease-in-out`. These are tuned for the creature and seeded per name so a crowd never moves in sync. **They are accepted as third-party constants** (like a font's metrics) and are not copied into `motion.ts`; the reviewer checks that **no other** raw duration/curve appears in MOVA code. Under reduced motion the library itself removes the loop and the morph (poses snap).

### 6.1 New tokens (`src/lib/motion.ts`, `sequence.blob`)

```ts
blob: {
  pressSquash: [1.06, 0.92], // BL3: scaleX, scaleY on press (squash onto the floor)
  hopY: -6, // BL4: hop height in px
  hopStretch: [0.97, 1.04], // BL4: scaleX, scaleY at the top of the hop
  cheerHopY: -8, // BL7: a cheer hops a bit higher than a tap
  crewHopY: -4, // BL8: crew row blobs hop small (40 px avatars)
  wiggle: [0, 4, -4, 3, 0], // BL5: rotate keyframes in degrees
  reactHold: 1.2, // BL4/BL5/BL7: a reaction pose stays this long (s), then back to the mood
  wowHold: 0.6, // §5.4: "wow" before happy on a record (s)
  rapidTaps: 3, // BL5: this many taps ...
  rapidWindow: 1.5, // ... within this window (s) = giggle
  cycleReset: 4, // BL4: after this long without a tap the reaction cycle starts over (s)
  cancelMove: 10, // BL3: pointer travel in px that cancels a tap (same as hold-to-log)
},
```

### 6.2 Table

| ID | Moment | Trigger | Properties | Duration | Ease | Reduced motion / Animated blobs off |
|---|---|---|---|---|---|---|
| BL1 | Idle | living blob is **running** (§8) | library: breathe, bob, blink, glance (SVG internals) | library (§6.0) | library | none: still pose (library rule + our `.blob-still`) |
| BL2 | Mood change | mood input changes while mounted (e.g. a save makes the goal met, a delete un-meets it, midnight rollover) | library pose morph only; **no hop** (data changes are not celebrations) | library 300 / 400 ms | library | pose snaps |
| BL3 | Tap press | `pointerdown` (primary pointer) on the blob button | wrapper `scale(1.06, 0.92)`, `transform-origin: 50% 100%`; pose → `wow` | `press` 100 ms | `snappy` | no transform; pose → `wow` instantly |
| BL3c | Tap cancel | pointer moved > `cancelMove`, `pointercancel`, or the pager started a swipe | wrapper → `scale(1)`; pose → current mood | `fast` 160 ms | `snappy` | pose snaps back |
| BL4 | Tap release (hop) | `click` (pointer or Enter/Space) | timeline: wrapper `y: hopY`, `scale(hopStretch)` in `fast` `snappy` → `y: 0`, `scale(1)` in `slow` `bouncy`. Pose by cycle: 1st tap `happy`, 2nd `wink`, 3rd+ `happy`; held `reactHold`, then back to the mood | ≈ 560 ms motion + 1.2 s hold | `snappy` → `bouncy` | no transform; pose swaps, same hold |
| BL5 | Giggle | `rapidTaps` clicks within `rapidWindow` | wrapper `rotate` through `wiggle` keyframes (`transform-origin: 50% 100%`); pose `happy`, hold restarts | `base` 240 ms total | `soft` | pose only |
| BL6 | Wake up | tap on a `sleepy` own blob | BL3 → BL4 with `happy`; sets `awake` for the session, so the mood after the hold is `idle` (not sleepy again) | as BL3/BL4 | as BL3/BL4 | pose only; `awake` still set |
| BL7 | Cheer | **Today:** the one-shot save event (spec 07 `saveEvent`) is consumed while Today is visible — starts with G3 if G3 plays, else when the saved card's F20 entrance starts. **Summary:** with the headline words (F18) + `sequence.focus.headlineDelay` | wrapper `y: cheerHopY` in `fast` `snappy` → `y: 0` in `slow` `bouncy`; pose `happy` (summary: + `wow` beat on records, §5.4) | ≈ 560 ms | `snappy` → `bouncy` | pose only |
| BL8 | Crew hop | CW6 "EVERYONE HIT THEIR GOAL" plays (once per week per device, spec 08) | each **visible** row blob's wrapper `y: crewHopY` `fast` `snappy` → `0` `slow` `bouncy`, delays `sequence.crew.rowDelays`, starting with the CW6 letters. Static images, pose unchanged | ≈ 0.7 s for 6 rows | as above | none (the gold line carries it) |
| BL9 | Welcome happy | A6 entrance has landed | pose `idle` → `happy` (library morph) | library | library | snaps |

**Interruptions:**
- A new tap during a hop retargets from the current values (GSAP `overwrite: 'auto'`); nothing queues. Taps during a hold only restart the hold and play BL3/BL4 again (no stacking, no escalation, never an annoyed face).
- A mood change (BL2) during a reaction hold is applied **after** the hold ends.
- Pausing (§8) during a hop: the GSAP tween finishes normally (it is ≤ 0.6 s); only the library loop pauses.
- Unmount kills all tweens and delayed calls (`useGSAP` cleanup).

**Frequency rule check:** Today and Me are visited many times a day → **no entrance** on mount; BL1 is library-subtle (≈ 1–2 px at 64 px); BL3–BL6 only happen when you tap; BL7 at most once per save; BL8 at most once per week.

---

## 7. Performance budget

| Budget | Limit | How it is met |
|---|---|---|
| **New dependencies** | none | `blobatar` / `@blobatar/react` are already installed (2.7); no Rive, no Lottie, no `blobatar/gaze` |
| **Entry chunk** | **≤ +3 KB gzip** | 5 untinted poses ≈ 0.5 KB + `mood.ts`, `LivingBlob`, `blobMotion.ts` ≈ 2 KB. Measured in the PR (`vite build` table before/after, spec 10 §3.1) |
| **Running living blobs** | **≤ 1 at any moment** | §8: only the committed tab's blob runs; a blob under an open sheet pauses; the summary is its own route |
| **Mounted inline-SVG blobs** | **≤ 4** (Today, Me, Settings sheet or member sheet, summary) | everything else is a static `<img>` (Crew rows, lists, start page) |
| **DOM per living blob** | ≈ 12 nodes | library inline-SVG mode |
| **Main thread** | idle Today for 10 s on iPhone: no long tasks; average CPU in Safari's Timeline ≤ 5 %; ≈ 0 % with Animated blobs off or on Crew | library loops are CSS (style recalc of a few registered properties per frame for one small SVG) |
| **Layout** | zero layout work from blobs | fixed sizes; our motion = wrapper `transform` only |
| **Crew list** | no extra cost per row except a different image | static `<img>` with a baked pose; the data URI is memoised per (username, mood) |
| **Pager swipe** | stays 60 fps | the outgoing panel's blob keeps idling until commit; nothing new starts mid-swipe |

---

## 8. When a living blob runs (pause rules)

`LivingBlob` is **running** only if **all** of these hold; otherwise it is **paused**:

| Condition | Source |
|---|---|
| Animated blobs is on | `usePrefs().livingBlobs` (§9.2) |
| Reduced motion is off | `useReducedMotion()` (reactive) |
| Its panel is the committed tab (panel blobs only) | `usePanelActive(tab)` (spec 02 §12.2) |
| No sheet covers it (panel blobs only) | `useShell().sheetOpen` |
| It is in the viewport | one `IntersectionObserver` per living blob (threshold 0) |
| The page is visible | `document.visibilityState === 'visible'` (`visibilitychange`, one shared listener) |

- **Paused** = class `blob-paused` on the wrapper: `.blob-paused .mo-root, .blob-paused .mo-root * { animation-play-state: paused }`. The pose stays; nothing is re-rendered (a remount would reset the seeded idle phase).
- **Still** (Animated blobs off **or** reduced motion) = class `blob-still`, the same declarations as the library's own reduced-motion block (`animation: none; transition: none` on the library layers). Poses then **snap** and the blob is fully still. One code path for both, no remount when the setting changes.
- Under `blob-paused`/`blob-still` the button still reacts to taps with **pose changes only** (BL3–BL6 reduced variants) when still; when paused it is not visible anyway.
- Desktop hover lift from the library (`translateY(-1.5px) scale(1.04)` on fine pointers) stays; it is the library's and only applies with a mouse.

---

## 9. Gestures, buttons and settings

### 9.1 The blob button

| Aspect | Rule |
|---|---|
| Element | `LivingBlob` renders a real `<button type="button">` (round, `--radius-full`) around the SVG, only where a tap reaction exists (§3). Elsewhere the blob is not interactive |
| Label | `aria-label="Your blob"` (own) / `"{Name}'s blob"` (member sheet); `aria-describedby` → visually hidden "Tap for a little reaction." The SVG itself is `aria-hidden` (library default without `title`) |
| Keyboard | Enter / Space = the same as a tap (BL4 cycle). Focus ring: spec 01 (2 px `--focus`, offset 3 px, round) |
| Touch target | ≥ 56 px everywhere (hero 64, l 56, xl 96) |
| No gesture-only behaviour | It is a tap (with a keyboard equivalent), nothing else: no long-press, no drag, no swipe on the blob |
| Swipes | The blob never blocks the pager: no `touch-action` change; a horizontal swipe that starts on it cancels the tap (BL3c) and the pager swipes as usual |
| iOS | `-webkit-touch-callout: none`, `user-select: none` (no callout or selection on the SVG) |
| Screen readers | Reactions are **not** announced (no live region): they carry no information |
| Under a sheet | Panel content is inert while a sheet is open (existing shell behaviour), so the blob can't be tapped there |

### 9.2 Settings switch (Q6)

- Settings sheet, new group **DISPLAY** (after WORKOUT): `Switch` "Animated blobs", hint `body-s` `--text-low`: "Your blob breathes, blinks and reacts. Off: blobs keep their faces but stay still."
- Device pref `livingBlobs` in `mova.prefs` (spec 06 §4.8 rules: never synced, not per user, kept on logout). **Default on.** A missing key reads as on.
- This is the WCAG 2.2.2 pause mechanism. iOS Reduce Motion stops the motion as well, independently.

---

## 10. Privacy and RLS

### 10.1 "Never the only carrier" and "never more than the text"

| Mood shown | Already said in text on the same screen |
|---|---|
| Today/Me `happy` (goal) | ring caption, gold ring, GOAL REACHED |
| Today/Me `happy` (trained today) | recent card dated "Today" |
| Today/Me `sleepy` | recent list's last date + "0/3" / "No workouts yet this week" |
| Crew/member `happy` | tag PR / BACK AT IT / ON FIRE or "Goal met" |
| Crew/member `wink` | tag NEW |
| Summary `happy` / `wow` | WORKOUT DONE. / NEW RECORDS |

So the face never carries information a screen-reader user or a colour-blind user would miss, and on Crew it can **never reveal more** than the row: crew mood is computed from the displayed `tag` and `goalMet` only (§5.3), and those come from `crew_overview` / `crew_member`, which already apply `show_on_dashboard` and reciprocity on the server (spec 08 Q12). A non-sharing viewer receives names only, so every blob they see is `idle` by construction.

### 10.2 RLS

**No change.** No new table, column, policy, RPC or RPC field. Nothing about moods is stored or sent. The own mood is computed on the device from data the owner already reads (own workouts, own goal, outbox).

---

## 11. Data model

**None.** No migration.

Client-only additions:
- `Prefs.livingBlobs: boolean` in `mova.prefs` (default `true`).
- In-memory: `awake` (session), the reaction cycle counter (per blob instance), and a tiny one-shot cue for BL7 on Today (the existing `saveEvent` is the source of truth; the blob reads it like `GoalCard` does and never clears it — `GoalCard` keeps ownership of `clearWorkoutSaved()`).

---

## 12. How the blob gets its faces (technical)

- **Generation stays the library's:** `name = username` (normalised by the library), same seed → same body, hue, eye shape. Poses are data on top (eye scale, tilt, offset, a body offset of ≈ 1–2 viewBox units). The library guarantees eye contrast ≥ 4.5:1 against the body for all untinted poses.
- **Static path** (`<img>`): `blobatar(name, { expression })` bakes the pose into the image. Used for Crew rows, lists, the start page.
- **Living path** (inline SVG, `animate="always"`): the pose is written as registered CSS custom properties on the `<svg>`; changing the `expression` prop morphs via CSS transitions. The React adapter keeps the inner markup stable, so a pose change never remounts the SVG or resets the idle phase. Rough structure:
  ```
  <svg viewBox="0 0 100 100" style="--mo-esx:…; --mo-esy:…">   ← pose vars
    <g class="mo-root mo-always [mo-expr]">                      ← morph timing
      <g class="mo-breathe"><g class="mo-bob">                   ← idle loops
        <g>body shapes</g>                                       ← seed's silhouette + colour
        <g class="mo-eyes"> <g class="mo-eye">…</g> <g class="mo-eye">…</g> </g>
  ```
- **Our wrapper:** `<button><span data-blob-body>{svg}</span></button>`; BL3–BL8 tween `data-blob-body` (HTML, composited). The button keeps a fixed size, so hops never shift layout.
- **Not chosen:** drawing our own mouth/brows over the SVG (would depend on internal layout of 10 silhouettes, break on a library major, and push the character towards "cartoon"); Rive/Lottie (size, and a second visual language); `thinking` pose (reads as loading).
- **Library version:** stays pinned to major 2 (spec 05: a major changes every avatar).

---

## 13. Edge cases

| Case | Behaviour |
|---|---|
| No username / empty seed | `Avatar`'s plain `--surface-3` circle; no button, no mood (Today: nothing rendered in the header) |
| Recent list still loading / error with no cache | own mood `idle` |
| Stale cache (offline) | mood from the cached data, exactly like the ring (they never disagree, shared `useWeekCount`) |
| Week rollover at Sunday midnight while open | `useToday` changes → mood recomputes → BL2 morph (or snap) |
| Workout deleted → goal no longer met | BL2 back to `idle`/`sleepy`; never a "sad" reaction |
| Goal changed in the goal sheet | recompute; BL2 when the sheet closes and the blob runs again |
| Tapped a sleepy blob, then reload | `awake` is gone; sleepy returns (honest data) |
| Rapid tapping (10+ taps) | giggle at most once per `rapidWindow`; otherwise BL3/BL4 retarget; never escalates |
| Tap starts a horizontal swipe | BL3c cancel, pager swipes |
| Settings sheet open over Me | Me's blob paused; the sheet's blob runs (still ≤ 1 running) |
| Member sheet opened from Crew | Crew rows are static anyway; the sheet's blob runs |
| Summary → SAVE → Today | summary unmounts; Today's blob may cheer (BL7) via the save event; the save event is still cleared only by `GoalCard` |
| Save while Today is not visible (e.g. Wrapped open) | BL7 is skipped, not delayed (spec 10 skip rule); mood is already correct |
| CW6 while some rows are off-screen | only visible row blobs hop |
| Reduced Motion switched mid-session | `useReducedMotion` + library CSS: loops stop at once, poses stay |
| Animated blobs switched off mid-hop | the running hop finishes (≤ 0.6 s); loops stop |
| Tab in background | paused (visibility); nothing runs |
| VoiceOver double-tap on the blob | plays the reaction; nothing announced |
| `prefers-contrast: more` / forced colours | no blob change (spec 01 §3.5 rules apply to the surrounding UI) |
| Very narrow (320 px) Today header | title text column shrinks (`min-w-0`); "TODAY" still fits next to a 64 px blob (≈ 150 px for the word at 64 px Bebas) |
| Desktop tiers | placement and size by spec 15; the budget (§7) and pause rules (§8) apply unchanged |

---

## 14. Files (plan for the coder)

| File | Change |
|---|---|
| `src/components/Avatar.tsx` | New prop `expression?: Mood` (static and live); new size `hero` (64 px); `animated` stays for the existing xl uses until they move to `LivingBlob` |
| `src/components/LivingBlob.tsx` | **New:** button wrapper, running/paused/still logic (§8), tap reactions (§6), `IntersectionObserver`, label/description (§9.1) |
| `src/features/blob/mood.ts` | **New:** `Mood` type, mood → expression map (5 imports from `blobatar/expression`), pure `ownMood()`, `crewMood()`, `summaryMood()`, `RESTING_DAYS_OWN` |
| `src/features/blob/useOwnMood.ts` | **New:** gathers §5.2 inputs; `awake` session flag |
| `src/features/workouts/useWeekCount.ts` | **New:** the Today ring count extracted from `TodayPanel` (same rule, spec 08 S1), used by Today, Me and `useOwnMood` |
| `src/animations/blobMotion.ts` | **New:** GSAP builders BL3–BL8 (normal + reduced) |
| `src/lib/motion.ts` | `sequence.blob` (§6.1) |
| `src/styles/blob.css` (or `index.css`) | `.blob-paused`, `.blob-still` rules + a comment on the library-timing exception (§6.0) |
| `src/lib/prefs.ts` | `livingBlobs` (default true) |
| `src/features/today/TodayPanel.tsx` | Header row with `LivingBlob size="hero"`; uses `useWeekCount`; BL7 hookup |
| `src/features/me/MePanel.tsx` | `LivingBlob size="xl"` with own mood |
| `src/features/profile/ProfileSheet.tsx` | `LivingBlob size="xl"` (`idle`); DISPLAY group with the switch |
| `src/features/crew/CrewRow.tsx`, `CrewBreakGroup.tsx`, `CrewNamesOnly.tsx`, `PrivateLine.tsx` | Rows: static `expression={crewMood(...)}`; others explicitly `idle`; BL8 target attribute on row avatars |
| `src/features/crew/CrewTotals.tsx` / `CrewPanel.tsx` | BL8 trigger next to CW6 |
| `src/features/crew/MemberSheet.tsx` | `LivingBlob size="l"` with crew mood |
| `src/features/workouts/SummaryPage.tsx` | Header row with `LivingBlob size="l"`, `summaryMood`, BL7 (header only; spec 14 owns the rest) |
| `src/features/auth/WelcomeView.tsx` | BL9 |
| `src/features/landing/demoBlobs.ts`, `DemoBlob.tsx` | Fixed poses (if Q10 = yes) |
| `src/features/dev-ui/ComponentSections.tsx` | Avatars section: all 5 poses × sizes (static + living), a reaction playground, mood-rule table with fake inputs, a slow-mo toggle (library `.mo-slow` class + GSAP timescale) |

No `supabase/` files. No new route → `LINKS.md` unchanged.

---

## 15. Acceptance criteria

**Character and data**
1. [ ] Only `idle`, `happy`, `sleepy`, `wink`, `surprised` are imported from `blobatar/expression` (grep). No tinted pose anywhere.
2. [ ] Own mood follows §5.2 exactly (checked in `/dev/ui` with fake inputs and on device): goal met → happy; trained today → happy; 7+ days and 0 this week → sleepy; never trained → idle; loading → idle.
3. [ ] Today ring count and own mood always use the same `useWeekCount` (no second implementation).
4. [ ] Crew mood is computed only from the displayed tag and "Goal met" (code review). Names-only view, private line, taking-a-break rows and old-week caches show `idle`. No sleepy face on Crew, also not for your own row.
5. [ ] Summary: closed week / 0 sets → idle, no cheer; records → wow then happy.
6. [ ] The blob's shape and colour are identical in every pose (compare 8 seeds in `/dev/ui`).
7. [ ] No gold on or around any blob.

**Motion**
8. [ ] BL1–BL9 match §6 (slow-mo review in `/dev/ui`); our motion touches only the wrapper's `transform`; no raw durations/curves outside `motion.ts`/`tokens.css` except the library's own CSS (§6.0).
9. [ ] No entrance animation on Today or Me; BL7 at most once per save, BL8 at most once per week per device.
10. [ ] Rapid taps never queue or escalate; a tap that turns into a horizontal swipe cancels and the pager swipes.
11. [ ] Reduced Motion on: no blob moves (no idle, no hop, no wiggle); poses still change instantly.
12. [ ] Animated blobs off: same as 11; switching it takes effect at once without reload.

**Performance**
13. [ ] Entry chunk ≤ +3 KB gzip (table in the PR). No new dependency.
14. [ ] At most one living blob runs at any time (verified with a debug counter in `/dev/ui` or Safari's Animations panel): Today ↔ Me swipe, Settings over Me, member sheet over Crew.
15. [ ] Idle Today 10 s on the iPhone: no long tasks, average CPU ≤ 5 % in Safari's Timeline; with Animated blobs off ≈ 0 %. Blob scrolled out of view → paused. App in background → paused.
16. [ ] Pager swipes and Crew scrolling stay smooth (no visible frame drops) with blobs on.
17. [ ] Today header height at 375 px is unchanged by the blob (screenshot before/after).

**Accessibility**
18. [ ] VoiceOver: Today reads "Your blob, button, Tap for a little reaction." once; the SVG is silent; reactions are not announced; Crew row labels unchanged.
19. [ ] Keyboard: Tab reaches the blob button, Enter/Space plays the reaction, focus ring visible only for keyboard focus.
20. [ ] Every mood has its text twin on the same screen (§10.1 table checked screen by screen).

**Compatibility**
21. [ ] The summary blob lives only in the header; SAVE placement is untouched by this spec (spec 14).
22. [ ] Nothing in medium/expanded layouts is decided here beyond §7/§8 (spec 15).

---

## 16. iPhone checklist (staging)

- [ ] T1 Today: your blob sits next to TODAY, breathes and blinks softly; the header is not taller than before.
- [ ] T2 Tap it: a small hop and a happy face; tap again: wink; tap fast three times: a little wiggle. It always calms down by itself.
- [ ] T3 Start a swipe on the blob: no hop, the page swipes to Crew.
- [ ] T4 Save a workout: back on Today the blob hops once with a happy face (with the gold ring burst if the goal was reached).
- [ ] T5 Me: the big blob has the same face as on Today and moves; Today's blob is still while you are on Me.
- [ ] T6 Settings: the blob moves there; Me's blob behind the sheet is still. Turn "Animated blobs" off: all blobs stop but keep their faces.
- [ ] T7 iOS Reduce Motion on: no blob moves anywhere; faces still change on tap.
- [ ] T8 Crew: friends with PR / ON FIRE / BACK AT IT / Goal met look happy, NEW winks, everyone else normal; nobody looks sleepy. Taking-a-break and "Also in the crew" blobs look normal.
- [ ] T9 Member sheet: the friend's blob moves and reacts to taps.
- [ ] T10 Summary: the blob next to WORKOUT DONE. cheers once; with a record it looks "wow", then happy. A closed week: no cheer.
- [ ] T11 Sleepy (test account with no workout for 7+ days): sleepy face on Today and Me; one tap wakes it for the rest of the visit.
- [ ] T12 Leave MOVA on Today for a minute, phone in hand: it does not feel busy, the phone does not get warm.
- [ ] T13 Start page (logged out): some demo blobs smile or wink, none move after the pop.
- [ ] T14 VoiceOver on Today: "Your blob, button" with the hint; reactions are silent.

---

## 17. Build order

1. `Avatar` `expression` + `hero` size; `/dev/ui` Avatars section with all poses (static + living) and slow-mo. **Advisor checks the poses at 40/56/64/96 px on the iPhone before step 3** (quality gate: the faces must read as calm, not cartoonish).
2. `mood.ts` pure functions + `useWeekCount` extraction (Today must behave exactly as before) + `useOwnMood`; `/dev/ui` mood table.
3. `LivingBlob` with pause/still rules, `prefs.livingBlobs`, `.blob-paused`/`.blob-still`, tokens, BL3–BL6.
4. Today header, Me header, Settings blob + DISPLAY switch; BL7 on Today.
5. Summary header blob + BL7/§5.4; Welcome BL9.
6. Crew static moods, member sheet living blob, BL8 with CW6.
7. Start page poses (if Q10 = yes).
8. Measurements (§7, chunk table, Timeline), reduced-motion and VoiceOver pass, iPhone checklist → review → staging → release **MINOR**.

---

## 18. Sources

**Library (in repo):** `node_modules/blobatar/README.md` (expressions, animation modes, "a blob grows no mouth", reduced-motion behaviour, sizes) · `node_modules/blobatar/src/expression.ts` (pose data, untinted vs tinted) · `node_modules/blobatar/src/motion.css` (idle timings, morph 300/400 ms, touch pause rule, reduced-motion rule, cost notes on registered-property keyframes) · `node_modules/blobatar/src/react.tsx` (stable markup across pose changes) · [blobatar on GitHub](https://github.com/Alain00/blobatar)

**Mascots and emotional design:**
- [TechCrunch: Duolingo on showing Duo's emotions](https://techcrunch.com/?p=2145036)
- [Duolingo design hub](https://blog.duolingo.com/hub/design/)
- [Cursor (TU/e): "Guilt-tripped by an owl"](https://cursor.tue.nl/en/opinion/alain-starke/guilt-tripped-by-an-owl)
- [Business Insider NL: Duolingo is mean, whiny and annoying](https://businessinsider.nl/duolingo-is-mean-whiny-and-annoying-gen-z-loves-it/)
- [UX Collective: 20 days of emotional blackmail from Duolingo](https://uxdesign.cc/20-days-of-emotional-blackmail-from-duolingo-4f566523e3c5)
- [Mailchimp Content Style Guide: Voice and tone](https://styleguide.mailchimp.com/voice-and-tone/)
- [Pratt IxD: design critique of Finch](https://ixd.prattsi.org/2025/09/design-critique-finch-ios-app-2/)
- [Engadget: Finch self-care virtual pet](https://www.engadget.com/apps/this-self-care-virtual-pet-is-helping-me-get-my-act-together-160027169.html)
- [Wikipedia: Tamagotchi effect](https://Www.Wikipedia.org/wiki/Tamagotchi_effect)
- [Norwegian SciTech News: digital pets can benefit health (BitPet, 2026)](https://norwegianscitechnews.com/2026/08/digital-pets-can-benefit-health/)
- [UGA Grady: using virtual pets to promote physical activity in children](https://grady.uga.edu/research/using-virtual-pets-promote-physical-activity-children/)
- [Dribbble stories: Headspace's Karen Hong](https://dribbble.com/stories/2020/03/27/headspace-design-karen-hong)
- [Advertising Week: Headspace's inner brand character](https://advertisingweek.com/aw360/news/unlocking-headspaces-inner-brand-character/19717/)
- [Medley et al. 2020: The role of cuteness aesthetics in interaction](https://www.ritsumei.ac.jp/~haimes/publications/The%20Role%20of%20Cuteness%20Aesthetics%20in%20Interaction_Medley%20et%20al%202020_Accepted%20version.pdf)
- [Glocker et al. 2008: baby schema and caretaking motivation](https://www.cceb.upenn.edu/csa/assets/user-content/documents/BabySchemainInfantFacesInducesCutenessPerceptionandMotivationforCaretakinginAdults.pdf)
- [Creative Bloq: Aarron Walter on designing for emotion](https://www.creativebloq.com/netmag/aarron-walter-designing-emotion-10116711)
- [Cameron McEfee: The Octocat](https://cameronmcefee.com/work/the-octocat/)

**Accessibility, motion, performance:**
- [W3C: Understanding WCAG 2.2 SC 2.2.2 Pause, Stop, Hide](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html)
- [Apple HIG: Motion](https://developer.apple.com/design/human-interface-guidelines/motion)
- [MDN: Page Visibility API](https://developer.mozilla.org/en-US/docs/Web/API/Page_Visibility_API)
- [WebKit bug 258351: unnecessary repainting with `viewBox` (LBSE), fixed 2023](https://bugs.webkit.org/show_bug.cgi?id=258351) · [WebKit bug 298217: animated SVG causes style recalcs even when hidden, fixed 2025](https://bugs.webkit.org/show_bug.cgi?id=298217)
- [Rive: runtime sizes](https://rive.app/docs/runtimes/runtime-sizes) · [Rive: migrating to webgl2 (≈ 261 KB brotli WASM)](https://rive.app/docs/runtimes/web/migrating-from-v1-to-v2)
- Emil Kowalski design-engineering skill (`.claude/skills/emil-design-eng`): frequency rule, wrapper transforms, CSS over JS under load, reduced motion = fewer, not zero
