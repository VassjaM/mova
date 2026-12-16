# MOVA – Links & pages

Everything you can open, in one place. Keep this file updated whenever a page or environment is added.

## Environments

| Environment | URL | Branch | Who can open it |
|---|---|---|---|
| Production | https://mova-vm.vercel.app | `main` | everyone |
| Staging (iPhone tests) | https://mova-vm-staging.vercel.app | `staging` | only you (Vercel login in Safari) |
| Local dev | http://localhost:5173 | any (`npm run dev`) | your machine |

## Pages

| Page | Production | Staging | What it is |
|---|---|---|---|
| Today | [/today](https://mova-vm.vercel.app/today) (after release) | [/today](https://mova-vm-staging.vercel.app/today) | Main area 1 (placeholder content in phase 2). `/` redirects here |
| Crew | [/crew](https://mova-vm.vercel.app/crew) (after release) | [/crew](https://mova-vm-staging.vercel.app/crew) | Main area 2 (placeholder until phase 6) |
| Me | [/me](https://mova-vm.vercel.app/me) (after release) | [/me](https://mova-vm-staging.vercel.app/me) | Main area 3 (placeholder) |
| Demo sheet | [/today/demo](https://mova-vm.vercel.app/today/demo) (after release) | [/today/demo](https://mova-vm-staging.vercel.app/today/demo) | Phase-2 test sheet; also `/crew/demo/…`, `/me/demo/…`. Removed when real sheets exist |
| Styleguide | [/dev/ui](https://mova-vm.vercel.app/dev/ui) | [/dev/ui](https://mova-vm-staging.vercel.app/dev/ui) | All tokens + components, hold-to-log, dev toolbar (palette, grain, gold tuner, slow-mo). Unlisted, not linked in the app. |

All pages adapt to the screen: bottom bar on phones, rail on tablets (from 768 px), sidebar on desktops (from 1280 px). `/dev/ui` shows the current layout tier.

## Design previews (local files, open in the browser)

| File | What it is |
|---|---|
| `docs/design/palette-fresh.html` | Chosen palette F + alternatives D/E, font comparison |
| `docs/design/palette-preview.html` | Earlier orange/blue rounds (0/A/B/C) |

## Project links

| What | URL |
|---|---|
| GitHub repo | https://github.com/VassjaM/mova |
| Vercel project | vercel.com → project `mova` |
| Supabase | not set up yet |
