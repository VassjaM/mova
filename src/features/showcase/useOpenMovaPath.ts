import { useAuth } from '../auth/useAuth'

/** Where OPEN MOVA goes: the start page, or Today for a signed-in member (spec 20 Q10). */
export function useOpenMovaPath(): string {
  const { status } = useAuth().state
  return status === 'signedOut' || status === 'unconfigured' ? '/' : '/today'
}
