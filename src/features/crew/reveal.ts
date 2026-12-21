/**
 * In-memory Crew state that lives for the app session only (spec 08 §10): CW1 plays once per
 * session (same pattern as stats/reveal.ts) and the "taking a break" group remembers if it is open.
 */
let revealed = false
let breakOpen = false

export const crewRevealed = (): boolean => revealed
export const markCrewRevealed = (): void => {
  revealed = true
}

export const breakGroupOpen = (): boolean => breakOpen
export const setBreakGroupOpen = (open: boolean): void => {
  breakOpen = open
}

/** Logout: the next member gets the reveal once more and a closed group. */
export const resetCrewSession = (): void => {
  revealed = false
  breakOpen = false
}
