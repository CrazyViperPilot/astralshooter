import { Group, Vector3 } from 'three'
import { at, axis, Builder, frame } from './builder'
import type { Frame, Primitives } from './builder'
import { face, fixture } from './shell'
import type { Materials } from './materials'
import { machineWall } from '../../core/terrain'
import type { Room } from '../../core/types'

export interface Motion {
  object: Group
  speed: number
  phase: number
}

const massive = new Set([
  'reactor',
  'turbine',
  'antenna',
  'excavator',
  'smelter',
  'foundry',
  'singularity',
  'seal',
])
const panels = new Set(['server', 'lab', 'blackout', 'assembly', 'lattice'])

function conduit(
  b: Builder,
  m: Materials,
  f: Frame,
  u: number,
  x: number,
  y: number,
  h: number,
  d: number,
  r: number,
) {
  const bends = [
    at(f, u, y, d),
    at(f, u, y + h - r * 2, d),
    at(f, u + x * 0.22, y + h, d),
    at(f, u + x * 0.72, y + h, d),
    at(f, u + x, y + h + r * 2, d),
    at(f, u + x, y + h + r * 2, d - 0.67),
  ]
  for (let i = 1; i < bends.length; i++) b.tube(i === 3 ? m.brass : m.dark, bends[i - 1], bends[i], r)
  for (let i = 1; i < bends.length - 1; i++) {
    const p = bends[i]
    const collar = frame(p, f.right, f.up)
    b.roll(m.rubber, collar, 0, 0, 0, r * 1.35, r * 1.24, 'hex')
    b.roll(m.trim, collar, 0, 0, r * 0.26, r * 1.11, r * 1.12, 'hex', 0.89)
  }
}

function tower(
  b: Builder,
  m: Materials,
  f: Frame,
  u: number,
  v: number,
  w: number,
  h: number,
  marker: string,
  powered = true,
  dock = false,
) {
  b.box(m.rubber, f, u, v, 0.47, w + 0.42, h + 0.19, 0.88, 0.85)
  b.box(m.dark, f, u, v, 0.84, w, h - 0.04, 1.1, 0.91)
  b.plate(m.paint, f, u, v, 1.42, w - 0.093, h - 0.15, 1.09)
  for (const x of [-1, 1]) {
    const side = u + x * w * 0.44
    b.box(m.trim, f, side, v, 1.51, 0.155, h - 0.43, 0.22, 0.87)
    b.box(m.brass, f, side + x * 0.09, v, 1.62, 0.061, h - 0.65, 0.066, 0.87)
    b.box(m.rubber, f, side, v + h * 0.325, 1.64, 0.35, 0.76, 0.31, 0.89)
    if (powered) b.box(m.faint, f, side, v + h * 0.325, 1.81, 0.088, 0.43, 0.075)
  }
  b.box(m.warning, f, u, v - h * 0.445, 1.47, w * 0.777, 0.23, 0.09, 0.8, 0, 2, 1)
  b.box(m.rubber, f, u, v + h * 0.29, 1.49, w * 0.72, h * 0.205, 0.12, 0.87)
  for (let i = 0; i < 5; i++) {
    b.box(m.dark, f, u, v + h * (0.218 + i * 0.035), 1.59, w * 0.62, h * 0.013, 0.15, 1)
    b.box(m.trim, f, u, v + h * (0.228 + i * 0.035), 1.65, w * 0.58, 0.039, 0.08, 0.8)
  }
  b.plane(
    m.sign(
      marker,
      dock ? 'Andockbucht · 01-A' : powered ? 'Stromversorgung · Aktiv' : 'Notversorgung · Wartung',
      dock ? m.palette.accent : m.palette.lamp,
      true,
    ),
    f,
    u,
    v - 0.31,
    1.54,
    w * 0.8,
    w * 0.228,
  )
  const bottom = v - h * 0.24
  b.box(m.rubber, f, u, bottom, 1.52, w * 0.58, h * 0.17, 0.18, 1)
  b.box(m.steel, f, u, bottom, 1.625, w * 0.46, h * 0.13, 0.105, 1)
  b.box(m.glass, f, u, bottom, 1.686, w * 0.35, h * 0.062, 0.04, 0.68)
}

function turbine(
  b: Builder,
  p: Primitives,
  m: Materials,
  group: Group,
  motions: Motion[],
  f: Frame,
  u: number,
  v: number,
  radius: number,
  marker: string,
  theme: number,
) {
  b.box(m.rubber, f, u, v, 0.86, radius * 2.35, radius * 2.35, 1.75, 0.78)
  b.plate(m.paint, f, u, v, 1.76, radius * 2.3, radius * 2.31, 0.91)
  b.roll(m.rubber, f, u, v, 1.9, radius * 1.09, 0.75, 'round', 0.8)
  b.roll(m.trim, f, u, v, 2.2, radius * 1.04, 0.45, 'round', 0.84)
  b.roll(m.dark, f, u, v, 2.45, radius * 0.92, 0.28, 'round', 0.81)
  b.roll(m.rubber, f, u, v, 2.6, radius * 0.84, 0.1, 'round', 0.72)
  b.ring(m.brass, f, u, v, 2.586, radius * 0.976, 0.92)
  b.ring(m.faint, f, u, v, 2.67, radius * 0.871)
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4
    b.roll(
      m.trim,
      f,
      u + Math.cos(angle) * radius,
      v + Math.sin(angle) * radius,
      2.79,
      radius * 0.07,
      0.23,
      'hex',
    )
  }
  b.plane(
    m.sign(marker, 'Mechanik · Vorsicht', m.palette.accent),
    f,
    u,
    v - radius * 1.23,
    1.79,
    radius * 1.92,
    radius * 0.35,
  )
  const spin = new Group()
  const bf = frame(new Vector3(), axis(0), axis(1))
  const rotor = new Builder(p)
  const blades = theme === 5 ? 7 : 6
  for (let i = 0; i < blades; i++) {
    const ang = (i * Math.PI * 2) / blades
    const x = Math.cos(ang) * radius * 0.48
    const y = Math.sin(ang) * radius * 0.48
    rotor.box(m.dark, bf, x, y, 0, radius * 0.64, radius * 0.23, 0.21, 1, ang + 0.33)
    rotor.box(m.steel, bf, x, y, 0.13, radius * 0.61, radius * 0.11, 0.07, 0.87, ang + 0.33)
    rotor.box(theme === 5 ? m.amber : m.faint, bf, x, y, 0.18, radius * 0.5, 0.06, 0.044, 0.85, ang + 0.33)
  }
  rotor.roll(m.trim, bf, 0, 0, 0.2, radius * 0.234, 0.36, 'hex')
  rotor.roll(m.rubber, bf, 0, 0, 0.42, radius * 0.174, 0.12, 'round')
  rotor.roll(m.amber, bf, 0, 0, 0.49, radius * 0.091, 0.033, 'round')
  rotor.finish(spin)
  const mount = new Group()
  mount.position.copy(at(f, u, v, 2.78))
  mount.quaternion.copy(f.rotation)
  mount.add(spin)
  group.add(mount)
  motions.push({ object: spin, speed: theme === 5 ? 0.66 : 0.43, phase: u * 0.733 })
}

function furnace(b: Builder, m: Materials, f: Frame, u: number, v: number, w: number, h: number) {
  const heat = m.light('#ff6420', 1.72)
  b.box(m.rubber, f, u, v, 0.4, w, h, 0.8, 0.83)
  b.plate(m.paint, f, u, v, 0.83, w * 0.96, h * 0.97, 1.04)
  b.box(m.rubber, f, u, v, 0.89, w * 0.69, h * 0.75, 0.34)
  b.box(m.dark, f, u, v, 1.12, w * 0.57, h * 0.69, 0.12)
  for (let i = 0; i < 8; i++) {
    const y = v + (i - 3.5) * h * 0.073
    b.box(heat, f, u, y, 1.2, w * 0.482, h * 0.042, 0.14, 1)
    b.box(m.rubber, f, u, y + h * 0.026, 1.31, w * 0.57, h * 0.019, 0.2, 0.88)
  }
  for (const s of [-1, 1]) {
    b.box(m.trim, f, u + s * w * 0.338, v, 1.05, w * 0.074, h * 0.819, 0.25, 0.9)
    b.box(m.brass, f, u + s * w * 0.342, v, 1.19, 0.054, h * 0.73, 0.059, 1)
  }
  b.box(m.warning, f, u, v - h * 0.442, 0.9, w * 0.52, h * 0.035, 0.12, 0.87, 0, 2, 1)
  b.box(m.rubber, f, u, v + h * 0.41, 1.1, w * 0.78, h * 0.174, 1.06)
  b.plane(
    m.sign('WÄRMESCHUTZ', 'Schleuse · Hochtemperatur', '#ffb367', true),
    f,
    u,
    v + h * 0.41,
    1.64,
    w * 0.75,
    h * 0.156,
  )
}

function prism(b: Builder, m: Materials, f: Frame, u: number, v: number, w: number, h: number) {
  b.box(m.rubber, f, u, v, 0.38, w, h, 0.78, 0.7)
  b.plate(m.paint, f, u, v, 0.79, w * 0.95, h * 0.93, 1.02)
  b.box(m.dark, f, u, v, 1.13, w * 0.54, w * 0.54, 0.64, 0.85, Math.PI / 4)
  b.box(m.trim, f, u, v, 1.48, w * 0.44, w * 0.44, 0.19, 0.94, Math.PI / 4)
  b.box(m.rubber, f, u, v, 1.63, w * 0.41, w * 0.41, 0.16, 0.82, Math.PI / 4)
  for (const s of [-1, 1])
    for (const y of [-1, 1]) {
      const edgeX = u + s * w * 0.163
      const edgeY = v + y * w * 0.163
      b.box(m.amber, f, edgeX, edgeY, 1.77, w * 0.438, 0.106, 0.12, 1, (Math.PI / 4) * -s * y)
      b.box(m.faint, f, u + s * w * 0.34, v + y * h * 0.32, 1.0, 0.068, h * 0.196, 0.095, 1, s * y * 0.27)
    }
  b.roll(m.glass, f, u, v, 1.73, w * 0.11, 0.25, 'hex', 0.89)
  b.ring(m.faint, f, u, v, 1.89, w * 0.139)
  b.plane(
    m.sign('NULLPUNKT', 'Prismatischer Zugang', m.palette.accent, true),
    f,
    u,
    v - h * 0.358,
    0.87,
    w * 0.78,
    h * 0.14,
  )
}

function energyCrown(
  b: Builder,
  m: Materials,
  f: Frame,
  radius: number,
  width: number,
  height: number,
  theme: number,
) {
  const v = height * 0.5 - radius - 0.86
  for (const s of [-1, 1]) {
    b.tube(m.rubber, at(f, s * radius * 1.04, v, 1.42), at(f, s * width * 0.43, v, 1.42), 0.72)
    b.tube(m.trim, at(f, s * radius * 1.08, v, 1.42), at(f, s * width * 0.42, v, 1.42), 0.48)
    for (let i = 0; i < 5; i++) {
      const x = s * (radius * 1.13 + ((width * 0.41 - radius * 1.13) * i) / 4)
      b.box(m.dark, f, x, v, 1.42, 0.24, 1.4, 1.42, 0.87)
      b.box(m.amber, f, x, v, 2.18, 0.107, 0.63, 0.084, 1)
    }
  }
  b.roll(m.rubber, f, 0, v, 1.07, radius * 1.04, 1.94, 'round', 0.8)
  b.roll(m.dark, f, 0, v, 2.08, radius * 0.98, 0.37, 'round', 0.89)
  b.ring(m.brass, f, 0, v, 2.37, radius * 0.925)
  b.ring(m.amber, f, 0, v, 2.79, radius * 0.808)
  b.ring(m.faint, f, 0, v, 2.87, radius * 0.652)
  b.ring(m.amber, f, 0, v, 2.92, radius * 0.315)
  b.roll(m.glass, f, 0, v, 2.84, radius * 0.269, 0.3, 'hex')
  for (let i = 0; i < 12; i++) {
    const angle = (Math.PI * i) / 6
    const x = Math.cos(angle) * radius * 0.84
    const y = v + Math.sin(angle) * radius * 0.84
    b.box(m.trim, f, x, y, 2.89, radius * 0.208, 0.166, 0.35, 0.92, angle)
    b.box(m.white, f, x, y, 3.1, radius * 0.129, 0.084, 0.065, 1, angle)
  }
  b.plane(
    m.sign(
      theme === 5 ? 'EREIGNISHORIZONT' : 'PRIMÄRVERTEILER',
      theme === 5 ? 'Kopplung · Nullpunkt' : 'Gefahr · Hochspannung',
      m.palette.lamp,
      true,
    ),
    f,
    0,
    v - radius * 0.48,
    2.93,
    radius * 0.93,
    radius * 0.24,
  )
}

function shaftMachinery(b: Builder, m: Materials, f: Frame, width: number, height: number) {
  const y = height * 0.5 - 5
  const span = Math.min(width * 0.51, 14)
  b.box(m.rubber, f, 0, y, 1.38, span, 2.38, 2.12, 0.91)
  b.box(m.paint, f, 0, y, 2.66, span * 0.92, 1.91, 0.54, 1.04)
  b.box(m.warning, f, 0, y - 0.76, 2.96, span * 0.86, 0.31, 0.11, 0.93, 0, 3, 1)
  b.plane(
    m.sign('FÖRDERWERK', 'Seilzug · Hauptschacht', m.palette.accent, true),
    f,
    0,
    y + 0.34,
    2.99,
    span * 0.61,
    0.97,
  )
  for (const s of [-1, 1]) {
    const x = span * 0.43 * s
    const top = at(f, x, y - 0.3, 2.55)
    const low = at(f, x, -height * 0.5 + 0.7, 2.55)
    b.tube(m.rubber, top, low, 0.2)
    b.tube(
      m.trim,
      top.clone().addScaledVector(f.normal, 0.19),
      low.clone().addScaledVector(f.normal, 0.19),
      0.064,
    )
    b.roll(m.dark, f, x, y - 1.1, 2.72, 0.65, 0.71, 'round')
    b.ring(m.faint, f, x, y - 1.1, 3.1, 0.49)
    for (let i = 0; i < 5; i++) {
      const ty = y - 2.85 - (i * (height - 11)) / 5
      b.box(m.dark, f, x, ty, 1.2, 0.37, 0.31, 2.77, 0.82)
      b.box(m.trim, f, x, ty, 2.82, 0.22, 0.21, 0.23, 0.87)
      b.box(m.amber, f, x, ty, 2.98, 0.081, 0.099, 0.063)
    }
  }
}

function cells(
  b: Builder,
  m: Materials,
  f: Frame,
  u: number,
  low: number,
  w: number,
  unit: number,
  theme: number,
) {
  const amount = theme === 4 ? 4 : 3
  const gap = w / (amount + 0.2)
  for (let i = 0; i < amount; i++) {
    const x = u + (i - (amount - 1) / 2) * gap
    const top = low + unit * (6.8 - (i % 2) * 0.7)
    const bottom = low + unit * 0.83
    const r = gap * 0.34
    b.tube(m.rubber, at(f, x, bottom - 0.3, 1.5), at(f, x, top + 0.38, 1.5), r * 1.32)
    b.tube(m.trim, at(f, x, bottom, 1.5), at(f, x, top, 1.5), r * 1.1)
    b.tube(theme === 2 ? m.amber : m.glass, at(f, x, bottom + 0.32, 1.53), at(f, x, top - 0.33, 1.53), r)
    for (let j = 0; j < 4; j++) {
      const y = bottom + ((top - bottom) * j) / 3
      b.tube(m.rubber, at(f, x, y - 0.11, 1.53), at(f, x, y + 0.11, 1.53), r * 1.19)
      b.box(m.trim, f, x, y, 1.56 + r, 1.25 * r, 0.08, 0.16, 0.82)
    }
    b.box(m.faint, f, x, bottom + (top - bottom) * 0.5, 1.54 + r, 0.083, (top - bottom) * 0.82, 0.14)
  }
  b.box(m.warning, f, u, low + 0.34, 2.25, w, 0.21, 0.08, 0.81, 0, 2, 1)
}

function freight(b: Builder, m: Materials, f: Frame, x: number, v: number, w: number, theme: number) {
  const n = theme === 1 ? 4 : 3
  for (let i = 0; i < n; i++) {
    const u = x + ((i - (n - 1) / 2) * w) / n
    const width = (w / n) * 0.93
    const depth = 1.6 + (i % 2) * 0.44
    const h = 1.1 + (i % 2) * 0.49
    const y = v + h / 2
    b.box(m.rubber, f, u, y, depth * 0.5, width, h, depth, 0.89)
    b.box(m.steel, f, u, y, depth * 0.64, width * 0.86, h * 0.89, depth * 0.74, 0.97)
    b.plate(m.paint, f, u, y, depth * 1.014, width * 0.78, h * 0.74, 1)
    for (const side of [-1, 1]) {
      b.box(m.trim, f, u + side * width * 0.402, y, depth * 1.029, 0.13, h * 0.81, 0.18, 0.83)
    }
    b.box(m.warning, f, u, y - h * 0.33, depth * 1.022, width * 0.67, 0.12, 0.08, 0.85)
    b.box(m.rubber, f, u, y + h * 0.19, depth * 1.066, width * 0.32, 0.15, 0.104, 0.75)
    b.box(m.faint, f, u, y + h * 0.2, depth * 1.127, width * 0.18, 0.049, 0.044)
  }
}

function lattice(
  b: Builder,
  m: Materials,
  f: Frame,
  u: number,
  v: number,
  w: number,
  h: number,
  theme: number,
) {
  b.box(m.rubber, f, u, v, 0.22, w, h, 0.43, 0.7)
  const rows = theme === 5 ? 6 : 5
  for (let j = 0; j < rows; j++) {
    const y = v + ((j - (rows - 1) / 2) * h) / rows
    b.box(m.dark, f, u, y, 0.54, w * 0.84, h * 0.135, 0.72, 1)
    b.box(m.trim, f, u, y + h * 0.052, 0.954, w * 0.79, 0.058, 0.12, 0.75)
    b.box(m.paint, f, u, y, 1.01, w * 0.69, h * 0.085, 0.15, 0.76)
    b.box(m.rubber, f, u, y, 1.1, w * 0.48, h * 0.056, 0.1, 0.9)
    for (let i = 0; i < 8; i++) {
      const x = u + (i - 3.5) * w * 0.052
      const light = (i + j) % 3 === 1 ? m.amber : m.faint
      b.box(light, f, x, y, 1.16, 0.045, h * 0.024, 0.037)
    }
  }
  for (const s of [-1, 1]) b.box(m.brass, f, u + s * w * 0.452, v, 0.99, 0.063, h * 0.94, 0.092, 0.82)
}

/** Schlafkapseln in Reihen übereinander. Hinter dem Glas liegt jeweils ein Mensch. */
function capsules(b: Builder, m: Materials, f: Frame, u: number, low: number, w: number, h: number) {
  const columns = Math.max(2, Math.floor(w / 2))
  const rows = Math.max(2, Math.floor(h / 3))
  b.box(m.dark, f, u, low + h / 2, 0.2, w, h, 0.4, 0.9)
  for (let j = 0; j < rows; j++) {
    const y = low + ((j + 0.5) * h) / rows
    b.box(m.rubber, f, u, y - 1.32, 0.95, w * 0.98, 0.16, 1.5, 0.9)
    for (let i = 0; i < columns; i++) {
      const x = u + ((i + 0.5) / columns - 0.5) * w * 0.96
      b.tube(m.trim, at(f, x, y - 1.2, 0.85), at(f, x, y - 0.98, 0.85), 0.8)
      b.tube(m.trim, at(f, x, y + 0.98, 0.85), at(f, x, y + 1.2, 0.85), 0.8)
      b.tube(m.amber, at(f, x, y - 0.98, 0.72), at(f, x, y + 0.98, 0.72), 0.6, 0.55)
      // Umriss des Schlafenden
      b.roll(m.rubber, f, x, y + 0.52, 1.24, 0.19, 0.2, 'round')
      b.roll(m.rubber, f, x, y + 0.08, 1.24, 0.31, 0.18, 'round')
      b.box(m.rubber, f, x, y - 0.42, 1.24, 0.36, 0.84, 0.18)
      for (const side of [-1, 1]) b.box(m.steel, f, x + side * 0.66, y, 1.0, 0.13, 1.96, 0.72)
      // Einzelne Lichter pulsen heller, damit die Wand nicht wie eine Tapete wirkt.
      b.box((i * 7 + j * 5) % 6 ? m.faint : m.white, f, x, y + 1.09, 1.68, 0.3, 0.07, 0.05)
    }
  }
}

/** Eine Hälfte der Markentafel: vier Reihen zu sechs Marken. Rechts unten hängt die jüngste. */
function tagBoard(
  b: Builder,
  m: Materials,
  f: Frame,
  u: number,
  v: number,
  w: number,
  h: number,
  last: boolean,
) {
  b.box(m.rubber, f, u, v, 0.55, w + 0.5, h + 0.5, 1.1, 0.8)
  b.box(m.paint, f, u, v, 1.12, w, h, 0.1, 0.85)
  for (const side of [-1, 1]) b.box(m.trim, f, u + (side * w) / 2, v, 1.2, 0.2, h + 0.3, 0.26, 0.9)
  b.plane(
    m.sign(
      last ? 'Falken' : 'Markentafel',
      last ? 'Marke 42 bis 48 · unter Tage' : 'Schicht Neun · 41 unter Tage',
      m.palette.lamp,
    ),
    f,
    u,
    v + h / 2 - h * 0.11,
    1.24,
    w * 0.86,
    h * 0.17,
  )
  for (let j = 0; j < 4; j++) {
    const y = v + h * (0.2 - j * 0.185)
    b.box(m.dark, f, u, y + h * 0.045, 1.22, w * 0.9, 0.07, 0.12)
    for (let i = 0; i < 6; i++) {
      const fresh = last && j === 3 && i === 5
      const x = u + ((i + 0.5) / 6 - 0.5) * w * 0.88
      const r = Math.min(w * 0.058, h * 0.07)
      b.roll(m.steel, f, x, y + h * 0.045, 1.33, 0.05, 0.16, 'round')
      b.roll(
        fresh ? m.white : m.brass,
        f,
        x,
        y - r * 0.6,
        1.3,
        r,
        0.07,
        'round',
        fresh ? 1 : 0.8 + (i % 3) * 0.1,
      )
      b.box(m.dark, f, x, y - r * 0.6, 1.35, r * 1.1, r * 0.3, 0.02)
    }
  }
}

/** Wrack eines Falken: Rumpf, abgerissene Tragfläche, geborstene Kanzel. */
function wreck(b: Builder, m: Materials, f: Frame, u: number, low: number, w: number) {
  const s = w / 8
  const v = low + 2.6 * s
  // Helles Blaugrau, damit der Jäger auch im gelben Licht als fremdes Schiff auffällt.
  const hull = m.plates[12]
  const stripe = m.light('#ff6b2c', 0.45)
  b.box(hull, f, u, v, 2.6, 6.4 * s, 1.7 * s, 2.2 * s, 1.1, 0.32)
  b.box(m.steel, f, u + 0.2 * s, v + 0.85 * s, 2.5, 4.4 * s, 0.6 * s, 1.5 * s, 1, 0.32)
  b.box(m.dark, f, u - 3.4 * s, v - 1.12 * s, 2.6, 1.6 * s, 1.1 * s, 1.5 * s, 1, 0.32)
  b.box(m.glass, f, u + 1.7 * s, v + 1.5 * s, 2.7, 1.8 * s, 0.7 * s, 1.1 * s, 0.6, 0.32)
  b.box(hull, f, u + 1.2 * s, v + 1.75 * s, 3.1, 0.1 * s, 1.2 * s, 0.1 * s, 1, -0.4)
  b.box(hull, f, u + 0.6 * s, v - 0.3 * s, 4.7, 2.2 * s, 0.24 * s, 3.2 * s, 1, 0.5)
  b.box(hull, f, u - 1.9 * s, v + 2.6 * s, 1.5, 0.3 * s, 4.2 * s, 2 * s, 0.95, -0.7)
  b.box(stripe, f, u + 0.6 * s, v - 0.18 * s, 6.1, 2.24 * s, 0.26 * s, 0.7 * s, 1, 0.5)
  b.box(stripe, f, u - 0.74 * s, v + 3.98 * s, 1.55, 0.34 * s, 0.9 * s, 2.04 * s, 0.95, -0.7)
  b.box(m.dark, f, u - 0.6 * s, v + 0.1 * s, 2.7, 0.16 * s, 1.75 * s, 2.24 * s, 1, 0.32)
  b.box(m.dark, f, u + 2.4 * s, v + 0.75 * s, 2.7, 0.12 * s, 1.5 * s, 2.1 * s, 1, 0.32)
  for (const side of [-1, 1]) {
    b.roll(m.rubber, f, u - 2.6 * s, v - 0.8 * s + side * 0.55 * s, 3.75, 0.62 * s, 0.7 * s, 'cone')
    b.ring(m.amber, f, u - 2.6 * s, v - 0.8 * s + side * 0.55 * s, 4.1, 0.45 * s)
  }
  for (let i = 0; i < 9; i++) {
    const angle = i * 2.4
    const r = (1.6 + i * 0.32) * s
    const x = u + Math.cos(angle) * r
    b.box(
      i % 3 ? m.steel : hull,
      f,
      x,
      low + 0.35 + (i % 2) * 0.2,
      3 + Math.sin(angle) * 1.6,
      0.9 * s,
      0.12,
      0.5 * s,
      0.9,
      angle,
    )
  }
  b.plane(
    m.sign('FALKE 06', 'Bergungsgeschwader · Halden', '#ffb27a', true),
    f,
    u + 0.2 * s,
    v + 0.1 * s,
    2.62 + 1.12 * s,
    3.4 * s,
    0.9 * s,
  )
}

export function landmarks(
  b: Builder,
  primitives: Primitives,
  m: Materials,
  room: Room,
  theme: number,
  index: number,
  group: Group,
  motions: Motion[],
  inset: number,
) {
  const { axis: dir, sign, width, height, machine: twinWidth, offset: p, crown } = machineWall(room)
  // Die Maschinen stehen in Nischen, die das Gelände an derselben Stelle ausspart.
  const plane = room.size[dir] * 0.5 - inset
  const f = face(new Vector3(...room.at).addScaledVector(axis(dir, sign), plane), dir, sign)
  const low = -height * 0.5
  const high = height * 0.5
  const n = (index + 1).toString().padStart(2, '0')
  if (room.decor === 'shaft' && height >= 24 && width >= 21) shaftMachinery(b, m, f, width, height)
  if (crown) {
    energyCrown(b, m, f, crown, width, height, theme)
  }
  if (twinWidth >= 1.8) {
    for (const side of [-1, 1]) {
      const u = p * side
      const unit = Math.min(1.46, height * 0.053)
      const active = room.decor !== 'blackout'
      conduit(
        b,
        m,
        f,
        u - side * twinWidth * 0.39,
        side * twinWidth * 0.65,
        low + 0.46,
        height * 0.71,
        1.2,
        0.142,
      )
      if (room.decor === 'capsules') {
        capsules(b, m, f, u, low + height * 0.14, twinWidth, height * 0.6)
      } else if (room.decor === 'tags') {
        tagBoard(b, m, f, u, low + height * 0.46, twinWidth * 0.94, height * 0.52, side > 0)
      } else if (room.decor === 'wreck' && side < 0) {
        freight(b, m, f, u, low + height * 0.14, twinWidth * 0.8, theme)
      } else if (room.decor === 'wreck') {
        wreck(b, m, f, u * 0.92, low + height * 0.15, twinWidth * 1.75)
      } else if (room.decor === 'dock' && theme === 2) {
        furnace(b, m, f, u, low + height * 0.45, twinWidth * 0.87, height * 0.74)
      } else if (theme === 5 && (room.decor === 'dock' || (room.decor === 'lattice' && side > 0))) {
        prism(b, m, f, u, low + height * 0.46, twinWidth * 0.91, height * 0.74)
      } else if (massive.has(room.decor) || (room.decor === 'dock' && theme === 1)) {
        const radius = Math.min(twinWidth * 0.41, height * 0.24, 4.12)
        const label =
          room.decor === 'singularity'
            ? 'Kernkopplung'
            : theme === 1
              ? 'Förderantrieb ' + (side < 0 ? 'A' : 'B')
              : n + ' · Rotor'
        turbine(
          b,
          primitives,
          m,
          group,
          motions,
          f,
          u,
          Math.min(1.5, low + height * 0.56),
          radius,
          label,
          theme,
        )
        freight(b, m, f, u, low + 0.08, twinWidth * 0.8, theme)
      } else if (panels.has(room.decor) || (room.decor === 'dock' && theme === 4)) {
        lattice(b, m, f, u, low + height * 0.4, twinWidth, height * 0.62, theme)
        b.plane(
          m.sign(
            n + ' · ' + room.name,
            active ? 'Servicebus online' : 'Stromkreis ausgefallen',
            room.light,
            true,
          ),
          f,
          u,
          low + height * 0.76,
          1.05,
          twinWidth * 0.91,
          twinWidth * 0.21,
        )
      } else if (
        ['cryo', 'coolant', 'shaft', 'conveyor', 'workshop'].includes(room.decor) ||
        (room.decor === 'dock' && theme === 3)
      ) {
        cells(b, m, f, u, low + 0.45, twinWidth, unit, theme)
        b.plane(
          m.sign(
            room.name,
            theme === 3 ? 'Kühlmittel · unter Druck' : 'Mechanik · Magnetsystem',
            room.light,
            true,
          ),
          f,
          u,
          low + height * 0.66,
          1.79,
          twinWidth * 0.9,
          twinWidth * 0.21,
        )
      } else if (room.decor === 'storage' || room.secret) {
        freight(b, m, f, u, low + 0.13, twinWidth, theme)
        lattice(b, m, f, u, low + height * 0.43, twinWidth * 0.82, height * 0.34, theme)
        b.plane(
          m.sign(room.name, 'Bestandsführung · Lager', room.light),
          f,
          u,
          low + height * 0.68,
          1.41,
          twinWidth * 0.95,
          twinWidth * 0.22,
        )
      } else {
        const title =
          room.decor === 'dock' ? (side < 0 ? 'ASTRAL // 01' : m.palette.name) : n + ' · ' + room.name
        tower(
          b,
          m,
          f,
          u,
          low + height * 0.45,
          twinWidth * 0.88,
          height * 0.73,
          title,
          active,
          room.decor === 'dock',
        )
        freight(b, m, f, u, low + 0.04, twinWidth * 0.8, theme)
      }
      fixture(b, m, f, u, high - 0.72, 0.52, Math.min(3.1, twinWidth * 0.74), false, active)
    }
  }
}
