# Spec 08 – Crew dashboard (Phase 6)

> Status: **Approved by the user (2026-12-21), v2.** §0 and §0.1 (N1–N4) decided.
>
> **v2 changes:** reciprocity enforced on the server (a member who does not share sees only names, §4.5, §7.3, §7.4); no pinning, you are sorted like everyone else (Q1, Q15); the exact "log, then delete" behaviour (§13.1); one empty-value rule, the dash "–" (Q4, §4.0); the first-visit card lists what is shared and links to Profile (Q10); only one real account exists, no test-account clean-up (Q17).
> Author: advisor · Date: 2026-12-21 · Branch (after approval): `feature/crew-dashboard` (from `staging`)
> Sources: PLAN.md §1, §2, §4.2, §6, §8, §9.1, §10, §14 (row 6), §16 · `docs/NEXT.md` ("Next step: phase 6") · `docs/decisions.md` · specs 01 (§3.2.2 gold budget, §7 motion, §8.6 avatars), 02 (§4 pager, §6 sheets, §7.2 Crew placeholder), 03 (§6 `card-grid`), 05 (§6 profiles RLS, F5: the crew sees name + avatar, never email), 06 (§8.1 body weight privacy, "honest limit" on `logged_at`), 07 (§7.2 goal history, §7.6 `recent_records`, §8 phase 6 notes, §4.12 dashboard patterns, §6 D1–D3 frequency rule) · `supabase/migrations/20261217000100…0500` · `src/features/crew/CrewPanel.tsx`, `src/features/placeholder/*`, `src/features/profile/ProfileSheet.tsx`, `src/features/stats/*`, `src/components/{Avatar,ProgressRing,BarChart,Card,SegmentedControl,RollingNumber}.tsx`, `src/app/sheets.ts`, `src/lib/motion.ts`, `src/styles/tokens.css`.
>
> **Hard constraints (already decided, not open):** body weight and anything from `profiles_private`, `body_weight_log`, `workouts.body_weight_kg`, `body_weight_at()` and every volume that includes body weight never reach another member; crew numbers count **lifted weight only**; weekly goals are per week (history, spec 07 §7.2), so comparisons use the goal that was valid in that week; staging and production share one database; mobile first, button for every gesture, reduced motion, tokens only, **kg only**.

---

## 0. Answers (user, 2026-12-21)

All questions are **decided**. "As recommended" means the recommendation in the table stands; otherwise the **Decision** column holds the user's answer, and it overrides the recommendation text next to it (kept for the record).

| # | Topic | Decision | Sections |
|---|---|---|---|
| Q1 | Ranking | **No ranking, no pinning.** Order = most recent workout first, **you included and sorted like everyone else** (ties alphabetical). A logged-then-deleted workout must leave every crew view exactly as before (§13.1) | §4.1, §6 CW2, §9.2, §13.1 |
| Q2, Q3, Q5, Q6, Q7, Q8, Q9, Q11, Q13, Q14, Q16 | – | **As recommended** | see the table below |
| Q4 | Nothing in a category | **As recommended, with one rule:** no "nothing" sentences. A value cell with no data shows a **dash "–"**; a block that would be completely empty is left out (§4.0) | §4.0, §4.1, §4.3 |
| Q10 | Privacy switch | **As recommended** (default on, Profile switch, SEE WHAT THEY SEE). The first Crew visit shows once **a list of what is shared** and links to Profile, where it is explained again | §4.1.4, §4.4 |
| Q12 | Reciprocity | **Reversed: reciprocity applies.** Whoever does not share sees **only names** on Crew: no stats, tags, totals, crew moment, or other members' sheets. **Enforced on the server** (`crew_overview` / `crew_member` return nothing else to a non-sharing caller), not only in the UI | §4.5, §7.3, §7.4, §8 |
| Q15 | Your own row | **YOU marker stays, tap opens your own member sheet** (what the crew sees); **not pinned** (Q1) | §4.1.1 |
| Q17 | Test accounts | **Nothing to do:** only the user's admin account exists and stays in real use; all test exercises, workouts and routines were deleted; real tracking starts when everything is done | §13, §17 |

### 0.1 New points (v2) – decided 2026-12-21: N1–N4 accepted as recommended; for N3 the user creates the temporary account and Claude guides them

| # | Topic | Question | Recommendation | Affects |
|---|---|---|---|---|
| N1 | **You in "TAKING A BREAK"** | Sorted like everyone else (Q1) means you can also land in the collapsed group after 3 empty weeks. OK? | **Yes, same rule for everyone** (no special case). Your row then sits in the collapsed group like the others | §4.1.3, §9.2 |
| N2 | **Order for a non-sharing viewer** | Sorting by "most recent workout" would itself reveal who trained lately | **Alphabetical** for a non-sharing viewer (the server sends no dates to them anyway) | §4.5, §9.2 |
| N3 | **Testing with a second account** | The iPhone checks (§19) need at least two members, but the database is shared with production and only the admin account exists | **One temporary test account**, invited from production, used for the §19 checks and deleted right afterwards (deletion cascades all its data; the delete-and-restore rule of §13.1 is tested on the way) | §17, §19 |
| N4 | **Crew moment after a delete** | If the gold "everyone hit their goal" stops holding (e.g. a workout deleted) and later holds again in the same week, play it again? | **Yes:** the moment is forgotten as soon as fresh data show it no longer holds (same idea as the own-goal celebration reset, decision 2026-12-18), so the device returns to exactly the state before | §6 CW6, §9.4, §13.1 |

### 0.2 Original questions and recommendations (v1, for the record)

| # | Topic | Question | Recommendation (v1) | Affects |
|---|---|---|---|---|
| Q1 | **Ranking** | Is there a ranking (positions, "1st", leaderboard)? | ~~You are pinned first~~ (overridden, see §0). **No ranking.** No positions, no numbers in front of names, no "last place". Everyone is ordered by **most recent workout first** (the list reads as "who trained lately", not "who is best"). Ties: alphabetical | §4.1, §6 CW2, §9.2 |
| Q2 | **Fairness: the one comparable number** | What does each row show at a glance? | **Progress toward the person's own weekly goal** ("2/3" with a small chalk ring). Without a goal: the plain count ("2 workouts"). Absolute numbers (sets, kg lifted) appear only in the crew totals and in the member sheet, never side by side as a comparison | §4.1, §4.3 |
| Q3 | **Categories** | Which stats exist on Crew? | Per member: **workouts this week vs own goal**, **goal met in the last 4 weeks**, **sets**, **kg lifted** (lifted weight only), **records (PRs)**, **muscle groups trained**, **training days**. **Not shown:** body weight, durations, times of day, notes, workout titles, exercise lists, custom exercise names, a volume leaderboard | §4, §7 |
| Q4 | **Nothing in a category** | What if someone has 0 in a category? | **Neutral, never red.** ~~Row: "No workout yet this week"~~ (v2: a dash "–" instead, §4.0). Member sheet: blocks with nothing to show are left out (no "0 records"). No goal → no ring, no nudge to set one | §4.0, §4.1, §4.3, §13 |
| Q5 | **Time frame and reset** | This week / month / all time? When is the reset? | **This week (Monday–Sunday)** as the main view, reset Monday 00:00 in each person's local time (their `week_start`). Plus a one-line **last-week recap** under the crew totals and **12 weeks of bars** in the member sheet. No month view, no all-time totals (all-time favours whoever joined first) | §4.1, §4.2, §4.3, §7.4 |
| Q6 | **Inactive members** | What happens after X weeks without training? | After **3 full weeks without a workout** (and not new), a member moves into a collapsed group **"TAKING A BREAK"** at the end of the list: avatar + name only, no dates, no counts. The first workout back moves them up with a **BACK AT IT** tag for that week | §4.1, §9.2, §13 |
| Q7 | **Positive tags** | Which "motivation" tags exist? | At most **one chalk tag per row**, by priority: **PR** (a record this week) › **BACK AT IT** (first workout after ≥ 2 empty weeks) › **ON FIRE** (goal met in each of the last 3 full weeks) › **NEW** (joined in the last 14 days). No negative tags, no streak counters (streaks stay "later", spec 07 Q4) | §4.1, §9.2 |
| Q8 | **Gold on Crew** | Do members who met their goal get a gold ring? | **No: rings on Crew stay chalk** (a full chalk ring + "GOAL MET" text). Many gold rings would break the one-gold-per-screen rule (spec 01 §3.2.2). The **only gold on Crew** is the rare crew moment **"EVERYONE HIT THEIR GOAL"** (all sharing members with a goal, at least 2, met it this week), played once per week per device. In the member sheet the only gold is the NEW badge of a record from the last 7 days | §4.1, §4.3, §6 CW6 |
| Q9 | **Records of others** | Can you see other members' PR values (e.g. "Bench 102.5 kg")? | **Yes, with values, for global exercises**, last 4 weeks + this week, up to 5. Records on **custom exercises** are counted but shown as "Own exercise" without the name (custom exercises are private, spec 06 §8) | §4.3, §7.5 |
| Q10 | **Privacy switch** | Default and wording of `show_on_dashboard`? | **Default on** (column default; it is an invite-only friends app). Profile sheet gets a switch **"Share my training with the crew"** with a plain list of what is shared and what never is, and a **SEE WHAT THEY SEE** button that opens your own member sheet. A one-time **"What your crew sees"** card on Crew tells existing members about it | §4.1.4, §4.4, §2.5 |
| Q11 | **Members who don't share** | Are private members listed? | **Yes, but only as a quiet line at the end:** "Also in the crew: Ana, Ben" with small avatars (their name and avatar are visible to everyone anyway, spec 05 F5). No stats, not in the crew totals (otherwise totals minus the others would reveal their numbers) | §4.1, §7.4, §13 |
| Q12 | **Reciprocity** | Does a private member still see the others? | ~~Yes, no "share to see" rule~~ (**reversed by the user**: a non-sharing member sees only names, enforced on the server) | §4.5, §7, §8 |
| Q13 | **Training days in the member sheet** | How much of a workout is visible? | **Day, main muscle groups, sets, kg lifted** ("TUE 15 DEC · Chest, Triceps · 18 sets · 4 250 kg"). **Never** title, note, exercise list, times, or a tap into the workout. PLAN §8: aggregates only | §4.3, §7.5 |
| Q14 | **Crew totals** | Show a crew-wide block on top? | **Yes:** "CREW THIS WEEK": workouts, sets, kg lifted, goals met (counted, never "x of y"). Cooperative framing ("the crew did this together"). Sharing members only | §4.1.2 |
| Q15 | **Your own row** | Where are you, and what does tapping yourself do? | ~~Pinned first~~ (v2: sorted like everyone else), **marked YOU** (avatar ring). Tap opens **your own member sheet as the crew sees it** (a privacy preview) | §4.1, §4.3 |
| Q16 | **Freshness** | Realtime updates? | **No Realtime in phase 6** (PLAN: optional bonus later). The list refreshes when the Crew tab becomes active (if older than 60 s), when the app returns to the foreground on Crew, and after you save a workout | §9.3, §14 |
| Q17 | **Test accounts on the shared database** | Staging tests create accounts that real friends would see on production Crew | **No code for this.** (v2: no clean-up needed, only the admin account exists; see §0 and §0.1 N3.) Splitting the databases stays F7 | §13, §17 |

---

## 1. Goal & scope

**Goal:** you open the Crew tab and see, in one glance, that your friends are training: who trained lately, how each of them is doing **against their own weekly goal**, who set a record, and what the crew did together this week. It motivates without pressure: no ranking, no last place, no shaming words, no body-related numbers. Everything comes from server-side aggregates; nobody's raw workouts, notes or body weight ever leave their account.

**Done when (PLAN §14):** "Friends visible with fair stats". Concretely: a member opens Crew and sees the crew totals, everyone sharing (themselves included, marked YOU) ordered by their latest workout with a goal ring or count, positive tags, a collapsed "taking a break" group and a line of private members; taps a friend and sees that week's days, 12 weeks of bars, muscle groups and recent records; switches their own sharing off in Profile, sees the effect in the preview, and from then on sees only names on Crew (reciprocity, Q12). Logging a workout and deleting it again leaves every crew view as it was (§13.1).

| In phase 6 | Out of phase 6 |
|---|---|
| Crew panel with totals, last-week recap, your row, member rows, tags, "taking a break" group, private line, empty states | Realtime updates (later bonus, PLAN §14) |
| Member sheet `/crew/member/:username` (also your own preview) | Reactions, high fives, comments, feed, chat (PLAN §2 "not planned") |
| Privacy switch in Profile + one-time info card on Crew | Several crews / groups, friend requests (the whole app is one crew) |
| Two `security definer` RPCs `crew_overview`, `crew_member` + `private` schema helpers | Leaderboards, rankings, all-time totals, monthly view |
| "EVERYONE HIT THEIR GOAL" crew moment | Streak counters, badges (later, spec 07 Q4) |
| Removal of the phase 2 placeholders (Demo sheet, fake crew, `Filler`) | Push notifications ("Alex just trained") |
| `/dev/ui` Crew section with local fake data | Wrapped (phase 7) |

**Data model changes (§7):** **no new table, no column change.** New schema `private` (not exposed by the API), helpers `private.assert_crew_call`, `private.member_records`; public RPCs `crew_overview(date)` and `crew_member(text, date)`; one index `workouts (week_start, user_id)`. One migration file `20261221000600_crew.sql`.

**RLS impact (§8):** **no policy changes.** All existing owner-only policies stay; the only cross-member read path is the two `security definer` RPCs, which return a fixed list of safe aggregates and are written so they cannot touch body weight data (checked by a smoke test that scans the function sources). They also enforce **reciprocity**: a caller with `show_on_dashboard = false` gets names only. `show_on_dashboard` is already user-updatable (spec 05 §6).

---

## 2. User flows

### 2.1 Open Crew (normal week)
1. Swipe to Crew or tap **Crew** in the bottom bar. First time this app session: the totals count up and the rows build in (CW1); later visits are static (frequency rule).
2. Top: `WEEK 51 · 14–20 DEC`, title **CREW**, then the **CREW THIS WEEK** card: "14 WORKOUTS · 312 SETS · 48 240 KG LIFTED", "3 goals met", and below a quiet line "Last week: 17 workouts · 5 goals met".
3. Rows by latest workout: Bea (trained today, **PR** tag, "3/3", "Goal met"), then your row (**YOU**, avatar ring, trained yesterday, "2/3"), Alex (trained yesterday, "1/4"), Chris (trained Tue, no goal, "2 workouts")… Your row moves like everyone else's: after your next workout you are on top.
4. At the end: **SHOW 2 TAKING A BREAK** (collapsed), and "Also in the crew: Ana" (private).

### 2.2 Look at a friend
Tap Bea → member sheet: avatar, "Bea", "@bea · in the crew since Dec 2026", tag **PR**. THIS WEEK: ring "3/3", "Goal met", tiles SETS 54 · KG LIFTED 11 820. DAYS: three rows (date, muscle groups, sets, kg). LAST 12 WEEKS: bars with her goal line, "Goal met in 3 of the last 4 weeks". MUSCLE GROUPS this week. RECENT RECORDS: "Bench press · Heaviest 70 kg × 5 · Tue 15 Dec" with a gold **NEW** badge. Close with ✕, swipe down, Esc or back.

### 2.3 Monday morning
All counts are 0. Rings are empty ("0/3"), counts without a goal show "–", the order still follows the latest workout (from last week), the totals tiles show "–" and last week's recap moves up as the main line. No sentences about missing training; nobody looks behind.

### 2.4 The crew moment
The last member with a goal saves the workout that meets it. The next time anyone opens Crew that week (Crew active, data fresh), the totals card shows **EVERYONE HIT THEIR GOAL** in gold, building letter by letter (CW6), once per week per device. Afterwards it stays as static gold text for the rest of the week.

### 2.5 Privacy
1. First Crew visit after this release: a card **WHAT YOUR CREW SEES** on top with the list of shared things (§4.1.4) and what is never shared. Buttons **GOT IT** (dismiss, remembered per user on this device) and **SHARING SETTINGS** (opens Profile, where the switch and the same list are).
2. Profile → switch **Share my training with the crew** off → saved at once (needs a connection). The hint under the switch says it plainly: "If you stop sharing, you also stop seeing the crew's training." Others see you only in the "Also in the crew" line after their next refresh.
3. From now on **you see only names** on Crew (§4.5): one alphabetical list, no stats, tags, totals or member sheets of others. A card explains why and links to Profile. Switching sharing back on restores everything on the next load.
4. Profile → **SEE WHAT THEY SEE** → your member sheet with "This is what your crew sees." (or "Your crew sees only your name and avatar." when off) and **‹ PROFILE**.

### 2.6 Alone in the crew
Only you exist (the state right after release: the admin account is the only account, Q17): your row, then a card "It's just you so far." · admin: **INVITE A FRIEND** (`secondary m`) → Invites sheet; member: "Invites come from the admin." Totals are hidden while nobody else shares (they would only repeat your row).

### 2.7 Log a workout, then delete it
Alex saves a workout → on the next refresh Alex moves to the top, the count rolls, perhaps a PR tag and the totals grow. Alex deletes the workout → on the next refresh **everything is exactly as before**: Alex moves back to the old place (Flip), the count, ring, tag, sub-line, totals and the taking-a-break group are as they were, and a gold crew moment that no longer holds disappears. Details: §13.1.

---

## 3. Routes & navigation

### 3.1 New sheet (addition to `src/app/sheets.ts`)

| Id | Path (relative to the tab) | Title | Opened from |
|---|---|---|---|
| `member` | `member/:username` | the member's display name from the crew cache, else `@username`, else "Crew member"; your own: "You" | Crew row tap; Profile → SEE WHAT THEY SEE (swap, `state.from = { sheet: 'profile' }`, shows **‹ PROFILE**) |

- Usernames are fixed after sign-up (decision 2026-12-17), so the URL is stable and readable (`/crew/member/bea`).
- Unknown username or a deleted member → body "This member isn't in the crew anymore." (RPC returns null).
- A **non-sharing viewer** cannot open other members (rows are not pressable, §4.5); a direct URL shows the header (name, avatar) and the locked note of §4.5 (`crew_member` returns `{"locked": true}`). Their own sheet still opens (preview).
- One-level sheets and swap semantics as spec 02 §6.1 / spec 07 §3.1.

**Removed:** sheet id `demo` and its route (§11).

### 3.2 `LINKS.md` (coder updates it, §16)
- **Crew** row: "Main area 2: crew totals for the week, everyone's progress toward their own goal, records, who is taking a break. No ranking."
- New row **Member** `/crew/member/<username>`: "Sheet: one crew member's week, 12 weeks of bars, muscle groups, recent records (aggregates only). Your own username shows what the crew sees."
- Remove the **Demo sheet** row.
- **Profile sheet** description: add "share-with-crew switch".

---

## 4. Screens

All screens use only tokens, `type-*` utilities and existing components (`Card`, `Button`, `Avatar`, `ProgressRing`, `BarChart`, `HBarList`, `RollingNumber`, `Switch`, `SheetShell`, `SheetBack`). **No chalk-filled primary button on Crew** (nothing to "do" there; START WORKOUT lives on Today). Touch targets ≥ 48 px. Numbers tabular. **Copy rule:** never "behind", "missed", "last", "only", "inactive", "lazy", "streak broken"; no red, no down arrows.

### 4.0 Empty values: the dash rule (Q4)

One rule everywhere on Crew and in the member sheet:

| Situation | Shown |
|---|---|
| A **value cell** exists but there is no data (count without a goal at 0, sets 0, kg lifted 0, never trained, no workout in the sub-line period) | **"–"** (en dash, `--text-low`, tabular, `aria-label` / spoken "no data") |
| A **fraction toward a goal** ("count/goal") | Always the real numbers, also "0/3": the goal half is data, and the empty ring already says it |
| A **block** that would contain only dashes or nothing (DAYS, MUSCLE GROUPS, RECENT RECORDS, "goal met in x of 4", the goals line, the last-week recap at 0) | **Left out** entirely |
| A **state** that needs explaining (alone in the crew, a private member, you are not sharing, offline, unknown member) | One short explanatory sentence (these are not empty values) |

No "No workout yet this week", "No records", "0 kg" or similar sentences anywhere.

### 4.1 Crew panel (`src/features/crew/CrewPanel.tsx`, rewritten)

Order top to bottom:

| Block | Content |
|---|---|
| Header | `label` `--text-mid` "WEEK 51 · 14–20 DEC" (the viewer's local week, same formatter as Today), `<h1 id="title-crew">` "CREW" `type-display-title` |
| Intro card (once, §4.1.4) | Only until dismissed |
| Totals (§4.1.2) | "CREW THIS WEEK" card; hidden when no other member shares (§2.6) |
| Member rows | Sharing members **including you** who are not taking a break, most recent workout first (Q1); **no pinning**, your row is marked YOU (§4.1.1) |
| Alone card | Only when you are the only profile (§2.6) |
| Taking a break (§4.1.3) | Collapsed group, only if anyone qualifies |
| Private line | `body-s` `--text-low` "Also in the crew:" + up to 6 `Avatar xs` + names joined with ", " ("+ 3 more" after 6). Not pressable (there is nothing to open). Only if any member does not share |
| Status line | Offline / stale only: `body-s` `--text-low` "Offline · updated 10:24" or "Updated 10:24" when older than 10 min |

Rows sit in a `<ul>` with the `card-grid` utility (1 / 2 / 3 columns by tier, spec 03 §6). The totals and intro cards span the full width.

**If you do not share,** this whole layout is replaced by the names-only view of §4.5.

#### 4.1.1 Member row (`CrewRow.tsx`)

```
┌──────────────────────────────────────────────────┐
│ (blob)  Bea                     [PR]     ◔  3/3  │   name title-s · tag label-s outline · ring s · count display-xs
│         Trained today · Goal met                 │   sub-line body-s --text-low
└──────────────────────────────────────────────────┘
```

| Part | Spec |
|---|---|
| Container | `Card pressable compact` → `openSheet('member', username)`; min height 72 px |
| Avatar | `Avatar size="m"` (40 px), static, `alt=""` (the name is next to it). Your row: `ring` (chalk) |
| Name | `title-s` `--text-hi`, display name, else `@username`; one line, ellipsis. Your row: name + `label-s` "YOU" |
| Tag (Q7) | At most one, `label-s` `--text-hi`, 1 px chalk outline, radius-full, height 24 px: **PR**, **BACK AT IT**, **ON FIRE**, **NEW** (priority in that order, rules §9.2). The same rules apply to your row |
| Goal ring (Q2) | With a goal this week: `ProgressRing size="s"` (40 px, chalk, `tone="primary"` always on Crew, Q8), value = count / goal (capped visually at 1), next to it `display-xs` tabular "3/3" ("4/3" when over, "0/3" at zero, §4.0). Without a goal: no ring, `display-xs` "2" + `label-s` `--text-mid` "WORKOUTS" ("1 WORKOUT"); at 0: `display-xs` "–" and no label (row only; the member sheet tile keeps its label, §4.3) |
| Sub-line | `body-s` `--text-low`, up to two parts joined with " · ": (1) last workout: "Trained today" / "Trained yesterday" / "Trained Tue" (≤ 6 days ago) / "Trained 8 Dec" (older) / **"–"** when never trained (§4.0); (2) "Goal met" when met this week, otherwise nothing. No sentences about a missing workout. Never "1 more to go" for others (that is Today's caption for yourself) |
| Your row extras | Sorted like everyone else (Q1). Your count and your last workout date include your **pending outbox** workouts of this week, exactly like Today's ring (§9.3), so Crew never contradicts Today. Your ring is chalk here (Today owns your gold) |
| `aria-label` | "Bea, 3 of 3 workouts this week, goal met, trained today, new record this week. Open" · without goal "Chris, 2 workouts this week, trained Tuesday. Open" · no data "Dana, no workouts this week. Open" · you "You, 2 of 3 workouts this week. Open what your crew sees" |

#### 4.1.2 Crew totals (`CrewTotals.tsx`, Q14)

> **Amended 2026-12-29** (user; fix after 1.9.0): the tiles sit in two columns at every width, with and without the cardio tile (spec 12), as they already did on medium. In three or four columns on a phone a five-digit kg total ran into the cardio time or out of the card.

| Part | Spec |
|---|---|
| Card | `Card` (static), full width, `label` "CREW THIS WEEK" |
| Numbers | Three `StatLockup`-style tiles in a row (wrap on narrow): **WORKOUTS** "14", **SETS** "312", **KG LIFTED** "48 240" (spec 06 §9.4 number formatting, thin space thousands; unit is kg, never tonnes). `display-m` tabular via `RollingNumber`. A tile at 0 shows "–" (§4.0) |
| Goals line | `body-m` `--text-hi` "3 goals met" ("1 goal met"; hidden at 0; never "3 of 5") |
| Crew moment (Q8) | When **everyone who shares and has a goal this week (≥ 2 such members) met it**: the goals line is replaced by `type-display-s` `--accent` "EVERYONE HIT THEIR GOAL" (CW6 the first time per week per device, static gold afterwards). The only gold on Crew |
| Recap | `body-s` `--text-low` "Last week: 17 workouts · 5 goals met" (from the arrays, §9.2; "· x goals met" omitted at 0; the whole line omitted when last week had 0 workouts). When this week's tiles are all "–" (e.g. Monday morning), the recap moves above the tiles as `body-m` `--text-mid`; no "New week." sentence |
| Footnote | `body-s` `--text-low` "Lifted weight only. Bodyweight reps count their extra weight." (once, under the tiles; explains why calisthenics volume is lower and that no body weight is involved) |
| Who counts | Members with `shares = true` (you included only if you share). Private members never, so totals cannot be used to compute anyone's hidden numbers |

#### 4.1.3 Taking a break (Q6)

| Part | Spec |
|---|---|
| Who | Sharing members (**you included**, same rule for everyone, §0.1 N1) who are **not NEW** and have **no workout this week and in the 3 full weeks before** (`last_workout_date < week_start − 21` or never trained) |
| Collapsed | `Button secondary m` full width "SHOW 2 TAKING A BREAK" (`aria-expanded="false"`, `aria-controls`) |
| Expanded | Button label "HIDE TAKING A BREAK"; below it compact rows (56 px): `Avatar s` + name `body-m` `--text-mid`, still pressable → member sheet. **No dates, counts or rings** in these rows |
| State | Expanded state kept in memory for the app session only |
| Coming back | Their first saved workout puts them back in the main list with **BACK AT IT** (§9.2) |

#### 4.1.4 Intro card (Q10, `CrewIntroCard.tsx`)

> **Amended by spec 12 §10** (and §6.6, §11.6; cardio, 2026-12-22): `SHARED_ITEMS` gains the line "Cardio: activity, distance and time"; the "Never" line is unchanged. The card is shown once more to sharing members (storage version bump) so everyone sees the new line.

- Shown once on the first Crew visit and until dismissed, per user per device (`mova.crewIntro`, §10). Shown to sharing members only (non-sharing members get the §4.5 card instead).
- `Card` with `label` "WHAT YOUR CREW SEES", then a `<ul>` of the shared things, `body-m` `--text-hi`, one per line:
  - Workouts per week and your weekly goal
  - Sets and kg lifted (lifted weight only)
  - Your records (exercise and value; own exercises without their name)
  - Muscle groups and training days
- `body-m` `--text-mid`: "Never: body weight, notes, times, workout titles, own exercise names." and "You can stop sharing in Profile. Then you see only names here too."
- Buttons: **GOT IT** (`secondary s`) · **SHARING SETTINGS** (`ghost s`) → `openSheet('profile')`, where the switch and the same list are explained again (§4.4).
- The list is one constant (`SHARED_ITEMS` in `crew.ts`) used by this card and the Profile hint, so both always say the same.

#### 4.1.5 Loading, offline, errors

| State | Behaviour |
|---|---|
| Cache present | Render from `mova.crew` at once, refresh in the background (§9.3) |
| No cache, loading | Header + 3 static placeholder rows (`--surface-1` blocks, no shimmer, `aria-busy="true"`) |
| No cache, offline / error | `body-m` `--text-mid` "Can't load your crew. Check your connection." + **TRY AGAIN** (`secondary m`) |
| Server `invalid_week` | "Couldn't load your crew. Check your phone's date." + TRY AGAIN |
| Cache from an older week | Shown with the status line; counts are **not** shown as this week's: rows show only name + sub-line part (1) until fresh data arrive (a stale "3/3" from last week would be wrong on Monday) |

**Gold on Crew:** only the crew moment line (Q8).

**Wide tiers:** header and cards in the content frame; rows in `card-grid` (2 columns medium, 3 expanded); totals card full width. The member sheet opens as the side sheet (spec 03 §8).

### 4.2 Data shown per member, at a glance (summary)

| Field | Row | Member sheet | Totals | Source |
|---|---|---|---|---|
| Workouts this week | ✔ (vs goal) | ✔ | ✔ | `week_counts[1]` |
| Goal this week | ✔ ring | ✔ | goals met | `week_goals[1]` |
| Goal met in last 4 weeks | – | ✔ (only if ≥ 1) | – | arrays 2..5 |
| 12-week bars + goal line | – | ✔ | – | arrays |
| Sets this week | – | ✔ | ✔ | `week_sets` |
| kg lifted this week | – | ✔ | ✔ | `week_lifted_kg` |
| Records this week | tag | ✔ list (4 weeks + this) | – | `week_prs`, `crew_member.records` |
| Training days this week | sub-line (last one) | ✔ rows | – | `last_workout_date`, `crew_member.days` |
| Muscle groups this week | – | ✔ | – | `crew_member.muscle_sets` |
| Body weight, volume incl. body weight, times, titles, notes, exercise lists, custom exercise names | **never** | **never** | **never** | not returned by any crew RPC |

### 4.3 Member sheet (`/:tab/member/:username`, `MemberSheet.tsx`)

| Block | Content |
|---|---|
| Back (only from Profile) | **‹ PROFILE** (`SheetBack`) |
| Preview note (your own sheet only) | `body-s` `--text-mid` in a `--surface-2` strip: "This is what your crew sees." / not sharing: "Your crew sees only your name and avatar right now." + **SHARING SETTINGS** (`ghost s`) → swap to `profile` |
| Header | `Avatar size="l"` (56 px, static), name `title-l` (or `display-s` if the type scale has no `title-l`; coder checks `typography.css`), `body-s` `--text-low` "@bea · in the crew since Dec 2026", the row's tag (same rule) |
| Private member (not you) | Header only, then `body-m` `--text-mid` "Ana keeps training private." Nothing else |
| You don't share (viewer locked, Q12) | Header only, then the §4.5 locked text "You don't see the crew's training while you keep yours private." + **SHARING SETTINGS** (`ghost s`) → swap to `profile`. Only reachable by a direct URL (rows are not pressable then) |
| THIS WEEK | `label` "THIS WEEK". Left: `ProgressRing size="m"` chalk, center `display-m` "3/3" (no goal: no ring, `display-m` "2" + `label` "WORKOUTS"; at 0 without a goal: "–" with the label "WORKOUTS", a tile keeps its label, §4.0). Right: `body-m` "Goal met" / "Goal: 3 a week" / nothing without goal; tiles **SETS** "54", **KG LIFTED** "11 820" (`display-s`). Values at 0 show "–" (§4.0); with a goal the ring still reads "0/3" |
| DAYS (this week, only if ≥ 1) | Plain rows (not buttons, 48 px): `label` `--text-mid` "TUE 15 DEC", `body-m` "Chest, Triceps · 18 sets · 4 250 kg" (kg hidden at 0, muscle groups of the day = catalogue groups only from the cached `muscle_groups`: custom exercises without a group count in sets and kg but are not named, "Other" appears in MUSCLE GROUPS only; two workouts on one day: "2 workouts · …") |
| LAST 12 WEEKS | `label` "LAST 12 WEEKS". `BarChart` (spec 07 §4.12 A pattern): 12 slots oldest left, bars `--primary-60`, current week `--primary`, zero weeks a baseline tick, weeks before joining empty, dashed goal step line where a goal existed. x labels "29 SEP" … "THIS WEEK". Under it `body-s` "Goal met in 3 of the last 4 weeks." (full weeks only, only weeks that had a goal and were after joining; hidden at 0 and when no week had a goal) |
| MUSCLE GROUPS (this week, only if ≥ 1 set) | `label` "MUSCLE GROUPS", `body-s` `--text-low` "Sets this week, main muscle group per exercise." `HBarList` in catalog order, chalk only, no toggle |
| RECENT RECORDS (only if ≥ 1) | `label` "RECENT RECORDS". Up to 5 rows, newest first (one per exercise and workout, first type in the order weight › e1RM › reps › extra › time): `title-s` exercise name or "Own exercise", `body-s` "Heaviest 70 kg × 5 · Tue 15 Dec" (wording as spec 07 §4.6, incl. "(was 67.5)" in `--text-low`). Right: chalk `PR` chip; the newest row, if within 7 days, a **gold NEW** badge instead (the only gold in the sheet). Rows are **not** pressable (others' exercise details are private) |
| Loading | Header and THIS WEEK from the crew cache at once (the overview row has everything for them); DAYS / MUSCLE GROUPS / RECORDS show 2 placeholder blocks until `crew_member` answers |
| Offline / error | The cached parts stay; below: `body-s` "Can't load more right now." + TRY AGAIN |
| Unknown / deleted | "This member isn't in the crew anymore." |

**Gold in the member sheet:** at most the one NEW badge.

### 4.4 Profile sheet additions (`ProfileSheet.tsx`, Q10)

Insert after the body weight row, before the password form:

| Part | Spec |
|---|---|
| Switch | `Switch` label "Share my training with the crew", bound to `profile.show_on_dashboard`. Below it (the explanation "again", Q10): `body-s` `--text-mid` the same `SHARED_ITEMS` list as the intro card, then `body-s` `--text-low` "Never: body weight, notes, times, workout titles, own exercise names." and "If you stop sharing, you also stop seeing the crew's training. Your name and avatar stay visible." |
| Save | On change: optimistic UI, `from('profiles').update({ show_on_dashboard }).eq('id', userId).select(PROFILE_COLUMNS).single()` → `setProfile` (as the name save does). Error / offline: switch flips back, `body-s` error "Couldn't save. Check your connection." Polite live region "Sharing on" / "Sharing off" |
| Preview | **SEE WHAT THEY SEE ›** (`secondary m`, full width) → swap to `member/<own username>` with `state.from = { sheet: 'profile' }` |
| After a change | The crew cache is dropped and reloaded (`useCrew.refresh()`), so Crew switches between the full view and the names-only view without waiting for the 60 s rule |

### 4.5 Names-only view for a non-sharing viewer (Q12, reciprocity)

Shown instead of §4.1 when **your** `show_on_dashboard` is false. The server already sends no stats for anyone but you (§7.3), so the client cannot show more even by mistake.

| Block | Content |
|---|---|
| Header | Unchanged (week label, CREW) |
| Locked card | `Card`: `label` "YOU'RE NOT SHARING", `body-m` `--text-hi` "You don't see the crew's training while you keep yours private." + **SHARING SETTINGS** (`secondary s`) → `openSheet('profile')`. Replaces the intro card; not dismissible (it explains the state) |
| Names | One `<ul>` of **everyone, you included**, **alphabetical** (§0.1 N2: recency would leak information): `Avatar s` + name `body-m` `--text-hi`; your row with the avatar ring + "YOU". Rows of others are **not pressable** and show nothing else (no ring, count, tag, sub-line, dash). Your row is pressable → your own member sheet (preview: header + "Your crew sees only your name and avatar right now.", no own stats; confirmed by the user 2026-12-21, review 08 deviation 2) |
| Not shown | Totals, recap, crew moment, tags, taking-a-break group, private line (everyone is in the one list) |
| Alone | Only you: the locked card + your row + the §2.6 alone card |
| Animations | CW1 reduced to the list's opacity entrance (`fast`); no rings, no Flip (alphabetical order changes only with names) |

**Gold:** none.

---

## 5. Gestures & button alternatives

| Gesture | Where | Button / keyboard alternative |
|---|---|---|
| Horizontal swipe between tabs | Crew panel (existing pager, spec 02 §4) | Bottom bar / rail / sidebar links |
| Tap a row | Crew list, taking-a-break rows | Rows are buttons (Enter / Space); VoiceOver activates them |
| Swipe down to close | Member sheet | ✕, Esc, scrim, browser back (spec 02 §6) |
| – | Show / hide taking a break | The button itself (no gesture) |

**No new gestures** in phase 6. The member sheet's bar chart has no scrub (the numbers that matter are in text); the rows in it are plain text. Nothing on Crew uses horizontal drag, so the pager keeps every horizontal swipe.

---

## 6. Animations
> Amended by spec 10 §7 (phase 8): CW2 (leaving row fades out first), CW3 (tag crossfade) and CW6 / CW6b (true crossfade) are refined as originally written here; this reverts review 08 deviations 5a, 5b and 5d.

All values from `motion.ts` / `tokens.css`; GSAP inside `useGSAP` with a scope ref; every path branches on `useReducedMotion()`; only `transform`, `opacity`, the existing ring arc (`setArc`) and color transitions. **Frequency rule:** Crew is a main tab visited many times a day, so it gets **one** entrance per app session (CW1) and is static afterwards; changes animate only as a morph between two states (CW2).

New one-off values in `sequence.crew` (`motion.ts`):

```ts
crew: {
  rowY: 8,                                        // CW1, CW2: row travel in px
  rowDelays: [0, 0.04, 0.07, 0.09, 0.11, 0.12],   // CW1: first six rows, non-uniform; later rows reuse the last value
  totalsAfter: 0.06,                              // CW1: rows start this long after the totals card
  momentLetterStagger: 0.045,                     // CW6: between the letters of EVERYONE HIT THEIR GOAL
  momentLetterScale: 0.9,                         // CW6: letter start scale (with opacity 0)
  recordY: 8,                                     // CW7: record row travel in px
},
```

| # | Animation | Trigger | Properties | Duration | Easing | Reduced motion |
|---|---|---|---|---|---|---|
| CW1 | **Crew first reveal** (once per app session) | Crew becomes the active panel after `whenSplashLeaving()`, data (cache or network) are present, and it has not played this session (memory flag `crewRevealed`) | Totals card opacity 0 → 1 + `y` `rowY` → 0; its three numbers count up (`RollingNumber`, as spec 06 F18); `totalsAfter` later the rows: opacity 0 → 1 + `y` `rowY` → 0 with `rowDelays` (one entrance for the list container; rows below the fold use the last delay); each row's ring draws with the existing `ProgressRing` mount draw (0 → value, `ring.mountDelay`). The private line and break button fade with the last row | card, rows `base`; count-up `emphasis`; ring `emphasis` (existing) | `snappy` | everything opacity 0 → 1 `fast`, all at once; numbers and rings in their final state |
| CW2 | **Data changed while Crew is visible** | A refresh returns different data while Crew is the active panel (incl. a deleted workout: the same morph in the other direction, §13.1) | Values: `RollingNumber` digits; ring arc tween (existing G2 behaviour). **Order change:** GSAP `Flip` from the old positions (rows move to their new place); a new row: opacity 0 → 1 + `y` `rowY` → 0; a removed row: opacity → 0, then the rest Flip into place. Tag swap: CW3 | digits `fast`; arc `slow`; Flip `base`; enter `base`; exit `fast` | digits / enter / exit `snappy`; Flip and arc `soft` / `snappy` (arc as existing) | digits swap; arc instant; **no Flip**: rows jump to their order with a `fast` opacity crossfade of the moved rows |
| CW2b | Data changed while Crew is **not** visible | Refresh on another tab, or before the first reveal | **None**, applied silently (the next visit shows the result; CW1 if not played yet) | – | – | – |
| CW3 | Tag appears / changes / disappears | Row data change | old tag opacity → 0, new tag opacity 0 → 1 (crossfade in place, width snaps) | `fast` | `snappy` | same |
| CW4 | Taking a break expand / collapse | SHOW / HIDE button | expand: rows opacity 0 → 1 + `y` `rowY` → 0, `duration.stagger` between rows (one group entrance); the height change itself is **not** animated (no layout animation); collapse: instant (fast where the system responds) | expand `base` | `snappy` | expand opacity `fast`, no travel, no stagger |
| CW5 | Intro card dismissed | GOT IT | card opacity → 0 + `scale` 1 → 0.98; then the content below moves up with Flip | out `fast`; Flip `base` | `snappy` / `soft` | card opacity → 0 `fast`, content jumps up |
| CW6 | **EVERYONE HIT THEIR GOAL** (crew moment) | Fresh (network) data render while Crew is active and §9.2 `everyoneMet` is true and `mova.crewMoment` is not this week. Never from cache alone, never on another tab (it waits for the next time Crew is active) | the goals line crossfades out; "EVERYONE HIT THEIR GOAL" (`type-display-s`, `--accent`) builds letter by letter (SplitText chars from `lib/gsap`, opacity 0 → 1 + `scale` `momentLetterScale` → 1, `momentLetterStagger`); polite live region "Everyone in the crew hit their weekly goal". No haptics (not the viewer's own action), no sparks (the personal G3 on Today stays the bigger moment). Then static | letters `base` each | `snappy` | gold text opacity 0 → 1 `fast`, no scale; the live region still announces |
| CW6b | Crew moment no longer true (a goal raised, a workout deleted) | Fresh data with `everyoneMet` false | gold line opacity → 0, goals line opacity 0 → 1 (left out if 0 goals met). **The moment is forgotten** (`mova.crewMoment` cleared for this week, §9.4, §0.1 N4), so reaching it again this week plays CW6 again | `fast` | `snappy` | same |
| CW7 | Member sheet content | Sheet open (each open: sheets are occasional) and data present | THIS WEEK ring: existing mount draw; LAST 12 WEEKS: `BarChart` reveal (bars `scaleY` 0 → 1 from the baseline, `progress.barStagger`, goal line after the last bar, as spec 07 D1); MUSCLE GROUPS: `HBarList` reveal; RECENT RECORDS rows opacity 0 → 1 + `y` `recordY` → 0 with `progress.recordDelays`; the NEW badge `scale` `progress.prScale` → 1 + opacity after its row. DAYS: no animation (plain text). Parts that arrive later (from `crew_member`) reveal when they arrive, once per open | bars `base`; rows `base`; badge `base`; ring `emphasis` | bars / rows `snappy`; badge `bouncy` | final state, whole sections opacity 0 → 1 `fast` |
| CW8 | Sharing switch, own row label | Switch toggled | existing `Switch`; your row's tag crossfade (CW3) | existing | existing | existing |
| – | Rows / buttons pressed | – | existing `Card pressable` / `Button` press feedback (spec 01 §8) | – | – | existing |

**Data marks grow from their baseline** (bars, rings): a quantity being drawn, not an element appearing from nothing. Containers, tags and badges never start below scale 0.9 (spec 07 §6 rule).

**Not animated, on purpose:** Crew on every visit after the first in a session; the header week label; sub-lines (text swap); the status line; the private line; DAYS rows; the order of rows when Crew is not visible.

**Quality gate (0.25× in `/dev/ui` and on device):** CW1 plays exactly once per app session and never under the splash; rings start drawing only when their row is visible (they are inside the row's entrance); CW2's Flip never shows a row at two positions and never runs while the pager is mid-swipe (defer until the settle ends); CW6 starts only after CW1 (if both are due) and never repeats in the same week on the same device while the moment keeps holding (it may replay only after CW6b forgot it); a delete followed by a refresh produces exactly the mirror of the save's CW2 (no row ends up anywhere but its pre-save position); no animation in the member sheet blocks scrolling or the close gesture; nothing animates on Crew while the panel is inactive.

---

## 7. Data model (migration `20261221000600_crew.sql`)

One file, run after 0500. Every statement idempotent. Order: schema → index → helpers → RPCs → grants (§8).

### 7.1 Decisions, on purpose

- **No new tables.** Everything is computed at read time from `profiles`, `workouts`, `workout_sets`, `exercises`, `muscle_groups`, `weekly_goals`. Crew data stays consistent with deletes and late uploads without any sync code.
- **The only cross-member read path is two `security definer` RPCs.** Views were considered and rejected: a definer view bypasses RLS for every column of its query and is flagged by the Supabase linter; an invoker view cannot see other members at all. A function returns an explicit, reviewed column list.
- **Explicit output, never `select *` / `row_to_json`.** Every returned field is named in the SQL (`returns table` / `jsonb_build_object`), so adding a column to `workouts` later can never leak through the crew.
- **Lifted weight only:** `coalesce(weight_kg, added_weight_kg, 0) * coalesce(reps, 0)` per set. Weighted sets: weight × reps; bodyweight sets: extra weight × reps (0 without extra weight); timed sets: 0. **Body weight is never part of any crew number** (spec 06 §8.1, spec 07 §8 phase 6 note 2).
- **Reciprocity on the server (Q12).** Visibility of a member's stats = it is the caller, **or** the caller shares **and** the member shares. A non-sharing caller therefore gets null stats (and null `shares`) for everyone else from `crew_overview`, and `{"locked": true}` from `crew_member` for anyone but themselves. The UI rule of §4.5 is only the presentation of what the server already withholds.
- **Helpers live in schema `private`**, which is not in the API's exposed schemas and has no `usage` grant for `anon` / `authenticated`. So `member_records(p_user, …)` (which takes any user id) can only be called from inside the definer RPCs.
- **Week key = the viewer's local Monday** (`p_week_start`), validated like `set_weekly_goal` (UTC −7 … +1 days). Each member's workouts count by their own stored `week_start` (their local date), so "this week" is everyone's own Monday–Sunday (Q5).
- **Goals per week** come from the goal history (`weekly_goals`, latest row with `week_start ≤ W`), so a member's past weeks keep the goal they had then (spec 07 Q2). Goals can only be written for the current week (`set_weekly_goal`), so nobody can lower a past goal to look better.
- **Records** reuse the exact rules of `recent_records` (spec 07 §7.6) in `private.member_records`, scoped to one member and to exercises done in the window. Acceptance 4 compares both.
- **Fairness limit (spec 06 §8 "honest limit"):** a member who tampers with their own payload could backdate a workout into last week during the upload window. It affects only their own numbers, only last week, and only within the existing week lock; accepted, no extra server rule.

### 7.2 Schema, index, helpers

```sql
-- Phase 6: crew dashboard (spec 08 §7, §8). Run after 0500.
-- Other members' training is readable ONLY through crew_overview / crew_member (security definer).
-- They never read body_weight_log, profiles_private, workouts.body_weight_kg or body_weight_at(),
-- and never return titles, notes, times or custom exercise names (spec 08 §7.1, Appendix A C6).

-- ---------- private schema: helpers the API cannot call ----------
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- Crew queries scan one week range across all members
create index if not exists workouts_week_user
  on public.workouts (week_start, user_id);

-- Shared guard: signed in, and the week key is a plausible local Monday (same rule as set_weekly_goal)
create or replace function private.assert_crew_call(p_week_start date)
returns void
language plpgsql
stable
set search_path = ''
as $$
declare
  v_utc date := (now() at time zone 'UTC')::date;
begin
  if (select auth.uid()) is null then
    raise exception 'not_authenticated';
  end if;
  if p_week_start is null
     or extract(isodow from p_week_start) <> 1
     or p_week_start < v_utc - 7
     or p_week_start > v_utc + 1 then
    raise exception 'invalid_week';
  end if;
end;
$$;

-- Record sets of ONE member since p_since. Same rules as public.recent_records (spec 07 §7.6:
-- first session = baseline, strict ">", types weight / e1rm / reps / added / duration), but for a
-- given member, so it must stay unreachable from the API (schema private). Only exercises done
-- since p_since are scanned; their full history decides the baseline. Lifted values only.
-- Keep in sync with recent_records (acceptance 4).
create or replace function private.member_records(p_user uuid, p_since date)
returns table (
  exercise_id uuid, workout_id uuid, workout_date date, created_at timestamptz,
  pr_type text, value numeric, reps int, previous numeric
)
language sql
stable
set search_path = ''
as $$
  with scope as (
    select distinct s.exercise_id
    from public.workout_sets s
    join public.workouts w on w.id = s.workout_id
    where s.user_id = p_user and w.workout_date >= p_since
  ),
  sessions as (
    select
      s.exercise_id, w.id as workout_id, w.workout_date, w.created_at,
      max(s.weight_kg) as top_weight_kg,
      (array_agg(s.reps order by s.weight_kg desc nulls last, s.reps desc))[1] as top_weight_reps,
      max(public.e1rm_kg(s.weight_kg, s.reps)) as best_e1rm_kg,
      max(s.reps) as max_reps,
      max(s.added_weight_kg) as max_added_kg,
      (array_agg(s.reps order by s.added_weight_kg desc nulls last, s.reps desc))[1] as max_added_reps,
      max(s.duration_sec) as max_duration_sec
    from public.workout_sets s
    join public.workouts w on w.id = s.workout_id
    where s.user_id = p_user
      and s.exercise_id in (select sc.exercise_id from scope sc)
    group by s.exercise_id, w.id
  ),
  prior as (
    select x.*,
      count(*) over p as prev_sessions,
      max(x.top_weight_kg) over p as prev_weight,
      max(x.best_e1rm_kg) over p as prev_e1rm,
      max(x.max_reps) over p as prev_reps,
      max(x.max_added_kg) over p as prev_added,
      max(x.max_duration_sec) over p as prev_duration
    from sessions x
    window p as (partition by x.exercise_id
                 order by x.workout_date, x.created_at, x.workout_id
                 rows between unbounded preceding and 1 preceding)
  )
  select r.exercise_id, r.workout_id, r.workout_date, r.created_at,
         t.pr_type, t.value, t.reps, t.previous
  from prior r
  cross join lateral (values
    ('weight',   r.top_weight_kg,              r.top_weight_reps, r.prev_weight,
       r.top_weight_kg > coalesce(r.prev_weight, 0)),
    ('e1rm',     r.best_e1rm_kg,               null::int,         r.prev_e1rm,
       r.best_e1rm_kg > coalesce(r.prev_e1rm, 0)),
    ('reps',     r.max_reps::numeric,          null::int,         r.prev_reps::numeric,
       r.top_weight_kg is null and r.max_duration_sec is null and r.max_reps > coalesce(r.prev_reps, 0)),
    ('added',    r.max_added_kg,               r.max_added_reps,  r.prev_added,
       r.max_added_kg > coalesce(r.prev_added, 0)),
    ('duration', r.max_duration_sec::numeric,  null::int,         r.prev_duration::numeric,
       r.max_duration_sec > coalesce(r.prev_duration, 0))
  ) as t (pr_type, value, reps, previous, is_pr)
  where r.prev_sessions > 0
    and t.is_pr
    and r.workout_date >= p_since;
$$;
```

### 7.3 `crew_overview` (the Crew panel, one call)

```sql
-- One row per crew member (every profile). Stats for the caller, and for members who share
-- IF the caller shares too (reciprocity, spec 08 Q12). A non-sharing caller gets names only.
-- Arrays: index 1 = the week of p_week_start, 2 = the week before, … 12. A count is null for weeks
-- that ended before the member joined. Lifted weight only (never body weight).
create or replace function public.crew_overview(p_week_start date)
returns table (
  user_id uuid,
  username text,
  display_name text,
  joined_on date,
  is_me boolean,
  shares boolean,             -- null for others when the caller does not share
  week_counts int[],          -- workouts per week, 12 weeks, newest first
  week_goals smallint[],      -- goal in effect per week (history), null = none
  week_sets int,              -- sets this week
  week_lifted_kg numeric,     -- lifted weight this week: weight × reps, extra weight × reps
  week_prs int,               -- record sessions this week (exercise × workout)
  last_workout_date date,     -- latest workout date (any week)
  prev_workout_date date      -- latest workout date before this week (BACK AT IT)
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_uid uuid := (select auth.uid());
  v_caller_shares boolean;
begin
  perform private.assert_crew_call(p_week_start);

  select p.show_on_dashboard into v_caller_shares
  from public.profiles p where p.id = v_uid;
  -- no profile row = not sharing (fail closed): a null here would make the checks below pass
  v_caller_shares := coalesce(v_caller_shares, false);

  return query
  with members as (
    select p.id, p.username, p.display_name,
           (p.created_at at time zone 'UTC')::date as joined_on,
           p.id = v_uid as is_me,
           -- even the sharing flag of others stays hidden from a non-sharing caller
           case when p.id = v_uid or v_caller_shares then p.show_on_dashboard end as shares,
           -- own numbers always; others only when both sides share (reciprocity)
           (p.id = v_uid or (v_caller_shares and p.show_on_dashboard)) as visible
    from public.profiles p
  ),
  weeks as (
    select k.i, p_week_start - 7 * k.i as week_start
    from generate_series(0, 11) as k (i)
  ),
  counts as (
    select w.user_id as uid, w.week_start, count(*)::int as n
    from public.workouts w
    where w.week_start between p_week_start - 77 and p_week_start
    group by w.user_id, w.week_start
  ),
  this_week as (
    select w.user_id as uid,
           count(s.id)::int as sets,
           -- lifted weight only; body weight is never part of a crew number
           coalesce(sum(coalesce(s.weight_kg, s.added_weight_kg, 0) * coalesce(s.reps, 0)), 0) as lifted
    from public.workouts w
    join public.workout_sets s on s.workout_id = w.id
    where w.week_start = p_week_start
    group by w.user_id
  )
  select
    m.id, m.username, m.display_name, m.joined_on, m.is_me, m.shares,
    case when m.visible then (
      select array_agg(case when k.week_start + 6 >= m.joined_on then coalesce(c.n, 0) end
                       order by k.i)
      from weeks k
      left join counts c on c.uid = m.id and c.week_start = k.week_start
    ) end,
    case when m.visible then (
      select array_agg((select g.target
                          from public.weekly_goals g
                         where g.user_id = m.id and g.week_start <= k.week_start
                         order by g.week_start desc
                         limit 1)
                       order by k.i)
      from weeks k
    ) end,
    case when m.visible then coalesce(t.sets, 0) end,
    case when m.visible then coalesce(t.lifted, 0) end,
    case when m.visible then (
      select count(distinct (r.exercise_id, r.workout_id))::int
      from private.member_records(m.id, p_week_start) r
    ) end,
    case when m.visible then (
      select max(w.workout_date) from public.workouts w where w.user_id = m.id
    ) end,
    case when m.visible then (
      select max(w.workout_date) from public.workouts w
       where w.user_id = m.id and w.week_start < p_week_start
    ) end
  from members m
  left join this_week t on t.uid = m.id
  order by m.is_me desc, m.username;
end;
$$;
```

Notes for the coder:
- `#variable_conflict use_column` because the `returns table` names (`user_id`, `username`, …) are plpgsql variables too; every column reference is qualified anyway.
- The client re-sorts (§9.2); the SQL order is only deterministic.
- A private member's row has `shares = false` and null stats. For a non-sharing caller every other row has `shares = null` and null stats (also null `last_workout_date`, so even the order cannot leak recency; the client sorts alphabetically then, §4.5).
- `v_caller_shares` is read once per call, so the caller's switch takes effect on the next call without any cache on the server.

### 7.4 `crew_member` (the member sheet extras)

```sql
-- Extras for one member's sheet: this week's training days, sets per muscle group this week,
-- and recent records (since 4 weeks before this week). The 12-week arrays come from crew_overview.
-- null = no such member; {"locked": true} = the CALLER does not share and asks for someone else
-- (reciprocity, spec 08 Q12); {"shares": false} = the member does not share (and is not the caller).
-- Every key is built explicitly: no titles, notes, times, created_at or custom exercise names.
create or replace function public.crew_member(p_username text, p_week_start date)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_caller_shares boolean;
  v_id uuid;
  v_shares boolean;
begin
  perform private.assert_crew_call(p_week_start);

  select p.show_on_dashboard into v_caller_shares
  from public.profiles p where p.id = v_uid;
  -- no profile row = not sharing (fail closed): a null here would make the checks below pass
  v_caller_shares := coalesce(v_caller_shares, false);

  select p.id, p.show_on_dashboard
    into v_id, v_shares
  from public.profiles p
  where p.username = lower(btrim(p_username));

  if v_id is null then
    return null;
  end if;
  if v_id <> v_uid and not v_caller_shares then
    return jsonb_build_object('locked', true);           -- reciprocity: no data, not even "shares"
  end if;
  if v_id <> v_uid and not v_shares then
    return jsonb_build_object('shares', false);
  end if;

  return jsonb_build_object(
    'shares', true,

    -- This week's training days (lifted weight only)
    'days', coalesce((
      select jsonb_agg(jsonb_build_object(
               'date', d.workout_date,
               'workouts', d.workouts,
               'sets', d.sets,
               'lifted_kg', d.lifted,
               'muscle_groups', d.groups)
             order by d.workout_date)
      from (
        select w.workout_date,
               count(distinct w.id)::int as workouts,
               count(s.id)::int as sets,
               coalesce(sum(coalesce(s.weight_kg, s.added_weight_kg, 0) * coalesce(s.reps, 0)), 0) as lifted,
               -- main muscle groups of the day, most sets first (ties: catalog order)
               (select array_agg(g.muscle_group order by g.n desc, g.sort_order)
                  from (select e.muscle_group, mg.sort_order, count(*) as n
                          from public.workout_sets s2
                          join public.workouts w2 on w2.id = s2.workout_id
                          join public.exercises e on e.id = s2.exercise_id
                          join public.muscle_groups mg on mg.key = e.muscle_group
                         where w2.user_id = v_id and w2.workout_date = w.workout_date
                         group by e.muscle_group, mg.sort_order) g) as groups
        from public.workouts w
        join public.workout_sets s on s.workout_id = w.id
        where w.user_id = v_id and w.week_start = p_week_start
        group by w.workout_date
      ) d), '[]'::jsonb),

    -- Sets per main muscle group this week (null group = "Other")
    'muscle_sets', coalesce((
      select jsonb_agg(jsonb_build_object('muscle_group', x.muscle_group, 'sets', x.sets)
                       order by x.sort_order nulls last)
      from (
        select e.muscle_group, mg.sort_order, count(*)::int as sets
        from public.workout_sets s
        join public.workouts w on w.id = s.workout_id
        join public.exercises e on e.id = s.exercise_id
        left join public.muscle_groups mg on mg.key = e.muscle_group
        where w.user_id = v_id and w.week_start = p_week_start
        group by e.muscle_group, mg.sort_order
      ) x), '[]'::jsonb),

    -- Newest 5 record sessions since 4 weeks before this week; one per exercise and workout
    -- (first type in the order weight, e1rm, reps, added, duration). Custom exercise names stay private.
    'records', coalesce((
      select jsonb_agg(jsonb_build_object(
               'exercise_name', r.exercise_name,
               'date', r.workout_date,
               'pr_type', r.pr_type,
               'value', r.value,
               'reps', r.reps,
               'previous', r.previous)
             order by r.workout_date desc, r.created_at desc)
      from (
        select * from (
          select distinct on (x.exercise_id, x.workout_id)
                 case when e.user_id is null then e.name end as exercise_name,
                 x.workout_date, x.created_at, x.pr_type, x.value, x.reps, x.previous
          from private.member_records(v_id, p_week_start - 28) x
          join public.exercises e on e.id = x.exercise_id
          order by x.exercise_id, x.workout_id,
                   array_position(array['weight', 'e1rm', 'reps', 'added', 'duration'], x.pr_type)
        ) one_per_session
        order by one_per_session.workout_date desc, one_per_session.created_at desc
        limit 5
      ) r), '[]'::jsonb)
  );
end;
$$;
```

`created_at` is used only for ordering and is **not** part of the output.

### 7.5 Types (`src/lib/database.types.ts`, hand-written as before)

```ts
crew_overview: { Args: { p_week_start: string }; Returns: {
  user_id: string; username: string; display_name: string | null; joined_on: string
  is_me: boolean; shares: boolean | null
  week_counts: (number | null)[] | null; week_goals: (number | null)[] | null
  week_sets: number | null; week_lifted_kg: number | null; week_prs: number | null
  last_workout_date: string | null; prev_workout_date: string | null
}[] }
crew_member: { Args: { p_username: string; p_week_start: string }; Returns: Json }
```

`crew_member`'s JSON is parsed by a small validating function in `crewMember.ts` into:

```ts
type CrewMemberDetail =
  | { locked: true }        // you don't share (reciprocity)
  | { shares: false }
  | { shares: true
      days: { date: string; workouts: number; sets: number; liftedKg: number; muscleGroups: string[] }[]
      muscleSets: { muscleGroup: string | null; sets: number }[]
      records: { exerciseName: string | null; date: string; prType: 'weight' | 'e1rm' | 'reps' | 'added' | 'duration'
                 value: number; reps: number | null; previous: number | null }[] }
```

---

## 8. RLS, privileges & privacy

### 8.1 Grants

```sql
-- Helpers: unreachable from the API (no schema usage, no execute)
revoke all on all functions in schema private from public, anon, authenticated;

-- Crew RPCs: signed-in members only
revoke all on function public.crew_overview(date) from public, anon;
grant execute on function public.crew_overview(date) to authenticated;
revoke all on function public.crew_member(text, date) from public, anon;
grant execute on function public.crew_member(text, date) to authenticated;
```

**No policy changes.** Existing policies stay: `workouts`, `workout_sets`, `weekly_goals`, `body_weight_log`, `profiles_private`, `routines` owner-only; `exercises` global + own; `profiles` readable by members, `display_name` / `show_on_dashboard` updatable by the owner (spec 05 §6). The definer RPCs run as the function owner (`postgres`, table owner), which is why RLS does not filter inside them; the visibility rule (`show_on_dashboard or id = auth.uid()`) is enforced in their SQL.

### 8.2 Matrix

| Who → what | Others' raw rows (workouts, sets, goals, routines, body weight) | `crew_overview` | `crew_member` | `private.*` |
|---|---|---|---|---|
| `anon` | nothing | denied | denied | denied |
| Sharing member (incl. admin) | **nothing** (unchanged) | every profile's id, username, display name, join date, sharing flag; stats of members who share + own | extras of a member who shares, or own; `{"shares": false}` for private ones; null for unknown | denied (no schema usage) |
| Non-sharing member (incl. admin) | **nothing** (unchanged) | every profile's id, username, display name, join date; **own stats only**; others' `shares` and stats null | own extras; `{"locked": true}` for anyone else; null for unknown | denied |
| Admin | **no extra rights** (same as member) | same | same | denied |
| SQL Editor (`postgres`) | everything | – | – | – |

### 8.3 Privacy rules (checklist for code review)

| # | Rule |
|---|---|
| P1 | Crew RPCs never reference `body_weight_log`, `profiles_private`, `workouts.body_weight_kg`, `body_weight_at`, or any owner-only volume function (`workout_summaries*`, `training_days`, `exercise_progress`, `exercise_records`, `recent_records`). Appendix A C6 scans the function sources |
| P2 | Crew kg = lifted weight only (§7.1 formula). A bodyweight-only workout shows 0 kg lifted for others (and for yourself on Crew), whatever your body weight is |
| P3 | No titles, notes, `started_at` / `finished_at`, `logged_at`, `created_at`, `time_zone`, exercise lists or custom exercise names in any crew output. **Amended by spec 12 §10** (cardio, 2026-12-22): also no `indoor` flag and no per-entry cardio rows; allowed are cardio time and distance summed per activity per day / week and cardio records (global activities by name, own activities as null name) |
| P4 | Members with `show_on_dashboard = false` return null stats to everyone but themselves, and are excluded from crew totals on the client (§4.1.2), so differences cannot reveal their numbers |
| P4a | **Reciprocity (Q12):** a caller with `show_on_dashboard = false` receives no stats, sharing flags, dates, tags or member extras of anyone else; enforced in both RPCs (§7.3, §7.4), presented by §4.5. Appendix A C11–C12 |
| P5 | Email is never exposed (unchanged, spec 05 F5); roles are not shown on Crew |
| P6 | The crew caches (`mova.crew`, member details in memory) hold other people's data: cleared on every logout (§10) |
| P7 | The client never computes crew numbers from anything but the RPC results (and your own outbox for your own row) |

### 8.4 Shared database (staging + production)
Both apps call the same functions on the same data, so any staging test account is a real crew member on production. Today only the admin account exists and all test data were deleted (Q17); a temporary second account for the iPhone checks is §0.1 N3. Running the migration before the deploy is safe: the old client never calls the new functions, and no table changes.

---

## 9. Client integration

### 9.1 Calls

| Action | Call |
|---|---|
| Load crew | `rpc('crew_overview', { p_week_start })` (viewer's local Monday, `weekStartOf(useToday())`) |
| Load member extras | `rpc('crew_member', { p_username, p_week_start })` |
| Toggle sharing | `from('profiles').update({ show_on_dashboard }).eq('id', userId).select(PROFILE_COLUMNS).single()` |

### 9.2 Pure logic (`src/features/crew/crew.ts`, no React, unit-testable)

Inputs: overview rows, `today` (local date), `weekStart`, own pending outbox count for this week. Definitions (index 0 below = array index 1 in SQL = this week):

| Function | Rule |
|---|---|
| `viewerShares(rows)` | Your row's `shares`; false → the §4.5 names-only view, nothing below is computed for others |
| `withOwnPending(rows, pending)` | Adds `pending` to your `week_counts[0]` and sets your `last_workout_date` to the newest pending workout date if that is later (matches Today, spec 07 §4.1 "Count"). Pure: always derived from the server row + the current outbox, never stored, so a discarded or rejected outbox item disappears from your row without leftovers |
| `goalMet(row)` | `goals[0] != null && counts[0] >= goals[0]` |
| `isNew(row, today)` | `joined_on >= today − 13 days` |
| `isResting(row, weekStart)` | `shares` (you included, N1), not `isNew`, and (`last_workout_date == null` or `last_workout_date < weekStart − 21`) |
| `tagFor(row, today, weekStart)` | First match: **PR** `week_prs ≥ 1` › **BACK AT IT** `counts[0] ≥ 1 && prev_workout_date != null && prev_workout_date < weekStart − 14` › **ON FIRE** for i = 1..3: `goals[i] != null && counts[i] != null && counts[i] ≥ goals[i]` › **NEW** `isNew` › none |
| `sortMembers(rows)` | **No pinning (Q1):** sharing non-resting members **including you** by `last_workout_date` desc (null last), ties by display name (locale compare, case-insensitive); resting group alphabetical; private members alphabetical. Non-sharing viewer: everyone alphabetical (§4.5). Deterministic: the same input always gives the same order, so a delete that restores the data restores the order |
| `crewTotals(rows)` | Over `shares` rows: Σ counts[0], Σ week_sets, Σ week_lifted_kg, number of `goalMet`; last week: Σ counts[1], number with `goals[1] != null && counts[1] ≥ goals[1]` |
| `everyoneMet(rows)` | Rows with `shares && goals[0] != null` number ≥ 2 and all of them `goalMet` |
| `metInLastFour(row)` | Over i = 1..4 with `goals[i] != null && counts[i] != null`: count of `counts[i] ≥ goals[i]` (shown only if ≥ 1) |
| `subline(row, today)` | §4.1.1 text rules incl. the dash (§4.0) |
| `SHARED_ITEMS` | The list of shared things for the intro card and the Profile hint (§4.1.4, §4.4) |

`/dev/ui` gets a table checker for these (fake rows in, tags / order / totals out), like spec 07's checkers.

### 9.3 Loading & refresh (`useCrew.ts`)
- Read `mova.crew` at once (if `userId` matches). Fetch when: the Crew panel becomes active and the cache is older than **60 s** or from another `weekStart`; `visibilitychange` → visible while Crew is active (same 60 s rule); after your own workout is saved **or deleted** (`onWorkoutSaved`, no age check; the workout detail sheet's delete already calls `emitWorkoutsChanged()`, which notifies the same listeners); after the sharing switch changed (§4.4); TRY AGAIN.
- Every refresh **replaces** the cached rows completely (no merging of old and new rows), so nothing from a deleted workout can survive in the cache.
- One request in flight at a time; a newer trigger waits for it.
- Your own row merges the outbox on every render (no fetch needed for your own pending workouts).
- The member sheet uses the overview row for header, THIS WEEK and the bars, and fetches `crew_member` on open (memory cache per username for the app session, refreshed on each open in the background).
- The Crew panel stays mounted in the pager (spec 02), so the overview is usually loaded before a member sheet deep link renders; if not, the sheet triggers the same load.

### 9.4 Crew moment bookkeeping
`mova.crewMoment = { userId, weekStart }` is written when CW6 has played. CW6 runs only if `everyoneMet` is true on **network** data, Crew is active, and the stored week differs. If `everyoneMet` is true on load but CW6 already played this week, the gold line shows statically. **Reset (§0.1 N4):** when network data show `everyoneMet` false for the stored week, the key is removed (CW6b), so the device is back in its pre-moment state and a later "everyone met" in the same week plays CW6 again. A device that never saw the false state in between (no refresh) keeps the key and shows the line statically; accepted.

---

## 10. Caching & offline

| Key | Content | Written | Cleared |
|---|---|---|---|
| `mova.crew` | `{ userId, at, weekStart, rows }` (raw `crew_overview` rows) | each successful load | **every logout** (others' data, P6) |
| `mova.crewIntro` | `{ userId }` once GOT IT was tapped | intro dismissed | logout |
| `mova.crewMoment` | `{ userId, weekStart }` | CW6 | logout |
| (memory) member details | `Map<username, CrewMemberDetail>` | member sheet loads | reload / logout |
| (memory) `crewRevealed`, break group expanded | booleans | CW1 / button | reload |

Stale-while-revalidate, checked against the signed-in user id. Offline: Crew renders the cache with the status line; a cache from an older week shows names only (§4.1.5). The sharing switch needs a connection.

---

## 11. Placeholders removed

| Placeholder | Action |
|---|---|
| `src/features/placeholder/DemoSheet.tsx`, sheet id `demo` in `sheets.ts` | **Delete** |
| `src/features/placeholder/data.ts` (`CREW`, `demoTitle`, `FILLER_TEXT`) | **Delete** |
| `src/features/placeholder/Filler.tsx` | **Delete** (Crew is its last user) |
| `src/features/placeholder/` folder | Delete when empty |
| `LINKS.md` Demo sheet row | Remove (§3.2) |
| `/dev/ui` | New **Crew** section with **local fake data only**: rows in every state (you, goal / no goal, met, over, 0, each tag, resting, private, long names), totals (normal, Monday, everyone met), the `crew.ts` checker, CW1 / CW2 (shuffle + value change) / CW4 / CW5 / CW6 replays, a member sheet with fake detail (incl. own-preview and private variants) |

---

## 12. Accessibility

- **Panel:** `<h1>` "CREW"; totals card is a `<section aria-labelledby>` with its label as heading; numbers are text ("14 workouts, 312 sets, 48 240 kilograms lifted this week, 3 goals met").
- **Rows:** a `<ul>` of buttons with full `aria-label`s (§4.1.1); the ring is `aria-hidden` inside the row (the label says it); tags are real text.
- **Taking a break:** button with `aria-expanded` / `aria-controls`; focus stays on the button when toggling.
- **Dash (§4.0):** "–" is `aria-hidden` with visually hidden "no data" next to it, so VoiceOver never reads "en dash".
- **Names-only view (§4.5):** plain `<ul>` of names (not buttons, except your own row); the locked card's heading explains the state.
- **Private line:** plain text with names (avatars `aria-hidden`).
- **Crew moment:** real text "Everyone hit their goal" (gold is never the only signal), polite live region once.
- **Member sheet:** headings per block; bar chart `aria-hidden` with a text summary ("12 weeks: 2.8 workouts a week on average, goal met in 3 of the last 4 weeks"); muscle groups as a `<ul>` with "Chest, 9 sets this week"; records as text rows ("Bench press, heaviest 70 kilograms, 5 reps, Tuesday 15 December, new record"); days as text.
- **Profile switch:** existing `Switch` semantics; live region on save.
- **Targets** ≥ 48 px; Crew rows 72 px.
- **Reduced motion:** every row of §6 has its fallback, read live (`useReducedMotion`).
- **Contrast:** sub-lines use `--text-low` only on `--bg` / `--surface-1` (spec 01 §3.4); cards are `--surface-1`.

---

## 13. Edge cases

| Case | Behaviour |
|---|---|
| **Single user** (only you) | Your row + "It's just you so far." (admin: INVITE A FRIEND → `openSheet('invites')`; member: "Invites come from the admin."). No totals card, no crew moment |
| Two members, the other private | Your row, the private line, no totals (nobody else shares), alone-style hint not shown (someone exists) |
| **New member mid-week** | Listed normally with **NEW** for 14 days; weeks before joining are null (empty bar slots, not zeros), so "goal met in x of last 4" only counts weeks since joining; never "resting" while new |
| New member, no workout yet | Row sub-line "–" + NEW; after 14 days without a workout → taking a break |
| **Inactive member** (3+ empty full weeks) | Taking a break group; no dates or counts shown anywhere for them in the list; their member sheet still shows the 12-week bars (honest, but only on purpose by opening it) |
| Inactive member trains again | Main list, BACK AT IT this week (if the gap was ≥ 2 full weeks) |
| **Deleted member** | Profile cascade removes all their data (spec 06/07); the next refresh drops the row (CW2 exit); an open member sheet shows "This member isn't in the crew anymore." on its next load; cached rows disappear on refresh |
| Member renames display name | Next refresh; username and avatar stay |
| Two members with the same display name | The list shows the names, the avatars differ; the sheet shows `@username` |
| `display_name` null | `@username` shown as the name |
| Member without a goal | Count only, no ring, never in "goals met", never ON FIRE, never part of "everyone met"; no nudge |
| Member changed goal this week | The week's goal is the current history value (raised → ring shrinks; lowered → may become met); no "goal changed" note on Crew (that is the owner's business) |
| Member removes their goal mid-week | Count only from now on; past weeks keep their goals in the bars |
| Over the goal (4/3) | Full chalk ring, "4/3", "Goal met" |
| Monday, everyone at 0 | Totals tiles "–", last-week recap on top; rings "0/3", counts without goal "–"; order by last workout (from last week) |
| Member in another time zone | Their workouts count in their own local week (`week_start`); for a few hours around midnight Sunday their "this week" differs from yours. Accepted (same as goals) |
| Late upload of last week's workout on Monday | Last-week recap and bars update; no CW6 (it is about this week) |
| Workout deleted | Everything returns to the state before the workout; full rules in §13.1 |
| Your own pending (offline) workout | Counted in your row at once (outbox); not in the totals until uploaded (totals come from the server; a one-workout difference for a moment is accepted) |
| You are private | Names-only view (§4.5): everyone alphabetical, no stats, tags, totals or other members' sheets; the server sends nothing else (Q12) |
| You are private and open `/crew/member/bea` by URL | Header + locked note + SHARING SETTINGS (`{"locked": true}`) |
| You switch sharing back on | Crew reloads at once (§4.4) and shows the full view; CW1 does not replay if it already played this session (values appear with CW2 if Crew is visible) |
| Everyone else is private, you share | Your row, the private line; no totals (nobody else shares) |
| Private member opened via URL (you share) | Header + "Ana keeps training private." |
| Sharing switched off while others have Crew open | They see the old numbers until their next refresh (≤ 60 s while active). Accepted; the intro text says "You can stop sharing" not "instantly". Your own device switches to the names-only view at once |
| You switch sharing off while a member sheet of someone else is open | The sheet's next load returns `locked`; the cached part is dropped and the locked note shows |
| Sharing switch offline | Switch flips back, inline error |
| PR on a custom exercise | Counts for the PR tag; listed as "Own exercise" |
| First-ever session of an exercise | Not a record (baseline), same as spec 07 |
| Two records in one session (weight and e1RM) | One row (first type) |
| Bodyweight-only athlete | kg lifted small or 0; ring and sets are the fair numbers; the totals footnote explains it. Body weight is never added (P2) |
| Timed sets (plank) | Count as sets, 0 kg |
| Everyone met their goal, then someone raises theirs | CW6b: gold line fades back to "x goals met" and the moment is forgotten; meeting it again the same week plays CW6 again (§0.1 N4) |
| Only one member has a goal and met it | No crew moment (needs ≥ 2) |
| Crew opened on another tab before the first reveal | Data applied silently; CW1 plays on the first real visit |
| Pager mid-swipe while new data arrive | CW2 waits for the settle, then runs (or applies silently if Crew is not the target) |
| Device clock off by days | `invalid_week` → "Check your phone's date." |
| Cache from last week opened on Monday offline | Names only + "Offline · updated Sun 21:40"; no stale counts |
| Logout / user switch on the device | Crew caches cleared; the next user loads fresh |
| Test accounts on the shared database | None exist: only the admin account, in real use; all test data deleted (Q17). A temporary account for the §19 checks is deleted right afterwards (§0.1 N3) |
| Large crew (30+) | Plain list, no virtualization needed (§14); CW1 staggers only the first six rows |
| Admin | No special view, no role badge |
| Reduced motion toggled while Crew is open | The next animation uses the new mode |

### 13.1 Log a workout, then delete it (Q1): back to exactly the state before

**Principle:** the server stores no crew state. Every crew number, flag, date and tag is computed from the current rows of `workouts`, `workout_sets` and `weekly_goals` on each call (§7.1), the client derives the rest with pure functions (§9.2) and replaces its cache on every refresh (§9.3). So after the delete is committed and the next refresh has run, every view equals the view before the workout was saved. The only device-side state with memory is the crew moment key, which is reset by rule (§9.4). The list below names each piece.

| Piece | After the delete (next refresh) |
|---|---|
| **When** | Your own delete: at once (the delete fires `emitWorkoutsChanged`, §9.3). Someone else's delete: on your next refresh (Crew becomes active after 60 s, app foreground, your own save / delete) |
| **Order** | `last_workout_date` falls back to the **previous workout** of that member (any week), or **null** ("–", sorted last among active rows) if it was the only one. `sortMembers` is deterministic, so the row returns to exactly its old position. On a visible Crew this is CW2: the row Flips back; if the order is unchanged, nothing moves |
| **Count and ring** | `week_counts[0]` drops by one: the ring arc tweens back, digits roll back (CW2); a count without a goal that reaches 0 shows "–" again |
| **Sets, kg lifted** | Recomputed without the workout's sets (member sheet THIS WEEK and DAYS; a day with no other workout disappears from DAYS; empty blocks are left out again, §4.0) |
| **PR tag / records** | Records are recomputed from the remaining history (`member_records`): the deleted session's records disappear; the tag goes if no other record session remains this week; RECENT RECORDS loses the row (and the gold NEW badge moves to the newest remaining row within 7 days, or disappears) |
| **BACK AT IT** | Needs a workout this week: gone if the deleted one was the only one this week. `prev_workout_date` is unaffected by deleting a workout of this week |
| **ON FIRE** | Based on the last 3 full weeks: deleting a workout of **this** week does not touch it; deleting one of an earlier week can remove it (correctly: that week may no longer be met) |
| **NEW** | Not affected (join date) |
| **Taking a break** | If the deleted workout was the member's only one in the last 4 weeks, they move back into the collapsed group (CW2 exit from the main list; they appear in the group without animation if it is collapsed) |
| **Goal met / goals line / totals** | `goalMet` and `crewTotals` recompute: "x goals met", WORKOUTS, SETS, KG LIFTED roll back; tiles at 0 show "–"; the last-week recap changes only if a last-week workout was deleted |
| **Crew moment** | If `everyoneMet` no longer holds: CW6b fades the gold line out and **forgets** the moment on this device (§9.4), so the device is in its pre-moment state. If the deleted workout belongs to someone whose goal is still met, nothing changes. A device that showed the moment and does not refresh between the delete and a new "everyone met" keeps it static; accepted |
| **Your own row (outbox)** | Your row is server row + current outbox (§9.2), never stored: a discarded draft or a rejected upload simply stops counting. Your Today ring and Crew row stay equal throughout |
| **Member sheet open while the delete happens** | Its next load (on reopen, or TRY AGAIN) shows the restored state; header and THIS WEEK update with the overview refresh |
| **Delete of a last-week workout during the upload window** | Last-week recap, bars and ON FIRE update; this week's view is unchanged |
| **Delete offline** | The delete itself needs a connection (spec 06); nothing changes until it succeeds |
| **Save, delete, save again** | Each step is a normal refresh; the end state is the same as if only the last save had happened (no extra tags or moments carried over) |

---

## 14. Performance

| Topic | Decision |
|---|---|
| Requests | Crew: **1** RPC per refresh (≤ 1 per 60 s while active). Member sheet: **1** RPC per open. No polling, no Realtime |
| Server cost | `crew_overview` scans 12 weeks of workouts for all members (index `workouts_week_user`), this week's sets (index on `workout_sets(workout_id, …)` from the unique constraint), goal history (PK), and per sharing member `member_records` limited to exercises done this week. For a friends crew (≤ 30 members, a few hundred workouts each) this is a few ms to tens of ms on the free plan |
| Payload | ~13 small columns × members (≈ 1–3 kB for 15 members); member extras < 2 kB |
| Rendering | ≤ 30 rows: no virtualization. Avatars in Blobatar's static `<img>` mode (only the Profile header animates). Rings: SVG `ProgressRing s`. Bars: `div` + `transform` (existing `BarChart`) |
| Animation cost | CW1 once per session, transform / opacity only; Flip (CW2) only when the order really changed and Crew is visible; no animated filters, no layout animations |
| Measurements (coder reports in the PR) | `explain analyze` of `crew_overview` with the real data on staging (time), and the Crew tab's first render time on the iPhone with cache |

---

## 15. Files for the coder

| File | Change |
|---|---|
| `supabase/migrations/20261221000600_crew.sql` | New: §7.2 → §7.3 → §7.4 → §8.1 |
| `supabase/snippets/rls_smoke_test.sql` | Append Appendix A |
| `src/lib/database.types.ts` | `crew_overview`, `crew_member` (§7.5) |
| `src/lib/motion.ts` | `sequence.crew` (§6) |
| `src/lib/cacheStore.ts` | `CACHE_KEYS.crew`, `crewIntro`, `crewMoment` |
| `src/features/crew/crew.ts` | New, pure (§9.2) |
| `src/features/crew/crewMember.ts` | New: JSON parser / validator for `crew_member` (§7.5) |
| `src/features/crew/useCrew.ts` | New (§9.3), incl. outbox merge for your row |
| `src/features/crew/useCrewMember.ts` | New |
| `src/features/crew/CrewPanel.tsx` | Rewritten (§4.1) |
| `src/features/crew/CrewTotals.tsx`, `CrewRow.tsx`, `CrewBreakGroup.tsx`, `CrewIntroCard.tsx`, `PrivateLine.tsx` | New (§4.1.1–§4.1.4) |
| `src/features/crew/CrewNamesOnly.tsx` | New: names-only view + locked card for a non-sharing viewer (§4.5) |
| `src/components/EmptyValue.tsx` (or a `formatOrDash` helper in `src/lib/format.ts`) | The "–" with its spoken "no data" label (§4.0), so every cell uses the same rule |
| `src/features/crew/MemberSheet.tsx` (+ small block components if it grows) | New (§4.3) |
| `src/features/crew/reveal.ts` | CW1 session flag (pattern of `stats/reveal.ts`) |
| `src/app/sheets.ts` | Add `member`; remove `demo` |
| `src/features/profile/ProfileSheet.tsx` | Sharing switch + SEE WHAT THEY SEE (§4.4) |
| `src/features/auth/AuthProvider.tsx` | Logout cleanup of the new keys (§10) |
| `src/features/placeholder/*` | Delete (§11) |
| `src/features/dev-ui/*` | Crew section (§11) |
| `LINKS.md`, `docs/decisions.md` | §16 |

Commits, e.g.: `feat(db): crew overview and member RPCs with lifted-only aggregates`, `feat(crew): crew panel with totals, rows and tags`, `feat(crew): member sheet`, `feat(profile): share-with-crew switch and preview`, `chore: remove phase 2 placeholders`, `docs: …`.

**Suggested build order:** migration + smoke test on staging → types → `crew.ts` + `/dev/ui` checker → `useCrew` + Crew panel without animation → member sheet → Profile switch + intro card → animations CW1–CW8 → placeholder removal → docs.

---

## 16. Doc and config updates

- **`LINKS.md`:** §3.2.
- **`docs/decisions.md`** (after approval, dated that day, one line each): the §0 answers; "crew reads other members only through `crew_overview` / `crew_member` (security definer, explicit columns); helpers in schema `private`"; "crew kg = lifted weight only (weight × reps, extra weight × reps), never body weight"; "no ranking, no pinning: most recent workout first, you included"; "reciprocity: a non-sharing member sees only names, enforced in the RPCs"; "empty values show a dash, empty blocks are left out"; "a deleted workout returns every crew view to its previous state; the crew moment is forgotten when it stops holding"; "crew rings stay chalk; the only gold on Crew is the everyone-met moment"; "private members are excluded from crew totals".
- **`PLAN.md`** (by the main session after approval): §8 → "Specified in `docs/specs/08-crew-dashboard.md`"; §9.1 `get_crew_stats()` → `crew_overview()` / `crew_member()`; §16 tick "Crew dashboard rules".
- **`docs/NEXT.md`:** after release (not now).

---

## 17. Running the migration in the Supabase SQL Editor (step by step)

> As in spec 07 §16: browser, supabase.com, project **mova**. **You never need the `service_role` / secret key.** Staging and production share the database; running it before the app update is safe (no table changes; the old app never calls the new functions).

1. **Run:** SQL Editor → **+ New query** → on GitHub open `supabase/migrations/20261221000600_crew.sql` (branch `feature/crew-dashboard`) → **Copy raw file** → paste → **Run**. Expected: "Success. No rows returned". A red error: copy it to Claude; the file can be run again after a fix.
2. **Check the API does not expose `private`:** Project Settings → **Data API** → "Exposed schemas" lists `public` (and `graphql_public`), **not** `private`. Do not add it.
3. **Check the functions:** Database → Functions shows `crew_overview`, `crew_member` (schema public) and `assert_crew_call`, `member_records` (schema private).
4. **Smoke test:** the **phase 6 part** of `supabase/snippets/rls_smoke_test.sql` (from `-- ===== Phase 6`), blocks one at a time, compare with the `expect` comments.
5. **Accounts (Q17):** nothing to clean up today (only the admin account exists). If a temporary test account is used for §19 (§0.1 N3): Authentication → Users → delete it right after the checks (never the admin); its workouts, goals and records go with it.

---

## 18. Acceptance criteria

**Data & security**
1. [ ] The migration runs twice without errors; no table or policy changes.
2. [ ] Appendix A passes: anon cannot call the crew RPCs; `private.*` cannot be called by `authenticated`; a private member's stats are null for others and present for themselves; `crew_member` returns `{"shares": false}` for a private member and null for an unknown username; the admin gets nothing extra; direct table reads of others' rows still return 0 rows.
3. [ ] **No body weight:** C6 finds no reference to `body_weight`, `profiles_private`, `body_weight_at` or owner-only volume functions in the four crew functions; a bodyweight-only workout of a member with body weight entries shows `week_lifted_kg = 0` (and only extra weight × reps when extra weight was used).
4. [ ] `private.member_records(A, since)` returns exactly the rows of `recent_records(since)` called as A (same exercise, workout, type, value) on the Appendix A test data.
5. [ ] No crew output contains titles, notes, times, `created_at`, `time_zone` or custom exercise names (records on custom exercises have `exercise_name = null`).
6. [ ] `week_goals` follow the goal history (a goal changed in week W shows the old goal for weeks before W).
6a. [ ] **Reciprocity on the server:** called by a non-sharing member, `crew_overview` returns null `shares` and null stats for every other row (own row complete), and `crew_member` returns `{"locked": true}` for anyone else (Appendix A C11–C12).

**Crew panel**
7. [ ] Header week label, totals (workouts, sets, kg lifted, "x goals met", last-week recap, footnote), Monday state (tiles "–", recap on top), totals hidden when nobody else shares.
8. [ ] Your row marked YOU (avatar ring), **not pinned**: sorted by latest workout like everyone else; own pending workouts counted (matches Today's ring exactly, also offline).
9. [ ] Everyone ordered by latest workout (no positions, no numbers in front of names); ring "count/goal" or plain count without goal; sub-line rules; one tag max by the §9.2 priority; chalk only.
9a. [ ] **Dash rule (§4.0):** value cells without data show "–" (spoken "no data"); fractions show real numbers ("0/3"); empty blocks are left out; no "no workout / no records" sentences anywhere on Crew or in the member sheet.
9b. [ ] **Log, then delete (§13.1):** after a save and a delete of the same workout (own and another member's), order, counts, rings, sub-lines, tags (PR, BACK AT IT, ON FIRE), the taking-a-break group, totals, member sheet blocks and the crew moment are identical to before the save; the moving row Flips back to its old place; a forgotten crew moment replays when it holds again.
10. [ ] Taking a break: 3+ empty full weeks and not new (you included) → collapsed group, rows without dates or counts; coming back shows BACK AT IT.
11. [ ] Private members only in the "Also in the crew" line, excluded from totals.
12. [ ] Everyone-met moment: gold line only with ≥ 2 sharing members with goals, all met; CW6 once per week per device while it holds; static afterwards; CW6b when it stops being true, which forgets it. No other gold on Crew.
13. [ ] Intro card once per user per device, listing the shared things and what is never shared; SHARING SETTINGS opens Profile, which shows the same list.
13a. [ ] **Names-only view (§4.5):** with sharing off, Crew shows the locked card and everyone alphabetical with names and avatars only; other rows are not pressable; no totals, tags, rings, break group or crew moment; your own row opens your preview; switching sharing on restores the full view at once.
14. [ ] Single-user and loading / offline / stale-week states as §4.1.5 and §13.

**Member sheet**
15. [ ] Header, THIS WEEK (ring or count, sets, kg lifted), DAYS (day, muscle groups, sets, kg; no titles, nothing pressable), LAST 12 WEEKS bars with goal line and "goal met in x of the last 4 weeks" (only if ≥ 1), MUSCLE GROUPS, RECENT RECORDS (≤ 5, "Own exercise" for custom, gold NEW only for the newest within 7 days). Private member: header + "keeps training private". Unknown: "isn't in the crew anymore".
16. [ ] Your own sheet shows the preview note; with sharing off it says the crew sees only name and avatar; ‹ PROFILE returns when opened from Profile.

**Profile**
17. [ ] Sharing switch saves `show_on_dashboard`, reverts with an error offline, announces the change, explains the shared list and that not sharing also means not seeing; SEE WHAT THEY SEE opens the own member sheet.

**Quality**
18. [ ] Animations per §6 incl. reduced motion; CW1 once per app session; CW2 Flip only when visible and the order changed; quality gate holds; nothing animates under the splash or on an inactive panel.
19. [ ] Only tokens; no primary button on Crew; gold budget (Crew: only the moment line; member sheet: only the NEW badge); kg only.
20. [ ] Accessibility per §12 (VoiceOver: read the totals, a row, open a member, read records; keyboard: rows and the break toggle).
21. [ ] `crew.ts` and `crewMember.ts` are pure (unit tests if a runner exists, else the `/dev/ui` checker).
22. [ ] Placeholders removed (§11); `LINKS.md`, `docs/decisions.md` updated.

---

## 19. Verification checklist

**Desktop (staging or localhost)**
- [ ] Network: opening Crew sends one `rpc/crew_overview`; switching tabs back and forth within 60 s sends none; saving a workout sends one.
- [ ] Console: `supabase.rpc('crew_overview', { p_week_start: '2020-01-06' })` → `invalid_week`; `supabase.from('workouts').select('*')` returns only your own rows.
- [ ] Response of `crew_overview` / `crew_member` in DevTools: no `body_weight`, `title`, `note`, time fields; custom records have `exercise_name: null`.
- [ ] Reduced-motion emulation: CW1–CW8 use the reduced column.
- [ ] Animations panel at 25 %: CW1 rows after the totals, rings inside their row entrance; CW2 Flip (use the `/dev/ui` shuffle); CW6 letters.
- [ ] Wide tiers: rows in 2 / 3 columns, member sheet as side sheet.

**iPhone (Safari, staging), with the admin account A and one temporary account B (§0.1 N3; delete B afterwards)**
- [ ] Account B saves a workout → on A's phone, open Crew (after > 60 s or return to the app): B moves to the top with the Flip, counts roll.
- [ ] B deletes that workout → A's next refresh: B Flips back to the old place; count, ring, tag, sub-line ("–" if it was B's only workout), totals as before (§13.1).
- [ ] A saves and deletes a workout: A's own row moves to the top and back, matching Today at every step.
- [ ] B turns sharing off → A's next refresh: B only in "Also in the crew", totals drop by B's numbers. On B's phone: names-only view, A's row not pressable; `/crew/member/a` shows the locked note.
- [ ] A bodyweight-only workout by B (B has a body weight entry): A sees 0 kg lifted for it.
- [ ] Both meet their goals → the gold line builds once; reopen Crew → static. B deletes the goal-meeting workout → gold fades (CW6b); B saves again → CW6 plays again.
- [ ] Swipe Today ⇄ Crew ⇄ Me: no stray animation, Crew reveal only the first time.
- [ ] VoiceOver: a row's label, the totals, a member's records.
- [ ] Delete account B and A's test workouts afterwards (A is the real account, Q17).

---

## Appendix A – RLS smoke test additions (append to `supabase/snippets/rls_smoke_test.sql`)

Same pattern as the phase 4/5 blocks: run as the SQL Editor user, impersonate with `set local role authenticated; set local request.jwt.claims = '{"sub":"<uuid>"}';` inside `begin; … rollback;`. Use two test members A and B (B with a bodyweight workout, a body weight entry, a custom exercise record) and a private member C (`show_on_dashboard = false`). `<monday>` = the current local Monday.

```sql
-- ===== Phase 6: crew (spec 08 Appendix A)

-- C1 anon cannot call the crew RPCs: expect "permission denied for function crew_overview"
begin; set local role anon;
select * from public.crew_overview('<monday>');
rollback;

-- C2 private helpers are unreachable for members: expect "permission denied for schema private"
begin; set local role authenticated; set local request.jwt.claims = '{"sub":"<A>"}';
select * from private.member_records('<B>', '<monday>');
rollback;

-- C3 as A: B shares (stats present), C is private (stats null), A sees own stats
begin; set local role authenticated; set local request.jwt.claims = '{"sub":"<A>"}';
select username, shares, week_counts is not null as has_stats
from public.crew_overview('<monday>') order by username;
-- expect: a → true/true, b → true/true, c → false/false
rollback;

-- C4 as C (private): own stats present
begin; set local role authenticated; set local request.jwt.claims = '{"sub":"<C>"}';
select username, week_counts is not null as has_stats
from public.crew_overview('<monday>') where is_me;
-- expect: c → true
rollback;

-- C5 crew_member: private → {"shares": false}; unknown → null; B's custom record has no name
begin; set local role authenticated; set local request.jwt.claims = '{"sub":"<A>"}';
select public.crew_member('c', '<monday>');            -- expect {"shares": false}
select public.crew_member('nobody_here', '<monday>');  -- expect null
select r ->> 'exercise_name' from jsonb_array_elements(public.crew_member('b', '<monday>') -> 'records') r;
-- expect: null for the custom exercise's record, a name for global ones
rollback;

-- C6 no body weight or owner-only volume in the crew functions' source: expect 0 rows
select p.proname
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where (n.nspname, p.proname) in (('public', 'crew_overview'), ('public', 'crew_member'),
                                 ('private', 'assert_crew_call'), ('private', 'member_records'))
  and p.prosrc ~* '(body_weight|profiles_private|workout_summaries|training_days|exercise_progress|exercise_records|recent_records|\.title|\.note|started_at|finished_at|logged_at|time_zone)';

-- C7 lifted kg ignores body weight: B's week_lifted_kg equals the lifted-only sum
begin; set local role authenticated; set local request.jwt.claims = '{"sub":"<A>"}';
select week_lifted_kg from public.crew_overview('<monday>') where username = 'b';
rollback;
-- expect: equals (run as postgres)
select coalesce(sum(coalesce(s.weight_kg, s.added_weight_kg, 0) * coalesce(s.reps, 0)), 0)
from public.workout_sets s join public.workouts w on w.id = s.workout_id
where w.user_id = '<B>' and w.week_start = '<monday>';

-- C8 invalid week: expect "invalid_week"
begin; set local role authenticated; set local request.jwt.claims = '{"sub":"<A>"}';
select * from public.crew_overview('2020-01-06');
rollback;

-- C9 member_records = recent_records for the same member (acceptance 4): expect 0 rows both ways
begin; set local role authenticated; set local request.jwt.claims = '{"sub":"<B>"}';
create temp table rr as select exercise_id, workout_id, pr_type, value from public.recent_records('<monday>'::date - 28);
rollback;
-- (run the comparison as postgres with private.member_records('<B>', '<monday>'::date - 28) using EXCEPT in both directions)

-- C10 direct reads of others' rows stay blocked: expect 0
begin; set local role authenticated; set local request.jwt.claims = '{"sub":"<A>"}';
select count(*) from public.workouts where user_id = '<B>';
select count(*) from public.weekly_goals where user_id = '<B>';
select count(*) from public.body_weight_log where user_id = '<B>';
rollback;

-- C11 reciprocity: as C (not sharing), others have no shares flag and no stats; own row complete
begin; set local role authenticated; set local request.jwt.claims = '{"sub":"<C>"}';
select username, is_me, shares, week_counts is not null as has_stats, last_workout_date
from public.crew_overview('<monday>') order by username;
-- expect: a → false/null/false/null, b → false/null/false/null, c → true/false/true/<date or null>
rollback;

-- C12 reciprocity: as C, crew_member of anyone else is locked; own is complete
begin; set local role authenticated; set local request.jwt.claims = '{"sub":"<C>"}';
select public.crew_member('b', '<monday>');   -- expect {"locked": true}
select public.crew_member('c', '<monday>') ? 'days';   -- expect true
rollback;

-- C12b a valid JWT without a profile row is treated as not sharing (fail closed): expect {"locked": true}
begin; set local role authenticated; set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000000"}';
select public.crew_member('b', '<monday>');
rollback;

-- C13 log-then-delete leaves crew_overview unchanged (as postgres, inside one transaction):
-- snapshot B's row via crew_overview as A, insert a workout for B with save_workout as B,
-- delete it as B, take the snapshot again: expect both snapshots identical (EXCEPT both ways = 0 rows).
```

The coder fills in the exact C9 comparison in the style of the existing phase 5 block (temp table rows survive only inside the transaction; run both queries as `postgres` with an explicit user filter if simpler).
