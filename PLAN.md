# MOVA – Project Plan

> A "Not Boring"-style workout tracker for me and my friends.
> Stack: Vite + React + TypeScript + Tailwind + GSAP + Supabase + Vercel
> Status: Planning (Dec 2026). **No code is written before the spec for a feature has been approved.**

---

## 1. Vision

MOVA is a workout tracker that feels like an app from Not Boring Software:
logging a workout should be *fun*, not a chore. Every interaction has a satisfying
animation, but information stays quick to take in.

- **Me:** log workouts, see progress per exercise, set weekly goals.
- **Friends:** invite-only. Each person has their own account and stats.
  A shared Crew dashboard shows everyone's stats (with Blobatar avatars).
- **December:** an animated, personal "Wrapped" that builds itself from data +
  maintained JSON config and looks different every time.

### Design principles
1. **Mobile first.** Main device: iPhone (iOS 26+). Desktop gets its own layouts (spec 03, spec 15); the phone stays the reference and does not change for desktop work.
2. **Animation is the product, not decoration.** Every animation has a purpose
   (feedback, orientation, reward).
3. **Information stays fast.** No animation longer than necessary; content is readable at once.
4. **Gestures first, buttons always.** Every gesture has a visible button alternative.
5. **Respect `prefers-reduced-motion`.** Every animation has a reduced fallback.
6. **Think first, then code.** Every feature gets a spec before implementation.

---

## 2. Scope

### v1 (MVP)
- Invite-only sign-up (only the admin creates invites), sign-in with email + password
- Profile with display name + Blobatar avatar (generated from the username)
- Log a workout via the Focus Flow (see §7)
- Exercise catalog (global defaults + custom exercises per user)
- Progress per exercise (chart + personal records)
- Weekly goal with progress ring
- Crew dashboard (rules are planned in detail with the advisor first, see §8)
- Admin area: create/revoke invites

### Later
- Wrapped (1 Dec – 31 Jan, data-driven, see §11 and spec 09)
- Streaks, badges/achievements
- Live updates on the dashboard (Supabase Realtime) as a bonus
- ~~PWA (install to home screen)~~ dropped (user decision 2026-12-22): MOVA stays a browser web app
- Cardio (running, walking, cycling, swimming, gym machines; manual entry of time and optional distance): **spec 12** (approved 2026-12-22, release 1.3.0)

### Not planned
- Social feed, comments, chat
- Native app
- Payment features
- GPS tracking, maps or a live timer / stopwatch for cardio (spec 12 Q11, user 2026-12-22: not in general)
- Imports from Apple Health, Strava, Garmin or Health Connect (spec 12 Q12)

> ⚠️ Detailed specs for animations, workflow and features will follow.
> Placeholders are marked with `TODO(spec)`.

---

## 3. Tech stack

| Area | Choice | Note |
|---|---|---|
| Build | Vite + React + TypeScript | strict TS |
| Styling | Tailwind CSS | design tokens as CSS variables |
| Animation | `gsap` + `@gsap/react` (`useGSAP`) | all plugins free: Observer, Flip, Draggable, InertiaPlugin, SplitText, MorphSVG, DrawSVG |
| Gestures | GSAP Observer + Draggable | swipe navigation, swipe between exercises |
| Routing | React Router | SPA |
| Backend | Supabase (Postgres, Auth, RLS, Auth Hook, optional Realtime) | Free plan |
| Hosting | Vercel (Hobby) | `main` → production (mova-vm.vercel.app), `staging` → test (mova-vm-staging.vercel.app) |
| Avatars | `blobatar` | deterministic from the username |
| Fonts | self-hosted via `@fontsource` | no Google Fonts CDN |
| Charts | custom SVG + GSAP | full animation control |

---

## 4. Brand & visual design

### 4.1 Mood
Dark, bold, athletic, calm. Big type, lots of black, chalk-white type and actions.
One real color – a medal gold – reserved for achievements (palette F, see `docs/specs/01-design-system.md`).
Reference images go into `docs/design/references/` and are the basis for the design spec.

### 4.2 Color system
| Token | Purpose |
|---|---|
| `--bg` | Warm near-black `#0F0E0C` **with grain texture**. Makes up most of the UI. |
| `--surface-1..3` | Slightly lighter warm greys for cards/sheets (elevation through lightness, not shadows) |
| `--primary` | **Chalk** (warm near-white). The action color: carried by fill, size and position, not by hue |
| `--primary-10..90` | Derived from primary (warm grey scale) for states, charts, rings |
| `--accent` | **The only real hue** (medal gold), used sparingly and only for achievements (PRs, goal reached, celebrations, Wrapped highlights) |
| `--text-hi / --text-mid / --text-low` | Text in three emphasis levels |
| `--danger` | Only for destructive actions |

Rules:
- Black is the rule, chalk is the voice, gold is the reward.
- Hierarchy comes from fill, size and position; there is never more than one primary (chalk-filled) action per view.
- Charts use only chalk shades (warm greys) + gold for the record.
- Contrast at least WCAG AA for text.

### 4.3 Grain texture
- Subtle noise overlay over the whole background (SVG `feTurbulence` or a small
  tiled noise PNG, fixed, low opacity, `pointer-events: none`).
- Must not hurt performance (no animated filter on large areas).
- Decided: opacity 0.08, static, over everything (details in `docs/specs/01-design-system.md`).

### 4.4 Typography
| Role | Font | Use |
|---|---|---|
| Display | **Bebas Neue** (uppercase only) | Headlines, big numbers, stats, Wrapped |
| Text | **Plus Jakarta Sans** (variable, self-hosted) | Body, labels, inputs |

- Big type scale (e.g. display up to 96–140px on mobile for key numbers).
- Bebas Neue never for running text or small labels (readability).
- Tabular numbers (`font-variant-numeric: tabular-nums`) for all stats.
- Type scale: see `docs/specs/01-design-system.md`.

---

## 5. Working with Claude Code

### 5.1 Roles
| Agent | Model | Job |
|---|---|---|
| `advisor` | Opus | Plans, writes specs, decides architecture, reviews code. **Writes no app code.** |
| `coder` | Sonnet | Implements exactly the approved spec. Small, reviewable steps. |

### 5.2 Workflow for every feature
1. **Spec:** `advisor` writes `docs/specs/<nr>-<feature>.md` (goal, UI flow,
   gestures + button alternatives, animations, data model, RLS, edge cases,
   acceptance criteria).
2. **Approval:** I read the spec and approve it or request changes.
3. **Build:** `coder` implements the spec on a feature branch.
4. **Review:** `advisor` checks code against spec + conventions (+ `review-animations`).
5. **Staging:** the feature branch is merged into `staging` → Vercel deploys it to
   https://mova-vm-staging.vercel.app (protected by Vercel login) → I test on the iPhone.
6. **Release:** after my OK, `staging` is merged into `main` → Vercel deploys production
   (https://mova-vm.vercel.app).

### 5.3 Files in the repo

**`.claude/agents/advisor.md`**
```markdown
---
name: advisor
description: Plans features, writes specs in docs/specs, makes architecture decisions and reviews code against specs. Use before any new feature and after implementation.
model: opus
tools: Read, Glob, Grep, WebSearch, WebFetch, Write, Edit
skills:
  - emil-design-eng
---
You are the technical advisor and design lead for MOVA.
- Never write application code. Only write/edit files in docs/.
- Before proposing anything, read PLAN.md, docs/design/ and the relevant docs/specs.
- Every spec must contain: goal, user flow, gestures + button alternatives,
  animation details (trigger, properties, duration, easing, reduced-motion
  fallback), data model changes, RLS impact, edge cases, acceptance criteria.
- In reviews: check against the spec, readability, comments, accessibility,
  security (RLS!) and the animation quality bar.
- Ask the user when something is unclear instead of guessing.
```

**`.claude/agents/coder.md`**
```markdown
---
name: coder
description: Implements an approved spec from docs/specs exactly. Use only after the user approved the spec.
model: sonnet
skills:
  - emil-design-eng
---
You implement approved specs for MOVA. Rules:
- Only implement what the spec says. If something is missing, stop and ask.
- All code, names and comments in English.
- Readable code, short comments explaining the "why".
- Small commits with clear messages (Conventional Commits).
- Never add Co-Authored-By trailers or "Generated with" lines.
- Use useGSAP for all GSAP code (automatic cleanup) and respect prefers-reduced-motion.
- Use only design tokens (colors, motion, type) – no magic values.
- Never put secrets in code. Never use the Supabase service_role key in the frontend.
```

**`.claude/settings.json`** (no Claude attribution in commits/PRs)
```json
{
  "$schema": "https://json.schemastore.org/claude-code-settings.json",
  "attribution": {
    "commit": "",
    "pr": ""
  },
  "permissions": {
    "deny": ["Read(./.env)", "Read(./.env.*)"]
  }
}
```

**`CLAUDE.md`**
```markdown
# MOVA – project rules
- Read PLAN.md first. No new code without an approved spec in docs/specs.
- Use the agents: advisor (opus) for planning/review, coder (sonnet) for implementation.
- All code, identifiers and comments in English. Readable code + short comments.
- Commits: author is the local git identity (v.misenko@web.de). No Co-Authored-By trailers.
- Conventional Commits (feat:, fix:, chore:, docs:, refactor:, style:).
- Mobile first. Gestures always have a button alternative.
- Every animation respects prefers-reduced-motion.
- Colors, typography and motion only from design tokens (src/styles/tokens.css, src/lib/motion.ts).
- Units: metric only. Weight in kg; distance in km (running, walking, hiking, cycling) or m (swimming, rowing); time as h:mm:ss; pace in min/km, min/100 m, min/500 m; speed in km/h. No miles, yards or pounds.
```

### 5.4 Design skill
**Main skill: `emil-design-eng` (Emil Kowalski)**: animation and design-engineering
judgment (easing, duration, when something should animate at all), plus
`review-animations` for reviews.
```bash
npx skills add emilkowalski/skills --skill emil-design-eng --agent claude-code
npx skills add emilkowalski/skills --skill review-animations --agent claude-code
```
Optional as a layout/typography baseline: `/plugin install frontend-design@claude-plugins-official`
> Third-party skills are external code: read SKILL.md once before using it.

---

## 6. Navigation (gesture-first)

### 6.1 Structure
Three main areas side by side, switched by **horizontal swipe** (GSAP Observer)
**and** a minimal bottom bar with buttons:

```
[ Today ]  ⇄  [ Crew ]  ⇄  [ Me ]
```

- **Today:** weekly goal ring, "Start workout" CTA, latest workouts
- **Crew:** dashboard of all friends
- **Me:** profile, exercises/progress, goals, settings (+ admin area for me)

Sub-screens (exercise detail, workout detail) open as **sheets / shared-element
transitions** (Flip) and close by **swipe down** or a close button.

### 6.2 Rules
- Swipes have rubber-band resistance and snap with inertia (no hard jumps).
- **No gestures at the screen edge** (iOS Safari uses edge-swipe for back/forward).
- Vertical scrolling always takes priority; horizontal swipes only trigger with a
  clearly dominant horizontal direction.
- Every gesture has a visible button alternative + keyboard support on desktop.
- Browser back button works (routes stay real URLs).
- Bottom bar design, swipe thresholds and transition animations: decided in `docs/specs/02-navigation.md`.

---

## 7. Log flow – "Focus Flow"

**Decision:** neither a pure step-by-step wizard nor one long form, but a
**hybrid**: one big focus screen per exercise, swipe between exercises.

### 7.1 Flow
1. **Start:** tap "Start workout" → choose exercises (search + recently used
   at the top) or repeat the last workout.
2. **Focus screen (one exercise at a time):**
   - Exercise name huge (Bebas Neue)
   - Current set "2 / 4" + **values from last time** as a reference
   - Weight (kg) and reps **pre-filled** with the last values, changeable via
     big steppers / vertical drag on the number
   - **Hold-to-log button** in the thumb zone → set logged (signature animation)
   - Rest timer is optional (off by default, see spec 06 §4.4.5)
3. **Swipe left/right** = next/previous exercise (or buttons).
4. **Overview:** swipe up (or button) shows all exercises of the workout as a list
   → reorder by drag, add/remove exercises.
5. **Finish:** "Finish workout" → summary (volume, sets; duration only with the times setting; PRs in phase 5) with a
   reward animation → saved.

### 7.2 Rules
- Logging a set takes **max. 2 interactions** if the values stay the same.
- Big touch targets (min. 48px), usable one-handed with sweaty fingers.
- An in-progress workout is kept locally (localStorage) so a reload doesn't lose it,
  and is written to Supabase on finish.
- See [spec 06](docs/specs/06-focus-flow.md) for animations, rest timer, edit/delete and the week lock.

---

## 8. Crew dashboard – specified in `docs/specs/08-crew-dashboard.md` (released 2026-12-21)

The dashboard is **not specified yet**. The advisor writes `docs/specs/xx-crew-dashboard.md`
and answers at least these questions with me:

- **Fairness:** how do we compare people who train a lot vs. a little? (absolute
  numbers vs. goal fulfillment in % vs. consistency/streaks)
- **Categories:** which categories exist (e.g. workouts/week, volume, consistency,
  PRs)? What happens if someone does nothing in a category – hide it, show 0, neutral state?
- **Time frame:** this week / this month / all time? When is the reset?
- **Motivation vs. pressure:** no shaming, no "last place" display?
  Positive framing (e.g. "on fire", "back at it").
- **Privacy:** what does everyone see, what stays private (`show_on_dashboard`)?
- **Inactive users:** what happens after X weeks without training?
- **Empty state:** what does the dashboard show with 1–2 users / no data?
- **Animations:** how do rankings/changes animate (Flip on reordering)?

Technically fixed already: the dashboard reads **only aggregates** via a Postgres
function, never other people's raw workouts.

---

## 9. Data model (Supabase / Postgres) – draft

> The final schema for `profiles` and `invites` is in [spec 05](docs/specs/05-auth-invites.md) §5: `invites.created_by` is nullable, new `revoked_at`, "used" is decided by `used_at`. The draft below is kept for the later tables. The final schema for `muscle_groups`, `exercises`, `workouts`, `workout_sets` and `profiles_private` is in [spec 06](docs/specs/06-focus-flow.md) §7; for `weekly_goals`, `routines` and `body_weight_log` in [spec 07](docs/specs/07-progress-goals.md) §7.

```sql
-- Public profile per user (created via trigger on sign-up)
profiles (
  id uuid primary key references auth.users,
  username text unique not null,        -- also the Blobatar seed
  display_name text,
  role text not null default 'member' check (role in ('member','admin')),
  show_on_dashboard boolean default true,
  created_at timestamptz default now()
)

-- Invite codes – only the admin can create them
invites (
  code text primary key,                -- random, e.g. 8 characters
  created_by uuid not null references profiles,
  created_at timestamptz default now(),
  expires_at timestamptz,
  used_by uuid null references profiles,
  used_at timestamptz null,
  note text                             -- e.g. "for Max"
)

-- Exercise catalog: user_id null = global default exercise
exercises (
  id uuid primary key,
  user_id uuid null references profiles,
  name text not null,
  kind text check (kind in ('weighted','bodyweight','timed','cardio')),   -- cardio: spec 12 (cardio_metric, indoor_option; workout_sets.distance_m, indoor)
  muscle_group text
)

workouts (
  id uuid primary key,
  user_id uuid not null references profiles,
  started_at timestamptz not null,
  finished_at timestamptz,
  note text
)

workout_sets (
  id uuid primary key,
  workout_id uuid not null references workouts on delete cascade,
  exercise_id uuid not null references exercises,
  position int,                         -- order within the workout
  set_number int,
  reps int,
  weight_kg numeric,                    -- unit is always kg
  duration_sec int                      -- only for 'timed' exercises (e.g. plank)
)

weekly_goals (
  user_id uuid primary key references profiles,
  target_workouts int not null default 3
)
```

### 9.1 Security (RLS)
- `workouts`, `workout_sets`, `weekly_goals`: **read and write only your own rows**.
- `profiles`: everyone logged in can read; you can only edit your own;
  **`role` cannot be changed by users** (only via SQL/dashboard).
- `invites`: only `role = 'admin'` can create, read and revoke.
- Dashboard: Postgres functions `crew_overview()` / `crew_member()` (`security definer`, spec 08) return
  **only aggregates** for profiles with `show_on_dashboard = true`.
- Stats/Wrapped via SQL functions (`exercise_progress`, `exercise_records` + dashboard functions, spec 07 §7.6, `get_wrapped_stats(year)`).
- All SQL lives as files in `supabase/migrations/`.

### 9.2 Invite-only sign-up
1. I (admin) create an invite in the admin area → code/link like
   `https://mova-vm.vercel.app/signup?invite=AB12CD34`.
2. The friend opens the link, the code is pre-filled; they enter email + password.
3. The code is sent along as user metadata during `signUp`.
4. A **Supabase "Before User Created" auth hook (Postgres function, not HTTP)**
   checks: does the code exist, is it unused and not expired? If not → sign-up is rejected.
5. After the user is created, a trigger creates the profile and marks the invite as used.
6. My account gets `role = 'admin'` once, manually via SQL.

> Fallback if the hook causes problems: turn off public sign-ups in Supabase and
> send invites via an Edge Function with `auth.admin.inviteUserByEmail()`.
> Hook payload (metadata field) verified in the docs: see spec 05 §7. Final flow: spec 05.

---

## 10. Animation concept

### 10.1 Motion tokens (`src/lib/motion.ts`)
All durations/easings defined centrally (`fast`, `base`, `slow`, `emphasis` +
named eases like `snappy`, `soft`, `bouncy`).
`TODO(spec)`: final values after the design phase.

### 10.2 Signature interactions (draft)
| Moment | Idea | GSAP |
|---|---|---|
| Log a set | **Hold-to-log** button: ring fills, morphs into a checkmark + bounce | DrawSVG, MorphSVG, timeline |
| Change weight/reps | Vertical drag on the big number, values roll | Draggable, Observer |
| Switch exercise | Swipe with rubber band + snap, the next exercise slides in | Observer, InertiaPlugin |
| Switch main area | Horizontal swipe Today ⇄ Crew ⇄ Me | Observer, timeline |
| Workout saved | Card flies into the week overview | Flip |
| Reorder exercises | Drag with inertia, the rest moves aside | Draggable, Flip |
| Numbers/stats | Numbers roll in digit by digit | SplitText / tween on value |
| Headlines | Letters build in staggered (Bebas Neue) | SplitText |
| Weekly goal | Ring fills, celebration at 100% (accent color) | DrawSVG, timeline |
| New PR | Short "record" moment with accent color | timeline, MorphSVG |
| Sheets | Open/close with swipe down | Draggable, Flip |

### 10.3 Rules
- Animate only `transform` and `opacity` where possible (iPhone performance).
- All GSAP code in `useGSAP` with a scope ref.
- Reduced motion: shorter/no movement, but the state change stays visible.

---

## 11. Wrapped engine (data-driven) – specified in `docs/specs/09-wrapped.md` (approved 2026-12-21)

**Goal:** I only maintain JSON + variables; the Wrapped builds itself from them and
looks different every year/for every person.

### 11.1 How it works
1. **Compute stats:** `get_wrapped_stats(year)` returns a stats object
   (total workouts, favorite exercise, longest weekly streak, strongest month,
   favorite weekday, heaviest lift in kg, total kg lifted, …). No time-of-day stats
   (spec 09 Q5).
2. **Choose slides:** the engine walks through `wrapped/slides.json`. Each slide has
   `conditions` (e.g. `totalWorkouts >= 50`). Only matching slides make it in.
3. **Pick variants:** each slide has several text/layout variants. Choice by
   **seeded random** (`seed = userId + year`) → different per person, identical on reload.
4. **Fill variables:** `{{favoriteExercise}}`, `{{totalWorkouts}}` etc.
5. **Theme:** animation preset + gold/chalk emphasis from `wrapped/themes.json` via seed
   (stays within the MOVA color system).
6. **Render:** each layout type (`big-number`, `ranking`, `chart`, `quote`,
   `badge`) is a React component with its own GSAP timeline. Navigate by tap/swipe like a story
   (always with ‹ › buttons, no autoplay).
7. **Availability:** only from **1 December to 31 January** for the year that is ending,
   opened from a card on **Today**. Outside that window the card is gone, `/wrapped` says
   "not available", the stats functions refuse, and nothing is kept (no past years).
   Below 3 workouts a clearly marked demo with sample data plays.
8. **Share:** every slide can be shared as an image (PNG via the share sheet); each image
   shows "MOVA" and the reviewed year. Full details: `docs/specs/09-wrapped.md`.

### 11.2 Example `wrapped/slides.json`
```json
{
  "slides": [
    {
      "id": "total-workouts",
      "layout": "big-number",
      "conditions": { "totalWorkouts": { "gte": 1 } },
      "variants": [
        { "title": "You showed up {{totalWorkouts}} times.", "subtitle": "Not bad at all." },
        { "title": "{{totalWorkouts}} workouts.", "subtitle": "Your body noticed." }
      ],
      "value": "totalWorkouts"
    },
    {
      "id": "total-volume",
      "layout": "big-number",
      "conditions": { "totalVolumeKg": { "gte": 1000 } },
      "variants": [
        { "title": "{{totalVolumeKg}} kg moved.", "subtitle": "That's roughly {{volumeComparison}}." }
      ],
      "value": "totalVolumeKg"
    },
    {
      "id": "weekday",
      "layout": "chart",
      "conditions": { "favoriteWeekday": { "exists": true } },
      "series": "weekdayWorkouts",
      "highlight": "favoriteWeekday.isodow",
      "variants": [
        { "title": "Your day: {{favoriteWeekday.isodow}}." }
      ]
    }
  ],
  "rules": { "minSlides": 5, "maxSlides": 10, "alwaysFirst": "intro", "alwaysLast": "outro" }
}
```

### 11.3 Maintenance
- New slide = new JSON entry (+ new stat in the SQL function if needed).
- New layout type = new component (rare).
- Test page `/wrapped/preview` with fake data and a "new seed" button (works all year, unlisted).

---

## 12. Folder structure

```text
/
├─ PLAN.md
├─ CLAUDE.md
├─ .claude/
│  ├─ settings.json
│  ├─ agents/ (advisor.md, coder.md)
│  └─ skills/ (installed design skills)
├─ docs/
│  ├─ design/
│  │  └─ references/    # my reference images for the design direction
│  ├─ specs/            # one spec per feature, numbered
│  └─ decisions.md      # short architecture decision log
├─ supabase/
│  └─ migrations/       # all SQL (tables, RLS, functions, auth hook)
├─ wrapped/             # slides.json, themes.json
├─ src/
│  ├─ app/              # routing, layout, providers, gesture navigation
│  ├─ features/         # auth, invites, workouts, exercises, goals, crew, wrapped, admin
│  ├─ components/       # reusable UI (buttons, cards, sheets, avatar)
│  ├─ animations/       # reusable GSAP timelines/hooks
│  ├─ lib/              # supabase client, motion tokens, utils
│  └─ styles/           # tokens.css, grain, fonts
├─ public/
├─ .env.example
└─ vercel.json
```

---

## 13. Code conventions
- **English** for code, names, comments, commits.
- **Readable over clever.** Short functions, meaningful names.
- **Comments:** short, explain the *why*, not the *what*.
- TypeScript `strict`, no `any` without a comment.
- Generate Supabase types (`supabase gen types`) instead of writing them by hand.
- Each feature in `src/features/<name>/` (components, hooks, queries together).
- Only design tokens for colors/fonts/motion.
- Commits: Conventional Commits, small and topical.
- Branches: `feature/<name>` → `staging` (iPhone test) → `main` (production).

---

## 14. Roadmap

| Phase | Content | Done when |
|---|---|---|
| 0 – Foundation | Repo, Vite/TS/Tailwind, GSAP, Supabase client, Vercel deploy, agents/skills | Empty app runs live on Vercel |
| 1 – Design system | Collect references, design spec, tokens (color, type, motion), grain, fonts, base components, hold-to-log button | Styleguide page `/dev/ui` |
| 2 – Navigation | Gesture navigation Today ⇄ Crew ⇄ Me + bottom bar, sheets | Swiping + buttons work on the iPhone |
| 3 – Auth & invites | Admin role, invites table, auth hook, sign-up via invite, profile + Blobatar, RLS | Friend can only sign up with my invite |
| 4 – Focus Flow | Exercise catalog, log flow, workout list | Workout is logged and saved |
| 5 – Progress & goals | Exercise detail, chart, PRs, weekly goal ring (x workouts per Mon–Sun week), optional splits/routines (e.g. PPL, upper/lower, full body) in the start sheet | Progress + goal visible and animated |
| 6 – Crew dashboard | Advisor spec (§8), `crew_overview()` / `crew_member()`, UI | Friends visible with fair stats |
| 7 – Wrapped | Engine, JSON, layouts, preview page | Wrapped with fake data runs |
| 8 – Polish | Reduced motion, a11y, performance, animation polish, versioning | Feels great on the iPhone |

Optional: Realtime on the dashboard after phase 6.

---

## 15. Setup guide

### 15.1 Git identity (only for this repo)
make this only for this repo
```bash
git config user.name "VassjaM"
git config user.email "v.misenko@web.de"
```
> The email must be added to the GitHub account (Settings → Emails), otherwise
> commits won't be linked to your profile.

### 15.2 Create the project & push to GitHub
```bash
npm create vite@latest mova -- --template react-ts
cd mova
npm install
npm install gsap @gsap/react @supabase/supabase-js react-router blobatar
npm install @fontsource/bebas-neue @fontsource-variable/plus-jakarta-sans
git init
git add .
git commit -m "chore: initial project setup"
```
Create an **empty** repo named `mova` on github.com (no README), then:
```bash
git branch -M main
git remote add origin https://github.com/<user>/mova.git
git push -u origin main
```

### 15.3 Set up Supabase
1. Create a new project at supabase.com (name: `mova`, region: eu-west-1 Ireland).
2. **Project Settings → API Keys**: copy the Project URL + **Publishable key**.
3. Create `.env.local` (is in `.gitignore`, never commit it!):
   ```text
   VITE_SUPABASE_URL=https://<project>.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
   ```
4. Add `.env.example` with the same keys **without values** (this one gets committed).
5. Run the SQL from `supabase/migrations/` in the **SQL Editor** (in order). Steps 5-7: see spec 05 §16 for the click-by-click guide.
6. **Authentication → Hooks:** enable "Before User Created" and select the
   Postgres function from the migration (phase 3).
7. **Authentication → URL Configuration:** Site URL = Vercel URL,
   Redirect URLs = `http://localhost:5173` + Vercel URL.
8. Sign up with your own account once, then set it to admin via SQL:
   `update profiles set role = 'admin' where username = '<your-username>';`
   (for the very first account, create an invite manually via SQL beforehand).
9. Note: on the free plan, projects are **paused after 7 days of inactivity**:
   use the app regularly or reactivate it in the dashboard.

> The publishable key may be in the browser; protection comes from RLS.
> The `service_role` / secret key **never** goes in the frontend or the repo.

### 15.4 Set up Vercel
1. vercel.com → "Add New Project" → import the GitHub repo `mova`.
2. Framework: Vite (auto-detected).
3. **Environment Variables:** `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`.
4. Deploy. From then on, every push to `main` deploys automatically
   (feature branches get preview URLs).
5. `vercel.json` for SPA routing (so `/crew` etc. work after a reload):
   ```json
   { "rewrites": [{ "source": "/(.*)", "destination": "/" }] }
   ```
6. Add the Vercel URL in Supabase (step 15.3.7).

### 15.5 Set up Claude Code in the project
```bash
npx skills add emilkowalski/skills --skill emil-design-eng --agent claude-code
npx skills add emilkowalski/skills --skill review-animations --agent claude-code
```
Then create `.claude/agents/advisor.md`, `.claude/agents/coder.md`,
`.claude/settings.json` and `CLAUDE.md` as in §5.3 and commit them.

---

## 16. Decisions & open questions

### Decided
- [x] Name: **MOVA**
- [x] Dark theme; warm near-black base with grain (0.08, static); chalk primary + derived warm greys; gold as the only accent
- [x] Typography: Bebas Neue for display/numbers + a readable text font
- [x] Navigation: gesture-first (swipe), always with buttons, optimized for mobile
- [x] Log flow: "Focus Flow" (one focus screen per exercise, swipe between exercises)
- [x] Units: metric only (kg; km or m; h:mm:ss; min/km, min/100 m, min/500 m; km/h), no miles, yards or pounds. Cardio: spec 12 (2026-12-22)
- [x] Sign-up: invite-only, invites created only by me (admin)

### Open
- [ ] Add reference images to `docs/design/references/` → design spec (phase 1)
- [x] Final primary + accent color: palette F – chalk + medal gold on warm near-black (gold may be tuned later)
- [x] Final text font: Plus Jakarta Sans
- [x] Crew dashboard rules → spec 08 (approved and released 2026-12-21): no ranking, own-goal fairness, positive tags only, sharing is reciprocal (private members see only names)
- [x] Rest-timer defaults and editing workouts afterwards → spec 06 §0 Q1, Q2: rest timer off by default (device setting "Times and rest timer"); saved workouts can be deleted in v1, editing comes later and respects the week lock
- [x] Cardio → spec 12 (approved 2026-12-22): one activity per sport with an indoor/outdoor switch, time required and distance optional, crew sees minutes and distance per activity, records = longest distance and longest time. Never: GPS, live timer, imports (Q11, Q12)
- [x] Weekly frequency goal (x workouts per Mon–Sun week) and optional splits/routines: phase 5; spec 06 keeps `week_start` and the start sheet's "START FROM" row open for them. Spec 07 §0 answered (goal carries over to later weeks, visible goal changes, calendar, stats dashboard on Me, sparse body weight log); routines stay fully optional, a spontaneous workout stays the default path (spec 07 §0.2). Spec 07 approved 2026-12-18.
- [ ] Editing saved workouts (after phase 4; only while the workout's week is open)
- [ ] Domain later (e.g. own domain instead of `*.vercel.app`)