# Review – Spec 20 Public showcase (`feature/showcase`, build steps 1–15)

> Reviewer: advisor · Date: 2026-12-29 · Against: `docs/specs/20-showcase.md` (approved 2026-12-28, build amendments 2026-12-29), CLAUDE.md, `.claude/skills/emil-design-eng`
> Scope: all of `src/features/showcase/` (41 files); `App.tsx`, `styles/index.css`, `CrewRow.tsx`, `crew.ts`, `GoalCard.tsx`, `ChartReadout.tsx`, `LandingPage.tsx`, `ProfileSheet.tsx`, `index.html`, `robots.txt`, `.gitignore`, `package.json`, `tsconfig.test.json`, `LINKS.md`, `README.md`. For behaviour and claims also: `BarChart`, `LineChart`, `RollingNumber`, `LivingBlob`, `HoldToLogButton`, `holdToLog.ts`, `SetChip`, `useCrewPlay`, `crewPlay.ts`, `blobMotion.ts`, `saveEvent.ts`, `motion.ts`, `announce.ts`, the phone check's `lib.mjs`, the migrations for `save_workout`, the crew functions, `wrapped_crew_stats` and RLS, `docs/decisions.md`, `docs/NEXT.md`.
> **Not run:** I had no shell. I read the files on the branch, not the diff, and ran no lint, test, build, browser or device. I relied on the coder's results: 127 tests pass, 0 differing pixels against v1.8.0 on all routes.
> Not findings (deliberately open): steps 16–18 (media, OG image, README). Already known: entry JS +0.45 kB against 0.3; "GOAL REACHED" at 320 px and the centred goal text (both in v1.8.0).

**Verdict: solid work, not ready for staging yet. The isolation holds: I found no path from the showcase to Supabase, storage or a member's data, and slow motion does not leak. Two must-fixes. M1: on a small or zoomed viewport the whole dashboard can stay invisible for good. M2: four factual claims on the page do not match the repo, and this page is read by recruiters. Eight should-fixes, mostly small. The open choices are ruled on at the end; the only one I reject is `og:url`.**

"Confirmed" = follows from the code I read. "Suspected" = depends on layout, timing or browser behaviour I could not run.

## What I checked

- **Isolation – passes.**
  - No showcase file imports a data hook, `lib/supabase`, `lib/storage`, the outbox or the draft. `useAuth` is read for `state.status` only, `usePrefs` is read only, Tap to log is local state.
  - `GoalCard` gets a stable in-memory `flagStore` and a local save event. `markWorkoutSaved` is never called. One shared-state touch remains (`clearWorkoutSaved`), ruled on below.
  - The guard test is weaker than its description, see S1.
- **Cleanup – passes, except S2 and S3.**
  - Slow motion: `ShowcaseFooter.tsx:18-22` resets the global time scale when the switch goes off and on unmount (link, back button, OPEN MOVA).
  - Timers (hold reset, dashboard announcement), observers, listeners and the animation frame of the rail are all cleared.
  - Hero, reveal and entrance are safe when the motion setting flips.
- **Scene buttons – pass on reading.** The order follows §6.6: cancel, `detach`, pick, kill tweens, build, re-attach on completion only if AUTO PLAY is on and motion is allowed. The toggle, a motion change and unmount during a scene are all handled. If the lazy scheduler loads after a press, it does not attach by itself.
- **Shared components – app callers unchanged.** `GoalCard` and `CrewRow` keep the same pressable branch when `onOpen` is passed, `rowAriaLabel` returns the same strings, `ChartReadout.announce` defaults to true.
- **Dashboard numbers – agree.**
  - Tiles, bars, heatmap, summary line, muscle rows, records and table are sums over the same days, and the test checks this on 19 dates, including month, year, DST and leap-day edges.
  - Squat, long run and bench press match M5 and M2, dates included where shown. The crew line adds up (9 workouts, 6 840 kg, 2:22 h).
  - Smaller plausibility gaps: N1, N2.
- **RLS / data model:** no change. The Settings link is a plain route link.
- **Settings, start page, `robots.txt`, `.gitignore`, CSS source limit:** as specified. The JSON files in `wrapped/`, outside the new scan root, contain no class names.
- **Facts that hold:** 20 specs, 19 reviews (20 with this file), 12 migrations, 12 releases, 20 routes, 4 viewports, 2 engines; row-level security on all 12 tables; idempotent `save_workout` with the week lock; no chart library; Wrapped content in JSON with a seeded random; the two agents and their models.

## Findings

| ID | Severity | Where | Before | After | Why |
|---|---|---|---|---|---|
| **M1** | **MUST** (mechanism confirmed, sizes estimated) | `DashboardStage.tsx:65, 81`, `useSeen.ts:14` | The blocks are set to opacity 0 until 20 % of the **whole stage** is on screen. The stage is about 1 250 px tall on a phone width, so about 250 px of it must be visible | Do not tie the reveal to a share of a tall element: observe the first block (`data-block`), or use threshold 0 with `rootMargin: '0px 0px -20% 0px'`. Amend §8.1 SC9. Test at 320 × 200 | If the window is lower than a fifth of the stage, the threshold is never reached and tiles, bars, heatmap and records stay invisible for good. That happens at 400 % browser zoom on a laptop (about 320 × 180) and probably with strong page zoom on an iPhone. The visitor sees an empty card with a SHOW AS TABLE button. WCAG 1.4.10 |
| **M2** | **MUST** (confirmed) | `HoodStage.tsx:11, 16, 19`, `chapters.ts:20` | (a) "**Every release** is compared against the last one … 0 differing pixels allowed." (b) "**transform and opacity only**". (c) "Friends see **aggregates only**, from **two** database functions." (d) M2 BUILT WITH "**DrawSVG**" | Proposed texts below the table | (a) The phone check came with spec 15 (1.6.0); 8 of the 12 releases had none. Planned changes do differ: 1.7.0 changed Me on purpose. (b) The app also animates `clip-path`, colour, blur, SVG path morphs and line draws. (c) `crew_member` also returns single records (exercise and value), and `wrapped_crew_stats` is a third function that returns crew data. (d) The hold ring uses `strokeDasharray` (`arc.ts`) and **MorphSVG**; DrawSVG draws the line chart of M5. The repo goes public, so a technical reader can check each of these in a minute |
| S1 | SHOULD (confirmed) | `showcase.guard.test.ts:13-34` | The import pattern only matches relative paths (`./`, `../`) and the list only names some modules | Also fail on: any bare import of `@supabase/*`; `features/workouts/draft` and `features/exercises/pickerMemory`; and, by source text, `localStorage`, `sessionStorage`, `indexedDB`, `fetch(`, `sendBeacon`, `setPref`, `markWorkoutSaved`, and `<GoalCard` without `flagStore`. Add a probe for each | The test claims the code "never reaches for data, storage or the session-bound parts". Today `import { createClient } from '@supabase/supabase-js'`, a direct `localStorage.setItem`, `setPref('tapToLog', …)` or dropping `flagStore` (which falls back to the member's real flag) would all pass. Nothing violates it now; the guard is for later edits |
| S2 | SHOULD (confirmed) | `showcaseMotion.ts:110-123`, used by `DashboardStage.tsx:67, 286-289` | Opening again while the close fade (160 ms) runs does not stop that fade, so its `onComplete` still calls `onClosed` | `overwrite: true` on both tweens (or `gsap.killTweensOf(el)` first) | Double-click HIDE TABLE: the button says HIDE TABLE with `aria-expanded="true"`, but the table is gone. The chapter list has the same race and recovers with a flash |
| S3 | SHOULD (confirmed) | `ConsistencyHeatmap.tsx:64-65` | A drag moves the outline with `gsap.set(rect, to)` while the 160 ms tween from the mouse press is still running | `gsap.set(rect, { ...to, overwrite: true })` | Mouse: press on one bar and flick to the next within 160 ms. The tween keeps writing its old target, so the outline ends on the wrong week while bars, readout and records show the right one. Linked views are the point of this stage |
| S4 | SHOULD (confirmed) | `LogSetStage.tsx:34, 76` | `disabled={done}` applies the moment set 4 is logged, and the button fades to 40 % while its own check is playing | Disable only after the check: set a `finished` state in the reset timer and use it for `disabled`; guard `log` with `done` meanwhile | The last set is the climax of the first stage, and its completion animation plays greyed out |
| S5 | SHOULD (confirmed) | `chapters.ts:19`, `LogSetStage.tsx:63-65` | Weight stays at 82.5 kg after each set, and nothing says that a heavier weight gives a gold chip | Add to the chapter text or under "Last time …": "Go above 85 kg for a record." | §5.1 promises "the last set turns gold". A visitor who just holds three times never sees the reward |
| S6 | SHOULD (confirmed) | `LogSetStage.tsx:51` | The disc resets through `window.setTimeout`, which ignores the global time scale | `gsap.delayedCall(sequence.focus.checkHold, …)` inside `contextSafe`, killed on unmount | With Slow motion on, the check is cut off after 0.5 s although it now takes about 2 s. The switch fails on the one animation people will want to see slowly. `GoalCard.tsx:104` has the same pattern (gold starts before the ring lands); it is shared with Today, so leave it for this release |
| S7 | SHOULD (confirmed) | `labels.ts:46`, `DashboardTable.tsx`, `ConsistencyHeatmap.tsx` | Gold cells (2+ workouts) and the band (goal met) are not explained or counted anywhere | One legend line under the grid ("Gold: 2 or more workouts. Line below: weekly goal met.") and the count in the summary line and the table | §14 requires that gold days are also counted in the summary and the table. Without a legend the grid cannot be read, and gold carries meaning by colour alone |
| S8 | SHOULD (confirmed) | `chapters.ts:35, 50, 54` | Chapter 05 says "Pick a week and every view follows" without saying how. 06 has no text at all (kicker and heading both say "The app"). 03 does not mention the buttons | 05: add "Tap or drag across the bars, or use the arrow buttons." 06: "The real app with made-up data. Swipe, or use the arrow buttons." 03: "… or start a scene with the buttons." | §14: every stage has a one-line instruction that names the alternative |
| N1 | NIT (confirmed) | `data.ts:44-48, 69` | Workout counts are fixed, but dates are clamped into the current week. On a Monday Ada has "3/3" and "Trained today" | Cap `counts[0]` at the number of days so far this week, or accept | Three workouts in one day looks like a bug to a careful reader. The totals line follows the rows, so it stays right |
| N2 | NIT (confirmed) | `data.ts:95-112` vs. `dashboardData.ts:88, 95, 184` | M5 shows a squat and a run in each of the last 12 weeks. The dashboard has one workout in the sick week and long runs only every other Saturday | Say in the comment that only the records are shared, or drop the matching sessions from M5 | D10 only promises matching records, so this is allowed. It is visible if someone compares dates |
| N3 | NIT (confirmed) | `DashboardStage.tsx:165` | `bars` is a new array on every render, so `BarChart` starts 12 tweens each time (also on the table toggle) | `useMemo` on `[current, selection.index]` | §8.3 wants a scrub to change selection only |
| N4 | NIT (confirmed) | `DashboardStage.tsx:171, 213` | Tiles roll from "0", so only the units digit moves | Pad the start value like the hero facts do | SC9 asks for a roll from 0; `RollingNumber` only rolls digits that existed before |
| N5 | NIT (confirmed) | `ScrubBars.tsx:60-65` | Arrow keys are taken even with a modifier; ↑ / ↓ do nothing | Return early on `altKey`, `metaKey`, `ctrlKey`; map ↑ to next and ↓ to previous | Alt + ← is "back" on Windows and is blocked while the slider has focus. ↑ / ↓ are part of the slider pattern |
| N6 | NIT (confirmed) | `ScrubBars.tsx:5`, `Chapter.tsx:41, 77`, `Hero.tsx:39`, `ProgressStage.tsx:35` | Copied sizes: 96 px plot height, `27.5rem` twice, header heights, reserved chart height | Export `CHART_H` from `BarChart`; one constant or variable for the stage width | A change in one place breaks the other without an error |
| N7 | NIT (confirmed) | `ShowcasePage.tsx:58-61`, `ChapterLinks.tsx:14` | Chapter links have real `#…` addresses, but the page always opens at the top | On mount, jump to `location.hash` if it names a chapter | `/showcase#training` is a useful link for an application, and "open in new tab" on a chapter lands in the wrong place |
| N8 | NIT (confirmed) | `CrewStage.tsx:138` | "Auto play: on" stays on and active while scenes are off for reduced motion or Animated blobs | Disable it with the same reason line | The label claims something that does not happen |
| N9 | NIT (confirmed) | `Hero.tsx:76` | A signed-in member sees "Log in to MOVA" | Use `useOpenMovaPath()`: "Open MOVA" when signed in | Q10 |
| N10 | NIT (confirmed) | `GoalStage.tsx:57` | A fast double tap on SAVE A WORKOUT hits RESET, so the celebration never plays | Ignore RESET until the celebration has played | §13 "rapid taps guarded" |
| N11 | NIT (confirmed) | `HoodStage.tsx:9, 14`, `BuiltStage.tsx:14` | "Workouts are **written** only through one … function"; "makes **every** story different"; a full stop on the last chip only | "saved only through"; "gives each member their own story, the same on every reload"; drop the full stop | Members can delete their own workouts directly (own-row policy), and a seeded choice cannot promise that all stories differ |
| N12 | NIT (suspected) | `facts.ts:26-27` vs. `docs/decisions.md:125-126`, CLAUDE.md | 1.0.0 and 1.1.0 are dated 21 December (the git tags); the decision log and CLAUDE.md say 22 December | Check the two tags and correct the log or add a note | Both will be public. I cannot read the tags |

### Proposed texts for M2

These replace approved wording from §6.9, so the user should read them once.

- **TESTED LIKE A PRODUCT:** "Since version 1.6.0, every release is compared with the one before it on 4 phone sizes in 2 browser engines. A screen that was not meant to change must match to the pixel. Plus SQL smoke tests and unit tests."
- **MOTION SYSTEM:** "One set of motion tokens, GSAP for choreography, mostly transform and opacity, and a reduced-motion version of every animation."
- **PRIVATE CREW:** "Friends can't read each other's workouts. They see weekly totals, muscle groups and records, served by a few database functions. If you don't share, you don't see others' numbers either."
- **M2 chips:** `GSAP timeline`, `MorphSVG`, `haptics (Android)`. iOS Safari has no vibration (`haptics.ts`), and many visitors will be on an iPhone.

**For the user, wording of §11.5 (approved, so not changed by the coder):**

1. "0 differing pixels allowed" in step 5 of the loop has the same problem as (a). Suggestion: "… in 2 browser engines; screens that should not change must match to the pixel".
2. "tested every release on my phone before it shipped" and "answered every question in every spec" are statements only the user can confirm. The repo documents phone or staging tests for many releases, but I found no entry for the two fixes 1.4.1 and 1.4.2.

## Decisions on the open choices

1. **Design strip in chapter 07, under the cards: accepted.** §6.10 names no place, it supports the MOTION SYSTEM card, and a ninth chapter would be too much for a "should" item.
2. **Chapters 06–08 without a stage card: accepted.** Their content already consists of cards or images; a card around them would give card in card in the same colour. Amend §6.3.
3. **Loop chips with the full §11.5 text: accepted.** It is the approved wording and explains the process better than seven bare words. Condition: look at 1280 px, where seven chips in a row leave roughly 95 px of text width each (my estimate). If words overflow or chips get very tall, use 4 + 3 there.
4. **`og:title` "MOVA": change** to "MOVA · A workout tracker for friends". The title is the largest text in a preview, and the name alone tells a stranger nothing.
5. **`og:url` = site root: rejected, remove the tag.** It names one canonical address for every page. Services that follow it may treat a shared `/showcase` as the start page, and an invite link `/signup?invite=…` could lose its code (suspected, differs by service). Without the tag they use the shared address. Amend §6.14 and §17 #15.
6. **`og:image:alt`: accepted for now.** It must match the final image; check it in step 17. `og.png` does not exist yet, so do not release before step 17.
7. **`clearWorkoutSaved()` from the goal stage: no fix.** The event expires after 5 s anyway. A member would have to save, leave Today before its celebration, open Settings, open the showcase, scroll to chapter 02, tap and be back on Today within those 5 s. Changing the shared card for that is not worth the risk. Add one sentence to the comment in `GoalStage.tsx:32` so the exception is documented.

## Not assessed

- Anything that needs a running page: the real look at 320 px, landscape, 200 % and 400 % zoom, 1280 px loop chips, contrast on screen.
- Full keyboard pass, screen readers, real swipe in the gallery, touch scrub and crew scenes in WebKit, a real iPhone, CPU and long tasks.
- Bundle and CSS numbers, git tags, the publish-readiness audit (step 15), and everything from steps 16–18, including whether the gallery alt texts match the images.

## Order of work before staging

1. M1, then S2–S4 and S6 (`fix(showcase): …`, small commits). Test M1 at 320 × 200 and S2 / S3 with a scripted double-click and a fast mouse flick.
2. The user reads the M2 texts and the two §11.5 questions; then M2, S5, S7, S8 and N11 as one copy commit.
3. S1 with its probes, `og:url` / `og:title`, and the NITs you take.
4. `facts.reviews` to 20 in the commit that adds this file (§9.4).
5. `npm run lint`, `npm test`, `npm run build`, the phone check against v1.8.0, plus the keyboard, zoom and WebKit passes listed above. Then steps 16–18.

## Additions to the staging checklist

- [ ] iPhone, page zoom 200 % and 300 %: the dashboard appears (M1).
- [ ] Hold the last set: the check is bright, then the disc greys out (S4). Raise the weight above 85 kg: the chip is gold (S5).
- [ ] Slow motion on, then log a set: the check draws to the end (S6). OPEN MOVA: the app runs at normal speed.
- [ ] Desktop: press on a bar and flick quickly to the next one. The outline in the grid sits on the week shown in the readout (S3).
- [ ] Send an invite link and the showcase link to yourself in a messenger: each opens its own page (`og:url`).
