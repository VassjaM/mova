# Spec 04 – Launch splash (wordmark while loading)

> Status: **Approved (variant A chosen by the user, 2026-12-16).**
> Author: advisor · Date: 2026-12-16 · Branch: `feature/splash` (from `feature/responsive`)
> Sources: PLAN.md §4, §10 · spec 01 §3, §4, §5, §7, §8.5 · spec 03 §7 · `index.html`, `src/main.tsx`, `src/styles/fonts.css`, `src/app/AppShell.tsx`, `src/components/ProgressRing.tsx`

---

## 1. Goal

On first open and on every reload, show a big **"MOVA"** wordmark on `--bg` while the app loads, and only while it loads. It is plain HTML/CSS inside `index.html`, so it appears with the first paint: no white flash, no layout jump and no font swap. Once React has committed the first view, the splash fades out quickly and the app carries on as before. There is **no artificial minimum duration**.

Out of scope: a native iOS startup image (phase 8, see §10), and any loading state for data. Supabase data shows its own placeholders later. The splash never waits for the network.

**Data model changes:** none. **RLS impact:** none. The splash makes no Supabase calls.

---

## 2. User flow

1. The user opens or reloads any MOVA URL. The first paint is `--bg` with grain and a centered "MOVA" wordmark.
2. The JS bundle loads, React mounts, and the first view (`ShellInner` or `/dev/ui`) commits under the splash.
3. Fonts settle (bounded wait, §5), the app paints one frame, then the splash fades out (§6) and is **removed from the DOM**.
4. First-view animations (the ProgressRing draw) start as the fade begins, so they play in view (§7).
5. If boot fails or takes more than 10 s, a short message with a **Reload** button appears under the wordmark (§8).

**Gestures / buttons:** the splash takes no input and has no gestures (`pointer-events: none`). The only control is the failure-state **Reload** button (§8), a normal `<button>`.

---

## 3. Markup and inline CSS (`index.html`)

Everything the splash needs lives in `index.html`. `tokens.css` is not loaded yet, so the values are **mirrored literals** (§9).

**Head, in this order:**
1. `<link rel="preload" href="/fonts/bebas-neue-latin-400.woff2" as="font" type="font/woff2" crossorigin>`. `crossorigin` is required even on the same origin, or the preload is not reused.
2. `<style id="splash-css">`, containing:
   - `html { background: #0f0e0c; color-scheme: dark; }`. This is what prevents a white flash on its own, before any other CSS arrives.
   - `@font-face { font-family: 'Bebas Neue Splash'; src: url(/fonts/bebas-neue-latin-400.woff2) format('woff2'); font-display: block; }`
   - the `#splash` rules (layout §4, grain §4.3, fade §6, failure state §8).
   - Keep it at roughly 2 kB. No other app CSS goes here.

**Body, before `#root`:**

```html
<div id="splash" aria-hidden="true">
  <span class="splash-word">MOVA</span>
  <div class="splash-fail" hidden>…</div>   <!-- §8 -->
</div>
<noscript><p class="splash-noscript">MOVA needs JavaScript.</p></noscript>
<div id="root"></div>
<script>/* §8 boot watchdog, ~15 lines, classic (non-module) script */</script>
```

`#splash` sits **outside `#root`**, so `createRoot` never touches it.

### 3.1 Font loading strategy (decided)

| Question | Decision | Why |
|---|---|---|
| Where the file lives | Copy `node_modules/@fontsource/bebas-neue/files/bebas-neue-latin-400-normal.woff2` once to **`public/fonts/bebas-neue-latin-400.woff2`** | Vite hashes assets imported from `src`/`node_modules` (`/assets/…-[hash].woff2`). Static `index.html` cannot know that hash, so a preload would point to a different URL and the font would download twice. A `public/` file has one stable URL. |
| App CSS | `fonts.css`: replace `@import '@fontsource/bebas-neue/latin-400.css'` with its own `@font-face` (`'Bebas Neue'`, `font-display: swap`, same `/fonts/…` URL, latin `unicode-range` as in the package), the same pattern already used for Jakarta | Preload, splash and app all share one URL, so there is **one request**. |
| Splash font-display | Its own family name, `'Bebas Neue Splash'`, with **`block`** | A swap on the wordmark (fallback → Bebas) is exactly the jump we must avoid. With the preload, the ~13 kB file normally arrives before the JS bundle, so the block period is not noticeable. In the rare case it is still loading, the user sees plain `--bg` for a moment, which looks like a normal dark launch. The app keeps `swap` for its text, which is why the family names differ. |
| Fallback after the block period (~3 s) | `'Arial Narrow', 'Impact', sans-serif`, uppercase | This only happens on a font failure. Accepted. |
| Caching | `vercel.json`: add a `headers` entry for `/fonts/(.*)` → `Cache-Control: public, max-age=31536000, immutable` | Without it, Vercel revalidates on every load, which costs a round trip before the wordmark can paint. Static files win over the SPA rewrite, so the rewrite needs no change. **If the font file ever changes, rename it** (for example `-v2`). |

---

## 4. Size, position, grain

### 4.1 Layout

- `#splash`: `position: fixed; inset: 0; z-index: 101` (one above `--z-grain: 100`); `display: grid; place-items: center`; `background: #0f0e0c`; `pointer-events: none`.
- It is centered on the **full screen**, not the safe area, because a later iOS startup image is full-screen too (§10). A 144 px word never reaches the notch or the home indicator, even in landscape (≥ 320 px tall), so no safe-area padding is needed.

### 4.2 Wordmark (mirrors `type-display-hero`, spec 01 §5.3 / spec 03 §7)

| Property | Value |
|---|---|
| font | `'Bebas Neue Splash'`, 400, `font-synthesis: none`, `-webkit-font-smoothing: antialiased` |
| size | `9rem` (144 px); `12rem` at `(min-width: 1280px) and (min-height: 500px)` (mirrors `--fs-display-hero`) |
| line-height / tracking | `0.82` / `-0.01em` |
| color | `#f2eee6` (`--text-hi`) |
| trim | `text-box: trim-both cap alphabetic`, so the cap height is optically centered. Engines without support center the line box, which is about 4 px off and acceptable. |
| case | Literal "MOVA" in the markup. No `text-transform` is needed. |

The wordmark has **no entrance animation**. It is there with the first paint.

### 4.3 Grain: yes, on the splash

The splash shows the **same grain as the app**: a `#splash::after` with the identical data-URI tile from `grain.css`, `160px 160px`, `opacity: 0.08`, anchored at 0/0. Under `prefers-contrast: more` it is turned off, like in the app.

Why: the splash sits above the app's grain layer. Without its own grain it would look flat, and texture would "switch on" as it fades. Both tiles are identical and aligned, so during the fade the two grains overlap pixel for pixel and the handoff cannot be seen.

---

## 5. When to remove it

New module **`src/app/splash.ts`** with:

- `markAppReady(): void`. It is idempotent (StrictMode calls it twice). It runs this sequence once:
  1. Wait for `Promise.race([document.fonts.ready, sleep(300 ms)])`. This waits for Bebas (preloaded, usually done) and for Jakarta if it is already in flight, but **never more than 300 ms**.
  2. Wait for two `requestAnimationFrame`s, so the first view has really been painted under the splash.
  3. Start the fade (§6) and resolve `whenSplashLeaving()`.
  4. On `transitionend` (opacity), or at a fallback timeout of fade duration + 100 ms, call `remove()` on `#splash`. Also remove `#splash-css`, which is optional but keeps the DOM clean.
- `whenSplashLeaving(): Promise<void>`. It resolves when the fade **starts**. It resolves immediately if there is no `#splash` in the DOM (bfcache restore, after removal, tests).

**Callers:** a mount `useEffect` in `ShellInner` (`AppShell.tsx`) and one in `StyleguidePage`. Nothing else.

**What the splash never waits for:** Supabase, auth, data fetches, lazy panels, images, `/dev/ui` sections. "Ready" means the first committed view, nothing more.

---

## 6. Animation

| | Normal | Fast path (ready ≤ 250 ms after navigation start) | Reduced motion |
|---|---|---|---|
| Trigger | `markAppReady` step 3 adds `data-leaving` to `#splash` | same | same |
| `#splash` | opacity 1 → 0 | opacity 1 → 0 | opacity 1 → 0 |
| `.splash-word` | `transform: scale(1 → 0.96)` (recedes into the app) | none | none |
| Duration | `exit` **280 ms** | `fast` **160 ms** | `fast` **160 ms** |
| Easing | `snappy` `cubic-bezier(0.23, 1, 0.32, 1)` | `snappy` | `snappy` |

- These are **CSS transitions** (compositor), not GSAP. The main thread is busy just after mount, and a CSS opacity/transform transition stays smooth anyway.
- The fast path is the anti-flicker rule. `performance.now()` is measured from navigation start. A warm, cached reload that is ready within 250 ms gets the short, opacity-only fade, so the wordmark reads as a brief blink of the brand, never a stutter. The splash is never skipped outright, because it has already been painted and a hard cut would look like a glitch. The fast path is chosen in JS by adding `data-fast` next to `data-leaving`.
- Reduced motion is handled in the inline CSS with `@media (prefers-reduced-motion: reduce)`: no transform, 160 ms opacity.
- No ease-in, no blur, no `will-change` left behind (the element is removed).

---

## 7. Handoff with first-paint animations

- **ProgressRing** (spec 01 §8.5): the **mount** draw waits for `whenSplashLeaving()`, then plays as before (`mountDelay` 100 ms + `emphasis` 600 ms). So the ring starts drawing about 100 ms into the 280 ms fade and is clearly visible. Value-change tweens and the reduced path (instant set) do not wait. The implementation goes inside the existing `useGSAP` callback: keep the arc at 0 and start the tween in `.then()`, guarded by a `cancelled` flag in the cleanup, so an unmount before the splash leaves never tweens a dead node.
- **Pager / BottomBar / sheets:** their first render is already instant (`navSource 'initial'`, indicator clip set in a layout effect). There is nothing to gate. A deep link to a sheet opens without animation under the splash, as spec 02 defines.
- **Rule for future first-paint animations** (SplitText headlines, number rolls): gate them on `whenSplashLeaving()`, and never on a fixed delay.

---

## 8. Failure and edge cases

| Case | Behavior |
|---|---|
| **JS disabled** | `<noscript>` paragraph, fixed at the bottom center above the splash (`z-index: 102`), system font, `#a8a398`, 15 px: "MOVA needs JavaScript." |
| **Boot error** (entry chunk 404 after a deploy, syntax error, failed lazy chunk) | The inline watchdog script listens to `error` and `unhandledrejection` **while `#splash` exists and has no `data-leaving`**. On the first event it shows `.splash-fail`. |
| **Slow boot > 10 s** | The watchdog timer (10 s) shows the same `.splash-fail`, with "Taking longer than usual." instead of "MOVA couldn't start." |
| `.splash-fail` content | One line of text (system-ui, 15 px, `#a8a398`) and a **Reload** `<button>` (48 px tall, `#21201d` fill, `#f2eee6` label, radius 16 px, `onclick="location.reload()"`), placed 32 px below the wordmark with `position: absolute`, so the wordmark does not move. Showing it removes `aria-hidden` from `#splash` and sets `pointer-events: auto` on `.splash-fail` only. **It is non-destructive:** if the app boots afterwards, `markAppReady` removes the splash as usual, so a false alarm (a slow 3G load, an extension error) costs nothing. |
| **bfcache / back-forward** | The splash was **removed** from the DOM before the page was cached, so a restore shows no splash. There is no `pageshow` handling, and `whenSplashLeaving()` resolves immediately. |
| **Pull-to-refresh (iOS)** | This is a real reload, so the splash shows, as on any reload. It is usually the fast path. Nothing special. |
| **`/dev/ui`** | Same splash (it is the same `index.html`). While the lazy chunk loads, `Suspense fallback={null}` keeps the splash in front, and `StyleguidePage` calls `markAppReady` on mount. **Motion section:** add a "Replay splash" button. `splash.ts` keeps a `cloneNode(true)` of `#splash` (dev use only) before removing it. Replay re-inserts the clone, waits 800 ms and runs steps 2 to 4, honoring reduced motion. This makes the fade reviewable on the iPhone without throttling. |
| Background tab at load | rAF is paused, so the fade starts when the tab becomes visible. That is correct. |
| Unknown route / `/` redirect | `Navigate` renders first. The splash leaves once `ShellInner` mounts. |
| CSP added later | The inline `<style>`/`<script>` will need hashes. Note this in `index.html`. |

---

## 9. Accessibility and the mirrored values

- `#splash` has `aria-hidden="true"`, contains nothing focusable and has `pointer-events: none`, so there is no focus trap and taps reach the app the moment the fade starts. `<title>MOVA</title>` stays in `index.html`, and `AppShell` sets "Today · MOVA" etc. as before. Screen readers announce the app, not the splash.
- The failure state is the only interactive part. It is shown only on failure, and only then does it drop `aria-hidden`.
- The wordmark is `#f2eee6` on `#0f0e0c`, a contrast of 16.7:1.

**Mirrored literals (duplication on purpose, because inline CSS cannot read tokens).** Comment each one in `index.html` with its source token, and add a comment in `tokens.css` next to the token ("mirrored in index.html splash"):

| Literal in `index.html` | Source |
|---|---|
| `#0f0e0c`, `#f2eee6`, `#a8a398`, `#21201d` | `--bg`, `--text-hi`, `--text-mid`, `--surface-2` |
| `9rem` / `12rem` + the expanded media query, `0.82`, `-0.01em` | `--fs-display-hero`, `type-display-hero` |
| grain data URI, `160px`, `0.08` | `grain.css`, `--grain-opacity` |
| `280ms`, `160ms`, `cubic-bezier(0.23, 1, 0.32, 1)` | `--dur-exit`, `--dur-fast`, `--ease-snappy` |
| `z-index: 101` | `--z-grain` + 1 |

**`motion.ts`:** no new tokens. `splash.ts` uses `duration.exit` / `duration.fast` for its fallback timeout. Its non-motion constants (`FONT_WAIT_MS = 300`, `FAST_PATH_MS = 250`) live in `splash.ts`. The 10 s watchdog lives only in the inline script.

---

## 10. Phase 8 note (PWA startup image)

When MOVA becomes an installable PWA, the `apple-touch-startup-image` set must be a **pixel match** of this splash: `#0F0E0C` with grain, "MOVA" in Bebas at 144 CSS px × DPR, centered on the full screen, plus `apple-mobile-web-app-status-bar-style: black-translucent`. Then launch is seamless: startup image → identical HTML splash → fade. Render the images from this exact markup (for example with a headless screenshot), so the wordmark is never drawn twice by hand. Any change to §4 must also update the startup images.

---

## 11. File notes for the coder

| File | Change |
|---|---|
| `public/fonts/bebas-neue-latin-400.woff2` | New: a copy of the Fontsource latin-400 woff2 |
| `index.html` | Preload, `#splash-css`, `#splash` markup, `<noscript>`, watchdog script (§3, §8). Comment every mirrored value (§9) |
| `src/styles/fonts.css` | Own Bebas `@font-face` with the `/fonts/` URL instead of the package import (§3.1) |
| `src/styles/tokens.css` | Comments only: "mirrored in index.html splash" next to the tokens in §9 |
| `src/app/splash.ts` | New: `markAppReady`, `whenSplashLeaving`, dev `replaySplash` (§5, §8) |
| `src/app/AppShell.tsx` | `ShellInner`: mount effect → `markAppReady()` |
| `src/features/dev-ui/StyleguidePage.tsx` | Mount effect → `markAppReady()` |
| `src/features/dev-ui/MotionSection.tsx` | "Replay splash" button |
| `src/components/ProgressRing.tsx` | Mount draw waits for `whenSplashLeaving()` (§7) |
| `vercel.json` | `headers` for `/fonts/(.*)` (§3.1) |
| `docs/decisions.md` | Add the entry in §13 |
| `LINKS.md` | No change (no new route or environment) |

---

## 12. Acceptance criteria

- [ ] **iPhone, reload on staging:** a dark screen with the wordmark from the very first frame. No white flash, no font swap and no movement of the wordmark. The fade is quick and the app appears behind it, and the Today ring draws visibly after the splash starts to leave.
- [ ] **iPhone, pull-to-refresh:** same as reload, usually the short fade.
- [ ] **iPhone, back/forward from another site (bfcache):** no splash.
- [ ] **Desktop devtools, "Slow 3G" + cache disabled:** the wordmark stays in Bebas the whole time (no fallback face), and the splash stays until the shell has rendered, then fades. The Network panel shows **exactly one** request for `bebas-neue-latin-400.woff2` and no "preload not used" console warning.
- [ ] **Fast path:** a warm-cache desktop reload uses the 160 ms opacity-only fade (check `data-fast` in Elements or the Animations panel).
- [ ] **Reduced motion (iOS setting and devtools emulation):** opacity only, 160 ms, no scale.
- [ ] **Contrast more:** no grain on the splash.
- [ ] **Grain handoff:** recorded at 0.25× in the Animations panel, the grain does not change during the fade.
- [ ] **`/dev/ui`:** a direct load hides the splash after the styleguide mounts. "Replay splash" works and respects reduced motion.
- [ ] **Failure:** block `main.tsx`/the entry chunk in devtools → "MOVA couldn't start." + Reload within a second. Throttle to more than 10 s → "Taking longer than usual." appears, then disappears with the splash once the app boots. With JS disabled, the noscript line is visible.
- [ ] **Accessibility:** VoiceOver never reads "MOVA" from the splash, Tab never lands on it, and the first tap after the fade starts reaches the app.
- [ ] After removal, `#splash` and `#splash-css` are gone from the DOM.
- [ ] Every mirrored literal in `index.html` has a source comment, and `tokens.css` has the matching "mirrored" notes.

---

## 13. `docs/decisions.md` entry

> - 2026-12-16 – Launch splash, variant A (user decision, spec 04): an inline "MOVA" wordmark in `index.html` (Bebas, `display-hero` size, `--bg` + grain), shown only until the first view commits (fonts waited for at most 300 ms). There is no minimum duration. It fades out with opacity + scale 0.96 over 280 ms snappy, or opacity only over 160 ms on warm loads (≤ 250 ms) and under reduced motion, then it is removed from the DOM. Bebas is served from `public/fonts/` with one stable URL, so the preload, splash and app share one request. First-paint animations wait for `whenSplashLeaving()`. Splash values are mirrored literals of the tokens (inline CSS cannot read `tokens.css`). Boot errors or > 10 s show a non-destructive Reload fallback.

---

## 14. For the user

No open questions. Everything above uses defaults within the chosen variant A.
