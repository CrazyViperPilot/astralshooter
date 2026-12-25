import { Vector3 } from 'three'
import { hash01, noise, smoothstep } from './noise'
import type { Level, Room, XYZ } from './types'

export type Box = { min: XYZ; max: XYZ }
export interface Tunnel extends Box {
  link: number
  axis: number
  /** Raumwände entlang der Gangachse in aufsteigender Richtung. */
  from: number
  to: number
  /** Beginn und Ende des freien Kerns, der in beide Räume hineinreicht. */
  start: number
  end: number
  center: XYZ
  door: boolean
  /** Seitlicher Spielraum für Windungen. */
  slack: number
}
type Pocket = { a: XYZ; b: XYZ; radius: number }
type Blob = { at: XYZ; radius: number }
/** Rechteckige Nische in Raumkoordinaten für Maschinen an der Stirnwand. */
type Niche = Box
interface Chamber extends Box {
  room: Room
  index: number
  long: number
  round: number
  pockets: Pocket[]
  blobs: Blob[]
  niches: Niche[]
}

/** Freier Radius entlang jeder Gangachse. Der größte Gegner fliegt mit 2,6 m Radius. */
export const coreRadius = 3.1
const tubeRadius = 3.45
const doorRadius = 3.5
const solid = -3
const block = 16
const side = block + 1
const margin = 3

// Deutlich schneller als Math.hypot, das hier millionenfach liefe.
const length3 = (x: number, y: number, z = 0) => Math.sqrt(x * x + y * y + z * z)

const smoothMax = (a: number, b: number, k: number) => {
  const h = Math.max(0, k - Math.abs(a - b))
  return Math.max(a, b) + (h * h) / (4 * k)
}

/** Rundung der Kammern, Wandrelief und größte Einbuchtung je Umgebungsthema. */
const shapes = [
  { round: 0.12, relief: 0 },
  { round: 0.7, relief: 3.8 },
  { round: 0.5, relief: 3.5 },
  { round: 0.78, relief: 3.6 },
  { round: 0.94, relief: 2.7 },
  { round: 0.84, relief: 3.2 },
  { round: 0.62, relief: 4 },
  { round: 0.16, relief: 0 },
]

function gap(a: Box, b: Box): number {
  let distance = -Infinity
  for (let i = 0; i < 3; i++) distance = Math.max(distance, a.min[i] - b.max[i], b.min[i] - a.max[i])
  return distance
}

/** Maße der Maschinen an der Stirnwand. Grafik und Gelände nutzen dieselben Werte. */
export function machineWall(room: Room) {
  const axis = room.rotation % 2 === 0 ? 2 : 0
  const across = axis === 2 ? 0 : 2
  const width = room.size[across]
  const height = room.size[1]
  const machine = Math.min(8.5, (width - 8.8) * 0.45)
  const crowned = height >= 30 && ['smelter', 'foundry', 'singularity'].includes(room.decor)
  return {
    axis,
    across,
    sign: room.rotation < 2 ? -1 : 1,
    width,
    height,
    machine,
    offset: Math.min(width * 0.5 - machine * 0.5 - 0.4, 4.62 + machine * 0.5),
    crown: crowned ? Math.min(8.7, height * 0.205, width * 0.22) : 0,
  }
}

/**
 * Abstandsfeld einer Station. Positive Werte liegen im Freiraum und geben den Abstand zur Wand an.
 * Kollision, Sichtlinien und Höhlennetz lesen dieselben Gitterwerte.
 */
export class Terrain {
  readonly cell: number
  /** Abstand der sichtbaren Wand vom Raumquader. */
  readonly inset: number
  readonly chambers: Chamber[]
  readonly tunnels: Tunnel[]
  readonly theme: number
  /** Ebene Verkleidung statt gewachsener Wände: Außenposten und Hohe Warte. */
  readonly flat: boolean
  private readonly blocks = new Map<number, Float32Array | null>()
  private readonly shape: (typeof shapes)[number]
  private lastKey = NaN
  private last: Float32Array | null = null

  constructor(level: Level) {
    this.theme = level.theme
    this.flat = level.theme === 0 || level.theme === 7
    this.shape = shapes[level.theme] ?? shapes[1]
    let surface = 0
    for (const { size } of level.rooms)
      surface += 2 * (size[0] * size[1] + size[1] * size[2] + size[0] * size[2])
    this.cell = Math.max(1, Math.sqrt(surface / 250_000))
    this.inset = 0.6 * this.cell

    this.chambers = level.rooms.map((room, index) => {
      const half = room.size.map((size) => size / 2 - this.inset)
      const long = room.size[0] > room.size[2] ? 0 : 2
      return {
        room,
        index,
        long,
        min: room.at.map((value, i) => value - room.size[i] / 2) as XYZ,
        max: room.at.map((value, i) => value + room.size[i] / 2) as XYZ,
        round: Math.min(...half) * this.shape.round,
        pockets: [],
        blobs: [],
        niches: [],
      }
    })
    const indices = new Map(level.rooms.map((room, i) => [room.id, i]))
    this.tunnels = level.links.flatMap((link, index): Tunnel[] => {
      const a = this.chambers[indices.get(link.a) ?? -1]
      const b = this.chambers[indices.get(link.b) ?? -1]
      if (!a || !b || a === b) return []
      let axis = 0
      for (let i = 1; i < 3; i++)
        if (Math.abs(a.room.at[i] - b.room.at[i]) > Math.abs(a.room.at[axis] - b.room.at[axis])) axis = i
      const [near, far] = a.room.at[axis] < b.room.at[axis] ? [a, b] : [b, a]
      const from = near.max[axis]
      const to = far.min[axis]
      if (to < from) return []
      const center = near.room.at.map((value, i) => (value + far.room.at[i]) / 2) as XYZ
      center[axis] = (from + to) / 2
      const tight: Box = { min: center.map((v) => v - 4) as XYZ, max: center.map((v) => v + 4) as XYZ }
      tight.min[axis] = from
      tight.max[axis] = to
      return [
        {
          ...tight,
          link: index,
          axis,
          from,
          to,
          start: from - Math.min(9, near.room.size[axis] / 2),
          end: to + Math.min(9, far.room.size[axis] / 2),
          center,
          door: !!link.door,
          slack: 0,
        },
      ]
    })
    // Windungen nur so weit, wie zu fremden Räumen und Gängen Fels stehen bleibt.
    const slack = this.tunnels.map((tunnel) => {
      let free = 2.5
      for (const other of this.chambers) {
        const distance = gap(tunnel, other)
        if (distance > 1e-6) free = Math.min(free, distance - 1.5 * this.cell)
      }
      for (const other of this.tunnels)
        if (other !== tunnel) free = Math.min(free, (gap(tunnel, other) - 1.5 * this.cell) / 2)
      return Math.max(0, free)
    })
    this.tunnels.forEach((tunnel, index) => {
      tunnel.slack = slack[index]
      for (let i = 0; i < 3; i++) {
        if (i === tunnel.axis) continue
        tunnel.min[i] -= tunnel.slack
        tunnel.max[i] += tunnel.slack
      }
    })
    const keep = (at: XYZ, radius: number) => {
      const chamber = this.chambers.find((entry) =>
        at.every((value, i) => value >= entry.min[i] && value <= entry.max[i]),
      )
      if (!chamber) return
      const toward = new Vector3(...chamber.room.at).sub(new Vector3(...at))
      const b = new Vector3(...at).addScaledVector(toward, Math.min(1, 9 / Math.max(0.001, toward.length())))
      chamber.pockets.push({ a: at, b: [b.x, b.y, b.z], radius })
    }
    keep(level.start, 2.6)
    for (const item of level.items) keep(item.at, item.type === 'exit' || item.type === 'factory' ? 3.6 : 2.3)
    for (const enemy of level.enemies)
      keep(enemy.at, ['forge', 'queen', 'core', 'warden'].includes(enemy.kind) ? 3.6 : 2.2)
    this.chambers.forEach((chamber) => {
      if (!this.flat) this.carve(chamber)
      else if (this.theme === 0) this.breach(chamber)
    })
  }

  /** Außenposten: Fels bricht an Kanten und Ecken durch die Verkleidung. */
  private breach(chamber: Chamber) {
    const { room, index } = chamber
    const count = 4 + Math.floor(hash01(index, 1, 7) * 3)
    for (let i = 0; i < count; i++) {
      const at = [...room.at] as XYZ
      const flat = Math.floor(hash01(index, i, 11) * 3)
      for (let axis = 0; axis < 3; axis++) {
        const half = room.size[axis] / 2
        const value = hash01(index, i, 20 + axis)
        at[axis] +=
          axis === flat ? (value - 0.5) * room.size[axis] * 0.8 : (value < 0.5 ? -1 : 1) * (half + 0.4)
      }
      chamber.blobs.push({ at, radius: 3.8 + hash01(index, i, 31) * 3.4 })
    }
  }

  /** Hält die Maschinen an der Stirnwand frei, statt sie im Fels zu begraben. */
  private carve(chamber: Chamber) {
    const { room } = chamber
    const wall = machineWall(room)
    const add = (u: number, v0: number, v1: number, half: number) => {
      const min = [...room.at] as XYZ
      const max = [...room.at] as XYZ
      min[wall.across] += u - half
      max[wall.across] += u + half
      min[1] += v0
      max[1] += v1
      const plane = room.at[wall.axis] + wall.sign * (room.size[wall.axis] / 2)
      min[wall.axis] = wall.sign > 0 ? plane - 7 : plane + this.inset
      max[wall.axis] = wall.sign > 0 ? plane - this.inset : plane + 7
      chamber.niches.push({ min, max })
    }
    if (wall.machine >= 1.8)
      for (const s of [-1, 1])
        add(s * wall.offset, -wall.height * 0.37, wall.height * 0.27, wall.machine / 2 + 0.35)
    if (wall.crown) {
      const v = wall.height / 2 - wall.crown - 0.86
      add(0, v - wall.crown, Math.min(v + wall.crown, wall.height / 2 - 1), wall.crown * 1.02)
    }
  }

  private relief(chamber: Chamber, x: number, y: number, z: number): number {
    const { room, index } = chamber
    const seed = this.theme * 19 + 5
    const large = 0.5 + 0.62 * noise(x * 0.085, y * 0.1, z * 0.085, seed)
    const clamp = (value: number) => Math.max(0, Math.min(1, value))
    switch (this.theme) {
      case 1: {
        // Geschichteter Fels mit herausgesprengten Taschen.
        const layer = y * 0.42 + noise(x * 0.06, y * 0.06, z * 0.06, 8) * 3
        const strata = Math.abs(layer - Math.floor(layer) - 0.5) * 2
        const rough = 1 - Math.abs(noise(x * 0.19, y * 0.23, z * 0.19, seed + 1)) * 1.9
        return 1.8 * clamp(large) + 0.6 * strata * strata + 1.35 * clamp(rough)
      }
      case 2: {
        // Basaltsäulen mit gestuften Köpfen.
        const size = 3.1
        const row = Math.round(z / (size * 0.866))
        const shift = (row & 1) * 0.5
        const column = Math.round(x / size - shift)
        const dx = x / size - shift - column
        const dz = z / size - row * 0.866
        const edge = smoothstep(0.32, 0.56, length3(dx, dz))
        return 1.6 * clamp(large) + 1.9 * hash01(column, row, y > room.at[1] ? 1 : 0, 3) * (1 - edge * 0.55)
      }
      case 3: {
        // Glatte Eiswellen mit scharfen Graten.
        const ridge = 1 - Math.abs(noise(x * 0.13, y * 0.09, z * 0.13, seed + 1)) * 1.8
        const flow = 0.5 + 0.5 * Math.sin(y * 0.7 + noise(x * 0.11, 0, z * 0.11, 4) * 5)
        return 1.7 * clamp(large) + 1.5 * clamp(ridge) ** 2 + 0.4 * flow
      }
      case 4: {
        // Rippen quer zur längeren Raumachse.
        const s = (chamber.long === 0 ? x - room.at[0] : z - room.at[2]) + noise(x * 0.1, y * 0.1, z * 0.1, 6)
        const rib = Math.max(0, Math.cos((s * Math.PI * 2) / 6.4)) ** 5
        return 1.1 * clamp(large) + 1.6 * rib
      }
      case 5: {
        // Verdrillte Grate, die sich um die Raumachse winden.
        const u = chamber.long === 0 ? z - room.at[2] : x - room.at[0]
        const s = chamber.long === 0 ? x : z
        const turn = Math.atan2(y - room.at[1], u) * 5 + s * 0.24 + noise(x * 0.07, y * 0.07, z * 0.07, 2) * 3
        return 1.2 * clamp(large) + 2 * (0.5 + 0.5 * Math.sin(turn + index)) ** 3
      }
      case 6: {
        // Salz bricht in Würfeln, große Stufen mit kleineren darauf.
        const cube = (size: number, salt: number) =>
          hash01(
            Math.floor(x / size + index * 0.31),
            Math.floor(y / size),
            Math.floor(z / size + index * 0.17),
            salt,
          )
        return 1.2 * clamp(large) + 1.9 * cube(4.3, 3) + 0.85 * cube(2.1, 7)
      }
      default:
        return 0
    }
  }

  private chamberAt(chamber: Chamber, x: number, y: number, z: number): number {
    const { min, max, round } = chamber
    const wx = Math.min(x - min[0], max[0] - x)
    const wy = Math.min(y - min[1], max[1] - y)
    const wz = Math.min(z - min[2], max[2] - z)
    const edge = Math.min(wx, wy, wz)
    if (edge < -margin) return solid
    const wall = edge - this.inset
    const reach = round + this.inset
    let depth =
      round -
      Math.min(reach - edge, 0) -
      length3(Math.max(0, reach - wx), Math.max(0, reach - wy), Math.max(0, reach - wz))
    const { relief } = this.shape
    if (relief && depth < relief + 5 && depth > -1) {
      depth -= this.relief(chamber, x, y, z) * (1 - smoothstep(relief + 2, relief + 5, depth))
      depth = Math.min(depth, wall)
    }
    for (const { min, max } of chamber.niches) {
      const free = Math.min(x - min[0], max[0] - x, y - min[1], max[1] - y, z - min[2], max[2] - z)
      if (free > solid) depth = smoothMax(depth, free, 1.4)
    }
    if (chamber.blobs.length) {
      const bump =
        noise(x * 0.33, y * 0.33, z * 0.33, 40) * 1.1 + noise(x * 0.16, y * 0.16, z * 0.16, 41) * 1.7
      for (const { at, radius } of chamber.blobs)
        depth = Math.min(depth, length3(x - at[0], y - at[1], z - at[2]) - radius + bump)
    }
    for (const { a, b, radius } of chamber.pockets) {
      if (depth > radius + 1.2) continue
      const dx = b[0] - a[0]
      const dy = b[1] - a[1]
      const dz = b[2] - a[2]
      const length = dx * dx + dy * dy + dz * dz
      const t = length
        ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / length))
        : 0
      const free = radius - length3(x - a[0] - dx * t, y - a[1] - dy * t, z - a[2] - dz * t)
      // Taschen reichen bis zum Raumquader, damit auch Objekte dicht an der Wand erreichbar bleiben.
      if (free > solid) depth = smoothMax(depth, Math.min(free, edge), 1.2)
    }
    return depth
  }

  /** Seitliche Auslenkung und Nennradius eines Gangs an einer Stelle seiner Achse. */
  sway(tunnel: Tunnel, s: number): { u: number; v: number; free: number } {
    const { center, axis, from, to, slack, link } = tunnel
    const span = to - from
    const free = tunnel.door ? smoothstep(1, Math.min(4.5, span * 0.4 + 1), Math.abs(s - center[axis])) : 1
    const ends = smoothstep(0, Math.min(5, span * 0.4), Math.min(s - from, to - s))
    const sway = slack * free * ends * 0.9
    const phase = link * 2.4
    return {
      u: sway * Math.sin((s - from) * 0.33 + phase),
      v: sway * Math.cos((s - from) * 0.27 + phase * 1.7),
      free,
    }
  }

  private tunnelAt(tunnel: Tunnel, x: number, y: number, z: number): number {
    const { axis, center, from, to, start, end } = tunnel
    const s = axis === 0 ? x : axis === 1 ? y : z
    if (s < start - margin || s > end + margin) return solid
    const u = axis === 0 ? y - center[1] : x - center[0]
    const v = axis === 2 ? y - center[1] : z - center[2]
    if (Math.abs(u) > 10 || Math.abs(v) > 10) return solid
    const core = Math.min(coreRadius - length3(u, v), s - start, end - s)
    if (s < from - 2 || s > to + 2) return Math.max(solid, core)
    const { u: du, v: dv, free } = this.sway(tunnel, s)
    const off = length3(u - du, v - dv)
    if (off > 8) return Math.max(solid, core)
    const wave = this.flat
      ? 0.45
      : 0.3 +
        0.35 * noise(x * 0.3, y * 0.3, z * 0.3, 70 + this.theme) +
        (this.theme === 4 ? 0.35 * Math.cos((s * Math.PI * 2) / 4) : 0)
    const radius = doorRadius + (tubeRadius + wave - doorRadius) * free
    const tube = radius - off
    return Math.max(solid, smoothMax(tube, core, 0.6))
  }

  private raw(chambers: Chamber[], tunnels: Tunnel[], x: number, y: number, z: number): number {
    let value = solid
    for (const chamber of chambers) value = Math.max(value, this.chamberAt(chamber, x, y, z))
    for (const tunnel of tunnels) {
      const tube = this.tunnelAt(tunnel, x, y, z)
      if (tube > solid) value = smoothMax(value, tube, 1.8)
    }
    return Math.max(solid, value)
  }

  private build(i: number, j: number, k: number): Float32Array | null {
    const { cell } = this
    const origin = [i * block * cell, j * block * cell, k * block * cell]
    const near = (min: XYZ, max: XYZ) =>
      min.every(
        (value, axis) =>
          origin[axis] - cell <= max[axis] + margin && origin[axis] + (side + 1) * cell >= value - margin,
      )
    const chambers = this.chambers.filter((entry) => near(entry.min, entry.max))
    const tunnels = this.tunnels.filter((entry) => {
      const min = [...entry.min] as XYZ
      const max = [...entry.max] as XYZ
      min[entry.axis] = entry.start
      max[entry.axis] = entry.end
      return near(min, max)
    })
    if (!chambers.length && !tunnels.length) return null
    // Ein zusätzlicher Rand liefert die Steigung, mit der die Werte auf echte Abstände normiert werden.
    const wide = side + 2
    const raw = new Float32Array(wide ** 3)
    let index = 0
    for (let c = -1; c <= side; c++)
      for (let b = -1; b <= side; b++)
        for (let a = -1; a <= side; a++)
          raw[index++] = this.raw(
            chambers,
            tunnels,
            origin[0] + a * cell,
            origin[1] + b * cell,
            origin[2] + c * cell,
          )
    const values = new Float32Array(side ** 3)
    index = 0
    for (let c = 1; c <= side; c++)
      for (let b = 1; b <= side; b++)
        for (let a = 1; a <= side; a++) {
          const at = a + wide * (b + wide * c)
          const value = raw[at]
          const steep =
            length3(
              raw[at + 1] - raw[at - 1],
              raw[at + wide] - raw[at - wide],
              raw[at + wide * wide] - raw[at - wide * wide],
            ) /
            (2 * cell)
          values[index++] = value <= solid ? solid : value / Math.max(0.75, Math.min(2.2, steep || 1))
        }
    return values
  }

  private load(i: number, j: number, k: number): Float32Array | null {
    const key = ((i + 65536) * 131072 + j + 65536) * 131072 + k + 65536
    if (key === this.lastKey) return this.last
    let values = this.blocks.get(key)
    if (values === undefined) {
      values = this.build(i, j, k)
      this.blocks.set(key, values)
    }
    this.lastKey = key
    this.last = values
    return values
  }

  /** Gespeicherter Wert an einem ganzzahligen Gitterpunkt. */
  sample(i: number, j: number, k: number): number {
    const bi = Math.floor(i / block)
    const bj = Math.floor(j / block)
    const bk = Math.floor(k / block)
    const values = this.load(bi, bj, bk)
    return values ? values[i - bi * block + side * (j - bj * block + side * (k - bk * block))] : solid
  }

  distance(x: number, y: number, z: number): number {
    const u = x / this.cell
    const v = y / this.cell
    const w = z / this.cell
    const i = Math.floor(u)
    const j = Math.floor(v)
    const k = Math.floor(w)
    const bi = Math.floor(i / block)
    const bj = Math.floor(j / block)
    const bk = Math.floor(k / block)
    const f = this.load(bi, bj, bk)
    if (!f) return solid
    const a = i - bi * block + side * (j - bj * block + side * (k - bk * block))
    const x1 = u - i
    const y1 = v - j
    const z1 = w - k
    const x0 = 1 - x1
    const y0 = 1 - y1
    const layer = side * side
    return (
      ((f[a] * x0 + f[a + 1] * x1) * y0 + (f[a + side] * x0 + f[a + side + 1] * x1) * y1) * (1 - z1) +
      ((f[a + layer] * x0 + f[a + layer + 1] * x1) * y0 +
        (f[a + layer + side] * x0 + f[a + layer + side + 1] * x1) * y1) *
        z1
    )
  }

  at(p: Vector3): number {
    return this.distance(p.x, p.y, p.z)
  }

  /** Einheitsvektor von der Wand in den Freiraum, null in massivem Fels. */
  normal(p: Vector3, out = new Vector3()): Vector3 {
    const e = 0.5 * this.cell
    const { x, y, z } = p
    out.set(
      this.distance(x + e, y, z) - this.distance(x - e, y, z),
      this.distance(x, y + e, z) - this.distance(x, y - e, z),
      this.distance(x, y, z + e) - this.distance(x, y, z - e),
    )
    return out.lengthSq() > 1e-10 ? out.normalize() : out.set(0, 0, 0)
  }

  /** Punkt auf der gewundenen Mittellinie eines Gangs. */
  path(tunnel: Tunnel, s: number, out = new Vector3()): Vector3 {
    const { u, v } = this.sway(tunnel, s)
    const { axis } = tunnel
    out.set(...tunnel.center).setComponent(axis, s)
    const first = axis === 0 ? 1 : 0
    const second = axis === 2 ? 1 : 2
    out.setComponent(first, out.getComponent(first) + u)
    return out.setComponent(second, out.getComponent(second) + v)
  }

  /** Erster Wandabstand entlang einer Richtung. */
  reach(p: Vector3, direction: Vector3, limit = 60): number {
    const point = p.clone()
    let travelled = 0
    while (travelled < limit) {
      const free = this.at(point)
      if (free < 0.02) return travelled
      const step = Math.max(0.04, free * 0.6)
      travelled += step
      point.addScaledVector(direction, step)
    }
    return limit
  }
}

const cache = new WeakMap<Level, Terrain>()
export function terrainOf(level: Level): Terrain {
  let terrain = cache.get(level)
  if (!terrain) {
    terrain = new Terrain(level)
    cache.set(level, terrain)
  }
  return terrain
}
