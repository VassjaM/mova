# Spec 18 – build notes

## Step 1 checks (spec §14, read-only, no code changed)

Date: 2026-12-28. Result: **all three checks pass**, nothing to fix before step 2.

### 1. Position gap in a routine (a `routine_exercises` row removed by `delete_own_exercise`)

PASS. Nothing depends on contiguous positions.
- `useRoutines.ts` reads `routine_exercises(position, exercise_id, target_sets)` and only **sorts** by `position`; the list index is used afterwards, never the stored value.
- `RoutineEditorSheet.tsx` saves through `save_routines` with the exercises as an ordered array, and the function (`20261218000500_progress_goals.sql`, "Replace the exercise list") deletes all rows of the routine and re-inserts them with `v_pos` counting from 0. So the next save renumbers, as the spec says (§9.3).
- The primary key `(routine_id, position)` and the check `position between 0 and 29` allow gaps.

### 2. Empty routine (its only exercise deleted)

PASS. A routine row without exercises is shown and handled everywhere it is read:
- Routines list (`RoutinesSheet.tsx`): meta line reads "0 exercises" (no group part, `topGroups` returns '').
- Routine editor: shows the existing "No exercises yet." line. SAVE ROUTINE stays disabled while `exercises.length === 0` (and `save_routines` raises `empty_routine` anyway), so the member adds an exercise or deletes the routine; both exist.
- Today / start flow: Today itself has no routine logic; the "START FROM" chips live in `StartFrom.tsx` (start sheet). A routine whose exercises are all gone or archived yields no chip ("A routine whose exercises are all gone has no chip", `routinePicks.length > 0`), so an empty routine is silently skipped. `nextRoutine` / `startOrder` (`next.ts`) only pick a routine from the split and do not read its exercises, so an empty routine in the split can still be "next" but just has no chip; REPEAT LAST and the other chips stay available.
- Note for later steps (not a failure): an empty routine in the split keeps its split slot. The spec accepts this (§9.3, §12 "Deleting the only exercise of a routine").

### 3. `useRecords` gives `sessionCount` for own exercises

PASS. `useRecords` -> `loadRecords` -> RPC `exercise_records()` (`20261222000900_cardio.sql`): security invoker, `from workout_sets s join workouts w join exercises e where s.user_id = auth.uid() group by s.exercise_id`. It has no `user_id is null` filter, so own exercises are included (RLS "global or own" lets the join see them) and `session_count = count(distinct workout_id)`.
- An exercise that was **never logged has no row** at all. Consumers already treat a missing entry as `sessionCount` 0 (`bests?.sessionCount ?? 0` in `browse.ts`, `ExerciseList.tsx`; `exerciseMeta.ts` "Not done yet"). Spec §11 rule "no cache and offline -> treated as logged" must therefore be implemented as `byExercise === null` (cache missing), **not** as "no entry for the id".
