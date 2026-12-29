import { useCallback, useState } from 'react'
import { useLocation, useSearchParams } from 'react-router'

/**
 * The current slide lives in the URL as `?s=<index>`, written with replace so a reload stays on the
 * slide and back leaves Wrapped in one step (spec 09 §3). `initial` is read once at mount.
 * Other parameters stay (the preview's `year`); `keep` sets such parameters along with the slide.
 */
export function useSlideParam(keep?: Record<string, string>): { initial: number; write: (index: number) => void } {
  const [params, setParams] = useSearchParams()
  const location = useLocation()
  const [initial] = useState(() => {
    const value = Number(params.get('s'))
    return Number.isInteger(value) && value > 0 ? value : 0
  })
  const write = useCallback(
    (index: number) => {
      const next = new URLSearchParams(params)
      if (index === 0) next.delete('s')
      else next.set('s', String(index))
      for (const [name, value] of Object.entries(keep ?? {})) next.set(name, value)
      if (next.toString() === params.toString()) return
      setParams(next, { replace: true, state: location.state })
    },
    [params, setParams, location.state, keep],
  )
  return { initial, write }
}
