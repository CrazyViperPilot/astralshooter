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
    window.frameset = []
    window.requestAnimationFrame = (fn) => frameset.push(fn)
    window.pump = () => frameset.splice(0).forEach((f) => f(performance.now()))
  })
  const url = server.resolvedUrls.local[0]
  const capture = async (name) =>
    p.screenshot({ path: dest + '/' + name + '.jpg', quality: 92, timeout: 120_000 })
  await p.goto(url)
  await p.waitForSelector('.home', { state: 'attached', timeout: 90000 })
  await p.evaluate(async () => {
    pump()
    await document.fonts.ready
  })
  await capture('menu')
  await p.goto(url + '?debug=1&level=outpost')
  await p.waitForFunction(() => window.astral, {}, { polling: 100, timeout: 120000 })
  await p.evaluate(async () => {
    window.g = await import('/src/core/game.ts')
    await document.fonts.ready
  })
  for (const i of [0, 1, 2, 3, 4, 5]) {
    const result = await p.evaluate(async (i) => {
      const { begin, levels } = astral
      if (i !== 0) begin(g.createState(levels[i], 0))
      const { renderer, state: s, view, world } = astral
      const at = [
        [0, 0, 3],
        [6, -4, -81],
        [-4, -3, -154],
        [-9, 2, -86],
        [6, -2, -156],
        [-7, -1, -168],
      ][i]
      const aim = [
        [0, 0, -12],
        [0, 9, -98],
        [0, 1, -164],
        [2, -3, -105],
        [0, 2, -165],
        [0, 1, -179],
      ][i]
      s.player.p.fromArray(at)
      view.camera.position.copy(s.player.p)
      view.camera.lookAt(...aim)
      s.player.q.copy(view.camera.quaternion)
      if ([1, 4, 5].includes(i)) view.camera.rotateZ(0.09)
      s.player.q.copy(view.camera.quaternion)
      s.god = true
      view.station.update(s, 1)
      if ([2, 4, 5].includes(i)) {
        const t = s.enemies.find((e) => e.objective)
        if (t) {
          s.events.push({
            type: 'arc',
            id: 3,
            p: s.player.p.clone().add(s.player.v.clone().set(0.76, -0.35, -1.6).applyQuaternion(s.player.q)),
            end: t.p.clone(),
          })
          s.player.primary = 3
        }
      }
      pump()
      await document.fonts.ready
      return [s.level.id, world.room(s.player.p)?.name, renderer.info.memory, renderer.info.render]
    }, i)
    console.log(...result)
    await capture(result[0])
  }
  await p.goto(url + 'editor.html')
  await p.waitForSelector('#campaign option[value="outpost"]', { state: 'attached' })
  await p.selectOption('#campaign', 'outpost')
  await p.evaluate(() => document.querySelector('#load').click())
  await p.waitForFunction(
    () => document.querySelector('#entries').textContent.includes('Andockschleuse'),
    {},
    { polling: 100 },
  )
  await p.evaluate(async () => {
    await document.fonts.ready
    pump()
  })
  await capture('editor')
  if (errors.length) throw Error(errors.join('\n'))
} finally {
  await browser.close()
  await server.close()
}
