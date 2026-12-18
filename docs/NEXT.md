# MOVA – Status & next steps

Last updated: 2026-12-18. Read this first when picking the project back up.

## Where we are

Released to production (https://mova-vm.vercel.app):

| Phase | What | Spec | Review |
|---|---|---|---|
| 0 – Foundation | Vite/React/TS/Tailwind/GSAP, Vercel prod + staging, agents/skills | – | – |
| 1 – Design system | Palette F, Bebas + Plus Jakarta Sans, grain, motion tokens, base components, `/dev/ui` | `specs/01-design-system.md` | `reviews/01-…` |
| 2 – Navigation | Today ⇄ Crew ⇄ Me swipe pager, bottom bar, URL-backed sheets, document scrolling (Safari toolbar shrinks), per-tab scroll memory | `specs/02-navigation.md` | `reviews/02-…`, `reviews/03-…` |
| 2b – Responsive | compact / medium (rail, ≥768px) / expanded (sidebar, ≥1280px), side sheet on wide screens, stepped display titles | `specs/03-responsive-desktop.md` | `reviews/03-…` |
| 2c – Launch splash | MOVA wordmark only when loading takes >350ms, boot timings in `/dev/ui` → Motion | `specs/04-splash.md` | `reviews/04-…` |
| 3 – Auth & invites | Email + password login, sign-up only with an invite (hook + trigger), profiles + Blobatar, admin invites sheet, RLS | `specs/05-auth-invites.md` | `reviews/05-…` |
| 4 – Focus Flow | Start sheet + exercise picker, full-screen workout `/workout` (hold/tap to log, ± steppers, optional rest timer), overview, summary, outbox (offline-safe), week model Mon–Sun with lock, private body weight, Today by week | `specs/06-focus-flow.md` | `reviews/06-…` |
| 5 – Progress & goals | Weekly goal (carries over, change note) with ring + G3 burst, PRs (live gold chip, NEW RECORDS), exercise list + detail with chart, training calendar, stats dashboard on Me, sparse body weight log with step chart, optional routines/split with templates | `specs/07-progress-goals.md` | `reviews/07-…` |

Supabase: project "MOVA", free plan, region eu-west-1 (Ireland). Migrations 0100–0500 applied, "Before User Created" hook on, Confirm email off, URL config set. Admin account bootstrapped and tested on staging (2026-12-17). Staging and production share the same database.

All decisions are logged in `docs/decisions.md`. All URLs are in `LINKS.md`.

## Small open items (from phase 2)

- [ ] **Splash delay tuning:** reload ~10× on the iPhone, read median/max in `/dev/ui` → Motion, then set `SPLASH_DELAY_MS` (src/app/splash.ts) **and** the mirrored 350ms in `index.html` to just above the median.
- [ ] **iPhone observations to keep an eye on** (no known bug, just not explicitly confirmed yet):
  - Safari edge swipe back/forward with a sheet: no double animation (`hasUAVisualTransition`; fallback in spec 03 §2.2).
  - Bottom bar position after the keyboard closes (Note field in the demo sheet); fallback `position: sticky` in spec 02 §3.5.
  - Pull-to-refresh at the top: acceptable or too easy to trigger?
- [ ] Gold accent `#FFC93C` may be fine-tuned later (token only, `/dev/ui` has a gold tuner).
- [ ] Placeholder content (demo sheet, `Filler`, fake workouts) gets removed when real features land.

## Small open items (from phase 3)

- [ ] `.env.example`: add the "NEVER put the service_role / secret key" comment by hand (Claude's permissions block this file; spec 05 §15, acceptance #23).
- [ ] Invite friends from **production** (https://mova-vm.vercel.app → Me → Invites). Staging links only work for you (Vercel login protection).
- [ ] Delete test accounts after testing (Supabase → Authentication → Users). Never delete the admin account.
- [ ] iPhone checks still to watch: offline cold start after >1 h (airplane mode → no logout, recovers when online), reload on sign-up step 2 then BACK, VoiceOver reading of invite codes.
- [ ] Skipped nice-to-haves from review 05: N5 (shared `VisibilityToggle`), N8 (keep login notice while submitting), N9 (shake on invite-code field).
- [ ] Forgotten password = SQL reset (spec 05 §16.8) until MOVA has its own domain + SMTP (F2).
- [ ] Split staging/production databases once friends log real training data (F7).

## Small open items (from phase 4)

- [ ] Offline save test on the iPhone (airplane mode → SAVE → queued → uploads when online).
- [ ] Deferred from review 06: F20/F21 Flip on Today (cards slide on save/delete), Pager onto `useHorizontalSwipe` (N1), other small animation simplifications. Main chunk > 500 kB (code-splitting in phase 8).
- Note: number drag on steppers removed after the iPhone test (spec 06 §5.3); the `draggable` prop stays in `Stepper`.
- [ ] Cardio (running, stair stepper, cycling) needs its own planning later (PLAN §16).
- [ ] Drag reorder for the split and the routine editor (phase 5 ships ↑ / ↓ buttons only; spec 07 acceptance 15 "(drag)" stays open).


## Small open items (from phase 5)

- [ ] After the `main` deploy: run backfill (2) of `20261218000500_progress_goals.sql` once more in the SQL Editor (picks up body weights the old production client wrote between migration and deploy; harmless if none).
- [ ] Skipped nice-to-haves from review 07: N2 (TODAY in the calendar header), N3, N8–N12 (see `reviews/07-…`).
- [ ] Multiple splits with one active: needs a new table; only if really wanted (spec 07 §0.3 A2).
- [ ] Remaining oxlint warnings (render-time `Date.now()` in GoalCard/SummaryPage, ref reads in FocusScreen).

## Next step: phase 6 – Crew dashboard

Goal (PLAN §14): the Crew tab with friends' activity and comparisons. Constraints already decided: volume including body weight and anything from `profiles_private` / `body_weight_log` / `workouts.body_weight_kg` must never reach other users (spec 07 §8); crew stats count only lifted weight; weekly goals are per week so comparisons stay fair. Open questions in PLAN §16 (ranking, categories, time frame, inactive users). Usual flow: `advisor` writes `docs/specs/08-…` → you answer the open questions and approve → `coder` on a feature branch → review → `staging` → `main`.

**Note for Claude when resuming:** start phase 6: let `advisor` write spec 08 and show the user the open questions in simple German (# | Thema | Vorschlag).

**Later phases:** 7 Wrapped · 8 Polish/PWA (note from spec 04 §8: show the splash word immediately when launched from the home screen).

## How to resume with Claude

Say e.g. "lies docs/NEXT.md und mach weiter". Claude then follows the note under "Next step".
