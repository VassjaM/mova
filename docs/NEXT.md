# MOVA – Status & next steps

Last updated: 2026-12-17. Read this first when picking the project back up.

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

### Current position (2026-12-17): waiting for answers to spec 06 §0

- [x] `advisor` wrote `docs/specs/06-focus-flow.md` (status "Draft – waiting for answers to §0"). No code, migration not run.
- [ ] **You:** answer the 18 open questions below ("alles passt" or the numbers you want changed).
- [ ] `advisor` updates the spec with the answers → you approve → `coder` starts on `feature/focus-flow`.

**Note for Claude when resuming:** show the user the block below **exactly as written** (German, verbatim), then wait for their answers.

---

Die Spec für Phase 4 ist fertig: `docs/specs/06-focus-flow.md`, Status „Draft“. Bisher wurde nur diese Datei geschrieben, kein Code. Die Migration ist noch nicht in der Datenbank gelaufen.

**Kurz zum Inhalt:**
- **Training im Vollbild:** Das laufende Workout bekommt eigene Seiten unter `/workout`. Dazu kommen zwei Sheets: eins zum Starten (Übungen wählen) und eins zum Anschauen eines gespeicherten Workouts.
- **Neue Tabellen:** Übungen, Workouts und Sätze, dazu 50 Standard-Übungen. Jeder sieht nur seine eigenen Workouts, Sätze und eigenen Übungen.
- **Speichern:** Das Workout wird bei jeder Änderung lokal auf dem Handy gesichert. Beim Speichern geht es in eine Warteschlange und wird hochgeladen, sobald Netz da ist. So geht offline nichts verloren.
- **Neue Rekorde (PRs)** kommen erst in Phase 5. Die Zusammenfassung zeigt vorerst „vs. letztes Mal“, ohne Gold.

**Offene Fragen mit Vorschlag des advisors:**

| # | Thema | Vorschlag |
|---|---|---|
| 1 | Pausen-Timer | 90 s, startet nach jedem Satz, mit Überspringen und ±15 s. Pro Übung auf dem Gerät gemerkt. Kein Ton, keine Benachrichtigung. |
| 2 | Nach dem Speichern | Löschen geht schon in v1, Bearbeiten kommt später. Während des Trainings lässt sich jeder Satz ändern. |
| 3 | Übungskatalog | 50 Standard-Übungen (Liste in §7.3), dazu eigene Übungen. |
| 4 | Muskelgruppen | 11: Brust, Rücken, Schultern, Bizeps, Trizeps, Unterarme, Core, Beine, Gesäß, Waden, Ganzkörper |
| 5 | Letztes Workout wiederholen | Ja, als Karte im Start-Sheet |
| 6 | Logout mit offenem Workout | Beim manuellen Logout erst nachfragen, dann löschen. Läuft die Sitzung von selbst ab, bleibt das Workout erhalten. |
| 7 | Anderes Gerät | Kein Sync, das angefangene Workout bleibt auf dem Gerät |
| 8 | Workout abbrechen | „Verwerfen“ in der Übersicht. Ein vergessenes Workout erscheint auf Today mit „Fortsetzen“. Liegt der letzte Satz mehr als 2 h zurück, gilt er als Endzeit. |
| 9 | Neue Rekorde | Erst Phase 5 |
| 10 | Körpergewicht mit Zusatzgewicht | Körpergewicht zählt nur Wiederholungen. Eigene Übungen „Weighted Pull-up“ und „Weighted Dip“. |
| 11 | Kurzhanteln | Gewicht pro Hantel |
| 12 | Schrittweiten | Gewicht 2,5 kg (eintippen in 0,25-kg-Schritten), Wiederholungen 1, Zeit 5 s |
| 13 | Übungen auf Zeit | Dauer per Stepper eingeben, keine Stoppuhr in v1 |
| 14 | Workout-Titel | Automatisch aus den zwei Muskelgruppen mit den meisten Sätzen, z. B. „Chest & Triceps“ |
| 15 | Fake-Zielring auf Today | Bis Phase 5 entfernen |
| 16 | „Tippen statt Halten“ | Schalter im Profil, auf dem Gerät gespeichert |
| 17 | Bildschirm bleibt an | Ja, wo möglich |
| 18 | Startwerte | So viele Sätze wie letztes Mal, sonst 3. Beim ersten Mal 20 kg × 8, ohne Gewicht 10 Wiederholungen, auf Zeit 0:30. |

Sag einfach „alles passt“, oder nenn die Nummern, die du anders willst. Danach lasse ich den advisor die Spec anpassen, du gibst sie frei, und der coder fängt auf `feature/focus-flow` an.

---

**Later phases:** 5 Progress & goals · 6 Crew dashboard · 7 Wrapped · 8 Polish/PWA (note from spec 04 §8: show the splash word immediately when launched from the home screen).

## How to resume with Claude

Say e.g. "lies docs/NEXT.md und mach weiter". Claude then shows the open questions block from "Current position" verbatim.
