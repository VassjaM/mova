import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { readStoredUser } from '../auth/profileCache'
import { parseCrewMember, type CrewMemberDetail } from './crewMember'

/** Member details of this app session, keyed by user, week and username (spec 08 §10); cleared on logout, never persisted. */
const memory = new Map<string, CrewMemberDetail | null>()

export const clearCrewMemory = (): void => memory.clear()

type MemberStatus = 'loading' | 'ready' | 'offline'

/**
 * Extras of one member (days, muscle groups, records). The last answer of this session shows at
 * once and is refreshed on every open. `null` detail with status ready = unknown member.
 */
export function useCrewMember(userId: string, username: string | undefined, weekStart: string) {
  const name = username?.toLowerCase() ?? ''
  const key = `${userId}|${weekStart}|${name}`
  const [, bump] = useState(0)
  const [failed, setFailed] = useState(false)

  const load = useCallback(async () => {
    if (!supabase || !name) return
    setFailed(false)
    try {
      const { data, error } = await supabase.rpc('crew_member', { p_username: name, p_week_start: weekStart })
      if (error) return setFailed(true)
      // A late answer after a logout or user change must not land in another member's session (P6)
      if (readStoredUser()?.id !== userId) return
      memory.set(key, parseCrewMember(data))
      bump((n) => n + 1)
    } catch {
      setFailed(true)
    }
  }, [key, name, userId, weekStart])

  useEffect(() => {
    // Loads from the network (or a lazy chunk) and sets state from the answer: the effect syncs with an external system.
    // oxlint-disable-next-line react/set-state-in-effect
    void load()
  }, [load])

  const known = memory.has(key)
  const status: MemberStatus = known ? 'ready' : failed ? 'offline' : 'loading'
  return { detail: memory.get(key) ?? null, status, offline: failed, retry: load }
}
