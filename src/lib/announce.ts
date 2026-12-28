const REGION_ID = 'mova-announcer'

/**
 * Speaks a short result to screen readers from one live region that outlives every sheet, so
 * "Created Kettlebell swing" is still read after the sheet swapped away (spec 18 §13).
 */
export function announce(message: string): void {
  let region = document.getElementById(REGION_ID)
  if (!region) {
    region = document.createElement('div')
    region.id = REGION_ID
    region.className = 'sr-only'
    region.setAttribute('role', 'status')
    region.setAttribute('aria-live', 'polite')
    document.body.appendChild(region)
  }
  // Clear first so the same text twice in a row is read again
  region.textContent = ''
  const target = region
  window.setTimeout(() => {
    target.textContent = message
  }, 50)
}
