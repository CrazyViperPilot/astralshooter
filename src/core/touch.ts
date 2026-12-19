import type { Input } from './types'

const axis = (n = 0) => (Math.sign(n) * Math.max(0, Math.abs(n) - 0.16)) / 0.84
export class Touch {
  private held = new Set<string>()
  private turned = false
  read(sources: Iterable<Pick<XRInputSource, 'handedness' | 'gamepad'>>, dt: number, comfort: boolean) {
    let l: Gamepad | undefined, r: Gamepad | undefined
    for (const src of sources) {
      if (!src.gamepad) continue
      if (src.handedness === 'left') l = src.gamepad
      if (src.handedness === 'right') r = src.gamepad
    }
    const down = (pad: Gamepad | undefined, i: number) => !!pad?.buttons[i]?.pressed
    const edge = (key: string, on: boolean) => {
      const pressed = on && !this.held.has(key)
      if (on) this.held.add(key)
      else this.held.delete(key)
      return pressed
    }
    const stick = axis(r?.axes[2])
    let yaw = stick * dt * 1.8
    if (comfort) {
      yaw = !this.turned && Math.abs(stick) > 0.65 ? (Math.sign(stick) * Math.PI) / 8 : 0
      if (yaw) this.turned = true
      if (Math.abs(stick) < 0.25) this.turned = false
    }
    const up = down(r, 1),
      downward = down(l, 1)
    const input: Input = {
      x: axis(l?.axes[2]),
      z: -axis(l?.axes[3]),
      y: Number(up) - Number(downward),
      yaw,
      pitch: -axis(r?.axes[3]) * dt * (comfort ? 0.88 : 1.55),
      roll: (Number(down(l, 4)) - Number(down(l, 5))) * (comfort ? 0.4 : 1),
      boost: up && downward,
      fire: down(r, 0),
      alt: down(l, 0),
      use: edge('a', down(r, 4)),
    }
    return {
      input,
      connected: !!l && !!r,
      pause: edge('pause', down(l, 3)),
      cycle: edge('primary', down(r, 3)),
      missile: edge('b', down(r, 5)),
      center: edge('x', down(l, 4)),
      mode: edge('y', down(l, 5)),
    }
  }
}
