# Spec 15 – Desktop and large screens

> Status: **Draft v1 (advisor, 2026-12-22). Not approved.** Open questions for the user are in **§0** (9 questions, each with a recommendation). Everything else is proposed as decided and changes only with the answers.
> Author: advisor · Date: 2026-12-22 · Branch (after approval): `feature/desktop` from `staging` · Suggested release: **MINOR** (next minor after the 1.4.x line, e.g. 1.5.0)
> Sources: `CLAUDE.md` · PLAN.md §1, §4, §6, §7, §10 · `docs/NEXT.md` (topic 2) · `docs/decisions.md` (2026-12-16 tier, nav and sheet decisions) · specs 01 (tokens, glare rule), 02 (pager, sheets, document scroll), **03 (tiers, rail, sidebar, side sheets, content frame)**, 05 (auth layout), 06 (§4.1 Today, §4.4 focus screen, §4.6 summary), 07 (§4.1 goal block, §4.3 Me, §4.4 chart, §4.12 stats), 08 (§4.1 Crew), 09 (§6.1 player, §6.6 preview, §6.7 share PNG, §7 keys), 11 (landing tiers), 12 (LOG CARDIO in the aside), 13 (§6.1.4 group boxes, §6.3 SETUP) · code audit (§3): `src/styles/index.css`, `tokens.css`, `src/app/AppShell.tsx`, `SideNav.tsx`, `sheets.ts`, `src/components/Card.tsx`, `src/features/today/TodayPanel.tsx`, `crew/CrewPanel.tsx`, `CrewTotals.tsx`, `CrewRow.tsx`, `me/MePanel.tsx`, `stats/StatsDashboard.tsx`, `progress/ExerciseList.tsx`, `exercises/browse/GroupGrid.tsx`, `workouts/WorkoutPage.tsx`, `FocusScreen.tsx`, `SummaryPage.tsx`, `wrapped/WrappedPlayer.tsx`, `WrappedPreviewPage.tsx`, `fit.ts`, `auth/AuthPage.tsx`, `LoginPage.tsx`, `landing/LandingPage.tsx` · web research §2 (sources in §20).
> User request (2026-12-22, translated): "Take on the desktop version: adapt all pages as well as Wrapped responsively to large screen sizes. Mobile first stays and must not change."
> Parallel work, **not designed here**: spec 14 (summary: SAVE WORKOUT moves up) and spec 16 (Blobatars: one on Today, animated, reacting to taps). §17 says where this spec leaves room for both.

---

## 0. Open questions for the user

> Kurz: neun Entscheidungen, jeweils mit Empfehlung. Antworten genügen als "Q1 A, Q2 A, …". Die Sätze sind bewusst einfach, damit sie sich gut ins Deutsche übertragen lassen.

| # | Question (plain words) | A (recommended) | B | Why A |
|---|---|---|---|---|
| Q1 | **Crew on a computer:** how should the page look? | Crew summary ("CREW THIS WEEK") in a column on the left that stays in place while you scroll. Your friends in a grid on the right (1–2 columns). Same pattern as Today | Keep it as it is now: summary across the full width at the top, friends in 3 columns below | On a wide screen the summary numbers sit far apart today (up to 1120 px). Left summary + list on the right is how Today already works, so all areas feel like one app |
| Q2 | **Me on a computer:** how should the page look? | Stats and exercises in the main area. SETUP (goal, routines, body weight) and the SETTINGS button in a column on the right. Stats cards in two even columns, no stretched empty cards | Keep one long column as now (only fix the stretched cards and the very wide buttons) | Settings-type things stop competing with your stats, and the page gets much shorter on a big screen |
| Q3 | **Detail panels** (the panel that slides in from the right, e.g. an exercise, the calendar, a friend) on a computer: how wide? | 480 px on tablets (as now), **560 px on computers** (≥ 1280 px) | 480 px everywhere (as now) | Charts and the calendar get about 20 % more room, and the muscle-group boxes show 3 per row instead of 2. 560 px still leaves the page behind it visible |
| Q4 | **Wrapped on a computer:** how should the story look? | A centred story card in phone format (9:16, like the share image), big ‹ › buttons beside it, ✕ at the top right of the window, a small keyboard hint below ("← → to move · Esc to close") | Keep today's tall column without a frame | The card looks exactly like the image you share, and the buttons sit where a mouse expects them. Instagram's desktop stories also use arrows beside the story |
| Q5 | **Workout screen on a computer** (rare, but possible): how should it look? | The phone layout, centred, with a height limit, so the big LOG button is not glued to the bottom edge of a large monitor | The phone layout plus the exercise list always visible next to it | B would show two big white buttons at once (LOG and FINISH WORKOUT). MOVA's rule is one main button per screen. You log in the gym on the phone anyway |
| Q6 | **Your avatar at the bottom of the sidebar** (computer and tablet): show it? | Yes: your Blobatar and name at the bottom of the side navigation. Click opens Settings | No, keep the bottom of the sidebar empty | Desktop apps usually show "who is signed in" there; it gives one-click access to Settings from every area. The space was reserved for it in spec 03 |
| Q7 | **Automatic phone check:** may the coder add a test tool that compares phone screenshots before and after, pixel by pixel? | Yes. A tool that only runs on the computer (Playwright, a dev tool). It is **not** part of the app and does not make the app bigger | No. Only a manual check on the iPhone (compare the live version and staging side by side) | "Phones must not change" is the hard rule of this spec. A machine can prove it for many screens in a minute; the eye misses 1–2 px shifts |
| Q8 | **Very large screens** (from about 1600 px wide): what then? | Content stays at most 1120 px wide and centred | Content grows to about 1280–1440 px, with more columns | Today / Crew / Me don't have enough content for a third column. Longer lines and more columns would be harder to read. 1120 px is about what large web apps use |
| Q9 | **Login and sign-up pages on a computer:** where should the form sit? | Heading and form together, centred in the window | Keep it like the phone: heading at the top, form at the bottom edge | On a phone the form sits low for the thumb. On a 1080 px tall monitor it ends up about 700 px away from the heading |

### Answers (user)
- _open_

---

## 1. Goal, hard rule, scope

**Goal.** MOVA already has three layout tiers (spec 03): **compact** (phones, landscape phones, iPad mini portrait), **medium** (≥ 768 × 500: rail, tablets, small laptops) and **expanded** (≥ 1280 × 500: sidebar, desktops). Spec 03 built the shell and placeholder grids. Later features (06–13) each added one sentence about wide tiers, and some pages never got a wide design at all. This spec goes through **every page, sheet and full-screen route** at medium and expanded and gives each one a deliberate large-screen layout. Mouse, trackpad and keyboard use get proper hover, focus and key support.

### 1.1 Hard rule: compact does not change (R0)

> **On the compact tier (every phone, portrait and landscape, and iPad mini portrait) MOVA renders pixel-identical to v1.4.0 and behaves identically.** No base (unprefixed) class, style, DOM order, animation or behaviour that compact uses may change.

How the code keeps this true (checked in review, §12):

| Rule | Meaning |
|---|---|
| R0.1 CSS only behind a wide gate | Every new or changed style sits behind `medium:` / `expanded:` / the new `story-stage:` variant, a `@media` block with the same queries in `index.css` / `tokens.css`, a container query that compact can never reach (§4.4), or `@media (hover: hover) and (pointer: fine)`. iPhones report `hover: none`, so the last gate never matches on a phone |
| R0.2 New wrappers are invisible on compact | A new grouping element (Crew and Me columns) is `display: contents` on compact, so its children stay direct flex items of the same parent with the same gaps. It carries no role, landmark, ARIA, handler, ref used for measuring, or Flip id |
| R0.3 JS behaviour only off compact | New behaviour runs only when `useLayoutTier() !== 'compact'` (sticky fit, §4.5) or only on wide CSS (Wrapped stage). No component branches its markup on the tier (spec 03 §15 note stays) |
| R0.4 No DOM reordering | Elements keep their order. Layouts are made with CSS grid areas and `display: contents`, never by moving JSX |
| R0.5 No token value changes at compact | `tokens.css` `:root` defaults stay identical; new tokens only add names, and wide values live in the medium / expanded blocks |

### 1.2 Scope

| In this spec | Out of this spec |
|---|---|
| Wide layouts for Today, Crew, Me (shell panels) | Any change on compact (R0) |
| All sheets on wide tiers (width, inner grids) | A non-modal master-detail panel (spec 03 §8.6): stays out; sheets stay modal |
| `/workout` focus screen, `/workout/summary` frame rules | The summary's block order and the SAVE position (spec 14) |
| Wrapped player `/wrapped`, `/wrapped/preview` | New Wrapped content, slides or themes (Wrapped 2027 spec) |
| `/login`, `/signup` (all steps), welcome and gate screens, chunk-error screen | `/dev/ui` (excluded by the user) |
| Start page `/`: check only, it is already designed for all tiers (spec 11 §4.3–4.4) | Blobatar animation anywhere (spec 16) |
| Hover, focus, cursor and keyboard rules for mouse users | Global keyboard shortcuts / command palette, custom tooltips, right-click menus |
| Sidebar footer with your avatar (Q6) | Drag and drop, multi-window |
| Phone screenshot check (Q7) | PWA (dropped), native apps |

**Data model changes:** none. **RLS impact:** none (§10). **New routes:** none, so `LINKS.md` needs no new row.

---

## 2. Research: how good apps use large screens

| Source | What it says | What MOVA takes |
|---|---|---|
| Android / Material 3 window size classes | Width classes compact < 600, medium 600–839, expanded 840–1199, **large 1200–1599, extra-large ≥ 1600** (added in WindowManager 1.5 for desktops). "Window size classes are not determined by the size of the device screen" | MOVA's tiers already map well (768 / 1280 are web-specific). No new width tier: extra-large gets the same layout, centred (Q8) |
| Android canonical layouts | **List-detail** (two panes side by side on expanded), **supporting pane** ("primary display area … typically about two thirds", "for expanded width, give 70 % to the main content, 30 % to the supporting content"; compact: below the main content or in a sheet), **feed** (adaptive grid, `minSize` per column) | Today and Crew use a **supporting pane** (summary aside, 320 px ≈ 30 %); Me uses a supporting pane on the trailing side; lists use the **feed** pattern (`card-grid`); details stay in the modal side sheet (list-detail light) |
| Android adaptive app quality, Tier 2 | "Bottom sheets are not full width on large screens", "**Buttons are not full width on large screens**", "Text fields … don't stretch", "Actionable UI elements have **hover states**", keyboard Tab and arrow navigation, **Esc** "closes modals … exits … slideshows" | Max width for buttons (§4.2), hover on every pressable row (§7), Esc everywhere a modal or the story is open (already true) |
| Apple HIG – Layout | "Keep functionality the same as size classes change", "Consider taking advantage of larger spaces to switch from a tab bar to a sidebar", layout guides "restrict the width of text for optimal readability"; macOS: "**Avoid placing controls or critical information at the bottom of a window**" | No feature exists only on desktop; reading width stays `--measure`; the focus screen, summary and auth forms are not pinned to the window bottom on wide tiers (Q5, Q9) |
| Apple HIG – Sidebars / WWDC20 "Designing for iPad" | Sidebars for regular width, tab bars for compact; "As long as your text is readable, … show more on screen" | Rail / sidebar (spec 03) stay; the sidebar's empty footer gets the signed-in user (Q6) |
| Instagram on the web | Desktop stories use on-screen **forward / back arrows and the keyboard**; clicking outside the arrows exits | Wrapped on wide tiers: ‹ › beside the story card, keys unchanged, ✕ at the window corner (Q4) |
| Spotify Wrapped | Story format since 2019; web access changed year to year (2023: any browser via spotify.com/wrapped; 2025: mobile app only) | Wrapped is a phone-first story; the desktop job is a faithful 9:16 presentation, not a new desktop format |
| Hevy | The web app is "intended for creating and planning routines, reviewing exercise progress and viewing friends' workouts"; a user says they build routines on the computer because it is faster | Desktop matters most for **looking back** (Me, Crew, charts, calendar) and **planning** (routines). Logging stays a phone job (Q5) |
| Smashing Magazine / MDN media queries | Gate hover styles behind `(hover: hover)`; `(hover: hover) and (pointer: fine)` is the common desktop gate; respect `prefers-reduced-motion` | Already MOVA's `hover` variant; all new hover rules use it (R0.1) |

Strava's and Apple Fitness's web or iPad layouts could not be verified from a primary source in this research. They are not used as evidence.

---

## 3. Audit: what happens today

> **Method and limit.** I could **not** run the app or take headless screenshots (my tools here have no shell). The audit below comes from the code, with widths calculated from the tokens. Formula for the content width: `min(--content-max, window − nav − 2 × --page-x − scrollbar)`, where nav is 88 (medium) or 256 (expanded), `--page-x` is 32 / 48, and a classic scrollbar (Windows, macOS with "always show") is ~15 px. **The coder runs a screenshot pass at 1024, 1280, 1440 and 1920 px before step 2 of the build order (§16) and attaches the images to the branch's first review.** Every P1 below must be confirmed or removed there.

### 3.1 Content widths per window (computed)

| Window | Tier | Content width | Today / Crew right column (aside 320 + gap 32) | `card-grid` columns in the content width |
|---|---|---|---|---|
| 1024 | medium | 720 (capped) | 368 | 2 |
| 1280 | expanded | 913–928 | 561–576 (1 column of cards with a classic scrollbar, 2 without) | 3 |
| 1440 | expanded | 1073–1088 | 721–736 | 3 |
| 1920 | expanded | 1120 (capped) | 768 | 3 (4 would need 1168) |
| 2560 | expanded | 1120 (capped) | 768 | 3 |

### 3.2 Problem list per page

Severity: **P1** looks wrong or is hard to use · **P2** works, but wastes the screen or misses desktop polish · **OK** no change needed.

| Page / part | What happens today (wide tiers) | Severity |
|---|---|---|
| **Shell: sidebar** | Wordmark + 3 big links at the top; the rest of the 100svh-tall sidebar is empty. Spec 03 §5.3 reserved the bottom for the signed-in user; never built | P2 |
| **Shell: rail / area switch / scrollbars** | Works as specified in spec 03 | OK |
| **Today** | Spec 03 two-column layout with sticky aside (goal card, upload card, START WORKOUT, LOG CARDIO, Wrapped card). **The aside is `sticky` even when it is taller than the window.** A sticky box taller than the viewport cuts off its bottom until the end of the right column pushes it up. In December/January on a 1280 × 720 laptop: goal card ≈ 170 + upload card ≈ 180 + buttons ≈ 112 + Wrapped card ≈ 150 + gaps ≈ 650 px + 48 px top offset: the Wrapped card can be unreachable while you scroll | P1 |
| Today recent cards | 1 column at 1280 with classic scrollbars, 2 from ~1300 (spec 03 amendment) | OK |
| **Crew** | Totals card spans the full frame (up to 1120 px) with 3–4 number tiles in a `grid-cols-3/4`: the numbers are 280–370 px apart and read as unrelated. Member rows in 3 columns. **"SHOW n TAKING A BREAK" is a `w-full` secondary button up to 1120 px wide** (a slab; Tier 2 "buttons are not full width") | P1 (slab), P2 (totals) |
| Crew member rows | Fine at 360 px per column | OK |
| **Me** | One column up to 1120 px: header, STATS, EXERCISES, SETUP (`max-w-xl`), SETTINGS | – |
| Me stats | `card-grid` → **3 columns** at expanded with 5–6 cards of very different heights (consistency with chart, last-4-weeks tiles, cardio, muscle groups, records, body weight). Rows stretch to the tallest card, so short cards (body weight, last 4 weeks) become tall empty boxes | P1 |
| Me exercises | 5 rows up to 1120 px wide: the name sits at the left edge and the date at the far right (eye travel ~1000 px). **ALL EXERCISES is a `w-full` secondary button up to 1120 px wide** | P1 (slab), P2 (rows) |
| Me SETUP / SETTINGS | `max-w-xl` list and `medium:w-auto` button: fine | OK |
| **Sheets (side sheet)** | Modal side sheet 480 px on every wide tier. Content is designed at phone width and works. Chart (exercise detail) and calendar are small on a 1920 screen. Picker boxes: 2 per row | P2 |
| Rows inside sheets and panels | Many pressable rows have **no hover state** (only `pressable` scale on press): ExerciseList, stats records, ExercisePicker rows, ExercisesSheet, RoutinesSheet, OverviewSheet, WorkoutDetail exercise links, ExerciseHistory, WeekDetail, BodyWeight log rows, CrewBreakGroup, CrewNamesOnly, Switch rows. Cards, buttons, group boxes and the SETUP rows do have hover | P2 (Tier 2 Hover_States) |
| **`/workout` focus screen** | 480 px column, `min-h-dvh`, flex column: the top bar is at the window top and the hold button + strip at the window bottom. On a 1080 px tall window the exercise area in between is ~800 px tall, mostly empty; the LOG button sits at the bottom edge (HIG macOS: avoid critical controls at the bottom). Overview / add sheets are side sheets; ← / → work | P1 |
| **`/workout/summary`** | 480 px column, `min-h-dvh`; the action block uses `mt-auto`, so on a tall window SAVE WORKOUT sits at the window bottom with a gap above it. Spec 14 moves SAVE up; see §5.6 and §17 | P2 (owned by spec 14) |
| **Wrapped player** | `fixed inset-0`, a 480 px column of full window height. At 1920 × 1080 the stage is ~480 × 950 (taller than 9:16), so it no longer matches the 1080 × 1920 share image. No visible stage edge; the invisible tap zones cover only the column. ‹ › sit in the bottom row at the window bottom; ✕ in the column header. Hero type: `type-display-hero` is 192 px at expanded (spec 03 token) inside a 480 px column: fits for ≤ 3 glyphs | P2 |
| **Wrapped preview** | The ⚙ controls panel is `fixed` at the right, 320 px wide on medium+. The player column stays centred in the full window, so **between 768 and ~1120 px window width the panel covers part of the player**. While the panel is open, keyboard navigation is off (`keyboard={!panel}`) | P1 (maintainer tool) |
| **`/login`, `/signup`, welcome, gate screens** | 480 px column. The heading sits at the top and the form is pushed to the bottom by a `flex-1` spacer (thumb zone, spec 05). On a 1080 px window the form ends up ~700 px below the heading | P1 |
| **Start page `/`** | Designed for medium and expanded in spec 11 (2-column cards, sticky poster). Text links have no hover colour | OK (+ P2 hover) |
| Chunk-error / not-configured screens | Same frame as auth | P2 (follows auth) |

---

## 4. Global rules for wide tiers

### 4.1 Layout patterns (one vocabulary for the whole app)

| Pattern | Where | Rule |
|---|---|---|
| **Supporting pane, leading** (`aside` left, 320 px) | Today (exists), Crew (Q1) | The aside holds the area's *summary* (your week / the crew's week) and, on Today, the primary action. It is first in the DOM, so it is first visually and in Tab order |
| **Supporting pane, trailing** (`aside` right, 320 px) | Me (Q2), expanded only | The aside holds secondary *setup* things. It is last in the DOM, so it is last visually and in Tab order |
| **Feed** | Recent workouts, crew rows, stats cards | `card-grid` (existing) or the stats areas grid (§5.3) |
| **Modal side sheet** | All sheets | Unchanged model (spec 03 §8), width per Q3 |
| **Centred stage** | `/workout`, summary, auth, Wrapped | A 480 px column centred in the window; on tall windows also vertically centred / height-capped (§5.5–§5.9) |

**Visual order = DOM order (accessibility rule).** An aside may only be on the leading side if it comes first in the DOM, and on the trailing side if it comes last. This keeps reading order and focus order meaningful (WCAG 1.3.2, 2.4.3) and is why Me's aside is on the right while Today's is on the left.

### 4.2 Max widths

| What | compact | medium | expanded | Token |
|---|---|---|---|---|
| Content frame | 480 | 720 | 1120 (also ≥ 1600, Q8) | `--content-max` (exists) |
| Aside (Today, Crew, Me) | – | 320 | 320 | `--aside-w` (exists) |
| Reading text | 36rem | 36rem | 36rem | `--measure` (exists) |
| **Button outside a sheet, aside or 480 column** | full width (unchanged) | **≤ 400** (`w-auto`, at most `--action-max`) | ≤ 400 | `--action-max` (**new**, 25rem; replaces the landing's literal `400px`) |
| Side sheet | – | 480 | **560** (Q3 A) | `--sheet-side-w` (exists; new expanded value) |
| Full-screen column (focus, summary, auth, Wrapped column) | 480 | 480 | 480 | `--column-max` (exists) |
| Focus screen height | – | ≤ 56rem (896) | ≤ 56rem | `--focus-max-h` (**new**) |
| Wrapped story card | – | 375–480 wide, 9:16 | same | `--story-min-w` (**new**, 375px), `--column-max` |

Rule for later specs: on medium and expanded, **no button is wider than `--action-max` unless it fills a sheet, the aside or a 480 px column.** Primary (chalk) buttons in addition keep spec 03 §6.1 (never wider than `--aside-w` in a panel).

### 4.3 Wrapper pattern for new columns (R0.2)

```tsx
{/* compact and medium: display: contents, so the children stay where they are today */}
<div className="contents expanded:block me-aside">…</div>
```

`display: contents` removes the wrapper's box; its children become items of the parent flex column again with the same `gap`. On the tier that needs the column, the wrapper becomes a real grid item. Allowed only on plain `div`s without role, ARIA, handlers or measuring refs (older WebKit dropped semantics of `display: contents` elements; a plain div has none to lose).

### 4.4 Container queries for inner grids

Where an inner layout depends on the width of its own column (not the window), use a CSS container query: the stats grid (§5.3) and the group boxes in sheets (§5.4). `container-type: inline-size` is set **only from medium up** (`medium:[container-type:inline-size]`), so compact never gets size containment (R0.1). Thresholds are written in rem with a "keep in sync" comment next to the token they derive from.

### 4.5 Sticky only when it fits (`useStickyFit`)

New hook `src/lib/useStickyFit.ts`:
- Input: a ref to the aside. Active only when `useLayoutTier() !== 'compact'`.
- Sets `data-sticky-fits` on the element when `element.offsetHeight + var(--page-top) + 32 ≤ window.innerHeight`; removes it otherwise. Re-checks with a `ResizeObserver` on the element (cards appear: upload queue, Wrapped card from 1 December, spec 16's blob) and on `resize`.
- CSS: the aside is `sticky` only with the attribute: `medium:[&[data-sticky-fits]]:sticky medium:top-(--page-top)` (Today, Crew), `expanded:[…]` (Me).
- When the attribute flips while the page is scrolled, the aside switches between stuck and in-flow **instantly** (no animation; it is a layout correction, like a tier change in spec 03 §12).
- Replaces Today's unconditional `medium:sticky`.

---

## 5. Target layout per page

### 5.1 Shell (rail, sidebar, sidebar footer)

Unchanged except the **sidebar footer** (Q6 A):

```
expanded (sidebar 256)              medium (rail 88)
┌────────────────────┐              ┌──────┐
│ MOVA               │              │ MOVA │
│ ▌TODAY             │              │      │
│  CREW              │              │  ○   │  items stay vertically centred
│  ME                │              │ TODAY│
│                    │              │  …   │
│                    │              │      │
│ (blob) Vassja      │  56 px row   │(blob)│  48 × 48, avatar 32
│        @vassja     │              │      │
└────────────────────┘              └──────┘
```

| Part | Rule |
|---|---|
| Element | A `<button>` inside the side `<nav>`, last child, `margin-top: auto` (pushes it to the bottom of the sticky 100svh nav). Hidden on compact with the rest of `.side-nav-col` (already `display: none`) |
| Content | Sidebar: `Avatar size="s"` (32, **static**) + display name `type-title-s` (one line, ellipsis) over `@username` `type-body-s` `--text-low`. Rail: the avatar only, centred, 48 × 48 hit area |
| Action | `openSheet('profile')` (the Settings sheet) over the current area. `aria-label="Settings. Signed in as Vassja"` |
| States | Same as `.side-link`: hover `--surface-1` + `--text-hi` (fine pointer), press opacity 0.7, focus ring. Never `aria-current` (it is not an area) |
| Data | `useSignedIn().profile` (already loaded). No request |
| Spec 16 | Static `Avatar` here. If spec 16 animates avatars, it decides whether this one joins; this spec does not animate it |

If Q6 is B: nothing is added; the footer stays empty.

### 5.2 Today

Layout from spec 03 / 06 / 07 / 12 stays. Changes:

| # | Change |
|---|---|
| T1 | Aside: `useStickyFit` (§4.5) instead of the unconditional `medium:sticky` |
| T2 | No other change. Spec 16's blob: see §17 |

```
expanded 1440
┌sidebar┬──────────────────────────────────────────────────────────────┐
│       │ WEEK 51                                                      │
│       │ TODAY                                    (112 px)            │
│       │ ┌ aside 320 ─────────┐   RECENT                   CALENDAR   │
│       │ │ ◔ 2/3  THIS WEEK   │   THIS WEEK · 2 WORKOUTS              │
│       │ │ [ START WORKOUT  ] │   ┌ card ─────────┐ ┌ card ─────────┐ │
│       │ │ [ LOG CARDIO     ] │   └───────────────┘ └───────────────┘ │
│       │ │ WRAPPED  YOUR 2026 │   LAST WEEK · 3 WORKOUTS              │
│       │ └────────────────────┘   ┌ card ─────────┐ ┌ card ─────────┐ │
│       │  sticky only if it fits  …                                   │
└───────┴──────────────────────────────────────────────────────────────┘
```

### 5.3 Me (Q2)

**Medium (720 frame) and expanded below ~1300 px:** single column as today; only the inner fixes M1–M3 apply.
**Expanded (Q2 A):** header full width; below it a grid `minmax(0, 1fr) var(--aside-w)` with gap `--section-gap`: main = STATS + EXERCISES, trailing aside = SETUP + SETTINGS (sticky when it fits).

```
expanded 1440
┌sidebar┬──────────────────────────────────────────────────────────────┐
│       │ (blob xl)  VASSJA                                         ⚙  │
│       │            @vassja                                           │
│       │ STATS                                     ┌ aside 320 ─────┐ │
│       │ ┌ CONSISTENCY ──────┐ ┌ LAST 4 WEEKS ───┐ │ SETUP          │ │
│       │ │ 2.6 PER WEEK      │ │ 11   184  38 240│ │ Weekly goal  › │ │
│       │ │ ▂▃▅▂▆▃▅▆▃▂▅█      │ └─────────────────┘ │ Routines     › │ │
│       │ │                   │ ┌ CARDIO ─────────┐ │ Body weight  › │ │
│       │ └───────────────────┘ └─────────────────┘ │ [⚙ SETTINGS ›] │ │
│       │ ┌ MUSCLE GROUPS ────┐ ┌ RECENT RECORDS ─┐ └────────────────┘ │
│       │ │ Chest ▬▬▬▬▬  12   │ │ Bench  102.5 NEW│                    │
│       │ │ …                 │ └─────────────────┘                    │
│       │ └───────────────────┘ ┌ BODY WEIGHT ────┐                    │
│       │                       └─────────────────┘                    │
│       │ EXERCISES                                                    │
│       │ Bench press · 14 sessions · best 102.5 × 3            Today  │
│       │ …                                                            │
│       │ [ ALL EXERCISES · 12 trained ]   (≤ 400 px)                  │
└───────┴──────────────────────────────────────────────────────────────┘
```

| # | Change | How (R0) |
|---|---|---|
| M1 | **Stats cards in two even columns, never stretched.** When the stats section is ≥ 36rem (576 px) wide: `grid-template-columns: repeat(2, minmax(0, 1fr))`, `grid-template-areas: "a b" "a f" "c d" "c e"`, `align-items: start`. A = consistency, B = last 4 weeks, F = cardio (optional), C = muscle groups, D = records, E = body weight (optional). Missing optional cards leave their cell empty (no stretched neighbour). DOM order A, B, F, C, D, E stays (it already is the order) | Container query on the stats section (§4.4); `container-type` only from medium. Below 576 px (compact, and expanded windows < ~1300 px with the aside) the existing `card-grid` single column stays |
| M2 | **ALL EXERCISES** button: `medium:w-auto`, max `--action-max` | variant only |
| M3 | Exercise rows: max width `--measure` (36rem) on medium+, so name and date stay close; hover state (§7) | variant only |
| M4 | Expanded two-column grid with the trailing aside (Q2 A) | Two wrappers per §4.3: `me-main` (stats + exercises) and `me-aside` (setup + settings), both `contents` until expanded. Aside `useStickyFit` |
| M5 | Gear button in the header stays (it is the compact path to Settings; on wide tiers it duplicates the aside button and the sidebar chip, which is fine) | – |

If Q2 is B: only M1–M3.

Note on the D1 stagger (spec 07): the entrance animates `[data-block]` elements in DOM order; with the areas grid the visual order is A, B, F (right column) then C, D, E. Keep the DOM-order stagger; it reads as "top row first" because A and B share the first row.

### 5.4 Crew (Q1)

**Medium and expanded (Q1 A):** header full width; below it a grid `var(--aside-w) minmax(0, 1fr)`, gap `--section-gap`, `align-items: start` (same as Today).
- **Aside (leading):** intro card (while shown) + CREW THIS WEEK totals. Sticky when it fits (§4.5). Inside the 320 aside the number tiles go **2 × 2** (`grid-cols-2`) so "48 240" never collides (3 tiles in 280 px would be ~85 px each).
- **Main:** member rows (`card-grid`: 1 column up to 576 px, 2 above), alone card, TAKING A BREAK group, private line, status line.
- **Names-only view** (you do not share, spec 08 §4.5) and **no totals** (alone, stale week): the aside wrapper is empty; the grid is not applied (`:has()` check, below), so the list uses the full frame as today.

```
expanded 1440
┌sidebar┬──────────────────────────────────────────────────────────────┐
│       │ WEEK 51 · 14–20 DEC                                          │
│       │ CREW                                                         │
│       │ ┌ aside 320 ─────────┐   ┌ (blob) Bea  [PR] ◔ 3/3 ┐ ┌ Chris 2 ┐│
│       │ │ CREW THIS WEEK     │   └────────────────────────┘ └─────────┘│
│       │ │ 14        312      │   ┌ Dana            –      ┐ ┌ You ◔2/3┐│
│       │ │ WORKOUTS  SETS     │   └────────────────────────┘ └─────────┘│
│       │ │ 48 240    3:05     │   [ SHOW 2 TAKING A BREAK ]  (≤ 400)   │
│       │ │ KG LIFTED CARDIO H │   Also in the crew: ●● Eli, Fay        │
│       │ │ 3 goals met        │                                        │
│       │ └────────────────────┘                                        │
└───────┴──────────────────────────────────────────────────────────────┘
```

| # | Change | How (R0) |
|---|---|---|
| C1 | Two wrappers per §4.3: `crew-aside` (intro + totals) and `crew-main` (rows … status line), `contents` on compact. The layout grid applies at medium+ **only if** `.crew-layout:has(> .crew-aside > *)` | variants + `:has()` (Safari ≥ 15.4) |
| C2 | Totals tiles `medium:grid-cols-2` inside the aside | variant |
| C3 | **SHOW n TAKING A BREAK**: `medium:w-auto`, max `--action-max` | variant |
| C4 | Rows in the break group and names-only list: hover (§7) | hover gate |
| C5 | Flip (CW2, CW5): unchanged code. With two columns, a dismissed intro card only moves the totals up; rows in the main column are unaffected | – |

If Q1 is B: only C3 and C4; totals tiles get `expanded:max-w-[var(--measure)]` so the numbers stay together.

### 5.5 Sheets (all)

| # | Change |
|---|---|
| S1 | `--sheet-side-w`: 480 on medium, **560 (35rem) on expanded** (Q3 A). Still capped at `100vw − 2 × --sheet-inset` |
| S2 | **Group boxes** (`GroupGrid`, spec 13): `auto-fill minmax(9rem, 1fr)` already gives 3 columns at 560. The "lonely last box spans the full row" rule (`spanFull`) is computed for 2 columns; at 3 columns it is wrong. Make it width-aware: `col-span-full` for `spanFull` applies only while the grid has 2 columns, via a container query on the `ul` (`@container (max-width: 29rem)`, i.e. below 3 × 9rem + 2 gaps; comment "keep in sync with minmax(9rem)"). The CARDIO box (`wide`) always spans the full row. Spec 13 §6.1.4 "2 columns in every sheet" is amended to "2 columns at 480, 3 at 560" |
| S3 | Exercise chart: already `width: 100%` + `viewBox`, 240 px tall on medium+; gets the wider sheet for free |
| S4 | Calendar: cells are content width ÷ 7 (≈ 74 px at 560), height 48 unchanged |
| S5 | Every pressable row inside sheets gets the hover state (§7) |
| S6 | Sheet content markup is not changed; bottom sheet on compact unchanged |

If Q3 is B: S1 and S2 drop; S3–S6 stay.

### 5.6 `/workout` focus screen (Q5)

**Medium and expanded (Q5 A):** the existing 480 px column gets a height cap and is centred vertically.

```
expanded 1920 × 1080
┌───────────────────────────────────────────────────────────────┐
│                                                               │
│                 ┌ 480 wide, ≤ 896 tall (no frame) ┐           │
│                 │ [⌄]                     FINISH  │           │
│                 │ BENCH PRESS                     │           │
│                 │ SET 2 / 4      LAST TIME 80 × 8 │           │
│                 │ WEIGHT · KG        REPS         │           │
│                 │   82.5               8          │           │
│                 │ [−] [+]           [−] [+]       │           │
│                 │              ( LOG )            │           │
│                 │            HOLD TO LOG          │           │
│                 │ [‹]   2 / 5 · NEXT: ROWS   [›]  │           │
│                 └─────────────────────────────────┘           │
│                                                               │
└───────────────────────────────────────────────────────────────┘
```

| Part | Rule |
|---|---|
| Column | No new wrapper. On the existing `<main>` (today `min-h-dvh`), medium+ only: height `min(100dvh, var(--focus-max-h))` instead of the min-height, and vertical margins `max(0px, (100dvh − var(--focus-max-h)) / 2)`, so the column is centred when the window is taller than 896 px and fills the window exactly as today when it is shorter. No visible frame, no surface (the screen stays black like on the phone). The document still does not scroll at ≥ 667 px height (spec 06 §4.4.1) |
| Content | Unchanged: one primary action (LOG), ← / → keys, Enter / Space on the hold button, Esc cancels edit / tap-to-type |
| Sheets | Overview and add as side sheets (unchanged), width per S1 |
| Not done | No docked exercise list (Q5 B), no keyboard shortcut for logging (Enter on the focused hold button exists; a global key would log by accident) |

### 5.7 `/workout/summary`

Spec 14 owns the order of blocks and the SAVE position. This spec sets only the **wide frame**, which spec 14 must keep:
- 480 px column, centred (unchanged).
- On medium+, **no block is pushed to the window bottom** by flex fill (`mt-auto` → `medium:mt-0` on the action block, or whatever spec 14 builds; the rule is the contract).
- Hover and focus per §7. No two-column summary in this release.

### 5.8 Wrapped player (Q4)

New CSS variant `story-stage` = `(min-width: 768px) and (min-height: 760px)` (wide **and** tall enough that a 375 px-wide card keeps at least the slide area of a 375 × 667 phone). Below 760 px window height, wide tiers keep today's full-height column (with W-changes 2 and 4 below).

```
story-stage, e.g. 1920 × 1080 (inner ≈ 1920 × 960)
┌────────────────────────────────────────────────────────────────────┐
│                                                               [✕]  │  ✕ fixed at the window corner
│                       ┌──────────────────────────┐                 │
│                       │ ▬▬▬ ▬▬▬ ▬▬▬ ─── ─── ───  │                 │  progress
│                       │ MOVA · 2026      [DEMO]  │                 │  mark (+ demo tag)
│                       │                          │                 │
│          ( ‹ )        │        87                │        ( › )    │  side buttons 48, centred on the card
│                       │     WORKOUTS             │                 │
│                       │  You showed up.          │                 │  card: 9:16, --bg, 1 px --line,
│                       │                          │                 │  radius-xl; width 375–480
│                       │                          │                 │
│                       └──────────────────────────┘                 │
│                           3 / 9     [⇪ SHARE]                      │  bottom row, centred under the card
│                     ← → TO MOVE · ESC TO CLOSE                     │  fine pointer only, aria-hidden
└────────────────────────────────────────────────────────────────────┘
```

| # | Rule |
|---|---|
| W-1 Card size | Available height `Ha = 100svh − 2 × --page-top − 64` (bottom row 48 + gap 16). Card height `Hc = min(Ha, --column-max × 16/9)` (≤ 853). Card width `Wc = clamp(--story-min-w, Hc × 9/16, --column-max)`; if `Wc × 16/9 < Hc`, then `Hc = Wc × 16/9`. Result: 9:16 whenever the window allows, never narrower than 375 (the phone width every layout already fits), never wider than 480. Pure CSS with `calc()` / `clamp()` / `min()` on custom properties in the `story-stage` block |
| W-2 Side buttons | The existing ‹ › buttons move beside the card with the same grid technique the `short:` landscape variant already uses (`contents` on the bottom row, grid columns `3.5rem card 3.5rem`, buttons `self-center`). On wide tiers they are `secondary` icon buttons (48 px, `--surface-2` fill so they read as targets on black), disabled at the ends (existing). Applies to all wide tiers (also below 760 tall) |
| W-3 Close | ✕ is `story-stage:fixed` at `top: --page-top; right: --page-x`, outside the card. Same element, same label |
| W-4 Bottom row | Position "3 / 9" and SHARE centred under the card (wide tiers) |
| W-5 Card frame | Background `--bg` (as the share PNG), 1 px `--line` border, `--radius-xl`, `overflow: clip`. The window around it is `--bg` too; the hairline alone separates them. No shadow (spec 01: no shadows) |
| W-6 Tap zones | Unchanged (30 / 70 inside the stage), `cursor: pointer` on fine pointers. Clicks outside the card do nothing (no click-to-close: an accidental click must not end the story; Esc and ✕ close) |
| W-7 Keyboard hint | `type-label-s` `--text-low` "← → TO MOVE · ESC TO CLOSE", `aria-hidden` (screen readers get the buttons), shown only with `story-stage` **and** fine pointer |
| W-8 Type | Unchanged `fit.ts`. The card is at least 375 wide, the `max-height: 699px` step-down still reads the window height |
| W-9 Share image | Unchanged (1080 × 1920 canvas, independent of the card size). The card now previews it faithfully |
| W-10 Swipe | `useHorizontalSwipe` unchanged (touch and pen on the stage; iPad works) |
| W-11 Not available / loading / error states | The same centred column (no card; there is no story to frame) |

If Q4 is B: only W-2 (side buttons) and W-6 (cursor) apply.

### 5.9 Wrapped preview (`/wrapped/preview`)

| # | Rule |
|---|---|
| P-1 | When the ⚙ panel is open on medium+, the player frame gets `right: var(--aside-w)` (the frame is `fixed inset-0`; a data attribute on the frame switches it), so the column or card centres in the space left of the panel. No overlap at any width ≥ 768. Compact: unchanged bottom overlay |
| P-2 | On medium+ the keyboard stays on while the panel is open, except when focus is inside the panel (the existing `ownsKey` / input guards decide). Compact unchanged |

### 5.10 `/login`, `/signup` (all steps), welcome, gate and chunk-error screens (Q9)

```
medium / expanded, tall window
┌──────────────────────────────────────────────┐
│                                              │
│            ┌ 480 column ──────────┐          │
│            │ MOVA                 │          │
│            │ LOG IN      (112 px) │          │
│            │ Email  [__________]  │          │
│            │ Password [________]  │          │
│            │ [      LOG IN      ] │          │
│            │ Forgot password?     │          │
│            └──────────────────────┘          │
│                                              │
└──────────────────────────────────────────────┘
```

- `AuthPage` `<main>`: `medium:justify-center`; the `flex-1` spacer in LoginPage / signup steps / welcome / gate screens gets `medium:flex-none` (one shared utility class, e.g. `thumb-spacer`, so every page uses the same rule).
- Content taller than the window (signup step 1 with the XL blob on a short laptop): it scrolls normally from the top; centring never cuts the top (use `justify-content: safe center`, with `margin-block: auto` on the inner block as the fallback).
- Entrance animations (spec 05 A1) unchanged.
- If Q9 is B: nothing changes.

### 5.11 Start page `/`

No layout change (spec 11 §4.3–4.4 already covers medium and expanded). Only: text links ("Join with a code", "Log in", "What's inside") get the hover colour of §7; the literal `400px` becomes `var(--action-max)` (same value).

---

## 6. Components that need wide variants

| Component | Variant | Gate |
|---|---|---|
| `SideNav` | Footer button with avatar (Q6) | Already hidden on compact |
| `TodayPanel` aside | Sticky only when it fits | `useStickyFit`, medium+ |
| `CrewPanel` | `crew-aside` / `crew-main` wrappers, `:has()` grid | medium+ |
| `CrewTotals` | 2 × 2 tiles in the aside | medium+ |
| `CrewBreakGroup` | Button `w-auto` ≤ `--action-max`; row hover | medium+, hover gate |
| `MePanel` | `me-main` / `me-aside` wrappers, sticky aside | expanded |
| `StatsDashboard` | Areas grid by container query | container ≥ 36rem, containment from medium |
| `ExerciseList` | Rows ≤ `--measure`; button `w-auto` | medium+ |
| `GroupGrid` | `spanFull` only at 2 columns (container query) | container |
| `SheetShell` / tokens | `--sheet-side-w` 560 at expanded | expanded |
| `FocusScreen` | Height cap, vertical centring | medium+ |
| `SummaryPage` | No flex fill to the bottom (contract for spec 14) | medium+ |
| `WrappedPlayer` | Story card, side buttons, fixed ✕, centred bottom row, hint | medium+ / `story-stage` |
| `WrappedPreviewPage` | Player offset by the panel; keys stay on | medium+ |
| `AuthPage` + pages with the thumb spacer | Vertical centring | medium+ |
| New utility `row-hover` | Hover background for pressable rows (§7) | hover gate |

---

## 7. Mouse, trackpad, keyboard and focus

| Topic | Rule |
|---|---|
| **Row hover** (new utility `row-hover`) | For the pressable rows listed in §3.2 (no own background). Inside `@media (hover: hover) and (pointer: fine)` **only**: `position: relative; isolation: isolate;` and a `::before` (`content: ''`, `inset-block: 0`, `inset-inline: calc(-1 * var(--row-hover-bleed))`, `border-radius: var(--radius-m)`, `z-index: -1`, background transparent → `--row-hover-bg` on `:hover`). `--row-hover-bleed` 8px (stays inside the 20 px page / sheet padding, so no overflow). `--row-hover-bg`: `--surface-1` on `--bg`, `--surface-2` inside a sheet or card (set on `.sheet-body` and `.card`). The pseudo-element does not exist on phones at all |
| Text links (landing, auth) | Fine pointer: `--text-mid` → `--text-hi` on hover |
| Calendar day cells | Fine pointer: past and today cells get a `--surface-2` fill on hover (future cells are not focusable and get none) |
| Cursor | Existing rule (`cursor: pointer` on enabled links, buttons, `[role="button"]`); add the Wrapped tap zones. Disabled stays `default` |
| Focus | Global `:focus-visible` ring unchanged. The hover `::before` sits behind content and never covers the outline. Sidebar footer and Wrapped side buttons need ≥ 3 px clear space around them for the ring offset |
| Tab order | DOM order = visual order (§4.1). Wide Crew: sidebar → header → aside (intro, totals) → rows → … . Wide Me: sidebar → header → stats → exercises → setup → settings → (sidebar footer is inside the nav, so it comes right after the 3 links) |
| Keys (unchanged, verified) | ← / → switch areas (not in inputs, not with a sheet open); Esc closes sheets and Wrapped; Wrapped ← → Space PageUp PageDown Home End; focus screen ← / → and Enter / Space on the hold button. **No new global shortcuts** (Emil: keyboard actions never animate; and every extra key is a chance to trigger something by accident) |
| Mouse drag | Still off for paging (spec 02 §9.3). Chart scrub with the mouse exists (spec 07) |
| Text selection | Allowed in panels on wide tiers (no swipe competes, spec 03 §9) |
| Touch on wide tiers | iPad and touch laptops: hover rules do not apply (primary pointer is coarse); everything works by tap |
| Screen readers | One `Main` nav, one `<main>` per tier (unchanged). The new wrappers are plain divs (no new landmarks). The keyboard hint is `aria-hidden` |

### 7.1 Gestures and their button alternatives

**No new gesture.** The existing table (spec 03 §5.6, spec 09 §7) holds; the Wrapped side buttons are the same ‹ › buttons in a new place.

---

## 8. Animations

**No new motion tokens. No new movement.** Every change is either a layout rule (instant) or a colour transition.

| # | Animation | Trigger | Properties | Duration | Ease | Reduced motion |
|---|---|---|---|---|---|---|
| D1 | Row hover | Pointer enters / leaves a pressable row (fine pointer) | `::before` `background-color` | `fast` 160 ms | `ease` | Same (colour only) |
| D2 | Sidebar footer hover / press | Pointer / `:active` | `background-color`, `color`; press `opacity` 1 → 0.7 | `fast` | `ease` | Same |
| D3 | Wrapped side buttons | Hover / press | Existing `pressable` (scale 0.97 on press) + background colour | `press` / `fast` | `snappy` / `ease` | No scale (global rule), colour stays |
| D4 | Text-link hover | Pointer | `color` | `fast` | `ease` | Same |
| D5 | Sticky aside switches on / off | Height change | – | instant | – | instant |
| D6 | Wrapped card ↔ column (window height crosses 760) | Resize | – | instant | – | instant |
| D7 | Tier change | Resize, rotation | – | instant (spec 03 R9) | – | instant |

Unchanged and still valid on wide tiers: spec 03 R1–R8 (area fade, side sheet slide), spec 09 W1–W12 (Wrapped), all panel entrances (CW1, D1, F20/F21). Hover is used tens of times per session, so it gets a colour change only, no movement (Emil frequency rule).

---

## 9. Tokens (new and changed, exact values)

In `src/styles/tokens.css`:

```css
:root {
  /* … existing … */
  --action-max: 25rem;        /* new: max button width outside sheets/asides on medium+ (400px) */
  --focus-max-h: 56rem;       /* new: focus screen height cap on medium+ (896px) */
  --story-min-w: 375px;       /* new: narrowest Wrapped card = the phone width every slide fits */
  --row-hover-bleed: 8px;     /* new: how far a row's hover fill reaches past its text */
  --row-hover-bg: var(--surface-1); /* new: overridden to --surface-2 inside .card and .sheet-body */
}

/* expanded */
@media (min-width: 1280px) and (min-height: 500px) {
  :root {
    /* … existing … */
    --sheet-side-w: 35rem;    /* changed: 560px side sheet on desktops (Q3) */
  }
}
```

In `src/styles/index.css`:

```css
/* Wrapped story card: wide and tall enough for a 9:16 card of at least phone width (spec 15 §5.8).
   Keep in sync with the 760px note in spec 15. */
@custom-variant story-stage (@media (min-width: 768px) and (min-height: 760px));
```

- `:root` defaults that compact reads (`--sheet-side-w` 480 etc.) keep their values (R0.5). `--row-hover-bg` and `--row-hover-bleed` are only read inside the hover gate.
- No new colours, eases or durations.
- `src/lib/layout.ts` needs no new tier: `story-stage` is layout-only (CSS), no JS reads it.

---

## 10. Data model & RLS

No changes. No new tables, columns, RPCs or requests. The sidebar footer reads the already loaded `profile` (`useSignedIn`). No user data is newly shown to anyone else.

---

## 11. Edge cases

| Case | Behaviour |
|---|---|
| Window resized from expanded to compact with Crew / Me open | Wrappers turn back into `display: contents`; layout is the phone layout; no remount, no animation, scroll position kept (spec 03 §12) |
| Aside grows past the window while stuck (upload card appears, Wrapped card on 1 Dec, spec 16 blob) | `useStickyFit` removes `data-sticky-fits`; the aside becomes in-flow instantly. Accepted: if you were scrolled, it moves to its column top (rare) |
| Crew: you stop sharing while Crew is open on desktop | Totals disappear → aside empty → `:has()` drops the two-column grid → list uses the full frame |
| Crew: intro card dismissed (CW5) | Totals move up inside the aside; rows unaffected |
| Me: no workouts yet | Stats shows its one sentence; areas grid has nothing to place; aside unaffected |
| Me: optional cards F / E missing | Their grid cells stay empty, no neighbour stretches (`align-items: start`) |
| Stats section between 560 and 576 px (expanded at ~1280 with Me aside) | Single column (container query below 36rem). Two columns from ~1300 px window width, same threshold as Today's cards |
| Side sheet at 560 on a 1280 window | 1280 − 560 − 12 = 708 px of page stay visible (sidebar included) |
| Group boxes with an odd strength count in a 560 sheet | 3 columns; the last box does not span (the span rule applies only at 2 columns); CARDIO spans as always |
| Wrapped: window height drops below 760 while a slide animates | Layout switches to the column instantly; the running entrance continues (it animates transforms and opacity in px, independent of the card size) |
| Wrapped on a 1280 × 720 laptop (inner ~ 620 tall) | Below 760: column layout with side buttons (W-2), slides fit with the existing `max-height: 699px` step-down |
| Wrapped on iPad portrait (820 × 1180) | `story-stage`: card 480 × 853, swipe and tap work |
| Wrapped preview panel open at 768 px | Player area 768 − 320 = 448 px wide: the column is 448 px (< 480, ≥ 375) |
| Focus screen on a short wide window (< 896 px tall) | The cap has no effect; the column fills the window as today |
| Auth page taller than the window | Starts at the top and scrolls (`safe center`); nothing is cut off |
| Browser zoom 125 % on a 1440 screen (1152 CSS px) | Medium tier rules; zoom 200–400 % → compact (spec 03 §3.1), so phone layout, no horizontal scroll |
| Windows classic scrollbars | Stable gutter (spec 03); thresholds in §3.1 already include ~15 px |
| Touch laptop / iPad with trackpad | Primary pointer decides; hover rules may or may not apply, both are fine (hover is decoration) |
| Extra-large windows (≥ 1600, 2560, 3840) | Content frame stays 1120, centred (Q8 A). Sidebar stays 256 |
| `prefers-contrast: more` | Hairline around the Wrapped card uses `--line`, which is already stronger in that mode |

---

## 12. Compact stays pixel-identical: rule and acceptance test

### 12.1 Code review checks (always)

1. `git diff v1.4.0 -- src` contains **no changed unprefixed utility class** on an existing element, except: wrapper divs added with `contents …`, `thumb-spacer` (whose base style equals the old `flex-1`), and class strings that only gained `medium:` / `expanded:` / `story-stage:` / `hover:` parts.
2. Every new CSS block in `index.css` / `tokens.css` is inside a wide media query, a container query whose containment starts at medium, or the hover gate.
3. No JSX was moved (diff shows no reordering), no element changed its tag, role or ARIA on compact.
4. New hooks (`useStickyFit`) return early on compact and set no attribute there.
5. `useLayoutTier()` is not used to branch markup.

### 12.2 Phone screenshot comparison (Q7 A)

A dev-only script (Playwright, `devDependencies` only, nothing shipped) in `scripts/compact-check/`:
- Builds **baseline** = tag `v1.4.0` (a temporary `git worktree`) and **candidate** = the branch; serves both with `vite preview` on two ports. Kills both servers by PID at the end.
- Viewports: **375 × 667, 390 × 844, 430 × 932** (portrait) and **844 × 390** (landscape), device scale 3, WebKit (closest to iOS Safari) and Chromium.
- Routes: `/`, `/login`, `/signup`, `/today`, `/crew`, `/me`, `/today/start`, `/today/calendar`, `/today/goal`, `/me/exercises`, `/me/exercise/<id>`, `/me/profile`, `/crew/member/<username>`, `/workout` and `/workout/summary` (with a draft fixture written to `localStorage` first), `/wrapped/preview`.
- Deterministic: `reducedMotion: 'reduce'`, the clock frozen to the script start (`page.clock`), fonts awaited, 1 s settle. Signed-in routes use a test account whose email and password come from local environment variables only (never committed, never in the repo). Baseline and candidate are captured back to back per route, so they see the same server data.
- Pass: **0 differing pixels** for every route × viewport × browser. A failing route writes both images and a diff image to the scratch folder and is reported.

If Q7 is B: the user compares production (1.4.x) and staging side by side on the iPhone for the same routes (§15.2).

### 12.3 Acceptance

- [ ] §12.1 review checks pass.
- [ ] §12.2 (or its manual fallback) shows no difference on any listed route and viewport.
- [ ] iPhone smoke on staging: Today, Crew, Me, a sheet with swipe-down, a workout with hold-to-log and summary, Wrapped preview: everything looks and behaves as in 1.4.0.

---

## 13. Bundle impact

| Part | Estimate (gzip) | Budget |
|---|---|---|
| CSS (wide variants, row hover, story stage, container queries) | +1.0–1.5 kB in the entry CSS | ≤ +2 kB |
| `useStickyFit` + sidebar footer + wrappers | +0.4–0.6 kB entry JS | ≤ +1 kB |
| Wrapped player / preview changes | +0.2 kB in the Wrapped chunk | ≤ +0.5 kB |
| New runtime dependencies | none | none |
| Playwright (Q7 A) | 0 bytes shipped; dev machine only (browser download ~ 300 MB once) | – |

The coder reports before / after sizes from `vite build` in the review.

---

## 14. Acceptance criteria

**Rule R0**
1. [ ] §12.3 passes (compact pixel- and behaviour-identical to 1.4.0).

**Global**
2. [ ] No horizontal scrolling at 768, 1024, 1280, 1440, 1920, 2560 on any page (`scrollWidth === innerWidth`).
3. [ ] On medium+, no button outside a sheet, aside or 480 px column is wider than 400 px (ALL EXERCISES, SHOW n TAKING A BREAK checked).
4. [ ] Every pressable row listed in §3.2 shows a hover fill with a mouse, none with touch; the focus ring stays fully visible on hovered rows.
5. [ ] Visual order equals Tab order on Today, Crew and Me at medium and expanded.

**Shell**
6. [ ] (Q6 A) Sidebar shows your avatar + name + @username at the bottom; rail shows the avatar; click / Enter opens Settings over the current area; label "Settings. Signed in as …".

**Today**
7. [ ] Aside sticks while it fits the window; on a 1280 × 720 window with the upload card and the Wrapped card it scrolls normally and every card is reachable.

**Crew (Q1 A)**
8. [ ] Medium+: totals (2 × 2 tiles) in a 320 px aside on the left, sticky when it fits; rows on the right, 1 column below ~1300 px window width, 2 above.
9. [ ] Names-only view and "no totals" states use the full frame (no empty left column).
10. [ ] CW1, CW2, CW5, CW6 still play correctly at expanded.

**Me (Q2 A)**
11. [ ] Stats cards in two columns when the stats area is ≥ 576 px, with no stretched empty card; one column below that.
12. [ ] Expanded: SETUP and SETTINGS in a 320 px column on the right; stats and exercises on the left; exercise rows ≤ 36rem wide.

**Sheets (Q3 A)**
13. [ ] Side sheet 480 at medium, 560 at expanded; chart and calendar fill it; group boxes 3 per row at 560 with no wrong full-row span; 2 per row with the correct span at 480.

**Focus screen and summary**
14. [ ] (Q5 A) On a 1920 × 1080 window the focus column is ≤ 896 px tall and centred; on a 1280 × 720 window it fills the window as before; ← / → and Enter / Space work.
15. [ ] Summary: on medium+ no block is pushed to the window bottom (verified together with spec 14 if it lands first).

**Wrapped (Q4 A)**
16. [ ] On windows ≥ 768 × 760: a 9:16 card, 375–480 px wide, with a hairline edge; ‹ › beside it; ✕ at the window corner; "3 / 9" and SHARE centred under it; keyboard hint only with a mouse.
17. [ ] On wide windows below 760 px height: the column layout with ‹ › beside the stage; no slide scrolls.
18. [ ] Keys (← → Space PageUp PageDown Home End Esc), tap zones, swipe (iPad) and SHARE behave exactly as in spec 09; the shared PNG is unchanged (1080 × 1920).
19. [ ] Preview: with the ⚙ panel open, nothing overlaps the player at 768, 1024, 1280; arrow keys work unless focus is in the panel.

**Auth (Q9 A)**
20. [ ] Login, signup steps, welcome and gate screens are vertically centred on medium+ and never cut off at the top on short windows.

**Code**
21. [ ] No hex / rgb, px breakpoints, ms or cubic-bezier literals outside `tokens.css`, `index.css` variants, `layout.ts`, `motion.ts` (the 760 px `story-stage` query lives in `index.css` with a comment).
22. [ ] Bundle within §13 budgets; no new runtime dependency.

---

## 15. Test checklists

### 15.1 Desktop test (browser on a Mac or PC; staging or localhost)

Use Chrome **and** Safari (Mac) or Chrome **and** Firefox / Edge (PC). Resize the browser window or use the device toolbar (responsive mode).

**Sizes:** 1024 × 768 · 1280 × 720 · 1280 × 800 · 1440 × 900 · 1920 × 1080 · 2560 × 1440 (if you have a big monitor).

- [ ] Today, Crew, Me at every size: nothing overlaps, nothing is cut off, no sideways scrolling.
- [ ] Today: scroll down: the left column stays in place if it fits; on 1280 × 720 in December it scrolls with the page and the Wrapped card is reachable.
- [ ] Crew: summary on the left, friends on the right. Open a friend: the panel slides in from the right (560 px wide on ≥ 1280).
- [ ] Me: stats in two even columns, no tall empty cards; SETUP on the right at ≥ 1280 (from ~1300 px with two stat columns).
- [ ] Buttons are never very wide (ALL EXERCISES, SHOW … TAKING A BREAK ≤ 400 px).
- [ ] Hover with the mouse over cards, list rows, sidebar items, the avatar at the sidebar bottom: each lights up a little. Nothing moves.
- [ ] Keyboard only: Tab through Today, Crew, Me (order follows what you see), ← / → switch areas, Enter opens, Esc closes.
- [ ] Start a workout (START WORKOUT → pick two exercises → START): the workout screen sits in the middle, LOG is not at the bottom edge on a big monitor. ← / → switch exercises. FINISH → summary → save.
- [ ] Open the picker: muscle-group boxes 3 per row on ≥ 1280, 2 per row on 1024; open a box and come back.
- [ ] Exercise detail and calendar look roomy in the wider panel; chart scrub works with the mouse.
- [ ] Wrapped (`/wrapped/preview`): a phone-shaped card in the middle, ‹ › beside it, ✕ top right, "← → TO MOVE · ESC TO CLOSE" below. Click right / left on the card, use ← →, Home, End, Esc. SHARE downloads the PNG. Make the window short (< 760 px tall): it switches to the tall column with ‹ › beside it.
- [ ] Wrapped preview with ⚙ open at 1024 px: the panel never covers the story.
- [ ] Log out → `/`: start page as before. `/login`: heading and form centred.
- [ ] Mac trackpad two-finger swipe back with a panel open: it closes without a double animation (spec 03).
- [ ] Browser zoom 200 %: phone layout, no sideways scrolling.
- [ ] Reduced motion on (macOS: Accessibility → Display → Reduce motion; Windows: Settings → Accessibility → Visual effects → Animation effects off): panels fade instead of sliding; hover still lights up.
- [ ] Resize from 1920 down to 600 and back with Crew, then with a panel open, then with Wrapped open: no flash, nothing lost, nothing animates during the resize.

### 15.2 iPhone regression (staging, unchanged phone)

- [ ] Today, Crew, Me, a panel with swipe-down, a workout with hold-to-log and the summary, Wrapped preview: look and behave exactly like the live version (1.4.x). If Q7 is B: compare screenshots of production and staging for the §12.2 routes side by side.
- [ ] Landscape: bottom bar and swipe as before.

---

## 16. Build order (for the coder, after approval)

Branch `feature/desktop` from `staging`. Each step is one small commit (Conventional Commits) and testable on its own.

| # | Step | Files | Commit |
|---|---|---|---|
| 0 | Screenshot pass at 1024 / 1280 / 1440 / 1920 of the current state (confirms §3.2); if Q7 A: `scripts/compact-check/` and baseline from `v1.4.0` | `scripts/compact-check/*`, `package.json` (devDependencies) | `chore(test): phone screenshot comparison against v1.4.0` |
| 1 | Tokens, `story-stage` variant, `row-hover` utility, `--action-max` replaces the landing literal | `tokens.css`, `index.css`, `LandingPage.tsx` | `style(layout): desktop tokens, row hover and story stage variant` |
| 2 | `useStickyFit`; Today aside uses it | `src/lib/useStickyFit.ts`, `TodayPanel.tsx` | `fix(today): sticky aside only when it fits the window` |
| 3 | Row hover on all listed rows; text-link hover; calendar cell hover | the §3.2 row files, `AuthPage.tsx`, `LandingPage.tsx`, `CalendarGrid.tsx` | `style(ui): hover states for list rows on mouse devices` |
| 4 | Button widths (ALL EXERCISES, TAKING A BREAK); exercise rows ≤ measure | `ExerciseList.tsx`, `CrewBreakGroup.tsx` | `style(layout): no full-width buttons on large screens` |
| 5 | Sidebar footer (Q6) | `SideNav.tsx`, `index.css` | `feat(nav): signed-in user at the bottom of the sidebar` |
| 6 | Crew layout (Q1) | `CrewPanel.tsx`, `CrewTotals.tsx`, `index.css` | `feat(crew): summary column and list on large screens` |
| 7 | Me stats areas grid + Me layout (Q2) | `StatsDashboard.tsx`, `MePanel.tsx` | `feat(me): two-column stats and setup column on large screens` |
| 8 | Side sheet width + group box span fix (Q3) | `tokens.css`, `GroupGrid.tsx` | `feat(sheets): wider side sheet on desktops` |
| 9 | Focus screen height cap; summary no flex fill (coordinate with spec 14) | `FocusScreen.tsx`, `SummaryPage.tsx` | `feat(workout): centred focus screen on large screens` |
| 10 | Auth centring (Q9) | `AuthPage.tsx`, pages with the spacer | `feat(auth): centred forms on large screens` |
| 11 | Wrapped story card, side buttons, ✕, bottom row, hint (Q4); preview offset and keys | `WrappedPlayer.tsx`, `WrappedPreviewPage.tsx`, `index.css` | `feat(wrapped): story card with side controls on large screens` |
| 12 | Run §12 (review checks + phone comparison), §15.1 desktop checklist, bundle sizes | – | – |

Then review (advisor) → staging (desktop checklist + iPhone regression by the user) → release **MINOR** per `CLAUDE.md`.

Comments in code: one line per wide rule explaining *why* (e.g. "display: contents on phones: the wrapper only exists for the desktop grid").

---

## 17. Coordination with specs 14 and 16

| Spec | What it owns | What this spec guarantees / requires |
|---|---|---|
| **14 – Summary SAVE up** | Block order of the summary, SAVE position on every tier | This spec only adds the wide-frame contract (§5.7): 480 column, no flex fill to the window bottom on medium+. If 14 ships first, step 9 only checks the contract. If 15 ships first, 14 must keep it. Neither spec changes the other's compact layout |
| **16 – Blobatars** | The blob on Today, its animation, tap reactions, emotions, possibly other avatars | Wide tiers: a Today blob must sit in the header row or the top of the aside; it must not add a grid column. `useStickyFit` already accounts for its height. The sidebar footer avatar (Q6) is static here; 16 decides whether it animates. Avatars in the Wrapped card frame are unchanged (intro avatar is inside the slide) |

---

## 18. Doc updates (main session, after approval)

- `docs/decisions.md`: one line per answered question (Q1–Q9) plus "Compact is pixel-identical to 1.4.0 (R0)" and "Visual order = DOM order for asides".
- `docs/specs/03-responsive-desktop.md` header note: "§5.3 sidebar footer, §6.3 Crew / Me wide layouts and §8.1 side sheet width amended by spec 15."
- `docs/specs/13-exercise-browsing.md` §6.1.4 note: "3 box columns in the 560 px side sheet (spec 15 S2)."
- `docs/specs/09-wrapped.md` §6.1 note: "wide-tier story card, spec 15 §5.8."
- `PLAN.md` §1 principle 1: "Desktop just has to work well." → "Desktop gets its own layouts (spec 03, spec 15); the phone stays the reference and does not change for desktop work."
- `LINKS.md`: no new pages or environments.
- `docs/NEXT.md`: topic 2 → done after release.

---

## 19. Summary of decisions taken in this draft (without a question)

- No new layout tier; extra-large windows get the expanded layout centred (pending Q8).
- Sheets stay modal (no master-detail panel).
- No new global keyboard shortcuts, no tooltips, no right-click menus.
- No new gestures; no new motion; hover is colour only.
- Asides follow DOM order: leading on Today / Crew, trailing on Me.
- Sticky asides only when they fit.
- The summary's layout belongs to spec 14.

---

## 20. Sources

- Android Developers – Use window size classes (compact / medium / expanded / large / extra-large): https://developer.android.com/develop/adaptive-apps/guides/use-window-size-classes
- Android Developers Blog – Jetpack WindowManager 1.5 is stable (large and extra-large classes): https://android-developers.googleblog.com/2025/10/jetpack-windowmanager-15-is-stable.html
- Android Developers – Canonical layouts (list-detail, supporting pane 70/30, feed): https://developer.android.com/develop/adaptive-apps/guides/canonical-layouts
- Android Developers – Adaptive app quality, Tier 2 (full-width buttons, hover states, keyboard, Esc): https://developer.android.com/docs/quality-guidelines/adaptive-app-quality/tier-2
- Apple HIG – Layout (size classes, readable width, macOS "avoid controls at the bottom of a window"): https://developer.apple.com/design/human-interface-guidelines/layout
- Apple HIG – Sidebars: https://developer.apple.com/design/human-interface-guidelines/sidebars
- WWDC20 – Designing for iPad (regular vs compact width, show more when readable): https://developer.apple.com/videos/play/wwdc2020/10206
- Tubefilter – Instagram revamps desktop Stories UI (arrows and keyboard navigation): https://www.tubefilter.com/2021/01/29/instagram-revamps-user-interface-stories-desktops/
- Engadget – Spotify Wrapped 2023 viewable in any browser: https://www.engadget.com/spotify-wrapped-returns-to-reveal-your-2023-streaming-stats-130006797.html
- Spotify Newsroom – 2025 Wrapped user experience (mobile app): https://newsroom.spotify.com/2025-12-03/2025-wrapped-user-experience/
- TechCrunch – Spotify 2020 Wrapped with stories: https://techcrunch.com/2020/12/02/spotify-launches-2020-wrapped-with-new-features-including-quizzes-badges-and-yes-stories
- Hevy Help Center – Hevy features (web app for routines, progress, friends): https://help.hevyapp.com/hc/en-us/articles/33106320824727
- Hevy on the App Store (reviews mentioning routine building on desktop): https://apps.apple.com/za/app/id1458862350
- Smashing Magazine – A Guide To Hover And Pointer Media Queries: https://www.smashingmagazine.com/2022/03/guide-hover-pointer-media-queries/
- Frontend Masters – How much do you really know about media queries?: https://frontendmasters.com/blog/learn-media-queries/
- web.dev – prefers-reduced-motion: https://web.dev/articles/prefers-reduced-motion
