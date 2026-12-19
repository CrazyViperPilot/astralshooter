import type { Input, Settings } from './types'
export function keyName(code: string) {
  return (
    (
      {
        Mouse0: 'LMT',
        Mouse1: 'MMT',
        Mouse2: 'RMT',
        ControlLeft: 'Strg',
        ShiftLeft: 'Shift',
        Space: 'Leertaste',
        Escape: 'Esc',
        ArrowLeft: '←',
        ArrowRight: '→',
        ArrowUp: '↑',
        ArrowDown: '↓',
      } as Record<string, string>
    )[code] ?? code.replace(/^(Key|Digit)/, '')
  )
}
export class Controls {
  pressed = new Set<string>()
  dx = 0
  dy = 0
  use = false
  buttons: boolean[] = []
  clear() {
    this.pressed.clear()
    this.dx = this.dy = 0
    this.use = false
    this.buttons = []
  }
  sample(cfg: Settings, dt: number, action: (k: string) => void): Input {
    const held = (k: string) => Number(this.pressed.has(cfg.keys[k]))
    const pad = navigator.getGamepads?.()[0]
    function axis(i: number) {
      const x = pad?.axes[i] ?? 0
      return Math.abs(x) < 0.14 ? 0 : x
    }
    const btn = (i: number) => Number(!!pad?.buttons[i]?.pressed)
    if (pad)
      for (const [i, name] of [
        [2, 'use'],
        [3, 'cycle'],
        [1, 'missile'],
        [8, 'map'],
        [9, 'pause'],
      ] as const) {
        if (btn(i) && !this.buttons[i]) action(name)
        this.buttons[i] = !!btn(i)
      }
    const mouse = 0.0021 * cfg.sensitivity
    const out = {
      x: held('right') - held('left') + axis(0),
      y: held('up') - held('down') + btn(0) - btn(11),
      z: held('forward') - held('back') - axis(1),
      yaw:
        this.dx * mouse +
        dt * 2 * (axis(2) + Number(this.pressed.has('ArrowRight')) - Number(this.pressed.has('ArrowLeft'))),
      pitch:
        (cfg.invert ? 1 : -1) *
        (this.dy * mouse +
          dt * 2 * (axis(3) + Number(this.pressed.has('ArrowDown')) - Number(this.pressed.has('ArrowUp')))),
      roll: held('rollL') - held('rollR') + btn(4) - btn(5),
      boost: !!(held('boost') || btn(10)),
      fire: !!(held('fire') || btn(7)),
      alt: !!(held('alt') || btn(6)),
      use: this.use,
    }
    this.dx = this.dy = 0
    this.use = false
    return out
  }
}
