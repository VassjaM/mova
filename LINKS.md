# MOVA – Links & pages

Everything you can open, in one place. Keep this file updated whenever a page or environment is added.

Current status and next steps: [docs/NEXT.md](docs/NEXT.md).

## Environments

| Environment | URL | Branch | Who can open it |
|---|---|---|---|
| Production | https://mova-vm.vercel.app | `main` | everyone |
| Staging (iPhone tests) | https://mova-vm-staging.vercel.app | `staging` | only you (Vercel login in Safari) |
| Local dev | http://localhost:5173 | any (`npm run dev`) | your machine |

## Pages

| Page | Production | Staging | What it is |
|---|---|---|---|
| Start page | [/](https://mova-vm.vercel.app/) | [/](https://mova-vm-staging.vercel.app/) | Signed-out visitors only: poster hero ("SHOW UP. LOG IT. TOGETHER."), LOG IN, Join with a code, five illustrated moments, invite-only closing. `/?invite=CODE` forwards to sign-up. Signed in, `/` redirects to Today. To review it, open it in a private tab or log out |
| Today | [/today](https://mova-vm.vercel.app/today) | [/today](https://mova-vm-staging.vercel.app/today) | Main area 1: weekly goal ring, start or resume a workout, log cardio, recent workouts by week, calendar, and from 1 Dec to 31 Jan a Wrapped card. Signed in, `/` redirects here; signed out, `/today` shows the start page |
| Crew | [/crew](https://mova-vm.vercel.app/crew) | [/crew](https://mova-vm-staging.vercel.app/crew) | Main area 2: crew totals for the week, everyone's progress toward their own goal, records, who is taking a break. No ranking |
| Me | [/me](https://mova-vm.vercel.app/me) | [/me](https://mova-vm-staging.vercel.app/me) | Main area 3: stats dashboard, EXERCISES (latest, favourites, yours, all, + NEW), setup (weekly goal, routines, body weight), settings |
| Start workout | [/today/start](https://mova-vm.vercel.app/today/start) | [/today/start](https://mova-vm-staging.vercel.app/today/start) | Sheet: pick exercises from favourites, most used and muscle group boxes (or repeat the last workout) and start. Redirects to `/workout` while a workout is open |
| Log cardio | [/today/cardio](https://mova-vm.vercel.app/today/cardio) | [/today/cardio](https://mova-vm-staging.vercel.app/today/cardio) | Sheet: log a run, ride, swim or machine session: activity (quick buttons + all activities grouped), distance, time. Redirects to `/workout` while a workout is open |
| Workout | [/workout](https://mova-vm.vercel.app/workout) | [/workout](https://mova-vm-staging.vercel.app/workout) | Full-screen focus screen, only while a workout runs; otherwise redirects to Today |
| Workout overview | [/workout/overview](https://mova-vm.vercel.app/workout/overview) | [/workout/overview](https://mova-vm-staging.vercel.app/workout/overview) | Sheet over the workout: jump, reorder, add, remove, finish, discard (also `/workout/add`) |
| Summary | [/workout/summary](https://mova-vm.vercel.app/workout/summary) | [/workout/summary](https://mova-vm-staging.vercel.app/workout/summary) | Numbers, title, note and SAVE; only while a workout runs |
| Workout detail | `/today/workout/<id>` | `/today/workout/<id>` | Sheet: a saved workout, read-only, with delete (opened from a Today card) |
| Member | `/crew/member/<username>` | `/crew/member/<username>` | Sheet: one crew member's week, 12 weeks of bars, muscle groups, recent records (aggregates only). Your own username shows what the crew sees |
| Weekly goal | `/today/goal` | `/today/goal` | Sheet: set, change or remove the weekly workout goal (also from Me) |
| Training calendar | `/today/calendar` | `/today/calendar` | Sheet: month grid with trained days and goal weeks; also `/me/calendar`; `?m=2026-12` opens a month |
| Exercise detail | `/me/exercise/<id>` | `/me/exercise/<id>` | Sheet: records, progress chart and history of one exercise; own exercises: EDIT, and RESTORE when archived |
| New exercise | `/me/exercise-new` | `/me/exercise-new` | Sheet: create an own exercise (name, type, muscle group as tiles); `?name=`, `?group=`, `?kind=` prefill it. From Me + NEW, YOURS + NEW EXERCISE, and CREATE in a search |
| Edit exercise | `/me/exercise-edit/<id>` | `/me/exercise-edit/<id>` | Sheet: edit an own exercise (type only while never logged) with MANAGE: archive, restore, delete while never logged. From EDIT in an own exercise's detail |
| Exercises | `/me/exercises` | `/me/exercises` | Sheet: browse all exercises by muscle group, favourites (star), YOURS (own + archived); `?view=yours`, `?view=favourites`; a row opens the exercise detail |
| Routines | `/me/routines` | `/me/routines` | Sheet: optional saved exercise lists, your split and templates |
| Routine editor | `/me/routine/<id>` | `/me/routine/<id>` | Sheet: edit a routine (`new` for a new one) |
| Body weight | `/me/body-weight` | `/me/body-weight` | Sheet: optional dated body weight log with a step chart |
| Login | [/login](https://mova-vm.vercel.app/login) | [/login](https://mova-vm-staging.vercel.app/login) | Email + password. Signed-out visitors of any other page land here (`/login?next=…`); `/` and `/today` show the start page instead |
| Sign up | `/signup?invite=CODE` | `/signup?invite=CODE` | Invite link; without a code it asks for one. Invite-only |
| Settings sheet | [/me/profile](https://mova-vm.vercel.app/me/profile) | [/me/profile](https://mova-vm-staging.vercel.app/me/profile) | Name, crew sharing, workout preferences (tap to log, times), password, log out, invites for the admin, ABOUT MOVA with a link to the showcase (gear or SETTINGS on Me; also `/today/profile`, `/crew/profile`) |
| Invites sheet | [/me/invites](https://mova-vm.vercel.app/me/invites) | [/me/invites](https://mova-vm-staging.vercel.app/me/invites) | Admin only: create, share, revoke invites; remove used invites of deleted accounts and old ones |
| Wrapped | [/wrapped](https://mova-vm.vercel.app/wrapped) | [/wrapped](https://mova-vm-staging.vercel.app/wrapped) | Your year in training, full-screen story with share as image. Only 1 Dec - 31 Jan; a demo with sample data below 3 workouts; otherwise "not available". Outside the shell, no year in the URL (`?s=` is the slide) |
| Showcase | [/showcase](https://mova-vm.vercel.app/showcase) | [/showcase](https://mova-vm-staging.vercel.app/showcase) | Public page about MOVA with made-up data only: the whole page with all eight chapters. No login. Signed out it makes no Supabase calls; signed in, the app's own session loading may. Linked from the start page and from Settings |
| Wrapped preview | [/wrapped/preview](https://mova-vm.vercel.app/wrapped/preview) | [/wrapped/preview](https://mova-vm-staging.vercel.app/wrapped/preview) | Fake personas, new seed, all slides, selection report, validator. Unlisted, works all year, no login, never calls Supabase |
| Styleguide | [/dev/ui](https://mova-vm.vercel.app/dev/ui) | [/dev/ui](https://mova-vm-staging.vercel.app/dev/ui) | All tokens + components, hold-to-log, dev toolbar (palette, grain, gold tuner, slow-mo). Unlisted, not linked in the app. |

All pages adapt to the screen: bottom bar on phones, rail on tablets (from 768 px), sidebar on desktops (from 1280 px). `/dev/ui` shows the current layout tier.

## Design previews (local files, open in the browser)

| File | What it is |
|---|---|
| `docs/design/palette-fresh.html` | Chosen palette F + alternatives D/E, font comparison |
| `docs/design/palette-preview.html` | Earlier orange/blue rounds (0/A/B/C) |

## Project links

| What | URL |
|---|---|
| GitHub repo | https://github.com/VassjaM/mova |
| Vercel project | vercel.com → project `mova` |
| Supabase | supabase.com → project `mova` (region eu-west-1, Ireland) |
