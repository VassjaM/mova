# Spec 10 – size baseline (before phase 8 changes)

`vite build` on `feature/polish` at commit 11b37c8 (2026-12-22). Sizes minified / gzip.

| Chunk | Minified | Gzip |
|---|---|---|
| index (entry, everything else) | 978.39 kB | 304.39 kB |
| StyleguidePage (lazy) | 50.81 kB | 15.52 kB |
| WrappedPlayer (lazy) | 31.57 kB | 10.15 kB |
| config (lazy) | 25.71 kB | 8.41 kB |
| WrappedPreviewPage (lazy) | 5.08 kB | 1.97 kB |
| WrappedPage (lazy) | 2.61 kB | 1.24 kB |
| index.css | 59.31 kB | 12.12 kB |

P2 baseline: signed-in `/today` cold load JS = entry chunk 304.39 kB gzip (no static imports besides it). Target: at most 243.5 kB gzip.
iPhone boot timings: to be recorded by the user on staging (`/dev/ui` -> Motion).

## After build steps 2 to 6 (same method)

Entry chunk plus its static imports for a signed-in `/today` cold load, gzip level 6 (Node), env vars set so Supabase is not tree-shaken:

| | Baseline | After | Change |
|---|---|---|---|
| JS needed for `/today` (gzip) | 294.9 kB | 250.8 kB | -15.0 % |
| Largest chunk (minified) | 978 kB | react 257 kB | P1 met, warning limit untouched |

Chunks after: react 257 kB / 79 gz, supabase 219 / 55, gsap 143 / 53, entry ~126 / 38, focusFlow ~35 / 11, authPages ~18 / 6, each sheet its own small chunk.
P2 (-20 %) is **not** reached: vendors alone are 187 kB gzip. Remaining app code in the static set is about 63 kB gzip.

## After review fixes M1 and S2 (same method)

MorphSVGPlugin registered again in `holdToLog.ts`; the gsap vendor group excludes Draggable and MorphSVGPlugin, so both live in the Focus Flow chunk (now 64.7 kB / 23.5 kB gzip).

| | Baseline | After |
|---|---|---|
| JS needed for `/today` (gzip) | 294.9 kB | 242.8 kB (-17.7 %) |

P2 accepted by the advisor at this level (spec 10 §3.2). P3 (iPhone boot timings before/after): _to be filled in by the user (§17)_.

## Evidence still open (user, iPhone; spec 10 §5.1, §5.2, §17)

These are placeholders on purpose: nothing below was measured or tested yet.

### P3 boot timings (`/dev/ui` -> Motion, about 10 reloads on staging)
| | Median | Max |
|---|---|---|
| Before (1.0.0) | _to be filled in_ | _to be filled in_ |
| After | _to be filled in_ | _to be filled in_ |

### Reduced-motion table (§5.1)
Code scan done by the coder (every GSAP file branches on reduced motion; `/dev/ui` focus stats replay fixed). On-device result per family:

| Family | Result |
|---|---|
| Hold-to-log, pager and bar, sheets, splash | _to be tested_ |
| Auth A1-A9, Focus Flow F1-F22 | _to be tested_ |
| Progress, Crew CW1-CW8, Wrapped W1-W11 | _to be tested_ |
| F20 / F21 (Today) | _to be tested_ |

### VoiceOver pass (§5.2)
_To be filled in: Today, start sheet, workout, detail and delete, Crew, member sheet, Me, Profile, Invites (codes character by character), Wrapped._
