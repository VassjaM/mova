# Review – Spec 10 Polish (`feature/polish`)

> Reviewer: advisor · Date: 2026-12-22 · Against: `docs/specs/10-polish.md` (Approved v3), CLAUDE.md, `.claude/skills/emil-design-eng`
> Scope: `11b37c8..feature/polish`, plus `docs/reviews/10-polish-baseline.md`. I read the files directly, in this order:
> 1. Offline path and lazy loading: `App.tsx`, `app/{lazyRoute.tsx,ChunkError.tsx,FocusFlowPrefetch.tsx,sheets.ts,SheetHost.tsx,splash.ts,AppShell.tsx}`, `components/SheetShell.tsx`, `features/workouts/{focusFlow.ts,SummaryPage.tsx}`, `features/auth/authPages.ts`.
> 2. Build and headers: `vite.config.ts`, `vercel.json`, `src/vite-env.d.ts`, `src/lib/{version.ts,gsap.ts}`, `animations/holdToLog.ts`, `features/workouts/OverviewSheet.tsx`, and `node_modules/@gsap/react/src/index.js`, to confirm how `useGSAP` handles dependencies.
> 3. Animations: `features/today/TodayPanel.tsx`, `features/crew/{CrewPanel,CrewRow,CrewTotals}.tsx`, `components/{RollingNumber,ProgressRing}.tsx`.
> 4. Small fixes: `crew.ts`, `MemberBlocks.tsx`, `chartData.ts`, `ExerciseChart.tsx`, `TextField.tsx`, `LoginPage.tsx`, gutter call sites, `ProfileSheet.tsx`, `StyleguidePage.tsx`.
>
> **Not run:** I have no shell, so I ran no `tsc`, `oxlint`, `vite build` or browser. I did not check commit bodies for Co-Authored-By. I only skimmed the `/dev/ui` replay sections (`CrewSection`, `FocusSection`).

**Verdict: not ready for staging.** Fix the four must-fix items first:
- **M1:** the hold-to-log check morph is broken.
- **M2:** the F20/F21 effect never runs.
- **M3:** an offline save breaks F21b.
- **M4:** a lazy sheet can lock the pager.

Each fix is small. Fix S1–S9 before the merge to `staging`, or in the same round.

Summary:
- **P4 (offline save) holds.** Workout and summary come from one module (`focusFlow.ts`), and no step of the save path has a dynamic import of its own. The prefetch imports the whole graph. React.lazy resolves again from the module map, so it needs no network. The prefetch has two gaps: it never retries after an offline moment, and it swallows nothing (S5).
- **Lazy routes are correct.** Lazy sheets have two state bugs: a sheet that is still loading can get stuck as "present" (M4), and a swap to a sheet that is not loaded yet blinks (S1).
- **Headers and version line are correct.** The `/assets` rewrite exclusion matters: without it, a missing chunk would be answered with `index.html` under an immutable header. Keep it.
- **Animations:** tokens and reduced-motion branches are right everywhere I looked. Two real bugs hide behind them: a missing plugin (M1) and a `useGSAP` call that only runs on mount (M2).

---

## 1. Findings by severity

### Must-fix

**M1 – The hold-to-log ring no longer morphs into the check.** `src/animations/holdToLog.ts:174`, `src/lib/gsap.ts:5,14`

The coder removed MorphSVGPlugin as "unused". But `buildComplete` still tweens `morphSVG: { shape: CHECK_PATH }`. Without the registered plugin, GSAP treats `morphSVG` as an unknown property, so there is no error and no morph. Every non-reduced set completion loses its signature animation (spec 01 §9.4 C). Spec 10 §3.3 step 1 said to keep the plugin and register it where it is used.

*Fix:* in `holdToLog.ts`, add `import { MorphSVGPlugin } from 'gsap/MorphSVGPlugin'` and `gsap.registerPlugin(MorphSVGPlugin)`, the same pattern as `OverviewSheet.tsx:5,15`. Correct the comment in `gsap.ts:5`. Check it at 0.25× in `/dev/ui` → Hold. See also S2: the vendor group must not pull the plugin back into the boot set.

**M2 – The F20/F21 Flip effect runs only once, on mount.** `src/features/today/TodayPanel.tsx:258-283`

The comment says "After every commit", but `useGSAP(cb, { scope: listRef })` has no `dependencies` key. `@gsap/react` then uses `[]` (`index.js:28`: `"dependencies" in config ? config.dependencies : emptyArray`). After mount this effect never runs again. The result:
- F20: the new card simply appears, with no entrance and no Flip.
- F21: the rest jumps after the fade.
- Reduced F20: no fade.
- `flipStateRef` / `insertRef` stay filled and get consumed by nothing.

Passing `dependencies: undefined` is not the fix either. GSAP would then revert the context before every re-run, so any re-render (for example a `RollingNumber` tick) would cut a running Flip.

*Fix:* add a counter state `const [flipTick, setFlipTick] = useState(0)`. Increment it in the same places that fill the refs: next to `setPendingInsert(null)` at `:211`, and next to `setLeaving(null)` in the `onComplete` at `:250`. Then use `useGSAP(..., { dependencies: [flipTick], scope: listRef })`, which keeps the default `revertOnUpdate: false`. In the same effect, skip the Flip when `!Number.isInteger(getProgress())`: the fade lasts 150 ms and a swipe can start inside it (spec §6.3 "no Flip during a pager swipe"; the Crew effect at `CrewPanel.tsx:183` already does this).

**M3 – A workout saved offline hides its own card and replaces F21b with F20.** `src/features/today/TodayPanel.tsx:194-195, 420`

`SummaryPage.tsx:363` also calls `goToday(outcome.id)` for a queued save. That puts the queued id into `pendingInsert`. The row is not in `recent.rows` yet, so `insertPresent` stays false and `pendingInsert` lives as long as Today stays mounted, which can be hours. When the upload succeeds, the saved row appears with that id. The filter at `:420` then hides it, and the card unmounts. It comes back as an F20 entrance, or, with M2 unfixed, it just pops back.

This is exactly the "NOT UPLOADED → saved" moment that spec §6.2 wants as an in-place crossfade (F21b). It is also the P4 path the user tests on the iPhone (§17 Offline).

*Fix:* treat a queued save as already arrived. When `pendingInsert` matches an outbox item, add it to `playedInserts` and set `pendingInsert` to `null`. Simplest: in the lazy initialiser at `:194`, also require `!outbox.some((i) => i.payload.id === savedId)`, and add an effect that clears `pendingInsert` as soon as such an outbox item exists. The queued card already renders through the normal path.

**M4 – A lazy sheet that loads slowly can lock the pager for good.** `src/app/SheetHost.tsx:36-45, 66-68, 95-98`

While a sheet chunk loads, `SheetHost` renders nothing, but `present` is already true. `setSheetPresent(true)` then locks the pager and `goToTab` with nothing on screen. Suppose the user presses back or edge-swipes in that window, which is likely, because "nothing happened". Then `match` becomes `null`, `kept` keeps the match, and once the chunk arrives `SheetShell` mounts with `open={false}`. The dialog was never opened, so `SheetShell.tsx:160` skips the exit and `onExited` never fires. `kept` is never cleared, so `sheetOpen` stays true until a reload: the pager and tabs are frozen. The failed-offline state has the same hole when the user goes back before TRY AGAIN.

*Fix:*
1. Report presence only for something visible: `setSheetPresent(present && (Ready !== undefined || failed))`.
2. When `!open && kept && !readySheetComponent(kept.match.def) && failedId !== kept.match.def.id`, the sheet was never shown. Drop it (`setKept(null)`) without an exit, and restore focus as `handleExited` does.
3. Ignore a load that resolves after the URL has lost the sheet. The `alive` flag already covers unmounts; add the match key.

### Should-fix

**S1 – A swap to a sheet that is not loaded yet blinks.** `src/app/SheetHost.tsx:95-98`

This is the coder's own deviation, and I do not accept it. The old sheet's `SheetShell` unmounts at once: the dialog is removed while modal and focus drops to `body`. Then the new sheet mounts and slides in from the bottom (`openVariant` `slide`) instead of the spec 02 §6.1 quick content fade. The prefetch makes this rare, but it is the first impression on a slow first visit.

*Fix:* remember the last ready `{ def, params, Component }` in a ref. While the next sheet loads, keep rendering that one. When the next component is ready, render it in the same `SheetShell`, so the existing swap fade at `:72-81` plays. `previousKey` must only advance once the new body is actually rendered.

**S2 – The `gsap` vendor group probably pulls Draggable (and, after M1, MorphSVG) into the boot set.** `vite.config.ts:24`

The test `/node_modules[\/](gsap|@gsap)[\/]/` matches `gsap/Draggable.js` and `gsap/MorphSVGPlugin.js`. As far as I know, a Rolldown `codeSplitting` group collects every matching module, wherever it is imported from. The group chunk is a static import of the entry. 143 kB minified for the `gsap` chunk is about what core + Flip + SplitText + DrawSVG + CustomEase + Draggable adds up to. If that is right, acceptance #2 ("MorphSVG/Draggable are not in the entry chunk") is met in name only, and about 12–15 kB gzip of P2 is lost.

*Fix:* first, check the built `gsap-*.js` for `Draggable` / `MorphSVG`. If either is there, exclude both from the group, for example `test: /node_modules[\/](@gsap[\/]|gsap[\/](?!Draggable|MorphSVGPlugin))/`, so they land in the Focus Flow chunk. Then measure again.

**S3 – `ChunkBoundary` catches every render error, not just chunk failures.** `src/app/lazyRoute.tsx:11-21`

A real bug in `WorkoutPage` or `SummaryPage` now shows "MOVA was updated in the meantime. RELOAD" instead of the crash screen. That message is wrong, and it hides real errors from the user's reports.

*Fix:* wrap the loader so it rejects with a marked error: `load().catch((e) => { throw Object.assign(new Error('chunk'), { chunk: true, cause: e }) })`. Store the error in state. In `render`, re-throw anything that is not marked, so the outer boundary handles it. Then the comment at `:11` is true.

**S4 – A failed chunk on a cold deep link stays under the splash for 10 s.** `src/app/lazyRoute.tsx:25-28`, `src/app/ChunkError.tsx`

The routes in question are `/workout`, `/workout/summary`, `/login` and `/signup`. `markAppReady()` is only called by the real pages, so when their chunk fails, the splash stays until its 10 s "Taking longer than usual" message. The RELOAD / TRY AGAIN state is behind it.

*Fix:* in `ChunkError`, call `markAppReady()` in a `useEffect`. It is idempotent.

**S5 – The prefetch never retries after an offline moment.** `src/app/FocusFlowPrefetch.tsx:23-27`

If the device is offline at t = splash + 1.5 s, the effect returns and never runs again, because it depends only on `signedIn`. The window spec §12 calls "rare" then becomes "the whole session". Also, `void import(...)` leaves an unhandled rejection when the fetch fails.

*Fix:*
- `const run = () => import('../features/workouts/focusFlow').then(prefetchSheets, () => {})`.
- When offline at the timer, add a one-time `window.addEventListener('online', run, { once: true })` (removed in the cleanup).
- Add `prefetchSheets()` to the `.then` as written above, or call it separately with its own catch.

**S6 – CW2 freezes only the main list, so a member can show in two places.** `src/features/crew/CrewPanel.tsx:147, 293-331`

During the leave, `listRows` shows the frozen rows. But the totals, `alone`, the break group and the private line already render the new `sorted` data. A member who moves to "taking a break" fades out in the main list while they already show in an open break group. That breaks the §7.4 gate "no row at two places". The break group's height also changes outside the Flip.

*Fix:* freeze the whole derived view, not only `active`: keep `frozen: sorted` (and `totals`, `alone`) in `leaving`, and render from it while `leavingNow` is set.

**S7 – The R07-N12 gutter fix creates a mismatch inside sheets on medium and expanded tiers.** `src/features/routines/RoutineEditorSheet.tsx:219`, `src/features/routines/RoutinesSheet.tsx:243`, `src/features/exercises/ExercisePicker.tsx:279` vs. `src/components/SheetShell.tsx:233`

The sheet body pads with a fixed `px-5` (20 px), but `--page-x` is 32 / 48 px on medium / expanded (`tokens.css:118,131`). The sticky footers in sheets now overhang the body (clipped by `overflow-x-hidden`) and inset their buttons by 32 / 48 px instead of 20 px. My own N12 advice in review 07 missed that sheets do not use `--page-x`. The chip rows are fine (`medium:mx-0 medium:px-0`).

*Fix:* scope the existing token in the sheet. In the `.sheet-body` rule (`index.css:409`), set `--page-x: 20px` and change `SheetShell.tsx:233` from `px-5` to `px-(--page-x)`. Then every `-mx-(--page-x)` inside a sheet matches its body, and pages keep their tier gutter. This adds no new token.

**S8 – CW6 after an unfinished CW6b leaves the gold line invisible.** `src/features/crew/CrewTotals.tsx:87-97`

Spec §12: "moment toggles twice before the first crossfade ends". Take play → off → play within 150 ms. The `play` branch never kills the gold line's running `fadeOut`, so the letters build inside a parent that keeps fading to 0, and its `onComplete` (`clear`) also wipes the new ghost. `SplitText.create` then runs a second time on an already-split node.

*Fix:* in the play branch, start with `gsap.killTweensOf(gold); gsap.set(gold, { opacity: 1 })`. Keep the split in a ref and `revert()` it before creating a new one. Give `fadeOut`'s `onComplete` a guard so it only clears its own ghost (compare against a ghost token captured when the fade started).

**S9 – The PR evidence that acceptance requires is missing.** Acceptance #1, #7, #8

- The §5.1 reduced-motion table: a code scan is fine as the base, but the table must be in the PR.
- The §5.2 VoiceOver results.
- The P3 boot timing before/after.

None of this is code. VoiceOver and the timings are the user's iPhone steps in §17, so their results go into the PR **before the release** (§14 step 8). Without them, the phase is not done.

### Nice-to-have

- **N1 – F21b ends with a one-line jump.** `TodayPanel.tsx:35-55, 77`. The queued body has an extra line ("NOT UPLOADED"), so the cell shrinks when the ghost is removed, and everything below jumps up. Once M2 is fixed: take a Flip state of the list just before `setGhost(null)`, through a callback from `TodayPanel`, and let the same Flip effect play it.
- **N2 – CW3 cell width.** `CrewRow.tsx:74-85`. With both chips in the grid cell, the width is the wider of the two for 150 ms and then snaps. Spec §7.2 wants an immediate snap to the new tag. Make the old layer `absolute right-0` inside a `relative` cell, so only the new tag sizes it. Disappear stays as is.
- **N3 – F20 viewport check.** `TodayPanel.tsx:203-205` uses the first card. Accepted (see §2). For a back-dated save, measuring the card that will follow the insert would be more precise.
- **N4 – Leaving elements stay tappable during their 150 ms fade.** `TodayPanel.tsx:302`, `CrewPanel.tsx:147`. They can open a sheet for a deleted workout or member. Add `inert` / `pointer-events-none` on the leaving wrapper.
- **N5 – TRY AGAIN and cached failures.** Some engines cache a failed module fetch. Check on the iPhone that TRY AGAIN works after airplane mode is switched off. If a retry fails while online, show RELOAD.
- **N6 – Login notice latch.** `LoginPage.tsx:43` captures the notice only on mount, so a `sessionEnded` that arrives after mount is never shown. Latch it instead: `const shown = submitted ? latched : state.notice`.
- **N7 – Commit hygiene.** The plugin cleanup is mixed into the version commit. Accepted; do not rewrite history.

### Animation table (emil-design-eng format)

| Before | After | Why |
|---|---|---|
| `morphSVG` tween without the plugin (`holdToLog.ts:174`) | Register `MorphSVGPlugin` in `holdToLog.ts` | Without it, the core reward animation silently does nothing |
| `useGSAP(cb, { scope })` "after every commit" (`TodayPanel.tsx:258`) | `{ dependencies: [flipTick], scope }` + pager check | An empty dependency array means it runs once; F20/F21 never play |
| Old sheet unmounts, new sheet slides up (`SheetHost.tsx:98`) | Keep the old sheet until the new body is ready, then the content fade | A swap is one surface changing content, not two surfaces |
| Gold line keeps fading during a new CW6 (`CrewTotals.tsx:87`) | Kill the tween, set opacity to 1, revert the old split | Interruption must restart from the current state, not stack |
| CW2 freezes only the list (`CrewPanel.tsx:147`) | Freeze the whole view during the leave | One object, one place, at every frame |
| F21b ends with a height snap (`TodayPanel.tsx:52`) | Flip the list when the ghost leaves | Layout changes should glide, not jump, when the user is watching |

---

## 2. Coder's deviations – decisions

| # | Deviation | Decision |
|---|---|---|
| 1 | MorphSVGPlugin removed as unused | **Rejected**: it is used (M1). Register it in `holdToLog.ts` |
| 2 | Observer and InertiaPlugin removed | **Accepted** (no use in `src/`, confirmed by grep) |
| 3 | Draggable registered in `OverviewSheet.tsx` | **Accepted**. Check the vendor group (S2) |
| 4 | Sheet-level lazy loading (§3.3 step 4) with prefetch | **Accepted**, with M4 and S1 fixed. Rendering nothing during a swap is **rejected** (S1) |
| 5 | F21b crossfades the whole card body, not only the tag | **Accepted**: the meta line changes too, so a tag-only crossfade would still swap text. N1 for the end jump |
| 6 | F20 viewport check uses the first card / list top | **Accepted** (N3). The new card is not rendered yet, and in almost every case it is the first card |
| 7 | CW2 holds the old list during the fade, then one Flip for reorder + entering rows (~160 ms later) | **Accepted**: this is spec §7.1. S6 extends the freeze to the whole view |
| 8 | CW6 `off ↔ static` does not crossfade | **Accepted**: `off → static` only happens on the first data, and `static → off` is handled by the CW6b branch |
| 9 | Reduced-motion audit as a code scan only | **Accepted as the base**. The device check is the §17 Reduce Motion item, and the table goes in the PR (S9) |
| 10 | VoiceOver pass not done | **Not accepted for the release**: user task on the iPhone (§17), results in the PR before 1.1.0 (S9) |
| 11 | Version from build defines (`version.ts`, `vite.config.ts`, `vite-env.d.ts`) | **Accepted**: this is §8.2. Labels match the three environments |
| 12 | GSAP cleanup mixed into the version commit | **Accepted** (N7) |

---

## 3. Checks

| Area | Result |
|---|---|
| P1 | OK per the coder's table (largest chunk react 257 kB, limit not raised, `vite.config.ts` has no `chunkSizeWarningLimit`) |
| P2 | Missed (-15 %). Decision in §4 |
| P4 offline save | OK: one module (`focusFlow.ts`), no nested dynamic imports in the save path, prefetch after the splash + 1.5 s, modules stay in memory. Gaps: S5 (no retry), M3 (Today side of an offline save) |
| Chunk errors | Inline state, RELOAD / TRY AGAIN, `secondary m`, `role="alert"`, not animated. Gaps: S3, S4, M4 |
| Lazy routes | Login/signup and Focus Flow behind `ConfigGate` / `RequireAuth` as before; deep links work; Wrapped and `/dev/ui` unchanged |
| URL-backed sheets | Deep link, back/forward and swap logic unchanged for loaded sheets. Not-yet-loaded sheets: M4, S1 |
| `vercel.json` | `/assets/(.*)` immutable ✅; `index.html` keeps Vercel's default (revalidated) ✅. The rewrite excludes `assets/`, so a missing chunk is a 404, never `index.html` cached as immutable. Keep that |
| Version line | Profile last line, `type-body-s text-text-low`, centred, not interactive ✅; `/dev/ui` header ✅; preview → "staging <sha>" ✅ |
| Tokens | All new tweens use `duration` / `ease` / `sequence` ✅; no raw ms or curves in the reviewed files |
| Reduced motion | F20 (opacity only), F21 (fade, no Flip), CW2 (moved-row crossfade), CW3 / CW6b (opacity only), CW6 (gold fade, no scale), `RollingNumber` / `ProgressRing` snap ✅, all reactive through `useReducedMotion` |
| R08-N1, N4, N5 | ✅ (`MemberBlocks.tsx:178`, `crew.ts:187-188`, `snap={!animate}` in `CrewRow` / `CrewTotals`) |
| R08-N9 | Present (6 reduced-motion branches in `CrewSection.tsx`); not reviewed in depth |
| R07-N3 | ✅ (`ExerciseChart.tsx:73` passes `rows[0]?.workout_id`) |
| R07-N9 | `min-w-0 appearance-none` on the input; iPhone check at 375 px still open |
| R07-N12 | Done, but S7 |
| R05-N8 | Done (N6 nuance) |
| RLS / data | No changes ✅ |
| LINKS.md | No new route or environment ✅ |

---

## 4. P2 decision

**Require one concrete step, then accept the result and amend P2.**

1. **Required: S2.** Check the built `gsap` chunk and keep Draggable and MorphSVGPlugin out of the boot set (they belong to the Focus Flow chunk). The effort is one regex. There is no runtime risk, and it also makes acceptance #2 true in substance. Expected effect: roughly -12 to -15 kB gzip, so about -19 to -20 % in total.
2. **Then accept whatever that gives.** Amend spec §3.2 P2 to: "≥ 15 % accepted (advisor, review 10): vendor floor react + supabase + gsap ≈ 187 kB gzip".
3. **Not required, and I advise against both:**
   - **Lazy panels (Crew, Me):** they are reached by swiping. A lazy panel shows empty while the pager moves, or needs a placeholder state. It also adds another chunk that must be prefetched for offline use. That is a lot of risk for about 20–30 kB.
   - **Trimming supabase-js** (auth-js + postgrest-js directly): this rewires the session handling the whole app relies on. Auth bugs are the worst bugs for a single-user-group app. That is high risk for about 15–20 kB.

Why this is enough on an iPhone: the vendor chunks are now immutable and cached across deploys. After the first visit, a new release downloads only the changed app chunks (entry ≈ 38 kB gzip). The cost the user actually feels is the boot timing (P3), and that needs the user's before/after numbers (S9), not more splitting.
