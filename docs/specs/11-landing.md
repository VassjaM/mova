# Spec 11 – Start page for signed-out visitors (landing)

> Status: **Released in v1.2.0 (2026-12-22).** iPhone test on staging passed all 18 steps (§16). Review 11 N6 accepted by the user as fine (swiping back after login returns to Today; no LoginPage change). Amended after review 11: §6.5 (`touch-pan-y` on the demo, ring drawn with `setArc`).
> Approval: **Approved v2 (user, 2026-12-22).** Direction B "Poster + moments". v2 changes: headline "SHOW UP. LOG IT. TOGETHER." (Q5), more Blobatars (crew crowd in M3, blob cluster in the hero brand row, "your spot" row in the closing, §4.2, §6.9), expanded poster size 10rem (§7.1), Q7 clarified. Decisions in **§0**.
> Author: advisor · Date: 2026-12-22 · Branch: `feature/landing` (from `staging`) · Release: **1.2.0** (MINOR, a feature)
> Sources: PLAN.md §1, §4, §10 · spec 01 (§3 palette F + gold rules, §4 grain, §5 type, §7 motion, §8 components, §9 hold-to-log) · spec 03 (tiers) · spec 04 (splash, `whenSplashLeaving`) · spec 05 (§4 routes + gate, §9.0 auth layout, §11 A1) · spec 08 (privacy) · spec 10 (§3 code-splitting, P2) · reference `docs/design/references/Screenshot 2026-12-16 095058.png` ("TAP TO / PLAY WITH NUMBERS / START")
> Code read: `src/App.tsx`, `src/features/auth/*` (LoginPage, AuthPage, authPages.ts, RequireAuth, AuthProvider), `src/app/splash.ts`, `src/app/lazyRoute.tsx`, `src/animations/authMotion.ts`, `src/components/{Button,ProgressRing,Avatar}.tsx`, `src/styles/tokens.css`, `src/styles/typography.css`, `src/lib/motion.ts`

---

## 0. Decisions (user, 2026-12-22)

| # | Topic | Decision | Why |
|---|---|---|---|
| D | Direction | **B "Poster + moments"**, with **more Blobatars** (user wish): a crew crowd in M3, a small blob cluster in the hero brand row, a "your spot" blob row in the closing (§4, §6.9). All from fixed made-up seeds, never real members | Blobs are the only everyday colour in MOVA and make "with friends" visible at a glance |
| Q1 | Route of the start page | **`/`** for signed-out visitors; signed in, `/` still goes to Today (as recommended) | The plain address is what a friend types; Today stays the members' home |
| Q2 | Who sees it | `/` and `/today` (without `next`) when signed out. Deep links still go to `/login?next=…`; "session ended" still goes to `/login` with its notice (as recommended) | People with a deep link already know MOVA |
| Q3 | Where LOG OUT lands | **`/login`, unchanged** (as recommended) | Logging out is mostly switching accounts; login stays exactly as it is |
| Q4 | Invite links | `/signup?invite=CODE` stays direct; `/?invite=CODE` forwards to sign-up (as recommended) | The sign-up page greets with the inviter's name |
| Q5 | Headline copy | **"SHOW UP. / LOG IT. / TOGETHER."** (user chose the alternative). The kicker above changes to **"WORKOUTS WITH FRIENDS"**, because "together" already carries the crew | – |
| Q6 | Hold-to-log demo | **Own light demo** (ring fills, check fades in), not the real button, used **only on the start page**; the real hold-to-log in the app is unchanged (as recommended) | Saves ~9 kB gzip of MorphSVG in the signed-out chunk; the morph stays special for real sets |
| Q7 | Gold on the page | **Only the landing's records card (M4) is gold; the landing's goal ring (M2) stays chalk at 2/3** (as recommended). **Scope clarification:** this is only about the start page's own illustrations. Nothing in the signed-in app changes: the real Today ring still turns gold when a goal is reached, PRs stay gold, Wrapped keeps its gold (spec 01 §3.2.2, spec 07) | One gold moment keeps the illustration honest: the page says "gold means a record", so it shows gold exactly once, on the record. A gold ring right next to it would blur that message, and a goal at 2/3 is not reached yet anyway |
| Q8 | Link preview image | **Not now** (user confirmed) | Separate small follow-up if wanted |
| Q9 | Wide screens (≥ 1280 px) | **Poster fixed on the left, cards scroll on the right** (user confirmed) | LOG IN stays visible without a second chalk button |
| Q10 | Preview while signed in | **No preview page** and no link from `/dev/ui` (user, 2026-12-22). The user checks the page signed out or in a private tab | Not needed; one route less |

---

## 1. Goal & scope

**Goal:** a signed-out visitor no longer lands on a bare login form. They land on a start page that shows in a few seconds what MOVA is (training with friends, a weekly goal ring, hold-to-log, records in gold, Wrapped) in MOVA's own look: black, chalk, Bebas posters, grain, gold only for records. From there, **LOG IN** opens the existing `/login`, and **Join with a code** opens the existing `/signup`.

| In | Out |
|---|---|
| New start page at `/` for signed-out visitors (§3, §4) | Any change to `/login`, `/signup`, the welcome view or their animations (they stay exactly as they are) |
| Small routing changes in the gate (§3) | Open registration, waitlists, email capture |
| A try-it hold-to-log demo with no data (§6.5) | Real member data, member counts, names (§9) |
| – | Open Graph / link preview image (Q8); a preview route (Q10) |
| New tokens: poster type size, `sequence.landing` (§7) | New fonts, images, video, new npm dependencies |

**Data model changes:** none. **RLS impact:** none. The start page makes **no Supabase calls** (§9).

---

## 2. Design directions

All three use palette F, Bebas + Plus Jakarta Sans, the grain and the motion tokens. Wireframes at 375 px (iPhone).

### A. "Poster": one screen, type only

```
┌───────────────────────────┐
│ MOVA            INVITE-ONLY│
│                           │
│   TRAINING WITH YOUR CREW │
│ LIFT.                     │
│ LOG.                      │
│ REPEAT.                   │
│                           │
│ A workout tracker for you │
│ and your friends.         │
│                           │
│ ┌───────────────────────┐ │
│ │        LOG IN         │ │
│ └───────────────────────┘ │
│   Join with a code        │
└───────────────────────────┘
```
Direct copy of the reference poster. Lightest (~1.5 kB gzip), but it only *says* what MOVA is, it never *shows* it.

### B. "Poster + moments" (approved, v2 with more blobs)

```
first screen (100svh)            scrolling on
┌───────────────────────────┐   ┌───────────────────────────┐
│ MOVA            ●●●●●     │   │ WHAT'S INSIDE             │ ← hero blob cluster
│                           │   │ ┌───────────────────────┐ │
│ WORKOUTS WITH FRIENDS     │   │ │      ( ◯ LOG )        │ │ ← try it: hold
│ SHOW UP.                  │   │ │      HOLD TO LOG      │ │
│ LOG IT.                   │   │ │ 01 · LOGGING          │ │
│ TOGETHER.                 │   │ │ ONE HOLD. SET LOGGED. │ │
│                           │   │ └───────────────────────┘ │
│ Log a set with one hold.  │   │ ┌───────────────────────┐ │
│ Hit your weekly goal. See │   │ │   ◔ 2/3  THIS WEEK    │ │ ← chalk ring
│ how your crew is doing.   │   │ │ YOUR GOAL. YOUR PACE. │ │
│                           │   │ └───────────────────────┘ │
│ ┌───────────────────────┐ │   │ ┌───────────────────────┐ │
│ │        LOG IN         │ │   │ │  ●  ● ●  ●  ● ●  ●    │ │ ← crew crowd,
│ └───────────────────────┘ │   │ │ ● ●  ●  ● ●  ●  ●     │ │   14 blobs
│ Join with a code  Inside ↓│   │ │ TRAIN WITH FRIENDS.   │ │
└───────────────────────────┘   │ └───────────────────────┘ │
                                │ ┌───────────────────────┐ │
                                │ │ 82.5 KG  [NEW RECORD] │ │ ← the only gold
                                │ │ GOLD MEANS A RECORD.  │ │
                                │ └───────────────────────┘ │
                                │ ┌───────────────────────┐ │
                                │ │ ▬▬▬▭▭  52 WORKOUTS    │ │
                                │ │ YOUR YEAR, WRAPPED.   │ │
                                │ └───────────────────────┘ │
                                │ INVITE-ONLY               │
                                │ JOIN THE CREW.            │
                                │ ● ● ● ● ● ( + )           │ ← "your spot"
                                │ [  JOIN WITH A CODE  ]    │ ← secondary
                                │ Already a member? Log in  │
                                └───────────────────────────┘
```
Direction A as the first screen (LOG IN reachable without scrolling), followed by five small "moments" built from real MOVA parts: a hold-to-log you can try, the weekly ring, crew blobs, a gold record, Wrapped. ~4–5 kB gzip, no images.

### C. "Hold to enter"

```
┌───────────────────────────┐
│ MOVA                      │
│ LIFT. LOG. REPEAT.        │
│                           │
│        ╭───────╮          │
│       (  HOLD   )         │ ← giant disc, hold 0.7 s → /login
│        ╰───────╯          │
│      HOLD TO START        │
│                           │
│ [ LOG IN ]  Join with code│ ← button alternative
└───────────────────────────┘
```
The whole page is one big hold-to-log disc that "logs you in". Memorable once, but it shows only one feature, costs returning members a gesture or an extra button, and turns a signature interaction into a gimmick.

**Chosen: B** (user, 2026-12-22). It is the only one that shows the app, it keeps the poster language of the reference, LOG IN is still one tap from the first screen, and it stays light because every illustration is a token-built component, not an asset.

The rest of this spec details **B**. (Wireframes A and C still show the v1 headline; they were not chosen.)

---

## 3. Routing and the gate

### 3.1 Route table (amends spec 05 §4.1)

| URL | Signed out | Signed in | Other states |
|---|---|---|---|
| `/` | **LandingPage** (lazy, signed-out chunk) | `Navigate /today` (replace), unchanged | `loadingProfile` → `Navigate /today` (RequireAuth keeps the splash); `profileError` → `Navigate /today` (its gate screen); `unconfigured` → `NotConfiguredScreen` |
| `/?invite=CODE` | `Navigate /signup?invite=CODE` (replace, value passed through `encodeURIComponent`) | same (sign-up shows "You're in." for signed-in users, spec 05 §9.6) | – |
| `/today` | **`Navigate /`** (replace) when the state has no `manual` flag and no `notice` | unchanged | – |
| other `/:tab/*`, `/workout/*`, `/wrapped` | unchanged: `/login?next=…` | unchanged | – |
| after LOG OUT (`manual`) | unchanged: `/login` (Q3) | – | – |
| session ended (`notice: 'sessionEnded'`) | unchanged: `/login` with the notice | – | – |
| `/login`, `/signup` | **unchanged** | unchanged | unchanged |

Document title on the start page: **`MOVA · Train with your crew`**.

### 3.2 Implementation notes

- New tiny guard **`SignedOutOnly`** (`src/features/auth/SignedOutOnly.tsx`, in the entry chunk, a few lines): reads `useAuth()`. Order: `?invite` forward first, then `unconfigured` → `NotConfiguredScreen`, `signedOut` → `children`, everything else → `<Navigate to="/today" replace />`. The decision is synchronous from the initial auth state (spec 05 §4.3), so a signed-in user **never** sees a frame of the start page, and the landing chunk is never requested for them.
- `RequireAuth`: in the `signedOut` case, when `location.pathname === '/today'` and neither `state.manual` nor `state.notice` is set, return `<Navigate to="/" replace />`. Everything else stays as it is.
- `App.tsx`: `<Route path="/" element={<SignedOutOnly><LandingPage /></SignedOutOnly>} />` replaces the plain redirect. `LandingPage` comes from `authPages.ts` through `lazyRoute` (so the RELOAD / TRY AGAIN chunk-error state of spec 10 §3.4 applies).
- Links from the start page **push** history (no `replace`), so browser back / the iOS edge swipe on `/login` returns to the start page. (`TextLink` in `AuthPage.tsx` replaces; the landing uses its own links, §6.6.)

---

## 4. Layout

### 4.1 Compact (< 768 px), the main target (iPhone Safari, 375 px)

Outside the shell (no pager, no bar), document scrolling, global grain layer. `<main>` is `px-safe pb-safe`, content column `max-width: var(--column-max)` (480 px), centered.

**Hero (`<header>` region inside main), `min-height: 100svh`, flex column:**

| Order | Element | Style |
|---|---|---|
| 1 | Brand row, 24 px tall: "MOVA" left; **hero blob cluster** right: 5 `Avatar size="xs"` (24 px), overlapping by 6 px, each with a 2 px `--bg` outline so the overlaps read as separate blobs (§4.6) | `pt-safe`; MOVA `type-label` `--text-mid`, vertically centred on the cluster |
| 2 | gap 24 px | |
| 3 | Kicker "WORKOUTS WITH FRIENDS" | `type-label`, `--text-mid` |
| 4 | gap 16 px | |
| 5 | `<h1>` three lines: "SHOW UP." / "LOG IT." / "TOGETHER." | new `type-display-poster` (§7.1), `--text-hi`, left-aligned, each line a block `span` inside a clip mask (§6.1) |
| 6 | gap 16 px | |
| 7 | Subline: "Log a set with one hold. Hit your weekly goal. See how your crew is doing." | `type-body-l`, `--text-mid`, `max-width: var(--measure)`, 2 lines at 375 px (3 lines allowed at 320 px) |
| 8 | flexible space (`flex: 1`, min 24 px) | pushes the actions into the thumb zone |
| 9 | **LOG IN** | link styled as `Button primary l`, full width (§6.6). The page's only chalk fill |
| 10 | gap 8 px | |
| 11 | Row: "Join with a code" (left) · "What's inside ↓" (right) | both `type-body-m` `--text-mid`, underlined (spec 01 §3.2.1 #5), `min-height: 48px`; "Join…" is a link to `/signup`, "What's inside" is a button (§6.6) |

**Height budget:** at 375 × 548 (the smallest visible Safari viewport on a 667 pt iPhone with both toolbars) the hero must fit with LOG IN fully visible: 12 + 24 (brand row) + 24 + 16 + 16 + 3 × (97.5 × 0.82 ≈ 80) + 16 + 48 + 24 + 56 + 8 + 48 + 16 ≈ 548. The poster size uses `26vw` on compact exactly so this holds (§7.1). On taller phones the flexible space grows and the actions stay at the bottom.

**Moments section** (`<section aria-labelledby="inside">`), top margin `--section-gap`:
- `<h2 id="inside" tabIndex={-1}>` "WHAT'S INSIDE", `type-display-m`, `--text-hi`.
- Five `Card` (static, `--surface-1`, `--radius-l`, `--card-pad`), gap `--stack-gap`. Each card:
  - **Visual box**, fixed height **176 px**, centered content (fixed so nothing shifts when it animates).
  - Index label `type-label-s` `--text-low` (e.g. "01 · LOGGING").
  - Title `type-display-s` (Bebas 32), `--text-hi`, `text-wrap: balance`, as `<h3>`.
  - Body `type-body-m`, `--text-mid`.

**Closing section**, top margin `--section-gap`, bottom `pb-safe` + 32 px:
- Label "INVITE-ONLY" (`type-label`, `--text-mid`).
- `<h2>` "JOIN THE CREW." (`type-display-l`).
- **"Your spot" row** (`aria-hidden`), 16 px below the heading: 5 `Avatar size="s"` (32 px) with 8 px gaps, followed by **one empty circle** of the same size: the plain `--surface-3` circle that `Avatar` already draws without a username, with a centred "+" (16 px inline SVG, stroke `--text-mid`). It reads as "the crew, and a free place for you". Not pressable.
- Body: "There is no open sign-up. A friend sends you an invite link, you pick a name, and you're in." (`type-body-m`, `--text-mid`).
- **JOIN WITH A CODE** (link styled as `Button secondary l`, full width) → `/signup`.
- "Already a member? Log in" (underlined text link, 48 px) → `/login`.

### 4.2 The five moments (copy + visual)

All numbers are illustrations. No names, usernames or real values (§9).

| # | Index label | Title (`h3`) | Body | Visual (inside the 176 px box) |
|---|---|---|---|---|
| M1 | 01 · LOGGING | ONE HOLD. SET LOGGED. | Weight and reps come pre-filled from last time. Hold the button and the set is in. Try it. | **Hold demo** (§6.5): 112 px disc + helper "HOLD TO LOG" |
| M2 | 02 · WEEKLY GOAL | YOUR GOAL. YOUR PACE. | Pick how many workouts a week. The ring fills with every one and starts fresh on Monday. | `ProgressRing size="m"` value 2/3, center "2/3"; `type-label` "THIS WEEK" beside it, `--text-mid`. **Chalk** (Q7) |
| M3 | 03 · CREW | TRAIN WITH FRIENDS. | Everyone gets their own blob. See how your crew is doing this week. No rankings, no last place: everyone chases their own goal. | **Crew crowd:** 14 blobs in 3 offset rows (5 / 5 / 4), centred in the 176 px box. Sizes mixed so it looks like a loose group, not a grid: per row `l` 56 · `m` 40 · `l` 56 · `s` 32 · `m` 40 (row 2 and 3 shifted by half a slot and use the order reversed). Neighbours overlap by 8 px; each blob has a 2 px `--surface-1` outline (§4.6). Static `<img>` mode. Seeds from the fixed demo list (§4.6) |
| M4 | 04 · RECORDS | GOLD MEANS A RECORD. | MOVA stays black and white. Gold shows up only when you beat your best. | `type-label` "BENCH PRESS" `--text-mid`; "82.5" `type-display-xl` + "KG" `type-label`; the "NEW RECORD" badge (gold fill, `--accent-ink`, the existing NEW PR badge style). **The only gold on the page** |
| M5 | 05 · WRAPPED | YOUR YEAR, WRAPPED. | Every December MOVA turns your training into a short story you can share. | Five story segments (4 px tall, `--radius-full`, 6 px gap, first two `--primary-text`, rest `--surface-3`), below "52" `type-display-xl` + "WORKOUTS" `type-label`. Chalk only |

### 4.2.1 Where blobs appear (v2)

| Place | Count | Size | Purpose |
|---|---|---|---|
| Hero brand row (§4.1 #1) | 5 | `xs` 24 px, overlapping | Colour on the first screen; says "people" before any text is read |
| M3 crew crowd (§4.2) | 14 | `s` / `m` / `l` mixed, overlapping | The crew moment, richer than a single row |
| Closing "your spot" row (§4.1) | 5 + 1 empty | `s` 32 px | Invites the visitor into the crew |

**Not** used elsewhere on purpose: not inside the hold demo, ring, record or Wrapped cards (those are about your own training), and never as a background pattern. 24 blobs in total.

### 4.3 Medium (≥ 768 px, ≥ 500 px tall)

```
┌──────────────────────────────────────────────┐
│ MOVA                                ●●●●●     │
│ WORKOUTS WITH FRIENDS                         │
│ SHOW UP.                                      │
│ LOG IT.                                       │
│ TOGETHER.                                     │
│ Log a set with one hold. Hit your weekly …    │
│ [        LOG IN        ]                      │
│ Join with a code   What's inside ↓            │
├──────────────────────────────────────────────┤
│ WHAT'S INSIDE                                 │
│ ┌──────────────┐ ┌──────────────┐             │
│ │ M1 hold      │ │ M2 ring      │             │
│ └──────────────┘ └──────────────┘             │
│ ┌──────────────┐ ┌──────────────┐             │
│ │ M3 crew      │ │ M4 record    │             │
│ └──────────────┘ └──────────────┘             │
│ ┌─────────────────────────────────┐           │
│ │ M5 Wrapped (spans both columns) │           │
│ └─────────────────────────────────┘           │
│ JOIN THE CREW.  [ JOIN WITH A CODE ]          │
└──────────────────────────────────────────────┘
```
- Content max `--content-max` (720 px). Poster `10rem`. Actions block `max-width: 400px` (LOG IN not stretched to 720).
- Cards in a 2-column grid (`--card-min` 280 px), M5 spans both columns.

### 4.4 Expanded (≥ 1280 px, ≥ 500 px tall)

```
┌──────────────────────────────┬───────────────────────────┐
│ MOVA                ●●●●●    │ WHAT'S INSIDE             │
│ WORKOUTS WITH FRIENDS        │ ┌───────────────────────┐ │
│ SHOW UP.                     │ │ M1                    │ │
│ LOG IT.                      │ └───────────────────────┘ │
│ TOGETHER.                    │ ┌───────────────────────┐ │
│ Log a set with one hold…     │ │ M2 … M5               │ │
│ [ LOG IN ]                   │ └───────────────────────┘ │
│ Join with a code             │ JOIN THE CREW.            │
│  (sticky, 100svh)            │ (scrolls)                 │
└──────────────────────────────┴───────────────────────────┘
```
- Two columns inside `--content-max` (1120 px): hero `1fr`, sticky (`top: 0`, `height: 100svh`); right column `--column-max` (480 px) with moments + closing. "What's inside ↓" is hidden (everything is in view). Poster `10rem` (v2: "TOGETHER." at 12rem would be ≈ 605 px, too wide for the hero column).

### 4.5 Landscape phones / short windows (< 500 px tall)

Compact layout. The hero keeps `min-height: 100svh` but may scroll; LOG IN is reached by scrolling. Accepted (rare; the login page behaves the same).

### 4.6 Demo blobs: seeds and look

- **Seeds:** one fixed constant `DEMO_SEEDS` (24 made-up strings) in `src/features/landing/demoBlobs.ts`, e.g. `crew-ada`, `crew-bo`, `crew-cy` … Every seed **contains a hyphen**, which usernames cannot contain (`[a-z0-9_]`, spec 05 §9.3.1), so a demo blob can never be a real member's avatar (§9). No seed is shown as text anywhere.
- **Variety:** blobatar derives hue and shape from the seed (natural hues, spec 01 §8.6). The coder picks the 24 seeds once (locally, signed out) so neighbouring blobs differ clearly in hue; the list then stays fixed (same blobs on every visit).
- **Look:** existing `Avatar` component only, static `<img>` mode, `alt=""`, no `ring` (the chalk ring means "me" in the app). Overlaps are separated by an `outline: 2px solid` in the surface the blob sits on (`--bg` in the hero and closing, `--surface-1` in M3), so no new colour is introduced. No `animate="always"` on this page (keeps it light and calm).
- **Cost:** `@blobatar/react` is already in the entry chunk (Me header), so no new bundle cost; 24 static SVG renders on one page is cheap. Check in the iPhone test that scrolling stays smooth.

---

## 5. Gestures & button alternatives

| Place | Gesture | Alternative |
|---|---|---|
| Whole page | Normal vertical scroll only. No swipe, no pager | – |
| M1 hold demo | Press and hold 0.7 s | **Enter / Space** completes at once (spec 01 §9.7); VoiceOver double-tap-and-hold passes through; a plain tap shows the "hold" hint. It is a demo, so nothing is lost without it |
| "What's inside ↓" | – | It is the button alternative to scrolling down |

No edge gestures (PLAN §6.2), no swipe-back interference.

---

## 6. Animation

All values from `motion.ts` / `tokens.css`; new one-off values in `sequence.landing` (§7.2). GSAP code in `useGSAP` with a scope ref, in `src/animations/landingMotion.ts`. Only `transform`, `opacity` and colour (plus the stroke of one 112 px ring, drawn with the shared `setArc` helper, §6.5). Frequency check (emil-design-eng): the start page is seen rarely, by new or signed-out people, so a short first-time entrance is allowed; anything a returning visitor triggers again (back from `/login`) does **not** animate.

### 6.1 L1 – Hero entrance (first mount per page load)

**Trigger:** first mount of `LandingPage` in this page load, **after `whenSplashLeaving()`** (spec 04 §7). A module-level flag `heroPlayed` is set when it starts.

| t (s) | Element | Properties | Duration | Ease |
|---|---|---|---|---|
| 0 | Brand row (MOVA + blob cluster) + kicker | opacity 0 → 1 (no movement: labels stay calm). The five hero blobs additionally run L7 (§6.9) | `base` 0.24 | `snappy` |
| 0.04 + lineDelays [0, 0.06, 0.10] | Poster lines "SHOW UP." "LOG IT." "TOGETHER." | `yPercent` 100 → 0 inside a clip mask | `slow` 0.40 | `snappy` |
| 0.20 + restDelays [0, 0.05, 0.09] | Subline · LOG IN · link row | opacity 0 → 1, `y` 12 → 0 | `base` 0.24 | `snappy` |

- Everything has landed by ≈ 0.55 s. **Nothing waits for it:** LOG IN is tappable from the first frame (opacity animations do not block pointer events).
- **Clip mask:** each line is `<span class="block overflow-clip">` with `padding-block: 0.08em; margin-block: -0.08em` so Bebas overshoot (O, S, the period) is not cut. The `<h1>` text is plain DOM, no SplitText, so no font measuring is involved and VoiceOver reads "SHOW UP. LOG IT. TOGETHER." as one heading.
- `clearProps: 'opacity,transform'` at the end.
- **No double intro:** the start page never shows a big "MOVA" wordmark (that is the splash's job). On a slow cold load the splash word recedes (spec 04 §6.2) while the poster lines rise behind it, the same handoff as the login page A1. On a fast load only the empty dark layer dissolves.
- **Reduced motion:** all three groups opacity 0 → 1, `fast` 0.16, no delays, no mask travel.

### 6.2 L2 – Return visit

Back from `/login` or `/signup`, or a second mount in the same page load (`heroPlayed` is true): **no entrance**, everything is shown at once. A reload starts a new page load, so the entrance plays again (that is how to review it).

### 6.3 L3 – Moment reveal on scroll

| | |
|---|---|
| Trigger | One `IntersectionObserver` for the five cards + the closing section, `threshold: 0.2`, `rootMargin: '0px 0px -10% 0px'`; each target is revealed **once**, then unobserved. Observation starts after `whenSplashLeaving()` |
| Properties | card opacity 0 → 1, `y` 16 → 0 |
| Duration / ease | `base` 0.24 / `snappy` |
| Several at once | targets that intersect in the same callback (tall screens, expanded) stagger by DOM order with `revealDelays` [0, 0.05, 0.09, 0.12, 0.14, 0.15] (non-uniform) |
| Initial state | set in `useGSAP` before first paint (`gsap.set`), so there is no flash of visible-then-hidden cards |
| Reduced motion | opacity only, `fast`, no stagger |
| No IntersectionObserver | cards are shown at once (no hidden state is set) |

### 6.4 L4 – Weekly ring (M2)

The ring mounts with `value={0}` and switches to `2/3` when M2 is revealed. That runs ProgressRing's existing value-change tween (`slow` 0.4 s, `snappy`, spec 01 §8.5), starting together with the card's fade. Reduced: drawn instantly (existing component behaviour). No loop, no replay.

### 6.5 L5 – Hold demo (M1)

A light component of its own, `HoldDemo` (`src/features/landing/HoldDemo.tsx`), that **looks and feels** like spec 01 §9 but logs nothing and does not use MorphSVG (Q6).

> **Amended after review 11 (2026-12-22, released in v1.2.0):**
> 1. **Touch action (review S2):** the demo button uses `touch-action: pan-y` (Tailwind `touch-pan-y`), **not** `none`. On a scrolling page a `touch-none` disc would trap the page's main gesture. A vertical finger move starts native scrolling, iOS fires `pointercancel`, and that runs the normal cancel path (Release early, no tap hint). Holding still works. `pan-y` also disables double-tap zoom; `user-select: none` and `-webkit-touch-callout: none` still block the loupe and callout. The real `HoldToLogButton` stays `touch-none` (spec 01 §9.5 unchanged).
> 2. **Ring drawing (review deviation 1):** the ring fill is drawn with the existing `setArc(el, fraction)` helper (`src/animations/arc.ts`, also used by `ProgressRing` and the real button), with GSAP tweening a plain `progress` value 0 → 1. No DrawSVG. Wherever this section says "DrawSVG `0% x%`", read `setArc` with fraction `x / 100` (e.g. `0% 100%` = 1, `0% 15%` = 0.15, `0% 0%` = 0). Durations and eases are unchanged.

**Geometry:** exactly spec 01 §9.2 (112 × 112 button, 88 px disc `--surface-2`, track r 52 `--surface-3` stroke 4, fill ring path from 12 o'clock in `--primary-text`, "LOG" `type-display-s`, check path `M38,57 L51,70 L75,44` stroke 7 `--primary-ink`, starting at opacity 0). Helper "HOLD TO LOG" `type-label` `--text-mid` 12 px below.

**States:** `idle → holding → done → (auto reset) → idle`; `holding → releasing → idle`. `data-state` on the button.

| Moment | Properties | Duration | Ease | Reduced motion |
|---|---|---|---|---|
| Press | scale 1 → 0.96, then → 0.92 over the rest of the hold; disc `--surface-2` → `--surface-3`; ring `setArc` progress current → 1 | `press` 0.1, then `hold` − `press`; disc `press`; ring `(1 − progress) × hold` | `snappy`, then `linear`; ring `linear` | no scale; disc colour and ring fill stay (the fill is information, spec 01 §7.3) |
| Release early (also a vertical move / `pointercancel`) | ring progress → 0; scale → 1; disc → `--surface-2` | `sequence.holdToLog.release` 0.2; disc `fast` | `snappy` | ring + colour only, `fast` |
| Tap (< 25 %) | helper turns `--text-hi` for `sequence.holdToLog.tapHint` (1.2 s) | colour `fast` | `ease.color` | same |
| Complete | label "LOG" opacity → 0 (`labelOut` 0.12); ring opacity → 0 (`labelOut`); disc → `--primary` (`fast`); check opacity 0 → 1 and scale 0.9 → 1 (`base`); button scale 0.92 → 1.06 (`pop` 0.18) → 1 (`settle` 0.32) | as listed | `snappy`; settle `bouncy` (rare, first-time moment) | colour + opacity only, `fast`, no scale |
| Auto reset after `sequence.landing.demoReset` (1.2 s) | check opacity → 0 (`fast`); disc → `--surface-2` (`base`, `soft`); ring progress set to 0 while invisible, then opacity 1; label opacity → 1 (`fast`, delay `labelInDelay` 0.08) | as listed | as listed | opacity/colour only |
| First reveal hint (once per page load, only if untouched) | ring progress → 0.15 then back to 0 | `fast`, then `release` 0.2 | `snappy` | **none** |

- Completion is **chalk only**, never gold (spec 01 §9.4 C colour rule).
- Input handling copies spec 01 §9.5: primary pointer only, `setPointerCapture`, > 10 px movement cancels, `pointercancel` / `visibilitychange` hidden / window `blur` cancel, `user-select: none`, `-webkit-touch-callout: none`, **`touch-action: pan-y`** on the button (amended, see the note above; vertical move → `pointercancel` → cancel), `contextmenu` prevented, presses during `done` ignored, unmount kills all tweens (`useGSAP` cleanup).
- Keyboard (spec 01 §9.7): Enter/Space non-repeat keydown → ring fills in `fast` then Complete; clicks with `event.detail === 0` the same; pointer clicks ignored.
- `aria-label="Try hold to log"`, `aria-describedby` → helper + visually hidden "Press and hold. With a keyboard, press Enter. This is a demo, nothing is saved." A polite live region says "Logged. That's all it takes." on completion. Focus stays on the button.
- No haptics (iOS has none, spec 01 §9.6), no storage, no network.

### 6.6 L6 – Record moment (M4)

When M4 is revealed: the badge goes opacity 0 → 1 and scale `badgeScale` 0.9 → 1 (`base`, `snappy`), and the "82.5" value changes colour from `--text-hi` to `--accent` (`fast`, `ease.color`), both starting `goldAfter` 0.08 s after the card's reveal starts. This mirrors the real PR moment: the number lands in chalk, then turns gold. Plays once. Reduced: badge opacity only (`fast`), colour change kept.

### 6.7 Links, buttons and the scroll cue

- **LOG IN / JOIN WITH A CODE** are React Router `<Link>`s that look exactly like `Button primary l` / `secondary l`, including the existing `pressable` press feedback (scale 0.97 / colour under reduced motion, spec 01 §8.1). New helper: `buttonClass(variant, size)` exported from `Button.tsx` (the same class strings it uses today), used by a small `ButtonLink` component. No `replace`.
- Text links: underlined `type-body-m` `--text-mid`, 48 px tall (spec 05 §9.0 style), push navigation.
- **"What's inside ↓"**: a `<button>` that calls `scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' })` on the `#inside` heading and then focuses it (`preventScroll: true`). Hidden on expanded.
- Leaving for `/login` has **no exit animation**: the login page's own A1 entrance (unchanged) is the transition. An extra fade would only delay the tap.

### 6.8 Not animated, on purpose

The blobs themselves (no living `animate="always"` blobs, no drifting, no hover wobble; their only motion is the one-time L7 pop), Wrapped segments (M5), the closing section's content beyond its L3 reveal, hover on cards (they are not pressable), anything looping or ambient. No moving grain. Nothing autoplays after the entrance.

### 6.9 L7 – Blob pop (v2)

The blobs arrive like people joining, once per group, never again.

| Group | Trigger | Properties | Duration / ease | Order |
|---|---|---|---|---|
| Hero cluster (5) | with L1 group 0 (after `whenSplashLeaving()`), only on the first mount per page load (`heroPlayed`) | opacity 0 → 1, scale `blobScale` 0.9 → 1 (`transform-origin: center`) | `base` / `snappy` | left to right, `blobDelays` |
| M3 crowd (14) | when M3 is revealed (L3), starting `blobsAfter` after the card's reveal starts | same | `base` / `snappy` | by a fixed shuffled index list (not left to right, so it reads as a crowd gathering), `blobDelays`; blobs beyond the list reuse the last value |
| Closing row (5 + empty) | with the closing section's L3 reveal, `blobsAfter` later | same for the 5 blobs; the empty "+" circle fades in last (opacity only) | `base` / `snappy` | left to right, empty circle last |

- `blobDelays` is non-uniform and short so the whole crowd is done in about 0.5 s: `[0, 0.03, 0.05, 0.07, 0.09, 0.11, 0.13, 0.15, 0.17, 0.19, 0.21, 0.23, 0.25, 0.26]`.
- Never from scale 0 (emil-design-eng); no bounce (frequent-enough scroll content, keep it calm).
- Return visit (L2): all blobs shown at once.
- **Reduced motion:** opacity only, `fast`, no stagger (the whole group fades together).

---

## 7. Tokens

### 7.1 Type: `display-poster` (new)

| Token / utility | Compact | Medium | Expanded |
|---|---|---|---|
| `--fs-display-poster` (tokens.css, stepped like `--fs-display-title`) | `min(7rem, 26vw)` (97.5 px at 375, 83 px at 320, 112 px at 430) | `10rem` | `10rem` (v2, see the width check below) |
| `@utility type-display-poster` (typography.css) | Bebas, `font-size: var(--fs-display-poster)`, line-height **0.82**, tracking −0.01em, 400, uppercase, `font-synthesis: none`, `text-box: trim-both cap alphabetic` (same recipe as `type-display-hero`) | | |

Width check (v2 headline): the longest line "TOGETHER." is about 3.15 em wide in Bebas:
- ≈ 307 px at 375 (column 335), ≈ 262 px at 320 (column 280), ≈ 353 px at 430 (column 390): fits, but tight at 320.
- Medium 10rem ≈ 504 px (column 720); expanded 10rem ≈ 504 px in the hero column (≈ 600 px). 12rem would be ≈ 605 px and too wide, hence 10rem on expanded.
- Coder verifies on device; no line may wrap. If "TOGETHER." wraps at 320 px, lower the compact vw factor to `25vw` (token-only change), never the copy.

### 7.2 Motion: `sequence.landing` (new, in `motion.ts`)

```ts
landing: {
  enterY: 12, // L1: subline / actions travel in px
  linesAfter: 0.04, // L1: poster lines start after the brand row
  lineDelays: [0, 0.06, 0.1], // L1: the three poster lines (non-uniform)
  restAfter: 0.2, // L1: subline and actions start this long after the entrance starts
  restDelays: [0, 0.05, 0.09], // L1: subline, LOG IN, link row
  revealY: 16, // L3: card travel in px
  revealDelays: [0, 0.05, 0.09, 0.12, 0.14, 0.15], // L3: cards revealed together (non-uniform)
  nudge: 0.15, // L5: first-reveal hint, share of the ring
  demoReset: 1.2, // L5: the check stays this long before the demo resets
  badgeScale: 0.9, // L6: NEW RECORD start scale (with opacity 0)
  goldAfter: 0.08, // L6: gold colours in after the reveal starts
  blobScale: 0.9, // L7: blob start scale (with opacity 0)
  blobsAfter: 0.06, // L7: crowd / closing blobs start this long after their card's reveal starts
  blobDelays: [0, 0.03, 0.05, 0.07, 0.09, 0.11, 0.13, 0.15, 0.17, 0.19, 0.21, 0.23, 0.25, 0.26], // L7 (non-uniform)
},
```
Reused: `duration.*`, `ease.*`, `sequence.holdToLog.{release,labelOut,pop,settle,labelInDelay,tapHint}`. No new CSS duration tokens.

Colours: only existing tokens. Gold: `--accent` / `--accent-ink` in M4 only.

---

## 8. States & edge cases

| Case | Behaviour |
|---|---|
| Signed in, opens `/` | `Navigate /today` before anything renders; the landing chunk is never loaded |
| Signed in on another tab while the start page is open | Supabase syncs storage → `SIGNED_IN` → state `signedIn` → `SignedOutOnly` navigates to `/today`. Members never stay on it |
| Signed out, opens `/today` (bookmark) | → `/` start page (Q2) |
| Signed out, opens `/crew/member/x` | → `/login?next=…` as today (Q2) |
| Logs out | → `/login` as today (Q3) |
| Session ended by itself | → `/login` with "You were logged out." as today |
| `/?invite=K7MQ4XRT` | → `/signup?invite=K7MQ4XRT` (replace); sign-up normalizes the code |
| `/?next=…` | Ignored (the start page reads no `next`; no open redirect surface) |
| Back from `/login` | Start page at once, no entrance (L2), scrolled to the top |
| Not configured (no env vars) | `NotConfiguredScreen`, as for login |
| Offline cold start, chunk not cached | Existing chunk-error state (spec 10 §3.4): TRY AGAIN |
| Tab left open across a deploy, then LOG IN | Login lives in the **same** chunk as the start page (already loaded), so it opens without a download |
| Hold demo: scroll starts on the disc | > 10 px movement cancels, the page scrolls (spec 01 §9.5) |
| Hold demo: long-press | No callout, loupe or selection (§6.5) |
| Reduce Motion switched mid-visit | `useReducedMotion` is reactive; running entrances finish, later ones use the reduced path |
| Increase Contrast | Grain off and `--text-low` lifted (existing tokens) |
| 320 px wide | Poster 83 px, "TOGETHER." fits (≈ 262 of 280 px), hero fits in the viewport; the hero blob cluster (≈ 96 px) still fits next to "MOVA" |
| Blobatar fails to render a seed | `Avatar` shows its plain `--surface-3` circle; the layout does not move (fixed sizes) |
| Very tall / wide screens | Several cards reveal together with the non-uniform stagger; one gold element only |
| Wrapped wording outside December | "Every December…" is true all year; no date logic |
| JS disabled | Existing `<noscript>` line (spec 04 §8) |
| bfcache restore | Page shown as left; no entrance (flag is set) |

---

## 9. Privacy & security (RLS)

- The start page is public and anonymous. It makes **no Supabase request** of any kind: no crew counts, no "X friends trained this week", no names, no avatars of members. Nothing from spec 08 is exposed.
- All numbers (2/3, 82.5 kg, 52 workouts) are fixed illustrations in the component. Nothing is presented as a real person: no names or usernames at all.
- All 24 demo blobs come from the fixed made-up `DEMO_SEEDS` list (§4.6). Every seed contains a hyphen, which usernames cannot contain (`[a-z0-9_]`, spec 05 §9.3.1), so a demo blob can **never** be the avatar of a real member. Seeds are never shown as text.
- No `next` parameter is read or forwarded by the start page. The `invite` forward passes the value through `encodeURIComponent` into a fixed path; sign-up validates it on the server (hook + trigger, unchanged).
- RLS: unchanged, no new tables, functions or grants.

---

## 10. Accessibility

- One `<main>`; the hero is its first part; one `<h1>` ("SHOW UP. LOG IT. TOGETHER."), `<h2>` for "WHAT'S INSIDE" and "JOIN THE CREW.", `<h3>` per card. Sections have `aria-labelledby`.
- Document title `MOVA · Train with your crew`.
- Reading / Tab order = visual order: LOG IN → Join with a code → What's inside → hold demo → JOIN WITH A CODE → Log in. Focus rings only after keyboard input (decision 2026-12-16).
- Visual boxes M2–M5 are `aria-hidden="true"`; the title and body carry the meaning. The ring there must **not** announce as a real progressbar: wrap it in the `aria-hidden` box. M1 is a real, labelled button (§6.5). All blob groups (hero cluster, M3 crowd, closing row) are `aria-hidden="true"` with `alt=""`, so VoiceOver never reads 24 empty images.
- Touch targets ≥ 48 px (text links, scroll cue, demo 112 px).
- Contrast from spec 01 §3.4: `--text-mid` on `--bg` / `--surface-1` 7.7 / 7.1; `--text-low` only on `--bg` / `--surface-1`; gold on `--surface-1` 11.6; badge ink on gold 12.6.
- No autofocus. Reduced motion per §6. Dynamic Type stays out (spec 10 later list).

---

## 11. Performance budget (spec 10 §3)

| Budget | Limit |
|---|---|
| Entry chunk | **≤ +0.5 kB gzip** (only `SignedOutOnly` and the `RequireAuth` line) |
| P2: signed-in `/today` cold-load JS | Unchanged within +0.5 kB of 242.8 kB gzip. The landing code must not be in the entry or its static imports |
| Signed-out chunk (`authPages`, now ~6 kB gzip) | **≤ 12 kB gzip** with the start page |
| Assets | No images, video, new fonts or npm dependencies. Visuals are tokens, inline SVG and existing components (`ProgressRing`, `Avatar`, `Card`) |
| GSAP | Only what `lib/gsap` already registers (CustomEase); the demo ring uses `setArc`, not DrawSVG (§6.5 amendment). **No MorphSVG, SplitText, Flip or Draggable** in the landing code |
| Blobs | 24 static `Avatar`s (blobatar already in the entry chunk), no animated blobs |
| Runtime | One IntersectionObserver; no scroll listeners; no `will-change` left on elements; nothing runs after the entrance and reveals |

The PR lists the `vite build` chunk table before/after and the P2 number.

---

## 12. Reviewing the page (no preview route)

There is **no** preview route and no `/dev/ui` link (Q10). To look at the page while being a member: open the staging or production URL in a **private Safari tab** (signed out there), or log out. A reload replays the hero entrance (§6.2).

---

## 13. Files for the coder

| File | Change |
|---|---|
| `src/features/landing/LandingPage.tsx` | New: hero (with the blob cluster), moments, closing with the "your spot" row (§4); `document.title`, `markAppReady()` on mount |
| `src/features/landing/LandingMoments.tsx` | New: the five cards incl. the M3 crew crowd (§4.2) |
| `src/features/landing/demoBlobs.ts` | New: the fixed `DEMO_SEEDS` list (24 made-up seeds with a hyphen, §4.6) |
| `src/features/landing/HoldDemo.tsx` | New: demo button (§6.5) |
| `src/animations/landingMotion.ts` | New: L1/L2 entrance hook with `heroPlayed`, L3 reveal hook, L5 helpers, L6, L7 blob pop (§6.9) |
| `src/features/auth/authPages.ts` | Also export `LandingPage` (one signed-out chunk) |
| `src/features/auth/SignedOutOnly.tsx` | New guard (§3.2) |
| `src/features/auth/RequireAuth.tsx` | `/today` without manual/notice → `/` (§3.2) |
| `src/App.tsx` | `/` route with `SignedOutOnly` + lazy `LandingPage` |
| `src/components/Button.tsx` | Export `buttonClass(variant, size)`; no visual change |
| `src/components/ButtonLink.tsx` | New: router `Link` with button classes |
| `src/styles/tokens.css`, `src/styles/typography.css` | `--fs-display-poster` (stepped), `type-display-poster` (§7.1) |
| `src/lib/motion.ts` | `sequence.landing` (§7.2) |
| `LINKS.md` | New row "Start page" (`/`, signed out only); Today row: "signed in, `/` redirects here"; Login row: "deep links of signed-out visitors land here; `/` and `/today` show the start page" |
| `docs/decisions.md` | Entry in §17 |
| `docs/specs/05-auth-invites.md` | Amendment note at §4.1 pointing to spec 11 §3 (advisor does this after approval) |

**Untouched on purpose:** `LoginPage.tsx`, `SignupPage.tsx` and its steps, `AuthPage.tsx`, `authMotion.ts`, `index.html` / splash, `AuthProvider.tsx`.

---

## 14. Build order

1. **Routing:** `SignedOutOnly`, `RequireAuth` change, `/?invite` forward, a stub `LandingPage` in the `authPages` chunk. Check: signed in never sees it; signed out `/` and `/today` land on it; login and logout flows exactly as before.
2. **Tokens:** `--fs-display-poster`, `type-display-poster`, `sequence.landing`, `buttonClass` + `ButtonLink`.
3. **Hero** static layout on all three tiers + copy; verify the 375 × 548 height budget.
4. **L1 / L2** hero entrance and return visit, reduced path.
5. **Moments + closing** static, layout on all tiers; pick the 24 `DEMO_SEEDS` for clear hue variety.
6. **L3** reveal, **L4** ring, **L6** record, **L7** blob pop.
7. **HoldDemo** (L5) with keyboard, VoiceOver label, edge cases.
8. Measurements: chunk table, P2; staging deploy; iPhone test (§16).
9. Docs: LINKS.md, decisions, spec 05 amendment note. Release 1.2.0 after the user's OK.

Commits, e.g.: `feat(landing): route and gate for signed-out start page`, `feat(landing): hero poster and entrance`, `feat(landing): feature moments and hold demo`, `docs: links and decisions for the start page`.

---

## 15. Acceptance criteria

1. [ ] Signed out, `mova-vm-staging.vercel.app/` shows the start page; the URL stays `/`.
2. [ ] Signed out, `/today` lands on `/` (replace); `/crew/member/<x>` still lands on `/login?next=…`.
3. [ ] Signed in, `/` goes to Today with **no frame** of the start page, and the Network panel shows no request for the signed-out chunk.
4. [ ] LOG OUT still lands on `/login`; a session that ended by itself still shows "You were logged out." on `/login`.
5. [ ] `/login` and `/signup` are pixel- and behaviour-identical to 1.1.0 (same entrance, errors, Keychain, invite flow).
6. [ ] LOG IN opens `/login`; browser back / iOS edge swipe returns to the start page without an entrance.
7. [ ] `/?invite=k7mq4xrt` opens `/signup?invite=k7mq4xrt` and the invite check runs.
8. [ ] At 375 × 548 the hero fits: poster on three lines, LOG IN fully visible without scrolling. At 320 px no poster line wraps.
9. [ ] Exactly one chalk-filled control on the page (LOG IN). Gold appears only in M4.
10. [ ] Hero entrance (L1) starts only when the splash starts leaving, lasts ≤ 0.6 s, LOG IN is tappable during it; no big "MOVA" wordmark appears after the splash.
11. [ ] Cards reveal once on scroll (L3); several visible at once stagger non-uniformly; nothing reveals again on scrolling back.
12. [ ] M2 ring draws from 0 to 2/3 once when revealed; M4 number turns gold after landing and the badge pops in once.
13. [ ] Hold demo: 0.7 s hold completes in chalk with a check; early release snaps back in 0.2 s; tap shows the hint; scrolling from the disc cancels; long-press shows no iOS callout; Enter/Space completes; it resets after 1.2 s; nothing is stored or sent.
14. [ ] Reduced Motion (iOS and DevTools): no translate, scale, mask travel or nudge anywhere; opacity / colour only; ring fills stay as information.
15. [ ] VoiceOver: reads the h1 as "Show up. Log it. Together.", headings in order, M2–M5 visuals and all blobs are silent, the demo is "Try hold to log, button" with its hint, live region speaks on completion.
16. [ ] No Supabase request from the start page (Network panel, signed out).
17. [ ] Entry chunk ≤ +0.5 kB gzip; P2 unchanged (± 0.5 kB); `authPages` chunk ≤ 12 kB gzip; no new dependency, image or font.
18. [ ] Only token colours, type utilities and motion values (no literals besides layout px stated here).
19. [ ] Blobs: 5 in the hero brand row, 14 in the M3 crowd (mixed sizes, overlapping, clearly different hues), 5 + one empty "+" circle in the closing; all from `DEMO_SEEDS` (each with a hyphen); each group pops in once (L7), opacity only under reduced motion; no animated blobs. There is **no** `/dev/landing` route and no link in `/dev/ui`.
20. [ ] Medium: 2-column cards, M5 full width, actions ≤ 400 px wide. Expanded: sticky hero left, cards right, no scroll cue.
21. [ ] LINKS.md and decisions.md updated.

---

## 16. iPhone test checklist (staging, Safari)

Sign out first (Me → Profile → LOG OUT), or use a private tab.

- [ ] T1 Open `mova-vm-staging.vercel.app` → start page, no white flash, poster rises once after the dark splash.
- [ ] T2 Cold open on mobile data → if "MOVA" splash appears, it fades and the poster follows; no second "MOVA" intro.
- [ ] T3 LOG IN visible without scrolling (also with both Safari toolbars expanded).
- [ ] T4 Tap LOG IN → login exactly as before → edge swipe back → start page, no replay.
- [ ] T5 "Join with a code" → sign-up code screen; back works.
- [ ] T6 "What's inside ↓" scrolls smoothly to the cards.
- [ ] T7 Scroll: each card fades up once; headline reads "SHOW UP. LOG IT. TOGETHER." and no line wraps; ring draws to 2/3; record number turns gold; only one gold thing on screen.
- [ ] T8 Hold demo: hold → check; let go early → snaps back; quick tap → "HOLD TO LOG" lights up; start a scroll on the disc → page scrolls; long-press → no iOS menu.
- [ ] T9 Rotate to landscape → readable, LOG IN reachable by scrolling.
- [ ] T10 Settings → Accessibility → Motion → Reduce Motion on → reload: only fades, no movement; hold demo still fills.
- [ ] T11 VoiceOver quick pass: headline, buttons, demo label, silence on the pictures.
- [ ] T12 Log in → Today. Open `mova-vm-staging.vercel.app/` again → Today directly, start page never flashes.
- [ ] T13 Log out → `/login` (as before).
- [ ] T14 Blobs: the colourful cluster next to MOVA on the first screen; the crew card fills with a little crowd of blobs once; the closing row ends with an empty "+" spot; scrolling stays smooth.
- [ ] T15 Increase Contrast on → no grain, text readable.

---

## 17. `docs/decisions.md` entries (for the coder to add with the implementation)

> - 2026-12-22 – Spec 11 (start page) approved v2 by the user: direction B "Poster + moments" with more Blobatars; Q1–Q4, Q6–Q9 as recommended; Q5 alternative headline; Q10 no preview route.
> - 2026-12-22 – **Start page for signed-out visitors** (spec 11): `/` shows a poster hero ("SHOW UP. LOG IT. TOGETHER.", kicker "WORKOUTS WITH FRIENDS", LOG IN as the only chalk button, "Join with a code") and five illustrated moments (hold-to-log demo, chalk goal ring, crew crowd of blobs, the only gold: a record, Wrapped), then an invite-only closing with a "your spot" blob row. Signed in, `/` still goes to Today; signed-out `/today` goes to `/`; deep links, logout and "session ended" still go to `/login`; `/?invite=` forwards to sign-up. `/login` and `/signup` are unchanged.
> - 2026-12-22 – Start page technique (spec 11): lives in the signed-out lazy chunk (`authPages`), makes no Supabase calls and shows no member data; 24 static demo Blobatars from a fixed made-up seed list, every seed with a hyphen so it can never match a username; no images, no new dependencies, no MorphSVG (own light hold demo, landing only). Entrance plays once per page load after the splash starts leaving; blobs pop in once per group; reduced motion = opacity only.
> - 2026-12-22 – Gold on the start page only on its records card; its goal ring stays chalk. This concerns only the start page's illustrations; the signed-in app is unchanged (spec 11 Q7).
> - 2026-12-22 – No preview route for the start page (no `/dev/landing`, no `/dev/ui` link); it is reviewed signed out or in a private tab (spec 11 Q10). No link preview image for now (Q8).
