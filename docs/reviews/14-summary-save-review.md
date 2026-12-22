# Review – Spec 14 Summary: SAVE without scrolling (`fix/summary-save`)

> Reviewer: advisor · Date: 2026-12-22 · Against: `docs/specs/14-summary-save.md` (Approved), CLAUDE.md, `.claude/skills/emil-design-eng`
> Scope: commit `2f6f4c5`. I read `src/styles/tokens.css`, `src/styles/index.css`, `src/features/workouts/SummaryPage.tsx`, and for context `App.tsx` (route), `app/lazyRoute.tsx`, `progress/NewRecords.tsx`, `components/TextField.tsx`.
> **Not run:** no build, no browser, no device. The layout numbers come from spec §2. AC 1–3, 6 and 8 still need a device check.

**Verdict: approved for `staging`. No must-fix items. One should-fix item: a device check before the release to `main` (S1). The N items are optional polish.**

## What I checked

- **Sticky works.** `/workout/summary` is outside `AppShell`, `RequireAuth` and `lazyRoute`. Those wrappers add no DOM element (the chunk-error `<main>` only replaces the page), so nothing between `<main>` and the document has `overflow` set. The page uses the document scroll (`index.css:28`). `<main>` is a `flex flex-col` column with `min-h-svh`, so the bar's `margin-top: auto` (`index.css:94`) pins it to the bottom of a short page. A sticky element inside a flex column grows with the content, so `bottom: 0` keeps the bar in view on a long page. Sticky keeps the bar's space in the flow, so the sticky/static switch never moves the content.
- **Override order.** `.action-bar` comes from `@utility`, so it sits in `@layer utilities`. The two `position: static` rules (`index.css:111–122`) are unlayered, and unlayered CSS beats layered CSS. Both overrides therefore win. This is correct (see N3).
- **Stacking.** The page has no bottom nav, no sheet and no toast (focus flow, outside the shell). The bar sits at `--z-sticky` (10). The GSAP-transformed tiles and the NEW RECORDS rows and badge get their own layers at z-index 0, so they pass under the bar and never cover it. The grain (100) stays on top, as the spec wants.
- **Reward.** F18, R2 and F20 are unchanged. The bar has no entrance, and SAVE works from the first frame. Reduced motion adds no new movement. Whether the tiles and the first record row sit above the bar at 375 × 667 depends on the estimates in spec §2, so check it on the device (checklist).
- **States.** All branches of the action block moved into the bar unchanged: pending, unstored, rejected (incl. `week_locked`), zero sets, too late, closed + DISCARD, idle → SAVED. The closed notice sits under the date and keeps `role="alert"` only with `lockSwitch` (`SummaryPage.tsx:324–328`). The headline still gets focus with `preventScroll`.
- **Keyboard.** `main:has(input:focus, textarea:focus)` under `pointer: coarse` matches spec §5.3. When the bar's resting place is on screen, sticky and static land in the same spot. So a tap on SAVE with the keyboard open cannot make the button jump between touch and click. Enter blurs and never saves (`SummaryPage.tsx:45–47`, on both fields). `pb-safe` has moved from `<main>` to the bar.
- **Wide tiers.** The per-side margins `calc(-1 * max(inset, --page-x))` exactly mirror `px-safe`, so the bar spans the 480 px column on every tier and in landscape with a notch. **Deviation 1 is accepted.** It is more correct than the spec's `-mx-(--page-x)`, which leaves a gap whenever a side inset is larger than `--page-x`.
- **Global rule.** `html:has(.action-bar)` only applies while the summary is mounted, and no other page uses the class. `scroll-padding` affects focus and `scrollIntoView` scrolling and the page-down step, not `window.scrollTo`, so I found no regression elsewhere.
- **Tokens.** Only `--bg`, `--line`, `--z-sticky`, `--page-x` and the new `--action-bar-h` (defined once, `tokens.css:83`). There is no colour, duration or easing literal. **RLS / data:** none, as the spec says.

## Findings

| ID | Where | Before | After | Why |
|---|---|---|---|---|
| S1 | device | AC 1–3, 6, 8 are not verified | Run the checklist below on staging before the 1.4.1 release. Pay special attention to tapping SAVE while the keyboard is open and to the tiles / first record above the bar on the smallest phone | The design depends on iOS sticky and keyboard behaviour and on height estimates that cannot be proven without a device |
| N1 | `index.css:98` | `padding: 12px … max(env(safe-area-inset-bottom), 16px) …` | `padding-top: --spacing(3)` (or a comment "12 = --action-bar-h − 56") | `--action-bar-h` (68) silently depends on this 12 px. Keep the two linked |
| N2 | `index.css:112` | `main:has(input:focus, textarea:focus)` | Keep it, with the comment "textarea: future multi-line note" | **Deviation 2 is accepted.** The rule costs nothing, and it is ready if Note ever becomes a textarea |
| N3 | `index.css:109–122` | Overrides work only because they are unlayered | Add one comment line: "must stay unlayered to beat @utility action-bar" | If someone moves these rules into `@layer base/components`, sticky wins again with no visible error |
| N4 | `SummaryPage.tsx:46` | `if (e.key === 'Enter')` | `if (e.key === 'Enter' && !e.nativeEvent.isComposing)` | With an IME (CJK, some emoji input), Enter confirms the text. Blurring there would drop the user out of the field |
| N5 | `SummaryPage.tsx:306–307` | Two blank lines before `return` | One | Formatting (Prettier would collapse it) |
| N6 | spec 14 §5.2 | Width row says `-mx-(--page-x)` | Amend it to the per-side safe-area margins | Keeps the spec in line with the accepted deviation |

## iPhone-Checkliste (staging, Safari, Leiste unten ausgeklappt)

- [ ] Training mit 5+ Übungen → FINISH: SAVE WORKOUT ist sofort sichtbar, ohne Scrollen.
- [ ] Langsam bis zur Notiz scrollen und zurück: SAVE bleibt immer unten. Safari-Leiste wird kleiner und größer, der Balken springt nicht.
- [ ] Training mit neuem Rekord: Die Zahlen und die goldene Überschrift NEW RECORDS mit dem ersten Rekord sind über dem Balken zu sehen, während sie erscheinen.
- [ ] Titel antippen, tippen, auf der Tastatur „Fertig“ drücken: Die Tastatur geht zu, nichts wird gespeichert, der Balken ist wieder unten.
- [ ] Notiz antippen, mit offener Tastatur hoch und runter scrollen: Kein Balken schwebt mitten im Bild.
- [ ] Mit offener Tastatur ganz nach unten scrollen und SAVE antippen: Es speichert beim ersten Tippen, der Knopf springt nicht weg.
- [ ] Flugmodus an, SAVE: Text „Saved on this phone…“ und DONE stehen im Balken. DONE → Today. Flugmodus aus → das Training wird hochgeladen.
- [ ] Nur Cardio (Lauf mit Distanz): TIME / DISTANCE / PACE und SAVE sind sichtbar.
- [ ] Handy quer: Die Seite scrollt normal, der Balken steht am Ende der Seite (klebt nicht).
- [ ] Einstellungen → Bewegung reduzieren an: Nichts bewegt sich, SAVE ist sichtbar.
- [ ] Wenn möglich auf dem kleinsten Handy (iPhone SE): erster Punkt noch einmal.
