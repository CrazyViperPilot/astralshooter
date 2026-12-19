import {
  BoxGeometry, CanvasTexture, Color, Group, InstancedMesh, Matrix4, MeshBasicMaterial, PerspectiveCamera,
  PlaneGeometry, PointLight, SRGBColorSpace, TorusGeometry, Vector3,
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

  constructor(private readonly camera: PerspectiveCamera, private readonly options: Settings) {
    const graphite = metal(0x293848, .58, .48)
    const black = metal(0x131e2c, .47, .59)
    const shell = metal(0x607887, .63, .37)
    const gunmetal = metal(0x383e41, .67, .48)
    const orange = metal(0xa34d24, .45, .54)
    const trim = glow(0x1596bc, 1.21)
    const white = glow(0x73c4d1, 1.0)
    const amber = glow(0xc87c3a, 1.18)

    this.root.add(this.fixture)
    camera.add(this.root)
    this.fixture.add(this.frame, this.instruments, this.barrels, this.upgrades, this.recharge)
    this.flash = new PointLight(0x81d8f6, 0, 3, 1.8)
    this.flash.position.set(0, -.12, -.77)
    this.fixture.add(this.flash)
    const ambient = new PointLight(0x8dbbda, .23, 3.2, 1.6)
    ambient.position.set(0, 0, -.62)
    this.fixture.add(ambient)
    const worklight = new PointLight(0xe39261, .095, 2.0, 1.7)
    worklight.position.set(-.37, -.22, -.8)
    this.fixture.add(worklight)

    for (const side of [-1, 1]) {
      const px = (value: number) => value * side
      footprint(this.frame, black, side, [[.13,-1.03,-1.83],[.13,-1.12,-.91],[1.68,-1.13,-.83],
        [2.57,-1.09,-1.03],[2.76,-.85,-1.9],[1.72,-.83,-2.16],[.73,-.92,-2.07]], .18)
      footprint(this.frame, graphite, side, [[.20,-.996,-1.80],[.36,-1.087,-1.10],[1.72,-1.05,-.91],
        [2.16,-.98,-1.13],[2.35,-.84,-1.79],[1.72,-.80,-2.11],[.82,-.907,-2.02]], .095, black)
      footprint(this.frame, shell, side, [[1.14,-.877,-2.09],[1.21,-.934,-1.77],[1.66,-.892,-1.61],[2.21,-.827,-1.69],
        [2.48,-.829,-1.87],[1.66,-.774,-2.16]], .083, graphite)
      footprint(this.frame, gunmetal, side, [[1.19,-.963,-1.68],[1.21,-1.026,-1.24],[1.65,-1.022,-1.15],
        [2.01,-.954,-1.29],[2.11,-.895,-1.61],[1.67,-.921,-1.55]], .091, black)
      rod(this.frame, black, [px(.36),-1.10,-1.10],[px(.24),-.978,-1.77], .058)
      rod(this.frame, shell, [px(.26),-.969,-1.76],[px(.88),-.876,-2.05], .047)
      rod(this.frame, shell, [px(.88),-.876,-2.05],[px(1.63),-.768,-2.17], .044)
      rod(this.frame, shell, [px(1.63),-.768,-2.17],[px(2.40),-.666,-2.32], .055)
      rod(this.frame, trim, [px(.73),-.896,-1.98],[px(1.26),-.83,-2.072], .012)
      rod(this.frame, white, [px(1.93),-.716,-2.22],[px(2.24),-.674,-2.294], .014)
      rod(this.frame, graphite, [px(2.40),-.70,-2.32],[px(2.37),.19,-1.93], .071)
      rod(this.frame, shell, [px(2.37),.19,-1.93],[px(1.66),1.01,-1.62], .055)
      rod(this.frame, black, [px(2.41),.17,-1.94],[px(1.70),1.01,-1.58], .034)
      rod(this.frame, trim, [px(2.36),.215,-1.918],[px(2.12),.47,-1.82], .009)
      rod(this.frame, orange, [px(2.34),.204,-1.89],[px(2.16),.388,-1.81], .018)

      for (let i = 0; i < 7; i++) {
        const part = box(this.frame, black, px(1.77 + .058 * i), -.876 + .007 * i, -1.687 + .004 * i, .034, .032, .15)
        part.rotation.y = side * -.18
      }
      for (let i = 0; i < 4; i++) {
        const switchBase = box(this.frame, black, px(1.50 + .121 * i), -.940 + .012 * i, -1.43, .079, .062, .069)
        switchBase.rotation.z = side * .14
        box(this.frame, i % 3 ? shell : orange, px(1.50 + .121 * i), -.904 + .012 * i, -1.436, .043, .055, .029).rotation.x = .27
        const status = new MeshBasicMaterial({ color: i % 3 ? 0x348eae : 0xe9a052 })
        this.statusLights.push(status)
        box(this.instruments, status, px(1.50 + .121 * i), -.909 + .012 * i, -1.509, .045, .011, .026)
      }
      box(this.frame, graphite, px(1.14), -.954, -1.419, .15, .12, .29).rotation.x = -.20
      box(this.frame, amber, px(1.14), -.882, -1.447, .087, .016, .081).rotation.x = -.20
      const weapon = new Group()
      weapon.position.set(px(.60), -.933, -1.47)
      this.barrels.add(weapon)
      loft(weapon, black, [[-.68,.105,.05,-.09],[-.44,.151,.078,-.084],[.28,.165,.099,-.078]])
      loft(weapon, shell, [[-.66,.115,.084,.056],[-.34,.143,.093,.051],[.17,.145,.111,.066]])
      for (const x of [-.055, .055]) rod(weapon, gunmetal, [x,.038,-.83],[x,.043,-.29],.021)
      box(weapon, trim, 0,.112,-.065,.09,.015,.27)
      rod(this.upgrades, orange, [px(.72),-.825,-1.61], [px(.72),-.850,-2.07],.029)
      box(this.upgrades, amber, px(.72),-.823,-1.72,.062,.025,.089)
    }

    loft(this.frame, graphite, [[-2.125,.26,-.953,-1.05],[-1.88,.42,-.940,-1.11],[-1.04,.36,-1.109,-1.28]])
    box(this.frame, black, 0, -.967, -1.80, .54, .067, .41).rotation.x = -.20
    this.warning = new MeshBasicMaterial({ color: 0x913820 })
    for (const x of [-.10, .10]) box(this.instruments, this.warning, x, -.926, -1.883, .127,.018,.075).rotation.x = -.23
    this.target = new MeshBasicMaterial({ color: 0x437c89, transparent: true, opacity: .63, depthWrite: false })
    const reticle = mesh(this.recharge, new TorusGeometry(.091, .009, 4, 20, Math.PI * 1.71), this.target, 0, -.683, -1.65)
    reticle.rotation.z = .3
    for (const x of [-.132,.132]) box(this.recharge, this.target, x, -.679, -1.65, .041,.012,.012)
    this.tint = new MeshBasicMaterial({ color: 0xf62d19, transparent: true, opacity: 0, depthWrite: false })
    const screen = mesh(this.instruments, new PlaneGeometry(4.5, 1.5), this.tint, 0, -1.22, -1.57)
    screen.renderOrder = 20

    const gauges = new Group()
    for (const x of [-.84,-.445,.445,.84]) {
      const casing = box(gauges, black, x, -.837, -1.71, .348,.146,.066)
      casing.rotation.x = -.05
      const backing = box(gauges, graphite, x, -.837, -1.675, .312,.116,.018)
      backing.rotation.x = -.05
      box(gauges, shell, x, -.907, -1.676, .342,.013,.028)
    }
    this.instruments.add(bake(gauges))
    this.fill = new InstancedMesh(new BoxGeometry(.028,.039,.005), new MeshBasicMaterial(), 36)
    this.fill.frustumCulled = false
    this.instruments.add(this.fill)
    if (typeof document !== 'undefined') {
      this.label(-.84, 'SCHILD', '#77dec7')
      this.label(-.445, 'ENERGIE', '#86c9ee')
      this.label(.445, 'MUNITION', '#e7aa68')
      this.label(.84, 'SCHUB', '#83ccd9')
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
    mesh(this.instruments, new PlaneGeometry(.30,.055), new MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false }), x, -.811, -1.658)
  }

  update(state: State, dt: number) {
    this.root.visible = this.options.cockpit
    if (!this.root.visible) return
    const { player } = state
    const perspective = Math.tan(this.camera.fov * Math.PI / 360)
    this.root.scale.set(perspective * this.camera.aspect / 1.35, perspective / .79, 1)
    this.local.copy(player.v).applyQuaternion(this.camera.quaternion.clone().invert())
    if (!this.centered) {
      this.last.copy(this.local)
      this.centered = true
    }
    const blend = 1 - Math.exp(-7 * dt)
    const sway = this.options.shake ? 1 : .35
    const lateral = Math.max(-.042, Math.min(.042, (this.last.x - this.local.x) * .007)) * sway
    const vertical = Math.max(-.034, Math.min(.034, (this.last.y - this.local.y) * .006)) * sway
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
    this.flash.intensity = this.muzzle * 1.25
    this.barrels.position.z = this.recoil * .035
    for (const barrel of this.barrels.children) barrel.rotation.z = player.primary === 2 ? this.spin : 0
    this.upgrades.visible = player.upgrade > 0
    const danger = player.hull < 30 ? .5 + .5 * Math.sin(state.time * 14) : 0
    this.warning.color.setRGB(.37 + this.alert + danger, .11 + danger * .11, .049)
    this.tint.opacity = this.alert * .29 + danger * .085
    this.target.color.setHex(player.lock !== -1 ? 0x78ffc2 : player.charge > .01 ? 0xffad6b : 0x4a8292)
    this.recharge.scale.setScalar(1 + .24 * player.charge)
    this.recharge.position.y = .683 * (this.recharge.scale.y - 1)
    this.recharge.position.z = 1.65 * (this.recharge.scale.z - 1)
    for (let i = 0; i < this.statusLights.length; i++) {
      const flicker = ((Math.sin(state.time * (3 + i) + i * 4) + 1) * .22 + .56) * (1 - this.alert * .4)
      this.statusLights[i].color.setRGB(i % 3 ? .13 : .78, (i % 3 ? .59 : .38) * flicker, (i % 3 ? .81 : .11) * flicker)
    }

    const metrics = [player.shield * .01, player.energy * .01,
      player.primary === 2 ? player.ammo * .01 : (player.rockets[player.secondary] ?? 0) / 9, player.boost * .01]
    const positions = [-.84, -.445, .445, .84]
    const colors = [0x60efc1,0x68c8ff,0xffbd70,0x7be6ed]
    for (let gauge = 0; gauge < metrics.length; gauge++) {
      for (let tick = 0; tick < 9; tick++) {
        const instance = gauge * 9 + tick
        this.matrix.makeTranslation(positions[gauge] - .128 + tick * .032, -.861, -1.656)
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
