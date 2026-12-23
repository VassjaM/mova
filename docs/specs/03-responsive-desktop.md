# Spec 03 – Responsive layout: phone, tablet, desktop

> Status: **Approved by the user (2026-12-16), answers in §19.** **Amended (2026-12-16) for document scrolling** (spec 02 amendment 2): the document scrolls on every tier; affected here: §4.1, §4.2, §5.2, §5.3, §5.4, §6.1, §6.3, §9, §10, §12, §14, §15, §17.
> **Amended by spec 15 (2026-12-23, v1.6.0):** §5.3 sidebar footer, §6.3 Crew / Me wide layouts and §8.1 side sheet width amended by spec 15.
> **Amended after review 03 (2026-12-16):** §6.3 and §17: Today's recent cards show 2 columns from a window width of about 1300 px, not exactly 1280; `--card-min` stays 280 px (review 03, deviation 3).
> Author: advisor · Date: 2026-12-16 · Sources: PLAN.md §1, §4, §6, §14 · spec 01 (design system) · spec 02 (navigation, approved + amended) · `docs/reviews/02-navigation-review.md` · `docs/decisions.md` · current `src/app/*`, `src/styles/index.css`, `src/styles/tokens.css`, `src/styles/typography.css`, `src/components/SheetShell.tsx` · `.claude/skills/emil-design-eng`
> Trigger: the user's phase-2 test on the iPhone via staging (three findings, §2).
> Open questions for the user are in **§19** (4 questions, each with a recommendation). Everything else is decided in this spec.

---

## 1. Goal & scope

**Goal:** MOVA gets a real layout for every screen size. A phone keeps exactly what phase 2 built: a pager you swipe, plus a bottom bar. A tablet gets a **rail**, and a desktop gets a **sidebar**. Both show one area at a time and give it room. Sheets become **side sheets** on wide screens. Everything stays in palette F, uses big type, and comes from tokens. The spec also settles the phase-2 sheet "forward" issue (§2.2).

| In this spec | Out of this spec |
|---|---|
| Three layout tiers (compact / medium / expanded) and their breakpoints | Real content of Today/Crew/Me (phases 4–6). The placeholders only get a wide arrangement so the grids can be tested |
| Bottom bar (compact), rail (medium), sidebar (expanded) | A multi-column "everything at once" dashboard (see §19 Q1, option B) |
| Pager modes: `swipe` (compact) and `static` (medium/expanded) | Mouse-drag paging (still off, spec 02 §9.3) |
| Sheets: bottom sheet (compact) and side sheet (medium/expanded) | Non-modal master-detail panels (possible later, §8.6) |
| Content frame, reading width, card grid, wide arrangement of the placeholders | Focus Flow on desktop (phase 4 decides; the shell here does not block it) |
| Stepped display type for screen titles and hero numbers | Fluid type for body text (body text never scales) |
| Hover, focus, keyboard, mouse, scrollbars; landscape phone; resize across tiers | PWA / standalone mode (phase 8) |
| **Phase-2 follow-up:** sheet open/close on browser back/forward (§2.2) | |

**Data model changes:** none. **RLS impact:** none. This spec makes no Supabase calls and touches no user data (§16).

**Delivery (recommendation for the main session):** §2.2 is a small phase-2 fix and goes on `feature/navigation` before phase 2 is released. Everything else is **phase 2b** on a new branch `feature/responsive`, which goes to `staging` and then `main` as usual.

---

## 2. Phase-2 findings from the iPhone test

### 2.1 Finding 1 – page ~1550 px wide, bar showed only "Today" ✅ fixed (aee0fd9)

**Cause:** `.shell` was a grid with an implicit `auto` column. An `auto` track grows to the min-content width of its items. Here that was the 300 % pager track plus the nowrap chip row on Me, so the column became about 1550 px wide. The bar (also a grid item) stretched with it, which pushed Crew and Me off-screen.
**Fix (already on the branch, verified at 390 and 1440 px):** `grid-template-columns: minmax(0, 1fr)` and `.shell > *, .pager-panel { min-width: 0 }`.

**Remaining risks** (handled in this spec, no extra work on phase 2):

| Risk | Where it is handled |
|---|---|
| The new two-column shell (nav + main) must keep `minmax(0, 1fr)` for the main column | §4.2: every tier template uses `minmax(0, 1fr)` for `main` |
| Removing the `#root` 480 px cap would let anything wide grow the page | §4.1: no `auto` tracks anywhere in the shell; acceptance checks `scrollWidth === innerWidth` in every tier (§17) |
| Future content with fixed widths (charts, tables) | Rule for all later specs: content never sets a fixed width above **320 px**. SVG charts use `width: 100%` plus a `viewBox` |
| The hidden bottom bar measures 0 px on wide tiers | §15: `BottomBar` skips rendering the pill while its width is 0 |

### 2.2 Finding 2 – a right-edge swipe brings the closed sheet back

**What happens.** Open a sheet: MOVA pushes `/me/demo/settings` (spec 02 §2.2). Close it in the app: MOVA calls `history.back()`. The browser now sits on `/me` **with a forward entry** `/me/demo/settings`. A swipe from the right edge is Safari's "forward". Safari slides its stored snapshot of that entry (the open sheet) in from the side. When the gesture ends, `popstate` fires, and MOVA plays its own open animation on top. One gesture produces two animations from two directions, and the sheet "arrives sideways". That is what the user found odd.

**What the platform allows (checked):**

| Idea | Possible? | Result |
|---|---|---|
| Delete the forward entry | **No.** Neither the History API nor the Navigation API can remove entries. Only a new `pushState` truncates the forward list | – |
| Close with `replace` instead of `back()` | Yes | The history becomes `[/me, /me]`. The next back press does visibly nothing (a dead entry). Worse than today |
| Close with `back()`, then `pushState(/me)`, then `back()` again | Technically yes | Three async history steps. The forward entry becomes a copy of `/me`, so a forward swipe slides in an identical page. Fragile, flickers on slow devices, and still shows Safari's swipe. Rejected |
| Mark the entry as "closed" (`replaceState` before `back()`), and on forward show the tab instead and replace the URL | Yes | Safari's snapshot still shows the open sheet, which then vanishes. Leaves a dead back entry. Rejected |
| Do not push sheets at all | Yes | No forward entry ever, but back and the left-edge swipe no longer close a sheet: they leave MOVA. Breaks spec 02 §2.2. Rejected |
| Detect whether the **browser already animated** the history step | **Yes:** `PopStateEvent.hasUAVisualTransition` is `true` after Safari's edge swipe (and the macOS trackpad swipe). Supported since Safari 18 / iOS 18 (all iOS browsers use WebKit) and Chrome 118, and in recent Firefox | MOVA can skip its own animation exactly when the browser already did one |
| Remove the edge swipes | Only in standalone mode (installed PWA, phase 8). Safari's back/forward edge gestures cannot be disabled in a web page | – |

**Decision (recommended, confirm in §19 Q3):** keep the model (push on open, `back()` on close; forward re-opens the sheet, because that is what "forward" means in a browser), but **never animate twice**:

| Change | In-app (✕, Esc, scrim, drag) | Pop, browser animated (`hasUAVisualTransition === true`) | Pop, browser did not animate (`false`: back/forward buttons, Alt+←) | Pop, unknown (property missing) |
|---|---|---|---|---|
| Sheet opens | slide (§8.4) | **instant** (matches Safari's snapshot) | slide | fade, `fast` |
| Sheet closes | slide / continue the drag | **instant** | slide | fade, `fast` |
| First load / deep link | slide (spec 02 §2.4, unchanged) | – | – | – |

- With this, the right-edge swipe shows only Safari's own movement, and the real sheet is already in place when the snapshot lands. With the back/forward **buttons**, the sheet slides up or down from the bottom (from the right on wide tiers), like any in-app open or close.
- Reduced motion: "slide" becomes the opacity fade (`fast`, `snappy`, as before); "instant" stays instant.
- This **amends spec 02 §6.2, §6.4 and M10** (back/edge-swipe used a fade in every case). The pager's tab changes on pop stay instant (spec 02 §2.3), so nothing changes there.

**How it is wired** (details in §15):
- `src/app/historyTransition.ts` installs **one** `popstate` listener in `main.tsx`, **before** React renders, so it fires before React Router's listener. It stores `'browser' | 'none' | 'unknown'` from `event.hasUAVisualTransition` (checked with `'hasUAVisualTransition' in event`).
- `SheetHost` reads that value only when a sheet appears or disappears **without** a `closeIntent` and not on the first render (that is a pop). The value is not reset after reading: StrictMode renders twice, and only pops ever read it.

**Device check (§17):** if Safari reports `false` after an edge swipe on the test iPhone, we would see a double animation again. In that case report back. The fallback is "pop = instant in every case" (one line in `SheetHost`).

---

## 3. Layout tiers & breakpoints

### 3.1 Tiers

| Tier | Media query | Typical devices | Navigation | Paging | Sheets |
|---|---|---|---|---|---|
| **compact** (default) | everything that is not medium | iPhone portrait (375–440), **iPhone landscape** (667–956 × 375–440), iPad mini portrait (744), split-view slices, narrow or very short desktop windows | Bottom bar | **swipe** + bar | Bottom sheet |
| **medium** | `(min-width: 768px) and (min-height: 500px)` | iPad portrait (820/834), iPad landscape (1133–1194), small laptops 1024–1279 | Rail (left, 88 px) | **static** (no swipe) | Side sheet |
| **expanded** | `(min-width: 1280px) and (min-height: 500px)` | Laptops 1280+, desktop 1440/1920/2560 | Sidebar (left, 256 px) | **static** | Side sheet |

**Why the height condition.** A phone in landscape is 844–956 px wide, which is above 768, but only 375–440 px tall. Without `min-height: 500px` it would jump to the rail layout on rotation and lose swipe paging mid-session. With the condition, **the phone always stays compact**: rotating keeps the same app, the same bar and the same gestures (§11). iPad heights (≥ 744) and desktop windows pass easily. A desktop window shorter than 500 px falls back to compact, which is acceptable for such a small window.

**Why 1280 and not 1024 for the sidebar.** A 256 px sidebar plus a useful content area needs about 1100 px. At 1024–1279 the 88 px rail leaves 936–1191 px for content. The sidebar would leave only 768–1023.

**Zoom.** Breakpoints are in CSS px, so browser zoom moves through the tiers. A 1280 px window at 200 % zoom is 640 CSS px, which is compact. At 400 % zoom a 1280 window is 320 CSS px: compact, with no horizontal scrolling (WCAG 1.4.10 Reflow, checked in §17).

### 3.2 One source for the queries (CSS + TS)

Media queries cannot read CSS variables, so the queries are written twice, like the motion tokens (`--dur-*` ↔ `motion.ts`):

- **CSS** (`src/styles/index.css`), as Tailwind custom variants:
  ```css
  @custom-variant medium (@media (min-width: 768px) and (min-height: 500px));
  @custom-variant expanded (@media (min-width: 1280px) and (min-height: 500px));
  @custom-variant short (@media (max-height: 499px));
  ```
  Plain `@media` blocks in `tokens.css` use the same literal values, with a comment "keep in sync with src/lib/layout.ts".
- **TS** (`src/lib/layout.ts`, new):
  ```ts
  export const LAYOUT_QUERY = {
    medium: '(min-width: 768px) and (min-height: 500px)',
    expanded: '(min-width: 1280px) and (min-height: 500px)',
  } as const
  export type LayoutTier = 'compact' | 'medium' | 'expanded'
  export function getLayoutTier(): LayoutTier        // reads matchMedia now
  export function useLayoutTier(): LayoutTier         // useSyncExternalStore on both queries, like useReducedMotion
  ```
- `/dev/ui` shows the current tier and checks that the CSS and TS queries agree (a hidden probe element styled by the CSS variants, compared with `getLayoutTier()`).

**Rule:** layout (what goes where, sizes, visibility) is **CSS only**. JS reads the tier only for **behaviour**: pager mode, sheet presentation and axis, sheet drag on/off, and focus hand-over. No component is mounted or unmounted because of the tier (§12).

---

## 4. Shell layout per tier

### 4.1 `#root`

`#root` loses `max-width: var(--column-max)` and `margin-inline: auto` and its `min-height` becomes `100svh` (document scroll: `svh` never relayouts while Safari's toolbar moves, spec 02 §3.6). The 480 px cap moves **into** the layout: compact panels cap their content at `--content-max` (= 480 px in compact, §6.1). `/dev/ui` keeps its look by wrapping its page in its own `max-w-[var(--column-max)] mx-auto` container (§15).

### 4.2 Grid per tier

```
compact                       medium                                  expanded
┌────────────────────┐        ┌──────┬──────────────────────────┐     ┌────────────┬──────────────────────────────────┐
│ main (pager)       │        │ rail │ main (one area)          │     │ sidebar    │ main (one area)                  │
│  content ≤ 480,    │        │ 88px │  content ≤ 720, centered │     │ 256px      │  content ≤ 1120, centered        │
│  centered          │        │      │                          │     │ MOVA       │                                  │
│                    │        │  ○   │                          │     │ ▌TODAY     │                                  │
│                    │        │ TODAY│                          │     │  CREW      │                                  │
├────────────────────┤        │  ○   │                          │     │  ME        │                                  │
│ bottom bar         │        │ CREW │                          │     │            │                                  │
└────────────────────┘        └──────┴──────────────────────────┘     └────────────┴──────────────────────────────────┘
```

| | compact | medium | expanded |
|---|---|---|---|
| `.shell` display | block (`min-height: 100svh`) | grid | grid |
| `grid-template-areas` | – | `"nav main"` | `"nav main"` |
| `grid-template-columns` | – | `var(--rail-w) minmax(0, 1fr)` | `var(--sidebar-w) minmax(0, 1fr)` |
| `grid-template-rows` | – | none (auto: the row is as tall as the active panel) | same |
| Side nav | `display: none` | rail (sticky, §5.2) | sidebar (sticky, §5.3) |
| Bottom bar | `position: fixed` at the bottom (spec 02 §3.5) | `display: none` | `display: none` |

**Amended (document scroll):** the **document scrolls on every tier** (spec 02 §3). `.shell` has `min-height: 100svh` and no fixed height and no `overflow`. The grid row has no fixed height, so the document is as tall as the active panel. The nav column stretches over the whole row (`align-items: stretch` is the grid default), and the nav inside it is sticky (§5.2).

### 4.3 DOM order and landmarks

```tsx
<div className="shell">
  <SideNav />            {/* grid-area: nav. Before main, so Tab order = visual order on wide tiers */}
  <Pager … />            {/* its viewport becomes <main> (new landmark), grid-area: main */}
  <BottomBar />          {/* position: fixed (spec 02 §3.5). After main, so Tab order = active panel → bar */}
</div>
<SheetHost … />
```

- Both navs are always mounted. The hidden one has `display: none`, so it is out of the accessibility tree and the Tab order. Only one `<nav aria-label="Main">` is ever exposed.
- Each nav gets `data-nav="bar"` or `data-nav="side"`. Code that looks for "the main nav" (`AppShell` focus-follow, spec 02 §9.1) selects by tier: `nav[data-nav="${tier === 'compact' ? 'bar' : 'side'}"]`. Today's `MAIN_NAV_SELECTOR` would find the first nav in the DOM, which can be the hidden one.

---

## 5. Navigation per tier

### 5.1 Compact: bottom bar (spec 02 §5, unchanged except two details)

- **Bar items are capped:** `.bar-items { max-width: var(--column-max); margin-inline: auto; }`. On a 744 px iPad mini or a 900 px landscape phone the three items stay together (≈ 160 px each), instead of spreading 300 px apart. The bar background and the top hairline stay full-width.
- **Short variant** (landscape phone, §11): `--bar-h` is 48 px, and icon and label sit **side by side** (`flex-direction: row; gap: 8px`), as in iOS compact tab bars. 48 px is still the minimum touch target. The pill geometry needs no code change: it uses the same 6 / 4 px insets, so it becomes 40 px tall.
- **Hover** (fine pointer only, e.g. a narrow desktop window): inactive link color `--text-mid` → `--text-hi`, `fast` `ease`.

### 5.2 Medium: rail

| Part | Value |
|---|---|
| Container | Two elements (amended for document scroll). **Outer** `<div class="side-nav-col">` = the grid item in area `nav`. It stretches over the whole document height and carries the 1 px `--line` right border, so the border never ends early. **Inner** `<nav aria-label="Main" data-nav="side" class="side-nav">`: `position: sticky; top: 0; height: 100svh;`, width `--rail-w` (88 px), `--bg`, `padding-block: max(env(safe-area-inset-top), 16px) max(env(safe-area-inset-bottom), 16px)`, `padding-left: env(safe-area-inset-left)`. `svh`, not `dvh`: if iPad Safari's toolbar collapses, the vertically centered items must not shift. `position: sticky` and not `fixed`, so the nav stays in the grid and needs no extra offset for the main column |
| Wordmark | "MOVA" at the top, `type-display-xs` (24 px Bebas, the Bebas minimum), `--text-hi`, centered. Plain text (`<p>`), not a link and not a heading |
| Items | The three links, stacked and **vertically centered** in the rail (reachable with the thumb when an iPad is held in landscape). Each item is 72 × 72 px (`--rail-item-h`), centered in the rail, gap 8 px. Icon 24 px over the label (`type-label`), gap 4 px, the same icons as the bar |
| Active | Pill: the link itself gets `--surface-2` background, radius `--radius-m`, icon + label `--text-hi`, `aria-current="page"` |
| Inactive | No fill, `--text-mid` |
| Hover (fine pointer) | `--surface-1` background, `--text-hi`, `fast` `ease` (background-color and color only) |
| Press | Opacity 0.7 on `:active` (same as the bar, spec 02 §5.5), no scale |
| Never | Chalk fill, gold, a moving indicator (see §5.5) |

### 5.3 Expanded: sidebar

| Part | Value |
|---|---|
| Container | Same two elements and classes as the rail (sticky, `100svh`), width `--sidebar-w` (256 px), `padding: max(env(safe-area-inset-top), 32px) 16px 32px max(env(safe-area-inset-left), 16px)` |
| Wordmark | "MOVA" in `type-display-s` (32 px Bebas), `--text-hi`, left-aligned with the item labels, 32 px above the first item |
| Items | **Top-aligned** list (mouse users read from the top). Each row is a full-width link of height `--nav-row-h` (56 px), `padding-inline: 16px`, radius `--radius-m`, gap 8 px between rows (room for the 3 px-offset focus ring). Icon 24 px + label, gap 16 px |
| Label | **Big type:** `type-display-s` (32 px Bebas, uppercase): TODAY, CREW, ME. The navigation *is* the typography, as in reference image 2. 32 px is above the 24 px Bebas minimum, so it is a display use, not a small label |
| Active / inactive / hover / press | Same as the rail (§5.2): `--surface-2` pill + `--text-hi` vs `--text-mid`; hover `--surface-1`; press opacity 0.7 |
| Bottom of the sidebar | Empty in this spec. Reserved for the signed-in user (avatar + name) in phase 3 |

Rail and sidebar are **one component** (`SideNav`) with one markup. CSS switches the density by tier: the label class changes via `medium:type-label expanded:type-display-s`, and the item direction via `flex-col` / `expanded:flex-row`.

### 5.4 Switching areas on wide tiers (pager `static` mode)

On medium and expanded, Today/Crew/Me **stay three routes shown one at a time** (decided, confirm in §19 Q1). The pager component stays the only owner of the three panels and switches to `static` mode:

| Source | Behaviour | Animation |
|---|---|---|
| Click/tap on a side-nav link (`tap`) | The incoming panel becomes visible | Incoming panel opacity 0 → 1, `fast` 160 ms, `snappy` (the existing reduced-motion tap path, spec 02 M3). **Kept under reduced motion** (opacity only) |
| ← / → keys, a link activated by keyboard (`key`) | Instant | none (keyboard actions never animate) |
| Back/forward, first load (`pop`, `initial`) | Instant | none |
| Click on the active link | Scrolls the document to the top (spec 02 §5.6) | native smooth scroll; `auto` under reduced motion or from the keyboard |

**Why no slide on wide tiers:** the nav is vertical, so a horizontal slide would contradict where the items sit. Desktop users switch areas often with a mouse, so the switch must feel instant. A 160 ms fade only prevents a hard cut.

**Static mode mechanics** (`[data-mode="static"]` on the viewport):
- The track drops its transform (`gsap.set(track, { clearProps: 'transform' })`) and becomes `grid-template-columns: minmax(0, 1fr); width: 100%; will-change: auto`. All three panels sit in the same cell (`grid-area: 1 / 1`). The panels' `y` offsets are cleared too. Sticky elements inside a panel (Today's aside) then have no transformed ancestor.
- Inactive panels keep `inert` and the zero-height rule (spec 02 §3.2), and also get `visibility: hidden`, so nothing hidden is painted over the active panel. Only the active panel sets the document height.
- **Scroll positions per area work exactly as on the phone:** every switch runs the same swap (spec 02 §3.3: save the outgoing position, `scrollTo` the saved position of the incoming one, before paint). Only then does the 160 ms fade start, so the fade shows the incoming area already at its own position.
- Pointer gestures are off, **even for touch** (iPad). On wide tiers there is one navigation model: the side nav. The pager's `onPointerDown` returns early when the mode is `static`.
- The progress store is set to the committed index immediately, so the (hidden) bar is correct after a resize back to compact.

### 5.5 Indicator motion on wide tiers

The active pill **does not travel** between rail/sidebar items. It changes in the same frame as the click. Reasons: no swipe progress needs tracking there; area switches happen tens of times per session; and with a mouse a moving pill only adds delay (Emil: frequent actions get little or no animation). The bar's clip-path layer (spec 02 §5.4) stays compact-only.

### 5.6 Gestures and their button alternatives (all tiers)

| Action | compact | medium / expanded |
|---|---|---|
| Switch area | Swipe (touch/pen) · bar link · ← / → | Side-nav link · ← / → |
| Scroll an area to the top | Tap the active bar link | Click the active side-nav link |
| Open a sheet | Tap a card/row | Click/tap a card/row · Enter/Space on it |
| Close a sheet | Swipe down · ✕ · scrim tap · Esc · back / left-edge swipe | ✕ · scrim click · Esc · back (button, Alt+←, trackpad swipe) |

No gesture exists only on wide tiers, so no new button alternative is needed.

---

## 6. Content width & grids

### 6.1 Content frame

Every panel wraps its content in one frame (new utility `panel-frame`):

```css
@utility panel-frame {
  width: 100%;
  max-width: var(--content-max);
  margin-inline: auto;
}
```

The panel keeps `px-safe` (now tiered through `--page-x`, §14) and `pt-safe` (now tiered through `--page-top`, §14). The **document** is the scroller (spec 02 §3), so on desktop the scrollbar sits at the window's right edge and the mouse wheel works anywhere, including over the side margins and the side nav.

| Token | compact | medium | expanded |
|---|---|---|---|
| `--content-max` | 480 px (`var(--column-max)`) | 720 px | 1120 px |
| `--page-x` | 20 px | 32 px | 48 px |
| `--page-top` | 12 px | 32 px | 48 px |
| `--stack-gap` | 12 px | 16 px | 16 px |

- **Reading width:** running text (body paragraphs, the `Filler`, later notes and descriptions) gets `max-width: var(--measure)` (`36rem` = 576 px ≈ 70 characters of `body-m`). Bebas headlines may span the full frame.
- **Primary buttons** stay `w-full` **of their column**, never of a frame wider than `--aside-w`. A 1000 px chalk slab would break the glare rule (spec 01 §3.2.1 #11). §6.3 puts Today's CTA into the 320 px aside.

### 6.2 Card grid

New utility `card-grid` for any list of equal cards (Crew members, recent workouts, Me rows):

```css
@utility card-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(var(--card-min), 100%), 1fr));
  gap: var(--stack-gap);
}
```

`--card-min` = 280 px. The `min(…, 100%)` keeps a single column on a 320 px screen without overflow. The result is 1 column on phones, 2 at medium (720 → 2 × 280 + 16 = 576), and 3 at expanded with a 1120 frame (3 × 280 + 32 = 872; 4 would need 1168). Card heights in one row stretch to match (grid default). That is fine for placeholders, and later specs can opt out.

### 6.3 Wide arrangement of the placeholder panels

These only show that the grid works. The real layouts belong to phases 4–6, and those specs must state their compact **and** wide arrangement.

| Panel | compact (unchanged) | medium / expanded |
|---|---|---|
| **Today** | Stack: header, ring card, START WORKOUT, RECENT list | Header full width. Below it a two-column grid `grid-template-columns: var(--aside-w) minmax(0, 1fr)` with gap `--section-gap`. **Left (aside, `position: sticky; top: var(--page-top)`, sticking to the document while the right column scrolls; works because the viewport is `overflow: clip`, not a scroll container, and static mode clears all transforms):** ring card + START WORKOUT (`l`, full width of the 320 px aside; still the only chalk fill in the view). **Right:** "RECENT" + the 12 cards in a `card-grid`: 1 column at medium, and **2 columns from a window width of about 1300 px** (amended after review 03, deviation 3). At exactly 1280 the right column is about 561–576 px wide (1280 − 256 sidebar − 2 × 48 page-x − 320 aside − 32 gap, minus a classic scrollbar gutter of about 15 px). Two columns need 2 × 280 + 16 = 576 px, so 1280 gets 1 column with classic scrollbars and 2 with overlay scrollbars (macOS default). Both are fine. `--card-min` stays **280 px** (touch-sized cards); the grid is not tuned to hit 2 columns at 1280 |
| **Crew** | Stack of 12 rows | Header, then the 12 rows in a `card-grid` (2 / 3 columns). Still alphabetical, no ranking |
| **Me** | Avatar + YOU, horizontal chip scroller, rows | Header row: avatar `xl` left of "YOU" / "@you". **Chips wrap** (`medium:flex-wrap`, no horizontal scrolling, `data-pager-ignore` stays harmless). Rows in a `card-grid` |
| `Filler` | as is | `max-width: var(--measure)` |

---

## 7. Typography scaling

**Decision (confirm in §19 Q4):** Bebas scales **in steps, only for two roles**. Everything else stays fixed.

| Style | compact | medium | expanded | Why |
|---|---|---|---|---|
| `type-display-title` (**new**, screen titles: TODAY, CREW, YOU) | 64 px (4rem) | 80 px (5rem) | 112 px (7rem) | On a 1120 px frame a 64 px title looks timid. The "Not Boring" voice needs the title to own the page. 112 px "TODAY" is ≈ 250 px wide and ≈ 140 px tall with padding: about 15 % of a 900 px laptop height |
| `type-display-hero` (single hero number, Wrapped) | 144 px | 144 px | 192 px (12rem) | Standalone moments can grow. Medium keeps 144, because an iPad portrait frame is only ≈ 690 px wide |
| `display-xl`, `display-l`, `display-m`, `display-s`, `display-xs` | fixed | fixed | fixed | Used in lockups and components with fixed geometry (StatLockup: number height = label stack; stepper; hold-to-log "LOG"). Scaling them would break those alignments |
| All Plus Jakarta styles | fixed | fixed | fixed | Body text is read at the same size everywhere; 15–17 px is right on desktop too |

- `type-display-title` = `type-display-l` with `font-size: var(--fs-display-title)`: line-height 0.88, tracking 0, `text-box` trim, tabular numbers, uppercase.
- `type-display-hero` changes from `font-size: 9rem` to `font-size: var(--fs-display-hero)`.
- **Stepped, not fluid.** `clamp()` with `vw` would read the window width, but the frame width depends on the sidebar, so the title size would drift with the window. Steps are predictable and testable.
- The three panel `<h1>` switch from `type-display-l` to `type-display-title` (identical on the phone).
- `text-wrap: balance` is not needed (one word). Long future titles: their spec must check 112 px at 1120 px.

---

## 8. Sheets per tier

### 8.1 Presentation

| | compact: **bottom sheet** (spec 02, unchanged) | medium / expanded: **side sheet** (new) |
|---|---|---|
| Position | Bottom, centered, width ≤ `--column-max` | **Right edge**, inset `--sheet-inset` (12 px) from top, right and bottom (+ safe areas) |
| Size | Hugs content, max height `100dvh − top inset − 12 px` | Width `--sheet-side-w` (480 px), capped at `calc(100vw − 2 × var(--sheet-inset))`. Height: full (`100dvh − 2 × inset`), **not** hugging. A detail view gets a stable column, and short content does not look like a toast |
| Shape | `--radius-xl` top corners, `::after` extension below | `--radius-xl` on **all** corners (a floating panel), no `::after` |
| Grabber | Yes | **No** (no drag on wide tiers) |
| Header, body | Title `title-m`, ✕ 48 px ghost; scrolling body | Same. The sheet content renders at phone width unchanged: no sheet needs its own wide design |
| Scrim | `--scrim`, tap = close | Same (modal) |
| Drag to dismiss | Touch/pen (spec 02 §6.5) | **Off**, even on touch (`drag={tier === 'compact'}`) |
| Focus, trap, Esc, scroll lock | Native `<dialog>` + `showModal()`; document scroll lock via `lockDocumentScroll()` (spec 02 §6.7, amendment 2) | Identical |
| Grain | Own grain layer in the top layer | Identical |

The side sheet is the recommendation (confirm in §19 Q2): the list you came from stays visible next to it; long details (later: workout detail, exercise chart, settings) get the full height; and phone-designed sheet content works without changes. The Flip shared-element API (spec 02 §6.10) keeps working: card → side sheet is a horizontal move.

### 8.2 Implementation shape

`SheetShell` gets `presentation: 'bottom' | 'side'` (default `'bottom'`, so `/dev/ui` keeps working). The value goes into `data-presentation` on the `<dialog>`, and CSS does the layout:
- `bottom`: today's classes (`open:items-end`, centered panel).
- `side`: `open:justify-end open:items-stretch`, panel padding/margin from `--sheet-inset`, the right radius, the grabber and `::after` hidden.
The **same dialog element** stays mounted across a presentation change (§12). That keeps focus and typed text.

### 8.3 Motion axis

All movement keeps using px (spec 02 §6.4): `y` for bottom, **`x` for side**. The travel distance is the panel's own size: `panel.offsetHeight` for bottom; `panel.offsetWidth + inset` for side (so it fully clears the screen edge).

### 8.4 Animations

| Moment | Bottom (spec 02, unchanged) | Side (new) | Reduced motion (both) |
|---|---|---|---|
| Open (in-app, deep link, pop without browser animation) | panel `y: h → 0`, `slow` 0.40 s `drawer`; scrim + grain opacity 0 → 1, `slow` `snappy` | panel `x: w + inset → 0`, `slow` 0.40 s `drawer`; scrim + grain the same | panel + scrim + grain opacity 0 → 1, `fast` `snappy`, no travel |
| Close (✕, Esc, scrim, pop without browser animation) | panel `y → h` from the current `y`, `exit` 0.28 s `drawer`; fades the same | panel `x → w + inset` from the current `x`, `exit` 0.28 s `drawer`; fades the same | opacity → 0, `fast` |
| Pop, browser already animated | **instant** (§2.2) | **instant** | instant |
| Pop, support unknown | opacity, `fast` `snappy` | same | same |
| Content swap (sheet → sheet) | body opacity, `fast` | same | same |

No new durations or eases. The drawer curve does most of its travel in the first third, so 0.40 s reads quickly with a mouse too. The exit is faster than the entry (0.28 vs 0.40), as in spec 02. The side sheet is not anchored to its trigger, so it slides from the screen edge, not from the card. Scale-from-origin is for popovers only.

### 8.5 Variant props (replaces spec 02's `closeVariant: 'slide' | 'fade'`)

```ts
export interface SheetShellProps {
  // … existing props
  presentation?: 'bottom' | 'side'            // default 'bottom'
  openVariant?: 'slide' | 'fade' | 'instant'  // default 'slide'
  closeVariant?: 'slide' | 'fade' | 'instant' // default 'slide'
}
```

`SheetHost` sets them by the table in §2.2, plus `presentation = tier === 'compact' ? 'bottom' : 'side'` and `drag = tier === 'compact'`.

### 8.6 Not in this spec

A **non-modal** master-detail side panel (the list stays clickable, and clicking another card swaps the sheet via spec 02 §6.1) would suit a desktop dashboard. It changes focus trapping, Esc handling and the pager lock, so it waits until a real feature needs it.

---

## 9. Input: hover, focus, keyboard, mouse, touch

| Topic | Rule |
|---|---|
| Hover | Always gated behind the existing `hover` custom variant (`(hover: hover) and (pointer: fine)`). New hover states: side-nav links (§5.2), bar links in narrow desktop windows (§5.1). Cards and buttons already have hover (spec 01) |
| Cursor | Fine pointer: `cursor: pointer` on enabled `a[href]`, `button`, `[role="button"]` (pressable cards are buttons). Disabled controls keep `cursor: default` (no `not-allowed`) |
| Focus | The global `:focus-visible` ring (2 px chalk, 3 px offset) everywhere, unchanged. Side nav and the sheet header must not clip overflow; the rail/sidebar padding and the 8 px gaps between items leave room for the ring |
| Tab order | Wide tiers: side nav → active panel. Compact: active panel → bar (spec 02). Both follow from the DOM order (§4.3). Inactive panels are `inert` in every mode |
| Arrow keys | ← / → switch areas on **all tiers**, with the same guards as spec 02 §9.1. Focus follows: if focus was on a nav link, focus the new active link **in the visible nav**; otherwise focus the new panel's `<h1>` |
| Keyboard scrolling | **Amended:** the document scrolls, so ↑/↓, Space, PageUp/PageDown, Home/End scroll the active area natively on every tier, wherever focus is (outside inputs). No custom key handler. ← / → never scroll sideways (the document has no horizontal overflow) |
| Mouse drag | Off on every tier (spec 02 §9.3). On wide tiers, text in panels can be selected with the mouse, since no gesture competes |
| Trackpad | Two-finger horizontal swipe = browser back/forward (not observed). With a sheet open it closes the sheet: Safari animates it, so `hasUAVisualTransition` makes our close instant (§2.2) |
| Touch on wide tiers | iPad and desktop touchscreens: tap works everywhere; swipe paging and sheet drag are off (§5.4, §8.1) |
| Scrollbars | **Amended:** the document scrollbar belongs to `html`. Fine pointer: `html` and the sheet body get `scrollbar-width: thin; scrollbar-color: var(--surface-3) transparent`. `html { scrollbar-gutter: stable }` (spec 02 §3.2) keeps the centered frame from shifting when you switch between a long and a short area, and when the sheet lock hides the scrollbar |
| Screen readers | One `Main` nav exposed at a time. New `<main>` landmark. Sheet: unchanged dialog semantics |

---

## 10. Grain & safe areas

**Grain:** unchanged except its height. There is one fixed, static full-screen layer over everything (spec 01 §4), and the sheet carries its own. With document scrolling it is `top: 0; height: 100lvh` instead of `inset: 0` (spec 02 §3.6), so no ungrained strip appears while Safari's toolbar collapses. Content scrolls under it; the layer itself never repaints. It needs no per-tier change, because it is a 160 px tile and its cost does not depend on the screen size. **Observe only (§17):** on a 1× desktop monitor the noise is physically coarser than on a 3× iPhone. If it looks too strong at 1920 × 1080 on 1×, report back. A possible fix is a token-only change (`--grain-opacity` under `(max-resolution: 1.5dppx)`) and needs the user's OK. It is not part of this spec.

**Safe areas:**

| Element | Rule |
|---|---|
| Panels | `px-safe` and `pt-safe` (now `max(env(safe-area-inset-*), --page-x / --page-top)`) in every tier |
| Bottom bar | `padding-bottom: env(safe-area-inset-bottom)`, `padding-inline: env(safe-area-inset-left/right)` (unchanged) |
| Rail / sidebar | Top and bottom insets as in §5.2/§5.3; left inset added to its left padding (iPad in Stage Manager or with an external display can report one) |
| Side sheet | Inset = `max(var(--sheet-inset), env(safe-area-inset-top/right/bottom))` per side |
| Bottom sheet | unchanged (`pb-safe`, max height below the top inset) |

---

## 11. Landscape phone (compact + short)

| Topic | Rule |
|---|---|
| Tier | compact (height < 500 px), so the pager swipes and the bar stays. Same model as portrait |
| Bar | `short` variant: `--bar-h: 48px`, icon beside the label (§5.1). Total with the home indicator: 48 + 21 = 69 px instead of 60 + 21 = 81 px. Still `position: fixed` (spec 02 §3.5); `--panel-end` follows `--bar-h` automatically |
| Toolbar | Safari shrinks its toolbar while the document scrolls. On a 390 px tall screen this matters most |
| Side insets | The notch side reports ≈ 47–62 px. `px-safe` and the bar's inline padding keep content and items out of it |
| Content | Capped at `--content-max` (480 px) and centered, so lines do not run 800 px wide. The pager **viewport stays full-width**, so swipes start anywhere and neighbours slide in from the screen edge |
| Swipe | Unchanged thresholds. The commit distance is 25 % of the viewport (≈ 211 px at 844 px). That is long, but a flick (≥ 400 px/s) commits at any distance, which is how most landscape swipes happen |
| Bottom sheet | Max height = the visible height minus the top inset (≈ 360 px). The header stays visible and the body scrolls. Acceptable for occasional use |
| Titles | `type-display-title` stays 64 px (compact). The header plus a card fit above the fold |

---

## 12. Resizing across tiers (rotation, window resize, split view)

Layout switches through CSS, so React does not remount anything. Behaviour switches through `useLayoutTier()`. **A tier change never animates.** It is a re-layout, not a navigation.

| Situation at the moment of the tier change | Behaviour |
|---|---|
| Idle | compact → wide: clear the track transform and the panels' `y` offsets, switch to `static`. wide → compact: `setTrackX(−index × width)` and re-apply the neighbours' `y` offsets (spec 02 §3.3) in a layout effect (before paint), `swipe` mode |
| Document scroll position | Kept by the browser for the active area; the content reflows, so the same `scrollY` may show slightly different content (normal web behaviour). Saved positions of the other areas are re-clamped at the next swap. No scroll correction, no animation |
| Sticky side nav ↔ fixed bottom bar | Pure CSS switch; neither element moves content (the bar is out of flow, and `--panel-end` changes with the tier) |
| **Mid-swipe** (`dragging-x`) | The gesture ends as `ignored`: no commit, no click suppression, `data-dragging` cleared. The tab stays the committed one. Then the idle rule above applies. Later pointer events of that touch are ignored until release |
| Mid-settle or mid-tap-slide | Kill the tween, then the idle rule (jump to the committed index). The URL was already committed at release/tap |
| Width change inside the same tier | Unchanged from spec 02 §4.7 (ResizeObserver realigns, in `swipe` mode only) |
| **Sheet open, at rest** | Same dialog, new presentation. `gsap.set(panel, { x: 0, y: 0, opacity: 1 })`; scrim + grain opacity 1. Focus, typed text and the body scroll position stay. The document scroll lock (spec 02 §6.7) stays as it is |
| Sheet opening (tween running) | Kill the tweens, set the open rest state as above |
| Sheet closing (tween running) | Kill the tweens and finish immediately: `dialog.close()`, `onExited()` (focus restore runs as usual) |
| **Sheet mid-drag** (compact → wide) | `drag` becomes false. `useSheetDrag` cleans up (kills tweens, drops the touch). `SheetShell` sets the open rest state. The sheet stays open. A drag that was past the dismiss threshold does **not** dismiss |
| Focus on a link in the nav that becomes hidden | After the tier change (effect on `tier`), if `document.activeElement` is inside a `display: none` nav, focus the same link in the visible nav. Otherwise focus would fall to `<body>` |
| Hover state on a hidden element | Irrelevant (not rendered) |
| Reduced motion toggled at the same time | Read at the next animation, as before |

---

## 13. Motion summary (new or changed in this spec)

| # | Animation | Trigger | Properties | Duration | Ease | Reduced motion |
|---|---|---|---|---|---|---|
| R1 | Area switch, wide tiers | Side-nav click/tap | incoming panel `opacity` 0 → 1 | `fast` 0.16 s | `snappy` | same (opacity is allowed) |
| R2 | Area switch, wide tiers | Keys, pop, initial | – | instant | – | instant |
| R3 | Side sheet open | `openSheet`, deep link, pop without browser animation | panel `x`, scrim + grain `opacity` | `slow` 0.40 s | panel `drawer`, fades `snappy` | opacity only, `fast` `snappy` |
| R4 | Side sheet close | ✕, Esc, scrim, pop without browser animation | panel `x` from current, scrim + grain `opacity` | `exit` 0.28 s | `drawer` | opacity only, `fast` |
| R5 | Sheet open/close after a browser-animated pop (both presentations) | Safari edge swipe, macOS trackpad swipe | – | instant | – | instant |
| R6 | Sheet open/close on a pop with unknown support | old browsers | panel + scrim + grain `opacity` | `fast` | `snappy` | same |
| R7 | Side-nav / bar-link hover | pointer enter | `color`, `background-color` | `fast` | `ease` | same (color only) |
| R8 | Side-nav / bar-link press | `:active` | `opacity` 1 → 0.7 | `fast` | `ease` | same |
| R9 | Tier change | resize / rotation | – | instant | – | instant |

Spec 02 M1–M14 stay valid on compact, with one change: M10 (fade on back) becomes R5/R6 plus "slide" for pops without browser animation (§2.2). Only `transform` and `opacity` are animated (plus spec 02's `clip-path` for the bar), and every GSAP path branches on `useReducedMotion()`. **No new motion tokens** in `motion.ts`.

---

## 14. Tokens (new and changed, exact values)

In `src/styles/tokens.css` (`:root`, layout group), with media-query overrides in the same file. The media-query values must match `src/lib/layout.ts`.

```css
:root {
  /* Layout – compact values (default) */
  --page-x: 20px;            /* unchanged value, now tiered */
  --page-top: 12px;          /* new: minimum top padding of a panel (pt-safe uses it) */
  --stack-gap: 12px;         /* unchanged value, now tiered */
  --column-max: 480px;       /* unchanged: compact content cap, bottom sheet width, /dev/ui column */
  --content-max: var(--column-max); /* new: content frame width (§6.1) */
  --measure: 36rem;          /* new: max width of running text (576px) */
  --card-min: 280px;         /* new: min card width in card-grid */
  --aside-w: 320px;          /* new: Today's summary column on wide tiers */
  --bar-h: 60px;             /* unchanged; 48px in the short variant */
  --panel-end: calc(var(--bar-h) + env(safe-area-inset-bottom) + 32px); /* spec 02 amendment 2: content end above the fixed bar */
  --rail-w: 88px;            /* new */
  --rail-item-h: 72px;       /* new */
  --sidebar-w: 256px;        /* new */
  --nav-row-h: 56px;         /* new: sidebar row height */
  --sheet-side-w: var(--column-max); /* new: 480px, side sheet width */
  --sheet-inset: 12px;       /* new: side sheet gap to the screen edges */

  /* Stepped display sizes (§7) */
  --fs-display-title: 4rem;  /* new: 64px */
  --fs-display-hero: 9rem;   /* new: 144px (was a literal in typography.css) */
}

/* Landscape phone and very short windows (keep in sync with src/lib/layout.ts) */
@media (max-height: 499px) {
  :root { --bar-h: 48px; }
}

/* medium */
@media (min-width: 768px) and (min-height: 500px) {
  :root {
    --page-x: 32px;
    --page-top: 32px;
    --stack-gap: 16px;
    --content-max: 720px;
    --panel-end: 32px;         /* no bottom bar on wide tiers */
    --fs-display-title: 5rem;  /* 80px */
  }
}

/* expanded */
@media (min-width: 1280px) and (min-height: 500px) {
  :root {
    --page-x: 48px;
    --page-top: 48px;
    --content-max: 1120px;
    --fs-display-title: 7rem;  /* 112px */
    --fs-display-hero: 12rem;  /* 192px */
  }
}
```

- `pt-safe` changes to `padding-top: max(env(safe-area-inset-top), var(--page-top))`. On compact the value is the same as today (12 px).
- **No new colors, eases or durations.**
- Breakpoints are not CSS variables (media queries cannot read them). They live in `index.css` (custom variants), in the `@media` blocks above and in `src/lib/layout.ts`. `/dev/ui` checks that they agree (§3.2).
- **Spec 01 amendments** (applied by the main session after approval): §5.2 "Mobile sizes are fixed (desktop is a centered column), so no fluid clamp" → "Sizes are fixed per tier; only `display-title` and `display-hero` step up (spec 03 §7)". §6.1 `--page-x`/`--stack-gap` → "tiered, spec 03 §14". §6.3 "A real desktop layout is out of scope" → "see spec 03".

---

## 15. Files & implementation notes (for the coder)

Implement in this order. Each step is one small commit and is testable on its own.

| # | File | Action | What |
|---|---|---|---|
| 1 | `src/app/historyTransition.ts` | **new** | `installPopProbe()` (one `popstate` listener; stores `'browser'` when `event.hasUAVisualTransition === true`, `'none'` when `false`, `'unknown'` when the property is missing) and `lastPopVisual(): 'browser' \| 'none' \| 'unknown'`. Short comment explaining why (Safari edge swipe already animated a snapshot) |
| 1 | `src/main.tsx` | change | Call `installPopProbe()` before `createRoot(...).render(...)`, so it runs before React Router's listener |
| 1 | `src/app/SheetHost.tsx` | change | Compute `openVariant`/`closeVariant` per §2.2: in-app close → `'slide'`; a change without `closeIntent` (not the first render) → map `lastPopVisual()`: `browser → 'instant'`, `none → 'slide'`, `unknown → 'fade'`. First render (deep link) → open `'slide'` |
| 1 | `src/components/SheetShell.tsx` | change | `openVariant` / `closeVariant` with `'instant'` (show/hide at rest: `gsap.set` + `finish()`; no tween). Commit 1 ends here → **phase-2 fix, `feature/navigation`** |
| 1b | Document scroll | change | **Spec 02 amendment 2** (its §12.1 "Amendment 2 – file notes"), also on `feature/navigation`, before phase 2 is released. The popstate probe from step 1 also calls `snapshotActive()` first (spec 02 §3.3). Every later step assumes document scrolling |
| 2 | `src/lib/layout.ts` | **new** | `LAYOUT_QUERY`, `LayoutTier`, `getLayoutTier()`, `useLayoutTier()` (`useSyncExternalStore`, both queries; pattern of `useReducedMotion`) |
| 2 | `src/styles/tokens.css` | change | §14 tokens and media blocks |
| 2 | `src/styles/typography.css` | change | `type-display-hero` uses `var(--fs-display-hero)`; new `type-display-title` (§7) |
| 2 | `src/styles/index.css` | change | `@custom-variant medium / expanded / short`; `#root` loses the max-width; `pt-safe` uses `--page-top`; `.shell` grid areas per tier (§4.2), `minmax(0, 1fr)` everywhere; `.bar-items` max-width; short-bar row layout; `.side-nav-col` + sticky `.side-nav` (`top: 0; height: 100svh`; rail + sidebar density by variant, §5.2); `[data-mode="static"]` rules (§5.4: one grid cell, inactive `visibility: hidden`, no transforms); `panel-frame` and `card-grid` utilities; fine-pointer cursor and `html` scrollbar rules (§9). The shell stays a block on compact; the grid applies only at medium+ (§4.2) |
| 3 | `src/app/navLinkClick.ts` | **new** | Extract the click handler from `BottomBar` (modifier keys pass through, `detail === 0` → `'key'`, active → `scrollToTop`) so `BottomBar` and `SideNav` share it |
| 3 | `src/app/SideNav.tsx` | **new** | `<nav aria-label="Main" data-nav="side">`, wordmark, three links with icons, `aria-current`. No second layer and no clip-path (§5.5) |
| 3 | `src/app/BottomBar.tsx` | change | `data-nav="bar"`; skip `render` while `barWidth === 0` (hidden on wide tiers); use `navLinkClick` |
| 3 | `src/app/AppShell.tsx` | change | Render `SideNav` before `Pager` (§4.3); pass `tier` where needed; the nav selector for focus-follow picks the visible nav (`data-nav`); effect on `tier`: move focus out of a now-hidden nav (§12) |
| 4 | `src/app/Pager.tsx` | change | Viewport element becomes `<main>`. New `mode` from `useLayoutTier()` (`compact → 'swipe'`, else `'static'`), kept in `latest`. `static`: `onPointerDown` returns early; `data-mode="static"` on the viewport; `clearProps: 'transform'` on the track; `clearProps: 'transform'` on the panels too; every switch runs the scroll swap (spec 02 §3.3) first, then `goTo('tap')` → set progress + incoming-panel fade (R1); key/pop/initial → instant. Mode change handling per §12 (end a drag as ignored, kill tweens, realign `x` and re-apply neighbour `y` offsets before paint). ResizeObserver realign only in `swipe` mode |
| 4 | `src/components/SheetShell.tsx` | change | `presentation` prop → `data-presentation` on the dialog; side layout classes (§8.2); axis `x` for side, `y` for bottom (§8.3); grabber and `::after` only for bottom; effect on `presentation` change per §12 (rest state, or finish if closing) |
| 4 | `src/app/SheetHost.tsx` | change | `presentation` and `drag` from the tier (§8.5) |
| 4 | `src/animations/useSheetDrag.ts` | change | When `enabled` turns false mid-drag, the cleanup also resets the internal `active` / touch state (it already kills tweens and removes listeners). No other change |
| 5 | `src/features/today/TodayPanel.tsx` | change | `<h1>` → `type-display-title`; `panel-frame`; wide two-column arrangement with a sticky aside (§6.3) |
| 5 | `src/features/crew/CrewPanel.tsx` | change | `type-display-title`; `panel-frame`; rows in `card-grid` |
| 5 | `src/features/me/MePanel.tsx` | change | `type-display-title`; `panel-frame`; header row on wide tiers; chips wrap at medium+; rows in `card-grid` |
| 5 | `src/features/placeholder/Filler.tsx` | change | `max-width: var(--measure)` |
| 5 | `src/features/dev-ui/StyleguidePage.tsx` | change | Wrap the page in `mx-auto max-w-[var(--column-max)]` (keeps its current look now that `#root` is uncapped); show the current tier + the CSS/TS breakpoint agreement check |
| 6 | `LINKS.md`, `docs/decisions.md`, `PLAN.md`, spec 01/02 notes | change | §18 (main session, after approval) |

**Notes:**
- `hasUAVisualTransition` may be missing from the project's TS DOM lib. Use `'hasUAVisualTransition' in event` and a narrow local type, not `any`.
- Do not use `display: none` to hide inactive panels in `static` mode. Their scroll positions now live in `scrollMemory`, but `display: none` would also unmount their layout (images re-decode, sticky elements and Flip measurements break). Use the zero-height rule + `visibility: hidden` + `inert` (§5.4).
- No element may become a scroll container just to make a layout work (`overflow: auto/hidden` on a wrapper around a panel). It would bring back the inner-scroll problem: Safari's toolbar would stop shrinking. Use `overflow: clip` where clipping is needed.
- No component may branch its **markup** on the tier. Only behaviour (pager mode, sheet presentation and drag, focus hand-over) reads `useLayoutTier()`. This keeps tier changes free of remounts (§12).
- Comments: one line on each tier rule in `index.css` explaining *why* (e.g. "min-height: a landscape phone must stay compact").

---

## 16. Data model & RLS

No changes. No Supabase calls, no user data. Phase 3 (auth) will add the signed-in user to the bottom of the sidebar (§5.3); that spec owns any data it needs.

---

## 17. Acceptance checklist

**Phase-2 fix (§2.2), iPhone Safari, staging**
- [ ] Open a sheet, close it with ✕, then swipe from the **right** edge: only Safari's swipe is visible; the sheet is simply there when it ends (no second slide, no fade).
- [ ] Open a sheet, swipe from the **left** edge: only Safari's swipe; the sheet is gone when it ends (no fade afterwards).
- [ ] Desktop Chrome/Safari: open a sheet, browser back button → the sheet **slides down**; forward button → it **slides up**. On wide tiers: slides out/in to/from the right.
- [ ] If an edge swipe still shows a double animation: report it (fallback in §2.2).

**iPhone portrait (Safari, staging)**
- [ ] Looks and behaves exactly like phase 2 (pager, bar, sheets, titles 64 px). No horizontal scrolling.
- [ ] `document.documentElement.scrollWidth === window.innerWidth` (Web Inspector console) on Today, Crew and Me.
- [ ] Document scroll (spec 02 amendment 2, full list in spec 02 §13): Safari's toolbar shrinks while scrolling; the fixed bar does not jump; each tab's scroll position survives switching; no jump at swipe release, bar tap or key switch; status-bar tap scrolls to the top; a sheet locks the page and the position is unchanged after closing.

**iPhone landscape**
- [ ] Still the bottom bar (48 px, icon beside label) and swipe paging, no rail.
- [ ] Nothing under the notch or the home indicator; content is a centered column.
- [ ] Rotate during a swipe and with a sheet open: no half-visible panel, the sheet stays open and usable.
- [ ] Scrolling shrinks Safari's toolbar; the 48 px bar stays at the bottom without jumping; the last card scrolls fully above it.

**iPad width (real iPad, or a desktop browser at 820 × 1180 and 1180 × 820)**
- [ ] Rail on the left with MOVA, the items vertically centered; no bottom bar.
- [ ] Touch swipe does **not** page; tapping rail items switches with a short fade.
- [ ] Each area keeps its scroll position when you switch back and forth; the fade shows the incoming area already at its own position (no jump after the fade).
- [ ] The rail stays put while the page scrolls (sticky), and its right border runs the full page height.
- [ ] Crew shows 2 columns of cards; Today shows ring + START WORKOUT on the left, recent cards on the right.
- [ ] A sheet opens as a side panel from the right, full height, with no grabber; no drag; ✕/scrim close it.
- [ ] Rotate the iPad with a sheet open: it stays open; the typed "Note" text stays.

**Desktop 1280 × 800 (Chrome and Safari)**
- [ ] Sidebar with MOVA and big TODAY / CREW / ME; title "TODAY" is 112 px.
- [ ] Hover on sidebar items and cards; pointer cursor on cards and links; focus ring visible on every item via Tab.
- [ ] Tab order: sidebar → active panel; ← / → switch instantly; Cmd/Ctrl-click opens a new browser tab.
- [ ] Today: the START WORKOUT button is no wider than the 320 px aside (no full-width chalk slab).
- [ ] Today's recent cards: 1 or 2 columns at exactly 1280 (depends on the scrollbar type, both correct); **2 columns from a window width of about 1300 px** (amended after review 03). Crew shows 3 columns at 1280.
- [ ] Wheel scrolling works anywhere, including the side margins and over the sidebar; the scrollbar is the window's own; Space/PageDown scroll without clicking into the page first.
- [ ] Scroll Today, switch to Crew and back: Today is where you left it. The sidebar and Today's left column (ring + START WORKOUT) stay sticky while the recent cards scroll.
- [ ] Open a sheet: the page behind does not scroll with the wheel, and the layout does not shift when the scrollbar is locked (stable gutter).
- [ ] Resize the window from 1400 down to 600 and back, including mid-sheet: the layout steps sidebar → rail → bar without a flash, a jump or losing focus; nothing animates during the resize.

**Desktop 1920 × 1080**
- [ ] Content frame 1120 px centered in the main area; Crew 3 columns; reading text ≤ 576 px wide.
- [ ] Grain looks right on a 1× monitor (observe only; report if too coarse).

**Accessibility**
- [ ] VoiceOver / screen reader: exactly one "Main" navigation and one `main` landmark at each size.
- [ ] Browser zoom 400 % at 1280 px: compact layout, no horizontal scrolling.
- [ ] Reduced motion: area switches on wide tiers fade; sheets fade instead of sliding; tier changes never animate.

**Code**
- [ ] No hex/rgb, px breakpoints, ms or cubic-bezier literals outside `tokens.css`, `index.css` variants, `layout.ts` and `motion.ts`.
- [ ] No markup branches on the tier (§15 note); `/dev/ui` shows matching CSS/TS tiers.
- [ ] No `auto` grid columns in the shell; every main column is `minmax(0, 1fr)`.
- [ ] No scroll containers around panels (`overflow: auto/hidden/scroll`); only `overflow: clip` (§15 note).

---

## 18. LINKS.md, decisions.md, PLAN.md updates (main session, after approval)

**LINKS.md:** no new pages or environments. Add one line under "Pages": *"All pages adapt to the screen: bottom bar on phones, rail on tablets (≥ 768 px), sidebar on desktops (≥ 1280 px). `/dev/ui` shows the current layout tier."*

**docs/decisions.md** (add after approval):
- Sheets on browser back/forward: no animation when the browser already animated (`hasUAVisualTransition`), slide otherwise; forward re-opens a closed sheet (spec 03 §2.2, §19 Q3).
- Three layout tiers: compact (< 768 px wide **or** < 500 px tall), medium (≥ 768), expanded (≥ 1280); landscape phones stay compact (spec 03 §3).
- Navigation: bottom bar (compact), rail (medium), sidebar with big Bebas labels (expanded); one area at a time on every tier; swipe paging only on compact (spec 03 §5, §19 Q1).
- Sheets: bottom sheet on compact, modal side sheet on medium/expanded, drag only on compact (spec 03 §8, §19 Q2).
- Content frame 480 / 720 / 1120 px, reading width 36rem, card grid min 280 px (spec 03 §6).
- Bebas steps only for screen titles (64 / 80 / 112) and hero numbers (144 / 144 / 192); all other type fixed (spec 03 §7, §19 Q4).

**PLAN.md:**
- §1 principle 1: "Main device: iPhone (iOS 26+). Desktop just has to work well." → "Main device: iPhone (iOS 26+). Tablet and desktop get their own layout (rail / sidebar, spec 03); the phone stays the reference."
- §6.1: "…by horizontal swipe **and** a minimal bottom bar…" → add: "On wider screens a rail (tablet) or sidebar (desktop) replaces the bar, and areas switch by click only (spec 03)."
- §6.2: add "Swipe paging exists only in the compact layout (phones, incl. landscape)."
- §14 roadmap: add the row "2b – Responsive | Tiers, rail/sidebar, side sheets, wide grids (spec 03) | Works on iPhone, iPad and desktop 1280/1920".

**Spec 02:** a note in its header: "§6.2, §6.4 (M10) and §9.3 amended by spec 03 §2.2 and §3–§8."

---

## 19. Open questions for the user

> Kurz auf Deutsch: vier Entscheidungen, jeweils mit meiner Empfehlung. Alles andere ist in der Spec entschieden. Antworten genügen als "Q1 A, Q2 A, …".

**Q1 – Navigation on large screens: how do Today / Crew / Me appear?**
- **A (recommended):** a rail on tablets and a sidebar with big TODAY / CREW / ME words on desktops. You see **one area at a time**, with more room (card grids, two columns on Today). URLs and the one-big-action-per-screen rule stay as they are, and every later feature only has to design one wide arrangement.
- B: on desktop (≥ 1280) all three areas side by side as a dashboard, each a phone-width column. You see everything at once, but each column stays narrow, the wide screen is used like three phones, and "one big action per screen" no longer holds.
- C: a top bar (MOVA + three words) over a centered column of about 720 px. The smallest change, but the desktop still feels like a big phone.

**Q2 – Sheets on large screens: how do details open?**
- **A (recommended):** a panel slides in from the right, full height, 480 px wide. The list you came from stays visible next to it, and phone sheet content works unchanged.
- B: a centered dialog (fades and grows slightly). Familiar, but long content (lists, charts) gets cramped and the context behind it is hidden.
- C: keep the bottom sheet, centered at the bottom as on the phone. Consistent, but a 480 px panel rising from the bottom of a 1920 screen looks lost.

**Q3 – After closing a sheet, a right-edge swipe (Safari "forward") brings it back. What should happen?**
Browsers cannot delete that forward entry; only the animation can be fixed (§2.2).
- **A (recommended):** forward keeps re-opening the sheet, but without our own second animation: after Safari's swipe the sheet is simply there. With the back/forward **buttons** it slides up and down from the bottom like a normal sheet.
- B: forward lands on the area without the sheet. Costs: Safari's swipe still shows the old sheet picture for a moment, and the back button then needs one extra press that does nothing visible.
- C: sheets stop creating history entries. No forward problem, but the back gesture no longer closes a sheet; it leaves MOVA.

**Q4 – Big titles on desktop: how big may TODAY / CREW / YOU get?**
- **A (recommended):** in steps: 64 px on the phone, 80 px on the tablet, 112 px on the desktop. Big and confident, and it still leaves room for content on a laptop.
- B: 64 px everywhere. Calm, but on a wide desktop the title looks small.
- C: even bigger, nearly filling the width (≈ 160–200 px). The strongest "Not Boring" look, but it pushes the content far down on laptops.

### Answers (user, 2026-12-16)
- Q1: **A** – rail (medium) / sidebar (expanded), one area at a time.
- Q2: **A** – side sheet from the right on medium/expanded.
- Q3: **A** – forward re-opens the sheet without a second animation (`hasUAVisualTransition`); buttons slide it.
- Q4: **A** – stepped display titles 64 / 80 / 112 px.
