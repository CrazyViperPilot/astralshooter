import { chromium } from '@playwright/test'
import { createServer } from 'vite'
import { existsSync } from 'node:fs'
const server = await createServer({
  configFile: false,
  server: { host: '127.0.0.1', port: 5194, hmr: false, watch: null },
  cacheDir: 'node_modules/.bench-cache',
})
await server.listen()
const browser = await chromium.launch({
  executablePath:
    process.env.CHROMIUM_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await p.addInitScript(() =>
    localStorage.setItem(
      'astral.1.settings',
      JSON.stringify({
        quality: 0,
        resolution: 0.6,
        aa: false,
        shadows: false,
        bloom: false,
        particles: 0.22,
      }),
    ),
  )
  await p.goto(server.resolvedUrls.local[0] + '?debug=1&level=outpost')
  await p.waitForFunction(() => window.astral, {}, { timeout: 90000 })
  console.log(
    browser.version(),
    await p.evaluate(() => {
      const gl = astral.renderer.getContext(),
        info = gl.getExtension('WEBGL_debug_renderer_info')
      return info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)
    }),
  )
  const report = await p.evaluate(async () => {
    const frame = () => new Promise((resolve) => requestAnimationFrame(resolve))
    const { renderer, levels, begin } = astral
    const { createState } = await import('/src/core/game.ts')
    const { encode, restore } = await import('/src/core/storage.ts')
    const saved = encode(astral.state, 1)
    const counts = []
    const record = () => counts.push({ ...renderer.info.memory })
    await frame()
    await frame()
    record()
    let t0 = await frame(),
      t1
    const count = 12
    for (let i = 0; i < count; i++) t1 = await frame()
    const flight = { fps: (1000 * count) / (t1 - t0), ms: (t1 - t0) / count, ...renderer.info.render }
    for (const i of [1, 0, 0]) {
      begin(i === 0 ? restore(saved, levels[0]) : createState(levels[i], 0))
      await frame()
      record()
    }
    for (let i = 0; i < 80; i++)
      astral.state.events.push({ type: 'explosion', id: 8, p: astral.state.player.p.clone().set(0, 0, -6) })
    await frame()
    const particles = astral.view.models.particleCount
    astral.state.player.hull = 0
    await frame()
    const died = !!document.querySelector('[data-id="retry"]')
    document.querySelector('[data-id="retry"]')?.click()
    await frame()
    record()
    return {
      width: renderer.domElement.width,
      height: renderer.domElement.height,
      flight,
      counts,
      particles,
      died,
      respawn: astral.state.status === 'playing',
    }
  })
  console.log(JSON.stringify(report))
  if (errors.length || !report.died || !report.respawn)
    throw Error('Fehler im Dauertest ' + errors.join('\n'))
} finally {
  await browser.close()
  await server.close()
}
