/**
 * Bundle table (spec 15 §13): what a cold /today load downloads, before and after.
 *
 *   npm run bundle-size                    branch as it is on disk against v1.5.0
 *   npm run bundle-size -- --candidate <commit> --list
 *
 * Static JS = the chunks the entry loads before anything lazy: index.html's script and modulepreload links
 * plus everything they import statically (dynamic import() is left out). That graph does not depend on
 * timing, so before / after numbers are comparable. Sizes are gzip: summed per chunk, and as one stream
 * (all chunks compressed together, sorted by name), the way spec 16 measured it. The lazy chunks a phone
 * and a desktop request on top (eye-follow, crew play) are not part of this number.
 */
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { gzipSync } from 'node:zlib'
import { buildBaseline, buildCandidate } from './lib.mjs'

const args = process.argv.slice(2)
const option = (name, fallback) => {
  const at = args.indexOf(`--${name}`)
  return at >= 0 ? args[at + 1] : fallback
}
const ref = option('ref', 'v1.5.0')
const candidateRef = option('candidate', '')

const gz = (buffer) => gzipSync(buffer, { level: 9 }).length
const kb = (n) => `${(n / 1024).toFixed(2)} kB`
const delta = (a, b) => `${b - a >= 0 ? '+' : ''}${((b - a) / 1024).toFixed(2)} kB`

const ASSET = /(?:src|href)="(\/assets\/[^"]+\.js)"/g
const STATIC_IMPORT = /(?:from|import)\s*["']\.\/([^"']+\.js)["']/g

/** Chunks reachable from index.html by static imports only. */
function staticGraph(dir) {
  const html = readFileSync(path.join(dir, 'index.html'), 'utf8')
  const seen = new Set()
  const walk = (file) => {
    if (seen.has(file)) return
    seen.add(file)
    const code = readFileSync(path.join(dir, file), 'utf8')
    for (const match of code.matchAll(STATIC_IMPORT)) walk(`/assets/${match[1]}`)
  }
  for (const match of html.matchAll(ASSET)) walk(match[1])
  const files = [...seen].sort()
  const buffers = files.map((f) => readFileSync(path.join(dir, f)))
  return {
    files,
    chunks: files.length,
    perChunk: buffers.reduce((n, b) => n + gz(b), 0),
    oneStream: gz(Buffer.concat(buffers)),
  }
}

const cssSize = (dir) => {
  const html = readFileSync(path.join(dir, 'index.html'), 'utf8')
  const href = html.match(/href="(\/assets\/index-[^"]+\.css)"/)?.[1]
  return href ? gz(readFileSync(path.join(dir, href))) : 0
}

const baseDir = buildBaseline(ref)
const candDir = buildCandidate(candidateRef, 'bundle')
const before = staticGraph(baseDir)
const after = staticGraph(candDir)

console.log(`\nStatic JS of a cold /today, gzip (${ref} -> ${candidateRef || 'working tree'})`)
console.log(`  chunks      ${before.chunks} -> ${after.chunks}`)
console.log(`  one stream  ${kb(before.oneStream)} -> ${kb(after.oneStream)} (${delta(before.oneStream, after.oneStream)})`)
console.log(`  per chunk   ${kb(before.perChunk)} -> ${kb(after.perChunk)} (${delta(before.perChunk, after.perChunk)})`)
console.log(`  entry CSS   ${kb(cssSize(baseDir))} -> ${kb(cssSize(candDir))} (${delta(cssSize(baseDir), cssSize(candDir))})`)
if (args.includes('--list')) {
  const names = (files) => new Set(files.map((f) => path.basename(f).replace(/-[\w-]{8}\.js$/, '')))
  const [a, b] = [names(before.files), names(after.files)]
  console.log(`  only after:  ${[...b].filter((n) => !a.has(n)).join(', ') || '-'}`)
  console.log(`  only before: ${[...a].filter((n) => !b.has(n)).join(', ') || '-'}`)
}
