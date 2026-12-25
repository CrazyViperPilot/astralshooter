import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'
import type { Level } from '../../src/core/types'
import { prologue, sheets } from '../../src/story/campaign'

const outpost = JSON.parse(readFileSync('public/levels/outpost.json', 'utf8')) as Level
// Prolog und Lagebesprechung blättern auf der Tafel im Cockpit, A geht jeweils weiter.
const pages = [prologue, { tag: '', title: '', lines: outpost.briefing!, next: '' }].flatMap((page) =>
  sheets(page),
)

// Exercise Three's real WebXRManager and WebGL shaders with a synthetic stereo runtime.
test('WebXR – Sitz, Touch, Pause, Rückkehr zum Browser', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Die Testschicht simuliert Chromium WebXR.')
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.addInitScript(() => {
    const w = window as any
    const session: any = new EventTarget()
    session.visibilityState = 'visible'
    session.inputSources = ['left', 'right'].map((handedness) => ({
      handedness,
      gamepad: { axes: [0, 0, 0, 0], buttons: Array.from({ length: 6 }, () => ({ pressed: false })) },
    }))
    session.requestReferenceSpace = async () => ({})
    session.updateRenderState = () => {}
    session.renderState = {}
    session.end = async () => session.dispatchEvent(new Event('end'))
    session.requestAnimationFrame = (cb: any) => {
      w.cb = cb
      return 1
    }
    session.cancelAnimationFrame = () => {
      w.cb = null
    }
    Object.defineProperty(navigator, 'xr', {
      value: { isSessionSupported: async () => true, requestSession: async () => session },
    })
    Object.defineProperty(window, 'XRWebGLBinding', { value: undefined })
    WebGL2RenderingContext.prototype.makeXRCompatible = async () => {}
    Object.defineProperty(window, 'XRWebGLLayer', {
      value: class {
        framebufferWidth = 960
        framebufferHeight = 480
        framebuffer = null
        getViewport(v: any) {
          w.eyes.add(v.eye)
          return { x: v.eye === 'left' ? 0 : 480, y: 0, width: 480, height: 480 }
        }
      },
    })
    w.eyes = new Set()
    const pose = {
      transform: { position: { x: 0, y: 0.1, z: 0 }, orientation: { x: 0, y: 0, z: 0, w: 1 } },
      views: [-0.032, 0.032].map((x) => ({
        eye: x < 0 ? 'left' : 'right',
        transform: { matrix: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, 0.1, 0, 1] },
        projectionMatrix: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, -1.00018, -1, 0, 0, -0.08, 0],
      })),
    }
    let now = 0
    w.pumpXR = (button: number) => {
      const buttons = session.inputSources.flatMap((s: any) => s.gamepad.buttons)
      buttons.forEach((b: any, i: number) => (b.pressed = i === button))
      session.inputSources[0].gamepad.axes[3] = -1
      now = Math.max(now + 45, performance.now() + 30)
      if (button === 10)
        for (const view of pose.views) {
          const m = view.transform.matrix
          m[0] = m[10] = Math.cos(0.4)
          m[2] = -Math.sin(0.4)
          m[8] = Math.sin(0.4)
        }
      w.cb(now, { getViewerPose: () => pose })
    }
  })
  await page.goto('/')
  const click = (id: string) => page.locator('[data-id="' + id + '"]').click()
  await click('vr')
  await click('enter-0')
  await page.waitForFunction(() => !!(window as any).cb)
  const step = (button = -1) => page.evaluate((b) => (window as any).pumpXR(b), button)
  await step()
  if (process.env.XR_CAPTURE) await page.screenshot({ path: process.env.XR_CAPTURE })
  expect(await page.evaluate(() => [...(window as any).eyes])).toEqual(['left', 'right'])
  const start = await page.evaluate(() =>
    JSON.parse(JSON.parse(localStorage.getItem('astral.1.auto')!).payload),
  )
  for (let i = 0; i < pages.length; i++) {
    await step(10)
    await step()
    if (i === pages.length - 2 && process.env.XR_CAPTURE)
      await page.screenshot({ path: process.env.XR_CAPTURE.replace('.', '-page.') })
  }
  await step(3)
  await step(9)
  await step(11)
  await expect(page.locator('[data-id="resume"]')).toBeVisible()
  const save = await page.evaluate(() =>
    JSON.parse(JSON.parse(localStorage.getItem('astral.1.auto')!).payload),
  )
  expect(save.time).toBeGreaterThan(0)
  expect(save.player.p[2]).toBeLessThan(start.player.p[2])
  expect(save.player.q).toEqual(start.player.q)
  expect(errors).toEqual([])
})
