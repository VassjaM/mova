/** D1 plays once per app session (spec 07 §6); the next member after a logout gets it once more. */
let revealed = false

export const statsRevealed = (): boolean => revealed
export const markStatsRevealed = (): void => {
  revealed = true
}
export const resetStatsReveal = (): void => {
  revealed = false
}
