# Review – Spec 09 Wrapped + invites side fix (`feature/wrapped`)

> Reviewer: advisor · Date: 2026-12-21 · Against: `docs/specs/09-wrapped.md` (approved v2, incl. §22), CLAUDE.md, `.claude/skills/emil-design-eng`
> Scope: `815dc37..feature/wrapped` (HEAD `c305071`). I read the files directly, in this order:
> 1. `supabase/migrations/20261222000700_wrapped.sql`, `20261222000800_invites_clear.sql` and the phase 7 + invites-clear blocks of `supabase/snippets/rls_smoke_test.sql`, checked against 0100–0600 (column names and types, `recent_records`, `is_admin`, `invite_status`, the before-user-created hook, `handle_new_user`, the revoke policy).
> 2. Data path: `window.ts`, `useWrappedStats.ts`, `WrappedPurge.tsx`, `WrappedCard.tsx`, `WrappedPage.tsx`, `demo.ts`, `engine/stats.ts`, `engine/config.ts`, `engine/format.ts`, `cacheStore.ts`, `localData.ts`, `App.tsx`, `TodayPanel.tsx`, `database.types.ts`.
> 3. Player, layouts and motion: `WrappedPlayer.tsx`, `useSlideParam.ts`, `layouts/{entrance,useEntrance,Intro,Outro}.ts(x)`, `fit.ts`, `motion.ts` (`sequence.wrapped`).
> 4. Share: `share/{render,brand,kit,shareFile,useShareImage}.ts`, `share/draw/layouts.ts`.
> 5. Preview: `WrappedPreviewPage.tsx`, `wrapped/slides.json`, `wrapped/fixtures.json`.
> 6. Side fix: `InvitesSheet.tsx`, `inviteStatus.ts`, `LINKS.md`, `docs/decisions.md`, the spec 05 amendment note.
>
> **Not run:** I have no shell, so I ran no `git diff`, `npx tsc -b`, `npx oxlint`, `npx vite build`, SQL or browser. I checked the SQL by reading it against PostgreSQL / PL/pgSQL semantics only. Run all three tools before the merge to `staging`.

**Verdict: ready for staging after fixes. No must-fix.** Both migrations should run as written. Fix **S1 and S2 before the migrations run**: they are SQL, so they are cheap now and would need a new migration later. Fix S3–S13 before the merge to `staging`. None of them needs rework.

Summary:
- **Both migrations are correct by reading.** Every column and function they reference exists after 0600, and the types line up (`weekly_goals.target smallint`, `recent_records(date)` → `exercise_id, workout_id, workout_date`, `profiles.show_on_dashboard`, `profiles.created_at`). `search_path = ''` is set and every reference is schema-qualified. Grants deny by default. The window guard is identical in both functions and the crew rules (reciprocity, fail closed, ≥ 3 members, rounding down, lifted weight only) are all in place. The two should-fixes are a 0 kg edge case (S1) and a defence-in-depth tightening of the delete policy (S2).
- **Privacy holds:** share images never show a name, username or avatar, the demo cannot share, preview images say PREVIEW, and the demo is marked on every slide and for screen readers.
- **Most findings are about behaviour at the edges:** REPLAY does not replay (S5), the `?s=` write drops `location.state` (S6), a story that is open at midnight on 31 Jan is cut off (S7), and the share image can wrap or overlap long values (S8, S9).

---

## 1. Findings by severity

### Must-fix

None.

### Should-fix

**S1 – `heaviestLift` can be "0 KG" (gold).** `supabase/migrations/20261222000700_wrapped.sql:112-118`

`workout_sets.weight_kg` allows 0 (`between 0 and 999.75`, 0400:84). A member whose only weighted sets are at 0 kg (an empty-bar warm-up logged as 0, a machine at its stack weight) gets `heaviestLift.weightKg = 0`. Then the gold `heaviest-lift` slide reads "0 KG … Your heaviest." That is a celebration of nothing, and the gold budget is spent on it.

*Fix (before the migration runs):*
```sql
where s.weight_kg is not null and s.weight_kg > 0
```
Amend spec §9.2 ("the set with the highest `weight_kg` > 0").

**S2 – The delete policy relies on the revoke policy to protect existing members' invites.** `supabase/migrations/20261222000800_invites_clear.sql:13-18`

The branch `revoked_at is not null` alone also matches a row that is revoked **and** used by an existing member. Through the API that row cannot exist today: revoke needs `used_at is null` (0200:163), and `handle_new_user` needs `revoked_at is null` (0200:91). But a hand edit in the SQL Editor, or a later change to either rule, would make "invites of existing members" deletable, which spec §22.2 says must never happen. The rule fits in one line:

*Fix (before the migration runs):*
```sql
using (
  (select public.is_admin())
  and used_by is null                                   -- never the record of an existing member
  and (
    revoked_at is not null
    or used_at is not null
    or (expires_at is not null and expires_at <= now())
  )
);
```
`isClearable` in `src/features/invites/inviteStatus.ts:40-44` must mirror it: `if (invite.used_by) return false` first. Add a smoke test **IC8**: as postgres, insert a row with `used_by = '<MEMBER_UUID>'`, `used_at = now()`, `revoked_at = now()`. As admin, delete it. Expect "DELETE 0".

**S3 – Smoke test W7 only runs from 21 to 27 December.** `supabase/snippets/rls_smoke_test.sql:923, 927`

`workout_date` is the literal `'2026-12-21'`, and `logged_at` is `now()`. `save_workout` refuses the call with `set_outside_week` once `now()` is past Sunday 27 Dec (UTC), and with `week_locked` from 4 Jan. Before 21 Dec it refuses with `date_in_future`.

*Fix:* `'workout_date', (now() at time zone 'UTC')::date`. Add a header line: "W7 runs in December only. In January a new workout is dated in the next year and does not change the reviewed year."

**S4 – The share button has no accessible name of its own.** `src/features/wrapped/WrappedPlayer.tsx:222-231`

VoiceOver reads the morphing label ("SHARE", "TAP TO SHARE", "SAVED"). Spec §12 asks for `aria-label="Share this slide as an image"`. The state changes are already announced through the second live region (`:402-404`), which is correct.

*Fix:* `aria-label="Share this slide as an image"` on the `Button`.

**S5 – REPLAY does not start a new playthrough.** `src/features/wrapped/WrappedPlayer.tsx:68-70, 371`

`onReplay={() => goTo(0)}` keeps the `seen` and `onceKeys` sets. The intro and every later slide then show only their final state, and the badge haptic never fires again. That breaks §8 ("REPLAY starts a new playthrough (entrances play again)"), W10 ("Player open … and REPLAY") and acceptance 11.

*Fix:* the replay handler clears both sets before it navigates:
```ts
const replay = useCallback(() => { seen.clear(); onceKeys.clear(); goTo(0) }, [seen, onceKeys, goTo])
```
The `slide.id` effect re-adds the intro after the change, and `play` is computed at render, so the intro plays once.

**S6 – Writing `?s=` drops `location.state`, so ✕ / DONE no longer go back.** `src/features/wrapped/useSlideParam.ts:18`, `src/features/wrapped/WrappedPage.tsx:60-64`

`setSearchParams(…, { replace: true })` navigates without state. After the first slide change, `location.state.from` is gone, `fromToday` turns false, and close runs `navigate('/today', { replace: true })` instead of `navigate(-1)`. The history then holds `/today` twice, so the next browser back stays on Today. This breaks §3 "Closing".

*Fix (both):*
1. In `useSlideParam`, pass the state through: `setParams(next, { replace: true, state: location.state })` (`useLocation()` in the hook).
2. In `WrappedPage`, read `fromToday` once at mount: `const [fromToday] = useState(() => …)`.

**S7 – A story that is open at midnight on 31 January is cut off.** `src/features/wrapped/WrappedPage.tsx:55, 83-93`, `useWrappedStats.ts:99`

`year` is recomputed from `useToday()`. At 1 Feb 00:00 it becomes `null`, the `year === null || status === 'closed'` branch wins over `if (story)`, and the player is replaced by "not available" in the middle of a slide. Spec §13: "The open playthrough finishes undisturbed … the purge runs on the date change." The purge already runs through `WrappedPurge`.

*Fix:* freeze the year at open (`const [year] = useState(() => wrappedYearFor(today))`) and check `if (story)` before the closed branch. A late `wrapped_closed` from the background refresh then only purges the cache. The story on screen stays, because its data are already loaded and §6.4 "closed" is meant for opening, not for a running story.

**S8 – Share image: big numbers can wrap and lose their thin spaces.** `src/features/wrapped/share/kit.ts:98-114`, `share/draw/layouts.ts:70`

`wrapLines` splits on `/\s+/`, and in JavaScript `\s` includes U+2009, the thin space `groupThousands` uses. "1 850 000" is therefore joined back with normal (wider) spaces, and if it is too wide for the canvas it breaks into "1 850 / 000". The screen never does either.

*Fix:* add a `drawLine(ctx, cursor, text, style, color, align)` that never wraps. It measures the text and steps the size down until it fits `WIDTH - 2 * PAD`. Use it for the hero number, the intro year, the badge number and the tile numbers. In `wrapLines`, split on `/ +/` (U+0020 only).

**S9 – Share image: long exercise names run into the value column.** `src/features/wrapped/share/draw/layouts.ts:97-101`

The ranking rows use `fillText(row.name …)` with no width limit. A 40-character custom name (the `edge` persona) is drawn under "24 sessions". On screen the name is cut with an ellipsis (§6.2).

*Fix:* the room for the name is `WIDTH - PAD - indent - measureText(valueText) - gap`. Cut the name to that width with "…" by `measureText`.

**S10 – The crew slide can read "0 CREW WORKOUTS … more than 0 kg".** `wrapped/slides.json:188, 195`

With 3 sharing members and fewer than 10 workouts in total, `workouts` rounds down to 0, and with less than 1 000 kg lifted, `liftedKg` is 0. The condition `crew.workouts exists` still holds. Bodyweight-only crews always get "more than 0 kg".

*Fix (JSON only):*
- Make the condition `"crew.workouts": { "gte": 10 }`.
- Add a second variant without kg: "The crew trained more than {{crew.workouts}} times."
- Make the kg variant unfillable below 1 000. One way is a derived condition per variant. Since variants have no conditions, the simplest way is two crew slides in group `crew`: `crew-kg` with condition `crew.liftedKg gte 1000`, priority 2, and `crew` without kg, priority 1.

Amend the §4.7 row.

**S11 – W12 (close) is not implemented.** `src/features/wrapped/WrappedPlayer.tsx:170-171, 314`; `layouts/Outro.tsx:46`

✕, DONE and Esc call `onClose` directly, so the full-screen story cuts to Today. The spec asks for frame opacity → 0 at `fast` / `snappy`, then navigate (the same under reduced motion).

*Fix:* add a `close()` inside the player that tweens `frameRef` to opacity 0, calls `onClose` in `onComplete`, and ignores a second call while it runs. The same function serves ✕, DONE and Esc. Browser back stays instant.

**S12 – "Couldn't remove" is shown in the wrong place, or not at all.** `src/features/invites/InvitesSheet.tsx:344-348`

`clearError` renders only inside the EXPIRED & REVOKED section. A failed REMOVE on a deleted-account row (USED section) shows its error under a different section. When there is no history, the error does not appear at all. Spec §22.4: "inline `body-s` error under the button".

*Fix:* keep the error together with where it came from, `{ section: 'used' | 'history', text }`, and render it under the USED block or under CLEAR HISTORY. Keep `role="status"`.

**S13 – Share image sizes depend on the sharer's screen.** `src/features/wrapped/share/kit.ts:61-78` (coder deviation 2)

`typeStyle` reads the computed size at the current viewport. On a desktop at ≥ 1280 px, `--fs-display-hero` is 12rem instead of 9rem (`tokens.css:135`). The same slide then yields a 33 % larger hero on a downloaded image than on an iPhone image, and it is closer to overflowing. Images should be identical on every device (§6.7: "screen type steps × a fixed scale (1080 / 390)", the compact steps).

*Fix:* read the compact value. For the two stepped tokens, put the probe inside a container that resets them (`style="--fs-display-hero: 9rem; --fs-display-title: 4rem"`, read once from `:root`'s compact declaration), or keep a tiny map of compact rem values next to `fit.ts` with a "mirrors tokens.css" comment. S8's shrink-to-fit is the safety net either way.

### Nice-to-have

- **N1 – The `seen` write repeats on every render at the outro.** `WrappedPage.tsx:103` passes a new arrow function each render, so the `[last, onOutro]` effect (`WrappedPlayer.tsx:131-133`) writes `localStorage` on every render while the outro is shown. Wrap the handler in `useCallback`, or guard it with a ref so it runs once per playthrough.
- **N2 – Rapid taps: an old `done` can clear the newer leaving slide.** `WrappedPlayer.tsx:253`: `useGSAP` does not revert on a dependency change. The previous outgoing tween still runs and its `onComplete` calls `setLeaving(null)`, so the newer outgoing slide vanishes early. Use `const done = () => setLeaving((l) => (l === leaving ? null : l))`. Also start the leaving clone at the incoming slide's current opacity (`gsap.getProperty`), so a slide that had barely faded in does not flash to full opacity before it fades out (§8 quality gate).
- **N3 – The story rebuilds when the profile object changes.** `WrappedPage.tsx:81` depends on `profile`. Depend on `nameOf(profile)` (a string) instead, so a background profile refresh never creates a new `Story` mid-play.
- **N4 – PREVIEW can overlap tall content.** `share/brand.ts:22` draws PREVIEW at `HEIGHT - BRAND_BAND - 12·SCALE`. `render.ts:39` centres the content in a room that ends `PAD` above the band. Content taller than the room (`beast` ranking) is drawn from `PAD` and can run into the band. Subtract the PREVIEW line height from `room` when `preview` is set, and scale the block down when `measure.y > room`.
- **N5 – Guard against `{{name}}` in shareable copy.** No slide uses it today, but `name` is a derived variable (§4.2), and W9 forbids display names in images. Add a validator warning "`{{name}}` would appear in share images", or render `name` as null in the share path.
- **N6 – Prefetch only at mount or date change.** `WrappedCard.tsx:26-29`: when the app stays open on Today for more than 6 h, no refresh happens. Also run it on Today activation (the panel's `active` prop), if that is already available.
- **N7 – Colour easing.** `layouts/entrance.ts:151, 188, 207, 211` use `ease.soft` (an ease-in-out curve) for the gold colour changes. Spec W6/W8/W9 say `ease`. The difference is invisible at `fast`. Either amend the spec or use the token that maps to CSS `ease`, if one exists.
- **N8 – Smoke test placeholders.** `rls_smoke_test.sql:843, 898`: `<NOPROFILE>` cannot be "a valid user id without a profiles row" in this schema (the profile is created with the user). Use `00000000-0000-4000-8000-000000000000` as in C12b. In W3b (`:885`), add "and no other sharing member trained in 2026", because the admin and real members also count.
- **N9 – W3 settle duration.** The committed swipe hands over with a fixed `fast` instead of a velocity-based `settleDuration` clamped to `fast..base`. At 24 px of travel the difference is not visible. Accept, and amend W3.

### Security / RLS (highest priority)

| Check | Result |
|---|---|
| Migration 0700 vs spec §9 | Two functions, no table, column, index or policy change. `create or replace`, so it is idempotent ✅ |
| SQL validity | Every referenced column exists (0400, 0500, 0100). `jsonb_build_object` has 23 keys (46 args, under the limit of 100). The CTE names (`groups`, `records`, `months`, `weeks`) are not reserved words. `count(distinct (a, b))` on a record is valid. `with … select … into v_result` is valid PL/pgSQL. `'2026-12-01 00:00:00+14'::timestamptz` parses the offset ✅ |
| Window guard (§9.0) | Same three checks in both functions, with a "keep in sync" comment and no helper (so no grant on `private`). Year Y is open in [30 Nov Y 10:00 UTC, 1 Feb Y+1 12:00 UTC). The windows of consecutive years never overlap, so only the reviewed year is ever open. Null and years < 2026 are closed, and the extra `> 9000` bound is harmless ✅ |
| `get_wrapped_stats` own rows only | security invoker, and RLS on `workouts`, `workout_sets`, `weekly_goals` and `exercises` (global or own) applies. Explicit `user_id = v_uid` filters. `recent_records` is invoker and filters on `auth.uid()` ✅ |
| Lifted weight only (Q4, W6) | `coalesce(weight_kg, added_weight_kg, 0) * coalesce(reps, 0)` in both functions. No reference to body weight, `profiles_private` or the volume functions ✅ |
| No time of day (Q5, W1) | No `logged_at`, `started_at`, `finished_at` or `time_zone`. `workouts.created_at` is used only for ordering the first workout. `profiles.created_at` is used for `firstYear`, as the spec allows. The W5 regex passes on both bodies (the header comments are outside `prosrc`) ✅ |
| Crew (§9.3, W2–W5) | security definer with `search_path = ''`. Reciprocity uses `coalesce` on the variable after `select … into` (the review 08 M1 lesson is applied correctly). Fewer than 3 sharing members with a workout → null. Private members are joined out. `workouts` is floored to 10 and `liftedKg` to 1 000. It returns exactly `{members, workouts, liftedKg}` ✅ |
| Grants | `revoke all … from public, anon` + `grant execute … to authenticated` for both functions ✅ |
| Invites delete policy (§22.3) | Admin only (`is_admin()`). Open invites → no branch matches. A used invite of an existing member → no branch matches via the API ✅. Defence in depth: **S2**. anon has no delete grant ✅. A deleted code → `invite_status` gives `unknown` → the hook returns `invite_unknown` and `handle_new_user` finds no row ✅ |
| Smoke tests | Phase 7 W1–W8 and IC1–IC7 are present and correct by reading: test codes match the code check, each error expectation has its own transaction, and `except` on `jsonb` is valid. D3's `expect` comment is updated ✅. W7 date: **S3**. Placeholders: N8. Add IC8 with S2 |

---

## 2. Spec conformance (§19)

| # | Status | Notes |
|---|---|---|
| 1–6 Engine & config | ✅ by reading | Registry, `parseStats`, scoped RNG, validator with runtime drop. Not run (no test runner); the preview validator is the check |
| 7 Navigation | ⚠️ | Tap, swipe, buttons and keys ✅. `?s=` replace ✅. Close after a slide change: **S6** |
| 8 Fitting | ✅ by reading | Glyph table + `max-height: 699px` twins; landscape two-column. iPhone check open |
| 9–10 Gold, one chalk button | ✅ | Gold only on `gold: true` slides; DONE is the only primary |
| 11 Animations | ⚠️ | W1–W10, W13 with reduced paths ✅. REPLAY: **S5**. W12 missing: **S11** |
| 12 Quality gate | ⚠️ | Interruption via `progress(1)` ✅, tabular count-up without overshoot ✅, gold after landing ✅, medal content after the ring ✅. Rapid taps: N2 |
| 13 Preview | ✅ | No Supabase import; personas, seed, theme, mode incl. DEMO, year, reduced switch, 0.25× |
| 14–18 Real data / SQL | ✅ by reading | After S1, S2; the migration has not run |
| 15a Server window | ✅ by reading | W2b covers 2025, 2027 and null |
| 19 Today card | ✅ | Below START WORKOUT, dynamic year, `useToday()` rollover, demo line, "Watch again.", static |
| 20 States, redirect | ⚠️ | Not available, loading, offline + TRY AGAIN, `wrapped_closed` ✅; `/wrapped/*` → `/wrapped` ✅. Midnight: **S7** |
| 20a Purge | ✅ | `WrappedPurge` at app level (start + `useToday` rollover / foreground), the card, the page and `wrapped_closed`; logout via `CACHE_KEYS` in `clearWorkoutCaches`; a late answer after logout is dropped |
| 20b Demo | ✅ | Fixture with the reviewed year, `crew: null`, demo seed, a visible tag plus sr-only text in every slide group, intro and outro lines, no SHARE |
| 20c Share | ⚠️ | 1080 × 1920 PNG, the brand on every image from `story.year`, no avatar or name, pre-render after settle, synchronous share, download fallback, PREVIEW line. Rendering issues: **S8, S9, S13**; a11y: **S4** |
| 21 Tokens, kg, copy | ✅ | No colour or easing literals (`#000` only as a measuring fill), durations from `motion.ts`, kg only, banned-word lint |
| 22 Accessibility | ⚠️ | Story/slide roles, live announcement, sr-only chart summary, hero final value, `<ol>` ranking. **S4** |
| 23 Lazy chunk | ✅ | Two `lazy()` routes; the card pulls only `window.ts`, `useWrappedStats.ts` and the stats registry into the main chunk |
| 24–30 Docs, side fix | ⚠️ | LINKS.md (Today, Invites, Wrapped, Wrapped preview), decisions.md and the spec 05 note ✅. Error placement: **S12**; policy: **S2** |

---

## 3. Coder's deviations – decisions

| # | Deviation | Decision |
|---|---|---|
| 1 | All draw functions in one file `share/draw/layouts.ts` | **Accept.** About 200 lines with one function per layout and the shared helpers in `kit.ts`. Amend §15 |
| 2 | Share text sizes from type classes at the device viewport | **Accept the probe approach, not the viewport dependence.** Reading the classes keeps tokens as the single source, but the image must be the same on every device: **S13** |
| 3 | `WrappedCard` dynamically imports the config | **Accept.** It keeps the JSON files and the validator out of Today's chunk. Until it resolves, the card shows the neutral line, which is correct |
| 4 | `onSettled` only used for share preparation | **Accept.** It is the only consumer the spec defines (§6.7 "after the entrance ends") |
| 5 | Share enabled in the preview with a PREVIEW line | **Accept.** This is what §6.6 specifies. N4 for the overlap |
| 6 | `get_wrapped_stats` returns no `crew` key; the client merges it | **Accept.** §9.2 already says "not computed here". Amend the §9.2 table ("not returned; the client adds it") and acceptance 15 ("exactly the §9.2 keys except `crew`") |
| 7 | `total-workouts` unit literal "WORKOUTS" | **Accept.** The plural syntax prints the number too ("87 WORKOUTS" under "87"), and a real Wrapped never has 1 workout (minimum 3). Amend §4.1 example and §4.7 |
| 8 | Banned-word lint skips footnotes | **Accept.** "Lifted weight only." is the spec's own factual footnote. Amend §4.2 ("footnotes are factual labels and exempt") |
| 9 | `resolveJsonModule` added | **Accept.** It is the "if needed" of §15 |
| 10 | Client window requires year ≥ 2026 | **Accept.** It mirrors the server guard, so no card can lead to a guaranteed `wrapped_closed`. Amend §11 |
| 11 | Font fitting via CSS twins for short viewports | **Accept.** That is §6.3's height rule without a resize listener. The `699px` threshold includes the landscape phone |
| 12 | Badge layout ignores `value` | **Accept.** The medal shows the `badge` template. Amend §4.1 (`value` is required for `big-number` only) |
| 13 | `?s=` also used on the preview | **Accept.** It makes reload-on-slide work for the maintainer too. S6 applies to the hook |
| 14 | Landscape two-column layouts with side buttons | **Accept.** It satisfies "no slide ever scrolls" at height < 500 px, and ‹ › stay 48 px targets. Amend §6.1 with one line |

---

## 4. Animation review

| Before | After | Why |
|---|---|---|
| REPLAY = `goTo(0)`, `seen` / `onceKeys` kept (`WrappedPlayer.tsx:371`) | Clear both sets, then `goTo(0)` | A replay is a new playthrough; the intro must play again (S5) |
| ✕ / DONE / Esc navigate at once (`WrappedPlayer.tsx:170, 314`) | Frame opacity → 0 at `fast` / `snappy`, then navigate | A full-screen story should not cut out; exits are fast but present (S11, W12) |
| `done` of an older W2 tween clears the newer leaving slide (`:253`) | Identity check in `setLeaving` | Rapid taps must not make a fading slide vanish early (N2) |
| Leaving clone starts at opacity 1 (`:263`) | Start at the incoming slide's current opacity | A half-faded slide must not flash to full before it fades (quality gate) |
| Share hero drawn with word wrap (`kit.ts:103`) | One line, shrink to fit | A number must never break across lines or lose its thin spaces (S8) |
| Gold colour change with `ease.soft` (`entrance.ts:151, 188, 207, 211`) | `ease` as specified, or amend the spec | Colour changes use `ease`; it does not show at `fast` (N7) |

What is good:
- **Interruption** is done the right way. Every timeline goes into a registry, and leaving a slide jumps them all with `progress(1)`, so nothing queues and nothing restarts from zero.
- **Entrances play once per playthrough.** A revisit renders the final state and settles at once, so the share image is prepared without waiting.
- **W6 count-up** writes to a text node through a proxy, uses `snappy` (an ease-out, so no overshoot), always lands on the exact final text, and the hero's accessible value is a separate sr-only span. Gold arrives `goldAfter` after the count lands, and `clearProps` hands it back to the class.
- **W8 / W9:** bars grow from their baseline to their own `data-scale`. The highlight layer fades in after the last bar has landed. The ring draws first, and the medal content waits for it. The content starts at `badgeScale` 0.9, never at scale 0. The haptic fires once per playthrough.
- **W5:** three themes vary motion only, never colour. SplitText is reverted at the end of each timeline. Wipe uses line masks.
- **Reduced motion:** every path falls back to one opacity fade at `fast` with all final values. The swipe does not follow the finger and its commit runs the reduced W2. The progress segment is instant, and the preview switch overrides the OS setting.
- **Frequency rule:** the Today card is static. The ✕, ‹ › and the mark only get press feedback.
- **Tokens:** every value comes from `sequence.wrapped`, `duration` or `ease`. Canvas colours come from probe-resolved tokens, so `color-mix` tokens work too.

---

## 5. Before running the migrations (for the user)

1. Wait for the coder's S1 (one `where` clause) and S2 (policy + `isClearable` + IC8) commits.
2. Spec §18 step 1 for `20261222000700_wrapped.sql`: "Success. No rows returned". Run it a second time: "Success" again.
3. Run the phase 7 block of `rls_smoke_test.sql` **in December** (W7 needs it, S3), block by block, and compare each result with its `expect`.
4. §18 step 4 for `20261222000800_invites_clear.sql`, then the invites-clear block including IC8.
5. The coder runs `npx tsc -b`, `npx oxlint` and `npx vite build`, and reports the Wrapped chunk size (§14).

## 6. Only verifiable live (Supabase + iPhone)

- **S6:** open Wrapped from Today, go to slide 3, tap ✕. You are back on Today, and browser back does not show Today a second time.
- **S5:** reach the outro, tap REPLAY. The intro avatar and year characters animate again.
- **S7:** hard to test live. Set the device clock to 31 Jan 23:59, open Wrapped, wait. The story keeps playing.
- **S8 / S9:** share from the preview with `beast` (total lifted) and `edge` (top exercises). The number is on one line with narrow spaces, and the long name ends in "…" before the value.
- **S13:** share the same preview slide from a desktop at ≥ 1280 px and from the iPhone. The two images match.
- **Share sheet:** SHARE → the iOS share sheet → Save Image. The photo shows "MOVA" and "WRAPPED 2026" and no name or avatar.
- **Demo:** with fewer than 3 workouts, the Today card says "A demo with sample data.", the tag is on every slide, there is no SHARE and no crew slide.
- **S12:** in airplane mode, REMOVE on a deleted-account row. The error line appears under that row's section.
