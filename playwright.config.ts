import {defineConfig} from '@playwright/test'
import {existsSync} from 'node:fs'
export default defineConfig({testDir:'tests/e2e',timeout:300_000,expect:{timeout:60000},workers:1,reporter:'line',
 use:{baseURL:'http://127.0.0.1:4175',viewport:{width:800,height:540},launchOptions:{executablePath:process.env.CHROMIUM_PATH||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),args:['--enable-unsafe-swiftshader']}},
 webServer:{command:'npm run build && node tools/test-server.mjs',url:'http://127.0.0.1:4175',reuseExistingServer:false}})
