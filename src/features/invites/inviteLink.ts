/** Production host: links from other environments only work for the person sharing them (spec 05 §9.7). */
export const PRODUCTION_HOST = 'mova-vm.vercel.app'

/** XXXX-XXXX for display. */
export function formatCode(code: string): string {
  return code.length > 4 ? `${code.slice(0, 4)}-${code.slice(4)}` : code
}

/** Spelled out for screen readers: "Code K 7 M Q 4 X R T". */
export function spokenCode(code: string): string {
  return `Code ${code.split('').join(' ')}`
}

export function inviteUrl(code: string): string {
  return `${location.origin}/signup?invite=${code}`
}

export function isProductionHost(): boolean {
  return location.hostname === PRODUCTION_HOST
}

export function canShare(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.share === 'function'
}

/**
 * Opens the system share sheet. Must run synchronously inside the tap handler: iOS requires
 * transient user activation, which is why "create" and "share" are two taps (spec 05 §9.7).
 */
export function shareInvite(code: string): void {
  navigator
    .share({ title: 'MOVA', text: `Join my crew on MOVA. Code: ${formatCode(code)}`, url: inviteUrl(code) })
    .catch(() => {
      // AbortError: the user closed the share sheet. Nothing to do.
    })
}
