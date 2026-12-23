# Review – Spec 15 Desktop and large screens (`feature/desktop`)

> Reviewer: advisor · Date: 2026-12-23 · Against: `docs/specs/15-desktop.md` (Approved v2), CLAUDE.md, `.claude/skills/emil-design-eng`
> Scope: `staging...feature/desktop` (21 commits, build steps 0–13, CI workflow, Wrapped phone fix, checker fixes).
> **Limit of this review:** this session had no shell tool, so I could not run `git diff`, `npm run lint`, `npm test`, `npm run build` or `npm run bundle-size`. I read the files on the branch directly: `styles/{index,tokens}.css`, `lib/useStickyFit.ts`, `app/SideNav.tsx`, `components/LivingBlob.tsx`, `today/TodayPanel.tsx`, `crew/{CrewPanel,CrewBreakGroup,CrewNamesOnly,CrewTotals,PrivateLine}.tsx`, `me/MePanel.tsx`, `stats/StatsDashboard.tsx`, `progress/ExerciseList.tsx`, `exercises/browse/GroupGrid.tsx`, `blob/{crewPlay,blobGaze,useGazeFollow,remeasure}.ts`, `crewPlay.test.ts` (test names), `wrapped/{WrappedPlayer,WrappedPreviewPage}.tsx`, `auth/AuthPage.tsx`, `workouts/FocusScreen.tsx` (main), `scripts/compact-check/{run,lib,fixtures}.mjs`, `.github/workflows/compact-check.yml`, plus a grep over every `medium:` / `expanded:` / `hover:` / `row-hover` / `data-flip-id` use in `src`. Nothing has been seen rendered on a desktop browser.

**Verdict: not ready for staging yet, but close. There is one real bug (M1: the Wrapped keyboard hint can never appear) and one gate I could not run myself (M2: lint, tests, build and bundle numbers). With both done, it can go to `staging`. S1–S5 should be fixed before the 1.6.0 release. The phone side looks safe: every new rule I read is behind a wide gate, and the checker changes do not hide pixel regressions. They do hide some markup changes (S3, S4).**

## What I checked

- **R0, compact unchanged (§12.1).**
  - **Check 2 passes.** Every new CSS block is gated: Crew, stats and group boxes use container queries, and containment exists only from `medium:` (`CrewPanel.tsx:270`, `StatsDashboard.tsx:160`, `GroupGrid.tsx:18`). The Me grid sits in the expanded `@media`, the Wrapped card in the `story-stage` `@media`, `row-hover` behind the hover gate, the sidebar footer inside the medium/expanded blocks, and the action bar under `@variant medium`. The one exception is G4 (N3), and it changes nothing on phones.
  - **Check 3 passes.** No JSX moved. The Crew and Me wrappers are plain `contents` divs around the existing children, in the same order.
  - **Check 4 passes.** `useStickyFit` returns early on compact (`useStickyFit.ts:21`). Today passes `hero` below expanded. `pauseUnderSheet` defaults to `false`.
  - **Check 7 passes.** There are no new `data-flip-id`s: the grep shows only the 1.5.0 owners (Today cards and headers, Crew rows/alone/break/private/totals, invites, routines).
  - **Wrapper refs.** The wrappers carry a measuring ref (`useStickyFit`), which is against the letter of R0.2. It is fine in practice, because the hook does nothing on compact. Accepted.
  - **Two new compact DOM nodes not listed in R0.7.** `WrappedPlayer.tsx:317–320` (card edge) and `:438` (hint) are both `hidden` and `aria-hidden`, so they never render. Accept them and add them to R0.7 (see S4).
- **The `hover` variant fix (`index.css:7–15`) is a real 1.5.0 bug fix.** The one-line form had dropped every `hover:` utility. From now on, buttons, cards, group boxes, Me SETUP rows and calendar cells all get their hover fill on a mouse for the first time. Phones are unaffected (`hover: none`). The §15.1 hover line covers it, but the user should know that this is new everywhere, not only on the rows listed in §3.2.
- **Crew play (§5.4.2) passes on reading.** Neighbours come from the nearest blob of the same list left/right/up/down among all registered blobs, with partners filtered to running ones. That gives the N4 blocking and the N7 "never diagonal" rule. The random draws are one for the blob, plus one more only with ≥ 2 partners, with partners sorted by DOM order, so a 50/50 split matches 1.5.0 (R0.6). The "Also in the crew" blobs sit in a non-wrapping flex (max 6), so the line never wraps into a grid on a phone. Tests (a)–(c) exist (`crewPlay.test.ts:288–358`). The privacy guard is unchanged: positions only, no crew types imported.
- **Gaze G2 and G3 pass.** There is one shared passive `pointermove` while ≥ 1 driver is armed, a leading run plus one trailing run per 400 ms (`remeasure.ts`, unit-tested), and the listener is removed with the last driver. On a size change, React runs all cleanups (release, then drop) before the new effects, so the xl svg gets a fresh driver with the xl travel. All of this lives in the lazy chunk.
- **Sticky fit passes.** The attribute is written directly, there is one ResizeObserver plus `resize`, and the attribute is removed on cleanup. On a `contents` wrapper `offsetHeight` is 0, so the attribute is set without effect, because the sticky rule only exists where the wrapper is a box. When the wrapper becomes a box, the observer fires.
- **Sidebar footer (§5.1, A4) passes.** It is a real `<button>` as the last child of the nav. It has the label "Settings. Signed in as …", a blob `s` with no label, no `panel`, `own` false, `pauseUnderSheet`, no data hook, and truncating text with `min-width: 0`.
- **Specs 14 and 16 untouched.** The `.action-bar` only gets `margin-top: 0` on medium. No spec 16 rule is relaxed.
- **Data / RLS:** no change, as the spec says.
- **Motion:** no new movement. Hover is colour only at `--dur-fast` `ease`. Sticky, tier and Wrapped layout switches are instant. Reduced motion is covered by the global safety net.
- **Checker (`scripts/compact-check`).**
  - The retry needs one **exactly identical** pair out of three captures. A deterministic regression can never pass, so the 0-pixel rule holds. Only a timing-dependent regression could slip through, which is acceptable.
  - Unwrapping attribute-less `display: contents` divs is right: they draw nothing, and the pixel check still catches any selector side effect.
  - **Not fine:** dropping all `data-*` attributes (S3), and checking only `main, nav` (S4).
  - The mock backend instead of the smoke-test account is a good deviation: no secrets in CI.

## Values the coders asked about (computed, not seen)

| Value | Result | Advice |
|---|---|---|
| Crew `--card-min: 19rem` | Two columns once the main column is ≥ 2 × 304 + 16 = 624 px, i.e. a window of **~1328 px** (overlay scrollbar, Mac) / **~1343 px** (classic scrollbar). At the switch the rows are 304 px wide, about 30 px narrower than a row on a 375 px iPhone (335). At 1440: 352 px rows | Keep it **if** names and tags don't truncate at 1344–1400 in §15.1. If they do, use `21rem`: rows ≥ 336, two columns from ~1410, still two at 1440 |
| Me M1 `36rem` | Expanded: exactly 576 px at 1280 on a Mac, so two columns of 280; one column at 1280 with a classic scrollbar, two from ~1295. **Medium 768: container 601 px, so two cards of ~292 px** (narrower than any phone card) | Check MUSCLE GROUPS and CONSISTENCY at 768 and 800. If they are cramped, use `38rem` (768 keeps one column, two from ~800) |
| Side-sheet group grid `29rem` | Exact: 480 sheet → 440 inner → 2 columns, the span stays; 560 → 520 inner → 3 columns (3 × 144 + 2 × 16 = 464), the span is removed. CARDIO always spans | Correct as is |
| Wrapped grid `Wc + 7rem` | The middle tracks add up to exactly `Wc`, so the card edge is right. **But the side buttons sit flush against the card** (S1) | See S1 |
| Wrapped hint `bottom-2` | The space under the bottom row is ≥ `--page-top` (32 / 48 px), so an 8 px offset fits. **The hint never shows, though** (M1) | Fix M1; optional N5 |
| Wrapped card at 760 px height | 1280 × 760: `Ha` = 600 → card **375 × 600** (ratio 0.625, not 9:16). Medium 1024 × 768: 375 × 640. True 9:16 only from a viewport of ~827 px (expanded) / ~795 px (medium). A MacBook with a 900 px screen gives a ~790 px browser viewport, so 375 × ~630 | Content fits: the stage is still taller than an iPhone SE's. Accept it, and fix the spec wording (S2) |

## Findings

| ID | Where | Before | After | Why |
|---|---|---|---|---|
| M1 | `WrappedPlayer.tsx:438` | `hidden … story-stage:hover:block story-stage:hover:fixed …`. The `hover` variant is `@media (hover:hover) and (pointer:fine) { &:hover }`, so the hint only shows **while the hint itself is hovered**. A `display: none` element can never be hovered | Add `@custom-variant fine-pointer (@media (hover: hover) and (pointer: fine));` to `index.css` (with a "why" comment). Then use `hidden … story-stage:fixed story-stage:inset-x-0 story-stage:bottom-2 story-stage:text-center story-stage:fine-pointer:block` | W-7 / AC 23: the hint is never visible. The phone check cannot catch it (it is hidden there by design) |
| M2 | process (§13, AC 29) | Lint, tests, build and bundle sizes are not on record in this review (no shell in this session) | Run `npm run lint`, `npm test`, `npm run build` and `npm run bundle-size`, and paste the before/after table (entry CSS ≤ +2 kB, entry JS ≤ +1 kB, crew play / gaze / Wrapped chunks ≤ +0.5 kB) into the PR or this file | §13 says "the coder reports before/after sizes". It is the gate before `staging` |
| S1 | `WrappedPlayer.tsx:315, 415, 425`; `index.css:834` | Side tracks are `3.5rem` and the 48 px buttons are `justify-self-end` / `-start`, so there is a **0 px gap** to the card. The focus ring (offset 3 px) lands on the card edge, and the stage (`relative`) paints over part of it | Tracks `4rem` (`grid-cols-[4rem_1fr_auto_auto_1fr_4rem]`, `max-w-[calc(var(--column-max)+8rem)]`, `width: calc(var(--story-wc) + 8rem)`) and `medium:justify-self-center` on both buttons, which gives 8 px clear space | §7 asks for ≥ 3 px clear space around the side buttons. A round button glued to the card reads as part of it. The spec mock shows them apart |
| S2 | spec 15 §5.8 W-1, AC 23 | "9:16 card, 375–480 wide" | Add: "Between 760 px and ~830 px of window height the card stays 375 px wide and is as tall as fits (ratio ≥ 0.56); it is exactly 9:16 from there up." (main session edits the spec) | The code follows W-1's formula. The AC promises more than the formula gives, and most laptop browsers land in this band |
| S3 | `scripts/compact-check/lib.mjs:204–205` | All `data-*` attributes are left out of the DOM check | Keep `data-*` and leave out only an allowlist: the R0.7 hooks (`data-stat-area`, `data-span-full`, `data-sticky-fits`, `data-panel`) and attributes that change at runtime (`data-active`, `data-dragging`, `data-mode`). `data-nav-footer` is already skipped as a subtree | As it stands, a new `data-flip-id`, `data-swipe-ignore`, `data-reveal` or `data-owns-keys` on a phone element would pass. Those change behaviour, and that is exactly what the DOM check is for (§12.2) |
| S4 | `lib.mjs:194` | Roots are `main, nav` only. Sheets (`<dialog>`) and the Wrapped player (a `<section>` outside any `<main>`) get no structure check | Roots `main, nav, dialog[open], [aria-roledescription="story"]`. Expect the two hidden `aria-hidden` nodes in `WrappedPlayer.tsx` (317, 438) to show up: list them in spec R0.7 as allowed and skip them by a `data-wide-only` marker | 11 of the 20 routes are sheets or Wrapped, so the markup check now covers half the matrix |
| S5 | `docs/specs/13-exercise-browsing.md:398` (§18) | "2 columns in every sheet (… 3 columns never fit …)". It is false from this branch on | Main session: add the spec 15 S2 note ("2 columns at 480, 3 at 560; no lonely-box span at 3 columns, spec 15 S2"). Do the other §18 notes (specs 03, 09, 16, PLAN §1, NEXT) at the release as planned | The spec calls S2 an amendment of spec 13, and a coder reading spec 13 alone would "fix" the 3 columns back |
| N1 | `index.css:288` | Comment "36rem = two 17rem cards + gap" (that is 35rem) | "36rem = two --card-min cards (280px) + the 16px gap" | The keep-in-sync comment must be right, or the next person syncs to the wrong number |
| N2 | `MePanel.tsx:66–98`, `CrewPanel.tsx:305–320` | The aside fragments are not re-indented | Re-indent (whitespace only) | Readability. The phone check is unaffected |
| N3 | `index.css:806` | `.blob-still .mo-root.mo-root:hover { transform: none }` sits outside the hover gate | Wrap it in `@media (hover: hover) and (pointer: fine)` | R0.1 to the letter. On iOS a tap triggers `:hover`. Today the rule is a no-op there, but it shouldn't depend on that |
| N4 | `LandingPage.tsx:14`, `AuthPage.tsx:86, 98` | `hover:text-text-hi` with no transition, so the colour snaps | Add `medium:transition-colors` (Tailwind's default here is 160 ms `ease`, `tokens.css:154`) | D4: text-link hover is `fast` `ease`. Gating it on `medium:` keeps compact class strings unchanged |
| N5 | `WrappedPlayer.tsx:438` | Hint fixed to the window bottom | Optional: place it in the grid (a fifth row, or `absolute top-full` on a `story-stage:relative` grid) | On tall windows the card is capped at 853 px, and the hint ends up 70+ px below the bottom row (1920 × 1080). The mock shows it right under it |
| N6 | `lib/useStickyFit.ts:5` | `BOTTOM_GAP = 32` px literal | Read `--section-gap` with the same `getComputedStyle` call as `--page-top` | AC 28 (no px literals outside tokens). Same value today |
| N7 | `.github/workflows/compact-check.yml` | Runs only on pushes to `feature/desktop`, default token permissions | Add `permissions: { contents: read }`, and trigger on `pull_request` to `staging` (and `feature/**`) so the phone check outlives this branch | Least privilege. Every later spec will need this check |

## Acceptance criteria (§14), from reading

| AC | Status |
|---|---|
| 1 (R0) | Pixel and DOM check green on CI (given). §12.1 passes on reading, with the two hidden Wrapped nodes noted. The iPhone smoke test is still open |
| 3, 11, 12, 15, 16, 17 | Code matches. Widths need the §15.1 desktop pass (see the values table) |
| 4 | Done on every row listed in §3.2, plus Switch, WeekDetail and BodyWeight. Hover only through the gate |
| 5 | DOM = visual order (Crew aside first, Me aside last) |
| 6, 7 | Code matches (A4) |
| 8, 9, 19 | Code matches. Measuring the header height is still open |
| 10, 13, 14 | No Flip or scene code changed apart from the pair choice. Unit tests (a)–(c) exist; I could not run them (M2) |
| 18, 20 | G2/G3 code matches. The Performance panel check is still open |
| 21, 22 | Code matches (`FocusScreen.tsx:591`, `index.css:115`). Confirm on desktop that Tailwind emits the `my-[max(0px,calc(…))]` arbitrary value |
| 23 | **Fails: the hint never shows (M1)**. The 9:16 wording needs the S2 fix. The ✕ sits at the frame corner (and left of the preview panel thanks to `contain: layout`) |
| 24, 25, 26 | Code matches. Preview: the frame gets `right: --aside-w`; keys stay on unless focus is in `[data-owns-keys]`; Esc closes the panel first (capture phase plus `preventDefault`) |
| 27 | `justify-center-safe` plus `thumb-spacer`. Older Safari without `safe` falls back to top-aligned, which is still never cut off |
| 28 | Mostly fine: the 760 query and the rem thresholds carry sync comments. N6 is a small leftover |
| 29 | Not measured (M2) |
| 30 | One "why" comment per wide rule: yes |

## Zusätzlich beim Desktop-Test (§15.1) prüfen

- [ ] Crew bei 1344, 1400 und 1440 px Fensterbreite: Namen und Tags in den Zeilen werden nicht abgeschnitten (sonst `21rem`, siehe Tabelle).
- [ ] Me bei 768 und 800 px: Die zwei Stats-Spalten wirken nicht gequetscht (sonst `38rem`).
- [ ] Wrapped bei 1280 × 760, auf dem MacBook (normales Fenster) und bei 1920 × 1080: Die Karte wirkt stimmig, nichts wird abgeschnitten, ‹ › haben Abstand zur Karte (nach S1), und der Hinweis „← → TO MOVE · ESC TO CLOSE“ erscheint mit der Maus (nach M1).
- [ ] Buttons und Karten überall: Mit der Maus hellen sie sich jetzt beim Darüberfahren auf (neu seit dem Hover-Fix). Nichts flackert und nichts bewegt sich.
