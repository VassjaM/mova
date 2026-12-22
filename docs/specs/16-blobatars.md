# Spec 16 – Living Blobatars

> Status: **Approved v2 (user, 2026-12-22).** Draft v1 answers folded in; Q4, Q5 and Q12 changed by the user (see §0). **Implemented on `feature/living-blobs`; in review** (`docs/reviews/16-blobatars-review.md`: 1 M, 5 S open; iPhone test of steps 6–9 and the §7 measurements pending).
> Author: advisor · Date: 2026-12-22 · Branch: `feature/living-blobs` (from `staging`)
> Release: **MINOR 1.4.1 → 1.5.0**.
> Sources: user request 2026-12-22 ("Blobatars more in the design, one on Today, animated on all pages, react to taps, show emotions") and the user's answers of 2026-12-22 · PLAN.md §1, §4, §10 · `docs/NEXT.md` (topic 3) · `CLAUDE.md` · specs 01 (§3.2.2 gold, §7 motion, §8.6 Avatar, §13 Q7), 02 (§12.2 `usePanelActive`), 05 (§9.8 live blob, A3, A6), 07 (G3, frequency rule D3), 08 (§0 Q1–Q12, §4.1, §4.5, CW6), 10 (§3 budgets, §5 a11y), 11 (§4.6 demo blobs, L7), 13 (V8 "Me does not animate"), 14 (sticky summary bar, shipped in 1.4.1), 15 (desktop) · code: `src/components/Avatar.tsx`, `src/features/{today/TodayPanel,me/MePanel,profile/ProfileSheet,crew/*,workouts/SummaryPage,auth/WelcomeView,landing/*}`, `src/app/ShellContext.tsx`, `src/lib/{motion,prefs}.ts` · library: `node_modules/blobatar` **2.7.0** (`README.md`, `src/expression.ts`, `src/motion.css`, `src/gaze.ts`, `src/gaze.css`, `src/react.tsx`), `@blobatar/react/gaze` · external research in §18.
>
> **Compatibility:** spec 14 shipped (sticky SAVE bar on the summary); this spec only adds a blob to the summary **header** and never touches the action bar. Spec 15 (desktop) ships **after** this release: this spec fixes phone placement, the general rules (§7 budget, §8 pausing, §6 gaze) and the sidebar avatar's behaviour (§3); spec 15 owns medium/expanded placement and sizes and must keep those rules.

---

## 0. Decisions

User answers of 2026-12-22 unless marked "advisor". Advisor decisions fill details inside the user's answers; the user can veto any of them.

| # | Topic | Decision | Why | Sections |
|---|---|---|---|---|
| Q1 | Blob on Today | **Your blob sits top right, next to TODAY** (hero 64 px), not inside the goal card | The ring is the information, the blob is the mood; the header does not get taller | §4.1 |
| Q2 | Faces | **Five data faces:** normal, happy, sleepy, wink, wow. Never sad, angry, scared or sick; no tinted poses | Friendly, never blaming | §5 |
| Q3 | Sleepy | Own blob only, after 7+ days without training and 0 this week; one tap wakes it for the visit; friends never see a sleepy blob | Gentle reminder without guilt; nobody is shamed in front of others | §5.2 |
| Q4 | Crew faces **(changed)** | Crew blobs show the **data face** (repeats the row: happy for PR / ON FIRE / BACK AT IT / Goal met, wink for NEW) **and** a separate **random play** layer: now and then two neighbouring blobs glance at each other and one reacts (wink, wow, happy, a giggle). Play is short, rare, uniform for everyone, never sleepy, and never readable as data | User: "rather random – it should be a bit funny"; privacy (spec 08) | §5.3, §6.3, §10 |
| Q5 | When blobs move **(clarified)** | **Every blob shown in the signed-in app is animated** while it is on screen (Today: only your own blob is shown; Crew and Me: all blobs shown there). The draft's "one moving blob at a time" is dropped; replaced by a performance budget: only on-screen blobs run, pause on hidden tab / covering sheet / inactive tab, a cap on simultaneously running blobs, measured CPU targets | User: "animated whenever they are shown" | §3, §7, §8 |
| Q6 | Switch | Settings → DISPLAY → **"Animated blobs"** (default on). Off = faces stay, nothing moves, no play, no eye-follow | WCAG 2.2.2 pause mechanism | §9.2 |
| Q7 | Tap reactions | 1st tap hop + happy, 2nd wink, rapid taps giggle; never annoyed | Playful, never punishes | §6.2 |
| Q8 | Summary | Blob next to WORKOUT DONE. cheers once; with a record "wow" then happy | The reward moment | §4.4 |
| Q9 | Crew moment | Every visible crew blob hops once with "EVERYONE HIT THEIR GOAL" | Rare, cooperative | §6.2 BL8 |
| Q10 | Start page | Demo blobs get still faces (some happy, some winking), no movement beyond L7 | Character at first sight, page stays calm | §4.7 |
| Q11 | Workout screen | No blob | Focus and the hold button | §3 |
| Q12 | Eyes follow the mouse **(changed: now)** | On devices with a fine, hover-capable pointer the eyes of the larger living blobs follow the mouse; never on touch; off under reduced motion and with the switch off; rAF-driven and parked when the pointer is still | User decision; spec 15 desktop follows and stays compatible | §6.4 |
| L1 | Library timings | blobatar's own idle loop, pose morph and gaze pursuit timings are accepted as **third-party constants** (not copied into `motion.ts`) | User accepted the exception | §6.0 |
| D1 | Play only on Crew (advisor) | Random play happens only among crew blobs on the Crew tab (rows, taking-a-break rows, "Also in the crew" line, names-only view). Not on Today, Me, sheets or the summary (those show one blob; nobody to look at) | Q4 is about crew blobs looking at each other | §6.3 |
| D2 | Eye-follow sizes (advisor) | Eye-follow only on living blobs ≥ 56 px (`l`, `hero`, `xl`): Today, Me, Settings, member sheet, summary, Welcome, sign-up live blob. Not on crew rows or small avatars | The library: at 40 px the effect is a fraction of a pixel; crew eyes are owned by play | §6.4 |
| D3 | Sidebar avatar of spec 15 (advisor) | Living (idle only), always `idle` face, no taps, no play, no eye-follow (32 px) | Q5 "animated whenever shown"; no mood because its text twin is not on every screen (§10.1) | §3 |
| D4 | Wrapped and share images (advisor) | Unchanged: the Wrapped intro avatar keeps spec 09's motion; share images never contain avatars | Wrapped owns its motion; spec 09 Q8 | §3 |
| D5 | Cap (advisor) | At most `maxRunning` = **16** living blobs run at once (start value, tuned down after the iPhone measurement in build step 3, never below 8); the rest hold a still pose | iPhone CPU and battery | §7 |

**Earlier decisions this spec changes** (logged in `docs/decisions.md`, 2026-12-22):
- spec 01 §8.6 / §13 Q7: "avatars never carry state" → **avatars may show a face that repeats visible text** (§5, §10.1); "static `<img>` by default, `animate="always"` only at xl on a single profile header" → **every blob in the signed-in app is living**, within the §7 budget; the static `<img>` stays for the start page.
- spec 08 rendering rule ("avatars in Blobatar's static `<img>` mode"): **crew avatars become living inline SVG** with a data face plus random play (§5.3, §6.3).
- spec 13 V8 "Me: nothing animates" → **except the living blob** (idle, taps, eye-follow; still no entrance).
- spec 11 §4.6: demo blobs get **static poses**; still no motion beyond L7.
- spec 15 §4 (sidebar footer avatar "static here, 16 decides") → living, `idle` (D3).

---

## 1. Goal and scope

**Goal:** the Blobatar becomes MOVA's quiet character. Every blob you see in the app is alive: it breathes, blinks and looks around. Your own blob lives on Today and Me, reacts when you tap it and shows a small, honest face that comes only from real data: happy when you trained today or hit your goal, sleepy after a long break, a cheer after a workout, "wow" on a record. Crew blobs show a face that only repeats what their row says, and now and then two neighbours glance at each other and fool around for a second – pure play that means nothing. With a mouse, the big blobs' eyes follow your pointer. It must stay **calm, adult and cheap**: no mouth, no speech, no guilt, no gold, small amplitudes, rare play, and everything stops when nobody looks.

**Key finding (makes this small):** the installed `blobatar` 2.7 already ships **eye-only expressions** (`happy`, `sleepy`, `wink`, `surprised`, … 14 in total), an **idle loop** (breathe, bob, blink, glance), a **CSS morph** between poses and a **pointer gaze** driver (`blobatar/gaze`, gated on fine pointer and reduced motion by the library itself). Expressions are plain objects, so the two **glance poses** for play are built from the public `idle` pose (§5.5). Poses move only the eyes and a tiny body offset: shape, colour and silhouette stay the seed's. So **no fork, no new dependency, no mouth drawing, no DB change** (§11).

| In | Out |
|---|---|
| `Avatar` gets `expression` and a `hero` size (64 px) | A mouth, eyebrows, accessories, outfits, speech bubbles |
| New `LivingBlob` (optional button, idle, pause rules, tap reactions) + a shared blob registry (visibility, cap) | Blob on the Focus Flow workout screen (Q11) |
| Mood model from real data: own (Today, Me), crew (rows, member sheet), summary | Moods from time of day, weather, steps or anything MOVA doesn't have |
| Today header, Me header, Settings, member sheet, summary, Welcome blobs | Sounds; haptics for blob taps (iOS has none, spec 01 §9.6) |
| Crew blobs living: data face + random play (Q4) + one crew hop on CW6 | Play on Today, Me, sheets, summary (D1) |
| Eye-follow with a mouse on living blobs ≥ 56 px (Q12) | Eye-follow on touch, on crew rows or small avatars (D2) |
| Settings switch "Animated blobs" (device pref) | Notifications with the blob |
| Start page demo poses (Q10) | Wrapped blob scenes (Wrapped 2027 spec) |
| `/dev/ui` Avatars section: poses, reactions, play, gaze, slow-mo, running counter | Medium/expanded placement and sizes (spec 15) |
| | Tinted poses (`mad`, `love`, `shy`, `sick`); `sad`, `scared`, `smug`, `unsure`, `thinking` |

**Data model changes:** none (§11). **RLS impact:** none (§10).

---

## 2. Research summary (what we take, what we avoid)

Full sources in §18.

| Source | What it shows | What MOVA takes |
|---|---|---|
| **Duolingo Duo** | Duo deliberately shows sad and angry emotions and guilt-trips in notifications; Duolingo says shame works for retention, the internet mocks it, users report quitting after a lost streak | **The opposite.** The blob never blames: no sad/angry faces, no "you missed" states, nothing shown to friends that looks negative |
| **Mailchimp Freddie** (voice & tone guide) | "Freddie smiles, winks, and sometimes high-fives, but he does not talk." Humour only when it fits the reader's state of mind | Blob **never talks**, never reacts to errors (offline, upload failed, week closed) – those moments stay serious text |
| **Finch** (self-care pet) | Low-pressure, no leaderboard, user-set goals; attachment carries motivation | Mood follows **your own goal**, never others'. No ranking faces |
| **Tamagotchi effect / virtual pets for activity** (BitPet 2026, UGA Virtual Fitness Buddy) | Attachment can motivate; the original Tamagotchi needed a pause feature because constant care was a burden | The blob has **no needs**, can't get hungry, sick or die. A break = a sleepy face that one tap wakes |
| **Headspace** | Characters drew "childish and cartoony" feedback; the brand carried emotion through colour, shape and restraint | Stay inside MOVA's look: no new colours, tiny amplitudes, few faces, no props |
| **Cuteness / Kindchenschema research** | Big eyes and round shapes trigger warmth, but cuteness can feel childish when overused | **Expression, not more cuteness**: no blush, no hearts, no bouncing loops |
| **Aarron Walter, Designing for Emotion** | Delight sits on top of function, reliability and usability | Blob is decoration on top: never blocks, never replaces information; big moments are rare |
| **Emil Kowalski / spec 01 frequency rule** | Things seen many times a day must not animate loudly | **No entrance animation** on Today/Me/Crew; only the subtle library idle; play is eyes-only, rare and short |
| **Apple HIG Motion** | Avoid gratuitous motion; frequent motion brief and subtle; respect Reduce Motion | Reduce Motion = blobs are still, faces stay (they are the message), no play, no eye-follow |
| **WCAG 2.2.2 Pause, Stop, Hide** | Auto-starting motion > 5 s next to other content needs a way to stop it, also when decorative | Settings switch "Animated blobs" (§9.2) |
| **Rive / Lottie** | Rive's web runtime ~261 KB brotli (WASM); Lottie needs its player plus JSON | Rejected. `blobatar` CSS motion is already installed |
| **WebKit SVG** | SVG animation in WebKit has a history of extra repaints and style work (fixes 2023, 2025); which fixes our users' iOS Safari has is unknown | **Measure, don't assume:** shared IntersectionObserver, cap on running blobs, our hops on the **HTML wrapper**, CPU targets checked on the iPhone in build step 3 (§7) |
| **MDN Page Visibility** | Browsers stop rAF and throttle timers in hidden tabs; CSS animation behaviour isn't specified there | We pause explicitly on `visibilitychange` (§8) |
| **blobatar gaze docs** | Gaze is "a large-size effect"; the driver parks when the pointer is still and refuses to attach without a fine pointer or under reduced motion | Eye-follow only ≥ 56 px (D2); we add our own switch and pause rules on top (§6.4) |

**Character rules (binding):**
1. **Data faces come from real data only.** Every data face repeats something already shown as text on the same screen (§10.1). No fake "the blob misses you".
2. **Play is not a mood.** Random play (§6.3) is a separate, short layer on Crew only. It is uniform for everyone, always starts with a glance at a neighbour, always returns to the data face, and never uses sleepy.
3. **Never negative.** No sad, angry, scared, sick, ashamed. Sleepy is the only "low" face, only on your own blob, never in play.
4. **Never talks, never blocks.** No speech bubbles, no text from the blob, no tap needed for anything.
5. **Never gold.** Gold stays for records and goals (spec 01 §3.2.2).
6. **Same blob always.** Poses move eyes and a tiny body offset only. Shape and colour are the seed's.
7. **Quiet by default.** Small amplitudes, rare play, no entrances on everyday screens, still when nobody looks.

---

## 3. Where blobs appear (overview)

"Living" = inline SVG with `animate="always"` (library idle loop + morph), run by `LivingBlob` under the §8 rules. "Static" = the library's `<img>` mode, which can still wear a pose.

| Place | Who | Size | Living? | Face source | Tap | Play | Eye-follow |
|---|---|---|---|---|---|---|---|
| **Today** header (new) | you | `hero` 64 | yes | own mood (§5.2) | reactions | no | yes |
| **Me** header (exists) | you | `xl` 96 | yes | own mood | reactions | no | yes |
| **Settings** sheet header (exists) | you | `xl` | yes | `idle` | reactions | no | yes |
| **Crew** rows (exist) | everyone incl. you | `m` 40 | **yes (new)** | crew mood (§5.3) | none (row opens the sheet) | **yes** | no |
| Crew "taking a break" rows (expanded) | everyone in it | `s` 32 | yes (new) | `idle` | none | yes | no |
| "Also in the crew" line | private members | `xs` 24 | yes (new) | `idle` | none | yes (lean, §6.3) | no |
| Names-only view (non-sharing viewer) | everyone | as spec 08 §4.5 | yes (new) | `idle` | none | yes | no |
| **Member sheet** header (exists) | that member | `l` 56 | yes (new) | crew mood | reactions | no | yes |
| **Summary** header (new) | you | `l` 56 | yes | summary mood (§5.4) | reactions | no | yes |
| **Welcome** (sign-up end, exists) | you | `xl` | yes | `happy` after A6 | none | no | yes |
| Sign-up live blob (exists) | you | `xl` | yes (unchanged) | `idle` | none | no | yes |
| Invites sheet (admin, exists) | invitees | `xs` | yes (new) | `idle` | none | no | no |
| Sidebar footer avatar (spec 15, D3) | you | `s` 32 | yes | `idle` | none (it is the Settings button) | no | no |
| Wrapped intro, share images (D4) | – | – | unchanged | – | – | – | – |
| **Start page** demo blobs (Q10) | made-up seeds | xs–m | **no** (static) | fixed poses | none | no | no |
| **Workout screen, start sheet, other sheets** (Q11) | – | – | **no blob** | – | – | – | – |

---

## 4. Screens and sketches

All sketches are compact tier (phones, 375–430 px).

### 4.1 Today (Q1)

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
- `<header>` becomes a flex row: the existing text stack left (`min-w-0`), the blob button right (`shrink-0`). 64 px fits inside the current header height (label 16 px + gap + trimmed `display-title` cap height ≈ 61–64 px), so **nothing below moves** (§15).
- No chalk "me" ring (alone in the header it is obviously you; the ring means "you" only in lists).
- No username (plain-circle edge case of spec 01 §8.6) → render nothing here.

### 4.2 Me

The existing `Avatar xl` in the header becomes `LivingBlob size="xl"` with the own mood. Position, gear button and everything else stay (spec 13 §4.3). Me still has **no entrance animation**; the blob idles, reacts to taps and (with a mouse) follows the pointer.

### 4.3 Crew

```
┌──────────────────────────────────────────────────┐
│ (◠◠)  Bea                       [PR]    ◔  3/3   │  ← happy (repeats PR), breathes
│       Trained today · Goal met                   │
├──────────────────────────────────────────────────┤
│ (▮▮)  Alex                              ◔  1/4   │  ← normal
├──────────────────────────────────────────────────┤
│ (▮▬)  Dana                      [NEW]   –        │  ← wink (repeats NEW)
└──────────────────────────────────────────────────┘
 [ SHOW 2 TAKING A BREAK ]   ← these blobs: always normal face
 Also in the crew: (▮▮) Ana   ← always normal face

 Play, now and then (§6.3):
 (▮▮) Alex   ↓ looks down at Dana
 (▮▮) Dana   ↑ looks up at Alex … Dana winks, Alex smiles … both back to their faces
```
- Row avatars become living (`LivingBlob size="m"`, not interactive; the row stays the button that opens the member sheet).
- Member sheet: the header `Avatar l` becomes `LivingBlob size="l"` with the same crew mood, tap reactions and eye-follow.

### 4.4 Summary (Q8) – compatible with spec 14

```
 ← KEEP GOING
 WORKOUT DONE.                    ╭───╮
 Tue 22 Dec · Week 52             │◠◠ │  ← your blob, l 56 px, top right of the header
                                  ╰───╯
 12 450 KG      18 SETS  …            stat tiles (F18) unchanged
 NEW RECORDS …                        (R2, gold) unchanged
 [ sticky SAVE WORKOUT bar ]          spec 14, untouched
```
- The blob belongs to the `<header>` only; the sticky action bar of spec 14 is not touched.
- Week closed (`WEEK CLOSED.`), "too late", or 0 sets: `idle`, **no** cheer (same rule as `rewardMotion`).

### 4.5 Settings sheet

The existing animated `Avatar xl` becomes `LivingBlob size="xl"` with `idle` (no data mood in settings) and tap reactions. New switch: §9.2.

### 4.6 Welcome (sign-up end)

Keeps its A6 entrance (spec 05); after A6 lands it morphs `idle` → `happy` (BL9). Not tappable.

### 4.7 Start page (Q10)

Demo blobs keep everything from spec 11 (static `<img>`, hyphen seeds, L7 pop once). New: each gets a **fixed pose** by index from a constant next to `DEMO_SEEDS` (hero cluster `[idle, happy, wink, idle, happy]`; crowd: every 3rd `happy`, every 5th `wink`, rest `idle`; closing row `idle`). No living blobs, no play, no reactions, no eye-follow.

### 4.8 What the poses look like (eyes only, body unchanged)

```
 idle        happy        sleepy       wink         wow          glance-up    glance-down
 ╭─────╮     ╭─────╮      ╭─────╮      ╭─────╮      ╭─────╮      ╭─────╮      ╭─────╮
 │ ▮ ▮ │     │ ⌒ ⌒ │      │     │      │ ▮ ▬ │      │ █ █ │      │ ▮ ▮ │      │     │
 │     │     │     │      │ ▬ ▬ │      │     │      │     │      │     │      │ ▮ ▮ │
 ╰─────╯     ╰─────╯      ╰─────╯      ╰─────╯      ╰─────╯      ╰─────╯      ╰─────╯
 seed's      flat arcs    level bars   one eye      eyes grow,   round eyes   round eyes
 own eyes    riding high  sitting low  closed       lifted       shifted up   shifted down
             body lifts   body sinks                             (play only)  (play only)
```
Library `happy`, `sleepy`, `wink`, `surprised` are untinted, so colour never changes. Glance poses: §5.5.

---

## 5. Mood model

Two separate layers, never mixed:
- **Data face** (`mood`): held for as long as the data says so; computed by pure functions from what the screen shows (§5.2–§5.4).
- **Play** (Crew only): a short scene drawn **over** the data face, always returning to it (§6.3). Play has no input from data.
- Tap reactions (§6.2) are a third, user-started layer on top, also returning to the data face.

### 5.1 Poses we use

| MOVA name | Library value | Data face for | Play | Tap |
|---|---|---|---|---|
| `idle` | `idle` | default, every unclear case | – | – |
| `happy` | `happy` | goal met, trained today, positive crew tags, cheers | yes (reaction) | yes |
| `sleepy` | `sleepy` | own blob only, long break (Q3) | **never** | – |
| `wink` | `wink` | crew NEW tag | yes (reaction) | yes |
| `wow` | `surprised` | record on the summary | yes (reaction) | yes (press) |
| `glanceUp` / `glanceDown` | custom (§5.5) | **never** | yes (look at neighbour) | – |

**Never imported:** `sad`, `mad`, `scared`, `sick`, `shy`, `love`, `smug`, `unsure`, `thinking` (negative, tinted, or misleading: `thinking` reads as loading). Bundle cost of the four imported untinted poses ≈ 0.5 KB.

### 5.2 Own mood (Today, Me) – `ownMood()`

Inputs (all already on the device, all already shown as text on Today):

| Input | Source | Note |
|---|---|---|
| `count` | **the same number as the Today ring**: saved + queued + just-uploaded workouts of this week | Extracted into one shared hook `useWeekCount(userId)` used by Today, Me and the mood |
| `goal` | `useWeeklyGoal(userId).goalOf(thisWeek)` | `null` = no goal |
| `lastDate` | newest `workout_date` of `useRecentWorkouts` rows + pending outbox items | `null` = never trained |
| `today` | `useToday()` | device-local date |
| `ready` | the recent list has loaded (fresh or cached) | not ready → `idle`, never guess |
| `awake` | session memory: you tapped a sleepy blob this app session | resets on reload |

**Resting face and moments (iPhone feedback, 2026-12-22):** a held happy face read as closed eyes, so `happy` and `wink` are not held. A running blob rests on `idle` and shows the data face as a short moment (BL12: first after a random 1–3 s, then every 6–14 s, held 1.6 s, `sequence.blob.moment`). `sleepy` stays held, `wow` is never a held mood. A still blob (switch off or reduced motion) shows `idle` for happy/wink; the text twin carries the information (§10.1). Scenes, taps and cheers override a moment and return to the resting face.

Rule (first match wins):

| # | Condition | Mood | Text that already says it |
|---|---|---|---|
| 1 | not `ready` | `idle` | – |
| 2 | `goal !== null && count >= goal` | `happy` | ring caption / gold ring / GOAL REACHED |
| 3 | a workout dated `today` exists (saved or queued) | `happy` | first recent card "Today …" |
| 4 | `count === 0 && lastDate !== null && lastDate <= today − 7 days && !awake` | `sleepy` | last date in the recent list; ring "0/3" or "No workouts yet this week" |
| 5 | otherwise (incl. never trained, a running draft) | `idle` | – |

- `RESTING_DAYS_OWN = 7` lives in `mood.ts` with a comment (a data rule, not a motion token).
- Never trained is **not** sleepy. An open draft does not change the mood. Errors never change the mood.

### 5.3 Crew mood (rows, member sheet, your own row on Crew) – `crewMood()`

A **pure function of what the same row shows as text**:

| # | Condition | Mood |
|---|---|---|
| 1 | names-only view (spec 08 §4.5), private line, TAKING A BREAK, or `showCounts` false (older week cache) | `idle` |
| 2 | the row's tag is **NEW** | `wink` |
| 3 | tag **PR**, **BACK AT IT** or **ON FIRE**, or the sub-line shows "Goal met" | `happy` |
| 4 | otherwise | `idle` |

- The mood is the data face; the blob shows `wink` and `happy` only as moments on top of `idle` (§5.2, BL12), timed per blob at random and identically for everyone.
- Input is the computed `tag` and `subline(row).goalMet` (`crew.ts`), never raw arrays.
- **No sleepy on Crew, ever** (also not your own row).
- The member sheet uses the same function with the same row.

### 5.4 Summary mood

| Situation | Mood and motion |
|---|---|
| `closed` (week closed / too late) or `sets === 0` | `idle`, no cheer |
| normal, no records | cheer BL7 → `happy` (held) |
| normal, `recordRows.length > 0` | cheer BL7 → `happy`; when NEW RECORDS starts (R2), `wow` for `wowHold`, then `happy` (held) |
| outcome `saved` / `pending` / `rejected` | unchanged (never reacts to errors) |

### 5.5 Glance poses (play only)

Built in `mood.ts` from public exports only: `{ ...idle, p: { ...idle.p, edy, bdy } }` (an `Expression` is a plain object; `idle.p` is the identity pose). Tuned at the step-1 gate on the iPhone (first values −2.2 / +2.0 were too weak; now the largest that keeps the eyes inside the face, reach < 1 over 800 seeds):

| Pose | `edy` (eyes, viewBox units) | `bdy` (body) | Everything else |
|---|---|---|---|
| `glanceUp` | −4.2 | −0.6 | `esy` 1.06 (eyes a little open), no lids, no tilt |
| `glanceDown` | +5.0 | +0.4 | identity |

**Exaggerated library poses (step-1 gate):** `happy`, `sleepy`, `wink` and `wow` are the library pose with stronger channels (data in `mood.ts`, old values in its comments): happy `esx` 1.9 / `esy` 0.26 / `tilt` 10 / `edy` −2.0 / `bdy` −3.0; sleepy `esx` 1.25 / `esy` 0.16 / `edy` 3.2 / `bdy` 1.8 (tilt stays 0); wink `esx` 1.45 / `esy` 0.9 / `esy2` −0.78 / `edy` −1.0 / `bdy` −1.6; wow `esx` 1.5 / `esy` 1.42 / `edy` −1.6 / `edx` 0.7 / `bdy` −2.0.

- Eyes stay round and open (`esy` unchanged), no convergence change: a look, not a feeling. Must not read as sad (sad lowers **and** spreads the eyes) or sleepy (sleepy flattens them).
- **Fallback if `glanceDown` reads sad on the iPhone:** the upper blob does not look down; it answers the lower blob's look with its reaction face only.
- Morph in/out uses the library transition (§6.0); depends on blobatar major 2 (pinned, spec 05).

### 5.6 Other places

Settings, Invites, sidebar, sign-up live blob: `idle`. Welcome: `happy` after A6. Start page: fixed poses.

---

## 6. Animations

Rules: tokens only (`duration`, `ease`, new `sequence.blob`); GSAP inside `useGSAP` with a scope ref; **our** motion runs on the **HTML wrapper** of the blob (`transform` / `opacity`, composited), never on SVG internals; the library animates the SVG internals. Every row has a reduced fallback.

### 6.0 Library-owned timings (accepted exception, L1)

Third-party constants, like a font's metrics; not copied into `motion.ts`. The reviewer checks that **no other** raw duration/curve appears in MOVA code.
- Idle loop (`motion.css`): breathe 2.8 s, bob 3.4 s, blink every ~3.5–6.5 s (seeded), glance ~5.6 s (seeded). Seeded per name, so a crowd never moves in sync.
- Pose morph: **in 300 ms** `cubic-bezier(0.45, 0.05, 0.5, 1)`, **out 400 ms** `ease-in-out`. Used by data-face changes, tap poses, play poses.
- Gaze (`gaze.ts`): pursuit time constant 110 ms (exponential per frame, frame-rate independent), saccade snap on jumps, near-field dead zone, rAF loop that parks when settled.
- Under reduced motion the library removes the loop and morph (poses snap) and never attaches the gaze.

### 6.1 New tokens (`src/lib/motion.ts`, `sequence.blob`)

```ts
blob: {
  // Tap reactions
  pressSquash: [1.06, 0.92], // BL3: scaleX, scaleY on press
  hopY: -6, // BL4: hop height in px
  hopStretch: [0.97, 1.04], // BL4: scale at the top of the hop
  cheerHopY: -8, // BL7: a cheer hops a bit higher than a tap
  crewHopY: -4, // BL8: crew blobs hop small
  wiggle: [0, 4, -4, 3, 0], // BL5 + play giggle: rotate keyframes in degrees
  reactHold: 1.2, // BL4/BL5/BL7: a reaction pose stays this long (s)
  moment: { first: [1, 3], gap: [6, 14], hold: 1.6 }, // BL12: happy / wink data face as a moment: first after, then every, shown for (s)
  wowHold: 0.6, // §5.4: "wow" before happy on a record (s)
  rapidTaps: 3, // BL5: this many taps ...
  rapidWindow: 1.5, // ... within this window (s) = giggle
  cycleReset: 4, // BL4: after this long without a tap the cycle starts over (s)
  cancelMove: 10, // BL3: pointer travel in px that cancels a tap
  // Crew play (§6.3)
  play: {
    firstDelay: [4, 8], // s: random wait before the first scene once Crew is running
    gap: [8, 20], // s: random wait between scenes (one scene at a time, whole screen)
    glanceShift: 14, // % of blob height: the blob moves towards its vertical neighbour (body cue, eyes alone were too weak)
    glanceTilt: 4, // deg: both cock towards each other
    glanceHold: 1.1, // s: neighbours look at each other
    reactHold: 1.4, // s: the reaction face stays
    popY: -12, // % of blob height: the reacting blob hops, then settles (bouncy)
    answerDelay: 0.3, // s: B answers a wow this much later
    wiggle: [0, 7, -7, 5, -5, 0], wiggleStep: 0.07, // play giggle (bigger than the 4-keyframe BL5 wiggle)
    quietAfterInput: 2, // s: no scene starts this soon after a tap, scroll or swipe
    lean: 12, // deg, plus leanShift 8 (% of width): horizontal neighbours lean and step closer instead of looking
    giggleStagger: 0.08, // s: second blob's giggle starts this much later
    scenes: { hello: 0.4, wink: 0.2, wow: 0.2, giggle: 0.2 }, // weights
  },
  // Performance and eye-follow
  maxRunning: 16, // §7: living blobs running at once (tuned in build step 3, min 8)
  gazeTravel: { l: 2.5, hero: 3, xl: 3 }, // §6.4: eye excursion in viewBox units
},
```

### 6.2 Table

| ID | Moment | Trigger | Properties | Duration | Ease | Reduced motion / Animated blobs off |
|---|---|---|---|---|---|---|
| BL1 | Idle | living blob is **running** (§8) | library: breathe, bob, blink, glance (SVG internals) | library | library | still pose |
| BL2 | Data-face change | mood input changes while mounted (save, delete, midnight, crew refresh) | library pose morph only; **no hop** | library 300 / 400 ms | library | pose snaps |
| BL3 | Tap press | `pointerdown` (primary) on a blob button | wrapper `scale(1.06, 0.92)`, `transform-origin: 50% 100%`; pose → `wow` | `press` 100 ms | `snappy` | pose → `wow` instantly |
| BL3c | Tap cancel | pointer moved > `cancelMove`, `pointercancel`, or a pager swipe started | wrapper → `scale(1)`; pose → current mood | `fast` 160 ms | `snappy` | pose snaps back |
| BL4 | Tap release (hop) | `click` (pointer or Enter/Space) | wrapper `y: hopY` + `scale(hopStretch)` in `fast` `snappy` → `y: 0`, `scale(1)` in `slow` `bouncy`. Pose by cycle: 1st `happy`, 2nd `wink`, 3rd+ `happy`; held `reactHold`, then the mood | ≈ 560 ms + 1.2 s hold | `snappy` → `bouncy` | pose swaps, same hold |
| BL5 | Giggle | `rapidTaps` within `rapidWindow` | wrapper `rotate` through `wiggle` (`transform-origin: 50% 100%`); pose `happy`, hold restarts | `base` 240 ms | `soft` | pose only |
| BL6 | Wake up | tap on a `sleepy` own blob | BL3 → BL4 with `happy`; sets `awake`, so after the hold the mood is `idle` | as BL3/BL4 | as BL3/BL4 | pose only; `awake` set |
| BL7 | Cheer | **Today:** the one-shot save event (spec 07 `saveEvent`) while Today is visible — with G3 if G3 plays, else with the saved card's F20 entrance. **Summary:** with the headline words (F18) + `sequence.focus.headlineDelay` | wrapper `y: cheerHopY` `fast` `snappy` → `0` `slow` `bouncy`; pose `happy` (+ `wow` beat on records) | ≈ 560 ms | `snappy` → `bouncy` | pose only |
| BL8 | Crew hop | CW6 "EVERYONE HIT THEIR GOAL" plays (once per week per device) | each **running** crew blob's wrapper `y: crewHopY` `fast` `snappy` → `0` `slow` `bouncy`, delays `sequence.crew.rowDelays`, starting with the CW6 letters; pose unchanged; any play scene is cancelled first | ≈ 0.7 s for 6 rows | as above | none (the gold line carries it) |
| BL9 | Welcome happy | A6 entrance has landed | pose `idle` → `happy` | library | library | snaps |
| BL10 | Crew play scene | play scheduler (§6.3) | poses (library morph) + optional wrapper `rotate` (lean, giggle) | ≤ 3.5 s per scene (stretched from 3 s so look and reaction are seen) | library / `soft` / `bouncy` | **off** |
| BL12 | Data-face moment | a running blob whose mood is `happy` or `wink` (own timer per blob, uniform random, same for everyone) | rests on `idle`; library pose morph to the data face for `moment.hold`, repeating every `moment.gap`; tap, cheer, hop and play scenes override it (`reaction ?? playPose ?? moment`) | first 1–3 s, then 6–14 s, hold 1.6 s | library | still blob shows `idle`; timer stops while paused |
| BL11 | Eye-follow | `pointermove` with a fine hover pointer while the blob runs (§6.4) | library gaze: eye custom properties on `.mo-eyes` | library pursuit | library | **off** (not attached) |

**Interruptions:**
- A new tap during a hop retargets from current values (`overwrite: 'auto'`); nothing queues; never an annoyed face.
- A data-face change during a tap hold or play scene is applied **after** it ends.
- Pausing (§8) during a hop: the tween (≤ 0.6 s) finishes; the library loop pauses. Pausing during a play scene **cancels** it: both blobs set back to their data face (morph, or snap when still).
- Unmount kills all tweens and delayed calls (`useGSAP` cleanup); the play scheduler and gaze driver are stopped.

**Frequency rule check:** Today, Me and Crew are visited many times a day → **no entrance** on mount; BL1 is library-subtle; BL3–BL6 only on tap; BL7 at most once per save; BL8 at most once per week; BL10 at most one scene every 8–20 s, eyes-only except the lean/giggle; BL11 only follows what the user's own hand does.

### 6.3 Crew play (Q4)

**What it is:** a tiny social scene between **two neighbouring crew blobs**: they look at each other, sometimes one reacts, then both return to their data face. Pure decoration with **no input from data**.

**Scenes** (one picked by weight from `play.scenes`; A = random one of the pair, B = the other):

| Scene | Weight | Steps (each pose change = library morph) | Length |
|---|---|---|---|
| Hello | 0.4 | A and B glance at each other, hold `glanceHold`, both back | ≈ 1.8 s |
| Wink | 0.2 | glance; A `wink`, B `happy`; hold `reactHold`; both back | ≈ 3.1 s |
| Wow | 0.2 | glance; A `wow`, then B `happy` after 0.3 s; hold; both back | ≈ 3.1 s |
| Giggle | 0.2 | glance; both `happy` + wrapper `wiggle` (B `giggleStagger` later, `base` `soft`); hold; both back | ≈ 3.1 s |

**Glance direction:** from the two wrappers' `getBoundingClientRect()` centres at scene start. Mostly vertical neighbours (rows, names-only list, break rows) → `glanceDown` for the upper blob, `glanceUp` for the lower one (§5.5), **and** each wrapper moves `glanceShift` % of its height towards the other and tilts `±glanceTilt` (the body cue; eyes alone are too weak). The reacting blob hops `popY` while its face changes. Builders: `src/animations/blobMotion.ts`; demo: `/dev/ui` Avatars, Crew play stage. Mostly horizontal neighbours ("Also in the crew" line) → wrapper `rotate` `±lean` and `xPercent` `±leanShift` towards each other (`transform-origin: 50% 100%`, `base` `snappy`, back with `slow` `soft`), because poses have no sideways look.

**Scheduler** (`crewPlay.ts`, one per Crew panel):
- Runs only while the Crew panel's blobs are running (§8) and at least **two** crew blobs are running. First scene after a random `firstDelay`, then a random `gap`. **One scene at a time** on the whole screen.
- Pair = a random running crew blob (uniform) + one of its running neighbours in the same list (previous or next, coin flip if both). "Same list" = rows, break group, private line, names-only list; pairs never cross lists.
- Skips (and re-rolls the gap) when: input (tap, scroll, pager drag) happened in the last `quietAfterInput`; BL8/CW6 is playing; a sheet is opening.
- Randomness: `Math.random()`, never seeded by usernames or data.

**Separation from data (binding, the privacy guard):**
1. **No data in scope.** `crewPlay.ts` receives only blob handles (an element, `setPlayPose(pose | null)`, `playMotion(kind)`) in DOM order. It never sees rows, names, tags, sharing flags or moods. Enforced by its types; the reviewer checks the imports.
2. **Uniform for everyone.** Same scene weights, same chances, same timings for your own row, friends, NEW members, taking-a-break rows, private members and the names-only view. The only thing that varies is position on screen, which is already visible.
3. **Always a scene, never a state.** Every play face appears only inside a scene that starts with a glance at a neighbour and lasts ≤ 3.5 s; data faces are held and change only through BL2 (no glance). A play face is never left behind.
4. **Never sleepy** and never any face outside `glanceUp`, `glanceDown`, `happy`, `wink`, `wow`.
5. **Never on single blobs:** Today, Me, sheets, summary, sidebar have no play (D1).

### 6.4 Eye-follow (Q12)

- **Where:** living blobs ≥ 56 px (D2): Today `hero`, Me / Settings / Welcome / sign-up `xl`, member sheet and summary `l`.
- **How:** the library driver via `@blobatar/react/gaze` (`useGaze({ travel: gazeTravel[size] })`) and `blobatar/gaze.css`, aimed at `"pointer"`. Excursion set **only** through the hook's `travel` (no CSS rule on `.mo-eyes`, the library warns the rule silently wins).
- **Only with a mouse:** the module lives in its own lazy chunk `blobGaze`, imported **only** when `matchMedia('(hover: hover) and (pointer: fine)')` matches (listened to, so a tablet with a trackpad picks it up later). Phones never download it. The library also refuses to attach without a fine pointer.
- **Gates (ours, on top of the library's):** driver aimed only while the blob is **running** (§8) and `livingBlobs` is on. On pause: `lookAt(null)` (eyes glide home), then `stop()` after `duration.slow`. Switch off or unmount: `stop()` at once. Reduced motion: the library detaches by itself, and our `.blob-still` holds the blob anyway.
- **Throttling:** the library's rAF loop; it writes only when the eyes move ≥ 0.15 px, re-measures on scroll/resize, and **parks** (no frames) when the pointer is still. No extra throttling of ours.
- **Composition:** gaze composes with poses and tap reactions (library design); the idle glance stands down while the pointer drives. Pointer over the blob: the eyes look straight at you (library dead zone). Pointer leaves the window: eyes go home.
- **Spec 15:** works unchanged on medium/expanded; spec 15 only places and sizes blobs. Its sidebar avatar (`s`) has no eye-follow (D2, D3).

---

## 7. Performance budget

| Budget | Limit | How it is met |
|---|---|---|
| **New dependencies** | none | `blobatar` / `@blobatar/react` 2.7 already installed; no Rive, no Lottie |
| **Entry chunk** | **≤ +4 KB gzip** | 4 untinted poses + 2 glance poses ≈ 0.6 KB; `mood.ts`, `LivingBlob`, registry, `blobMotion.ts`, `crewPlay.ts` ≈ 3 KB. Measured in the PR (`vite build` table before/after, spec 10 §3.1) |
| **Gaze chunk** | lazy, **never fetched on touch devices**; size reported in the PR | `blobGaze` chunk (`blobatar/gaze` + `gaze.css` + our hook) |
| **Running living blobs** | **≤ `maxRunning` (16)** at once; start value, tuned in build step 3 (min 8) | §8: only on-screen blobs of the committed tab, not under a sheet, page visible. Beyond the cap, blobs hold a still pose (priority: your own blob first, then top-to-bottom on screen) |
| **Observers** | **one** shared `IntersectionObserver` and **one** `visibilitychange` listener for all blobs | blob registry (§8) |
| **DOM per living blob** | ≈ 12 nodes | library inline-SVG mode; a crew of 20 ≈ 240 nodes |
| **CPU, Today** | idle 10 s on the iPhone: no long tasks (> 50 ms); **average CPU ≤ 5 %** (Safari Timeline); ≈ 0 % with Animated blobs off | one hero blob |
| **CPU, Crew** | idle 10 s with every visible blob running and play on: no long tasks; **average CPU ≤ 10 %**; ≈ 0 % with Animated blobs off | cap + pause rules; play changes a few pose properties every 8–20 s |
| **Scrolling and swipes** | 60 fps, no visible frame drops on Crew scroll and pager swipes | our motion is wrapper `transform` only; nothing starts mid-swipe; IO pauses blobs leaving the screen |
| **Layout** | zero layout work from blobs | fixed box sizes |
| **Desktop eye-follow** | settled pointer = 0 frames scheduled; moving pointer ≤ 1 rAF callback per frame per driver, ≤ 7 drivers possible but usually 1–2 on screen | library driver parks; only blobs ≥ 56 px |

**If the CPU targets are missed** in build step 3: first lower `maxRunning` (16 → 12 → 8); if Crew still misses ≤ 10 % at 8, the advisor reports the numbers to the user before anything else is cut.

---

## 8. When a living blob runs (pause rules)

A **blob registry** (`blobRegistry.ts`) tracks every mounted `LivingBlob`: one shared `IntersectionObserver` (threshold 0), one `visibilitychange` listener, and the cap. A blob is **running** only if **all** hold; otherwise it is **paused**:

| Condition | Source |
|---|---|
| Animated blobs is on | `usePrefs().livingBlobs` (§9.2) |
| Reduced motion is off | `useReducedMotion()` (reactive) |
| Its panel is the committed tab (panel blobs only) | `usePanelActive(tab)` (spec 02 §12.2) |
| No sheet covers it (panel blobs only) | `useShell().sheetOpen` |
| It intersects the viewport | shared `IntersectionObserver` |
| The page is visible | `document.visibilityState === 'visible'` |
| It holds a slot under `maxRunning` | registry (own blob first, then screen order) |

- **Paused** = class `blob-paused` on the wrapper: `.blob-paused .mo-root, .blob-paused .mo-root * { animation-play-state: paused }`. Pose stays; nothing re-renders (a remount would reset the seeded idle phase). Play scenes are cancelled, the gaze is released (§6.4).
- **Still** (Animated blobs off **or** reduced motion) = class `blob-still`, the same declarations as the library's own reduced-motion block (`animation: none; transition: none` on the library layers). Poses snap. One code path for both, no remount when the setting changes. No play, no gaze.
- Still blobs with a button still react to taps with **pose changes only** (reduced variants of BL3–BL6).
- Pager swipe: the outgoing panel's blobs keep running until commit; the incoming panel's blobs start on commit. Nothing new starts mid-swipe.
- Desktop hover lift from the library (`translateY(-1.5px) scale(1.04)` on fine pointers) stays.

---

## 9. Gestures, buttons and settings

### 9.1 The blob button

| Aspect | Rule |
|---|---|
| Element | `LivingBlob` renders a real `<button type="button">` (round, `--radius-full`) only where a tap reaction exists (§3: Today, Me, Settings, member sheet, summary). Elsewhere a non-interactive `<span>` (crew rows stay the row button) |
| Label | `aria-label="Your blob"` / `"{Name}'s blob"` (member sheet); `aria-describedby` → visually hidden "Tap for a little reaction." The SVG is `aria-hidden` |
| Keyboard | Enter / Space = a tap (BL4 cycle). Focus ring: spec 01 (2 px `--focus`, offset 3 px, round), keyboard only |
| Touch target | ≥ 56 px (hero 64, l 56, xl 96) |
| No gesture-only behaviour | It is a tap with a keyboard equivalent; no long-press, drag or swipe on the blob. Play and eye-follow are automatic decoration and need no alternative (they carry no function or information) |
| Swipes | No `touch-action` change; a horizontal swipe that starts on the blob cancels the tap (BL3c) and the pager swipes |
| iOS | `-webkit-touch-callout: none`, `user-select: none` |
| Screen readers | Reactions and play are **not** announced (no live region) |
| Under a sheet | Panel content is inert while a sheet is open (existing shell behaviour) |

### 9.2 Settings switch (Q6)

- Settings sheet, new group **DISPLAY** (after WORKOUT): `Switch` "Animated blobs", hint `body-s` `--text-low`: "Blobs breathe, blink, react and play. Off: they keep their faces but stay still."
- Device pref `livingBlobs` in `mova.prefs` (spec 06 §4.8: never synced, not per user, kept on logout). **Default on**; a missing key reads as on.
- Off stops: idle loop, morphs (snap), hops (pose-only), play, eye-follow. This is the WCAG 2.2.2 mechanism; iOS Reduce Motion stops the same things independently.

---

## 10. Privacy and RLS

### 10.1 Data faces: "never the only carrier" and "never more than the text"

Happy and wink are shown only as short moments (BL12), and not at all on a still blob, so the text twin always carries the information. Moment timing is uniform random and identical for everyone, so it encodes nothing.

| Face shown | Already said in text on the same screen |
|---|---|
| Today/Me `happy` (goal) | ring caption, gold ring, GOAL REACHED |
| Today/Me `happy` (trained today) | recent card dated "Today" |
| Today/Me `sleepy` | recent list's last date + "0/3" / "No workouts yet this week" |
| Crew/member `happy` | tag PR / BACK AT IT / ON FIRE or "Goal met" |
| Crew/member `wink` | tag NEW |
| Summary `happy` / `wow` | WORKOUT DONE. / NEW RECORDS |

Crew data faces come only from the displayed `tag` and `goalMet` (§5.3), which come from `crew_overview` / `crew_member` (server-side `show_on_dashboard` and reciprocity, spec 08 Q12). A non-sharing viewer receives names only, so every data face they see is `idle` by construction.

### 10.2 Play leaks nothing

Play (§6.3) has no data input, is uniform across all members and all crew lists, uses `Math.random()`, and is identical for private, taking-a-break and names-only members. What a scene can depend on is **position on screen** only, which the viewer already sees. Play never shows `sleepy` or any face that could mean "didn't train". Play faces never persist, so a screenshot taken outside a ≤ 3 s scene always shows the data face.

### 10.3 RLS

**No change.** No new table, column, policy, RPC or RPC field. Nothing about moods, play or gaze is stored or sent.

---

## 11. Data model

**None.** No migration.

Client-only:
- `Prefs.livingBlobs: boolean` in `mova.prefs` (default `true`).
- In-memory: `awake` (session), per-blob tap cycle counter, play scheduler state, registry slots, and the BL7 cue on Today (reads the existing `saveEvent` like `GoalCard` does; never clears it — `GoalCard` keeps ownership of `clearWorkoutSaved()`).

---

## 12. How the blob gets its faces (technical)

- **Generation stays the library's:** `name = username`. Poses are data on top (eye scale, tilt, offset, ≈ 1–2 viewBox units of body offset). Eye contrast ≥ 4.5:1 for untinted poses (library guarantee).
- **Static path** (`<img>`): `blobatar(name, { expression })` bakes the pose. Used only on the start page.
- **Living path** (inline SVG, `animate="always"`): the pose is written as registered CSS custom properties; changing `expression` morphs via CSS transitions without remounting (React adapter keeps the inner markup stable). Structure:
  ```
  <svg viewBox="0 0 100 100" style="--mo-esx:…">                 ← pose vars
    <g class="mo-root mo-always [mo-expr]">                       ← morph timing
      <g class="mo-breathe"><g class="mo-bob">                    ← idle loops
        <g>body shapes</g>
        <g class="mo-eyes"> <g class="mo-eye">…</g> <g class="mo-eye">…</g> </g>   ← gaze writes here
  ```
- **Displayed pose** = tap reaction ?? play pose ?? data mood (in that priority), resolved in `LivingBlob`.
- **Our wrapper:** `<button|span><span data-blob-body>{svg}</span></button>`; BL3–BL8, lean and giggle tween `data-blob-body` (HTML, composited). Fixed box size, so hops never shift layout.
- **Not chosen:** own mouth/brows over the SVG; Rive/Lottie; `thinking` pose; writing the library's internal `--mo-gz-*` properties ourselves for sideways glances (undocumented, would break silently) – the lean covers horizontal neighbours.
- **Library version:** pinned to major 2 (spec 05).

---

## 13. Edge cases

| Case | Behaviour |
|---|---|
| No username / empty seed | plain `--surface-3` circle; no button, mood, play or gaze (Today: nothing in the header) |
| Recent list loading / error without cache | own mood `idle` |
| Stale cache (offline) | mood from cached data, like the ring (shared `useWeekCount`) |
| Week rollover at Sunday midnight | `useToday` changes → mood recomputes → BL2 |
| Workout deleted → goal no longer met | BL2 back to `idle`/`sleepy`; never a "sad" reaction |
| Goal changed in the goal sheet | recompute; BL2 when the sheet closes and the blob runs again |
| Tapped a sleepy blob, then reload | `awake` gone; sleepy returns (honest data) |
| Rapid tapping (10+) | giggle at most once per `rapidWindow`; never escalates |
| Tap starts a horizontal swipe | BL3c cancel, pager swipes |
| Crew with 1 member, or only 1 crew blob on screen | no play (nobody to look at); idle only |
| Crew list scrolled mid-scene | a blob leaving the screen pauses → scene cancelled, both back to data faces |
| Crew refresh changes a row's tag during a scene | the new data face applies after the scene (BL2) |
| Row tapped during a scene | member sheet covers Crew → paused → scene cancelled |
| CW6 starts during a scene | scene cancelled, BL8 runs; no new scene for `quietAfterInput` after CW6 |
| More blobs on screen than `maxRunning` | extra blobs hold a still pose and take no part in play; they get a slot when others leave the screen |
| Break group expanded/collapsed | its blobs register/unregister; play pairs stay within the group |
| Settings sheet over Me | Me's blob paused (gaze released); the sheet's blob runs |
| Summary → SAVE → Today | summary unmounts; Today's blob may cheer (BL7) via the save event |
| Save while Today is not visible | BL7 skipped, not delayed (spec 10 skip rule) |
| Reduced Motion or switch toggled mid-session | at once: loops stop, poses snap, play cancelled, gaze stopped; a running hop finishes (≤ 0.6 s) |
| Tab in background / app switched | paused (visibility); scheduler timers cleared and re-rolled on return |
| Mouse leaves the window | eyes return home (library) |
| Touch laptop / iPad with trackpad | gaze chunk loads when a fine hover pointer is reported (media query listener); touch input never drives the eyes |
| VoiceOver double-tap on a blob button | plays the reaction; nothing announced |
| `prefers-contrast: more` / forced colours | no blob change |
| 320 px Today header | text column shrinks (`min-w-0`); "TODAY" still fits next to 64 px |
| Desktop tiers | placement/size by spec 15; §6.4, §7, §8 apply unchanged |

---

## 14. Files (plan for the coder)

| File | Change |
|---|---|
| `src/components/Avatar.tsx` | New prop `expression?: Mood`; new size `hero` (64 px); static path only on the start page after this spec |
| `src/components/LivingBlob.tsx` | **New:** button or span wrapper, displayed-pose priority (§12), registry hookup (§8), tap reactions (§6.2), play handle, gaze hookup (§6.4), label/description (§9.1) |
| `src/features/blob/blobRegistry.ts` | **New:** shared `IntersectionObserver`, `visibilitychange`, `maxRunning` slots, running state per blob |
| `src/features/blob/mood.ts` | **New:** `Mood`, `PlayPose`, map to library expressions (4 imports + 2 glance poses from `idle`), pure `ownMood()`, `crewMood()`, `summaryMood()`, `RESTING_DAYS_OWN` |
| `src/features/blob/useOwnMood.ts` | **New:** gathers §5.2 inputs; `awake` session flag |
| `src/features/blob/crewPlay.ts` | **New:** play scheduler (§6.3); receives blob handles only, no crew data |
| `src/features/blob/blobGaze.ts` | **New, lazy chunk:** `useGaze` wrapper + `blobatar/gaze.css`, loaded only with a fine hover pointer |
| `src/features/workouts/useWeekCount.ts` | **New:** Today ring count extracted from `TodayPanel` (same rule), used by Today, Me, `useOwnMood` |
| `src/animations/blobMotion.ts` | **New:** GSAP builders BL3–BL8, lean, play giggle (normal + reduced) |
| `src/lib/motion.ts` | `sequence.blob` (§6.1) |
| `src/styles/blob.css` (or `index.css`) | `.blob-paused`, `.blob-still` + a comment on the library-timing exception (§6.0) |
| `src/lib/prefs.ts` | `livingBlobs` (default true) |
| `src/features/today/TodayPanel.tsx` | Header row with `LivingBlob size="hero"`; uses `useWeekCount`; BL7 |
| `src/features/me/MePanel.tsx` | `LivingBlob size="xl"` with own mood |
| `src/features/profile/ProfileSheet.tsx` | `LivingBlob size="xl"` (`idle`); DISPLAY group with the switch |
| `src/features/crew/CrewRow.tsx`, `CrewBreakGroup.tsx`, `CrewNamesOnly.tsx`, `PrivateLine.tsx` | Living non-interactive blobs: rows with `crewMood(...)`, others `idle`; registered as play participants per list |
| `src/features/crew/CrewPanel.tsx` / `CrewTotals.tsx` | Mount `crewPlay`; BL8 next to CW6 |
| `src/features/crew/MemberSheet.tsx` | `LivingBlob size="l"` with crew mood |
| `src/features/invites/InvitesSheet.tsx` | Living `xs`, `idle` |
| `src/features/workouts/SummaryPage.tsx` | Header row with `LivingBlob size="l"`, `summaryMood`, BL7 (header only; spec 14's action bar untouched) |
| `src/features/auth/WelcomeView.tsx`, `LiveBlobatar.tsx` | BL9; gaze on both |
| `src/features/landing/demoBlobs.ts`, `DemoBlob.tsx` | Fixed poses (Q10) |
| `src/features/dev-ui/ComponentSections.tsx` | Avatars section: all poses incl. glances × sizes (static + living), reaction playground, mood-rule table with fake inputs, a play stage (8 fake rows, "play now" button, scene picker), gaze demo, running-blob counter, slow-mo toggle (library `.mo-slow` + GSAP timescale), a 16-blob stress grid for the CPU measurement |

No `supabase/` files. No new route → `LINKS.md` unchanged.

---

## 15. Acceptance criteria

**Character and data**
1. [ ] Only `idle`, `happy`, `sleepy`, `wink`, `surprised` are imported from `blobatar/expression` (grep); the glance poses are built from `idle`. No tinted pose anywhere.
2. [ ] Own mood follows §5.2 exactly (`/dev/ui` fake inputs and device): goal met → happy; trained today → happy; 7+ days and 0 this week → sleepy; never trained → idle; loading → idle.
3. [ ] Today ring count and own mood use the same `useWeekCount`.
4. [ ] Crew data faces come only from the displayed tag and "Goal met" (code review). Names-only, private line, taking-a-break and old-week caches show `idle`. No sleepy on Crew.
5. [ ] Summary: closed week / 0 sets → idle, no cheer; records → wow then happy.
6. [ ] Shape and colour identical in every pose, including glances (8 seeds in `/dev/ui`).
7. [ ] No gold on or around any blob.

**Play (Q4)**
8. [ ] `crewPlay.ts` imports no crew data types and receives only blob handles (code review).
9. [ ] Scenes only on Crew, only between neighbours in the same list, one at a time, first after 4–8 s, then every 8–20 s; each ≤ 3.5 s; always start with a glance (or lean) and end on the data face.
10. [ ] Play faces are only `glanceUp`, `glanceDown`, `happy`, `wink`, `wow`; never `sleepy` (grep + `/dev/ui` play stage).
11. [ ] Play behaves the same for own row, friends, taking-a-break, private line and names-only view (same weights, no branching on member type in code).
12. [ ] No scene within 2 s after a tap, scroll or swipe; none during CW6; a scene is cancelled when its blobs pause.

**Motion**
13. [ ] BL1–BL11 match §6 (slow-mo review); our motion touches only the wrapper's `transform`; no raw durations/curves outside `motion.ts`/`tokens.css` except the library's own CSS/JS (§6.0).
14. [ ] No entrance animation on Today, Me or Crew; BL7 at most once per save, BL8 at most once per week per device.
15. [ ] Rapid taps never queue or escalate; a tap that turns into a horizontal swipe cancels and the pager swipes.
16. [ ] Reduced Motion on: no blob moves (idle, hop, wiggle, play, gaze all off); poses still change instantly on tap.
17. [ ] Animated blobs off: same as 16; takes effect at once without reload.

**Eye-follow (Q12)**
18. [ ] With a mouse: the eyes of Today, Me, Settings, member sheet, summary and Welcome blobs follow the pointer smoothly; crew rows and small avatars do not.
19. [ ] On the iPhone the `blobGaze` chunk is never requested (Network tab); touch never moves the eyes.
20. [ ] Pointer still → no rAF callbacks from the gaze (Performance panel); paused blob → eyes go home; switch off / reduced motion → no eye movement.

**Performance**
21. [ ] Entry chunk ≤ +4 KB gzip (table in the PR); gaze chunk size reported; no new dependency.
22. [ ] Only on-screen blobs of the committed tab run; never more than `maxRunning` (debug counter in `/dev/ui`): Today ↔ Crew ↔ Me swipes, Settings over Me, member sheet over Crew, Crew scrolled.
23. [ ] iPhone, Safari Timeline, 10 s idle: Today ≤ 5 % average CPU, Crew (all visible blobs running, play on) ≤ 10 %, no long tasks; ≈ 0 % with the switch off. App in background → paused. Final `maxRunning` value written into the PR and the review.
24. [ ] Pager swipes and Crew scrolling stay smooth with blobs on.
25. [ ] Today header height at 375 px unchanged (screenshot before/after).

**Accessibility**
26. [ ] VoiceOver: Today reads "Your blob, button, Tap for a little reaction." once; SVG silent; reactions and play not announced; Crew row labels unchanged.
27. [ ] Keyboard: Tab reaches blob buttons, Enter/Space plays the reaction, focus ring only for keyboard focus.
28. [ ] Every data face has its text twin on the same screen (§10.1, screen by screen).

**Compatibility**
29. [ ] Summary blob only in the header; spec 14's sticky action bar untouched.
30. [ ] Nothing in medium/expanded layouts is decided beyond §3 (sidebar avatar), §6.4, §7, §8 (spec 15).

---

## 16. Test checklists (staging)

### 16.1 iPhone

- [ ] T1 Today: your blob sits next to TODAY, breathes and blinks softly; the header is not taller than before.
- [ ] T2 Tap it: small hop and a happy face; again: wink; three fast taps: a little wiggle. It always calms down by itself.
- [ ] T3 Start a swipe on the blob: no hop, the page swipes to Crew.
- [ ] T4 Save a workout: back on Today the blob hops once with a happy face (with the gold ring burst if the goal was reached).
- [ ] T5 Me: the big blob has the same face as on Today and moves.
- [ ] T6 Settings: the blob moves; Me's blob behind the sheet is still. Turn "Animated blobs" off: every blob stops (Today, Me, Crew) but keeps its face.
- [ ] T7 iOS Reduce Motion on: no blob moves anywhere, no play; faces still change on tap.
- [ ] T8 Crew faces: PR / ON FIRE / BACK AT IT / Goal met look happy, NEW winks, everyone else normal; nobody looks sleepy. All blobs on Crew breathe and blink.
- [ ] T9 Crew play: stay on Crew for a minute without touching. Now and then two neighbours look at each other, sometimes one winks, looks surprised or both giggle, then they go back. It feels funny, not busy; it never looks sad or sleepy; the faces after a scene are the same as before.
- [ ] T10 Scroll Crew or tap a row during a scene: the scene stops at once, nothing jumps.
- [ ] T11 Taking-a-break group (expanded) and "Also in the crew": those blobs move and play like the others (the line's blobs lean towards each other).
- [ ] T12 Member sheet: the friend's blob moves and reacts to taps; Crew behind is still.
- [ ] T13 Summary: the blob next to WORKOUT DONE. cheers once; with a record "wow", then happy. Closed week: no cheer. SAVE bar unchanged.
- [ ] T14 Sleepy (test account, no workout for 7+ days): sleepy on Today and Me; one tap wakes it for the visit.
- [ ] T15 Leave MOVA on Crew for two minutes, phone in hand: it does not feel busy, the phone does not get warm.
- [ ] T16 Start page (logged out): some demo blobs smile or wink, none move after the pop.
- [ ] T17 VoiceOver on Today: "Your blob, button" with the hint; reactions silent.

### 16.2 Desktop with a mouse (Q12)

- [ ] D1 Today and Me: move the mouse around; the blob's eyes follow smoothly; with the pointer on the blob it looks straight at you; mouse out of the window: eyes go back to the middle.
- [ ] D2 Crew rows: eyes do not follow the mouse; play still happens.
- [ ] D3 Turn "Animated blobs" off (or OS reduce motion on): the eyes stop following.
- [ ] D4 Mouse still for a while: the blob only breathes and blinks; nothing else runs.

---

## 17. Build order

1. `Avatar` `expression` + `hero` size; glance poses in `mood.ts`; `/dev/ui` Avatars section with all poses (static + living) and slow-mo. **Quality gate: the advisor checks the poses at 24/40/56/64/96 px on the iPhone before step 3** — the faces must read calm, not cartoonish, and the glances must read as "looking at the neighbour", not sad or sleepy (else the §5.5 fallback).
2. `mood.ts` pure functions + `useWeekCount` extraction (Today unchanged) + `useOwnMood`; `/dev/ui` mood table.
3. `blobRegistry` + `LivingBlob` (pause/still rules, cap), `prefs.livingBlobs`, `.blob-paused`/`.blob-still`, tokens, BL3–BL6. **Measurement checkpoint:** `/dev/ui` 16-blob stress grid on the iPhone (Safari Timeline) → set `maxRunning`.
4. Today header, Me header, Settings blob + DISPLAY switch; BL7 on Today.
5. Summary header blob + BL7/§5.4; Welcome BL9.
6. Crew living blobs with data faces (rows, break group, private line, names-only), member sheet, Invites, BL8 with CW6.
7. Crew play (`crewPlay.ts`) + `/dev/ui` play stage.
8. Eye-follow (`blobGaze` lazy chunk) + desktop check.
9. Start page poses (Q10).
10. Measurements (§7, chunk table, Timeline on Today and Crew), reduced-motion and VoiceOver pass, checklists §16 → review → `staging` → release **1.5.0** (MINOR).

---

## 18. Sources

**Library (in repo):** `node_modules/blobatar/README.md` (expressions, animation modes, "a blob grows no mouth", reduced-motion behaviour, "Following the pointer", sizes) · `node_modules/blobatar/src/expression.ts` (pose data, `Expression` as a plain object, untinted vs tinted) · `node_modules/blobatar/src/motion.css` (idle timings, morph 300/400 ms, reduced-motion rule, cost notes) · `node_modules/blobatar/src/gaze.ts` + `gaze.css` (fine-pointer and reduced-motion gates, pursuit 110 ms, parking, write threshold, travel via one route only) · `node_modules/blobatar/src/react.tsx` (stable markup across pose changes) · [blobatar on GitHub](https://github.com/Alain00/blobatar)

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
- Emil Kowalski design-engineering skill (`.claude/skills/emil-design-eng`): frequency rule, wrapper transforms, CSS over JS under load, hover/fine-pointer gating, reduced motion = fewer, not zero
