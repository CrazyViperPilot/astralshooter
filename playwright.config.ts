import { defineConfig } from '@playwright/test'
import { existsSync } from 'node:fs'
const firefox = process.env.TEST_BROWSER === 'firefox'
const url = process.env.PLAYABLE_URL
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 300_000,
  expect: { timeout: 60000 },
  workers: 1,
  reporter: 'line',
  use: {
    baseURL: url || 'http://127.0.0.1:4175',
    viewport: { width: 800, height: 540 },
    browserName: firefox ? 'firefox' : 'chromium',
    launchOptions: firefox
      ? { firefoxUserPrefs: { 'webgl.force-enabled': true } }
      : {
          executablePath:
            process.env.CHROMIUM_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
          args: ['--enable-unsafe-swiftshader'],
        },
  },
  webServer: url
    ? undefined
    : {
        command: 'npm run build && node tools/test-server.mjs',
        url: 'http://127.0.0.1:4175',
        reuseExistingServer: false,
      },
})
