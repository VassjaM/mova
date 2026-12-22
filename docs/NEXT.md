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
| 8 – Polish (**v1.1.0**) | No PWA (browser web app). Code-splitting: `/today` cold-load JS −17.5 % gzip (entry ~38 kB), Focus Flow one lazy chunk prefetched after boot (offline save safe), lazy sheets, RELOAD / TRY AGAIN chunk-error state, `/assets` immutable. Flip on Today (F20/F21), refined crew animations (CW2/CW3/CW6/CW6b), 8 a11y / review fixes, version line in Profile (`MOVA x.y.z`, staging adds the commit) | `specs/10-polish.md` | `reviews/10-…` |

Releases: semantic versions with git tags (`v1.0.0` = phases 0–7, `v1.1.0` = phase 8, `v1.2.0` = start page, spec 11). Rule in `CLAUDE.md`.

Supabase: project "MOVA", free plan, region eu-west-1 (Ireland). Migrations 0100–0600 plus `20261222000700_wrapped` and `20261222000800_invites_clear` applied (2026-12-22), "Before User Created" hook on, Confirm email off, URL config set. Admin account bootstrapped and tested on staging (2026-12-17). Staging and production share the same database.

All decisions are logged in `docs/decisions.md`. All URLs are in `LINKS.md`.

## Small open items (from phase 2)

- [x] **Splash delay:** kept at 350 ms (user, 2026-12-22: loading feels good, no numbers taken). Re-tune any time via `/dev/ui` → Motion: `SPLASH_DELAY_MS` (src/app/splash.ts) **and** the mirrored 350ms in `index.html`.
- [x] iPhone observations (edge swipe with a sheet, bottom bar after the keyboard, pull-to-refresh): checked in the phase 8 test, "looks good" (user, 2026-12-22).
- [ ] Gold accent `#FFC93C` may be fine-tuned later (token only, `/dev/ui` has a gold tuner).
- [x] Placeholder content (demo sheet, `Filler`, fake crew data) removed in phase 6.

## Small open items (from phase 3)

- [ ] `.env.example`: add the "NEVER put the service_role / secret key" comment by hand (Claude's permissions block this file; spec 05 §15, acceptance #23).
- [ ] Invite friends from **production** (https://mova-vm.vercel.app → Me → Invites). Staging links only work for you (Vercel login protection).
- [ ] Delete test accounts after testing (Supabase → Authentication → Users). Never delete the admin account.
- [ ] iPhone checks still to watch: offline cold start after >1 h (airplane mode → no logout, recovers when online), reload on sign-up step 2 then BACK, VoiceOver reading of invite codes.
- [ ] Skipped nice-to-haves from review 05: N5 (shared `VisibilityToggle`), N9 (shake on invite-code field). N8 done in phase 8.
- [ ] Forgotten password = SQL reset (spec 05 §16.8) until MOVA has its own domain + SMTP (F2).
- [ ] Split staging/production databases once friends log real training data (F7).

## Small open items (from phase 4)

- [x] Offline save test on the iPhone passed (phase 8 test, 2026-12-22): NOT UPLOADED while offline, uploaded after airplane mode off.
- [x] F20/F21 Flip on Today and code-splitting done in phase 8. Still later: Pager onto `useHorizontalSwipe` (review 06 N1), other small animation simplifications.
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
- [x] Crew animations CW2/CW3/CW6/CW6b refined in phase 8 (v1.1.0). Review 08 N1, N4, N5, N9 done there too.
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

## Small open items (from phase 8)

- [x] iPhone test on staging passed (user, 2026-12-22): loading good, version line, offline save + upload, Today / crew animations, Reduce Motion, short VoiceOver pass, earlier observations. Evidence in `reviews/10-polish-baseline.md` (no timing numbers taken).
- [ ] Skipped nice-to-haves from review 10: N1–N6 (F21b end-jump Flip, CW3 cell width, leaving elements tappable during their fade, …; see `reviews/10-polish-review.md`).
- [ ] Later list from spec 10 §19: Wrapped swipe-down to close, build-time JSON validator (spec 09 §21); review 05 N5, N9 · review 07 N2, N8 (SQL), N10, N11 · review 08 N2, N3, N6, N7, N8 (SQL), N10; Dynamic Type support; optional `apple-touch-icon` for a Home Screen bookmark.

## Next steps

MOVA **1.2.0** is live (phases 0–8 + start page). Two new features are in planning (user request 2026-12-22), in this order:

### 1. Landing page (spec 11) – released as **v1.2.0** (2026-12-22)

iPhone test on staging passed, all 18 steps (user, 2026-12-22). N6: after login, swiping back simply returns to Today, which is fine (user) – closed, no LoginPage change.

Build history:

`docs/specs/11-landing.md` **approved v2**. Built on `feature/landing`, reviewed (`reviews/11-landing-review.md`: M1, M2, S1–S3, N2–N5, N7 fixed in `bd2dbe4`; N1 skipped; N6 = short pass through `/` when swiping back after login, left as is unless the user minds it, the fix would touch LoginPage), merged into `staging` on 2026-12-22. Next: user runs the 18-step iPhone checklist at the end of the review (signed out / private tab on staging) → fixes if needed → release **1.2.0**. Open for the advisor: amend spec 11 §6.5 (`touch-pan-y`, `setArc` instead of DrawSVG).

### 2. Cardio (spec 12) – approved, starts after 1.2.0

`docs/specs/12-cardio.md` **Approved v2 (user, 2026-12-22)**, release **1.3.0**. All 13 questions answered as recommended; Q11 (GPS / live timer) and Q12 (imports) are permanent non-goals. `CLAUDE.md` units rule and `PLAN.md` updated (spec 12 §16.1/§16.2). Still to do before the coder: advisor updates `decisions.md` and the spec 08 note (§16.3). Then `coder` on `feature/cardio` (from `staging` after 1.2.0) → review → staging → release 1.3.0.

Answered questions (for reference, all "passt" from the user):

| # | Thema | Vorschlag |
|---|---|---|
| 1 | Laufband vs. draußen | Eine Aktivität „Running“ mit Schalter OUTDOOR / TREADMILL (merkt sich die letzte Wahl). Gleiches Prinzip bei Gehen, Rad (Indoor) und Schwimmen (Becken / offenes Wasser) |
| 2 | Einheiten-Regel | „kg only“ wird zu „nur metrisch: kg, km oder m, Zeit, Tempo, km/h – keine Meilen oder Pfund“ |
| 3 | Aktivitäten am Anfang | 10 Stück: Running, Walking, Hiking, Cycling, Swimming, Rowing machine, Elliptical, Stair stepper, Jump rope, HIIT – plus eigene anlegen |
| 4 | Wie loggen? | Beides: innerhalb eines normalen Workouts (z. B. Rad zum Aufwärmen) **und** ein schneller Button LOG CARDIO auf Today (ca. 5 Taps) |
| 5 | Pflichtfelder | Nur die Zeit. Distanz optional, Tempo wird ausgerechnet |
| 6 | Was sieht die Crew? | Cardio-Minuten pro Woche und Distanz je Aktivität, nie über Sportarten zusammengezählt. Kein Tempo, kein Laufband/draußen. Ändert eine Crew-Regel, daher erscheint die Karte „Was deine Crew sieht“ noch einmal |
| 7 | Rekorde | Längste Distanz und längste Zeit bekommen den Gold-Moment. Bestes Tempo wird nur angezeigt (Tipp-Fehler würden sonst wie Rekorde wirken) |
| 8 | Sätze | Ein Cardio-Eintrag zählt nicht als Satz; Satz-Zahlen bleiben reine Kraft |
| 9 | Wochenziel | Jedes gespeicherte Workout zählt, auch Spaziergang oder Schwimmen |
| 10 | Übergang | Nach der Datenbank-Änderung zeigt die alte Live-Version die neuen Aktivitäten fälschlich als Gewichtsübungen (Loggen geht dort nicht, nichts wird beschädigt) – zügig testen und releasen |
| 11 | Live-Tracking | Kein GPS, kein Live-Timer in der ersten Version (Safari läuft bei gesperrtem Bildschirm nicht weiter) |
| 12 | Import Apple Health / Strava | Nicht geplant: Apple Health hat keinen Web-Zugang, Strava verbietet das Zeigen der Daten an Freunde |
| 13 | Für welche Tage LOG CARDIO? | Heute und frühere Tage der aktuellen Woche, wie bei jedem Workout |

Also noted in spec 12 §9.5/§9.7: current PR functions and `get_wrapped_stats` would count cardio time as "hold" time, `toKind()` maps unknown kinds to weighted, `duration_sec` is capped at 1 h – the cardio migration fixes these. After approval the main session applies the `CLAUDE.md` units change and `PLAN.md` §16 text from spec 12 §16.

### Later (pick with the user)
- invite friends from production and watch real use (then: split staging/production databases F7, crew performance checks spec 08 §14);
- drag reorder for split / routines;
- the 2027 Wrapped edition (`docs/wrapped-guide.md`), well before 1 Dec 2027;
- link preview image for the landing page (spec 11 Q8);
- the small nice-to-haves (reviews 05–10).

**Note for Claude when resuming:** the landing page is released (1.2.0). Next the advisor does spec 11 §6.5 amendment and spec 12 §16.3 (decisions.md, spec 08 note), and continue with the usual flow (coder on `feature/cardio` → review → staging → release). Every new feature still goes advisor spec → approval → coder → review → staging → release (version bump per `CLAUDE.md`: PATCH for fixes, MINOR for features).

## How to resume with Claude

Say e.g. "lies docs/NEXT.md und mach weiter". Claude then follows the note under "Next step".
