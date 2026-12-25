import { Vector3 } from 'three'
import type { Material } from 'three'
import type { Level } from '../../core/types'
import type { Terrain, Tunnel } from '../../core/terrain'
import { hash01 } from '../../core/noise'
import { at, frame } from './builder'
import type { Builder, Frame } from './builder'
import type { Materials } from './materials'
import type { Rock } from './rock'

export interface Living {
  rock: Rock
  /** Pulsierendes Leuchten für Kapseln und Adern. */
  pulse: Material
  /** Kristall, Eis oder Knospe je nach Thema. */
  bloom: Material
}

const up = new Vector3(0, 1, 0)
/** In Drohnennest und Singularität wächst Gewebe statt Technik. */
const grown = (theme: number) => theme === 4 || theme === 5

/** Rahmen auf der Wand mit Normale in den Raum. */
export function mount(terrain: Terrain, from: Vector3, direction: Vector3, upright = up): Frame {
  const p = from.clone().addScaledVector(direction, terrain.reach(from, direction))
  const normal = terrain.normal(p)
  if (normal.lengthSq() === 0) normal.copy(direction).negate()
  const right = new Vector3().crossVectors(upright, normal)
  if (right.lengthSq() < 0.05) right.crossVectors(new Vector3(1, 0, 0), normal)
  if (right.lengthSq() < 0.05) right.crossVectors(new Vector3(0, 0, 1), normal)
  right.normalize()
  return frame(p, right, new Vector3().crossVectors(normal, right))
}

/** Läuft auf der Wandfläche entlang und liefert Punkte knapp über ihr. */
export function crawl(
  terrain: Terrain,
  start: Vector3,
  heading: Vector3,
  steps: number,
  stride: number,
  lift: number,
  bend: (step: number) => number,
): Vector3[] {
  const points: Vector3[] = []
  const p = start.clone()
  const course = heading.clone()
  const n = new Vector3()
  for (let i = 0; i < steps; i++) {
    for (let pass = 0; pass < 3; pass++) {
      terrain.normal(p, n)
      if (n.lengthSq() === 0) return points
      p.addScaledVector(n, lift - terrain.at(p))
    }
    points.push(p.clone())
    course.addScaledVector(n, -course.dot(n))
    if (course.lengthSq() < 1e-6) return points
    course.normalize().applyAxisAngle(n, bend(i))
    p.addScaledVector(course, stride)
  }
  return points
}

class Dice {
  private count = 0
  constructor(
    private readonly a: number,
    private readonly b: number,
  ) {}
  next(low = 0, high = 1) {
    return low + hash01(this.a, this.b, this.count++, 91) * (high - low)
  }
  direction(out = new Vector3()) {
    const y = this.next(-1, 1)
    const angle = this.next(0, Math.PI * 2)
    const r = Math.sqrt(1 - y * y)
    return out.set(Math.cos(angle) * r, y, Math.sin(angle) * r)
  }
}

function cluster(
  b: Builder,
  dice: Dice,
  material: Material,
  f: Frame,
  kind: 'spike' | 'crystal',
  size: number,
) {
  const count = 3 + Math.floor(dice.next(0, 5))
  const direction = new Vector3()
  for (let i = 0; i < count; i++) {
    const main = i === 0
    const spread = main ? 0 : size * dice.next(0.25, 0.75)
    const angle = dice.next(0, Math.PI * 2)
    const p = at(f, Math.cos(angle) * spread, Math.sin(angle) * spread, -0.22 * size)
    direction
      .copy(f.normal)
      .addScaledVector(f.right, Math.cos(angle) * dice.next(0.1, main ? 0.25 : 0.75))
      .addScaledVector(f.up, Math.sin(angle) * dice.next(0.1, main ? 0.25 : 0.75))
      .normalize()
    const length = size * (main ? dice.next(1.1, 1.5) : dice.next(0.45, 0.95))
    b.grow(material, kind, p, direction, length * dice.next(0.13, 0.2), length, dice.next(0.75, 1.1), angle)
  }
}

/** Freie Mündungen und Maschinen nicht zuwachsen lassen. */
function blocked(terrain: Terrain, room: number, p: Vector3) {
  const near = terrain.tunnels.some((tunnel) => {
    let across = 0
    for (let i = 0; i < 3; i++)
      if (i !== tunnel.axis) across = Math.max(across, Math.abs(p.getComponent(i) - tunnel.center[i]))
    const s = p.getComponent(tunnel.axis)
    return across < 6 && s > tunnel.start && s < tunnel.end
  })
  return (
    near ||
    terrain.chambers[room].niches.some(
      ({ min, max }) =>
        p.x > min[0] - 0.8 &&
        p.x < max[0] + 0.8 &&
        p.y > min[1] - 0.8 &&
        p.y < max[1] + 0.8 &&
        p.z > min[2] - 0.8 &&
        p.z < max[2] + 0.8,
    )
  )
}

export function growRoom(
  b: Builder,
  m: Materials,
  living: Living,
  terrain: Terrain,
  level: Level,
  index: number,
  quality: number,
) {
  const room = level.rooms[index]
  const center = new Vector3(...room.at)
  const { theme } = terrain
  const dice = new Dice(index + 3, theme * 31 + 7)
  const area = room.size[0] * room.size[1] + room.size[1] * room.size[2] + room.size[0] * room.size[2]
  const density = [0.45, 0.7, 1, 1.2][quality] ?? 1
  const direction = new Vector3()
  const spots = Math.round((area / 34) * density)
  const stone = living.rock.material
  for (let i = 0; i < spots; i++) {
    const f = mount(terrain, center, dice.direction(direction))
    if (blocked(terrain, index, f.origin)) continue
    const ceiling = f.normal.y < -0.55
    const floor = f.normal.y > 0.55
    const choice = dice.next()
    const size = dice.next(0.7, 1.35)
    // Tropfsteine hängen lotrecht, alles andere folgt der Wand.
    const plumb = () => {
      direction.set(0, ceiling ? -1 : 1, 0)
      const root = f.origin.clone().addScaledVector(direction, -0.45)
      const length = size * (ceiling ? 2 : 1.25)
      b.grow(stone, 'spike', root, direction, size * dice.next(0.3, 0.46), length, 0.85, dice.next(0, 6))
      if (choice < 0.4) {
        root.x += size * 0.55
        root.z += size * 0.3
        b.grow(stone, 'spike', root, direction, size * 0.24, length * 0.62, 0.8, dice.next(0, 6))
      }
    }
    switch (theme) {
      case 0:
        if (terrain.chambers[index].blobs.length && !onFlat(terrain, index, f.origin) && choice < 0.5)
          cluster(b, dice, stone, f, 'spike', size * 0.6)
        break
      case 1:
        if ((ceiling || floor) && choice < 0.75) plumb()
        else if (choice > 0.7) cluster(b, dice, living.bloom, f, 'crystal', size * 0.7)
        break
      case 2:
        if (ceiling || floor) {
          // Basaltstümpfe in dichten Gruppen
          direction.set(0, ceiling ? -1 : 1, 0)
          for (let k = 0; k < 5; k++) {
            const angle = (k * Math.PI * 2) / 4
            const spread = k === 4 ? 0 : 0.74
            const p = f.origin.clone().add(new Vector3(Math.cos(angle) * spread, 0, Math.sin(angle) * spread))
            const base = at(frame(p, f.right, f.up), 0, 0, -0.4)
            const height = dice.next(0.7, 1.9)
            const top = base.clone().addScaledVector(direction, height)
            b.tube(stone, base, top, 0.44, dice.next(0.7, 1))
          }
        } else if (choice < 0.3) cluster(b, dice, living.bloom, f, 'crystal', size * 0.55)
        break
      case 3:
        if (ceiling && choice < 0.8) {
          direction.set(0, -1, 0)
          for (let k = 0; k < 4; k++) {
            const p = f.origin.clone()
            p.x += dice.next(-1, 1)
            p.z += dice.next(-1, 1)
            p.y += 0.7
            const length = dice.next(1.2, 2.7)
            b.grow(living.bloom, 'spike', p, direction, length * 0.085, length, dice.next(0.8, 1.1), k)
          }
        } else if (choice < 0.62) cluster(b, dice, living.bloom, f, 'crystal', size * 1.15)
        break
      case 4:
        if (choice < 0.5) {
          const count = 2 + Math.floor(dice.next(0, 4))
          for (let k = 0; k < count; k++) {
            const angle = (k / count) * Math.PI * 2 + choice * 9
            const spread = size * 0.55
            const p = at(f, Math.cos(angle) * spread, Math.sin(angle) * spread, -0.15)
            const r = size * dice.next(0.26, 0.42)
            b.grow(living.bloom, 'pod', p, f.normal, r, r * dice.next(1.7, 2.5), dice.next(0.8, 1.1))
            b.grow(
              stone,
              'pod',
              at(f, Math.cos(angle) * spread, Math.sin(angle) * spread, -0.2),
              f.normal,
              r * 1.3,
              r * 0.9,
              0.7,
            )
            if (k === 0)
              b.grow(
                living.pulse,
                'pod',
                p.clone().addScaledVector(f.normal, r * 1.9),
                f.normal,
                r * 0.3,
                r * 0.5,
              )
          }
        } else if (choice < 0.74) cluster(b, dice, stone, f, 'spike', size * 1.05)
        break
      case 5:
        if (choice < 0.36) cluster(b, dice, living.bloom, f, 'crystal', size * 1.25)
        else if (choice < 0.7) cluster(b, dice, stone, f, 'spike', size * 1.3)
        break
      case 6:
        if (ceiling && choice < 0.45) plumb()
        else if (choice < 0.8) {
          // Verwachsene Würfel
          const count = 2 + Math.floor(dice.next(0, 4))
          for (let k = 0; k < count; k++) {
            const edge = size * (k ? dice.next(0.3, 0.75) : dice.next(0.8, 1.35))
            const angle = dice.next(0, Math.PI * 2)
            const spread = k ? size * 0.75 : 0
            b.box(
              choice < 0.3 ? living.bloom : stone,
              f,
              Math.cos(angle) * spread,
              Math.sin(angle) * spread,
              edge * dice.next(0.05, 0.3),
              edge,
              edge,
              edge,
              dice.next(0.8, 1.1),
              dice.next(0, Math.PI / 2),
            )
          }
        }
        break
    }
  }
  // Leitungen, Adern und Tentakel kriechen über die Wände.
  const strands = Math.round([4, 5, 4, 3, 9, 9, 3, 3][theme] * (0.6 + density * 0.5))
  for (let i = 0; i < strands; i++) {
    const f = mount(terrain, center, dice.direction(direction))
    const wander = dice.next(0, 9)
    const radius = [0.13, 0.12, 0.15, 0.13, 0.24, 0.21, 0.11, 0.11][theme]
    const steps = 9 + Math.floor(dice.next(0, 12))
    const heading = at(f, Math.cos(wander), Math.sin(wander)).sub(f.origin)
    const points = crawl(
      terrain,
      f.origin,
      heading,
      steps,
      1.25,
      radius * 0.55,
      (step) => 0.36 * Math.sin(step * 0.8 + wander),
    ).filter((p) => !terrain.flat || !onFlat(terrain, index, p) || i % 2 === 0)
    if (points.length < 4) continue
    const alive = grown(theme)
    const glowing = i % 3 === 0
    const material = alive ? (glowing ? living.pulse : stone) : theme === 1 && glowing ? m.brass : m.rubber
    const taper = (t: number) =>
      radius * (alive ? 0.25 + 0.9 * Math.sin(Math.PI * Math.min(1, t * 0.85 + 0.1)) : 1)
    b.hose(material, points, (t) => taper(t) * (alive && glowing ? 0.42 : 1), quality ? 7 : 5, 0.9)
    if (!alive)
      for (let k = 1; k < points.length - 1; k += 3) {
        const clamp = mount(
          terrain,
          points[k].clone().addScaledVector(terrain.normal(points[k]), 0.4),
          terrain.normal(points[k]).negate(),
        )
        b.box(m.trim, clamp, 0, 0, radius * 0.5, 0.52, 0.52, radius * 1.4, 0.8)
      }
  }
}

function onFlat(terrain: Terrain, room: number, p: Vector3) {
  const { min, max } = terrain.chambers[room]
  for (let i = 0; i < 3; i++) {
    const value = p.getComponent(i)
    if (Math.min(value - min[i], max[i] - value) < terrain.inset + 0.3) return true
  }
  return false
}

/** Ring aus Stahlsegmenten oder Knorpel, der sich der Gangwand anpasst. */
export function hoop(
  b: Builder,
  terrain: Terrain,
  center: Vector3,
  along: Vector3,
  segments: number,
  draw: (f: Frame, width: number, i: number) => void,
) {
  const side = Math.abs(along.y) > 0.9 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0)
  const other = new Vector3().crossVectors(along, side)
  const radial = new Vector3()
  const ring = Array.from({ length: segments }, (_, i) => {
    const angle = ((i + 0.5) / segments) * Math.PI * 2
    radial.copy(side).multiplyScalar(Math.cos(angle)).addScaledVector(other, Math.sin(angle))
    return center.clone().addScaledVector(radial, Math.min(6, terrain.reach(center, radial, 6)))
  })
  for (let i = 0; i < segments; i++) {
    const a = ring[i]
    const next = ring[(i + 1) % segments]
    const right = next.clone().sub(a)
    const width = right.length()
    right.divideScalar(width)
    // Rahmen: rechts entlang des Rings, oben entlang des Gangs, Normale zur Mitte.
    const middle = a.clone().lerp(next, 0.5)
    const inward = new Vector3().crossVectors(right, along)
    if (inward.dot(center.clone().sub(middle)) < 0)
      draw(frame(middle, right, along.clone().negate()), width, i)
    else draw(frame(middle, right, along.clone()), width, i)
  }
}

export function growTunnel(
  b: Builder,
  m: Materials,
  living: Living,
  terrain: Terrain,
  tunnel: Tunnel,
  quality: number,
) {
  const { theme } = terrain
  const alive = grown(theme)
  const along = new Vector3().setComponent(tunnel.axis, 1)
  const span = tunnel.to - tunnel.from
  const p = new Vector3()
  const spacing = [3, 4.6, 5, 6, 5.4, 6.4, 6.6, 3.4][theme] ?? 5
  const count = Math.max(1, Math.round((span - 1.5) / spacing))
  for (let i = 0; i < count; i++) {
    const s = tunnel.from + ((i + 0.5) / count) * span
    if (tunnel.door && Math.abs(s - tunnel.center[tunnel.axis]) < 1.1) continue
    terrain.path(tunnel, s, p)
    if (!alive) {
      hoop(b, terrain, p, along, quality ? 14 : 10, (f, width, k) => {
        b.box(m.rubber, f, 0, 0, 0.02, width * 1.12, 0.62, 0.34, 0.85)
        b.box(terrain.flat ? m.steel : m.paint, f, 0, 0, 0.17, width * 1.08, 0.42, 0.16, 0.9)
        b.box(m.trim, f, 0, 0.2, 0.26, width * 1.06, 0.07, 0.06, 0.8)
        if (k % 7 === 3) {
          b.box(m.rubber, f, 0, 0, 0.3, width * 0.86, 0.34, 0.14)
          b.box(m.white, f, 0, 0, 0.38, width * 0.74, 0.14, 0.06)
        }
      })
    } else {
      hoop(b, terrain, p, along, 12, (f, width, k) => {
        if (k % 4 === 1) {
          b.grow(living.bloom, 'pod', at(f, 0, 0, -0.12), f.normal, 0.34, 0.6, 0.9, k)
          b.grow(living.pulse, 'pod', at(f, 0, 0, 0.4), f.normal, 0.1, 0.17, 1, k)
        }
        if (k % 2 === 0)
          b.grow(living.rock.material, 'spike', at(f, 0, 0, -0.25), f.normal, 0.24, 0.8, 0.85, k)
      })
    }
  }
  const strands = alive ? 5 : 3
  for (let i = 0; i < strands; i++) {
    const angle = (i / strands) * Math.PI * 2 + tunnel.link
    const first = new Vector3().setComponent(tunnel.axis === 0 ? 1 : 0, Math.cos(angle))
    first.setComponent(tunnel.axis === 2 ? 1 : 2, Math.sin(angle))
    terrain.path(tunnel, tunnel.from + 0.2, p)
    const start = p.clone().addScaledVector(first, terrain.reach(p, first, 6))
    const steps = Math.ceil(span / 1.2)
    const radius = alive ? 0.17 : 0.1
    const points = crawl(
      terrain,
      start,
      along,
      steps,
      1.2,
      radius * 0.5,
      (step) => (alive ? 0.3 : 0.12) * Math.sin(step * 0.9 + i * 2),
    )
    const material = alive ? (i % 2 ? living.rock.material : living.pulse) : i ? m.rubber : m.brass
    b.hose(
      material,
      points,
      (t) => radius * (alive && !(i % 2) ? 0.45 : 1) * (0.8 + 0.3 * Math.sin(t * 9)),
      6,
      0.9,
    )
  }
}
