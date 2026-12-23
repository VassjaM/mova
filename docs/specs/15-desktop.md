# Spec 15 – Desktop and large screens

> Status: **Approved v2 (user, 2026-12-22).** All §0 questions answered with the recommendation; Q6 (avatar in the sidebar) yes; Q7 (Playwright phone check) yes; the proposed workflow (§16) approved. Reconciled with spec 16 (Living Blobatars, released in v1.5.0) and with the current code.
> Author: advisor · Date: 2026-12-22 · Branch: `feature/desktop` from `staging` · Release: **MINOR 1.5.0 → 1.6.0**
> Sources: `CLAUDE.md` · PLAN.md §1, §4, §6, §7, §10 · `docs/NEXT.md` (topic 2) · `docs/decisions.md` (2026-12-16 tier, nav and sheet decisions; 2026-12-22 spec 16 lines) · specs 01, 02, **03 (tiers, rail, sidebar, side sheets, content frame)**, 05 (auth layout), 06 (§4.1 Today, §4.4 focus screen, §4.6 summary), 07, 08 (§4.1 Crew), 09 (§6.1 player, §6.6 preview, §7 keys), 10 (F20/F21), 11 (landing tiers), 12, 13 (§6.1.4 group boxes, §6.3 SETUP), **14 (sticky summary action bar, shipped 1.4.1)**, **16 (Living Blobatars, shipped 1.5.0)** · review 16 (N4 left open, desktop-only) · code read for this version: `src/styles/{index,tokens,typography}.css`, `src/app/{AppShell,SideNav}.tsx`, `src/components/{SheetShell,LivingBlob,Avatar}.tsx`, `src/features/today/TodayPanel.tsx`, `crew/{CrewPanel,CrewRow,CrewBreakGroup,CrewNamesOnly,PrivateLine}.tsx`, `me/MePanel.tsx`, `stats/StatsDashboard.tsx`, `workouts/{SummaryPage,useRecentWorkouts}.ts(x)`, `blob/{crewPlay,crewPlayLive,useCrewPlay,running,useGazeFollow,blobGaze}.ts`, `node_modules/blobatar/src/gaze.ts` · web research §2 (sources in §20).
> User request (2026-12-22, translated): "Take on the desktop version: adapt all pages as well as Wrapped responsively to large screen sizes. Mobile first stays and must not change."

---

## 0. Decisions

### 0.1 User answers (2026-12-22)

| # | Question | Answer |
|---|---|---|
| Q1 | Crew on a computer | **A** – crew summary in a column on the left (sticky when it fits), friends on the right in 1–2 columns. Same pattern as Today |
| Q2 | Me on a computer | **A** – stats and exercises in the main area; SETUP and SETTINGS in a column on the right (expanded); stats cards in two even columns, never stretched |
| Q3 | Detail panels (side sheets) | **A** – 480 px on tablets, **560 px from 1280 px** |
| Q4 | Wrapped on a computer | **A** – centred 9:16 story card, ‹ › beside it, ✕ at the window corner, keyboard hint below |
| Q5 | Workout screen on a computer | **A** – phone layout, centred, height-capped; no docked list |
| Q6 | Avatar at the bottom of the sidebar | **Yes** – your Blobatar (+ name and @username in the sidebar); click opens Settings |
| Q7 | Automatic phone screenshot check | **Yes** – Playwright, dev-only, never shipped |
| Q8 | Very large screens | **A** – content stays ≤ 1120 px, centred |
| Q9 | Login and sign-up on a computer | **A** – heading and form centred together |
| W | Workflow | Approved: build order §16 → advisor review → `staging` (desktop checklist §15.1 + iPhone regression §15.2 by the user) → release 1.6.0 |
| R0 | Core rule | **Mobile first stays unchanged. Nothing on phones may change** (§1.1) |

### 0.2 Advisor decisions in this version (the user can veto any of them)

| # | Topic | Decision | Why | Section |
|---|---|---|---|---|
| A1 | Phone baseline | Compact must be pixel- and behaviour-identical to **v1.5.0** (was v1.4.0 in the draft: spec 16 changed phones on purpose) | Production today | §1.1, §12 |
| A2 | Today blob on wide tiers | Stays in the header's trailing corner, vertically centred on the text (as on the phone). **hero 64** on medium, **xl 96** on expanded, so it keeps the phone's proportion to the bigger title | User Q1 of spec 16 ("top right, next to TODAY"); a 64 px blob next to a 112 px title looks lost | §5.2 |
| A3 | Other blob sizes | Unchanged on every tier (Me xl, Settings xl, member sheet l, summary l, Welcome xl, crew m / s / xs) | They already sit in phone-sized frames or proportional headers | §5.0 |
| A4 | Sidebar avatar (Q6 + spec 16 D3) | `LivingBlob size="s"`, face always `idle`, not a tap target of its own, no play, no eye-follow. **Pauses while a sheet is open** and takes **no priority slot** (`own` false) | "Still when nobody looks"; content blobs matter more than chrome under the cap | §5.1 |
| A5 | Crew play neighbours | Neighbours are chosen from **real positions** (same row or same column, nearest, same list), never diagonal; the axis comes from the positions. On one-column lists and the "Also in the crew" line this gives exactly today's pairs | In a 2-column grid, DOM neighbours can be a row end and the next row start (far apart, diagonal). This is already wrong on desktop in 1.5.0 | §5.4.2 |
| A6 | Eye-follow measurement | The gaze driver re-measures its blob at most once per `duration.slow` while the pointer moves, and is re-armed when the blob's size changes | The library only re-measures on scroll, resize and its own resize; side-sheet slides, Welcome A6 and the vertical centring move a blob without any of those | §5.12 |
| A7 | Crew two-column threshold | The Crew aside layout starts when the content frame is ≥ 42rem (672 px), not at 768 px window width | Between 768 and ~840 px the right column would be ~250 px, narrower than any phone row | §5.4 |
| A8 | Taking-a-break and names-only lists | Capped at `--measure` (36rem) on medium+ | Full-width rows up to 1120 px with a name at the far left; same fix as Me's exercise rows | §5.4 |
| A9 | Summary on wide tiers | The spec 14 action bar stays sticky; on medium+ its `margin-top: auto` becomes `0`, so it follows the content when the page is shorter than the window | No SAVE glued to the bottom edge of a big monitor; still always reachable on a long summary | §5.7 |
| A10 | Still blobs on desktop | No library hover lift on still blobs (review 16 N4, desktop-only) | "Animated blobs" off means nothing moves, also not 1.5 px on hover | §5.12 |

---

## 1. Goal, hard rule, scope

**Goal.** MOVA has three layout tiers (spec 03): **compact** (phones, landscape phones, iPad mini portrait), **medium** (≥ 768 × 500: rail, tablets, small laptops) and **expanded** (≥ 1280 × 500: sidebar, desktops). Spec 03 built the shell and placeholder grids; later features each added a sentence about wide tiers, and some pages never got a wide design. This spec gives **every page, sheet, full-screen route and blob** a deliberate medium/expanded layout and size, and proper hover, focus and key support for mouse, trackpad and keyboard.

### 1.1 Hard rule: compact does not change (R0)

> **On the compact tier (every phone, portrait and landscape, and iPad mini portrait) MOVA renders pixel-identical to v1.5.0 and behaves identically.** No base (unprefixed) class, style, DOM order, animation or behaviour that compact uses may change.

| Rule | Meaning |
|---|---|
| R0.1 CSS only behind a wide gate | Every new or changed style sits behind `medium:` / `expanded:` / the new `story-stage:` variant, a `@media` block with the same queries in `index.css` / `tokens.css`, a container query whose containment exists only from medium (§4.4), or `@media (hover: hover) and (pointer: fine)`. iPhones report `hover: none`, so the last gate never matches on a phone |
| R0.2 New wrappers are invisible on compact | A new grouping element (Crew and Me columns) is `display: contents` on compact, so its children stay direct flex items of the same parent with the same gaps. It carries no role, landmark, ARIA, handler, measuring ref or `data-flip-id` |
| R0.3 JS behaviour only off compact | New behaviour runs only when `useLayoutTier() !== 'compact'` (sticky fit) or only on wide CSS. No component branches its **markup** on the tier (spec 03 §15). **R0.3a:** a prop *value* may follow the tier when compact keeps today's value (precedent: `LineChart`). Used once: the Today blob size (§5.2) |
| R0.4 No DOM reordering | Elements keep their order. Layouts use CSS grid and `display: contents`, never moved JSX |
| R0.5 No token value changes at compact | `tokens.css` `:root` defaults stay; new tokens only add names; wide values live in the medium / expanded blocks |
| R0.6 Shared logic must be compact-neutral | Where a shared pure function changes (crew play neighbours, §5.4.2), a unit test proves it returns **the same result with the same random stream** for every compact layout |
| R0.7 Invisible DOM additions allowed | Data attributes used only as CSS hooks for wide rules (stats areas, §5.3) and the sidebar footer button (inside the nav that is already `display: none` on compact, §5.1). Neither renders, is focusable or runs on compact. Also allowed: two `hidden` + `aria-hidden` Wrapped nodes shown only on the story card (the card edge and the keyboard hint, marked `data-wide-only`) |

### 1.2 Scope

| In this spec | Out of this spec |
|---|---|
| Wide layouts for Today, Crew, Me | Any change on compact (R0) |
| Blob placement and sizes on medium/expanded; desktop fixes for eye-follow and crew play | Spec 16's blob rules (§7 budget, §8 pausing and cap, §6.4 eye-follow scope, BL12 moments, play scenes): kept unchanged |
| All sheets on wide tiers (width, inner grids) | A non-modal master-detail panel (sheets stay modal) |
| `/workout` focus screen; `/workout/summary` wide frame | The summary's block order and the action bar's content (spec 14) |
| Wrapped player `/wrapped`, `/wrapped/preview` | New Wrapped content (Wrapped 2027 spec) |
| `/login`, `/signup` (all steps), welcome, gate and chunk-error screens | `/dev/ui` (excluded by the user) |
| Start page `/`: hover only (already designed for all tiers, spec 11) | Global keyboard shortcuts, tooltips, right-click menus, drag and drop |
| Sidebar footer with your blob (Q6) | PWA, native apps |
| Phone screenshot check (Q7) | |

**Data model changes:** none. **RLS impact:** none (§10). **New routes:** none, so `LINKS.md` needs no new row.

---

## 2. Research: how good apps use large screens

| Source | What it says | What MOVA takes |
|---|---|---|
| Android / Material 3 window size classes | Width classes compact < 600, medium 600–839, expanded 840–1199, large 1200–1599, extra-large ≥ 1600; "not determined by the size of the device screen" | MOVA's tiers map well. No new tier: extra-large gets the expanded layout, centred (Q8) |
| Android canonical layouts | **Supporting pane** ("for expanded width, give 70 % to the main content, 30 % to the supporting content"), **feed** (adaptive grid), **list-detail** | Today and Crew: leading supporting pane (320 px); Me: trailing supporting pane; lists use `card-grid`; details stay in the modal side sheet |
| Android adaptive app quality, Tier 2 | "Buttons are not full width on large screens", hover states on actionable elements, keyboard Tab / arrows, Esc closes modals and slideshows | `--action-max` (§4.2), `row-hover` (§7), Esc already everywhere |
| Apple HIG – Layout | Keep functionality the same across size classes; restrict text width; macOS: "Avoid placing controls or critical information at the bottom of a window" | No desktop-only feature; `--measure`; focus screen, summary bar and auth forms are not pinned to the window bottom (Q5, A9, Q9) |
| Apple HIG – Sidebars / WWDC20 | Sidebar for regular width; show more when readable | Rail / sidebar stay; the sidebar footer shows who is signed in (Q6) |
| Instagram web | Desktop stories: on-screen forward/back arrows and keyboard | Wrapped: ‹ › beside the card (Q4) |
| Spotify Wrapped | Story format, phone-first | Desktop job = faithful 9:16 presentation |
| Hevy | Web app for planning routines, progress and friends | Desktop matters for looking back and planning; logging stays a phone job (Q5) |
| Smashing Magazine / MDN | Gate hover behind `(hover: hover)`; `(hover: hover) and (pointer: fine)` is the desktop gate | All new hover rules use MOVA's `hover` variant |
| blobatar `gaze.ts` (in repo) | The driver re-measures on scroll, resize and its own `ResizeObserver`; `remeasure()` is "the seam" for moves it cannot see | A6: we call `remeasure()` for the moves our layouts cause (§5.12) |

Strava's and Apple Fitness's web layouts could not be verified from a primary source; not used as evidence.

---

## 3. Audit: what happens today (1.5.0)

> **Method and limit.** Code-only audit (no shell, no screenshots). Content width = `min(--content-max, window − nav − 2 × --page-x − scrollbar)`, nav 88 (medium) / 256 (expanded), `--page-x` 32 / 48, classic scrollbar ~15 px. **The coder runs a screenshot pass at 1024, 1280, 1440 and 1920 before step 2 (§16) and attaches it to the first review.** Every P1 must be confirmed or removed there.

### 3.1 Content widths per window (computed)

| Window | Tier | Content | Today / Crew right column (aside 320 + gap 32) | `card-grid` columns (min 280, gap 16) in the right column |
|---|---|---|---|---|
| 800 | medium | ~633 | ~281 (Crew: no aside, A7) | 1 |
| 1024 | medium | 720 (capped) | 368 | 1 |
| 1280 | expanded | 913–928 | 561–576 | 1 with a classic scrollbar, 2 without |
| 1440 | expanded | 1073–1088 | 721–736 | 2 |
| 1920+ | expanded | 1120 (capped) | 768 | 2 |

### 3.2 Problem list

Severity: **P1** looks wrong or is hard to use · **P2** works but wastes space or misses polish · **OK**.

| Page / part | What happens today (wide tiers) | Severity |
|---|---|---|
| Shell: sidebar | Bottom of the sidebar empty (reserved in spec 03 §5.3) | P2 |
| **Today** aside | `medium:sticky` even when taller than the window: in December on 1280 × 720 the Wrapped card can be unreachable while scrolling | P1 |
| Today blob | `hero` 64 at every tier; at expanded the title is 112 px, so the blob reads small and floats | P2 |
| **Crew** | Totals span up to 1120 px (numbers far apart); rows in 2–3 columns; **SHOW n TAKING A BREAK is a full-width button up to 1120 px**; break and names-only rows full width | P1 (slab), P2 |
| **Crew play** (spec 16) | Pairs are DOM neighbours. In the 2–3 column grid the pair "last of a row + first of the next" is diagonal and far apart, and two blobs above each other are never paired | P1 (looks random, not playful) |
| **Me** stats | `card-grid` → 3 columns with cards of very different heights; rows stretch, short cards become tall empty boxes | P1 |
| Me exercises | Rows up to 1120 px (name far left, date far right); **ALL EXERCISES full-width up to 1120 px** | P1 (slab), P2 |
| Sheets | 480 px everywhere; chart and calendar small on big screens; picker boxes 2 per row | P2 |
| Rows in sheets and panels | Many pressable rows have no hover state (ExerciseList, stats records, ExercisePicker rows, ExercisesSheet, RoutinesSheet, OverviewSheet, WorkoutDetail exercise links, ExerciseHistory, WeekDetail, BodyWeight log rows, CrewBreakGroup, CrewNamesOnly "you" row, Switch rows) | P2 |
| **Eye-follow** (spec 16) | The driver measures when it arms. A side sheet's blob arms mid-slide (it starts intersecting during the 400 ms entrance), so the eyes aim at a point up to 560 px off until the next scroll or resize | P1 (desktop only) |
| Still blobs | "Animated blobs" off: the library hover lift still snaps 1.5 px on hover (review 16 N4) | P2 |
| **`/workout` focus screen** | `min-h-dvh` column: on 1080 px windows the LOG button sits at the bottom edge | P1 |
| **`/workout/summary`** | Spec 14's `.action-bar` has `margin-top: auto` in a `min-h-svh` column: on a tall window SAVE sits at the window bottom, far below short content | P2 |
| **Wrapped player** | 480 px column of full window height (taller than 9:16); no stage edge; ‹ › at the window bottom | P2 |
| **Wrapped preview** | Between 768 and ~1120 px the ⚙ panel covers part of the player; keyboard off while the panel is open | P1 (maintainer tool) |
| **Auth, welcome, gate screens** | Form pushed to the bottom by a `flex-1` spacer; ~700 px gap on 1080 px windows | P1 |
| Start page | Designed for all tiers; text links have no hover colour | OK (+ P2) |
| Shell rail, area switch, scrollbars | As spec 03 | OK |

---

## 4. Global rules for wide tiers

### 4.1 Layout patterns

| Pattern | Where | Rule |
|---|---|---|
| **Supporting pane, leading** (aside left, 320) | Today (exists), Crew (Q1) | Holds the area's summary and, on Today, the primary action. First in the DOM |
| **Supporting pane, trailing** (aside right, 320) | Me (Q2), expanded only | Holds secondary setup things. Last in the DOM |
| **Feed** | Recent workouts, crew rows, stats cards | `card-grid` or the stats areas grid (§5.3) |
| **Modal side sheet** | All sheets | Unchanged model (spec 03 §8), width per Q3 |
| **Centred stage** | `/workout`, summary, auth, Wrapped | A 480 column centred in the window (§5.6–§5.10) |

**Visual order = DOM order.** An aside may only be leading if it is first in the DOM and trailing if it is last (WCAG 1.3.2, 2.4.3). This is why Me's aside is on the right.

### 4.2 Max widths

| What | compact | medium | expanded | Token |
|---|---|---|---|---|
| Content frame | 480 | 720 | 1120 (also ≥ 1600, Q8) | `--content-max` (exists) |
| Aside | – | 320 | 320 | `--aside-w` (exists) |
| Reading text, list rows outside cards | 36rem | 36rem | 36rem | `--measure` (exists) |
| **Button outside a sheet, aside or 480 column** | full width (unchanged) | `w-auto`, ≤ 400 | ≤ 400 | `--action-max` (**new**, 25rem; replaces the landing's literal `400px`) |
| Side sheet | – | 480 | **560** | `--sheet-side-w` (new expanded value) |
| Full-screen column | 480 | 480 | 480 | `--column-max` (exists) |
| Focus screen height | – | ≤ 56rem | ≤ 56rem | `--focus-max-h` (**new**) |
| Wrapped story card | – | 375–480 wide, 9:16 | same | `--story-min-w` (**new**, 375px) |

Rule for later specs: on medium+ **no button is wider than `--action-max` unless it fills a sheet, the aside or a 480 column.**

### 4.3 Wrapper pattern (R0.2)

```tsx
{/* Phones: display: contents, so the children stay where they are today. Only the desktop grid needs this box. */}
<div className="contents expanded:flex expanded:flex-col expanded:gap-[var(--section-gap)] me-aside">…</div>
```

Plain `div`s only: no role, ARIA, handler, measuring ref or `data-flip-id`.

### 4.4 Container queries

Where an inner layout depends on its own column width: stats grid (§5.3), Crew layout (§5.4), group boxes in sheets (§5.5). `container-type: inline-size` is set **only from medium up**, so compact never gets containment (R0.1). Thresholds in rem with a "keep in sync" comment.

### 4.5 Sticky only when it fits (`useStickyFit`)

New hook `src/lib/useStickyFit.ts`:
- Input: a ref to the aside. Returns early on compact and sets nothing there.
- Sets the attribute `data-sticky-fits` **directly on the element** (no React state, so the panel does not re-render) when `element.offsetHeight + pageTop + 32 ≤ window.innerHeight` (`pageTop` read once per check from the computed `--page-top`), removes it otherwise.
- Re-checks with one `ResizeObserver` on the element (upload card, Wrapped card from 1 December, goal changes) and on `resize`.
- CSS: sticky only with the attribute, e.g. `medium:[&[data-sticky-fits]]:sticky medium:[&[data-sticky-fits]]:top-(--page-top)`.
- Flipping the attribute is instant (layout correction, like a tier change).
- Replaces Today's unconditional `medium:sticky`; used by the Crew aside and the Me aside.

---

## 5. Target layout per page

### 5.0 Blobs on wide tiers (placement and sizes)

Spec 16 fixes what blobs do; this table fixes where they sit and how big they are on medium/expanded. Spec 16 §6.4 (eye-follow ≥ 56 px, fine pointer), §7 (budget, `maxRunning` 16), §8 (pause rules) and BL12 (happy / wink only as short moments) apply unchanged.

| Blob | Compact (unchanged) | Medium | Expanded | Placement on wide tiers | Eye-follow | Play |
|---|---|---|---|---|---|---|
| Today header (own) | hero 64 | **hero 64** | **xl 96** | Trailing end of the header row, vertically centred on WEEK / TODAY; never adds height (§5.2) | yes | no |
| Me header (own) | xl 96 | xl | xl | Left of the name (`medium:flex-row`, exists); gear top right | yes | no |
| Settings sheet header | xl | xl in 480 | xl in 560 | Unchanged inside the sheet | yes | no |
| Member sheet header | l 56 | l in 480 | l in 560 | Unchanged | yes | no |
| Summary header (own) | l 56 | l | l | Header top right in the 480 column (unchanged) | yes | no |
| Welcome / sign-up live blob | xl | xl | xl | In the centred auth column (§5.10) | yes | no |
| Crew rows | m 40 | m | m | In the cards of the main column (§5.4) | no | yes, grid neighbours (§5.4.2) |
| Taking a break rows | s 32 | s | s | Main column, list ≤ `--measure` | no | yes |
| "Also in the crew" line | xs 24 | xs | xs | Main column | no | yes (lean) |
| Names-only view | s 32 | s | s | Full frame, block ≤ `--measure` | no | yes |
| Invites sheet | xs | xs | xs | Unchanged | no | no |
| **Sidebar footer (Q6)** | – (nav hidden) | s 32 in the rail | s 32 in the sidebar | Bottom of the nav (§5.1) | no | no |
| Wrapped intro, share PNG | unchanged (spec 16 D4) | | | | | |

### 5.1 Shell: sidebar footer (Q6, A4)

```
expanded (sidebar 256)              medium (rail 88)
┌────────────────────┐              ┌──────┐
│ MOVA               │              │ MOVA │
│ ▌TODAY             │              │  ○   │
│  CREW              │              │ TODAY│
│  ME                │              │  …   │
│                    │              │      │
│ (blob) Alex        │  56 px row   │(blob)│  48 × 48 hit area, blob 32
│        @alex       │              │      │
└────────────────────┘              └──────┘
```

| Part | Rule |
|---|---|
| Element | A `<button type="button">` as the last child of the side `<nav>`, `margin-top: auto` (bottom of the sticky 100svh nav). On compact it is inside `.side-nav-col` (`display: none`): not rendered, not focusable (R0.7) |
| Content | Sidebar: `LivingBlob size="s"` + display name `type-title-s` (one line, ellipsis) over `@username` `type-body-s` `--text-low`. Rail: the blob only, centred |
| Blob | `LivingBlob` **without** `label` (a non-interactive span: the button is the target), face `idle` (no `mood` prop), no `playList`, `own={false}` (no priority slot under the cap), new prop **`pauseUnderSheet`** (paused while `useShell().sheetOpen`). Size `s` has no eye-follow (spec 16 D2). Under "Animated blobs" off / reduced motion: `blob-still` like every blob. On compact the IntersectionObserver never reports a `display: none` element as visible, so it never runs (check in §12.1) |
| Action | `openSheet('profile')` (Settings) over the current area. `aria-label="Settings. Signed in as {display name}"` |
| States | Like `.side-link`: hover `--surface-1` + `--text-hi` (fine pointer), press opacity 0.7, focus ring with ≥ 3 px clear space. Never `aria-current` |
| Data | `useSignedIn().profile` (loaded). **No** `useRecentWorkouts` / `useOwnMood` here: the face is `idle` (spec 16 D3), so no extra request |
| `LivingBlob` change | New optional prop `pauseUnderSheet?: boolean` (default false): `covered = (panel !== undefined && (tab !== panel \|\| sheetOpen)) \|\| (pauseUnderSheet && sheetOpen)`. Existing callers unchanged |

### 5.2 Today

Layout from specs 03 / 06 / 07 / 12 / 16 stays. Changes:

| # | Change | How (R0) |
|---|---|---|
| T1 | Aside sticky only when it fits | `useStickyFit` (§4.5) replaces `medium:sticky medium:top-[var(--page-top)]` |
| T2 | Blob size by tier (A2) | `size={tier === 'expanded' ? 'xl' : 'hero'}` with `useLayoutTier()` (R0.3a). The header cell `w-16` gets `expanded:w-24`. The blob stays absolutely centred in the `self-stretch` cell, so the header height still comes from the text only (≈ 100 px at expanded: label + 7rem title with cap trim) |
| T3 | Gaze follows the size change | `useGazeFollow` re-arms when `size` changes (§5.12 G3) |
| T4 | Flip rule (F20/F21, spec 10) | Unchanged code. Spec 15 adds **no** `data-flip-id` and no entrance tween on anything inside `listRef`. Flip targets stay `[data-flip-id]` inside the recent list **minus** the entering card and its new week header (they have their own entrance tween; `TodayPanel.tsx` filters them out before `Flip.from`). The blob is in the header, outside `listRef`, and its hops run on its inner `data-blob-body` span. `row-hover` is not applied to recent cards (they are `Card`s with their own hover) |
| T5 | BL7 cheer with G3 | Unchanged: the ring is in the aside, the blob in the header; both visible together at every wide size |

```
expanded 1440
┌sidebar┬──────────────────────────────────────────────────────────────┐
│       │ WEEK 51                                          ╭──────╮    │
│       │ TODAY                                            │ ◕  ◕ │ xl │  blob 96, header trailing corner
│       │                                                  ╰──────╯    │
│       │ ┌ aside 320 ─────────┐   RECENT                   CALENDAR   │
│       │ │ ◔ 2/3  THIS WEEK   │   THIS WEEK · 2 WORKOUTS              │
│       │ │ [ START WORKOUT  ] │   ┌ card ─────────┐ ┌ card ─────────┐ │
│       │ │ [ LOG CARDIO     ] │   └───────────────┘ └───────────────┘ │
│       │ │ WRAPPED  YOUR 2026 │   LAST WEEK · 3 WORKOUTS              │
│       │ └────────────────────┘   …                                   │
│       │  sticky only if it fits                                      │
│(blob) │                                                              │
│Alex   │                                                              │
└───────┴──────────────────────────────────────────────────────────────┘
```

Two of your blobs are visible on wide tiers (Today header with mood, sidebar with `idle`). Accepted: the header blob is the character, the sidebar blob is "who is signed in".

### 5.3 Me (Q2)

**Medium and expanded below ~1300 px:** one column as today; M1–M3 apply (the 720 frame already gets two stat columns).
**Expanded:** header full width; below it a grid `minmax(0, 1fr) var(--aside-w)`, gap `--section-gap`, `align-items: start`: main = STATS + EXERCISES, trailing aside = SETUP + SETTINGS (sticky when it fits).

```
expanded 1440
┌sidebar┬──────────────────────────────────────────────────────────────┐
│       │ (blob xl)  ALEX                                           ⚙  │
│       │            @alex                                             │
│       │ STATS                                     ┌ aside 320 ─────┐ │
│       │ ┌ CONSISTENCY ──────┐ ┌ LAST 4 WEEKS ───┐ │ SETUP          │ │
│       │ │ 2.6 PER WEEK      │ └─────────────────┘ │ Weekly goal  › │ │
│       │ │ ▂▃▅▂▆▃▅▆▃▂▅█      │ ┌ CARDIO ─────────┐ │ Routines     › │ │
│       │ └───────────────────┘ └─────────────────┘ │ Body weight  › │ │
│       │ ┌ MUSCLE GROUPS ────┐ ┌ RECENT RECORDS ─┐ │ [⚙ SETTINGS ›] │ │
│       │ │ …                 │ └─────────────────┘ └────────────────┘ │
│       │ └───────────────────┘ ┌ BODY WEIGHT ────┐                    │
│       │                       └─────────────────┘                    │
│       │ EXERCISES   (rows ≤ 36rem)                                   │
│       │ [ ALL EXERCISES · 12 trained ]   (≤ 400 px)                  │
└───────┴──────────────────────────────────────────────────────────────┘
```

| # | Change | How (R0) |
|---|---|---|
| M1 | **Stats cards in two even columns, never stretched.** When the stats card container is ≥ 36rem: `grid-template-columns: repeat(2, minmax(0, 1fr))`, `grid-template-areas: "a b" "a f" "c d" "c e"`, `align-items: start`. A consistency, B last 4 weeks, F cardio (optional), C muscle groups, D records, E body weight (optional). Missing optional cards leave their cell empty | `data-stat-area="a…f"` on the existing `[data-block]` wrappers (R0.7); `medium:[container-type:inline-size]` on the `card-grid` div's parent section; the areas rule lives in an `@container (min-width: 36rem)` block in `index.css`. Below 36rem the existing `card-grid` single column stays |
| M2 | ALL EXERCISES: `medium:w-auto`, `max-width: var(--action-max)` | variants |
| M3 | Exercise rows `medium:max-w-[var(--measure)]`; hover (§7) | variants |
| M4 | Expanded grid with the trailing aside | Wrappers `me-layout` (grid), `me-main` (stats + exercises), `me-aside` (setup + settings), all `contents` until expanded. Aside `useStickyFit` (expanded only) |
| M5 | Gear button in the header stays | Third route to Settings on expanded (gear, aside button, sidebar footer); fine |
| M6 | Blob unchanged (xl, eye-follow) | – |

D1 stagger (spec 07 stats entrance): unchanged, DOM order A, B, F, C, D, E. With the areas grid A and B share the first row, so it still reads top first.

### 5.4 Crew (Q1)

#### 5.4.1 Layout

**When the content frame is ≥ 42rem (A7) and the aside has content:** header full width; below it a grid `var(--aside-w) minmax(0, 1fr)`, gap `--section-gap`, `align-items: start`.
- **Aside (leading):** intro card (while shown) + CREW THIS WEEK totals, number tiles `2 × 2` (`medium:grid-cols-2` in `CrewTotals`). Sticky when it fits.
- **Main:** member rows (`card-grid`: 1 column below ~1300 px window width, 2 above), alone card, TAKING A BREAK group, private line.
- The status line stays after the layout (it is outside the fragment today; R0.4), full width.
- **Narrow medium (frame < 42rem, windows ~768–840):** wrappers stay `contents`: the phone order in the 600 px frame (totals, then rows in 2 columns).
- **Names-only view and "no totals" states** (alone, stale week, you are the only sharer): the aside is empty, the grid does not apply, the list uses the full frame.

```
expanded 1440
┌sidebar┬──────────────────────────────────────────────────────────────┐
│       │ WEEK 51 · 14–20 DEC                                          │
│       │ CREW                                                         │
│       │ ┌ aside 320 ─────────┐   ┌ (blob) Bea  [PR] ◔ 3/3 ┐ ┌ Chris ◔ ┐│
│       │ │ CREW THIS WEEK     │   └────────────────────────┘ └─────────┘│
│       │ │ 14        312      │   ┌ Dana            –      ┐ ┌ You ◔2/3┐│
│       │ │ WORKOUTS  SETS     │   └────────────────────────┘ └─────────┘│
│       │ │ 48 240    3:05     │   [ SHOW 2 TAKING A BREAK ]  (≤ 400)   │
│       │ │ KG LIFTED CARDIO H │   Also in the crew: ●● Eli, Fay        │
│       │ └────────────────────┘                                        │
└───────┴──────────────────────────────────────────────────────────────┘
 Play pairs: Bea–Chris and Dana–You (same row, lean), Bea–Dana and Chris–You (same column, glance).
 Never Chris–Dana (row end → next row start).
```

| # | Change | How (R0) |
|---|---|---|
| C1 | Wrappers `crew-layout` (around the sharing fragment), `crew-aside` (intro + totals), `crew-main` (rows … private line). All `display: contents` on compact and on narrow medium | Plain divs (R0.2). `medium:[container-type:inline-size]` on the Crew `panel-frame`. In `index.css`: `@container (min-width: 42rem) { .crew-layout:has(> .crew-aside > *) { display: grid; … } .crew-layout:has(> .crew-aside > *) > .crew-aside, … > .crew-main { display: flex; flex-direction: column; gap: var(--stack-gap) } }`, comment "42rem = aside 320 + gap 32 + one 320 row; keep in sync with --aside-w / --section-gap" |
| C2 | Totals tiles `medium:grid-cols-2` | variant |
| C3 | SHOW n TAKING A BREAK: `medium:w-auto`, max `--action-max` | variants |
| C4 | Break list and names-only block (card + list) `medium:max-w-[var(--measure)]`; their rows get `row-hover` (§7) (A8) | variants, hover gate |
| C5 | Aside sticky when it fits (`useStickyFit` on `crew-aside`; the sticky rule sits inside the same container query, so a `contents` wrapper never gets it) | – |
| C6 | Flip CW2 / CW5, CW1 reveal, CW6 + BL8: unchanged code. Targets are the `li` rows and the `alone` / `break` / `private` blocks, all inside `crew-main`; the wrappers carry no `data-flip-id`. In two columns a reorder moves rows diagonally (Flip handles 2D). Dismissing the intro (CW5) moves the totals up inside the aside without a Flip, exactly as on the phone |
| C7 | Crew play neighbours from real positions (§5.4.2) | `crewPlay.ts` (lazy chunk) |

#### 5.4.2 Crew play in grids (A5)

Spec 16 §6.3 stays binding: pairs are two **running** blobs that are **neighbours in the same list**; one scene at a time; the privacy guard (no data in scope, uniform for everyone, `Math.random()`) is unchanged. What changes is how "neighbour" is found:

| Rule | Detail |
|---|---|
| N1 Input | `pickPair` receives, per registered blob in DOM order: `list`, `running`, centre `x`, `y`, and `size` (rendered width). The scheduler already has `measure`; it adds the width. Measured once per tick (every 8–20 s), ≤ ~30 rect reads. Positions are already visible on screen, so nothing new leaks (spec 16 §10.2) |
| N2 Row neighbour | Same list, centres within `size / 2` vertically; the **nearest** blob of that list to the left and to the right (among **all** registered blobs of the list, running or not) |
| N3 Column neighbour | Same list, centres within `size / 2` horizontally; the nearest above and below (same "all registered blobs" rule) |
| N4 Partner | A neighbour qualifies only if it is running. A paused or over-cap blob in between blocks the pair, exactly as today's `i ± 1` rule does |
| N5 Pick | Uniform among blobs with ≥ 1 qualifying partner, then uniform among its partners. **Random calls:** one for the blob; one more only when it has ≥ 2 partners, mapped so that with 2 partners `random() < 0.5` picks the one earlier in DOM order. On a one-column list or a single line this consumes `random()` exactly like 1.5.0 and returns the same pair (R0.6) |
| N6 Axis | `axisOf` (exists) on the two centres: column neighbours → `vertical` (glanceDown / glanceUp + body shift, as spec 16); row neighbours → `horizontal` (lean + step, as the "Also in the crew" line). `a` = upper or left blob (exists) |
| N7 Never | Diagonal pairs; pairs across lists; pairs between a row blob and the private line, even when they happen to align |
| N8 Hop BL8 | Unchanged: every running crew blob, DOM order (= reading order in the grid), `rowDelays` |
| N9 Cap | `maxRunning` 16 unchanged (spec 16 §7). At 1920 × 1080 with a large crew, more than 16 row blobs can be on screen; the extras hold a still pose (spec 16 §13), and they cannot be partners (N4). Accepted |

Tests (`crewPlay.test.ts`): (a) a single column, a single line and the existing fixtures give the same pairs as the 1.5.0 rule for the same seeded `random`; (b) a 2 × 3 grid never yields a diagonal pair and yields both row and column pairs; (c) a paused blob between two running blobs blocks the pair.

### 5.5 Sheets (Q3)

| # | Change |
|---|---|
| S1 | `--sheet-side-w`: 480 on medium, **35rem (560) on expanded**; still `min(…, 100vw − 2 × --sheet-inset)` |
| S2 | **Group boxes** (`GroupGrid`, spec 13): `auto-fill minmax(9rem, 1fr)` gives 3 columns at 560. The `spanFull` "lonely last box" rule applies only while the grid has 2 columns. The existing `col-span-full` class stays as it is (compact unchanged, R0.1); a container rule on the `ul` (containment from medium only) **removes** the span (`grid-column: auto`) once the container is at least as wide as 3 boxes need (3 × 9rem + 2 gaps, written as a rem literal with the comment "keep in sync with minmax(9rem) and the grid gap"). A `data-span-full` attribute marks those boxes for the rule (R0.7). CARDIO (`wide`) always spans. Spec 13 §6.1.4 amended: "2 columns at 480, 3 at 560" |
| S3 | Exercise chart: `width: 100%` + `viewBox`; gets the wider sheet for free |
| S4 | Calendar: cells ≈ 74 px at 560, height 48 unchanged |
| S5 | Pressable rows inside sheets get `row-hover` (§7) |
| S6 | Blobs in sheets: Settings xl, member l, invites xs, unchanged. Eye-follow aims correctly after the slide-in (§5.12 G2) |
| S7 | Sheet markup unchanged; bottom sheet on compact unchanged |

### 5.6 `/workout` focus screen (Q5)

On medium+ only, on the existing `<main>` (today `min-h-dvh`): height `min(100dvh, var(--focus-max-h))` instead of the min-height, vertical margins `max(0px, (100dvh − var(--focus-max-h)) / 2)`. Centred when the window is taller than 896 px, exactly as today when shorter. No frame, no surface. Content, keys (← / →, Enter / Space on the hold button, Esc) and side sheets unchanged. No blob (spec 16 Q11). No docked list, no global log key.

### 5.7 `/workout/summary` (spec 14 + 16 compatible, A9)

| Part | Rule |
|---|---|
| Column | 480, centred, top-aligned, `min-h-svh` (unchanged) |
| Action bar | Spec 14's `.action-bar` stays `sticky; bottom: 0` with its border and opaque background. **On medium+:** `margin-top: 0` instead of `auto` (a medium/expanded override in `index.css` next to the utility). Short summary: the bar follows the content. Long summary: it sticks to the window bottom as on the phone. Content and order of the bar are spec 14's and do not change |
| Blob | `l` 56 in the header top right (spec 16 §4.4), unchanged; eye-follow; cheer BL7 with the headline |
| Hover / focus | §7 |

### 5.8 Wrapped player (Q4)

New CSS variant `story-stage` = `(min-width: 768px) and (min-height: 760px)`. Below 760 px height, wide tiers keep the full-height column with W-2 and W-4.

```
story-stage, e.g. 1920 × 1080
┌────────────────────────────────────────────────────────────────────┐
│                                                               [✕]  │  ✕ fixed at the window corner
│                       ┌──────────────────────────┐                 │
│                       │ ▬▬▬ ▬▬▬ ▬▬▬ ─── ─── ───  │                 │
│                       │ MOVA · 2026      [DEMO]  │                 │
│          ( ‹ )        │        87                │        ( › )    │  side buttons 48, centred on the card
│                       │     WORKOUTS             │                 │
│                       │  You showed up.          │                 │  card 9:16, --bg, 1 px --line, radius-xl
│                       └──────────────────────────┘                 │
│                           3 / 9     [⇪ SHARE]                      │
│                     ← → TO MOVE · ESC TO CLOSE                     │  fine pointer only, aria-hidden
└────────────────────────────────────────────────────────────────────┘
```

| # | Rule |
|---|---|
| W-1 Card size | `Ha = 100svh − 2 × --page-top − 64` (bottom row 48 + gap 16). `Hc = min(Ha, --column-max × 16/9)`. `Wc = clamp(--story-min-w, Hc × 9/16, --column-max)`; if `Wc × 16/9 < Hc`, `Hc = Wc × 16/9`. Pure CSS (`calc` / `clamp` / `min`) in the `story-stage` block. Between 760 px and about 830 px of window height the card stays 375 px wide and is as tall as fits (ratio at least 0.56, e.g. 375 × 600 at 760); it is exactly 9:16 from about 830 px up |
| W-2 Side buttons | The existing ‹ › move beside the card (grid `4rem card 4rem`, each button centred in its track so 8 px stay clear of the card; same technique as `short:`); `secondary` icon buttons 48 px with `--surface-2` fill; disabled at the ends. All wide tiers |
| W-3 Close | ✕ `story-stage:fixed` at `top: --page-top; right: --page-x`. Same element and label |
| W-4 Bottom row | "3 / 9" and SHARE centred under the card (wide tiers) |
| W-5 Frame | `--bg`, 1 px `--line`, `--radius-xl`, `overflow: clip`, no shadow |
| W-6 Tap zones | Unchanged (30 / 70), `cursor: pointer` on fine pointers. Clicks outside the card do nothing |
| W-7 Hint | `type-label-s` `--text-low`, `aria-hidden`, only `story-stage` **and** fine pointer |
| W-8 Type | `fit.ts` unchanged |
| W-9 Share image | Unchanged 1080 × 1920; the card previews it faithfully. No avatars in it (spec 16 D4) |
| W-10 Swipe | `useHorizontalSwipe` unchanged (iPad works) |
| W-11 Empty / loading / error | The centred column, no card |
| W-12 Inner padding | On `story-stage` the slide content and the progress / header row are inset 20 px (`px-5` / `mx-5`, the phone `--page-x`) from the card edge, so a 375 px card shows the phone content width of 335 px; the card size (W-1) is unchanged and compact is untouched |

### 5.9 Wrapped preview (`/wrapped/preview`)

| # | Rule |
|---|---|
| P-1 | With the ⚙ panel open on medium+, the player frame gets `right: var(--aside-w)` (a data attribute on the `fixed inset-0` frame), so the column or card centres left of the panel. Compact: unchanged bottom overlay |
| P-2 | On medium+ the keyboard stays on while the panel is open, except when focus is inside the panel (existing `ownsKey` / input guards). Compact unchanged |

### 5.10 Auth, welcome, gate and chunk-error screens (Q9)

- `AuthPage` `<main>`: `medium:justify-center`. The `flex-1` spacers (LoginPage, SignupAccountStep, SignupIdentityStep, SignupPage steps, WelcomeView) become one shared utility `thumb-spacer` whose base style equals `flex-1` and which is `medium:flex-none`. `GateScreens` already centre.
- Content taller than the window (sign-up step 1 with the xl live blob on a short laptop): `justify-content: safe center`, fallback `margin-block: auto` on the inner block; never cut at the top.
- Entrances (spec 05 A1, A6) unchanged. The Welcome / sign-up blobs keep eye-follow; G2 keeps their aim right after the centring and A6 (§5.12).

### 5.11 Start page `/`

No layout change. Text links get the §7 hover colour; the literal `400px` becomes `var(--action-max)`. Demo blobs stay static (spec 16 Q10).

### 5.12 Eye-follow and blob details on wide tiers (A6, A10)

Spec 16 §6.4 stays: living blobs ≥ 56 px, fine hover pointer, lazy `blobGaze` chunk, running blobs only, off with reduced motion or the switch. Desktop fixes:

| # | Rule | Where |
|---|---|---|
| G1 | Scope check, nothing new: eye-follow on Today (hero / xl), Me, Settings, member sheet, summary, Welcome, sign-up. Never on crew blobs, the sidebar blob or anything < 56 px | – |
| G2 | **Re-measure while the pointer moves.** `blobGaze.ts` keeps one shared passive `pointermove` listener while ≥ 1 driver is armed; it calls `remeasure()` on every armed driver at most once per `duration.slow` (400 ms). Covers moves the library cannot see: side-sheet slide-in, area change, Welcome A6, auth centring, cards appearing above a blob, sticky switches. Removed when the last driver stops. Lives in the lazy gaze chunk, so phones never run it | `src/features/blob/blobGaze.ts` |
| G3 | **Re-arm on size change.** `useGazeFollow` adds `size` to both effects' dependencies, so a tier change (Today hero ↔ xl) drops the old driver and arms the new svg | `useGazeFollow.ts` |
| G4 | **Still blobs do not lift on hover** (review 16 N4): `.blob-still .mo-root.mo-root:hover { transform: none; }` next to the existing `.blob-still` block. Only reachable with a fine pointer | `index.css` |
| G5 | Pause rules on desktop: Me's blob pauses under the Settings sheet (exists); the sidebar blob pauses under any sheet (A4); a blob in a non-committed area pauses (static pager: only the committed panel's blobs run) | `LivingBlob` |
| G6 | Library hover lift on running blobs (`translateY(-1.5px) scale(1.04)`) stays (spec 16 §8) | – |

---

## 6. Components that change

| Component / file | Change | Gate |
|---|---|---|
| `SideNav.tsx` | Footer button with `LivingBlob s` (+ name, @username in the sidebar) | nav hidden on compact |
| `LivingBlob.tsx` | New prop `pauseUnderSheet` | default off |
| `TodayPanel.tsx` | `useStickyFit`; blob size by tier; header cell `expanded:w-24` | medium+ / expanded |
| `CrewPanel.tsx`, `CrewTotals.tsx` | Wrappers, container query, 2 × 2 tiles, sticky aside | container ≥ 42rem / medium+ |
| `CrewBreakGroup.tsx`, `CrewNamesOnly.tsx` | Button `w-auto` ≤ `--action-max`; list ≤ `--measure`; row hover | medium+, hover gate |
| `crewPlay.ts` (+ test) | Geometric neighbours (§5.4.2) | compact-neutral (R0.6) |
| `MePanel.tsx` | Wrappers, sticky aside | expanded |
| `StatsDashboard.tsx` | `data-stat-area`, container, areas grid | container ≥ 36rem |
| `ExerciseList.tsx` | Rows ≤ `--measure`; button `w-auto`; row hover | medium+ |
| `GroupGrid.tsx` | `spanFull` only at 2 columns | container |
| `tokens.css` | New tokens, `--sheet-side-w` 560 at expanded | §9 |
| `index.css` | `story-stage`, `row-hover`, `thumb-spacer`, Crew / stats / group container rules, summary bar override, G4 | §9 |
| `useStickyFit.ts` | New | medium+ |
| `useGazeFollow.ts`, `blobGaze.ts` | G2, G3 | fine pointer (lazy chunk) |
| `FocusScreen.tsx` | Height cap, centring | medium+ |
| `WrappedPlayer.tsx`, `WrappedPreviewPage.tsx` | Story card, side buttons, ✕, bottom row, hint; preview offset and keys | medium+ / `story-stage` |
| `AuthPage.tsx` + pages with the spacer | Centring, `thumb-spacer` | medium+ |
| `LandingPage.tsx` | `--action-max`, link hover | hover gate |
| Rows listed in §3.2 | `row-hover` | hover gate |

---

## 7. Mouse, trackpad, keyboard and focus

| Topic | Rule |
|---|---|
| **Row hover** (`row-hover`) | For the pressable rows in §3.2. Inside `@media (hover: hover) and (pointer: fine)` **only**: `position: relative; isolation: isolate;` and a `::before` (`content: ''`, `inset-block: 0`, `inset-inline: calc(-1 * var(--row-hover-bleed))`, `border-radius: var(--radius-m)`, `z-index: -1`, background transparent → `--row-hover-bg` on `:hover`, `transition: background-color var(--dur-fast) ease`). `--row-hover-bg` = `--surface-1` on `--bg`, `--surface-2` inside `.card` and `.sheet-body`. Colour only, no transform, so it never interferes with Flip or blob hops. The pseudo-element does not exist on phones |
| Text links (landing, auth) | Fine pointer: `--text-mid` → `--text-hi` |
| Calendar day cells | Fine pointer: past and today cells `--surface-2` on hover |
| Cursor | Existing rule; add the Wrapped tap zones. Disabled stays `default` |
| Focus | Global `:focus-visible` ring unchanged. The hover `::before` sits behind content. Sidebar footer and Wrapped side buttons keep ≥ 3 px clear space |
| Tab order | DOM = visual. Wide Crew: nav (3 links, footer) → header → aside (intro, totals) → rows → break → … Wide Me: nav → header (blob, gear) → stats → exercises → setup → settings. Blob buttons (Today, Me) are in the Tab order as on the phone (spec 16 §9.1) |
| Keys (unchanged) | ← / → switch areas (not in inputs, not with a sheet open); Esc closes sheets and Wrapped; Wrapped ← → Space PageUp PageDown Home End; focus screen ← / → and Enter / Space; blob buttons Enter / Space = tap. **No new global shortcuts** |
| Mouse drag | Still off for paging. Chart scrub with the mouse exists |
| Text selection | Allowed in panels on wide tiers |
| Touch on wide tiers | iPad / touch laptops: hover and gaze follow the primary pointer; everything works by tap |
| Screen readers | One `Main` nav, one `<main>`; wrappers add no landmark; the hint is `aria-hidden`; the sidebar blob is inside a labelled button (its svg is `aria-hidden`) |

### 7.1 Gestures and button alternatives

**No new gesture.** Spec 03 §5.6, spec 09 §7 and spec 16 §9.1 hold. The Wrapped side buttons are the existing ‹ › in a new place; the sidebar footer is a button.

---

## 8. Animations

**No new motion tokens, no new movement.** Every change is a layout rule (instant), a colour transition, or a measurement fix.

| # | Animation | Trigger | Properties | Duration | Ease | Reduced motion |
|---|---|---|---|---|---|---|
| D1 | Row hover | Pointer enters / leaves a pressable row (fine pointer) | `::before` `background-color` | `fast` 160 ms | `ease` | Same (colour only) |
| D2 | Sidebar footer hover / press | Pointer / `:active` | `background-color`, `color`; press `opacity` 1 → 0.7 | `fast` | `ease` | Same |
| D3 | Wrapped side buttons | Hover / press | Existing `pressable` scale 0.97 + background | `press` / `fast` | `snappy` / `ease` | No scale, colour stays |
| D4 | Text-link hover | Pointer | `color` | `fast` | `ease` | Same |
| D5 | Sticky aside on / off | Height or window change | – | instant | – | instant |
| D6 | Wrapped card ↔ column (height crosses 760) | Resize | – | instant | – | instant |
| D7 | Tier change, incl. Today blob 64 ↔ 96 | Resize, rotation | – | instant (spec 03 R9); the blob is not tweened between sizes | – | instant |
| D8 | Crew play scenes in grids | spec 16 BL10 | Unchanged builders; only the pair and axis are chosen differently (§5.4.2) | spec 16 | spec 16 | Off (spec 16) |
| D9 | Eye-follow | spec 16 BL11 | Unchanged; better aim (G2) | library | library | Off |

Unchanged and valid on wide tiers: spec 03 R1–R8, spec 09 W1–W12, spec 10 F20/F21 (§5.2 T4), spec 08 CW1–CW6, spec 16 BL1–BL12. Hover is seen tens of times per session, so it changes colour only (Emil frequency rule).

---

## 9. Tokens and CSS (exact values)

`src/styles/tokens.css`:

```css
:root {
  /* … existing … */
  --action-max: 25rem;        /* max button width outside sheets/asides on medium+ (400px), spec 15 §4.2 */
  --focus-max-h: 56rem;       /* focus screen height cap on medium+ (896px) */
  --story-min-w: 375px;       /* narrowest Wrapped card = the phone width every slide fits */
  --row-hover-bleed: 8px;     /* how far a row's hover fill reaches past its text; only read inside the hover gate */
  --row-hover-bg: var(--surface-1); /* --surface-2 inside .card and .sheet-body; only read inside the hover gate */
}

/* expanded */
@media (min-width: 1280px) and (min-height: 500px) {
  :root {
    /* … existing … */
    --sheet-side-w: 35rem;    /* 560px side sheet on desktops (spec 15 Q3) */
  }
}
```

`src/styles/index.css`:

```css
/* Wrapped story card: wide and tall enough for a 9:16 card of at least phone width (spec 15 §5.8). */
@custom-variant story-stage (@media (min-width: 768px) and (min-height: 760px));
```

Plus, each with a one-line "why" comment: `row-hover` utility (§7), `thumb-spacer` utility (§5.10), Crew container rule (§5.4 C1), stats areas container rule (§5.3 M1), group-box span container rule (§5.5 S2), summary bar `margin-top: 0` on medium+ (§5.7), `.blob-still … :hover` (G4).

- `:root` defaults compact reads keep their values (R0.5). No new colours, eases or durations.
- `src/lib/layout.ts`: no new tier; `story-stage` is CSS-only.

---

## 10. Data model & RLS

No changes. No new tables, columns, RPCs or requests. The sidebar footer reads the loaded `profile` and calls no data hook. **`useRecentWorkouts`:** Today and Me keep sharing one first-page request per change (module-level `inFlight` with a `generation` bumped once per save / upload / delete, review 16 M1/S2). Nothing in this spec mounts another `useRecentWorkouts` or `useOwnMood`; if a later wide-tier component needs the list, it must use the same hook so the sharing holds. No user data is newly shown to anyone. Crew play reads only on-screen positions (already visible), never crew data (spec 16 §6.3 guard unchanged).

---

## 11. Edge cases

| Case | Behaviour |
|---|---|
| Window resized expanded → compact with Crew / Me open | Wrappers turn into `display: contents`; phone layout; no remount, no animation, scroll kept |
| Today blob at a tier change | Size switches instantly (64 ↔ 96); the gaze re-arms (G3); a running hop finishes on the inner span |
| Today header shorter than 96 px at expanded (font metrics) | The absolutely positioned blob may overhang the text box by a few px; the header height never changes; nothing below moves |
| Aside grows past the window while stuck (upload card, Wrapped card, goal note) | `data-sticky-fits` removed; the aside becomes in-flow at once |
| Crew between 768 and ~840 px | Frame < 42rem: phone order in the frame, rows in 2 columns, break / names-only ≤ `--measure` |
| Crew: you stop sharing while Crew is open | Totals gone → aside empty → `:has()` drops the grid; names-only view, full frame |
| Crew: intro dismissed (CW5) | Totals move up inside the aside; rows unaffected |
| Crew play: odd number of rows in 2 columns | The last row blob has a column neighbour above only; fine |
| Crew play: a CW2 Flip runs during a tick | Rows are transformed; misaligned centres give fewer pairs for that tick (the scene is skipped or uses an aligned pair); never a diagonal one |
| Crew play: scroll inside the window during a scene | Spec 16: input cancels the scene and glides back (S1) |
| More than 16 crew blobs on a big screen | Spec 16 cap: the extra blobs hold a still pose and are not partners (N9) |
| Sidebar blob with a sheet open | Paused; resumes when the sheet closes |
| Sidebar blob on a phone | Inside `display: none`: never intersecting, never running, never focusable |
| Settings sheet opened from the sidebar | Settings' xl blob arms during the slide; G2 corrects its aim on the next pointer move after the slide |
| Mouse still after a sheet opens | No re-measure (G2 needs pointer movement); the eyes keep the last good aim; the first movement corrects it |
| Me: no workouts yet | Stats shows its sentence; aside unaffected |
| Me: optional cards missing | Their cells stay empty; nothing stretches |
| Stats between 560 and 576 px (expanded ~1280 with the aside) | One column; two from ~1300 px |
| Side sheet 560 on a 1280 window | 708 px of page stay visible |
| Group boxes, odd count in 560 | 3 columns; no span; CARDIO spans |
| Summary shorter than the window on a desktop | Action bar right after the content (A9); empty space below the column |
| Summary longer than the window | Bar sticky at the window bottom (spec 14) |
| Wrapped height drops below 760 mid-slide | Column layout at once; the running entrance continues |
| Wrapped on 1280 × 720 | Column layout with side buttons |
| Wrapped on iPad portrait | `story-stage` card 480 × 853; swipe and tap work |
| Preview panel open at 768 | Player area 448 px wide |
| Focus screen on a window < 896 px tall | Fills the window as today |
| Auth page taller than the window | Starts at the top and scrolls (`safe center`) |
| Browser zoom 200–400 % | Compact tier, phone layout, no horizontal scroll |
| Touch laptop / iPad with trackpad | Primary pointer decides hover and gaze; both are decoration |
| ≥ 1600 px windows | Frame 1120, centred (Q8); sidebar 256 |
| `prefers-contrast: more` | Wrapped hairline uses `--line` (already stronger) |

---

## 12. Compact stays pixel-identical

### 12.1 Code review checks

1. `git diff v1.5.0 -- src` contains **no changed unprefixed utility class** on an existing element, except: wrapper divs with `contents …`; `thumb-spacer` (base style = old `flex-1`); class strings that only gained `medium:` / `expanded:` / `story-stage:` / `hover:` parts.
2. Every new CSS block is inside a wide media query, a container query whose containment starts at medium, or the hover gate.
3. No JSX moved; no element changed tag, role or ARIA on compact. Only R0.7 additions (data attributes, the footer button in the hidden nav).
4. `useStickyFit` returns early on compact. The Today blob passes `hero` on compact and medium. `LivingBlob`'s new prop defaults off.
5. `crewPlay.test.ts` proves the same pairs and the same random consumption for one-column lists and the line (R0.6).
6. The `/dev/ui` running-blob counter on a phone viewport never counts the sidebar blob.
7. No new `data-flip-id`; no new tween on any Flip target (Today, Crew).

### 12.2 Phone screenshot comparison (Q7)

A dev-only Playwright script (`devDependencies` only, nothing shipped) in `scripts/compact-check/`:
- **Baseline** = tag `v1.5.0` in a temporary `git worktree`; **candidate** = the branch. Both built and served with `vite preview` on two ports; both servers killed by PID at the end; the worktree removed.
- Viewports: **375 × 667, 390 × 844, 430 × 932** portrait and **844 × 390** landscape, device scale 3, `isMobile: true`, `hasTouch: true` (so `hover: none` / `pointer: coarse` like an iPhone, no gaze chunk), **WebKit** and Chromium.
- Routes: `/`, `/login`, `/signup`, `/today`, `/crew`, `/me`, `/today/start`, `/today/calendar`, `/today/goal`, `/me/exercises`, `/me/exercise/<id>`, `/me/profile`, `/crew/member/<username>`, `/workout` and `/workout/summary` (draft fixture written to `localStorage` first), `/wrapped/preview`.
- Deterministic: `reducedMotion: 'reduce'` (blobs still: no idle loop, no moments, no play, spec 16 §8), clock frozen to the script start (`page.clock`), fonts awaited, 1 s settle. Signed-in routes use the permanent smoke-test account; email and password come from local environment variables only (never committed). Baseline and candidate are captured back to back per route.
- Pass: **0 differing pixels** for every route × viewport × browser. A failure writes both images and a diff image to the scratch folder and is reported.
- One extra check per route with `reducedMotion: 'no-preference'` that compares **DOM structure only** (serialised tree of the `<main>` and nav, minus `style` attributes) to catch behaviour-relevant markup changes that a still screenshot would miss.

### 12.3 Acceptance

- [ ] §12.1 checks pass.
- [ ] §12.2 shows no difference on any route, viewport and browser.
- [ ] iPhone smoke on staging (§15.2): everything looks and behaves as in 1.5.0.

---

## 13. Bundle impact

| Part | Estimate (gzip) | Budget |
|---|---|---|
| CSS (wide variants, row hover, story stage, container rules) | +1.0–1.5 kB entry CSS | ≤ +2 kB |
| `useStickyFit`, sidebar footer, wrappers, `pauseUnderSheet`, Today size switch | +0.4–0.6 kB entry JS | ≤ +1 kB |
| Crew play neighbours (`crewPlay.ts`, lazy chunk) | +0.2 kB in that chunk | ≤ +0.5 kB, entry unchanged |
| Gaze G2 / G3 (`blobGaze` lazy chunk; hook in entry) | +0.2 kB | ≤ +0.5 kB, never loaded on touch |
| Wrapped player / preview | +0.2 kB in the Wrapped chunk | ≤ +0.5 kB |
| Runtime dependencies | none | none |
| Playwright | 0 bytes shipped | – |

The coder reports before / after sizes from `vite build` in the review.

---

## 14. Acceptance criteria

**Rule R0**
1. [ ] §12.3 passes (compact pixel- and behaviour-identical to v1.5.0).

**Global**
2. [ ] No horizontal scrolling at 768, 800, 1024, 1280, 1440, 1920, 2560 on any page.
3. [ ] On medium+, no button outside a sheet, aside or 480 column is wider than 400 px (ALL EXERCISES, SHOW n TAKING A BREAK).
4. [ ] Every pressable row in §3.2 shows a hover fill with a mouse, none with touch; the focus ring stays fully visible on hovered rows.
5. [ ] Visual order equals Tab order on Today, Crew and Me at medium and expanded.

**Shell (Q6)**
6. [ ] Sidebar: your blob + name + @username at the bottom; rail: the blob; click / Enter opens Settings over the current area; label "Settings. Signed in as …".
7. [ ] The sidebar blob breathes and blinks with the `idle` face only; it pauses while any sheet is open; it is still with "Animated blobs" off or reduced motion and does not lift on hover then; no eye-follow, no play, no tap reaction.

**Today**
8. [ ] Aside sticks while it fits; on 1280 × 720 with the upload card and the Wrapped card it scrolls and every card is reachable.
9. [ ] Blob 64 px on medium and 96 px on expanded, in the header's trailing corner; the header height is the text height at every tier (measure before / after).
10. [ ] F20 (save → new card) and F21 (delete) play correctly at 1440 with 2 card columns; the entering card and its new week header fade in without a Flip jump; BL7 cheer plays with G3.

**Crew (Q1)**
11. [ ] Frame ≥ 42rem: totals (2 × 2) in a 320 px aside on the left, sticky when it fits; rows on the right, 1 column below ~1300 px window width, 2 above. Frame < 42rem: phone order.
12. [ ] Names-only view and "no totals" states use the full frame; break list and names-only block ≤ 36rem.
13. [ ] CW1, CW2, CW5, CW6 + BL8 play correctly at expanded.
14. [ ] At 1440 with ≥ 4 rows in 2 columns, watched for 2 minutes: scenes happen only between same-row or same-column neighbours, never diagonally; column pairs glance, row pairs lean. Unit tests §5.4.2 (a)–(c) pass.

**Me (Q2)**
15. [ ] Stats cards in two columns when the stats area is ≥ 576 px, no stretched empty card; one column below.
16. [ ] Expanded: SETUP and SETTINGS in a 320 px column on the right; exercise rows ≤ 36rem.

**Sheets (Q3)**
17. [ ] Side sheet 480 at medium, 560 at expanded; chart and calendar fill it; group boxes 3 per row at 560 with no wrong span, 2 per row with the correct span at 480.

**Eye-follow (spec 16 Q12 on wide tiers)**
18. [ ] With a mouse at 1280, 1440 and 1920: the eyes of the Today, Me, Settings, member sheet, summary and Welcome blobs follow the pointer; pointer on the blob → it looks straight at you. After opening Settings or a member sheet and moving the mouse, the sheet blob aims correctly without scrolling (G2).
19. [ ] Resizing across 1280 with Today open: the blob switches 64 ↔ 96 and the eyes still follow (G3).
20. [ ] Pointer still → no rAF callbacks and no re-measure (Performance panel).

**Focus screen and summary**
21. [ ] On 1920 × 1080 the focus column is ≤ 896 px tall and centred; on 1280 × 720 it fills the window as before.
22. [ ] Summary on medium+: a short summary has the action bar right after its content; a long one keeps the bar sticky at the window bottom; the header blob cheers once.

**Wrapped (Q4)**
23. [ ] Windows ≥ 768 × 760: card 375–480 wide (exactly 9:16 from about 830 px window height; 760–830 px it is as tall as fits, ratio at least 0.56), hairline edge, ‹ › beside it, ✕ at the window corner, "3 / 9" and SHARE centred under it, hint only with a mouse.
24. [ ] Wide windows below 760 px height: column layout with ‹ › beside it; no slide scrolls.
25. [ ] Keys, tap zones, swipe (iPad) and SHARE as spec 09; the PNG is unchanged.
26. [ ] Preview: with ⚙ open nothing overlaps at 768, 1024, 1280; arrow keys work unless focus is in the panel.

**Auth (Q9)**
27. [ ] Login, signup steps, welcome and gate screens centred on medium+, never cut off at the top.

**Code**
28. [ ] No hex / rgb, px breakpoints, ms or cubic-bezier literals outside `tokens.css`, `index.css` variants and container rules, `layout.ts`, `motion.ts` (the 760 px `story-stage` query and the rem container thresholds carry "keep in sync" comments).
29. [ ] Bundle within §13; no new runtime dependency; `blobGaze` never requested on a touch viewport.
30. [ ] Comments: one line per wide rule saying why.

---

## 15. Test checklists

### 15.1 Desktop test (browser on a Mac or PC; staging)

Chrome **and** Safari (Mac) or Chrome **and** Firefox / Edge (PC). Resize the window or use the device toolbar.
**Sizes:** 1024 × 768 · 1280 × 720 · 1280 × 800 · 1440 × 900 · 1920 × 1080 · 2560 × 1440 (if you have one).

- [ ] Today, Crew, Me at every size: nothing overlaps, nothing is cut off, no sideways scrolling.
- [ ] Today: your blob is top right, bigger on a big screen; move the mouse – its eyes follow. Scroll down: the left column stays in place if it fits; on 1280 × 720 in December it scrolls with the page and the Wrapped card is reachable.
- [ ] Save a workout and come back to Today: the new card slides in, the others move smoothly, the blob hops once.
- [ ] Crew: summary on the left, friends on the right. Watch for two minutes without touching: neighbours look at each other – above/below glance, side by side lean – never two blobs diagonally apart.
- [ ] Crew: open a friend: the panel slides in from the right (560 px on ≥ 1280); move the mouse: the friend's blob looks at it.
- [ ] Sidebar bottom: your blob, name and @name; it breathes; click → Settings opens; while Settings is open the small blob is still.
- [ ] Me: stats in two even columns, no tall empty cards; SETUP on the right at ≥ 1280 (from ~1300 with two stat columns).
- [ ] Buttons never very wide (ALL EXERCISES, SHOW … TAKING A BREAK ≤ 400 px).
- [ ] Hover over cards, list rows, sidebar items, the sidebar blob: each lights up a little. Nothing moves except the blob's tiny lift.
- [ ] Settings → "Animated blobs" off: every blob stops, eyes stop following, no lift on hover. On again: all back without reload.
- [ ] Keyboard only: Tab through Today, Crew, Me (order follows what you see), ← / → switch areas, Enter opens, Esc closes; Enter on the Today blob makes it hop.
- [ ] START WORKOUT → two exercises → START: the workout screen sits in the middle, LOG not at the bottom edge of a big monitor. FINISH → summary: SAVE right below the content on a short summary.
- [ ] Picker: muscle-group boxes 3 per row on ≥ 1280, 2 per row on 1024.
- [ ] Exercise detail and calendar roomy in the wider panel; chart scrub with the mouse.
- [ ] Wrapped (`/wrapped/preview`): phone-shaped card, ‹ › beside it, ✕ top right, hint below. Click left / right, ← →, Home, End, Esc. SHARE downloads the PNG. Short window (< 760 px): tall column with ‹ › beside it. With ⚙ open at 1024: the panel never covers the story.
- [ ] Log out → `/`: start page as before. `/login`: heading and form centred; sign-up: the big blob's eyes follow the mouse.
- [ ] Mac trackpad swipe back with a panel open: closes without a double animation.
- [ ] Browser zoom 200 %: phone layout, no sideways scrolling.
- [ ] Reduced motion on: panels fade instead of sliding; blobs still; hover still lights up.
- [ ] Resize 1920 → 600 → 1920 with Crew, then with a panel open, then with Wrapped open: no flash, nothing lost, nothing animates during the resize.

### 15.2 iPhone regression (staging)

- [ ] Today, Crew, Me, a panel with swipe-down, a workout with hold-to-log and the summary, Wrapped preview: look and behave exactly like the live version (1.5.0), including the blobs (Today hop, Crew play, member sheet blob).
- [ ] Landscape: bottom bar and swipe as before.

---

## 16. Build order

Branch `feature/desktop` from `staging`. One small Conventional Commit per step, each testable on its own. Steps marked **R0** must keep the §12.2 comparison green before the next step.

| # | Step | Files | Commit |
|---|---|---|---|
| 0 | Phone comparison tool against v1.5.0 (green on the unchanged branch first); desktop screenshot pass of the current state (confirms §3.2) | `scripts/compact-check/*`, `package.json` (devDependencies) | `chore(test): phone screenshot comparison against v1.5.0` |
| 1 | Tokens, `story-stage`, `row-hover`, `thumb-spacer`, `--action-max` replaces the landing literal | `tokens.css`, `index.css`, `LandingPage.tsx` | `style(layout): desktop tokens, row hover and story stage variant` |
| 2 | Eye-follow fixes G2 + G3, still-blob hover G4 | `blobGaze.ts`, `useGazeFollow.ts`, `index.css` | `fix(blob): eyes keep their aim on desktop layouts` |
| 3 | Crew play geometric neighbours + tests (R0.6) | `crewPlay.ts`, `crewPlay.test.ts` | `fix(blob): crew play pairs neighbours by position` |
| 4 | `useStickyFit`; Today aside; Today blob size by tier | `useStickyFit.ts`, `TodayPanel.tsx` | `feat(today): sticky aside only when it fits, bigger blob on desktops` |
| 5 | Row hover on the listed rows; text-link hover; calendar cell hover | §3.2 row files, `AuthPage.tsx`, `LandingPage.tsx`, `CalendarGrid.tsx` | `style(ui): hover states for list rows on mouse devices` |
| 6 | Button widths; exercise, break and names-only lists ≤ measure | `ExerciseList.tsx`, `CrewBreakGroup.tsx`, `CrewNamesOnly.tsx` | `style(layout): no full-width buttons or rows on large screens` |
| 7 | Sidebar footer with the living blob; `LivingBlob` `pauseUnderSheet` | `SideNav.tsx`, `LivingBlob.tsx`, `index.css` | `feat(nav): signed-in blob at the bottom of the sidebar` |
| 8 | Crew layout (Q1) | `CrewPanel.tsx`, `CrewTotals.tsx`, `index.css` | `feat(crew): summary column and list on large screens` |
| 9 | Me stats areas + Me layout (Q2) | `StatsDashboard.tsx`, `MePanel.tsx`, `index.css` | `feat(me): two-column stats and setup column on large screens` |
| 10 | Side sheet 560 + group box span (Q3) | `tokens.css`, `GroupGrid.tsx`, `index.css` | `feat(sheets): wider side sheet on desktops` |
| 11 | Focus screen cap; summary action bar `margin-top: 0` on medium+ | `FocusScreen.tsx`, `index.css` | `feat(workout): centred focus screen and summary bar on large screens` |
| 12 | Auth centring (Q9) | `AuthPage.tsx`, pages with the spacer | `feat(auth): centred forms on large screens` |
| 13 | Wrapped story card, side buttons, ✕, bottom row, hint; preview offset and keys (Q4) | `WrappedPlayer.tsx`, `WrappedPreviewPage.tsx`, `index.css` | `feat(wrapped): story card with side controls on large screens` |
| 14 | §12 checks + comparison, §15.1 desktop checklist, bundle table | – | – |

Then: advisor review → `staging` → the user runs §15.1 (desktop) and §15.2 (iPhone) → release **1.6.0** (MINOR) per `CLAUDE.md` (`npm version 1.6.0 --no-git-tag-version` on `staging`, `chore(release): v1.6.0`, `--no-ff` merge, annotated tag `v1.6.0`).

Steps 2 and 3 come early on purpose: they fix desktop bugs that exist in 1.5.0 and are independent of the new layouts.

---

## 17. Coordination with specs 14 and 16 (both shipped)

| Spec | Owns | This spec |
|---|---|---|
| **14 – Summary action bar** (1.4.1) | Block order, bar content, sticky behaviour on every tier | Only the wide-frame rule A9 (`margin-top: 0` on medium+). The bar stays sticky, opaque, bordered |
| **16 – Living Blobatars** (1.5.0) | Phone placement; faces (BL12 moments, sleepy), taps, cheers, play scenes, eye-follow scope, §7 budget and cap, §8 pause rules, sidebar avatar behaviour (D3: living, `idle`) | Wide placement and sizes (§5.0), Today blob 96 at expanded, sidebar blob placement + `pauseUnderSheet`, play neighbours from positions (§5.4.2), gaze aim on desktop (§5.12). No rule of spec 16 is relaxed |

---

## 18. Doc updates

Done with this approval: `docs/decisions.md` (2026-12-22 lines).

After the release (main session):
- `docs/specs/03-responsive-desktop.md` header note: "§5.3 sidebar footer, §6.3 Crew / Me wide layouts and §8.1 side sheet width amended by spec 15."
- `docs/specs/13-exercise-browsing.md` §6.1.4 note: "3 box columns in the 560 px side sheet (spec 15 S2)."
- `docs/specs/09-wrapped.md` §6.1 note: "wide-tier story card, spec 15 §5.8."
- `docs/specs/16-blobatars.md` §6.3 note: "neighbours by position in grids, spec 15 §5.4.2"; §13 row "Desktop tiers" → "see spec 15 §5.0".
- `PLAN.md` §1 principle 1: "Desktop just has to work well." → "Desktop gets its own layouts (spec 03, spec 15); the phone stays the reference and does not change for desktop work."
- `LINKS.md`: no new pages or environments.
- `docs/NEXT.md`: topic 2 → done after release.

---

## 19. Summary of decisions

- All §0 answers as recommended; Q6 and Q7 yes; workflow approved; compact identical to v1.5.0.
- No new tier; extra-large = expanded, centred at 1120.
- Sheets stay modal; no new shortcuts, tooltips, right-click menus, gestures or motion; hover is colour only.
- Asides follow DOM order: leading on Today / Crew, trailing on Me; sticky only when they fit.
- Blobs: Today 96 at expanded, all other sizes unchanged; sidebar blob living `idle`, paused under sheets, no priority; play neighbours by real position; eye-follow re-measures on pointer movement.
- Summary: spec 14's bar stays sticky but is not pushed to the window bottom on wide tiers.

---

## 20. Sources

- Android Developers – Use window size classes: https://developer.android.com/develop/adaptive-apps/guides/use-window-size-classes
- Android Developers Blog – Jetpack WindowManager 1.5 is stable: https://android-developers.googleblog.com/2025/10/jetpack-windowmanager-15-is-stable.html
- Android Developers – Canonical layouts: https://developer.android.com/develop/adaptive-apps/guides/canonical-layouts
- Android Developers – Adaptive app quality, Tier 2: https://developer.android.com/docs/quality-guidelines/adaptive-app-quality/tier-2
- Apple HIG – Layout: https://developer.apple.com/design/human-interface-guidelines/layout
- Apple HIG – Sidebars: https://developer.apple.com/design/human-interface-guidelines/sidebars
- WWDC20 – Designing for iPad: https://developer.apple.com/videos/play/wwdc2020/10206
- Tubefilter – Instagram revamps desktop Stories UI: https://www.tubefilter.com/2021/01/29/instagram-revamps-user-interface-stories-desktops/
- Engadget – Spotify Wrapped 2023 in any browser: https://www.engadget.com/spotify-wrapped-returns-to-reveal-your-2023-streaming-stats-130006797.html
- Spotify Newsroom – 2025 Wrapped user experience: https://newsroom.spotify.com/2025-12-03/2025-wrapped-user-experience/
- TechCrunch – Spotify 2020 Wrapped with stories: https://techcrunch.com/2020/12/02/spotify-launches-2020-wrapped-with-new-features-including-quizzes-badges-and-yes-stories
- Hevy Help Center – Hevy features: https://help.hevyapp.com/hc/en-us/articles/33106320824727
- Hevy on the App Store: https://apps.apple.com/za/app/id1458862350
- Smashing Magazine – Hover and pointer media queries: https://www.smashingmagazine.com/2022/03/guide-hover-pointer-media-queries/
- Frontend Masters – Media queries: https://frontendmasters.com/blog/learn-media-queries/
- web.dev – prefers-reduced-motion: https://web.dev/articles/prefers-reduced-motion
- In repo: `node_modules/blobatar/src/gaze.ts` (measurement on scroll / resize / ResizeObserver, `remeasure()` seam)
