/**
 * Typing a cardio time as digits that fill from the right (spec 12 §6.2.3): the iOS number pad has no ":".
 * "2830" -> 28:30, "10500" -> 1:05:00.
 */
export const MAX_TIME_SEC = 24 * 3600
export const MAX_TIME_DIGITS = 6

/** Digits only, at most six. */
export const cleanDigits = (raw: string): string => raw.replace(/\D/g, '').slice(0, MAX_TIME_DIGITS)

/** Seconds as typed, before the 24 h clamp: "283" is 2:83 = 203 s. */
function rawSeconds(digits: string): number {
  const d = cleanDigits(digits)
  const s = Number(d.slice(-2) || 0)
  const m = Number(d.slice(-4, -2) || 0)
  const h = Number(d.slice(0, -4) || 0)
  return h * 3600 + m * 60 + s
}

/** Seconds of the typed digits (normalised on commit), clamped to 24 h. */
export const digitsToSeconds = (digits: string): number => Math.min(rawSeconds(digits), MAX_TIME_SEC)

/** True when the typed digits go over 24 h (the field shows "Up to 24 hours."). */
export const digitsOverLimit = (digits: string): boolean => rawSeconds(digits) > MAX_TIME_SEC

/** The digits that type a time: 1710 -> "2830", 3900 -> "10500", 0 -> "". */
export function secondsToDigits(totalSec: number): string {
  const sec = Math.min(Math.max(Math.round(totalSec), 0), MAX_TIME_SEC)
  if (sec === 0) return ''
  const h = Math.floor(sec / 3600)
  const m = Math.floor((sec % 3600) / 60)
  const s = sec % 60
  const tail = `${String(m).padStart(2, '0')}${String(s).padStart(2, '0')}`
  return `${h > 0 ? h : ''}${tail}`.replace(/^0+/, '')
}

/** What the field shows while typing, as typed: "2" 0:02, "28" 0:28, "283" 2:83, "2830" 28:30, "10500" 1:05:00. */
export function displayDigits(digits: string): string {
  const d = cleanDigits(digits)
  if (d === '') return ''
  const s = d.slice(-2).padStart(2, '0')
  const m = d.slice(-4, -2)
  const h = d.slice(0, -4)
  if (h) return `${Number(h)}:${m.padStart(2, '0')}:${s}`
  return `${m ? Number(m) : 0}:${s}`
}
