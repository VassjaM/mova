const REGION_ID = 'mova-announcer'

/**
 * Creates the live region once at app start. VoiceOver on iOS often ignores the first change of a
 * region that was inserted a moment earlier, so it has to exist before the first result.
 */
export function mountAnnouncer(): HTMLElement {
  const existing = document.getElementById(REGION_ID)
  if (existing) return existing
  const region = document.createElement('div')
  region.id = REGION_ID
  region.className = 'sr-only'
  region.setAttribute('role', 'status')
  region.setAttribute('aria-live', 'polite')
  document.body.appendChild(region)
  return region
}

/**
 * Speaks a short result to screen readers from one live region that outlives every sheet, so
 * "Created Kettlebell swing" is still read after the sheet swapped away (spec 18 §13).
 */
export function announce(message: string): void {
  const region = mountAnnouncer()
  // Clear first so the same text twice in a row is read again
  region.textContent = ''
  window.setTimeout(() => {
    region.textContent = message
  }, 100)
}
