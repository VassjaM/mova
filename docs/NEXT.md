# MOVA – Status & next steps

Last updated: 2026-12-22. Read this first when picking the project back up.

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
| 6 – Crew dashboard | Crew tab: totals, members by latest workout (no ranking, own-goal ring), positive tags, "taking a break" group, member sheet (week days, 12-week bars, records), share switch + preview in Profile, reciprocal privacy (private = names only), lifted-only kg via `crew_overview` / `crew_member` RPCs | `specs/08-crew-dashboard.md` | `reviews/08-…` |
| 7 – Wrapped | Data-driven December Wrapped (`wrapped/slides.json`, `themes.json`, `fixtures.json`), story player (tap / swipe / ‹ › / keys, no autoplay), share as 1080×1920 PNG with "MOVA · WRAPPED <year>", Today card only 1 Dec – 31 Jan (server refuses outside, device cache purged), demo below 3 workouts, `/wrapped/preview` all year. Side fix: admin can remove deleted-account / expired / revoked invites | `specs/09-wrapped.md` | `reviews/09-…` |

Supabase: project "MOVA", free plan, region eu-west-1 (Ireland). Migrations 0100–0600 plus `20261222000700_wrapped` and `20261222000800_invites_clear` applied (2026-12-22), "Before User Created" hook on, Confirm email off, URL config set. Admin account bootstrapped and tested on staging (2026-12-17). Staging and production share the same database.

All decisions are logged in `docs/decisions.md`. All URLs are in `LINKS.md`.

## Small open items (from phase 2)

- [ ] **Splash delay tuning:** reload ~10× on the iPhone, read median/max in `/dev/ui` → Motion, then set `SPLASH_DELAY_MS` (src/app/splash.ts) **and** the mirrored 350ms in `index.html` to just above the median.
- [ ] **iPhone observations to keep an eye on** (no known bug, just not explicitly confirmed yet):
  - Safari edge swipe back/forward with a sheet: no double animation (`hasUAVisualTransition`; fallback in spec 03 §2.2).
  - Bottom bar position after the keyboard closes (Note field in the demo sheet); fallback `position: sticky` in spec 02 §3.5.
  - Pull-to-refresh at the top: acceptable or too easy to trigger?
- [ ] Gold accent `#FFC93C` may be fine-tuned later (token only, `/dev/ui` has a gold tuner).
- [x] Placeholder content (demo sheet, `Filler`, fake crew data) removed in phase 6.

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

- [x] After the `main` deploy: backfill (2) of `20261218000500_progress_goals.sql` checked (2026-12-21): profile and latest log entry match for every user, nothing to backfill.
- [ ] Skipped nice-to-haves from review 07: N2 (TODAY in the calendar header), N3, N8–N12 (see `reviews/07-…`).
- [ ] Multiple splits with one active: needs a new table; only if really wanted (spec 07 §0.3 A2).
- [ ] Remaining oxlint warnings (render-time `Date.now()` in GoalCard/SummaryPage, ref reads in FocusScreen).

## Small open items (from phase 6)

- [x] Temporary test account from the phase 6 iPhone checks deleted (user, 2026-12-21). Today ring fix confirmed on production.
- [x] Phase 6 smoke tests C1–C13 (incl. C12b) passed on 2026-12-22 (see phase 7 items).
- [ ] Skipped nice-to-haves from review 08: N1–N10 (see `reviews/08-crew-dashboard-review.md`).
- [ ] Simplified crew animations accepted in review 08 (CW2 no fade-out of leaving rows, CW3 old tag just replaced, CW6/CW6b no crossfade); revisit in phase 8 polish if wanted.
- [ ] Crew list refresh feels a bit slow but acceptable (user, 2026-12-21); Realtime stays an optional bonus.
- [ ] Performance measurements from spec 08 §14 (`explain analyze` of `crew_overview`, first render on the iPhone) once friends log real data.
- Note: a fix after the iPhone test (2026-12-21): a deleted workout stopped counting in Today's ring only after a reload (session upload log); fixed in `fa8ae01`.

## Small open items (from phase 7)

- [x] Migrations 0700 + 0800 applied (user, 2026-12-22). iPhone test on staging passed: Today card, demo and real Wrapped (≥ 3 workouts), share sheet, invites REMOVE / CLEAR.
- Note: fixes after the iPhone test (2026-12-22): chart bars stayed hidden until a tap (missing `data-scale`, `2e29863`); all themes centered instead of left-aligned (`ab3ef93`, spec 09 §4.4 amended).
- Note: exercise filter chips on Me now scroll sideways instead of moving the pager (`8de004c`, released 2026-12-21).
- [x] Smoke tests phase 6 (C1–C13), phase 7 (W1–W8) and invites (IC1–IC8): all 37 PASS on 2026-12-22 with three test members, via the new one-click script `supabase/snippets/smoke_test_all_in_one.sql` (fill in 4 UUIDs + Monday, press Run, choose "Run without RLS"). Not covered that day: W3 with 3 trained sharing members (only 2 had trained, the null case passed). Test accounts deleted and their invites removed (user, 2026-12-22).
- [x] Review 09 nice-to-haves: N5 (validator warns about `{{name}}` in shareable copy) and N7 (gold colour changes use the new `ease.color` = CSS `ease`, as spec 09 W6–W9 say) done 2026-12-22. N2 second half and N6 dropped by the user (not worth it).
- [x] ~~Phase 8 (PWA): the service worker must never cache the two Wrapped RPCs (spec 09).~~ Obsolete: PWA dropped by the user (2026-12-22), there is no service worker.
- [ ] **Future Wrapped designs:** the user wants new looks for later years (animations, colours, slides) with little effort. Standard rules + the "editions" proposal + workflow are in **`docs/wrapped-guide.md`**. Plan it as its own spec well before 1 Dec 2027.
- [ ] Wish from the phase 7 test: nicer animations and small delights in Wrapped (ideas in `docs/wrapped-guide.md` §4.4): **planned with the 2027 edition**, not in phase 8 (user decision 2026-12-22).

## Next step: phase 8 – Polish

Goal (PLAN §14, row 8): reduced motion, a11y, performance, animation polish, version number; done when MOVA feels great on the iPhone. **No PWA** (user decision 2026-12-22). Spec: `docs/specs/10-polish.md` (**approved v3, 2026-12-22**). Scope: code-splitting, a11y + reduced-motion audit with 8 review fixes, splash tuning, Flip on Today (F20/F21), crew animation refinement (CW2/CW3/CW6/CW6b), version line in Profile (MAJOR.MINOR.PATCH from `package.json`). MOVA 1.0.0 is released (tag `v1.0.0`); phase 8 releases as **1.1.0**. Flow: `coder` on `feature/polish` (build order spec 10 §14) → review → `staging` (iPhone checklist §17, splash tuning) → release 1.1.0 to `main` per the `CLAUDE.md` release rule.

**Note for Claude when resuming:** spec 10 is approved; the coder starts with spec 10 §14 step 1 (baseline) on `feature/polish`.

## How to resume with Claude

Say e.g. "lies docs/NEXT.md und mach weiter". Claude then follows the note under "Next step".
