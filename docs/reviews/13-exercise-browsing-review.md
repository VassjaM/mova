# Review – Spec 13 Exercise browsing (`feature/exercise-browsing`)

> Reviewer: advisor · Date: 2026-12-22 · Against: `docs/specs/13-exercise-browsing.md` (Approved v2), CLAUDE.md, `.claude/skills/emil-design-eng`
> Scope: commits `3e95573`, `023a3a3`, `2d3df20`, `2af8841`, `23164a9`, `1e38078`, `550f88f`, `e4bb3d6`. I read the files directly, in this order:
> 1. SQL: `supabase/migrations/20261222001000_exercise_favourites.sql`, line by line against spec §9.2, the `exercises` grants and policies in `0400` and `0900`, and the owner-only pattern of `0500`. Then `supabase/snippets/smoke_test_all_in_one.sql` (FV1–FV7, the `declare` block and the result writer).
> 2. Pure modules: `features/exercises/{browse,favouritesLogic,favourites,pickerMemory}.ts`, `features/cardio/activities.ts`, `browse.test.ts` (test names only).
> 3. Components: `features/exercises/browse/{GroupGrid,GroupHeader,StarButton,useBrowseView}`, `ExercisePicker.tsx`, `features/progress/{ExercisesSheet,ExerciseList,ExerciseDetailSheet,exerciseMeta}`, `features/cardio/CardioSheet.tsx`, `features/me/MePanel.tsx`, `features/profile/ProfileSheet.tsx`, `components/SheetBack.tsx`, `app/{sheets.ts,AppShell.tsx (openSheet)}`, `workouts/{StartSheet,WorkoutPage (picker part),OutboxSync,localData,outbox (send rules)}`, `routines/RoutineEditorSheet.tsx` (picker part), `useCatalog.ts`, `useRecords.ts`, `dev-ui/{BrowseSection,DevToolbar (slow-mo)}`, `styles/{index.css,tokens.css}` (sheet widths, reduced motion), `LINKS.md`, `package.json`.
>
> **Not run:** no Postgres, no build, no browser. I took the coder's word for tsc, build, `npm test` (19) and the bundle number. Not traced in detail: `StartFrom.tsx`, `CreateExerciseForm.tsx` apart from the new props, `InvitesSheet.tsx` apart from `SheetBack`.

> **Update 2026-12-22 (fix round):** the coder fixed **S1–S6** and **N1–N7, N11** in commits `29c9bd9`, `ad4a213`, `070f975` and `4042756`. I took the coder's report as given and did not re-read the fixes line by line; device checks 10, 11, 16, 19 and 25 confirm them on the iPhone. N8 (verify against 1.3.0), N9 and N10 are still open and accepted for now. **Bundle correction:** the real growth of the entry is ≈ +4.2 kB, not +2.92 kB (a `useBrowseView` chunk loaded with the entry was missed). Decision in **§6**. The spec amendments from §4 are done.

**Verdict: the migration and the smoke tests are ready. Run them now; they are purely additive and safe for production 1.3.0. The client has no must-fix item, but fix S1–S6 in one round before the branch goes to `staging`.**

The six should-fix items, in short:
- **S1:** LOG CARDIO can change the preselected activity under your thumb, to one that has no chip.
- **S2:** a favourites read that started earlier can overwrite a newer star, and a star can flicker off right after it is sent.
- **S3:** favourites are never re-read after a session ends or another member logs in without a reload.
- **S4:** the lonely FULL BODY box stops spanning the row in the tablet / desktop side sheet, which still has only 2 columns.
- **S5:** the absolutely positioned pick badge can cover a long label on a 375 px phone.
- **S6:** there is no way to check V1 / V10 at 0.25× (quality gate §8).

Summary:
- **The SQL is sound.** It is the spec §9.2 text verbatim, and I checked it against Postgres and Supabase behaviour:
  - Every body uses `$$`, and there is exactly one function.
  - `security invoker` with `set search_path = ''`. Every name is schema-qualified: `public.exercise_favourites`, `auth.uid()`.
  - The column default `auth.uid()` is stored as a parsed expression, so `search_path = ''` does not affect it. A column default needs no column privilege, so `grant insert (exercise_id)` is enough for the RPC's insert.
  - `on conflict (user_id, exercise_id) do nothing` infers the primary key. `do nothing` needs no extra privilege (`select` is granted anyway).
  - The RLS insert check runs before the row is inserted, so before the foreign key trigger. An unknown or foreign id therefore fails with `42501` and never says whether the id exists.
  - In the insert policy, the unqualified `exercise_id` inside `exists (… from public.exercises e …)` resolves to the new row, because `exercises` has no such column. That is correct.
  - Supabase's default grants on new tables and functions are removed for `anon` and `authenticated` by the two `revoke`s. Only the intended grants are given again. `service_role` keeps its default, which is expected.
  - Both FKs are `on delete cascade`, to `profiles` and to `exercises`. **Re-running the file is safe:** it uses `if not exists`, `drop policy if exists`, `create or replace`, and grants and revokes are idempotent.
  - **Purely additive:** no existing table, column, function, trigger, policy or grant is touched, so 1.3.0 is unaffected and there is no transition window.
  - One thing to expect: Supabase's Performance Advisor will list "unindexed foreign key `exercise_id`". This is intended (§9.1, deletes only in migrations). Ignore it.
- **The smoke tests FV1–FV7 would run and pass, and they roll back:**
  - Every write sits in a sub-block that always ends in `P0099` or in an expected error. The nested refusal blocks in FV3 sit inside an outer block that raises `P0099`, so even an unexpected success is undone.
  - `set local role` is reverted with each sub-transaction.
  - There are no name clashes. The variables are `a b c d noprof mon ub uc ex res t ok detail n n2 x y j j2 j3 d_trained td ex_run ex_ell ex_hike ex_plank ex2 s k`. The columns and aliases used are `user_id exercise_id created_at`, `p ns proname prosecdef prosrc pronamespace`, `oid relrowsecurity`, `table_schema table_name grantee`.
  - FV3's `insert into public.exercises (name, kind)` uses only granted columns and passes `exercises_cardio_group` (weighted, `muscle_group` null).
  - Only placeholders are used. The header line is updated.
- **Picker:**
  - Boxes, MOST USED (without favourites, 91 days, RECENT fallback) and done-first ordering match §6.1.
  - Pick memory works per caller key: `start`, `add:<draftId>`, none for the routine editor. It is written on unmount without submit, removed on START / ADD and cleared by `clearWorkoutCaches` (logout and session end). Start and add cannot leak into each other.
  - Search stashes and restores the scroll position.
  - CREATE pre-selects the group (CARDIO → type cardio).
- **Favourites:**
  - The queue is per user (`opsOf` only returns ops of the signed-in user). The last tap wins. An op is settled only if it did not change meanwhile.
  - One flush runs at a time and refusals are dropped. Logout clears the queue. The table may be missing (`PGRST202/205`, `42P01`).
  - The send rules are the same as the outbox's.
  - Problems: S2, S3.
- **Exercises sheet and `?view=`, Settings, Me:** all as specified.
  - The `profile` route is unchanged. The gear, the SETTINGS button and the three Crew "SHARING SETTINGS" buttons all open it.
  - "‹ SETTINGS" comes from `SheetBack.LABELS`.
  - The Body weight row is gone from Settings. Profile and Invites cards are gone from Me.
- **LOG CARDIO:**
  - The quick chips wrap and are computed once per open. A pick from the view takes the 4th slot.
  - ALL ACTIVITIES has an `aria-label` with the count.
  - Focus returns to the picked chip. The form stays mounted, so typed values survive.
  - Problem: S1.
- **CLAUDE.md rules are kept:**
  - Colours and motion come only from tokens and `motion.ts`; `sequence.browse` is added as specified.
  - V1 / V10: GSAP, opacity + x, `base`, `snappy`; reduced motion is opacity only at `fast`.
  - V2: CSS opacity + scale. The global reduced-motion rule in `index.css` drops the transform transition.
  - V9: GSAP, from 0.85, only on the "on" tap; with reduced motion it swaps instantly.
  - No gold anywhere. No new gestures. Every target is ≥ 48 px: size `s` has a 48 px `::after` hit area, and the gear and the star are 48 px.
  - Units are kg only. Everything is in English. `LINKS.md` is updated.
- **Bundle:** the /today entry grows by +2.92 kB, within the ≤ 3 kB budget. One small module could stay lazy (N1).

---

## 1. Findings by severity

### Must-fix

None.

### Should-fix

**S1 – ✅ fixed (`29c9bd9`–`4042756`) – LOG CARDIO: the preselected activity can change after the sheet opened, to one without a chip.** `src/features/cardio/CardioSheet.tsx:65-79`

`exercise = cardio.find(exerciseId) ?? fallback`, and `exerciseId` stays `null` until a chip is tapped. `fallback` comes from `catalog.lastSets`, which `useCatalog` refreshes in the background a moment after the sheet opens. Here is what happens if you logged cardio on another device (or on production) since this phone last cached `last_sets`:
1. The sheet opens with Running preselected. The quick set is frozen with Running in it.
2. The refresh arrives and the fallback becomes Cycling.
3. The selection jumps to Cycling, which may not be among the 4 frozen chips. That breaks acceptance 19: "the preselected activity is always among them".
4. Anything already typed (`touched`) is carried over to Cycling, so SAVE would log Cycling with the values meant for Running.

The jump itself already existed in 1.3.0. A selection without a chip is new.

*Fix:* pin the preselection when the quick set is computed, and keep the selection visible as a safety net.
```ts
if (quickIds === null && cardio.length > 0) {
  // Pin the preselection: a background refresh must not swap the activity under the thumb (spec 13 §6.6.2)
  if (exerciseId === null && exercise) setExerciseId(exercise.id)
  setQuickIds(quickActivities(cardio, favourites, records.byExercise, catalog.lastSets, exercise?.id ?? null, today).map((e) => e.id))
}
```
Also, when `quick` is built, if `exercise` is not in it, put it in the last slot (the same rule as `pickActivity`). Add one unit test to `browse.test.ts` that keeps a selected id in the list.

**S2 – ✅ fixed – Favourites: an older read can overwrite a newer star, and a star flickers off right after it is sent.** `src/features/exercises/favourites.ts:67-73, 104-112, 117-141`

There are three related problems:
- **(a) Stale read.** `refreshFavouritesOnce` starts a read when the sheet opens. If the member stars something before that read returns, the flush sends the op, settles it and adds the id to the cache. Then the **older** read arrives and replaces the cache without the id. The op is already gone, so the star turns off until the next read. Usually that is the flush's own re-read, but if the responses arrive out of order it lasts until the next session.
- **(b) No cache yet.** `applyToCache` returns early when there is no cache yet: first use, a failed first read, a star while offline that is sent later. The op is settled anyway, so the star is off for one round trip until the re-read returns.
- **(c) Late tap.** A tap during the flush's final `await refreshFavourites` gets the running promise back and is not sent until the next `online` / `visibilitychange`. The wish is kept and nothing is lost, but it is not sent "right away" (§6.5.4 step 3).

*Fix:*
```ts
let readGeneration = 0
export async function refreshFavourites(userId: string): Promise<boolean> {
  if (!supabase) return false
  const mine = ++readGeneration
  const { data, error } = await supabase.from('exercise_favourites').select('exercise_id')
  // A read that started before a wish was settled is stale: drop it
  if (error || mine !== readGeneration) return false
  favouritesStore.set(userId, { at: Date.now(), ids: data.map((r) => r.exercise_id) })
  return true
}
// applyToCache: start from an empty cache instead of returning
const cache = favouritesStore.get(userId) ?? { at: 0, ids: [] }
// flushFavourites, after outcome === 'sent':
readGeneration++ // reads already on their way predate this wish
// flushFavourites: one more pass when a tap came in while the flush ran
let again = false
export function flushFavourites(userId: string): Promise<void> {
  if (flushing) { again = true; return flushing }
  …finally { flushing = null; if (again) { again = false; void flushFavourites(userId) } }
}
```

**S3 – ✅ fixed – Favourites are never re-read in the same app session after the session ended or another member logged in.** `src/features/exercises/favourites.ts:75-82`, `src/features/workouts/localData.ts:18-30`

`clearWorkoutCaches` empties `favouritesStore`, but `refreshedThisSession` stays `true`. Logout does not reload the page (`AuthProvider.tsx:152-158`). So:
- After a session ends by itself and the member logs in again, FAVOURITES is gone from the picker, the Exercises sheet and LOG CARDIO until the app is reloaded. That looks like data loss.
- The same happens for a second member after a logout.

`bodyWeight.ts` already does this right (`refreshedThisSession = false` in its clear function, line 115).

*Fix:* export `resetFavouritesSession()` (sets the flag to `false` and `readGeneration++`) and call it in `clearWorkoutCaches`. `useRecords.ts:41` has the same old gap (from 1.1.0): reset its flag in the same place. Then MOST USED and the live PR chip also work right after a re-login.

**S4 – ✅ fixed – In the side sheet, the lonely last box leaves a hole.** `src/features/exercises/browse/GroupGrid.tsx:23`, `browse.ts:72-74`

`col-span-full medium:col-auto` assumes 3 columns from `medium`. But the side sheet is `--sheet-side-w: var(--column-max)` = 480 px. The body is 440 px wide and `--stack-gap` is 16 px from `medium`. Three columns need 3 × 144 + 2 × 16 = 464 px. So the side sheet always has **2** columns, and FULL BODY sits alone with an empty cell on tablets and desktops. The bottom sheet is capped at 480 px too.

*Fix:* drop `medium:col-auto` (`tile.spanFull ? 'col-span-full' : ''`). I will change spec §6.1.4 to "2 columns in every sheet (sheets are ≤ 480 px)".

**S5 – ✅ fixed – The absolutely positioned pick badge can cover a long label on 375 px.** `src/features/exercises/browse/GroupGrid.tsx:37-50`

The numbers on 375 px:
- Sheet body 335 px → box 161.5 px → content 129.5 px after the 16 px padding.
- "SHOULDERS" in Bebas 24 is ≈ 94 px wide.
- The badge (`right-full mr-2`, 24 px) starts at ≈ 90 px.

So with a pick in SHOULDERS, the badge touches or overlaps the "S". On 390 px there is ≈ 4 px to spare. The badge is absolutely positioned so that the label does not shift, and that part is good. But no space is reserved for it. The badge cannot simply go back into the row either: with `overflow-wrap: anywhere`, "SHOULDERS" would then break mid-word, and §6.1.4 says the label must not wrap.

*Fix:* make the right side a 24 px wide column. The badge slot is always there (`opacity-0` at 0), with the count under it, and the gap is `gap-2`:
```tsx
<span className="flex w-6 shrink-0 flex-col items-center gap-0.5">
  {mode === 'picker' ? <span aria-hidden="true" className={`… size-6 … ${tile.picked > 0 ? 'scale-100 opacity-100' : 'scale-90 opacity-0'}`}>…</span> : null}
  <span className="type-label …">{tile.count}</span>
</span>
```
24 + 16 + 24 fits the 64 px minimum height. Nothing shifts, and the label gets ≈ 97 px. Check SHOULDERS with a pick at 375 px (iPhone item 19).

**S6 – ✅ fixed – V1 / V10 cannot be checked at 0.25×.** `src/features/dev-ui/BrowseSection.tsx`, `DevToolbar.tsx:59-…` (overrides are reset when you leave `/dev/ui`)

The toolbar's slow-mo is GSAP-wide, which is fine for V9. But `/dev/ui` has no view change, and the slow-mo is switched off as soon as you navigate to the picker. So nobody can check the V1 quality gate (§8: no two views at once, no scroll jump, direction, retarget without a flash).

*Fix:* add a small demo to BrowseSection. It needs a fixed-height scroll box with three tiles, `useBrowseView`, a short list per tile and ‹ GROUPS. The hook already handles a missing `.sheet-body` (`sc` is `null`), but give the demo box the class `sheet-body` so the scroll reset can be seen.

### Nice-to-have

- **N1 – Bundle: `activities.ts` ships in the /today entry.** `ExercisePicker.tsx:6, 157-160` imports `catalogOrder` for the CARDIO preview. Rollup then places the whole shared module, including `groupActivities` / `quickActivities`, in the entry chunk, against §14 ("live in the lazy CardioSheet chunk"). It is small (≈ 0.3 kB gzip). Move `CATALOG_SLUGS` + `catalogOrder` to `src/features/cardio/catalogOrder.ts` and import that from both places. I found nothing else in the entry that could be lazy:
  - Picker parts, favourites store / sync and `exerciseMeta` are needed by the eager start sheet, `OutboxSync` and Me.
  - `StarButton` is only imported by lazy sheets and `/dev/ui`.
  - `ExercisesSheet` is lazy and prefetched by `prefetchSheets`.
- **N2 – ★ shows inside the FAVOURITES section.** `ExercisePicker.tsx:211-219`. It is redundant there. §6.5.5 asks for it in group / all views and in search. Pass `inFavourites` to `row()` and hide the star in that section.
- **N3 – The summary line is not re-fitted on rotation or resize.** `ExercisePicker.tsx:184-189` only depends on `pickedKey`. Add a `ResizeObserver` on the `<p>` (or a `resize` listener) that runs the same fit.
- **N4 – `add:<draftId>` memories stay in the map after the workout ends.** `pickerMemory.ts`, `WorkoutPage.tsx:151`. They are tiny and never read again. Delete all `add:` keys when a draft is cleared or created (`forgetPickerMemoryPrefix('add:')`).
- **N5 – 429 / 408 count as "refused".** `favourites.ts:98` (and the same rule in `outbox.ts:240`). A rate limit would drop a wish, or reject a workout, for good. Treat `status === 408 || status === 429` as wait in both places.
- **N6 – FV7 checks only table-level grants that are visible to the caller.** `smoke_test_all_in_one.sql:889-893`. Make it stronger without depending on visibility: `not has_table_privilege('anon', 'public.exercise_favourites', 'SELECT,INSERT,UPDATE,DELETE')`, `not has_any_column_privilege('anon', 'public.exercise_favourites', 'SELECT,INSERT,UPDATE')` and `not has_function_privilege('anon', 'public.set_exercise_favourite(uuid, boolean)', 'EXECUTE')`. FV1 already proves the behaviour, so this is extra safety only.
- **N7 – The Exercises sheet's search results are a flat A–Z list without group names.** `ExercisesSheet.tsx:61-66, 156`. §6.2.2 says "as the picker". Group them by muscle group like the picker, or add the group to the meta ("Chest · 14 sessions · …").
- **N8 – Me can show placeholders for good.** `ExerciseList.tsx:30` waits for `byExercise` while the catalog is `ready`. Offline, with a catalog cache but no records cache, the five placeholders never resolve. Check this against 1.3.0. If it is new, treat "catalog ready + offline + no records" like `catalog.status === 'offline'` (the text + TRY AGAIN).
- **N9 – The routine editor stacks two back buttons.** `RoutineEditorSheet.tsx:87-89`: "‹ BACK TO ROUTINE" sits above the picker's "‹ GROUPS" in a group view. Hide "‹ BACK TO ROUTINE" while the picker is not on its home view (expose `onViewChange` or `isHome`), or accept it and check it on the device (item 6).
- **N10 – A star by a new user overwrites another user's queue.** `favourites.ts:144-147`. Say member A's session ended with wishes still queued, and member B logs in and stars something. A's wishes are then dropped. The spec says "the queue stays for the same user". Store the queue as `Record<userId, ops>` like the outbox stores items per user, or accept this as rare.
- **N11 – `existingIds = []` creates a new array on every render.** `ExercisePicker.tsx:88`. The `tiles` memo is recomputed on every render. Use a module constant `NO_IDS`.

### Animation table (emil-design-eng format)

| Before | After | Why |
|---|---|---|
| V1 / V10: `fromTo` opacity 0 → 1 + x ±12 → 0, `base`, `snappy`, scroll reset in a layout effect before the GSAP layout effect (`useBrowseView.ts:52-81`) | – (correct) | The old view is gone at once, the reset happens before the first painted frame, `overwrite: 'auto'` retargets, and reduced motion is opacity only at `fast` |
| V2 badge: CSS opacity + scale 0.9 → 1, `fast`, out of the flow (`GroupGrid.tsx:40-47`) | Keep the motion; reserve the badge slot in a 24 px right column (**S5**) | Never from 0, and nothing shifts; but an out-of-flow badge must not cover a label |
| V9 star: GSAP opacity + scale 0.85 → 1 only on the "on" tap; "off" swaps instantly (`StarButton.tsx:19-31`) | – (correct) | The exit is faster than the entry, it never scales from 0, it is chalk not gold, and it is skipped on mount |
| C4 input crossfade runs **at the same time** as V10 when you pick from the activities view (`CardioSheet.tsx:116-127`) | Accept; I will change the spec wording from "after it" to "inside it" | Both are opacity only, on nested elements, so the result is one fade-in. A delay would only make it slower |
| Lonely box `col-span-full medium:col-auto` (`GroupGrid.tsx:23`) | `col-span-full` always (**S4**) | Sheets are ≤ 480 px wide, so the grid is always 2 columns |
| No V1 demo; slow-mo resets when you leave `/dev/ui` | A small V1 demo in BrowseSection (**S6**) | The 0.25× quality gate cannot be checked otherwise |

What is good:
- **One browsing module** (`browse.ts` + `GroupGrid` / `GroupHeader` / `useBrowseView`) is used by the picker, the Exercises sheet and LOG CARDIO. It is pure where it can be, and unit-tested.
- **Focus handling** is careful: the heading on the way in, the opener on the way back, `preventScroll`, the picked chip after the activities view. A click event passed to `back` is ignored on purpose.
- **The queue logic** (`favouritesLogic.ts`) is three tiny pure functions with a test. The `tried` map in the flush cannot loop forever.
- **The pick summary** measures real text width (`canvas.measureText` in the element's font) instead of truncating with CSS, as §6.1.6 asks.
- **Settings** keeps the route, uses `aria-labelledby` sections and keeps the draft warning on LOG OUT.

---

## 2. Spec conformance (acceptance criteria §17)

| # | Status | Notes |
|---|---|---|
| 1 No sideways chip row | ✅ | The chip row is removed; only START FROM scrolls (unchanged) |
| 2 All boxes within ≤ 1 scroll | ✅ by reading | iPhone item 1 |
| 3 Every exercise ≤ 2 taps | ✅ | Box → row; OTHER and CARDIO included |
| 4 Box order, OTHER, CARDIO last, lonely box spans | ⚠️ | Compact ✅; side sheet **S4** |
| 5 Count + badge, aria-label | ⚠️ | ✅; overlap risk at 375 px **S5**. Count colour is `--text-mid` (spec: `--text-low`, `--text-low` at 0). Accepted, see §3 |
| 6 Done first, NOT DONE YET A–Z | ✅ | `groupRows` (picker: sessions; me: newest) |
| 7 MOST USED / RECENT fallback | ✅ | Favourites excluded, 91 days including today |
| 8 ‹ GROUPS top + footer, scroll and focus restored | ✅ | |
| 9 Search across groups, clear returns | ✅ | `stashScroll` |
| 10 Footer summary with "+n" | ✅ | Rotation **N3** |
| 11 Picks survive an accidental close; cleared by START / logout / reload | ✅ | Keys by caller; see §3 |
| 12 Add mode and routine editor | ✅ by reading | Double back **N9** |
| 13 CREATE pre-selects the group / CARDIO | ✅ | |
| 14 Migration additive, FV1–FV7 | ✅ by reading | Run it (section 5) |
| 15 Star / FAVOURITE buttons, none on picker rows | ✅ | |
| 16 FAVOURITES ≤ 5 + ALL FAVOURITES; ★; chalk | ✅ | ★ inside the section **N2** |
| 17 Offline star, reload, refusal, logout | ⚠️ | Logic ✅; flicker and stale read **S2**; re-read after a re-login **S3** |
| 18 No favourites in crew / Wrapped / stats | ✅ | FV6 scans `public` and `private` |
| 19 LOG CARDIO quick chips, preselected always among them, order fixed | ⚠️ | Order fixed ✅; preselection can move **S1** |
| 20 Activities view grouped, fixed order | ✅ | D5 map; MORE and YOURS |
| 21 Fast path unchanged | ✅ by reading | iPhone item 10 |
| 22 Me: 5 + ALL EXERCISES | ✅ | |
| 23 Exercises sheet: FAVOURITES, boxes "n TRAINED", hint, ARCHIVED | ✅ | Flat search **N7** |
| 24 Detail ‹ EXERCISES returns to the view | ✅ | Via `?view=` (§3) |
| 25 Me order, no Profile / Invites cards | ✅ | |
| 26 Gear + SETTINGS → `/me/profile` "Settings", sections, ‹ SETTINGS | ✅ | NAME uses the field label (§3) |
| 27 V1 / V2 / V9 / V10 + reduced motion; nothing on Me animates | ✅ | 0.25× check **S6** |
| 28 ≥ 48 px, labels, no gold | ✅ | |
| 29 Entry ≤ +3 kB; Exercises lazy; LOG CARDIO in its chunk | ⚠️ | +2.92 kB ✅; `activities.ts` in the entry **N1** |

---

## 3. Coder's deviations – decisions

| # | Deviation | Decision |
|---|---|---|
| 1 | Favourites split into `favouritesLogic.ts` (pure) + `favourites.ts` (store, network) | **Accept.** Node can test the logic without importing Supabase or localStorage. I will update §11.1 |
| 2 | `?view=group:chest` in the query instead of `state.restore` | **Accept.** The swap uses `replace`, so there is no extra history entry and the one-level rule (spec 02 §6.1) holds. It survives a reload and works as a deep link. `matchSheet` ignores the query, and the value is encoded and validated by `viewFromKey`. I will update §6.2.2 |
| 3 | Absolutely positioned pick badge | **Accept the idea (the label never shifts), with S5** so that it cannot cover a long label |
| 4 | Settings NAME without its own `<h3>` | **Accept.** The section is one field directly under the identity block. A "NAME" heading over a field labelled "Name" would print the word twice. VoiceOver reads the field label; the rotor lists CREW / WORKOUT / ACCOUNT / ADMIN. I will update §6.4 |
| 5 | Picker memory key passed by the caller (`start`, `add:<draftId>`, none for the routine editor) | **Accept.** Start and add cannot leak into each other, and an old draft's add picks can never come back. Clean up the stale `add:` keys (**N4**). §13 "memory for `start` is cleared when a draft exists" is not needed: `createDraft` is only called from the start sheet's START, which already forgets the memory |
| 6 | No 0.25× control in `/dev/ui` Browse | **Accept** (the toolbar slow-mo covers GSAP: V1, V9, V10; V2 is CSS, so use the Safari / Chrome animations panel). But add the V1 demo (**S6**), because otherwise no view change can be slowed down |
| 7 | ALL ACTIVITIES always shown | **Accept.** There are always ≥ 10 global activities, so the button is never pointless, and a fixed position is learnable |
| 8 | LOG CARDIO form hidden but mounted while the activities view is open | **Accept.** Tailwind v4's preflight forces `[hidden]` to `display: none !important`, so the `flex` class does not override it. Inputs keep their typing state, and hidden inputs cannot be focused. iPhone item 10c |
| 9 | Crew intro card copy "in Settings" | **Accept.** It is copy only; the card does not need to be shown again (`CREW_INTRO_VERSION` unchanged) |
| 10 | Box count `--text-mid` (spec: `--text-low`), `--text-low` only at 0 | **Accept.** It is easier to read on `--surface-2`, and the add-mode "0" stays clearly dimmer. I will update §6.1.4 |

---

## 4. Docs to update after the fix round (advisor) – ✅ done 2026-12-22 (spec 13 §6.1.4, §6.1.8, §6.2.2, §6.4, §6.5.4, §8 V10, §11.1, §11.2, §14, AC 29; `docs/decisions.md`)

- Spec 13: §6.1.4 (2 columns in every sheet, S4; count colour), §6.2.2 (`?view=` query), §6.1.8 / §11.2 (memory key by the caller), §6.4 (NAME uses the field label), §8 V10 (C4 runs inside V10), §11.1 (`favouritesLogic.ts`), §6.5.4 (read generation, S2).
- `docs/NEXT.md`: spec 13 "building → review done, fix round S1–S6". The phase row follows after the 1.4.0 release.

---

## 6. Bundle decision (after the fix round)

**Accept ≈ +4.2 kB, with one required trim.** The entry chunk `index-*.js` is 47.53 kB gzip vs 43.33 kB in 1.3.0 (≈ +10 %).

- **Trim (required, small):**
  - **Change:** the picker loads `CreateExerciseForm` lazily: `React.lazy` + `Suspense`, a placeholder of the form's height, and a background prefetch after boot next to `prefetchSheets`.
  - **Why it is safe:** the form only opens after a search without an exact match. Creating needs a connection anyway (`CreateExerciseForm.tsx:55`). The detail sheet already pulls it into its own lazy chunk.
  - **Effect:** the first START WORKOUT tap and offline picking are not affected. It also removes 1.3.0 code from the entry, so it offsets part of the growth.
  - **Measure:** write the before / after numbers into the PR.
- **Not lazy, on purpose:**
  - The boxes, `useBrowseView`, the group / favourites / all views, the favourites store and sync, the picker memory and the footer summary are exactly what the first tap on START WORKOUT renders. They must also work offline.
  - Splitting them would put a Suspense fallback or a network wait on the app's primary action. Spec 10 keeps the start sheet eager for this reason, and spec 12 accepted its overrun for the same reason.
- **Budget:** spec 13 §14 / AC 29 is now **≤ +4.5 kB gzip**, recorded in `docs/decisions.md`. P1 (no chunk > 500 kB) still holds.

---

## 5. Für dich (einfach erklärt)

### (a) Supabase: genaue Schritte und Reihenfolge

**Wichtig vorab:** Staging und Produktion nutzen **dieselbe** Datenbank. Diese Migration fügt nur eine neue Tabelle und eine neue Funktion hinzu. Sie ändert nichts Bestehendes. Darum kannst du sie **jetzt** ausführen, schon vor der Korrektur-Runde. Produktion (1.3.0) merkt davon nichts, und es gibt **kein** Übergangsfenster.

1. **Migration ausführen:**
   - Supabase öffnen → **SQL Editor** → **New query**.
   - Den **ganzen** Inhalt von `supabase/migrations/20261222001000_exercise_favourites.sql` einfügen → **Run**.
   - Erwartet: „Success. No rows returned“. Fragt der Editor nach (z. B. wegen „revoke“), bestätige. Es werden keine Daten gelöscht.
   - Bei einem Fehler: Der Editor führt alles als **einen** Block aus, also wurde nichts geändert. Schick mir die Fehlermeldung.
   - Du darfst die Datei auch ein zweites Mal ausführen, das schadet nicht.
2. **Kurz prüfen** (neue Query):
   ```sql
   select
     (select relrowsecurity from pg_class where oid = 'public.exercise_favourites'::regclass) as rls_an,
     (select count(*) from pg_policies where schemaname = 'public' and tablename = 'exercise_favourites') as regeln,
     (select prosecdef from pg_proc where proname = 'set_exercise_favourite') as definer;
   ```
   → **eine Zeile: `true`, `3`, `false`**. Das heißt: Schutz an, drei Regeln, und die Funktion läuft mit den Rechten des Nutzers.
3. **Smoke-Test vorbereiten:** Der Test braucht wieder die **4 Testkonten**. Falls du sie nach 1.3.0 gelöscht hast, lege sie über Einladungen neu an.
   - Diese Query ausführen und die IDs notieren:
     ```sql
     select id, username, show_on_dashboard from public.profiles order by created_at;
     ```
   - `supabase/snippets/smoke_test_all_in_one.sql` öffnen, **alles kopieren** und in eine **neue Query im SQL Editor** einfügen. Trage die Werte **nur dort im Editor** oben im `declare`-Block ein:
     - `<ADMIN_UUID>` = du (Admin, teilt mit der Crew).
     - `<B_UUID>` = ein Mitglied, das **teilt** und **diese Woche mindestens ein Workout** hat. B darf **noch nie Running und noch nie Plank** geloggt haben, sonst zeigen CA8 / CA13 FAIL. Das hat mit den Favoriten nichts zu tun, aber nimm dann lieber ein frisches Konto.
     - `<C_UUID>` = ein Mitglied mit `show_on_dashboard = false` und mindestens einem Workout.
     - `<D_UUID>` = ein drittes Mitglied, das teilt.
     - `<MONDAY>` = `'2026-12-21'`, der Montag dieser Woche.
   - **Nie** die Datei im Projekt mit echten IDs speichern oder committen. Die echten IDs stehen nur in der Query im Editor. Die Datei im Repo behält die Platzhalter.
4. **Smoke-Test ausführen:**
   - **Run**. Fragt der Editor nach RLS, wähle **„Run without RLS“**.
   - Erwartet: eine Tabelle, in der **jede** Zeile **PASS** zeigt: C1–C13, W1–W8, IC1–IC8, CA1–CA13 und neu **FV1–FV7**. Die W-Tests klappen nur zwischen 1. Dezember und 31. Januar; das passt gerade.
   - Der Test ändert nichts: Jeder Test wird zurückgerollt. Danach musst du nichts löschen.
   - Bei einem FAIL: Schick mir die Zeile mit der Spalte „detail“.
5. **Produktion prüfen:** Öffne `mova-vm.vercel.app` (1.3.0) und logge ein kurzes Workout (oder LOG CARDIO). Es muss wie immer speichern. Lösch es danach wieder (Workout öffnen → Löschen).
6. **Erst nach der Korrektur-Runde** (S1–S6) `feature/exercise-browsing` → `staging` mergen. Vercel baut Staging neu.
7. iPhone-Test (Liste unten) → mir das Ergebnis schicken → Release **1.4.0** auf `main`.
8. Danach die Testkonten wieder entfernen.

### (b) iPhone-Test auf Staging (Safari, `mova-vm-staging.vercel.app`)

Vorher: In der App einmal kurz online sein, damit alles geladen ist.

**Übungen wählen (START WORKOUT)**
1. [ ] Push-Tag **ohne Tippen**: 5 Übungen aus 3 Gruppen (2× CHEST, 2× SHOULDERS, 1× TRICEPS). Nichts scrollt seitwärts. Auf den Kästen erscheint eine kleine Zahl mit deinen Picks, und unten steht eine Zeile mit den Namen („… · +3“). Gestartet wird mit START WORKOUT · 5.
2. [ ] Cardio + Kraft: Kasten **CARDIO** → Cycling, **‹ GROUPS**, **LEGS** → Squat → START.
3. [ ] **MOST USED** zeigt deine üblichen Übungen, aber keine Favoriten. Ohne Verlauf (neues Konto) steht da gar nichts davon.
4. [ ] 3 Übungen wählen, Blatt nach unten wegwischen, START WORKOUT wieder öffnen → die 3 sind noch da, in derselben Ansicht. Nach START (und nach Neuladen der Seite) ist der Picker wieder leer.
5. [ ] In einer Gruppe (z. B. BACK) vom linken Rand zurückwischen → das Blatt schließt sich, und die Picks sind beim Wiederöffnen noch da.
6. [ ] Im Workout **„Übung hinzufügen“** (`/workout/add`) und im **Routinen-Editor**: Kästen und FAVOURITES gehen. Übungen, die schon drin sind, sind grau (IN WORKOUT / IN ROUTINE). Die Picks aus dem Startblatt tauchen hier **nicht** auf. Im Routinen-Editor: Stören die zwei Zurück-Tasten („‹ BACK TO ROUTINE“ und „‹ GROUPS“)? Sag mir kurz Bescheid.
7. [ ] In BACK „row“ suchen → Treffer aus allen Gruppen → Suchfeld leeren → du bist wieder in BACK, an derselben Stelle.
8. [ ] In einer Gruppe nach unten scrollen, dann **‹ GROUPS** (oben **und** unten testen) → die Startansicht steht wieder an derselben Stelle, und der Kasten, den du geöffnet hattest, ist markiert (Fokus).

**Favoriten**
9. [ ] Me → **ALL EXERCISES** → CHEST → bei Bench press auf **☆** tippen → er wird ausgefüllt (hell, **nicht gold**) und wächst kurz. Oben im Blatt erscheint FAVOURITES. START WORKOUT → FAVOURITES zeigt Bench press. In den Details von Bench press **FAVOURITE** antippen → aus. Er ist überall weg.
10. [ ] **Flugmodus an:** Running einen Stern geben → Seite neu laden → Stern noch da → Flugmodus aus → kurz warten → auf einem anderen Gerät (oder nach Abmelden/Anmelden) ist Running weiterhin Favorit. Der Stern darf dabei **nicht kurz ausgehen** (S2).
11. [ ] Abmelden, mit einem **anderen** Konto anmelden (ohne Neuladen): Die Favoriten des ersten Kontos sind nicht zu sehen. Die Favoriten des zweiten Kontos erscheinen, sobald du START WORKOUT öffnest (S3).
12. [ ] Crew: nirgends etwas über Favoriten, auch nicht in der Ansicht, die ein Freund von dir sieht („SEE WHAT THEY SEE“).

**LOG CARDIO**
13. [ ] Nichts scrollt seitwärts. Die zuletzt genutzte Aktivität ist vorausgewählt. **Wiederholen in 2 Taps:** LOG CARDIO → SAVE.
14. [ ] a) **ALL ACTIVITIES** → MACHINES → **Stair stepper** → du bist zurück im Formular, Stair stepper ist als 4. Knopf **ausgewählt**. b) Die Reihenfolge der Knöpfe ändert sich nicht, solange das Blatt offen ist. c) Zeit eintippen, dann ALL ACTIVITIES → **‹ BACK** (ohne Auswahl) → die Zeit steht noch da.
15. [ ] Eine Cardio-Aktivität mit Stern steht vorne bei den Knöpfen, mit ★.
16. [ ] **Neu (S1):** Auf einem anderen Gerät (oder auf Produktion) Cycling loggen. Dann hier LOG CARDIO öffnen und 2 Sekunden warten → die Auswahl springt nicht mehr um, und die ausgewählte Aktivität ist immer als Knopf zu sehen.

**Me und Settings**
17. [ ] Me ist kurz: STATS, 5 Übungen, SETUP (Weekly goal, Routines, Body weight in **einer** Karte), SETTINGS. Das Zahnrad oben rechts ist gut erreichbar. Auf Me bewegt sich nichts.
18. [ ] ALL EXERCISES → BACK → Deadlift → **‹ EXERCISES** → du bist wieder in BACK. Seite neu laden → immer noch BACK.
19. [ ] **Neu (S5), auf einem 375-px-iPhone (SE / mini), falls vorhanden:** In SHOULDERS etwas wählen → die kleine Zahl überdeckt das Wort SHOULDERS nicht, und SHOULDERS steht auf einer Zeile.
20. [ ] Settings: Abschnitte CREW, WORKOUT, ACCOUNT (und ADMIN bei dir) gut lesbar. „Tap to log“ schaltet um. ADMIN → Invites → **‹ SETTINGS**. SEE WHAT THEY SEE → **‹ SETTINGS**. LOG OUT mit offenem Workout warnt vorher.
21. [ ] Crew: Die Knöpfe **SHARING SETTINGS** öffnen Settings. Die Crew-Karte sagt „You can stop sharing in Settings“. `/me/profile` öffnet direkt Settings.

**Barrierefreiheit und Bewegung**
22. [ ] Bewegung reduzieren an: Ansichtswechsel (Gruppen, ALL ACTIVITIES) nur noch Einblenden, nichts gleitet. Der Stern springt ohne Wachsen um, die Zahl auf dem Kasten blendet nur ein.
23. [ ] VoiceOver: Ein Kasten liest „Chest, 8 exercises, 2 picked“. Nach dem Öffnen wird die Überschrift vorgelesen. Der Stern liest „Favourite: Bench press, toggle button“. ALL ACTIVITIES liest „All activities, 12“ (oder deine Zahl).

**Zum Schluss**
24. [ ] **Produktion (1.3.0) loggt nach der Migration weiterhin ein Workout** (Schritt 5 oben). Danach löschen.
25. [ ] Optional, am Mac oder iPad (breiter Bildschirm): START WORKOUT als Seitenblatt → FULL BODY ist ganz breit, ohne Lücke daneben (S4).
