# Review – Spec 02 Navigation (`feature/navigation`)

> Reviewer: advisor · Date: 2026-12-16 · Against: `docs/specs/02-navigation.md`, CLAUDE.md, `.claude/skills/emil-design-eng`
> Scope: the four commits after `dedd3cf` (e405712, b999345, 21b77f8, 5411f9a). I read the files directly.
> Not done in this session: I had no shell, so I could not run `git diff`, `oxlint`, the build or a browser. I checked the commit author and subjects in `.git/logs/HEAD`. The commit bodies (Co-Authored-By trailers) and the lint output still need a check by the main session (§5).

**Verdict: FIX FIRST.** There are two blockers. Both are small, and both would show up on the iPhone in the first minutes of testing. The architecture is right: the progress store, the replace/push history model, the exit retention in SheetHost, the px-only sheet motion, the clip-path bar and the reduced-motion branches all follow the spec closely. I accept all seven reported deviations (§3).

---

## 1. Findings by severity

### Blockers

**B1 – A drag during the sheet's exit can leave an invisible-to-close modal over the whole app.** `src/animations/useSheetDrag.ts:62-73`, `:120-125`, `:149-165`; `src/components/SheetShell.tsx:117-127`; `src/app/AppShell.tsx:81-91`
The sheet stays touchable while it animates out. Here is how the app gets stuck:
1. The user taps ✕, presses Esc or taps the scrim. `closeSheet` navigates, `open` turns false, and the exit tween starts. Its `onComplete` is what calls `finish()`.
2. Within the 280 ms exit (or the 160 ms fade after a back swipe), the finger lands on the header, or on the body at `scrollTop 0`, and moves down. `begin()` calls `gsap.killTweensOf(panel…)`, so the exit tween and its `onComplete` are gone.
3. The user releases below the threshold, and the snap-back runs. The sheet is fully visible again, but `open` is false, the URL is `/today`, and the dialog is still `showModal()`.
4. ✕, Esc and the scrim all call `closeSheet`, and `closeSheet` returns early because `splat === ''`. The modal dialog blocks the whole page, so only a reload helps.

A swipe-down right after a tap on ✕ is a normal two-handed or impatient gesture.
*Fix:* do not start a drag while the sheet is closing. Pass `open` into `useSheetDrag` and return early in `onHeaderDown` and `onTouchStart` when `!latest.current.open`. As a second guard, set `pointer-events: none` on the dialog while `!open`, using a `data-closing` attribute toggled in the close branch.

**B2 – Pause, then release, still counts as a flick (pager and sheet).** `src/animations/gesture.ts:45-63`; `src/app/Pager.tsx:125-127`, `:202-205`; `src/animations/useSheetDrag.ts:84-88`, `:137-141`, `:172-176`
The velocity window is measured from the last *move* sample, not from the release. iOS sends no `pointermove`/`touchmove` while the finger rests. So a user who drags to about 20 % (or pulls the sheet down a bit), holds still for half a second and then lets go still gets the speed of the last movement. That speed is often over 400 px/s, so the gesture commits or dismisses. Peek-and-let-go is common, and the spec requires that it springs back (§13: "below a quarter it springs back", "a slow short pull springs back").
*Fix:* make the tracker time-aware at release. Change it to `velocity(nowMs)`, which drops samples older than `nowMs - VELOCITY_WINDOW_MS` and returns 0 when fewer than 2 are left. In every release handler, `add()` the release position with `event.timeStamp` first, then call `velocity(event.timeStamp)`. Also fix the first sheet sample: the body drag calls `begin(touchStartY, event.timeStamp)` with the *move* timestamp (`useSheetDrag.ts:165`). Store the `touchstart` timestamp and use it there.

### Should-fix

**S1 – Vertical drift while paging (iOS).** `src/app/Pager.tsx:175-200`, `:251-254`
`touch-action: pan-y` lets the browser start a vertical pan at any point of the touch. Pointer events cannot cancel it. WebKit is known to scroll the panel vertically during a mostly horizontal drag, which makes the page wobble diagonally. It can also send a late `pointercancel` in the middle of a swipe.
*Fix:* add a non-passive `touchmove` listener on the viewport that calls `event.preventDefault()` while `phase === 'dragging'`. Do nothing in `pending`, so native vertical scroll still wins there. Embla and Swiper use the same belt-and-braces approach. Remove the listener in the cleanup.

**S2 – The pager can wedge in a non-idle phase.** `Pager.tsx:149-163`, `:202-206`
`phase` only goes back to `idle` on a matching `pointerup`/`pointercancel`. If that event never reaches the viewport (target removed from the DOM, capture lost, a dialog opened mid-touch), every later `pointerdown` hits `if (phase !== 'idle') return`, and swiping is dead until reload. This is the same bug class as phase-1 S1.
*Fix:* at the top of `onPointerDown`, treat `event.isPrimary` as a new gesture. If it is set, reset `phase = 'idle'`, clear `data-dragging` and continue. Only non-primary pointers take the "second finger" branch.

**S3 – The bar flashes fully highlighted on first paint.** `src/app/BottomBar.tsx:37-65`; `src/styles/index.css:224-230`
The clip-path is first written in a `useEffect`, which runs after paint. `.bar-active` has no default clip, so the first frame shows the whole bar on `--surface-2` with all three items bright.
*Fix:* use `useLayoutEffect`. It runs after the Pager's layout effect, so `getProgress()` is already correct. Also give `.bar-active` a safe default, `clip-path: inset(0 100% 0 0)`.

**S4 – On Safari, focus never returns to the trigger.** `src/app/AppShell.tsx:74`; `src/app/SheetHost.tsx:48-52`
Safari (iOS and macOS) does not focus a `<button>` on tap or click. So `document.activeElement` is `<body>`. Then `usable` is true (body is an HTMLElement, connected and not inert), and `body.focus()` does nothing. The heading fallback never runs, and the acceptance item "closing returns focus to the trigger" fails on the target device.
*Fix:* in `ShellInner`, record the last pressed control with a document `pointerdown` listener in the capture phase, storing `target.closest('a, button, [tabindex]')`. `openSheet` then uses `document.activeElement` unless it is `body`/`null`, and otherwise the recorded element. In `handleExited`, treat `body` as "no trigger", so the heading fallback runs.

**S5 – The chip row on Me blocks vertical scrolling.** `src/features/me/MePanel.tsx:25`
`touch-pan-x` on the chip row (it is a scroll container) means a vertical drag that starts on the chips scrolls nothing. The panel above it never moves. This is my spec error (§7.3).
*Fix:* remove `touch-pan-x`, or use `touch-pan-x touch-pan-y`. `data-pager-ignore` already keeps the pager away. I will amend spec §7.3.

**S6 – `closingRef` survives a reopen.** `AppShell.tsx:45`, `:74-76`, `:84-86`, `:102-105`
`closingRef` is only reset by an in-app `openSheet` or by `setSheetPresent(false)`. If the sheet comes back during its exit (browser forward or the right-edge swipe, which `SheetShell` already supports via `wasOpen`), `closingRef` stays true. After that, ✕, Esc and the scrim do nothing.
*Fix:* `useEffect(() => { closingRef.current = false }, [splat])`. The guard only has to cover the short window between `navigate(-1)` and the `popstate`.

### Nits

- **N1 – The ResizeObserver kills settles on height-only changes.** `Pager.tsx:215-220`: store the last width and return early when `viewport.clientWidth` is unchanged.
- **N2 – Sheet snap-back is out of sync.** `useSheetDrag.ts:109-113`: the scrim uses a fixed `duration.base`, while the panel uses `settleDuration(...)`. Compute the duration once and use it for both.
- **N3 – Redundant reduced-motion block.** `index.css:232-237` repeats the base `.bar-link:active` rule exactly. Remove it, or turn it into a comment ("opacity press is kept under reduced motion").
- **N4 – Press feedback on the active bar item is invisible.** `index.css:220-222`: the base link dims under the opaque active layer. This is acceptable because the tap scrolls to the top. Optional: `.bar-items:has(.bar-link[aria-current]:active) .bar-active { opacity: 0.85 }`.
- **N5 – StrictMode hides the open slide in dev.** `SheetShell.tsx:97-116`: in dev, the second effect run sees `dialog.open === true` after the context revert and takes the "reopen" branch, so locally the sheet appears without sliding. Production (staging) is unaffected. Add a comment so nobody "fixes" the animation based on what `npm run dev` shows.
- **N6 – Guard the id-prefix assumption** (deviation 6). `AppShell.tsx:68`: in dev, check that `matchSheet(path without tab)?.def.id === id`, and `console.error` if not.
- **N7 – Sheet drag tweens live outside any GSAP context.** `useSheetDrag.ts:95-113`: a route change mid-dismiss would let the tween call `onDismissed` after unmount. This is harmless today. Kill the tweens of `panel`/`targets()` in the effect cleanup.

### Security / RLS
No Supabase calls and no user data in this phase. RLS impact: none ✅.

---

## 2. Spec conformance

| § | Status | Notes |
|---|---|---|
| 2 Routes & history | ✅ | Route table, `/` replace, unknown tab or sheet → replace, tabs replace, sheets push, deep-link close replaces, nav source in a ref, titles, `scrollRestoration`. S6. |
| 3 Shell & scroll | ✅ | Grid shell, `clip`, per-panel scrollers with `contain`, root bounce untouched, `touch-action: none` on bar/scrim/header, `[data-dragging]` rules. S5. |
| 4 Pager | ⚠️ | Axis lock 10 px / 30°, edge 24 px, ignore selectors, multi-touch, commit rule, rubber band, settle formula, tap 0.30/0.36 with retarget, instant key/pop/initial, visibility, resize, `inert`. B2, S1, S2. |
| 5 Bottom bar | ⚠️ | Links with `aria-current`, modifier clicks pass through, `detail === 0` → key, active tap scrolls to top, two layers + clip-path from the store, radius read from the token, icons as specified. S3. |
| 6 Sheets | ❌ until B1 | URL-backed, exit retention, fade on back, slide on button/Esc/scrim, drag zones, header capture after 10 px, body decides on the first `touchmove`, typing guard, rubber-band lift + `::after`, release rules, reduced branches, swap crossfade, idempotent close. B1, B2, S4. |
| 8 Motion | ✅ | Only transform/opacity/clip-path; every GSAP path branches on reduced motion; durations from `duration`/`sequence`. |
| 9 A11y / keyboard | ⚠️ | Arrow-key guards (modifiers, inputs, sliders, `data-pager-ignore`, sheet open), focus after an arrow switch, `inert`, nav label. S4. |
| 12 Files / API | ✅ | All files present. `Shell` is public; the extra internals stay internal (deviation 4). |
| 14 LINKS / decisions | ✅ | Pages table and decision entries added. The decision log already records "raw pointer events". |

---

## 3. Coder's deviations – decisions

| # | Deviation | Decision |
|---|---|---|
| 1 | Raw pointer events instead of Observer; `touch-action: pan-y` on each panel | **Accept.** Spec §4.1 allows it. `pan-y` on the panels is actually required: each panel is its own scroll container, so the viewport's value alone would not govern its pans. Keep the viewport rule too, because a touch that hit-tests through an `inert` panel lands on the track. Add S1. I will amend §4.1. |
| 2 | `startX` rebased at axis lock | **Accept.** It matches UIScrollView: no 10 px jump at the lock. The commit distance becomes 10 px longer, which you cannot feel. |
| 3 | 400 ms suppression timer starts at release | **Accept.** It is better than the spec: with a timer from the lock, a drag longer than 400 ms would let the click through. The cost is that a real tap within 400 ms after a swipe is swallowed, but the content is still settling then. |
| 4 | Extra internal ShellContext values | **Accept.** They are typed in `ShellInternals`, and `useShell()` narrows them to the public `Shell`. |
| 5 | AppShell sets `document.title` for tab and sheet | **Accept.** One owner is better than two. |
| 6 | `openSheet` builds `/<tab>/<id>/<param>` | **Accept** with the dev guard from N6. It is documented on `SheetDef.path`. |
| 7 | `Filler` on Today and Crew | **Accept.** §7 requires every panel to be ≥ 2.5 screens tall. Delete `Filler` with the placeholders. |

---

## 4. Animation review

| Before | After | Why |
|---|---|---|
| Drag can start while the sheet exits (`useSheetDrag.ts:120`, `:149`) | Drag starts ignored when `!open`; `pointer-events: none` on a closing dialog | An interrupted exit leaves a modal no button can close (B1) |
| Velocity from the last move sample (`gesture.ts:53`) | `velocity(releaseTime)` with the release sample added | Hold-then-release must never fling (B2) |
| Vertical pan allowed during a locked horizontal drag | Non-passive `touchmove` → `preventDefault()` while `dragging` | The page must move on one axis only; diagonal wobble feels broken (S1) |
| Active bar layer unclipped until a passive effect (`BottomBar.tsx:37`) | `useLayoutEffect` + default `clip-path` | No first-frame flash of a fully lit bar (S3) |
| Snap-back: panel `settleDuration`, scrim fixed 0.24 s (`useSheetDrag.ts:104-113`) | Same computed duration for both | Scrim and panel should land together |
| Resize realign on any size change (`Pager.tsx:215`) | Only when the width changed | A height change must not cut a running settle |

What is good: the settle hand-off (`DRAWER_INITIAL_SLOPE` 2.25 = 0.72/0.32 ✅), the asymmetric sheet timing (0.40 in, 0.28 out, 0.16 fade on back), the clip-path color change exactly at the pill edge, the reduced-motion tap fade, direct manipulation kept under reduced motion, and no `ease-in` or `scale(0)` anywhere.

---

## 5. Hygiene, lint, build warning

- **Tokens:** no hex/rgb, ms or cubic-bezier literals in the new files. Gesture thresholds come only from `gesture.ts`. Px geometry (`gap: 2px`, `padding-bottom: 32px`, pill insets, grabber) is spec geometry, not tokens ✅.
- **Commits:** all four commits are authored by `v.misenko@web.de` with Conventional Commit subjects (`.git/logs/HEAD`). I could not read the commit bodies. The main session should run `git log --format=%B dedd3cf..HEAD | grep -i co-authored` (expected: no output).
- **Lint:** not run. By inspection, I found no ref reads in render bodies in the new files.
- **`hover` custom-variant warning:** `src/styles/index.css:8` is phase-1 code. Review 01 already verified hover gating on `feature/design-system`, which is merged into staging (merge 077a256), so it predates this branch. Confirm with `git show staging:src/styles/index.css | grep custom-variant`. It is harmless: Tailwind v4's built-in `hover` already uses `@media (hover: hover)`, and our override adds `(pointer: fine)` on purpose (spec 01 §8), so a "redefines a built-in variant" warning is expected. It is not a blocker. Leave a comment on that line if the warning is noisy.

---

## 6. Only verifiable on the iPhone (after the fixes)

- Diagonal swipes: no vertical drift while paging (S1), and no late `pointercancel` mid-swipe.
- Peek-and-hold, then release: the pager springs back, and the sheet stays (B2).
- Tap ✕, then immediately swipe down on the sheet: it closes cleanly and never sticks (B1).
- The first `touchmove` in the sheet body at the top is cancelable (no native bounce before the drag takes over).
- Non-scrollable short sheet: an upward pull does not bounce the whole viewport.
- VoiceOver: after closing a sheet, the cursor returns to the card that opened it (S4).
