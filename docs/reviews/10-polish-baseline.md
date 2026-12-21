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
