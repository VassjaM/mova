/** Number of decimals in a step like 2.5 (-> 1), used to avoid float artifacts. */
export function decimalsOf(step: number): number {
  const [, fraction = ''] = String(step).split('.')
  return fraction.length
}

/** Round to the step's precision so 0.1 + 0.2 never shows 0.30000000000000004. */
export function roundToStep(value: number, step: number): number {
  return Number(value.toFixed(decimalsOf(step)))
}

/** Show a decimal only when needed: "80", "82.5" (decimal separator is always "."). */
export function formatNumber(value: number): string {
  return String(Number(value.toFixed(2)))
}
