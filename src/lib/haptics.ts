/**
 * iOS Safari has no Vibration API and the label/switch workaround is unofficial (spec 01 §9.6),
 * so on iOS feedback is visual only. Android gets a short tick.
 */
export const haptics = {
  success(): void {
    navigator.vibrate?.(12)
  },
}
