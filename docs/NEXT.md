# MOVA – Status & next steps

Last updated: 2026-12-29. Read this first when picking the project back up.

## Working rules (user, 2026-12-22, binding)

- **"Desktop" in MOVA means the web app in a browser on a large screen** (spec 15). It never means the user's Windows desktop.
- **Write nothing outside the project folder** (the `mova` folder on the Desktop): no folders on the Desktop, no worktrees, builds, screenshots or scripts next to the repo or in system temp. Temporary output goes into a git-ignored folder inside the repo and is deleted when done. Every agent brief states this.
- **Claude tests itself, locally** (user, 2026-12-28; replaces the GitHub Actions rule): phone check and browser tests run on the PC with Playwright (`npm run compact-check -- --ref <tag>`), so the user only looks at staging. Test browsers live in the git-ignored `.playwright-browsers/` in the repo (`npm run test:browsers`). Run narrow first (one route, `--concurrency 2-3`), stop every server and browser when done. **Anything else to install, or anything outside the project folder: ask the user explicitly first, saying what and why.**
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
| Review fixes (**v1.6.1**) | Late login notice announced and faded in, sign-up shake on every wrong code, gold record point and PR tag fixes, bodyweight volume from the body weight of the date (`exercise_progress` reads it once), "@username" in Crew without a display name, tag change without a jump. Tests now run locally by Claude (Playwright) | `specs/17-review-fixes.md` | `reviews/17-…` |
| Me exercises (**v1.7.0**) | Me → EXERCISES as LATEST card + FAVOURITES / YOURS / ALL EXERCISES tiles and + NEW (no chips, no long list); YOURS view in the Exercises sheet (own + archived); New / Edit exercise sheets with radio tiles; type change and delete only while never logged (server-enforced); RESTORE IT on archived name clashes | `specs/18-me-exercises.md` | `reviews/18-…` |
| Polish (**v1.8.0**) | Drag to reorder (grip ⋮⋮) in the routine editor and the split, ↑ / ↓ stay; one swipe recognizer for pager, workout screen and Wrapped; RESTORE IT also after a server duplicate on an archived name not loaded yet; 0 lint warnings; local behaviour checks (`npm run behaviour-check`) | `specs/19-polish.md` | `reviews/19-…` |
| Showcase (**v1.9.0**) | Public page `/showcase` without login, made-up data only: hero with living blobs, log a set, goal, crew with Giggle, progress, training dashboard, app gallery, under the hood, how it was built; links from the start page and Settings; link preview + `robots.txt`; new README with images and GIFs (`npm run showcase-shots`); publish-readiness audit | `specs/20-showcase.md` | `reviews/20-…` |
| Crew totals fix (**v1.9.1**) | CREW THIS WEEK sits in two columns at every width, so a five- or six-digit kg total stays inside its tile on phones, with and without cardio; the phone check also covers `/showcase` | `specs/08-crew-dashboard.md` §4.1.2 | – |
| Favicon (**v1.9.2**) | The M of the wordmark on the app background (`favicon.svg` + `favicon.ico`) replaces the Vite default | – | – |

Releases: semantic versions with git tags (`v1.0.0` … `v1.9.2`). Rule in `CLAUDE.md`.

Supabase: project "MOVA", free plan, eu-west-1. All migrations up to `20261223001200_manage_own_exercises` applied. **Staging and production share the same database.** Smoke tests: `supabase/snippets/smoke_test_all_in_one.sql` (fill the 4 UUIDs + Monday only in the SQL Editor, never commit them; "Run without RLS"). The user keeps the test accounts for future smoke tests (2026-12-22): do not ask to delete them.

All decisions are logged in `docs/decisions.md`. All URLs are in `LINKS.md`.

## Next steps

MOVA **1.9.2** is live (2026-12-29) = MOVA favicon, after the Crew totals fix (1.9.1) and the public showcase (1.9.0, spec 20).

### Next (resume here, state of 2026-12-29)
**1.9.2 = favicon** released 2026-12-29 after the user's OK. No migration.

**In progress: spec 21 – Wrapped 2027** (`specs/21-wrapped-2027.md`, approved 2026-12-29, look C "Colour chapters", branch `feature/wrapped-2027`, merged into `staging`, not released). Paused by the user on 2026-12-29. The new look stays hidden until 1 Dec 2027; the 2026 Wrapped does not change.

Done:
- [x] Step 1 SQL written: `supabase/migrations/20261229001300_wrapped_cardio.sql` and both smoke tests. `npm run sql-check` (local throwaway Postgres): 81 of 81 PASS, window open and closed.
- [x] Steps 2 to 4: editions by reviewed year, cardio slides, chapter colours and shapes. On staging: `/wrapped/preview?year=2027` (sample data). 138 tests pass; phone check of the 2026 preview against v1.9.2: 0 differing pixels.

Waiting for the user:
- [ ] **Supabase, before 1 Feb 2027, 12:00 UTC** (not confirmed as run yet, ask first). SQL Editor: 1. paste and run the migration, expect "Success. No rows returned". 2. Paste `supabase/snippets/smoke_test_all_in_one.sql`, fill in the 4 UUIDs and `<MONDAY>` (Monday of the current week) only in the editor, choose "Run without RLS", expect 81 rows, all PASS. B needs a workout this week and no Running or Plank history; C is private with one workout. Effect on the live 2026 Wrapped: crew kg is 0 with fewer than 3 lifters.
- [ ] **iPhone look at the colours** on the staging link: MIXED, RUNNER, REGULAR, also in the dark; black edge at the notch or Safari's bar next to the colours? (`theme-color` is still black, spec §14); right colour when tapping fast and going back. Also look at: best month in `cardio-months` is only slightly brighter; in landscape the track lanes look like stripes.
- [ ] **Question 1:** fix the 2026 Wrapped on desktop as **1.9.3**? Live bug since the story card: progress bar and "MOVA · 2026" sit below the card. Phones are fine. 2027 is already fixed (`story-stage:row-start-1` / `-2` in `WrappedPlayer.tsx`, only with a chapter). Recommendation: yes. `staging` already holds the unreleased spec 21, so decide then: release both together, or a fix branch from `main`.
- [ ] **Question 2:** accept `/today` JS +0.42 kB gzip instead of the budget +0.3 kB (spec §10; `cardio/format` became its own chunk)? Recommendation: yes.

Then, after the OK for the colours:
- [ ] Step 5: transitions E1 to E8 and the four delights (year roll, own blob greets, gold burst, crew giggle).
- [ ] Step 6: share images in chapter colours (still black for 2027).
- [ ] Step 7: docs (LINKS `?year=`, wrapped-guide, PLAN §4.2, notes in specs 01, 09, 16), advisor review, staging test, release as MINOR (1.10.0).

**Queue (user, 2026-12-28), in this order:**
1. [x] **Spec 19 – polish** (released as 1.8.0): review 18 N10 (server 23505 on an archived name not loaded yet → archived text + RESTORE IT), drag reorder in the split and routine editor (↑ / ↓ buttons stay as the button alternative), pager onto `useHorizontalSwipe` (review 06 N1), remaining oxlint warnings. Release 1.8.0 (MINOR, drag is a feature).
2. [x] **Spec 20 – public showcase + README** (released as 1.9.0). Open, only the user can do it: checklist spec 20 §10.3.3 C5–C8 (look through GitHub issues / PRs / Actions, then repo public, About text, social preview, LinkedIn Post Inspector). LinkedIn link later: set `linkedin` in `src/features/showcase/author.ts` and add it to the README.

Dropped by the user (2026-12-28), bring back only if asked: review 18 N9, N11, N14, N17; Wrapped swipe-down + JSON validator; Dynamic Type / apple-touch-icon / link preview image; gold accent tuning; the `.env.example` comment.

### Ideas for another time
- [ ] Colour themes for the app, chosen in Settings (user, 2026-12-29). Not now. Needs its own spec: today gold is the only hue outside Wrapped (PLAN §4.2).

### Wrapped 2027
- [ ] Spec 21, look C "Colour chapters", cardio, four delights: approved by the user 2026-12-29, in progress (see above). After the release: check it in November 2027 and on 1 Dec 2027 (spec 21 §12).

### Small improvements from earlier reviews
- Moved into spec 19 or dropped, see the queue above.
- [x] Crew totals: a five-digit kg total (for example 28 340) ran into the cardio time at 390 px, and without the cardio tile out of the card on narrow phones; the totals are now two columns at every width (released as 1.9.1, 2026-12-29).
- [x] Favicon: the M of the wordmark on the app background (`public/favicon.svg` + `favicon.ico`) replaces the Vite default (released as 1.9.2, 2026-12-29).

### Known limits
- Forgotten password = SQL reset (`supabase/snippets/reset_password.sql`) until MOVA has its own domain + SMTP.
- Multiple splits with one active would need a new table; only if really wanted.

**Note for Claude when resuming:** pick the next topic with the user from the lists above. Every feature goes advisor spec → user answers → coder → review → local phone check by Claude (`npm run compact-check -- --ref <last tag>`) → staging (iPhone and desktop test) → release (version bump per `CLAUDE.md`: PATCH for fixes, MINOR for features).

## How to resume with Claude

Say e.g. "lies docs/NEXT.md und mach weiter". Claude then follows the note above.
