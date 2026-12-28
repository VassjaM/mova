# Review – Spec 19 Polish: archived name clash, drag reorder, one swipe recognizer, lint (`feature/spec19-polish`)

> Reviewer: advisor · Date: 2026-12-28 · Against: `docs/specs/19-polish.md` (approved 2026-12-28, amended §2.4.1), CLAUDE.md, `.claude/skills/emil-design-eng`
> Scope: build steps 1–7 of §5 (commits `0dbb8b4`, `606db97`, `82a6d7d`, `4565044`, `ea4539c`, `336ed21`, `4059a14`). I had no shell, so I read the files on the branch directly, not the diff: `src/animations/{horizontalSwipe,useHorizontalSwipe,useDragReorder}.ts`, `horizontalSwipe.test.ts` (test names), `src/app/Pager.tsx`, compared line by line with the v1.7.0 pager and hook (read from the `.worktrees/showcase` checkout, which still has the old files); `ExerciseTrack.tsx`, the `ExerciseTrack` call in `FocusScreen.tsx`, the swipe call in `WrappedPlayer.tsx`; `OverviewSheet.tsx`, `RoutineEditorSheet.tsx`, `RoutinesSheet.tsx`, `useRoutines.ts`, `components/Button.tsx`, `styles/index.css` (variants); `ExerciseForm.tsx`, `ExerciseFormSheets.tsx`, `ExercisePicker.tsx`, `catalog.ts` (`fetchArchivedExercises`), `useCatalog.ts` (L5); spot checks of L3 (`FocusScreen.tsx`), L4 / L11 / L12 (`CrewPanel.tsx`), L13b (`RoutineEditorSheet.tsx`), L17 (`vite.config.ts`); `scripts/compact-check/behaviour.mjs` (D10) and `lib.mjs` (capture wait); `package.json` (test script).
> **Not run:** no lint, test, build, browser or device. I relied on the coder's local results: lint 0 warnings, 113/113 tests, build OK, `/today` +0.40 kB gzip (budget +0.5), entry CSS +0.03 kB, G1–G11 + W1 identical to v1.7.0, D1–D10 + N10 pass, phone check 160 combos with 0 differences (one load-timing flake, see S3).

**Verdict: well built and close to staging. The swipe core matches the old pager rule for rule, and N10 and the lint step do what the spec says. Two must-fixes, both in the shared drag hook and both one-liners. M1: the drop callback is captured when the Draggables are created, so in the routine editor a drag undoes every name, sets or split change made since the last reorder. M2: the editor commits the drop in a deferred React render, so the old order can paint for one frame (the D10 flake is real, not noise). Three should-fixes: a P1 reset mid-swipe leaves LOG SET disabled on the workout screen, the overview lacks the focus rule the spec asks for in all three lists, and the phone-check flake. The four open points are decided at the end.**

## What I checked

- **Swipe core vs. the v1.7.0 pager (P1–P8, §2.3.4) – passes, no behaviour change.**
  - P1: `horizontalSwipe.ts:66` resets the core on a new primary pointer. `Pager.tsx:209` still clears `data-dragging` (the old `endDrag()`), and still does not settle at that point, exactly like v1.7.0.
  - P2: `:67-71`, same as the old `Pager.tsx:196-199`. P3 / P4: mouse and `enabled()` are checked before `pointerId` is taken, same order as before. `enabled()` = `mode === 'swipe' && !locked`, read on pointerdown.
  - P5: edge zone and selector → `ignored`; the lift then calls `onAbandon` = `resumeSettle`, same as the old `onPointerEnd` else branch.
  - P6: the lock rebase is now `rawP = startP − (dx − lockDx) / w`. That equals the old `startX = clientX` rebase. On the lock event `dx − lockDx = 0`, as before. The vertical lock abandons at once.
  - P7: the tracker gets the down point, every move while dragging (the lock move included) and the release point. `pointercancel` → velocity 0, and `release()` takes the distance rule. Identical.
  - P8: the lift of a non-dragging touch → `onAbandon`.
  - `onPress` pauses the settle and records `startP` / `lastRawP`, same place as before.
  - `visibilitychange` now leaves the core `ignored` instead of `idle`, but the later lift reaches `resumeSettle` either way, so the visible result is the same.
  - Resize and `setMode` call `core.cancel()`, which only acts on pending / dragging (the old guard). The unconditional `delete dataset.dragging` is a no-op otherwise.
  - The click suppression, the rubber band, the settle (`ease.drawer`, `settleDuration`; reduced `fast` / `snappy`) and the tap slide are untouched. No pointer capture in the pager. The twin comment is gone.
- **Hook consumers (D8) – pass with S1.**
  - `useHorizontalSwipe` keeps the capture at the lock (`:49`, after the core switched to dragging) and the `onClickCapture` window.
  - The core is created lazily, never during render. That is fine for the lint rule, and the comment explains that the selector is read once.
  - P1 and P2 now apply to the workout screen and Wrapped as the spec says.
  - A small difference I accept: the old hook refused non-primary pointers at idle, the core accepts them. A touch only gets there when the first finger landed outside the element, which is negligible.
  - The gap in S1: after a P1 reset mid-drag, the consumer never gets `onEnd`.
- **Unit tests** – P1–P8 plus `cancel()` / `dragging` / `lockDx` are named in `horizontalSwipe.test.ts` and added to `npm test`.
- **Drag hook (D1, D2, D7, §2.2.4) – mostly passes, see M1 and M2.**
  - `Draggable` is registered in the hook module. `vite.config.ts:24` keeps it out of the vendor `gsap` group, so it stays lazy.
  - The slot rule, the measuring on press, the neighbour tweens with `overwrite: 'auto'`, `bounds: list`, `autoScroll: 1`, and the drop order (settle → clear → commit) are all the overview's released code.
  - The overview's behaviour is unchanged: its `onDrop` uses the functional `updateDraft`, so it is immune to M1.
- **Split, optimistic save and restore (D5) – passes.**
  - `reorderSplit` writes the new positions synchronously, before its first `await`. In a click that is batched with `busy`. On a drop (GSAP callback) the external store re-renders synchronously, so the split shows no flash.
  - Failure: `beforeRestore` records the rows on the optimistic order, then the snapshot goes back, and the `[routines]` `useGSAP` plays the glide (R5). Reduced motion: `recordRows` skips Flip, so the rows jump.
  - `busy` disables the hook (`editing && !busy`) and all arrows, and the error line is the existing `role="alert"`. `moveFlip` is separate from `pending`, so a move never sends focus to EDIT.
  - Small race: N5.
- **Routine editor (Q2 A) – passes apart from M1 and M2.**
  - Grips are always visible, and each row has `data-row` / `data-row-id`. The new live region is mounted empty, so its first change is read.
  - F16 runs on ↑ / ↓ only, and not with reduced motion.
  - The focus rule finds the row by id and skips `aria-disabled` arrows.
  - `dirty` compares the order, so a drag turns SAVE ROUTINE on.
  - `enabled: !picking`: no Draggable while the picker is shown.
- **Accessibility – passes, except S2.**
  - ↑ / ↓ stay at 48 px with "Move <name> up/down". The grip is `aria-hidden`, not focusable, `size-12`.
  - `Button` uses `aria-disabled` and keeps focus, so focus can never drop to the page in any list. The spec's rule (move focus to the usable arrow) is built in the editor and the split, not in the overview (S2).
  - All three lists have a polite live region.
- **Reduced motion (§2.2.5) – passes.**
  - R1: colour only (scale 1). R3: `duration: 0`. R4: `y` instant, colour fade `fast`. R5: no Flip in the editor or the split.
  - The drag itself follows the finger. D10 (reduced) confirms no leftover inline transform.
- **Tokens – pass.** `duration.press / fast / base`, `ease.snappy / soft`, `sequence.focus.rowLift`, `var(--surface-3)`, and grip colours from tokens. No `transition: all`, nothing from `scale(0)`, no ease-in.
- **iOS Safari – passes on reading.**
  - The grip is `touch-none` and `data-sheet-drag-ignore`. Draggable uses its own document listeners, so the sheet's swipe-down never sees a grip press (D6).
  - The rest of the row scrolls natively. It is the same setup the overview has shipped with since 1.0, which the user has tested on the iPhone.
  - The pager's non-passive `touchmove` still reads `core.dragging`.
- **N10 (§2.1) – passes.**
  - `handleDuplicate` keeps `saving` true across the refresh. `fetchArchivedExercises` resolves with `null` on error and never rejects, so `saving` always comes back.
  - The sheets reload the catalog (fire and forget) and the archived list (awaited). The picker refreshes only the archived list and passes no `onRestoreIt` (D9). The edit sheet still filters itself out.
- **Lint (§2.4, §2.4.1) – spot checks pass.**
  - L3: render paths use `valuesFrom(live)`, handlers use `valuesFrom(liveRef.current)`.
  - L4: one block, `orderChanged` moved inside it.
  - L5: `load` / `apply` with a `cancelled` flag.
  - L13b, L11, L12: reason comment plus a single `disable-next-line` each.
  - L17: `\/` outside the class.
- **Bundle (§4)** – `/today` +0.40 kB within +0.5. I have no numbers for the routines / workout / form chunks; please paste them into the PR (§4 asks for the Draggable chunk size too).

## Findings

| ID | Severity | Where | Before | After | Why |
|---|---|---|---|---|---|
| **M1** | **MUST** | `useDragReorder.ts:23, 79` (comment `:15`), hit by `RoutineEditorSheet.tsx:91-101` | `onDrop` is closed over when the Draggables are created. They are only recreated when `enabled`, `orderKey` or `reduced` change. The editor's `moveTo` reads `edit` from that render and calls `change({ ...edit, exercises: moveItem(edit.exercises, …) })` | Keep the latest callback in a ref inside the hook: `const dropRef = useRef(onDrop); useLayoutEffect(() => { dropRef.current = onDrop })`, and call `dropRef.current(from, target)` in `onComplete`. Fix the comment at `:15` ("a change recreates the Draggables") and `OverviewSheet.tsx:89` accordingly | Open a routine, rename it, tap + on a set count or toggle "Part of my split", then drag any row: the name, sets and toggle snap back to the state of the last reorder, and that stale state is also written to the `unsaved` map. It is silent data loss in an editor, and D1 cannot see it because it only drags. The overview is safe (functional `updateDraft`) and the split only reads ids (same order = same ids), but one fix in the hook covers all three. Add a check (S4) |
| **M2** | **MUST** | `useDragReorder.ts:77-80` | `gsap.set(rows, { clearProps })` and then `onDrop(from, target)` inside a GSAP `onComplete` (requestAnimationFrame) | `import { flushSync } from 'react-dom'`; in `onComplete`: first `gsap.set(rows, { clearProps: 'transform,zIndex,backgroundColor' })`, then `if (target !== from) flushSync(() => dropRef.current(from, target))`. Both run in the same task, so no frame can paint between them. Clear **before** the flush, so the Draggables that `revertOnUpdate` recreates during the flush are built on rows without transforms | This is open point 1, see the decision below. The old order can paint for one frame after every editor drop |
| S1 | SHOULD | `useHorizontalSwipe.ts:44` with `ExerciseTrack.tsx:103, 141` and `FocusScreen.tsx:658` | After a lost `pointerup`, the next primary touch resets the core (P1), but the consumer never gets `onEnd`. On the workout screen `onBusyChange(true)` was already called at the lock, so LOG SET stays disabled and the track sits off-centre until another full swipe ends | In the wrapper: track `lastDx` in `onMove`. In `onPointerDown`, before `core.pointerDown`: `if (event.isPrimary && core.dragging) latest.current.onEnd({ dx: lastDx.current, velocity: 0, cancelled: true })` (call `latest.current.onEnd` directly, so no click suppression is armed). Both consumers already treat `cancelled` as "settle back" | D8 promises that the workout screen recovers from a lost `pointerup`. Today it only stops blocking the *swipe*: a tap after the reset leaves LOG SET dead, which is worse than a stuck swipe. It is rare (pointer capture makes a lost `pointerup` unlikely) and it was worse in v1.7.0, hence SHOULD. The pager keeps its own handling (parity) |
| S2 | SHOULD | `OverviewSheet.tsx:72-75, 157-158` | ↑ / ↓ in the overview have no focus rule. At the top or bottom the pressed arrow keeps focus while `aria-disabled` | Same as the editor: `data-row-id={e.exerciseId}` on the `li`, `data-move` on both arrows, set a `focusRow` ref in `move()` when `to` is 0 or last, and focus the first non-`aria-disabled` `[data-move]` of that row in the existing Flip `useGSAP` | §2.2.4: "Applies to all three lists." Focus does not drop (aria-disabled keeps it), but VoiceOver says "dimmed" and the user has to look for the other arrow, which the editor and the split now solve |
| S3 | SHOULD (not blocking staging) | `scripts/compact-check/lib.mjs:121-127` | The capture waits for the splash, fonts, `SETTLE_MS` and running animations, but not for data. `me-exercise` loads its detail after the first paint, so on a slow run the shot catches the placeholders | After the animation wait, add `await page.waitForFunction(() => !document.querySelector('[aria-busy="true"]'), null, { timeout: 5000 }).catch(() => {})`. Commit it separately (`test: wait for loaded data in the phone check`), then run `me-exercise` on both refs three times | This is open point 4, see the decision below |
| S4 | SHOULD | `scripts/compact-check/behaviour.mjs` (part 3) | No check covers "drag after another edit". D10 (editor) passes or fails depending on how the sampler's rAF is ordered relative to GSAP's | Add **D1b**: in the editor, tap + on exercise 1 and change the name, then drag exercise 2 to the top: the sets value and the name are kept. After M2, run D10 three times on the editor and the overview: 0 flash frames each time | D1b proves M1. Repeating D10 proves M2: one green run proved nothing before |
| N1 | NIT | `RoutinesSheet.tsx:147` vs. `:91` | The same live region says "Push deleted." (with a period) and "Push moved to position 2" (without) | Drop the period in "deleted" too, or leave it. Amend spec §2.2.4 / §2.2.2 to the wording without a period (open point 3) | Consistency only. Screen readers do not read a final period |
| N2 | NIT | `RoutineEditorSheet.tsx:218`, `RoutinesSheet.tsx:190` | `fine-pointer:hover:text-text-mid` with no colour transition | `transition-colors hover:text-text-mid` (the project's `hover:` variant is already gated on `(hover: hover) and (pointer: fine)`, `index.css:9-15`) | §2.2.5 asks for a Tailwind colour transition on the grip hover. The double gate is redundant |
| N3 | NIT | `RoutineEditorSheet.tsx:101` | Drag (and ↑ / ↓) stay active while SAVE ROUTINE is saving. After success `unsaved.delete(id)` and the sheet leaves, so an order changed during the round trip is lost | `enabled: !picking && state === 'idle'` | It was already true for every field in 1.7.0, so this is not a regression. A drag makes it easier to hit |
| N4 | NIT | `RoutineEditorSheet.tsx:114` vs. `RoutinesSheet.tsx:113` | The editor focuses without `preventScroll`, the split with it | Use `focus({ preventScroll: true })` in both | The arrow is in the same row as the button just pressed, so no scroll is needed. Same behaviour in both lists |
| N5 | NIT | `useRoutines.ts:87-90` | A failed save restores the whole snapshot. If the sheet's mount refresh landed between the optimistic write and the failure, newer data (`lastSplitRoutineId`, a routine renamed on another device) is overwritten until the next load | Restore only the `rotation` of the ids from the snapshot into the current cache value. Or leave it: the next `loadRoutines` fixes it | Rare (it needs a drag within the first round trip after opening), and it heals itself |

## Decisions on the open points

1. **`flushSync` on drop: yes, in `useDragReorder` (affects all three lists), as M2 says.** Why the editor flashes and the overview never does:
   - The commit runs in a GSAP `onComplete`, which is a requestAnimationFrame callback with no DOM event.
   - React 18 gives a `useState` update made there the default priority, and renders it in a scheduler task *after* the frame has painted. The editor's `setEdit` is such an update.
   - So the frame right after `clearProps` shows the rows at their old DOM positions without transforms. That is the old order. D10 sees it only when its own rAF sampler happens to run after GSAP's callback in that frame, so it fails 1 time in 2.
   - The overview's `updateDraft` and the split's `routinesStore.set` go through `useSyncExternalStore`, which always renders synchronously (in a microtask, before paint), so they never flash.
   - On the iPhone, frames are tighter, so the flash will be visible more often than in Chromium.
   - `flushSync` makes the editor behave like the other two. For the overview and the split it changes nothing, because they already render synchronously.
   - Order: clear first, then `flushSync`, both in one callback. That deviates from the spec's wording ("flushSync before clearing transforms") on purpose: the recreated Draggables must not see stale transforms. Amend §2.2.4 in the release docs commit.
2. **`beforeRestore` and the position-based focus rule: accepted.**
   - `beforeRestore` is needed, because the restore writes to an external store that re-renders synchronously. The sheet has no other moment to call `Flip.getState` on the optimistic order before it disappears. It is optional, documented in the doc comment, and keeps the rollback in one place.
   - Choosing the other arrow by position (`to === 0` → down, `to === last` → up) is deterministic and correct. During a save, every arrow in the split is `aria-disabled`, so the editor's "first enabled arrow" search would find nothing. After the save the chosen arrow becomes enabled.
   - Amend §2.2.4 ("split: picks the other arrow by position") and §2.2.4 Split specifics (`reorderSplit(userId, ids, beforeRestore?)`) in the release docs commit.
3. **Announcement without a trailing period: accepted.** The overview's released text never had the period (spec §2.2.4 quoted it wrongly), and keeping one wording everywhere was the goal. VoiceOver does not read the period. Fix the spec text. N1 is optional.
4. **Phone-check flake (me-exercise, chromium 430 × 932): fix it in this release, as S3, but it does not block staging.**
   - It is a test-harness race (data loads after the capture wait), not an app bug: same markup on rerun, and only on the route that loads a detail.
   - Every release runs the phone check against the previous tag, and each flake costs a rerun plus an analysis. The fix is a few lines in `lib.mjs`, with the timeout caught so it never fails a run.
   - Condition: after the change, the full phone check against v1.7.0 must still give 0 differences (the wait affects both refs the same way). If any route intentionally shows a loading state, exclude it by name instead of letting it wait 5 s.

## Order of work before staging

1. M1 and M2 (one commit, `fix(gestures): latest drop callback and synchronous commit in the reorder hook`).
2. S1 and S2, plus the NITs you take (small separate commits).
3. S4: D1b, then D10 three times. Then G1–G11 + W1 once more (S1 touches the hook), and `npm run lint`, `npm test`, `npm run build`, `npm run bundle-size` (paste the chunk table into the PR).
4. S3 in its own `test:` commit, then the full phone check against v1.7.0.
5. Merge `--no-ff` into `staging` for the user's test (§7). Add these checks to the iPhone list there:

## Additions to the iPhone checklist (staging, §7)

- [ ] Routine editor: change the name and a set count, **then** drag a row. The name and the sets stay (M1). SAVE ROUTINE, reopen: everything is saved.
- [ ] Routine editor: drag and drop slowly and quickly a few times. The row never flashes back to its old place for a moment after you let go (M2).
- [ ] Workout screen: start a swipe between exercises, put a second finger down, lift both, then tap LOG SET. The button works (S1).
- [ ] Workout overview → EDIT → ↑ on the second exercise: it moves to the top, and VoiceOver focus jumps to its ↓ button (S2).
