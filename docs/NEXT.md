# MOVA – Status & next steps

Last updated: 2026-12-23. Read this first when picking the project back up.

## Working rules (user, 2026-12-22, binding)

- **"Desktop" in MOVA means the web app in a browser on a large screen** (spec 15). It never means the user's Windows desktop.
- **Write nothing outside the project folder** (the `mova` folder on the Desktop): no folders on the Desktop, no worktrees, builds, screenshots or scripts next to the repo or in system temp. Temporary output goes into a git-ignored folder inside the repo and is deleted when done. Every agent brief states this.
- **No long, heavy background runs on the user's PC.** Keep agent runs short, report in between, and stop every server, browser and script when done. The user stopped the spec 15 coder after ~30 min because the PC slowed down and folders appeared on the Desktop.
- **No browser tests on the user's PC.** The phone screenshot comparison runs on GitHub Actions (`.github/workflows/compact-check.yml`; add the feature branch to its `push` trigger). The repo is private and there is no `gh` here: the user reads the result at https://github.com/VassjaM/mova/actions and drops failure ZIPs into a folder in the repo for Claude; delete that folder afterwards, never commit it.
- **Talk to the user in German**; code, commits and docs stay English.

## Where we are

Released to production (https://mova-vm.vercel.app):

| Phase | What | Spec | Review |
|---|---|---|---|
| 0 – Foundation | Vite/React/TS/Tailwind/GSAP, Vercel prod + staging, agents/skills | – | – |
| 1 – Design system | Palette F, Bebas + Plus Jakarta Sans, grain, motion tokens, base components, `/dev/ui` | `specs/01-design-system.md` | `reviews/01-…` |
| 2 – Navigation | Today ⇄ Crew ⇄ Me swipe pager, bottom bar, URL-backed sheets, document scrolling, per-tab scroll memory | `specs/02-navigation.md` | `reviews/02-…`, `reviews/03-…` |
| 2b – Responsive | compact / medium (rail, ≥768px) / expanded (sidebar, ≥1280px), side sheet on wide screens, stepped display titles | `specs/03-responsive-desktop.md` | `reviews/03-…` |
| 2c – Launch splash | MOVA wordmark only when loading takes >350ms | `specs/04-splash.md` | `reviews/04-…` |
| 3 – Auth & invites | Email + password login, sign-up only with an invite, profiles + Blobatar, admin invites sheet, RLS | `specs/05-auth-invites.md` | `reviews/05-…` |
| 4 – Focus Flow | Start sheet + exercise picker, full-screen workout `/workout` (hold/tap to log), overview, summary, outbox (offline-safe), week model Mon–Sun with lock, private body weight | `specs/06-focus-flow.md` | `reviews/06-…` |
| 5 – Progress & goals | Weekly goal ring, PRs in gold, exercise detail with chart, training calendar, stats on Me, body weight log, optional routines/split | `specs/07-progress-goals.md` | `reviews/07-…` |
| 6 – Crew dashboard | Crew tab, member sheet, share switch, reciprocal privacy, `crew_overview` / `crew_member` RPCs | `specs/08-crew-dashboard.md` | `reviews/08-…` |
| 7 – Wrapped | Data-driven December Wrapped, story player, share as PNG, Today card 1 Dec – 31 Jan, `/wrapped/preview` | `specs/09-wrapped.md` | `reviews/09-…` |
| 8 – Polish (**v1.1.0**) | No PWA, code-splitting, Flip on Today, refined crew animations, a11y fixes, version line in Settings | `specs/10-polish.md` | `reviews/10-…` |
| Start page (**v1.2.0**) | `/` for signed-out visitors: poster hero, LOG IN + join with a code, five moments, no Supabase calls | `specs/11-landing.md` | `reviews/11-…` |
| Cardio (**v1.3.0**) | 10 activities + own ones, indoor/outdoor, time required / distance optional, LOG CARDIO sheet, records, crew minutes and distance. Never: GPS, live timer, imports | `specs/12-cardio.md` | `reviews/12-…` |
| Exercise browsing (**v1.4.0**) | Picker with FAVOURITES, MOST USED and muscle-group boxes; private favourites (`exercise_favourites`); Me with 5 latest exercises + Exercises sheet, SETUP block, gear → Settings; LOG CARDIO quick buttons + ALL ACTIVITIES | `specs/13-exercise-browsing.md` | `reviews/13-…` |
| Living Blobatars (**v1.5.0**) | Blob next to TODAY, on Me, Settings, summary, Welcome, Crew rows and the member sheet; short happy/wink moments, sleepy after 7+ days; tap reactions; crew play scenes (glance, wink, wow, giggle) with no data input; eyes follow the mouse; Settings → DISPLAY → Animated blobs | `specs/16-blobatars.md` | `reviews/16-…` |
| Desktop (**v1.6.0**) | Own layouts for large screens: Crew summary column + list, Me two-column stats + SETUP column, 560 px side sheet with 3 box columns, centred workout / summary / auth, Wrapped as a story card with ‹ › and keyboard hint, your blob at the bottom of the sidebar, hover states, eye-follow and crew-play fixes. Phones pixel-identical to 1.5.0 (CI check) | `specs/15-desktop.md` | `reviews/15-…` |

Releases: semantic versions with git tags (`v1.0.0` … `v1.6.0`). Rule in `CLAUDE.md`.

Supabase: project "MOVA", free plan, eu-west-1. All migrations up to `20261222001000_exercise_favourites` applied. **Staging and production share the same database.** Smoke tests: `supabase/snippets/smoke_test_all_in_one.sql` (fill the 4 UUIDs + Monday only in the SQL Editor, never commit them; "Run without RLS"). The user keeps the test accounts for future smoke tests (2026-12-22): do not ask to delete them.

All decisions are logged in `docs/decisions.md`. All URLs are in `LINKS.md`.

## Next steps

MOVA **1.6.0** is live (2026-12-23) = desktop / large screens (spec 15).

### In progress (resume here, state of 2026-12-23)
**1.6.1 = spec 17 review fixes**, branch `feature/review-fixes` (all coded, reviewed, pushed; not yet on staging):
1. [ ] **Phone check is red** on both runs (latest commit "docs: review 17 review fixes"). Spec 17 expects no differences; likely a false alarm from the intended extra screen-reader element on the login page (`<p role="status" class="sr-only">`). The user downloads the `compact-check-failures` artifact into `candidate/` (never commit, delete afterwards); Claude analyses it, fixes the code or the checker, pushes, until green.
2. [ ] User runs in the Supabase SQL Editor: smoke test (`supabase/snippets/smoke_test_all_in_one.sql`, UUIDs only in the editor, `<MONDAY>` = Monday of the current week, "Run without RLS") → migration `supabase/migrations/20261223001100_exercise_progress_bw_once.sql` → smoke test again. All PASS (incl. EP1–EP3). Independent of the phone check.
3. [ ] Merge into `staging` (`--no-ff`), push; send the user the iPhone/desktop checklist (`docs/reviews/17-review-fixes-review.md`, spec 17 §4).
4. [ ] After the user's OK: release **1.6.1** (per `CLAUDE.md`), update this file and `docs/decisions.md`, remove `feature/review-fixes` from `compact-check.yml` and delete the branch if the user wants.

**1.7.0 = spec 18 Me → EXERCISES (bento tiles + manage own exercises)**: spec and mockup **approved by the user** (2026-12-23; Q1–Q4 as recommended, Q5 dropped). `docs/specs/18-me-exercises.md` and `docs/design/18-me-exercises-mock.html` are still **untracked** on this PC: commit them first thing on the new branch.
5. [ ] After 1.6.1: branch `feature/me-exercises` from `staging`, commit spec + mockup, `compact-check.yml` → this branch with `--ref v1.6.1` (Me changes on phones on purpose: expect and check those differences), build per spec 18 §14 with the coder (one step per run), advisor review, migration `20261223001200_manage_own_exercises.sql`, staging test, release 1.7.0. Cardio extras and further Blobatar work were removed from the list by the user (2026-12-23); bring them back only if the user asks.

### Wrapped 2027
- [ ] New look for the 2027 edition (animations, colours, slides, small delights), plus cardio in Wrapped (spec 12 §21.2). Rules and workflow in `docs/wrapped-guide.md`. Plan it as its own spec well before 1 Dec 2027.

### Small improvements from earlier reviews
- [ ] Review fixes (spec 17, 1.6.1): see "In progress" above.
- [ ] Drag reorder for split and routine editor (today ↑ / ↓ buttons only).
- [ ] Wrapped swipe-down to close; build-time JSON validator for Wrapped (spec 09 §21).
- [ ] Dynamic Type support; optional `apple-touch-icon`; link preview image for the start page (spec 11 Q8).
- [ ] Pager onto `useHorizontalSwipe` (review 06 N1); remaining oxlint warnings (`Date.now()` in GoalCard/SummaryPage, ref reads in FocusScreen, CrewPanel).
- [ ] Gold accent `#FFC93C` may be fine-tuned (token only, `/dev/ui` gold tuner).
- [ ] `.env.example`: add the "NEVER put the service_role / secret key" comment by hand (Claude cannot edit this file).

### Known limits
- Forgotten password = SQL reset (`supabase/snippets/reset_password.sql`) until MOVA has its own domain + SMTP.
- Multiple splits with one active would need a new table; only if really wanted.

**Note for Claude when resuming:** pick the next topic with the user from the lists above. Every feature goes advisor spec → user answers → coder → review → phone check on GitHub Actions (add the branch to `compact-check.yml`) → staging (iPhone and desktop test) → release (version bump per `CLAUDE.md`: PATCH for fixes, MINOR for features).

## How to resume with Claude

Say e.g. "lies docs/NEXT.md und mach weiter". Claude then follows the note above.
