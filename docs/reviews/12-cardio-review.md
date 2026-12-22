# Review – Spec 12 Cardio (`feature/cardio`)

> Reviewer: advisor · Date: 2026-12-22 · Against: `docs/specs/12-cardio.md` (Approved v2), CLAUDE.md, `.claude/skills/emil-design-eng`
> Scope: commits `ada7567`, `bc67ff4`, `9c6734c`, `0bb5100`, `0fe7dbd`, `db3ced7`, `c05270b`. I read the files directly, in this order:
> 1. SQL: `supabase/migrations/20261222000900_cardio.sql`, line by line against the versions it replaces (`0400` trigger, table and grants; `0500` `save_workout` and read functions; `0600` crew; `0700` Wrapped). Then `supabase/snippets/smoke_test_all_in_one.sql` (CA1–CA13 and the changed C6 / C9).
> 2. Client core: `features/exercises/{kind,catalog}.ts`, `features/cardio/*`, `components/Stepper.tsx`, `features/progress/records.ts`, `features/workouts/{suggest.ts,FocusScreen.tsx (cardio parts),SummaryPage.tsx (tiles)}`.
> 3. Surfaces: `features/today/TodayPanel.tsx`, `features/crew/{MemberBlocks,crewMember,crew,CrewTotals,useCrew}`, `features/stats/stats.ts`, `features/progress/{ExerciseChart,chartData,ExerciseDetailSheet}`, `features/exercises/CreateExerciseForm.tsx`, `app/sheets.ts`, `lib/motion.ts`.
> 4. Docs and config: `LINKS.md`, `CLAUDE.md` / `PLAN.md` units lines, `package.json`, `tsconfig.app.json`.
>
> **Not run:** no Postgres, no `tsc`, no build, no browser. I judged the SQL by reading it and comparing it with the functions it replaces. Spot checks only for: dashboard F block, calendar rows, workout detail sheet, overview sheet.

**Verdict: not ready to run yet. The migration has a syntax error and would not run at all.** Fix four must-fix items first, then run the migration:
- **M1:** two functions in the migration use `$` instead of `$$` as the body quote. Postgres stops with a syntax error. The editor runs the file as one transaction, so nothing would be damaged, but nothing would be applied either.
- **M2:** a cardio entry with time 0:00 can be logged in a workout. The server then refuses the **whole** workout, including the strength sets.
- **M3:** LOG CARDIO decides the gold record line with its own rule. That rule differs from the focus screen and the SQL.
- **M4:** crew record rows have no `metric`, so the client guesses km vs. m from the activity name. Fix it now, while the migration is still open. Later it would need a second migration on the shared database.

Fix S1–S3 in the same round.

Summary:
- **Apart from M1, the SQL is sound.** I checked it against the functions it replaces:
  - Constraint names match the generated ones: `exercises_kind_check`, `workout_sets_duration_sec_check`.
  - Every function whose result columns change is dropped and re-created: `last_sets`, both summaries, `training_days`, `exercise_progress`, `exercise_records`, `crew_overview`. All grants come back afterwards. Functions with an unchanged return type use `create or replace`: `save_workout`, `muscle_group_sets`, `recent_records`, `private.member_records`, `crew_member`, `get_wrapped_stats`. That is correct.
  - `search_path = ''` and `security definer` / `invoker` match the old versions everywhere.
  - The trigger keeps every old rule and adds the cardio rules of §9.3.
  - The column grant is revoked and re-granted cleanly: a table-level `revoke` also removes column grants.
  - **Re-running the file is safe:** every step is guarded, the seed is an upsert, and the functions are re-created again.
- **F1–F5 are all in.** F1: the `'distance'` type in all three record functions, `kind` on crew record rows, and `prTypesFor` / `recordLabel` on the client. F2: holds and sets in Wrapped. F3: `toKind`. F4: the 24 h column check, with timed sets still capped at 1 h in the trigger. F5: strength-only set counts in summaries, `training_days`, `crew_overview` and `crew_member`.
- **The 1.2.0 client is compatible** (§9.9):
  - Old payloads insert nulls, and CA12 covers this.
  - The extra result columns are ignored.
  - `crew_member` `'distance'` rows are filtered out by the client parser.
  - The cardio activities show up in the 1.2.0 picker and are refused on save, as accepted in Q10.
  - One thing to know: cardio you log on **staging** is in the same database, so **production 1.2.0 shows it too**, partly with wrong labels. Section 5 covers this.
- **No RLS change, and no privacy leak in the crew functions.** No `indoor`, `logged_at`, per-entry rows or own activity names appear in any crew output. Reciprocity is kept for `week_cardio_sec`.
- **None of the permanent non-goals are in the code.** A grep over the repo (without docs and node_modules) finds no `geolocation`, `watchPosition`, stopwatch, Strava, HealthKit or Garmin code. Only PLAN.md mentions them, as non-goals.
- **CLAUDE.md rules are kept:**
  - Tokens and `motion.ts` only; `sequence.cardio` is added as specified.
  - Every animation has a reduced-motion path (C4, C6, C8).
  - No new gestures.
  - Metric units only.
  - Everything is in English.
  - LINKS.md has the new row.

---

## 1. Findings by severity

### Must-fix

**M1 – The migration does not parse: `save_workout` and `get_wrapped_stats` are quoted with a single `$`.** `supabase/migrations/20261222000900_cardio.sql:104, 242, 978, 1160`

```sql
as $          -- line 104 and 978
...
$;            -- line 242 and 1160
```

A lone `$` is not a dollar quote, so Postgres raises `syntax error at or near "$"`. Every other function in the file uses `$$`. The pattern (exactly the two functions copied from older files) suggests a JavaScript `String.replace` with `$$` in the replacement string, where `$$` turns into `$`.

*Fix:* write `as $$` and `$$;` on these four lines. Then search the migration and the smoke script for `^as \$$` and `^\$;` and make sure nothing else matches. When you copy bodies with a script in the future, use a replacer function, not a replacement string.

**M2 – A cardio entry with 0:00 can be logged, and the whole workout is then refused.** `src/features/workouts/FocusScreen.tsx:662` (hold `disabled`), `:214-216` (`saveEdit`), `src/features/workouts/suggest.ts:45`, `src/features/cardio/CardioInputs.tsx:72` (`min={0}`)

The time stepper allows 0 on purpose: − below 1:00 gives 0, and typing an empty field commits 0. `normalizeCardio` keeps `0` (`0 ?? CARDIO_DEFAULT_SEC` is 0). The hold button is only disabled by `busy || setsLeft`. The set then reaches `save_workout` with `duration_sec = 0`. That breaks `workout_sets_duration_sec_check` (1–86 400), so the outbox item is rejected for good. That loses a whole strength session because of one empty cardio field. The LOG CARDIO sheet already disables SAVE at 0; the focus screen must do the same.

*Fix:*
```ts
// a cardio entry needs a time (spec 12 Q5); 0 would make the server refuse the whole workout
const cardioTimeMissing = !!exCardio && !((nextValues?.durationSec ?? 0) > 0)
// HoldToLogButton
disabled={busy || setsLeft || cardioTimeMissing}
helperText={cardioTimeMissing ? 'ADD A TIME TO LOG' : …}
```
In `saveEdit`, return early under the same condition, and disable SAVE CHANGES in edit mode while the time is 0. Do not change `normalizeCardio` to turn 0 into 30:00 without telling the user.

**M3 – LOG CARDIO uses its own record rule, which differs from the focus screen and the SQL.** `src/features/cardio/CardioSheet.tsx:41-42, 159-167`

`recordOf()` requires `best.distanceM` to be truthy. Take a member whose earlier runs had no distance, who now logs 5 km:
- The focus screen (`holders()`: `bestOf ?? 0`) calls it a record.
- The SQL (`max_distance_m > coalesce(prev_distance, 0)`) calls it a record.
- The quick sheet does not.

So Me and the summary later list "Longest 5.00 km" as a record that never got its gold moment. Spec §11.3 says "the quick sheet runs **the same** check". The `CardioBests` cast is also out of date: `Bests` now has `distanceM`.

*Fix:* drop `CardioBests` and `recordOf`, and reuse the shared functions:
```ts
const entry: SetValues = { reps: null, weightKg: null, addedWeightKg: null, durationSec: values.durationSec, distanceM, indoor }
const best = records.byExercise?.[exercise.id] ?? EMPTY_BESTS
const live = liveRecordSet(best, [entry], 'cardio', false, metric)
const record = live
  ? `NEW RECORD · ${recordHeadline({ type: live.types[0], value: /* value of that type */, reps: null }, 'cardio', metric).toUpperCase()}`
  : null
```
`recordHeadline` gives "Longest 12.10 km" / "Longest time 1:04:20", which is exactly the §5.3 wording. Use the same text, without "NEW RECORD ·", for the spoken status.

**M4 – Crew record rows have no `metric`, so the client guesses the unit from the name.** `supabase/migrations/20261222000900_cardio.sql:941-956`, `src/features/crew/crewMember.ts:89-92`, `src/features/crew/MemberBlocks.tsx:52-54, 66-72`

`recordMetric()` treats only "Swimming" and "Rowing machine" as metres. An own METRES activity always has a `null` name, so its record reads "Longest 1.50 km" instead of "1500 m". A renamed global activity would also break the guess. `days[].cardio` and the top-level `cardio` already carry `metric`, and the record rows should too. Fix it **now**: once the migration has run on the shared database, this change needs a second migration.

*Fix:*
- SQL: add `e.cardio_metric as metric` to the `one_per_session` select and `'metric', r.metric` to the record `jsonb_build_object`. The metric is not identifying: it is the same reasoning as `kind`.
- Client: parse `metric` in `parseRecord` (unknown means `null`), use it in `recordText`, and delete `METRE_ACTIVITIES` / `recordMetric`.
- Add one line to CA9 that checks `r ? 'metric'`.

### Should-fix

**S1 – Several smoke checks would write to the shared database if they failed.** `supabase/snippets/smoke_test_all_in_one.sql:525-574`

The file promises "Nothing is changed: every check runs in its own sub-transaction that is always rolled back". But in CA2 (all four blocks), CA3 (plank 3601 and running 86 401) and CA4 (blocks 2 and 3), the sub-block only rolls back if the call raises. If a refusal ever breaks, which is exactly what the test is meant to catch, the workout or exercise stays. The outer `DO` then commits it to production data. CA3 also counts **any** error as "refused".

*Fix:* use the same pattern as the other checks:
```sql
begin
  perform public.save_workout(…);
  raise exception using errcode = 'P0099';               -- saved = not refused; undo it
exception when sqlstate 'P0099' then null;
  when others then if sqlerrm like '%set_does_not_match_kind%' then n := n + 1; end if;
end;
```
For CA3, expect `%set_does_not_match_kind%` for the plank (the column now allows it, so only the trigger can refuse) and `%workout_sets_duration_sec_check%` for 86 401 s. Also add the `recent_records`-as-B half of CA13 that the spec asks for: no `'reps'` row and no `'distance'` row for Running.

**S2 – The ± buttons of the time stepper say "by 60 minutes".** `src/components/Stepper.tsx:345, 357`, `src/features/cardio/CardioInputs.tsx:64-71`

The label is built as `Decrease ${noun} by ${formatNumber(step)} ${unitName}`. With `step = 60` (seconds) and `unitName = "minutes"`, VoiceOver reads "Decrease time by 60 minutes". The spinbutton itself is right, because `valueText` gives "28 minutes 30 seconds".

*Fix:* add an optional `stepText?: string` to `Stepper` (default `${formatNumber(step)} ${unitName}`), and pass `stepText="1 minute"` from `CardioInputs`.

**S3 – Saving a quick entry merges it into the bests before the save result is known.** `src/features/cardio/CardioSheet.tsx:204-211`

`applyWorkoutToRecords` runs before `sending` resolves. If the entry could not even be queued (the error path at `:208`), the local bests already contain an entry that does not exist. The next attempt then shows no record. Move the call below the `!queued && result === 'pending'` return.

### Nice-to-have

- **N1 – A component imports from a feature.** `Stepper.tsx:4` imports `features/cardio/timeInput`. Move `timeInput.ts` to `src/lib/timeInput.ts`, next to `format.ts`. It is pure and generic: digits to h:mm:ss.
- **N2 – Tests are never type-checked.** `tsconfig.app.json:28` excludes `*.test.ts`, and no other tsconfig includes them. Add a small `tsconfig.test.json` (`include: ["src/**/*.test.ts"]`, `noEmit`) and run it in the `test` script before `node --test`. Also:
  - Note the Node version in the README / NEXT. Running `.ts` without a flag needs Node ≥ 22.18 or ≥ 23.6.
  - Add tests for `prTypesFor('cardio', …)`, `recordLabel` and `liveRecordSet` with `bests.distanceM = null` (that last one covers M3).
- **N3 – A string cast.** `FocusScreen.tsx:578` has `String(nextRecord.types[0]) === 'distance'`. `types[0]` is already a `PrType`. With M3 in place, build the spoken text with `prTypeName(type, 'cardio')` + `spokenRecord(type, values, metric)`, and drop the custom `cardioRecord()`.
- **N4 – Indentation.** `MemberBlocks.tsx:218` has `    return (` with four spaces.
- **N5 – The manage form does not show type and metric.** `CreateExerciseForm.tsx` (spec §6.4: "type and distance metric read-only"). The detail sheet's meta line above already says "Cardio · km · pace", so this is cosmetic. Add one `body-s text-text-low` line in edit mode ("Cardio · km · pace. Can't be changed.") so the missing choice does not look like a bug.
- **N6 – The smoke order depends on a UUID tiebreak.** CA8, CA9 and CA13 save two workouts in one transaction, so `created_at` (= `now()`) is equal. The baseline is decided by `workout_id` (`…951 < …952`). Add a one-line comment so nobody renumbers the ids.

### Animation table (emil-design-eng format)

| Before | After | Why |
|---|---|---|
| Hold enabled with time 0:00 (`FocusScreen.tsx:662`) | Disabled + "ADD A TIME TO LOG" | A press that will fail later must not feel like it worked |
| Quick sheet gold line from its own rule (`CardioSheet.tsx:160`) | `liveRecordSet` + `recordHeadline` | One rule for every gold moment, or the reward contradicts Me |
| C4: new field set snaps to 0 and fades in (`CardioSheet.tsx:113`) | Keep it: out = instant, in = `fast` | Never shows two field sets; exits faster than entries is right. I will change the spec wording from "1 → 0 → 1, 2 × fast" |
| C6: gold line `y 4 → 0`, `base`, `snappy`; reduced = opacity only, same hold | – (correct) | Readable before the sheet moves; the hold time is the same with reduced motion |
| C8: pace tile `count: false`, TIME / DISTANCE round every frame (`SummaryPage.tsx:64-77`) | – (correct) | A pace that counts up reads as "getting slower"; counts end on the exact value |

What is good:
- **The migration matches the code it replaces.** I diffed `save_workout`, the trigger, the summaries, `training_days`, `exercise_progress` / `exercise_records`, both record functions and both crew functions against `0400`–`0700`. Only the intended lines differ. The `'distance'` row in the `values` list has the same column types as the others. The type order `weight, e1rm, reps, added, distance, duration` is the same in SQL (`crew_member` `array_position`), `records.ts` `PR_ORDER` and `stats.ts` `TYPE_ORDER`.
- **Privacy:** the crew functions build every key explicitly. The new aggregates are summed per activity per day or week. Own activity names are `case when e.user_id is null`. CA7 extends the source scan with `indoor`.
- **Time typing** (`timeInput.ts`) does exactly what §6.2.3 says ("283" → 2:83 → 203 s, "10500" → 1:05:00, 24 h clamp with a linked field error). It handles both "," and "." in distance.
- **LOG CARDIO:**
  - It is only shown in the no-draft branch and redirects while a draft exists.
  - Its form memory lives in memory only (no localStorage).
  - SAVE is disabled at 0, it goes through the outbox, and it is prefetched after boot (`prefetchSheets`).
  - The day chips show "Only today: last week is closed." on Mondays.
- **The summary tiles** split pace and unit correctly for "/km", "/100 m", "/500 m" and "km/h" (`indexOf(' ')`). Mixed workouts keep VOLUME / SETS / EXERCISES and add CARDIO.

---

## 2. Spec conformance (§19)

| # | Status | Notes |
|---|---|---|
| 1 Migration runs, F1/F2/F4/F5, smoke tests | ❌ | **M1** (does not parse). Everything else by reading ✅; smoke safety **S1** |
| 2 CARDIO chip, 10 activities, `toKind`, own CARDIO types | ✅ | Seed matches §3; chip comes from `muscle_groups`; F3 in `kind.ts` with a unit test |
| 2a Switch per activity, default from last entry | ✅ | `indoorDefault` (pool → true); last entry via `last_sets.indoor` |
| 2b Only time required | ⚠️ | Sheet ✅; focus screen can log 0:00: **M2** |
| 3 Quick log in ≤ 5 / 2 interactions, card, goal | ✅ by reading | Device check 1–2 |
| 4 Hidden with a draft, week days only | ✅ | |
| 5 Offline | ✅ by reading | Outbox + prefetch; device check 3 |
| 6 Focus screen cardio variant, fits 375 × 667, hold does not move | ✅ by reading | The hold sits in the fixed bottom area, outside the slide; derived line hidden < 700 px; device check 15 |
| 7 Time digits, "," and "." | ✅ | |
| 8 Pace / speed formats, never stored | ✅ | `format.ts` / `pace.ts`; no pace column in SQL |
| 9 Sets without cardio everywhere | ✅ | SQL F5 + `strengthSetCount`; Wrapped F2 |
| 10 Summary tiles, C8 | ✅ | |
| 11 Auto titles | ✅ by reading | `title.ts` not traced in detail |
| 12 Records: gold for distance / time, not pace; wording by kind | ⚠️ | SQL and focus screen ✅; quick sheet **M3**; crew km / m **M4** |
| 13 Exercise detail, inverted pace, tags | ✅ by reading | `isInverted('pace')`, aria "Pace, faster is higher" |
| 14 Me F block, no cardio bar | ✅ by reading | `muscle_group_sets` excludes cardio |
| 15 Crew tile / sheet / days / records | ✅ (M4) | Tile labels "CARDIO MIN" / "CARDIO H" instead of value + unit. Accepted: same style as "KG LIFTED" |
| 16 No `indoor` / per-entry / `logged_at` / own names in crew output | ✅ | CA7, CA9; reciprocity CA6 |
| 17 Intro card once more | ✅ | `CREW_INTRO_VERSION` 2; `SHARED_ITEMS` line |
| 18 Wrapped excludes cardio | ✅ | `totalHoldSec` timed only, `totalSets` / `topMuscleGroups` strength only. `topExercises` / `favoriteExercise` may now name "Running". That is fine: the keys are unchanged and sessions are fair |
| 19 Old drafts / outbox items | ✅ | Optional fields, `?? null`; CA12 |
| 20 Animations + reduced motion | ✅ | See the table |
| 21 VoiceOver | ⚠️ | Spinbuttons, switch group, derived line ✅; ± labels: **S2** |
| 22 Bundle | ⚠️ | +4.7 kB gzip vs. ≤ 1 kB: accepted with a spec change (§3 below) |
| 23 Docs | ✅ / open | LINKS.md ✅; CLAUDE.md / PLAN units ✅; `NEXT.md` phase row after the release |
| 24 No non-goal code | ✅ | grep |
| 25 Cardio-only counts; metric formats | ✅ | |
| 26 Release window | open | Section 5 |

---

## 3. Coder's deviations – decisions

| # | Deviation | Decision |
|---|---|---|
| 1 | `/today` entry +4.7 kB gzip vs. ≤ 1 kB (§14) | **Accept. No lazy-loading.** The extra code is in the Today, Crew and Me **panels**, which live in the pager. Spec 10 keeps them in the entry on purpose, so a swipe never hits a Suspense fallback. Splitting the cardio parts of those panels out would show a blank block or a late pop-in on the first swipe, which is worse than 4.7 kB. In numbers: +4.7 kB on about 243 kB of `/today` JS is +1.9 %. P1 (no chunk > 500 kB) still holds. I will change §14 to "≤ 5 kB gzip for this phase". Write the before / after numbers into the PR. The heavy parts (sheet, focus flow, styleguide) are already lazy |
| 2 | Node test runner (`npm test`), `*.test.ts` excluded from `tsconfig.app.json` | **Accept.** No new dependency, pure modules only. Type-check the tests and note the Node version (**N2**) |
| 3 | `SetValues.distanceM` / `.indoor` optional | **Accept.** This is §9.8: drafts and outbox items from 1.1.0 / 1.2.0 do not have the keys. Always read them with `?? null`. I checked `catalog.ts`, `suggest.ts` and `meta.ts`, and they do. I will change §9.7 to `?:` |
| 4a | Own activities: METRES → `m_pace100`, `m_pace500` not selectable | **Not a deviation.** This is §3 word for word |
| 4b | Type / metric not shown read-only in the manage form | **Accept with N5** (the detail meta line already shows it) |
| 4c | Crew sheet infers m vs. km for record rows from the activity name | **Reject → M4.** It is wrong for own METRES activities and breaks when an activity is renamed. The server knows the metric |
| 5 | Best pace tile uses the best `best_sec_per_km` across sessions | **Accept.** That is what `exercise_records` returns (min over entries ≥ the minimum distance). The date comes from the matching `exercise_progress` row |
| 6a | LOG CARDIO computes the gold line itself instead of `liveRecordSet` | **Reject → M3** |
| 6b | Flip on Today depends on the saved event | **Accept.** `markWorkoutSaved` is the same one-shot event the summary uses (spec 10 F20). Device check 1 |
| 7 | `crew_member` `days[].cardio` carries `metric` | **Accept, and extend it to the record rows (M4).** The metric says nothing about the person (it is the same for everyone using that activity), just like `kind`. I will add it to §9.5 |
| 8 | No GPS, geolocation, live timer or imports | **Verified.** No match in `src`, `package.json` or `supabase`; only PLAN.md lists them as non-goals |

---

## 4. Docs to update after the fix round (advisor)

- Spec 12: §14 bundle budget (decision 1), §9.7 optional fields (decision 3), §9.5 `metric` in `crew_member` days, cardio and record rows (decision 7 / M4), §8 C4 wording (instant out, `fast` in).
- `docs/decisions.md` / `docs/NEXT.md`: no change now. Spec 12 has no §23, and §16.3 already happened. The "Cardio (1.3.0)" phase row in `NEXT.md` follows after the release.

---

## 5. Für dich (einfach erklärt)

### (a) Supabase: genaue Schritte und Reihenfolge

**Wichtig vorab:** Staging und Produktion nutzen **dieselbe** Datenbank. Darum gilt diese Reihenfolge: **zuerst die Datenbank, dann die neue App auf Staging.** Umgekehrt würde die Staging-App die Übungsliste nicht laden, weil sie nach den neuen Spalten fragt.

1. **Warten, bis der Coder M1–M4 (und S1–S3) behoben hat.** Ohne M1 bricht die Datei sofort mit einem Fehler ab. Dabei geht nichts kaputt, aber es passiert auch nichts.
2. **Migration ausführen:**
   - Supabase öffnen → **SQL Editor** → **New query**.
   - Den **ganzen** Inhalt von `supabase/migrations/20261222000900_cardio.sql` einfügen → **Run**.
   - Erwartet: „Success. No rows returned“. Fragt der Editor wegen „destructive operations“ nach, bestätige. Die Datei löscht Funktionen und legt sie gleich danach neu an; Daten werden **nicht** gelöscht.
   - Bei einem Fehler: Der Editor führt alles als **einen** Block aus, also wurde nichts geändert. Schick mir die Fehlermeldung.
3. **Kurz prüfen** (neue Query):
   ```sql
   select slug, cardio_metric, indoor_option from public.exercises where kind = 'cardio' order by slug;
   ```
   → **10 Zeilen** (cycling, elliptical, hiit, hiking, jump-rope, rowing-machine, running, stair-stepper, swimming, walking).
4. **Smoke-Test vorbereiten:**
   - Diese Query ausführen und die IDs notieren:
     ```sql
     select id, username, show_on_dashboard from public.profiles order by created_at;
     ```
   - `supabase/snippets/smoke_test_all_in_one.sql` öffnen und oben im `declare`-Block eintragen:
     - `<ADMIN_UUID>` = du (Admin, teilt mit der Crew).
     - `<B_UUID>` = ein Mitglied, das **teilt** und **diese Woche mindestens ein Workout** hat. Wichtig für CA8 und CA13: B darf **noch nie Running und noch nie Plank** geloggt haben.
     - `<C_UUID>` = ein Mitglied mit `show_on_dashboard = false` und mindestens einem Workout.
     - `<D_UUID>` = ein drittes Mitglied, das teilt.
     - `<MONDAY>` = der Montag **dieser** Woche, z. B. `'2026-12-21'`, wenn du diese Woche testest.
5. **Smoke-Test ausführen:**
   - Alles in eine neue Query einfügen → Run. Fragt der Editor nach RLS, wähle **„Run without RLS“**.
   - Erwartet: eine Tabelle, in der **jede** Zeile **PASS** zeigt (C1–C13, W1–W8, IC1–IC8, CA1–CA13). Die W-Tests klappen nur zwischen 1. Dezember und 31. Januar; das passt gerade.
   - Der Test ändert nichts: Jeder Test wird zurückgerollt.
   - Bei einem FAIL: Schick mir die Zeile mit der Spalte „detail“.
6. **Erst jetzt** `feature/cardio` → `staging` mergen. Vercel baut Staging neu.
7. **Ab Schritt 2 läuft das Übergangsfenster** (Spec Q10). Produktion (1.2.0) zeigt die Cardio-Aktivitäten im Picker, kann sie aber nicht speichern. Dabei wird nichts zerstört. Zwei Regeln für dich:
   - Auf `mova-vm.vercel.app` (Produktion) **kein Cardio loggen**, bis im Profil **1.3.0** steht.
   - Cardio, das du auf **Staging** loggst, steht in derselben Datenbank. Öffnest du danach **Produktion** mit demselben Konto, kann sie Cardio-Workouts falsch beschriften (z. B. „0 sets“ oder „Longest hold“ statt „Longest time“). Das ist nur Anzeige und verschwindet mit 1.3.0. Am einfachsten: Während des Tests nur Staging öffnen.
8. iPhone-Test (Liste unten) → mir das Ergebnis schicken → Release **1.3.0** auf `main`, möglichst bald, damit das Fenster kurz bleibt.
9. Danach die Test-Workouts in der App löschen (Workout öffnen → Löschen) und das Testkonto entfernen.

### (b) iPhone-Test auf Staging (Safari, `mova-vm-staging.vercel.app`)

Vorher: In der App einmal kurz online sein, damit alles geladen ist.

**Schnell loggen (LOG CARDIO)**
1. [ ] Today → **LOG CARDIO** (unter START WORKOUT) → Running, **TREADMILL**. Distanz antippen, „5,2“ tippen; Zeit antippen, „2830“ tippen → die Zeit zeigt **28:30**, darunter **„5:29 /KM“** → SAVE. „SAVED“ erscheint, das Blatt schließt sich, die neue Karte gleitet oben in THIS WEEK ein und der Ring zählt sie mit. Auf der Karte steht „5.20 km · 28 min“.
2. [ ] Noch einmal LOG CARDIO → direkt SAVE (die Werte von eben sind schon da) → eine zweite Karte.
3. [ ] Flugmodus an → LOG CARDIO → SAVE → die Karte zeigt **NOT UPLOADED** → Flugmodus aus → sie lädt hoch.
4. [ ] Swimming: POOL ist vorausgewählt, „1500“ m, „3210“ → „2:09 /100 M“. Rowing machine: „2000“ m, „800“ → „2:00 /500 M“. Cycling: INDOOR, Distanz mit „−“ auf „–“ stellen → keine Tempo-Zeile, Speichern geht trotzdem.
5. [ ] Am Montag (oder gedanklich): unter DAY steht nur TODAY mit „Only today: last week is closed.“ An anderen Tagen gibt es nur Tage dieser Woche.
6. [ ] Blatt **ohne** Speichern wegwischen und wieder öffnen → deine Werte sind noch da.

**Im Workout**
7. [ ] START WORKOUT → Filter **CARDIO** → Cycling + Bench press → START. Die Halte-Taste steht bei Cycling und bei Bench press an **genau derselben Stelle**. INDOOR wählen und loggen. Beim nächsten Workout ist INDOOR schon gewählt.
8. [ ] **Neu (M2):** Bei Cycling die Zeit mit „−“ auf 0:00 stellen → die Halte-Taste ist **gesperrt** und zeigt einen Hinweis. Wieder eine Zeit einstellen → loggen geht.
9. [ ] Einen Cardio-Eintrag antippen → ändern (auch INDOOR/OUTDOOR) → SAVE CHANGES. Einen anderen löschen.
10. [ ] Zusammenfassung: VOLUME / SETS / EXERCISES wie immer **plus** eine Kachel **CARDIO … MIN**. SETS zählt nur die Bankdrück-Sätze.
11. [ ] Nur Cardio im Workout: Die Zusammenfassung zeigt TIME, DISTANCE und PACE. Die Zahlen zählen hoch und enden **genau** (z. B. 28:30). PACE zählt **nicht** hoch.

**Rekorde**
12. [ ] Einen längeren Lauf als je zuvor über LOG CARDIO loggen → goldene Zeile **„NEW RECORD · LONGEST … KM“**, gut lesbar, danach schließt sich das Blatt. Im Workout: goldener Chip + NEW RECORDS in der Zusammenfassung.
13. [ ] **Neu (M3):** Ein Lauf **ohne** Distanz, danach einer **mit** Distanz → auch im LOG-CARDIO-Blatt erscheint die goldene Zeile, genau wie Me es später als Rekord zeigt.
14. [ ] Bei Running heißt der Zeit-Rekord „Longest time“, bei Plank weiterhin „Longest hold“ (Me, Zusammenfassung, Crew).
15. [ ] Tippfehler „52“ km bei 28 min → der Hinweis „That's very fast. Check distance and time.“ erscheint; loggen geht trotzdem.

**Me**
16. [ ] Me: Block **CARDIO · LAST 4 WEEKS**. MUSCLE GROUPS hat **keinen** Cardio-Balken.
17. [ ] Me → EXERCISES → Running: RECORDS (LONGEST, LONGEST TIME, BEST PACE, SESSIONS), Chart DISTANCE / TIME / PACE. Bei PACE ist **schneller oben**. In der Liste stehen TREADMILL-Markierungen.
18. [ ] Eine eigene Aktivität anlegen: Typ CARDIO, „METRES“ → loggen → die Distanz steht in **m**, nicht in km.

**Tastatur**
19. [ ] Deutsche Tastatur: Bei der Distanz gehen „,“ und „.“. Bei der Zeit erscheinen nur Ziffern, und sie füllen von rechts („2“ → 0:02, „28“ → 0:28, „2830“ → 28:30). Mehr als 24 h → „Up to 24 hours.“

**Crew** (mit einem zweiten, vorübergehenden Konto)
20. [ ] Crew → CREW THIS WEEK zeigt eine vierte Kachel **CARDIO**. Auf 375 px Breite passen alle vier Kacheln, ohne dass etwas abgeschnitten wird.
21. [ ] Mitglied antippen: Kachel CARDIO, Block **CARDIO** („Running · 2× · 12.4 km · 1:08 h“), unter DAYS „Running 5.2 km“, unter RECENT RECORDS „Longest …“.
22. [ ] **Neu (M4):** Das zweite Konto loggt eine **eigene** METRES-Aktivität mit Rekord → bei dir steht „Own activity · Longest 1500 m“ (Meter, nicht km).
23. [ ] Beim zweiten Konto das Teilen ausschalten → Cardio ist in **beide** Richtungen nicht mehr sichtbar.
24. [ ] Die Karte „What your crew sees“ erscheint **noch einmal**, mit der Zeile „Cardio: activity, distance and time“. Wegklicken funktioniert.

**Barrierefreiheit und Bewegung**
25. [ ] Bewegung reduzieren an: Aktivitätswechsel im Blatt, goldene Zeile und Zusammenfassung nur noch mit Einblenden, nichts bewegt sich. Alles ist lesbar.
26. [ ] VoiceOver: Distanz („5.2 kilometres“), Zeit („28 minutes 30 seconds“), Schalter („Where“, Outdoor / Treadmill), Tempo-Zeile („Pace 5 minutes 29 seconds per kilometre“). **Neu (S2):** Die Plus/Minus-Tasten der Zeit sagen „by 1 minute“. Nach dem Loggen sagt VoiceOver „Entry logged …“.

**Layout und Rest**
27. [ ] iPhone SE-Größe (375 × 667) mit sichtbarer Safari-Leiste und Querformat: Der Fokus-Bildschirm muss nicht scrollen. Auch wenn der Tippfehler-Hinweis zu sehen ist, wird nichts abgeschnitten.
28. [ ] `/wrapped`: Haltezeit und Sätze haben sich durch die Test-Läufe **nicht** verändert. `/wrapped/preview` sieht aus wie vorher.
29. [ ] Danach alle Test-Workouts löschen und das Testkonto entfernen.
