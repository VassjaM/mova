# Decision log

Short architecture/product decisions. Newest at the bottom. Format: date – decision – why.

- 2026-12-16 – Name: **MOVA**.
- 2026-12-16 – Stack: Vite + React + TypeScript (strict) + Tailwind v4 + GSAP + Supabase + Vercel.
- 2026-12-16 – Dark theme: near-black base with grain, one primary color + derived shades, max. one accent.
- 2026-12-16 – Typography: Bebas Neue for display/numbers + a readable text font (Inter as placeholder).
- 2026-12-16 – Navigation: gesture-first (swipe), always with button alternatives, mobile first.
- 2026-12-16 – Log flow: "Focus Flow" (one focus screen per exercise, swipe between exercises).
- 2026-12-16 – Units: kg only; no running/cardio in v1.
- 2026-12-16 – Sign-up: invite-only, invites created only by the admin.
- 2026-12-16 – Supabase client is `null` when env vars are missing, so the empty app can deploy before Supabase is set up.
