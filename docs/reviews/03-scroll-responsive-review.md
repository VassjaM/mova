# Review – Document scroll (spec 02 amendment 2) + Responsive layout (spec 03)

> Reviewer: advisor · Date: 2026-12-16 · Against: `docs/specs/02-navigation.md` (amended), `docs/specs/03-responsive-desktop.md`, CLAUDE.md, `.claude/skills/emil-design-eng`
> Scope: `bda9057..feature/responsive`, which covers 5e01c30, dfcfed3, c0d79b1 and 9007e43 on `feature/navigation` (plus aee0fd9) and 68ec8b0, 168c535, 0689852 and 8393a57 on `feature/responsive`. I read the files on the working tree (`feature/responsive`) directly. I had no shell, so there was no diff tool, no lint, no build and no browser.
> Commits: all eight are authored by `v.misenko@web.de` and use Conventional Commit subjects (`.git/logs/HEAD`). The coordinator confirmed earlier that the bodies of the navigation commits have no Co-Authored-By. Re-run the same `grep` on `bda9057..feature/responsive`.

**Verdict: FIX FIRST.** There are three blockers. All three show up in the first minutes of an iPhone test, and each is a small local fix. The scroll architecture itself is right:
- the swap runs in one layout effect before paint;
- the popstate probe is installed before React Router and snapshots first;
- the reference-counted lock is released in `finish` and on unmount;
- static mode clears every transform so the sticky aside works;
- markup never branches on the tier;
- the review-02 fixes (drag guard while closing, release-anchored velocity, `isPrimary` reset, the `touchmove` guard, the layout-effect bar clip, the Safari trigger fallback, the `closingRef` reset) are all in place.

---

## 1. Findings by severity

### Blockers

**B1 – An "instant" close (iOS edge-swipe back) never finishes: the sheet stays, and the page stays scroll-locked.** `src/components/SheetShell.tsx:75-77`, `:80-83`, `:159-160`
`openRef.current = open` is updated in a **passive** `useEffect`. The close branch runs in `useGSAP`, which is a **layout** effect, so it runs first. The tween variants call `finish()` later, from `onComplete`, when `openRef` is already false. The new `closeVariant === 'instant'` branch calls `finishRef.current()` synchronously, while `openRef.current` is still `true`, and `finish` returns at `if (openRef.current) return`. As a result:
- the dialog stays `showModal()` with the sheet at rest;
- `html[data-scroll-lock]` stays set, so the document cannot scroll;
- `onExited` never runs;
- the URL has no sheet any more, so ✕, Esc and the scrim go through `closeSheet` and hit `splat === ''`.

This is exactly the left-edge-swipe flow in spec 03 §17, and on iOS 18+ `hasUAVisualTransition` is `true`, so it always takes this path. The app is dead until reload.
*Fix:* keep `openRef` current before any layout effect reads it. Replace the passive effect at `:75-77` with `useLayoutEffect(() => { openRef.current = open }, [open])`, declared **above** the `useGSAP` call, and also write `openRef.current = open` as the first line of the main `useGSAP` callback. Do the same for `finishRef` (`:89-91`), so a synchronous call never runs the previous render's closure.

**B2 – A touch during a settle freezes the track between two panels.** `src/app/Pager.tsx:201-209`, `:226-229`, `:242-246`
`onPointerDown` kills the running settle or tap slide on **every** accepted touch. If that touch then becomes a vertical scroll (`ignored`, or a `pointercancel` from Safari), or is just a tap, nothing settles the track again. It stays at, for example, `x = −0.9 × width`, with a strip of the old panel visible, until the next horizontal swipe. With document scrolling, "swipe, then immediately scroll the new page" is the most natural follow-up. This bug was already in phase 2, and I missed it in review 02.
*Fix:* do not kill on press. In `onPointerDown`, call `tween?.pause()`. At the axis lock (`pending → dragging`), call `killTween()` and take `startP = currentP()` there. On `ignored` (`:227`) and on a pointer end from `pending`/`ignored` (`:245`), resume: `tween ? tween.resume() : settleTo(latest.current.index, 0)` when `Math.abs(currentP() − index) > 0.001`. `setMode` and `goTo` kill as today.

**B3 – After a sheet is closed by an edge swipe, the next in-app open has no animation** (deviation 1). `src/app/SheetHost.tsx:28-40`
`seenPops` is only resynced when a sheet **appears**. Closing by back is itself a `popstate`: the ✕ close uses `history.back()` too. So the next in-app open (a push) sees `getPopCount() !== seenPops` and is treated as a pop. It then reuses the close's `lastPopVisual()`:
- after an edge-swipe close (`'browser'`), the next card tap opens **instantly**;
- in browsers without `hasUAVisualTransition` (`'unknown'`), every open after the first close **fades** instead of sliding.

*Fix:* ask the router instead of counting: `const navType = useNavigationType()` (React Router), `isPop = !firstSheet && navType === 'POP'`. `PUSH` (in-app open) and `REPLACE` (sheet swap, deep-link close) are then never mistaken for a pop. `getPopCount` can go. Keep the probe for `lastPopVisual()` and `snapshotActive()`. If you keep the counter for some reason, resync `seenPops` whenever `match` turns null as well.

### Should-fix

**S1 – Coming back to a tab that was scrolled near its bottom lands up to ~126 px higher.** `src/app/Pager.tsx:106`; `src/styles/index.css:206-209`
The clamp `panel.scrollHeight − innerHeight` is measured on an **inactive** panel, and the inactive rule removes `padding-bottom: var(--panel-end)` (60 + 34 + 32 = 126 px on a Face ID iPhone). The real maximum scroll of that tab, once it is active again, is 126 px larger. The swap also runs after React has moved `data-active`, so the outgoing panel is clamped too short on every switch (the comment at `:295`, "old document still in place", is wrong). This fails spec 02 §13 "exactly where you left it" whenever you left a tab within ~126 px of its end.
*Fix:* add the active panel's end padding to the clamp: `const end = parseFloat(getComputedStyle(panels()[activeIndex]).paddingBottom)`, and clamp to `max(0, panel.scrollHeight + end − window.innerHeight)`. Correct the comment at `:295`.

**S2 – Rotation in the middle of a swipe.** `Pager.tsx:262-271`
The ResizeObserver realigns the track while `phase === 'dragging'`. The next `pointermove` then continues with the old `startP` and the old width, and the track jumps. *Fix:* if `phase` is `pending` or `dragging`, end the gesture as `ignored` (the same three lines as `setMode`) before realigning.

**S3 – Tier-change focus hand-over can pull focus that was not lost** (deviation 5). `src/app/AppShell.tsx:185-201`
`lastNavHrefRef` is only rewritten on `focusin`. If you focus a nav link, then click plain page content (focus goes to `<body>`, and no `focusin` fires), and then resize across a tier, focus jumps to a nav link. *Fix:* clear the ref on a `pointerdown` outside `nav[data-nav]`, and on a `focusout` whose `relatedTarget` is outside the nav.

### Nits

- **N1 – `scrollTo({ behavior: 'instant' })`** (`Pager.tsx:296`): `'auto'` is equivalent here, because the spec forbids a global `scroll-behavior: smooth`. It also avoids depending on WebKit's support for the newer `'instant'` value. Switch to `'auto'` and keep the comment.
- **N2 – Settle under document scroll:** after B2, a vertical scroll during the resumed settle moves the outgoing panel with the page (its `y` was set at the swap). This is acceptable and needs no code. Check it on the device.
- **N3 – `touchmove` listener cost:** the non-passive listener on `<main>` makes every iOS scroll start wait for the main thread. It must be registered up front (WebKit decides cancelability at touch start), so keep the handler as trivial as it is now. Never add work to it.
- **N4 – Deviation 4 (one-frame lag):** acceptable. `matchMedia` `change` fires inside the rendering steps, and the `useSyncExternalStore` update renders synchronously before paint, so in practice there is no visible frame. Add a one-line comment in `layout.ts`.

### Security / RLS
No Supabase calls and no user data. RLS impact: none ✅.

---

## 2. Spec conformance

| Area | Status | Notes |
|---|---|---|
| Spec 02 §3.2 CSS (document scroll) | ✅ | `svh` minimums, `clip` + `overflow-anchor: none`, grid track with `align-items: start`, zero-height inactive panels, fixed bar, gutter, lock rule, `lvh` grain |
| §3.3 scroll memory / swap | ⚠️ | Snapshot before every commit (goToTab, axis lock, probe), swap before paint, read-back after `scrollTo`. S1 (clamp), N1 |
| §3.4 swipe on document scroll | ❌ until B2 | Neighbour offsets from the live `scrollY` at the lock ✅, `touchmove` guard ✅ |
| §3.5 fixed bar | ✅ (device) | Opaque `--bg`, safe-area padding, `touch-action: none`, `--panel-end`. Items capped to `--column-max` (deviation 2 is spec 03 §5.1 itself, accepted) |
| §6.7 scroll lock | ❌ until B1 | Locked after `showModal`, unlocked in `finish` and on unmount, reference-counted ✅. The instant close never reaches `finish` |
| Spec 03 §2.2 pop animation | ❌ until B1/B3 | Probe order ✅ (installed before render, so its listener runs before React Router's) |
| §3–§5 tiers, nav | ✅ | Queries identical in CSS/TS/tokens; both navs mounted with `data-nav`; rail/sidebar density by CSS; no travelling pill; static pages ignore touch |
| §5.4 static mode | ✅ | Transforms cleared, one grid cell, `visibility: hidden` + `inert`, swap before the 160 ms fade, progress set for the hidden bar |
| §6 frame, grid, wide placeholders | ✅ | `panel-frame`, `card-grid`, sticky aside (works: `clip` and no transforms in static), chips wrap at medium |
| §7 type | ✅ | `type-display-title` / `--fs-display-hero` stepped by tier |
| §8 side sheet | ✅ | `data-presentation`, `x` axis, travel from the real rect, no grabber or `::after`, drag only on compact, presentation change = rest state or finish |
| §12 tier change | ⚠️ | Gesture ends as ignored, tweens killed, sheet rest/finish, focus hand-over. S2, S3 |
| Tokens | ✅ | No hex, ms or bezier literals in the new code. Breakpoint literals only in `index.css` variants/blocks, `tokens.css` and `layout.ts`. Px spacing values are spec geometry |

---

## 3. Coder's deviations – decisions

| # | Deviation | Decision |
|---|---|---|
| 1 | Pop detected by a pop counter compared in SheetHost | **Rejected.** A back-close is itself a pop, so in-app opens get misclassified (B3). Use `useNavigationType() === 'POP'` |
| 2 | Bar capped to the 480 px column on `feature/navigation` | **Accept.** It is the same rule spec 03 §5.1 adds (`.bar-items` capped, background full width) |
| 3 | At exactly 1280 px, Today's recent cards stay at 1 column (≈ 566 px < 576) | **Change the spec, not the code.** `--card-min: 280px` is right for touch-sized cards, and one column of wide cards in the right pane is fine. The result also depends on the scrollbar gutter (overlay scrollbars on macOS give 576 → 2 columns; classic scrollbars give 1). I will amend spec 03 §6.3/§17 to "1 column at medium; 2 columns from ≈ 1300 px window width" when the main session asks |
| 4 | `data-mode` from the JS tier, CSS from media queries | **Accept** (N4) |
| 5 | Focus hand-over via `focusin` memory | **Accept with S3** |

---

## 4. Animation review

| Before | After | Why |
|---|---|---|
| Instant close calls `finish()` while `openRef` is stale (`SheetShell.tsx:160`) | Layout-time `openRef` update before `useGSAP` | "Instant" must mean gone, not stuck. Today it leaves a modal and a locked page (B1) |
| Press kills the settle; a scroll or tap leaves the track at 0.9 (`Pager.tsx:202`) | Pause on press, kill at the axis lock, resume otherwise | The track must always come to rest on a panel. A half-visible neighbour reads as broken (B2) |
| Edge-swipe close → next card tap opens without a slide (`SheetHost.tsx:36`) | `useNavigationType()` decides pop vs push | In-app opens always slide. Only browser-animated pops skip (B3) |
| Return lands 126 px above where you left (`Pager.tsx:106`) | Clamp includes `--panel-end` | Spatial memory is the point of per-tab positions (S1) |

What is good:
- the static-mode fade starts only after the swap, so the fade shows the incoming area already at its own position;
- a tier change never animates;
- the side sheet travels exactly its distance to the edge;
- reduced motion keeps the opacity fades and direct manipulation;
- no `ease-in` and no `scale(0)`.

---

## 5. Only verifiable on the device (after the fixes)

**iPhone (Safari 18/26, bottom tab bar):**
- the toolbar shrinks while scrolling on all three tabs;
- the fixed bar does not jump while the toolbar moves or after the keyboard closes (WebKit 297779 / FB20249802);
- a swipe right after a scroll, and a scroll right after a swipe (B2);
- a left-edge swipe with a sheet open (B1), then tapping another card (B3);
- the status-bar tap;
- after an open and close, the page has not moved and can still scroll;
- pull-to-refresh sensitivity.

**iPad:**
- the rail, touch swipe does nothing, the fade switch keeps each area's position;
- the side sheet, rotating with a sheet open and Note text typed;
- Stage Manager resizing across 768 px during a touch.
