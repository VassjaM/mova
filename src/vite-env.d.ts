/// <reference types="vite/client" />

// Injected by vite.config.ts at build time (spec 10 §8.2)
declare const __APP_VERSION__: string
declare const __APP_BUILD__: string
declare const __APP_ENV__: 'production' | 'preview' | 'dev'
