import { useEffect, useRef, useState } from 'react'
import { useLayoutTier } from '../../lib/layout'

/**
 * Shows the current layout tier and checks that the CSS variants (a hidden probe element) and
 * the TS media queries in src/lib/layout.ts agree (spec 03 §3.2).
 */
export function TierProbe() {
  const tier = useLayoutTier()
  const probeRef = useRef<HTMLSpanElement>(null)
  const [cssTier, setCssTier] = useState('')

  useEffect(() => {
    const el = probeRef.current
    if (el) setCssTier(getComputedStyle(el).getPropertyValue('--tier').trim())
  }, [tier])

  const agree = cssTier === tier
  return (
    <p className="type-body-s px-safe py-2 text-text-mid">
      <span ref={probeRef} className="hidden [--tier:compact] medium:[--tier:medium] expanded:[--tier:expanded]" />
      Layout tier: <strong className="text-text-hi">{tier}</strong> · CSS/TS queries {agree ? 'agree' : `DISAGREE (css: ${cssTier})`}
    </p>
  )
}
