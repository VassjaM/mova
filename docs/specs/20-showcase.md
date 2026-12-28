# Spec 20 – Public showcase and a better GitHub README

> Status: **Draft v1, waiting for the user's answers to §0.** Nothing is built before approval.
> Author: advisor · Date: 2026-12-28 · Branch: `feature/showcase` (from `staging` **after** the 1.8.0 release of spec 19) · Release: **1.9.0** (MINOR, feature)
> Mockup: `docs/design/20-showcase-mock.html` (static, phone 390 px states side by side + one wide 1280 px variant + the README / link-preview banner).
> Sources: `CLAUDE.md` · PLAN.md §1, §4, §10, §12 · `docs/NEXT.md` (queue item 2) · `docs/decisions.md` · `LINKS.md` · specs 01 (tokens, `/dev/ui`), 06 (hold-to-log, outbox), 07 (goal ring G3, PR gold, charts), 08 (crew), 09 (Wrapped, `/wrapped/preview`, share PNG), 11 (start page, no Supabase calls), 12 (cardio, metric units), 13 / 18 (boxes, Me tiles), 15 (tiers, phone check), 16 (living Blobatars, crew play, Giggle) · code: `src/App.tsx`, `src/features/dev-ui/*`, `src/features/landing/*`, `src/features/wrapped/WrappedPreviewPage.tsx`, `demo.ts`, `src/components/*`, `src/features/goals/GoalCard.tsx`, `src/features/crew/CrewRow.tsx`, `CrewTotals.tsx`, `src/features/progress/ExerciseChart.tsx`, `RecordsTiles.tsx`, `src/features/blob/useCrewPlay.ts`, `src/animations/blobMotion.ts`, `src/features/auth/AuthProvider.tsx`, `index.html`, `vercel.json`, `.gitignore`, `scripts/compact-check/*`, `wrapped/fixtures.json`, `supabase/snippets/*` · research §3.
> User request (2026-12-28, translated): "I want a better README for the GitHub repo. It should look cool and show a lot about the app. A small playground should be built where many of the more important features / designs and animations are shown, so it can be used as a preview. It should above all show recruiters what I achieved with this project. The playground should be an extension of the web app that anyone can open without logging in. It can link to the MOVA login / home page. I liked how /dev/ui was, but that is not optimised to be the playground. Only the nicest and coolest things should be presented. Of course everything with made-up data that exists only in this playground."

---

## 0. Decisions (open, please answer)

Q1–Q10 need your answer. Recommendations come first and say why. Advisor decisions taken inside your request are listed as **D1–D9** below the table; say so if you disagree with any.

| # | Question | Options | Recommendation | Why |
|---|---|---|---|---|
| Q1 | **Path** of the showcase | **A `/showcase`** · B `/play` · C `/tour` | **A** | Says what it is to a stranger reading a link in a CV or on LinkedIn. `/play` collides in meaning with the crew "play" scenes (spec 16) and reads like a game |
| Q2 | **Who built it: name, role, links** on the showcase and in the README. I will not invent or publish any of it | **A full name + one-line role + GitHub profile + LinkedIn** (no email) · B first name or handle only (e.g. "VassjaM") + GitHub · C nothing personal | **A**, and please send the exact texts: name as it should appear, role line (e.g. "Product, design and engineering lead"), the profile URLs | The page exists for recruiters; without a name and a way to reach you it can't do its job. No email on a public page: spam, and LinkedIn / GitHub already give a contact path |
| Q3 | **The GitHub repo is private today.** A README is only seen by people who can open the repo | **A make it public after the audit in §10.3** (fixes first, then switch) · B keep private, add recruiters as collaborators one by one (they need a GitHub account, you have to manage access) · C a separate public "portfolio" repo with today's files and no history (needs syncing by hand, loses the visible commit / review history) | **A** | The commit history, specs and reviews are themselves the proof of how the work was done. The audit (§10.3) found nothing that unlocks the app, but **two things must be fixed before**: the temporary password in `reset_password.sql` / spec 05, and your decision on the email address in `CLAUDE.md` / `PLAN.md` (it is also in every commit's author field, which becomes public with the repo either way) |
| Q4 | **How to present the AI-assisted way of working.** Once the repo is public, `CLAUDE.md`, `.claude/agents/` and `docs/reviews/` show that specs and code were drafted by Claude agents under your direction | **A say it openly** in the README and in the showcase's "How it was built" chapter, framed as your role: product owner, designer, decision maker, reviewer and tester of an agent team, with specs, reviews and automated visual checks · B only in the README · C don't mention it | **A** | A recruiter who finds `CLAUDE.md` after reading a README that implies otherwise loses trust in everything else. Directing agents with specs, approvals, reviews and a 0-pixel regression check is a real, current skill; stated plainly it is a strength. Wording proposal in §11.3, you approve the exact text |
| Q5 | **Link on the start page** (`/`, spec 11) | **A one secondary button "SEE IT IN ACTION" after the five WHAT'S INSIDE moments** · B a third text link in the hero row ("Join with a code · What's inside ↓ · Showcase") · C both · D no link, only direct links / README | **A** | People who scroll through the five moments want more of the same; that is where the link pays off. The hero row already has two links and LOG IN; a third crowds the thumb zone on a 375 px phone. The hero stays pixel-identical (spec 11 unchanged above the fold) |
| Q6 | **Link preview and indexing.** You dropped the link preview image earlier (spec 11 Q8, `NEXT.md` "dropped"). For links sent to recruiters it matters again | **A one site-wide set of tags in `index.html`** (title, description, Open Graph + Twitter card, one 1200 × 630 image) + `robots.txt` (index `/` and `/showcase`, skip `/dev/` and `/wrapped/preview`) · B per-page tags: a second HTML entry for `/showcase` with its own tags (Vite multi-page + Vercel rewrite) · C nothing (as decided before) | **A** | Link-preview crawlers read the first HTML response and do not run JavaScript ([OG1], [OG2]), so an SPA can only offer the same tags on every URL unless it adds a second HTML file. One good card ("MOVA – workouts with friends. See the showcase.") is right for every MOVA link; B doubles the splash HTML for little gain |
| Q7 | **Moving images in the README** | **A PNG screenshots + 3 short GIFs** (hold-to-log, goal celebration, crew Giggle), GIFs encoded by a small dev-only npm package (`gifenc`, pure JavaScript, no binary, installed in the repo's `node_modules`) · B PNG screenshots only, nothing new to install · C GIFs via an `ffmpeg` binary (bigger install) | **A**, if you OK the dev dependency | GitHub plays GIFs inline; an MP4 from the repo is not played inline, only a video dragged into GitHub's web editor is ([GH1]). The motion is MOVA's strongest point, a still picture of a hold button says little. `gifenc` is ≈ 10 kB, dev-only, never shipped. Per the working rules, installing it needs your explicit OK |
| Q8 | **"The app" screen gallery** in the showcase: real MOVA screens (Today, workout, summary, Crew, Me, Wrapped; phone and desktop) as images, captured with the made-up mock backend the phone check already uses | **A yes** (should-have, §6.11) · B no, only the interactive stages | **A** | The stages show moments; a recruiter also wants to see "the app" as a whole. Images of the real screens show it exactly as it is, without rebuilding whole screens on fake data (§4.4) |
| Q9 | **Licence** of the public repo | **A none, with a line in the README: "Source visible for review. All rights reserved."** · B MIT (anyone may reuse the code and design) · C another | **A** | A portfolio repo is there to be read, not reused; with no licence the default is "all rights reserved", the README line just says it out loud. You can still choose MIT later |
| Q10 | A **signed-in member** opens `/showcase` | **A show it; the header button reads OPEN MOVA → Today** · B redirect to Today | **A** | Members may want to send the link to someone; a redirect would make it impossible to check what others see |

**Advisor decisions (D), inside your request:**
- **D1 Moments:** the seven moments in §4.1, everything else left out with the reason (§4.2). The user's favourite, the **Giggle** crew scene (decision 2026-12-22), gets its own button and leads the crew stage.
- **D2 Reuse leaf components, never whole screens:** the showcase reuses the real, props-driven components (hold button, goal card, crew rows, chart, Wrapped player) with made-up props. No fake data layer is injected into the real screens or hooks (§4.4).
- **D3 Outside the shell:** like `/wrapped/preview`, own header, no pager, no bottom bar, no sheets.
- **D4 Made-up people:** blob seeds contain a hyphen (`show-…`), which a username can never have (spec 11 rule), so no showcase blob can be a real member's avatar. Display names are invented first names, checked once by you (§18).
- **D5 Wrapped in the showcase** opens full screen at `/showcase/wrapped` with the `regular` fixture persona; the share image is the existing **preview** image (it carries the PREVIEW line, spec 09 §6.6), so a shared picture can't pass as someone's real year.
- **D6 `/dev/ui` and `/wrapped/preview` stay** as they are: unlisted dev tools, always deployed (decision 2026-12-16), never linked from the showcase; `robots.txt` asks crawlers to skip them (Q6).
- **D7 No analytics, no third-party requests** from the showcase (no fonts CDN, no embeds, no tracking). Counting recruiter visits would need a privacy note; not part of this spec.
- **D8 English** for the showcase and the README (the app is English; repo content is English).
- **D9 Numbers are checked by a test** (§9.4), so "20 specs, 11 releases" can never drift from the repo.

---

## 1. Goal & scope

**Goal:** One public page that lets a stranger (above all a recruiter) understand in two minutes what MOVA is, touch its best moments with made-up data, and see how it was engineered, without an account and without MOVA's database ever being contacted. Plus a GitHub README that tells the same story with pictures and links to it.

**Done when:**
1. `https://mova-vm.vercel.app/showcase` opens signed out on an iPhone and a desktop browser, with no login, no Supabase request and no write to storage (§10).
2. Within the first screen a visitor reads what MOVA is, who built it (per Q2) and sees that every number on the page is made up.
3. Each of the seven moments (§4.1) can be played with a gesture **and** with a button or key, and plays its reduced-motion version when the OS asks for it.
4. The page links back to MOVA (start page / login, or Today when signed in) and is linked from the start page (Q5).
5. Every existing MOVA screen is unchanged against tag **v1.8.0** (phone check 0 differing pixels; only the start page's markup below the fold differs, Q5).
6. The README on `main` shows a hero image, the live links, moment GIFs / images, stack, architecture, security, design system, testing, process, and how to run it locally (§11); its media come from the showcase via a local Playwright script.

| In | Out |
|---|---|
| Public route `/showcase` (+ `/showcase/wrapped`), lazy chunk, outside the shell (§6) | Rebuilding whole app screens on fake data (§4.4) |
| Seven interactive stages + "Under the hood" + "How it was built" + author block (§6) | A guided product tour with overlays / coach marks |
| Start page link (Q5) | Any change to the signed-in app's screens |
| `index.html` meta + OG image + `robots.txt` (Q6) | Server-side rendering, prerendering, edge middleware |
| Screen gallery from mock-backend captures (Q8, should) | Analytics, contact form, newsletter (D7) |
| New README + media in `docs/readme/` + capture script `scripts/showcase-shots/` (§11) | Video hosting, a separate portfolio site |
| Repo-public audit and fixes (Q3) | Rewriting git history (only if the audit finds a real secret, §10.3) |

**Data model:** no change. **RLS impact:** none; the showcase never talks to Supabase (§10).

---

## 2. Audit: what exists (state of v1.7.0, spec 19 assumed released as 1.8.0)

### 2.1 `/dev/ui` (spec 01)
- **Gating in production: none.** Decision 2026-12-16: "always deployed, unlisted and lazy-loaded". Anyone who knows the URL can open it; it is not linked anywhere. It holds nothing secret (tokens, components, fake data).
- It is a **developer tool**: palette switcher, grain and gold tuners, slow-mo, tier probe, every token and component in a long list (18 sections). Great for checking; wrong for a stranger: no story, no hierarchy, dev controls everywhere, no "why".
- Worth taking: the stage idea (`PlayStage`, `FocusSection` count-up, `HoldSection`), fake data that never touches Supabase, slow-motion via `setTimeScale`.

### 2.2 Start page `/` (spec 11)
- Signed-out only, in the `authPages` lazy chunk, **no Supabase request**, 24 static demo blobs with hyphenated seeds, entrance once per load, reduced motion = opacity only. Five moments: hold demo, chalk goal ring, crew crowd, gold record, Wrapped.
- It is a *door* (LOG IN, Join with a code), deliberately short. The showcase is the *room behind it* for visitors who can't get in.

### 2.3 `/wrapped/preview` (spec 09)
- Public, unlisted, fake personas from `wrapped/fixtures.json`, works all year, never calls Supabase; dev panel (persona, seed, theme, mode, validator). `WrappedPlayer` takes a `story`, `avatarName`, `onClose`, `sharePreview`.
- The showcase reuses the player with one persona and no dev panel (D5).

### 2.4 Mock backend for the phone check (`scripts/compact-check/fixtures.mjs`)
- Dev-only, never shipped: answers every request to `https://mock.supabase.test` with made-up data (frozen clock 16 Dec 2026, `mock-user`, 11 exercises, a crew). Used by `npm run compact-check` and `npm run desktop-shots`.
- The showcase **must not** import it (it lives in `scripts/`, not `src/`). It is reused only by the capture script to photograph real screens for the gallery and the README (§11.2), optionally with a prettier fixture set.

### 2.5 Reusable leaf components (props-driven, checked in code)

| Component | Props-driven | Writes anything? | Showcase use |
|---|---|---|---|
| `HoldToLogButton` | yes (`onComplete`, `mode`, `label`, `announcement`) | no | Log a set (M2) |
| `Stepper`, `SetChip`, `RollingNumber` | yes | no | Log a set |
| `GoalCard` | yes, **`flagStore` is injectable** | default store writes `localStorage` → showcase passes an in-memory store | Goal celebration (M3) |
| `ProgressRing` | yes | no | Goal, hero facts |
| `CrewRow`, `CrewTotals`, `TagChip` | yes | no | Crew (M4) |
| `LivingBlob` / `Avatar` | yes; without `panel` it runs as a page blob (as on Welcome) | no (`wakeBlob` is in memory; prefs are only read) | Hero, crew |
| `useCrewPlay` + `CrewPlayContext`, `buildScene` (`blobMotion.ts`) | yes, scope ref only, no data input | no | Crew play, Giggle |
| `ExerciseChart`, `RecordsTiles` | yes (`rows`, `kind`, `today`, `cardioMetric`) | no | Progress (M5) |
| `WrappedPlayer` + `buildStory` | yes | share = a file the visitor chooses to save / share | Wrapped (M6) |
| `Button`, `ButtonLink`, `Switch`, `SegmentedControl`, `Card` | yes | no | everywhere |

### 2.6 What runs on every route (App.tsx), and what "no Supabase call" can mean
`AuthProvider`, `OutboxSync`, `WrappedPurge`, `FocusFlowPrefetch`, the grain layer and `markAppReady` wrap **all** routes.
- **Signed out** (the recruiter): no stored session → `AuthProvider` makes no request; `OutboxSync` has nothing to send. So a signed-out visit to `/showcase` makes **zero** requests to Supabase, as on the start page. This is testable (§17 #3).
- **Signed in** (a member, Q10): the global auth client may refresh its token and `OutboxSync` may send a queued workout, exactly as on any other page. That is app plumbing, not the showcase. The rule for this spec: **no showcase code calls Supabase or reads the session**; it only reads `useAuth().state.status` (in memory) to label the header button.
- `markAppReady` writes boot timings to `localStorage` (`mova.splashTimings`, spec 04) on every route. Accepted as the one known write; the showcase itself writes nothing (§10.1).

### 2.7 README today
Four lines and a dev snippet (`README.md`): "A Not Boring-style workout tracker for me and my friends", links to PLAN / specs / LINKS, `npm` commands. Nothing visual, nothing for a stranger.

### 2.8 Phone check and bundle tools
`npm run compact-check -- --ref <tag>` (WebKit + Chromium, 4 phone viewports, 20 routes, 0 differing pixels + markup), `npm run desktop-shots` (6 desktop sizes + horizontal overflow), `npm run bundle-size` (static JS of a cold `/today`). All local, output in the git-ignored `.compact-check/`.

---

## 3. Research

| Topic | Finding | What MOVA takes | Source |
|---|---|---|---|
| How recruiters read a portfolio | They skim: the first screen decides whether they go on. A clear one-line pitch, a visible result (live link, image) and the person's role beat long text | Hero = pitch + "made up data" note + who built it + two links, all in the first 844 px | general portfolio practice; matches the start page's poster approach (spec 11) |
| Case study shape | Problem → what I did → how → result, with real numbers | Chapter order: moments (what), Under the hood (how), How it was built (process, numbers) | same |
| Video in a README | Relative-path MP4s in the repo are not played inline; GIFs are; videos dragged into GitHub's editor get a `user-attachments` URL | GIFs from the showcase (Q7); optional MP4 upload by hand later | [GH1], [GH2] |
| Link previews of SPAs | LinkedIn, Slack and other crawlers read the first HTML response; tags set by JavaScript are usually invisible | Site-wide static tags in `index.html` (Q6 A) | [OG1], [OG2] |
| Static files on Vercel | Files in `public/` are served before rewrites (as `favicon.svg` and `/fonts/` already are) | OG image and gallery images live in `public/` | current `vercel.json` behaviour |
| Deterministic animation capture | Playwright's `page.clock` fakes `Date`, timers, `performance.now` and `requestAnimationFrame`, so GSAP frames can be stepped and captured one by one | GIF frames stepped with `clock.runFor`, not a timing-sensitive screenshot loop (coder verifies in §15 step 9) | Playwright clock docs [PW1] |

---

## 4. Proposal

### 4.1 The seven moments (must) and why each one earns its place

| # | Moment | What the visitor does | What it proves to a recruiter | Spec |
|---|---|---|---|---|
| M1 | **Hero with living blobs** | Reads the pitch; blobs idle, eyes follow the mouse on desktop; tap a blob → it hops | Brand craft (palette F, Bebas poster type, grain), and that motion is product, not decoration | 01, 11, 16 |
| M2 | **Log a set (hold-to-log)** | Adjusts kg / reps, holds the chalk disc → ring fills, morphs into a check, a set chip lands, volume rolls; set 4 above the old best → gold record chip | The signature interaction: gesture design, GSAP timeline (DrawSVG + morph), tap mode and keyboard as alternatives, one-hand thumb zone | 01 §9, 06 |
| M3 | **Hit your goal** | Taps SAVE A WORKOUT on a 2 of 3 week → the ring closes in gold, light ring + sparks, GOAL REACHED letter by letter | Reward design with a strict colour rule (gold only for achievements), a choreographed celebration that plays once per earned goal | 07 §9.6 G3 |
| M4 | **Your crew, and Giggle** | Watches the crew rows; neighbours glance, wink, look surprised or **giggle together**; buttons trigger each scene | Delight with discipline: play scenes with no data input, a CPU budget (IntersectionObserver, max 16 running blobs), privacy by design (aggregates only, no ranking) | 08, 16 §6.3 |
| M5 | **See progress** | Chart draws in, the record point turns gold, drag / arrow keys scrub the readout; switch Squat ⇄ Running (km, min/km) | Custom SVG charts with no chart library, metric units, cardio model | 07, 12 |
| M6 | **Your year, Wrapped** | Opens the full-screen story, taps or swipes through, NEW STORY gives a different one, saves a slide as an image | Data-driven engine (JSON slides + seeded random), story player, own Canvas PNG renderer | 09 |
| M7 | **Under the hood + How it was built** | Reads short cards and the release timeline | Offline-safe writes (outbox + idempotent RPC), RLS and security-definer functions, week lock on the server, responsive tiers, reduced motion everywhere, local 0-pixel phone check, spec-driven process | 05–18 |

### 4.2 Left out, and why

| Candidate | Why not in the showcase |
|---|---|
| Exercise boxes, Me tiles (13, 18) | Good information design, but still screens; they read better as a gallery image (Q8) than as a stage |
| Cardio sheet (12) | Functional form; cardio is shown inside M5 (km, pace) |
| Calendar (07 K1–K3) | Nice reveal, but a quieter version of M3 / M5; candidate for a later stage (N2) |
| Pager swipe Today ⇄ Crew ⇄ Me (02) | Needs a fake shell; shown by the gallery and README GIF instead (N1) |
| Splash (04) | Invisible by design: it only appears on slow loads |
| Auth shake, invites, settings (05, 13) | Functional, not a highlight; invites would look like an open sign-up |
| Sheets and drag-to-dismiss (02) | Would need fake sheet routes in the showcase; visible in the gallery |
| Desktop layouts (15) | The showcase is itself responsive, and the gallery shows desktop screens |

### 4.3 Must / should / nice

**Must (1.9.0):**

| # | What |
|---|---|
| S-M1 | Route `/showcase`, lazy chunk, outside the shell, header with OPEN MOVA (Q10), "All data on this page is made up." |
| S-M2 | Hero (M1) with pitch, author line (Q2), facts row (D9), primary SEE IT MOVE ↓, links |
| S-M3 | Stages M2–M6 with button / key alternatives and RESET, each in its own chapter |
| S-M4 | `/showcase/wrapped` full-screen story (D5) |
| S-M5 | Under the hood (M7) and How it was built (process, releases, numbers, Q4 text, author block, links) |
| S-M6 | Chapter navigation: sticky rail on expanded, jump menu on phones |
| S-M7 | Start page link (Q5), `index.html` meta + OG image + `robots.txt` (Q6) |
| S-M8 | No Supabase, no storage writes, no third-party requests; guard tests (§10.2) |
| S-M9 | README + `docs/readme/` media + `scripts/showcase-shots/` (§11) |
| S-M10 | Repo-public audit fixes (Q3) |

**Should (1.9.0 if the budget holds, else 1.9.x):**

| # | What |
|---|---|
| S-S1 | Screen gallery "THE APP" (Q8): phone carousel + one desktop image (§6.11) |
| S-S2 | Design system strip: palette F, type specimen, three easing curves you can play (§6.10) |
| S-S3 | SLOW MOTION toggle in the footer (`setTimeScale(0.25)`, GSAP-driven motion only, said in its hint) |

**Nice (later, not in 1.9.0):** N1 pager swipe demo in a phone frame · N2 calendar stage · N3 "see the reduced-motion version" toggle per stage (needs a motion override in shared components) · N4 an MP4 walkthrough uploaded to the README by hand.

### 4.4 Reuse vs. copies (D2)

| Approach | Pros | Cons | Verdict |
|---|---|---|---|
| **Fake data layer** behind the real screens (swap hooks / Supabase client in showcase mode) | Whole real screens | Touches every data hook and the auth model; a mode flag in shared code is exactly the risk the phone check exists for; easy to leak a write path into a public page | **No** |
| **Copies** of components for the showcase | Total isolation | Two versions drift; the showcase would stop showing the real thing | **No** |
| **Leaf reuse with made-up props** (+ images of whole screens, Q8) | Shows the real components; no change to app code paths; the real screens are shown exactly by images | A few leaves need care (in-memory `flagStore`, page-blob mode) | **Yes** |

Rules for the coder:
1. The showcase imports **only** leaf components, pure helpers (`format`, `pace`, `buildStory`, `buildScene`) and tokens. It never imports a data hook (`use*` that fetches), `lib/supabase`, `catalog`, `outbox`, `favourites`, `manageExercise`, `bodyWeight`, `profileCache` or `lib/storage` (§10.2 test).
2. If a leaf needs a small change to accept props (e.g. a store injection), it is a **pure extraction** that leaves its app callers byte-identical in output; proven by the phone check (0 pixels, same markup) against v1.8.0. Anything larger: stop and ask the advisor.
3. Maintenance: a change to a reused leaf shows in the showcase automatically. The showcase gets its own routes in the phone check **after** 1.9.0 (§18), so later releases also guard it.

---

## 5. User flows

### 5.1 Recruiter from the README or a CV link (phone)
Opens `/showcase` → hero: "MOVA", pitch, "Built by <name>" (Q2), facts, "All data on this page is made up." → **SEE IT MOVE ↓** (or scrolls) → Log a set: holds the disc four times, the last set turns gold → Hit your goal: SAVE A WORKOUT → celebration → Crew: taps **GIGGLE** → Progress: drags across the chart → Wrapped: **PLAY THE STORY** → swipes through, ✕ → back at the Wrapped chapter → Under the hood, How it was built → **SOURCE ON GITHUB** (if public) or the author links.

### 5.2 Recruiter on a desktop
Same, with the chapter rail on the left (click a chapter to jump), stages beside their text, blobs following the mouse, keyboard: Tab to the hold disc, Enter fills it; ← → in the story.

### 5.3 A friend on the start page (Q5 A)
`/` → scrolls through WHAT'S INSIDE → **SEE IT IN ACTION** → `/showcase` → header **OPEN MOVA** → back to `/` (signed out) → LOG IN.

### 5.4 Member, signed in (Q10 A)
Opens the link someone sent → the showcase as everyone sees it; header **OPEN MOVA** → `/today`. Nothing in their data changes.

### 5.5 Link shared on LinkedIn / Slack (Q6 A)
The preview shows the MOVA card (title, description, 1200 × 630 image) for any MOVA URL.

---

## 6. Screens

Tokens, `type-*` utilities and existing components only. Metric units everywhere. **Gold only where an achievement happens** (gold record chip in M2, goal celebration in M3, record point in M5, Wrapped highlights in M6); the showcase chrome is black and chalk. At most **one chalk-filled button per screen height** (the hero's SEE IT MOVE); stage controls are `secondary` / `ghost`; the hold disc is the stage's object, as on the start page. Touch targets ≥ 48 px. No horizontal page scroll at 320 px and up; grid tracks `minmax(0, 1fr)`, `min-w-0` on cells, one-line labels truncate.

### 6.0 Frame and tiers
- Outside the shell (D3). `<main>` with `px-safe`, content frame `--content-max` (480 / 720 / 1120). Grain as everywhere. `document.title = 'MOVA · Showcase'`.
- **Compact (< 768 px):** one column. Each chapter: kicker label, display heading, 2–3 lines of text, then the stage card (full width, max 480).
- **Medium (≥ 768 px):** chapter as two columns when the frame allows (container query ≥ 720 px): text left `minmax(0, 1fr)` (≤ `--measure`), stage right 400 px; below that the compact stack.
- **Expanded (≥ 1280 px):** a sticky **chapter rail** left (256 px, like the sidebar: big Bebas chapter names, current chapter `--text-hi`, others `--text-low`, OPEN MOVA at the bottom), content right; stage 440 px beside the text. Hover states only behind the fine-pointer gate.

### 6.1 Header (all tiers; on expanded the rail replaces it)
```
 MOVA · SHOWCASE                         [OPEN MOVA]     ← label --text-mid · ghost s
```
- OPEN MOVA: signed out → `/`; signed in → `/today` (Q10). `aria-label="Open MOVA"`.
- Compact: a **CHAPTERS** ghost button (`aria-expanded`) opens an in-page list (a disclosure below the header, not a sheet) with the chapter links; selecting one scrolls there and closes the list. Esc closes it.
- Not sticky on compact (document scroll stays free, Safari's toolbar shrinks); the chapter list is reachable at the top and from a "↑ CHAPTERS" link at the end of every chapter.

### 6.2 Hero (M1)
```
 MOVA · SHOWCASE                              [OPEN MOVA]
 ( blob )( blob )( blob )( blob )( blob )                  ← 5 living blobs, 56 px, show-* seeds, tap = hop
 A WORKOUT TRACKER FOR FRIENDS                             ← label --text-mid
 MOVA                                                     ← type-display-poster
 Log a set with one hold. Hit your weekly goal.
 See how your crew is doing.                               ← body-l --text-mid
 Built by <NAME>, <ROLE>                                   ← body-m --text-hi (Q2; line left out if Q2 C)
 ┌────────┐ ┌────────┐ ┌────────┐
 │ 20     │ │ 11     │ │ 0 px   │                          ← facts: display-m tabular + label (D9)
 │ SPECS  │ │RELEASES│ │PHONE DIFF│
 └────────┘ └────────┘ └────────┘
 All data on this page is made up.                         ← body-s --text-low
 [            SEE IT MOVE ↓            ]                   ← primary l, scrolls to chapter 1 and focuses its heading
 Source on GitHub ↗ · Log in to MOVA                       ← text links (GitHub only if Q3 A/C)
```
- One screen tall on a phone (`min-h-svh`), actions in the thumb zone (spec 11 pattern).
- Blobs: `LivingBlob` with `label` ("Say hi, blob 1 of 5") → tap reactions; ≥ 56 px so eye-follow works on desktop (spec 16 §6.4). Decorative otherwise.
- Facts: three tiles from `facts.ts` (D9), e.g. specs written, releases shipped, "0 px" phone diff; tile second label explains ("differing pixels in the phone check"). Exact set in §9.4.

### 6.3 Chapter pattern
```
 01 · LOG A SET                                  ← label --text-mid (chapter number + kicker)
 ONE HOLD. DONE.                                 ← type-display-m
 Hold the disc to log a set. A tap only shows    ← body-m --text-mid, ≤ 3 lines
 a hint, so you can't log by accident.
 BUILT WITH  GSAP timeline · DrawSVG · haptics   ← label-s --text-low + body-s chips (text, not buttons)
 ┌──────────────── stage card ────────────────┐  ← --surface-1, radius-l, padding --card-pad
 │                    …                        │
 └─────────────────────────────────────────────┘
 [RESET]                      ↑ CHAPTERS         ← ghost s; RESET only on stages with state
```
Chapters: 01 LOG A SET · 02 HIT YOUR GOAL · 03 YOUR CREW · 04 SEE PROGRESS · 05 YOUR YEAR · (06 THE APP, Q8) · 07 UNDER THE HOOD · 08 HOW IT WAS BUILT. Every chapter is a `<section aria-labelledby>` with an `<h2>` (focusable target of jumps, `tabIndex=-1`).

### 6.4 Stage M2 – Log a set
```
 BENCH PRESS                         SET 2 / 4     ← display-s · label tabular
 Last time 80 × 8 · Best 85 × 8                    ← body-s --text-low
 [ −  82.5 kg  + ]   [ −  8 reps  + ]              ← real Stepper ×2 (2.5 kg steps, tap-to-type)
              (  HOLD  )                           ← HoldToLogButton, hold mode default
           HOLD TO LOG SET 2                       ← helper text
 ( 80 × 8 ) ( 82.5 × 8 )                           ← SetChip row, new chip enters (F10)
 VOLUME  1 300 kg                                  ← RollingNumber, tabular
 [ ] Tap to log                                    ← Switch: button alternative to holding (spec 01 §9.7)
```
- State in memory: 4 sets, set 1 pre-logged. Each completion appends a chip, advances the set, rolls the volume (weight × reps sum).
- A logged weight **above 85 kg** marks that chip `record` (gold) and announces "New record: 87.5 kg × 8". This is the only gold in the stage.
- After set 4: helper reads "ALL SETS LOGGED", disc disabled, **RESET** restores the start state.
- Live region: "Set 2 logged, 82.5 kg × 8".

### 6.5 Stage M3 – Hit your goal
```
 ┌ GoalCard (real component) ─────────────────┐
 │  ( ring 2/3 )   THIS WEEK                   │
 │                 2 of 3 workouts             │
 └─────────────────────────────────────────────┘
 [ SAVE A WORKOUT ]                               ← secondary m
```
- `GoalCard` with `count` 2, `goal` 3, `countSettled` true, an **in-memory `flagStore`** (never the default localStorage store), `saveEvent` null, `onOpen` no-op (the card is not a link here: `onOpen` focuses the SAVE button; or the card is rendered non-interactive if the component allows, build step 1 decides).
- SAVE A WORKOUT → `count` 3 and a fresh `saveEvent` for the current week → G3 celebration (spec 07) plays once. The button then reads **RESET** (back to 2 / 3, flag store cleared) so it can be replayed.
- Live region from the component ("Goal reached").

### 6.6 Stage M4 – Your crew
```
 ┌ CrewTotals: THIS WEEK  9 workouts · 6 840 kg · 142 min ┐
 │ (blob) Ada      ON FIRE        ( ring 3/3 )  Tue      │  ← CrewRow ×5, show-* seeds
 │ (blob) Bo       BACK AT IT     ( ring 1/3 )  Today    │
 │ (blob) Cy                      ( ring 2/4 )  Mon      │
 │ (blob) Dot      GOAL MET       ( ring 2/2 )  Sun      │
 │ (blob) Eli                     ( ring 1/3 )  Sat      │
 └────────────────────────────────────────────────────────┘
 [ GIGGLE ] [ HELLO ] [ WINK ] [ WOW ]   [ AUTO PLAY: ON ]   ← secondary s; AUTO is a toggle (aria-pressed)
 No ranking: everyone is measured against their own goal.    ← body-s --text-low
```
- Rows are `CrewRow` with made-up `row` objects (names Ada, Bo, Cy, Dot, Eli; tags only from spec 08's positive set). Not openable (no member sheet): `onOpen` is omitted or a no-op that announces "Member details are part of the real app."
- Play: `useCrewPlay` + `CrewPlayContext` inside the stage (build step 1 confirms it works outside the Crew panel; fallback: `buildScene` per pair like `PlayStage`). **AUTO PLAY** on by default with spec 16's real timings; the scene buttons run a scene on the next pair at once. **GIGGLE** is first (D1). Under reduced motion or with "Animated blobs" off the scene buttons are disabled with the note "Play scenes are off because your device asks for less motion." (or "…because Animated blobs is off").
- Text under the stage (2 lines): the crew sees only aggregates, computed by security-definer functions; sharing is reciprocal.

### 6.7 Stage M5 – See progress
```
 [ SQUAT | RUNNING ]                               ← SegmentedControl
 RecordsTiles: BEST 120 × 5 · E1RM 135 kg          ← real component
 ExerciseChart: 12 weeks, line draws, record point gold, readout on drag / keys
 [ REPLAY ]                                        ← ghost s, redraws
```
- Squat: weighted rows, best set rising to a record in week 10. Running: cardio rows (km, min/km), longest distance as the gold record. Values metric only.
- Rows are built from `today` (the visitor's date) backwards, so dates never look stale (§9.2).

### 6.8 Stage M6 – Your year
```
 ┌──────────── cover card ─────────────┐
 │ 2026                                │   ← display-poster, year = wrappedYearFor(today) ?? this year
 │ YOUR YEAR IN TRAINING               │
 │ 9 slides · different every time     │
 └─────────────────────────────────────┘
 [ PLAY THE STORY ]                         ← secondary l, → /showcase/wrapped
```
**`/showcase/wrapped`:** `WrappedPlayer` with `buildStory(config, themes, persona 'regular', seed)`, `avatarName` = a `show-` seed (D4), `sharePreview` on (D5), `onClose` → `/showcase#year` (focus the chapter heading). `headerStart`: a **NEW STORY** button (secondary s) that picks a new random seed and restarts at slide 1. No dev panel, no validator. Wide tiers: spec 15's story card with ‹ › and the keyboard hint.

### 6.9 Under the hood (M7a)
A bento of 6 static cards (`--surface-1`, title `title-s`, 2–3 lines `body-s --text-mid`, one tiny chalk diagram or number each). No animation beyond the chapter reveal.

| Card | Text (draft) |
|---|---|
| OFFLINE-SAFE | "A workout is kept on the phone while you train and sent through an outbox. The save function is idempotent, so a retry never creates a second workout." |
| SECURE BY DEFAULT | "Row-level security on every table. Workouts are written only through one security-definer function that also enforces the Monday–Sunday week lock." |
| PRIVATE CREW | "Friends see aggregates only, from two database functions. If you don't share, you don't see others' numbers either." |
| DATA-DRIVEN WRAPPED | "Slides, conditions and copy live in JSON. A seeded random picks variants, so every story is different and stable on reload." |
| MOTION SYSTEM | "One set of motion tokens, GSAP for choreography, transform and opacity only, and a reduced-motion version of every animation." |
| TESTED LIKE A PRODUCT | "Every release is compared against the last one on 4 phone sizes in 2 browser engines: 0 differing pixels allowed. Plus SQL smoke tests and unit tests." |

### 6.10 Design system strip (should, S-S2)
Three swatches (BLACK `--bg` "the rule", CHALK `--primary` "the voice", GOLD `--accent` "the reward"), a type specimen (Bebas "SHOW UP." + Plus Jakarta Sans sentence), three easing curves (snappy, soft, bouncy) drawn as SVG paths with a dot; **PLAY** moves the dots along their curves over `duration.emphasis` (reduced motion: the dots jump to the end, `fast` opacity). Values are read from the tokens, never copied.

### 6.11 The app (should, S-S1, Q8)
- Phone carousel: 8 images (Today, workout focus, summary, Crew, member sheet, Me, Exercises sheet, Wrapped slide), 390 × 844 at 2×, JPEG, `loading="lazy"`, `decoding="async"`, each a `<figure>` with a caption and full alt text. Native horizontal scroll with `scroll-snap` (the only horizontal scroller on the page, inside its own region) + **‹ ›** buttons (scroll by one item; `behavior: 'auto'` under reduced motion) + the position "3 / 8".
- One desktop image (1440 × 900, Crew or Me) below.
- Images live in `public/media/showcase/` (§11.2); captured with the mock backend, never real data.

### 6.12 How it was built (M7b) and footer
```
 08 · HOW IT WAS BUILT
 SPEC. BUILD. REVIEW. SHIP.
 Every feature started as a written spec with open questions, was approved, built on a branch,
 reviewed against the spec, checked on the phone and released with a version number.
 [Q4 paragraph, approved text]
 Release timeline (v1.0.0 … v1.9.0, one line each, newest first, collapsed after 5: SHOW ALL)
 Facts row (same source as the hero, more items)
 Author block (Q2): name · role · [GITHUB] [LINKEDIN]
 ───────────────
 [OPEN MOVA]  Source on GitHub ↗          ← secondary + link
 All data on this page is made up. MOVA 1.9.0
 [ ] Slow motion (S-S3)
```
Release timeline entries come from a static list in `facts.ts` (one line per release, from `NEXT.md`'s table), checked by the test in §9.4 against the tags listed there.

### 6.13 Start page link (Q5 A)
After the five moments in WHAT'S INSIDE: `ButtonLink` `secondary` full width (`medium:max-w-(--action-max)`), "SEE IT IN ACTION", `to="/showcase"`. Nothing else on `/` changes. It sits below the first viewport on every phone, so the phone check's screenshots stay identical; only the markup snapshot changes (expected, §18).

### 6.14 Document head (Q6 A)
`index.html` gets: `<meta name="description">`, `og:title`, `og:description`, `og:type=website`, `og:url` (production URL), `og:image` (absolute production URL of `/og.png`, 1200 × 630), `og:image:alt`, `twitter:card=summary_large_image`, `<meta name="theme-color" content="#0f0e0c">` (mirrored literal of `--bg`, comment like the splash). `public/robots.txt`: allow all, `Disallow: /dev/`, `Disallow: /wrapped/preview`, sitemap optional (`/`, `/showcase`). Staging is behind Vercel login, so crawlers never see it.

---

## 7. Gestures & button alternatives

| Interaction | Gesture | Button / keyboard |
|---|---|---|
| Log a set | Press and hold the disc (0.7 s) | **Tap to log** switch (tap = log); Enter / Space fills the ring (spec 01 §9.7) |
| Change kg / reps | – (no number drag, decision 2026-12-18) | Stepper − / + (auto-repeat), tap to type |
| Goal celebration | – | SAVE A WORKOUT / RESET |
| Blob reaction | Tap a blob (hero, crew) | Blobs with a label are buttons: Enter / Space; crew scenes via GIGGLE / HELLO / WINK / WOW |
| Crew play | – (automatic) | AUTO PLAY toggle; scene buttons |
| Chart readout | Drag across the chart | Arrow keys on the focused chart (existing `ExerciseChart` behaviour); the records tiles carry the numbers as text |
| Exercise switch in M5 | – | Segmented control, arrow keys |
| Story | Tap left / right half, swipe (spec 09) | ‹ › buttons, ← →, Esc / ✕ closes |
| Gallery | Horizontal swipe (native scroll) | ‹ › buttons, Tab to each figure |
| Chapters | Scroll | SEE IT MOVE ↓, CHAPTERS list / rail, ↑ CHAPTERS links |

No new custom gesture code: every gesture above already exists in a reused component or is native scrolling.

---

## 8. Animations

Tokens only (`src/lib/motion.ts`, `tokens.css`). Transform and opacity only, except colour changes. GSAP in `useGSAP` with a scope ref. Every new animation has a reduced fallback.

### 8.1 New (showcase only)

| # | What | Trigger | Properties | Duration | Easing | Reduced motion |
|---|---|---|---|---|---|---|
| SC1 | Hero entrance | First paint after the splash starts leaving (`whenSplashLeaving`), once per page load | Blobs: opacity 0 → 1 + scale 0.9 → 1 (L7 pattern, `sequence.landing.blobDelays`); kicker, poster word, rest: opacity + `y` 12 → 0 with `sequence.landing.restDelays` | `base` | `snappy` | opacity only, `fast`, no stagger |
| SC2 | Chapter reveal | Chapter enters the viewport (IntersectionObserver, `rootMargin: -10%`, once) | Text block and stage card: opacity 0 → 1, `y` 16 → 0; card starts 0.05 s after the text | `base` | `snappy` | opacity only, `fast`; no observer → shown at once |
| SC3 | Facts count-up | Hero facts visible (with SC1) | `RollingNumber` digit roll (existing) | existing | existing | snap (existing `snap`) |
| SC4 | Stage reset | RESET | Stage body crossfade: opacity 1 → 0 → 1 while the state swaps | `fast` out / `fast` in | `snappy` | instant swap |
| SC5 | Chapter list (compact) | CHAPTERS tap | List: opacity 0 → 1, `y` −8 → 0 (from the button); close faster (`exit` share: `fast`) | `base` in, `fast` out | `snappy` | opacity only |
| SC6 | Rail current chapter (expanded) | Scroll into a chapter | `color` `--text-low` → `--text-hi` only (frequent, no movement) | `fast` | `color` | same |
| SC7 | Easing curves (S-S2) | PLAY | Dot `transform` along the path (`motionPath`-free: x linear, y through the curve's ease) | `emphasis` | the curve itself | dots jump to end, opacity `fast` |
| SC8 | Gallery ‹ › | Button | Native `scrollBy({ behavior: 'smooth' })` | browser | browser | `behavior: 'auto'` |
| – | Hover on stage cards / rail links | Fine pointer only | background `--surface-1` → `--surface-2` | `fast` | `color` | same |

Why so little new motion: the moments are the motion. The showcase frame stays calm so each stage reads as the thing to look at; reveals are once per load and short (Emil: "occasional" → standard, never on frequent actions).

### 8.2 Reused, unchanged (behaviour and reduced fallback as in their specs)
Hold-to-log §9.4 A–D and F10 chip enter (spec 01, 06) · G3 goal celebration (spec 07) · R1 gold record chip (07) · C1 chart draw + record point (07) · BL3–BL7 tap reactions, BL12 moments, play scenes incl. Giggle, eye-follow (16) · W1–W11 Wrapped (09) · RollingNumber.

### 8.3 Performance rules
- Blobs: hero 5 + crew 5 = 10 living blobs, under `maxRunning` 16; each pauses off screen / tab hidden (spec 16 registry). Hero blobs pause once the hero leaves the viewport.
- Only one stage timeline runs at a time is **not** required, but no stage starts motion while off screen (each stage's autoplay parts check visibility: AUTO PLAY pauses when the crew stage is off screen).
- Target on the iPhone: no long task > 50 ms while scrolling the page; CPU idle on the hero ≤ 10 % over 10 s (spec 16 method).

---

## 9. Data (made up, showcase only)

### 9.1 Where it lives
`src/features/showcase/data.ts` (one module, imported only by the showcase chunk): the hold stage's exercise and sets, the goal state, crew rows and totals, chart rows for Squat and Running, the Wrapped persona id. Nothing in `src/` outside `features/showcase/` imports it (§10.2 test). `scripts/compact-check/fixtures.mjs` is not imported.

### 9.2 Shape and rules
- **Dates** are computed from the visitor's local `today` at render (`useToday`), backwards in weeks, so "Tue", "Today", "12 weeks" always fit. Values are fixed constants, so every visitor sees the same numbers.
- **People:** five invented first names (Ada, Bo, Cy, Dot, Eli) with seeds `show-ada` … (D4). No usernames are shown as text. Hero blobs use five more `show-` seeds, picked for distinct hues like `demoBlobs.ts`.
- **Units:** kg, km, min/km, h:mm:ss, via the app's own formatters (`lib/format`, `cardio/format`, `cardio/pace`).
- **Types:** rows use the real types (`CrewRow`'s row type, `ProgressRow`, `Story`), so a type change in the app breaks the showcase at compile time instead of silently.

### 9.3 State and storage
- All stage state is React state; reload = start state. In-memory stores where a component expects a store (`GoalCard` `flagStore`).
- **No** `localStorage` / `sessionStorage` / IndexedDB / cookie writes by showcase code; prefs (`mova.prefs`: Animated blobs, Tap to log) are only **read**. The stage's "Tap to log" switch is local state, it does not change the visitor's real setting.

### 9.4 Facts (D9)
`src/features/showcase/facts.ts`: `{ specs, reviews, releases: [{ version, date, line }], migrations, phoneCheck: { viewports: 4, engines: 2, routes } }`. `facts.test.ts` (node test, added to `npm test`) reads `docs/specs/*.md`, `docs/reviews/*.md`, `supabase/migrations/*.sql`, `ROUTES` in `scripts/compact-check/lib.mjs`, `package.json` `version` and the release table in `docs/NEXT.md`, and fails if a number or the latest release differs. The release is the last place to update it.

### 9.5 Data model / RLS
No migration, no table, no function, no policy. RLS impact: none.

---

## 10. Security and privacy

### 10.1 Rules
| Rule | How it is guaranteed |
|---|---|
| No Supabase call from the showcase | Static: §10.2 import guard. Runtime: Playwright, signed out, `/showcase` + every stage action + `/showcase/wrapped` → **0 requests** to the mock Supabase origin (§17 #3) |
| No session use | Only `useAuth().state.status` is read (in memory) for the OPEN MOVA target |
| No writes | Runtime: storage keys and values snapshot before / after all interactions are equal except `mova.splashTimings` (§17 #4) |
| No third-party requests | Runtime: all requests during the visit are same-origin (§17 #5) |
| No personal data | Only Q2's approved texts; no email; fake people with `show-` seeds (D4) |
| Share image is clearly a preview | `sharePreview` (D5) |

### 10.2 Guard test
`src/features/showcase/showcase.guard.test.ts` (node test): parses the import lines of every file under `src/features/showcase/` and fails on a **direct** import of `lib/supabase`, `lib/storage`, `features/workouts/outbox`, `features/exercises/{catalog,favourites,manageExercise}`, `features/profile/bodyWeight`, `features/auth/profileCache`, or any module exporting a fetching hook listed in the test (`useRecentWorkouts`, `useWeeklyGoal`, `useCrew`, `useCrewMember`, `useRecords`, `useExerciseProgress`, `useStats`, `useRoutines`, `useCalendarMonth`, `useWrappedStats`, `useCatalog`). It also fails if any file **outside** `src/features/showcase/` imports `showcase/data`. Transitive reach into the app is allowed (leaves import shared code); the runtime test is the proof that nothing calls out.

### 10.3 Repo-public audit (Q3), done by the coder **before** the repo is switched
Findings so far (advisor, by search of the working tree):

| Finding | Risk | Action |
|---|---|---|
| `supabase/snippets/reset_password.sql` and spec 05 §16 contain a literal temporary password | Anyone could try it on an account that was reset and never changed it | Replace with `'<temporary password>'` in both files; **you** change the password of any account that may still have it. History keeps the old text: acceptable only once no account uses it |
| Your email in `CLAUDE.md`, `PLAN.md` §15.1, reviews 02 / 03 | Public with the repo; it is also in every commit's author field | Your call (part of Q3): keep, or replace in the files with "the local git identity" and use GitHub's no-reply address for future commits. Old commits keep it |
| Supabase project URL and publishable key | Not in the repo (only `<project>` placeholders); they are in the production JS bundle by design, protected by RLS | None |
| `.env*` | git-ignored; `.env.example` has no values | Coder confirms in history: `git log --all --full-history -- ".env*"` shows only `.env.example` |
| Secrets in history | Unknown until checked | Coder runs `git log -p --all` through a search for `sb_secret`, `service_role`, `eyJhbGci`, `supabase.co`, `password` and reports; **a real secret = rotate it in Supabase first**, then decide about history |
| Smoke-test UUIDs | Rule says never committed | Coder confirms `smoke_test_all_in_one.sql` has only placeholders |
| German user guides in specs, `.claude/` agents and skills, `docs/reviews/` | Not secret; shows the process (Q4) | None |
| `.claude/skills/` third-party skill files | Their own licences | Coder checks each skill folder has its licence file or removes it from the repo before going public (ask the user) |

Switching visibility is done by you in GitHub (Settings → General → Danger Zone); Claude never changes repo settings.

---

## 11. README

### 11.1 Structure (English, rendered on GitHub)
```markdown
<p align="center"><img src="docs/readme/hero.png" alt="MOVA on a phone and a desktop: ..." width="100%"></p>

# MOVA
**A workout tracker for friends where logging a set feels good.** Hold to log, hit your weekly goal,
see how your crew is doing, and get your year as a story in December.

**[Open the showcase →](https://mova-vm.vercel.app/showcase)** · [The app (invite-only)](https://mova-vm.vercel.app) · Built by <NAME> (Q2)

<!-- 3 GIFs in a row (Q7): hold-to-log · goal celebration · crew Giggle, each ≤ 480 px wide, with captions -->

## Highlights            (one image or GIF + 2 lines each: the seven moments of §4.1)
## What I built         (role, scope, numbers from facts.ts; Q4 text)
## Tech stack           (table: React 19 + TypeScript, Vite, Tailwind v4, GSAP, Supabase Postgres + RLS, Vercel)
## Architecture         (one diagram: browser → outbox → save_workout RPC → Postgres; crew RPCs; Wrapped engine)
## Security & privacy   (RLS on every table, security-definer write path, reciprocal crew sharing, invite-only auth hook)
## Design system        (palette F image, type, motion tokens, grain, reduced motion)
## Testing              (local Playwright phone check: 4 viewports × 2 engines × all routes, 0 differing pixels;
                          SQL smoke tests; unit tests; bundle budgets per feature)
## How it was built     (spec → approval → build → review → phone check → staging → release; links to docs/specs,
                          docs/reviews, docs/decisions.md; release list)
## Run it locally       (npm install, .env.local with your own Supabase project, migrations, npm run dev;
                          note: the showcase runs without any Supabase project)
## License              (Q9 line)
```
- Diagrams as Mermaid code blocks (GitHub renders them, no image to maintain) or one PNG; Mermaid preferred.
- Every image has an `alt` text that describes what is shown; GIFs also have a caption line below.
- No badges from external services except optional static shields.io labels (no tracking, no runtime data).

### 11.2 Media pipeline (Claude runs it locally)
- **Script:** `scripts/showcase-shots/run.mjs` (`npm run showcase-shots`), dev-only, reusing `scripts/compact-check/lib.mjs` (build, serve, `openPage`, browsers in `.playwright-browsers/`). Scratch output in `.compact-check/showcase-shots/`; only the final files are copied into the repo.
- **Showcase captures** (no backend needed): hero, each stage at its best frame (after the hold completes, at the celebration peak, mid-Giggle, chart with gold point), phone 390 × 844 at DSF 2 and desktop 1440 × 900 at DSF 1, Chromium, normal motion, `page.clock` installed so frames are deterministic.
- **GIFs (Q7 A):** frames stepped with `page.clock.runFor(1000 / 15)` and `page.screenshot({ clip })` of the stage only, 15 fps, ≤ 4 s, ≤ 480 px wide, encoded with `gifenc` (global palette per GIF, no dithering on the dark background).
- **App screens (Q8 A):** the mock backend with an optional prettier fixture set `scripts/showcase-shots/fixtures.mjs` (made up, same shape as the phone check's), routes Today, workout, summary, Crew, member, Me, Exercises, Wrapped; JPEG quality 82 (the grain makes PNGs of full screens large).
- **Composites:** README hero (1600 × 800) and OG image (1200 × 630) from a local template `scripts/showcase-shots/poster.html` (tokens copied as literals like the mock files, captured phone + desktop images placed in it), screenshotted by the same script.

### 11.3 Folders and limits

| What | Folder | Limit |
|---|---|---|
| README images and GIFs | `docs/readme/` | each PNG ≤ 400 kB, each GIF ≤ 2.5 MB, folder ≤ 8 MB |
| Showcase gallery images | `public/media/showcase/` | each ≤ 180 kB, folder ≤ 1.5 MB |
| OG image | `public/og.png` | ≤ 300 kB, 1200 × 630 |
| Scratch | `.compact-check/showcase-shots/` (git-ignored) | deleted when done |

Re-capture only when a shown moment changes visibly (every capture adds binary history to git).

**Q4 wording proposal (for your approval):** "I designed and directed MOVA end to end: product decisions, UX and visual design, specs and their approval, reviews and testing. Implementation was done with an AI agent team (Claude Code) working from those specs; every change went through a written spec, a review against it, and an automated pixel comparison before it shipped."

---

## 12. Indexing, SEO, link preview (summary of Q6)
- Title on the route: `MOVA · Showcase` (set by the page). Site-wide `<title>MOVA</title>` stays for crawlers; description: "MOVA is a workout tracker for friends: hold to log a set, hit your weekly goal, see your crew. See the showcase."
- OG image: the poster composite (`public/og.png`), absolute URL on production.
- `robots.txt` as in §6.14. No `noindex` meta set by JavaScript (not reliable for all crawlers).
- After release, you can paste the URL into LinkedIn's Post Inspector to refresh its cache (user task, §18).
- GitHub repo "About": description, website = showcase URL, topics; **Social preview** image = `public/og.png` (Settings → General). Done by you in GitHub.

---

## 13. Edge cases

| Case | Behaviour |
|---|---|
| Signed in (Q10) | Showcase shown; OPEN MOVA → `/today`; global auth / outbox may run as on any page (§2.6) |
| A workout is in progress on this device | Untouched; the showcase never reads the draft; OPEN MOVA → `/today`, which offers RESUME as usual |
| Offline after load | All stages work (code and data are in the chunk). `/showcase/wrapped`: the Wrapped chunk is prefetched when the showcase is idle, so PLAY works offline. Gallery images not yet loaded show their placeholder box + alt text |
| Offline before load / lazy chunk fails | Existing `ChunkError` (RELOAD / TRY AGAIN), not the crash screen |
| Reduced motion | Every animation per §8; crew scene buttons disabled with a reason; hold and goal still complete with their reduced versions |
| "Animated blobs" off (`mova.prefs`) | Respected (read only): faces kept, no idle, no play; note on the crew stage |
| Very small phone (320 px) and landscape phone (844 × 390, compact tier) | One column, no horizontal page scroll; hero is not forced to `min-h-svh` below 500 px height (as the start page) |
| Browser zoom 200 % | Text wraps, stages grow in height, steppers stay ≥ 48 px |
| Rapid holds / double activation | `HoldToLogButton` guards itself; after set 4 the disc is disabled |
| Rapid SAVE A WORKOUT taps | The button swaps to RESET after the first tap; the celebration plays once (flag store) |
| Scene button pressed during a running scene | The running scene is cancelled and the new one starts (one scene at a time, spec 16) |
| Share not supported (desktop Firefox) | Download fallback (spec 09) |
| Deep link `/showcase/wrapped` | Opens the story directly; ✕ goes to `/showcase#year` (replace if there is no history) |
| `/showcase/anything-else` | Redirect to `/showcase` |
| Tab hidden | GSAP and blobs pause (existing); AUTO PLAY timer pauses |
| JavaScript off / crawler | `index.html` meta and the existing `noscript` line |
| Fonts slow | `font-display: swap` as the app; the splash rules apply |
| A real member is named Ada | Possible, harmless: seeds are `show-…` (different avatar), and nothing links to a member. You check the names once (§18) |
| Wrapped window (1 Dec – 31 Jan) | Irrelevant: the showcase story works all year like the preview |

---

## 14. Accessibility
- Landmarks: `header`, `nav` (chapters), `main`, `footer`. One `h1` (MOVA), one `h2` per chapter, stage titles `h3`.
- Skip link "Skip to chapters" as the first focusable element.
- Every stage has a one-line instruction in text that names the button alternative ("Hold the disc, or turn on Tap to log").
- One polite live region for the page: "Set 2 logged…", "New record…", "Goal reached", "Giggle", "Story reset".
- Hold disc, scene buttons, tiles: accessible names from the labels; toggles use `aria-pressed`; chapter list `aria-expanded`; rail links `aria-current="location"` on the current chapter.
- Contrast: small `--text-low` text only on `--bg` / `--surface-1` (spec 01 §3.4). Gold text only on dark with ≥ 4.5 : 1 (spec 01).
- Gallery: each image has alt text describing the screen and its data ("Today: weekly goal ring at 2 of 3, START WORKOUT, recent workouts"), plus a visible caption.
- Focus order follows the DOM; jumps move focus to the chapter heading. Focus rings after keyboard input only (decision 2026-12-16).
- Animated content pauses: crew AUTO PLAY toggle (WCAG 2.2.2), blobs honour "Animated blobs" and reduced motion; nothing flashes.

---

## 15. Build order
0. **Start only after 1.8.0 is tagged.** Branch `feature/showcase` from `staging`.
1. **Read-only checks** (no code, results in the PR): `useCrewPlay` + `CrewPlayContext` outside the Crew panel; `LivingBlob` without `panel` on a page outside the shell (as Welcome); `GoalCard` with an in-memory store, non-interactive or no-op `onOpen`, fake `saveEvent`; `CrewRow` without `onOpen`; `ExerciseChart` keyboard support; `WrappedPlayer` with a `show-` avatar; transitive imports of the reused leaves do not run a Supabase call at import time.
2. Route `/showcase` + `/showcase/wrapped` in `App.tsx` (lazy, outside the shell, before `/:tab/*`), page skeleton, header, chapter pattern, `data.ts`, `facts.ts`, guard test + facts test, `LINKS.md` rows.
3. Hero (M1, SC1, SC3), chapter navigation (rail, list, SC2, SC5, SC6).
4. Stages one by one, each with reduced-motion check: M2 → M3 → M4 → M5 → M6 (+ `/showcase/wrapped`).
5. Under the hood, How it was built, author block (Q2 texts), footer (S-S3 if in budget).
6. Should: design strip (S-S2), gallery (S-S1) with placeholder images first.
7. Start page link (Q5), `index.html` meta, `robots.txt` (Q6).
8. Repo audit fixes (§10.3) as a separate `chore:` / `docs:` commit; report findings.
9. `scripts/showcase-shots/` (+ `gifenc` only after the user's OK, Q7), capture gallery images, OG image, README media.
10. README (§11), with the user's Q2 / Q4 texts.
11. Tests (§17, §18), advisor review, staging.

## 16. Bundle and media budget

| Item | Budget |
|---|---|
| `/today` entry (static JS of a cold load, `npm run bundle-size -- --ref v1.8.0`) | **≤ +0.3 kB gzip** (route entries and the lazy imports only; no showcase code in the entry) |
| `authPages` chunk (start page link) | ≤ +0.3 kB gzip |
| Showcase chunk(s), own code + data | **≤ 40 kB gzip**, not counting shared chunks the app already loads (React, GSAP, blobatar, components) and the existing Wrapped chunk |
| Cold `/showcase` total JS transferred (signed out) | measured and reported; target ≤ cold `/` (start page) + 60 kB gzip |
| New runtime dependency | **none**. Dev-only: `gifenc` if Q7 A |
| Static media | §11.3 limits; none loaded before the gallery is near the viewport |
| No chunk > 500 kB | as always |

## 17. Acceptance criteria
1. `/showcase` and `/showcase/wrapped` open signed out and signed in, on compact, medium and expanded, without login.
2. The first screen at 390 × 844 shows: MOVA, pitch, author line (Q2), facts, "All data on this page is made up.", SEE IT MOVE, OPEN MOVA.
3. **Signed out, Playwright with the mock backend:** loading `/showcase`, playing every stage action and opening `/showcase/wrapped` causes **0 requests** to the Supabase (mock) origin.
4. Storage snapshot before / after all interactions: identical except `mova.splashTimings`.
5. All requests during the visit are same-origin.
6. Guard test and facts test pass in `npm test`.
7. M2: 3 holds log sets 2–4, chips and volume update, a set above 85 kg is gold, Tap to log and Enter also log, RESET restores.
8. M3: SAVE A WORKOUT plays G3 once, RESET returns to 2 / 3, no `localStorage` key is written.
9. M4: AUTO PLAY runs scenes with spec 16 timings; GIGGLE / HELLO / WINK / WOW run at once; disabled with a reason under reduced motion or Animated blobs off; no member sheet opens.
10. M5: Squat and Running charts draw, the record is gold, the readout works by drag and keys, units are kg / km / min/km.
11. M6: the story plays from the cover, NEW STORY changes it, share gives the PREVIEW image, ✕ returns to the Wrapped chapter.
12. Every animation follows §8 including reduced motion; every gesture has the alternative in §7.
13. The start page shows SEE IT IN ACTION after the moments (Q5 A); nothing else on `/` changes.
14. `index.html` tags and `public/og.png`, `public/robots.txt` as in §6.14 (Q6 A).
15. **Phone check vs. v1.8.0:** 0 differing pixels on all existing routes; markup differs only on `landing` (the new link). Desktop shots: `/showcase` has no horizontal overflow at any size.
16. Bundle within §16.
17. README on the branch renders on GitHub with all images / GIFs, all links resolve (production links after release), alt texts present.
18. Repo audit (§10.3) done and reported; the temporary password is gone from the working tree.
19. `LINKS.md` lists `/showcase` and `/showcase/wrapped`.

## 18. Test checklist

**Claude, locally (Playwright, `scripts/compact-check/`, binding workflow):**
- `npm test` (incl. guard + facts), `npm run lint`, `npm run build`.
- Phone check narrow first: `npm run compact-check -- --ref v1.8.0 --routes landing --concurrency 2`, then all routes. Expected: `landing` markup diff only. `/showcase` is **not** compared (v1.8.0 has no such route); after 1.9.0 is tagged, add `showcase` and `showcase-wrapped` (auth false) to `ROUTES` so later releases guard them.
- Desktop shots: `npm run desktop-shots -- --label after --target candidate --routes showcase` (+ `showcase-wrapped`): overflow 0 at all 6 sizes; look at each image.
- Network / storage script (one-off in `.compact-check/`, or a `--showcase-audit` flag on the capture script): §17 #3–#5 signed out; signed in with the mock session: no request initiated by showcase code (requests only from the known global paths).
- Reduced motion pass (`reducedMotion: 'reduce'`): each stage completes, scene buttons disabled.
- Keyboard pass in Chromium: Tab order, Enter on the hold disc, story ← → Esc, chapter jumps move focus.
- Bundle: `npm run bundle-size -- --ref v1.8.0`; showcase chunk sizes from the build output.
- README: open `README.md` preview locally; check sizes of `docs/readme/`, `public/media/showcase/`, `public/og.png` against §11.3.
- Stop every server and browser when done; delete scratch output.

**User, on staging (iPhone and desktop) – only looking:**
- iPhone, signed out (private tab): first screen readable, hold four sets (gold on the last), goal celebration, GIGGLE, chart drag, story with swipe and share, OPEN MOVA → start page. Check that none of the names Ada, Bo, Cy, Dot, Eli is confusing for your crew.
- iPhone, reduced motion on: stages still make sense.
- iPhone, signed in: OPEN MOVA → Today, your data unchanged.
- Desktop: rail, blobs following the mouse, keyboard hold, story card with ‹ ›.
- Start page: SEE IT IN ACTION after the moments.
- After release (production): LinkedIn Post Inspector with the showcase URL shows the card; GitHub README renders; then switch the repo to public (Q3) and set About + Social preview.

## 19. Overlaps with spec 19 (1.8.0, written in parallel)
- Spec 19 moves the pager onto `useHorizontalSwipe` and touches the routine editor; the showcase reuses neither (no pager, no sheets). The gallery uses native scrolling, no custom swipe.
- Spec 19's phone check moves the baseline to v1.8.0; this spec compares against **v1.8.0** and adds the showcase routes to `ROUTES` only after 1.9.0.
- Files touched by both: `LINKS.md` (different rows), `docs/NEXT.md`, `docs/decisions.md` (append only). No shared source file expected; if spec 19 changes a leaf reused here (e.g. `SetChip`), the showcase follows automatically.

---

## 20. Sources
- [GH1] Embedding video in a GitHub README (relative MP4 not played; drag-and-drop upload works) – https://bobbyhadz.com/blog/embed-video-into-github-readme-markdown
- [GH2] GitHub Docs: attaching files – https://docs.github.com/en/get-started/writing-on-github/working-with-advanced-formatting/attaching-files
- [OG1] Open Graph tags in React SPAs and crawlers – https://dev.to/mitudas/open-graph-react-seo-why-react-app-looks-broken-on-twitter-and-how-to-fix-it-34o
- [OG2] Debugging Open Graph tags / link previews – https://dev.to/eatyou_eatyou_d79d27e5622/debugging-open-graph-tags-why-your-link-previews-look-wrong-7jb
- [PW1] Playwright clock API (fakes Date, timers, performance, requestAnimationFrame) – https://playwright.dev/docs/clock (coder verifies rAF control before relying on it, §15 step 9)
- Specs 01, 06, 07, 08, 09, 11, 12, 15, 16 and decisions 2026-12-16 (`/dev/ui` always deployed, unlisted), 2026-12-22 (Giggle, start page technique, no link preview image for now), 2026-12-28 (Claude tests locally).
