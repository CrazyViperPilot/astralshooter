import { expect, it } from 'vitest'
import { Touch } from '../../src/core/touch'
function pads() {
  const device = () => ({
    axes: [0, 0, 0, 0],
    buttons: Array.from({ length: 6 }, () => ({ pressed: false })),
  })
  const left = device(),
    right = device(),
    touch = new Touch()
  const sample = (comfort = true) =>
    touch.read(
      [
        { handedness: 'right', gamepad: right as unknown as Gamepad },
        { handedness: 'left', gamepad: left as unknown as Gamepad },
      ],
      1 / 90,
      comfort,
    )
  return { left, right, touch, sample }
}
it('ordnet Hand, Achsen und Abzüge unabhängig von der Reihenfolge zu', () => {
  const { left, right, sample, touch } = pads()
  left.axes = [0, 0, 1, -1]
  right.axes = [0, 0, -1, -1]
  left.buttons[4].pressed = true
  right.buttons[0].pressed = true
  right.buttons[1].pressed = true
  expect(sample().input).toMatchObject({ x: 1, y: 1, z: 1, fire: true, alt: false, roll: 0.4 })
  left.buttons[1].pressed = true
  expect(sample().input).toMatchObject({ y: 0, boost: true })
  expect(sample(false).input.pitch).toBeGreaterThan(0)
  expect(touch.read([], 1 / 90, true).connected).toBe(false)
})
it.each([true, false])('dreht beide Achsen stufenlos und gleich schnell bei Komfort %s', (comfort) => {
  const { right, sample } = pads()
  for (const x of [0.05, 0.3, 0.7, 1, 1, -1, -1, -0.5, 0]) {
    right.axes[2] = x
    right.axes[3] = -x
    const { yaw, pitch } = sample(comfort).input
    expect(yaw).toBeCloseTo(pitch, 9)
    const amount = Math.sign(x) * Math.max(0, Math.abs(x) - 0.16) / 0.84
    expect(yaw).toBeCloseTo(amount * (comfort ? 0.88 : 1.55) / 90, 9)
  }
})
it('schaltet Pause, Interaktion und Waffen einmal pro Tastendruck', () => {
  const { left, right, sample } = pads()
  left.buttons[3].pressed = true
  for (const i of [3, 4, 5]) right.buttons[i].pressed = true
  expect(sample()).toMatchObject({ pause: true, cycle: true, missile: true, input: { use: true } })
  expect(sample()).toMatchObject({ pause: false, cycle: false, missile: false, input: { use: false } })
})
