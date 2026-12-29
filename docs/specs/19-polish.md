# Spec 19 – Polish: archived name clash, drag reorder, one swipe recognizer, lint (1.8.0)

> Status: **Released as 1.8.0 on 2026-12-28.** Amended after review 19 (decisions.md): drop = clear transforms then flushSync; split focus rule by position; reorderSplit(userId, ids, beforeRestore?); announcements without a trailing period. Originally approved 2026-12-28. User answers: Q1 **A** (grip handle), Q2 **A** (grips always visible in the routine editor). D1–D8 accepted as written. Amended 2026-12-28 by the advisor: §2.4.1 rules on the lint warnings step 1 found outside L1–L6 (the user's goal "0 warnings, behaviour-neutral" unchanged).
> Author: advisor · Date: 2026-12-28 · Branch: `feature/spec19-polish` (from `staging` after v1.7.0) · Release: **1.8.0** (MINOR, drag reorder is a feature)
> Sources: `CLAUDE.md` · PLAN.md §1, §6, §7.1 step 4, §10.2 ("Reorder exercises: Draggable, Flip") · `docs/NEXT.md` (queue item 1) · `docs/decisions.md` (2026-12-28 local testing rule) · review 18 N10 (`docs/reviews/18-me-exercises-review.md`), `docs/reviews/18-build-notes.md` (positions in `save_routines`) · review 06 N1 (`docs/reviews/06-focus-flow-review.md:98`) · specs 02 §4 (swipe rules), 06 §4.5 / §5.4 / F15 / F16 (overview reorder), 07 §4.7 / §4.8 (routines, split, editor), 18 §6.4.1 / §12 (RESTORE IT) · emil-design-eng skill · code on `feature/spec19-polish` at `61dfc62`.
> Scope chosen by the user on 2026-12-28: the four items below. Everything else from earlier reviews is dropped (NEXT.md), review 18 N12 is remembered but not in this release.

---

## 0. Decisions

### 0.1 Questions for the user

| # | Question | Options | Recommendation | Why |
|---|---|---|---|---|
| Q1 | **How does a drag start?** | **A** a grip handle (⋮⋮) at the left of each row; dragging starts at once on the grip; the rest of the row scrolls as usual · **B** long-press anywhere on the row (≈ 400 ms, like iOS Reminders), no visible handle · **C** both | **A** | (1) It is what the workout overview already does (spec 06 §5.4), so all three reorderable lists feel the same. (2) Inside a sheet on iOS Safari, a long-press fights with scrolling, text selection and the system callout, and the sheet's own swipe-down; a grip with `touch-action: none` has none of these problems. (3) A long-press makes every reorder start with a wait and nobody finds it without being told; a grip shows what can move. B or C would also mean a new long-press recognizer (more code, more risk) |
| Q2 | **Routine editor: when are the grips visible?** | **A** always, like the ↑ / ↓ buttons there today · **B** behind an EDIT / DONE toggle, like the overview and the split | **A** | The routine editor *is* an editing screen and already shows ↑ / ↓ on every row; a toggle would add one tap for nothing. The cost: the row content is 56 px narrower (grip 48 + gap 8); everything still fits on one line at 375 px (§2.2.3) |

**Answered 2026-12-28: Q1 A, Q2 A.** Nothing else is open. If you answer Q1 with B or C, only §2.2.2, §2.2.4 and the tests change; Q2 B only changes §2.2.3.

### 0.2 Decisions the advisor took (tell me if you want any of them different)

| # | Decision | Why |
|---|---|---|
| D1 | **No new npm dependency.** Drag uses GSAP `Draggable` (already in `gsap`, already used by the overview). The pager keeps raw pointer events | PLAN §3; the overview proves Draggable works in a sheet on the iPhone |
| D2 | **One shared drag hook** `useDragReorder` (new, `src/animations/useDragReorder.ts`), built from the overview's released code. The overview, the split and the routine editor all use it; the overview's behaviour does not change | Three copies of a drag state machine would repeat the mistake review 06 N1 is about |
| D3 | **The ↑ / ↓ buttons stay** in all three lists and are the keyboard and VoiceOver path. The grip is `aria-hidden` and not focusable | CLAUDE.md: every gesture has a button alternative. A second, focusable keyboard-drag mode would duplicate the buttons |
| D4 | **↑ / ↓ in the split and the routine editor get the overview's Flip (F16)** instead of today's jump; reduced motion keeps the jump | Shows where the row went (orientation). Same as the overview since 1.0 |
| D5 | **The split saves on drop**, exactly like ↑ / ↓ there today (`set_split_order`), and now shows the new order at once (optimistic) and puts it back if the save fails. The routine editor reorders its local edit only; SAVE ROUTINE saves as today | No new save model. Without the optimistic order the dropped row would jump back for one round trip |
| D6 | **No haptics.** iOS Safari has no Vibration API (`src/lib/haptics.ts`, spec 01 §9.6); the overview has none either | Feedback is the lift (scale + colour) and the neighbours moving |
| D7 | **Hard list bounds** (the dragged row stays inside its list), no rubber band past the ends | The row can only be dropped inside the list; letting it slide over the SAVE bar or the heading would suggest drop targets that do not exist |
| D8 | **The pager moves onto a shared swipe core**, and the workout screen and Wrapped (the hook's two users) get the pager's two safety rules: a new touch recovers from a lost `pointerup`, and a second finger cancels an undecided swipe (§2.3.4) | These are spec 02's rules and the hook's own comment promises "the pager's axis rule". Without them the two recognizers would still differ |
| D9 | **N10 also covers the picker's inline create**: a server duplicate reloads the archived list there too, so it says "You have an archived exercise with this name." (no RESTORE IT in the picker, spec 18 §6.4.1 unchanged) | Same bug, one line; otherwise the picker keeps the wrong text |

---

## 1. Goal & ground rules

**Goal:** four small things that make MOVA feel finished: the right message when a name belongs to an archived exercise you have not loaded yet; drag to reorder in the split and the routine editor, with the same feel as the workout overview; one swipe recognizer for the pager, the workout screen and Wrapped; `npm run lint` with zero warnings.

| In | Out |
|---|---|
| 2.1 Review 18 N10: server duplicate on an archived name → archived text + RESTORE IT | Review 18 N12 (remembered for later, NEXT.md) |
| 2.2 Drag reorder in YOUR SPLIT (Routines sheet, EDIT mode) and in the routine editor; shared hook with the overview | Drag in OTHER ROUTINES (sorted A–Z, no order), drag between lists, drag in the exercise picker |
| 2.3 Pager onto a shared swipe core (review 06 N1), no behaviour change | Changing any swipe constant, threshold or animation |
| 2.4 The remaining oxlint warnings, behaviour-neutral | New lint rules, turning warnings into errors |

**Ground rules**
- **Phones change only where §2.2 says so** (the grips and the Flip on ↑ / ↓ inside the two routine sheets). None of these is on a screen the phone check captures, so the expected phone check result is **0 differing pixels and identical markup on every route** (§6.1).
- **Desktop must not regress.** No tier-specific CSS except the grip's hover colour behind the existing fine-pointer `hover:` variant.
- **Tokens only:** durations and eases from `src/lib/motion.ts`, colours from `tokens.css`. GSAP only inside `useGSAP` or its `contextSafe` / Draggable callbacks.
- **Every animation respects reduced motion** (table in §2.2.5).
- **No data model change, no migration, no RLS change, no new route.** `LINKS.md` and `database.types.ts` stay as they are.
- **Testing (binding since 2026-12-28):** Claude runs every check locally with Playwright (§6); the user only tests on staging (§7). Write nothing outside the project folder; scratch output goes to the git-ignored `.compact-check/`; stop every server and browser when done.

---

## 2. Items

### 2.1 Review 18 N10 – Server duplicate on an archived name that is not loaded yet · **FIX**

- **Problem:** `ExerciseForm` checks name clashes on the client against `existingNames` (active own) and `archivedOwn` (from `archivedStore`). If an archived exercise with that name is not in the cache yet (archived on another device after the sheet loaded the list, or the first archived read failed), the server answers `23505` and the form shows "You already have an exercise with this name." (the active text). Spec 18 §12 says a server `23505` is mapped the same way as the client check, so an archived clash must show "You have an archived exercise with this name." + **RESTORE IT**. `useArchivedOwn` in `ExerciseFormSheets.tsx:34-41` returns a `reload` that nobody calls.
- **Change:**
  1. `ExerciseForm` gets an optional prop `onDuplicate?: () => Promise<void>`: "the server reported a duplicate name; refresh what the clash check knows".
  2. In `submit` (create and edit), on `result.error === 'duplicate'`: keep `saving` true, `await onDuplicate?.()`, then `setSaving(false)` and `setServerError(MANAGE_ERROR_TEXT.duplicate)`. Nothing else changes: `nameError = clashText ?? serverError` already lets the archived text win once the refreshed `archivedOwn` contains the name, RESTORE IT appears through the existing `clash?.kind === 'archived'` branch, and CREATE / SAVE is disabled by the existing `!clash`.
  3. `useArchivedOwn` (sheets): `reload` returns the promise: `navigator.onLine ? fetchArchivedExercises(userId).then(() => undefined) : Promise.resolve()`. The mount effect stays (`useEffect(() => { void reload() }, [reload])`).
  4. `ExerciseNewSheet` and `ExerciseEditSheet` pass `onDuplicate={async () => { catalog.reload(); await reloadArchived() }}`: the catalog reload is fire-and-forget (it covers an *active* duplicate created on another device: the name then lands in `existingNames` and the button stays disabled instead of failing again).
  5. Picker inline create (D9, `ExercisePicker.tsx:318`): `onDuplicate={() => (navigator.onLine ? fetchArchivedExercises(userId).then(() => undefined) : Promise.resolve())}`. The picker still passes no `onRestoreIt`, so it shows the archived text without the button (spec 18 §6.4.1).
  6. Comment on the prop: why the form waits (so the wrong text never flashes before the right one).
- **Files:** `src/features/exercises/ExerciseForm.tsx`, `ExerciseFormSheets.tsx`, `ExercisePicker.tsx`.
- **Animation:** none (the field error and RESTORE IT appear as today).
- **Data / RLS:** none. One extra `select` on `exercises` (own archived, RLS "global or own") only after a refused insert / update.
- **Edge cases:**
  - The refresh fails (offline in between, server error) → the active text shows, exactly as today. The user can retry.
  - The refreshed list has no matching archived name (a real active duplicate) → the active text, as today.
  - The edit sheet: the archived list is filtered by the edited id (unchanged), so an exercise never clashes with itself.
  - The user types while the refresh runs → `onChange` already clears `serverError`; the clash check uses the new name.
  - Double submit while waiting → blocked by `saving` (unchanged guard).
- **Risk:** very low. One awaited call in an error path.
- **Phone check:** no route shows this state → 0 differences.
- **Tests:** scripted browser check N10-1 / N10-2 (§6.2). Unit: none (component; `nameClash` is already covered by `exerciseForm.test.ts`).
- **Acceptance:** with an archived "Hip thrust" that the open New exercise sheet does not know about, CREATE "Hip thrust" ends with "You have an archived exercise with this name." and RESTORE IT; RESTORE IT restores it and opens its detail (spec 18 §5.6). The same script on v1.7.0 shows the active text (proves the test).

### 2.2 Drag reorder in the split and the routine editor · **FEATURE**

#### 2.2.1 Where and what

| List | Where | Reorder today | After |
|---|---|---|---|
| YOUR SPLIT | Routines sheet (`/me/routines`), EDIT mode | ↑ / ↓, each tap saves (`set_split_order`), the list waits for the server | Grip + drag; ↑ / ↓ stay. Drop or tap saves once; the new order shows at once (D5) |
| Routine exercises | Routine editor (`/me/routine/:id`) | ↑ / ↓ (always visible), local until SAVE ROUTINE | Grip + drag (always visible, Q2); ↑ / ↓ stay. Local until SAVE ROUTINE (unchanged) |
| Workout overview | Workout → overview sheet, EDIT mode | Grip + drag + ↑ / ↓ (spec 06) | Unchanged behaviour; its drag code moves into the shared hook (D2) |

OTHER ROUTINES are sorted A–Z and have no order, so they get no grip.

#### 2.2.2 User flows
- **Routine editor:** open a routine → put a finger on the ⋮⋮ grip of "Squat" → the row lifts → drag up → the rows above slide down to make room → release → "Squat" settles into the gap → SAVE ROUTINE becomes active → SAVE ROUTINE → saved as today. The live region says "Squat moved to position 1."
- **Split:** Routines → EDIT → drag "Legs" by its grip above "Push" → release → it settles, the order is saved in the background; the NEXT tag follows the new order once saved. On failure the rows glide back and the existing error line says why ("Can't change routines offline." / "Couldn't save. Check your connection.").
- **Buttons:** tap ↑ on "Squat" → the rows swap with a short Flip (D4), same announcement. When "Squat" reaches the top, ↑ becomes disabled and focus moves to ↓ of the same row (it never drops to the page).

#### 2.2.3 Layout (compact = reference; tokens and existing components only)

Grip (same element as the overview, `OverviewSheet.tsx:178-187`): a `span` with `data-grip`, `data-sheet-drag-ignore`, `aria-hidden="true"`, 48 × 48 hit area (`size-12`), 20 px six-dot icon, `--text-low`, `touch-none`, `cursor-grab` (`active:cursor-grabbing`), on fine pointers `hover:` → `--text-mid`. Each row gets `data-row` (the hook's selector).

```
 YOUR SPLIT                                   [DONE]
 [⋮⋮] Push                       [↑] [↓] [DELETE]     ← grip only in EDIT mode, left of the name button
      6 exercises · Chest, Shoulders
 [⋮⋮] Pull                       [↑] [↓] [DELETE]
```
- The grip sits before the name button inside the existing `flex items-center gap-1` row. At 375 px the name truncates earlier (as it already does with ↑ / ↓ / DELETE); no wrapping.

```
 EXERCISES
 [⋮⋮] │ Bench press                               [✕]
      │ [−] 3 sets [+]                      [↑] [↓]
```
- Routine editor (Q2 A): each `li` becomes `flex items-center gap-2`: the grip column (48 px, vertically centred over both lines), then today's two-line content in a `min-w-0 flex-1` column. At 375 px the sheet content is 335 px, the content column 279 px; line 2 needs ≈ 272 px (stepper 168 + ↑ / ↓ 96 + gap), so it stays on one line. The build checks this at 375 × 667 (§6.2 D9).
- Desktop side sheet (480 / 560): the same rows, more room; hover only behind the fine-pointer gate.

#### 2.2.4 Gestures and button alternatives

| Action | Gesture (touch, pen, mouse) | Button / keyboard |
|---|---|---|
| Move a row | Press the grip and drag (starts at once, no long-press, Q1 A) | ↑ / ↓ (48 px, `aria-label="Move <name> up"` / `"down"`), Tab + Enter / Space |
| Scroll the sheet | Drag anywhere except the grip (unchanged) | – |
| Close the sheet | Swipe down from the header or a non-grip area (unchanged; the grip is `data-sheet-drag-ignore`) | ✕, Esc, scrim, browser back |
| Enter split edit mode | – | EDIT / DONE (unchanged) |

Mechanics (`useDragReorder`, generalised from `OverviewSheet.tsx:79-144`, unchanged rules):

```ts
useDragReorder({
  listRef,            // the <ul>; also the drag bounds
  enabled,            // overview / split: edit mode (split: and not saving); editor: true
  orderKey,           // ids joined; a change recreates the Draggables (revertOnUpdate)
  reduced,
  onDrop: (from, to) => void, // only called when to !== from
})
```
- `Draggable.create(row, { type: 'y', trigger: grip, bounds: list, autoScroll: 1, … })` per `[data-row]`. Draggable is registered in the hook module (moved from `OverviewSheet.tsx:15`), so it stays out of the entry chunk.
- **Slot rule (unchanged):** the dragged row's leading edge is compared with each neighbour's middle; neighbours between the start and the target slot move by the dragged row's height.
- **Neighbour tweens** get `overwrite: 'auto'`, so a quick back-and-forth never leaves two tweens fighting over one row (no visible change in the overview; the newer tween already won).
- **Drop:** settle into the slot, clear every transform, then `onDrop(from, to)`. Same order of steps as the overview today. If the slow-motion check (§6.2 D10) shows a one-frame flash of the old order, wrap the commit in `flushSync` before clearing transforms; report it in the PR either way.
- **Auto-scroll:** Draggable `autoScroll: 1` scrolls the sheet body when the pointer nears its top or bottom edge. In the routine editor the bottom edge sits under the sticky SAVE bar, so auto-scroll starts when the finger reaches the bar. That is fine: the row itself stays inside the list bounds.
- **One pointer:** Draggable follows the first pointer; extra fingers are ignored.
- **Mouse:** works the same (Draggable handles mouse); `cursor-grab` / `grabbing`.
- **Announcements:** each list has one polite live region (the routine editor gets a new `sr-only` `role="status"`; the split and the overview already have one). Text after a drop or a button move: "<name> moved to position <n>." (the overview's existing wording, now everywhere).
- **Focus after ↑ / ↓:** after the commit, if the pressed button is now disabled (row at the top or bottom), focus the other arrow of the same row. Find it by the row's id (`data-row-id`), not by index. Applies to all three lists.

Split specifics (`RoutinesSheet.tsx`):
- New `reorderSplit(userId, ids)` in `useRoutines.ts`: snapshot `routinesStore.get(userId)`, write the new `rotation` positions (0…n−1 in the new order) to the store at once, call `set_split_order`; on `'ok'` `loadRoutines` refreshes as today; on any other result restore the snapshot and return the result. `move()` (↑ / ↓) and `onDrop` both use it through `run()`, so `busy` and the error line work as today.
- While `busy`, the hook is disabled (no new drag starts) and ↑ / ↓ stay disabled as today. A save is one round trip.
- The F16 Flip for button moves and for the "glide back" after a failed save uses its **own** ref (`moveFlip`), not `pending`: `pending` also moves focus to the EDIT toggle after a delete, which must not happen after a move.

Routine editor specifics (`RoutineEditorSheet.tsx`):
- `onDrop` = `change({ ...edit, exercises: moveItem(edit.exercises, from, to) })`. `dirty` compares the order, so SAVE ROUTINE turns on; `save_routines` deletes and re-inserts the rows with positions from 0 (`docs/reviews/18-build-notes.md`), so any order saves correctly. The unsaved-edit memory (`unsaved` map) keeps the dragged order like any other edit.
- `orderKey` = exercise ids joined. While the picker is open the list is not rendered, so no Draggable exists.

#### 2.2.5 Animations

| # | What | Trigger | Properties | Duration | Easing | Reduced motion |
|---|---|---|---|---|---|---|
| R1 | Row lifts | Press on the grip | `scale` 1 → `sequence.focus.rowLift` (1.02), `background-color` → `var(--surface-3)`, `z-index` 1 | `press` (0.1 s) | `snappy` | no scale; background colour only (same duration) |
| R2 | Row follows the pointer | Drag | `y` (Draggable, direct, no easing) | – | – | same (direct manipulation, not decoration) |
| R3 | Neighbours make room | The target slot changes | `y` → ± the dragged row's height, `overwrite: 'auto'` | `base` (0.24 s) | `soft` (on-screen move between two states) | instant (`duration: 0`) |
| R4 | Drop | Release (or `pointercancel`) | dragged row `y` → its slot; `scale` → 1 and `background-color` → transparent; then transforms cleared and the order committed | `fast` (0.16 s) | `snappy` (the system answering the release: quick) | `y` instant; colour fade `fast` |
| R5 | Button move (D4) and split glide-back | ↑ / ↓; failed split save | Flip of all rows (`Flip.getState` before the change, `Flip.from` after) | `base` | `soft` | no Flip, rows jump |
| – | Grip hover | Fine pointer | colour `--text-low` → `--text-mid` (Tailwind colour transition) | Tailwind default | `ease` | same |

Values are the overview's F15 / F16 (spec 06 §5.4), so all three lists feel identical. Why the asymmetry: press-in is 0.1 s (the interface heard you), settle is 0.16 s ease-out (fast where the system responds), neighbours glide 0.24 s in-out (an on-screen move the eye follows). Nothing loops, nothing bounces.

#### 2.2.6 Edge cases

| Case | Behaviour |
|---|---|
| Released in the start slot | Settles back (R4), no commit, no announcement, SAVE ROUTINE unchanged |
| `pointercancel` (incoming call, system gesture) | Treated as a release at the current target (Draggable's behaviour, as in the overview) |
| Sheet closes mid-drag (Esc, back, ✕) | `useGSAP` reverts: Draggables killed, no commit |
| Split data refresh lands mid-drag (`orderKey` changes) | Draggables are recreated, the drag ends without a commit (rare; same as the overview) |
| Split save fails / offline | Snapshot restored, rows glide back (R5), existing error text |
| Two quick drops in the split | The second drag cannot start while the first save runs (`busy`) |
| One row only | Grip shown (as in the overview), the row cannot move; ↑ / ↓ disabled as today |
| Long routine (up to 30 exercises) / split up to 20 | Auto-scroll; hard bounds (D7) |
| Tap on the grip without moving | Nothing happens (the grip is not a button; no click reaches the row) |
| Vertical scroll that starts on the grip | Drags instead of scrolling (that is what the grip is for); scrolling works everywhere else |
| Reduced motion | R1 colour only, R3 / R4 / R5 instant; the drag itself still follows the finger |
| Very large text / zoom 200 % | Rows grow; the slot rule uses measured heights (`offsetTop` / `offsetHeight` on press), so mixed heights work |

#### 2.2.7 Data model and RLS
None. The split uses the existing `set_split_order`, the editor the existing `save_routines` (owner-only, `security` as released in spec 07). No new grants, no new function.

#### 2.2.8 Risk
Low to medium. The overview's drag is moved into a shared hook (regression risk in a released feature) → covered by scripted check D7 and the iPhone regression in §7. The split's optimistic order is new state → covered by D4 / D5.

#### 2.2.9 Phone check expectation
Routines sheet in EDIT mode and the routine editor are not in the compact-check route list (`me-routines` shows the empty state with the mock data, no EDIT). → **0 differences on every route.** The new UI is checked by the scripted checks D1–D10 (§6.2) and on staging.

#### 2.2.10 Tests
Scripted (§6.2): D1–D10. Unit: none new (the slot rule stays inside the hook; it is exercised end to end by D1, D4, D7).

#### 2.2.11 Acceptance
1. In the routine editor and in YOUR SPLIT (EDIT), a row moves by dragging its grip, with touch and with a mouse; ↑ / ↓ still work and are the keyboard / VoiceOver path.
2. The split order is saved once per drop or tap, shows at once and goes back with the error text if saving fails; the editor's order is saved by SAVE ROUTINE.
3. R1–R5 match §2.2.5, including reduced motion.
4. Dragging a grip never starts the sheet's swipe-down; scrolling outside the grip is unchanged.
5. Every move is announced; focus never drops to the page after ↑ / ↓.
6. The workout overview drags exactly as in 1.7.0.

### 2.3 Swipe pager onto the shared recognizer (review 06 N1) · **REFACTOR, no behaviour change**

#### 2.3.1 Problem
`Pager.tsx:117-263` has its own pointer state machine; `useHorizontalSwipe.ts` (workout screen `ExerciseTrack.tsx:94`, Wrapped `WrappedPlayer.tsx:206`) is a second, smaller copy. They already differ (table below), and a constant change has to be made twice (the comment at `Pager.tsx:23-24`).

| Rule | Pager today | Hook today |
|---|---|---|
| A lost `pointerup` | A new primary touch resets the gesture | A stale state blocks every later swipe |
| Second finger while undecided | Cancels the swipe | Ignored (the swipe can still lock) |
| Running settle when a touch starts | Paused; resumed if the touch is a tap or a scroll | – (not needed) |
| Lock rebase | Track starts exactly under the finger at the lock | `dx` counts from the touch start (consumer's choice) |
| Cancel from outside (resize, tier change, page hidden) | Yes | No |
| Pointer capture at the lock | No | Yes |
| Click after a swipe | Own capture listener, removed after one click | `onClickCapture` window |

#### 2.3.2 Change
1. **New framework-free core** `src/animations/horizontalSwipe.ts`, extracted from the pager (its rules win):

   ```ts
   export interface SwipeCoreOptions {
     enabled: () => boolean          // read on pointerdown (pager: compact tier and no sheet)
     ignoreSelector?: string
     onPress?: () => void            // touch accepted, axis not decided yet (pager pauses its settle)
     onStart: (lockDx: number) => void // axis locked horizontal; lockDx = dx at the lock
     onMove: (dx: number) => void    // dx from the touch start
     onEnd: (end: SwipeEnd) => void  // { dx, velocity, cancelled } as today
     onAbandon?: () => void          // the touch will not be a swipe (vertical lock), or a non-swipe touch lifted
   }
   export interface SwipeCore {
     pointerDown(e: PointerEvent): void
     pointerMove(e: PointerEvent): void
     pointerUp(e: PointerEvent): void
     pointerCancel(e: PointerEvent): void
     cancel(): void                  // the current touch ends as ignored, no onEnd
     readonly dragging: boolean
   }
   export function createHorizontalSwipe(options: SwipeCoreOptions): SwipeCore
   ```
   Contract (exactly the pager's rules today, `Pager.tsx:193-263`):
   - P1 A new primary pointer while not idle resets the gesture first.
   - P2 Another pointer while undecided → the gesture is ignored until lift; while dragging → that pointer is ignored.
   - P3 `pointerType === 'mouse'` never starts. P4 `enabled()` false → no gesture.
   - P5 Start inside `EDGE_ZONE` or on `ignoreSelector` → that touch is ignored until lift (`onAbandon` at lift).
   - P6 After `AXIS_LOCK_PX`, within `AXIS_MAX_ANGLE_DEG` of horizontal → dragging (`onStart(lockDx)`); otherwise ignored and `onAbandon` at once.
   - P7 Velocity tracker: the down point, every move while dragging, and the release point; `pointercancel` → velocity 0.
   - P8 Lift of a touch that never dragged → `onAbandon`.
   - Constants and helpers stay in `gesture.ts`; the core imports them.
2. **`useHorizontalSwipe` becomes a thin React wrapper** around the core with the same options and return value as today (`onStart` gains the optional `lockDx` argument; the two consumers ignore it). It keeps its pointer capture at the lock and its `onClickCapture` window. `ExerciseTrack` and `WrappedPlayer` are not edited.
3. **`Pager.tsx`** creates the core inside its existing `useLayoutEffect` and attaches `pointerdown / move / up / cancel` natively on the viewport (as today). Everything pager-specific stays in the pager:
   - `onPress`: pause the settle tween, record `startP`.
   - `onStart(lockDx)`: kill the tween, `startP = currentP()`, `dataset.dragging`, `snapshotActive()`, `applyOffsets()`; remember `lockDx` so `rawP = startP − (dx − lockDx) / w` (today's rebase).
   - `onMove`, `onEnd`: rubber band, `setProgress`, commit rule, `goToTab`, settle, click suppression: the same code as today, moved into the callbacks.
   - `onAbandon`: `resumeSettle()`.
   - The non-passive `touchmove` listener stays native and reads `core.dragging`.
   - `visibilitychange`, the `ResizeObserver` and `setMode` call `core.cancel()` where they set `phase = 'ignored'` today; visibility then settles to `Math.round(startP)` as today.
   - Remove the twin comment (`Pager.tsx:23-24`); the core's doc comment says all three users share it.

#### 2.3.3 Files
New `src/animations/horizontalSwipe.ts` (+ `horizontalSwipe.test.ts`); changed `src/animations/useHorizontalSwipe.ts`, `src/app/Pager.tsx`, `package.json` (test script).

#### 2.3.4 Behaviour changes (none for the pager; D8 for the other two)
- **Pager:** none. Same thresholds, same rebase, same settle, same click suppression, no pointer capture.
- **Workout screen and Wrapped:** P1 (a lost `pointerup` no longer blocks later swipes) and P2 (a second finger during the undecided phase cancels the swipe). Both are invisible in normal use and only remove stuck or accidental swipes.

#### 2.3.5 Animation
None changed. The settle (`ease.drawer`, `settleDuration` between `base` and `slow`; reduced `fast` / `snappy`), the rubber band and the tap slide are untouched.

#### 2.3.6 Edge cases
Rotation mid-swipe (ignored, track realigned), tier change mid-swipe, page hidden mid-swipe, a sheet opening mid-swipe (`enabled()` is read on the next pointerdown, exactly as `latest.current.locked` today), a swipe starting on a card (click swallowed), inputs and `[data-pager-ignore]` (ignored). All covered by G1–G11 (§6.2).

#### 2.3.7 Risk
Medium: it is the app's main navigation. Mitigated by the unit test of the core (P1–P8), the parity script that runs the same touch gestures on v1.7.0 and the branch and requires identical results (§6.2 G1–G11), and the iPhone check (§7).

#### 2.3.8 Phone check expectation
No markup or style change → **0 differences on every route**, including `today`, `crew`, `me`.

#### 2.3.9 Tests
- Unit `src/animations/horizontalSwipe.test.ts` (added to `npm test`): P1–P8 with fake pointer events (`{ pointerId, isPrimary, pointerType, clientX, clientY, timeStamp, target }`), plus: `lockDx` equals the dx at the lock; `cancel()` during dragging → no `onEnd`, `onAbandon` at lift; `dragging` true only between lock and end.
- Scripted parity G1–G11 (§6.2).

#### 2.3.10 Acceptance
The pager has no pointer state machine of its own; the core is used by the pager, the workout screen and Wrapped; G1–G11 give identical results on v1.7.0 and the branch; unit tests pass; 0 phone check differences.

### 2.4 Remaining oxlint warnings · **FIX or targeted suppression, behaviour-neutral**

`npm run lint` output was not available when this spec was written. **Step 1 of the build runs `npm run lint` and lists every warning in the PR.** The known ones are handled below. Any warning not in this table: stop and report it to the advisor (no ad-hoc fixes).

Suppression format (when a row says so): a normal comment line with the reason, then `// oxlint-disable-next-line <rule-name-from-the-output>` on the line before the flagged expression. One line, one rule; never a file-wide disable.

| # | Where | Warning | Verdict | Change |
|---|---|---|---|---|
| L1 | `src/features/goals/GoalCard.tsx:54` | `Date.now()` during render | **Intended, suppress.** The G3 decision is made while rendering on purpose: the comment at lines 47-48 explains that deciding in an effect painted one gold frame. The result is latched in `locked` (line 65), so a later render with a later time cannot undo it | Reason comment: "The window check must run while rendering (see above); the yes is latched in `locked`, so later renders cannot change it." + suppression. Line 83 is inside an effect (step 1: not flagged); the effect warning in this file is line 91 (L10) |
| L2 | `src/features/workouts/SummaryPage.tsx:212` | `new Date()` during render (the fallback date when the draft has no `workoutDate`) | **Fix.** | Use the mount-time `finishedAt` (line 150): `localDateIn(draft.timeZone ?? deviceTimeZone(), finishedAt)`. Same value unless the summary stays open across midnight, where the finish date is the better answer anyway |
| L2b | `SummaryPage.tsx:150` | `new Date()` in a `useState` lazy initializer (only if flagged) | **Not needed** (step 1: not flagged; oxlint accepts a lazy initializer) | None |
| L3 | `src/features/workouts/FocusScreen.tsx:569-573` (via `currentValues()`, also line 135 `valuesFor` when used while rendering) | Ref read during render (`liveRef.current`) | **Fix.** `liveRef` and the `live` state always hold the same object after every `changeValues` (line 138-140 sets both to `next`; nothing else writes either) | Keep the state value: `const [live, setLive] = useState<Live \| null>(null)`. Split the reader: `valuesFrom(source: Live \| null)`; render paths (`holdLabel`, `nextValues`, `valuesFor`) use `valuesFrom(live)`; event handlers (`changeValues`, `settleValues`, the log and edit handlers at lines 199 / 216) keep `valuesFrom(liveRef.current)`, because two patches in one event must merge before React renders. Update the comments at lines 113-114 |
| L4 | `src/features/crew/CrewPanel.tsx:130, 185-187` | Ref reads / writes during render (`committedIds.current`, `flipState.current`, `rootRef.current`, `Flip.getState` in render) | **Intended, suppress.** This is Flip's "First" step: the old row positions can only be read during render, before React commits the new order (the comment at line 184). It is guarded (`!flipState.current`) so it runs once per change | Move the `orderChanged` computation (line 130) into the guarded `if` at line 185 (it is used nowhere else), so all reads sit in one block. One reason comment, then a block `/* oxlint-disable <rule> */` … `/* oxlint-enable <rule> */` around those lines only. If line 259 (`Date.now()` in `statusLine`) is flagged: suppress with "The stale line only needs to be right when Crew re-renders (refresh, activation); no clock is wanted" |
| L5 | `src/features/exercises/useCatalog.ts:33-35` | `set-state-in-effect` | **False positive** (the state is set after an `await` on the network, which is the "sync with an external system" case the rule allows), but a cheap neutral restructure exists | Preferred: the mount effect fetches and sets state in the promise callback with a `cancelled` flag in the cleanup (`useEffect(() => { let cancelled = false; void load().then((r) => { if (!cancelled) apply(r) }); return () => { cancelled = true } }, [userId])`), where `load` / `apply` are the two halves of today's `refresh`; `reload` keeps calling `refresh`. The only difference: an answer that arrives after unmount or a user switch is dropped instead of being set on a dead component. If the rule still flags it: suppress with the reason above |
| L6 | `src/components/SheetBack.tsx` | `only-export-components` (exports the hook `useSheetOrigin` next to the component) | **Fix.** | Move `useSheetOrigin` into `src/components/sheetOrigin.ts` (next to `openOrigin`, `nestOrigin`) and update the six imports (`ExerciseDetailSheet`, `ExerciseFormSheets`, `WorkoutDetailSheet`, `BodyWeightSheet`, `InvitesSheet`, `MemberSheet`). Identical code |

#### 2.4.1 Warnings found in step 1 that L1–L6 did not cover (amended 2026-12-28)

Step 1 found 46 warnings, 0 errors. Besides L1–L6 (`useCatalog.ts:34` is L5; `CrewPanel.tsx:259` `Date.now()` is the `statusLine` case of the L4 note) these remain. Each flagged line was read before ruling.

**Directive names.** The output writes `plugin(rule)`; the directive writes `plugin/rule`: `react(set-state-in-effect)` → `react/set-state-in-effect`, `react(refs)` → `react/refs`, `react(preserve-manual-memoization)` → `react/preserve-manual-memoization`. The comment goes on the line directly above the flagged line (the reported line is the call, e.g. `void load()`, not the `useEffect` line). After each suppression re-run `npm run lint`: the directive must silence exactly that warning and must not be reported as unused.

| # | Where | Warning | Verdict | Change |
|---|---|---|---|---|
| L7 | Data-fetch effects (8 sites, one pattern): `src/app/SheetHost.tsx:57` (`setFailedId(null)` before `loadSheet`), `src/features/calendar/useCalendarMonth.ts:64`, `src/features/crew/useCrewMember.ts:39`, `src/features/invites/InvitesSheet.tsx:59`, `src/features/progress/useExerciseProgress.ts:53`, `src/features/stats/useStats.ts:46`, `src/features/workouts/useRecentWorkouts.ts:112`, `src/features/workouts/WorkoutDetailSheet.tsx:127` | `set-state-in-effect` | **False positive, suppress.** Each effect starts a request to an external system (Supabase or a lazy chunk) and sets state from its answer, which is what effects are for. The few synchronous sets on the way in are a reset of the error flag before a retry (`SheetHost`, `useCrewMember`) or the no-Supabase / malformed-id early exit; none of them loops. L5's `.then` restructure is **not** applied here: several hooks deliberately keep a late answer (`useCalendarMonth` caches every month, `useCrewMember` writes its session memory, `useRecentWorkouts` shares one in-flight request), so a `cancelled` flag would change behaviour | In each of the 8 places, above the flagged line: `// Loads from the network (or a lazy chunk) and sets state from the answer: the effect syncs with an external system.` then `// oxlint-disable-next-line react/set-state-in-effect`. Same two lines everywhere, no code change |
| L8 | `src/app/SheetHost.tsx:114` (the `neverShown` effect) | `set-state-in-effect` | **Intended, suppress.** It is the "back pressed while the sheet was still loading" cleanup and mirrors `handleExited`: it clears the close intent in the shell context and moves focus back to the trigger. Focus and the context call cannot run during render, and splitting the two `setState` calls into render would reorder them against the focus move | Reason comment: "Cleanup for a sheet that never appeared; it belongs with the focus move and the shell call below, which cannot run during render." + suppression |
| L9 | `src/features/auth/SignupPage.tsx:131` | `set-state-in-effect` (`startCheck` calls `setPhase('checking')`) | **Intended, suppress.** One-shot, `startedRef`-guarded check of the invite code from the URL once the visitor is signed out. In this path `phase` is already `'checking'` (initial state when a code exists; while signed in only `AlreadySignedIn` renders, so nothing can change it), so the synchronous set is a no-op bail-out. A split into a "no-set" variant would add a second entry point to the check for no visible gain | Reason comment: "One-shot code check (guarded by startedRef); phase is already 'checking' here, the rest is set from the network answer." + suppression |
| L10 | `src/features/goals/GoalCard.tsx:91` (`finish()` in the reduced-motion branch of the G3 timing effect) | `set-state-in-effect` | **Intended, suppress.** `finish` writes the celebration flag to `flagStore` and consumes the one-shot save event (`clearWorkoutSaved`): both are side effects that must happen in a commit, never during render (StrictMode, discarded renders). Reduced motion only skips the wait; with motion the same call runs from the timer | Reason comment: "finish() writes the flag store and consumes the save event, so it must run in a commit; reduced motion only skips the wait." + suppression |
| L11 | `src/features/crew/CrewPanel.tsx:221` (CW6 crew moment) | `set-state-in-effect` | **Intended, suppress.** The effect writes `crewMomentStore` (once per week per device) and `playing` must follow that write in the same commit. Deriving `playing` in render would mean writing the store during render | Reason comment: "The play flag follows the once-per-week store write in this effect; the store must not be written during render." + suppression. If the rule then also flags `setPlaying(false)` at line 226, the same two lines above it (one directive per flagged line, no block) |
| L12 | `contextSafe` event handlers (5 sites, one pattern): `src/components/LivingBlob.tsx:143` (`onPointerDown`), `:162` (`cancelPress`), `:182` (`onClick`); `src/features/dev-ui/PlayStage.tsx:57` (`run`); `src/features/crew/CrewPanel.tsx:242` (`dismissIntro`; **not** covered by L4, which is only lines 130 and 185-187) | `refs` | **False positive, suppress.** `contextSafe(fn)` only wraps `fn` so its GSAP tweens are reverted on unmount; it does not call it. The refs inside are read when a pointer event, a click or a timer fires, never during render. Moving the ref reads out would mean passing elements as arguments from every call site for no gain | Above each of the 5 `const x = contextSafe(` lines: `// contextSafe only wraps this handler; the refs are read when the event fires, not during render.` then `// oxlint-disable-next-line react/refs`. No code change |
| L13a | `src/features/progress/RecordsTiles.tsx:44` | `only-export-components` (`buildTiles` exported next to the component) | **Fix.** `buildTiles` is used only inside this file (no import anywhere in `src/` or the tests) | Remove the `export` keyword from `buildTiles`. Identical code otherwise |
| L13b | `src/features/routines/RoutineEditorSheet.tsx:32` | `only-export-components` (`clearUnsavedEdit` exported next to the sheet) | **Intended, suppress.** The natural fix (move `unsaved` and `clearUnsavedEdit` into their own module) also removes the only static import from `RoutinesSheet` into the editor, so the editor's code would stop riding along in the Routines chunk and would load separately on its first open. There is no service worker, so a user who opened Routines online and then lost the connection would get the chunk error instead of the editor. That is a behaviour change, out of scope for this behaviour-neutral step. The rule is about Fast Refresh in dev only | Reason comment: "Exported for RoutinesSheet (deletes forget unsaved edits); moving it out would change how the editor chunk loads. Fast Refresh only." + `// oxlint-disable-next-line react/only-export-components` |
| L14 | `src/features/dev-ui/FocusSection.tsx:86` (`/dev/ui` only) | `purity` (`new Date()` during render) | **Fix.** `today` is only used as the initial value of two `useState` calls (lines 87-88), so it only needs to be read once | `const [today] = useState(() => new Date().toISOString().slice(0, 10))`. Same values on mount; later renders no longer read the clock (they ignored it already) |
| L15 | `src/features/dev-ui/CrewSection.tsx:119` (`/dev/ui` only) | `use-memo` (`useMemo(checks, [])` passes a function reference) | **Fix.** | `useMemo(() => checks(), [])`. `checks` takes no arguments, so the result is identical |
| L16 | `src/features/progress/ExerciseChart.tsx:88` (`all = useMemo(…, [rows, metric, cardioMetric])`) | `preserve-manual-memoization` | **Fix, else suppress.** Likely cause: `metric` comes from `metrics`, an array rebuilt on every render, so the rule cannot prove the manual dependency list. Do **not** remove the memo: `visible` (line 93) depends on `all` and goes to `LineChart` | Try first: `const metrics = useMemo(() => metricsFor(kind, hasExtra, cardioMetric), [kind, hasExtra, cardioMetric])` (pure function of three primitives, so neutral). If line 88 is still flagged, revert that line and suppress: "The project does not run the React Compiler; this manual memo is the one in effect and its dependency list is complete." + `// oxlint-disable-next-line react/preserve-manual-memoization`. Report which way it went |
| L17 | `vite.config.ts:22-24` (7 places) | `no-useless-escape` (`[\/]` in the vendor-group regexes) | **Fix.** Inside a character class `/` needs no escape, so `[\/]` is exactly `[/]` | Replace each `[\/]` with `\/` (an escaped slash outside a class is required in a regex literal, so the rule accepts it). Same regexes, same matches (the bundler passes `/`-separated module ids on Windows too, which the current build already relies on). Proof of neutrality: `npm run bundle-size` lists the same chunk names and sizes as before the change |

- **Risk:** very low (L3 is the only logic touch, and its two values are equal by construction; L14-L16 are equal by construction too; L17 is the same regex). 18 of the new warnings are suppressed with a reason (L7 ×8, L8–L11 ×1 each, L12 ×5, L13b), 19 if L16 falls back; none of these suppressions changes code.
- **Phone check:** 0 differences (no markup or style change in any row). `workout-summary` is the route that uses the L2 fallback (the mock draft has `workoutDate: null`): it must stay identical. `/dev/ui` (L14, L15) must stay identical where captured.
- **Tests:** `npm run lint` → 0 warnings, 0 errors, no unused-directive report; `npm test`; `npm run build`; `npm run bundle-size` unchanged chunk list (L17); the compact check.
- **Acceptance:** `npm run lint` reports nothing; each suppression has a reason comment and names exactly one rule; no block disable except the one L4 allows; the PR lists every row L1–L17 with "fixed" or "suppressed" (and for L16 which way).

---

## 3. Data model & RLS
No change in any item. No migration, no smoke-test change, `database.types.ts` unchanged. The split's optimistic order is client cache only; the server stays the authority (`set_split_order`, owner-only).

## 4. Bundle

| Chunk | Budget |
|---|---|
| `/today` entry (Pager is eager) | **≤ +0.5 kB gzip** (the core replaces the pager's own state machine) |
| Workout chunk (overview, focus screen) | ≤ +0.3 kB (the drag code leaves the overview; the hook comes back as an import) |
| Routines sheet + routine editor chunks | ≤ +2 kB own code each; `Draggable` moves into a shared lazy chunk with the overview (no new bytes in total; it now also loads the first time a routines sheet opens). Report its size in the PR |
| Exercise form chunk (N10) | ≤ +0.2 kB |
| No new dependency. No chunk > 500 kB. Measured with `npm run bundle-size` |

## 5. Build order (one commit per step, Conventional Commits)

Branch `feature/spec19-polish` (exists). Before every commit: `npm run lint`, `npm test`, `npm run build`.

1. `test: behaviour checks for spec 19` – `scripts/compact-check/behaviour.mjs` + `npm run behaviour-check` (§6.2). Run the pager part G1–G11 against **v1.7.0 only** first and keep the result file (the parity reference). Run `npm run lint` and list every warning in the PR.
2. `refactor: lint warnings without behaviour change` – 2.4 (L1–L6) and 2.4.1 (L7–L17).
3. `fix(exercises): archived name clash after a server duplicate` – 2.1.
4. `refactor(gestures): one horizontal swipe core for pager, focus screen and Wrapped` – 2.3, with `horizontalSwipe.test.ts`. Run G1–G11 on both refs: identical.
5. `refactor(workouts): overview drag through a shared reorder hook` – `useDragReorder`, overview switched, behaviour unchanged (D7, D10).
6. `feat(routines): drag to reorder exercises in the routine editor` – grip, live region, F16 on ↑ / ↓, focus rule.
7. `feat(routines): drag to reorder the split` – grip in EDIT, `reorderSplit` (optimistic), F16, glide-back.
8. Full local run (§6), advisor review, then merge `--no-ff` into `staging` for the user's test (§7).

**Release (CLAUDE.md):** on `staging` `npm version 1.8.0 --no-git-tag-version` → `chore(release): v1.8.0`; merge `staging` → `main` with `--no-ff`; annotated tag `v1.8.0` on the merge commit; push the tag. Then `docs:` on staging: NEXT.md release row and queue, this spec's status → Released, review 18 N10 and review 06 N1 marked done, a `decisions.md` line.

## 6. Local test plan (Claude, Playwright)

Run narrow first (one route, `--concurrency 2-3`), stop every server and browser when done, output only in `.compact-check/`.

### 6.1 Phone check
`npm run compact-check -- --ref v1.7.0` (WebKit + Chromium, 4 phone viewports, all routes).
**Expected: 0 differing pixels and identical markup on every route.** Why no route may differ: N10 is an error state no route shows; the grips live in the Routines sheet's EDIT mode and the routine editor, neither of which is captured (`me-routines` shows the empty state with the mock data); the pager and lint changes change no markup or style. Any difference is a regression: stop and report it. Also run `npm run desktop-shots` for `me-routines` and `today` and confirm no visible change.

### 6.2 Behaviour checks (`npm run behaviour-check -- --ref v1.7.0`)
New script `scripts/compact-check/behaviour.mjs`, reusing `lib.mjs` (`buildBaseline`, `buildCandidate`, `serve`) and `fixtures.mjs` (mock backend). Touch gestures use Chromium with `hasTouch` and CDP `Input.dispatchTouchEvent` (Playwright has no touch-move API; WebKit cannot be driven by touch locally, so Safari is covered by the user's iPhone test). Mouse checks run in Chromium and WebKit. Extra mock data (routines, a stateful archived list) is added with `context.route` inside this script only, so `fixtures.mjs` and the phone check stay as they are. Results go to `.compact-check/behaviour/`.

**Pager parity (both refs, 390 × 844, must give identical results):** for each gesture record the final URL, the track's final `x`, `window.scrollY`, whether a sheet opened, and the track `x` at the moment of a mid-drag sample.
- G1 Slow swipe left 60 % from Today → `/crew`. G2 Slow swipe left 15 % → stays `/today`, `x` back to 0. G3 Fast flick left 12 % (> 400 px/s) → `/crew`.
- G4 Swipe right on Today by 120 px and hold → the track moved less than 120 px (rubber band); release → `/today`, `x` 0.
- G5 Vertical drag on Today → page scrolls, URL unchanged. G6 Start at x = 10 (edge zone) → nothing.
- G7 Swipe that starts on the goal card → `/crew`, no sheet opened (click swallowed).
- G8 With `/today/goal` open → a swipe on the sheet does not move the track.
- G9 Second touch point added before the axis lock → no tab change.
- G10 Two swipes left → `/me`; one swipe right → `/crew`.
- G11 Swipe starting in the search `input` of a page that has one, or on `[data-pager-ignore]` → nothing.
Also on the branch: one swipe on the workout screen (`/workout` with the mock draft) moves to the next exercise, as on v1.7.0.

**N10 (both refs; expected to differ, proving the test):** the archived list answers `[]` first; `POST /exercises` answers `409 { code: '23505' }`; afterwards the archived list answers `[{ … name: 'Hip thrust', archived_at: … }]`.
- N10-1 `/me/exercise-new?name=Hip%20thrust` → CREATE → the branch shows "You have an archived exercise with this name." and RESTORE IT; v1.7.0 shows "You already have an exercise with this name."
- N10-2 RESTORE IT (mock `PATCH` answers 204) → the exercise detail sheet opens and the live region says "Restored Hip thrust".

**Reorder (branch only; extra routines fixture: one split of 3 routines, the first with 4 exercises from `EXERCISES`):**
- D1 Routine editor: touch-drag the grip of exercise 1 below exercise 3 → order 2, 3, 1, 4; SAVE ROUTINE enabled; live region "… moved to position 3."; SAVE → intercepted `rpc/save_routines` body lists the new order.
- D2 Drag and release in the start slot → order unchanged; SAVE ROUTINE stays disabled.
- D3 ↑ on exercise 2 → it is first; focus is on its ↓ button; announcement.
- D4 Split: EDIT → drag routine 3 to the top → rows show the new order before the RPC answers; `rpc/set_split_order` body has the new id order; the stateful routines mock then answers that order.
- D5 Same with `set_split_order` answering 500 → rows return to the old order, the error line shows.
- D6 A drag on a grip does not move the sheet panel (`transform` of the sheet panel stays identity) and the sheet stays open.
- D7 Overview regression: `/workout` → open the overview → EDIT → drag exercise 2 above exercise 1 → order swapped, announcement as in v1.7.0.
- D8 Mouse drag in the routine editor in WebKit and Chromium at 1280 × 800 (side sheet) works; the grip has `cursor: grab`.
- D9 At 375 × 667 the routine editor row's second line does not wrap (its height equals one control row).
- D10 Reduced-motion context: during a drag the lifted row's computed `transform` has scale 1; after the drop no row keeps an inline `transform`. Then, with normal motion, take a screenshot burst (about every 16 ms) around a drop in the overview and in the routine editor and confirm that no frame after the settle shows the old order (the one-frame flash §2.2.4 asks about). Do not change motion tokens in the test build for this.

### 6.3 Other
`npm run lint` (0 warnings), `npm test` (including `horizontalSwipe.test.ts`), `npm run build`, `npm run bundle-size` (§4).

## 7. Staging test checklist (user)

**iPhone (https://mova-vm-staging.vercel.app):**
- Routine editor: drag a row by ⋮⋮ up and down; scroll the sheet by dragging next to the grips (no accidental drag); add ~10 exercises and drag one from the bottom to the top (the sheet scrolls along); swipe the sheet down from its header (still closes) and try it from a grip (does not close); SAVE ROUTINE, reopen: the order stayed. ↑ / ↓ still work.
- Split: Routines → EDIT → drag a routine; close and reopen: the order stayed; the NEXT tag and Today's START FROM follow the new order. Airplane mode → drag → the row goes back and the error shows.
- Workout overview: drag an exercise as before (no change).
- Pager: swipe Today ⇄ Crew ⇄ Me as usual: short swipe snaps back, quick flick switches, vertical scroll never switches, Safari's edge swipe still goes back, a swipe over a card does not open it, the rubber band at both ends, rotate the phone mid-swipe.
- Workout screen: swipe between exercises. Wrapped preview (`/wrapped/preview`): swipe between slides.
- Reduce Motion on (Settings → Accessibility → Motion): drag still works, the row only changes colour, the rows jump instead of gliding; ↑ / ↓ jump.
- VoiceOver: ↑ / ↓ announce "… moved to position n."; at the top, focus lands on ↓.
- N10 (optional, needs two devices): open New exercise on the iPhone; on the desktop archive an own exercise; on the iPhone type its name → CREATE → "You have an archived exercise with this name." + RESTORE IT.

**Desktop (browser on a large screen, ≥ 1280 and 768–1279):**
- Routine editor and split in the side sheet: drag with the mouse, `grab` / `grabbing` cursor, grip hover colour; Tab reaches ↑ / ↓, Enter moves, focus stays on the row.
- Pager tiers: the rail / sidebar navigation and keyboard tab switching are unchanged (no swipe on desktop).
- New / Edit exercise sheets: create and rename still work.

All other screens must look and behave like 1.7.0.

## 8. Acceptance criteria (release)

- [ ] 2.1, 2.2, 2.3 and 2.4 meet their own acceptance lines.
- [ ] Phone check against v1.7.0: 0 differing pixels and identical markup on every route.
- [ ] Behaviour checks: G1–G11 identical on v1.7.0 and the branch; N10-1 / N10-2 pass on the branch (and show the old text on v1.7.0); D1–D10 pass.
- [ ] `npm run lint` reports 0 warnings and 0 errors; `npm test` (with `horizontalSwipe.test.ts`) and `npm run build` are clean.
- [ ] Bundle within §4; no new dependency.
- [ ] Every new animation follows §2.2.5 including reduced motion; tokens only; GSAP only through `useGSAP` / its callbacks.
- [ ] No data model, RLS or route change; `LINKS.md` unchanged.
- [ ] The user's iPhone and desktop test on staging passed (§7).
- [ ] Released as 1.8.0 with tag `v1.8.0`; NEXT.md, `decisions.md` and the two review files updated.
