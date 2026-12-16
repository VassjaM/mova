import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined

/**
 * Supabase client for the browser. The publishable key is safe to ship;
 * data protection comes from RLS. Never use the service_role key here.
 * Returns null until .env.local is configured, so the app still boots in phase 0.
 */
export const supabase =
  url && publishableKey ? createClient(url, publishableKey) : null

if (!supabase) {
  console.warn(
    'Supabase is not configured: set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in .env.local',
  )
}
