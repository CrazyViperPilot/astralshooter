import {
  BoxGeometry,
  CanvasTexture,
  Color,
  Group,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  PointLight,
  SRGBColorSpace,
  TorusGeometry,
  Vector3,
} from 'three'
import type { Settings, State } from '../../core/types'
import { bake, box, footprint, glow, loft, mesh, metal, rod } from './kit'

export class Cockpit {
  readonly root = new Group()
  private readonly fixture = new Group()
  private readonly frame = new Group()
  private readonly instruments = new Group()
  private readonly barrels = new Group()
  private readonly upgrades = new Group()
  private readonly fill: InstancedMesh
  private readonly warning: MeshBasicMaterial
  private readonly target: MeshBasicMaterial
  private readonly statusLights: MeshBasicMaterial[] = []
  private readonly matrix = new Matrix4()
  private readonly last = new Vector3()
  private readonly local = new Vector3()
  private readonly color = new Color()
  private readonly labelTextures: CanvasTexture[] = []
  private readonly tint: MeshBasicMaterial
  private readonly flash: PointLight
  private readonly recharge = new Group()
  private alert = 0
  private muzzle = 0
  private recoil = 0
  private spin = 0
  private centered = false

  constructor(
    private readonly camera: PerspectiveCamera,
    private readonly options: Settings,
  ) {
    const graphite = metal(0x293848, 0.58, 0.48)
    const black = metal(0x131e2c, 0.47, 0.59)
    const shell = metal(0x607887, 0.63, 0.37)
    const gunmetal = metal(0x383e41, 0.67, 0.48)
    const orange = metal(0xa34d24, 0.45, 0.54)
    const trim = glow(0x1596bc, 1.21)
    const white = glow(0x73c4d1, 1.0)
    const amber = glow(0xc87c3a, 1.18)

    this.root.add(this.fixture)
    camera.add(this.root)
    this.fixture.add(this.frame, this.instruments, this.barrels, this.upgrades, this.recharge)
    this.flash = new PointLight(0x81d8f6, 0, 3, 1.8)
    this.flash.position.set(0, -0.12, -0.77)
    this.fixture.add(this.flash)
    const ambient = new PointLight(0x8dbbda, 0.23 * 0.18 ** 1.6, 3.2 * 0.18, 1.6)
    ambient.position.set(0, 0, -0.62)
    this.fixture.add(ambient)
    const worklight = new PointLight(0xe39261, 0.095 * 0.18 ** 1.7, 2.0 * 0.18, 1.7)
    worklight.position.set(-0.37, -0.22, -0.8)
    this.fixture.add(worklight)

    for (const side of [-1, 1]) {
      const px = (value: number) => value * side
      footprint(
        this.frame,
        black,
        side,
        [
          [0.13, -1.03, -1.83],
          [0.13, -1.12, -0.91],
          [1.68, -1.13, -0.83],
          [2.57, -1.09, -1.03],
          [2.76, -0.85, -1.9],
          [1.72, -0.83, -2.16],
          [0.73, -0.92, -2.07],
        ],
        0.18,
      )
      footprint(
        this.frame,
        graphite,
        side,
        [
          [0.2, -0.996, -1.8],
          [0.36, -1.087, -1.1],
          [1.72, -1.05, -0.91],
          [2.16, -0.98, -1.13],
          [2.35, -0.84, -1.79],
          [1.72, -0.8, -2.11],
          [0.82, -0.907, -2.02],
        ],
        0.095,
        black,
      )
      footprint(
        this.frame,
        shell,
        side,
        [
          [1.14, -0.877, -2.09],
          [1.21, -0.934, -1.77],
          [1.66, -0.892, -1.61],
          [2.21, -0.827, -1.69],
          [2.48, -0.829, -1.87],
          [1.66, -0.774, -2.16],
        ],
        0.083,
        graphite,
      )
      footprint(
        this.frame,
        gunmetal,
        side,
        [
          [1.19, -0.963, -1.68],
          [1.21, -1.026, -1.24],
          [1.65, -1.022, -1.15],
          [2.01, -0.954, -1.29],
          [2.11, -0.895, -1.61],
          [1.67, -0.921, -1.55],
        ],
        0.091,
        black,
      )
      rod(this.frame, black, [px(0.36), -1.1, -1.1], [px(0.24), -0.978, -1.77], 0.058)
      rod(this.frame, shell, [px(0.26), -0.969, -1.76], [px(0.88), -0.876, -2.05], 0.047)
      rod(this.frame, shell, [px(0.88), -0.876, -2.05], [px(1.63), -0.768, -2.17], 0.044)
      rod(this.frame, shell, [px(1.63), -0.768, -2.17], [px(2.4), -0.666, -2.32], 0.055)
      rod(this.frame, trim, [px(0.73), -0.896, -1.98], [px(1.26), -0.83, -2.072], 0.012)
      rod(this.frame, white, [px(1.93), -0.716, -2.22], [px(2.24), -0.674, -2.294], 0.014)
      rod(this.frame, graphite, [px(2.4), -0.7, -2.32], [px(2.37), 0.19, -1.93], 0.071)
      rod(this.frame, shell, [px(2.37), 0.19, -1.93], [px(1.66), 1.01, -1.62], 0.055)
      rod(this.frame, black, [px(2.41), 0.17, -1.94], [px(1.7), 1.01, -1.58], 0.034)
      rod(this.frame, trim, [px(2.36), 0.215, -1.918], [px(2.12), 0.47, -1.82], 0.009)
      rod(this.frame, orange, [px(2.34), 0.204, -1.89], [px(2.16), 0.388, -1.81], 0.018)

      for (let i = 0; i < 7; i++) {
        const part = box(
          this.frame,
          black,
          px(1.77 + 0.058 * i),
          -0.876 + 0.007 * i,
          -1.687 + 0.004 * i,
          0.034,
          0.032,
          0.15,
        )
        part.rotation.y = side * -0.18
      }
      for (let i = 0; i < 4; i++) {
        const switchBase = box(
          this.frame,
          black,
          px(1.5 + 0.121 * i),
          -0.94 + 0.012 * i,
          -1.43,
          0.079,
          0.062,
          0.069,
        )
        switchBase.rotation.z = side * 0.14
        box(
          this.frame,
          i % 3 ? shell : orange,
          px(1.5 + 0.121 * i),
          -0.904 + 0.012 * i,
          -1.436,
          0.043,
          0.055,
          0.029,
        ).rotation.x = 0.27
        const status = new MeshBasicMaterial({ color: i % 3 ? 0x348eae : 0xe9a052 })
        this.statusLights.push(status)
        box(this.instruments, status, px(1.5 + 0.121 * i), -0.909 + 0.012 * i, -1.509, 0.045, 0.011, 0.026)
      }
      box(this.frame, graphite, px(1.14), -0.954, -1.419, 0.15, 0.12, 0.29).rotation.x = -0.2
      box(this.frame, amber, px(1.14), -0.882, -1.447, 0.087, 0.016, 0.081).rotation.x = -0.2
      const weapon = new Group()
      weapon.position.set(px(0.6), -0.933, -1.47)
      this.barrels.add(weapon)
      loft(weapon, black, [
        [-0.68, 0.105, 0.05, -0.09],
        [-0.44, 0.151, 0.078, -0.084],
        [0.28, 0.165, 0.099, -0.078],
      ])
      loft(weapon, shell, [
        [-0.66, 0.115, 0.084, 0.056],
        [-0.34, 0.143, 0.093, 0.051],
        [0.17, 0.145, 0.111, 0.066],
      ])
      for (const x of [-0.055, 0.055]) rod(weapon, gunmetal, [x, 0.038, -0.83], [x, 0.043, -0.29], 0.021)
      box(weapon, trim, 0, 0.112, -0.065, 0.09, 0.015, 0.27)
      rod(this.upgrades, orange, [px(0.72), -0.825, -1.61], [px(0.72), -0.85, -2.07], 0.029)
      box(this.upgrades, amber, px(0.72), -0.823, -1.72, 0.062, 0.025, 0.089)
    }

    loft(this.frame, graphite, [
      [-2.125, 0.26, -0.953, -1.05],
      [-1.88, 0.42, -0.94, -1.11],
      [-1.04, 0.36, -1.109, -1.28],
    ])
    box(this.frame, black, 0, -0.967, -1.8, 0.54, 0.067, 0.41).rotation.x = -0.2
    this.warning = new MeshBasicMaterial({ color: 0x913820 })
    for (const x of [-0.1, 0.1])
      box(this.instruments, this.warning, x, -0.926, -1.883, 0.127, 0.018, 0.075).rotation.x = -0.23
    this.target = new MeshBasicMaterial({
      color: 0x437c89,
      transparent: true,
      opacity: 0.63,
      depthWrite: false,
    })
    const reticle = mesh(
      this.recharge,
      new TorusGeometry(0.091, 0.009, 4, 20, Math.PI * 1.71),
      this.target,
      0,
      -0.683,
      -1.65,
    )
    reticle.rotation.z = 0.3
    for (const x of [-0.132, 0.132]) box(this.recharge, this.target, x, -0.679, -1.65, 0.041, 0.012, 0.012)
    this.tint = new MeshBasicMaterial({ color: 0xf62d19, transparent: true, opacity: 0, depthWrite: false })
    const screen = mesh(this.instruments, new PlaneGeometry(4.5, 1.5), this.tint, 0, -1.22, -1.57)
    screen.renderOrder = 20

    const gauges = new Group()
    for (const x of [-0.84, -0.445, 0.445, 0.84]) {
      const casing = box(gauges, black, x, -0.837, -1.71, 0.348, 0.146, 0.066)
      casing.rotation.x = -0.05
      const backing = box(gauges, graphite, x, -0.837, -1.675, 0.312, 0.116, 0.018)
      backing.rotation.x = -0.05
      box(gauges, shell, x, -0.907, -1.676, 0.342, 0.013, 0.028)
    }
    this.instruments.add(bake(gauges))
    this.fill = new InstancedMesh(new BoxGeometry(0.028, 0.039, 0.005), new MeshBasicMaterial(), 36)
    this.fill.frustumCulled = false
    this.instruments.add(this.fill)
    if (typeof document !== 'undefined') {
      this.label(-0.84, 'SCHILD', '#77dec7')
      this.label(-0.445, 'ENERGIE', '#86c9ee')
      this.label(0.445, 'MUNITION', '#e7aa68')
      this.label(0.84, 'SCHUB', '#83ccd9')
    }
    bake(this.frame)
    bake(this.upgrades)
    for (const weapon of this.barrels.children) bake(weapon as Group)
  }

  private label(x: number, title: string, color: string) {
    const canvas = document.createElement('canvas')
    canvas.width = 120
    canvas.height = 24
    const draw = canvas.getContext('2d')
    if (!draw) return
    draw.fillStyle = color
    draw.font = 'bold 18px monospace'
    draw.textBaseline = 'middle'
    draw.textAlign = 'center'
    draw.fillText(title, 60, 12)
    const texture = new CanvasTexture(canvas)
    texture.colorSpace = SRGBColorSpace
    this.labelTextures.push(texture)
    mesh(
      this.instruments,
      new PlaneGeometry(0.3, 0.055),
      new MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false }),
      x,
      -0.811,
      -1.658,
    )
  }

  update(state: State, dt: number) {
    this.root.visible = this.options.cockpit
    if (!this.root.visible) return
    const { player } = state
    const perspective = Math.tan((this.camera.fov * Math.PI) / 360)
    // Keep the entire visor inside the collision sphere, including in narrow shafts.
    this.root.scale.set((perspective * this.camera.aspect) / 1.35, perspective / 0.79, 1).multiplyScalar(0.18)
    this.local.copy(player.v).applyQuaternion(this.camera.quaternion.clone().invert())
    if (!this.centered) {
      this.last.copy(this.local)
      this.centered = true
    }
    const blend = 1 - Math.exp(-7 * dt)
    const sway = this.options.shake ? 1 : 0.35
    const lateral = Math.max(-0.042, Math.min(0.042, (this.last.x - this.local.x) * 0.007)) * sway
    const vertical = Math.max(-0.034, Math.min(0.034, (this.last.y - this.local.y) * 0.006)) * sway
    this.fixture.position.x += (lateral - this.fixture.position.x) * blend
    this.fixture.position.y += (vertical - this.fixture.position.y) * blend
    this.fixture.rotation.z += (lateral * 1.1 - this.fixture.rotation.z) * blend
    this.last.lerp(this.local, 1 - Math.exp(-3.3 * dt))

    for (const event of state.events) {
      if (event.type === 'hurt' || event.type === 'shieldBreak') this.alert = 1
      if (event.type === 'fire') {
        this.muzzle = 1
        this.recoil = 1
        this.flash.color.setHex(event.id === 1 ? 0x51edb0 : event.id === 2 ? 0xffc87a : 0x78cdff)
      }
    }
    this.alert *= Math.exp(-4.2 * dt)
    this.muzzle *= Math.exp(-18 * dt)
    this.recoil *= Math.exp(-16 * dt)
    this.spin += (player.primary === 2 ? 23 * this.recoil : 0) * dt
    this.flash.intensity = this.muzzle * 1.25 * 0.18 ** 1.8
    this.barrels.position.z = this.recoil * 0.035
    for (const barrel of this.barrels.children) barrel.rotation.z = player.primary === 2 ? this.spin : 0
    this.upgrades.visible = player.upgrade > 0
    const danger = player.hull < 30 ? 0.5 + 0.5 * Math.sin(state.time * 14) : 0
    this.warning.color.setRGB(0.37 + this.alert + danger, 0.11 + danger * 0.11, 0.049)
    this.tint.opacity = this.alert * 0.29 + danger * 0.085
    this.target.color.setHex(player.lock !== -1 ? 0x78ffc2 : player.charge > 0.01 ? 0xffad6b : 0x4a8292)
    this.recharge.scale.setScalar(1 + 0.24 * player.charge)
    this.recharge.position.y = 0.683 * (this.recharge.scale.y - 1)
    this.recharge.position.z = 1.65 * (this.recharge.scale.z - 1)
    for (let i = 0; i < this.statusLights.length; i++) {
      const flicker = ((Math.sin(state.time * (3 + i) + i * 4) + 1) * 0.22 + 0.56) * (1 - this.alert * 0.4)
      this.statusLights[i].color.setRGB(
        i % 3 ? 0.13 : 0.78,
        (i % 3 ? 0.59 : 0.38) * flicker,
        (i % 3 ? 0.81 : 0.11) * flicker,
      )
    }

    const metrics = [
      player.shield * 0.01,
      player.energy * 0.01,
      player.primary === 2 ? player.ammo * 0.01 : (player.rockets[player.secondary] ?? 0) / 9,
      player.boost * 0.01,
    ]
    const positions = [-0.84, -0.445, 0.445, 0.84]
    const colors = [0x60efc1, 0x68c8ff, 0xffbd70, 0x7be6ed]
    for (let gauge = 0; gauge < metrics.length; gauge++) {
      for (let tick = 0; tick < 9; tick++) {
        const instance = gauge * 9 + tick
        this.matrix.makeTranslation(positions[gauge] - 0.128 + tick * 0.032, -0.861, -1.656)
        this.fill.setMatrixAt(instance, this.matrix)
        this.color.setHex(tick < metrics[gauge] * 9 ? colors[gauge] : 0x1d3039)
        this.fill.setColorAt(instance, this.color)
      }
    }
    this.fill.instanceMatrix.needsUpdate = true
    if (this.fill.instanceColor) this.fill.instanceColor.needsUpdate = true
  }

  dispose() {
    for (const texture of this.labelTextures) texture.dispose()
  }
}
