import { readFileSync } from 'node:fs'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// package.json is the only source of the version (spec 10 §8.2)
const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf-8')) as { version: string }

// Vercel sets VERCEL_ENV to production / preview; missing means a local build
const vercelEnv = process.env.VERCEL_ENV
const appEnv = vercelEnv === 'production' ? 'production' : vercelEnv === 'preview' ? 'preview' : 'dev'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    rolldownOptions: {
      output: {
        // Vendor groups: smaller entry chunk, and unchanged libraries stay cached across deploys (spec 10 §3.3)
        codeSplitting: {
          groups: [
            { name: 'react', test: /node_modules[\/](react|react-dom|react-router|scheduler)[\/]/ },
            { name: 'supabase', test: /node_modules[\/]@supabase[\/]/ },
            { name: 'gsap', test: /node_modules[\/](@gsap[\/]|gsap[\/](?!Draggable|MorphSVGPlugin))/ },
          ],
        },
      },
    },
  },
  define: {
    __APP_VERSION__: JSON.stringify(version),
    __APP_BUILD__: JSON.stringify(process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? 'local'),
    __APP_ENV__: JSON.stringify(appEnv),
  },
})
