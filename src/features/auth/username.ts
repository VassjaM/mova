export const USERNAME_PATTERN = /^[a-z0-9_]{3,20}$/

/** Lower-case, only [a-z0-9_], as typed (spec 05 §9.3.1). */
export function cleanUsername(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 20)
}

/** Username suggestion from the name: NFD, no diacritics, spaces to "_", other characters dropped. */
export function suggestUsername(name: string): string {
  return cleanUsername(
    name
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .trim()
      .replace(/\s+/g, '_'),
  )
}
