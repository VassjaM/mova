# Spec 09 – Wrapped (Phase 7)

> Status: **Approved v2 (user, 2026-12-21).** All questions in §0 are decided.
> Author: advisor · Date: 2026-12-21 · Branch: `feature/wrapped` (from `staging`)
>
> **v2 changes (user answers):** Wrapped exists **only from 1 December to 31 January**, enforced on the server, with **no year in the URL** and no access to past years; client caches are purged outside the window (Q2, §3, §9.0, §11). Members below the 3-workout minimum get a clearly marked **demo Wrapped** with sample data (Q3, §6.8). **Share as image is in phase 7** (Q8, §6.7). The entry card moves from Me to **Today** (Q9, §6.5).
> Sources: PLAN.md §1, §2 ("Later: Wrapped"), §4.2 (gold = Wrapped highlights), §4.4 (`display-hero` for Wrapped), §9.1 (`get_wrapped_stats(year)`), §10, §11 (engine), §12 (`wrapped/` folder), §14 (row 7) · `docs/NEXT.md` ("Next step: phase 7") · `docs/decisions.md` · specs 01 (§3.2.2 gold budget, §4 grain, §5.3 type scale, §7 motion, line 778: Wrapped variety comes from motion and layout, not hue), 02 (§4 gesture constants, §6 sheets), 03 (§3 tiers), 06 (§0.1 P3: `logged_at` is never shown while times are off; §8.1 body weight privacy; §9.4 number format), 07 (§7.2 goal history, §7.6 `recent_records`, Q4 streaks "later", weekly not daily), 08 (§0 Q1 no ranking, Q5 no all-time totals, Q12 reciprocity, §4.0 copy rules, §7.1 lifted weight only, §8.3 P1–P7) · `supabase/migrations/20261217000400…20261221000600` · `src/App.tsx`, `src/app/sheets.ts`, `src/lib/motion.ts`, `src/lib/gsap.ts`, `src/lib/cacheStore.ts`, `src/lib/format.ts`, `src/styles/tokens.css`, `src/styles/typography.css`, `src/animations/{gesture,useHorizontalSwipe,useReducedMotion}.ts`, `src/components/{RollingNumber,Avatar,Button,Card,BarChart}.tsx`, `src/features/me/MePanel.tsx`, `src/features/today/TodayPanel.tsx`, `src/features/stats/reveal.ts`, `src/features/dev-ui/*`, `wrapped/.gitkeep`.
>
> **Also in this spec:** a small, separate side fix for the admin's Invites sheet (§22: clear used invites of deleted accounts, and expired / revoked ones). It is independent of Wrapped and is built as the last step of this phase.
>
> **Hard constraints (already decided, not open):** mobile first; every gesture has a visible button alternative; every animation has a reduced-motion fallback; colors, type and motion only from tokens; **kg only**; English code and copy. Anything that shows or compares other members follows spec 08: no ranking of people, reciprocity (a non-sharing member sees nothing of others), lifted weight only, never body weight, private members excluded from totals. The phase is **done when Wrapped runs with fake data** (PLAN §14).

---

## 0. Answers (user, 2026-12-21)

All questions are **decided**. "As recommended" means the recommendation in §0.1 stands; otherwise the **Decision** column holds the user's answer and overrides the recommendation kept in §0.1 for the record. The spec body is written for these decisions.

| # | Topic | Decision | Sections |
|---|---|---|---|
| Q1 | Real data in phase 7 | **As recommended:** preview with fake data first (the "done" milestone), the real route, SQL and entry card as the last Wrapped step | §1, §9, §16 |
| Q2 | Availability | **Changed: only from 1 December to 31 January** (local date), for the year that is ending (December → this year, January → last year). **Outside the window Wrapped does not exist:** the route shows "not available", **past years are not reachable** (there is no year in the URL), and **both RPCs refuse** outside the window (server-side, §9.0). Nothing about a Wrapped is stored on the server; everything cached on the device is **purged outside the window** (§11) | §3, §6.4, §9.0, §11, §13 |
| Q3 | Minimum data + "a preview for this year" | **3 workouts, as recommended.** Plus the user's wish "für dieses Jahr eine Vorschau bauen". **Advisor interpretation (please confirm on review):** a member whose real year is below the minimum opens a **demo Wrapped** from the same Today card: the real player with **sample data from `fixtures.json`**, marked **DEMO · SAMPLE DATA** on every slide, with no crew slide and no sharing. In 2026 this is what almost everyone will see. The unlisted `/wrapped/preview` stays the maintainer's tool | §6.4, §6.8, §13 |
| Q4, Q5, Q6, Q7, Q10, Q11 | – | **As recommended** (lifted kg only; no time of day; one cooperative crew slide; no autoplay, manual only; weekly streak ≥ 4; v1 slides and copy) | see §0.1 |
| Q8 | Share as image | **Changed: in phase 7.** Every slide of a real Wrapped can be shared as a PNG (iOS share sheet, download fallback). Every image shows **"MOVA"** and the **reviewed year** (from the data, never a literal). Approach: §6.7 (own Canvas 2D renderer, **no new dependency**) | §6.7, §8, §10.2, §12 |
| Q9 | Entry point | **Changed: a card on Today** (not Me), shown **only while Wrapped is available** (1 Dec – 31 Jan) and gone automatically outside the window | §6.5 |
| Q12, Q13, Q14 | Invites side fix | **As recommended:** hard delete through RLS; deleted-account, expired and revoked invites only (never open invites or invites of existing members); two-tap confirm | §22 |

### 0.1 Original questions and recommendations (v1, for the record)

| # | Topic | Question | Recommended default | Why | Affects |
|---|---|---|---|---|---|
| Q1 | **Real data in phase 7** | Should phase 7 also ship the real Wrapped (SQL function, `/wrapped/:year`, Me card), or only the engine + preview with fake data? | **Both, in this order:** the preview with fake data comes first and is the "done" milestone; the real-data part (one migration, one route, one card) is the last build step of the same phase | The real part is small once the engine exists, and it is December now. If time runs short, the real part can move to phase 8 without touching the engine | §1, §9, §16 |
| Q2 | **When is Wrapped available** | When can a member open their Wrapped, and when does the entry card show? | The **Me card** shows from **1 December to 31 January** (local date) for the year that is ending. The route `/wrapped/<current year>` opens from 1 December; earlier it says when it opens. **Past years stay reachable by URL** at any time | Keeps the December surprise; January catches people who missed it; nothing is lost later | §3, §6.5, §13 |
| Q3 | **Minimum data** | How many workouts does a year need for a Wrapped? | **3 workouts in the year** (`rules.minWorkouts` in `slides.json`, so it can be changed without code). Below it: no Me card; the route explains it in one sentence | With 1–2 workouts most slides would be empty and the story would feel thin. Note: real tracking only starts now, so a real **2026** Wrapped will be small or absent; the first full one is December 2027. The preview is the demo for 2026 | §4.1, §6.4, §13 |
| Q4 | **Which kg number** | Personal "kg" on Wrapped: lifted weight only (as on Crew), or volume incl. body weight (as on Me)? | **Lifted weight only** everywhere in Wrapped (weight × reps, extra weight × reps), labelled "KG LIFTED", with the footnote "Lifted weight only." Bodyweight training shows through **total reps** instead | Wrapped is made to be shown around (screenshots). With no body weight in any Wrapped function the privacy check stays trivial (§10), and the crew slide uses the same number, so two different "kg" never appear in one story | §4.6, §9.2, §10 |
| Q5 | **Time of day** | PLAN's example has an "early bird" slide (earliest workout time). Use time of day? | **No time-of-day slides.** Use **weekday** and **month** patterns instead ("Your day: Tuesday") | Spec 06 §0.1 P3 promised that the hidden per-set timestamp is never shown while times are off (the default), and workouts have no start time by default | §4.6, §9.2 |
| Q6 | **Crew slide** | May Wrapped show anything about the crew? | **One cooperative slide**, only if **you share** (reciprocity) and **at least 3 sharing members** trained that year: "Together, the crew trained more than 410 times and lifted more than 1 204 000 kg." Totals **rounded down** (workouts to 10, kg to 1 000), **no names, no ranking, no "your share" or percentages** | Celebrates the group without comparing people (spec 08 Q1). The ≥ 3 rule and the rounding stop anyone from working out one person's numbers from the total (§10.2) | §4.6, §9.3, §10 |
| Q7 | **Autoplay** | Should slides advance by themselves after a few seconds (like Instagram stories)? | **No autoplay.** The member moves on with a tap, a swipe, the › button or the keyboard | People read at different speeds; autoplay needs a pause control (WCAG 2.2.2) and a hold-to-pause gesture; without it the player is simpler and calmer | §6.1, §7, §12 |
| Q8 | **Share as image** | Export a slide as an image (share sheet)? | **Not in phase 7.** Screenshots work; each slide carries a small "MOVA · 2026" mark so a screenshot is recognisable | Image export (canvas rendering of fonts, grain and animations) is its own project; fits phase 8 or later | §1, §6.1 |
| Q9 | **Entry point** | Where does the real Wrapped start? | **Only a card on Me** (top of the panel, during the window of Q2). Nothing on Today or Crew | Today stays about training; Crew stays about the week; Me is "your stuff" | §6.5 |
| Q10 | **Streak in Wrapped** | Streaks are "later" for the app (spec 07 Q4). May Wrapped show the longest streak of the year? | **Yes, as a weekly streak** (consecutive weeks with at least one workout), only when it is ≥ 4 weeks, never daily, never "broken" | A one-time fact, positive only; weekly matches the research note of spec 07 §19.4 and needs no schema change | §4.6, §9.2 |
| Q11 | **Initial slide catalog and copy** | Approve the v1 slides and their English copy (§4.6)? | **Approve as written.** Copy can be changed later in `wrapped/slides.json` without code | The engine is the deliverable; content is maintained in JSON on purpose (PLAN §11.3) | §4.6 |
| Q12 | **Side fix (§22): delete or hide** | Should clearing an invite **delete** the row, or keep it and only hide it? | **Delete the row** (hard delete, admin only, through RLS) | No schema change. Security stays intact: a deleted code is "unknown" and is rejected at sign-up like any wrong code, so it can never be redeemed. A hidden-row variant would need a new column and filters for no real benefit in a friends app | §22.2, §22.3 |
| Q13 | **Side fix: what can be cleared** | Only used invites of deleted accounts, or also expired and revoked ones? | **Used invites of deleted accounts + expired + revoked.** Never an **open** invite (revoke it first) and never a used invite of an **existing** member (that row is the record of who joined with which invite) | Test accounts produce both kinds of clutter (a used row after deletion, expired/revoked codes); the remaining rows stay meaningful | §22.2, §22.4 |
| Q14 | **Side fix: confirmation** | One tap or two taps to clear? | **Two taps**, the same pattern as REVOKE ("TAP AGAIN TO REMOVE", 3 s): one button per deleted-account row, plus "REMOVE ALL" for the deleted accounts when there are 2 or more, and "CLEAR HISTORY" for expired and revoked | Deleting cannot be undone; the existing two-tap pattern is known and safe. No swipe-to-delete (spec 05: destructive and rare actions get a visible button) | §22.4, §22.5 |

---

## 1. Goal & scope

**Goal:** from 1 December to 31 January every member can open a short, animated story of their training year: big numbers, their favourite exercises, their records, their rhythm, and one moment for the crew. It builds itself from data plus a maintained JSON config (`wrapped/slides.json`, `wrapped/themes.json`), so a new slide is a JSON entry, not code (PLAN §11). Each person gets their own selection, wording and motion style, chosen by a seeded random generator (seed = user id + year), so a reload shows exactly the same Wrapped. A preview page with fake personas and a "new seed" button lets the maintainer check every slide on the iPhone.

**Done when (PLAN §14):** "Wrapped with fake data runs". Concretely: `/wrapped/preview` on the iPhone plays a full Wrapped for each fake persona; NEW SEED changes wording, slide choice and theme; every layout renders and animates (and has its reduced-motion version); tap, swipe, buttons and keyboard all navigate; the selection report explains why each slide is in or out; the config validator shows no errors. Additionally (Q1): inside the window a signed-in member sees the Today card and plays their real Wrapped (≥ 3 workouts) or the marked demo (fewer), shares a slide as an image; outside the window the card is gone, `/wrapped` says "not available", the RPCs refuse, and the device holds no Wrapped data.

| In phase 7 | Out of phase 7 |
|---|---|
| Engine (pure TypeScript): conditions, seeded selection, variants, variable filling, plural forms, groups, priority cut, theme pick, selection report | Video, animated GIF, music, sound |
| **Share a slide as a PNG** (Canvas 2D, Web Share API with files, download fallback; Q8) | Sharing in the demo; a whole-story collage image |
| **Availability window** 1 Dec – 31 Jan, enforced in the client and the RPCs; cache purge outside it (Q2) | Archive of past years |
| **Demo Wrapped** with sample data below the minimum (Q3) | |
| `wrapped/slides.json` (slides, comparisons, rules), `wrapped/themes.json`, `wrapped/fixtures.json` (fake personas) | Autoplay, hold-to-pause (Q7) |
| Player: full-screen story with progress segments, tap zones, swipe, ‹ › buttons, keyboard, close | Swipe down to close (✕, Esc and back exist; could come in phase 8) |
| Seven layouts: `intro`, `big-number`, `ranking`, `chart`, `quote`, `badge`, `outro` | Per-person colours (palette F has one hue; variety comes from motion and layout, spec 01) |
| Preview page `/wrapped/preview` (fake data only) with personas, seed, theme, "all slides" mode, reduced-motion switch, slow motion, selection report, validator | Time-of-day slides (Q5), body weight slides, comparisons with named members, crew rankings |
| `get_wrapped_stats(year)` (own data) and `wrapped_crew_stats(year)` (one cooperative crew slide), real route `/wrapped`, Today card (Q1, Q2, Q9) | Push notification "Your Wrapped is ready", banners on Crew or Me |
| Local cache of the stats for instant open and offline replay | Server-side storage of Wrapped results or seeds |

**Data model changes (§9):** **no table or column change.** One migration `20261222000700_wrapped.sql` with two functions: `get_wrapped_stats(int)` (security invoker, own rows only) and `wrapped_crew_stats(int)` (security definer, a fixed set of rounded crew totals). Config lives in JSON files in the repo, not in the database.

**RLS impact (§10):** **no policy changes.** Both functions refuse to run outside the availability window (§9.0). `get_wrapped_stats` runs as the caller, so the existing owner-only RLS limits it to the caller's rows. `wrapped_crew_stats` is the only new cross-member read path; it returns three numbers, enforces reciprocity and a minimum of 3 sharing members, rounds the totals, and never touches body weight (checked by a source scan, Appendix A).

---

## 2. User flows

### 2.1 Maintainer: check Wrapped in the preview (the phase-7 milestone)
1. Open `/wrapped/preview` (unlisted like `/dev/ui`, no login needed, never calls Supabase).
2. The player starts with persona **REGULAR** and its default seed. Tap through: intro, 6–8 data slides, outro.
3. Tap **⚙** (top left) → the controls panel: persona **BEGINNER / REGULAR / BEAST / BODYWEIGHT / EDGE**, seed field + **NEW SEED**, theme (AUTO or forced), mode **STORY / ALL SLIDES**, **Reduced motion** switch, speed **1× / 0.25×**, and below the **selection report** (every slide: shown, or dropped with the reason) and the **validator** (errors in `--danger`, warnings in `--text-mid`).
4. NEW SEED → the story restarts with other variants, maybe other slides of the same group, maybe another theme.
5. ALL SLIDES → every slide of the config in file order, with the persona's values (a slide whose values are missing shows a visible "missing: favoriteExercise" note in preview only), to check each layout and text.

### 2.2 Member: watch your Wrapped (1 Dec – 31 Jan, Q1/Q2/Q9)
1. Today shows a card **WRAPPED · YOUR 2026** (only between 1 Dec and 31 Jan; the year is the reviewed year, §6.5).
2. Tap → `/wrapped` opens full screen (outside the shell, no bottom bar). The stats are usually already cached (the card prefetched them), so the intro plays at once. With fewer than 3 workouts the demo opens instead (§2.3).
3. Intro: avatar, "YOUR 2026", a short line. Tap the right side of the screen or **›** → the next slide slides in; tap the left side or **‹** → back. Swipe left/right works the same way.
4. Data slides, e.g. "87 WORKOUTS · You showed up.", "48 240 KG LIFTED · That's about 32 cars.", the top 5 exercises, the year as 12 month bars with the strongest month in gold, a gold badge "12 NEW RECORDS", "Together, the crew trained more than 410 times."
5. On any slide: **SHARE** (bottom row) → the iOS share sheet with a PNG of this slide ("MOVA" and "WRAPPED 2026" on it) → Messages, Instagram, Save Image… On desktop without file sharing the PNG downloads (§6.7).
6. Outro: four key numbers, "SEE YOU IN 2027", **REPLAY** and **DONE**. DONE (or ✕, Esc, back) returns to Today. The card now says "Watch again."

### 2.3 Demo, not available, offline
- **Fewer than 3 workouts (Q3, demo):** the same Today card opens the **demo**: your avatar and the reviewed year, but **sample numbers** from the fixtures, a **DEMO · SAMPLE DATA** label on every slide, an intro line "A demo with sample data. Your own Wrapped builds itself from 3 workouts.", no crew slide, no SHARE (§6.8).
- **Outside 1 Dec – 31 Jan:** no Today card; `/wrapped` shows "Wrapped is not available right now. It comes back on 1 December." + **BACK**. The server refuses the stats as well (§9.0).
- Offline with a cached Wrapped (inside the window): it plays from the cache. Offline without a cache: "Can't load your Wrapped. Check your connection." + **TRY AGAIN** / **BACK**.

### 2.4 Maintainer: add a slide
1. Add an entry to `wrapped/slides.json` using an existing stat key and layout (§4.1).
2. Open `/wrapped/preview`, check the validator (no errors), use ALL SLIDES and each persona, try a few seeds.
3. Commit (`feat(wrapped): …` or `content(wrapped)`: Conventional Commits only allow the listed types, so use `feat(wrapped): add <id> slide`). A new **stat** additionally needs the SQL function, the stat registry (§5.4) and the fixtures (§4.4).

---

## 3. Routes & navigation

| Path | Element | Auth | Notes |
|---|---|---|---|
| `/wrapped/preview` | `WrappedPreviewPage` | **none** (fake data only, never calls Supabase) | Unlisted, not linked in the app, lazy-loaded (decision 2026-12-16 for `/dev/ui` applies the same way) |
| `/wrapped` | `WrappedPage` | `RequireAuth` | **No year in the URL (Q2):** the year is always the reviewed year of the window (`wrappedYearFor(today)`, §11). Outside the window → "not available" state (§6.4). Real or demo is decided by the data (§6.8) |
| `/wrapped/*` (anything else, e.g. `/wrapped/2025`) | redirect | – | `navigate('/wrapped', { replace: true })`, so no URL ever addresses a specific (past) year |

- Both pages live **outside the shell** (like `/workout`, spec 06 §3.1): no pager, no bottom bar. `/wrapped/preview` is declared before the catch-all.
- **One lazy chunk** for both pages (`React.lazy`, `Suspense fallback={null}`), so Wrapped never grows the main bundle (already > 500 kB, NEXT.md).
- **History:** the current slide is kept in the URL as `?s=<index>` with **replace** (a reload stays on the slide; back leaves Wrapped in one step, not slide by slide).
- **Closing** (✕, DONE, Esc): if the page was opened from inside the app (`location.state.from = 'today'`), `navigate(-1)`; otherwise (direct link, reload) `navigate('/today', { replace: true })`.
- The document does not scroll while Wrapped is open (use `lib/scrollLock.ts`); the player is `position: fixed; inset: 0` with safe-area padding.
- **`LINKS.md`** (coder updates it, §17): new rows **Wrapped** `/wrapped` ("Your year in training, full-screen story with share as image. Only 1 Dec – 31 Jan; a demo with sample data below 3 workouts; otherwise 'not available'") and **Wrapped preview** `/wrapped/preview` ("Fake personas, new seed, all slides, selection report, validator. Unlisted, works all year."); the **Today** row gets "Wrapped card from 1 Dec to 31 Jan".

---

## 4. Config files (`wrapped/`)

All three files are plain JSON in the repo root folder `wrapped/` (PLAN §12). They are imported by the Wrapped chunk (Vite JSON import; the coder adds `wrapped` to the TypeScript project's `include` if needed and treats the imports as `unknown` until validated, §4.5).

### 4.1 `wrapped/slides.json`

Top level:

| Field | Type | Meaning |
|---|---|---|
| `version` | number | Schema version, `1` |
| `rules.minWorkouts` | number | A year needs at least this many workouts for a real Wrapped (Q3: **3**); below it the demo plays (§6.8) |
| `rules.demoPersona` | string | Fixture id used for the demo Wrapped (v1: **`regular`**) |
| `rules.maxSlides` | number | Maximum slides **including** intro and outro (PLAN: **10**) |
| `rules.minSlides` | number | Target minimum including intro and outro (PLAN: **5**). Only a validator warning per persona; the story is **never padded** with filler |
| `slides` | array | The slide catalog, **in story order** (the order in the file is the order on screen) |
| `comparisons` | array | Objects for the `volumeComparison` variable (§4.3) |

A slide:

| Field | Required | Meaning |
|---|---|---|
| `id` | yes | Unique, kebab-case. Also the seed scope of its variant pick |
| `layout` | yes | `intro` \| `big-number` \| `ranking` \| `chart` \| `quote` \| `badge` \| `outro`. Exactly one `intro` (first) and one `outro` (last) per file |
| `conditions` | no | Object `{ "<statPath>": { "<op>": value, … }, … }`; all must hold (AND). Ops: `gte`, `gt`, `lte`, `lt`, `eq`, `exists` (`true` / `false`). A path that is null or missing makes every op false except `exists: false`. Paths may be dotted (`favoriteExercise.sessions`) and arrays have `.length` |
| `priority` | no | `1` (nice to have), `2` (default), `3` (core). Used by groups and the max cut (§5.2) |
| `group` | no | Slides with the same group are alternatives: **at most one** of them is shown (§5.2) |
| `gold` | no | `true` = the layout's highlight element is gold (§6.2). Default `false`. Editorial rule: only for achievements (records, heaviest lift, streak, goals, the chart's best bar) |
| `variants` | yes | 1–6 objects `{ "title": "…", "subtitle": "…"? }`. Templates (§4.2) |
| `value` | `big-number` | Stat path of the hero number (required for `big-number`; a `badge` shows its `badge` template and ignores `value`) |
| `unit` | `big-number` | Label under the hero number, e.g. `"WORKOUTS"`, `"KG LIFTED"`. Template allowed |
| `list` | `ranking` | Stat path of a list: `topExercises` or `topMuscleGroups` |
| `series` | `chart` | Stat path of a series: `monthlyWorkouts` (12) or `weekdayWorkouts` (7) |
| `highlight` | `chart` (optional) | Stat path whose value is the 1-based index of the bar to highlight (`strongestMonth.month`, `favoriteWeekday.isodow`) |
| `badge` | `badge` | Short template inside the medal, e.g. `"{{recordsCount}}"` with `"unit": "RECORDS"` |
| `hero` | `quote` | Template of the big Bebas text, e.g. `"{{favoriteExercise.name}}"` |
| `footnote` | no | Small print template (`type-body-s`, `--text-low`), e.g. `"Lifted weight only."` |

Example (shape only; the full v1 catalog is §4.6):

```json
{
  "version": 1,
  "rules": { "minWorkouts": 3, "minSlides": 5, "maxSlides": 10 },
  "slides": [
    { "id": "intro", "layout": "intro",
      "variants": [{ "title": "Your {{year}}", "subtitle": "Here is how you trained." }] },
    { "id": "total-workouts", "layout": "big-number", "priority": 3,
      "conditions": { "totalWorkouts": { "gte": 1 } },
      "value": "totalWorkouts", "unit": "WORKOUTS",
      "variants": [
        { "title": "You showed up.", "subtitle": "Every one of them counted." },
        { "title": "That's a habit.", "subtitle": "{{trainingDays|day|days}} with training." }
      ] },
    { "id": "total-lifted", "layout": "big-number", "group": "volume", "priority": 2,
      "conditions": { "totalLiftedKg": { "gte": 1000 } },
      "value": "totalLiftedKg", "unit": "KG LIFTED", "footnote": "Lifted weight only.",
      "variants": [{ "title": "Moved.", "subtitle": "That's about {{volumeComparison}}." }] },
    { "id": "outro", "layout": "outro",
      "variants": [{ "title": "See you in {{nextYear}}", "subtitle": "Keep showing up." }] }
  ],
  "comparisons": [
    { "id": "car", "kg": 1500, "one": "car", "many": "cars" }
  ]
}
```

### 4.2 Templates

| Syntax | Result |
|---|---|
| `{{path}}` | The stat formatted by its registry format (§5.4): `int` "48 240" (thin space, spec 06 §9.4), `kg` "82.5", `date` "12 Jan", `month` "March", `weekday` "Tuesday", `duration` "42 min" / "1 h 12 min", `text` as is |
| `{{path\|one\|many}}` | Number + space + the right word: "1 workout", "87 workouts" (English plural only; `int` paths only) |
| Derived variables | `year`, `nextYear`, `name` (display name, else `@username`; preview: the persona's name), `volumeComparison` (§4.3) |

- A template that references an unknown path is a **validator error**. A path that is null for this person makes the variant **unfillable** (§5.2 step 3): MOVA never shows "{{x}}", "null", "NaN" or "undefined".
- Titles are rendered in Bebas (uppercase by CSS), so authors write normal sentence case; subtitles and footnotes are Plus Jakarta Sans. Footnotes are factual labels and are exempt from the banned-word lint.
- **Copy rules** (spec 08 §4 copy rule, applied to Wrapped): never "only", "just", "missed", "behind", "last", "lazy", "inactive", "streak broken"; no comparison with other people. The validator warns on these words (§4.5).
- Length guidance (validator warnings after filling with every persona): title ≤ 40 characters, subtitle ≤ 90, hero text ≤ 32, badge ≤ 6, unit ≤ 18.

### 4.3 `volumeComparison`

`comparisons` entries: `{ id, kg, one, many }`. For a person: eligible = entries with `2 ≤ totalLiftedKg / kg ≤ 500`; one is picked by the seeded generator (scope `comparison`); the count is `round(totalLiftedKg / kg)`; text "about 32 cars". No eligible entry → `volumeComparison` is null (the variant is unfillable; another variant without it may be used). v1 entries (approximate masses, kg): grand piano 400, polar bear 450, small car 1 500, African elephant 6 000, T. rex 8 000, city bus 12 000, blue whale 150 000. Maintainers may add more; `kg` must be > 0.

### 4.4 `wrapped/themes.json`

Palette F has one hue, so a theme varies **motion and layout**, never colour (spec 01, line 778).

| Field | Values | Effect |
|---|---|---|
| `id` | kebab-case | Name in the preview |
| `enter` | `rise` \| `wipe` \| `split` | How titles and subtitles enter (W5, §8) |
| `align` | `start` \| `center` | Text alignment of all slides (left-aligned or centred) |

v1 themes: `{ "id": "rise-center", "enter": "rise", "align": "center" }`, `{ "id": "wipe-center", "enter": "wipe", "align": "center" }`, `{ "id": "split-center", "enter": "split", "align": "center" }`. Amendment (user, 2026-12-22, after the iPhone test): all themes are centered, because left-aligned slides looked off-center. `align: "start"` stays supported in code. Data animations (bars, rows, badge, count-up) are the same in every theme.

### 4.5 `wrapped/fixtures.json` (fake personas)

An array of `{ "id", "name", "username", "userId", "stats": { … } }`, where `stats` has **exactly the shape of `get_wrapped_stats`** (§9.2) including an optional `crew` object. v1 personas:

| id | Character | Purpose |
|---|---|---|
| `beginner` | 5 workouts, 2 months, no records, no goal | The small story; checks that thin data still reads well and that few slides are fine |
| `regular` | ~90 workouts, goal 2–3, 12 records, mixed lifts, crew present | The typical case; default persona |
| `beast` | ~240 workouts, 1 850 000 kg lifted, 60 records, streak 30 weeks | Large numbers (type fitting), every slide condition met (group and max cut) |
| `bodyweight` | ~70 workouts, pull-ups / dips / plank only, lifted 3 400 kg, 9 000 reps, long holds | No heaviest lift, reps instead of kg, `duration` format |
| `edge` | 3 workouts, ties in month and weekday, a 40-character custom exercise name, `crew: null` | Ties → null stats, long names, minimum threshold, no crew |

The persona named by `rules.demoPersona` is also the **demo** for members below the minimum (§6.8), so its numbers must look plausible and contain **no real names or data** (W7). The fixture's `year` is ignored at runtime: the demo always uses the reviewed year of the window.

### 4.6 Validation (`validateConfig`, `parseStats`)

Pure functions, used by the preview (shown in the controls panel) and at runtime:

- **Errors:** invalid JSON shape, duplicate `id`, unknown `layout`, missing layout-required field, missing or misplaced `intro` / `outro`, unknown stat path in conditions / templates / `value` / `list` / `series` / `highlight`, wrong op, `{{a|b|c}}` on a non-`int` path, `maxSlides < 3`, a theme with unknown values, a fixture whose `stats` fail `parseStats`.
- **Warnings:** banned words (§4.2), length guidance exceeded for any persona, a persona below `minSlides`, a slide never shown for any persona.
- **At runtime** an invalid slide is **dropped** (console warning, nothing on screen); an invalid `intro` / `outro` falls back to a built-in minimal intro ("YOUR <year>") and outro (DONE button only). Invalid stats from the server → the error state of §6.4. So a broken JSON edit can never crash the story; the preview makes the error visible before it ships.

### 4.7 v1 slide catalog (Q11)

In story order. Titles are rendered uppercase. "→" marks the hero element.

| id | layout | conditions | group / prio | gold | Content (variants abbreviated) |
|---|---|---|---|---|---|
| `intro` | intro | – | – | no | Avatar, → "YOUR {{year}}"; "Here is how you trained." / "A year of showing up." / "Let's look back." |
| `total-workouts` | big-number | totalWorkouts ≥ 1 | – / 3 | no | → totalWorkouts, unit "{{…\|workout\|workouts}}"; "You showed up." / "That's a habit." |
| `training-days` | big-number | trainingDays ≥ 10 | rhythm / 1 | no | → trainingDays, unit "DAYS WITH TRAINING"; "Day after day." |
| `months` | chart | activeMonths ≥ 3 | rhythm / 2 | yes (best bar) | 12 month bars, highlight strongestMonth; "Your year, month by month." subtitle "{{strongestMonth.month}} was the big one." (variant without subtitle when strongestMonth is null) |
| `weekday` | chart | favoriteWeekday exists | rhythm / 2 | yes (best bar) | 7 weekday bars; "Your day: {{favoriteWeekday.isodow}}." |
| `total-lifted` | big-number | totalLiftedKg ≥ 1 000 | volume / 2 | no | → totalLiftedKg, unit "KG LIFTED", footnote "Lifted weight only."; "Moved." "That's about {{volumeComparison}}." |
| `total-reps` | big-number | totalReps ≥ 500 | volume / 1 | no | → totalReps, unit "REPS"; "Rep after rep." |
| `holds` | big-number | totalHoldSec ≥ 300 | – / 1 | no | → totalHoldSec (duration), unit "HOLDING"; "Steady." |
| `favorite-exercise` | quote | favoriteExercise.sessions ≥ 3 | exercises / 2 | no | → "{{favoriteExercise.name}}"; "Your go-to. {{favoriteExercise.sessions\|session\|sessions}}." |
| `top-exercises` | ranking | topExercises.length ≥ 3 | exercises / 2 | no | Top 5 exercises with sessions; "Your top exercises." |
| `muscle-groups` | ranking | topMuscleGroups.length ≥ 2 | – / 1 | no | Top muscle groups with sets; "Where the work went." |
| `heaviest-lift` | big-number | heaviestLift exists | – / 2 | yes (number) | → heaviestLift.weightKg, unit "KG"; title "{{heaviestLift.exerciseName}}", subtitle "{{heaviestLift.reps\|rep\|reps}} on {{heaviestLift.date}}. Your heaviest." |
| `records` | badge | recordsCount ≥ 1 | – / 3 | yes (medal) | Medal "{{recordsCount}}" unit "RECORDS"; "{{recordsCount\|new record\|new records}}." "Stronger than last time." |
| `streak` | badge | longestWeekStreak ≥ 4 | consistency / 2 | yes (medal) | Medal "{{longestWeekStreak}}" unit "WEEKS"; "{{longestWeekStreak\|week\|weeks}} in a row." "At least one workout every week." |
| `goal-weeks` | badge | goalWeeksMet ≥ 4 | consistency / 2 | yes (medal) | Medal "{{goalWeeksMet}}" unit "GOAL WEEKS"; "Goal met {{goalWeeksMet\|time\|times}}." (never "of n", spec 07 Q3) |
| `first-workout` | quote | firstWorkout exists, firstYear eq true | – / 1 | no | → "{{firstWorkout.date}}"; "Where it started: {{firstWorkout.exerciseName}}." (only in the member's first MOVA year) |
| `crew` | big-number | crew.workouts ≥ 10; split in two slides of group `crew`: `crew-kg` (also crew.liftedKg ≥ 1 000, priority 2, with "and lifted more than … kg") and `crew` without kg (priority 1), so a total never reads "0" | – / 2 | no | → crew.workouts, unit "CREW WORKOUTS", footnote "Crew members who share. Rounded down."; "Together." "The crew trained more than {{crew.workouts}} times and lifted more than {{crew.liftedKg}} kg." |
| `outro` | outro | – | – | no | Recap tiles (§6.2) + "See you in {{nextYear}}" / "Keep showing up." |

With `maxSlides` 10 there are 8 data slides at most; groups (`rhythm`, `volume`, `exercises`, `consistency`) and priorities keep the core (workouts, records) and vary the rest per seed.

---

## 5. Engine (`src/features/wrapped/engine/`, pure, no React)

### 5.1 Seed and random numbers
- **Seed string:** real Wrapped `"<userId>:<year>"`; demo `"demo:<userId>:<year>"`; preview `"fixture:<personaId>:<year>"` until NEW SEED replaces it with a random string (shown in the seed field, editable, so a seed can be reproduced).
- **Generator:** FNV-1a 32-bit hash of `"<seed>|<scope>"` (over UTF-16 code units) seeds a mulberry32 PRNG. Every decision uses **its own scope** (`variant:<slideId>`, `group:<name>`, `cut`, `theme`, `comparison`), so adding or removing one slide never changes the variants of the others.
- Same seed + same stats + same config → **identical** Wrapped (slides, variants, theme, comparison), on every device and reload.

### 5.2 Selection (`buildStory(config, themes, stats, seed) → Story`)
1. **Candidates:** all slides except intro / outro, in file order.
2. **Conditions:** drop slides whose conditions fail (reason `condition: <path> <op> <value>`).
3. **Variant:** order the slide's variants by the `variant:<id>` generator and take the first one whose templates (title, subtitle, unit, hero, badge, footnote) all fill; none → drop (`missing: <path>`).
4. **Groups:** per group keep one slide: highest `priority`; ties → seeded pick (`group:<name>`). The others are dropped (`group <name>: lost to <id>`).
5. **Max cut:** while data slides > `maxSlides − 2`: drop the lowest priority; ties among the lowest → seeded (`cut`) (`over max`).
6. **Order:** file order; intro first, outro last (their variants are picked and filled like the others).
7. **Theme:** seeded pick from `themes.json` (`theme`); the preview may force one.
8. **Result:** `Story = { theme, slides: ResolvedSlide[] (texts filled, numbers resolved), report: { id, status: 'shown' | 'dropped', reason? }[] }`.

The function never throws on content: invalid slides are dropped by the validator first (§4.6).

### 5.3 "All slides" mode (preview only)
`buildAllSlides(config, stats, seed)`: every slide in file order, the first fillable variant, ignoring conditions, groups and the max cut; an unfillable slide renders with its raw template and a preview-only note "missing: <path>".

### 5.4 Stat registry (`stats.ts`)
One table that lists **every stat path, its type and its format** (§9.2). The validator, the template filler and `parseStats` all read it, so a key exists in exactly one place in the client. Adding a stat = SQL + registry + fixtures.

---

## 6. Screens

Only tokens, `type-*` utilities and existing components (`Button`, `Card`, `Avatar`, `RollingNumber` or the summary count-up pattern, `Switch`, `SegmentedControl`, `TextField`). Background `--bg` with the global static grain (no animated grain, PLAN §4.3). Numbers tabular. **Gold:** at most **one gold element per slide**, and only where the slide has `gold: true` (Wrapped counts as a celebration screen in spec 01 §3.2.2, but the per-slide limit keeps gold rare). Gold is never on a button.

### 6.1 Player frame (`WrappedPlayer.tsx`)

> Note (2026-12-23): wide-tier story card, spec 15 §5.8.

```
┌────────────────────────────────────┐
│ ▬▬▬▬ ▬▬▬▬ ▬▬▬▬ ──── ──── ────      │  progress segments
│ MOVA · 2026          [DEMO]    ✕   │  mark (label-s, --text-low) · demo tag (demo only) · close 48 px
│                                    │
│            [ slide stage ]         │  tap zones: left 30 % ‹ · right 70 % ›
│                                    │
│ ‹        3 / 9     [⇪ SHARE]     › │  ghost icon buttons 48 px · label-s --text-mid · share (real only)
└────────────────────────────────────┘
```

| Part | Spec |
|---|---|
| Frame | `fixed inset-0`, safe-area padding. Content column `max-width: var(--column-max)` (480 px) centred; on medium / expanded the column is centred on `--bg` (no device mock-up) |
| Progress segments | One segment per slide, height 4 px, gap 4 px, radius full. Done and current: `--primary-text`; upcoming: `--primary-20`. `aria-hidden` (the "3 / 9" label is the accessible position) |
| Mark | "MOVA · <year>" `type-label-s` `--text-low`, top left (preview: the ⚙ button sits left of it). The year is the story's year (`story.year`), **never a literal**; "2026" in this spec is an example. Makes screenshots recognisable |
| Demo tag (demo only, §6.8) | "DEMO · SAMPLE DATA" `type-label-s` `--text-hi`, 1 px chalk outline, radius full (the crew tag style of spec 08 §4.1.1), next to the mark on **every** slide |
| Close | ✕ icon button 48 px, `aria-label="Close Wrapped"` |
| Stage | The current slide. The stage has two invisible tap zones (`aria-hidden`, they are not focusable; the buttons are the accessible controls): left 30 % = previous, right 70 % = next. Tapping the outro's buttons never triggers a zone |
| Bottom row | ‹ (ghost icon button, disabled on the first slide), "3 / 9" `type-label-s` `--text-mid` (`aria-live="off"`, it is announced with the slide, §12), **SHARE** (`ghost s` with a share icon, real Wrapped only, every slide incl. intro and outro; §6.7), › (ghost icon button; hidden on the outro, which has its own buttons) | Landscape phone (height < 500 px): ‹ and › move to the sides of the stage (still 48 px targets) and the position and SHARE move up into the header row, so no slide scrolls.
| Fitting | No slide ever scrolls. Every layout must fit 375 × 667 (iPhone SE) and 430 × 932 at compact, and a landscape phone (height < 500 px, compact tier) with the smaller type steps (§6.3) |

### 6.2 Layouts (`layouts/*.tsx`)

Every layout receives a `ResolvedSlide` and the theme (`align`, `enter`), renders static final content, and exposes one GSAP timeline for its entrance (§8). Title: `type-display-m` (≤ 20 characters) or `type-display-s`, `--text-hi`. Subtitle: `type-body-l` `--text-mid`. Footnote: `type-body-s` `--text-low`.

| Layout | Content and structure | Gold element (if `gold: true`) |
|---|---|---|
| `intro` | `Avatar` size `l` (static), `type-label` "WRAPPED", hero "YOUR 2026" (year on its own line, fitted per §6.3), subtitle | none |
| `big-number` | Hero number (fitted, §6.3), unit `type-label` under it, then title and subtitle, footnote at the bottom | the hero number (`--accent`) |
| `ranking` | Title, then up to 5 rows: position as small `type-label-s` `--text-low` ("1"–"5", own items, so positions are fine here; never people), name `type-title-s`, value `type-display-xs` with unit word ("24 sessions", "312 sets"), and a thin bar (8 px, `--primary-60`, length relative to the first row). Long names one line with ellipsis | – (ranking slides are chalk in v1) |
| `chart` | Title, `BarChart`-style bars (12 or 7), `--primary-60`, x labels `type-label-s` ("J F M …" / "M T W …"), baseline; the highlighted bar `--primary` (chalk) or gold; zero values show the baseline tick (spec 07 pattern); subtitle | the highlighted bar |
| `quote` | Hero text in Bebas (fitted, wraps, `text-wrap: balance`), then title / subtitle | – (none in v1) |
| `badge` | A medal: SVG circle 160 px (stroke 4 px `--primary-text`, fill transparent); inside the badge number `type-display-l` and the unit `type-label-s`; title and subtitle below | the medal ring stroke + number (`--accent`) |
| `outro` | Title "SEE YOU IN 2027", four recap tiles (2 × 2: WORKOUTS, DAYS, KG LIFTED, RECORDS; a tile at 0 is left out, spec 08 §4.0 spirit), subtitle, then **REPLAY** (`secondary m`) and **DONE** (`primary m`, the one chalk-filled action) | none |

### 6.3 Type fitting (`fit.ts`, pure)

Hero numbers and hero texts pick the largest step that fits, by glyph count of the formatted string (thin spaces count as glyphs) and the viewport:

| Glyphs (longest line for text) | Step |
|---|---|
| ≤ 3 | `type-display-hero` (spec 01: ≤ 3 glyphs at 390 px) |
| 4–5 | `type-display-xl` |
| 6–9 | `type-display-l` |
| 10–14 | `type-display-m` |
| longer | `type-display-s`, wrapping allowed |

Viewport height < 700 px or the landscape phone: one step smaller. kg are never converted to tonnes (kg only): "1 850 000" is 9 glyphs → `display-l`. The coder verifies the extremes of the `beast` and `edge` personas at 375 px.

### 6.4 States of `/wrapped`

| State | Shown |
|---|---|
| **Outside the window** (Q2; checked first, from the local date, before any request) | Frame with ✕, `type-display-s` "WRAPPED", `body-m` `--text-mid` "Wrapped is not available right now. It comes back on 1 December." + **BACK** (`secondary m`). No request is sent; the cache purge (§11) runs |
| Loading, no cache | Frame with ✕, centred `type-label` `--text-mid` "LOADING YOUR YEAR" (static, no shimmer), `aria-busy` |
| Cached stats | Play at once from the cache; refresh in the background; fresh data apply on the **next** open (the story never changes mid-play) |
| Fewer than `minWorkouts` (Q3) | The **demo** plays (§6.8), not an error screen |
| Offline / error without cache | "Can't load your Wrapped. Check your connection." + **TRY AGAIN** (`secondary m`) + BACK (`ghost m`) |
| Server `wrapped_closed` (§9.0; e.g. the device clock says December but the server is far outside the window) | The "not available" state; the cache is purged |

### 6.5 Today card (`WrappedCard.tsx`, Q2, Q9)

- Rendered in `TodayPanel` in the left column **directly below the START WORKOUT button** (never above it, spec 07 §0.1 P4 spirit; on medium / expanded it sits in the sticky aside with the goal card). Full width of the column.
- **Visible only while `wrappedYearFor(today)` is not null** (local date 1 Dec – 31 Jan). It uses `useToday()`, so it appears on 1 December and disappears on 1 February at local midnight **without a reload**. It is shown regardless of the workout count: below the minimum it opens the demo.
- `Card pressable`: `type-label` `--text-mid` "WRAPPED", `type-display-m` `--text-hi` "YOUR <year>" (the reviewed year, dynamic), `type-body-s` `--text-low`: "Your year in training." / below the minimum (known from the cache): "A demo with sample data." / after the real one was watched on this device: "Watch again." Opens `/wrapped` with `state.from = 'today'`.
- No gold, not chalk-filled (gold is never an action; START WORKOUT stays the one primary). Static: no own entrance animation (Today is visited many times a day; frequency rule).
- **Prefetch:** while Today is active in the window, `get_wrapped_stats` and `wrapped_crew_stats` are called if the cache is missing or older than **6 h** (otherwise no call), which also makes opening instant.

### 6.6 Preview page (`WrappedPreviewPage.tsx`)

- The same `WrappedPlayer` with fixture stats, plus **⚙** (icon button 48 px, top left) that opens a controls panel (compact: a bottom sheet-like overlay inside the page, not a routed sheet; medium / expanded: a fixed panel to the right of the player column).
- Controls: persona (`SegmentedControl` or a list of chips), seed (`TextField` + **NEW SEED** `secondary s`), theme (AUTO / each theme), mode (STORY / ALL SLIDES / **DEMO**, which shows the member-facing demo of §6.8), year (defaults to `wrappedYearFor(today)`, else the current year: the preview works **all year**, it holds no real data), **Reduced motion (preview)** `Switch` (forces the reduced path, §8), speed 1× / 0.25× (`setTimeScale`), **RESTART** (`secondary s`).
- **SHARE works in the preview** (with fixture data) so the renderer can be checked on the iPhone; the downloaded / shared image then carries a "PREVIEW" line above the brand band so a test image can never pass for a real Wrapped.
- **Selection report:** one row per slide: id, layout, "shown" (`--text-hi`) or "dropped · <reason>" (`--text-low`), plus the picked variant index.
- **Validator:** errors in `--danger` text (no fill, spec 01), warnings in `--text-mid`; "No issues" when clean.
- Changing any control rebuilds the story and restarts at slide 1.

### 6.7 Share as image (Q8, `share/`)

**Approach: an own Canvas 2D renderer, no new dependency.** DOM-to-image libraries (`html-to-image`, `html2canvas`) were considered and rejected: they rasterise through SVG `foreignObject` or re-implement CSS, which is unreliable on iOS Safari with self-hosted fonts, `text-box` trimming, masks and grain, and they add 40–50 kB. A slide is a few texts, bars and one circle, so drawing it directly is small, exact and fully under our control.

| Part | Spec |
|---|---|
| Output | PNG **1080 × 1920** (9:16 story format), `canvas.toBlob('image/png')`. File name `mova-wrapped-<year>-<slideId>.png` |
| Renderer (`share/render.ts`) | `renderShareImage(slide, theme, year) → Promise<Blob>`. One draw function per layout (`share/draw/*.ts`) that draws the slide's **final state** (no animation, no count-up): background `--bg`, texts, bars, medal, using the same resolved values as the screen. Gold exactly where the screen shows gold |
| Tokens | Colours are read at runtime from the CSS custom properties (`getComputedStyle(document.documentElement)`), fonts from `--font-display` / `--font-text`, so the image uses tokens only, no literals. Sizes = the screen type steps × a fixed scale (1080 / 390) |
| Fonts | Before drawing: `document.fonts.load()` for Bebas and Plus Jakarta Sans at the weights used; if a font does not load within 2 s, the share is not offered for that slide (error text below) rather than drawing a fallback font |
| Text layout | Own word wrap with `measureText` and the §6.3 fitting table applied to the canvas width; uppercase for Bebas texts; tabular numbers come from the font |
| **Brand (every image, mandatory)** | Bottom band: "MOVA" in Bebas (`--text-hi`) and "WRAPPED <year>" `label` style (`--text-mid`). `<year>` is `story.year` from the data, **never a literal**. One shared function `drawBrand(ctx, year)`; every layout's draw function ends with it |
| Grain | Not drawn (static noise adds file size and nothing to a shared picture) |
| What is in the image | Exactly what the slide shows: title, subtitle, hero, chart / list / medal, footnote. **Never** the username, email, avatar or display name (the intro image shows "YOUR <year>" without the avatar), never the progress, buttons, or the demo (no sharing in the demo) |
| Crew slide | Only the rounded crew totals and its footnote, exactly as on screen (W2, §10.2); no names |
| Preparing | The image of the current slide is **rendered in advance** when the slide has finished its entrance (or at once on revisits and under reduced motion), and kept in memory (`Map<slideId, File>`, dropped when the player closes). So the SHARE tap can call the share API **synchronously inside the tap**, which iOS Safari needs (a share call after an `await` can lose the user activation) |
| Share | `navigator.canShare?.({ files: [file] })` true → `navigator.share({ files: [file], title: 'MOVA Wrapped <year>' })` (iOS Safari share sheet: Messages, Instagram, Save Image…). `AbortError` (cancelled) → nothing. Other error → fall back to download |
| Fallback | No file sharing (most desktop browsers): download through a temporary `<a download>` with an object URL, revoked right afterwards |
| Not ready yet (fast tap) | The SHARE button shows the existing `Button loading` spinner until the image is ready (usually < 300 ms), then the share runs on the **next** tap with the label "TAP TO SHARE" (a second tap is needed because the first tap's activation is gone); polite live region "Image ready" |
| Feedback | After a download: the label morphs to "SAVED" for `sequence.auth.copiedHold` (existing A8 `MorphLabel`), live region "Image saved". After a share: nothing (the share sheet is the feedback) |
| Errors | Rendering failed / fonts missing: `body-s` `--text-mid` under the bottom row "Couldn't create the image." for `copiedHold`, the share is skipped; the story is unaffected |
| Memory | Blobs only in memory for the open player; nothing is written to localStorage, IndexedDB or the server; object URLs revoked immediately (Q2: nothing kept) |

### 6.8 Demo Wrapped (Q3, advisor interpretation, to confirm on review)

For a member whose real year has **fewer than `rules.minWorkouts`** workouts (or whose stats show 0), `/wrapped` plays a demo instead of an empty story:

| Aspect | Rule |
|---|---|
| Data | The fixture `rules.demoPersona` (v1 `regular`) with `year` replaced by the reviewed year and **`crew` forced to null** (fake crew numbers would read like the real crew) |
| Person | The member's own avatar on the intro (it is their phone); no name in the copy |
| Seed | `"demo:<userId>:<year>"` (stable per person, like the real one) |
| Marking | The **DEMO · SAMPLE DATA** tag on every slide (§6.1), the intro subtitle replaced by "A demo with sample data. Your own Wrapped builds itself from <minWorkouts> workouts.", and the outro subtitle "Your own Wrapped is waiting for your next workouts." |
| Sharing | **Off** (no SHARE button): a demo image would show invented numbers as if they were the member's |
| Window | Same window and route as the real one; outside it the "not available" state |
| Switch to real | As soon as the year reaches the minimum (next open after a background refresh), the real Wrapped plays; nothing else to do |

`/wrapped/preview` stays the maintainer's tool (all personas, seeds, report); the demo is the member-facing, clearly marked version of the same player.

---

## 7. Gestures & button alternatives

| Gesture | Where | Button / keyboard alternative |
|---|---|---|
| Tap right 70 % of the stage | Player | **›** button; → / Space / PageDown |
| Tap left 30 % of the stage | Player | **‹** button; ← / Shift+Space / PageUp |
| Horizontal swipe left / right (`useHorizontalSwipe`: touch and pen, 10 px axis lock, 30°, never from the 24 px edges, swallows the click after a swipe) | Player stage | ‹ › buttons, arrow keys |
| – | First / last slide | Home / End keys |
| – | Close | ✕ button, **DONE** on the outro, Esc, browser back |
| – | Replay | **REPLAY** on the outro |
| – | Share this slide as an image (real Wrapped and preview, not the demo) | **SHARE** button (Enter / Space when focused); no gesture (no long press on the slide) |

- Commit rule of the swipe: travel ≥ 25 % of the stage width (`COMMIT_RATIO`) **or** a flick ≥ 400 px/s (`FLICK_VELOCITY`), the pager's constants (spec 02 §4). Before the first slide / after the last: rubber band (`rubberBand`), never commits.
- **No vertical gestures** (no swipe down to close, no hold to pause; Q7). Vertical movement does nothing, so iOS scroll bounce is not involved (the page does not scroll).
- Keyboard handlers ignore key repeats while a transition runs only in the sense that each press **finishes** the running transition first (§8 interruption), so holding → steps through quickly without queuing animations.

---

## 8. Animations

All values from `motion.ts` / `tokens.css`; GSAP inside `useGSAP` with a scope ref; every path branches on `useReducedMotion()` **or the preview override** (the player takes an optional `reducedMotion` prop that wins over the hook). Only `transform`, `opacity`, `clip-path`, SVG stroke (DrawSVG) and color.

**Frequency rule:** Wrapped is opened a few times a year, so slides may have delight (Emil: rare moments can add delight). But navigation is frequent inside the story: **each slide plays its entrance only the first time it is shown in this playthrough**; going back (or forward again) shows the final state with only the slide transition. REPLAY starts a new playthrough (entrances play again).

**Interruption rule:** any navigation input while a slide transition or entrance runs **jumps the running timelines to their end** (`progress(1)`) and then starts the new transition. Nothing queues, nothing restarts from zero, and an entrance never blocks navigation.

New one-off values in `sequence.wrapped` (`motion.ts`):

| Token | Value | Used by |
|---|---|---|
| `slideShift` | 24 (px) | W2: slide travel |
| `inDelay` | 0.06 (s) | W2: incoming slide starts after the outgoing one |
| `textY` | 16 (px) | W5 rise: title / subtitle travel |
| `textDelays` | [0, 0.08, 0.14] | W5: title, subtitle, footnote (non-uniform) |
| `charStagger` | 0.03 | W5 split, W10: between characters |
| `wordStagger` | 0.05 | W5 wipe: between lines |
| `countUp` | 1.1 (s) | W6: hero number count-up |
| `valueAfter` | 0.12 (s) | W6: number starts after the title starts |
| `rowDelays` | [0, 0.05, 0.09, 0.12, 0.14] | W7: ranking rows (non-uniform) |
| `rowY` | 12 (px) | W7: row travel |
| `barStagger` | 0.03 | W7, W8: between bars |
| `barsAfter` | 0.1 (s) | W7, W8: bars start after their rows / the title |
| `goldAfter` | 0.08 (s) | W6–W9: the gold highlight colours in after its mark has landed |
| `badgeScale` | 0.9 | W9: medal start scale (with opacity 0) |
| `introY` | 24 (px) | W10: year characters travel |
| `tileDelays` | [0, 0.05, 0.09, 0.12] | W11: outro tiles |

| # | Animation | Trigger | Properties | Duration | Easing | Reduced motion |
|---|---|---|---|---|---|---|
| W1 | Player open | `/wrapped/...` renders with data | frame opacity 0 → 1; then W10 (intro) | `base` | `snappy` | opacity `fast` |
| W2 | **Slide change** by tap, button, key | Next / previous | outgoing slide: opacity → 0 + `x` 0 → ∓`slideShift`; incoming (after `inDelay`): `x` ±`slideShift` → 0 + opacity 0 → 1; direction-aware (next comes from the right). Current progress segment: `scaleX` 0 → 1 (origin left) on forward; on back the left segment empties instantly | out `fast`; in `base`; segment `base` | `snappy` | crossfade opacity `fast` (out and in together), no travel; segment instant |
| W3 | **Swipe** | Pointer on the stage (§7) | during the drag the current slide follows the finger 1:1 (rubber band at the ends); commit: the slide continues out (`settleDuration` from the release velocity, clamped `fast`..`base`), then the incoming half of W2; no commit: snap back `x` → 0 | out `fast` (no velocity-based settle: at 24 px of travel it is invisible); snap back `base` | `snappy` | the slide does **not** follow the finger; a committed swipe runs the reduced W2 |
| W4 | Slide entrance (container) | First view of a slide in this playthrough, after W2's incoming part starts | the layout's own timeline (W5–W11) | – | – | per row below |
| W5 | **Text entrance**, by theme `enter` | Within W4 | **rise:** title, subtitle, footnote opacity 0 → 1 + `y` `textY` → 0 with `textDelays`. **wipe:** each title line (SplitText lines, `mask: "lines"`) `yPercent` 100 → 0 inside its mask, `wordStagger` between lines; subtitle as rise. **split:** title characters (SplitText chars) opacity 0 → 1 + `y` 8 → 0 with `charStagger`; subtitle as rise | `base` each | `snappy` | all text opacity 0 → 1 `fast` at once, no travel, no split |
| W6 | **Hero number count-up** (`big-number`) | `valueAfter` after the title | the value counts from 0 to its final value (the summary count-up pattern, spec 06 F18: a tween on a number written to the text node, not React state per frame; tabular digits so the width does not jump); the unit fades in with the number; if gold: the number turns `--text-hi` → `--accent` `goldAfter` after landing (color transition) | count `countUp`; unit `base`; gold `fast` | count `snappy` (fast start, soft landing); gold `ease` | final number at once (opacity `fast`); gold immediately |
| W7 | Ranking rows | Within W4, after the title | rows opacity 0 → 1 + `y` `rowY` → 0 with `rowDelays`; `barsAfter` later each bar `scaleX` 0 → 1 (origin left, a quantity being drawn) with `barStagger`; values as text (no count-up per row) | rows `base`; bars `base` | `snappy` | rows and bars opacity `fast`, final lengths |
| W8 | Chart bars | Within W4, `barsAfter` after the title | bars `scaleY` 0 → 1 (origin bottom) with `barStagger`, left to right; then the highlighted bar changes color to `--primary` / gold `goldAfter` after the last bar lands; x labels fade with the first bar | bars `base`; highlight `fast` | bars `snappy`; color `ease` | chart opacity `fast`, bars final, highlight already coloured |
| W9 | **Medal** (`badge`) | Within W4 | ring stroke draws (DrawSVG 0 → 100 %, starting at 12 o'clock); then the medal content `scale` `badgeScale` → 1 + opacity with a bouncy settle; if gold: stroke and number `--primary-text` → `--accent` (color, `goldAfter`); `haptics.success()` once per playthrough on the first badge slide | ring `emphasis`; content `base`; color `fast` | ring `snappy`; content `bouncy` (rare moment, spec 01 §7); color `ease` | medal fully drawn and coloured, opacity `fast`; no haptic |
| W10 | **Intro** | Player open (after W1) and REPLAY | avatar opacity 0 → 1 + `scale` 0.9 → 1; "WRAPPED" label opacity; "YOUR" + year characters (SplitText chars) opacity 0 → 1 + `y` `introY` → 0 with `charStagger`; subtitle as W5 rise | avatar `base`; chars `base` each; subtitle `base` | `snappy` | everything opacity `fast` at once |
| W11 | Outro | First view of the outro | title as W5 (theme); tiles opacity 0 → 1 + `y` 8 → 0 with `tileDelays`, their numbers count up (W6 without gold, `emphasis`); buttons opacity after the last tile (never blocked: they are clickable from the start) | tiles `base`; count `emphasis` | `snappy` | opacity `fast`, final numbers |
| W12 | Close | ✕, DONE, Esc | frame opacity → 0, then navigate | `fast` | `snappy` | same |
| W13 | SHARE feedback | Image not ready / downloaded | existing `Button loading` spinner while rendering (spec 01 spinner, reduced: pulse); label morph SHARE → TAP TO SHARE / SAVED and back (existing A8 `MorphLabel`, blur 2 px) | morph `fast` each; SAVED stays `copiedHold` | `ease` | opacity only, no blur; spinner pulse |
| – | Buttons pressed | – | existing `Button` press feedback (spec 01 §8) | – | – | existing |

**Data marks grow from their baseline** (bars, ring draw); containers, medals and avatars never start below scale 0.9 (spec 07 §6 rule).

**Not animated, on purpose:** the "3 / 9" label (text swap), the mark and the demo tag, the ✕ and ‹ › buttons (only press feedback), revisited slides (final state), the preview's controls panel content, the Today card (appears and disappears with the date, no transition), the share image itself (always the final state).

**Quality gate (0.25× in the preview and on the iPhone):** W2 never shows both slides at full opacity at the same time; rapid tapping (5 taps in 1 s) lands on the right slide without stutter or queued animations; a slide revisited shows no entrance; W6 digits never change width (tabular) and the number never overshoots its final value; W8's gold colour appears only after its bar has landed; W9's medal content never pops before the ring finishes; W3 hands over the finger's velocity without a jump; no animation runs on a slide that is not visible; the reduced path shows every final state; pre-rendering the share image never drops frames of a running entrance (it starts only after the entrance ends).

---

## 9. Data model (migration `20261222000700_wrapped.sql`)

One file, run after 0600 (the coder sets the date part to the day it is written; the sequence `0700` matters). Every statement idempotent (`create or replace`). **No table, column, index or policy change.**

### 9.0 Availability window on the server (Q2)

Wrapped data exist **only inside the window**, and the server enforces it, not just the UI. Both functions start with the **same inline guard** (three short checks, copied into both with a "keep in sync" comment; no helper, so no new grants on schema `private` and spec 08's C2 result stays unchanged):

1. `auth.uid()` is null → `not_authenticated`.
2. `p_year` is null or < 2026 → `wrapped_closed`.
3. The server does not know the member's time zone, so it uses the widest real-world margin: the window of year Y is open while `now()` is **≥ 1 Dec Y 00:00 at UTC+14** (= 30 Nov Y 10:00 UTC) **and < 1 Feb Y+1 00:00 at UTC−12** (= 1 Feb Y+1 12:00 UTC). Outside → `wrapped_closed`.

Effects: in December only the current year can be read; in January only the previous year; from February to November nothing at all, so **past years are unreachable** through the API as well as the UI. The client's exact local window (§11) is always inside the server's; the margin is at most 14 h on either side. Nothing is stored server-side, so there is nothing to delete when the window ends.

### 9.1 Decisions, on purpose
- **Computed at read time, nothing stored.** A deleted workout disappears from the Wrapped on the next load, like everywhere else (spec 08 §13.1 principle).
- **One JSON object with camelCase keys** that are exactly the stat paths of `slides.json`, the registry and the fixtures (one vocabulary from SQL to JSON). Every key is built explicitly with `jsonb_build_object` (no `row_to_json`, no `select *`).
- **Own data through a security invoker function:** RLS on `workouts`, `workout_sets`, `exercises`, `weekly_goals` already limits it to the caller; it also filters `user_id = auth.uid()` for the index.
- **Lifted weight only** (Q4): `coalesce(weight_kg, added_weight_kg, 0) * coalesce(reps, 0)` per set, the spec 08 formula. **No body weight table or function is referenced** in either Wrapped function.
- **No time of day** (Q5): neither function reads `logged_at`, `started_at`, `finished_at`, `created_at` (except `created_at` purely for tie ordering inside `recent_records`, which is not output) or `time_zone`.
- **Year = `workout_date` in the year** (the member's local date of the workout). Week-based stats use the **ISO rule**: a week belongs to year Y when its Thursday (`week_start + 3`) is in Y.
- **Ties make "favourite / strongest" stats null** (favourite weekday, strongest month): "your day" needs a clear winner. Lists (top exercises) break ties deterministically.

### 9.2 `public.get_wrapped_stats(p_year int) returns jsonb`

`language plpgsql`, `stable`, **security invoker**, `set search_path = ''`. First: the window guard of §9.0.

Output (all keys always present; null where stated):

| Key | Type (registry format) | Definition | Null when |
|---|---|---|---|
| `year` | int | `p_year` | – |
| `firstYear` | boolean | the caller's `profiles.created_at` (UTC date) is in `p_year` | – |
| `totalWorkouts` | int | workouts with `workout_date` in the year | – (0) |
| `trainingDays` | int | distinct `workout_date` | – |
| `activeWeeks` | int | distinct `week_start` of the year's weeks (ISO rule) with ≥ 1 workout | – |
| `activeMonths` | int | months with ≥ 1 workout | – |
| `longestWeekStreak` | int | longest run of consecutive active weeks (`week_start` 7 days apart) among the year's weeks (Q10) | – |
| `goalWeeksMet` | int | the year's weeks (ISO rule) where the goal in effect (`weekly_goals` history, latest row with `week_start ≤ W`) is not null and the week's workout count ≥ goal | – |
| `totalSets` | int | sets of the year's workouts | – |
| `totalReps` | int | Σ `reps` | – |
| `totalLiftedKg` | int (`int`, rounded) | Σ lifted weight (formula §9.1), rounded to whole kg | – |
| `totalHoldSec` | int (`duration`) | Σ `duration_sec` | – |
| `exerciseCount` | int | distinct exercises done | – |
| `favoriteExercise` | `{ name text, sessions int }` | exercise in the most workouts; ties: more sets, then name | no workouts |
| `topExercises` | `[{ name, sessions }]` (≤ 5) | same order as above | – (empty array) |
| `topMuscleGroups` | `[{ label, sets }]` (≤ 5) | sets per exercise's main muscle group (`muscle_groups.label`; null group = "Other"); ties: catalog `sort_order` | – (empty) |
| `monthlyWorkouts` | int[12] | workouts per month, January first | – |
| `strongestMonth` | `{ month int 1–12 (format `month`), workouts int }` | month with most workouts | no workouts, or a tie for the maximum |
| `weekdayWorkouts` | int[7] | workouts per ISO weekday of `workout_date`, Monday first | – |
| `favoriteWeekday` | `{ isodow int 1–7 (format `weekday`), workouts int }` | weekday with most workouts | no workouts, or a tie |
| `heaviestLift` | `{ exerciseName, weightKg (kg), reps int, date (date) }` | the set with the highest `weight_kg` **> 0** (a 0 kg set never counts) (weighted sets only, not extra weight); ties: more reps, then earlier date | no weighted set |
| `recordsCount` | int | record sessions (distinct exercise × workout) dated in the year, from `public.recent_records(make_date(p_year, 1, 1))` filtered to `workout_date ≤ make_date(p_year, 12, 31)` (same rules as spec 07 §7.6, so records count against the full history) | – |
| `firstWorkout` | `{ date (date), exerciseName }` | the year's first workout (date, then `created_at`); its exercise at position 0 | no workouts |
| `crew` | object or null | **not returned by this function**; the client adds `wrapped_crew_stats` into this key (§9.3), so slides use `crew.*` paths | – |

Exercise names: global exercises by name; **custom exercises by their own name** (this is the caller's own Wrapped, nothing leaves the account).

### 9.3 `public.wrapped_crew_stats(p_year int) returns jsonb`

`language plpgsql`, `stable`, **security definer**, `set search_path = ''`. First: the window guard of §9.0.

1. Caller's `profiles.show_on_dashboard`, `coalesce(…, false)` (no profile row = not sharing, fail closed as spec 08 §7.3). Not sharing → **return null** (reciprocity, spec 08 Q12).
2. **Members** = profiles with `show_on_dashboard = true` that have ≥ 1 workout in the year (the caller included).
3. Fewer than **3** members → **return null** (§10.2).
4. Return exactly `{ "members": <int>, "workouts": <floor(count / 10) * 10>, "liftedKg": <floor(lifted / 1000) * 1000> }` over those members' workouts in the year, lifted weight only.

Nothing else: no ids, names, per-member values, dates or weeks.

### 9.4 Grants (end of the migration)
- `revoke all on function public.get_wrapped_stats(int) from public, anon; grant execute … to authenticated;`
- same for `public.wrapped_crew_stats(int)`.
(The coder writes the SQL; the shape is spec 08 §8.1.)

### 9.5 Types and parsing
- `src/lib/database.types.ts` (hand-written): both functions `Args: { p_year: number }; Returns: Json`.
- `parseStats(json): WrappedStats | null` in the engine validates every key against the registry (types, array lengths 12 / 7, ≤ 5 list items). Used for server responses **and** fixtures.

---

## 10. RLS, privileges & privacy

### 10.1 Matrix

| Who → what | Others' raw rows | `get_wrapped_stats` | `wrapped_crew_stats` |
|---|---|---|---|
| `anon` | nothing | denied | denied |
| Any member, **outside the window** (§9.0) | nothing | `wrapped_closed` | `wrapped_closed` |
| Member (incl. admin), sharing, inside the window | **nothing** (unchanged) | own stats of the reviewed year only (RLS) | `{members, workouts, liftedKg}` rounded, or null with < 3 sharing members |
| Member (incl. admin), not sharing, inside the window | nothing | own stats of the reviewed year only | **null** |
| SQL Editor (`postgres`) | everything | – | – |

### 10.2 Privacy rules for review (W-rules, extending spec 08 P1–P7)

| # | Rule |
|---|---|
| W1 | Neither Wrapped function references `body_weight_log`, `profiles_private`, `workouts.body_weight_kg`, `body_weight_at`, `logged_at`, `started_at`, `finished_at`, `time_zone`, `title`, `note`, or the owner-only volume functions (`workout_summaries*`, `training_days`, `exercise_progress`, `exercise_records`). `get_wrapped_stats` **may** call `recent_records` (invoker, own rows, no body weight). Appendix A W5 scans the sources |
| W2 | The crew slide never names, counts per person, ranks or compares people; no "your share", no percentages |
| W3 | Reciprocity: a non-sharing caller gets `null` from `wrapped_crew_stats` (spec 08 P4a) |
| W4 | **No single person's totals can be derived:** at least 3 sharing members with workouts (so "crew total minus mine" is a sum over ≥ 2 people), and totals rounded down to 10 workouts / 1 000 kg. Honest limit: if someone stops sharing between two loads, the difference of two totals reveals their year only roughly (± 10 workouts, ± 1 000 kg) for a year they had been sharing; accepted |
| W5 | Private members (`show_on_dashboard = false`) are never counted (spec 08 P4) |
| W6 | Caches `mova.wrapped` and `mova.wrappedSeen` are cleared on every logout (the crew part is other people's data, spec 08 P6) **and whenever the local date is outside the window** (§11) |
| W7 | The preview and the demo never call Supabase for their data and contain only invented fixture data (no real names or numbers) |
| W8 | **Availability (Q2):** both RPCs refuse outside the window (§9.0); there is no URL for a specific year; nothing about a Wrapped is stored on the server |
| W9 | **Share images (Q8):** contain exactly the slide's visible content plus "MOVA" and the reviewed year; never username, email, display name or avatar; the crew image only the rounded totals; no sharing in the demo; preview images are marked "PREVIEW"; images live only in memory while the player is open |

---

## 11. Client integration & caching (`src/features/wrapped/`)
> PWA dropped (decision 2026-12-22): the note on service worker caching is obsolete.

| Piece | Behaviour |
|---|---|
| `useWrappedStats(userId, year)` | Reads `mova.wrapped` at once (if `userId` and `year` match); fetches `get_wrapped_stats` and `wrapped_crew_stats` **in parallel**; merges `crew` into the stats; `parseStats`; writes the cache `{ userId, year, at, stats }`. A crew call that fails leaves `crew: null` (the crew slide simply drops) and does not fail the Wrapped |
| Open | The player builds the story **once** from the data available at open (cache or network) and keeps it for this playthrough; a background refresh updates the cache for the next open |
| Today card prefetch | §6.5 (missing or older than 6 h, while Today is active in the window; never outside it) |
| Seen flag | `mova.wrappedSeen = { userId, year }`, written when the outro of the **real** Wrapped is reached; changes the card's line to "Watch again." |
| Logout | `AuthProvider` clears `mova.wrapped` and `mova.wrappedSeen` (new `CACHE_KEYS.wrapped`, `wrappedSeen` in `cacheStore.ts`) |
| Window helper (`window.ts`, pure) | `wrappedYearFor(today)`: local date in December → this year, in January → last year, otherwise **null** (= not available). Used by the card, the route and the purge The client never offers a year before 2026 (it mirrors the server guard, so no card leads to a guaranteed `wrapped_closed`). |
| **Purge outside the window (Q2)** | `purgeWrappedIfClosed(today)` removes `mova.wrapped` and `mova.wrappedSeen` when `wrappedYearFor(today)` is null **or** differs from the cached `year`. It runs at app start (where `AuthProvider` restores the session), when the app returns to the foreground (`visibilitychange`), when `useToday()` rolls over to a new date, and when `/wrapped` shows "not available" or receives `wrapped_closed`. So after 31 January no Wrapped data stay on the device beyond the next app start or day change |
| Other client stores | Wrapped data never go into the workout outbox, the crew cache or any other key; share images exist only in memory (§6.7). There is no service worker yet; **phase 8 (PWA) must not cache the two Wrapped RPC responses** (note for that spec) |

---

## 12. Accessibility

- **Structure:** the player is a `<section aria-roledescription="story" aria-label="Your 2026 Wrapped">`; each slide is a `<div role="group" aria-roledescription="slide" aria-label="3 of 9">` with a real heading (`<h2>`, the title). Only the current slide is in the accessibility tree (others `inert` / not rendered).
- **Announcement:** on each slide change a polite live region reads the slide as one sentence ("87 workouts. You showed up. Every one of them counted."). Focus stays on the control that was used (› keeps focus), so keyboard users can keep pressing.
- **SplitText:** keep its default ARIA handling (the split element gets an `aria-label` with the full text; the pieces are `aria-hidden`), so VoiceOver reads words, not letters.
- **Numbers** are read from the final value (`aria-label` on the hero, never the counting text). Thin spaces read as normal numbers ("48240 kilograms lifted").
- **Charts:** bars `aria-hidden`; a visually hidden summary ("Workouts per month: January 4, February 6, …; March was the strongest."). Ranking rows are a `<ol>` with text.
- **Medal:** the SVG is `aria-hidden`; the number and unit are text.
- **Tap zones** are `aria-hidden` and not focusable; ‹ › ✕ are real buttons with labels ("Previous slide", "Next slide", "Close Wrapped"). Targets ≥ 48 px.
- **SHARE:** a real button, `aria-label` "Share this slide as an image"; its state changes (preparing, ready, saved, error) are announced in the polite live region (§6.7).
- **Demo:** the DEMO · SAMPLE DATA tag is real text inside each slide's group, and the intro's demo sentence is part of the first announcement, so screen reader users know the numbers are samples.
- **Gold is never the only signal:** the highlighted bar is also named in the text; records are words.
- **Reduced motion:** every W row has its fallback, read live; the preview switch forces it for review.
- **Contrast:** `--text-low` only on `--bg` (the player background).
- **No autoplay** (Q7), so nothing moves or advances on its own (WCAG 2.2.2).

---

## 13. Edge cases

| Case | Behaviour |
|---|---|
| No workouts in the year (inside the window) | Today card "A demo with sample data." → demo (§6.8) |
| 1–2 workouts | Same: demo; the next open after the 3rd workout plays the real Wrapped |
| Exactly 3 workouts | Wrapped plays; typically intro, total workouts, maybe favourite exercise / records, outro (fewer than `minSlides` is fine, never padded) |
| Only bodyweight / timed training | `totalLiftedKg` small or 0 → `total-reps` (and `holds`) win the `volume` group; no `heaviest-lift` (null) |
| Only custom exercises | Shown by their own names (own Wrapped). Never in the crew slide |
| Very long exercise name (40 characters) | Hero text fits by §6.3 (wraps, smaller step); ranking rows ellipsis |
| Huge numbers (1 850 000 kg) | `display-l` by glyph count; never tonnes |
| Ties for strongest month / favourite weekday | The stat is null; the `months` slide uses its variant without the month sentence and no highlighted bar; `weekday` drops |
| `volumeComparison` has no eligible entry | Variant without it if one exists, else the slide drops |
| Deleted workouts | Gone on the next load (computed at read time); an open playthrough keeps its numbers until closed |
| Workouts logged in late December | Counted on the next open (background refresh); the seed keeps variants stable, only values and condition-dependent slides change |
| Workout on 1 Jan in a week that started 29 Dec | Counts by its date for the year totals; the week belongs to the year of its Thursday for week stats |
| Member joined this year | `firstYear` true → `first-workout` slide is possible |
| Member changed goal during the year | `goalWeeksMet` uses the goal in effect each week (history) |
| No goal all year | `goalWeeksMet` 0 → `goal-weeks` drops; nothing negative shown |
| Caller does not share | `crew` null → no crew slide |
| < 3 sharing members trained this year | `crew` null → no crew slide (today's crew: admin only, so the crew slide will not appear in 2026) |
| Crew call fails, own call succeeds | Wrapped plays without the crew slide |
| Offline, cache present / absent | Plays from cache / error state with TRY AGAIN |
| `/wrapped/2025`, `/wrapped/abc` | Redirect `/wrapped` (no year URLs) |
| `/wrapped` from February to November | "Not available … comes back on 1 December"; no request; cache purged |
| January 2027 | Today card "YOUR 2026" until 31 Jan; on 1 Feb (local midnight) the card disappears without a reload, the cache is purged at the next date change or app start |
| A Wrapped is open at midnight on 31 Jan → 1 Feb | The open playthrough finishes undisturbed (data already loaded); closing it returns to Today without the card; the purge runs on the date change. A refresh call would get `wrapped_closed` and is not made |
| Device clock wrong (says December in March) | The client shows the card, but both RPCs return `wrapped_closed` → "not available" + purge. Only the demo could still play from fixtures, which is harmless (no real data) |
| Device clock wrong the other way (says March in December) | No card, "not available"; nothing breaks |
| Member near the date line (UTC+14 / UTC−12) | Inside the server margin (§9.0), so local 1 Dec 00:00 and 31 Jan 23:59 both work |
| Share on iOS Safari | `navigator.share` with the pre-rendered file inside the tap; cancel does nothing |
| Share on desktop Chrome / Firefox without file sharing | PNG download |
| Share tapped before the image is ready | Spinner, then "TAP TO SHARE" (§6.7) |
| Fonts not loaded for the image | No image, short error line; the story continues |
| Share in the demo | Not offered |
| Crew slide shared | Image shows only the rounded totals and footnote |
| Two devices | Same seed → same Wrapped (the seen flag is per device; accepted) |
| Reduced motion toggled while playing | The next animation uses the new mode |
| Rapid tapping / holding → | Each input finishes the running animation first; no queue (§8) |
| Swipe that starts on the outro buttons | `useHorizontalSwipe` swallows the click after a swipe; a plain tap on a button presses only the button |
| Landscape phone | Compact tier, smaller type steps; no "rotate your phone" message |
| Logout while Wrapped is open | `RequireAuth` redirects; caches cleared |
| Broken `slides.json` edit | Invalid slides dropped at runtime; intro/outro fallbacks; the preview shows the error before release |
| Admin | No special view |

---

## 14. Performance

| Topic | Decision |
|---|---|
| Bundle | Both Wrapped pages, the share renderer and the JSON files in one lazy chunk; the main bundle grows only by the Today card, `window.ts` and the route stubs. **No new npm dependency** (§6.7) |
| Requests | Opening: ≤ 2 RPCs in parallel (own + crew), usually 0 thanks to the prefetch cache. Today card prefetch: at most 2 RPCs per 6 h during the window, none outside it. Demo and preview: 0 |
| Share images | One 1080 × 1920 canvas per slide, rendered after the entrance (not during it), typically < 100 ms; the PNG (≈ 100–300 kB) kept in memory only while the player is open |
| Server cost | `get_wrapped_stats` scans one member's year (a few hundred workouts, a few thousand sets) plus `recent_records` over their history; `wrapped_crew_stats` one year of workouts and sets for sharing members (index `workouts_week_user`, `workout_sets` by workout). Tens of ms on the free plan for a friends crew |
| Rendering | Only the current slide (and the outgoing one during W2) is mounted; layouts are plain DOM + one small SVG; count-ups write to a text node (no React render per frame) |
| Animation cost | `transform` / `opacity` / `clip-path` / stroke only; no animated filters, no blur on large areas, grain static; SplitText instances reverted on unmount (`useGSAP` cleanup) |
| Measurements (coder reports in the PR) | `explain analyze` of both functions on staging; chunk size of the Wrapped chunk; frame check of W2/W6/W8 at 0.25× on the iPhone |

---

## 15. Files for the coder

| File | Change |
|---|---|
| `wrapped/slides.json`, `wrapped/themes.json`, `wrapped/fixtures.json` | New (§4); remove `wrapped/.gitkeep` |
| `src/features/wrapped/engine/rng.ts` | FNV-1a + mulberry32, scoped generators (§5.1) |
| `src/features/wrapped/engine/stats.ts` | Stat registry, `WrappedStats` type, `parseStats` (§5.4, §9.5) |
| `src/features/wrapped/engine/template.ts` | Path lookup, formats, plural syntax, derived variables, `volumeComparison` (§4.2, §4.3) |
| `src/features/wrapped/engine/conditions.ts` | Condition evaluation (§4.1) |
| `src/features/wrapped/engine/validate.ts` | `validateConfig` (§4.6) |
| `src/features/wrapped/engine/story.ts` | `buildStory`, `buildAllSlides`, report (§5.2, §5.3) |
| `src/features/wrapped/fit.ts` | Type fitting (§6.3) |
| `src/features/wrapped/WrappedPlayer.tsx` | Frame, navigation, gestures, keyboard, W1–W4, W12, a11y (§6.1, §7, §8, §12) |
| `src/features/wrapped/layouts/{Intro,BigNumber,Ranking,Chart,Quote,Badge,Outro}.tsx` | §6.2, W5–W11 |
| `src/features/wrapped/WrappedPage.tsx` | Real route `/wrapped`, states, real vs demo (§6.4, §6.8) |
| `src/features/wrapped/demo.ts` | Demo story from `rules.demoPersona` (§6.8) |
| `src/features/wrapped/share/{render,brand,shareFile,kit}.ts`, `share/draw/layouts.ts` | Canvas renderer per layout, `drawBrand(ctx, year)`, share / download (§6.7) |
| `src/features/wrapped/WrappedPreviewPage.tsx` | Preview (§6.6) |
| `src/features/wrapped/useWrappedStats.ts`, `window.ts` | §11 incl. `purgeWrappedIfClosed` |
| `src/features/wrapped/WrappedCard.tsx` | Today card (§6.5) |
| `src/features/today/TodayPanel.tsx` | Render the card below START WORKOUT |
| `src/App.tsx` | Lazy `/wrapped/preview`, `/wrapped`, and the `/wrapped/*` redirect, outside the shell (§3) |
| `src/lib/motion.ts` | `sequence.wrapped` (§8) |
| `src/lib/cacheStore.ts`, `src/features/auth/AuthProvider.tsx` | New keys, logout cleanup, purge at start (§11) |
| `src/lib/database.types.ts` | Two functions (§9.5) |
| `supabase/migrations/20261222000700_wrapped.sql` | New (§9) |
| `supabase/snippets/rls_smoke_test.sql` | Append the phase 7 block (Appendix A) |
| `tsconfig.app.json` (if needed) | Include `wrapped/*.json` |
| `LINKS.md`, `docs/decisions.md` | §17 |
| Side fix (§22) | `supabase/migrations/20261222000800_invites_clear.sql`, `src/features/invites/InvitesSheet.tsx`, `src/features/invites/inviteStatus.ts`, smoke test block, `docs/specs/05-auth-invites.md` amendment note |

---

## 16. Implementation steps (build order)

1. **Config + engine (pure):** `slides.json`, `themes.json`, `fixtures.json`; registry, `parseStats`, rng, templates, conditions, validator, `buildStory`. Check with a temporary table in the preview (there is no test runner): every persona, three seeds each, report as expected.
   Commit: `feat(wrapped): data-driven story engine and v1 slide config`.
2. **Player without animation:** routes, frame, progress, tap zones, ‹ ›, keyboard, swipe (W3 drag only), close, `?s=` replace, a11y structure and live region.
   Commit: `feat(wrapped): story player with tap, swipe, buttons and keyboard`.
3. **Layouts static** with type fitting; check every persona in ALL SLIDES at 375 × 667 and 430 × 932.
   Commit: `feat(wrapped): intro, big number, ranking, chart, quote, badge and outro layouts`.
4. **Preview page** controls, report, validator, reduced-motion switch, speed.
   Commit: `feat(wrapped): preview page with personas, seeds and selection report`.
5. **Animations** W1–W13 with reduced paths; quality gate at 0.25×.
   Commit: `feat(wrapped): slide transitions and layout entrances`.
   → **Milestone: merge to `staging`, iPhone check of `/wrapped/preview` (§20). This is the PLAN "done" criterion.**
6. **Share as image (Q8):** renderer per layout + brand band, pre-render, Web Share / download, preview "PREVIEW" mark; check on the iPhone from the preview (share sheet, Save Image) before real data exist.
   Commit: `feat(wrapped): share a slide as an image`.
7. **Real data (Q1):** migration with the window guard + smoke test on the shared database, types, `useWrappedStats`, `window.ts` + purge, `WrappedPage` states, demo (§6.8), Today card + prefetch, cache keys + logout.
   Commits: `feat(db): wrapped stats and cooperative crew totals, open only in the wrapped window`, `feat(wrapped): wrapped route, demo and Today card`.
8. **Docs:** `LINKS.md`, `docs/decisions.md`.
   Commit: `docs: wrapped links and decisions`.
9. **Side fix (§22), last step of the phase, independent of Wrapped:** migration `…000800_invites_clear.sql` + smoke tests, then the Invites sheet buttons.
   Commits: `feat(db): admin can delete finished invites`, `feat(invites): clear invites of deleted accounts and old history`.

---

## 17. Doc and config updates

- **`LINKS.md`:** §3.
- **`docs/decisions.md`** (coder adds these, dated 2026-12-21, one line each):
  - Spec 09 (Wrapped) approved; Q1, Q3 (min 3), Q4–Q7, Q10, Q11 as recommended.
  - Wrapped is available **only from 1 Dec to 31 Jan** (local date) for the year that is ending; there is no year in the URL and no access to past years; both Wrapped RPCs refuse outside the window (server margin UTC+14 … UTC−12); nothing is stored server-side; device caches are purged outside the window and on logout (Q2).
  - Below 3 workouts a clearly marked **demo Wrapped** with sample fixture data plays (no crew slide, no sharing) (Q3, advisor interpretation of "a preview for this year").
  - **Share as image** is part of Wrapped: own Canvas 2D renderer (no dependency), PNG 1080 × 1920, Web Share API with files and a download fallback; every image shows "MOVA" and the reviewed year (never a literal); no names, usernames or avatars in images (Q8).
  - The Wrapped entry is a **card on Today** below START WORKOUT, visible only in the window (Q9).
  - Wrapped is data-driven: `wrapped/slides.json` + `themes.json` + `fixtures.json`, seeded per user and year (FNV-1a + mulberry32, scoped), never stored.
  - Wrapped kg = lifted weight only; no time-of-day slides; streak = weekly, shown from 4 weeks.
  - The crew slide is cooperative only: reciprocity, ≥ 3 sharing members, totals rounded down (10 workouts / 1 000 kg), no names or ranking.
  - Wrapped routes live outside the shell in one lazy chunk; `/wrapped/preview` uses fake data only and works all year.
- **`PLAN.md`:** wording updated by the advisor together with this v2 (§11.1 weekday instead of earliest workout, §11.2 example, availability window, Today entry, share). After release (main session): §2 move Wrapped from "Later" to v1.
- **`docs/NEXT.md`:** after release (not now).
- **Side fix (§22):** `decisions.md` line (Q12–Q14 approved as recommended) "the admin can delete finished invites (used by a deleted account, expired, revoked); open invites and invites of existing members cannot be deleted; supersedes 'revoke = no delete' (2026-12-17) for finished rows only". `LINKS.md` Invites sheet row: "create, share, revoke invites; remove used invites of deleted accounts and old ones". Spec 05: add an amendment note at the top pointing to §22 (acceptance 10 "cannot … delete" and smoke test D3 change, §22.3).

---

## 18. Running the migration in the Supabase SQL Editor (step by step)

> Same as spec 08 §17. **You never need the `service_role` / secret key.** Staging and production share the database; running it before the app update is safe (no table changes; the old app never calls the new functions).

1. SQL Editor → **+ New query** → on GitHub open `supabase/migrations/20261222000700_wrapped.sql` (branch `feature/wrapped`) → **Copy raw file** → paste → **Run**. Expected: "Success. No rows returned". An error: copy it to Claude; the file can be run again after a fix.
2. Database → Functions shows `get_wrapped_stats` and `wrapped_crew_stats` (schema public).
3. Run the **phase 7 part** of `supabase/snippets/rls_smoke_test.sql` (from `-- ===== Phase 7`), block by block, and compare with the `expect` comments.
4. **Side fix (§22), when step 9 is reached:** the same way, run `supabase/migrations/20261222000800_invites_clear.sql`, then the `-- ===== Invites clear` block of the smoke test (§22.8).

---

## 19. Acceptance criteria

**Engine & config**
1. [ ] `slides.json`, `themes.json`, `fixtures.json` exist with the v1 content of §4; the preview validator shows **no errors** (warnings explained in the PR).
2. [ ] Same seed + same data → identical story (slides, variants, theme, comparison) after reload; NEW SEED changes at least the variants for `regular` and `beast`.
3. [ ] Adding or removing one slide in `slides.json` does not change the picked variants of the other slides (scoped generators).
4. [ ] Conditions, groups (one slide per group, priority first), max cut (≤ `maxSlides` incl. intro/outro) and file order behave as §5.2; the selection report gives a reason for every dropped slide.
5. [ ] No rendered text ever contains "{{", "null", "undefined" or "NaN"; plurals read "1 workout" / "2 workouts".
6. [ ] A deliberately broken slide (unknown layout) is dropped at runtime and reported in the preview; a broken intro/outro uses the fallback.

**Player & layouts**
7. [ ] Tap zones, ‹ ›, swipe (commit by distance or flick, rubber band at the ends), ← → Space PageUp PageDown Home End, ✕ / DONE / Esc / back all work; `?s=` restores the slide on reload; back leaves Wrapped in one step.
8. [ ] All seven layouts render for every persona without scrolling at 375 × 667, 430 × 932 and a landscape phone; hero numbers and texts use the §6.3 steps; kg never as tonnes.
9. [ ] Gold: at most one gold element per slide, only on `gold: true` slides; no gold on buttons, the card or the progress.
10. [ ] One chalk-filled button in the whole player (DONE on the outro).

**Animations**
11. [ ] W1–W13 per §8 incl. reduced motion (OS setting and the preview switch); entrances play once per playthrough, revisits are static, REPLAY replays.
12. [ ] Quality gate of §8 holds at 0.25× (no double-visible slides, no queued animations on rapid taps, tabular count-up without overshoot, gold after landing, medal content after the ring).

**Preview (the PLAN "done" criterion)**
13. [ ] `/wrapped/preview` works without login on the iPhone (staging), all year, for all five personas, the three modes (STORY / ALL SLIDES / DEMO), forced themes, the year control, NEW SEED, reduced-motion switch and 0.25×; it sends no network request to Supabase.

**Real data (Q1)**
14. [ ] The migration runs twice without errors; no table or policy change; Appendix A passes.
15. [ ] `get_wrapped_stats` returns exactly the §9.2 keys except `crew` (added by the client) for the caller only (another member's data never appears); ties give null for `strongestMonth` / `favoriteWeekday`.
15a. [ ] **Window on the server (Q2):** both RPCs return `wrapped_closed` for any year other than the reviewed year of the current window, and for every year outside 30 Nov 10:00 UTC – 1 Feb 12:00 UTC (W2b).
16. [ ] `totalLiftedKg` equals the lifted-only sum (a bodyweight set without extra weight adds 0, whatever the body weight log says).
17. [ ] `wrapped_crew_stats` returns null for a non-sharing caller and with < 3 sharing members who trained that year; otherwise exactly `members`, `workouts` (floor to 10), `liftedKg` (floor to 1 000), private members excluded.
18. [ ] Source scan W5 (Appendix A) finds no forbidden reference in either function.
19. [ ] **Today card (Q9):** below START WORKOUT, only while the local date is 1 Dec – 31 Jan, shows the reviewed year (dynamic), disappears on 1 Feb without a reload; opens the Wrapped instantly from the prefetched cache; "Watch again." after the real outro; no card on Me.
20. [ ] States of §6.4 (outside the window → "not available" without a request; loading; offline with / without cache; `wrapped_closed`). `/wrapped/<anything>` redirects to `/wrapped`; no URL opens a past year.
20a. [ ] **Purge (Q2):** with the device date set to February (or after `wrapped_closed`), `mova.wrapped` and `mova.wrappedSeen` are gone after the next app start or date change; both are also cleared on logout; no Wrapped data in any other storage key.
20b. [ ] **Demo (Q3):** with fewer than 3 workouts the Today card says "A demo with sample data." and `/wrapped` plays the `demoPersona` fixture with the reviewed year, the DEMO · SAMPLE DATA tag on every slide, the demo intro / outro lines, no crew slide, no SHARE, and no Supabase call for its data.
20c. [ ] **Share (Q8):** on the iPhone, SHARE opens the share sheet with a 1080 × 1920 PNG of the current slide (Save Image works); on desktop without file sharing it downloads. Every image shows "MOVA" and the reviewed year taken from the data (checked by switching the preview's year); no username, display name, avatar or email in any image; the crew image only shows the rounded totals; preview images carry "PREVIEW"; no new npm dependency.

**Quality**
21. [ ] Only tokens (colors, type, motion: `sequence.wrapped` in `motion.ts`), kg only, English copy without the banned words.
22. [ ] Accessibility per §12 (VoiceOver: open, move through three slides, hear each announced; keyboard only: full story and close).
23. [ ] Wrapped is a separate lazy chunk (main chunk size unchanged apart from the card and route stubs).
24. [ ] `LINKS.md` and `docs/decisions.md` updated.

---

## 20. Verification checklist

**Desktop (localhost or staging)**
- [ ] `/wrapped/preview`: each persona × STORY / ALL SLIDES; report and validator plausible; DevTools network shows no Supabase call.
- [ ] Reduced-motion emulation and the preview switch: every W row reduced.
- [ ] Animations panel at 25 %: W2, W6, W8, W9, W10 as specified.
- [ ] Keyboard only: open, → through, Home, End, Esc.
- [ ] Console (signed in): `supabase.rpc('get_wrapped_stats', { p_year: 2025 })` → `wrapped_closed`; response of `get_wrapped_stats(2026)` (inside the window) contains no time or body weight fields.
- [ ] Share in the preview on desktop: PNG downloads, shows "MOVA", "WRAPPED <year>" and "PREVIEW"; change the preview year → the image year changes.
- [ ] DevTools → Application → Local Storage: after setting the system date to February and reloading, no `mova.wrapped*` keys.

**iPhone (Safari, staging)**
- [ ] Preview: tap zones, swipe with flick and slow drag, rubber band at both ends, no Safari back/forward triggered (edge zone).
- [ ] Every persona fits on screen (no scrolling), including `beast` big numbers and `edge` long names; landscape works.
- [ ] Rapid tapping through the whole story: no stutter, lands on the right slide.
- [ ] VoiceOver: slide announcements, buttons labelled, charts read as text.
- [ ] Share from the preview: SHARE → share sheet → Save Image; the photo shows the slide, "MOVA" and the year; Instagram story / Messages accept it.
- [ ] Real data (after step 7): in December the Today card appears below START WORKOUT; with ≥ 3 workouts the real story opens instantly and SHARE works; DONE returns to Today; the card says "Watch again." With fewer than 3 workouts the demo plays, clearly marked, without SHARE and without a crew slide.

---

## 21. Risks

| Risk | Mitigation |
|---|---|
| A content edit in JSON breaks the story in production (no test runner, no build-time check) | Runtime validation drops bad slides, intro/outro fallbacks; the preview validator is part of the maintenance flow (§2.4). A build-time check (`node` script) can be added in phase 8 |
| Fixtures drift from the real SQL output | One registry and one `parseStats` validate both; acceptance 15 compares the real keys with the registry |
| Big Bebas numbers overflow on small phones | Glyph-count type steps + height rule (§6.3), checked on the extreme personas |
| SplitText with `text-box: trim` and masks misaligns lines on iOS Safari | Test `wipe` early (step 5); fallback: `rise` for titles if masks clip descender-free Bebas badly (a theme change in JSON, no code) |
| Count-up causes layout jank | Tabular digits, text-node writes, the final width reserved from the final value |
| Real 2026 data are almost empty (tracking just started) | Expected (Q3); members get the marked demo in 2026; the first full Wrapped is December 2027 |
| The demo is mistaken for real numbers | DEMO · SAMPLE DATA on every slide, demo intro / outro lines, no sharing, no crew slide (§6.8) |
| iOS Safari refuses `navigator.share` after async work (lost user activation) | Pre-render the PNG before the tap; share synchronously in the tap handler; "TAP TO SHARE" second tap if not ready (§6.7). Test on the iPhone in step 6, before real data |
| Canvas text differs from the DOM (fonts not loaded, Bebas metrics) | `document.fonts.load` before drawing, no fallback font; compare screen and image per layout in the preview |
| Server window and local window disagree near midnight / date line | Server margin covers UTC+14 … UTC−12 (§9.0); the client's stricter local window decides what is shown |
| Purge misses a stored copy | Only two keys exist, both in `CACHE_KEYS`; images are memory-only; acceptance 20a |
| Crew totals leak one person's year | ≥ 3 members, rounding, reciprocity (W3, W4); honest limit documented |
| Gold overuse makes gold meaningless | `gold` flag only on achievement slides, one element per slide, validator-free editorial rule documented in §4.1 |
| Scope creep (video, collages, autoplay, music) | Explicitly out (§1, Q7); share is limited to one PNG per slide |
| Main bundle grows | One lazy chunk (§3), acceptance 23 |

---

## Appendix A – RLS smoke test additions (append to `supabase/snippets/rls_smoke_test.sql`)

Same pattern as phases 4–6: run as the SQL Editor user, impersonate with `set local role …` and `request.jwt.claims` inside `begin; … rollback;`. **Run inside the window** (the tests below use 2026, valid from 30 Nov 2026 10:00 UTC to 1 Feb 2027 12:00 UTC); outside it every call correctly returns `wrapped_closed` (that is W2b). `now()` cannot be faked in a transaction, so the "February" case is covered by calling a closed year. Test members A (shares, has workouts incl. a bodyweight-only workout and a body weight entry), B (shares), C (does not share), D (shares; only needed for W3). The coder writes the SQL in the style of the phase 6 block; each test states its expectation in an `expect` comment.

| # | As | Call | Expect |
|---|---|---|---|
| W1 | `anon` | `get_wrapped_stats(2026)`, `wrapped_crew_stats(2026)` | "permission denied for function" (both) |
| W2 | A | `get_wrapped_stats(2026)` | Own numbers; `totalWorkouts` equals A's count of 2026 workouts (checked as `postgres`); no key outside §9.2 |
| W2b | A | `get_wrapped_stats(2025)`, `(2027)`, `(null)`, and `wrapped_crew_stats(2025)` | `wrapped_closed` (only the reviewed year of the current window is open) |
| W3 | A with A, B, D sharing and trained in 2026 | `wrapped_crew_stats(2026)` | Object with exactly `members`, `workouts`, `liftedKg`; `workouts` a multiple of 10, `liftedKg` a multiple of 1 000; C's workouts not included |
| W3b | A with only A and B trained (D's workouts removed inside the transaction) | `wrapped_crew_stats(2026)` | `null` (< 3 members) |
| W4 | C (not sharing) | `wrapped_crew_stats(2026)` | `null` (reciprocity) |
| W4b | a valid JWT without a profile row | `wrapped_crew_stats(2026)` | `null` (fail closed) |
| W5 | `postgres` | Source scan of `get_wrapped_stats` and `wrapped_crew_stats` (`pg_proc.prosrc`) for `body_weight`, `profiles_private`, `logged_at`, `started_at`, `finished_at`, `time_zone`, `.title`, `.note`, `workout_summaries`, `training_days`, `exercise_progress`, `exercise_records` | 0 rows |
| W6 | A | `totalLiftedKg` vs the lifted-only sum computed as `postgres` | Equal (A's bodyweight-only sets add 0) |
| W7 | A | `get_wrapped_stats(2026)` after inserting (via `save_workout`) and deleting a workout inside the transaction | Identical before and after (computed at read time) |
| W8 | A | Direct `select` of B's `workouts` | 0 rows (unchanged) |

---
---

## 22. Side fix: clear invites of deleted accounts (Invites sheet)

> **Separate from Wrapped.** Requested by the user on 2026-12-21 after the phase 6 tests. Built as the **last step of phase 7** (§16 step 9) on the same branch, in its own commits; it can be reviewed and released on its own. Amends spec 05 (§9.9 Invites sheet, §6 RLS, acceptance 10, smoke test D3).

### 22.1 Problem and goal
On production the admin's **Me → Invites** sheet lists **used invites whose account was deleted** as "Deleted account" (currently 2). They can never be removed (spec 05: "revoke = `revoked_at` (no delete)"; no delete grant), so every throwaway test account leaves a permanent row, and expired / revoked codes pile up in the history the same way.
**Goal:** the admin can remove these finished invites with a safe, visible two-tap button, one by one or all at once; nothing that still matters (open invites, invites of existing members) can be removed.

### 22.2 What can be cleared (Q12, Q13)

| Invite state (spec 05 `statusOf`) | Clearable | Why |
|---|---|---|
| **Used, account deleted** (`used_at` set, `used_by` null) | **Yes** | The account is gone; the row only says "Deleted account" |
| **Revoked** (`revoked_at` set) | **Yes** | History only |
| **Expired** (unused, `expires_at ≤ now()`) | **Yes** | History only |
| **Open** (unused, unrevoked, not expired) | **No** | Must be revoked first (existing REVOKE), then it is clearable as revoked |
| **Used by an existing member** | **No** | The record of who joined with which invite |

**Hard delete** (Q12). Security check: the invite gate looks codes up by value; a deleted code returns `unknown` from `invite_status` and the "Before User Created" hook rejects it (`invite_unknown`), so a cleared code can never be redeemed. The after-insert trigger also only matches existing, unused, unrevoked rows. The 8-character code space (32⁸) makes the generator producing the same code again practically impossible, and if it ever did, it would be a new, legitimate invite.

### 22.3 Data model & RLS (migration `20261222000800_invites_clear.sql`)
**No table or column change.** One small, idempotent migration:

1. `grant delete on public.invites to authenticated;` (table-level; RLS decides the rows).
2. Policy **"admin deletes finished invites"** `for delete to authenticated using (…)` with: `public.is_admin()` **and** (`revoked_at is not null` **or** (`used_at is not null and used_by is null`) **or** (`used_at is null and expires_at is not null and expires_at <= now()`)). `drop policy if exists` first, like the existing policies.

| Who | Delete on `invites` |
|---|---|
| `anon` | denied (no grant) |
| Member | 0 rows (no policy matches: `is_admin()` false) |
| Admin | only rows matching the policy; an open invite or a used invite of an existing member → 0 rows deleted (no error) |

Notes for the coder:
- `on delete set null` on `used_by` is what turns a deleted member's invite into "used, `used_by` null"; nothing about that changes.
- Spec 05 acceptance 10 ("cannot … delete") becomes "cannot delete open invites or invites of existing members"; smoke test **D3** (admin deletes the bootstrap invite) now expects **"0 rows deleted"** instead of "permission denied", because the bootstrap invite is used by the existing admin account and the policy filters it out. Update the D3 `expect` comment in `rls_smoke_test.sql`.
- No server function needed: `delete … returning` through the REST API, filtered by RLS.

### 22.4 Invites sheet (`InvitesSheet.tsx`)

| Where | Change |
|---|---|
| **USED** section, a row with `used_by` null ("Deleted account") | Right side of the row: `ArmedButton` `variant="ghost"` `size="s"` label **REMOVE**, armed label **TAP AGAIN TO REMOVE** (3 s, `sequence.auth.revokeArm`), `ariaLabel` "Remove invite K7MQ-4XRT of a deleted account". The row also shows the code in `body-s` `--text-low` ("K7MQ-4XRT · joined 14 Dec") so the admin knows which one it is (today it shows nothing under "Deleted account") |
| **USED** section, 2 or more deleted-account rows | Under the section's rows: `ArmedButton` `ghost s` **REMOVE ALL DELETED ACCOUNTS (2)** → armed **TAP AGAIN TO REMOVE 2** |
| **EXPIRED & REVOKED** section | Next to SHOW / HIDE OLDER: `ArmedButton` `ghost s` **CLEAR HISTORY** → armed **TAP AGAIN TO CLEAR 4**. Visible whether the list is expanded or not (the count says what goes) |
| Open invites, used rows of existing members | No change (no remove button) |

- **Not `danger` variant:** these rows are finished history; `danger` stays reserved for REVOKE, which changes what a friend can do. Ghost keeps it quiet. (Coder: if the review finds ghost too easy to confuse, `danger s` is the fallback; no other change.)
- **Call:** `from('invites').delete().in('code', codes).select('code')`. Compare the returned codes with the requested ones.
  - All deleted → remove them from state (animation §22.6).
  - Fewer returned (another device removed it first, or the server's view differs from the client's, e.g. clock skew on "expired") → remove the returned ones and reload the list (`fetchInvites`), the same "show the truth" rule as REVOKE.
  - Error / offline → nothing removed; inline `body-s` error under the button "Couldn't remove. Try again." (like `revokeError`), polite live region.
- **Client rule mirrors the policy:** a helper `isClearable(invite, now)` in `inviteStatus.ts` (revoked, expired, or used with `used_by` null). The server stays the authority.
- One clear action at a time (buttons disabled while a delete is running, like `revoking`).
- Empty sections disappear as today (USED / EXPIRED & REVOKED are only rendered when non-empty); when everything is gone the existing "No invites yet." line shows.

### 22.5 Gestures & button alternatives
**No gestures.** No swipe-to-delete (spec 05 §9.10: destructive, rare actions get a visible two-tap button). All actions are buttons, reachable by keyboard (Enter / Space) and VoiceOver.

### 22.6 Animations (reuse spec 05 A7 / A8, no new tokens)

| # | Animation | Trigger | Properties | Duration | Easing | Reduced motion |
|---|---|---|---|---|---|---|
| I1 | REMOVE → TAP AGAIN TO REMOVE (and back after 3 s) | First tap | existing A8 label morph (`ArmedButton`) | `fast` | `ease` | opacity only, no blur |
| I2 | Rows leave | Delete succeeded | leaving rows opacity → 0 **together** (no stagger: one action, one exit), then the rest of the list moves up with Flip (`captureFlip` before the state update, as revoke does); a section heading whose section becomes empty leaves with its rows | out `fast`; Flip `base` | `snappy` | opacity → 0 `fast`, then the list jumps (no Flip) |

Exit is faster than any enter in the sheet (A7 enter is `base`). Nothing animates on error.

### 22.7 Edge cases

| Case | Behaviour |
|---|---|
| The admin's own bootstrap invite (used by the admin) | Not clearable (existing member); no button |
| A member is deleted while the sheet is open | The row still shows the name until the next load; then it becomes "Deleted account" with REMOVE |
| An open invite expires while the sheet is open | It moves to history on the next load (existing behaviour); then clearable |
| Remove the same row twice quickly (two devices) | Second delete returns 0 rows → list reload, the row is already gone |
| Offline | Error line, nothing removed |
| A non-admin calls `delete` through the API | 0 rows (policy); the sheet is admin-only anyway |
| A cleared code is typed at sign-up | `invite_unknown` ("This code doesn't exist" message of spec 05 §8.2) |
| A sign-up runs with an expired code at the same moment it is cleared | The hook already rejects expired codes; nothing changes |

### 22.8 Smoke test additions (append as `-- ===== Invites clear (spec 09 §22)`)

| # | As | Action | Expect |
|---|---|---|---|
| IC1 | admin | delete a test invite whose `used_by` was set to null (create it inside the transaction with `used_at = now()`, `used_by = null`) | 1 row deleted |
| IC2 | admin | delete a revoked and an expired test invite | 2 rows deleted |
| IC3 | admin | delete an open test invite | 0 rows deleted |
| IC4 | admin | delete the bootstrap invite (used by the admin) | 0 rows deleted (D3 updated) |
| IC5 | member | delete a revoked test invite | 0 rows deleted |
| IC6 | `anon` | delete any invite | "permission denied for table invites" |
| IC7 | `postgres` | after IC1: `invite_status('<cleared code>')` | `unknown` |

All inside `begin; … rollback;` as in the earlier blocks.

### 22.9 Acceptance criteria (side fix)
25. [ ] Migration runs twice without errors; only a delete grant and one policy are added.
26. [ ] IC1–IC7 pass; spec 05's smoke test D3 `expect` comment updated.
27. [ ] The admin can remove one deleted-account invite (two taps), all deleted-account invites at once (2+), and the whole expired & revoked history (two taps); open invites and invites of existing members show no remove button and cannot be deleted through the API either.
28. [ ] Deleted-account rows show their code; a cleared code is rejected at sign-up as unknown.
29. [ ] I1 / I2 incl. reduced motion; inline error offline; the list reloads when fewer rows were deleted than requested.
30. [ ] `decisions.md`, `LINKS.md` and the spec 05 amendment note updated (§17).

### 22.10 Verification (production, after release)
- [ ] Me → Invites: the 2 "Deleted account" rows show their codes and REMOVE; REMOVE ALL DELETED ACCOUNTS (2) → two taps → both fade out, the list closes up. Reload: still gone.
- [ ] CLEAR HISTORY with expired / revoked rows → gone after two taps; an open invite and your own used invite are untouched.
- [ ] Airplane mode → REMOVE → error line, row stays.
