# Review – Spec 17 Review fixes (`feature/review-fixes`)

> Reviewer: advisor · Date: 2026-12-23 · Against: `docs/specs/17-review-fixes.md` (Approved, Q1–Q3 as recommended), CLAUDE.md, `.claude/skills/emil-design-eng`
> Scope: `staging...feature/review-fixes` (9 commits). I had no shell, so I read the files on the branch directly instead of the diff: `supabase/migrations/20261223001100_exercise_progress_bw_once.sql` against `20261222000900_cardio.sql:444-518` (and `body_weight_at` in `20261218000500_progress_goals.sql:382-397`), `supabase/snippets/smoke_test_all_in_one.sql` (header, declare block, EP1–EP3), `.github/workflows/compact-check.yml`, `package.json`, `auth/{SignupPage,LoginPage,AuthPage}.tsx`, `animations/authMotion.ts`, `progress/{chartData,chartData.test,ExerciseChart}.ts(x)`, `components/LineChart.tsx`, `stats/StatsDashboard.tsx`, `profile/bodyWeight.ts`, `workouts/{summary,outbox}.ts`, `crew/{crew,CrewRow}.ts(x)` and the Crew call sites of `displayName`, spec 08 §4.1.1 / §4.3 and `decisions.md:189-190`.
> **Not run:** no lint, test or build, no browser, no device, no SQL. The compact check (GitHub Actions), the smoke test before and after the migration, and the iPhone steps (§4) are still open.

**Verdict: good, ready for staging after the compact check. No must-fix. The migration is safe to run on the shared database: same signature, return type, security mode, search_path and ACL, and the same rows. One should-fix (S1, the late login notice may not be announced). The rest are nice-to-haves for the smoke test.**

## What I checked

- **Migration 2.3 – passes, line by line against `cardio.sql:444-518`.**
  - The `returns table (…)` block is identical (19 columns, same names, types and order). `language sql stable security invoker set search_path = ''` is identical. `create or replace` would fail on any return-type drift, so a mistake cannot half-apply.
  - Body: the only change is the new `ws as materialized` CTE (line 22) and `join ws w` instead of `join public.workouts w` + the lateral `body_weight_at` (`cardio.sql:484-486`). There is exactly one `body_weight_at` call in the body (line 24), and it is inside the materialized CTE, so the per-set call cannot come back through inlining (spec AC).
  - Same rows: `ws` keeps only workouts that have at least one set of the caller for this exercise, and `sessions` still filters on `s.user_id = (select auth.uid())` and `s.exercise_id = p_exercise_id`. Every joined row of the old query has its workout in `ws`, and no other workout can produce a row. The body weight per workout is the same `stable` value as before.
  - `group by w.id, w.workout_date, w.created_at, w.bw` is required now (a CTE has no primary key for functional dependency) and gives the same groups as `group by w.id`. Selected columns, the `prior` window, the PR expressions and `order by workout_date, created_at, workout_id` are copied unchanged.
  - ACL: `create or replace` keeps the owner and the existing grants. The repeated `revoke all … from public, anon` / `grant execute … to authenticated` (lines 92-93) are idempotent. Still `security invoker`, so owner-only RLS on `workouts`, `workout_sets` and `body_weight_log` still applies. No `comment on function` exists that could be lost.
  - Live 1.6.0: same name and argument, so PostgREST needs no schema reload and `database.types.ts` stays valid. The replace is one atomic catalog update. Calls that are running keep the old body, and the next call gets the new one.
  - Rollback note (line 6): correct. The `cardio.sql` block is itself `create or replace` with the identical signature, so pasting lines 444-518 restores the old body and keeps the grants. (Do not paste the `drop function` at `cardio.sql:258`, see N1.)
- **Smoke test EP1–EP3 – passes.**
  - The header line names spec 17 / EP1-EP3. The block sits before the result loop, and the code matches the spec text.
  - No real UUIDs: only the `<…_UUID>` placeholders and the `c0ffee00-…-1701/1702` fixture ids (grep over the whole file).
  - Runnable before and after the migration: EP1–EP3 use only `pg_proc`, `exercise_progress`, `body_weight_at`, `save_workout` and `pg_temp.cw`, which all exist on 1.6.0. EP2/EP3 roll back through `P0099`, so running it on the shared DB leaves nothing behind (EP2 deletes B's body-weight rows only inside the rolled-back sub-transaction).
  - EP1's expected string matches the `returns table` of both versions in `pg_get_function_result` format (`int` → `integer`).
  - EP3 really compares against a per-set `body_weight_at` reference, so it proves the old semantics on real data. EXCEPT on `numeric` treats `800` and `800.0` as equal.
- **2.1 Invite code shake – passes.** `SignupPage.tsx:46, 63, 88, 147, 346` match the spec exactly. The error and the tick are set in the same handler, so the `[data-field-error]` element is in the DOM when the hook runs. `chooseAnotherCode` remounts the field without changing the tick, so it does not shake. Reduced motion: fade only (inside the hook). Tokens only.
- **2.2 Record point – passes.** `chartData.ts:110` uses `points.length === 0`, and the doc comment is updated. The import is `'../workouts/week.ts'`, and `week.ts` has no imports, so it runs under `node --test`. `LineChart` draws the gold dot for a single point too (`LineChart.tsx:334`, `py` centred). The new `chartData.test.ts` covers spec cases (a)–(g) one by one, and it is in the `test` script.
- **2.8 Pending volume – passes.** `StatsDashboard.tsx:60, 70, 76`: one `bodyWeightAt` per item, `setVolume` per strength set, `log` in the deps. `entryAt` matches `body_weight_at` (latest on or before, else the first entry). The outbox payload types the fields as `number | null`, so `setVolume` cannot produce `NaN`. `entries` falls back to a stable `NONE`, so the memo does not recompute on every render.
- **2.5 `@username` – passes.** `crew.ts:36` trims, and `byName` (line 88) sorts by `nameOf` (which also trims), so the order equals 1.6.0. Every Crew call site (row, names-only, break group, member sheet title and private line, aria label, `memberTitle`) goes through `displayName`.
- **2.11 CW3 cell – passes.** `CrewRow.tsx:84-95`: the cell is `relative grid shrink-0`. The old layer is `absolute right-0 top-0 pointer-events-none` only while a new tag exists, and it stays in the grid for tag → none. It is `aria-hidden`. Values are unchanged (`duration.fast`, `ease.snappy`, opacity only, so reduced motion is identical). As a positioned element, the ghost paints above the new chip, which is the spec's "fades out on top".
- **2.7 Login latch – passes the logic.** `LoginPage.tsx:43-48` is the spec's latch. `shownNoticeRef` skips the mount case and survives StrictMode. The fade is opacity only on tokens, and the heading moves at once (no height animation). A failed login keeps the card, `submitted`/`loading` freeze it, and a manual logout clears it. See S1 for the announcement.
- **2.4 / 2.6 docs – pass.** Spec 08 lines 187 and 266-267 and `decisions.md:189-190` carry the agreed wording.
- **Phones / desktop.** No tier-specific CSS was added. The only DOM change on a static screen is the extra `<div role="status">` around the login notice card. It is a block child in a `flex-col`, so the width and gaps stay the same. The compact check confirms this if its mocks include `/login` with a notice. The spec 15 layouts use the same components, so I expect no desktop regression. Still do the desktop pass in §4.
- **CI.** `compact-check.yml` triggers on `feature/review-fixes` and compares against `--ref v1.6.0`. `package.json` is still 1.6.0 (the bump happens on `staging`, correct).

## Findings

| ID | Where | Before | After | Why |
|---|---|---|---|---|
| S1 | `LoginPage.tsx:117-125` | The `role="status"` wrapper is mounted **together with** its text when a late notice arrives | Keep a live region mounted all the time and fill it. Without a layout change: inside `above`, render `<p role="status" className="sr-only">{notice === 'sessionEnded' ? 'You were logged out. Log in again.' : ''}</p>` (absolutely positioned, so it adds no flex gap) and mark the visible notice `div` `aria-hidden="true"`, without a role | Assistive tech reliably announces changes *inside* an existing live region. A region that is inserted with its content is often silent, especially in VoiceOver on iOS. Spec 2.7 test 2 requires the announcement. If that iPhone test does announce the notice, you may drop S1 |
| N1 | `20261223001100_exercise_progress_bw_once.sql:6` | "paste the exercise_progress block of 20261222000900_cardio.sql" | "… lines 444-518 (create or replace) of 20261222000900_cardio.sql; not the drop at line 258" | A rollback under pressure should not need searching, and the `drop` on line 258 would break 1.6.0 for a moment and lose the grants |
| N2 | `smoke_test_all_in_one.sql:898-904` (EP1) | Checks the args, result and `prosecdef` only | Also add `and p.provolatile = 's' and p.proconfig = array['search_path=""']` (check the exact `proconfig` text on the first run, as the spec says for the result string) | Security mode and search_path are both part of "identical". Today a lost `set search_path = ''` would still pass EP1 |
| N3 | `smoke_test_all_in_one.sql:906-922` (EP2) | Both workouts are today, so only the 80 kg entry is ever used | Save the second workout for `td - 10` (build the payload inline like line 596, expected `(70 × 5) = 350`) | The test title says "the body weight of the date", but today it cannot tell "of the date" apart from "latest" |
| N4 | `smoke_test_all_in_one.sql:924-948` (EP3) | Passes with "differences 0" also when B has no sets or no bodyweight sets | Add the row count to the detail (`format('differences %s of %s rows', n, (select count(*) from fn))`), or run EP3 inside EP2's sub-transaction after the fixture | A vacuous PASS would look like proof. With the count, the person running it can see that bodyweight rows were compared |
| N5 | `smoke_test_all_in_one.sql:908, 926` | EP2/EP3 run as the editor role (RLS bypassed), like CA1 | Optional: after the fixture inserts, `set local role authenticated` with `"role":"authenticated"` in the claims before calling `exercise_progress` (like CA9, line 680) | That is the path the client takes. The result is the same (the function filters on `auth.uid()`), but it also exercises the RLS plan on `ws` |
| N6 | `chartData.test.ts` | Tests `recordPointId` with hand-made points only | Add one case through `pointsFor`: row 1 with `best_e1rm_kg: null`, row 2 with a value → `recordPointId(pointsFor(rows, 'strength'), 'strength', rows[0].workout_id) === rows[1].workout_id` | It pins the real R07-N3 path (row vs. point baseline) end to end |
| N7 | `LoginPage.tsx:112-113` | Two blank lines before `return` | One blank line | Tidiness |

## Phone check (2026-12-28, run locally)

`npm run compact-check -- --ref v1.6.0`, all 20 routes × 4 phone viewports × WebKit + Chromium (160 combinations), run by Claude on the PC.

- **0 differing pixels** on every route.
- **Two markup differences, both intended by spec 17 and accepted by the user (2026-12-28):**
  1. `login`: the always-mounted `<p role="status" class="sr-only">` (2.7, S1). It is empty without a notice and draws nothing.
  2. `crew`, `crew-member`: the mock member `hana-h` has no display name, so it now reads "@hana-h" (R08-N3). Spec 17 §1 assumed every mock member has a display name.
- No other differences. The two GitHub Actions runs were red for exactly these two reasons.

## SQL-Ablauf (Q3)

1. Smoke-Test mit den 4 UUIDs und `<MONDAY>` ausfüllen und **vor** der Migration ausführen: alles PASS, auch EP1–EP3. Falls EP1 nur an der Schreibweise scheitert, den Text aus der Ausgabe übernehmen.
2. `20261223001100_exercise_progress_bw_once.sql` im SQL Editor ausführen.
3. Smoke-Test **erneut** ausführen: alles PASS.
4. Optional: `select prosrc from pg_proc where proname = 'exercise_progress';` zeigt genau ein `body_weight_at`, im `ws as materialized`.
5. Wenn etwas auffällt: `cardio.sql` Zeilen 444–518 einfügen und ausführen (Rollback).

## iPhone-Checkliste (staging, nach der Migration)

- [ ] `/signup` ohne Link: „K7MQ“ → CHECK CODE: Das Feld wackelt, und die Fehlermeldung erscheint. Beim zweiten Versuch wackelt es erneut. Mit „Bewegung reduzieren“ wackelt nichts, aber die Meldung erscheint.
- [ ] Eigene gewichtete Übung: Workout 1 mit 20 kg × 15, Workout 2 mit 20 kg × 5 → STRENGTH zeigt einen goldenen Punkt, und Workout 2 hat das PR-Tag. Danach beide löschen.
- [ ] Eine Körpergewichts- und eine Gewichtsübung öffnen (staging **und** Produktion): Chart, VOLUME, PR-Tags und Verlauf sehen aus wie vorher.
- [ ] Flugmodus, Klimmzüge 3 × 10 speichern: VOLUME auf Me steigt um Körpergewicht × 30 und bleibt nach dem Upload gleich.
- [ ] `display_name = null` für D: Crew zeigt „@username“ in der Zeile und im Sheet, und die Reihenfolge ist unverändert. Danach den Namen zurücksetzen.
- [ ] `/dev/ui` → Crew → CHANGE TAG (CW3): Der Text springt nur einmal, und der Chip wechselt am rechten Rand.
- [ ] `/login` mit abgelaufener Sitzung: Die Karte steht da und bleibt bis zum Ausblenden nach LOG IN. Später Hinweis (Spec 2.7 Test 2): Die Karte blendet ein, und VoiceOver liest sie vor (sonst S1 umsetzen).
