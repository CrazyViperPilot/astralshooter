import { Group, Vector3 } from 'three'
import { at, axis, Builder, frame } from './builder'
import type { Frame, Primitives } from './builder'
import type { Materials } from './materials'
import { seeded } from './materials'
import type { Terrain, Tunnel } from '../../core/terrain'
import type { Level, Link, Room } from '../../core/types'
import { growRoom, growTunnel, hoop, mount } from './growth'
import type { Living } from './growth'

export interface Passage {
  link: Link
  first: number
  second: number
  direction: number
  sign: number
  start: Vector3
  end: Vector3
  center: Vector3
}

export function passages(level: Level): Passage[] {
  return level.links.map((link) => {
    const first = level.rooms.findIndex((room) => room.id === link.a)
    const second = level.rooms.findIndex((room) => room.id === link.b)
    const a = level.rooms[first]
    const b = level.rooms[second]
    const diff = new Vector3(...b.at).sub(new Vector3(...a.at))
    let direction = 0
    if (Math.abs(diff.y) > Math.abs(diff.x)) direction = 1
    if (Math.abs(diff.z) > Math.abs(diff.getComponent(direction))) direction = 2
    const sign = Math.sign(diff.getComponent(direction)) || 1
    const start = new Vector3(...a.at).addScaledVector(axis(direction, sign), a.size[direction] / 2)
    const end = new Vector3(...b.at).addScaledVector(axis(direction, -sign), b.size[direction] / 2)
    return { link, first, second, direction, sign, start, end, center: start.clone().lerp(end, 0.5) }
  })
}

export function face(origin: Vector3, direction: number, sign: number) {
  if (direction === 0) return frame(origin, axis(2, sign), axis(1))
  if (direction === 1) return frame(origin, axis(0), axis(2, sign))
  return frame(origin, axis(0, -sign), axis(1))
}

function bolt(builder: Builder, m: Materials, f: Frame, u: number, v: number, z: number, size = 0.067) {
  builder.roll(m.rubber, f, u, v, z, size * 1.35, 0.035, 'hex')
  builder.roll(m.trim, f, u, v, z + 0.03, size, 0.045, 'hex', 0.8)
}

export function fixture(
  builder: Builder,
  m: Materials,
  f: Frame,
  u: number,
  v: number,
  depth: number,
  size: number,
  vertical = false,
  power = true,
) {
  const turn = vertical ? Math.PI / 2 : 0
  builder.box(m.rubber, f, u, v, depth, size + 0.34, 0.37, 0.31, 0.8, turn)
  builder.box(m.trim, f, u, v, depth + 0.19, size + 0.12, 0.25, 0.13, 0.86, turn)
  builder.box(power ? m.white : m.faint, f, u, v, depth + 0.28, size, 0.116, 0.08, 1, turn)
  for (const sign of [-1, 1]) {
    const pos = (size / 2 + 0.065) * sign
    builder.box(
      m.paint,
      f,
      u + (vertical ? 0 : pos),
      v + (vertical ? pos : 0),
      depth + 0.24,
      0.136,
      0.3,
      0.11,
      1,
      turn,
    )
  }
}

function bay(
  builder: Builder,
  m: Materials,
  f: Frame,
  u: number,
  v: number,
  width: number,
  height: number,
  room: Room,
  rand: () => number,
  verticalFace: boolean,
  floor: boolean,
  accent: boolean,
  quality: number,
) {
  const tint = 0.68 + rand() * 0.46
  const w = width - 0.075
  const h = height - 0.075
  if (w < 0.17 || h < 0.17) return
  const plate = m.plates[room.material] ?? m.steel
  if (!verticalFace) {
    builder.box(m.deck, f, u, v, -0.13, w, h, 0.29, tint, 0, Math.max(1, w / 5), Math.max(1, h / 5))
    builder.plate(
      floor ? plate : m.steel,
      f,
      u,
      v,
      0.033,
      w - 0.08,
      h - 0.08,
      floor ? tint * 0.72 : tint * 0.62,
    )
    if (w > 1.8 && h > 1.8) {
      builder.box(m.rubber, f, u, v - h * 0.37, 0.04, w - 0.19, 0.2, 0.045, 0.84)
      builder.box(m.trim, f, u, v - h * 0.39, 0.068, w - 0.24, 0.045, 0.048, tint * 0.78)
      if (accent) {
        builder.box(m.warning, f, u, v, 0.075, w * 0.73, 0.2, 0.037, 0.82, 0, Math.max(1, w / 2), 1)
      } else {
        for (const s of [-1, 1]) {
          builder.box(m.dark, f, u + s * w * 0.33, v, 0.061, w * 0.16, h * 0.55, 0.034, 0.77)
          builder.box(m.trim, f, u + s * w * 0.33, v, 0.077, 0.037, h * 0.42, 0.026, 0.64)
        }
      }
    }
    return
  }
  builder.box(m.dark, f, u, v, -0.135, w, h, 0.36, tint)
  builder.plate(plate, f, u, v, 0.067, w - 0.04, h - 0.04, tint)
  if (w < 1.25 || h < 1.2) return
  builder.box(m.rubber, f, u, v + h * 0.325, 0.087, w * 0.84, 0.23, 0.062, 0.76)
  builder.box(accent ? m.brass : m.trim, f, u, v + h * 0.389, 0.102, w * 0.85, 0.066, 0.081, tint * 0.86)
  builder.box(m.dark, f, u, v - h * 0.34, 0.082, w * 0.78, 0.139, 0.058, tint * 0.71)
  builder.box(m.trim, f, u - w * 0.402, v, 0.095, 0.07, h * 0.621, 0.087, tint * 0.67)
  const vent = rand()
  if (vent < 0.25 && h > 2.5) {
    builder.box(m.rubber, f, u, v - h * 0.05, 0.113, w * 0.62, h * 0.423, 0.16, 0.91)
    for (let slat = 0; slat < 5; slat++) {
      builder.box(
        m.dark,
        f,
        u,
        v - h * 0.2 + slat * h * 0.077,
        0.223,
        w * 0.54,
        0.085,
        0.19,
        0.77 + slat * 0.05,
      )
      builder.box(m.trim, f, u, v - h * 0.213 + slat * h * 0.077, 0.325, w * 0.53, 0.036, 0.027, 0.75)
    }
  } else if (accent || vent < 0.48) {
    builder.box(m.paint, f, u, v, 0.095, w * 0.62, h * 0.522, 0.084, tint * 0.8)
    builder.plate(m.dark, f, u, v, 0.149, w * 0.56, h * 0.466, tint * 0.91)
    builder.box(m.trim, f, u - w * 0.238, v, 0.165, 0.052, h * 0.31, 0.06, tint)
    builder.box(m.glass, f, u - w * 0.2, v + h * 0.11, 0.169, w * 0.054, 0.048, 0.045, 0.72)
  }
  if (quality) {
    for (const dx of [-1, 1])
      for (const dy of [-1, 1]) {
        bolt(builder, m, f, u + dx * w * 0.446, v + dy * h * 0.38, 0.1)
      }
  }
}

function tiles(
  builder: Builder,
  m: Materials,
  f: Frame,
  u0: number,
  u1: number,
  v0: number,
  v1: number,
  room: Room,
  rand: () => number,
  kind: number,
  quality: number,
) {
  if (u1 - u0 < 0.1 || v1 - v0 < 0.1) return
  const columns = Math.max(1, Math.round((u1 - u0) / (kind === 2 ? 5.5 : 6)))
  const rows = Math.max(1, Math.round((v1 - v0) / (kind === 2 ? 5 : 6)))
  const w = (u1 - u0) / columns
  const h = (v1 - v0) / rows
  builder.plane(m.rubber, f, (u1 + u0) / 2, (v1 + v0) / 2, -0.33, u1 - u0, v1 - v0, 0.75)
  for (let x = 0; x < columns; x++)
    for (let y = 0; y < rows; y++) {
      bay(
        builder,
        m,
        f,
        u0 + (x + 0.5) * w,
        v0 + (y + 0.5) * h,
        w,
        h,
        room,
        rand,
        kind === 2,
        kind === 1,
        (x + 2 * y) % 4 === 1,
        quality,
      )
    }
}

function surround(
  builder: Builder,
  m: Materials,
  f: Frame,
  w: number,
  h: number,
  vertical: boolean,
  rand: () => number,
  portal: boolean,
  active: boolean,
) {
  for (const x of [-1, 1]) {
    builder.box(m.rubber, f, x * (w / 2 - 0.32), 0, 0.12, 0.61, h, 0.43, 0.75)
    builder.box(m.brass, f, x * (w / 2 - 0.46), 0, 0.3, 0.043, h - 0.72, 0.06, 0.75)
  }
  for (const y of [-1, 1]) {
    builder.box(m.rubber, f, 0, y * (h / 2 - 0.25), 0.095, w, 0.48, 0.41, 0.76)
    builder.box(m.trim, f, 0, y * (h / 2 - 0.36), 0.307, w - 0.92, 0.071, 0.07, 0.82)
  }
  if (vertical) {
    const baseline = -h / 2 + 0.66
    builder.box(m.dark, f, 0, baseline, 0.27, w - 0.75, 0.31, 0.31, 0.8)
    builder.box(m.trim, f, 0, baseline - 0.16, 0.44, w - 0.9, 0.049, 0.048, 0.68)
    for (let u = -w * 0.5 + 1; u < w * 0.5 - 1; u += 3.8) {
      if (portal && Math.abs(u) < 4.7 && Math.abs(baseline) < 4.3) continue
      builder.box(m.paint, f, u, baseline + 0.22, 0.31, 0.37, 0.75, 0.32, 0.88)
      if (rand() > 0.38) builder.box(m.faint, f, u, baseline + 0.21, 0.51, 0.069, 0.22, 0.069)
    }
  } else {
    for (const x of [-1, 1]) {
      const row = w / 2 > 10 ? w * 0.32 : w / 2 - 0.8
      if (portal && row < 4.4) continue
      builder.box(m.warning, f, x * row, 0, 0.052, 0.25, h - 0.65, 0.04, 0.62, 0, 1, Math.ceil(h / 3))
      for (let v = -h * 0.42; v < h * 0.45; v += 5)
        fixture(builder, m, f, x * (row + 0.48), v, 0.088, 0.98, true, active)
    }
  }
}

function gate(
  builder: Builder,
  m: Materials,
  f: Frame,
  room: Room,
  target: Room,
  link: Link,
  vertical: boolean,
) {
  const secret = link.door === 'secret'
  const color = link.door === 'red' ? m.red : link.door === 'blue' ? m.blue : m.white
  for (const side of [-1, 1]) {
    builder.box(m.rubber, f, side * 4.54, 0, 0.15, 1.08, 9.96, 0.48)
    builder.box(m.trim, f, side * 4.34, 0, 0.39, 0.61, 9.66, 0.47)
    builder.box(secret ? m.dark : m.paint, f, side * 4.37, 0, 0.67, 0.4, 8.48, 0.24)
    builder.box(m.trim, f, side * 4.94, 0, 0.36, 0.15, 9.55, 0.27, 0.68)
    if (!secret) {
      builder.box(m.brass, f, side * 4.21, 0, 0.82, 0.055, 7.88, 0.059, 0.92)
      for (const y of [-2.7, 2.7]) {
        builder.box(color, f, side * 4.32, y, 0.84, 0.114, 1.41, 0.066)
        builder.box(m.rubber, f, side * 4.3, y, 0.88, 0.17, 0.072, 0.126)
      }
    }
    for (const y of [-1.25, 1.25]) bolt(builder, m, f, side * 4.49, y, 0.82, 0.095)
    builder.box(m.dark, f, side * 4.64, side * 4.63, 0.69, 1.02, 0.37, 0.23, 0.84, (side * Math.PI) / 4)
    builder.box(m.dark, f, side * 4.64, -side * 4.63, 0.69, 1.02, 0.37, 0.23, 0.84, (-side * Math.PI) / 4)
  }
  for (const side of [-1, 1]) {
    builder.box(m.rubber, f, 0, side * 4.54, 0.15, 9.41, 1.08, 0.46)
    builder.box(m.trim, f, 0, side * 4.29, 0.4, 8.41, 0.51, 0.45, 0.97)
    builder.box(secret ? m.dark : m.warning, f, 0, side * 4.4, 0.67, 7.5, 0.2, 0.08, 1, 0, 3, 1)
  }

  if (!secret) {
    const v = vertical ? 5.23 : 5.17
    builder.box(m.rubber, f, 0, v, 0.24, 7.8, 1.38, 0.41)
    builder.plane(m.sign(target.name, access(link, vertical), room.light), f, 0, v, 0.47, 7.54, 1.12)
  }
}

/** Name und Türstatus für das Schild über einer Öffnung. */
const access = (link: Link, vertical: boolean) =>
  link.door === 'mission'
    ? 'Freigabe erforderlich'
    : link.door === 'red'
      ? 'Zugangskarte Rot'
      : link.door === 'blue'
        ? 'Zugangskarte Blau'
        : vertical
          ? 'Schachtverbindung'
          : 'Druckschleuse'

/** Stahlring in der Mündung eines Gangs samt Wegweiser an der Felswand. */
function mouth(
  b: Builder,
  m: Materials,
  terrain: Terrain,
  tunnel: Tunnel,
  room: Room,
  target: Room,
  link: Link,
) {
  const { axis: direction } = tunnel
  const into = room.at[direction] < tunnel.center[direction] ? -1 : 1
  const edge = into < 0 ? tunnel.from : tunnel.to
  const inward = axis(direction, into)
  const p = new Vector3(...tunnel.center)
  const upright = direction === 1 ? axis(2) : axis(1)
  const beside = new Vector3().crossVectors(upright, inward)
  const probe = new Vector3()
  const width = (s: number) => {
    p.setComponent(direction, s)
    let sum = 0
    for (let i = 0; i < 8; i++) {
      const angle = (i * Math.PI) / 4
      probe.copy(upright).multiplyScalar(Math.cos(angle)).addScaledVector(beside, Math.sin(angle))
      sum += Math.min(7, terrain.reach(p, probe, 7))
    }
    return sum / 8
  }
  let s = edge
  for (let step = 0; step < 4.5; step += 0.5) if (width(edge + into * step) < 4.6) s = edge + into * step
  p.setComponent(direction, s)
  const secret = link.door === 'secret'
  const color = link.door === 'red' ? m.red : link.door === 'blue' ? m.blue : m.white
  hoop(b, terrain, p, axis(direction), 18, (f, w, k) => {
    b.box(m.rubber, f, 0, 0, 0.05, w * 1.1, 1.15, 0.6, 0.8)
    b.box(secret ? m.dark : m.trim, f, 0, 0, 0.33, w * 1.04, 0.72, 0.16, 0.9)
    if (secret) return
    b.box(m.paint, f, 0, 0, 0.45, w * (k % 3 ? 0.5 : 0.98), 0.5, 0.14)
    if (k % 3 === 1) b.box(color, f, 0, 0, 0.54, w * 0.72, 0.13, 0.07)
    else bolt(b, m, f, 0, 0, 0.55, 0.08)
  })
  if (secret) return
  // Schild auf Auslegern, ausgerichtet zum Raum
  const from = new Vector3(...tunnel.center).addScaledVector(upright, 5.5)
  from.setComponent(direction, edge + into * Math.min(8, room.size[direction] / 2))
  if (terrain.at(from) < 0.4) return
  const back = inward.clone().negate()
  const depth = terrain.reach(from, back, 12)
  const plate = from.clone().addScaledVector(back, Math.max(0, depth - 0.75))
  const f = frame(plate, new Vector3().crossVectors(upright, inward), upright)
  for (const x of [-1, 1]) b.tube(m.dark, at(f, x * 2.3, 0, -0.1), at(f, x * 2.3, 0.35, -2.2), 0.13)
  b.box(m.rubber, f, 0, 0, 0, 6.5, 1.22, 0.3)
  b.box(m.trim, f, 0, -0.66, 0.05, 6.5, 0.09, 0.36, 0.8)
  b.plane(m.sign(target.name, access(link, direction === 1), room.light), f, 0, 0, 0.17, 6.2, 1.02)
}

function lamps(b: Builder, m: Materials, terrain: Terrain, room: Room, quality: number) {
  const center = new Vector3(...room.at)
  const direction = new Vector3()
  const powered = room.decor !== 'blackout'
  const count = quality ? 10 : 7
  for (const [height, turn] of [
    [0.62, 0],
    [-0.5, 0.5],
  ])
    for (let i = 0; i < count; i++) {
      const angle = ((i + turn) / count) * Math.PI * 2
      direction
        .set(Math.cos(angle) * room.size[0], height * room.size[1], Math.sin(angle) * room.size[2])
        .normalize()
      const f = mount(terrain, center, direction)
      const open = terrain.tunnels.some((tunnel) =>
        [0, 1, 2].every((k) =>
          k === tunnel.axis
            ? f.origin.getComponent(k) > tunnel.start && f.origin.getComponent(k) < tunnel.end
            : Math.abs(f.origin.getComponent(k) - tunnel.center[k]) < 5,
        ),
      )
      if (!open) fixture(b, m, f, 0, 0, 0.04, height > 0 ? 2.1 : 1.1, false, powered)
    }
}

export function makeRoom(
  primitives: Primitives,
  m: Materials,
  living: Living,
  terrain: Terrain,
  level: Level,
  index: number,
  links: Passage[],
  quality: number,
) {
  const room = level.rooms[index]
  const group = new Group()
  const b = new Builder(primitives)
  if (terrain.flat) clad(b, m, terrain, level, index, links, quality)
  else {
    for (const tunnel of terrain.tunnels) {
      const link = level.links[tunnel.link]
      if (link.a !== room.id && link.b !== room.id) continue
      const target = level.rooms.find((entry) => entry.id === (link.a === room.id ? link.b : link.a))
      if (target) mouth(b, m, terrain, tunnel, room, target, link)
    }
    lamps(b, m, terrain, room, quality)
  }
  growRoom(b, m, living, terrain, level, index, quality)
  return { group, builder: b }
}

/** Außenposten und Hohe Warte: ebene Verkleidung, durch die stellenweise Fels bricht. */
function clad(
  b: Builder,
  m: Materials,
  terrain: Terrain,
  level: Level,
  index: number,
  links: Passage[],
  quality: number,
) {
  const room = level.rooms[index]
  const rand = seeded((index + 17) * 7231 + level.theme * 83)
  for (let dir = 0; dir < 3; dir++)
    for (const sign of [-1, 1]) {
      const near = links.find(
        (link) =>
          link.direction === dir &&
          ((link.first === index && link.sign === sign) || (link.second === index && link.sign === -sign)),
      )
      const f = face(
        new Vector3(...room.at).addScaledVector(axis(dir, sign), room.size[dir] / 2 - terrain.inset),
        dir,
        sign,
      )
      const w = room.size[dir === 0 ? 2 : 0]
      const h = room.size[dir === 1 ? 2 : 1]
      const kind = dir !== 1 ? 2 : sign < 0 ? 1 : 0
      if (near) {
        tiles(b, m, f, -w / 2, -4, -h / 2, h / 2, room, rand, kind, quality)
        tiles(b, m, f, 4, w / 2, -h / 2, h / 2, room, rand, kind, quality)
        tiles(b, m, f, -4, 4, -h / 2, -4, room, rand, kind, quality)
        tiles(b, m, f, -4, 4, 4, h / 2, room, rand, kind, quality)
        gate(
          b,
          m,
          f,
          room,
          level.rooms[near.first === index ? near.second : near.first],
          near.link,
          dir === 1,
        )
      } else {
        tiles(b, m, f, -w / 2, w / 2, -h / 2, h / 2, room, rand, kind, quality)
      }
      surround(b, m, f, w, h, dir !== 1, rand, Boolean(near), room.decor !== 'blackout')
      if (dir !== 1) {
        const count = Math.max(2, Math.floor(w / 9))
        for (let strip = 0; strip < count; strip++) {
          const u = (strip + 0.5 - count / 2) * (w / count)
          if (near && Math.abs(u) < 5.4) continue
          fixture(
            b,
            m,
            f,
            u,
            h / 2 - 1.11,
            0.22,
            Math.min(3.2, w / count - 0.45),
            false,
            room.decor !== 'blackout',
          )
        }
        for (const side of [-1, 1]) {
          const u = side * (w / 2 - 1.48)
          if (near && Math.abs(u) < 5) continue
          b.box(m.rubber, f, u, 0, 0.27, 0.48, h - 1.05, 0.44, 0.73)
          b.box(m.dark, f, u, 0, 0.53, 0.27, h - 1.2, 0.26, 0.91)
          b.box(m.trim, f, u + side * 0.09, 0, 0.66, 0.062, h - 1.52, 0.045, 0.77)
        }
      }
    }
}

export function makeTunnel(
  primitives: Primitives,
  m: Materials,
  living: Living,
  terrain: Terrain,
  tunnel: Tunnel | undefined,
  quality: number,
) {
  const group = new Group()
  if (!tunnel) return group
  const b = new Builder(primitives)
  growTunnel(b, m, living, terrain, tunnel, quality)
  b.finish(group)
  return group
}
