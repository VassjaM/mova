# Spec 10 – Polish (Phase 8)

> Status: **Approved v3 (user, 2026-12-22).** All questions in §0 are decided.
>
> **v3 changes (user answers to Q14/Q15):** full semantic versioning **MAJOR.MINOR.PATCH** with tags `vX.Y.Z`; the UI shows the full version. **1.0.0 was released on 2026-12-22** (tag `v1.0.0` on main merge commit `31adfda`), so phase 8 releases as **1.1.0**. The release rule is already in `CLAUDE.md` (branch flow section); PLAN §2 and §14 row 8 are already updated.
> Author: advisor · Date: 2026-12-22 · Branch: `feature/polish` (from `staging`)
>
> **v2 changes (user answers):** **No PWA.** MOVA stays a web app in the browser: no manifest, no service worker, no `vite-plugin-pwa`, no launch images, no install hint, no Home Screen app (Q2–Q7, Q13). The v1 file `10-polish-pwa.md` is replaced by this file. **Crew animations are refined in this phase** (Q10, CW2/CW3/CW6/CW6b as spec 08 §6 defines them). **Version number** (v3: MAJOR.MINOR.PATCH) in Profile, from `package.json`, with a release rule and git tags (Q11, §8). Wrapped delights move to the 2027 edition (Q9). F20/F21 Flip on Today (Q8) and the 8 review fixes (Q12) are in.
> Sources: PLAN.md §1, §2, §7.2, §10.3, §14 (row 8) · `docs/NEXT.md` (all "Small open items") · `docs/decisions.md` · `docs/wrapped-guide.md` §4.4 · spec 01 §7.3, §8, §9.8 · spec 02 §3.5, §3.6, §13 · spec 03 §2.2 · spec 04 §6, §9 · spec 05 §4.3 · spec 06 §10, F20/F21, review 06 · spec 07 review 07 · spec 08 §6, review 08 · spec 09 §11 · code: `vite.config.ts`, `index.html`, `vercel.json`, `package.json` (version `1.0.0`, released 2026-12-22), `src/App.tsx`, `src/app/{splash.ts,SheetHost.tsx,sheets.ts}`, `src/lib/{gsap.ts,motion.ts}`, `src/features/{today/TodayPanel.tsx,crew/*,profile/ProfileSheet.tsx}`.
>
> **Hard constraints (decided, not open):** mobile first (iPhone, iOS 26+, Safari); every gesture has a visible button alternative; every animation has a reduced-motion fallback; colours, type and motion only from tokens; kg only; English code and copy. Staging and production share one Supabase database. The offline outbox (localStorage, spec 06 §10) stays exactly as it is. The phase is **done when MOVA feels great on the iPhone** (PLAN §14).

---

## 0. Answers (user, 2026-12-22)

| # | Topic | Decision | Sections |
|---|---|---|---|
| Q1 | Scope | **Split, re-scoped.** Phase 8 = performance / code-splitting, a11y + reduced-motion audit with the 8 review fixes, splash tuning, Flip on Today (F20/F21), crew animation refinement, version number. Least important items go **last in the build order** instead of a further split. A short "later" list keeps the remaining nice-to-haves (§19) | §1, §14, §19 |
| Q2–Q7, Q13 | PWA (staging install, update flow, launch screen, icon, install hint, pull-to-refresh, tooling) | **Dropped: no PWA at all.** No manifest-based install, no service worker, no launch images, no install hint, no Home Screen app. MOVA stays a browser web app. Kept only: immutable caching of `/assets` (browser performance) | §3.5, §12 |
| Q8 | Flip on Today (F20/F21) | **Yes**, as recommended | §6 |
| Q9 | Wrapped delights | **Not in phase 8**; planned with the 2027 Wrapped edition (`wrapped-guide.md` §4.4) | §19 |
| Q10 | Crew animation polish | **Changed: in this phase, wanted.** CW2 fade-out of leaving rows, CW3 tag crossfade, CW6/CW6b crossfade, as spec 08 §6 originally defined them | §7 |
| Q11 | Version number | **Yes, plus semantic versioning:** one small line at the bottom of Profile; `package.json` is the source; every release to `main` bumps and tags the version | §8 |
| Q12 | Small fixes from reviews | **Yes**, the 8 items | §5.4 |
| Q14 | PATCH part | **Changed: yes, full semantic versioning MAJOR.MINOR.PATCH.** PATCH for bug-fix-only releases, MINOR for releases with features or a phase, MAJOR only by user decision. Tags `vX.Y.Z`. The UI shows the full version | §8 |
| Q15 | Starting version | **Overtaken:** the main session released **1.0.0** on 2026-12-22 (`chore(release): v1.0.0`, annotated tag `v1.0.0` on main merge commit `31adfda`). Phase 8 releases as **1.1.0** | §8, §14 |

### 0.1 v2 recommendations for Q14/Q15 (for the record)

Q14 recommended MAJOR.MINOR only (no PATCH); Q15 recommended 1.0 as the phase 8 release. Both are replaced by the answers above.

### 0.2 v1 questions (for the record)

v1 asked Q1–Q13 with a PWA-centred scope (installable Home Screen app, service worker, launch images, update card, install row). The user dropped the PWA; the answers above replace those recommendations. The v1 file `docs/specs/10-polish-pwa.md` was never committed and is deleted; this file replaces it.

---

## 1. Goal & scope

**Goal:** MOVA in Safari on the iPhone should load fast, feel smooth and finished, read well with VoiceOver, stay calm under Reduce Motion, and show which version is running.

**Done when (PLAN §14 row 8):** every item of the iPhone test checklist (§17) passes and the acceptance criteria (§16) are met, then the phase is released as **MOVA 1.1.0** (Q15).

### 1.1 What goes where (all unchecked items from `docs/NEXT.md`)

| Open item (NEXT.md section) | Phase 8 | Later / not phase 8 |
|---|---|---|
| Splash delay tuning (phase 2) | **§4**, after code-splitting (it changes boot times) | |
| iPhone observations: edge swipe with a sheet, bottom bar after the keyboard, pull-to-refresh (phase 2) | **§17** checklist | Fixes only if the test fails (spec 02 §3.5 / §3.6, spec 03 §2.2 fallbacks) |
| Gold accent fine-tuning (phase 2) | | Any time, token only, user via `/dev/ui` |
| `.env.example` comment; invite friends; delete test accounts (phase 3) | | User tasks |
| iPhone checks: offline resume > 1 h, sign-up step 2 reload + BACK, VoiceOver on invite codes (phase 3) | **§17** checklist | |
| Review 05 N8 (login notice jump) | **§5.4** | |
| Review 05 N5, N9 | | Later (§19) |
| Forgotten password (F2), split databases (F7) | | Later |
| Offline save test on the iPhone (phase 4) | **§17** checklist | |
| F20/F21 Flip on Today (phase 4) | **§6** | |
| Pager onto `useHorizontalSwipe` (review 06 N1) | | Later (§19) |
| Main chunk > 500 kB → code-splitting (phase 4) | **§3** | |
| Cardio; multiple splits; drag reorder in split / routine editor | | Later features |
| Review 07 N3, N9, N12 | **§5.4** | |
| Review 07 N2, N8 (SQL), N10, N11 | | Later (§19) |
| Remaining oxlint warnings (phase 5) | | Later (§19) |
| Review 08 N1, N4, N5, N9 | **§5.4** | |
| Review 08 N2, N3, N6, N7, N8 (SQL), N10 | | Later (§19) |
| Crew animations CW2/CW3/CW6/CW6b (phase 6) | **§7** (Q10) | |
| Crew refresh speed / Realtime; crew performance measurements | | Optional bonus; when friends log real data |
| "Service worker must never cache the Wrapped RPCs" (phase 7) | | **Obsolete**: no service worker (PWA dropped) |
| Future Wrapped designs; Wrapped delights (phase 7) | | 2027 edition spec (Q9) |
| Spec 04 §8/§10: splash on Home Screen launch, startup images | | **Obsolete** (no PWA) |
| Spec 09: Wrapped swipe-down to close; build-time JSON validator | | Later (§19) |

### 1.2 In / out

| In phase 8 | Out |
|---|---|
| Code-splitting, GSAP plugin cleanup, chunk-error state, `/assets` caching header, measurements | PWA of any kind (manifest, service worker, launch images, install UI) |
| Splash delay tuning | Server / SQL performance work |
| Reduced-motion audit, VoiceOver pass, 8 review fixes | Dynamic Type support |
| F20/F21 on Today, crew CW2/CW3/CW6/CW6b | Wrapped extras, Pager refactor |
| Version number in the UI (MAJOR.MINOR.PATCH) | A changelog page in the app |

**Data model changes:** none. **RLS impact:** none. **No migration.**

---

## 2. User flows

- **Opening MOVA:** loads less JavaScript before Today appears (§3). On a slow load the splash still shows the wordmark after the tuned delay (§4).
- **Saving a workout:** SAVE → SAVED → Today: the new card slides into its week while the cards below make room (F20). Deleting a workout: the detail sheet closes, then the card fades out and the rest moves up (F21).
- **Crew changes while you watch:** a member who leaves the list fades out before the others close the gap (CW2); a tag changes with a soft crossfade (CW3); the goals line crossfades into the gold crew moment and back (CW6/CW6b).
- **Which version runs:** Me → Profile → the last line reads "MOVA 1.1.0" (production) or "MOVA 1.1.0 · staging a1b2c3d" (staging).
- **Something was deployed while MOVA stayed open:** a part that loads later (Wrapped, a sheet) cannot be fetched any more → a calm "MOVA was updated in the meantime" + **RELOAD** in place of that part, never the crash screen (§3.4).

---

## 3. Performance

### 3.1 Baseline first

Before any change, record in the PR: the `vite build` chunk table (each chunk, minified + gzip) and the iPhone boot timings (`/dev/ui` → Motion, about 10 reloads in Safari on staging). Repeat both at the end.

### 3.2 Budgets

- **P1:** no chunk above **500 kB** minified, **without** raising `build.chunkSizeWarningLimit`.
- **P2:** the JavaScript a signed-in cold load of `/today` needs (entry chunk + its static imports, gzip) is **at least 15 % smaller** than the baseline. Accepted by the advisor (review 10): the vendor floor react + supabase + gsap is about 187 kB gzip, so 20 % is out of reach without risky changes. Measured: -17.7 % (see `docs/reviews/10-polish-baseline.md`).
- **P3:** no regression of the boot timing median (report before/after).
- **P4 (offline safety):** with the app loaded online, going offline and then starting, logging and saving a workout works exactly as before (outbox, spec 06 §10.3). No step of that path may need a chunk that was not loaded yet.

### 3.3 Code-splitting steps (in this order)

1. **GSAP plugin registration.** `src/lib/gsap.ts` registers every plugin globally, so all land in the entry chunk. `Observer` and `InertiaPlugin` are not used anywhere in `src/` (check again before removing; the pager uses raw pointer events, spec 02). `MorphSVGPlugin` is used only by `holdToLog.ts`, `Draggable` only by `OverviewSheet.tsx` (both Focus Flow). Change: `lib/gsap.ts` keeps `useGSAP`, `CustomEase`, `Flip`, `SplitText`, `DrawSVGPlugin`; Focus-Flow-only plugins are imported and registered (`gsap.registerPlugin` is idempotent) in the module that uses them; unused plugins are dropped. PLAN §3 still lists them as available.
2. **Vendor chunk groups** with Vite 8's Rolldown option `build.rolldownOptions.output.codeSplitting` (the object form of `manualChunks` is gone in Vite 8): `react` (react, react-dom, react-router, scheduler), `supabase` (`@supabase/*`), `gsap` (gsap, `@gsap/react`). Why: removes the single > 500 kB chunk, and the browser keeps unchanged libraries cached across deploys (with §3.5).
3. **Route-level lazy loading:**
   - **Focus Flow chunk:** `WorkoutPage` and `SummaryPage` from **one** dynamic import (one module re-exporting both), so the summary is always loaded together with the workout and SAVE never waits for a download (P4).
   - **Auth chunk:** `LoginPage` + `SignupPage`.
   - Wrapped and `/dev/ui` are already lazy.
4. **Sheet-level lazy loading** (only if P2 is missed after step 3): every `SheetDef` in `sheets.ts` gets `load: () => import(...)`; `SheetHost` waits for `def.load()` before it starts the open animation, so a sheet never slides in empty (titles already come from caches). The start sheet stays eager (the primary action on Today must never wait).
5. **Prefetch after boot (mandatory, P4):** after `whenSplashLeaving()` plus 1.5 s (Safari has no reliable `requestIdleCallback`; use a timeout), when signed in and online, import the Focus Flow chunk (and the sheet chunks if step 4 was done). Once imported, the modules stay in memory, so a workout started later, also offline or after a deploy, never needs the network for code.

### 3.4 Chunk load errors

A failed dynamic import (offline before the prefetch finished, or a tab left open across a deploy, whose old hashed files are gone from the server) must not end in the generic crash screen.
- A small helper wraps every lazy import and renders an inline state in place of the route or sheet body: online → `type-body-m` "MOVA was updated in the meantime." + **RELOAD** (`secondary m`); offline → "This part of MOVA needs a connection to load. Connect and try again." + **TRY AGAIN** (`secondary m`, retries the import).
- RELOAD during a workout is safe (draft in localStorage, PLAN §7.2). No animation.

### 3.5 Cache header (`vercel.json`)

Add `/assets/(.*)` → `Cache-Control: public, max-age=31536000, immutable`. Vite file names in `/assets` carry a content hash, so a changed file always has a new URL; Safari then reuses unchanged chunks without a revalidation round trip. `index.html` keeps Vercel's default (always revalidated). Nothing else in `vercel.json` changes.

---

## 4. Splash delay tuning (NEXT phase 2 item)

- After §3 is on staging: reload MOVA about 10 times in Safari on the iPhone, plus a few cold opens; read median and max in `/dev/ui` → Motion.
- Set `SPLASH_DELAY_MS` (`src/app/splash.ts`) and the mirrored `animation-delay` in `index.html` just above the typical **reload** value, within 250–600 ms (spec 04 §6.3). Both keep their "keep in sync" comments.
- `mova.splashTimings` stays (spec 04 §6.3 allows removing it in phase 8; keeping it lets the delay be re-tuned later).

---

## 5. Accessibility and reduced motion

### 5.1 Reduced-motion audit

With iOS **Settings → Accessibility → Motion → Reduce Motion** on, and with DevTools emulation, walk through: hold-to-log (spec 01 §9.8), pager and bar (spec 02), sheets (spec 02 §6, spec 03), splash (spec 04), auth A1–A9 (spec 05), Focus Flow F1–F22 (spec 06), progress G/R/C/K/D/S/B (spec 07), crew CW1–CW8 (spec 08 + §7), Wrapped W1–W11 + share (spec 09), and F20/F21 (§6).
- Rule: under reduced motion nothing **moves** (no translate, scale, Flip, letter builds); opacity and colour changes that explain a state stay (spec 01 §7.3). Switching the setting mid-session is respected (`useReducedMotion` is reactive).
- Output: a table in the PR description, one line per family: OK / fixed (file) / deviation (why). No report file in `docs/`.

### 5.2 VoiceOver pass (Safari, iPhone)

Today (ring, cards, RESUME), start sheet, a full workout (hold passthrough and tap mode, overview, summary, SAVE), workout detail and delete, Crew (rows, tags, crew moment), member sheet, Me (stats, chart readout, calendar), Profile (switches, version line), Invites (codes read character by character, NEXT phase 3), Wrapped (slides, ‹ ›, share). Check: every control has a name, reading order follows the screen, decoration is silent, existing live regions speak (set logged, goal reached, crew moment), focus returns after sheets close. Results in the PR.

### 5.3 Other checks

- **Touch targets:** at least 44 × 44 px, 48 px for primary and Focus Flow controls.
- **Zoom:** pinch-zoom and Safari's text size menu keep working; never add `user-scalable=no` or `maximum-scale`.
- **Contrast:** new text (version line, chunk-error state) uses only text tokens already verified in spec 01 §3.4.
- **Keyboard (desktop):** RELOAD / TRY AGAIN reachable with Tab; focus ring only after keyboard input.

### 5.4 Small-fix bundle (Q12)

| ID | Fix (as described in the review) |
|---|---|
| R08-N1 | Member sheet: `<span className="sr-only">, new record</span>` for the NEW row |
| R08-N4 | Crew: spoken dates as "trained 8 December", not "8 dec" |
| R08-N5 | Crew: `RollingNumber` and ring arc snap (no tween) while the Crew panel is inactive |
| R08-N9 | `/dev/ui` Crew replays branch on `useReducedMotion()`; extend them with replays for the refined CW2 exit, CW3 and CW6/CW6b (§7) |
| R07-N3 | Line chart: record point baseline from the first **row**, not `points[0]` |
| R07-N9 | iOS `type="date"` field: no overflow at 375 px (`min-w-0 appearance-none` + min height in `TextField` if needed) |
| R07-N12 | Replace `-mx-5 px-5` with `-mx-(--page-x) px-(--page-x)` in `StartFrom.tsx`, `ExerciseList.tsx` and the sticky footers |
| R05-N8 | Login: keep the "You were logged out" notice while `submitted` is true |

---

## 6. Flip on Today: F20 and F21 (Q8)

Amends spec 06 F20/F21 (review 06 deviation 4). Only `transform` / `opacity`; GSAP `Flip` from `lib/gsap`; inside `useGSAP` with a scope ref; values from `duration` / `ease` / `sequence.focus`.

### 6.1 F20 – a saved workout arrives on Today

- **Trigger:** Today mounts after SAVE with the saved workout id (the existing `savedId` that drives `EnterOnce`), Today is the active panel, the pager is not mid-swipe, and the new card's position is inside the viewport. Otherwise everything renders in its final state (an unseen animation is skipped, not delayed).
- **Sequence:**
  1. The **first commit** renders the list **without** the new card (state `pendingInsertId`), so it never flashes at its final place. The week count behaves as today (F22 roll).
  2. After that frame is painted (two rAFs): `Flip.getState` of the cards and week headers below the insert point, then clear `pendingInsertId`.
  3. In the layout effect after that commit: `Flip.from` for the captured elements (they move down) and, at the same time, the new card opacity 0 → 1 + `y` `sequence.focus.newCardY` (12) → 0.
  4. A new week section: its header fades in with the card (opacity only).
- `EnterOnce` is replaced by this sequence for the saved card. A goal celebration (G3) may run at the same time on the ring card; that is fine.

### 6.2 F21 – a workout card leaves Today

- **Trigger:** a delete succeeded in the workout detail sheet. The sheet closes with its normal exit. When the list update has arrived **and** the sheet's exit has finished (`onExited`), the leaving card is still rendered (state `leavingId`) and plays: opacity → 0; then it is removed and everything below moves up with `Flip`. If its week section becomes empty, the header leaves with the card (opacity).
- Same skip rules as F20.
- **"NOT UPLOADED" → saved:** the card keeps its place; only its tag crossfades (old opacity → 0, new 0 → 1, both stacked in one grid cell, no layout change).
- Focus after the delete: unchanged (SheetHost falls back to the Today heading).

### 6.3 Quality gate (0.25× in `/dev/ui` and on device)

No card ever shows at two places; no flash of the new card before its entrance; no Flip during a pager swipe; a delete followed by a save produces a clean F20; reduced motion shows no movement.

---

## 7. Crew animation refinement (Q10)

Restores spec 08 §6 as originally written and **reverts the amendments accepted in review 08 deviations 5a, 5b and 5d** (the spec 08 §6 rows stay the source; add a one-line note there pointing to this section). Values from `sequence.crew`, `duration`, `ease`. All existing rules stay: changes animate only while Crew is the active panel and after CW1 has played; nothing animates on an inactive panel (R08-N5); CW2 waits for the pager to settle.

### 7.1 CW2 – a row leaves the main list

- **Today:** React removes the row node at once, the rest Flips into place.
- **Refined:** when fresh data drop a row (member deleted, moved into "taking a break", sharing turned off), the row stays rendered in a `leaving` state: opacity → 0 (`fast`, `snappy`), keeping its space; then it is removed and the remaining rows (and the `data-flip-id` wrappers below: alone card, break group, private line) Flip into place (`base`, `soft`). Entering rows and order changes in the same refresh run in that same Flip (one Flip per refresh, not two).
- **Reduced:** leaving row opacity → 0 `fast`, then the rows jump to their places with the existing `fast` opacity crossfade of moved rows (spec 08 CW2 reduced column).
- Edge: a refresh arrives while a row is leaving → finish the leave instantly (`progress(1)`), then handle the new data.

### 7.2 CW3 – tag appears, changes or disappears

- **Today:** the new tag fades in; the old one is just replaced.
- **Refined:** old and new tag sit in one grid cell (`grid-area: 1 / 1`) during the change: old opacity 1 → 0 and new 0 → 1 at the same time (`fast`, `snappy`); the cell's width snaps to the new tag (no width animation, spec 08). Appear = only the new tag fades in; disappear = only the old tag fades out, then the cell collapses. **Reduced:** the same (opacity only, spec 08).
- Applies to the own row's tag on a sharing switch change too (CW8).

### 7.3 CW6 / CW6b – crew moment

- **CW6 refined:** the goals line ("x goals met") fades out (opacity → 0, `fast`, `snappy`) while "EVERYONE HIT THEIR GOAL" builds letter by letter as today (SplitText chars, `momentLetterScale` → 1, `momentLetterStagger`, `base`, `snappy`). Both lines share one grid cell during the swap, so nothing jumps. The live region (already present before its text changes, review 08 fix) still announces. **Reduced:** goals line opacity → 0 and gold line opacity 0 → 1, both `fast`, no scale.
- **CW6b refined:** the gold line fades out (opacity → 0, `fast`) **while** the goals line fades in (0 → 1, `fast`), in the same grid cell (a true crossfade, not one after the other). If 0 goals are met, only the fade-out runs. The moment is forgotten as today. **Reduced:** the same.

### 7.4 Quality gate

At 0.25×: no row at two places; a leaving row never overlaps a gliding row; the crossfaded lines and tags never shift text by a pixel; a delete followed by a refresh is still the exact mirror of the save (spec 08 §13.1).

---

## 8. Version number and release rule (Q11, Q14, Q15)

### 8.1 Scheme (Q14)

- **MAJOR.MINOR.PATCH** (semantic versioning). Every release to `main` (every merge `staging` → `main`) bumps exactly one part:
  - **PATCH** for a bug-fix-only release (1.1.0 → 1.1.1);
  - **MINOR** for a release with features or a phase, PATCH resets to 0 (1.1.3 → 1.2.0);
  - **MAJOR** only when the user decides a big milestone, MINOR and PATCH reset to 0 (→ 2.0.0).
- **Current state (Q15):** 1.0.0 is released (2026-12-22, tag `v1.0.0` on `31adfda`). **Phase 8 is a MINOR release: 1.1.0.**

### 8.2 Source of truth and display

- `package.json` `"version"` is the only source (`1.0.0` today).
- `vite.config.ts` reads it at build time and defines `__APP_VERSION__` = the full version (e.g. `"1.1.0"`), plus `__APP_BUILD__` = first 7 characters of `VERCEL_GIT_COMMIT_SHA` (or `local`) and `__APP_ENV__` from `VERCEL_ENV` (`production` / `preview` / missing → `dev`). Declared in `vite-env.d.ts`. No runtime fetch.
- **Profile sheet,** last line after LOG OUT, centred, `type-body-s` `--text-low`, not interactive:
  - production: "MOVA 1.1.0"
  - staging (and any preview): "MOVA 1.1.0 · staging a1b2c3d" (staging runs unreleased code on top of the last release, so the commit is shown; before the release commit it shows the last released version, e.g. "MOVA 1.0.0 · staging a1b2c3d")
  - local: "MOVA 1.1.0 · dev"
- `/dev/ui` shows the same three values in its header.

### 8.3 Release procedure (every merge to `main`)

1. On `staging`, after the user's OK: bump `package.json` and `package-lock.json` with `npm version <x.y.z> --no-git-tag-version` (phase 8: `npm version 1.1.0 --no-git-tag-version`), commit `chore(release): v1.1.0`, push `staging`.
2. Merge `staging` into `main` with `--no-ff` (a merge commit) and push.
3. Tag the merge commit on `main`: annotated `git tag -a v1.1.0 -m "MOVA 1.1.0: <one-line summary>"`, then `git push origin v1.1.0`. Tag format `vMAJOR.MINOR.PATCH`.
4. Never bump on feature branches; never tag `staging`.

### 8.4 Release rule in `CLAUDE.md`

The rule is **already in `CLAUDE.md`** (branch flow section, added by the main session with the PATCH scheme). It is the binding version; §8.1 and §8.3 describe the same procedure. If the two ever differ, `CLAUDE.md` wins and this spec gets a correction.

---

## 9. Gestures & button alternatives

No new gestures. New controls are buttons: RELOAD / TRY AGAIN (§3.4). Existing gestures and their alternatives are unchanged. The F20/F21 and crew animations are reactions to data, not gestures.

---

## 10. Animations

All values from `motion.ts` / `tokens.css`; no new tokens.

| # | Animation | Trigger | Properties | Duration | Easing | Reduced motion |
|---|---|---|---|---|---|---|
| F20 | Saved workout arrives (§6.1) | Today mounts with `savedId`, visible | others: Flip down; new card opacity 0 → 1 + `y` `newCardY` 12 → 0; new section header opacity 0 → 1 | Flip `base`; card / header `base` | Flip `soft`; card / header `snappy` | no Flip; card (and header) opacity 0 → 1 `fast` |
| F21 | Card leaves (§6.2) | Delete succeeded, sheet exit done | card (and an emptied header) opacity → 0; then Flip up | leave `fast`; Flip `base` | leave `snappy`; Flip `soft` | card opacity → 0 `fast`; rest jumps |
| F21b | Upload done | "NOT UPLOADED" → saved | tag crossfade in one cell | `fast` | `snappy` | same |
| CW2 | Row leaves (§7.1) | Fresh data without the row, Crew visible | row opacity → 0 in place; then one Flip of the rest (with entering rows / order changes) | leave `fast`; Flip `base` | leave `snappy`; Flip `soft` | leave opacity `fast`; rows jump with `fast` opacity crossfade of moved rows |
| CW3 | Tag change (§7.2) | Row tag changes | old 1 → 0 and new 0 → 1 together, width snaps | `fast` | `snappy` | same |
| CW6 | Crew moment (§7.3) | as spec 08 | goals line opacity → 0 while gold letters build (opacity + `scale` 0.9 → 1, stagger) | line `fast`; letters `base` | `snappy` | both lines opacity only `fast` |
| CW6b | Moment ends (§7.3) | as spec 08 | gold line → 0 and goals line 0 → 1 together | `fast` | `snappy` | same |
| – | Version line, chunk-error state | – | **not animated**, on purpose | – | – | – |

Frequency check: F20/F21 happen a few times a week and are the reward for logging, so they get Flip at `base`, never longer. Crew changes are rare and only visible on an active Crew; leaves are faster than entrances (`fast` vs `base`); crossfades are opacity only, so they are identical with Reduce Motion.

---

## 11. Data model, RLS, security

- No database change, no migration, no new RPC. **RLS impact: none.**
- No new storage keys. Logout cleanup and the Wrapped purge are unchanged.
- The version line shows no personal data. The commit SHA on staging is harmless (the repo is the user's own; staging is behind Vercel login).
- No CSP change.

---

## 12. Edge cases

| Case | Behaviour |
|---|---|
| Tab open across a deploy, then a lazy part is opened | §3.4 RELOAD state (prefetched chunks are already in memory and keep working) |
| Offline before the prefetch finished, then START | Focus Flow chunk missing → TRY AGAIN state; RESUME of an existing draft needs the same chunk, same state. Rare (1.5 s window after an online load). A workout started online can always be saved offline (P4) |
| Someone adds MOVA to the Home Screen anyway | Since iOS 26 Safari opens it as a web app by default. It works like a browser tab with its own storage and login, no offline start, possibly a white frame at launch. **Not supported and not prevented**; no special handling |
| F20 with the saved card below the fold | No animation, final state |
| F21 while a pager swipe runs | Final state, no animation |
| Crew row leaves while another refresh lands | Finish the leave instantly, then apply the new data (§7.1) |
| Crew moment toggles twice before the first crossfade ends | Kill the running tween, start the new crossfade from the current opacities |
| Reduce Motion switched mid-session | Reactive hook; next animation uses the reduced path |
| Version bump forgotten before a release | Production shows the old number; the rule in `CLAUDE.md` (§8.4) prevents it; fix with a follow-up release |

---

## 13. Files for the coder

| File | Change |
|---|---|
| `package.json`, `package-lock.json` | Already `1.0.0`. Bump to `1.1.0` only in the phase 8 **release commit** (§8.3), not earlier |
| `vite.config.ts` | `codeSplitting` groups; `__APP_VERSION__`, `__APP_BUILD__`, `__APP_ENV__` defines |
| `src/vite-env.d.ts` | Declarations of the three globals |
| `vercel.json` | `/assets` immutable header (§3.5) |
| `src/lib/gsap.ts`, `src/animations/holdToLog.ts`, `src/features/workouts/OverviewSheet.tsx` | Plugin registration (§3.3 step 1) |
| `src/App.tsx` (+ a small `lazyWithRetry` helper, e.g. `src/app/lazyRoute.tsx`) | Lazy Focus Flow + auth routes, chunk-error state, prefetch after boot |
| `src/app/sheets.ts`, `src/app/SheetHost.tsx` | Only if §3.3 step 4 is needed |
| `src/app/splash.ts`, `index.html` | Tuned delay (§4) |
| `src/features/today/TodayPanel.tsx` | F20/F21 (§6) |
| `src/features/crew/{CrewPanel,CrewRow,CrewTotals}.tsx` | CW2/CW3/CW6/CW6b (§7) |
| `src/features/profile/ProfileSheet.tsx` | Version line (§8.2) |
| `src/features/dev-ui/*` | Version in header; R08-N9 replays incl. the refined crew animations |
| Files of §5.4 | Small-fix bundle |

---

## 14. Build order (least important last)

1. **Baseline** (§3.1) into the PR description.
2. **Version plumbing** (§8.2: defines, Profile line, `/dev/ui`). Small, and needed for the release. The `package.json` bump itself happens only in the release commit.
3. **Performance** (§3): plugin cleanup → vendor groups → lazy Focus Flow + auth routes with chunk-error state → prefetch → `/assets` header → measure; sheet-level lazy only if P2 is missed.
4. **a11y:** small-fix bundle (§5.4), reduced-motion audit (§5.1), VoiceOver pass (§5.2).
5. **F20/F21** on Today (§6).
6. **Crew refinement** (§7): CW2 leave first, then CW6/CW6b, then CW3 (the smallest visible difference) last.
7. **iPhone test on staging** (§17) → **splash delay tuning** (§4) → fixes.
8. **Release 1.1.0** with the procedure in §8.3 (`chore(release): v1.1.0`, tag `v1.1.0`).

Commits: small, Conventional Commits (`perf:`, `fix(a11y):`, `feat(today):`, `feat(crew):`, `feat(profile):`, `chore(release):`).

---

## 15. Doc updates

**`docs/decisions.md`** (already added by the advisor: "PWA dropped" and "Wrapped delights with the 2027 edition"). To add after approval:
- Phase 8 scope: performance, a11y + reduced motion, splash tuning, F20/F21 on Today, crew animation refinement, version number; remaining nice-to-haves later.
- Crew animations CW2/CW3/CW6/CW6b refined as spec 08 §6 originally defined (reverts review 08 deviations 5a, 5b, 5d).
- Versioning (already added by the advisor with v3): MAJOR.MINOR.PATCH from `package.json`; 1.0.0 released 2026-12-22; phase 8 = 1.1.0.
- Code-splitting rules: Focus Flow (workout + summary) is one lazy chunk, prefetched after boot; GSAP plugins registered where used; vendor groups; `/assets` immutable.

**Other docs:**
- `CLAUDE.md`: release rule already added (§8.4). `PLAN.md` §2 and §14 row 8: already updated by the main session.
- `PLAN.md` (main session, wording only): §2 "Later": replace "PWA (install to home screen)" by "~~PWA~~ dropped (user decision 2026-12-22): MOVA stays a browser web app"; §14 row 8: "Reduced motion, a11y, performance, PWA" → "Reduced motion, a11y, performance, animation polish, versioning"; §5.2 step 6 (release) may point to the release rule.
- `docs/NEXT.md`: tick phase 8 items at release; move §19 into "Small open items (from phase 8)".
- Spec 06 F20/F21 and spec 08 §6 CW2/CW3/CW6/CW6b: one amendment line each pointing here. Spec 04 §8/§10 and spec 09 §11: one line "PWA dropped (decision 2026-12-22)".
- `LINKS.md`: no change (no new page or environment).

---

## 16. Acceptance criteria

**Performance**
1. [ ] P1: no chunk > 500 kB, warning limit not raised. P2: ≥ 15 % less gzip JS for a signed-in `/today` cold load (advisor decision, review 10). Before/after table in the PR.
2. [ ] `WorkoutPage` and `SummaryPage` are in one chunk; it is prefetched after boot when signed in and online; Observer/Inertia are gone; MorphSVG/Draggable are not in the entry chunk.
3. [ ] P4: load online → DevTools "Offline" (and airplane mode on the iPhone) → START, log, SAVE → queued in the outbox → back online → uploads. Unchanged behaviour.
4. [ ] A failed lazy import shows RELOAD (online) or TRY AGAIN (offline), never the crash screen.
5. [ ] `/assets/*` responses carry `immutable`; `index.html` does not.
6. [ ] `SPLASH_DELAY_MS` and the `index.html` delay are tuned from the iPhone timings and still in sync.

**Accessibility and motion**
7. [ ] Reduced-motion table (§5.1) in the PR; every family OK or fixed; F20/F21 and the crew rows of §10 follow their reduced column.
8. [ ] VoiceOver pass (§5.2) in the PR; invite codes read character by character; the 8 fixes of §5.4 done.
9. [ ] Pinch-zoom and Safari text size work; touch targets ≥ 44 px (48 px primary).

**Today and Crew**
10. [ ] F20 and F21 as in §6 incl. skip rules and quality gate. Spec 06 acceptance #24 "(F21)" closes.
11. [ ] CW2: a leaving row fades out in place before the rest Flips; CW3: tags crossfade in one cell; CW6/CW6b: true crossfades between goals line and gold line; all with their reduced versions; `/dev/ui` replays cover them and respect reduced motion.

**Version**
12. [ ] Profile shows the full version: "MOVA 1.1.0" on production, "MOVA 1.1.0 · staging <sha>" on staging, "MOVA 1.1.0 · dev" locally; `/dev/ui` shows the same.
13. [ ] The release of this phase: `package.json` `1.1.0` in `chore(release): v1.1.0` on `staging`, `--no-ff` merge to `main`, annotated tag `v1.1.0` on the merge commit, pushed (per the `CLAUDE.md` release rule).

---

## 17. iPhone test checklist (for you, in Safari)

Do this on **staging**, then a short repeat on production after the release.

**Speed and version**
- [ ] Profile → last line: "MOVA 1.0.0 · staging …" before the release commit, "MOVA 1.1.0 · staging …" after it (production after release: "MOVA 1.1.0").
- [ ] Open MOVA a few times: it feels at least as fast as before; no white flash.
- [ ] Reload about 10× → `/dev/ui` → Motion → tell us the median (for the splash delay).

**Offline**
- [ ] Open MOVA online, wait a few seconds → airplane mode → start a workout, log 2 sets, SAVE → "Saved on this phone" → Today shows "NOT UPLOADED" → airplane mode off → it turns into a normal card.
- [ ] Leave MOVA open, airplane mode for more than 1 hour, come back to the tab (do not reload): no logout; online again → everything recovers.

**Animations**
- [ ] Save a workout: the new card slides into its week, the others move down. Delete one: it fades out after the sheet closes, the rest moves up.
- [ ] Crew with a second account (or `/dev/ui` → Crew replays): a row that leaves fades out first; a tag changes with a soft crossfade; the gold "EVERYONE HIT THEIR GOAL" crossfades in and back out.

**Earlier observations**
- [ ] Open a sheet, swipe from the left screen edge (back): no double animation.
- [ ] Type a note in a sheet, close the keyboard: the bottom bar stays at the bottom.
- [ ] Pull down hard at the top of Today: does Safari's reload trigger too easily?
- [ ] Sign-up page: on step 2 reload, then BACK.

**Accessibility**
- [ ] Reduce Motion on: save and delete a workout, open Crew, play Wrapped: only fades, nothing slides or scales.
- [ ] VoiceOver on: Today, a workout (log a set), Crew, Profile, Invites (codes letter by letter), Wrapped.
- [ ] Pinch-zoom and Safari's text size (aA) work.

---

## 18. Risks

| Risk | Mitigation |
|---|---|
| Lazy loading breaks the offline save path | Focus Flow as one chunk + mandatory prefetch; P4 acceptance test on device |
| Tabs open across deploys hit missing chunks | RELOAD state (§3.4); prefetched chunks stay in memory |
| Vite 8 / Rolldown option names differ from older docs | `codeSplitting` per the Vite 8 migration guide; never raise the warning limit |
| F20/F21 and CW2 Flip interact with document scroll and the pager | Skip rules, one Flip per refresh, 0.25× quality gates |
| Version bump or tag forgotten | Rule in `CLAUDE.md`; acceptance 13; version visible in Profile |
| Scope too big for one phase | Build order puts the least visible items (CW3, splash tuning) last; they can slip to "later" without affecting the rest |

---

## 19. Later (not in phase 8)

To move into `docs/NEXT.md` as "Small open items (from phase 8)":
- Wrapped delights (`wrapped-guide.md` §4.4) with the 2027 edition spec (Q9); Wrapped swipe-down to close; build-time JSON validator (spec 09 §21).
- Pager onto `useHorizontalSwipe` (review 06 N1) and other small animation simplifications from review 06.
- Review 05 N5, N9 · review 07 N2, N8 (SQL), N10, N11 · review 08 N2, N3, N6, N7, N8 (SQL), N10.
- Remaining oxlint warnings (phase 5).
- Dynamic Type support.
- Optional, cheap: an `apple-touch-icon` so a Home Screen bookmark gets a proper icon (only if wanted; MOVA is not a PWA).
