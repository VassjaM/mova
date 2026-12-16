# MOVA – Status & next steps

Last updated: 2026-12-16 (end of day). Read this first when picking the project back up.

## Where we are

Released to production (https://mova-vm.vercel.app):

| Phase | What | Spec | Review |
|---|---|---|---|
| 0 – Foundation | Vite/React/TS/Tailwind/GSAP, Vercel prod + staging, agents/skills | – | – |
| 1 – Design system | Palette F, Bebas + Plus Jakarta Sans, grain, motion tokens, base components, `/dev/ui` | `specs/01-design-system.md` | `reviews/01-…` |
| 2 – Navigation | Today ⇄ Crew ⇄ Me swipe pager, bottom bar, URL-backed sheets, document scrolling (Safari toolbar shrinks), per-tab scroll memory | `specs/02-navigation.md` | `reviews/02-…`, `reviews/03-…` |
| 2b – Responsive | compact / medium (rail, ≥768px) / expanded (sidebar, ≥1280px), side sheet on wide screens, stepped display titles | `specs/03-responsive-desktop.md` | `reviews/03-…` |
| 2c – Launch splash | MOVA wordmark only when loading takes >350ms, boot timings in `/dev/ui` → Motion | `specs/04-splash.md` | `reviews/04-…` |

All decisions are logged in `docs/decisions.md`. All URLs are in `LINKS.md`.

## Small open items (from phase 2)

- [ ] **Splash delay tuning:** reload ~10× on the iPhone, read median/max in `/dev/ui` → Motion, then set `SPLASH_DELAY_MS` (src/app/splash.ts) **and** the mirrored 350ms in `index.html` to just above the median.
- [ ] **iPhone observations to keep an eye on** (no known bug, just not explicitly confirmed yet):
  - Safari edge swipe back/forward with a sheet: no double animation (`hasUAVisualTransition`; fallback in spec 03 §2.2).
  - Bottom bar position after the keyboard closes (Note field in the demo sheet); fallback `position: sticky` in spec 02 §3.5.
  - Pull-to-refresh at the top: acceptable or too easy to trigger?
- [ ] Gold accent `#FFC93C` may be fine-tuned later (token only, `/dev/ui` has a gold tuner).
- [ ] Placeholder content (demo sheet, `Filler`, fake workouts) gets removed when real features land.

## Next step: phase 3 – Auth & invites

Goal (PLAN §11): a friend can only sign up with my invite. Admin role, invites table, auth hook, sign-up via invite, profile + Blobatar, RLS.

**1. Your part first: set up Supabase** (PLAN §15.3, ~15 min):
1. supabase.com → new project `mova`, region Frankfurt.
2. Project Settings → API Keys: copy the **Project URL** and the **Publishable key**.
3. Vercel → project `mova` → Settings → Environment Variables: add `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` (Production + Preview).
4. Locally: create `.env.local` in the repo root with the same two lines (it is git-ignored; never commit it).
5. Never put the `service_role` / secret key anywhere in the app or repo.

The remaining Supabase steps (SQL migrations, auth hook, redirect URLs, first admin) come out of the phase 3 spec and are done together.

**2. Then the usual flow:**
1. `advisor` writes `docs/specs/05-auth-invites.md` (data model, RLS, auth hook, sign-up/login screens, profile + Blobatar) → you answer the open questions and approve.
2. `coder` implements on `feature/auth` → `advisor` review → fixes.
3. Merge to `staging` → you test on the iPhone → merge to `main`.

**Later phases:** 4 Focus Flow (logging) · 5 Progress & goals · 6 Crew dashboard · 7 Wrapped · 8 Polish/PWA (note from spec 04 §8: show the splash word immediately when launched from the home screen).

## How to resume with Claude

Say e.g. "lies docs/NEXT.md, Supabase ist eingerichtet, starte Phase 3".
