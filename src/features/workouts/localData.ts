/** Local workout data and caches that belong to the signed-in user (spec 06 §10.4, spec 07 §10). */
import { clearCalendarMonths } from '../calendar/useCalendarMonth'
import { clearProgressMemory } from '../progress/useExerciseProgress'
import { clearCrewMemory } from '../crew/useCrewMember'
import { resetCrewSession } from '../crew/reveal'
import { resetStatsReveal } from '../stats/reveal'
import { clearBodyWeightCache } from '../profile/bodyWeight'
import { CATALOG_KEY, LAST_SETS_KEY, LAST_WORKOUT_KEY, REST_SEC_KEY, resetArchivedSession } from '../exercises/catalog'
import { CACHE_KEYS, clearAllCacheStores } from '../../lib/cacheStore'
import { removeKey } from '../../lib/storage'
import { clearDraft, getDraft } from './draft'
import { clearFavouritesQueue, resetFavouritesSession } from '../exercises/favourites'
import { clearPickerMemory } from '../exercises/pickerMemory'
import { clearOutboxOf } from './outbox'
import { resetRecordsSession } from '../progress/useRecords'
import { RECENT_KEY } from './useRecentWorkouts'

/** Caches only: also cleared when the session ends by itself (draft and outbox stay for the same user). */
export function clearWorkoutCaches(): void {
  for (const key of [CATALOG_KEY, LAST_SETS_KEY, LAST_WORKOUT_KEY, RECENT_KEY, REST_SEC_KEY, ...Object.values(CACHE_KEYS)]) removeKey(key)
  clearAllCacheStores()
  clearPickerMemory()
  // Logout does not reload the page: the once-per-session reads must run again for the next login
  resetFavouritesSession()
  resetRecordsSession()
  resetArchivedSession()
  clearBodyWeightCache()
  // In-memory copies would show the previous member's data after a logout without a reload
  clearCalendarMonths()
  clearProgressMemory()
  resetStatsReveal()
  // Other members' data and Crew's session flags (spec 08 P6)
  clearCrewMemory()
  resetCrewSession()
}

/** Manual logout: the draft and this user's queued workouts go too. Never touches `mova.prefs`. */
export function clearWorkoutData(userId: string): void {
  if (getDraft(userId)) clearDraft()
  clearOutboxOf(userId)
  clearFavouritesQueue()
  clearWorkoutCaches()
}
