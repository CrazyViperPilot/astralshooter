import { chromium } from '@playwright/test'
import { createServer } from 'vite'
import { existsSync, mkdirSync } from 'node:fs'
const server = await createServer({
  configFile: false,
  server: { host: '127.0.0.1', port: 5193, hmr: false, watch: null },
  cacheDir: 'node_modules/.qa-cache',
})
await server.listen()
const dest = process.env.CAPTURE_DIR ?? 'docs/images'
mkdirSync(dest, { recursive: true })
const browser = await chromium.launch({
  executablePath:
    process.env.CHROMIUM_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.status() + ' ' + r.url())
  })
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  // Advance one real render frame at a time for repeatable camera views on software WebGL.
  await p.addInitScript(() => {
    window.requestAnimationFrame = () => 1
  })
  const url = server.resolvedUrls.local[0]
  const capture = async (name) =>
    p.screenshot({ path: dest + '/' + name + '.jpg', quality: 92, timeout: 120_000 })
  await p.goto(url + '?debug=1&level=outpost')
  await p.waitForFunction(() => window.astral, {}, { polling: 100, timeout: 120000 })
  // Staged flight in the Relay Corridor. Pause simulation to compare the same shots in each view.
  await p.evaluate(async () => {
    await document.fonts.ready
    const { state: s, view } = astral
    s.player.p.set(0, 0, -25)
    view.station.update(s, 1)
    const scout = s.enemies[0]
    scout.p.set(0, 0, -38)
    scout.dir.set(0.72, -0.42, 1).normalize()
    s.time = 16
    const Vector3 = s.player.p.constructor
    s.shots = [
      {
        ttl: 2,
        power: 10,
        target: -1,
        type: 0,
        age: 0.05,
        p: new Vector3(0, 0, -30.3),
        v: new Vector3(0, 0, -105),
        hostile: false,
      },
      {
        ttl: 2,
        power: 10,
        target: -1,
        type: 0,
        age: 0.1,
        p: new Vector3(-2, -0.25, -30),
        v: new Vector3(-18, -5, 65),
        hostile: true,
      },
    ]
    view.draw(s, 0.016, { aa: true, bloom: true })
  })
  await capture('pulse')
  for (const [name, yaw, pitch] of [
    ['cabin', 1.18, -0.46],
    ['front', 0, 0],
  ]) {
    await p.evaluate(
      async ([yaw, pitch]) => {
        const { view, state: s } = astral
        if (!window.testDeck) {
          const { FlightDeck } = await import('/src/rendering/vr.ts')
          window.testDeck = new FlightDeck(view.camera)
          testDeck.draw(s, astral.world, false, true, true, performance.now())
        }
        testDeck.head.aspect = innerWidth / innerHeight
        testDeck.head.fov = 88
        testDeck.head.updateProjectionMatrix()
        testDeck.head.rotation.set(pitch, yaw, 0, 'YXZ')
        view.draw(s, 0.016, { aa: false, bloom: false }, testDeck.head)
      },
      [yaw, pitch],
    )
    await capture(name)
  }
  if (errors.length) throw Error(errors.join('\n'))
} finally {
  await browser.close()
  await server.close()
}
