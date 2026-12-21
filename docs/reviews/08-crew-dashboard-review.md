# Review – Spec 08 Crew dashboard (`feature/crew-dashboard`)

> Reviewer: advisor · Date: 2026-12-21 · Against: `docs/specs/08-crew-dashboard.md` (approved v2), CLAUDE.md, `.claude/skills/emil-design-eng`
> Scope: `cf4cd79..e920272` (8 commits). I read the files directly, in this order:
> 1. `supabase/migrations/20261221000600_crew.sql` and the phase 6 block of `supabase/snippets/rls_smoke_test.sql`, checked against spec §7–§8 and against 0400 / 0500 (column types, `recent_records`, `save_workout`).
> 2. The data path: `crew.ts`, `crewMember.ts`, `useCrew.ts`, `useCrewMember.ts`, `reveal.ts`, `localData.ts`, `cacheStore.ts`, `AuthProvider.tsx`, `outbox.ts`.
> 3. The UI and motion code: `CrewPanel.tsx`, `CrewRow.tsx`, `CrewTotals.tsx`, `CrewBreakGroup.tsx`, `CrewIntroCard.tsx`, `CrewNamesOnly.tsx`, `PrivateLine.tsx`, `MemberSheet.tsx`, `MemberBlocks.tsx`, `EmptyValue.tsx`, `ProfileSheet.tsx`, `sheets.ts`, `dev-ui/CrewSection.tsx`, `motion.ts`, `LINKS.md`, `docs/decisions.md`.
>
> **Not run:** I have no shell, so I ran no `npx tsc -b`, `npx oxlint`, `npx vite build`, SQL or browser. Run all three before the merge to `staging`. I checked the SQL by reading it against PostgreSQL semantics only. I did not check the commit bodies for Co-Authored-By.

**Verdict: ready for staging after fixes.** Fix **M1** before the migration runs. Fix S1–S6 before the merge to `staging`. None of them needs rework.

Summary:
- **The migration** matches spec §7.2–§8.1 statement for statement. It would run on Supabase as written: types match the `returns table` exactly, `#variable_conflict` is in place, and every referenced object exists after 0500. It is idempotent and the grants deny by default.
- **One server-side privacy guard fails open** (M1). The bug is in the spec's own SQL, so the coder copied it faithfully. Because the migration has not run yet, fixing it now costs one line. Fixing it later costs a new migration.
- **The client rules in `crew.ts`** match §9.2 exactly: tags, order, resting, totals, everyone-met and the dash rule.
- **Most findings are at the edges:** own-row parity with Today (S1), a live region that mounts already filled (S2), the member sheet on a stale cache (S3, S4), member-detail memory after a logout (S5), and the CW5 Flip (S6).

---

## 1. Findings by severity

### Must-fix

**M1 – `crew_member` fails open when the caller has no profile row.** `supabase/migrations/20261221000600_crew.sql:229-230, 240` (same code in spec §7.4)

```sql
select coalesce(p.show_on_dashboard, false) into v_caller_shares
from public.profiles p where p.id = v_uid;
```

When no row matches, `select … into` sets `v_caller_shares` to **null**, and the `coalesce` inside never runs. Then `v_id <> v_uid and not v_caller_shares` evaluates to `null`, so the `if` is skipped. The reciprocity check is passed without being satisfied, and the caller gets the full extras of every sharing member.
- **When it happens:** a valid JWT without a `profiles` row. For example, a profile row deleted by hand in the SQL Editor (deleting a profile does not delete the auth user, and the session keeps refreshing). This is rare, but it is exactly the case a server-side rule exists for.
- **`crew_overview` (`:138-149`) fails closed by luck:** `null and …` makes `visible` null, so `case when` withholds the stats. It should still use the same explicit guard.

*Fix (both functions, and amend spec §7.3 / §7.4 to match):*
```sql
select p.show_on_dashboard into v_caller_shares
from public.profiles p where p.id = v_uid;
v_caller_shares := coalesce(v_caller_shares, false);   -- no profile row = not sharing (fail closed)
```
Add one line to Appendix A C12: as a JWT whose `sub` has no profile (e.g. `gen_random_uuid()`), `crew_member('b', '<monday>')` → expect `{"locked": true}`.

### Should-fix

**S1 – Your Crew row can contradict Today's ring.** `src/features/crew/CrewPanel.tsx:59-63`, `src/features/crew/MemberSheet.tsx:36-40` (compare `src/features/today/TodayPanel.tsx:151-163`)

Today's count has two corrections that Crew lacks:
1. **Lost response:** an outbox item that is still `pending` but already on the server is skipped on Today (`!uploaded.has(i.payload.id)`). On Crew it is counted twice: once in the server row and once as pending.
2. **Right after an upload:** `sendOne` removes the outbox item (`outbox.ts:203`) before the crew refresh it triggers (`:205`) has answered. For one round trip your row drops by one. If the outbox flushes while Crew is visible, `last_workout_date` also falls back, so the row Flips down and then up again (a false CW2 in both directions).

Acceptance 8 requires "matches Today's ring exactly, also offline".

*Fix:* move Today's derivation into one shared helper and use it in Today, the Crew panel and the member sheet. For example, `ownPendingThisWeek(userId, weekStart)`, built on `useRecentWorkouts` ids plus the save event, returning the pending dates. Two rules:
- An item already in the recent list does not count.
- A workout uploaded after the crew cache's `at` counts until the next crew refresh. For that, keep the last uploaded `{ id, date, at }` in `outbox.ts`.

The totals and the crew moment stay on raw server rows. That is correct (see deviation 4).

**S2 – The crew-moment live region mounts already filled, so VoiceOver may not announce it.** `src/features/crew/CrewTotals.tsx:94-98`

The `aria-live` span is created in the same render that puts the text into it (`moment !== 'off' ? <span aria-live>…`). Screen readers, iOS VoiceOver in particular, announce changes inside a live region that already exists. A region inserted together with its text is often ignored. Spec §6 CW6 and §12 require the announcement, also under reduced motion.

*Fix:* render the span always, and change only its text:
```tsx
<span className="sr-only" aria-live="polite">{moment === 'play' ? 'Everyone in the crew hit their weekly goal' : ''}</span>
```

**S3 – The member sheet shows last week's numbers as THIS WEEK when the cache is from an older week.** `src/features/crew/MemberSheet.tsx:95-96, 136-138`

`crew.staleWeek` only suppresses the tag. When the cache is from the previous week (Monday morning, offline), the sheet has two problems:
- `ThisWeekBlock` renders last week's `week_counts[0]`, sets and kg as THIS WEEK ("3/3", "Goal met").
- `WeeksBlock` labels the bars with the current `weekStart`, so every bar sits one week off.

That is exactly the "stale 3/3 on Monday" that §4.1.5 rules out. Online it lasts one round trip; offline it stays.

*Fix:* when `crew.staleWeek`, render THIS WEEK and LAST 12 WEEKS as the loading placeholders (or leave them out), plus the "Can't load more right now." line when offline. Header and preview note stay.

**S4 – A deleted member's open sheet shows placeholders forever instead of "isn't in the crew anymore".** `src/features/crew/MemberSheet.tsx:57`

`unknown` needs `row === null`. When the crew cache still has the row (it is less than 60 s old, so no refresh), `crew_member` returns null, and `full` renders `ThisWeekBlock` and then the `aria-busy` placeholders without end. This breaks §13 "Deleted member" and §3.1. The opposite case is less serious: a member who joined after the cache was written first shows "isn't in the crew anymore" until the refresh lands.

*Fix:* the RPC is the authority:
```ts
const unknown = (member.status === 'ready' && detail === null) || (rows !== null && row === null && member.status !== 'loading')
```

**S5 – Member details can survive a logout through a late response, and they are keyed by username only.** `src/features/crew/useCrewMember.ts:6, 25-28`

`fetchCrew` checks `readStoredUser()?.id !== userId` before it writes (P6), but `useCrewMember.load` writes `memory.set(key, …)` unconditionally. A response that lands after a logout puts the first member's view of someone into the next member's session. If the next member does not share, they would briefly see another member's days and records, which the server would refuse them (P4a).

*Fix:*
1. Pass `userId` in and drop the answer if `readStoredUser()?.id !== userId`.
2. Key the map by `${userId}|${weekStart}|${username}`. This also stops a detail from last week showing as this week's (same root cause as S3).

**S6 – CW5: the rows Flip up, but the blocks below them jump.** `src/features/crew/CrewPanel.tsx:186, 273-289`

`dismissIntro` records the state of `[data-flip-id]` elements. That covers the rows and the totals card (`CrewTotals.tsx:73`), but not the alone card, the taking-a-break group or the private line. After GOT IT, those three jump to their final position while the last rows are still gliding up, so for `duration.base` the break button overlaps the last row. Spec CW5 says "the content below moves up with Flip". The quality gate says no element is drawn over another.

*Fix:* give the three `data-reveal="after"` wrappers `data-flip-id="alone" | "break" | "private"`. They then take part in both the CW5 and the CW2 Flip. `orderIds` stays rows-only, so nothing else changes.

### Nice-to-have

- **N1 – Spoken record state.** `MemberBlocks.tsx:180-188`: both chips are `aria-hidden`, so VoiceOver never says "new record" (§12: "…Tuesday 15 December, new record"). Add `<span className="sr-only">, new record</span>` for the NEW row.
- **N2 – "– WORKOUTS" in the member sheet.** `MemberBlocks.tsx:61-62` keeps the label next to the dash. The row rule (§4.1.1) is "at 0: '–' and no label". Use the same rule in both places.
- **N3 – `@` before the username fallback.** `crew.ts:33` uses `nameOf`, which returns `username` without `@`. §4.1.1 and §13 say `@username`. Prefix it in `displayName` (Crew only; `nameOf` serves other screens).
- **N4 – Older dates read as abbreviations.** `crew.ts:185-186`: the spoken form "trained 8 dec" can be read letter by letter. Build it as "trained 8 December".
- **N5 – Values animate on an inactive panel.** After CW1, `RollingNumber` and the ring arc still tween when a refresh lands while Crew is off screen. That is invisible but against "nothing animates on Crew while the panel is inactive" (§6 quality gate). Pass `animate={canAnimate}` (or the equivalent) so they snap.
- **N6 – Stale response after the sharing switch.** `useCrew.ts:61-64`: if a `crew_overview` request is in flight when the switch changes, its pre-switch answer is written after `crewStore.clear()`. Crew then shows the old view until the follow-up request lands (one round trip). Add a generation counter that `reloadCrew` increments and `fetchCrew` checks before `set`. The `waiting` follow-up also keeps the arguments of the first waiter, so take the latest ones.
- **N7 – Two refreshes per save while a member sheet is open.** The panel and the sheet each subscribe to `onWorkoutSaved` (`useCrew.ts:104`), so the queue sends the in-flight request plus a follow-up. That is harmless and rare, but §19 counts "saving a workout sends one". Subscribe once at module level, or only when `active` is the panel's.
- **N8 – DAYS drops custom exercises without a muscle group.** `crew_member` joins `muscle_groups` with an inner join (`crew.sql:270`). The spec does the same, so the "null group = Other" text in §4.3 never applies in DAYS. MUSCLE GROUPS handles it correctly. Either amend §4.3 or use a `left join` and map a null key to "Other" on the client.
- **N9 – `/dev/ui` replays ignore reduced motion.** `CrewSection.tsx:114-142`: the CW1 and CW2 replays always move. §19 "Reduced-motion emulation: CW1–CW8 use the reduced column" can therefore be checked only on the real panel. Branch the replays on `useReducedMotion()`.
- **N10 – Small cleanups:**
  - `MemberBlocks.tsx:159`: wrong indentation.
  - `CrewPanel.tsx:34`: `MOMENT_PLAY_MS` is a timing value. Move it to `sequence.crew` or comment that it only governs the live-region text.
  - `docs/NEXT.md:32`: tick the placeholder line.

### Security / RLS (highest priority)

| Check | Result |
|---|---|
| Migration vs spec §7.2–§8.1 | Identical, in the order schema → index → helpers → RPCs → grants ✅ |
| Body weight never reachable | No reference to `body_weight_log`, `profiles_private`, `workouts.body_weight_kg`, `body_weight_at` or any owner-only volume function in the four functions. The C6 regex would pass on these sources ✅ |
| Lifted kg only | `coalesce(weight_kg, added_weight_kg, 0) * coalesce(reps, 0)` in both `this_week` and DAYS. Timed sets give 0 ✅ |
| No titles, notes, times, custom names | Output columns and JSON keys are explicit. `created_at` is used only in `order by`. `exercise_name` is null when `e.user_id is not null` ✅ |
| Private members | `visible = false` gives null stats. The client excludes `shares !== true` from totals and everyone-met (`crew.ts:130, 144`) ✅ |
| Reciprocity | `crew_overview`: others' `shares`, stats and dates are null for a non-sharing caller ✅. `crew_member`: `{"locked": true}` ✅, except the null case in **M1** ❌ → ✅ after M1 |
| `private` schema | `revoke all on schema private from public, anon, authenticated` and `revoke all on all functions in schema private …`. The helpers are invoker functions called from definer context, so they run as the owner, who has usage ✅ |
| `search_path` | `set search_path = ''` on all four functions, and every reference is schema-qualified ✅ |
| RPC grants | `revoke all … from public, anon` + `grant execute … to authenticated` for both RPCs ✅. Expect the Supabase linter to flag "security definer function executable by authenticated" for both; that is intended (spec §7.1) |
| SQL validity | `returns table` types match the `return query` exactly: `week_goals` comes from `weekly_goals.target smallint` → `smallint[]`, `count(…)::int`, `sum(numeric)`. `#variable_conflict use_column` is the first body line, and every column reference is qualified. `count(distinct (a, b))` on an anonymous record is valid. `member_records` is a SQL function whose body is validated at creation; `public.e1rm_kg` exists from 0500 ✅ |
| `member_records` = `recent_records` | Same `sessions` / `prior` / `values` blocks. The `scope` filter cannot change the result, because the window is per exercise and a record in the window needs a session of that exercise in the window ✅ |
| Goal history per week | Latest `weekly_goals` row with `week_start <= k.week_start` per week ✅ |
| Per-member local week | Counts use each member's stored `week_start` (a generated column), and `p_week_start` is validated like `set_weekly_goal` ✅ |
| Index | `workouts_week_user (week_start, user_id)`, `if not exists` ✅ |
| Idempotency | `if not exists`, `create or replace` (signatures unchanged), and repeatable revokes and grants ✅ |
| Logout (P6) | `clearWorkoutCaches` removes `mova.crew`, `mova.crewIntro` and `mova.crewMoment` (via `CACHE_KEYS`), resets the stores' memos, clears the member memory and the CW1 / break flags. Called on manual logout and on session end. `fetchCrew` drops late answers ✅. `useCrewMember`: **S5** |
| Smoke test C1–C13 | Present and correct by reading. C9 compares both directions with `except`; claims-as-postgres works because `recent_records` filters `auth.uid()`. C13 builds a valid `save_workout` payload (inside the week, `logged_at` inside the week, valid time zone) and compares the snapshots in both directions. Add the M1 check to C12 |

---

## 2. Spec conformance (§18)

| # | Status | Notes |
|---|---|---|
| 1 Migration twice | ✅ by reading | After M1 |
| 2 Appendix A | ⚠️ | Written, not run (deviation 1) |
| 3 No body weight | ✅ | |
| 4 `member_records` = `recent_records` | ✅ by reading | C9 confirms it live |
| 5 No titles, notes, times | ✅ | |
| 6 Goal history | ✅ | |
| 6a Reciprocity on the server | ❌ → ✅ after M1 | |
| 7 Header, totals, Monday, hidden when alone | ✅ | Recap moves up on Monday, footnote present, tiles show "–" at 0 |
| 8 Your row not pinned, pending counted | ⚠️ | Sorted like everyone else ✅. Parity with Today: **S1** |
| 9 Order, ring or count, sub-line, one tag, chalk | ✅ | `ProgressRing` defaults to `tone="primary"` |
| 9a Dash rule | ✅ | Every value cell uses `EmptyValue`, and empty blocks return null. N2 |
| 9b Log, then delete | ✅ by design | Pure derivation, full cache replacement, CW6b forgets the moment. S1 can make the own row Flip once too often |
| 10 Taking a break incl. you | ✅ | `isResting` has no `is_me` exception. Rows have no dates or counts. BACK AT IT rule correct |
| 11 Private line, excluded from totals | ✅ | |
| 12 Crew moment | ⚠️ | ≥ 2 members with goals, network-fresh, waits for CW1, forgotten on false. Announcement: **S2** |
| 13 Intro card | ✅ | Sharing members only. `SHARED_ITEMS` and `NEVER_SHARED` are shared with Profile |
| 13a Names-only view | ✅ | Alphabetical, others not pressable, own row opens the preview, locked card, alone card |
| 14 Single user, loading, offline, stale week | ⚠️ | Panel ✅. Member sheet: **S3**, **S4** |
| 15 Member sheet | ⚠️ | Blocks and order ✅, NEW only for the newest record within 7 days ✅. S3, S4, N1, N8 |
| 16 Own preview | ✅ | See deviation 2 |
| 17 Profile switch | ✅ | Optimistic, flips back offline, live region, `reloadCrew`, SEE WHAT THEY SEE with `from: profile` |
| 18 Animations | ⚠️ | See §4. S6 |
| 19 Tokens, gold budget, kg | ✅ | Gold only on the moment line and the NEW badge. No color or easing literals; durations from `motion.ts` |
| 20 Accessibility | ⚠️ | S2, N1, N4 |
| 21 Pure modules | ✅ | `crew.ts` and `crewMember.ts` have no React and no I/O. `/dev/ui` checker present |
| 22 Placeholders, LINKS.md, decisions.md | ✅ | No `placeholder/`, `Filler`, `DemoSheet`, `demoTitle`, `FILLER_TEXT` or `'demo'` left in `src/`. `sheets.ts` has no `demo`. LINKS.md: Crew, Member and Profile rows updated, Demo row gone. decisions.md has the §16 lines |

---

## 3. Coder's deviations – decisions

| # | Deviation | Decision |
|---|---|---|
| 1 | Smoke tests C9 / C13 written but not run | **Accept.** The migration has not run, so they cannot be run yet. They are part of the user's §17 step 4. Run the whole phase 6 block (including the new M1 line) before the merge to `staging` |
| 2 | Own member sheet when not sharing shows only the header and the note | **Accept; amend spec §4.5.** The sheet is a preview of what the crew sees. Showing your stats under "Your crew sees only your name and avatar right now." would contradict its own sentence. §4.3 already implies this; §4.5's "shows your own data" is the outlier. **User: please confirm.** If you want your own numbers there, they need a different label ("Only you see this") |
| 3 | `subline()` returns structured data | **Accept.** It is needed so the dash can be a component with its spoken "no data" and the aria label can use full weekday names. Amend §9.2 ("§4.1.1 rules as `{ trained, goalMet }`") |
| 4 | Totals and crew moment from raw server rows; no "saveUnseen" window | **Accept for totals and the moment.** §13 ("not in the totals until uploaded") and §9.4 ("network data") ask for exactly that. **Not accepted for your own row:** see **S1** |
| 5a | CW2 without a fade-out for leaving rows | **Accept.** React removes the node, and a member leaving the main list is rare. Amend CW2 ("a removed row disappears, the rest Flip into place") |
| 5b | CW3: the new tag fades in, the old one is just replaced | **Accept.** At `duration.fast` the difference is invisible. Amend CW3 |
| 5c | CW5 simplified | **Accept the card fade.** The Flip must include the blocks below: **S6** |
| 5d | CW6 / CW6b without a crossfade of the outgoing line | **Accept.** The letters start at opacity 0, so nothing jumps visibly. CW6b fades the goals line in. Amend §6 |
| 6 | CW2 Flip reads old positions during render (oxlint react-refs warnings) and skips mid-swipe | **Accept the render-time read.** It is the only point where the old layout is still in the DOM; the guard `!flipState.current` makes it safe under StrictMode double render, and the comment at `CrewPanel.tsx:130` explains it. Keep the oxlint warnings, as with `FocusScreen` in review 06. **Accept the skip** as "applied silently" (CW2b); the spec's "defer until settle" is not worth the complexity for a refresh that lands mid-swipe. Amend the §6 quality gate |
| 7 | "Network fresh" = cache `at` later than module load | **Accept.** It means "fetched in this app session", which is the intent of "never from cache alone". Logout clears the cache, so the next user starts fresh |
| 8 | Logout cleanup through `CACHE_KEYS` + `clearCrewMemory` / `resetCrewSession` in `clearWorkoutCaches`, `AuthProvider` untouched | **Accept.** Both logout paths (manual and session end) already call it, so one place covers both. Amend §15 (file list) |
| 9 | Member sheet reuses `useCrew(active = true)` | **Accept.** It gives exactly the §9.3 rule "if not loaded, the sheet triggers the same load". Side effect: N7 |

---

## 4. Animation review

| Before | After | Why |
|---|---|---|
| Alone card, break group and private line not in the CW5 / CW2 Flip (`CrewPanel.tsx:273-289`) | `data-flip-id` on the three wrappers | Content below must move with the rows; otherwise the break button overlaps the last gliding row (S6) |
| Live region mounted with its text (`CrewTotals.tsx:94-98`) | Always-mounted region, text changes | The gold moment must be heard, not only seen (S2) |
| `RollingNumber` / ring tween while Crew is off screen | Snap when `!canAnimate` | Nothing animates on an inactive panel (N5) |
| `/dev/ui` CW1 / CW2 replays ignore reduced motion (`CrewSection.tsx:114-142`) | Branch on `useReducedMotion()` | The 0.25× and reduced-motion check of §19 needs the replays (N9) |

What is good:
- **CW1** plays once per session (module flag, reset on logout) and only after `whenSplashLeaving()`. Blocks are held at opacity 0 until it starts, and the reveal runs in a layout effect, so there is no flash of the final state. The totals start first, then the rows with the non-uniform `rowDelays` after `totalsAfter`, and the tail blocks with the last row. Rings mount and draw only when their row is revealed (`ringReady`). Reduced motion and the names-only view are opacity only, all at once, at `fast`.
- **CW2:** the Flip uses `soft` at `base`, new rows enter from `rowY` with `snappy`, and reduced motion crossfades only the moved rows. It runs only when the order really changed, Crew is active and the reveal is done.
- **CW4:** one group entrance with `duration.stagger`. Collapsing is instant ("fast where the system responds"), the height is not animated, and reduced motion is opacity only.
- **CW6:** SplitText chars go from `momentLetterScale` 0.9 + opacity 0 with `momentLetterStagger`, never from scale 0. It waits for CW1 and plays only on network-fresh data with Crew active. The key is written as it plays and cleared when the moment no longer holds (N4).
- **CW7:** records rise with `progress.recordDelays`, and the NEW badge pops from `prScale` with `bouncy` after its row. Bars and HBars use the existing baseline reveals. DAYS is static. Under reduced motion each block fades in.
- **Gold budget:** only the moment line on Crew and only the NEW badge in the sheet. Rings stay chalk.
- **Tokens:** every value comes from `sequence.crew` / `sequence.progress` / `duration` / `ease`. There are no color literals.

---

## 5. Before running the migration (for the user)

1. Wait for the coder's M1 commit (the `coalesce` line in both RPCs, and the C12 addition).
2. Follow spec §17 steps 1–3. Expected: "Success. No rows returned". Run it a second time: also "Success".
3. §17 step 4: run the whole phase 6 block of `rls_smoke_test.sql`, including C9, C13 and the new M1 line, and compare each result with its `expect` comment.
4. The coder runs `npx tsc -b`, `npx oxlint` and `npx vite build` (I could not run them). The only accepted oxlint warnings are the Flip ref reads in `CrewPanel.tsx`.

## 6. Only verifiable live (Supabase + iPhone)

- Everything in spec §19, with the temporary account B (§0.1 N3).
- **S1:** on A's phone, save a workout in airplane mode, open Crew (count +1, same as Today), go online on the Crew tab. The count and the order must not dip and come back.
- **S2:** VoiceOver on, both accounts meet their goals, open Crew. "Everyone in the crew hit their weekly goal" must be spoken once.
- **S3 / S4:** offline on a Monday with last week's cache, open a member. No "3/3" from last week. Delete account B while A has B's sheet open, then reopen. "This member isn't in the crew anymore."
- **S6:** fresh login (the intro card is back), tap GOT IT. The break button and the private line glide up together with the rows.
