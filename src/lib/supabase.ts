import { createClient } from '@supabase/supabase-js'
import type { Database } from './database.types'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined

/** Our own storage key: the auth gate reads it synchronously at boot (spec 05 §4.3). */
export const AUTH_STORAGE_KEY = 'mova.auth'

/**
 * Supabase client for the browser. The publishable key is safe to ship;
 * data protection comes from RLS. Never use the service_role key here.
 * Returns null until .env.local is configured, so the app still boots without it.
 */
export const supabase =
  url && publishableKey
    ? createClient<Database>(url, publishableKey, {
        auth: {
          storageKey: AUTH_STORAGE_KEY,
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: false, // no magic links / OAuth redirects in v1
        },
      })
    : null

if (!supabase) {
  console.warn(
    'Supabase is not configured: set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in .env.local',
  )
}
