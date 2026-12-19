import { Group, Vector3 } from 'three'
import { at, axis, Builder, frame } from './builder'
import type { Frame, Primitives } from './builder'
import type { Materials } from './materials'
import { seeded } from './materials'
import type { Level, Link, Room } from '../../core/types'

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
    builder.plane(
      m.sign(
        target.name,
        link.door === 'mission'
          ? 'Freigabe erforderlich'
          : link.door === 'red'
            ? 'Zugangskarte Rot'
            : link.door === 'blue'
              ? 'Zugangskarte Blau'
              : vertical
                ? 'Schachtverbindung'
                : 'Druckschleuse',
        room.light,
      ),
      f,
      0,
      v,
      0.47,
      7.54,
      1.12,
    )
  }
}

export function makeRoom(
  primitives: Primitives,
  m: Materials,
  level: Level,
  index: number,
  links: Passage[],
  quality: number,
) {
  const room = level.rooms[index]
  const group = new Group()
  const b = new Builder(primitives)
  const rand = seeded((index + 17) * 7231 + level.theme * 83)
  for (let dir = 0; dir < 3; dir++)
    for (const sign of [-1, 1]) {
      const near = links.find(
        (link) =>
          link.direction === dir &&
          ((link.first === index && link.sign === sign) || (link.second === index && link.sign === -sign)),
      )
      const f = face(new Vector3(...room.at).addScaledVector(axis(dir, sign), room.size[dir] / 2), dir, sign)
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
  return { group, builder: b }
}

export function makeTunnel(primitives: Primitives, m: Materials, level: Level, passage: Passage) {
  const group = new Group()
  const b = new Builder(primitives)
  const length = passage.start.distanceTo(passage.end)
  if (length < 0.01) return group
  const room = level.rooms[passage.first]
  const ramp = passage.direction === 1
  const along = axis(passage.direction, passage.sign)
  for (let side = 0; side < 3; side++) {
    if (side === passage.direction) continue
    for (const sign of [-1, 1]) {
      const normal = axis(side, -sign)
      const right = new Vector3().crossVectors(along, normal)
      const f = frame(passage.center.clone().addScaledVector(normal, -4), right, along)
      b.box(m.rubber, f, 0, 0, -0.22, 8.33, length, 0.38, 0.84, 0, 2, Math.ceil(length / 4))
      const panels = Math.max(1, Math.ceil(length / 3))
      for (let i = 0; i < panels; i++) {
        const h = length / panels
        const v = (i + 0.5 - panels * 0.5) * h
        const mat = m.plates[room.material] ?? m.steel
        b.box(m.dark, f, 0, v, -0.13, 7.88, h - 0.075, 0.32, side === 1 ? 0.79 : 1)
        b.plate(mat, f, 0, v, 0.038, 7.71, h - 0.14, side === 1 ? 0.74 : 0.92)
        for (const x of [-1, 1]) {
          b.box(m.paint, f, x * 2.85, v, 0.102, 1.18, h - 0.14, 0.13, 0.82)
          b.box(m.rubber, f, x * 2.85, v, 0.203, 0.53, h - 0.26, 0.18, 0.78)
        }
        b.box(m.trim, f, 0, v - h / 2 + 0.074, 0.098, 7.72, 0.143, 0.17, 0.82)
        b.box(m.dark, f, 0, v - h / 2 + 0.175, 0.093, 7.65, 0.098, 0.15, 0.78)
        if (i % 2 === 0) fixture(b, m, f, side === 1 ? 2.85 : 0, v, 0.113, Math.min(1.9, h - 0.35), true)
        if (i % 2 === 0 && ramp) fixture(b, m, f, -2.85, v, 0.113, Math.min(1.9, h - 0.35), true)
      }
      for (const x of [-1, 1]) {
        b.box(m.rubber, f, x * 3.71, 0, 0.18, 0.39, length, 0.56, 0.81)
        b.box(m.brass, f, x * 3.57, 0, 0.47, 0.074, length - 0.06, 0.04, 0.88)
        b.box(m.warning, f, x * 3.48, 0, 0.105, 0.17, length, 0.062, 0.73, 0, 1, Math.ceil(length / 2))
      }
    }
  }
  b.finish(group)
  return group
}
