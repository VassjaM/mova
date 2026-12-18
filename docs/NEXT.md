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

Supabase: project "MOVA", free plan, region eu-west-1 (Ireland). Migrations 0100–0300 applied, "Before User Created" hook on, Confirm email off, URL config set. Admin account bootstrapped and tested on staging (2026-12-17). Staging and production share the same database.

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

## Next step: phase 4 – Focus Flow

Goal (PLAN §14): exercise catalog, log flow, workout list. Done when a workout is logged and saved. Usual flow: `advisor` writes `docs/specs/06-focus-flow.md` → you answer the open questions and approve → `coder` on `feature/focus-flow` → `advisor` review → fixes → `staging` (iPhone) → `main`. New tables come as migrations in `supabase/migrations/` and are run by hand in the SQL Editor.

### Current position (2026-12-18): spec 06 v2 waiting for approval

- [x] `advisor` wrote spec 06 v1; user answered the 18 questions (2026-12-18).
- [x] `advisor` revised it to **Draft v2** (answers in §0, research notes in §19, decisions logged, PLAN §16 updated). No code, migration not run.
- [ ] **You:** answer the 4 new open points P1–P4 (spec §0.1) and approve the spec.
- [ ] Main session applies the PLAN edits listed in spec §15, then `coder` starts on `feature/focus-flow`.

**Note for Claude when resuming:** show the user the block below in German, then wait for their answers.

---

Spec 06 ist überarbeitet (Draft v2), es gibt noch keinen Code. Die wichtigsten Änderungen:
- **Zeiten sind standardmäßig aus.** Es gibt keinen Pausen-Timer, keine Uhr und keine Dauer. Ein Schalter „Zeiten und Pausen-Timer“ im Profil schaltet sie ein.
- **Wochenmodell Mo–So.** Ein offenes Workout lässt sich in derselben Woche fortsetzen. Ab Sonntag 23:59 ist die Woche gesperrt, Löschen geht aber immer. Die Datenbank prüft das auch.
- **Ein Workout hat ein Datum** und einen Titel, der automatisch entsteht und sich ändern lässt.
- **„+ kg“** gibt es bei Klimmzug, Chin-up, Dip und Liegestütz.
- **Muskelgruppen und Übungen** lassen sich leicht erweitern.
- **„Letztes wiederholen“** ist jetzt ein kleiner Chip, dort docken später auch Splits an (Phase 5).
- Cardio ist für später notiert.

**Neue offene Punkte (Vorschlag des advisors):**
| # | Thema | Vorschlag |
|---|---|---|
| P1 | Offenes Workout aus einer abgelaufenen Woche | Bis Ende der Folgewoche „so speichern“ oder „verwerfen“, danach nur noch verwerfen. Fortsetzen geht nicht mehr. |
| P2 | Volumen mit „+ kg“ | Zusatzgewicht × Wiederholungen. Reines Körpergewicht zählt 0. |
| P3 | Versteckter Zeitstempel pro Satz | Wird immer gespeichert, aber nie angezeigt. Die Wochensperre und „letztes Mal“ brauchen ihn. |
| P4 | Today: Workouts nach Woche gruppiert | Ja, mit Anzahl („THIS WEEK · 2 WORKOUTS“) |

Sag „passt“ oder nenn die Punkte, die du anders willst. Danach ist die Spec freigegeben und der coder startet.

---

**Later phases:** 5 Progress & goals · 6 Crew dashboard · 7 Wrapped · 8 Polish/PWA (note from spec 04 §8: show the splash word immediately when launched from the home screen).

## How to resume with Claude

Say e.g. "lies docs/NEXT.md und mach weiter". Claude then shows the block from "Current position".
