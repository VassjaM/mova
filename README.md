<p align="center"><img src="docs/readme/hero.png" alt="MOVA on a phone and a desktop: the Today screen with the weekly goal ring, and the Me screen with training statistics" width="100%"></p>

# MOVA

**A workout tracker for friends where logging a set feels good.** Hold to log, hit your weekly goal,
see how your crew is doing, and watch your training add up.

**[Open the showcase →](https://mova-vm.vercel.app/showcase)** · [The app (invite-only)](https://mova-vm.vercel.app) · Built by [Vassilij Misenko](https://github.com/VassjaM)

<table>
  <tr>
    <td width="33%" valign="top" align="center"><img src="docs/readme/gif-hold.gif" alt="A set is logged by holding the disc; a gold chip marks a new record" width="100%"><br><sub>Hold to log</sub></td>
    <td width="33%" valign="top" align="center"><img src="docs/readme/gif-goal.gif" alt="The weekly goal ring closes and turns gold" width="100%"><br><sub>Goal reached</sub></td>
    <td width="33%" valign="top" align="center"><img src="docs/readme/gif-giggle.gif" alt="Two blob avatars in the crew list giggle together" width="100%"><br><sub>Your crew, giggling</sub></td>
  </tr>
</table>

All names and numbers in these pictures are made up.

## Highlights

<table>
  <tr>
    <td width="40%"><img src="docs/readme/shot-me-desktop.png" alt="MOVA on a desktop: the Me screen with training statistics and the setup list" width="100%"></td>
    <td><strong>Phone first, desktop too.</strong><br>Designed phone first, with its own layouts for tablets and large screens. Every gesture has a button alternative.</td>
  </tr>
  <tr>
    <td align="center"><img src="public/media/showcase/focus.jpg" alt="The workout screen: weight and reps steppers above the hold-to-log button" width="220"></td>
    <td><strong>Log a set.</strong><br>One exercise fills the screen. Hold to log, or switch to tap to log.</td>
  </tr>
  <tr>
    <td align="center"><img src="public/media/showcase/today.jpg" alt="The Today screen with the weekly goal ring and the start button" width="220"></td>
    <td><strong>Hit your goal.</strong><br>You set how often you want to train each week. Reaching it turns the ring gold.</td>
  </tr>
  <tr>
    <td align="center"><img src="public/media/showcase/crew.jpg" alt="The Crew screen: friends with their blobs and their own weekly goals" width="220"></td>
    <td><strong>Your crew, not a leaderboard.</strong><br>Everyone is measured against their own goal. Sharing is mutual and can be switched off.</td>
  </tr>
  <tr>
    <td><img src="docs/readme/shot-progress.png" alt="A progress chart with the record point in gold" width="100%"></td>
    <td><strong>See progress.</strong><br>Records and charts per exercise, drawn as custom SVG without a chart library.</td>
  </tr>
  <tr>
    <td><img src="docs/readme/shot-dashboard.png" alt="The showcase training dashboard over 12 months with one month selected" width="100%"></td>
    <td><strong>A training dashboard.</strong><br>Part of the showcase: pick a week or month, and volume, consistency and records follow.</td>
  </tr>
  <tr>
    <td><img src="docs/readme/palette.png" alt="Colour swatches, type samples and a motion demo from the design system" width="100%"></td>
    <td><strong>Under the hood.</strong><br>One set of design tokens for colour, type and motion, on top of Postgres with row-level security.</td>
  </tr>
</table>

## What I built

A complete product for a small group of friends: idea, design, app, database and releases.

- **Workouts:** exercise catalogue and own exercises, favourites, routines and a weekly split, hold-to-log with last values prefilled
- **Cardio:** ten activities and your own, with time and optional distance
- **Progress:** weekly goal, records, charts per exercise, training calendar, body weight log
- **Crew:** weekly totals, muscle groups and recent records of your friends, with living avatars
- **Accounts:** invite-only sign-up, with an admin screen for invites
- **Wrapped:** a year-in-review story in December and January, built from your own training

In numbers: 12 releases, 20 feature specs, 20 code reviews and 12 database migrations.

## How it was built

MOVA was built by one person working with AI. I used Claude Code with two agents: an **advisor** (Claude Opus) that
researched, wrote every feature spec and reviewed the code against it, and a **coder** (Claude Sonnet) that implemented
one build step at a time, each as its own commit.

1. **Spec:** the advisor writes it, with open questions
2. **My answers:** I decide every open question and approve
3. **Build:** the coder builds it step by step on a branch
4. **Review:** the advisor checks the code against the spec, readability, accessibility, security and motion
5. **Phone check:** an automated Playwright comparison on 4 phone sizes in 2 browser engines; screens that should not change must match to the pixel
6. **iPhone test:** I test it on my iPhone on staging
7. **Release:** merged to production with a version number

My part: **product owner, designer, decision maker, reviewer and tester.** I set the goals and the look, answered the
questions in the specs, approved or rejected each one, reviewed the code and tested the releases on my phone. The specs,
reviews and agent instructions are all in the repository.

- [CLAUDE.md](CLAUDE.md): the project rules for the agents
- [.claude/agents/advisor.md](.claude/agents/advisor.md) and [.claude/agents/coder.md](.claude/agents/coder.md): the two agents
- [docs/specs](docs/specs): 20 specs
- [docs/reviews](docs/reviews): 20 reviews
- [docs/decisions.md](docs/decisions.md): the decision log

## Tech stack

React 19 and TypeScript, Vite, Tailwind CSS v4, GSAP, Supabase (Postgres, Auth, row-level security), Vercel.

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    UI[React app]
    Outbox[(Outbox<br>localStorage)]
  end
  subgraph Supabase
    Save[save_workout<br>security definer]
    CrewRPC[crew_overview<br>crew_member]
    DB[(Postgres<br>row-level security)]
  end
  UI -- finished workout --> Outbox
  Outbox -- RPC, safe to retry --> Save
  Save --> DB
  UI -- crew --> CrewRPC
  CrewRPC --> DB
  UI -- own data --> DB
```

A running workout is kept on the phone and sent through the outbox. The save function is idempotent, so a retry never
creates a second workout.

## Security & privacy

- Row-level security on every table.
- Workouts are saved only through one security-definer function, which also enforces the Monday to Sunday week lock.
- Friends can't open each other's workout logs. They see totals per week and per training day, muscle groups, cardio and
  recent records, served by a few database functions. If you don't share, you don't see others' numbers either.
- Sign-up needs an invite, checked in the database by an auth hook and a trigger.
- The browser only gets the publishable key, never the service role key.

## Design system

- A dark palette with chalk as the main colour; gold is reserved for earned moments.
- Bebas Neue for display type, Plus Jakarta Sans for text, and a fine film grain.
- Motion comes from shared tokens in [src/lib/motion.ts](src/lib/motion.ts), colours and type from
  [src/styles/tokens.css](src/styles/tokens.css).
- Animations have a reduced-motion version.

## Testing

- **Phone check:** Playwright on 4 phone sizes in 2 browser engines over 20 screens, run locally. It compares screenshots
  and markup with an earlier release; screens that should not change must match to the pixel.
- **SQL smoke tests** for permissions and database functions: [supabase/snippets](supabase/snippets).
- **Unit tests:** `npm test`.
- **Bundle budgets:** `npm run bundle-size` compares the JavaScript of a cold start with an earlier release.

## Run it locally

You need Node.js 22.18 or newer.

```bash
git clone https://github.com/VassjaM/mova.git
cd mova
npm install
npm run dev
```

The showcase now runs at http://localhost:5173/showcase without any Supabase project.

For the app itself you need your own Supabase project:

1. In the SQL Editor, run the files in [supabase/migrations](supabase/migrations) one by one, in filename order.
2. Under Authentication, add the **Before User Created** hook (type Postgres, function `public.before_user_created`) and
   switch off **Confirm email**.
3. Create a file `.env.local` in the project folder, then restart `npm run dev`:

   ```bash
   VITE_SUPABASE_URL=https://your-project.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=your-publishable-key
   ```

4. Make yourself the first admin with
   [supabase/snippets/bootstrap_admin.sql](supabase/snippets/bootstrap_admin.sql), one step at a time. Run step 1 on its
   own; it returns an invite code. Sign up at `http://localhost:5173/signup?invite=YOUR_CODE`. Then run step 3 with your
   username and reload the app.

Other commands: `npm run build`, `npm run lint`, `npm test`.

## About me

**Vassilij Misenko** · Frontend Developer<br>
[GitHub](https://github.com/VassjaM)

## License

Source visible for review. All rights reserved.
