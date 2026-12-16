# Review – Spec 04 Launch splash (`feature/splash`)

> Reviewer: advisor · Date: 2026-12-16 · Against: `docs/specs/04-splash.md`, CLAUDE.md, `.claude/skills/emil-design-eng`
> Scope: commits c0f25c2, 8042fcd and dccc8d4 on top of 5099d0e. I read the files directly. I had no shell, so I ran no diff, lint, build or browser, and I did not check the commit bodies for Co-Authored-By.

**Verdict: APPROVE WITH CHANGES.** There are no blockers. The splash is correct where the iPhone is most sensitive:
- **No white flash:** `html` gets `#0f0e0c` and `color-scheme: dark` inline, before any other CSS.
- **No font swap on the wordmark:** it uses its own family name with `font-display: block`, and a same-URL `crossorigin` preload.
- **One request for the font:** the preload, the splash and the app's `@font-face` all point to `/fonts/…`.
- **Taps are never intercepted:** the splash has `pointer-events: none` and is removed from the DOM.
- **The splash cannot get stuck silently:** after 10 s, or on any boot error, a Reload button appears.

Three should-fix items remain, each a one- to five-line change.

---

## 1. Findings by severity

### Blockers
None.

### Should-fix

**S1 – ProgressRing: a delayed mount draw can overwrite a newer value.** `src/components/ProgressRing.tsx:51-78`
The `cancelled` flag is only set by the cleanup. With `revertOnUpdate: false`, a dependency change (a new `value`) does not cancel the previous run.

What happens if the value changes while the splash is still up (for example, live data arriving within the 300 ms font wait):
1. The second run tweens to the new value at once.
2. When the splash leaves, the first run's pending `.then(draw)` fires and tweens back to the **old** target.
3. The ring ends on a stale value.

This cannot happen in phase 2, because the value is static. It will happen once Today shows real data.
*Fix:* use a run counter: `const run = useRef(0)`. At the top of the callback write `const id = ++run.current`, and in `draw` check `if (cancelled || id !== run.current) return`. Keep `forget` for unmount.

**S2 – The Reload button stays tappable during the fade.** `index.html:58-61`
`.splash-fail` has `pointer-events: auto`. After a false alarm (a slow 3G boot of more than 10 s, or an unrelated rejection), `markAppReady` starts the fade, but for 280 ms an invisible-looking Reload button still sits over the app. A tap meant for a card then reloads the page.
*Fix:* add `#splash[data-leaving] .splash-fail { pointer-events: none; }`.

**S3 – A missing font would be cached as HTML for a year.** `vercel.json`
The syntax is right:
- `headers` with `source: "/fonts/(.*)"` is valid;
- Vercel serves existing static files before `rewrites`, so `/fonts/bebas-neue-latin-400.woff2` is **not** rewritten.

The problem is a path under `/fonts/` with no file behind it (a typo, or an old URL after the "rename on change" rule). The catch-all rewrite returns `index.html` with status 200, and the `headers` rule still matches the request path. The browser then stores HTML as that font with `immutable` for a year.
*Fix:* keep the SPA rewrite away from static folders: `"rewrites": [{ "source": "/((?!fonts/|assets/).*)", "destination": "/" }]`. Missing files then return a real 404, which is never cached as immutable.

### Nits

- **N1 – Replay can show a failure state.** `splash.ts:19-20`: the clone is taken when the module loads. If the bundle evaluated after the 10 s watchdog had already fired, the clone carries the visible "Taking longer than usual." and no `aria-hidden`. In `replaySplash`, reset the copy before inserting it: `fail.hidden = true; splash.setAttribute('aria-hidden', 'true')`.
- **N2 – Taps during the splash reach the app behind it.** Between the first commit and the fade (≤ 300 ms + 2 frames), `pointer-events: none` lets an impatient tap hit the app behind the splash. This matches spec 04 §9 ("taps reach the app") and is accepted. Mention it in the PR so nobody files it as a bug.
- **N3 – Jakarta can still swap after the splash.** On a slow network, the splash waits at most 300 ms for fonts. App body text may then swap from the fallback to Jakarta after the splash has left. This is accepted by spec 04 §5. Watch it on the device, and do not add a Jakarta preload (its URL is hashed).
- **N4 – Brief false alarm.** An `unhandledrejection` between commit and `data-leaving` (≤ ~330 ms) briefly shows "MOVA couldn't start." and then fades with the splash. It is non-destructive. No change needed.

### Security / RLS
No Supabase calls and no data. The inline `<style>`/`<script>` carry the CSP note in `index.html` ✅. RLS impact: none ✅.

---

## 2. Spec conformance

| § | Status | Notes |
|---|---|---|
| 3 Markup, head order, font strategy | ✅ | Preload with `crossorigin` before `#splash-css`; own `'Bebas Neue Splash'` with `block`; `#splash` outside `#root`; noscript; classic watchdog script before the module entry. App `@font-face` uses the same `/fonts/` URL. The woff2 file exists in `public/fonts/` |
| 4 Layout, wordmark, grain | ✅ | z 101, full-screen centered, `9rem`/`12rem` with the expanded query, 0.82 / −0.01em, `text-box` trim, same grain tile at 0/0 and 0.08, off under `prefers-contrast: more` |
| 5 Removal | ✅ | Idempotent `markAppReady`; fonts raced against 300 ms; two rAFs; `transitionend` (opacity, on `#splash` only) plus a fallback timeout; `#splash-css` removed; `whenSplashLeaving` resolves immediately without a splash. Callers: `ShellInner` and `StyleguidePage` only |
| 6 Animation | ✅ | CSS transitions; 280 ms opacity + scale 0.96 `snappy`; fast path ≤ 250 ms and reduced motion = 160 ms opacity only; the JS fallback timeout matches |
| 7 Handoff | ⚠️ | Ring mount draw gated with a `cancelled` guard and the reduced path ungated ✅. S1 |
| 8 Failure / edge | ⚠️ | Error, rejection and 10 s watchdog; non-destructive; `aria-hidden` dropped only on failure; bfcache needs no handling (the splash is already removed). S2, N1 |
| 9 Mirrored literals | ✅ | Every literal has a source comment; `tokens.css` has matching "mirrored" notes |
| 11 Files | ✅ | Including the `decisions.md` entry |

**Routes cannot strand the splash:**
- `/` and unknown tabs or sheets go through `Navigate` to `ShellInner`;
- `/dev/ui` keeps the splash up during `Suspense` and marks ready on mount;
- a render or lazy-chunk error with no error boundary reaches `window` via React 19's `reportError`, so the watchdog shows Reload.

---

## 3. Coder's deviations – decisions

| # | Deviation | Decision |
|---|---|---|
| 1 | Jakarta's latin `unicode-range` reused for Bebas | **Accept.** Fontsource uses the same Google "latin" range for every family |
| 2 | Legacy `.woff` dropped | **Accept.** Every target browser (Safari 18+, Chrome, Firefox) supports woff2 |
| 3 | Splash and style cloned at module load, in production too | **Accept.** The fade is reviewed on staging, which runs a production build, and the cost is about 2 kB in memory. Add N1 |
| 4 | Watchdog `error` listener in the capture phase, reacting only to `window` or `SCRIPT` targets | **Accept.** Runtime errors target `window`, and a failed `<script>` load only reaches `window` in the capture phase. Image, link and other resource errors are correctly ignored |

---

## 4. Animation review

| Before | After | Why |
|---|---|---|
| Delayed mount draw can fire after a newer value (`ProgressRing.tsx:77`) | Run-id guard | The ring must end on the latest value (S1) |
| Reload stays clickable while the splash fades (`index.html:61`) | `pointer-events: none` once `data-leaving` is set | A fading layer must not take taps (S2) |

What is good:
- an asymmetric, short exit (280 ms) with a subtle 0.96 scale and no scale from 0;
- the fast path avoids a stutter on warm loads;
- reduced motion is opacity only;
- the grain overlaps pixel for pixel, so the handoff is invisible;
- no entrance animation and no minimum duration;
- the ring starts about 100 ms into the fade, so it plays in view.

---

## 5. Only verifiable on the iPhone

- On reload and on pull-to-refresh, the first frame is dark with the Bebas wordmark (Web Inspector: one font request, no "preload not used").
- Back from another site (bfcache): no splash.
- The Today ring draws visibly after the fade starts.
- Reduced Motion: a 160 ms opacity-only fade.
- Slow boot over 10 s: Reload appears, then leaves with the splash without stealing a tap (after S2).
