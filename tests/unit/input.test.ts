import { afterEach, expect, it, vi } from 'vitest'
import { Controls } from '../../src/core/input'
import { defaults } from '../../src/core/storage'

afterEach(() => vi.unstubAllGlobals())

it('liest Controllerachsen, Totzone, Trigger und einzelne Tastendrücke', () => {
  const pad = {
    axes: [0.09, -0.75, 0.6, -0.5],
    buttons: Array.from({ length: 12 }, (_, i) => ({ pressed: [0, 2, 4, 7, 10].includes(i) })),
  }
  vi.stubGlobal('navigator', { getGamepads: () => [pad] })
  const controls = new Controls()
  const action = vi.fn()
  const sample = () => controls.sample(defaults(), 1 / 90, action)
  const first = sample()
  expect(first).toMatchObject({ x: 0, y: 1, z: 0.75, roll: 1, fire: true, alt: false, boost: true })
  expect(first.yaw).toBeGreaterThan(0)
  expect(first.pitch).toBeGreaterThan(0)
  sample()
  expect(action).toHaveBeenCalledExactlyOnceWith('use')
  pad.buttons[2].pressed = false
  sample()
  pad.buttons[2].pressed = true
  sample()
  expect(action).toHaveBeenCalledTimes(2)
})

it('verbraucht Maussignale einmal und verwirft gedrückte Tasten bei Pause', () => {
  vi.stubGlobal('navigator', {})
  const controls = new Controls()
  controls.pressed.add('KeyW')
  controls.dx = 40
  controls.dy = -25
  const sample = () => controls.sample(defaults(), 1 / 90, vi.fn())
  const first = sample()
  expect(first.yaw).toBeGreaterThan(0)
  expect(first.pitch).toBeGreaterThan(0)
  const held = sample()
  expect(held).toMatchObject({ yaw: 0, z: 1 })
  expect(held.pitch).toBeCloseTo(0)
  controls.clear()
  expect(sample().z).toBe(0)
})
