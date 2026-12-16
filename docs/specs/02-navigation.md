# Spec 02 – Navigation (Phase 2)

> Status: **Approved by the user (2026-12-16).**
> **Amended after review 02 (2026-12-16):** these changes adopt the reviewed implementation and do not change the agreed behaviour. Affected sections: §4.1 (raw pointer events, `touch-action` on the panels, `touchmove` guard), §4.2 (`startX` rebase, click suppression from release), §4.7, §6.5 + §12.3 (velocity window anchored to the release) and §7 / §7.3 (Filler, no `pan-x` on the chip row). See `docs/reviews/02-navigation-review.md`.
> **Amendment 2 – document scroll (2026-12-16, user requirement after the iPhone test):** the scroll model of §3 is replaced. **The document scrolls**, so Safari's toolbar shrinks like on any website; panels are no longer scroll containers. This overrides §15 Q1 (answer A). Affected: §2.4, §3 (rewritten), §4.1, §4.7, §5.2, §5.6, §6.7, §11, §12.1, §13. Sheets on back/forward and wide layouts: amended by spec 03 (§2.2, §3–§8).
> Author: advisor · Date: 2026-12-16 · Sources: PLAN.md §1, §6, §10, §12, §14 · spec 01 (design system, implemented) · `docs/decisions.md` · `.claude/skills/emil-design-eng`, `review-animations`
> Resolves the `TODO(spec)` in PLAN §6.2: bottom bar design, swipe thresholds, transition animations.
> Open questions for the user are in **§15** (3 questions, each with a recommendation).

---

## 1. Goal & scope

**Goal:** the app gets its skeleton. Three main areas, **Today ⇄ Crew ⇄ Me**, sit side by side. You switch them by a horizontal swipe **or** by a bottom bar. Sub-screens open as **sheets** that close by swipe-down, a close button, Esc, a scrim tap or the browser back gesture. Every area has a real URL. Phase 2 is done when **swiping and the buttons work on the iPhone** (PLAN §14).

| In phase 2 | Out of phase 2 |
|---|---|
| Routes `/today`, `/crew`, `/me`, `/` redirect, sheet routes | Auth, route guards, `/login`, `/signup` (phase 3) |
| App shell: pager + bottom bar + sheet host | Real content of the three areas (phases 4–6) |
| Pager: swipe with axis lock, edge zone, rubber band, velocity-aware snap | Focus Flow swipe between exercises (phase 4, reuses the helpers from §12.3) |
| Bottom bar with live indicator | Flip shared-element transitions: **API defined in §6.10, not implemented** |
| Generic sheet system on `SheetShell`: drag-to-dismiss, URL-backed, one level | Sheet detents (half-height), nested sheets |
| Placeholder panels + one demo sheet to test everything on the iPhone | PWA / standalone mode (phase 8) |
| Keyboard (arrow keys), desktop column, reduced-motion variants | Mouse-drag paging on desktop (decided: off, §9.3) |

**Data model changes:** none. **RLS impact:** none. Phase 2 makes no Supabase calls; all panel content is static fake data from one module (§7).

---

## 2. Routes & URL model

### 2.1 Route table

| URL | Renders | Notes |
|---|---|---|
| `/` | redirect → `/today` (`<Navigate replace>`) | Today is home. `replace`, so `/` never sits in the history |
| `/today` | Shell, Today panel active | |
| `/crew` | Shell, Crew panel active | |
| `/me` | Shell, Me panel active | |
| `/:tab/demo` and `/:tab/demo/:param` | Shell with that tab active **plus** the demo sheet open | Phase-2 test sheet (§7.4). `:tab` is one of the three tabs |
| `/:tab/<unknown>` | redirect → `/:tab` (`replace`) | Unknown sheet path |
| `/<unknown>` | redirect → `/today` (`replace`) | Unknown tab. No 404 page in phase 2 |
| `/dev/ui` | Styleguide (lazy chunk), **outside the shell** | No pager, no bar. Unchanged from phase 1 |

Route declaration (React Router v8, declarative mode, in `src/App.tsx`):

```tsx
<Routes>
  <Route path="/dev/ui" element={<Suspense fallback={null}><StyleguidePage /></Suspense>} />
  <Route path="/" element={<Navigate to="/today" replace />} />
  <Route path="/:tab/*" element={<AppShell />} />   {/* validates :tab, else <Navigate to="/today" replace /> */}
</Routes>
```

`/dev/ui` is matched first because React Router ranks static segments above dynamic ones. `AppShell` reads `params.tab` and the splat `params['*']` (the sheet path). It does **not** use nested `<Routes>` for sheets, because a sheet must stay mounted while its exit animation runs after the URL has already changed (§6.3).

The existing `vercel.json` rewrite already makes reloads and deep links on every path work. No change.

### 2.2 History: tabs **replace**, sheets **push** (decided)

| Action | History op | Why |
|---|---|---|
| Swipe to another tab | `navigate(path, { replace: true })` | |
| Tap a tab in the bar | `navigate(path, { replace: true })` | Same as swipe. Swipe and tap must never behave differently |
| Arrow key ← / → | `replace` | |
| Open a sheet | `navigate('/<tab>/demo/…', { state: { sheet: true } })` (**push**) | So back / edge-swipe closes it |
| Close a sheet from inside the app | `navigate(-1)` if `location.state?.sheet === true`, else `navigate('/<tab>', { replace: true })` | The `else` branch covers deep links: there is no in-app entry below to go back to |

**Reasoning.** A tab bar is not a history. On iOS no native tab bar records tab switches. If tabs pushed, a few swipes back and forth would build a long chain of Today/Crew/Today/Me entries, and the back button (or the iOS edge swipe) would replay them one by one before it ever leaves. With `replace`:
- **Back closes a sheet** if one is open, which is the one thing users expect from back inside an app.
- With no sheet open, back leaves MOVA (to the previous site or the start page), like a native app.
- Every tab keeps a real, shareable, reloadable URL (PLAN §6.2 "routes stay real URLs").

Alternatives that were considered: "push for every switch" (history spam, see above) and "Android model: leaving Today pushes once, other switches replace, returning to Today goes back" (correct but complex state tracking for a small gain). Not chosen.

### 2.3 Navigation sources

Every tab change carries a **source**, which decides the animation (§4.6). It is passed in memory (a ref in the shell context), **not** in `history.state`, so it never survives a reload.

| Source | Trigger | Pager animation |
|---|---|---|
| `swipe` | The pager committed a swipe | The pager already runs its own settle tween; the route change does nothing |
| `tap` | Bar link click/tap (pointer) | Slide (§4.6) |
| `key` | Arrow key, or a bar link activated by keyboard (`event.detail === 0`) | **Instant** (keyboard actions never animate) |
| `pop` / `initial` | Browser back/forward, iOS edge swipe, first load, deep link | **Instant**. After an iOS edge swipe, Safari has already animated a snapshot, so a second slide would look like a glitch |

### 2.4 Deep links
- `/crew` opens the shell with Crew active, positioned **before first paint** (`useLayoutEffect`, no slide).
- `/me/demo/settings` opens Me **and** the sheet. The sheet plays its normal open animation (§6.4). Closing it uses the `replace` branch (§2.2), so the history becomes `/me`.
- Document title per tab: `Today · MOVA`, `Crew · MOVA`, `Me · MOVA`. With a sheet: `<Sheet title> · MOVA`.
- `history.scrollRestoration = 'manual'` (set once in `main.tsx`, unchanged by amendment 2). The browser must never restore a document scroll position on its own: MOVA restores per-tab positions itself (§3.3). A reload or deep link starts at the top.

---

## 3. Shell layout & scroll architecture (rewritten by amendment 2: document scroll)

> The original model ("the document never scrolls, each panel is its own scroll container", §15 Q1 A) is **superseded**. Reason: in Safari on the iPhone, the toolbar (bottom tab bar) only shrinks while the **document** scrolls, not when an inner `overflow` container scrolls. The user wants it to shrink like on any website.

```
document (html) scrolls ─────────────────────────────────────────────── window.scrollY
#root
└ .shell (min-height: 100svh)
  └ main.pager-viewport (overflow: clip, min-height: 100svh)
    └ .pager-track (grid, 3 columns, width 300%, translateX)
      ┌ panel today [data-active] ┐┌ panel crew ───────────┐┌ panel me ─────────────┐
      │ in flow: its height IS    ││ height: 0, content     ││ height: 0, content    │
      │ the document height       ││ overflows, translateY  ││ overflows, translateY │
      │                           ││ = scrollY − saved(crew)││ = scrollY − saved(me) │
      │ … padding-bottom: bar     ││ (clipped by viewport)  ││                       │
      └───────────────────────────┘└────────────────────────┘└───────────────────────┘
nav.bottom-bar  position: fixed; bottom: 0 (+ safe area)        z: --z-nav
.grain          position: fixed; top: 0; height: 100lvh        z: --z-grain
SheetHost → <dialog> in the top layer; document scroll locked while present (§6.7)
```

### 3.1 Decision and consequences

**The document scrolls. Only the active panel is in normal flow and sets the document height.** The two inactive panels stay mounted (React state, images and listeners survive). They sit in their own track columns beside the active one with **zero layout height**: their content overflows downwards and is clipped by the viewport. A vertical offset shows each one at its own saved position when it becomes visible during a swipe or a tap slide.

| Gained | Cost, and how it is handled |
|---|---|
| Safari's toolbar shrinks while scrolling (user requirement) | Fixed bottom bar must cope with the moving toolbar (§3.5) |
| Status-bar tap scrolls to the top natively | – |
| Native document momentum + bounce, as on any website; browser find, keyboard Space/PageDown scrolling work without focus tricks | Per-tab scroll positions must be saved and restored (§3.3) |
| | The neighbour must be shown at its own position during a swipe (§3.4) |
| | Sheets need a document scroll lock (§6.7) |
| | Safari's pull-to-refresh can now trigger at the top of the page (§3.6) |

### 3.2 CSS (`src/styles/index.css`)

| Selector | Rules | Why |
|---|---|---|
| `html`, `body` | **No** `height`, **no** `overflow`, **no** `overscroll-behavior`. `html { scrollbar-gutter: stable; }` | The document is the scroller. The gutter keeps desktop layouts from shifting by a scrollbar width when the sheet lock hides the scrollbar |
| `html` | **Never** `scroll-behavior: smooth` globally | Restores use `scrollTo({ behavior: 'instant' })`; a global smooth value would animate them |
| `.shell` | `min-height: 100svh;` (compact: plain block; wide tiers: grid, spec 03 §4.2). **Not** `height: 100dvh`, **not** `overflow: clip` | A fixed shell height would make it a viewport-sized box and stop the document from scrolling |
| `.pager-viewport` (a `<main>`, spec 03 §4.3) | `overflow: clip; overflow-anchor: none; min-height: 100svh; touch-action: pan-y pinch-zoom;` | `clip` on both axes: hides the neighbours sideways **and** cuts their overflowing content at the active panel's height, so inactive content never adds document height. `clip` is not a scroll container, so `position: sticky` inside still sticks to the document. `overflow-anchor: none`: Chrome's scroll anchoring must not "correct" the scroll position during a panel swap. `pinch-zoom` is newly allowed (zoom works with document scrolling) |
| `.pager-track` | `display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); align-items: start; width: 300%; will-change: transform;` | Each panel keeps its own column (its x position on the track). `align-items: start`, so a panel's height is its own content, not the row's |
| `.pager-panel` | `min-width: 0; touch-action: pan-y pinch-zoom; padding-bottom: var(--panel-end);` **no** `overflow`, **no** `height` | Panels are no longer scroll containers |
| `.pager-panel:not([data-active])` | `height: 0; padding-bottom: 0;` | Zero layout height: the row (and the document) is only as tall as the active panel. The content still paints (overflow is visible), and the viewport clips it |
| `[data-dragging]` rules | unchanged | |

**`data-active`** is rendered by React on the committed panel, together with `inert` on the others (§4.9). Tokens: `--bar-h: 60px` (unchanged) and new `--panel-end: calc(var(--bar-h) + env(safe-area-inset-bottom) + 32px)`, the content end above the fixed bar (spec 03 §14 sets it to `32px` on wide tiers, where there is no bottom bar).

**Rule for all later specs:** no `position: fixed` inside a panel. Panels sit inside transformed ancestors (track `x`, panel `y`), and a transform turns `fixed` into "relative to the panel". Overlays go to the top layer (`<dialog>`) or a portal outside `.shell`.

### 3.3 Per-tab scroll memory

New module `src/app/scrollMemory.ts` (no React state; plain module values):

```ts
export function setActiveTab(tab: TabId): void       // called only by the Pager's swap (below)
export function snapshotActive(): void               // saved[active] = window.scrollY
export function getSaved(tab: TabId): number         // 0 until visited
export function setSaved(tab: TabId, y: number): void
export function startTracking(): () => void          // one passive window 'scroll' listener: saved[active] = scrollY
```

**When positions are saved**
- Continuously: the passive `scroll` listener writes `saved[active]`. Status-bar taps, keyboard scrolling, find-in-page: all covered.
- **Synchronously before any commit**, because the listener may lag a frame: `goToTab()` calls `snapshotActive()` before `navigate()`; the pager calls it at the axis lock (§3.4); the popstate probe (spec 03 §2.2, installed in `main.tsx`) calls it first thing, before React Router reacts.

**The swap** (Pager, `useLayoutEffect` on the committed index, **every source**: swipe, tap, key, pop, initial). It runs after React has moved `data-active`/`inert` and **before paint**, so no frame shows an intermediate state:

```ts
setActiveTab(next)
window.scrollTo({ top: getSaved(next), behavior: 'instant' })
const y = window.scrollY                      // read back: the browser may have clamped it
setSaved(next, y)
gsap.set(panel[next], { y: 0 })
for (const i of inactive) gsap.set(panel[i], { y: y - getSaved(i) })
// only then: start the tap slide (§4.6) or let the running swipe settle continue
```

Why nothing jumps: before the swap, the incoming panel had the offset `scrollY_old − saved(next)`, so its content at `saved(next)` sat at the viewport top. After the swap it is in flow and the document is at `saved(next)`: the same content at the same place. The outgoing panel gets the mirrored offset, so it keeps showing exactly what it showed. Both happen in one layout effect.

**Clamping:** if an inactive panel's content got shorter while you were away, its saved value may exceed its new maximum. At the axis lock and in the swap, clamp each `saved(i)` to `max(0, panel[i].scrollHeight − window.innerHeight)` (`scrollHeight` still reports the content height of a zero-height panel).

**Initial load, deep link, reload:** all positions are 0; `scrollRestoration = 'manual'` keeps the browser from restoring anything.

### 3.4 During a swipe

- `pending` → **native document scroll wins** (unchanged). If Safari starts scrolling it sends `pointercancel` and the gesture is `ignored`.
- At the axis lock (`pending → dragging-x`): `snapshotActive()`, then set the neighbours' offsets from the **live** position: `gsap.set(panel[i], { y: window.scrollY − getSaved(i) })` (clamped, §3.3). The user may have scrolled since the last swap.
- While `dragging-x`: the non-passive `touchmove` listener on the viewport (§4.1 amendment) calls `preventDefault()`, which now stops the **document** from scrolling. The axis rule and "no vertical scroll while dragging-x" are unchanged.
- Release → `goToTab(target, 'swipe')` → the swap (§3.3) runs immediately (URL, `inert`, `data-active` and scroll position change at release, as before); the settle tween continues on the track `x`.
- A touch always stops document momentum first (native), so `scrollY` is stable during `dragging-x`.

### 3.5 Bottom bar: `position: fixed`

| Rule | Value |
|---|---|
| Position | `position: fixed; inset-inline: 0; bottom: 0; z-index: var(--z-nav);` |
| Height | `--bar-h` + `padding-bottom: env(safe-area-inset-bottom)`; `padding-inline: env(safe-area-inset-left/right)` (unchanged) |
| Background | Opaque `--bg` + 1 px `--line` top border (unchanged). Content now scrolls **under** the bar, so it must stay opaque. No `backdrop-filter`. On Safari 26, a fixed element at the bottom edge is sampled to tint the toolbar: an opaque `--bg` gives a seamless `--bg` tint |
| Content end | Every panel ends with `padding-bottom: var(--panel-end)`, so the last card scrolls fully above the bar |
| Moving toolbar | **No JS positioning** (no `visualViewport` tracking, no `bottom: calc(…)` updates). Safari moves fixed bottom elements together with its own toolbar while it collapses/expands; any script would lag a frame behind it and fight it |
| `touch-action: none` | Stays on the bar: a drag that starts on the bar neither scrolls the page nor rubber-bands |

**Known WebKit issues (observe on the device, §13):** reports for Safari 26 describe fixed bottom elements shifting a few px while the toolbar starts to collapse (WebKit bug 297779), and a fixed bar ending up offset after the software keyboard was dismissed (FB20249802). Neither can be fixed from the page without fighting Safari. If the iPhone test shows a visible jump, report it. The first fallback to try is `position: sticky; bottom: 0` for the bar as the last child of `.shell`. Expect it to behave about the same; it is a 3-line change.

### 3.6 Viewport units, rubber band, pull-to-refresh, grain

| Topic | Rule |
|---|---|
| `svh` | In-flow minimum heights (`.shell`, `.pager-viewport`). Never changes while the toolbar moves, so scrolling never triggers a relayout |
| `lvh` | The fixed grain layer: `position: fixed; top: 0; left: 0; width: 100%; height: 100lvh` instead of `inset: 0`, so no ungrained strip appears while the toolbar collapses (spec 01 §4 otherwise unchanged; still no repaint on scroll) |
| `dvh` | Only inside the modal sheet (`max-height: calc(100dvh − …)`), where the document is locked and the toolbar does not move |
| `vh` | Never |
| Rubber band | Native **document** bounce at both ends; `html`/`body` keep **no** `overscroll-behavior` (decisions.md, review N10). Panels have no `overscroll-behavior` any more (not scrollers). The sheet body keeps `overscroll-behavior: contain` |
| Pull-to-refresh | Safari reloads the page when you pull down hard at the top of a scrolling document. Accepted: a reload keeps the URL (tab, sheet), and in-progress workouts are kept in localStorage (PLAN §7.2). Observe on the device. If it fires by accident too often, the fix is `overscroll-behavior-y: contain` on `html`, which would need a user decision because it may also change the bounce |
| Grain | Otherwise unchanged: fixed, static, over everything. Content scrolls under it |

### 3.7 Other scroll behaviour

| Topic | Rule |
|---|---|
| Tap on the active tab | `window.scrollTo({ top: 0, behavior })` (§5.6) |
| Status-bar tap (iOS) | Native document scroll to top; the tracker records it |
| Focus | Programmatic focus (arrow switch heading, sheet focus restore) keeps `preventScroll: true`; Tab moving into the active panel scrolls the document natively (wanted) |
| Find in page | Searches the active panel only: `inert` content is excluded from find-in-page |

---

## 4. Pager

### 4.1 Library choice: GSAP **Observer**, not Draggable

| | Observer (chosen) | Draggable (`type: 'x'`) |
|---|---|---|
| What it gives | Normalised press/drag/release with `startX/Y`, `x/y`, `velocityX` (px/s), `isDragging`, `enable()/disable()` | Moves the target itself, owns bounds, `edgeResistance`, inertia snap |
| Custom axis rule (angle ≤ 30°) | Easy: our own state machine in `onDrag` | Only `lockAxis` (first movement wins), no angle |
| Edge exclusion zone | Easy: check `startX` in `onPress` | Needs a workaround (`onPress` + `endDrag`) |
| One source of truth for progress (pager + bar indicator) | We own `x`, so every frame emits one progress value | Position lives inside Draggable; the indicator must mirror it |
| Rubber band shape | Our iOS-style formula (§4.4) | `edgeResistance` is a linear factor |
| Settle | One `gsap.to` with the `drawer` ease and a velocity-matched duration (§4.5) | InertiaPlugin snap with its own physics curve, different from our tokens |

Draggable stays the tool for phase 4 reorder lists. **InertiaPlugin is not used in phase 2**: the "snap with inertia" from PLAN §6.2 is implemented as a velocity-matched settle (§4.5), which keeps the motion on our token curve.

Observer config:

```ts
Observer.create({
  target: viewportEl,
  type: 'touch,pointer',   // no 'wheel': a two-finger trackpad swipe is the Mac browser back/forward gesture
  dragMinimum: 0,          // the axis rule below decides, not Observer
  onPress, onDrag, onRelease,
})
```

`touch-action: pan-y` on the viewport hands vertical panning to the browser (native scroll, momentum, bounce) and leaves horizontal movement to us. When Safari starts a vertical scroll it sends `pointercancel`, which ends our gesture as "ignored".

If Observer misbehaves with a second pointer on iOS (§4.7), the coder may implement the same behaviour with raw pointer events. **The behaviour in this section is the contract, not the library.**

**Amendment (review 02): raw pointer events are the accepted implementation.** The pager uses `pointerdown/move/up/cancel` listeners on the viewport, not Observer. Consequences:
- **`touch-action: pan-y pinch-zoom` sits on each `.pager-panel` as well as on the viewport** (amendment 2: panels are no longer scroll containers, the vertical pan now scrolls the document; `pinch-zoom` is allowed again). The viewport keeps it for touches that hit-test through an `inert` panel onto the track.
- **Vertical lock during a horizontal drag:** a non-passive `touchmove` listener on the viewport calls `preventDefault()` while the state is `dragging-x`, and does nothing in `pending`. `touch-action` alone does not stop WebKit from starting a vertical pan in the middle of a swipe. With amendment 2 this blocks the **document** scroll (and so also Safari's toolbar collapse) for the rest of the drag.
- **At the axis lock** the pager also snapshots the active scroll position and positions the neighbours at their saved offsets (§3.4).
- **No stuck states:** a `pointerdown` with `isPrimary === true` always starts a new gesture and resets any stale state. Only non-primary pointers take the multi-touch branch (§4.7).

### 4.2 Gesture state machine

`idle → pending → dragging-x → settling → idle`, and `pending → ignored → idle`.

**onPress** → state `pending` unless one of these applies, in which case the gesture is `ignored` until release:

| Ignore if | Value |
|---|---|
| Pointer is a mouse (`event.pointerType === 'mouse'`) | Desktop uses the bar + keys (§9.3) |
| The pager is locked (a sheet is open) | §6.8 |
| `startX < EDGE_ZONE` or `startX > window.innerWidth − EDGE_ZONE` | **`EDGE_ZONE = 24` px**, both sides (left = Safari back, right = Safari forward). Measured against the window, not the column |
| `event.target.closest('[data-pager-ignore]')` | Opt-out for nested horizontal scrollers, sliders, hold-to-log, inputs |
| `event.target.closest('input, textarea, select, [contenteditable]')` | Text editing gestures (caret moving) |
| A second pointer is already down | Multi-touch (§4.7) |

**onDrag in `pending`** — the **axis decision**, made once per gesture:
- Wait until the finger moved `AXIS_LOCK_PX = 10` px from the start (`hypot(dx, dy) ≥ 10`).
- **Horizontal** if `|dy| ≤ |dx| × tan(30°)` (≈ `0.577 × |dx|`): the movement is within **30°** of horizontal. → state `dragging-x`, set `data-dragging` on the viewport, and **rebase `startX` to the current `x`** (amendment). The track then starts moving exactly under the finger, with no 10 px jump at the lock, like UIScrollView. Click suppression is armed at release (§4.7).
- Otherwise → `ignored`. The browser is scrolling vertically (or the user moved diagonally); the pager does nothing for the rest of this gesture.
- Once decided, the axis never changes until release (no switching mid-gesture).

**onDrag in `dragging-x`:** `rawP = startP − (x − startX) / width` (`p` = fractional panel index, 0 = Today, 2 = Me; `startP` = position at press, which may be fractional if a settle was interrupted). Outside `[0, 2]` the overshoot is damped (§4.4). Write `trackX = −p × width` with `gsap.quickSetter(track, 'x', 'px')`, and emit `p` to the progress store (§4.8).

**onRelease in `dragging-x`:** decide the target (§4.3), call `goToTab(target, 'swipe')` **immediately** (the URL, `aria-current` and `inert` update at release, not at the end of the tween), then settle (§4.5).

### 4.3 Commit rule (swipe thresholds)

Inputs at release: `p` (current fractional position, unclamped), `v = −velocityX` in px/s converted to "panels direction" (positive = towards the next panel), `s` = the start index (`Math.round(startP)`).

```ts
const FLICK_VELOCITY = 400   // px/s
const COMMIT_RATIO = 0.25    // of the panel width

let target: number
if (Math.abs(v) >= FLICK_VELOCITY) {
  target = v > 0 ? Math.ceil(p) : Math.floor(p)   // a flick goes where the finger was going
} else if (p - s >= COMMIT_RATIO) {
  target = s + 1
} else if (s - p >= COMMIT_RATIO) {
  target = s - 1
} else {
  target = s
}
target = clamp(target, s - 1, s + 1)   // max one panel per gesture
target = clamp(target, 0, 2)
```

| Rule | Value | Feel |
|---|---|---|
| Distance commit | **25 %** of the panel width (≈ 98 px at 390 px) | A slow, deliberate drag past a quarter commits |
| Flick commit | **≥ 400 px/s** release velocity, any distance past the 10 px axis lock | A quick flick is enough (Emil: don't require distance) |
| Flick against the drag | A drag to 40 % followed by a flick back (≥ 400 px/s the other way) **returns** | The last intent wins |
| Max panels per gesture | 1 | |
| `pointercancel` while `dragging-x` | Distance rule only (velocity ignored) | System interruptions never fling |

### 4.4 Rubber band at the outer ends

Swiping right on Today or left on Me moves the track with rising resistance (iOS formula), never a hard wall:

```ts
// overshoot and dimension in px; returns the damped offset in px
export function rubberBand(overshoot: number, dimension: number, c = RUBBER_BAND_C): number {
  const sign = Math.sign(overshoot)
  const d = Math.abs(overshoot)
  return sign * (1 - 1 / ((d * c) / dimension + 1)) * dimension
}
```

- `RUBBER_BAND_C = 0.55` (UIScrollView constant), `dimension = panel width`.
- Example at 390 px: dragging 100 px past the end moves the track ≈ 48 px; 200 px → ≈ 86 px.
- On release past an end, the target is the end panel and the settle (§4.5) brings it back.

### 4.5 Settle animation (swipe release)

| Property | Value |
|---|---|
| Trigger | Release in `dragging-x` (also after a `pointercancel`) |
| Property | Track `x` (transform only) |
| Ease | `drawer` (`cubic-bezier(0.32, 0.72, 0, 1)`, existing token) |
| Duration | `settleDuration(remaining, v, duration.base, duration.slow)` = **clamp(2.25 × remaining px / |v| px/s, 0.24 s, 0.40 s)** |
| Interruptible | Yes. A new press kills the tween and the new gesture starts from the current fractional `p` |

```ts
// The drawer curve starts at 0.72 / 0.32 = 2.25× its average speed. Choosing the duration so that
// this initial speed equals the finger's release speed makes the hand-off seamless (no jolt, no drag).
export const DRAWER_INITIAL_SLOPE = 2.25
export function settleDuration(remainingPx: number, velocityPxPerS: number, min: number, max: number) {
  const v = Math.abs(velocityPxPerS)
  if (v < 1) return max
  return clamp((DRAWER_INITIAL_SLOPE * Math.abs(remainingPx)) / v, min, max)
}
```

Examples (390 px wide): a 1500 px/s flick with 300 px left → 2.25 × 300 / 1500 = 0.45 → clamped to **0.40 s**; a 3000 px/s flick with 300 px left → 0.225 → **0.24 s**; a slow drag released at 30 % (≈ 0 px/s) → **0.40 s**; a snap back of 60 px at 200 px/s → 0.675 → **0.40 s**. The drawer curve does most of its travel in the first third, so even 0.40 s feels quick.

`onUpdate` of the tween emits `p` to the progress store, so the bar indicator follows the settle frame by frame.

### 4.6 Tab change without a swipe (bar tap, keys, back)

| Source | Animation | Properties | Duration | Ease |
|---|---|---|---|---|
| `tap`, one step (Today → Crew) | Track slides | `x` | **0.30 s** (`sequence.pager.tapOneStep`) | `drawer` |
| `tap`, two steps (Today → Me) | Track slides through Crew | `x` | **0.36 s** (`sequence.pager.tapTwoSteps`) | `drawer` |
| `tap` while a settle/slide runs | Retarget from the current `x` | `x` | same table, by remaining steps (rounded up) | `drawer` |
| `key`, `pop`, `initial` | **Instant** `gsap.set` | `x` | 0 | – |

Why the tap is faster than a sheet (0.30 vs 0.40): the bar is used tens of times a day, so the slide is kept short; it still shows *where* the new panel lives (spatial consistency), which is why it is not removed. Two steps get only +60 ms, so Today → Me never feels slow.

### 4.7 Input edge cases

| Case | Behaviour |
|---|---|
| Second finger before the axis decision | Abort: gesture `ignored`, track untouched |
| Second finger during `dragging-x` | Ignored. Only the first `pointerId` moves the track (no jump) |
| The swipe started on a button, card or link | At the **release** of a `dragging-x` gesture (amendment: the timer starts at release, not at the lock, so a drag longer than 400 ms cannot leak its click), the next `click` within 400 ms on the viewport is cancelled in the **capture** phase. The listener is one-shot: it is removed after firing or after 400 ms. The `[data-dragging]` CSS rule releases the press-in scale. Accepted cost: a real tap within 400 ms of a swipe release is swallowed while the content is still settling |
| Swipe starts while the document is momentum-scrolling vertically | The touch stops the momentum (native). The new gesture is judged normally; the neighbour offsets use the position at the axis lock (§3.4) |
| Safari's toolbar is collapsed when a swipe commits to a panel saved at 0 | The swap scrolls the document to 0 (§3.3). Safari may expand its toolbar, as on any page that reaches the top. That is native behaviour, not ours to animate |
| `visibilitychange` → hidden during `dragging-x` | Settle to the start index `s` |
| Viewport resize / rotation (ResizeObserver on the viewport) | Kill any tween, `gsap.set(x = −index × newWidth)`, no animation |
| A tab change arrives while `dragging-x` (e.g. the user pressed ← on a keyboard during a touch drag) | Ignored while dragging; the release decides |
| Reduced motion toggled during a gesture | Read once at release |
| Long-press on a panel link | Normal iOS behaviour inside panels; bar links have `-webkit-touch-callout: none` |

### 4.8 Progress store (no React re-render per frame)

`src/app/pagerProgress.ts` is a tiny external store: `getProgress(): number`, `setProgress(p)`, `subscribe(cb) → unsubscribe`. The pager is the only writer. The bottom bar subscribes and writes its indicator directly to the DOM. **No React state is updated per frame.** React state (`tab`) only changes at commit.

### 4.9 Panels: semantics and focus
- Each panel is `<section id="panel-today" aria-labelledby="title-today">` with its `display-l` heading `<h1 id="title-today" tabIndex={-1}>`.
- **Inactive panels get `inert`** (React 19 boolean prop). They stay rendered (visible during a swipe), but they cannot receive focus, clicks or VoiceOver. During a drag the neighbour is visible yet inert, which is fine (you cannot tap it mid-swipe anyway).
- All three panels stay mounted for the whole session. `usePanelActive(tab)` (§12.2) lets later content pause expensive work while off-screen (e.g. an animated Blobatar).

---

## 5. Bottom bar

### 5.1 Semantics (decided: nav links, not tabs)

`<nav aria-label="Main">` with three `<a href="/today|/crew|/me">` links; the active one has `aria-current="page"`.

Why not `role="tablist"`: each item changes the URL and the document title, so it is navigation. The ARIA tab pattern also implies roving focus with arrow keys inside the list and `tabpanel` wiring, which conflicts with real links (Cmd/Ctrl-click to open in a new tab must keep working on desktop). VoiceOver reads "Crew, link, current page".

Click handling: `onClick` → if a modifier key is held or `button !== 0`, let the browser handle it; otherwise `preventDefault()` and call `goToTab(tab, event.detail === 0 ? 'key' : 'tap')`. Tapping the **active** link scrolls its panel to the top (§5.6).

### 5.2 Layout & sizes

| Part | Value |
|---|---|
| Bar | **`position: fixed` at the bottom (amendment 2, §3.5)**. Height `--bar-h` (**60 px**) + `padding-bottom: env(safe-area-inset-bottom)` (34 px on Face-ID iPhones → 94 px total). `padding-inline: env(safe-area-inset-left/right)` for landscape |
| Background | Opaque `--bg`, a 1 px `--line` top border. **No** `backdrop-filter`, no transparency: content scrolls under the bar and ends above it thanks to `--panel-end` (§3.2) |
| Grain | Nothing to do: the global grain layer covers the bar like everything else |
| Items | Three equal columns (`grid-template-columns: repeat(3, 1fr)`), each the full bar height (60 px tall, ≈ 130 px wide at 390). Far above the 48 px minimum, and in the thumb zone by definition |
| Item content | Icon 24 px over label, gap 2 px, centered |
| Label | `type-label` (Plus Jakarta 13 px, 600, uppercase, +0.04em): **TODAY**, **CREW**, **ME** |
| Indicator pill | `--surface-2` fill, rounded rect **(item width − 12 px) × 52 px**, radius `--radius-m` (16 px, matches the decided button shape), vertically centered (4 px top/bottom) |
| Colors | Active: icon + label `--text-hi` on the pill. Inactive: `--text-mid`, no pill. **No chalk fill** (the bar is not the primary action of any view; spec 01 §3.2.1 #2) and **never gold** (§3.2.1 #10) |
| Focus | The global `:focus-visible` ring (2 px chalk, 3 px offset) on the link. The bar must not clip overflow, so the ring stays visible |
| iOS | `-webkit-touch-callout: none`, `user-select: none` on the links; `touch-action: none` on the bar (§3) |

### 5.3 Icons (no icon library)

Three hand-drawn inline SVGs in `src/components/icons/TabIcons.tsx`: `viewBox="0 0 24 24"`, `fill="none"`, `stroke="currentColor"`, `stroke-width="2"`, round caps and joins, `aria-hidden="true"` (the label names the link). Three icons do not justify a dependency.

| Tab | Shape | Path data (starting point, the coder may refine on device) |
|---|---|---|
| Today | The goal-ring motif: a 3/4 ring with a center dot | `<path d="M12 4a8 8 0 1 1-8 8" />` `<circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none" />` |
| Crew | Two heads and shoulders, one behind the other | `<circle cx="9" cy="8" r="3.5" />` `<path d="M2.5 20a6.5 6.5 0 0 1 13 0" />` `<path d="M16 4.6a3.5 3.5 0 0 1 0 6.8" />` `<path d="M18.5 14.5A6.5 6.5 0 0 1 21.5 20" />` |
| Me | One head and shoulders | `<circle cx="12" cy="8" r="4" />` `<path d="M4 20.5a8 8 0 0 1 16 0" />` |

(Icon + label is the recommendation; the alternative "labels only" is §15 Q2.)

### 5.4 Live indicator: clip-path "wipe" (tracks the swipe)

Technique from Emil Kowalski's tabs: the bar is rendered **twice**.

1. **Base layer** (the real links): icons and labels in `--text-mid`, no pill.
2. **Active layer** (`aria-hidden`, `pointer-events: none`, absolutely positioned over the base): the same three items in `--text-hi` on a full-width `--surface-2` background, **clipped** to the pill rectangle of the current position:

```ts
// p = fractional index from the progress store, clamped to [0, 2] for the indicator
const itemW = barContentWidth / 3
const pillW = itemW - 12
const left = p * itemW + 6
const right = barContentWidth - left - pillW
active.style.clipPath = `inset(4px ${right}px 4px ${left}px round 16px)`
```

Result: the pill slides with the finger, and the color of icon and label changes **exactly** at the pill's edge, with no timed color transition that could lag behind. One element, one property per frame, written directly from the progress subscription (§4.8). `clip-path` repaints only this 60 px strip; acceptable and verified in §13.

- While a swipe overshoots at an end, `p` is clamped, so the pill stays on Today/Me.
- Taps and settles drive the same store, so the pill moves with the track in every case.
- The 16 px in the `round` part uses the `--radius-m` value (read once via `getComputedStyle`, no literal).

### 5.5 Press feedback

The bar items do **not** use the `pressable` scale: the base and active layers would scale out of sync. Feedback is the pill starting to move in the same frame as the tap (`click`), which is stronger than a scale. In addition, `:active` on a base link sets its icon/label opacity to 0.7 (`fast` `ease`); this also works under reduced motion.

### 5.6 Tap on the active tab
- Scrolls the document (the active panel) to the top: `window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' })` (amendment 2). The iOS status-bar tap now does the same natively.
- If `window.scrollY <= 0`: nothing.
- With keyboard activation (`detail === 0`): `behavior: 'auto'` (instant).

---

## 6. Sheets

### 6.1 Model
- A sheet is a **route below its tab**: `/<tab>/<sheet path>`. It opens over the tab it belongs to. The pager is locked while it is open (§6.8).
- Sheets are registered in `src/app/sheets.ts`:

```ts
export interface SheetDef {
  id: 'demo'                                  // union grows per phase
  path: string                                // React Router pattern relative to the tab, e.g. 'demo/:param?'
  title: (params: Record<string, string | undefined>) => string
  Component: ComponentType<{ tab: TabId; params: Record<string, string | undefined> }>
}
export const SHEETS: SheetDef[] = [ /* demo, §7.4 */ ]
export function matchSheet(splat: string): { def: SheetDef; params: Record<string, string | undefined> } | null
```

`matchSheet` uses `matchPath` from React Router on each `def.path`.

- **One level only.** Calling `openSheet` while a sheet is open **replaces** the current history entry and swaps the content with a `fast` 160 ms opacity crossfade inside the same panel (no second panel, no stacking). Phase 2 has no sheet-to-sheet link; the rule exists so later specs do not invent stacking.

### 6.2 Opening and closing paths

| Trigger | What happens | Exit animation |
|---|---|---|
| `openSheet(id, param?)` | `navigate('/<tab>/<path>', { state: { sheet: true } })` (push). Stores `document.activeElement` as the return-focus target | – |
| Close button, Esc (dialog `cancel`), scrim tap, drag-dismiss | Sets `closeIntent = 'slide'` (or `'drag'`), then `closeSheet()` (§2.2) | Slide (§6.4) / continue from the drag (§6.5) |
| Browser back, iOS edge swipe, keyboard Alt+← | URL loses the sheet; there is no `closeIntent` | **Fade** (§6.4): Safari's edge swipe has already slid a snapshot, so a slide would play twice |
| Deep link `/me/demo/x` | Sheet opens with the normal open animation | – |

### 6.3 SheetHost (keeps the sheet mounted during the exit)

`src/app/SheetHost.tsx`:
- Derives `match = matchSheet(params['*'])` from the URL.
- Keeps `lastMatch` in state. When `match` becomes `null`, it renders `<SheetShell open={false} …>` with `lastMatch` until `SheetShell` calls `onExited`, then clears `lastMatch`.
- Passes `closeVariant` = `'fade'` when no `closeIntent` was set, else `'slide'`; resets the intent after use.
- Sets `document.title` while open.

### 6.4 Open / close animation (refines spec 01 §8.3)

`SheetShell` switches from `yPercent` to **`y` in px** for every movement (open, drag, close). Mixing `yPercent` and `y` would add up and overshoot when a close starts from a dragged position.

| Moment | Properties | Duration | Ease | Reduced motion |
|---|---|---|---|---|
| Open | panel `y: panelHeight → 0` · scrim + sheet grain opacity 0 → 1 | `slow` 0.40 s | panel `drawer`, scrim `snappy` | panel + scrim opacity only, `fast` 0.16 s `snappy` |
| Close (`slide`) | panel `y → panelHeight` from the **current** `y` · scrim → 0 | `exit` 0.28 s | `drawer` | opacity only, `fast` |
| Close (`fade`, back/edge swipe) | panel + scrim + grain opacity → 0, no travel | `fast` 0.16 s | `snappy` | same |
| Content swap (sheet → sheet, §6.1) | body opacity 1 → 0 → 1 | `fast` 0.16 s total | `snappy` | same |

Content is interactive immediately on open (unchanged from spec 01). A reopen during the exit continues from the current position (the existing `openRef` guard stays).

### 6.5 Swipe down to dismiss

Implemented as `useSheetDrag` (`src/animations/useSheetDrag.ts`) with **raw touch + pointer events**, not Observer. Reason: the body must decide **on the very first `touchmove`** whether to cancel native scrolling (`preventDefault` only works before the scroll has started), and Observer's `preventDefault` option is all-or-nothing.

**Where a drag can start**

| Zone | Rule |
|---|---|
| Grabber + header (`touch-action: none`) | Always a sheet drag. Pointer events (`touch` and `pen`). Pointer capture on start |
| Body (scroll container) | A non-passive `touchmove` listener. On the **first** move of a touch: if `body.scrollTop <= 0` **and** the finger moves down (`dy > 0`) → `preventDefault()` for the rest of this touch and drive the sheet. Otherwise do nothing for this touch (native scroll, including the body's own bounce at the bottom) |
| Body while an `input`/`textarea` inside the sheet has focus | Body drag disabled (the keyboard is up; a pull would fight text selection). Header drag still works |
| Mouse | No drag. Desktop closes with the button, Esc or the scrim (§9.3) |

**During the drag**
- `y = dy` for `dy ≥ 0` (1:1 with the finger).
- Upward (`dy < 0`): `y = rubberBand(dy, 64)` (max ≈ 30 px at a 100 px pull). The panel has a `::after` extension of its `--surface-1` background, 96 px tall, below its bottom edge, so lifting it never shows a gap.
- Scrim + sheet grain opacity = `1 − clamp(y / panelHeight, 0, 1)`.
- Multi-touch: only the first touch identifier / pointerId counts.

**Release decision** (same constants as the pager):

| Condition | Result |
|---|---|
| Downward release velocity **≥ 400 px/s** | Dismiss |
| Upward release velocity ≥ 400 px/s | Stay |
| Otherwise `y ≥ 25 %` of the panel height | Dismiss |
| Otherwise | Stay |

Velocity comes from a small tracker (`createVelocityTracker()`, §12.3): the samples within **100 ms before the release**, `Δy / Δt` in px/s. **Amendment (review 02, B2):** the window is anchored to the release time, not to the last move sample. iOS sends no move events while the finger rests, so each release handler first adds the release position with `event.timeStamp`, then calls `velocity(event.timeStamp)`. Samples older than the window are dropped, and fewer than 2 samples left means 0. A drag, a pause and then a release therefore has velocity 0 and is judged by distance only. This applies to the pager (§4.3) as well. The first sample of a body drag uses the `touchstart` position **and** timestamp.

**Release animations**

| Result | Properties | Duration | Ease | Reduced motion |
|---|---|---|---|---|
| Dismiss | panel `y → panelHeight`, scrim → 0 | `settleDuration(remaining, v, 0.16, 0.28)` (`sequence.sheet.dismissMin`, `duration.exit`) | `drawer` | opacity → 0 from the current `y`, `fast` |
| Stay (snap back) | panel `y → 0`, scrim → 1 | `settleDuration(y, v, duration.base, duration.slow)` | `drawer` | `y → 0` in `fast` `snappy` (finishing the user's own movement, kept minimal) |

Dismiss calls `closeSheet()` **at release** with `closeIntent = 'drag'`; `SheetShell` then continues the running tween instead of starting the normal close.

### 6.6 Close button, scrim, backdrop
- Close: the existing 48 px ghost icon button in the header, `aria-label="Close"`. Always visible (the button alternative to swipe-down).
- Scrim: `--scrim` (black 60 %), `touch-action: none`, tap = close (`slide`).
- Grabber: 36 × 5 px, `--text-low`, decorative (`aria-hidden`), now also the visual hint for the drag.

### 6.7 Focus and scroll lock
- **Focus trap:** native `<dialog>` + `showModal()` (unchanged). The background is inert.
- **Initial focus:** the panel element (`tabIndex={-1}`, `autoFocus`), so no focus ring appears on the close button after a touch open, and VoiceOver starts at the dialog label.
- **Restore:** after `onExited`, focus the stored trigger with `focus({ preventScroll: true })` if it is still connected and not inside an `inert` panel; otherwise focus the active panel's `<h1>`. On a deep link (no trigger), the panel heading.
- **Scroll lock (amendment 2).** `showModal()` makes the page inert but does **not** stop the document from scrolling: a drag on the scrim, or a scroll that chains out of a short sheet body, would scroll the page behind and move Safari's toolbar. So the document is locked while a sheet is present (open **or** exiting):

  | Option | Verdict |
  |---|---|
  | **`overflow: hidden` on the root element** | **Chosen.** Keeps `scrollY` exactly (no jump, nothing to restore), and keeps the fixed bar and sticky elements where they are. WebKit honours root `overflow: hidden` for touch scrolling since iOS 16, and MOVA targets iOS 26. `html { scrollbar-gutter: stable }` (§3.2) prevents the desktop layout shift when the scrollbar disappears |
  | `position: fixed` on `body` with `top: −scrollY`, restored with `scrollTo` on close | Rejected as default. It changes the document height to the viewport, so Safari re-expands its toolbar on open; on close it needs a `scrollTo` that can flash for a frame; and it breaks sticky elements (spec 03 side nav, Today aside). Kept only as the fallback if the device test fails |
  | Global non-passive `touchmove` + `preventDefault` outside the sheet body | Rejected: fragile filtering (the sheet body, inputs, the drag hook all need exceptions), and it does nothing for wheel/keyboard scrolling on desktop |

  **Implementation:** `src/lib/scrollLock.ts` exports `lockDocumentScroll(): () => void`. It is reference-counted, so the `/dev/ui` demo and a route sheet can never unlock each other. It sets `data-scroll-lock` on `<html>`, and CSS has `html[data-scroll-lock] { overflow: hidden; }`. `SheetShell` locks right after `showModal()` and unlocks right after `dialog.close()` (in `finish`, and in the unmount cleanup). The lock covers the exit animation, too. Belt and braces stay: the scrim and the header keep `touch-action: none`, and the sheet body keeps `overscroll-behavior: contain`.
  **Device check (§13):** with a sheet open, dragging on the scrim or over-scrolling a short sheet body must neither scroll the page nor move Safari's toolbar. If it does, switch `scrollLock.ts` to the fixed-body technique. The module is the only place that changes.

### 6.8 Pager lock
While a sheet is open (or closing): `observer.disable()`, arrow keys do nothing, the bar is covered by the dialog. Re-enable on `onExited`.

### 6.9 Sheet edge cases

| Case | Behaviour |
|---|---|
| Back pressed during the open animation | Fade-close from the current state |
| Drag starts during the open animation | Kill the open tween, continue from the current `y` |
| Two quick closes (button + Esc) | Idempotent: the second `closeSheet()` while closing does nothing |
| Sheet content shorter than the screen | Panel hugs content (max height from spec 01). Body drag works because `scrollTop` is 0 |
| Body scrolled down, finger pulls down | Native scroll up (no drag) until `scrollTop` reaches 0; **a new touch** is needed to start the drag (no mid-gesture hand-off, like iOS) |
| Rotation while open | Panel height re-measured on the next drag; open state unaffected |
| iOS keyboard open in the demo input | Observe and report on device (§13); no special handling in phase 2 |

### 6.10 Flip shared-element transitions — API defined, **not implemented in phase 2**

Later specs (workout card → workout detail, phase 4/5) will use this contract. Phase 2 code must not block it, but adds none of it.

```ts
// src/animations/useSharedElement.ts (future)
// Marks an element as one end of a shared transition. Same id in the source (card) and target (sheet).
function useSharedElement(id: string): RefCallback<HTMLElement>

// Opening with a shared element:
openSheet('workout', workoutId, { shared: `workout-${workoutId}` })
```

Planned behaviour, for the record:
1. `openSheet` captures `Flip.getState(sourceEl)` **before** navigating.
2. After the sheet content mounts (one `requestAnimationFrame`), `Flip.from(state, { targets: targetEl, duration: duration.slow, ease: ease.drawer, absolute: true })` runs together with the panel slide; the source element is hidden (`visibility: hidden`) for the duration.
3. Closing reverses it if the source is still in the DOM and on-screen; otherwise a normal slide close.
4. Reduced motion: no Flip, the normal opacity fade.
5. Fonts: measure only after `document.fonts.ready` (spec 01 §5.4).

---

## 7. Placeholder content (phase 2, static)

All fake data lives in `src/features/placeholder/data.ts` (one module, deleted piece by piece as real features land). Every panel is **at least 2.5 screens tall** on a 390 × 844 iPhone, so vertical scrolling and per-panel scroll memory can be tested. Panels use `px-safe` and start with `pt-safe`. **Amendment:** all three panels end with a `Filler` (`src/features/placeholder/Filler.tsx`, `body-s` text blocks from `data.ts`) to reach that height. It is deleted together with the placeholders.

### 7.1 Today (`src/features/today/TodayPanel.tsx`)
1. `label` "WEEK 51" (`--text-mid`), then `<h1>` "TODAY" in `display-l`.
2. Card with `ProgressRing` size `m`, value 2/3, center "2/3" (`display-m`), caption `label` "WORKOUTS THIS WEEK".
3. `Button` primary `l`, full width: **"START WORKOUT"** → `openSheet('demo', 'start')`. (The only chalk-filled button in the view.)
4. `display-s` "RECENT", then **12** pressable Cards: title `title-s` (e.g. "Push day"), meta `body-s` (`--text-low`): "Mon 14 Dec · 52 min · 18 sets". Tap → `openSheet('demo', 'w1'…'w12')`.

### 7.2 Crew (`src/features/crew/CrewPanel.tsx`)
1. `<h1>` "CREW" in `display-l`, `body-m` (`--text-mid`) "Placeholder. The dashboard comes in phase 6."
2. **12** rows: `Avatar` size `m` (static) + display name (`title-s`) + `label` (`--text-mid`) "3 WORKOUTS THIS WEEK". Alphabetical, **no ranking** (PLAN §8: no shaming). Tap → `openSheet('demo', <username>)`.

### 7.3 Me (`src/features/me/MePanel.tsx`)
1. `Avatar` size `xl` (**static** in phase 2), `<h1>` "YOU" in `display-l`, `label` "@you".
2. **Nested horizontal scroller test:** a row of 10 chips ("CHEST", "BACK", "LEGS", …; `secondary` `s` buttons) in a horizontal `overflow-x: auto` container with `data-pager-ignore`. Swiping on it scrolls the chips, never the pager. **Amendment (review 02, S5): no `touch-action: pan-x`** (no `touch-pan-x`). The row is a scroll container, so `pan-x` would block a vertical scroll of the panel that starts on the chips. `data-pager-ignore` alone keeps the pager away.
3. List rows (pressable Cards): Exercises, Goals, Settings, Admin → `openSheet('demo', 'exercises' | 'goals' | 'settings' | 'admin')`.
4. `body-s` filler text blocks to reach 2.5 screens.

### 7.4 Demo sheet (`src/features/placeholder/DemoSheet.tsx`, registered as `id: 'demo'`, `path: 'demo/:param?'`)
- Title: looked up from the param in the fake data (workout title, display name or row name); unknown or missing → "Demo".
- Body:
  1. `body-m` text: "This is a placeholder sheet. Swipe down, tap ✕, press Esc or go back to close it."
  2. A text input (`type="text"`, label "Note", `body-l` 17 px so iOS does not zoom).
  3. **30** list rows ("Row 1" … "Row 30") so the body scrolls and the scroll-vs-drag rule can be tested.
  4. `Button` secondary `m` "CLOSE" → `closeSheet()` (a second button alternative at the end of long content).

---

## 8. Motion summary (all animations in this phase)

| # | Animation | Trigger | Properties | Duration | Ease | Reduced motion |
|---|---|---|---|---|---|---|
| M1 | Pager drag | Finger (direct manipulation) | track `x` | – (1:1) | – | **Kept** (direct manipulation is not an animation); rubber band kept |
| M2 | Pager settle | Swipe release | track `x` | clamp(2.25 × rem / v, 0.24, 0.40) s | `drawer` | `fast` 0.16 s `snappy` from the release point (finishes the user's own movement) |
| M3 | Pager tap slide | Bar tap | track `x` | 0.30 s / 0.36 s (1 / 2 steps) | `drawer` | **Instant** jump + incoming panel opacity 0 → 1, `fast` `snappy` |
| M4 | Pager key / back / initial | Arrow key, pop, load | track `x` | instant | – | instant |
| M5 | Bar indicator | Follows the progress store | `clip-path` of the active layer | follows M1–M4 | – | follows M1–M4 (so it jumps when M3 jumps) |
| M6 | Bar item press | `:active` | icon/label opacity 1 → 0.7 | `fast` | `ease` | same (opacity only) |
| M7 | Active-tab scroll to top | Tap on active tab | native `scrollTo` smooth | browser | browser | `behavior: 'auto'` |
| M8 | Sheet open | `openSheet`, deep link | panel `y`, scrim/grain opacity | `slow` 0.40 s | `drawer` / `snappy` | opacity only, `fast` |
| M9 | Sheet close (slide) | Button, Esc, scrim | panel `y`, scrim/grain opacity | `exit` 0.28 s | `drawer` | opacity only, `fast` |
| M10 | Sheet close (fade) | Back, edge swipe | panel/scrim/grain opacity | `fast` 0.16 s | `snappy` | same |
| M11 | Sheet drag | Finger | panel `y`, scrim/grain opacity | 1:1 | – | **Kept** (direct manipulation) |
| M12 | Sheet dismiss after drag | Release past threshold | panel `y`, scrim opacity | clamp(2.25 × rem / v, 0.16, 0.28) s | `drawer` | opacity → 0, `fast` |
| M13 | Sheet snap back | Release below threshold | panel `y`, scrim opacity | clamp(2.25 × y / v, 0.24, 0.40) s | `drawer` | `y → 0` in `fast` `snappy` |
| M14 | Sheet content swap | Sheet → sheet (§6.1) | body opacity | `fast` | `snappy` | same |

Only `transform`, `opacity` and (M5) `clip-path` are animated. Every GSAP path branches on `useReducedMotion()`; CSS transitions are covered by the existing global safety net.

**Why direct manipulation stays under reduced motion:** the content moves only as far and as fast as the user's own finger, exactly like native scrolling, which iOS also keeps under Reduce Motion. What is removed is motion the user did not perform: tap slides, the travel of sheets opening/closing on their own.

---

## 9. Accessibility, keyboard, desktop

### 9.1 Keyboard
- **Tab order:** active panel content → bottom bar links (Today, Crew, Me). Inactive panels are `inert`, so Tab never enters them.
- **← / →** switch to the previous / next tab (no wrap-around) with source `key` (instant). Ignored when:
  - a sheet is open,
  - a modifier key is held (Alt+← is browser back),
  - `event.defaultPrevented`,
  - focus is in `input`, `textarea`, `select`, `[contenteditable]`, `[role="slider"]`, `[role="spinbutton"]` (the Stepper uses arrows) or inside `[data-pager-ignore]`.
- **Focus after an arrow switch:** if focus was on a bar link, focus the new active link; otherwise focus the new panel's `<h1>` (`preventScroll: true`), so screen-reader users hear where they are.
- **Enter** on a bar link: navigates (source `key`, instant). On the active link: scroll to top (instant).
- **Esc** closes a sheet (native `cancel`, slide).

### 9.2 Screen readers
- VoiceOver intercepts swipes, so VoiceOver users navigate with the bar links; the pager gesture never fires for them.
- The bar announces "Main, navigation"; links read "Today, link, current page".
- Sheets: dialog labelled by its title (existing `aria-labelledby`).
- Document title changes per tab and sheet (§2.4).

### 9.3 Desktop (≥ 768 px and any fine pointer)
- The shell lives in the existing centered 480 px column (`#root`). The bar is inside the column, not full-width.
- **Mouse drag paging: off** (decided). A mouse drag would fight text selection, and desktop already has the bar and arrow keys. Touch on a desktop touchscreen and pen work like on the phone.
- **Trackpad horizontal swipe: not observed** (`type` has no `wheel`), because it is the browser's back/forward gesture on macOS.
- Sheets: no drag with a mouse; close button, Esc, scrim click. Hover states follow spec 01 (gated behind `(hover: hover) and (pointer: fine)`).

---

## 10. Data model & RLS

No changes. No Supabase calls. No user data. `/dev/ui` unchanged.

---

## 11. Further edge cases (shell)

| Case | Behaviour |
|---|---|
| `/` loaded | Replace to `/today` before the shell renders; no history entry for `/` |
| `/crew/whatever` | Replace to `/crew` |
| `/whatever` | Replace to `/today` |
| Reload on `/me/demo/settings` | Me active, sheet open; closing replaces to `/me` |
| Back from `/me/demo/settings` that was opened in-app | Sheet fades out, URL `/me`, focus back on the trigger |
| Fast repeated bar taps (Today → Me → Crew) | Each tap retargets the running tween from the current `x`; the pill follows; the final URL is the last tap |
| Swipe while the tap slide runs | The press kills the tween; the swipe starts from the current fractional position |
| Panel content updates while off-screen | Allowed (it is mounted); its saved scroll position is kept and clamped to its new height at the next swipe/swap (§3.3) |
| Document scrolled while a sheet opens from a deep link | Lock applies at `showModal()`; the position stays (§6.7) |
| Software keyboard opens in a sheet input | The document is locked; Safari may scroll the visual viewport to show the input. Observe on the device (§13); no special handling |
| `prefers-reduced-motion` changes mid-session | Next animation uses the new value (`useReducedMotion` is reactive) |
| App returns from background | Nothing to restore; positions are live DOM state |
| StrictMode double effects | Observer and listeners are created in `useGSAP`/effects and explicitly killed/removed in cleanup |

---

## 12. Files, APIs, tokens

### 12.1 Files

| File | Action | Responsibility |
|---|---|---|
| `src/App.tsx` | change | Route table §2.1. Grain stays here |
| `src/main.tsx` | change | `history.scrollRestoration = 'manual'`; amendment 2: `startTracking()` from `scrollMemory`, and the popstate probe (spec 03 §2.2) calls `snapshotActive()` first |
| `src/app/scrollMemory.ts` | **new (amendment 2)** | Per-tab saved positions, passive scroll tracker, `snapshotActive()` (§3.3) |
| `src/lib/scrollLock.ts` | **new (amendment 2)** | Reference-counted `lockDocumentScroll()` (§6.7) |
| `src/app/tabs.ts` | new | `TABS` (id, path, label, document title), `TabId`, `tabIndex(tab)` |
| `src/app/ShellContext.tsx` | new | Provider + `useShell()` (§12.2); holds the nav-source ref and `closeIntent` |
| `src/app/AppShell.tsx` | new | Validates `:tab`, renders `.shell` grid: `Pager` + `BottomBar` + `SheetHost`; arrow-key handler; document title |
| `src/app/Pager.tsx` | new | Viewport/track/panels, pointer-event gesture (§4, amended), settle and tap tweens, `inert`, resize handling, click suppression |
| `src/app/pagerProgress.ts` | new | External progress store (§4.8) |
| `src/app/BottomBar.tsx` | new | Nav links, two layers, clip-path indicator (§5) |
| `src/app/sheets.ts` | new | `SheetDef`, `SHEETS`, `matchSheet` (§6.1) |
| `src/app/SheetHost.tsx` | new | URL → `SheetShell`, exit retention, close variants, focus restore (§6.3, §6.7) |
| `src/components/SheetShell.tsx` | change | Switch to `y` px; props `onExited`, `closeVariant`, `drag`; uses `useSheetDrag`; panel `tabIndex={-1}` + `autoFocus`; `::after` extension; `touch-action: none` on scrim and header |
| `src/components/icons/TabIcons.tsx` | new | `TodayIcon`, `CrewIcon`, `MeIcon` (§5.3) |
| `src/animations/gesture.ts` | new | Gesture constants, `rubberBand`, `settleDuration`, `createVelocityTracker`, `clamp` (§12.3) |
| `src/animations/useSheetDrag.ts` | new | Sheet drag (§6.5) |
| `src/lib/motion.ts` | change | `sequence.pager`, `sequence.sheet` (§12.4) |
| `src/styles/tokens.css` | change | `--bar-h: 60px` |
| `src/styles/index.css` | change | Shell/pager/panel classes and `[data-dragging]` rules (§3) |
| `src/features/today/TodayPanel.tsx` | new | §7.1 |
| `src/features/crew/CrewPanel.tsx` | new | §7.2 |
| `src/features/me/MePanel.tsx` | new | §7.3 |
| `src/features/placeholder/data.ts` | new | All fake data |
| `src/features/placeholder/DemoSheet.tsx` | new | §7.4 |
| `LINKS.md` | change | §14 |
| `docs/decisions.md` | change (after approval) | Entries listed in §14 |

**Amendment 2 – file notes for the coder (document scroll).** One commit per row group, in this order. Each step leaves the app working:

| File | Change |
|---|---|
| `src/styles/tokens.css` | Add `--panel-end: calc(var(--bar-h) + env(safe-area-inset-bottom) + 32px)` |
| `src/styles/index.css` | `.shell`: `min-height: 100svh`, remove `height: 100dvh`, `display: grid`, `grid-template-*` and `overflow: clip` (compact is a plain block; spec 03 adds the wide grid). `.pager-viewport`: `overflow: clip; overflow-anchor: none; min-height: 100svh; touch-action: pan-y pinch-zoom`. `.pager-track`: grid, 3 × `minmax(0, 1fr)`, `align-items: start`, keep `width: 300%` and `will-change`; remove `height: 100%`. `.pager-panel`: remove `height`, `overflow-y`, `overscroll-behavior-y`, `-webkit-overflow-scrolling`; `touch-action: pan-y pinch-zoom`; `padding-bottom: var(--panel-end)`. New `.pager-panel:not([data-active]) { height: 0; padding-bottom: 0; }`. `.bottom-bar`: `position: fixed; inset-inline: 0; bottom: 0; z-index: var(--z-nav)`. `html { scrollbar-gutter: stable }`, `html[data-scroll-lock] { overflow: hidden }`. Keep `.shell > * { min-width: 0 }` |
| `src/styles/grain.css` | `.grain`: `top: 0; left: 0; width: 100%; height: 100lvh` instead of `inset: 0` (§3.6) |
| `src/app/scrollMemory.ts` | New (§3.3) |
| `src/main.tsx` | `startTracking()` once, next to `scrollRestoration` |
| `src/app/Pager.tsx` | Render `data-active` on the committed panel. New swap in a `useLayoutEffect` on `index` that runs **before** `controlsRef.current.goTo(...)` (merge it into the existing effect: swap first, then slide/jump), §3.3. At the axis lock: `snapshotActive()` + neighbour offsets (§3.4). Panel `y` offsets via `gsap.set(panel, { y })` (the panels are not touched by any other transform). ResizeObserver: also re-clamp and reapply the neighbour offsets after a width change |
| `src/app/AppShell.tsx` | `goToTab`: `snapshotActive()` before `navigate()`. `scrollToTop`: `window.scrollTo` / `window.scrollY` (§5.6) |
| `src/app/BottomBar.tsx` | No logic change (it is positioned by CSS) |
| `src/lib/scrollLock.ts` | New (§6.7) |
| `src/components/SheetShell.tsx` | Lock after `showModal()`, unlock after `dialog.close()` and on unmount (§6.7). `max-height` stays `100dvh`-based |
| `src/features/*/…Panel.tsx` | No change needed (the panels never referenced their own scroller). `Filler` stays so every panel is ≥ 2.5 screens |

`src/lib/gsap.ts` keeps registering all plugins (review N17: GSAP now ships in the main bundle; accepted consciously, because the pager needs Observer on the first screen anyway and the plugins are small next to the gain of one registration point).

### 12.2 Public APIs

```ts
// src/app/tabs.ts
export type TabId = 'today' | 'crew' | 'me'
export const TABS: readonly { id: TabId; path: `/${TabId}`; label: string; docTitle: string }[]

// src/app/ShellContext.tsx
export type NavSource = 'swipe' | 'tap' | 'key' | 'pop' | 'initial'
export interface Shell {
  tab: TabId
  index: 0 | 1 | 2
  goToTab(tab: TabId, source: Exclude<NavSource, 'pop' | 'initial'>): void
  openSheet(id: SheetDef['id'], param?: string): void
  closeSheet(intent?: 'slide' | 'drag'): void
  sheetOpen: boolean          // true from open until onExited
  scrollToTop(tab: TabId, instant?: boolean): void
}
export function useShell(): Shell
export function usePanelActive(tab: TabId): boolean   // true while that panel is the committed tab

// src/app/Pager.tsx
interface PagerProps {
  panels: Record<TabId, ReactNode>
  locked: boolean
}

// src/components/SheetShell.tsx (additions to the existing props)
export interface SheetShellProps {
  open: boolean
  onClose: (intent: 'slide' | 'drag') => void
  title: string
  children: ReactNode
  onExited?: () => void                     // after the close animation, dialog closed
  closeVariant?: 'slide' | 'fade'           // default 'slide'
  drag?: boolean                            // default true (touch/pen only)
}
```

`SheetShell` stays usable on its own (the `/dev/ui` sheet demo keeps working; it simply gains drag).

### 12.3 Gesture constants and helpers (`src/animations/gesture.ts`)

These are thresholds and geometry, not design tokens (same rule as review S5), but they are shared by the pager, the sheet and later the Focus Flow, so they live in one module:

```ts
export const EDGE_ZONE = 24            // px, iOS Safari back/forward edge swipe
export const AXIS_LOCK_PX = 10         // px before the axis is decided
export const AXIS_MAX_ANGLE_DEG = 30   // max angle from horizontal for a pager swipe
export const COMMIT_RATIO = 0.25       // of panel width / sheet height
export const FLICK_VELOCITY = 400      // px/s
export const RUBBER_BAND_C = 0.55
export const SHEET_OVERDRAG = 64       // px, rubber-band dimension for lifting a sheet
export const CLICK_SUPPRESS_MS = 400
export const VELOCITY_WINDOW_MS = 100
export const DRAWER_INITIAL_SLOPE = 2.25 // = 0.72 / 0.32 from bezier.drawer; update together

export function clamp(v: number, min: number, max: number): number
export function rubberBand(overshoot: number, dimension: number, c?: number): number
export function settleDuration(remainingPx: number, velocityPxPerS: number, min: number, max: number): number
// velocity(nowMs): px/s over the samples in [nowMs - VELOCITY_WINDOW_MS, nowMs]; 0 if fewer than 2 (amended, §6.5)
export function createVelocityTracker(): { add(pos: number, timeMs: number): void; velocity(nowMs: number): number; reset(): void }
```

### 12.4 New motion values (`src/lib/motion.ts`)

No new global duration tokens and no new eases. Additions to the existing `sequence` group:

```ts
pager: {
  tapOneStep: 0.3,   // §4.6 bar tap, one panel
  tapTwoSteps: 0.36, // §4.6 bar tap, Today <-> Me
  // settle uses duration.base .. duration.slow (§4.5)
},
sheet: {
  dismissMin: 0.16,  // §6.5 fastest drag-dismiss (= duration.fast, own name for the role)
  // dismiss max = duration.exit; snap back = duration.base .. duration.slow
},
```

CSS: `--bar-h: 60px` in `tokens.css` (layout token next to `--column-max`). No CSS duration twins are needed: all new motion is GSAP-driven.

---

## 13. Acceptance checklist

**On the iPhone, staging (https://mova-vm-staging.vercel.app), Safari, portrait unless noted**

Routing & history
- [ ] `/` lands on `/today`. Reload on `/crew`, `/me` and `/me/demo/settings` shows the right panel (and sheet) without a slide.
- [ ] Swiping and tapping the bar change the URL; the back button / edge swipe after a few tab switches **leaves** MOVA (no tab history).
- [ ] Open a sheet, edge-swipe back from the left edge → the sheet fades out, URL drops the sheet, no double slide.
- [ ] `/dev/ui` has no bar and no pager, and its sheet demo now also closes by swipe-down.

Pager
- [ ] Vertical scrolling in every panel feels native (momentum, bounce at both ends) and never moves the pager, including diagonal scrolls.
- [ ] **(Amendment 2)** Safari's toolbar (bottom tab bar) shrinks while scrolling down and comes back when scrolling up, on all three tabs.
- [ ] **(Amendment 2)** The bottom bar stays glued to the bottom while the toolbar shrinks and grows: no visible jump beyond Safari's own movement, no gap under it, nothing under the home indicator. Same after opening and dismissing the keyboard in the sheet's Note input (report any offset; §3.5 lists known WebKit issues).
- [ ] **(Amendment 2)** The last card of each panel scrolls fully above the bar.
- [ ] **(Amendment 2)** Tapping the iOS status bar scrolls the active tab to the top.
- [ ] **(Amendment 2)** Scroll Today far down, swipe to Crew (at the top), swipe back: Today is exactly where you left it. During both swipes the incoming panel is already at its own position, and nothing jumps at release or when the settle ends.
- [ ] **(Amendment 2)** Same with bar taps, ← / → keys and after a back/forward pop: no frame shows the wrong position.
- [ ] **(Amendment 2)** Pinch-zoom works on the page; a two-finger pinch never moves the pager.
- [ ] **(Amendment 2, observe)** Pull hard at the top: report whether Safari's pull-to-refresh triggers too easily (§3.6).
- [ ] A slow drag past a quarter of the width commits; below a quarter it springs back.
- [ ] A short, quick flick commits.
- [ ] Drag 40 %, then flick back → stays.
- [ ] Swiping right on Today / left on Me rubber-bands and returns smoothly.
- [ ] A swipe starting within ~24 px of the screen edge does **not** move the pager (Safari may navigate back instead, which is expected).
- [ ] Each panel keeps its own scroll position after visiting the other two.
- [ ] A swipe that starts on a card or button does not open it, and the card does not stay pressed-in.
- [ ] The chip row on Me scrolls horizontally without moving the pager.
- [ ] Grabbing the track mid-settle continues smoothly (no jump).
- [ ] A second finger during a swipe causes no jump.
- [ ] Rotate to landscape and back: the active panel stays aligned, no half-visible neighbour.
- [ ] No frame drops while swiping between two scrolled panels (Web Inspector timeline, no grain repaint).

Bottom bar
- [ ] All three items are easy to hit with the thumb; nothing sits under the home indicator; landscape respects the side insets.
- [ ] The pill follows the finger during a swipe, and icon/label color changes exactly at the pill edge.
- [ ] Tapping Crew from Today slides in ≈ 0.3 s; Today → Me slides through Crew without feeling slow.
- [ ] Rapid taps Today → Me → Crew end on Crew without a jump.
- [ ] Tapping the active tab scrolls that panel to the top.
- [ ] Vertical drag on the bar does not bounce the whole app.
- [ ] No gold anywhere in the bar; no chalk-filled shape.

Sheets
- [ ] Open from a card: slides up (0.4 s); close button, scrim tap and swipe-down close it.
- [ ] Swipe-down from the header always drags; from the body only when the list is scrolled to the top; a quick flick dismisses, a slow short pull springs back.
- [ ] Pulling up lifts the sheet slightly with resistance and no gap at the bottom.
- [ ] Scrolling the 30-row list never drags the sheet; reaching the top and pulling with a **new** touch drags it.
- [ ] The pager cannot be swiped while a sheet is open; the page behind never scrolls.
- [ ] **(Amendment 2)** With a sheet open, dragging on the scrim or over-scrolling a short sheet body moves neither the page nor Safari's toolbar. After closing, the page is at exactly the same scroll position as before opening (no jump, no flash).
- [ ] Focus the "Note" input: no zoom. Report how the keyboard and the sheet behave (observe only, not blocking).

Reduced motion (iOS Settings → Accessibility → Motion → Reduce Motion), toggled mid-session
- [ ] Bar taps switch instantly with a short fade; the pill jumps.
- [ ] Swipes still follow the finger; the release settles quickly (≈ 0.16 s).
- [ ] Sheets fade in/out without sliding; drag-to-dismiss still works.

VoiceOver (iPhone)
- [ ] Bar links read "Today, link, current page" etc. and switch panels.
- [ ] Swiping right with VoiceOver never reaches content of an inactive panel.
- [ ] A sheet reads its title; closing returns focus to the trigger.

**Desktop (Chrome + Safari, local or staging)**
- [ ] Centered 480 px column; the bar is inside it.
- [ ] Tab goes through the active panel, then the bar; never into inactive panels.
- [ ] ← / → switch tabs instantly; not while typing in the sheet input; not with Alt held (browser back works).
- [ ] Cmd/Ctrl-click on a bar link opens it in a new browser tab.
- [ ] Mouse drag on the pager does nothing; trackpad two-finger swipe does browser back/forward, not paging.
- [ ] Esc closes a sheet with the slide; focus returns to the trigger.

**Code**
- [ ] No hex/rgb, ms or cubic-bezier literals outside `tokens.css`/`motion.ts`; gesture thresholds only from `gesture.ts`.
- [ ] No React state update per animation frame (bar indicator via the progress store).
- [ ] Every GSAP animation has a reduced-motion branch; Observer/listeners are cleaned up on unmount.
- [ ] `LINKS.md` updated (§14).

---

## 14. LINKS.md and decision-log updates

**LINKS.md → "Pages" table:** replace the "Home" row with:

| Page | Production | Staging | What it is |
|---|---|---|---|
| Today | [/today](https://mova-vm.vercel.app/today) | [/today](https://mova-vm-staging.vercel.app/today) | Main area 1 (placeholder content in phase 2). `/` redirects here |
| Crew | [/crew](https://mova-vm.vercel.app/crew) | [/crew](https://mova-vm-staging.vercel.app/crew) | Main area 2 (placeholder until phase 6) |
| Me | [/me](https://mova-vm.vercel.app/me) | [/me](https://mova-vm-staging.vercel.app/me) | Main area 3 (placeholder) |
| Demo sheet | [/today/demo](https://mova-vm.vercel.app/today/demo) | [/today/demo](https://mova-vm-staging.vercel.app/today/demo) | Phase-2 test sheet; also `/crew/demo/…`, `/me/demo/…`. Removed when real sheets exist |

The Styleguide row stays.

**docs/decisions.md** (added after approval):
- Tabs replace history entries; sheets push; back closes a sheet (spec 02 §2.2).
- ~~Document does not scroll; each panel scrolls on its own (spec 02 §3, §15 Q1).~~ Superseded by amendment 2: the document scrolls; per-tab positions are saved and restored (§3).
- Pager on GSAP Observer; thresholds 10 px / 30° / 24 px edge / 25 % / 400 px/s (spec 02 §4).
- Bottom bar = nav links with `aria-current`, clip-path indicator, icon + label (spec 02 §5, §15 Q2).
- Sheets: one level, URL-backed, drag-to-dismiss on touch only; Flip API reserved (spec 02 §6).
- PLAN §6.2 `TODO(spec)` resolved by spec 02 (main session updates PLAN.md).

---

## 15. Open questions for the user

> Kurz auf Deutsch zusammengefasst: drei Entscheidungen, jeweils mit meiner Empfehlung. Alles andere ist in der Spec entschieden.

**Q1 – Scrolling: one scroll area per panel, or the whole page scrolls?**
Each panel scrolling on its own makes swiping between scrolled panels clean and keeps positions for free. The price in Safari (not installed to the home screen): the address bar does not shrink while scrolling, and tapping the status bar does not jump to the top (tapping the active tab does instead).
- **A (recommended):** one scroll area per panel (§3). The costs vanish once MOVA is installed to the home screen (PWA, phase 8).
- B: the page scrolls. Safari's bar shrinks, but the pager needs fake offsets and a scroll jump after every switch; more complex and more likely to flicker.
- C: A now, and re-check after the first week of real use on the iPhone.

**Q2 – Bottom bar: icons + labels or labels only?**
- **A (recommended):** small line icons + tiny uppercase labels (§5.3). Faster to hit without reading, still calm.
- B: labels only ("TODAY · CREW · ME"), pure typography like reference image 2. Very clean, slightly slower to scan.
- C: icons only. Smallest, but three abstract icons need learning.

**Q3 – Which tab opens when you start MOVA?**
- **A (recommended):** always Today, because starting a workout is the main job.
- B: the last used tab (remembered on the device).
- C: resume the last tab only if you come back within 30 minutes, otherwise Today.

Whatever you pick, a direct link (e.g. `/crew`) always opens that tab.

### Answers (user, 2026-12-16)
- Q1: **A** – one scroll area per panel. **Superseded (user, 2026-12-16, after the iPhone test):** the document scrolls so Safari's toolbar shrinks (amendment 2, §3). Effectively option B; its costs (offsets, scroll restore) are solved in §3.3–§3.4.
- Q2: **A** – icons + labels.
- Q3: **A** – always open on Today.
