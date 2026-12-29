# Spec 20 – Public showcase, a better GitHub README, and publish readiness

> Status: **Released as 1.9.0 on 2026-12-29.** Originally **approved 2026-12-28, including the dashboard moment M6 (confirmed by the user on the mockup).** Building starts only after release **1.8.0** (spec 19) is tagged.
> Build amendments 2026-12-29 (advisor, technical only, no user decision changed): §6.0, §6.5, §6.6, §6.7, §6.8.3, §9.4, §14, §16.
> Author: advisor · Date: 2026-12-28 (v3: dashboard confirmed, real Blobatars everywhere, final author texts, C3 decided) · Branch: `feature/showcase` (from `staging` **after** the 1.8.0 release) · Release: **1.9.0** (MINOR, feature)
> Mockup: `docs/design/20-showcase-mock.html` (static, phone 390 px states side by side, two wide 1280 px variants, the Settings link, the README / link-preview banner).
> Sources: `CLAUDE.md` · PLAN.md §1, §4, §10, §12 · `docs/NEXT.md` (queue item 2) · `docs/decisions.md` · `LINKS.md` · specs 01 (tokens, `/dev/ui`), 05 (§16 reset snippet), 06 (hold-to-log, outbox), 07 (goal ring G3, PR gold, charts, stats dashboard D1/D2, calendar K1), 08 (crew), 11 (start page, no Supabase calls), 12 (cardio, metric units), 13 (Settings sheet), 15 (tiers, phone check), 16 (living Blobatars, crew play, Giggle) · code: `src/App.tsx`, `src/app/sheets.ts`, `src/features/profile/ProfileSheet.tsx`, `src/features/dev-ui/*`, `src/features/landing/*`, `src/features/stats/StatsDashboard.tsx`, `src/components/{BarChart,LineChart,ChartReadout,RollingNumber,SegmentedControl,Card,ButtonLink}.tsx`, `src/features/calendar/CalendarGrid.tsx`, `src/features/goals/GoalCard.tsx`, `src/features/crew/CrewRow.tsx`, `CrewTotals.tsx`, `src/features/progress/{ExerciseChart.tsx,RecordsTiles.tsx,records.ts}`, `src/features/cardio/format.ts`, `src/features/wrapped/engine/rng.ts`, `src/features/blob/useCrewPlay.ts`, `src/animations/blobMotion.ts`, `src/lib/motion.ts`, `index.html`, `vercel.json`, `.gitignore`, `.claude/*`, `scripts/compact-check/*`, `supabase/snippets/*` · research §3.
> User request (2026-12-28, translated): "I want a better README for the GitHub repo. It should look cool and show a lot about the app. A small playground should be built where many of the more important features / designs and animations are shown, so it can be used as a preview. It should above all show recruiters what I achieved with this project. The playground should be an extension of the web app that anyone can open without logging in. It can link to the MOVA login / home page. I liked how /dev/ui was, but that is not optimised to be the playground. Only the nicest and coolest things should be presented. Of course everything with made-up data that exists only in this playground."

---

## 0. Decisions (answered 2026-12-28)

| # | Question | Decision | Notes |
|---|---|---|---|
| Content | Wrapped in the showcase? | **Removed.** Replaced by a **training dashboard** moment (M6, §6.8) that visualises the made-up training data | User: "Wrapped dort entfernen, aber dafür ein cooles Dashboard". The other moments and ideas stay ("sonst sind die ideen super"). **Dashboard confirmed on the mockup** (user, 2026-12-28: "super"), with the condition that every person shown is a real Blobatar (D11) |
| Q1 | Path | **A `/showcase`** | |
| Q2 | Author name, role, links | **Final values (user, 2026-12-28):** name **Vassilij Misenko**, role **Frontend Developer**, GitHub **https://github.com/VassjaM**. **No intro text** (field removed). **No LinkedIn for now** (field optional, rendered only when set). No email. All in **one file**, `src/features/showcase/author.ts` (§11.4); the README carries the same values; `author.test.ts` keeps them in sync and still refuses any placeholder | |
| Q3 | Repo public? | **A, public after this release.** A full **publish-readiness audit** of everything ever committed (all branches, tags, whole history) is its own build step (§10.3, step 15) and ends with a user checklist | All pushed history becomes visible, not just today's files |
| Q3a | Temporary password in `supabase/snippets/reset_password.sql` and spec 05 §16 | **Password was changed long ago on all accounts** (user, 2026-12-28). The literal is still replaced with a placeholder in both files. **No history rewrite.** Checklist item done | The literal is never written into this spec |
| Q3b | Author email in every commit and in `CLAUDE.md`, `PLAN.md`, reviews 02 / 03 | **Stays as it is** (accepted as public). No switch to the GitHub no-reply address, no scrubbing in the docs | Decided by the user 2026-12-28 |
| Q4 | AI-assisted way of working | **A, say it openly and precisely**, in the README and in the showcase's "How it was built": Claude Code with two agents (advisor = Opus, coder = Sonnet), the loop, and the user's role. Exact wording in §11.5 | |
| Q5 | Start page link | **A** one secondary button SEE IT IN ACTION after the five WHAT'S INSIDE moments | |
| Q6 | Link preview / indexing | **A** site-wide tags in `index.html` + one 1200 × 630 image + `robots.txt` | |
| Q7 | Moving images in the README | **A** PNG + 3 GIFs; the dev-only package **`gifenc` may be installed** (user OK 2026-12-28) | |
| Q8 | Screen gallery "THE APP" | **A yes** (should) | |
| Q9 | Licence | **A** none; README line "Source visible for review. All rights reserved." | |
| Q10 | Signed-in member opens `/showcase` | **A** shown, header button OPEN MOVA → Today. **Plus:** a link to the showcase in **Settings** for signed-in members (§6.15) | |

**Advisor decisions (D), unchanged unless marked:**
- **D1 Moments:** the seven moments in §4.1. The **Giggle** crew scene (decision 2026-12-22) leads the crew stage. *(v2: M6 is the dashboard, not Wrapped.)*
- **D2 Reuse leaf components, never whole screens** (§4.4). The dashboard reuses `BarChart`, `HBarList`, `RollingNumber`, `SegmentedControl`, `ChartReadout`, `Card` and the pure formatters; it does **not** reuse `StatsDashboard` (that component reads data hooks).
- **D3 Outside the shell:** own header, no pager, no bottom bar, no sheets.
- **D4 Made-up people:** blob seeds contain a hyphen (`show-…`), which a username can never have.
- **D5** *(v2)* **Wrapped is not in the showcase.** No `/showcase/wrapped` route, no Wrapped chunk loaded by the showcase. The README may name Wrapped as a feature in one text line, with no Wrapped image or GIF (§11.1).
- **D6 `/dev/ui` and `/wrapped/preview` stay** as unlisted dev tools, never linked from the showcase; `robots.txt` asks crawlers to skip them.
- **D7 No analytics, no third-party requests** from the showcase.
- **D8 English** for the showcase and the README.
- **D9 Numbers are checked by a test** (§9.4).
- **D10** *(new)* **The dashboard persona is one made-up person** whose records agree with the other stages (bench best 85 × 8 as in M2, squat 120 × 5 as in M5), so a careful reader finds no contradictions.
- **D11** *(v3, user: "natürlich dann die Blobatars")* **Every person or persona is a real Blobatar.** The mockup draws CSS stand-in blobs; the build never does. Wherever a person appears (hero blobs, crew rows and the Giggle scene, the dashboard persona; the gallery and README images are captures of the real app, so they show real Blobatars already), the build renders the real Blobatar component (`LivingBlob`, or `Avatar` where nothing moves) with a **fixed `show-…` seed** (D4), so every visitor sees the same faces. Seeds: hero `show-hero-1` … `show-hero-5`; crew `show-ada`, `show-bo`, `show-cy`, `show-dot`, `show-eli`; dashboard persona `show-persona`. The author block shows **no** blob (the author is a real person; no avatar of him is invented). No hand-drawn blob, SVG copy or image of a blob ships in the showcase.

---

## 1. Goal & scope

**Goal:** One public page that lets a stranger (above all a recruiter) understand in two minutes what MOVA is, touch its best moments with made-up data, and see how it was engineered, without an account and without MOVA's database ever being contacted. Plus a GitHub README that tells the same story with pictures, and a repo that is safe to make public.

**Done when:**
1. `https://mova-vm.vercel.app/showcase` opens signed out on an iPhone and a desktop browser, with no login, no Supabase request and no write to storage (§10).
2. Within the first screen a visitor reads what MOVA is, who built it (Q2) and that every number on the page is made up.
3. Each of the seven moments (§4.1) can be played with a gesture **and** with a button or key, and plays its reduced-motion version when the OS asks for it.
4. The page links back to MOVA (start page, or Today when signed in), is linked from the start page (Q5) and from Settings (Q10).
5. Every existing MOVA screen is unchanged against tag **v1.8.0** (phone check 0 differing pixels; markup differs only on `landing` and `me-profile`, §18).
6. The README on `main` shows a hero image, the live links, moment GIFs / images, stack, architecture, security, design system, testing, the AI-assisted process, and how to run it locally (§11).
7. The publish-readiness audit (§10.3) is done, its fixes are committed, and the user has the checklist to switch the repo to public.

| In | Out |
|---|---|
| Public route `/showcase`, lazy chunk, outside the shell (§6) | Rebuilding whole app screens on fake data (§4.4) |
| Seven stages incl. the training dashboard + "Under the hood" + "How it was built" + author block (§6) | Wrapped in the showcase (D5) |
| Start page link (Q5) and Settings link (Q10) | Any other change to the signed-in app's screens |
| `index.html` meta + OG image + `robots.txt` (Q6) | Server-side rendering, prerendering, edge middleware |
| Screen gallery from mock-backend captures (Q8, should) | Analytics, contact form, newsletter (D7) |
| New README + media in `docs/readme/` + capture script `scripts/showcase-shots/` (§11) | Video hosting, a separate portfolio site |
| Publish-readiness audit of the whole history + fixes + user checklist (§10.3) | Rewriting git history (user decision Q3a) |

**Data model:** no change. **RLS impact:** none; the showcase never talks to Supabase, and the Settings link is a plain route link (§10).

---

## 2. Audit: what exists (state of v1.7.0, spec 19 assumed released as 1.8.0)

### 2.1 `/dev/ui` (spec 01)
- **Gating in production: none.** Decision 2026-12-16: "always deployed, unlisted and lazy-loaded". It holds nothing secret.
- It is a **developer tool**: palette switcher, grain and gold tuners, slow-mo, tier probe, every token and component in a long list. Wrong for a stranger: no story, no hierarchy, dev controls everywhere.
- Worth taking: the stage idea (`PlayStage`, `FocusSection` count-up, `HoldSection`), fake data that never touches Supabase, slow motion via `setTimeScale`.

### 2.2 Start page `/` (spec 11)
- Signed-out only, in the `authPages` lazy chunk, **no Supabase request**, demo blobs with hyphenated seeds, entrance once per load, reduced motion = opacity only.
- It is a *door* (LOG IN, Join with a code). The showcase is the *room behind it*.

### 2.3 Stats dashboard on Me (spec 07 §4.12) – the model for M6
- `StatsDashboard` shows CONSISTENCY (weekly bars + goal line), LAST 4 WEEKS (tiles with "4 weeks before"), CARDIO, MUSCLE GROUPS (`HBarList`, THIS WEEK / 4-WEEK AVG), RECENT RECORDS, BODY WEIGHT. Entrance D1 (blocks rise with `sequence.progress.blockDelays`, bars grow, tiles roll), D2 tweens on change.
- It **reads data hooks** (`useStats`, `useWeeklyGoal`, `useOutbox`, `useBodyWeightLog`, catalog cache), so the showcase cannot render it. Its **leaves** are props-driven and reusable: `BarChart` (`bars`, `max`, `reveal`, labels; `current` bar drawn in full chalk), `HBarList` (`rows`, `max`, `reveal`), `RollingNumber`, `SegmentedControl`, `Card`.
- `BarChart` has **no pointer or keyboard interaction**; `LineChart` has tap + scrub (C3 / C4) and `ChartReadout` gives the ‹ › buttons. The dashboard's bar scrub follows `LineChart`'s pointer pattern (§6.8.3).
- `CalendarGrid` (spec 07 K1) is a month grid with swipe; not a year heatmap. The heatmap is a new showcase piece that borrows its colour rules (chalk dot = 1 workout, gold = 2+ workouts on a day, goal band in `--primary-20`).

### 2.4 Mock backend for the phone check (`scripts/compact-check/fixtures.mjs`)
- Dev-only, never shipped. The showcase **must not** import it. It is reused only by the capture script to photograph real screens for the gallery and the README (§11.2).

### 2.5 Reusable leaf components (props-driven, checked in code)

| Component | Props-driven | Writes anything? | Showcase use |
|---|---|---|---|
| `HoldToLogButton`, `Stepper`, `SetChip`, `RollingNumber` | yes | no | Log a set (M2), dashboard tiles (M6) |
| `GoalCard` | yes, **`flagStore` is injectable** | default store writes `localStorage` → showcase passes an in-memory store | Goal celebration (M3) |
| `ProgressRing` | yes | no | Goal |
| `CrewRow`, `TagChip` (`CrewTotals`: not reused, §6.6 amendment) | yes | no | Crew (M4) |
| `LivingBlob` / `Avatar` | yes; without `panel` it runs as a page blob | no | Hero, crew |
| `useCrewPlay` + `CrewPlayContext`, `buildScene` | yes, scope ref only | no | Crew play, Giggle |
| `ExerciseChart`, `RecordsTiles` | yes | no | Progress (M5) |
| `BarChart`, `HBarList`, `ChartReadout` | yes | no | Dashboard (M6) |
| `recordHeadline` (`progress/records.ts`), `formatVolume`, `formatDistance`, `formatTotalTime`, `formatPace`, `scopedRng` (`wrapped/engine/rng.ts`) | pure | no | Dashboard text and data generator |
| `Button`, `ButtonLink`, `Switch`, `SegmentedControl`, `Card` | yes | no | everywhere |

### 2.6 What runs on every route (App.tsx)
`AuthProvider`, `OutboxSync`, `WrappedPurge`, `FocusFlowPrefetch`, the grain layer and `markAppReady` wrap **all** routes.
- **Signed out:** no stored session → zero requests to Supabase, as on the start page (testable, §17 #3).
- **Signed in (Q10):** the global auth client may refresh its token and `OutboxSync` may send a queued workout, as on any page. Rule: **no showcase code calls Supabase or reads the session**; it only reads `useAuth().state.status` to label the header button.
- `markAppReady` writes `mova.splashTimings` on every route. Accepted as the one known write.

### 2.7 Settings (spec 13 §6.4)
`ProfileSheet` (`src/features/profile/ProfileSheet.tsx`) is the sheet `profile` (`/me/profile`, also `/today/profile`, `/crew/profile`), **lazy-loaded** through `src/app/sheets.ts`. Sections: identity, NAME, CREW, WORKOUT, DISPLAY, ACCOUNT, ADMIN (admin only), then the version line. Its code is not in the `/today` entry bundle.

### 2.8 README today
Four lines and a dev snippet. Nothing visual, nothing for a stranger.

### 2.9 Phone check and bundle tools
`npm run compact-check -- --ref <tag>` (viewport screenshots, 4 phone viewports, 2 engines, 0 differing pixels + markup), `npm run desktop-shots`, `npm run bundle-size`. All local, output in the git-ignored `.compact-check/`.

---

## 3. Research

| Topic | Finding | What MOVA takes | Source |
|---|---|---|---|
| How recruiters read a portfolio | They skim: the first screen decides. One-line pitch, a visible result and the person's role beat long text | Hero = pitch + "made up" note + who built it + links, all in the first 844 px | general portfolio practice |
| Case study shape | Problem → what I did → how → result, with real numbers | Moments (what), Under the hood (how), How it was built (process, numbers) | same |
| Dashboards that read well on a phone | One headline number per tile, one chart per card, a single shared time range, linked highlighting instead of many controls; a table as the accessible twin | Range switch on top, 4 tiles, 4 cards, one selection shared by bars, heatmap and records, SHOW AS TABLE | common dashboard practice; matches spec 07 §4.12 |
| Video in a README | Relative-path MP4s are not played inline; GIFs are | GIFs from the showcase (Q7) | [GH1], [GH2] |
| Link previews of SPAs | Crawlers read the first HTML response, no JavaScript | Site-wide static tags (Q6) | [OG1], [OG2] |
| Static files on Vercel | Files in `public/` are served before rewrites | OG image and gallery images in `public/` | current `vercel.json` |
| Deterministic animation capture | Playwright's `page.clock` fakes `Date`, timers, `performance.now`, `requestAnimationFrame` | GIF frames stepped with `clock.runFor` (coder verifies, step 16) | [PW1] |
| Making a private repo public | Everything pushed becomes visible: all branches, tags, full history, issues, PRs and their comments, Actions logs, releases. Secrets in Actions settings stay hidden. Removing a file later does not remove it from history | Audit the whole history and the GitHub side before switching (§10.3) | [GH3], [GH4] |

---

## 4. Proposal

### 4.1 The seven moments (must) and why each one earns its place

| # | Moment | What the visitor does | What it proves to a recruiter | Spec |
|---|---|---|---|---|
| M1 | **Hero with living blobs** | Reads the pitch; blobs idle, eyes follow the mouse on desktop; tap a blob → it hops | Brand craft (palette F, Bebas poster type, grain), motion as product | 01, 11, 16 |
| M2 | **Log a set (hold-to-log)** | Adjusts kg / reps, holds the disc → ring fills, morphs into a check, a set chip lands, volume rolls; set 4 above the old best → gold record chip | The signature interaction: gesture design, GSAP timeline, tap mode and keyboard as alternatives | 01 §9, 06 |
| M3 | **Hit your goal** | Taps SAVE A WORKOUT on a 2 of 3 week → the ring closes in gold, light ring + sparks, GOAL REACHED | Reward design with a strict colour rule, a choreographed celebration that plays once | 07 G3 |
| M4 | **Your crew, and Giggle** | Watches the crew rows; neighbours glance, wink, look surprised or **giggle together**; buttons trigger each scene | Delight with discipline: play scenes without data input, CPU budget, privacy by design | 08, 16 |
| M5 | **See progress** | Chart draws in, the record point turns gold, drag / ‹ › scrub the readout; switch Squat ⇄ Running (km, min/km) | Custom SVG charts, no chart library, metric units, cardio model | 07, 12 |
| M6 | **Your training, at a glance** *(new)* | Switches 12 WEEKS ⇄ 12 MONTHS: tiles roll, bars and muscle groups tween; taps or scrubs a bar (or ‹ ›, arrow keys) → the same period lights up in the heatmap and the records timeline | Information design and data visualisation without a chart library: linked views, one shared selection, accessible tables, motion that explains change | 07 §4.12 |
| M7 | **Under the hood + How it was built** | Reads short cards, the AI-assisted process and the release timeline | Offline-safe writes, RLS, security-definer functions, responsive tiers, reduced motion everywhere, 0-pixel phone check, spec-driven agent workflow | 05–19 |

### 4.2 Left out, and why

| Candidate | Why not in the showcase |
|---|---|
| **Wrapped** (09) | User decision 2026-12-28 (D5). Wrapped 2027 is a later queue item |
| Exercise boxes, Me tiles (13, 18) | Screens, not moments; they read better as gallery images (Q8) |
| Cardio sheet (12) | Functional form; cardio appears in M5 and M6 (km, pace) |
| Calendar (07 K1–K3) | Its idea lives on in the M6 heatmap |
| Pager swipe (02) | Needs a fake shell; shown by the gallery (N1) |
| Splash (04), auth shake, invites, settings (05, 13) | Functional, not a highlight |
| Sheets and drag-to-dismiss (02) | Would need fake sheet routes; visible in the gallery |

### 4.3 Must / should / nice

**Must (1.9.0):**

| # | What |
|---|---|
| S-M1 | Route `/showcase`, lazy chunk, outside the shell, header with OPEN MOVA (Q10), "All data on this page is made up." |
| S-M2 | Hero (M1) with pitch, author line (Q2), facts row (D9), primary SEE IT MOVE ↓, links |
| S-M3 | Stages M2–M5 with button / key alternatives and RESET |
| S-M4 | **Training dashboard M6** (§6.8) |
| S-M5 | Under the hood and How it was built (Q4 text, author block, release timeline) |
| S-M6 | Chapter navigation: sticky rail on expanded, chapter list on phones |
| S-M7 | Start page link (Q5), Settings link (Q10), `index.html` meta + OG image + `robots.txt` (Q6) |
| S-M8 | No Supabase, no storage writes, no third-party requests; guard tests (§10.2) |
| S-M9 | README + media + `scripts/showcase-shots/` (§11) |
| S-M10 | Author texts in one file with a release gate (§11.4) |
| S-M11 | Publish-readiness audit + fixes + user checklist (§10.3) |

**Should (1.9.0 if the budget holds, else 1.9.x):** S-S1 screen gallery "THE APP" (§6.11) · S-S2 design system strip (§6.10) · S-S3 SLOW MOTION toggle in the footer (`setTimeScale(0.25)`, GSAP motion only).

**Nice (later):** N1 pager swipe demo in a phone frame · N3 "see the reduced-motion version" toggle per stage · N4 an MP4 walkthrough uploaded to the README by hand · N5 a third range (ALL TIME) or a cardio pace card on the dashboard.

### 4.4 Reuse vs. copies (D2)

| Approach | Pros | Cons | Verdict |
|---|---|---|---|
| Fake data layer behind the real screens | Whole real screens | Touches every data hook and auth; a mode flag in shared code; easy to leak a write path into a public page | **No** |
| Copies of components | Isolation | Two versions drift | **No** |
| **Leaf reuse with made-up props** (+ images of whole screens, Q8) + **small new showcase-only pieces** where no leaf exists (bar scrub, heatmap, records timeline) | Shows the real components; no change to app code paths | A few leaves need care | **Yes** |

Rules for the coder:
1. The showcase imports **only** leaf components, pure helpers (`format`, `cardio/format`, `pace`, `progress/records` helpers, `buildScene`, `wrapped/engine/rng`) and tokens. It never imports a data hook, `lib/supabase`, `catalog`, `outbox`, `favourites`, `manageExercise`, `bodyWeight`, `profileCache` or `lib/storage` (§10.2 test). It never imports `StatsDashboard` or the Wrapped player.
2. A leaf that needs a small change to accept props gets a **pure extraction** that leaves its app callers byte-identical in output, proven by the phone check. Anything larger: stop and ask the advisor.
3. New chart pieces (`ScrubBars`, `ConsistencyHeatmap`, `RecordTimeline`) live in `src/features/showcase/dashboard/` and are loaded only by the showcase chunk.
4. After 1.9.0 the showcase gets its own routes in the phone check (§18).

---

## 5. User flows

### 5.1 Recruiter from the README or a CV link (phone)
Opens `/showcase` → hero: "MOVA", pitch, "Built by <name>", facts, "All data on this page is made up." → **SEE IT MOVE ↓** → Log a set: holds the disc four times, the last set turns gold → Hit your goal: SAVE A WORKOUT → celebration → Crew: **GIGGLE** → Progress: drags across the chart → **Your training:** reads the four tiles, taps **12 MONTHS** (numbers roll, bars tween), drags across the bars → the heatmap outline and the records follow → Under the hood, How it was built → **SOURCE ON GITHUB** or the author links.

### 5.2 Recruiter on a desktop
Same, with the chapter rail (click to jump), stages beside their text (the dashboard spans the full content width), blobs following the mouse, keyboard: Tab to the hold disc, Enter fills it; Tab to the bars, ← → move the selected week.

### 5.3 A friend on the start page (Q5)
`/` → WHAT'S INSIDE → **SEE IT IN ACTION** → `/showcase` → OPEN MOVA → `/` → LOG IN.

### 5.4 Member, signed in (Q10)
- From a link: the showcase as everyone sees it; OPEN MOVA → `/today`. Nothing in their data changes.
- From Settings: Me → gear → Settings → ABOUT MOVA → **SEE THE SHOWCASE ›** → `/showcase` (history push). Browser back / swipe back → `/me/profile` with Settings open again; OPEN MOVA → `/today`.

### 5.5 Link shared on LinkedIn / Slack (Q6)
The preview shows the MOVA card (title, description, 1200 × 630 image) for any MOVA URL.

---

## 6. Screens

Tokens, `type-*` utilities and existing components only. Metric units everywhere. **People are always real Blobatars with fixed `show-` seeds (D11)**; the mockup's CSS blobs are placeholders for them. **Gold only where an achievement happens** (gold record chip in M2, goal celebration in M3, record point in M5, records and 2+ workout days in M6); the showcase chrome is black and chalk. At most **one chalk-filled button per screen height** (the hero's SEE IT MOVE). Touch targets ≥ 48 px. No horizontal page scroll at 320 px and up; grid tracks `minmax(0, 1fr)`, `min-w-0` on cells.

### 6.0 Frame and tiers
- Outside the shell (D3). `<main>` with `px-safe`, content frame `--content-max`. Grain as everywhere. `document.title = 'MOVA · Showcase'`.
- **Compact (< 768 px):** one column. Chapter: kicker, display heading, 2–3 lines of text, then the stage card (full width, max 480).
- **Medium (≥ 768 px):** one column as on compact: text above, stage below (max 480 px, left-aligned with the text). **Exception M6:** dashboard full frame width (§6.8.5).
- **Expanded (≥ 1280 px):** sticky **chapter rail** left (256 px), content right; text left, stage 440 px beside it (M6: full width, text above).
- *Build amendment 2026-12-29:* medium was "text left, stage right 400 px". The medium frame is 720 px including its padding, so the text column was only 224 px wide at every medium width and headings wrapped. Side by side therefore depends on the **expanded tier**, not on a container query. The page-level container goes away; M6 gets its own container on its stage (§6.8.5).

### 6.1 Header
```
 MOVA · SHOWCASE                         [OPEN MOVA]     ← label --text-mid · ghost s
```
- OPEN MOVA: signed out → `/`; signed in → `/today` (Q10). `aria-label="Open MOVA"`.
- Compact: **CHAPTERS** ghost button (`aria-expanded`) opens an in-page list (not a sheet); a choice scrolls there and closes the list; Esc closes it.
- Not sticky on compact; "↑ CHAPTERS" link at the end of every chapter.

### 6.2 Hero (M1)
```
 MOVA · SHOWCASE                              [OPEN MOVA]
 ( blob )( blob )( blob )( blob )( blob )                  ← 5 real LivingBlobs, 56 px, seeds show-hero-1…5 (D11), tap = hop
 A WORKOUT TRACKER FOR FRIENDS                             ← label --text-mid
 MOVA                                                     ← type-display-poster
 Log a set with one hold. Hit your weekly goal.
 See how your crew is doing.                               ← body-l --text-mid
 Built by {AUTHOR.name}, {AUTHOR.role}                     ← body-m --text-hi (§11.4)
 [ 20 SPECS ] [ 20 REVIEWS ] [ 12 RELEASES ]               ← facts: display-m tabular + label (D9)
 All data on this page is made up.                         ← body-s --text-low
 [            SEE IT MOVE ↓            ]                   ← primary l
 Source on GitHub ↗ · Log in to MOVA                       ← text links
```
- *Amended 2026-12-29 (second review R4; confirmed by the user on staging, 2026-12-29):* the tile REVIEWS replaces "0 px PHONE DIFF", which stated a result without its condition (screens may change on purpose) and was the one number no test checked.
- One screen tall on a phone (`min-h-svh`), actions in the thumb zone.
- Blobs: `LivingBlob` with `label` ("Say hi, blob 1 of 5") → tap reactions; 56 px so eye-follow works on desktop.
- "Source on GitHub" links to the repo; it 404s for strangers until the user switches the repo to public (after the release, §10.3). Accepted for the days in between.

### 6.3 Chapter pattern
```
 01 · LOG A SET                                  ← label --text-mid
 ONE HOLD. DONE.                                 ← type-display-m
 Hold the disc to log a set. …                   ← body-m --text-mid, ≤ 3 lines
 BUILT WITH  GSAP timeline · DrawSVG · haptics   ← label-s --text-low + body-s chips (text, not buttons)
 ┌──────────────── stage card ────────────────┐  ← --surface-1, radius-l, padding --card-pad
 └─────────────────────────────────────────────┘
 [RESET]                      ↑ CHAPTERS
```
Chapters: **01 LOG A SET · 02 HIT YOUR GOAL · 03 YOUR CREW · 04 SEE PROGRESS · 05 YOUR TRAINING · 06 THE APP (Q8) · 07 UNDER THE HOOD · 08 HOW IT WAS BUILT.** Every chapter is a `<section aria-labelledby>` with an `<h2>` (`tabIndex=-1`, focus target of jumps). Anchor ids: `log`, `goal`, `crew`, `progress`, `training`, `app`, `hood`, `built`.

*Build amendment 2026-12-29 (review 20):* 06–08 have no stage card around their content: it already consists of cards or images, and a card around them would give card in card in the same colour.

### 6.4 Stage M2 – Log a set
```
 BENCH PRESS                         SET 2 / 4
 Last time 80 × 8 · Best 85 × 8
 [ −  82.5 kg  + ]   [ −  8 reps  + ]              ← real Stepper ×2
              (  HOLD  )                           ← HoldToLogButton
           HOLD TO LOG SET 2
 ( 80 × 8 ) ( 82.5 × 8 )                           ← SetChip row
 VOLUME  1 300 kg                                  ← RollingNumber
 [ ] Tap to log                                    ← Switch (local state only)
```
- 4 sets, set 1 pre-logged. A logged weight **above 85 kg** marks that chip `record` (gold) and announces "New record: 87.5 kg × 8". After set 4: "ALL SETS LOGGED", disc disabled, RESET restores.

### 6.5 Stage M3 – Hit your goal
- `GoalCard` with `count` 2, `goal` 3, an **in-memory `flagStore`**, `saveEvent` null, **no `onOpen`**: the card is static.
- SAVE A WORKOUT → `count` 3 + fresh `saveEvent` → G3 plays once; the button then reads RESET.
- *Build amendment 2026-12-29:*
  - `GoalCard.onOpen` becomes optional. Without it the ring view renders the same content in a static `Card` (no button, no "Change goal" label; the ring's `valueText`, caption and goal line are read as normal text), and the "no goal yet" view leaves out SET GOAL. With `onOpen` (Today, `/dev/ui`) output is unchanged.
  - The "played" state is latched inside `GoalCard`, so RESET remounts it with a new `key` and a **new** in-memory store. The store object must be stable between renders.
  - The save event is a local object passed as a prop. **Never call `markWorkoutSaved`**: it is shared module state, and a signed-in member could then see a false celebration on Today.

### 6.6 Stage M4 – Your crew
```
 THIS WEEK  9 workouts · 6840 kg · 2:22 h cardio      ← one text line from crewTotals(rows)
 CrewRow ×5 (Ada, Bo, Cy, Dot, Eli; real LivingBlobs via CrewRow, seeds show-ada … show-eli (D11); positive tags only)
 [ GIGGLE ] [ HELLO ] [ WINK ] [ WOW ]   [ AUTO PLAY: ON ]
 No ranking: everyone is measured against their own goal.
```
- Rows not openable. `useCrewPlay` + `CrewPlayContext` inside the stage (fallback: `buildScene` per pair). AUTO PLAY on with spec 16 timings; GIGGLE first (the first button; automatic scenes keep spec 16's random weights). Reduced motion or "Animated blobs" off: scene buttons disabled with a one-line reason.

*Build amendments 2026-12-29:*
- **Rows:** `CrewRow.onOpen` becomes optional. Without it the row is a static compact `Card` with the same content: the visible content is `aria-hidden`, preceded by a visually hidden text with the spoken summary. For that, `crew.ts` gets a pure extraction: the part of `rowAriaLabel` before ". Open…" becomes its own exported function, and `rowAriaLabel` returns the same strings as before. With `onOpen`, markup is unchanged. In the showcase the rows are an `<ul>`, `showCounts` true, `ringReady` once the stage has been seen.
- **Card in card:** the rows and the M3 `GoalCard` have the stage's own surface colour. Their wrapper takes a negative inline margin equal to the inner card's padding (`--card-pad-compact` for rows, `--card-pad` for `GoalCard`), so their content lines up with the stage content and keeps its room at 320 px.
- **Totals:** **`CrewTotals` is not reused** (own `h2`, own live region, four tiles too tight inside a stage card). One plain text line built from the pure `crewTotals(rows)`, `formatVolume` and `cardioRecap(cardioSec)`. No shared change, no live region.
- **Scene buttons:** `useCrewPlay` and the scheduler stay untouched. The showcase provides a stable wrapper as `CrewPlayContext`: `register` stores the handle and forwards to the controller (its cleanup undoes both), `changed` forwards. A button press runs, inside `contextSafe`:
  1. cancel the previous button scene;
  2. `controller.detach()`;
  3. pick a pair: a random row that is running and whose next row is running too, sorted by DOM order (fallback: the last two rows, they are closest to the buttons);
  4. kill the tweens on both bodies and clear their transform. This is needed because the press itself already made the scheduler glide an automatic scene home, and that glide would wipe the new scene;
  5. `buildScene(kind, upper, lower, 'vertical', false, random reactor)`;
  6. on the timeline's `onComplete`: `controller.attach()`, only if AUTO PLAY is still on and motion is allowed. The next automatic scene then waits spec 16's first delay (4–8 s).
- **AUTO PLAY** off = `detach()`, on = `attach()` (not during a button scene: step 6 does it). `useCrewPlay` re-attaches by itself on mount and when motion is switched back on, so the showcase effect that applies the toggle runs **after** the hook and also depends on the motion setting. Motion switched off, or unmount, during a button scene: cancel it. Off screen needs no code: paused blobs already stop the scheduler.

### 6.7 Stage M5 – See progress
- `[ SQUAT | RUNNING ]`, `RecordsTiles`, `ExerciseChart` (12 weeks, line draws, record point gold, readout by drag / ‹ ›), REPLAY.
- Squat record 120 × 5 last week (matches the M6 persona, D10). Running: km, min/km, longest distance gold. Rows built from the visitor's `today` backwards.
- *Build amendment 2026-12-29:* `ExerciseChart` keeps its own readout announcement (unchanged component). It draws and announces on mount, so the stage mounts it only when the chapter is first seen, with its height reserved (no layout shift). Otherwise the line would draw off screen and a screen reader would hear a squat value while still in the hero.

### 6.8 Stage M6 – Your training (new)

**Chapter text**
```
 05 · YOUR TRAINING
 ALL OF IT, AT A GLANCE.                                   ← type-display-m
 A year of made-up training by one person: volume, consistency,
 muscle groups and records. Pick a week and every view follows.   ← body-m --text-mid
 BUILT WITH  SVG · scaled divs · GSAP · linked selection
```

#### 6.8.1 Layout, compact (390 px)
```
 ┌ stage card ─────────────────────────────────────────┐
 │ (·) YOUR TRAINING · MADE-UP PERSONA                  │ ← header: Blobatar 32 px (seed show-persona) + label
 │ [ 12 WEEKS | 12 MONTHS ]                             │ ← SegmentedControl (real)          view A
 │ ┌──────────────┐ ┌──────────────┐                    │
 │ │ 41           │ │ 135 200 KG   │                    │ ← 4 tiles, 2 × 2: value title-m tabular
 │ │ WORKOUTS     │ │ VOLUME       │                    │   (RollingNumber) + label-s + "before" line
 │ │ 12 wks before: 36│ 12 wks before: 118 400│         │
 │ ├──────────────┤ ├──────────────┤                    │
 │ │ 38:20 H      │ │ 96.4 KM      │                    │
 │ │ TRAINING TIME│ │ CARDIO       │                    │
 │ └──────────────┘ └──────────────┘                    │
 │ WEEKLY VOLUME                                        │ ← label --text-mid                   view B
 │ WEEK OF 14 DEC      4 workouts · 15 100 kg   [‹][›]  │ ← ChartReadout (real)
 │ ▂▃▃▄▁▄▅▄▅▅█▂   (selected bar full chalk)             │ ← BarChart (real) + scrub layer (new)
 │ 28 SEP                                  THIS WEEK    │
 │ CONSISTENCY                                          │ ← label                              view C
 │ M ▪▫▪▪▫▪▪▫▪▪▪▫                                        │ ← ConsistencyHeatmap (new) 7 × 12
 │ … 7 rows, selected week outlined, goal-met weeks     │
 │   underlined by a --primary-20 band                  │
 │ Trained on 41 of 80 days · goal met in 10 of 12 weeks│ ← body-s --text-mid (days up to today)
 │ MUSCLE GROUPS · SETS                                 │ ← label                              view D
 │ Legs      ███████████   86                           │ ← HBarList (real), 6 rows
 │ Back      █████████     72  …                        │
 │ RECORDS                                              │ ← label                              view E
 │ ──●────────●──────●───●──  (gold dots on a time axis)│ ← RecordTimeline (new)
 │ Squat · Heaviest weight 120 kg × 5 · 14 Dec     PR   │ ← list, newest first, max 5
 │ Bench press · Heaviest weight 85 kg × 8 · 10 Dec PR  │
 │ Running · Distance 15.2 km · 14 Nov             PR   │
 │ [ SHOW AS TABLE ]                                    │ ← ghost s, aria-expanded           view F
 └──────────────────────────────────────────────────────┘
```
Values above are the mock's; the real ones come from the generator (§9.5) and the visitor's date.

**Dashboard header (v3, D11).** One row at the top of the stage card: the persona's Blobatar, then `type-label` "YOUR TRAINING" (`--text-hi`) and `type-label-s` "· MADE-UP PERSONA" (`--text-low`). Like the app's own blob on Today and Me, it is a plain `LivingBlob` with no ring, no name and no tap reaction, just much smaller: size **`s`** (the crew-list size, 32 px), seed **`show-persona`**, `aria-hidden` (the label carries the meaning). It idles like every living blob (BL3, paused off screen, counted in `maxRunning`; showcase total 11 of 16). Reduced motion or "Animated blobs" off: the still Blobatar, the same as everywhere in the app. It does not take part in SC9 beyond its block's fade (block A). Gap between blob and label `--stack-gap` / 2 (8 px), row min height 32 px.

#### 6.8.2 The views

| View | What it shows | Component | Interaction |
|---|---|---|---|
| A · Range + tiles | WORKOUTS, VOLUME (kg, `formatVolume`), TRAINING TIME (`formatTotalTime`, e.g. "38:20 H"), CARDIO (km, `formatDistance(…, 'total')`); each with "12 weeks before: …" / "12 months before: …" like the real stats tile | `SegmentedControl`, `RollingNumber`, tile markup copied from the `Tile` pattern in `StatsDashboard` (it is not exported) | **Range switch** (interaction 1) |
| B · Volume bars | 12 WEEKS: 12 weekly bars (current week + 11), 12 MONTHS: 12 monthly bars (current month + 11). Value = volume kg. Selected bar is drawn as `current` (full chalk), the others `--primary-60`. No goal line | `BarChart` (real) + `ChartReadout` (real) + **`ScrubBars`** layer (new) | **Select a period** (interaction 2): tap, scrub, ‹ ›, ← → / Home / End |
| C · Consistency heatmap | GitHub-style grid, rows Mon–Sun, one column per week: 12 columns (12 WEEKS) or 52 columns (12 MONTHS). Cell colours as the calendar: no workout `--surface-3`, 1 workout `--primary-60`, 2+ workouts `--accent` (the app's existing rule, spec 07 K1). Goal-met weeks get a 3 px `--primary-20` band under their column. Future days of the current week are empty outlines. The **selected period** gets a 2 px `--primary-text` outline (one column for a week, the month's columns for a month) | **`ConsistencyHeatmap`** (new) | Follows the selection; not tappable itself (cells are too small for 48 px targets) |
| D · Muscle groups | Sets per main muscle group in the range, 6 rows, sorted | `HBarList` (real) | Tweens on range switch (built-in D2) |
| E · Records timeline | A horizontal time axis over the range; each record is a gold dot; below, the records of the range, newest first, max 5, text from `recordHeadline` + `dayMonth`, a `PR` tag (`type-label-s`, chalk outline as on Me). Records inside the selected period get a chalk ring on their dot and `--text-hi` text; others `--text-mid` | **`RecordTimeline`** (new) + `recordHeadline` | Follows the selection |
| F · Table | SHOW AS TABLE reveals three real `<table>`s: periods (period, workouts, volume kg, training time, cardio km), muscle groups (group, sets), records (date, exercise, record). Visible to everyone, not only screen readers | plain HTML, `type-body-s`, tabular numbers | ghost toggle, `aria-expanded`, `aria-controls` |

Why these five and not more: one range, one selection, four cards keep the phone stage scannable in one thumb scroll (~1.4 screens). Pace and body weight are left out (pace is in M5; body weight is personal and not a highlight).

#### 6.8.3 The two interactions

**1 · Range switch** (`SegmentedControl`, 2 options, arrow keys built in)
- Tiles roll to the new totals (RollingNumber). Bars and muscle rows tween old → new (their built-in D2, `base`, `soft`). Heatmap and records crossfade (SC10). The selection resets to the latest period. Polite live region: "12 months: 176 workouts, 512 300 kilograms, 141 hours, 381 kilometres of cardio."

**2 · Select a period** (bars)
- `ScrubBars` is a transparent layer exactly over the `BarChart` plot, `role="slider"`, `aria-label="Selected week"` (or "Selected month"), `aria-valuemin=1`, `aria-valuemax=12`, `aria-valuenow`, `aria-valuetext="Week of 14 December: 4 workouts, 15 100 kilograms"`. `tabIndex=0`.
- **Pointer** (same pattern as `LineChart` C4): mouse → pointer capture and select at once; touch → `pending` until `AXIS_LOCK_PX`, then horizontal = scrub (capture, nearest bar follows the finger), vertical = page scroll (released). A tap without movement selects the bar under the finger. Ignores starts inside `EDGE_ZONE` (iOS back swipe). Second pointers ignored. `touch-action: pan-y`.
- **Buttons:** `ChartReadout` ‹ › (48 px), disabled at the ends, labels "Previous week" / "Next week" (or month).
- **Keys:** ← → one step, Home / End first / last.
- On change: the readout text swaps (not animated, C5); the selected bar's colour swaps at once (`current`, no transition: frequent action); the heatmap outline moves (SC11); record rows in the period brighten (SC12). No live-region message per step (the slider's `aria-valuetext` speaks).
- *Build amendment 2026-12-29:* `ChartReadout` gets `announce?: boolean`, default `true` (app callers unchanged). `announce={false}` renders no live region and starts no timer; M6 uses it. **Exception, ‹ › buttons:** focus is then on the button, so the slider's `aria-valuetext` is not read. After a ‹ › press (only then, not after tap, scrub or slider keys) the page's live region says the same text as `aria-valuetext`, 300 ms after the last press.

#### 6.8.4 Gold and colour rules
- Gold only for records (dots, never the list text) and for 2+ workout days in the heatmap (the app's calendar rule). Tiles, bars and muscle rows stay chalk.
- `--text-low` only on `--surface-1`.

#### 6.8.5 Medium and expanded
- The chapter text sits **above** the dashboard (it needs the width). Dashboard grid by container query on the stage:
  - **≥ 720 px:** range switch top right on the same row as the dashboard header (Blobatar + YOUR TRAINING · MADE-UP PERSONA); tiles in one row of 4; then two columns `minmax(0, 1fr) minmax(0, 1fr)`: [B volume bars | C heatmap], [D muscle groups | E records]; F below, full width.
  - At 1280 px with the rail: content ≈ 900 px → two cards of ≈ 440 px.
- Heatmap cell size: `floor((width − gaps) / columns)`, gap 2 px (12 columns) or 1 px (52 columns), cells square, max 20 px. At 390 px, 12 MONTHS gives ≈ 5 px cells: a texture, by design; the numbers are in the summary line and the table.
- Hover (fine pointer only) does **not** select: the selection stays explicit (click, drag, keys). The cursor is `ew-resize` over the scrub layer.

#### 6.8.6 Copy
- Heatmap summary: "Trained on {days} of {total} days · goal met in {met} of {weeks} weeks." (12 MONTHS: "… in {met} of 52 weeks").
- Empty current week: readout "THIS WEEK · no workout yet" when today is Monday and the persona has not trained yet (the generator avoids this on Mondays, §9.5, so it is only a fallback).

### 6.9 Under the hood (M7a)
A bento of 6 static cards (`--surface-1`, title `title-s`, 2–3 lines `body-s --text-mid`).

> **Amended 2026-12-29 (review 20 M2, N11; approved by the user):** the texts below are the current ones. The first wording claimed more than the repository shows.
> **Amended 2026-12-29 (second review R1; confirmed by the user on staging, 2026-12-29):** PRIVATE CREW names everything friends see, also the totals per training day and cardio.

| Card | Text |
|---|---|
| OFFLINE-SAFE | "A workout is kept on the phone while you train and sent through an outbox. The save function is idempotent, so a retry never creates a second workout." |
| SECURE BY DEFAULT | "Row-level security on every table. Workouts are saved only through one security-definer function that also enforces the Monday–Sunday week lock." |
| PRIVATE CREW | "Friends can't open each other's workout logs. They see totals per week and per training day, muscle groups, cardio and recent records, served by a few database functions. If you don't share, you don't see others' numbers either." |
| DATA-DRIVEN WRAPPED | "A year-in-review story whose slides, conditions and copy live in JSON; a seeded random gives each member their own story, the same on every reload." *(text only, no Wrapped UI, D5)* |
| MOTION SYSTEM | "One set of motion tokens, GSAP for choreography, mostly transform and opacity, and a reduced-motion version of every animation." |
| TESTED LIKE A PRODUCT | "Since version 1.6.0, every release is compared with the one before it on 4 phone sizes in 2 browser engines. A screen that was not meant to change must match to the pixel. Plus SQL smoke tests and unit tests." |

### 6.10 Design system strip (should, S-S2)
Three swatches (BLACK "the rule", CHALK "the voice", GOLD "the reward"), a type specimen, three easing curves with PLAY (SC7). Values read from the tokens.

*Build amendment 2026-12-29 (review 20):* the strip sits in chapter 07, under the six cards; it is not a chapter of its own.

### 6.11 The app (should, S-S1, Q8)
- Phone carousel: **8 images (Today, workout focus, summary, Crew, member sheet, Me with stats, Exercises sheet, calendar sheet)**, 390 × 844 at 2×, JPEG, lazy, each a `<figure>` with caption and full alt text. Native `scroll-snap` + ‹ › buttons + "3 / 8". *(v2: the Wrapped slide is replaced by the calendar sheet, D5.)*
- One desktop image (1440 × 900, Crew or Me).
- Images in `public/media/showcase/`, captured with the mock backend.

### 6.12 How it was built (M7b) and footer
```
 08 · HOW IT WAS BUILT
 SPEC. BUILD. REVIEW. SHIP.
 [paragraph 1: the AI team, §11.5]
 [the loop as 7 small steps in a row / stack, §11.5]
 [paragraph 2: my role, §11.5]
 Release timeline (newest first, 5 shown, SHOW ALL)
 Facts row (same source as the hero, more items)
 Author block: MADE BY · {AUTHOR.name} · {AUTHOR.role} · [GITHUB] ([LINKEDIN] only when AUTHOR.linkedin is set)
 ───────────────
 [OPEN MOVA]  Source on GitHub ↗
 All data on this page is made up. MOVA 1.9.0
 [ ] Slow motion (S-S3)
```
- Author block (v3): kicker MADE BY (`type-label --text-mid`), name (`title-s`), role (`body-s --text-mid`), then the button row. No intro line, no Blobatar (D11). GITHUB is a `secondary s` external link (`target="_blank"`, `rel="noopener noreferrer"`, accessible name "Vassilij Misenko on GitHub (opens in a new tab)"). LINKEDIN is not rendered while `AUTHOR.linkedin` is absent; the row then holds GITHUB alone, left-aligned.
- The loop renders as an ordered list (`<ol>`), 7 items: SPEC · MY ANSWERS · BUILD · REVIEW · PHONE CHECK · IPHONE TEST · RELEASE. Compact: 2 columns of chips with step numbers; expanded: one row with thin chalk arrows (decorative, `aria-hidden`). No animation beyond the chapter reveal.
- Links to the repo files that prove it: `CLAUDE.md`, `.claude/agents/advisor.md`, `.claude/agents/coder.md`, `docs/specs/`, `docs/reviews/` (text links, GitHub URLs).

### 6.13 Start page link (Q5)
After the five moments in WHAT'S INSIDE: `ButtonLink` `secondary` full width (`medium:max-w-(--action-max)`), "SEE IT IN ACTION", `to="/showcase"`. Below the first viewport on every phone: screenshots identical, markup snapshot changes (expected).

### 6.14 Document head (Q6)
`index.html`: `description`, `og:title`, `og:description`, `og:type=website`, `og:url`, `og:image` (absolute production URL of `/og.png`), `og:image:alt`, `twitter:card=summary_large_image`, `theme-color` `#0f0e0c` (mirrored literal of `--bg`, with a comment). `public/robots.txt`: allow all, `Disallow: /dev/`, `Disallow: /wrapped/preview`.

*Build amendment 2026-12-29 (review 20):* `og:title` is "MOVA · A workout tracker for friends". There is **no `og:url`**: it would name one canonical address for every page, so a shared `/showcase` or invite link could be treated as the start page.

### 6.15 Settings link for members (Q10, new)
**Where:** `src/features/profile/ProfileSheet.tsx`, a new last section **after ACCOUNT and after ADMIN (if shown), directly above the version line**. It is the quietest place: members who look around find it, it never competes with the real settings.
```
 ABOUT MOVA                                                ← h3 type-label --text-mid, id settings-about
 [            SEE THE SHOWCASE ›            ]              ← ButtonLink secondary m, w-full, to="/showcase"
 The public page for people outside the crew.             ← type-body-s --text-low
 Everything there is made up.
```
- Same markup pattern as the other sections (`<section aria-labelledby="settings-about">`, `flex flex-col gap-2`). Accessible name "See the showcase".
- `ButtonLink` pushes history: back returns to the open Settings sheet. The sheet is unmounted by the route change (no sheet exit animation), exactly as when Today's Wrapped card opens `/wrapped`.
- **Bundle:** `ProfileSheet` is a lazy sheet chunk (`sheets.ts`), and `ButtonLink` / router `Link` are already in the entry. **Entry cost: 0 bytes**; the profile chunk grows by ≤ 0.15 kB gzip. The `/showcase` route itself adds its lazy-import line to the entry (§16).
- **Phone check:** the section sits below the visible part of the sheet on all 4 phone viewports → 0 differing pixels; the `me-profile` markup snapshot changes (expected, §18).
- No new animation (the sheet's content does not animate per section).

---

## 7. Gestures & button alternatives

| Interaction | Gesture | Button / keyboard |
|---|---|---|
| Log a set | Press and hold the disc (0.7 s) | **Tap to log** switch; Enter / Space fills the ring |
| Change kg / reps | – | Stepper − / + (auto-repeat), tap to type |
| Goal celebration | – | SAVE A WORKOUT / RESET |
| Blob reaction | Tap a blob | Labelled blobs are buttons: Enter / Space; crew scenes via GIGGLE / HELLO / WINK / WOW |
| Crew play | – (automatic) | AUTO PLAY toggle; scene buttons |
| M5 chart readout | Tap / drag across the chart | ‹ › in the readout (existing `ExerciseChart`) |
| M5 exercise switch | – | Segmented control, arrow keys |
| **M6 range** | – | Segmented control 12 WEEKS / 12 MONTHS, arrow keys |
| **M6 select a period** | Tap a bar, or drag horizontally across the bars | ‹ › in the readout (48 px); slider keys ← → Home End |
| **M6 table** | – | SHOW AS TABLE / HIDE TABLE |
| Gallery | Horizontal swipe (native scroll) | ‹ › buttons, Tab to each figure |
| Chapters | Scroll | SEE IT MOVE ↓, CHAPTERS list / rail, ↑ CHAPTERS links |
| Settings link | – | SEE THE SHOWCASE › (a link) |

New gesture code: only the M6 scrub layer, a copy of `LineChart`'s proven pointer pattern (axis lock, edge zone, capture, primary pointer only).

---

## 8. Animations

Tokens only (`src/lib/motion.ts`, `tokens.css`). Transform and opacity only, except colour and `clip-path`. GSAP in `useGSAP` with a scope ref. Every new animation has a reduced fallback. **No new motion token is needed**: M6 reuses `sequence.progress` (D1 / K1 values).

### 8.1 New (showcase only)

| # | What | Trigger | Properties | Duration | Easing | Reduced motion |
|---|---|---|---|---|---|---|
| SC1 | Hero entrance | First paint after `whenSplashLeaving`, once per load | Blobs: opacity 0 → 1 + scale 0.9 → 1 (`sequence.landing.blobDelays`); text: opacity + `y` 12 → 0 (`restDelays`) | `base` | `snappy` | opacity only, `fast`, no stagger |
| SC2 | Chapter reveal | Chapter enters viewport (IO, `rootMargin: -10%`, once) | Text and stage: opacity 0 → 1, `y` 16 → 0; stage 0.05 s later | `base` | `snappy` | opacity only, `fast` |
| SC3 | Facts count-up | With SC1 | `RollingNumber` | existing | existing | snap |
| SC4 | Stage reset | RESET | Stage body opacity 1 → 0 → 1 | `fast` / `fast` | `snappy` | instant swap |
| SC5 | Chapter list (compact) | CHAPTERS tap | opacity 0 → 1, `y` −8 → 0; close `fast` | `base` in, `fast` out | `snappy` | opacity only |
| SC6 | Rail current chapter | Scroll into a chapter | `color` only | `fast` | `color` | same |
| SC7 | Easing curves (S-S2) | PLAY | Dot `transform` along its curve | `emphasis` | the curve | dots jump to end, opacity `fast` |
| SC8 | Gallery ‹ › | Button | `scrollBy({ behavior: 'smooth' })` | browser | browser | `behavior: 'auto'` |
| **SC9** | **Dashboard entrance** | Stage enters viewport (IO `rootMargin: 0px 0px -20% 0px`, once per page load). *Build amendment 2026-12-29 (review 20, M1):* a share of the window, not of the tall stage, which a low window could never show | Blocks A–E: opacity 0 → 1, `y` `sequence.progress.blockY` → 0, delays `blockDelays`; tiles roll from 0 (`RollingNumber`); `BarChart` and `HBarList` get `reveal` (their own D1 growth, `barsAfter`, `barStagger`, `rowStagger`); heatmap: `clip-path` `inset(0 100% 0 0)` → `inset(0)` (one wipe, left = oldest to right = today), starts `barsAfter` after its block; record dots: opacity 0 → 1 + scale `prScale` → 1, delays `recordDelays`, after the axis appears | blocks `base`; wipe `emphasis`; dots `base` | `snappy` | Everything at its final state with one opacity fade `fast` (blocks); tiles show the final numbers; bars / rows `set` (built-in) |
| **SC10** | **Range switch** | 12 WEEKS ⇄ 12 MONTHS | Tiles roll (RollingNumber); bars / rows tween (built-in D2: `base`, `soft`); heatmap + records: crossfade opacity 1 → 0 → 1 while the data swaps (C2 pattern) | crossfade `fast` out + `base` in | `snappy` | instant swap for the crossfade; tiles snap; bars / rows `set` |
| **SC11** | **Heatmap selection outline** | Selection changes | Outline `transform: translateX` (and `scaleX` for a month's width, `transform-origin: left`) | `fast`; **during a scrub it follows directly** (`gsap.set`, as LineChart C4) | `snappy` | `set` |
| **SC12** | **Records in the period** | Selection changes | Text colour `--text-mid` → `--text-hi`; dot ring opacity 0 → 1 | `fast` | `color` / `snappy` | same (colour and opacity only) |
| **SC13** | **Table toggle** | SHOW AS TABLE | Table region opacity 0 → 1, `y` −8 → 0; hide `fast` | `base` in, `fast` out | `snappy` | opacity only |
| – | Hover on cards / rail links | Fine pointer only | background `--surface-1` → `--surface-2` | `fast` | `color` | same |

Why so little motion in M6 interactions: selecting a week is a frequent, exploratory action (Emil: tens of times → reduce). The bar colour swaps instantly, the outline moves in 160 ms, the readout text is not animated. The motion budget is spent once, on the entrance (rare, explanatory), and on the range switch (occasional; the tweens show *what changed*).

### 8.2 Reused, unchanged
Hold-to-log §9.4 A–D and F10 (spec 01, 06) · G3 (07) · R1 (07) · C1–C4 chart (07) · D1 / D2 bars and rows (07) · BL3–BL7, BL12, play scenes incl. Giggle, eye-follow (16) · RollingNumber.

### 8.3 Performance rules
- Blobs: hero 5 + crew 5 + dashboard persona 1 = 11, under `maxRunning` 16; paused off screen / tab hidden.
- No stage starts motion while off screen (AUTO PLAY pauses when the crew stage is off screen).
- M6: the generator runs once per mount (memoised by `today`); range data computed once per range; the scrub updates only selection state (no re-layout of bars; `BarChart` keeps its `scaleY` values since the bar values do not change on selection). Heatmap of 52 × 7 = 364 cells is one SVG with `<rect>`s, no per-cell listeners.
- iPhone target: no long task > 50 ms while scrubbing or switching range; CPU idle on the hero ≤ 10 % over 10 s.

---

## 9. Data (made up, showcase only)

### 9.1 Where it lives
- `src/features/showcase/data.ts`: hold stage, goal, crew rows, M5 chart rows.
- `src/features/showcase/dashboard/dashboardData.ts`: the M6 generator and record list (§9.5).
- `src/features/showcase/author.ts`: the user's texts (§11.4).
- `src/features/showcase/facts.ts`: repo numbers (§9.4).
Nothing outside `src/features/showcase/` imports these (§10.2 test).

### 9.2 Shape and rules
- **Dates** come from the visitor's local `today` (`useToday`), counted back in weeks, so nothing looks stale.
- **People:** Ada, Bo, Cy, Dot, Eli with seeds `show-…` (D4). The dashboard persona has no name on screen ("Made-up persona"); its Blobatar uses the seed `show-persona` (D11).
- **Units:** kg, km, min/km, h:mm, via the app's formatters.
- **Types:** real types where they exist (`CrewRow` row type, `ProgressRow`, `Bar`, `HBar`), so an app type change breaks the showcase at compile time.

### 9.3 State and storage
All state is React state; reload = start state. In-memory stores where a component expects one. **No** storage writes by showcase code; prefs are only read.

### 9.4 Facts (D9)
`facts.ts`: `{ specs, reviews, releases: [{ version, date, line }], migrations, phoneCheck: { viewports: 4, engines: 2, routes } }`. `facts.test.ts` checks them against `docs/specs/*.md`, `docs/reviews/*.md`, `supabase/migrations/*.sql`, `ROUTES`, `package.json` and the release table in `docs/NEXT.md`.
- *Build amendment 2026-12-29:* a **review** is a file in `docs/reviews/` whose name ends in `-review.md`. Baselines and build notes do not count. That is **19** today; the test counts with that suffix. Review 20 makes it 20: `facts.ts` and the README number change in the same commit that adds `20-showcase-review.md`.

### 9.5 Dashboard generator (M6)
- **Grid, not dates:** data is defined per **(week index w, weekday d)**, w = 0 is the current week (Mon–Sun), w = 0…52. A day's date is `addDays(weekStartOf(today), −7w + d)`. Days after today are empty. So every visitor sees the same weekly pattern; only the current week depends on the weekday.
- **Seeded:** `scopedRng('show-dashboard', 'w{w}d{d}')` (pure, from `wrapped/engine/rng.ts`) decides per day: rest / strength / cardio / both, using a fixed weekly template (Mon strength, Tue cardio, Thu strength, Sat strength or long run, Sun rest) plus seeded skips. Fixed story beats on top: a **two-week break** (w = 30, 31, holiday), a **sick week** (w = 7, 1 workout), a slow ramp-up in the oldest 8 weeks, and **at least one workout on Monday of w = 0** so the current week is never empty on a Monday.
- **Per strength workout:** sets 16–24, volume 2 800–4 600 kg rising ~0.4 % per week from old to new, duration 50–75 min, muscle split from the template day (push / pull / legs). **Per cardio workout:** running 5–15.2 km at 4:48–5:45 min/km, or cycling 20–42 km. A few days (≈ 4 a year) have 2 workouts (heatmap gold).
- **Weekly goal:** 3 workouts; "goal met" = ≥ 3 that week.
- **Records** (fixed list, gold dots): squat 120 kg × 5 (w = 1, Mon) · bench press 85 kg × 8 (w = 2, Thu) · running 15.2 km (w = 6, Sat) · deadlift 150 kg × 3 (w = 12) · cycling longest ride 42 km (w = 18, Tue) · pull-up extra weight 10 kg × 6 (w = 26). Kinds and metrics are real `PrType`s so `recordHeadline` formats them.
- **Aggregates** (pure functions in the same module, unit-tested): `periods(range)` → 12 `{ key, label, workouts, volumeKg, seconds, cardioM }`; `totals(range)` and `totalsBefore(range)`; `heatmap(range)` → cells `{ date, count, future }` + goal-met weeks; `muscleSets(range)` → `HBar[]`; `recordsIn(range)`.
- *Build amendment 2026-12-29:*
  - The grid is **w = 0…105**, not 0…52: "12 months before" needs about two years of days.
  - The heatmap has **one column per week the range touches** (12 for 12 WEEKS, 48–53 for 12 MONTHS, because 12 calendar months can touch 53 weeks), and the summary line says that number instead of a fixed 52 (§6.8.2 C, §6.8.6). So heatmap, tiles and table always agree.
  - The pace record is replaced by a **longest ride** (42 km; other rides stay below it): the app never treats pace as a record (spec 12 Q7), so there is no such `PrType`.
  - Story: w = 12…23 is patchier and the weeks older than a year are less regular, so the latest 12 weeks are up on all four tiles and 12 MONTHS is up on volume. Rides and long runs alternate by week.
- **Test** `dashboardData.test.ts` (node, in `npm test`): with a frozen `today` (2026-12-23) the totals of both ranges equal a snapshot; no future day has data; units are metric; every record lies inside 52 weeks; the generator is deterministic (two runs equal).
- **Size:** generator + aggregates ≤ 3 kB gzip; no data table is stored (only the template and the beats).

### 9.6 Data model / RLS
No migration, no table, no function, no policy. RLS impact: none (also for the Settings link: a route link, no query).

---

## 10. Security, privacy and publish readiness

### 10.1 Rules
| Rule | How it is guaranteed |
|---|---|
| No Supabase call from the showcase | Static: §10.2 guard. Runtime: Playwright, signed out, `/showcase` + every stage action → **0 requests** to the mock Supabase origin (§17 #3) |
| No session use | Only `useAuth().state.status` is read |
| No writes | Storage snapshot before / after all interactions equal except `mova.splashTimings` (§17 #4) |
| No third-party requests | All requests same-origin (§17 #5) |
| No personal data beyond the approved author texts | `author.ts` holds name, role and the GitHub URL (LinkedIn optional, absent now); no email (Q2); fake people with `show-` seeds |

### 10.2 Guard test
`src/features/showcase/showcase.guard.test.ts` (node): fails on a **direct** import under `src/features/showcase/` of `lib/supabase`, `lib/storage`, `features/workouts/outbox`, `features/exercises/{catalog,favourites,manageExercise}`, `features/profile/bodyWeight`, `features/auth/profileCache`, `features/stats/StatsDashboard`, `features/stats/useStats`, any `features/wrapped/` module **except** `wrapped/engine/rng`, or a module exporting a fetching hook (`useRecentWorkouts`, `useWeeklyGoal`, `useCrew`, `useCrewMember`, `useRecords`, `useExerciseProgress`, `useStats`, `useRoutines`, `useCalendarMonth`, `useWrappedStats`, `useCatalog`). It also fails if a file **outside** `src/features/showcase/` imports `showcase/data`, `showcase/dashboard/*` or `showcase/author`.

### 10.3 Publish readiness (Q3): audit of everything ever committed

The repo becomes public after the 1.9.0 release. **Everything that was ever pushed becomes visible**: every branch and tag on GitHub, the full history of every file (also deleted files), commit messages and author fields, and on GitHub itself issues, pull requests and their comments, Actions runs and logs, releases, and bot comments (e.g. Vercel). Local-only branches and stashes are not visible until pushed.

#### 10.3.1 Known findings and decisions

| # | Finding | Decision / action |
|---|---|---|
| F1 | A literal temporary password in `supabase/snippets/reset_password.sql` and in spec 05 §16 | **The password was changed long ago on all accounts** (user, 2026-12-28). Replace the literal in **both files** with `'<temporary password>'` plus a one-line comment "Set a fresh random password each time; never commit it." It stays in history: accepted, **no history rewrite**. The audit report never repeats the literal |
| F2 | Author email in every commit's author / committer field and in `CLAUDE.md`, `PLAN.md` (§ commits, § git setup), reviews 02 / 03 | **Stays as it is**, accepted as public (user, 2026-12-28). No no-reply switch, no scrubbing |
| F3 | `.env*` | Never committed; `.env.example` has no values. Audit confirms over the whole history |
| F4 | Supabase URL and publishable key | Only `<project>` placeholders in the working tree; they are in the production JS bundle by design (protected by RLS). Audit confirms no real project ref in history |
| F5 | `.claude/skills/emil-design-eng/` and `.claude/skills/review-animations/` are third-party skill files without a licence file | **Decided (user, 2026-12-28): remove from the repo before the switch** (build step 14, §10.3.2a). The user's local copies keep working (untracked + ignored). They stay in git history: accepted with the public history (Q3) |
| F6 | German user guides in specs, `.claude/agents/`, `docs/reviews/` | Not secret; they show the process (Q4). Keep |

#### 10.3.2 The audit (build step 15, read-only, run by the coder locally)
Output goes to `.compact-check/publish-audit/` (git-ignored). **Matched values are masked** in the report (first 3 characters + `…`); the report lists commit, file, line and pattern, never a full secret. Steps:

1. **Refs:** `git fetch --all --prune --tags`; list `git branch -r`, `git tag`, `git ls-remote origin`. Every ref on `origin` is in scope. Local branches not on `origin`: listed, out of scope unless the user pushes them.
2. **Identities:** `git log --all --format='%an <%ae>%n%cn <%ce>' | sort -u` → expect only the user's identity (F2) and GitHub's web-flow / bot identities. Anything else: report.
3. **Secrets over the whole history** (`git log --all -p` piped through a search, or `git grep -I -E '<pattern>' $(git rev-list --all)`): `sb_secret_`, `service_role` followed by a key-like value, `eyJhbGci` (JWTs), `[a-z0-9]{20}\.supabase\.co` (project ref), `postgres(ql)?://`, `password\s*[:=]`, `passwd`, `BEGIN [A-Z ]*PRIVATE KEY`, `ghp_`, `github_pat_`, `vercel_`, `xox[abp]-` (Slack), `AKIA` (AWS), `sk-` / `sk_live_`, `api[_-]?key\s*[:=]`. Words in prose (e.g. "service_role is never used") are expected; only value-like hits count. **A real secret → stop, tell the user, rotate it at the provider first**; history is the user's call.
4. **Files ever added:** `git log --all --diff-filter=A --name-only --format=` → flag `.env*`, `*.pem`, `*.key`, `*.p12`, `*.sqlite`, `*.db`, `*.log`, `*.har`, `.claude/settings.local.json`, `playwright-report/`, `test-results/`, `.compact-check/`, `.vercel/`, `node_modules/`, any `*.png` / `*.jpg` / `*.webp` / `*.gif` outside `public/` and `docs/` (screenshots could show real data: open each flagged image and describe it in the report), files > 1 MB.
5. **Deleted files:** `git log --all --diff-filter=D --name-only --format=` → review each for the patterns of step 3 at its last version.
6. **Personal and real-user data** in the working tree **and** history: emails (`[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[a-z]{2,}`, allow `example.com` / `example.org` and F2), UUIDs (`[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}`) in `supabase/snippets/`, `supabase/seed*`, `docs/`, `scripts/` (smoke-test UUIDs must be placeholders, spec 05 rule), phone numbers, street addresses, real first names or usernames of crew members and the **kept test accounts** (memory: kept permanently, so their names / emails must not appear with any password; list every occurrence), invite codes, real workout data or screenshots of real data.
7. **Commit messages:** `git log --all --format=%B` → search for the step 3 patterns, emails other than F2, and personal remarks; report.
8. **URLs:** list every distinct `https?://` host in the tree and history. Expected: production, staging (behind Vercel login: fine), GitHub, documentation sites. Report anything else (e.g. a Supabase dashboard URL with the project ref, a Vercel team URL).
9. **GitHub side** (cannot be read locally; listed for the user in the checklist): issues, PRs and comments, Actions runs / logs / artifacts, releases, wiki, projects, deployments, Vercel bot comments with preview URLs.
10. **Vercel previews:** confirm in the report that every non-production URL in the repo is a staging or preview URL; Deployment Protection is "Standard Protection" (all preview deployments protected; confirmed by the user 2026-12-28, checklist C4 done).
11. **Licence and third-party files:** list every file that is not the user's own work (skills F5: removed from the tree in step 14, present in history, accepted; fonts in `public/fonts/` with their licence files, any copied snippet) and whether its licence allows publishing.

#### 10.3.2a Publish-readiness fixes (build step 14, before the audit)
The coder makes exactly these two fixes, each its own commit, and reports everything else; any further fix needs the user's decision.

1. **F1:** replace the password literal in `supabase/snippets/reset_password.sql` and spec 05 §16 (§10.3.1). Commit `chore: replace temporary password with a placeholder`.
2. **F5 / C3:** stop tracking the third-party skills without deleting the user's local files:
   ```
   git rm -r --cached .claude/skills/emil-design-eng .claude/skills/review-animations
   ```
   and add to `.gitignore`, in a commented block:
   ```
   # Third-party Claude skills: kept locally, not published (spec 20 C3)
   .claude/skills/
   ```
   Check afterwards: both folders still exist on disk, `git status` shows them as ignored (not untracked), `git ls-files .claude/skills` is empty, `.claude/agents/` and `.claude/settings.json` (if tracked) are still tracked. The skills remain readable in history; that is accepted (Q3).
   - `skills-lock.json` (repo root) **stays tracked**: it holds only the source (`emilkowalski/skills`), commit and hash, no third-party content, and it documents where the skills come from and lets anyone reinstall them.
   - `.claude/agents/advisor.md` and `coder.md` refer to the skills by name; they keep working locally and need no change. Older specs and reviews that mention the skills are a historical record and are not edited.
   - The README "How it was built" may say in one line that the agents also used two public design-engineering skills by Emil Kowalski (installed locally, listed in `skills-lock.json`), without linking to a path in this repo.
   Commit `chore: stop tracking third-party skills`.

The audit (step 15) then runs on the state after these commits; its step 11 lists the skills as "removed from the tree, present in history (accepted, C3)".

#### 10.3.3 User checklist (for the release hand-off)
| # | Item | Status |
|---|---|---|
| C1 | Change the temporary password on every account that may still use it | **Done** (user, 2026-12-28) |
| C2 | Author email in commits and docs | **Decided: stays public** (user, 2026-12-28) |
| C3 | Third-party skills in `.claude/skills/` | **Decided: removed from the repo** (`git rm -r --cached` + `.gitignore`, step 14); local copies kept; they stay in history (accepted) (user, 2026-12-28) |
| C4 | Vercel → Project → Settings → Deployment Protection: Vercel Authentication on **all** preview deployments | **Done**: set to "Standard Protection" (all previews incl. staging protected, production public) (user, 2026-12-28) |
| C5 | GitHub: look through Issues, Pull requests, Actions, Releases, Wiki for anything private; delete Actions logs / artifacts you don't want public | open – check |
| C6 | Review the audit report; decide on every finding it lists | open – after step 15 |
| C7 | After the 1.9.0 release: GitHub → Settings → General → Danger Zone → **Change visibility → Public** | open – after release |
| C8 | Then: repo About (description, website = showcase URL, topics), Social preview image = `public/og.png`, LinkedIn Post Inspector with the showcase URL | open – after C7 |

Claude never changes repository settings or visibility.

---

## 11. README

### 11.1 Structure (English, rendered on GitHub)
```markdown
<p align="center"><img src="docs/readme/hero.png" alt="MOVA on a phone and a desktop: …" width="100%"></p>

# MOVA
**A workout tracker for friends where logging a set feels good.** Hold to log, hit your weekly goal,
see how your crew is doing, and watch your training add up.

**[Open the showcase →](https://mova-vm.vercel.app/showcase)** · [The app (invite-only)](https://mova-vm.vercel.app) · Built by [Vassilij Misenko](https://github.com/VassjaM)

<!-- 3 GIFs in a row (Q7): hold-to-log · goal celebration · crew Giggle, each ≤ 480 px wide, with captions -->

## Highlights            (one image or GIF + 2 lines each, the seven moments of §4.1:
                          hero, log a set, goal, crew, progress, training dashboard, under the hood)
## What I built         (role, scope, numbers from facts.ts; feature list incl. exactly one text line on Wrapped
                          (decided 2026-12-28), no Wrapped media)
## How it was built     (§11.5: the AI team, the loop, my role; links to CLAUDE.md, .claude/agents/, docs/specs, docs/reviews)
## Tech stack           (React 19 + TypeScript, Vite, Tailwind v4, GSAP, Supabase Postgres + RLS, Vercel)
## Architecture         (Mermaid: browser → outbox → save_workout RPC → Postgres; crew RPCs)
## Security & privacy   (RLS on every table, security-definer write path, reciprocal crew sharing, invite-only auth hook)
## Design system        (palette F, type, motion tokens, grain, reduced motion)
## Testing              (local Playwright phone check: 4 viewports × 2 engines × all routes, 0 differing pixels;
                          SQL smoke tests; unit tests; bundle budgets)
## Run it locally       (npm install, .env.local with your own Supabase project, migrations, npm run dev;
                          the showcase runs without any Supabase project)
## About me             (two lines, no intro text:
                          **Vassilij Misenko** · Frontend Developer
                          [GitHub](https://github.com/VassjaM)   ← a LinkedIn link is added only when AUTHOR.linkedin is set)
## License              ("Source visible for review. All rights reserved.")
```
- Mermaid preferred over diagram images. Every image has alt text; GIFs have a caption line.
- **Media list** (v2): `hero.png`, `gif-hold.gif`, `gif-goal.gif`, `gif-giggle.gif`, `shot-progress.png`, **`shot-dashboard.png`** (M6, 12 MONTHS with a week selected; replaces the earlier Wrapped image), `shot-me-desktop.png` (amendment 2026-12-29, user: Me instead of Crew on the desktop, which was half empty; also in the gallery, hero and OG image), `palette.png` (optional). No Wrapped image or GIF.
- No external badges except optional static shields.io labels.

### 11.2 Media pipeline (Claude runs it locally)
- **Script:** `scripts/showcase-shots/run.mjs` (`npm run showcase-shots`), dev-only, reusing `scripts/compact-check/lib.mjs`. Scratch output in `.compact-check/showcase-shots/`.
- **Showcase captures:** hero; each stage at its best frame (after the hold completes, celebration peak, mid-Giggle, chart with gold point, **dashboard after the entrance, 12 MONTHS, a week selected**); phone 390 × 844 at DSF 2 and desktop 1440 × 900; `page.clock` for determinism; `today` frozen so the dashboard numbers match the snapshot test.
- **GIFs (Q7):** `page.clock.runFor(1000 / 15)` + `page.screenshot({ clip })`, 15 fps, ≤ 4 s, ≤ 480 px wide, encoded with **`gifenc`** (dev dependency, installed in step 16; user OK 2026-12-28).
- *Amended 2026-12-29 (second review R6; user: no Wrapped in the showcase or its media):* all app screens, the desktop image included, are captured on Wednesday 18 November 2026, outside the Wrapped window, so no card appears.
- **App screens (Q8):** the mock backend (+ optional `scripts/showcase-shots/fixtures.mjs`), routes Today, workout, summary, Crew, member, Me, Exercises, calendar; JPEG quality 82.
- **Composites:** README hero (1600 × 800) and OG image (1200 × 630) from `scripts/showcase-shots/poster.html`.

### 11.3 Folders and limits

| What | Folder | Limit |
|---|---|---|
| README images and GIFs | `docs/readme/` | each PNG ≤ 400 kB, each GIF ≤ 2.5 MB, folder ≤ 8 MB |
| Showcase gallery images | `public/media/showcase/` | each ≤ 180 kB, folder ≤ 1.5 MB |
| OG image | `public/og.png` | ≤ 300 kB |
| Scratch | `.compact-check/showcase-shots/` (git-ignored) | deleted when done |

### 11.4 The author texts (Q2): final values

**One file:** `src/features/showcase/author.ts`. The coder creates it in step 2 **with the final values below** (no placeholders); the README uses the same values at the spots shown in §11.1.

```ts
/**
 * The person who built MOVA (spec 20 §11.4, values approved by him 2026-12-28).
 * Shown in the showcase hero, author block and footer, and repeated in README.md;
 * author.test.ts keeps both in sync. No email address here (spec 20 Q2).
 */
export interface Author {
  /** Full name as it should appear. Max 40 characters. */
  name: string
  /** One line, no full stop. Max 60 characters. */
  role: string
  /** GitHub profile URL, starts with https://github.com/ */
  github: string
  /** LinkedIn profile URL, starts with https://www.linkedin.com/in/. Optional: the button and README link render only when set. */
  linkedin?: string
}

export const AUTHOR: Author = {
  name: 'Vassilij Misenko',
  role: 'Frontend Developer',
  github: 'https://github.com/VassjaM',
  // linkedin: not set for now (user decision 2026-12-28)
}
```

| Key | Where it appears | Max length | Rule |
|---|---|---|---|
| `name` | Hero "Built by …", author block, footer, README title line and About me | 40 | plain text |
| `role` | Hero (after the name), author block, README About me | 60 | one line, no full stop |
| `github` | Author block GITHUB button, README title line and About me | URL | `https://github.com/` + a username |
| `linkedin` *(optional, absent now)* | Author block LINKEDIN button and README About me link, **only when set** | URL | `https://www.linkedin.com/in/…`, checked only when present |

There is **no `intro` field** (user, 2026-12-28): not in `author.ts`, not in the author block, not in the README.

**Gate (safety net):** `src/features/showcase/author.test.ts` (node, in `npm test`, every version):
- `author.ts` and `README.md` contain **no placeholder** (`/<<[A-Z_]+>>/`). Fails at any version, so a stray placeholder can never reach a release; with the values above it passes.
- `name` ≤ 40 and `role` ≤ 60 characters, both non-empty; `role` has no trailing full stop.
- `github` matches `^https://github\.com/[A-Za-z0-9-]+/?$`.
- `linkedin`: if the key is present it must match `^https://www\.linkedin\.com/in/[A-Za-z0-9-_%]+/?$`; if absent, nothing is checked and **`README.md` must not contain `linkedin.com`** (no dangling link).
- `author.ts` contains no `@` (no email).
- `README.md` contains `name`, `role` and `github` exactly as in `author.ts`, and `linkedin` too when it is set (they cannot drift apart).

To add LinkedIn later: set `linkedin` in `author.ts` and add the link to the README About me line; the button appears and the test checks both.

### 11.5 How it was built: the exact wording (Q4, for the user's final read on staging)

> **Amended 2026-12-29 (review 20 M2; approved by the user):** step 5 of the loop and paragraph 2 are reworded below.

**Showcase, chapter 08, paragraph 1 (the team):**
> "MOVA was built by one person working with AI. I used Claude Code with two agents: an **advisor** (Claude Opus) that researched, wrote every feature spec and reviewed the code against it, and a **coder** (Claude Sonnet) that implemented one build step at a time, each as its own commit."

**The loop (ordered list, 7 steps):**
> 1 SPEC – the advisor writes it, with open questions · 2 MY ANSWERS – I decide every open question and approve · 3 BUILD – the coder builds it step by step on a branch · 4 REVIEW – the advisor checks the code against the spec, readability, accessibility, security and motion · 5 PHONE CHECK – an automated Playwright comparison on 4 phone sizes in 2 browser engines; screens that should not change must match to the pixel · 6 IPHONE TEST – I test it on my iPhone on staging · 7 RELEASE – merged to production with a version number.

**Paragraph 2 (my role):**
> "My part: **product owner, designer, decision maker, reviewer and tester.** I set the goals and the look, answered the questions in the specs, approved or rejected each one, reviewed the code and tested the releases on my phone. The specs, reviews and agent instructions are all in the repository."

**README "How it was built":** the same three parts, plus links: `CLAUDE.md` (project rules for the agents), `.claude/agents/advisor.md`, `.claude/agents/coder.md`, `docs/specs/` ({facts.specs} specs), `docs/reviews/` ({facts.reviews} reviews), `docs/decisions.md`.

---

## 12. Indexing, SEO, link preview (Q6)
- Route title `MOVA · Showcase`; site-wide `<title>MOVA</title>`; description: "MOVA is a workout tracker for friends: hold to log a set, hit your weekly goal, see your crew. See the showcase."
- OG image: `public/og.png`. `robots.txt` as in §6.14.
- After release: LinkedIn Post Inspector, GitHub About + Social preview (checklist C8).

---

## 13. Edge cases

| Case | Behaviour |
|---|---|
| Signed in (Q10) | Showcase shown; OPEN MOVA → `/today`; global auth / outbox may run as on any page |
| Opened from Settings | Back returns to `/me/profile` with Settings open; OPEN MOVA → `/today` |
| A workout is in progress on this device | Untouched; OPEN MOVA → `/today` offers RESUME as usual. The Settings link works as any route link (the draft is kept in storage) |
| Offline after load | All stages work (code and data in the chunk). Gallery images not yet loaded show placeholder box + alt text |
| Offline before load / chunk fails | Existing `ChunkError` |
| Reduced motion | Every animation per §8; crew scene buttons disabled with a reason; dashboard shows final state with one fade |
| "Animated blobs" off | Respected (read only) |
| 320 px phone, landscape phone | One column, no horizontal page scroll; dashboard tiles stay 2 × 2 (values truncate never: `title-m` fits "999 999 KG" at 136 px; checked in the desktop / phone shots); 12-month heatmap cells ≈ 4 px |
| Browser zoom 200 % | Text wraps, stages grow, steppers and ‹ › stay ≥ 48 px |
| Today is Monday | The generator guarantees a workout on Monday of w = 0; the current week bar is never empty |
| Today is 1 Jan / a month boundary | 12 MONTHS uses calendar months back from today's month; the current month is partial and labelled "THIS MONTH" |
| Visitor's clock is wrong | Dates follow the clock; numbers stay plausible |
| Range switch during the entrance | The entrance finishes in its final state at once (`gsap` timeline `progress(1)`), then SC10 runs |
| Range switch during a scrub | The scrub ends (pointer released), selection resets to the latest period |
| Second finger during a scrub | Ignored (primary pointer only) |
| Scrub starts at the screen edge | Ignored inside `EDGE_ZONE` (iOS back swipe wins) |
| Vertical swipe on the bars | Page scrolls (axis lock), no selection change |
| Screen reader on the heatmap | `role="img"` with the summary line as its name; the table (view F) has every number |
| Rapid holds / SAVE taps / scene buttons | Guarded as in v1 |
| `/showcase/anything` (incl. old `/showcase/wrapped` links) | Redirect to `/showcase` |
| Tab hidden | GSAP and blobs pause; AUTO PLAY timer pauses |
| JavaScript off / crawler | `index.html` meta and `noscript` |
| A real member is named Ada | Harmless (different seeds, nothing links to a member) |
| `AUTHOR.linkedin` absent (now) | No LINKEDIN button, no README LinkedIn link; GITHUB alone in the button row |
| A placeholder slips into `author.ts` or the README | `author.test.ts` fails at any version, so no build reaches staging or a release with it |

---

## 14. Accessibility
- Landmarks: `header`, `nav`, `main`, `footer`. One `h1`, one `h2` per chapter, card titles `h3`.
- Skip link "Skip to chapters".
- Every stage has a one-line instruction that names the alternative ("Tap or drag across the bars, or use the arrow buttons").
- One polite live region for the page: new record, scene, **range summary** and ‹ › selection (M6). No message per scrub step (the slider's `aria-valuetext` speaks). *Build amendment 2026-12-29:* reused leaves with their own live region (`GoalCard`: "Weekly goal reached"; `HoldToLogButton`; the M5 `ChartReadout`) speak for themselves. The page region only says what no leaf says, so nothing is announced twice.
- M6: range = `SegmentedControl` (radio group); bars = slider (§6.8.3); `BarChart` itself stays `aria-hidden` (its numbers are in the slider text and the table); heatmap `role="img"` + summary; muscle groups are visible text rows; records are a list; SHOW AS TABLE gives real `<table>`s with `<caption>` and `<th scope>`.
- Contrast: `--text-low` only on `--bg` / `--surface-1`; heatmap levels differ in lightness, not only hue; gold 2+ days are also counted in the summary and table.
- Settings link: a real link (`ButtonLink`), visible label "SEE THE SHOWCASE ›", accessible name "See the showcase".
- Focus order follows the DOM; jumps focus the chapter heading; focus rings after keyboard input only.
- Crew AUTO PLAY toggle (WCAG 2.2.2); nothing flashes.

---

## 15. Build order (one commit per step; start only after v1.8.0 is tagged)

| Step | What | Commit |
|---|---|---|
| 0 | Branch `feature/showcase` from `staging` after the 1.8.0 release | – |
| 1 | **Read-only checks**, results in the hand-off: `useCrewPlay` outside the Crew panel; `LivingBlob` without `panel`; `GoalCard` with an in-memory store; `CrewRow` without `onOpen`; `BarChart` with a changing `current` and unchanged values does not re-animate visibly; `HBarList` D2 on new rows; `ChartReadout` props; transitive imports of the reused leaves make no Supabase call at import time | no commit |
| 2 | Route `/showcase` (lazy, outside the shell, before `/:tab/*`, `/showcase/*` → `/showcase`), page skeleton, header, chapter pattern, `data.ts`, `facts.ts`, **`author.ts` with the final values (§11.4)**, guard + facts + **author** tests, `LINKS.md` row | `feat(showcase): route, skeleton, data and guard tests` |
| 3 | Hero (M1, SC1, SC3), chapter navigation (rail, list, SC2, SC5, SC6) | `feat(showcase): hero and chapter navigation` |
| 4 | M2 Log a set | `feat(showcase): log a set stage` |
| 5 | M3 Hit your goal | `feat(showcase): goal stage` |
| 6 | M4 Crew and Giggle | `feat(showcase): crew stage` |
| 7 | M5 See progress | `feat(showcase): progress stage` |
| 8 | **M6 dashboard** (confirmed by the user): `dashboardData.ts` + test, dashboard header with the persona Blobatar (`show-persona`, D11), `ScrubBars`, `ConsistencyHeatmap`, `RecordTimeline`, stage layout compact / wide, SC9–SC13, table | `feat(showcase): training dashboard` |
| 9 | Under the hood, How it was built (§11.5 text), author block, footer (S-S3 if in budget) | `feat(showcase): under the hood and how it was built` |
| 10 | Should: design strip (S-S2) | `feat(showcase): design system strip` |
| 11 | Should: gallery (S-S1) with placeholder images | `feat(showcase): app gallery` |
| 12 | Start page link (Q5), `index.html` meta, `robots.txt` (Q6) | `feat(landing): showcase link, meta tags and robots.txt` |
| 13 | **Settings link** (§6.15) | `feat(settings): link to the showcase` |
| 14 | **Publish-readiness fixes** (§10.3.2a): F1 password placeholder; C3 `git rm -r --cached` of the two third-party skill folders + `.claude/skills/` in `.gitignore` (local copies kept) | `chore: replace temporary password with a placeholder` · `chore: stop tracking third-party skills` |
| 15 | **Publish-readiness audit** (§10.3.2), report in the hand-off, nothing else changed | no commit |
| 16 | Install `gifenc` (dev) + `scripts/showcase-shots/` | `chore(showcase): capture script and gifenc` |
| 17 | Captures: gallery images, OG image, README media (§11.1 list) | `chore(showcase): media` |
| 18 | README (§11) with the final author values (§11.4, no intro, no LinkedIn link) and one Wrapped text line | `docs: new README` |
| 19 | Local tests (§18), advisor review, fixes as separate `fix:` commits, then staging | `fix(showcase): …` as needed |

The author texts are final (§11.4); `author.test.ts` stays in `npm test` as a safety net against placeholders and drift.

## 16. Bundle and media budget

| Item | Budget |
|---|---|
| `/today` entry **JS** (`npm run bundle-size -- --ref v1.8.0`, "one stream") | **≤ +0.5 kB gzip** (amendment 2026-12-29, approved by the user: raised from 0.3, measured +0.45) (the `/showcase` lazy import + redirect, plus the few bytes of optional props in shared leaves). Settings link: **0 bytes** in the entry |
| Entry **CSS** (same command, "entry CSS"; amendment 2026-12-29) | **≤ +1.0 kB gzip** for the whole spec, including the 0.34 kB of steps 1–3. The saving from the source limit below is reported separately and is not extra headroom |
| `authPages` chunk (start page link) | ≤ +0.3 kB gzip |
| Profile sheet chunk (Settings link) | ≤ +0.15 kB gzip |
| Showcase chunk(s), own code + data | **≤ 40 kB gzip**, of which M6 (generator, scrub layer, heatmap, records timeline, layout, table) **≤ 9 kB**; not counting shared chunks the app already loads (React, GSAP, blobatar, components incl. `BarChart`). No Wrapped chunk is loaded by the showcase (v2) |
| Cold `/showcase` total JS transferred (signed out) | measured and reported; target ≤ cold `/` + 60 kB gzip |
| New runtime dependency | **none**. Dev-only: `gifenc` |
| Static media | §11.3 limits |
| No chunk > 500 kB | as always |

**CSS (build amendment 2026-12-29).** The entry JS figure (then +0.3 kB) never covered CSS: Tailwind writes the utilities of every lazy page into the one global stylesheet.
- **Limit the class scan to `src/`.** Tailwind currently scans the whole repo. Proof: `docs/reviews/01-design-system-review.md` is the only file that contains the left-transition utility, and that rule is in the built app CSS. Every spec, review and the new README would add dead rules. In `src/styles/index.css` add `source('..')` to the Tailwind import (`index.html` uses no classes). Own commit `chore(styles): scan only src for classes`. Compare the selector lists before and after: every removed selector must be unused in `src/`, including class names that are put together at runtime. The phone check must stay at 0 px.
- **Keep it small:** reuse utilities the app already ships; no one-off breakpoints or arbitrary values where a token utility exists; chart and heatmap geometry as SVG attributes or inline styles. Rules that only the showcase needs and utilities cannot express go into a CSS file imported by the lazy page, so they stay out of the entry.
- Over 1.0 kB: stop and report, do not raise the figure.

## 17. Acceptance criteria
1. `/showcase` opens signed out and signed in, on compact, medium and expanded, without login. `/showcase/wrapped` and any other sub-path redirect to `/showcase`.
2. The first screen at 390 × 844 shows: MOVA, pitch, author line, facts, "All data on this page is made up.", SEE IT MOVE, OPEN MOVA.
3. **Signed out, Playwright with the mock backend:** loading `/showcase` and playing every stage action (incl. both M6 ranges, a scrub, ‹ ›, the table) causes **0 requests** to the Supabase (mock) origin.
4. Storage snapshot before / after all interactions identical except `mova.splashTimings`.
5. All requests same-origin.
6. Guard, facts, author and dashboard-data tests pass in `npm test`.
7. M2: holds log sets 2–4, chips and volume update, > 85 kg is gold, Tap to log and Enter also log, RESET restores.
8. M3: SAVE A WORKOUT plays G3 once, RESET returns to 2 / 3, no `localStorage` key written.
9. M4: AUTO PLAY with spec 16 timings; scene buttons run at once; disabled with a reason under reduced motion / Animated blobs off; no member sheet.
10. M5: Squat and Running draw, record gold, readout by drag and ‹ ›, units kg / km / min/km.
11. **M6:** (a) the entrance SC9 plays once when the stage enters the viewport; (b) 12 WEEKS ⇄ 12 MONTHS rolls the 4 tiles, tweens bars and muscle rows, crossfades heatmap and records, resets the selection to the latest period, and announces the range summary; (c) tapping a bar, dragging across the bars, ‹ ›, ← → / Home / End all change the selected period; the readout, bar colour, heatmap outline and records follow; a vertical swipe scrolls the page; (d) SHOW AS TABLE shows the three tables with the same numbers as the charts; (e) gold appears only on record dots and 2+ workout days; (f) all values metric; (g) reduced motion: final states with fades only; (h) no horizontal overflow at 320 px.
12. Every animation follows §8 including reduced motion; every gesture has the alternative in §7.
13. The start page shows SEE IT IN ACTION after the moments; nothing else on `/` changes.
14. **Settings** shows ABOUT MOVA with SEE THE SHOWCASE › above the version line, for every member; it opens `/showcase`; back returns to Settings.
15. `index.html` tags, `public/og.png`, `public/robots.txt` as in §6.14. *Build amendment 2026-12-29:* no `og:url` tag.
16. **Phone check vs. v1.8.0:** 0 differing pixels on all existing routes; markup differs only on `landing` and `me-profile`. Desktop shots: `/showcase` has no horizontal overflow at any size.
17. Bundle within §16.
18. README renders on GitHub with all media (no Wrapped media), links resolve, alt texts present; the How it was built text matches §11.5.
19. `author.ts` holds exactly name "Vassilij Misenko", role "Frontend Developer", github "https://github.com/VassjaM", no `intro`, no `linkedin`; the author block shows no LINKEDIN button and no intro; `author.test.ts` passes and fails when a placeholder is injected (test helper input, not a file change), when the README name / role / github differ, or when the README contains a LinkedIn link while `linkedin` is absent.
20. Publish-readiness: F1 placeholder committed; `git ls-files .claude/skills` is empty, `.gitignore` has `.claude/skills/`, the local skill folders still exist, `skills-lock.json` still tracked; the audit report (§10.3.2, all 11 steps) delivered with masked values; checklist §10.3.3 handed to the user.
21. `LINKS.md` lists `/showcase` (and mentions the Settings entry in the Settings sheet row).

## 18. Test checklist

**Claude, locally (Playwright, `scripts/compact-check/`, binding workflow):**
- `npm test` (incl. guard, facts, author, dashboard data), `npm run lint`, `npm run build`.
- Phone check narrow first: `npm run compact-check -- --ref v1.8.0 --routes landing,me-profile --concurrency 2`, then all routes. Expected: markup diff on `landing` and `me-profile` only, 0 pixels everywhere. `/showcase` is not compared (v1.8.0 has no such route); after 1.9.0 is tagged, add `showcase` (auth false) to `ROUTES`.
- Desktop shots: `npm run desktop-shots -- --label after --target candidate --routes showcase`: overflow 0 at all 6 sizes; look at each image (M6 two-column grid at ≥ 720 px stage width).
- Phone shots of `/showcase` at 320, 375, 390, 430 px: scroll to M6 and look at tiles, heatmap (both ranges), table.
- Network / storage script: §17 #3–#5 signed out; signed in with the mock session: no request initiated by showcase code.
- Reduced motion pass (`reducedMotion: 'reduce'`): each stage completes; M6 final states, no movement.
- Keyboard pass: Tab order; Enter on the hold disc; M6 range with arrows, slider ← → Home End, ‹ ›, table toggle; chapter jumps move focus.
- Touch pass (Chromium touch emulation): M6 horizontal scrub selects, vertical swipe scrolls, edge start ignored.
- Settings: open `/me/profile` (mock), tap SEE THE SHOWCASE ›, back → Settings open.
- Author gate dry run: feed `author.test.ts`'s checker a placeholder value, a mismatching README and a README with a LinkedIn link (test helper inputs, not file changes) → each fails; the real files pass.
- Blobatars (D11): every person on `/showcase` is a real `Avatar` / `LivingBlob` (DOM check: no element with the mockup's stand-in classes, every blob has a `show-` seed); the dashboard header blob is 32 px.
- Bundle: `npm run bundle-size -- --ref v1.8.0`; chunk sizes from the build output, M6 share reported.
- README preview locally; media sizes against §11.3.
- Stop every server and browser; delete scratch output (keep `.compact-check/publish-audit/` until the user has read the report, then delete).

**User, on staging (iPhone and desktop) – only looking:**
- iPhone, signed out (private tab): first screen readable ("Built by Vassilij Misenko, Frontend Developer"), hold four sets (gold on the last), goal celebration, GIGGLE, chart drag, **dashboard: switch range, drag across the bars, open the table**, OPEN MOVA → start page. Check the names Ada, Bo, Cy, Dot, Eli.
- iPhone, reduced motion on: stages still make sense.
- iPhone, signed in: Settings → SEE THE SHOWCASE › → showcase; back → Settings; OPEN MOVA → Today; data unchanged.
- Desktop: rail, blobs following the mouse, keyboard hold, dashboard two-column grid with keyboard scrub.
- Start page: SEE IT IN ACTION after the moments.
- Read the How it was built text (§11.5) once more.
- Check the author block: name, role, GITHUB button (opens the GitHub profile), no LinkedIn, no intro.
- **After the release:** checklist §10.3.3 C5–C8 (C1–C4 are done or decided).

## 19. Overlaps with spec 19 (1.8.0)
- Spec 19 moves the pager onto `useHorizontalSwipe` and touches the routine editor; the showcase reuses neither. The M6 scrub copies `LineChart`'s pointer pattern, not the pager hook.
- This spec compares against **v1.8.0**.
- Files touched by both: `LINKS.md` (different rows), `docs/NEXT.md`, `docs/decisions.md` (append only). If spec 19 changed `ProfileSheet`, step 13 rebases onto it.

---

## 20. Sources
- [GH1] Embedding video in a GitHub README – https://bobbyhadz.com/blog/embed-video-into-github-readme-markdown
- [GH2] GitHub Docs: attaching files – https://docs.github.com/en/get-started/writing-on-github/working-with-advanced-formatting/attaching-files
- [GH3] GitHub Docs: setting repository visibility (what becomes public) – https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/managing-repository-settings/setting-repository-visibility
- [GH4] GitHub Docs: removing sensitive data from a repository – https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository
- [OG1] Open Graph tags in React SPAs – https://dev.to/mitudas/open-graph-react-seo-why-react-app-looks-broken-on-twitter-and-how-to-fix-it-34o
- [OG2] Debugging Open Graph tags – https://dev.to/eatyou_eatyou_d79d27e5622/debugging-open-graph-tags-why-your-link-previews-look-wrong-7jb
- [PW1] Playwright clock API – https://playwright.dev/docs/clock
- Specs 01, 05, 06, 07, 08, 11, 12, 13, 15, 16; decisions 2026-12-16, 2026-12-22, 2026-12-28 (Claude tests locally; this spec's answers).
