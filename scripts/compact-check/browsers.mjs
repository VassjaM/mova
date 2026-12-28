/**
 * Keeps Playwright's test browsers inside the project folder (project rule: nothing outside it).
 * Import this before 'playwright'. Install once with: npm run test:browsers
 */
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const REPO_BROWSERS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '.playwright-browsers')
process.env.PLAYWRIGHT_BROWSERS_PATH ??= REPO_BROWSERS
