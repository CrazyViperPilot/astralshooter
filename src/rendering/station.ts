import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  Fog,
  Group,
  HemisphereLight,
  Mesh,
  MeshStandardMaterial,
  PointLight,
  Points,
  PointsMaterial,
  Vector3,
} from 'three'
import type { Scene } from 'three'
import { terrainOf } from '../core/terrain'
import type { Terrain } from '../core/terrain'
import type { Door, Level, Room, Settings, State } from '../core/types'
import { Primitives } from './station/builder'
import { caveMeshes } from './station/cave'
import type { Living } from './station/growth'
import { landmarks } from './station/landmarks'
import type { Motion } from './station/landmarks'
import { Materials, seeded } from './station/materials'
import { Rock } from './station/rock'
import { doorModel, itemModel } from './station/objects'
import type { DoorModel, ItemModel } from './station/objects'
import { makeRoom, makeTunnel, passages } from './station/shell'
import type { Passage } from './station/shell'

interface RoomModel {
  group: Group
  center: Vector3
  half: Vector3
  lights: { p: Vector3; color: Color; power: number; reach: number }[]
  motions: Motion[]
}

interface TunnelModel extends DoorModel {
  shell: Group
  passage: Passage
}

/** Farbe, Leuchtfarbe und Rauheit von Kristallen, Eis und Knospen je Thema. */
const blooms: [string, string, number][] = [
  ['#8fb7b5', '#93ead9', 0.5],
  ['#d99a35', '#ff9d1c', 0.22],
  ['#b8431a', '#ff4a12', 0.4],
  ['#a9dcf5', '#3fa9ff', 0.1],
  ['#7d8c2e', '#9fe83c', 0.32],
  ['#8a5bd8', '#d043ff', 0.16],
  ['#ffe9d2', '#ff9d4a', 0.16],
  ['#dfe6ea', '#ffc65c', 0.3],
]

const fogColors = [0x142126, 0x211c1c, 0x2b1615, 0x131e35, 0x1d2315, 0x211630, 0x3b2a20, 0x141920]
const skyColors = [0xb2d9ec, 0xb3c6d9, 0xffccb5, 0x9ecbff, 0xd3e5b7, 0xb0a9ef, 0xffe6cc, 0xe4eeff]
const groundColors = [0x7f8690, 0x968077, 0xa76b53, 0x7487ab, 0x818170, 0x786999, 0xb58c70, 0x8f8a80]

function roomLights(room: Room, theme: number, accent: string, terrain: Terrain) {
  const center = new Vector3(...room.at)
  const span = Math.min(room.size[0], room.size[2])
  const dir = room.rotation % 2 === 0 ? 2 : 0
  const side = dir === 2 ? 0 : 2
  const sign = room.rotation < 2 ? -1 : 1
  const reach = Math.min(42, span * 0.91 + 6)
  const dark = room.decor === 'blackout' ? 0.37 : 1
  const power = (85 + span * 5.7) * dark
  const lights = []
  for (const s of [-1, 1]) {
    const p = center.clone()
    p.setComponent(dir, p.getComponent(dir) + sign * room.size[dir] * 0.265)
    p.setComponent(side, p.getComponent(side) + s * room.size[side] * 0.28)
    p.y += room.size[1] * 0.24
    lights.push({ p, color: new Color(s < 0 ? room.light : accent), power, reach })
  }
  lights.push({
    p: center.clone().add(new Vector3(0, -room.size[1] * 0.28, room.size[2] * 0.22)),
    color: new Color(theme === 3 || theme === 5 ? accent : room.light),
    power: power * 0.46,
    reach,
  })
  // Im gewölbten Raum dürfen Lichter nicht hinter der Wand sitzen.
  for (const { p } of lights) for (let i = 0; i < 12 && terrain.at(p) < 2; i++) p.lerp(center, 0.12)
  return lights
}

function contains(p: Vector3, center: Vector3, half: Vector3) {
  return (
    Math.abs(p.x - center.x) <= half.x &&
    Math.abs(p.y - center.y) <= half.y &&
    Math.abs(p.z - center.z) <= half.z
  )
}

function nearPassage(p: Vector3, passage: Passage, slack: number) {
  if (
    Math.abs(p.getComponent(passage.direction) - passage.center.getComponent(passage.direction)) >
    passage.start.distanceTo(passage.end) * 0.5 + 0.05
  )
    return false
  for (let i = 0; i < 3; i++) {
    if (
      i !== passage.direction &&
      Math.abs(p.getComponent(i) - passage.center.getComponent(i)) > 4.05 + slack
    )
      return false
  }
  return true
}

function dustMap() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 32
  const ctx = canvas.getContext('2d')
  if (ctx) {
    const halo = ctx.createRadialGradient(16, 16, 0, 16, 16, 16)
    halo.addColorStop(0, 'rgba(255,255,255,.92)')
    halo.addColorStop(0.24, 'rgba(255,255,255,.43)')
    halo.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = halo
    ctx.fillRect(0, 0, 32, 32)
  }
  return new CanvasTexture(canvas)
}

export class Station {
  private readonly group = new Group()
  private readonly rooms: RoomModel[]
  private readonly tunnels: TunnelModel[]
  private readonly items: ItemModel[]
  private readonly lighting: PointLight[]
  private readonly materials: Materials
  private readonly rock: Rock
  private readonly pulse: MeshStandardMaterial
  private readonly slack: number[]
  private readonly fog: Fog
  private readonly previousFog: Scene['fog']
  private readonly visibility: Uint8Array
  private readonly adjacent: number[][]
  private readonly aperture: Uint8Array
  private readonly particles?: PointsMaterial
  private room = -1
  private tunnel = -1
  private time = 0

  constructor(
    private readonly scene: Scene,
    private readonly level: Level,
    options: Settings,
  ) {
    const theme = level.theme
    this.materials = new Materials(theme, options.quality)
    this.rock = new Rock(theme, options.quality)
    const terrain = terrainOf(level)
    const cave = caveMeshes(terrain, level)
    const [bud, budGlow, budRough] = blooms[theme] ?? blooms[0]
    this.pulse = this.materials.own(
      new MeshStandardMaterial({
        color: budGlow,
        emissive: budGlow,
        emissiveIntensity: 1.5,
        roughness: 0.4,
        vertexColors: true,
      }),
    )
    const living: Living = {
      rock: this.rock,
      pulse: this.pulse,
      bloom: this.materials.own(
        new MeshStandardMaterial({
          color: bud,
          emissive: budGlow,
          emissiveIntensity: 0.16,
          roughness: budRough,
          metalness: 0.08,
          vertexColors: true,
        }),
      ),
    }
    const primitives = new Primitives()
    const links = passages(level)
    this.visibility = new Uint8Array(level.rooms.length)
    this.aperture = new Uint8Array(links.length)
    this.adjacent = level.rooms.map(() => [])
    this.previousFog = scene.fog
    this.fog = new Fog(fogColors[theme] ?? fogColors[0], 19, 115)
    scene.fog = this.fog
    scene.add(this.group)
    this.group.add(
      new HemisphereLight(
        skyColors[theme] ?? skyColors[0],
        groundColors[theme] ?? groundColors[0],
        terrain.flat ? 2.2 : 1.8,
      ),
    )
    this.lighting = Array.from(
      { length: options.quality === 0 ? 2 : 3 },
      () => new PointLight(0xffffff, 0, 32, 2),
    )
    this.group.add(...this.lighting)
    if (options.quality >= 1 && options.particles > 0) {
      this.particles = new PointsMaterial({
        map: dustMap(),
        color: this.materials.palette.lamp,
        size: 0.082,
        transparent: true,
        opacity: 0.32,
        blending: AdditiveBlending,
        depthWrite: false,
      })
    }
    this.rooms = level.rooms.map((room, index) => {
      const { group, builder } = makeRoom(
        primitives,
        this.materials,
        living,
        terrain,
        level,
        index,
        links,
        options.quality,
      )
      const motions: Motion[] = []
      landmarks(builder, primitives, this.materials, room, theme, index, group, motions, terrain.inset)
      builder.finish(group)
      group.add(new Mesh(cave.rooms[index], this.rock.material))
      if (this.particles) this.addDust(room, group, index, options.particles)
      this.group.add(group)
      return {
        group,
        motions,
        center: new Vector3(...room.at),
        half: new Vector3(...room.size).multiplyScalar(0.5),
        lights: roomLights(room, theme, this.materials.palette.accent, terrain),
      }
    })
    this.slack = links.map((_, index) => terrain.tunnels.find((t) => t.link === index)?.slack ?? 0)
    this.tunnels = links.map((passage, index) => {
      this.adjacent[passage.first].push(index)
      this.adjacent[passage.second].push(index)
      const at = terrain.tunnels.findIndex((tunnel) => tunnel.link === index)
      const shell = makeTunnel(
        primitives,
        this.materials,
        living,
        terrain,
        terrain.tunnels[at],
        options.quality,
      )
      if (at >= 0) shell.add(new Mesh(cave.tunnels[at], this.rock.material))
      const model = doorModel(primitives, this.materials, passage)
      this.group.add(shell, model.group)
      return { ...model, shell, passage }
    })
    this.items = level.items.map((item) => {
      const p = new Vector3(...item.at)
      const owner = this.findRoom(p)
      const model = itemModel(primitives, this.materials, item, owner)
      this.group.add(model.group)
      return model
    })
    primitives.dispose()
    this.updateArea(new Vector3(...level.start), undefined, true)
  }

  private addDust(room: Room, group: Group, index: number, density: number) {
    const rand = seeded(1613 + index * 237)
    const count = Math.floor(Math.min(130, 20 + room.size[0] * 2) * density)
    const positions = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) {
      for (let a = 0; a < 3; a++)
        positions[i * 3 + a] = room.at[a] + (rand() - 0.5) * Math.max(1, room.size[a] - 1.5)
    }
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new BufferAttribute(positions, 3))
    group.add(new Points(geometry, this.particles))
  }

  private findRoom(p: Vector3) {
    return this.rooms.findIndex((room) => contains(p, room.center, room.half))
  }

  private updateArea(p: Vector3, doors?: Door[], initialize = false) {
    const room = this.findRoom(p)
    const tunnel =
      room === -1 ? this.tunnels.findIndex((model, i) => nearPassage(p, model.passage, this.slack[i])) : -1
    let changed = initialize || room !== this.room || tunnel !== this.tunnel
    for (let i = 0; i < this.tunnels.length; i++) {
      const passable = !this.tunnels[i].passage.link.door || (doors?.[i]?.open ?? 0) > 0.012
      if (Boolean(this.aperture[i]) !== passable) {
        this.aperture[i] = Number(passable)
        changed = true
      }
    }
    if (!changed) return
    this.room = room
    this.tunnel = tunnel
    const here = tunnel < 0 ? undefined : this.tunnels[tunnel].passage
    const active = here ? [here.first, here.second] : room >= 0 ? [room] : []
    this.visibility.fill(active.length === 0 ? 1 : 0)
    for (const index of active) {
      this.visibility[index] = 2
      for (const edge of this.adjacent[index]) {
        if (!this.aperture[edge]) continue
        const { first, second } = this.tunnels[edge].passage
        const other = first === index ? second : first
        this.visibility[other] = Math.max(1, this.visibility[other])
      }
    }
    for (let i = 0; i < this.rooms.length; i++) this.rooms[i].group.visible = Boolean(this.visibility[i])
    for (const model of this.tunnels) {
      const { first, second } = model.passage
      const visible = Boolean(this.visibility[first] || this.visibility[second])
      model.shell.visible = model.group.visible = visible
    }
    const destination = this.rooms[room >= 0 ? room : (here?.first ?? 0)]
    if (initialize && destination) {
      for (const [i, light] of this.lighting.entries()) {
        const sample = destination.lights[i]
        light.position.copy(sample.p)
        light.color.copy(sample.color)
        light.intensity = sample.power
        light.distance = sample.reach
      }
    }
  }

  readonly visibleAt = (p: Vector3) => {
    const room = this.findRoom(p)
    return room < 0 || Boolean(this.visibility[room])
  }

  update(s: State, dt: number) {
    this.time += dt
    this.rock.update(this.time, s.escape > 0)
    this.pulse.emissiveIntensity = 1.25 + 0.75 * Math.sin(this.time * 2.1)
    const { p } = s.player
    this.updateArea(p, s.doors)
    const target = this.room >= 0 ? this.room : this.tunnel >= 0 ? this.tunnels[this.tunnel].passage.first : 0
    const lightRoom = this.rooms[target]
    if (lightRoom) {
      const mix = 1 - Math.exp(-dt * 5)
      for (let i = 0; i < this.lighting.length; i++) {
        const light = this.lighting[i]
        const sample = lightRoom.lights[i]
        light.position.lerp(sample.p, mix)
        light.color.lerp(sample.color, mix)
        if (s.escape > 0 && i !== 1) light.color.lerp(this.materials.red.color, mix * 2)
        light.distance += (sample.reach - light.distance) * mix
        const flicker =
          this.level.rooms[target].decor === 'blackout' &&
          Math.sin(this.time * 5.1 + i) * Math.cos(this.time * 2.7) > 0.49
            ? 0.18
            : 1
        const base =
          sample.power *
          flicker *
          (s.escape > 0
            ? 0.8 + Math.sin(this.time * 10 + i) * 0.18
            : 0.98 + Math.sin(this.time * 0.63 + i) * 0.025)
        light.intensity += (base - light.intensity) * mix
      }
    }
    for (const room of this.rooms) {
      if (!room.group.visible) continue
      for (const rotor of room.motions) rotor.object.rotation.z = this.time * rotor.speed + rotor.phase
    }
    for (let i = 0; i < this.tunnels.length; i++) {
      const door = this.tunnels[i]
      if (!door.group.visible || !door.slabs.length) continue
      const travel = (s.doors[i]?.open ?? 0) * 8
      for (let j = 0; j < door.slabs.length; j++) {
        const slab = door.slabs[j]
        const bottom = j * 2 - 4 + travel
        const top = Math.min(4, bottom + 2)
        slab.visible = bottom < 3.998
        if (!slab.visible) continue
        slab.position.y = (bottom + top) * 0.5
        slab.scale.y = (top - bottom) * 0.5
      }
    }
    for (let i = 0; i < this.items.length; i++) {
      const model = this.items[i]
      const item = s.items[i]
      if (!item) {
        model.group.visible = false
        continue
      }
      const installed =
        model.type === 'terminal' ||
        model.type === 'machine' ||
        model.type === 'charger' ||
        model.type === 'workshop'
      const keep = installed || !item.used
      model.group.visible =
        keep &&
        item.hp > 0 &&
        (model.owner < 0 ? item.p.distanceToSquared(p) < 1600 : Boolean(this.visibility[model.owner]))
      if (!model.group.visible) continue
      model.active.visible = !item.used || model.type === 'charger' || model.type === 'workshop'
      model.spent.visible = installed && !model.active.visible
      model.group.position.copy(item.p)
      model.group.position.y += Math.sin(this.time * 2.7 + i * 0.89) * model.bob
      model.group.rotation.y = this.time * model.spin
    }
  }

  dispose() {
    this.scene.remove(this.group)
    if (this.scene.fog === this.fog) this.scene.fog = this.previousFog
    this.group.traverse((object) => {
      if (object instanceof Mesh || object instanceof Points) object.geometry.dispose()
    })
    this.particles?.map?.dispose()
    this.particles?.dispose()
    this.materials.dispose()
    this.rock.dispose()
  }
}
