import { AUTH_STORAGE_KEY } from '../../lib/supabase'

export interface Profile {
  id: string
  username: string
  display_name: string | null
  role: 'member' | 'admin'
  show_on_dashboard: boolean
  /** Account creation; the calendar starts in this month (spec 07 §9.9). Missing in caches from before phase 5. */
  created_at?: string
}

/** Columns the app loads for a profile (spec 05 §4.3). */
export const PROFILE_COLUMNS = 'id, username, display_name, role, show_on_dashboard, created_at'

const PROFILE_KEY = 'mova.profile'

/** Name shown for a person: display name, else username. */
export function nameOf(profile: Pick<Profile, 'username' | 'display_name'>): string {
  return profile.display_name?.trim() || profile.username
}

/** User of the stored session, read synchronously. Null when missing or unreadable. */
export function readStoredUser(): { id: string; email: string } | null {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY)
    if (!raw) return null
    const user = (JSON.parse(raw) as { user?: { id?: unknown; email?: unknown } } | null)?.user
    if (typeof user?.id !== 'string') return null
    return { id: user.id, email: typeof user.email === 'string' ? user.email : '' }
  } catch {
    return null
  }
}

/** UI-only cache (name, avatar, Invites row). Security never depends on it: RLS decides. */
export function readCachedProfile(): Profile | null {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(PROFILE_KEY) ?? 'null')
    if (!raw || typeof raw !== 'object') return null
    const p = raw as Partial<Profile>
    if (typeof p.id !== 'string' || typeof p.username !== 'string') return null
    return {
      id: p.id,
      username: p.username,
      display_name: typeof p.display_name === 'string' ? p.display_name : null,
      role: p.role === 'admin' ? 'admin' : 'member',
      show_on_dashboard: p.show_on_dashboard !== false,
      created_at: typeof p.created_at === 'string' ? p.created_at : undefined,
    }
  } catch {
    return null
  }
}

export function writeCachedProfile(profile: Profile): void {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile))
  } catch {
    // Storage must never break the app
  }
}

export function clearCachedProfile(): void {
  try {
    localStorage.removeItem(PROFILE_KEY)
  } catch {
    // Nothing to clear
  }
}
