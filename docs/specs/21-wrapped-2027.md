# Spec 21 – Wrapped, 2027 edition

> Status: **Approved (user, 2026-12-29).** All questions in §0 are decided as recommended: look C, Q2 to Q8 yes.
> Author: advisor · Date: 2026-12-29 · Branch: `feature/wrapped-2027` (from `staging`, 1.9.2)
> Mockup: `docs/design/21-wrapped-2027-mock.html` (open in a browser; three looks side by side)
>
> **Extends spec 09.** Everything not mentioned here stays as in spec 09 (player, engine, seed, demo, share technique, window, purge, accessibility) and spec 15 §5.8 (story card on large screens). The rules of `docs/wrapped-guide.md` §3 hold except where §0 asks to change one.
>
> **What the user asked for** (`docs/NEXT.md`): a new look for the 2027 edition (animations, colours, slides, small delights) and cardio in Wrapped. Everything more concrete below is the **advisor's proposal**, not a user wish.
>
> Dropped by the user, not in this spec: Wrapped swipe-down, JSON validator extension, homescreen icon. The validator only learns the new fields it needs to accept the new slides.

---

## 0. Questions (all answered 2026-12-29: as recommended)

| # | Question | Recommendation | Why |
|---|---|---|---|
| Q1 | **Which look?** A "Track": black and chalk, big rings. B "Chalk poster": light paper, black type, stamps. C "Colour chapters": one deep colour per chapter, big flat shapes | **C** | You named colours as part of the new look, and C is the one that looks like a new edition at first glance. Gold stays the brightest thing on screen. A is the fallback if the palette should stay as it is |
| Q2 | **Rule change: may Wrapped use more colours?** Today gold is the only hue in MOVA. C needs four more, in Wrapped only. (B needs a different exception: large light areas, forbidden by spec 01 §3.2.1 #11. A needs none) | **Yes, inside the Wrapped player and its share images only.** The rest of the app stays black, chalk and gold | You agreed on 2026-12-22 to palettes per Wrapped theme as a direction (wrapped-guide §4), but the colour rule in PLAN §4.2 was never changed, so it needs a clear yes |
| Q3 | **Who sees the new look, and when?** Wrapped 2026 is open right now, until 31 January | **Hold it back.** The year 2026 keeps today's look to the end; the new edition starts with the year 2027, on 1 December 2027 | A story somebody has already watched should not change halfway through its window |
| Q4 | **When does the code go live?** | **As soon as it is approved on staging**, hidden until December. You test it with `/wrapped/preview` | No branch that ages for eleven months. Note: the preview needs no login, so anyone who knows the link can see the new look early |
| Q5 | **Rule change: up to 12 slides instead of 10?** | **Yes, for this edition** | Somebody who lifts and does cardio fills 10 slides with the main topics. With 10, cardio would randomly push out things like the heaviest lift |
| Q6 | **Cardio slides as in §4.2?** Total time, distance of your main activity or your longest one (gold), and activities or months | **Yes** | Each shows only if it fits the person. The favourite-exercise slides become strength-only, so "Running" does not appear twice |
| Q7 | **Crew: also show cardio hours together?** Rounded down to 10 hours, only when at least 3 sharing members logged cardio. The kg total gets the same protection | **Yes** | Without that check, "crew cardio" could be one single person's cardio (§7.3) |
| Q8 | **Small delights as in §5.3?** The year rolls from 2026 to 2027, your own blob greets you, a gold burst on records, five blobs giggle on the crew slide | **Yes, all four.** The five crew blobs are **made up**, not your friends' | Giggle was your favourite scene. Real blobs are drawn from usernames, which would break "no names" and would need more data from the server |

**Answers (user, 2026-12-29):** Q1 look C. Q2 yes, colours in Wrapped only; colour themes for the whole app, chosen in Settings, are an idea for another time (`docs/NEXT.md`). Q3 the new look starts with the year 2027. Q4 to Q8 yes. The schedule (SQL first) is fine.

The spec below is therefore final. §3.5 stays for the record only.

---

## 1. Goal and scope

**Goal:** in December 2027 every member gets a Wrapped that looks new at first glance, tells a good story for lifters, for people who only do cardio, and for people who do both, and has a few small surprises. The 2026 edition stays exactly as it is.

| In | Out |
|---|---|
| Editions: look, slides and rules chosen by the reviewed year | A new story engine, video, sound, autoplay |
| Cardio stats, slides, recap tile and share images | Pace or speed slides, GPS, maps, routes, calories |
| New chapter colours, one background shape per chapter, new transitions, four delights | Colours anywhere outside Wrapped |
| Crew cardio hours, stricter crew kg | Names, ranking, percentages, real crew blobs |

**Data model:** no table or column change. One migration replaces the two Wrapped functions (§7). **RLS:** no policy change (§7.4).

## 2. Editions and timing

### 2.1 Which year gets which look

An **edition** is a complete set of slides, themes and rules. The edition for a story is the newest one whose year is not after the reviewed year.

| Reviewed year | Window | Edition |
|---|---|---|
| 2026 | open now, until 31 Jan 2027 | 2026 (today's files, unchanged) |
| 2027 | 1 Dec 2027 to 31 Jan 2028 | 2027 |
| 2028 | from 1 Dec 2028 | 2027, until a newer one exists |

So a release in the coming weeks changes **nothing** for members. The rule depends on the reviewed year, not on today's date, so January 2028 still shows the 2027 edition. The demo (fewer than 3 workouts) uses the same rule.

### 2.2 Testing on the iPhone outside the window

- `/wrapped/preview` works all year. The edition follows its existing **Year** field; a new **EDITION 2026 / 2027** control sets that year.
- Direct link for the iPhone: `https://mova-vm-staging.vercel.app/wrapped/preview?year=2027`. `useSlideParam.ts` currently replaces all URL parameters when the slide changes, so it must keep `year`; otherwise a reload falls back to 2026.
- Without the parameter the default year stays as today. The existing phone check (fixed date 16 Dec 2026) therefore still covers the **old** edition and must show 0 different pixels.
- **Not testable before 1 December 2027:** the real `/wrapped` in the new look with real data. The server refuses the year 2027 until 30 Nov 2027, 10:00 UTC. The preview, §9 and the check on 1 December (§12) cover this.

## 3. Look (C "Colour chapters")

### 3.1 Chapters

Colour means **where you are in the story**. Slides of one chapter share a colour; crossing into the next chapter changes it. The colour is never random.

| Chapter | Slides | Token | Value | Chalk text | Gold | Shape behind the text |
|---|---|---|---|---|---|---|
| `start` | intro, workouts, rhythm, outro | `--wrapped-clay` | `#a8401f` | 5.3 : 1 | 4.0 : 1 (large only) | Rising disc |
| `strength` | volume, holds, exercises, muscle groups, heaviest lift | `--wrapped-plum` | `#6a2346` | 9.3 : 1 | 7.0 : 1 | Weight plate |
| `cardio` | all cardio slides | `--wrapped-teal` | `#0f5c63` | 6.6 : 1 | 5.0 : 1 | Running-track lanes |
| `medal` | records, streak, goal weeks, first workout | `--bg` | unchanged | as today | as today | None: black, so gold has the stage |
| `crew` | crew | `--wrapped-indigo` | `#3a3a8c` | 8.4 : 1 | 6.3 : 1 | Two hills |

Contrast is calculated from the hex values. The build confirms it, and the user may fine-tune the colours on the iPhone as long as chalk stays at 4.5 : 1 or more and gold at 3 : 1 or more.

### 3.2 Colour rules (amend PLAN §4.2 and spec 01 §3.2 after approval)

1. The four tokens live in `tokens.css` and are used only inside the Wrapped player and its share images. Not on the Today card, not in the showcase.
2. On a coloured chapter all text is chalk (`--text-hi`). `--text-mid` and `--text-low` fail AA on clay, so both resolve to chalk there; hierarchy comes from size.
3. Shapes are **darker** than their background (22 % black mixed in), so text contrast only improves where they overlap.
4. Gold keeps its meaning and its limit: at most one gold element per slide, only with `gold: true`. DONE stays the only chalk-filled button.
5. Fonts, type steps, grain and `fit.ts` are unchanged.

### 3.3 Two traps in the current code

The wrapped-guide says that a palette attribute on the frame is enough. The code says otherwise:

- `--primary-10` to `--primary-90` are mixed with `--bg` on `:root` (`tokens.css`). Changing `--bg` further down does **not** recalculate them, so bars and progress would keep the old mix. The chapter block must set every token it needs itself: `--bg`, `--surface-1`, `--text-mid`, `--text-low`, `--primary-20`, `--primary-60` (75 % chalk on colour, so bars stay above 3 : 1) and `--line`.
- `readPalette()` (`share/kit.ts`) and `tokenColor()` (`layouts/entrance.ts`) read colours from an element added to `document.body`, outside the frame. Both need the chapter, or share images come out black and gold fades start from the wrong colour.

### 3.4 Shapes

One SVG per chapter behind the slide, `aria-hidden`, no pointer events. The path data lives in one file that both the SVG and the share canvas (`Path2D`) use. Shapes are decoration: they never show a number and never look like a map or route.

On the story card (spec 15) only the card is coloured; the window around it stays `--bg`.

### 3.5 If the user picks another look

| | A "Track" | B "Chalk poster" |
|---|---|---|
| Rule change | None | Large chalk areas in Wrapped (glare at night is the known drawback) |
| Colours | None new; §3.1 has no colours, only the ring positions | None new. Gold on chalk is only about 1.3 : 1, so gold appears only as a filled stamp with black text |
| Shape | One set of rings through the whole story, turning and zooming per slide | Tilted stamps and cropped giant type |
| Slide change (E1) | Rings turn and scale, no colour panel | Hard paper slide |
| Unchanged | §2, §4, §5.3, §6 to §12 | same |

## 4. Slides (English copy)

Three stories come out of one catalogue: **strength only** never sees a cardio slide; **cardio only** gets workouts, rhythm, cardio, records and crew without empty kg slides; **both** get one part of each. Order is file order. Selection rules are spec 09 §5.2 with `maxSlides` 12.

### 4.1 Kept or changed

| Slides | Change against 2026 |
|---|---|
| `intro`, `total-workouts`, `training-days`, `months`, `weekday`, `total-lifted`, `total-reps`, `holds`, `muscle-groups`, `heaviest-lift`, `streak`, `goal-weeks`, `first-workout` | Same conditions, groups, priorities and gold. New chapter. Fresh copy where listed in §4.3 |
| `favorite-exercise`, `top-exercises` | Read the new strength-only stats `favoriteStrength` and `topStrength` |
| `records` | Copy without "last" (a banned word today) that also fits cardio records |
| `outro` | Up to 4 tiles in this order: WORKOUTS, KG LIFTED, CARDIO, RECORDS. An empty one is left out, and DAYS fills a free place |

### 4.2 New: cardio (chapter `cardio`, after `heaviest-lift`)

| id | Layout | Condition | Group / priority | Gold | Hero and unit |
|---|---|---|---|---|---|
| `cardio-time` | big-number | `cardioSessions` ≥ 3 | – / 3 | no | "96:40" HOURS OF CARDIO; under one hour "45" MIN OF CARDIO |
| `cardio-distance` | big-number | `topCardioDistance.sessions` ≥ 3 | `cardio-far` / 2 | no | "612.4" KM, or "18 400" M for swimming and rowing |
| `cardio-longest` | big-number | `topCardioDistance.sessions` ≥ 3 and `longestCardio` exists | `cardio-far` / 2 | yes | "21.10" KM |
| `cardio-mix` | ranking | `cardioActivities.length` ≥ 2 | `cardio-detail` / 1 | no | Activities with their time |
| `cardio-months` | chart | `cardioSessions` ≥ 12 | `cardio-detail` / 1 | no | 12 bars, minutes per month, chalk highlight on the best month if there is one clear winner |

Rules: time uses the app's total format h:mm (`totalTimeParts` in `cardio/format.ts`), distances use `distanceParts`. Distances of different activities are **never added** (spec 12). A cardio entry is never called a set. The treadmill flag is never read. No pace slide: a best pace is not a record in MOVA (spec 12 Q7).

### 4.3 Copy

Titles appear in capitals. Variants are separated by " / ". Copy can be changed later in JSON.

| Slide | Title | Subtitle |
|---|---|---|
| `intro` | Your {{year}} | Every session left a mark. / Let's play it back. |
| `total-workouts` | You kept coming back. / That's a rhythm. | {{trainingDays\|day\|days}} with training. |
| `months` | Twelve months of you. | {{strongestMonth.month}} was the big one. (variant without subtitle on a tie) |
| `total-lifted` | You moved that. | About {{volumeComparison}}. / Rep by rep. |
| `favorite-exercise` | Your go-to lift. | {{favoriteStrength.sessions\|session\|sessions}}. |
| `cardio-time` | Heart rate up. / Breathe in. Go. | {{cardioSessions\|session\|sessions}} of cardio. |
| `cardio-distance` | {{topCardioDistance.name}}. | About {{distanceComparison}}. / Your most logged distance sport. |
| `cardio-longest` | Your longest: {{longestCardio.name}}. | {{longestCardio.date}}. You went the distance. |
| `cardio-mix` | How you moved. | – |
| `cardio-months` | Your engine, month by month. | – |
| `records` | {{recordsCount\|new record\|new records}}. | Your best got better. |
| `crew-all` (kg ≥ 1 000 and hours ≥ 10; priority 3) | Together. | More than {{crew.liftedKg}} kg lifted and {{crew.cardioHours}} hours of cardio. |
| `crew-kg` (2) | Together. | The crew lifted more than {{crew.liftedKg}} kg. |
| `crew-cardio` (2) | Together. | More than {{crew.cardioHours}} hours of cardio. |
| `crew` (1) | Together. | Better in good company. |
| `outro` | See you in {{nextYear}} | Keep showing up. |

All four crew slides are in group `crew` (at most one shows), use `crew.workouts` ≥ 10 as hero "CREW WORKOUTS", and keep the footnote "Crew members who share. Rounded down."

`distanceComparison` works like `volumeComparison` (seeded, count between 2 and 500): marathons (42 195 m) and laps of a running track (400 m).

## 5. Flow, gestures, animation

### 5.1 User flow

Unchanged from spec 09 §2.2: Today card → `/wrapped` → slides → SHARE on any slide → outro → REPLAY or DONE. The Today card does not change.

### 5.2 Gestures and button alternatives

**No new gesture.** Tap zones, swipe, ‹ ›, keyboard, ✕, DONE, REPLAY and SHARE as in spec 09 §7. The blobs inside slides do **not** react to taps: a tap there means "next slide", and one gesture must keep one meaning.

### 5.3 Animations

W1 to W13 (spec 09 §8) stay, with these additions. Tokens go into a new block `sequence.wrapped2027` in `motion.ts`; durations and eases are existing tokens. The interruption rule holds: any navigation jumps running animations to their end. Entrances play once per playthrough.

| # | What | Trigger | Properties | Duration, easing | Reduced motion |
|---|---|---|---|---|---|
| E1 | **Chapter change** | Next or previous slide has another chapter | A full panel in the new colour slides in from the travel direction: `transform` 100 % → 0. The text change W2 runs on top and starts at the same time | `slow` 0.4 s, `drawer` | Colour crossfades, opacity `fast` |
| E2 | **Shape** | First slide of a chapter; next slide of the same chapter | First: scale 0.92 → 1 and opacity. Then: the shape glides to its next position (`transform`), so the background feels continuous | First `slow`, `snappy`; then `slow`, `soft` | Opacity `fast`; no movement between slides |
| E3 | **Track lanes** (instead of E2's first step, chapter `cardio`) | First cardio slide | 4 lanes draw, stroke 0 → 100 %, 0.05 s apart | `emphasis` 0.6 s, `snappy` | Lanes visible at once, opacity `fast` |
| E4 | **Year roll** (delight) | Intro, first view and REPLAY | Digits that differ from the year before roll up inside a mask, `translateY`. Both years come from the data | `emphasis`, `snappy`, starts after 0.3 s | Final year at once |
| E5 | **Own blob greets** (delight) | Intro | Existing cheer of `LivingBlob` (hop, happy face) | Existing BL7 values, after the year roll | Happy face without the hop |
| E6 | **Gold burst** (delight) | `records`, once per playthrough, after the gold colour has landed | Light ring and 7 sparks as on the goal ring (G3): `scale`, `transform`, `opacity` | G3 values from `sequence.progress` | None; the medal is simply gold |
| E7 | **Crew giggle** (delight) | Crew slide, 0.3 s after its entrance, once per playthrough | Five blobs lean to their neighbour, then all giggle in a wave (rotation 0, 7, −7, 5, −5, 0°, 0.08 s between blobs), happy faces, then back to idle | At most 3 s; values of `sequence.blob.play` | No scene; five still, happy blobs |
| E8 | **Outro tiles** | First view of the outro | As W11; the tiles use the darker chapter tone | As W11 | As W11 |

Reading comes first: titles are readable within about 1 s and never wait for E3, E6 or E7. SHARE is prepared after the slide's text and numbers have settled; it does not wait for E7.

**Not animated on purpose:** header and buttons, revisited slides, the Today card, anything in an endless loop except the known idle breathing of living blobs, which the existing setting "Animated blobs" switches off (spec 16 §9.2).

Themes (seeded per person) keep varying the text entrance: `rise`, `wipe`, `split`. No new entrance style.

### 5.4 Crew blobs

- Always **five**, whatever the number of members, so the picture says nothing about the crew's size.
- Fixed invented seeds with a hyphen (`wrap-…`). Usernames cannot contain a hyphen (check in migration `20261217000100`), so a seed can never be a real member's blob.
- `aria-hidden`; the scene gets no crew data. A small Wrapped-only builder reuses the poses and tokens of `blobMotion.ts`, whose `buildScene` handles exactly two blobs.
- Amends spec 16 D1 (play only on Crew) and D4 (the Wrapped intro avatar is still).

## 6. Share images

As spec 09 §6.7 (1080 × 1920, canvas, prepared before the tap, no name or avatar), plus:

- Background and shape of the slide's chapter, drawn in their final position.
- **No blobs at all**, also not the invented ones: in a chat they would look like real members.
- Cardio values use the same formatted text as the screen.
- Brand band "MOVA" and "WRAPPED <year>" in chalk on every colour. PREVIEW mark as before.

## 7. Data

### 7.1 One migration, additions only

`<date>001300_wrapped_cardio.sql` replaces both functions in place (`create or replace`, copies of the **latest** versions: `get_wrapped_stats` from `20261222000900_cardio.sql`, `wrapped_crew_stats` from `20261222000700_wrapped.sql`). No existing key is renamed, removed or redefined, except the stricter crew kg in §7.3. The window guard and the grants stay the same.

**Compatible with released 1.9.2:** its `parseStats` ignores unknown keys, so production keeps working on the shared database. The new client in turn accepts answers and device caches **without** the new keys: every new stat is optional and counts as "not there". This matters because the page reads cached stats without checking them again (`useWrappedStats.ts`). A malformed new key is treated as missing and never breaks the whole Wrapped.

### 7.2 New keys of `get_wrapped_stats` (own rows only)

| Key | Content |
|---|---|
| `totalCardioSec`, `cardioSessions` | Time of all cardio entries; number of workouts with cardio |
| `monthlyCardioMin` | 12 numbers, minutes per month |
| `strongestCardioMonth` | `{ month, minutes }`, null on a tie or without cardio |
| `cardioActivities` | Up to 5 `{ name, sessions, durationSec }`, most time first |
| `topCardioDistance` | `{ name, metric, sessions, distanceM }`: the activity with the most sessions that have a distance (ties: more distance, then name). Null without distances |
| `longestCardio` | `{ name, metric, distanceM, date }`: the longest single entry of **that same** activity, so a bike ride never competes with a run |
| `favoriteStrength`, `topStrength` | Like `favoriteExercise` and `topExercises`, without cardio. The old keys still include cardio and stay as they are for the 2026 edition |

Checked in the code: `recordsCount` already includes cardio records (longest distance, longest time) through `recent_records`. Workouts, days, months, weekdays, streak and goal weeks already count cardio workouts.

### 7.3 Crew totals (`wrapped_crew_stats`)

- New key `cardioHours`: cardio hours of sharing members, rounded **down to 10**. It is 0 unless **at least 3 of them logged cardio in that year**. Three members with workouts are not enough: if two of them only lift, the "crew" hours would be one person's.
- `liftedKg` has this gap today: 3 sharing members of whom only one lifts gives that person's kg, rounded to 1 000. It becomes 0 unless at least 3 of them lifted. In 1.9.2 the crew slide then simply appears without kg. **This is the only change members could notice in the running 2026 window.**
- Unchanged: null for callers who do not share, null below 3 sharing members, private members never counted, no names, no split by activity, no distance.
- Honest limit: with 3 contributors, one very active person can still make up most of a total. Rounding hides exact values, not that. Sharing members already see each other's weekly cardio on Crew (spec 12 Q6).

### 7.4 RLS impact

No policy, table or grant changes. `get_wrapped_stats` stays security invoker (own rows through RLS), `wrapped_crew_stats` stays security definer with reciprocity. The new keys read no body weight, no times of day, no notes and not the indoor flag; the source scan in the smoke test gets `indoor` added.

## 8. Edge cases

| Case | Behaviour |
|---|---|
| Cardio only | No kg, reps, lift or muscle slides; outro shows WORKOUTS, CARDIO, RECORDS, DAYS |
| Strength only | No cardio slide, no teal chapter, no CARDIO tile |
| Lifter with 1 or 2 runs | No cardio slides; the CARDIO tile in the outro still counts them |
| Cardio without distance (HIIT, stair stepper) | `cardio-time`, maybe mix or months; no distance slide |
| Swimming or rowing as main distance | Metres |
| 45 minutes in total | "45 MIN OF CARDIO", never "0:45" |
| 1 000 km and more | "1 204" KM, no decimals (existing format); type fitting as today |
| Count-up of a time | Uses the **final** unit from the start, so the label never switches from MIN to HOURS while counting |
| Own activity with a long name | Shown (own Wrapped), fitted or cut with an ellipsis; not in crew totals |
| Crew without 3 cardio people | Slide without hours |
| Nothing but kg from fewer than 3 people | Slide without kg |
| Going back across chapters | E1 runs in the other direction; the entrance does not replay |
| Fast tapping through chapters | Panels jump to their end; the right colour is always the last one |
| "Animated blobs" off, or Reduced Motion | Five still, happy blobs; no scene, no hop |
| Old cache on the device after the update | New stats count as missing; the refresh fills them |
| Migration not run yet, new client live | Same as above; nothing breaks |
| Landscape phone, 375 × 667 | Every slide fits without scrolling; the crew blobs move beside the text or get smaller |
| `prefers-contrast: more` | Shapes hidden, colours stay |

## 9. Tests

**SQL.** The window for 2026 is open **until 1 Feb 2027, 12:00 UTC**. If the migration is ready by then, everything is tested through the real functions with `p_year = 2026`. That is why SQL is the first build step.

**After that date the functions refuse**, so the smoke test gets a second path: it reads the deployed function with `pg_get_functiondef`, creates a copy in `pg_temp` with only the "closed" exception replaced, runs the checks on the copy and rolls back. It first checks that the replacement matched exactly once, so it cannot silently test the wrong thing. No bypass is ever deployed. *(Not verified: that the `authenticated` role may call a `pg_temp` function on Supabase. The first run shows it.)*

| Check | Expect |
|---|---|
| Existing Wrapped and CA10 checks | Pass; W3 updated to four crew keys, `indoor` added to the W5 scan (both snippet files) |
| Every 1.9.2 key before and after the migration | Same values (crew kg: same with 3 or more lifters, otherwise 0) |
| Run + ride + swim + plank | Cardio keys correct, plank not in cardio, longest entry from the top activity |
| Strength-only and cardio-only user | Cardio keys 0, null or empty; strength keys null or empty |
| 3 sharing members, 2 with cardio | `cardioHours` 0; with 3: a multiple of 10 |
| Private member with cardio | Not counted; caller who does not share: null |

**Unit tests** (`npm test`): edition per year (2026, 2027, 2028); old stats without the new keys; one malformed new key; time and distance formats including the count-up; chapter for every slide; every persona with several seeds stays within 12 slides and starts and ends correctly.

**Fixtures:** new personas `runner` (cardio only) and `mixed` (both; also the 2027 demo). `beast` gets cardio for the longest texts.

**Browser, run by Claude locally:** phone check of `/wrapped/preview` against v1.9.2 with 0 different pixels for the 2026 edition; the 2027 edition for every persona at 375 × 667, 390 × 844, landscape and the story card, normal and reduced motion; share images of every layout and chapter.

## 10. Performance and bundle

- No new dependency. All 2027 code stays in the lazy Wrapped chunks: together **≤ +8 kB gzip** against v1.9.2; the `/today` entry **≤ +0.3 kB**. `npm run bundle-size` measures the entry only, so the lazy chunks are compared from the Vite build output.
- Only `transform` and `opacity` move, except the track lanes and the medal ring (SVG stroke, short). No blur, no filters, no animated grain.
- At most two colour panels and one shape are mounted at a time. The crew scene is cancelled when the slide changes; its blobs count towards the existing limit of 16.
- iPhone goal: no visible stutter in E1 while tapping quickly.

## 11. Files and build order

| Step | Files | Commit |
|---|---|---|
| 1 SQL | New migration, both smoke-test snippets, `database.types.ts` if needed | `feat(db): cardio in the wrapped stats` |
| 2 Editions | `wrapped/editions/2027/{slides,themes}.json`; `engine/{config,types,validate}.ts`, `demo.ts`, `WrappedPage`, `WrappedCard`, `WrappedPreviewPage`, `useSlideParam`. The files in `wrapped/` stay and are the 2026 edition | `feat(wrapped): editions by reviewed year` |
| 3 Cardio | `engine/{stats,format,template,story}.ts`, `wrapped/fixtures.json`, unit tests | `feat(wrapped): cardio slides` |
| 4 Look | `tokens.css`, new `chapters.ts` and `shapes.ts`, `WrappedPlayer`, layouts | `feat(wrapped): chapter colours and shapes` |
| 5 Motion | `motion.ts`, `entrance.ts`, new `crewScene.ts`, `Intro` | `feat(wrapped): 2027 transitions and delights` |
| 6 Share | `share/{kit,render,brand}.ts`, `share/draw/layouts.ts` | `feat(wrapped): chapter colours in share images` |
| 7 Docs | `LINKS.md` (`?year=`), `decisions.md`, wrapped-guide §2 to §4, PLAN §4.2, notes in specs 01, 09 and 16 | `docs: wrapped 2027` |

Edition files are complete sets, not patches over the base files as the guide suggested. A change for 2027 can then never leak into 2026.

## 12. Release plan

1. Approval, then steps 1 to 6. The user runs the migration and the smoke test **before** the new client reaches staging, if possible before 1 Feb 2027.
2. Advisor review, local checks (§9), then staging. During the window the user also opens the real `/wrapped` once: it must look exactly as before.
3. iPhone test with the preview link (§13). Release as a MINOR version (1.10.0 if nothing else ships first).
4. **November 2027:** look through copy and colours in the preview, run the smoke test (§9, second path).
5. **1 December 2027:** open the real Wrapped on the iPhone. Fallback if something is wrong: remove the 2027 edition from the list, and the 2026 look plays with 2027 data.

## 13. Acceptance criteria

**Timing and data**
1. [ ] For the reviewed year 2026, `/wrapped`, the demo and the preview look and read exactly as in 1.9.2 (0 pixels). For 2027 and 2028 the 2027 edition plays.
2. [ ] The migration runs twice without errors and changes no table, policy or grant. 1.9.2 keeps working on it.
3. [ ] The new client works with answers and caches that lack the new keys.
4. [ ] Smoke test passes, inside the window or through the second path. Crew cardio and crew kg are 0 with fewer than 3 contributors.

**Stories**
5. [ ] Lifter, cardio-only and mixed personas each get a complete story within 12 slides, without empty or duplicate topics.
6. [ ] Cardio shows km or m and h:mm as in the rest of the app. No sum across activities, no "sets" for cardio, no time of day, no pace.
7. [ ] The crew slide has no names, ranking or percentages, and always five invented blobs.

**Look and motion**
8. [ ] Every chapter has its colour on screen and in the share image; text reaches AA; at most one gold element per slide; no new colour outside Wrapped.
9. [ ] E1 to E8 as in §5.3, each with its reduced-motion version. Fast tapping never leaves a wrong colour or a queued animation.
10. [ ] Every persona and theme fits 375 × 667, landscape and the story card without scrolling.
11. [ ] Taps, swipe, buttons and keyboard work as before. VoiceOver reads times and distances as words.
12. [ ] Share images contain no blob, name or avatar, and show the correct year.
13. [ ] Budgets of §10 are met, no new dependency.

**iPhone checklist for the user** (`/wrapped/preview?year=2027` on staging)
- [ ] Tap through MIXED, RUNNER and REGULAR: do the colours feel right, also in the dark?
- [ ] Tap fast, swipe slowly, go back: always smooth, always the right colour, also behind the notch and Safari's bars.
- [ ] Intro, records and crew: are the small moments fun and not in the way?
- [ ] Share one slide of each colour and save the image.
- [ ] Switch on Reduce Motion and watch it once.

## 14. Risks

| Risk | Answer |
|---|---|
| The new look leaks into the running 2026 window | Edition by reviewed year, complete files per edition, 0-pixel check |
| Safari's bars or the area behind the notch keep the black `theme-color` (`#0f0e0c` in `index.html`) next to a coloured slide. **Not verified** for the current iOS version | Look at it on the iPhone in step 4, before the motion work. Fallback: a soft dark edge at the top and bottom |
| Palette tokens do not follow the frame | §3.3, checked per chapter on screen and in the share image |
| Eleven months without real use | November check, smoke test, 1 December test, easy fallback (§12) |
| Colours weaken the meaning of gold | Records stay on black; all chapter colours are dark; one gold element per slide |
