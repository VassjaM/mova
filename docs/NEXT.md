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

### Current position (2026-12-18): phase 4 built and reviewed, waiting for the migration

- [x] Spec 06 approved; `coder` built it on `feature/focus-flow` (pushed); review `docs/reviews/06-focus-flow-review.md`; all findings fixed (M1, S1–S6, N1–N13).
- [ ] **You:** Supabase SQL Editor → `select version();` (must be PostgreSQL ≥ 15) → run `supabase/migrations/20261217000400_focus_flow.sql`. Optionally run the new blocks in `supabase/snippets/rls_smoke_test.sql`.
- [ ] Claude merges `feature/focus-flow` → `staging`; you test on the iPhone (screen fit 375/390 px, hold/swipe/drag feel, week lock, offline save).
- [ ] → `main`.

Deferred from review 06 (accepted): F20/F21 Flip on Today, Pager onto `useHorizontalSwipe` (N1), other small animation simplifications. Main chunk > 500 kB (code-splitting in phase 8).

**Note for Claude when resuming:** ask whether the migration ran without errors, then continue with the next unchecked step.

**Later phases:** 5 Progress & goals · 6 Crew dashboard · 7 Wrapped · 8 Polish/PWA (note from spec 04 §8: show the splash word immediately when launched from the home screen).

## How to resume with Claude

Say e.g. "lies docs/NEXT.md und mach weiter". Claude then shows the block from "Current position".
