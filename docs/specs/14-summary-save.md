# Spec 14 – Summary: SAVE WORKOUT without scrolling

> Status: **Approved (user, 2026-12-22).** All §0 questions answered with the recommendation: Q1 A (sticky bottom action bar), Q2 A (← KEEP GOING stays top left), Q3 A (title and note stay visible), Q4 A (closed-week notice moves under the date), Q5 A (ships alone as 1.4.1).
> Author: advisor · Branch (after approval): `feature/summary-save` (from `staging`)
> Sources: user feedback 2026-12-22 · `CLAUDE.md` · `PLAN.md` §4, §7, §10 · `docs/NEXT.md` (next step 1) · spec 02 §3.5–§3.6 (fixed bar, Safari toolbar, viewport units) · spec 06 §2.1, §4.6, §10.3, F18, F20 · spec 07 §4.6 (NEW RECORDS, R2) · spec 10 (Focus Flow chunk) · spec 12 §6.3 (cardio tiles) · `src/features/workouts/SummaryPage.tsx`, `src/features/progress/NewRecords.tsx`, `src/components/TextField.tsx`, `buttonClass.ts`, `ArmedButton.tsx`, `src/features/exercises/ExercisePicker.tsx` (sticky footer), `src/styles/tokens.css`, `typography.css`, `index.css`, `src/lib/motion.ts`, `index.html` (viewport meta)
> Scope: **mobile** (compact tier). Desktop and the wide tiers are spec 15 (written in parallel); this spec only has to keep them working.

**User feedback (translated):** "After FINISH at the end of a workout you have to scroll down to tap SAVE WORKOUT. That's unacceptable. Either position the button higher or redesign this page. The optional things could simply be shown below the button."

---

## 0. Open questions for the user

Answer with the number and a letter (e.g. "Q1 A"). Each question has a recommendation.

| # | Question (plain) | Options | Recommendation |
|---|---|---|---|
| Q1 | **How should the SAVE button become reachable?** | **A** – The SAVE button sits in a bar that is always visible at the bottom of the screen, like START WORKOUT in the exercise picker. The page itself stays as it is. · **B** – SAVE moves directly under the big numbers. Records, exercises, title and note come below the button. · **C** – Like B, but when you scroll down, a second SAVE bar slides in at the bottom | **A.** SAVE is always one tap away, the gold records stay above it and are not skipped, and you type your note right above the button. B hides the records under the button (you would often save without seeing them) or, with records above the button, SAVE is off the screen again on a small iPhone. C moves things around while you scroll |
| Q2 | **Where does "← KEEP GOING" go?** | **A** – Stays at the top left, as now · **B** – Moves into the bottom bar, next to SAVE | **A.** It is a "back" action and belongs at the top. Next to SAVE it would squeeze SAVE WORKOUT on a small iPhone |
| Q3 | **Title and note fields:** | **A** – Stay visible as now (above the bar) · **B** – Hidden behind a small "+ ADD TITLE OR NOTE" button | **A.** With the bar, they cost no extra scrolling before saving. Hiding them adds a tap for people who use them |
| Q4 | **Closed week** (you forgot to tap FINISH last week): the text "Week 51 is closed. You can save what you logged or discard it." should move | **A** – To the top, under the date · **B** – Stay where it is (far below the numbers) | **A.** It explains the whole page and the two buttons, so it should be read first |
| Q5 | **Release:** | **A** – Alone and soon as **1.4.1** (a fix) · **B** – Together with the desktop work as **1.5.0** | **A.** It is a fix for a daily annoyance and needs no database change |

---

## 1. Goal

After FINISH, **SAVE WORKOUT is visible and tappable without scrolling** on every supported iPhone, in every state of the page (strength, cardio, mixed, with records, with long exercise lists, closed week, offline). The reward moment (headline, count-up, gold NEW RECORDS) keeps its quality and is not hidden by the fix. No data change.

**Done when:** on an iPhone SE (375 × 667) and an iPhone 12–16 (390 × 844) in Safari with the toolbar expanded, SAVE WORKOUT (or the action of the current state) is fully visible at first paint and at every scroll position, and typing a title or note never leaves a bar floating in the middle of the screen.

---

## 2. Current state (measured from the code)

### 2.1 Elements, in order (`SummaryPage.tsx`)

| # | Element | Height (px, compact) | Required or optional |
|---|---|---|---|
| 1 | Top padding `pt-safe` (`max(inset-top, --page-top 12)`) | 12 | – |
| 2 | Top row with **← KEEP GOING** (`ghost s`, row `h-14`) | 56 | Action (hidden in closed mode and after SAVE, row stays) |
| 3 | Headline "WORKOUT DONE." (`type-display-title` 4rem, trimmed to cap height) + date line (`body-m`, `mt-2`) | ≈ 45 + 30 = 75 | Required |
| 4 | Stat tiles (`display-l` number ≈ 45 + label 16 ≈ 61 per row, `gap-y-6`) | 2 rows: 146 · 3 rows: 231 | Required (key stats) |
| 5 | "Spread over several days: no duration." (`body-s`, `-mt-3`) | ≈ 30 incl. gap | Conditional (times on, no duration) |
| 6 | Body weight hint (`body-s`, `-mt-3`) | ≈ 30 incl. gap | Conditional (bodyweight sets) |
| 7 | **NEW RECORDS** (`display-s` header ≈ 31, rows ≈ 74 each, +22 per extra PR type) | 0 or 105–250 | Conditional (≥ 1 PR) – the reward |
| 8 | Per-exercise rows ("vs last time"), ≈ 67 each | 67 × n (5 exercises: 335) | Optional to read (detail) |
| 9 | Closed-mode notice (`body-m`) | ≈ 44 | Conditional (closed week) |
| 10 | Title `TextField` (label 16 + 8 + field 56 + 8 + hint 18) | 106 | Optional |
| 11 | Note `TextField` (label 16 + 8 + field 56) | 80 | Optional |
| 12 | Action block (`mt-auto pt-2`): SAVE WORKOUT `primary l` (56) or the outcome states | 64 (idle) | **Required** |
| 13 | Bottom padding `pb-safe` (`max(inset-bottom, 16)`) | 16–34 | – |

Gaps between blocks: `gap-6` = 24 px (16 inside the title/note group).

### 2.2 Where SAVE lands today

Visible layout height in Safari, toolbar **expanded** (classic bottom tab bar; estimates, to be confirmed on device; iOS 26's compact layout gives a bit more room, so the expanded classic values are the worst case):

| Device | Viewport | Visible height (toolbar expanded) | Collapsed |
|---|---|---|---|
| iPhone SE 2/3 | 375 × 667 | **≈ 548** | ≈ 615 |
| iPhone 12–16 | 390 × 844 | **≈ 664** | ≈ 745 |

SAVE's bottom edge (cumulative, times off, no records, no hints):

| Workout | Content height | SAVE bottom edge | Scroll needed on SE / 390 |
|---|---|---|---|
| 1 exercise | ≈ 758 | ≈ 742 | ≈ 194 / ≈ 78 |
| 5 exercises | ≈ 1026 | ≈ 1010 | ≈ 462 / ≈ 346 |
| 5 exercises + 2 records | ≈ 1231 | ≈ 1215 | ≈ 667 / ≈ 551 |
| Cardio only, 1 activity | ≈ 758 | ≈ 742 | ≈ 194 / ≈ 78 |

**SAVE is below the fold in every real case**, even with a single exercise. Moving blocks around alone cannot fix it on the SE when there are records (§3, option B).

---

## 3. Options

### Option A – Sticky action bar (recommended)

The action block becomes a bar that sticks to the bottom of the screen while the content scrolls under it. Same pattern as the sticky footer of the exercise picker, routines sheet and routine editor (one primary action, hairline on top). Page order unchanged except the closed-mode notice (Q4).

```
iPhone SE, toolbar expanded (≈ 548 visible)
┌───────────────────────────────┐ 0
│ ← KEEP GOING                  │
│                               │
│ WORKOUT DONE.                 │
│ Tue 22 Dec · Week 52          │
│                               │
│ 4250 KG                       │
│ VOLUME                        │
│ 18          5                 │
│ SETS        EXERCISES         │ ≈ 337  stats end
│                               │
│ NEW RECORDS                   │
│ Bench press  [NEW PR]         │
│ Heaviest 102.5 kg × 3 (was 100)│ ≈ 466
├───────────────────────────────┤ ≈ 464  bar top (hairline)
│ [        SAVE WORKOUT       ] │ 56
│                               │ 16
└───────────────────────────────┘ ≈ 548
   ↓ scrolls under the bar: more records, exercises, title, note
```

- **For:** SAVE always visible, at mount and while scrolling; nothing is reordered, so the reward reads top-down and the gold moment sits above the bar; title and note end right above SAVE when scrolled down (type, then tap). Reuses a known MOVA pattern. Smallest code change (one wrapper, CSS).
- **Against:** the bar takes 84 px (SE) / 102 px (Face ID) of the screen; iOS keyboard needs care (§5.3).

### Option B – SAVE under the key stats, everything optional below (the user's suggestion)

```
iPhone SE (≈ 548 visible)
┌───────────────────────────────┐
│ ← KEEP GOING                  │
│ WORKOUT DONE.                 │
│ Tue 22 Dec · Week 52          │
│ 4250 KG   VOLUME              │
│ 18 SETS   5 EXERCISES         │ ≈ 337
│ [        SAVE WORKOUT       ] │ ≈ 417
│ ─────────── fold ──────────── │ ≈ 548
│ NEW RECORDS …                 │  ← gold moment below the button
│ Bench press … +2.5 KG         │
│ Title (optional) [         ]  │
│ Note (optional)  [         ]  │
└───────────────────────────────┘
```

- **For:** no overlay, no keyboard issue, fully in flow.
- **Against:** NEW RECORDS below SAVE plays its gold entrance mostly off screen, and SAVE invites a tap before the user ever sees it (the reward is lost). Putting records above SAVE instead pushes SAVE to ≈ 522–667 px, below the SE fold again. Title and note: type below, then scroll back up to save. Worst case without records (mixed, 3 tile rows, both hints) reaches ≈ 562 on the SE: still not guaranteed.

### Option C – Hybrid: inline SAVE + a bar that appears on scroll

SAVE sits under the stats (as B); when it scrolls out of view, an IntersectionObserver slides in a sticky bar with a second SAVE.

- **For:** clean first screen; SAVE reachable everywhere.
- **Against:** two SAVE buttons (MOVA rule: one primary action per view, broken during the hand-over), UI that moves on every scroll direction change, and the same keyboard handling as A on top. More code, more to test, no gain over A for the reward.

### Not an option: "compact summary"

Collapsing exercises behind "5 EXERCISES ›" and title/note behind a button still ends at ≈ 593 px on the SE (above the fold only without records), and it hides the "vs last time" deltas, which are part of the reward (spec 06 §4.6.1). Rejected.

**Recommendation: Option A**, with Q2 A, Q3 A, Q4 A. The rest of this spec describes A.

---

## 4. User flow (option A)

1. FINISH → `/workout/summary`. Headline rises, tiles count up (F18), NEW RECORDS builds in gold (R2), exactly as today. **SAVE WORKOUT is visible from the first frame** in the bar at the bottom.
2. Optional: scroll to read the per-exercise deltas; scroll on to the title and note. The bar stays at the bottom; at the end of the page it rests in its natural place below the note.
3. Optional: tap Title or Note → keyboard opens → the bar steps out of the way (it becomes part of the page end, §5.3) → type → tap the keyboard's Done / Return (closes the keyboard, §5.4) or tap outside → the bar is back at the bottom.
4. **SAVE WORKOUT** → `SAVED` → Today (F20, unchanged).
5. Offline / rejected / unstored / closed week / zero sets: the bar shows that state's message and buttons (§5.2), unchanged in wording and logic (spec 06 §10.3).

---

## 5. Layout and behaviour

### 5.1 Page

| Part | Change |
|---|---|
| `<main>` | `min-h-dvh` → **`min-h-svh`** (spec 02 §3.6: in-flow minimum heights use `svh`, so a moving toolbar never relayouts the page). `pb-safe` moves from `<main>` to the bar (the bar carries the bottom safe area). Everything else unchanged |
| Order | Top row · header · **closed-mode notice (Q4 A: directly under the date, `mt-3`; keeps `role="alert"` when `lockSwitch`)** · stats + hints · NEW RECORDS · exercises · title + note · **action bar** (last child, as now) |
| Wide tiers | The page stays the centered `--column-max` column it is today; the bar lives inside it and spans the column. Spec 15 may restyle the wide summary; nothing here may depend on the compact tier |

### 5.2 Action bar (`.action-bar`, new utility in `src/styles/index.css`)

| Rule | Value |
|---|---|
| Position | `position: sticky; bottom: 0; z-index: var(--z-sticky)`; last child of `<main>`, keeps `mt-auto` so a short page pushes it to the bottom |
| Width | Full column: `-mx-(--page-x) px-(--page-x)` plus the horizontal safe areas (as `px-safe`), like the picker footer |
| Background | Opaque **`--bg`** (the page colour, not `--surface-1`: this is a page, not a sheet) + `border-t border-line`. No `backdrop-filter`, no gradient. The grain layer sits above everything, so the bar is grained like the page. Safari 26 samples an opaque bottom element to tint its toolbar: `--bg` gives a seamless tint (spec 02 §3.5) |
| Padding | `pt-3` (12) top, `pb-safe` bottom (`max(inset-bottom, 16)`) |
| Content | Exactly today's action block (`flex flex-col gap-3`), all states unchanged: idle SAVE WORKOUT (`primary l`, full width, `MorphLabel` → SAVED) · closed: + DISCARD WORKOUT (two-tap) · too late: DISCARD WORKOUT only (`secondary l`) · zero sets: DISCARD WORKOUT + KEEP GOING · pending: status line + DONE · unstored: alert + TRY AGAIN + DISCARD · rejected: alert + TRY AGAIN (not for `week_locked`) + DISCARD |
| Height | Idle: 12 + 56 + 16 = **84** (SE) / 12 + 56 + 34 = **102** (Face ID). Outcome states are taller (pending ≈ 140, rejected ≈ 190). That is fine: in those states the page is read-only and the user is done |
| New token | `--action-bar-h: 68px` in `tokens.css` (Layout; = 12 top padding + 56 button; comment "spec 14"). Used for the scroll padding below, not for the bar's own size (the bar sizes from its content) |
| Focus not obscured | While the summary is mounted: `html:has(.action-bar) { scroll-padding-bottom: calc(var(--action-bar-h) + max(env(safe-area-inset-bottom), 16px)) }`, so a field focused by Tab or by iOS's "next field" arrow scrolls fully above the bar (WCAG 2.4.11) |
| Short viewports | `@media (max-height: 499px)` (the existing short-window breakpoint, landscape phones): `position: static`. On a ≈ 330 px tall screen an 84 px bar would cover a quarter of it |

### 5.3 Keyboard on iOS Safari

**Problem:** iOS Safari does not shrink the layout viewport when the keyboard opens (only the visual viewport), and `interactive-widget` is not supported. A sticky or fixed bottom element then sits behind the keyboard, and while the user scrolls with the keyboard open it can surface in the middle of the screen (spec 02 §3.5 lists related WebKit issues: bug 297779, FB20249802).

**Rule (CSS only, no `visualViewport` script):**

```css
@media (pointer: coarse) {
  main:has(input:focus, textarea:focus) .action-bar { position: static; }
}
```

While a text field of the summary has focus on a touch device, the bar is part of the page end (directly below the Note field, where it rests anyway when scrolled down). It cannot float; it is reachable by scrolling. On blur it sticks to the bottom again. With a mouse / trackpad (`pointer: fine`) nothing changes: no software keyboard.

**Why no animation on this switch:** the switch happens while the keyboard slides in or out and covers that part of the screen; an animated bar would be animating behind the keyboard. It is revealed by the keyboard leaving.

### 5.4 Title and note fields

- **Enter / Return / Done in Title or Note closes the keyboard** (`event.currentTarget.blur()` on `Enter`); it never saves (no accidental save). Both fields keep `enterKeyHint="done"`.
- Everything else unchanged (spec 06 §4.6: placeholders, `maxLength`, read-only in closed mode and after SAVE).

---

## 6. Gestures and button alternatives

No gesture is added or changed. The page has only buttons (KEEP GOING, SAVE / DONE / TRY AGAIN, DISCARD); scrolling is native. The bar has no drag, no swipe and no `touch-action` override: a drag that starts on the bar scrolls the page like anywhere else.

---

## 7. Animation details

This spec adds **no new animation.** What exists stays exactly as it is:

| ID | What | Change |
|---|---|---|
| F18 | Headline words rise, tiles enter and count up (`base` / `emphasis`, `snappy`), reduced = final values, opacity only `fast` | None. **New constraint:** at 375 × 667 with the toolbar expanded, all tiles of a 2-row grid (and a 3-row grid with one hint) start and end their count-up fully above the bar |
| R2 | NEW RECORDS: header, rows `y` 8 → 0, gold badge `scale` 0.9 → 1 `bouncy` | None. The header and the first record row are above the bar at 375 × 667 (≈ 466 vs bar top ≈ 464, within the estimate) and fully at 390 × 844 (two rows ≈ 540 vs bar top ≈ 562) |
| F20 | SAVE → SAVED morph (A8, `fast`, blur `--blur-morph`), `savedHold` 0.6 s, Today card enters | None |
| – | Press feedback on bar buttons | Existing `pressable` (`scale(0.97)`, `--dur-press` in, `--dur-fast` out, `--ease-snappy`); reduced: colour only (global safety net) |
| – | Bar on mount | **No entrance.** The primary action must be tappable from the first frame; animating it in would delay the one thing the user came for. It appears with the page |
| – | Bar sticky ⇄ static (keyboard, §5.3), outcome messages appearing in the bar | Instant, no animation (as today for the messages) |

**Reduced motion:** nothing new moves; F18 and R2 keep their reduced variants. Closed mode keeps the reduced variant (spec 06 F18).

**Tokens only:** colours `--bg`, `--line`; spacing via the existing Tailwind scale and `--page-x`; z-index `--z-sticky`; new `--action-bar-h`. No literals in components.

---

## 8. Data model and RLS

- **Data model:** none. No migration, no new table or column, no RPC change.
- **RLS impact:** none. SAVE still goes through the outbox and `save_workout` (spec 06 §10.3), whose ownership and week-lock checks are untouched.
- **Local storage:** none (no new key).

---

## 9. Edge cases

| Case | Behaviour |
|---|---|
| Page shorter than the screen (zero sets, desktop, 1 exercise on a tall phone with collapsed toolbar) | `mt-auto` keeps the bar at the bottom of the `min-h-svh` page; sticky has nothing to do |
| Very long workout (15 exercises, many records) | Content scrolls under the opaque bar; the last element (Note) ends right above the bar at the scroll end |
| Safari toolbar collapses / expands while scrolling | Sticky in the document scroll moves with the visible area, no script (spec 02 §3.5). Report any jump on the device; fallback is none needed beyond spec 02's notes |
| Keyboard open on Title / Note (iPhone) | Bar static at the page end (§5.3); Enter closes the keyboard (§5.4); the bar returns on blur |
| iOS "previous / next field" arrows above the keyboard | Moves between Title and Note; focus stays inside the page, the bar stays static; `scroll-padding-bottom` keeps the field visible |
| iPad with hardware keyboard (coarse pointer) | Bar goes static while typing although no software keyboard shows; harmless, it is at the page end |
| Landscape phone / window < 500 px high | Bar static (§5.2) |
| Offline at SAVE (`pending`) | Bar shows "Saved on this phone. It uploads when you're back online." + DONE; taller bar, content read-only. Unchanged logic |
| Storage refused (`unstored`), server rejected (`rejected`, incl. `week_locked`) | Messages and buttons in the bar, unchanged logic and wording; `role="alert"` / `role="status"` unchanged |
| Closed week (`lockSwitch`) | Headline gets focus (unchanged); the notice now sits under the date (Q4) and is announced; SAVE + DISCARD in the bar |
| Too late to save | Bar holds DISCARD WORKOUT only |
| SAVE tapped during the count-up or before NEW RECORDS appears | Works as today (the button was never blocked). SAVED holds 0.6 s; the records are counted in the cache either way. Not prevented on purpose: never block the primary action for decoration |
| Records refresh adds NEW RECORDS after mount (spec 07 §4.6) | Content above grows; the bar is unaffected |
| Wide tiers (medium / expanded) | Column layout unchanged, bar inside the column, sticky only matters when the page is taller than the window. Spec 15 owns any wide redesign |
| `prefers-contrast: more` | `--line` is stronger, the hairline reads better; nothing else |
| Screen reader / keyboard order | The bar stays the last element in DOM order: headline → stats → records → exercises → title → note → SAVE. Logical (fill in, then save). No landmark change |

---

## 10. Acceptance criteria

1. [ ] At **375 × 667** and **390 × 844** in iOS Safari with the toolbar expanded, the current state's primary action (SAVE WORKOUT, DONE, TRY AGAIN or DISCARD WORKOUT) is **fully visible without scrolling**, for: strength (1 and 10 exercises), cardio only, mixed, with 0 / 1 / 3 records, times on and off.
2. [ ] The action stays fully visible **at every scroll position** (top, middle, end) and while Safari's toolbar collapses and expands.
3. [ ] At 375 × 667, all stat tiles of a 2-row grid are fully above the bar during and after the count-up; at 390 × 844 the NEW RECORDS header and the first record row are fully above the bar.
4. [ ] The bar background is opaque `--bg` with a 1 px `--line` top border; content scrolls under it without showing through; no `backdrop-filter`.
5. [ ] Bottom safe area: on a Face ID iPhone nothing of the button sits under the home indicator (≥ 34 px below the button); on the SE 16 px.
6. [ ] Focusing Title or Note on the iPhone never leaves the bar floating mid-screen or covering the field, also when scrolling with the keyboard open. After the keyboard closes, the bar is back at the bottom.
7. [ ] Enter / Done in Title or Note closes the keyboard and does **not** save.
8. [ ] Tabbing to Title / Note with a keyboard (desktop) scrolls the field fully above the bar.
9. [ ] At a window height below 500 px the bar is not sticky.
10. [ ] Closed mode: the "week is closed" notice is directly under the date; SAVE WORKOUT + DISCARD WORKOUT in the bar; "too late" shows DISCARD WORKOUT only.
11. [ ] Offline save: "Saved on this phone…" + DONE appear in the bar; DONE goes to Today; the workout uploads later (unchanged).
12. [ ] F18, R2, F20 look and time exactly as on 1.4.0 (side-by-side at 0.25× slow-mo); the bar has no entrance animation and SAVE is tappable on the first frame.
13. [ ] Reduced motion: no movement anywhere on the page beyond the existing reduced variants.
14. [ ] Only tokens: no colour, duration or easing literal added; `--action-bar-h` defined once in `tokens.css`.
15. [ ] Medium (≥ 768) and expanded (≥ 1280) tiers: the summary still renders as the centered column, the bar spans the column, nothing overlaps.
16. [ ] No database, RLS or local-storage change; `npm run build`, lint and tests pass.

---

## 11. iPhone checklist (staging)

Test on the iPhone in Safari (not a home-screen bookmark), toolbar expanded at the start.

- [ ] Strength workout with 5+ exercises → FINISH: SAVE WORKOUT is visible at once, without scrolling.
- [ ] Scroll down slowly to the note and back up: SAVE never disappears, Safari's toolbar shrinks and grows, the bar moves with it without jumping.
- [ ] A workout with a new record: the gold NEW RECORDS header and first record are visible above the bar while they animate in.
- [ ] Tap Title, type, tap Done on the keyboard: the keyboard closes, nothing is saved, the bar is back at the bottom.
- [ ] Tap Note, scroll up and down with the keyboard open: no bar floats in the middle of the screen.
- [ ] Turn on airplane mode, tap SAVE: the "Saved on this phone" text and DONE show in the bar; DONE → Today; airplane mode off → it uploads.
- [ ] Cardio-only workout (run with distance): TIME / DISTANCE / PACE visible, SAVE visible.
- [ ] Phone turned sideways: the page scrolls normally, the bar is at the end of the page (not stuck).
- [ ] Settings → Reduce Motion on: the page appears without movement, SAVE visible, nothing else changed.
- [ ] (If possible) iPhone SE or the smallest available phone: same first check.

---

## 12. Build order (coder)

1. `tokens.css`: add `--action-bar-h: 68px` under Layout (comment: "spec 14: summary action bar, 12 padding + 56 button").
2. `index.css`: add the `.action-bar` utility (§5.2), the `pointer: coarse` + `:has(:focus)` static rule (§5.3), the short-viewport rule and the `html:has(.action-bar)` scroll padding. Short "why" comments (iOS keyboard, WCAG 2.4.11).
3. `SummaryPage.tsx`: `min-h-dvh` → `min-h-svh`; move `pb-safe` from `<main>` to the bar; wrap the existing action block in the bar (no logic change); move the closed-mode notice under the date (Q4); add Enter → `blur()` on Title and Note (§5.4).
4. Self-check at 375 × 667 and 390 × 844 in the browser's device mode (with an emulated bottom toolbar if available), then `/dev/ui` slow-mo for F18 / R2 / F20 side by side with 1.4.0.
5. Commit (`fix(summary): keep SAVE WORKOUT visible with a sticky action bar`), merge to `staging`, iPhone checklist §11, advisor review.

Estimated size: about 30–50 changed lines; no new component.

---

## 13. Version

**PATCH 1.4.1** (Q5 A): it fixes a usability problem in an existing screen, adds no feature, no setting and no data change. If the user prefers to ship it together with spec 15 (desktop), it becomes part of that **MINOR 1.5.0** release instead (the release then contains features).

---

## 14. Not in this spec

- Any redesign of the summary for medium / expanded tiers (spec 15).
- New summary content (Blobatar reactions, share image, etc.).
- Changing how SAVE, the outbox or the week lock work.
