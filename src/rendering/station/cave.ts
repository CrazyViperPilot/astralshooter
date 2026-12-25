import { BufferAttribute, BufferGeometry, Vector3 } from 'three'
import type { Level } from '../../core/types'
import type { Terrain } from '../../core/terrain'

export interface CaveMeshes {
  rooms: BufferGeometry[]
  tunnels: BufferGeometry[]
}

const corners = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => [i & 1, (i >> 1) & 1, i >> 2])
const edges = [
  [0, 1],
  [2, 3],
  [4, 5],
  [6, 7],
  [0, 2],
  [1, 3],
  [4, 6],
  [5, 7],
  [0, 4],
  [1, 5],
  [2, 6],
  [3, 7],
]

class Surface {
  private readonly positions: number[] = []
  private readonly normals: number[] = []
  private readonly shades: number[] = []
  private readonly index: number[] = []
  private readonly lookup = new Map<number, number>()
  private readonly p = new Vector3()
  private readonly n = new Vector3()

  constructor(
    private readonly terrain: Terrain,
    private readonly flat: boolean,
  ) {}

  /** Netzpunkt einer Gitterzelle, gemittelt aus den Schnittpunkten ihrer Kanten. */
  private vertex(i: number, j: number, k: number): number {
    const key = ((i + 65536) * 131072 + j + 65536) * 131072 + k + 65536
    const known = this.lookup.get(key)
    if (known !== undefined) return known
    const { terrain, p, n } = this
    const values = corners.map(([a, b, c]) => terrain.sample(i + a, j + b, k + c))
    let count = 0
    p.set(0, 0, 0)
    for (const [a, b] of edges) {
      const u = values[a]
      const v = values[b]
      if (u > 0 === v > 0) continue
      const t = u / (u - v)
      const from = corners[a]
      const to = corners[b]
      p.x += from[0] + (to[0] - from[0]) * t
      p.y += from[1] + (to[1] - from[1]) * t
      p.z += from[2] + (to[2] - from[2]) * t
      count++
    }
    p.divideScalar(Math.max(1, count))
    p.set(p.x + i, p.y + j, p.z + k).multiplyScalar(terrain.cell)
    // Auf die exakte Wandfläche ziehen, an der auch das Schiff anliegt.
    for (let pass = 0; pass < 2; pass++) {
      terrain.normal(p, n)
      p.addScaledVector(n, -terrain.at(p) * 0.9)
    }
    terrain.normal(p, n)
    // Verdeckung: Nischen haben vor der Wand weniger freien Raum als Kuppen.
    let open = 0
    for (const reach of [1, 2.2, 4]) {
      const { x, y, z } = p
      open += Math.max(
        0,
        Math.min(1.25, terrain.distance(x + n.x * reach, y + n.y * reach, z + n.z * reach) / reach),
      )
    }
    const id = this.positions.length / 3
    this.positions.push(p.x, p.y, p.z)
    this.normals.push(n.x, n.y, n.z)
    this.shades.push(Math.min(1, 0.1 + (open / 3) ** 1.6 * 1.05))
    this.lookup.set(key, id)
    return id
  }

  /** Viereck um eine Gitterkante mit Vorzeichenwechsel. */
  quad(axis: number, i: number, j: number, k: number, inward: boolean) {
    const a = (axis + 1) % 3
    const b = (axis + 2) % 3
    const cell = [i, j, k]
    const ring = [
      [0, 0],
      [-1, 0],
      [-1, -1],
      [0, -1],
    ].map(([u, v]) => {
      const at = [...cell]
      at[a] += u
      at[b] += v
      return this.vertex(at[0], at[1], at[2])
    })
    if (!inward) ring.reverse()
    this.index.push(ring[0], ring[1], ring[2], ring[0], ring[2], ring[3])
  }

  geometry(hidden?: (p: Vector3) => boolean): BufferGeometry {
    const geometry = new BufferGeometry()
    let index = this.index
    if (this.flat && hidden) {
      const covered = new Uint8Array(this.positions.length / 3)
      for (let i = 0; i < covered.length; i++)
        covered[i] = Number(hidden(this.p.fromArray(this.positions, i * 3)))
      index = []
      for (let i = 0; i < this.index.length; i += 3) {
        const [a, b, c] = [this.index[i], this.index[i + 1], this.index[i + 2]]
        if (!(covered[a] && covered[b] && covered[c])) index.push(a, b, c)
      }
    }
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(this.positions), 3))
    geometry.setAttribute('normal', new BufferAttribute(new Float32Array(this.normals), 3))
    geometry.setAttribute(
      'color',
      new BufferAttribute(new Float32Array(this.shades.flatMap((v) => [v, v, v])), 3),
    )
    geometry.setIndex(index)
    geometry.computeBoundingSphere()
    return geometry
  }
}

/** Liegt ein Punkt auf der ebenen Verkleidung eines Raums? */
export function onPanel(terrain: Terrain, room: number, p: Vector3, tolerance = 0.05): boolean {
  const { min, max } = terrain.chambers[room]
  for (let i = 0; i < 3; i++) {
    const value = p.getComponent(i)
    if (Math.min(value - min[i], max[i] - value) < terrain.inset + tolerance) return true
  }
  return false
}

/** An runden Mündungen bleibt der Fels hinter dem eckigen Rahmen sichtbar. */
const atMouth = (terrain: Terrain, p: Vector3) =>
  terrain.tunnels.some(
    ({ axis, center, start, end }) =>
      p.getComponent(axis) > start &&
      p.getComponent(axis) < end &&
      [0, 1, 2].every((i) => i === axis || Math.abs(p.getComponent(i) - center[i]) < 4.6),
  )

/** Erzeugt das Netz der Wandfläche, getrennt nach Räumen und Gängen. */
export function caveMeshes(terrain: Terrain, level: Level): CaveMeshes {
  const { cell, chambers, tunnels } = terrain
  const flat = terrain.theme === 0
  const surfaces = [...chambers, ...tunnels].map(() => new Surface(terrain, flat))
  const inside = (box: { min: number[]; max: number[] }, x: number, y: number, z: number) =>
    x >= box.min[0] &&
    x <= box.max[0] &&
    y >= box.min[1] &&
    y <= box.max[1] &&
    z >= box.min[2] &&
    z <= box.max[2]
  const owner = (x: number, y: number, z: number) => {
    const room = chambers.findIndex((entry) => inside(entry, x, y, z))
    if (room >= 0) return room
    const tunnel = tunnels.findIndex((entry) => inside(entry, x, y, z))
    return tunnel >= 0 ? chambers.length + tunnel : -1
  }
  const volumes = [...chambers, ...tunnels]
  volumes.forEach((volume, id) => {
    const low = volume.min.map((value) => Math.floor(value / cell) - 1)
    const high = volume.max.map((value) => Math.ceil(value / cell) + 1)
    // Tief im Raum liegt keine Wand. Große Räume überspringen diesen Kern.
    const core = Math.max(8, 'round' in volume ? volume.round * 0.45 + 6 : Infinity)
    for (let k = low[2]; k < high[2]; k++)
      for (let j = low[1]; j < high[1]; j++) {
        for (let i = low[0]; i < high[0]; i++) {
          const depth = Math.min(
            i * cell - volume.min[0],
            volume.max[0] - i * cell,
            j * cell - volume.min[1],
            volume.max[1] - j * cell,
            k * cell - volume.min[2],
            volume.max[2] - k * cell,
          )
          if (depth > core) continue
          const here = terrain.sample(i, j, k) > 0
          for (let axis = 0; axis < 3; axis++) {
            const next =
              terrain.sample(i + Number(axis === 0), j + Number(axis === 1), k + Number(axis === 2)) > 0
            if (here === next) continue
            const x = (i + (axis === 0 ? 0.5 : 0)) * cell
            const y = (j + (axis === 1 ? 0.5 : 0)) * cell
            const z = (k + (axis === 2 ? 0.5 : 0)) * cell
            let owned = owner(x, y, z)
            // Kanten knapp außerhalb aller Quader gehören dem nächsten Volumen in der Reihenfolge.
            if (owned < 0)
              owned = volumes.findIndex((entry) =>
                inside({ min: entry.min.map((v) => v - cell), max: entry.max.map((v) => v + cell) }, x, y, z),
              )
            if (owned === id) surfaces[id].quad(axis, i, j, k, next)
          }
        }
      }
  })
  const geometry = surfaces.map((surface, id) =>
    surface.geometry(
      id < chambers.length ? (p) => onPanel(terrain, id, p) && !atMouth(terrain, p) : undefined,
    ),
  )
  return { rooms: geometry.slice(0, level.rooms.length), tunnels: geometry.slice(level.rooms.length) }
}
