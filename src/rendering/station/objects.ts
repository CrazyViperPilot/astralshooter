import { Group, Vector3 } from 'three'
import { axis, Builder, frame } from './builder'
import type { Primitives } from './builder'
import type { Materials } from './materials'
import { face } from './shell'
import type { Passage } from './shell'
import type { Item, ItemType } from '../../core/types'

export interface DoorModel {
  group: Group
  slabs: Group[]
}

export function doorModel(primitives: Primitives, m: Materials, passage: Passage): DoorModel {
  const group = new Group()
  const slabs: Group[] = []
  if (!passage.link.door) return { group, slabs }
  const door = passage.link.door
  const secret = door === 'secret'
  const f =
    passage.direction === 1
      ? frame(new Vector3(), axis(0, -1), axis(2))
      : face(new Vector3(), passage.direction, -1)
  group.position.copy(passage.center)
  group.quaternion.copy(f.rotation)
  const status = door === 'red' ? m.red : door === 'blue' ? m.blue : door === 'mission' ? m.amber : m.white
  for (let i = 0; i < 4; i++) {
    const slab = new Group()
    const b = new Builder(primitives)
    const panel = frame(new Vector3(), axis(0), axis(1))
    b.box(m.rubber, panel, 0, 0, 0, 8.08, 1.998, 0.69, 0.88)
    b.box(secret ? m.steel : m.dark, panel, 0, 0, 0, 7.99, 1.93, 0.77)
    for (const dir of [-1, 1]) {
      const side = frame(new Vector3(), axis(0, dir), axis(1))
      b.plate(m.paint, side, 0, 0, 0.4, 7.61, 1.79, secret ? 0.86 : 1.04)
      b.box(m.trim, side, 0, -0.87, 0.42, 7.55, 0.085, 0.12, 0.87)
      for (const x of [-1, 1]) {
        b.box(m.dark, side, x * 2.83, 0, 0.43, 1.11, 1.61, 0.12, 0.94)
        b.box(m.trim, side, x * 3.12, 0, 0.51, 0.17, 1.44, 0.12, 0.75)
        b.box(secret ? m.dark : status, side, x * 3.45, 0, 0.48, 0.082, 1.17, 0.09)
      }
      if (!secret) {
        b.box(i === 0 ? m.warning : m.dark, side, 0, -0.38, 0.49, 4.14, 0.2, 0.09, 0.91, 0, 2, 1)
        if (i === 2) {
          const label =
            door === 'auto'
              ? 'SCHLEUSE 01'
              : door === 'mission'
                ? 'VERRIEGELT'
                : door === 'red'
                  ? 'ZUTRITT ROT'
                  : 'ZUTRITT BLAU'
          const sub = door === 'auto' ? 'Automatik · Schleusensteuerung' : 'Zutrittskontrolle · Autorisierung'
          b.plane(m.sign(label, sub), side, 0, 0.15, 0.54, 4.32, 0.98)
        }
      }
    }
    b.finish(slab)
    slab.position.y = i * 2 - 3
    group.add(slab)
    slabs.push(slab)
  }
  return { group, slabs }
}

const tokens: Partial<Record<ItemType, [string, string]>> = {
  shield: ['#58c9ff', 'SCHILD'],
  energy: ['#72ffd9', 'ENERGIE'],
  repair: ['#b9edff', 'REPARATUR'],
  rockets: ['#ffac62', 'RAKETEN'],
  ammo: ['#ffdc87', 'MUNITION'],
  upgrade: ['#aef786', 'UPGRADE'],
  invincible: ['#f4c27e', 'SCHUTZFELD'],
  cloak: ['#a58bff', 'TARNUNG'],
  damage: ['#ff686b', 'SCHADENSBONUS'],
  red: ['#ff4e47', 'ZUGANG · ROT'],
  blue: ['#61b6ff', 'ZUGANG · BLAU'],
}

const equipment: Partial<Record<ItemType, [string, string]>> = {
  rescue: ['#64ffcc', 'RETTUNG'],
  terminal: ['#83ffc5', 'TERMINAL'],
  machine: ['#eccc86', 'STEUERUNG'],
  log: ['#6fd5ff', 'LOGBUCH'],
  charger: ['#75ffd3', 'LADESTATION'],
  workshop: ['#94cae9', 'WERKSTATT'],
}

export interface ItemModel {
  type: ItemType
  group: Group
  active: Group
  spent: Group
  spin: number
  bob: number
  owner: number
}

export function itemModel(primitives: Primitives, m: Materials, item: Item, owner: number) {
  const group = new Group()
  const active = new Group()
  const spent = new Group()
  const model: ItemModel = { type: item.type, group, active, spent, spin: 0, bob: 0, owner }
  group.position.set(...item.at)
  group.add(active, spent)
  const b = new Builder(primitives)
  const f = frame(new Vector3(), axis(0), axis(1))
  const flat = frame(new Vector3(), axis(0), axis(2))
  const token = tokens[item.type]
  const station = equipment[item.type]
  if (token) {
    const [color, label] = token
    const light = m.light(color, 1.32)
    model.spin = 0.78
    model.bob = 0.22
    const isKey = item.type === 'red' || item.type === 'blue'
    const size = isKey ? 1.01 : 0.95
    b.roll(m.dark, f, 0, 0, 0, 0.38 * size, 0.44, 'hex')
    b.roll(m.trim, f, 0, 0, 0, 0.32 * size, 0.59, 'hex')
    if (isKey) {
      b.box(m.paint, f, 0, 0, 0, 0.85, 0.58, 0.21)
      b.box(light, f, 0.23, 0, 0.13, 0.29, 0.28, 0.13)
      b.box(light, f, 0.23, 0, -0.13, 0.29, 0.28, 0.13)
      b.box(m.trim, f, -0.36, 0, 0, 0.074, 0.56, 0.27)
    } else {
      b.roll(light, f, 0, 0, 0, 0.234 * size, 0.65, item.type === 'rockets' ? 'cone' : 'hex')
      if (item.type === 'repair') {
        b.box(light, f, 0, 0, 0, 0.88, 0.17, 0.22)
        b.box(light, f, 0, 0, 0, 0.17, 0.88, 0.22)
      }
    }
    b.ring(light, flat, 0, 0, -0.36, 0.63 * size)
    b.ring(m.faint, f, 0, 0, 0, 0.69 * size)
    b.plane(m.sign(label, 'Bergungsmodul', color, true), f, 0, -0.88, 0.08, 1.4, 0.34)
  } else if (station) {
    const [color, label] = station
    const light = m.light(color, 1.42)
    const log = item.type === 'log'
    const wide = log ? 0.97 : 1.67
    const tall = log ? 1.18 : 2.6
    const depth = log ? 0.38 : 0.83
    model.spin = log ? 0.39 : 0
    model.bob = log ? 0.2 : 0
    if (item.type === 'rescue') {
      for (const sign of [-1, 1]) {
        b.roll(m.trim, flat, 0, 0, sign * 1.35, 1.04, 0.28, 'hex')
        b.ring(light, flat, 0, 0, sign * 1.5, 0.84)
        b.box(light, f, 0, 0, sign * 0.59, 0.48, 0.12, 0.08)
        b.box(light, f, 0, 0, sign * 0.59, 0.12, 0.48, 0.08)
      }
    }
    b.box(m.rubber, f, 0, 0, 0, wide, tall, depth, 0.89)
    b.box(m.paint, f, 0, 0, 0, wide * 0.88, tall * 0.93, depth * 1.1, 1.14)
    b.ring(light, flat, 0, 0, -tall * 0.7, wide * 0.77)
    for (const dir of [-1, 1]) {
      const side = frame(new Vector3(), axis(0, dir), axis(1))
      b.box(m.trim, side, 0, -tall * 0.36, depth * 0.62, wide * 0.9, tall * 0.12, depth * 0.36)
      b.box(m.dark, side, 0, tall * 0.16, depth * 0.56, wide * 0.8, tall * 0.39, depth * 0.22)
      b.plane(
        m.sign(label, log ? 'Besatzungsarchiv' : 'Subsystem · Bereit', color, true),
        side,
        0,
        tall * 0.18,
        depth * 0.71,
        wide * 0.73,
        tall * 0.21,
      )
      b.box(light, side, 0, -tall * 0.14, depth * 0.67, wide * 0.58, 0.048, 0.045)
      for (const x of [-1, 1]) b.box(m.brass, side, x * wide * 0.42, 0, depth * 0.68, 0.059, tall * 0.8, 0.06)
    }
    if (!log) {
      const inactive = new Builder(primitives)
      inactive.box(m.rubber, f, 0, 0, 0, wide, tall, depth)
      inactive.box(m.dark, f, 0, 0, 0, wide * 0.88, tall * 0.93, depth * 1.1)
      for (const dir of [-1, 1]) {
        const side = frame(new Vector3(), axis(0, dir), axis(1))
        inactive.plane(
          m.sign(label, 'Subsystem · Ausgeführt', '#83b2a1', true),
          side,
          0,
          tall * 0.18,
          depth * 0.71,
          wide * 0.73,
          tall * 0.21,
        )
      }
      inactive.finish(spent)
    }
  } else if (item.type === 'barrel') {
    b.roll(m.dark, flat, 0, 0, 0, 0.61, 1.53, 'round')
    b.roll(m.warning, flat, 0, 0, 0, 0.63, 0.63, 'round')
    for (const h of [-0.7, -0.47, 0.47, 0.7]) b.roll(m.trim, flat, 0, 0, h, 0.68, 0.14, 'round')
    b.roll(m.red, flat, 0, 0, -0.805, 0.25, 0.041, 'hex')
  } else if (item.type === 'factory') {
    b.box(m.rubber, f, 0, 0, 0, 4.65, 4.25, 2.1)
    b.box(m.paint, f, 0, 0, 0, 4.4, 3.98, 2.2, 1.09)
    for (const dir of [-1, 1]) {
      const side = frame(new Vector3(), axis(0, dir), axis(1))
      b.roll(m.rubber, side, 0, 0.19, 1.22, 1.37, 0.7, 'round')
      b.ring(m.red, side, 0, 0.19, 1.62, 1.26)
      b.ring(m.amber, side, 0, 0.19, 1.64, 0.48)
      b.plane(
        m.sign('PRODUKTION', 'Fertigung · Live', m.palette.accent, true),
        side,
        0,
        -1.47,
        1.13,
        3.31,
        0.72,
      )
      for (const x of [-1, 1]) b.box(m.warning, side, x * 1.89, 0, 1.15, 0.42, 3.48, 0.21, 0.9, 0, 1, 2.25)
    }
  } else if (item.type === 'checkpoint' || item.type === 'exit') {
    const exit = item.type === 'exit'
    const r = exit ? 2.77 : 1.64
    const light = exit ? m.white : m.blue
    const label = exit ? 'AUSGANG' : 'CHECKPOINT'
    for (let i = 0; i < 8; i++) {
      const angle = (Math.PI * i) / 4
      const x = Math.cos(angle) * r
      const y = Math.sin(angle) * r
      b.box(m.dark, f, x, y, 0, r * 0.58, r * 0.17, 0.65, 1, angle + Math.PI / 2)
      b.box(m.trim, f, x, y, 0.36, r * 0.47, r * 0.09, 0.14, 0.95, angle + Math.PI / 2)
      b.box(light, f, x, y, 0.45, r * 0.36, r * 0.045, 0.075, 1, angle + Math.PI / 2)
    }
    b.ring(light, f, 0, 0, 0, r * 0.98)
    b.ring(m.faint, f, 0, 0, -0.2, r * 0.89)
    b.plane(
      m.sign(label, exit ? 'Freigabe · Ausflug' : 'Navigationsdaten speichern', m.palette.lamp, true),
      f,
      0,
      r + 0.39,
      0.25,
      r * 1.3,
      r * 0.28,
    )
    b.plane(
      m.sign(label, exit ? 'Freigabe · Ausflug' : 'Navigationsdaten speichern', m.palette.lamp, true),
      frame(new Vector3(), axis(0, -1), axis(1)),
      0,
      r + 0.39,
      0.25,
      r * 1.3,
      r * 0.28,
    )
  } else if (item.type === 'heat') {
    model.spin = 0.34
    const hot = m.light('#ff5018', 1.64)
    const glow = m.light('#ff993f', 0.82)
    b.roll(m.rubber, flat, 0, 0, 0, 1.1, 0.38, 'hex', 0.8)
    b.roll(m.warning, flat, 0, 0, 0, 1.13, 0.24, 'hex')
    b.ring(hot, flat, 0, 0, -0.26, 1.17)
    b.ring(glow, flat, 0, 0, 0, 3.43)
    b.ring(hot, flat, 0, 0, 0, 4.61)
    for (let i = 0; i < 8; i++) {
      const angle = (i * Math.PI) / 4
      b.box(m.red, flat, Math.cos(angle) * 4.84, Math.sin(angle) * 4.84, 0, 0.35, 0.19, 0.04, 1, angle)
    }
  }
  b.finish(active)
  return model
}
