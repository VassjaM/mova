/**
 * Accepts a post-login target only if it is an in-app path (spec 05 §4.1).
 * Blocks open redirects such as `//evil.example` and `/\evil.example`.
 */
export function safeNext(next: string | null | undefined): string | null {
  // eslint-disable-next-line no-control-regex -- control characters are exactly what we reject
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.includes('\\') || /[\u0000-\u001f]/.test(next)) return null
  return next
}
