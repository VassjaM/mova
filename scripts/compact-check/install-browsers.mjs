/** Installs the WebKit and Chromium test browsers into <repo>/.playwright-browsers (see browsers.mjs). */
import { REPO_BROWSERS } from './browsers.mjs'
import { execFileSync } from 'node:child_process'
import path from 'node:path'

const cli = path.join(path.dirname(REPO_BROWSERS), 'node_modules', 'playwright', 'cli.js')
execFileSync(process.execPath, [cli, 'install', 'webkit', 'chromium'], { stdio: 'inherit' })
