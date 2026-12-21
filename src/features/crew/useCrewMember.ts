import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { parseCrewMember, type CrewMemberDetail } from './crewMember'

/** Member details of this app session (spec 08 §10); cleared on logout, never persisted. */
const memory = new Map<string, CrewMemberDetail | null>()

export const clearCrewMemory = (): void => memory.clear()

type MemberStatus = 'loading' | 'ready' | 'offline'

/**
 * Extras of one member (days, muscle groups, records). The last answer of this session shows at
 * once and is refreshed on every open. `null` detail with status ready = unknown member.
 */
export function useCrewMember(username: string | undefined, weekStart: string) {
  const key = username?.toLowerCase() ?? ''
  const [, bump] = useState(0)
  const [failed, setFailed] = useState(false)

  const load = useCallback(async () => {
    if (!supabase || !key) return
    setFailed(false)
    try {
      const { data, error } = await supabase.rpc('crew_member', { p_username: key, p_week_start: weekStart })
      if (error) return setFailed(true)
      memory.set(key, parseCrewMember(data))
      bump((n) => n + 1)
    } catch {
      setFailed(true)
    }
  }, [key, weekStart])

  useEffect(() => {
    void load()
  }, [load])

  const known = memory.has(key)
  const status: MemberStatus = known ? 'ready' : failed ? 'offline' : 'loading'
  return { detail: memory.get(key) ?? null, status, offline: failed, retry: load }
}
