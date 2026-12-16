# Review – Spec 01 Design system (`feature/design-system`)

> Reviewer: advisor · Date: 2026-12-16 · Against: `docs/specs/01-design-system.md`, PLAN §4/§10/§13, CLAUDE.md, `.claude/skills/review-animations`
> Scope: the source files on the checked-out branch, plus the built CSS and JS in `dist/` (used to check the generated utilities and the lazy chunk).
> Not done in this session: I had no shell, so I could not run `git diff`, `git log` or `oxlint`. The commit hygiene (Conventional Commits, no Co-Authored-By) and the exact lint output still need a check by the main session.

**Verdict: FIX FIRST.** One blocker and a group of should-fix items, all small and local. The foundation is solid: the tokens, type scale, grain, router/lazy chunk, SheetShell and most of the hold-to-log state machine follow the spec closely.

---

## 1. Findings by severity

### Blocker

**B1 – Tap mode: the completion check is invisible.** `src/animations/holdToLog.ts:80-87`, `:139-171`; `src/components/HoldToLogButton.tsx:116-129`, `:239`
In tap mode the fill ring is never drawn. `setArc(ring, 0)` at mount set it to `visibility: hidden`, and `buildTapPress` never touches the ring. `complete()` sets `progress.value = 1` but does not render it. So `buildComplete` morphs a hidden ring into the check. The user sees a chalk disc with no check. Tap mode is a decided user setting (§13 Q5), and on iOS this visual is the only feedback (no haptics).
*Fix:* in tap mode, `onPointerUp` should run the same path as the keyboard (`buildKeyboardFill` 160ms, then `complete`), as §9.7 describes for deliberate input. Also make `buildComplete` defensive: start the non-reduced branch with `setArc(parts.ring, 1)` (visible, full), then clear the dash props.

### Should-fix

**S1 – Hold button can lock forever.** `HoldToLogButton.tsx:145-170`, `:213-224`
`pointer.current` is only cleared in pointer handlers. If a cancel comes from `blur`/`visibilitychange`/`disabled` and the matching `pointerup`/`pointercancel` never arrives (pointer capture lost, release outside the window), `onPointerDown` returns early on every later touch. Touch pointer ids are new for every touch, so the stale id never matches again.
*Fix:* set `pointer.current = null` inside `cancel()` and `complete()`, and add `onLostPointerCapture={onPointerCancel}`.

**S2 – RollingNumber aligns digits from the right, so weight steps do not roll correctly.** `src/components/RollingNumber.tsx:41-45`, `:79-80`
Weight steps of 2.5 change the string length on every tap (80 → 82.5 → 85). With right-anchored slots:
- 82.5 → 85 rolls nothing (the rightmost '5' stays '5', and '2' vs '8' sits next to '.').
- 80 → 82.5 rolls '0' → '5', which mixes up place values.

This breaks §8.4: "only changed digits animate".
*Fix:* key the slots by their position relative to the decimal point. Integer digits are keyed `i0, i1…` counted leftward from the point, fraction digits `f0…` counted rightward, and the '.' gets its own key. Then 82.5 → 85 rolls the units digit 2 → 5 and drops ".5" without animation. Add a short why-comment.

**S3 – RollingNumber ghost digit jumps ~0.06em at roll start.** `RollingNumber.tsx:52` vs `:83`
The slot has `py-[0.06em]`, and the current digit sits in the content box. The ghost is `absolute inset-0`, so it starts at the padding edge, about 6px higher at 96px. The old digit jumps up before it rolls, which is visible at 0.25× slow-mo.
*Fix:* give the ghost the same padding (`absolute inset-0 py-[0.06em] text-center`), or position it at `top-[0.06em]`. Also replace the `_roll` DOM expando (`:14`) with a module-level `WeakMap<HTMLElement, Timeline>` (readability, no DOM monkey-patching).

**S4 – One new GSAP tween per frame for ring drawing.** `src/animations/arc.ts:7-10`, called from `onUpdate` in `holdToLog.ts:71,113-116,133` and `ProgressRing.tsx:48,63`
Each frame calls `gsap.set(..., { drawSVG })`. That creates a tween and re-measures the path length on every frame (about 42 tweens per hold). These tweens may also be recorded in the `useGSAP` context until unmount. It is wasteful on the iPhone during the exact moment that must not drop frames.
*Fix:* measure the length once per element (`getTotalLength()`, cached in a WeakMap) and write `strokeDasharray`/`strokeDashoffset` plus `visibility` directly in `setArc`. Keep the progress proxy, because it is what makes re-press continue from the current value.

**S5 – Timing literals outside the motion tokens (decision requested by the coder).** `holdToLog.ts:17,154,162,168,169,199`; `HoldToLogButton.tsx:32`; `ProgressRing.tsx:61`; `index.css:126`
§12 says: no raw ms outside `tokens.css`/`motion.ts`. **Decision:** the one-off values of the signature sequence (release 0.2, label-out 0.12, morph 0.36, pop 0.18, settle 0.32, label-in delay 0.08, tap-hint 1.2s, ring mount delay 0.1) do **not** become global duration tokens. They move into `motion.ts` as one named, commented group, e.g. `export const sequence = { holdToLog: {...}, ring: { mountDelay: 0.1 } } as const`, with spec section references. **Not** tokens: `SQUEEZE`, `RING_STROKE`, `TAP_NUDGE`, `TAP_THRESHOLD`, `MOVE_CANCEL_PX`. They are geometry and thresholds, and they stay as named local constants. `AUTO_RESET_MS` in `/dev/ui` may stay local (dev page behaviour).

**S6 – Spinner borrows the hold token.** `src/styles/index.css:120-127`
`animation: spinner-rotate var(--dur-hold)` means retuning the hold duration (a user decision) would silently change the spinner. The pulse uses a raw `1.2s`.
*Fix:* add `--dur-spinner: 700ms` and `--dur-spinner-pulse: 1200ms` to `tokens.css` (with TS twins in `motion.ts` if the sync check should cover them) and use those.

**S7 – Tailwind's default transition curve and duration leak in.** Built CSS: `--default-transition-timing-function: cubic-bezier(.4,0,.2,1)`, `--default-transition-duration: .15s`. Used by `transition-colors` in `HoldToLogButton.tsx:309` and `ColorsSection.tsx:101`.
That is a non-token curve, and the spec wants `ease` at `fast` for color changes (§7.2).
*Fix:* in `tokens.css` `@theme static` add `--default-transition-duration: 160ms; --default-transition-timing-function: ease;` and drop the `duration-[var(--dur-fast)]` arbitrary classes. If you prefer, keep a short comment that it mirrors `--dur-fast`.

**S8 – Toggle demo animates `left` and has a 32px hit area.** `src/features/dev-ui/ColorsSection.tsx:95-112`
This demo is the template for the phase-2 toggle, so it must be right:
- It animates a layout property.
- `h-8` (32px) is below the 48px minimum (§6.5).

*Fix:* knob at `left-1` always, `transform: translateX(24px)` when on, `transition: transform var(--dur-fast) var(--ease-snappy)`. Extend the hit area to 48 with an `after:` pseudo-element (same pattern as Button `s`).

**S9 – `reset()` is silently dropped during `completing`.** `HoldToLogButton.tsx:181-188`
If the caller advances to the next set within the roughly 500ms sequence (likely in phase 4 with fast users), the button stays `done` forever.
*Fix:* if the state is `completing`, call `activeAnimation.current?.progress(1)` (which sets `done`), then build the reset. Document this in the handle's JSDoc.

**S10 – Disabled stepper buttons end up at opacity 0.16.** `src/components/Stepper.tsx:75` plus `Button.tsx:92`
The wrapper gets `opacity-40`, and each disabled ± button gets another `opacity-40`.
*Fix:* when the whole group is disabled, apply the 0.4 to the label and value only, or skip the wrapper opacity and let the children carry it. The rule: one 0.4 per pixel.

**S11 – Disabled buttons still change color on hover/press.** `src/components/Button.tsx:7-11`
`pressable` blocks the scale, but the `hover:`/`active:` background variants still apply when `aria-disabled="true"`. §8.1 says "disabled … no press".
*Fix:* add `aria-disabled:pointer-events-none`. It is safe, because focus and the click swallowing stay intact for keyboard users. Or prefix the variant classes with `aria-[disabled=false]:`/`not-aria-disabled:`.

### Nits

- **N1 – Invalid content inside `<button>`.**
  - `HoldToLogButton.tsx:275`: a `<div>` stage inside the button. Use `<span className="absolute inset-0 block">`.
  - `Card.tsx:36-38`: the pressable card puts `<header>`/`<h3>` (and the demo puts `<p>`) inside a `<button>`. In the pressable branch render the title and label as `<span className="type-title-s block">`. Headings inside buttons are flattened by screen readers anyway.
- **N2 – Tap hint fires on non-release cancels.** `HoldToLogButton.tsx:149-158`: the hint also shows on blur, visibility change or a >10px move. §9.4 B defines it for a *release*. Pass a `reason` to `cancel()` and hint only on `pointerup`.
- **N3 – Squeeze ignores re-press progress.** `holdToLog.ts:57-61`: on a re-press from 50%, the fill completes after 350ms while the squeeze still runs for 700ms, so the pop starts from about 0.95 instead of 0.92. Use `duration: Math.max((1 - progress.value) * duration.hold - duration.press, 0)` for the squeeze leg.
- **N4 – Held Enter logs again after reset.** Enter auto-repeat fires repeated synthetic clicks; after the auto-reset (1.2s) a still-held Enter logs a second set. Track `event.repeat` in `onKeyDown` and ignore the following `detail === 0` click.
- **N5 – `data-state` has no disabled flag, and `filling` is not in the spec.** `HoldToLogButton.tsx:34,259`: add `data-disabled`, and add a one-line comment that `filling` is the keyboard/AT fill (§9.7). I will add it to the spec state machine.
- **N6 – `token()` only works for literal tokens.** `holdToLog.ts:35-37`: GSAP cannot tween `color-mix()`. Add a comment that tokens tweened by GSAP must resolve to a plain color, plus a dev-only `console.warn` if the value starts with `color-mix`.
- **N7 – Reduced-motion global rule** (coder point b). `index.css:82-93` is acceptable as a safety net and matches §7.3, but:
  - add `text-decoration-color, outline-color` to the allowed list (the link hover in §3.2.1 #5);
  - add a comment that it only governs CSS transitions, while GSAP code must branch on `useReducedMotion()`;
  - add a comment that an element must never combine `pressable` with GSAP transforms.
- **N8 – `pressable`** (coder point c): good, and the asymmetry (100ms in, 160ms out) is correct.
  - Add a comment that the four `transition-duration` values map to the four properties in order.
  - Add a comment that `pressable` must not be used on GSAP-animated elements (the CSS transition would fight the inline transform).
  - Optional: replace the inline `--press-scale` style on Card with a `pressable-soft` modifier utility.
- **N9 – SheetShell grain** (coder point e): correct diagnosis. `<dialog>` is in the top layer, so the page grain sits under it, and the inline `zIndex` at `SheetShell.tsx:99` has no effect (remove it). The dialog grain appears and disappears instantly while the panel animates. Wrap it (`SheetShell.tsx:117`) in a fixed wrapper that is faded together with the scrim.
- **N10 – Comment contradicts code.** `index.css:20-21`: the comment says "bounce shows the same color", but `overscroll-behavior-y: none` disables the iOS rubber-band on the page. **Question for the user:** keep native bounce (recommended, since `--bg` already fixes the color) or disable it? Until answered, remove the property and keep the background.
- **N11 – ProgressRing `aria-valuenow` can exceed the max.** `ProgressRing.tsx:74`: at 120% it reports 120 with `aria-valuemax` 100. Clamp `valuenow` to 100 and let `valuetext` carry "120%".
- **N12 – ProgressRing under StrictMode.** `ProgressRing.tsx:46-47`: in dev the second effect run sees `shown.current` set and plays the 400ms value-change instead of the 600ms mount draw. Dev only. Reset `shown.current = null` in a cleanup, or accept it and add a comment.
- **N13 – `/dev/ui` state leaks.** `DevToolbar.tsx`: palette, accent, grain attributes and `timeScale(0.25)` survive after leaving the page, and the grain slider's inline var overrides the `prefers-contrast` rule. Add an unmount cleanup that removes the attributes and inline vars and resets `setTimeScale(1)`.
- **N14 – Card has no hairline option.** `Card.tsx` lacks the optional `--line` border from §8.2. Add `outlined?: boolean` → `border border-line`.
- **N15 – Leftovers.** `index.html:2` `class="dark"` is unused. `package.json` lists both `@blobatar/react` and `blobatar`: keep `blobatar` only if it is a required peer dependency, otherwise remove it.
- **N16 – Lint** (coder point d): by inspection, no ref is read in a render body. Every `.current` read sits inside `contextSafe(...)` callbacks, effects, event handlers or GSAP callbacks. The rule cannot know that `contextSafe(fn)` only wraps `fn` and does not call it during render. So the 4 `refs` warnings are consistent with false positives. Suppress each with a targeted `// oxlint-disable-next-line <rule> -- contextSafe only wraps; runs in handlers`, so real future warnings stand out. For the `only-export-components` warning, name the file in the PR: a non-component value export should move to its own `.ts` file (as `sections.ts` already does); a type-only export is a false positive and can be suppressed with a reason. *I could not run oxlint in this session; the main session should confirm.*
- **N17 – gsap.ts registers every plugin.** It is fine now (GSAP only ships in the lazy `/dev/ui` chunk; verified in `dist/`). In phase 2, when screens import components, register plugins where they are first needed, or accept the size consciously.

### Security
- No secrets in the source, and no `service_role` anywhere. `supabase.ts` uses the publishable key from env only.
- `.gitignore` ignores `.env` and `.env.*` except `.env.example`.
- Phase 1 makes no Supabase calls; `/dev/ui` uses static data only.
- RLS impact: none. ✅

---

## 2. Spec conformance (section by section)

| § | Status | Notes |
|---|---|---|
| 3 Tokens / palette F | ✅ | All hex values, ramp 10–90 (+75), hover/press, accent, danger-bg(-hover), focus, `color-scheme`. Default color/radius/ease scales reset; `bg-transparent`/`stroke-current` still work (checked in built CSS). `prefers-contrast` and `forced-colors` present. D/E palettes for `/dev/ui` only. |
| 4 Grain | ✅ | Data-URI `feTurbulence` (0.8, 3 octaves, stitch, saturate 0), 160px tile, opacity token 0.08, fixed, top z, no blend mode, no background color, own layer. Hidden (opacity 0) under `prefers-contrast`. |
| 5 Typography | ✅ | Plus Jakarta latin wght only (own `@font-face`), Bebas latin 400, `font-synthesis: none`. All 15 `type-*` values match §5.3 exactly; display styles have tnum and `text-box` trim; labels have `case`. |
| 6 Spacing / safe area / targets | ⚠️ | Layout, radius, z tokens, `pt/pb/px-safe`, 480px column ✅. Toggle demo 32px (S8). Overscroll question (N10). |
| 7 Motion tokens | ⚠️ | Durations and eases match in CSS and TS, CustomEase registered once, `/dev/ui` sync check ✅. Literals (S5), spinner token (S6), Tailwind default curve (S7). |
| 8.1 Button | ⚠️ | Variants, sizes, hit-area pseudo-element, loading/aria-busy, press 100/160 ✅. Disabled color states (S11). |
| 8.2 Card | ⚠️ | Static/pressable/nested ✅, no hairline option (N14), heading inside button (N1). |
| 8.3 SheetShell | ✅ | Native dialog, Esc intercepted, scrim close, reopen-during-exit guard, focus return, asymmetric 400/280, reduced fade. N9 polish. |
| 8.4 Stepper + RollingNumber | ⚠️ | Semantics, keys, rapid taps, float rounding ✅. Roll alignment (S2), ghost offset (S3), double opacity (S10). |
| 8.5 ProgressRing | ✅ | 12 o'clock clockwise, 0 → no dot, >1 full, mount 600 / change 400, reduced instant. N11, N12. |
| 8.6 Avatar | ✅ | Sizes, surface backdrop, chalk ring, empty fallback, alt handling. |
| 8.7 StatLockup | ✅ (device) | Cap alignment of the label vs number needs a device check. |
| 9 Hold-to-log | ❌ until B1 | Geometry, timeline A/B/C/D values, t=0 `onComplete`, re-press continuation, tap hint, morph + dash clearing, reset, input edge cases, keyboard/AT click, live region, reduced variants ✅. Tap mode (B1), lockout (S1), reset race (S9). |
| 10 `/dev/ui` | ✅ | Lazy chunk verified in `dist/`, toolbar (palette F/D/E, gold tuner + rule checks, grain on/off/slider/frequency, slow-mo, live media indicators), all 12 sections incl. action ladder, primary vs danger, chart marks, live contrast table, digit width test, trim demo. |
| Router | ✅ | `/` + lazy `/dev/ui`, grain in App, iOS `touchstart` no-op in `main.tsx`. |

---

## 3. Animation review (review-animations format)

### Part 1 – Findings

| Before | After | Why |
|---|---|---|
| Tap mode: `buildTapPress` + `complete()` morph a ring that is still `visibility: hidden` (`holdToLog.ts:80`, `HoldToLogButton.tsx:239`) | Tap release runs `buildKeyboardFill` (160ms `snappy`) and then `complete`; `buildComplete` starts with `setArc(ring, 1)` | The completion is the only feedback on iOS; an invisible check reads as "did it log?" |
| Rolling slots keyed from the right (`RollingNumber.tsx:79`) | Slots keyed relative to the decimal point | 82.5 → 85 currently rolls nothing; the changed units digit must roll (§8.4) |
| Ghost digit `absolute inset-0` in a `py-[0.06em]` slot (`RollingNumber.tsx:52`) | Ghost `absolute inset-0 py-[0.06em]` | The old digit jumps ~6px before it rolls; visible at 0.25× |
| `gsap.set(el, { drawSVG })` on every `onUpdate` frame (`arc.ts:9`) | Cache `getTotalLength()` once, write `strokeDasharray/offset` directly | Per-frame tween creation and re-measurement during the one moment that must not drop frames |
| Toggle knob `transition-[left] … left-1/left-7` (`ColorsSection.tsx:108`) | `left-1` fixed, `translate-x-6` when on, `transition: transform var(--dur-fast) var(--ease-snappy)` | Never animate layout properties; this demo is the template for the real toggle |
| `transition-colors` with Tailwind's `cubic-bezier(.4,0,.2,1)` (`HoldToLogButton.tsx:309`) | `--default-transition-timing-function: ease`, `--default-transition-duration: 160ms` in `@theme` | Color changes use `ease` at `fast` (§7.2); no non-token curves |
| Squeeze leg fixed at 600ms while the fill leg shortens on re-press (`holdToLog.ts:57`) | Squeeze leg = `max(remaining × hold − press, 0)` | Tension and fill should end together, so the pop starts from 0.92 every time |
| Sheet grain on/off instantly with `showModal`/`close` (`SheetShell.tsx:117`) | Grain in a fixed wrapper faded with the scrim tween | No texture pop at the start and end of the sheet motion |
| Spinner `var(--dur-hold)`, pulse `1.2s` (`index.css:121,126`) | `--dur-spinner`, `--dur-spinner-pulse` tokens | A user retuning hold-to-log must not change the spinner |
| Tap hint on blur or >10px move (`HoldToLogButton.tsx:149`) | Hint only on a real `pointerup` below 25% | The hint explains a tap; it is noise after a scroll or app switch |

### Part 2 – Verdict

1. **Feel-breaking regressions:** tap-mode completion without a check (B1). Weight steps that do not roll (S2) and the ghost jump (S3) make the stepper, the most-used control in phase 4, feel broken.
2. **Missed simplifications:** none to delete. **Watch item:** completion is about 500ms with a `bouncy` settle on an action seen tens of times per workout. The spec chose this deliberately as the signature moment. After a real on-device workout, judge whether it gets tiresome. If it does, the first step is to shorten the settle (320 → 240ms), not to remove it.
3. **Performance:** per-frame `gsap.set` (S4); the `left` toggle (S8). The grain layer, sheet (transform/opacity) and roll (transform/opacity) are on the GPU ✅.
4. **Interruptibility & timing:**
   - Hold, release and re-press continue from the current progress ✅.
   - Asymmetry is correct everywhere: press 100 / release 160–200, sheet 400 / 280, hold 700 linear / release 200 `snappy` ✅.
   - The roll interrupt jumps to the end ✅.
   - Re-press squeeze needs to be scaled (N3).
5. **Origin, physicality & cohesion:**
   - No `scale(0)`; the label exits with blur 2px + 0.9 scale, which is good masking of the crossfade.
   - The sheet is centered (modal exemption).
   - No `ease-in` anywhere (the ease scale is reset, so `ease-in` does not even exist) ✅.
6. **Accessibility:**
   - Every GSAP path branches on `useReducedMotion()` ✅.
   - The CSS safety net is in place (N7).
   - Hover is gated behind `(hover: hover) and (pointer: fine)` ✅.
   - Reduced release fades the disc in 160ms where §9.8 says "instantly". That is accepted: a color fade is allowed under reduce and avoids a hard flash. I will align the spec text.

**Decision: Block** until B1, S2, S3 and S4 are fixed. Then re-review at 0.25× slow-mo (morph quality gate §9.4).

---

## 4. Coder's review points – answers

| # | Point | Answer |
|---|---|---|
| a | Morph/dasharray, colors read at call time, stale inline fill after a palette switch | Clearing `strokeDasharray/Offset` before the morph is right. Make it robust to the tap path (B1). Colors read at call time are correct. Stale inline `fill`/`stroke` only exists while the button is `done`/animating and is cleared by `clearProps` on release/reset. The palette never switches at runtime in production, so this is **accepted**. Add the comment from N6. |
| b | Global reduced-motion `transition-property !important` | Acceptable as a safety net (matches §7.3). Not too broad for phase 1. Extend the list and add the comments in N7. |
| c | `pressable` | Good. Add the comments in N8, and fix the disabled color states in Button (S11). |
| d | Lint warnings | The 4 `refs` warnings are consistent with false positives (contextSafe wrappers). Suppress them with reasons. The `only-export-components` warning depends on the file (N16). |
| e | SheetShell's own grain | Correct (top layer). Polish in N9. |

---

## 5. Only verifiable on the iPhone

- Grain visibility at arm's length and the `baseFrequency` choice. No grain repaint while scrolling or holding (Web Inspector → Layers/Paint flashing). Toolbar tint still samples `--bg`.
- Contrast from a screenshot with grain 0.08: primary label, `--text-low` on `--surface-1`, `--danger` on `--danger-bg` (each ≥ 4.5).
- Morph quality gate at 0.25× (after B1/S4). Ring stroke color crossing from chalk to ink while it is still over the dark area.
- `:active` press scale on touch (the `touchstart` fix). Press 100ms and release 160ms feel.
- Hold-to-log: no selection, loupe or callout; no page scroll; second finger ignored; >10px cancels; app switch cancels and does **not** lock the button afterwards (S1); VoiceOver double-tap vs double-tap-and-hold (document the result in the PR); "Set logged" announced.
- Reduced Motion and Increase Contrast toggled mid-session.
- **Stepper at max:** "999.5 KG" in `display-xl` between two 56px buttons inside a card at 390px is about 335px of content in about 310px of space. Check for overflow. If it overflows, step the value down to `display-l` when it has ≥ 5 characters (to be added to the spec).
- StatLockup: the `label` (untrimmed Jakarta) top vs the number's cap top. If it is off by a few px, apply `text-box: trim-both cap alphabetic` to the lockup label.
- No `label` wraps at 390px. Landscape safe areas. The sheet body scrolls without the page behind it moving.

---

## 6. Open question for the user
- **N10:** keep the native iOS rubber-band bounce on the page (recommended), or disable it with `overscroll-behavior-y: none` as the branch does now?
