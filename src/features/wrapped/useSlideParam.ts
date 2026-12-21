import { useCallback, useState } from 'react'
import { useLocation, useSearchParams } from 'react-router'

/**
 * The current slide lives in the URL as `?s=<index>`, written with replace so a reload stays on the
 * slide and back leaves Wrapped in one step (spec 09 §3). `initial` is read once at mount.
 */
export function useSlideParam(): { initial: number; write: (index: number) => void } {
  const [params, setParams] = useSearchParams()
  const location = useLocation()
  const [initial] = useState(() => {
    const value = Number(params.get('s'))
    return Number.isInteger(value) && value > 0 ? value : 0
  })
  const write = useCallback(
    (index: number) => {
      const current = params.get('s')
      if (index === 0 ? current === null : current === String(index)) return
      setParams(index === 0 ? {} : { s: String(index) }, { replace: true, state: location.state })
    },
    [params, setParams, location.state],
  )
  return { initial, write }
}
