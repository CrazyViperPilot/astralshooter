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
  // Je Level: Standort, Blickpunkt, Schräglage und Lichtbogen auf ein Missionsziel.
  const shots = {
    outpost: { at: [0, 0, 3], aim: [0, 0, -12] },
    mine: { at: [6, -4, -81], aim: [0, 9, -98], roll: true },
    smelter: { at: [-4, -3, -154], aim: [0, 1, -164], arc: true },
    cryo: { at: [-9, 2, -86], aim: [2, -3, -105] },
    shaft: { at: [4, -99, -138], aim: [-1, -101, -165] },
    hive: { at: [6, -2, -156], aim: [0, 2, -165], roll: true, arc: true },
    salt: { at: [10, 5, -84], aim: [-4, -3, -133], roll: true },
    singularity: { at: [-7, -1, -168], aim: [0, 1, -179], roll: true, arc: true },
    warden: { at: [-5, -2, -152], aim: [0, 1, -172], arc: true },
  }
  for (const [id, shot] of Object.entries(shots)) {
    const result = await p.evaluate(
      async ([id, { at, aim, roll, arc }]) => {
        const { begin, levels } = astral
        if (id !== 'outpost')
          begin(
            g.createState(
              levels.find((level) => level.id === id),
              0,
            ),
          )
        const { renderer, state: s, view, world } = astral
        s.player.p.fromArray(at)
        view.camera.position.copy(s.player.p)
        view.camera.lookAt(...aim)
        s.player.q.copy(view.camera.quaternion)
        if (roll) view.camera.rotateZ(0.09)
        s.player.q.copy(view.camera.quaternion)
        s.god = true
        view.station.update(s, 1)
        if (arc) {
          const t = s.enemies.find(
            (e) => e.objective && ['forge', 'queen', 'core', 'warden'].includes(e.kind),
          )
          if (t) {
            s.events.push({
              type: 'arc',
              id: 3,
              p: s.player.p
                .clone()
                .add(s.player.v.clone().set(0.76, -0.35, -1.6).applyQuaternion(s.player.q)),
              end: t.p.clone(),
            })
            s.player.primary = 3
          }
        }
        pump()
        await document.fonts.ready
        return [s.level.id, world.room(s.player.p)?.name, renderer.info.memory, renderer.info.render]
      },
      [id, shot],
    )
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
