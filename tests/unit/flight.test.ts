import { encode, restore } from '../../src/core/storage'
import { describe, expect, it } from 'vitest'
import { Vector3 } from 'three'
import { createState, objectives, target, tick } from '../../src/core/game'
import type { Input, Level, Room, Settings, XYZ } from '../../src/core/types'
import { World } from '../../src/core/world'

const dt = 1 / 90
const idle: Input = {
  x: 0,
  y: 0,
  z: 0,
  yaw: 0,
  pitch: 0,
  roll: 0,
  fire: false,
  alt: false,
  boost: false,
  use: false,
}
const options: Settings = {
  quality: 2,
  resolution: 1,
  fov: 75,
  shadows: true,
  bloom: true,
  particles: 1,
  aa: true,
  cockpit: true,
  shake: true,
  sensitivity: 1,
  invert: false,
  assist: false,
  inertia: 0.35,
  accel: 42,
  master: 1,
  music: 1,
  sfx: 1,
  ambient: 1,
  monitor: false,
  keys: {},
}
const room = (id: string, at: XYZ, size: XYZ = [20, 20, 20]): Room => ({
  id,
  at,
  size,
  name: id,
  rotation: 0,
  material: 0,
  light: '#ffffff',
  decor: '',
  sound: '',
})
const level = (overrides: Partial<Level> = {}): Level => ({
  version: 1,
  id: 'test',
  name: 'Teststation',
  description: '',
  theme: 0,
  start: [0, 0, 0],
  rooms: [room('A', [0, 0, 0])],
  links: [],
  items: [],
  enemies: [],
  next: null,
  ...overrides,
})
const airlock = (door?: 'auto' | 'red' | 'blue' | 'secret' | 'mission') =>
  level({
    rooms: [room('A', [0, 0, 0]), room('B', [0, 0, -36])],
    links: [{ a: 'A', b: 'B', door }],
  })

describe('Flug und Physik', () => {
  it('bewegt und dreht das Schiff um alle lokalen Achsen', () => {
    const data = level()
    const world = new World(data)
    const s = createState(data, 1)
    tick(s, world, { ...idle, x: 1, y: 1, z: 1 }, options, dt)
    expect(s.player.p.x).toBeGreaterThan(0)
    expect(s.player.p.y).toBeGreaterThan(0)
    expect(s.player.p.z).toBeLessThan(0)

    const yaw = createState(data, 1)
    tick(yaw, world, { ...idle, z: 1, yaw: Math.PI / 2 }, options, dt)
    expect(yaw.player.p.x).toBeGreaterThan(0)
    expect(yaw.player.p.z).toBeCloseTo(0, 8)
    const pitch = createState(data, 1)
    tick(pitch, world, { ...idle, z: 1, pitch: Math.PI / 2 }, options, dt)
    expect(pitch.player.p.y).toBeGreaterThan(0)
    expect(pitch.player.p.z).toBeCloseTo(0, 8)

    const roll = createState(data, 1)
    for (let i = 0; i < 150; i++) tick(roll, world, { ...idle, roll: 1, pitch: 0.015 }, options, dt)
    expect(roll.player.q.length()).toBeCloseTo(1, 10)
    const localUp = new Vector3(0, 1, 0).applyQuaternion(roll.player.q)
    tick(roll, world, { ...idle, y: 1 }, options, dt)
    expect(roll.player.p.clone().normalize().dot(localUp)).toBeCloseTo(1, 8)
  })

  it('integriert unterschiedliche Zeitschritte stabil und begrenzt Spitzengeschwindigkeit', () => {
    const data = level({ rooms: [room('A', [0, 0, 0], [200, 200, 200])] })
    const world = new World(data)
    const first = createState(data, 1)
    const second = createState(data, 1)
    for (let i = 0; i < 45; i++) tick(first, world, { ...idle, z: 1 }, options, dt)
    for (let i = 0; i < 90; i++) tick(second, world, { ...idle, z: 1 }, options, dt / 2)
    expect(first.player.v.distanceTo(second.player.v)).toBeLessThan(1e-8)
    expect(first.player.p.distanceTo(second.player.p)).toBeLessThan(0.1)
    for (let i = 0; i < 90; i++) tick(first, world, { ...idle, boost: true }, options, dt)
    expect(first.player.v.length()).toBeCloseTo(36)
    expect(first.player.boost).toBeCloseTo(68)
    for (let i = 0; i < 90; i++) tick(first, world, idle, options, dt)
    expect(first.player.v.length()).toBeLessThan(20)
    expect(first.player.boost).toBeCloseTo(84)
  })

  it('stoppt schnelle Wanddurchdringung und gleitet entlang von Flächen', () => {
    const world = new World(level())
    const p = new Vector3()
    const v = new Vector3(80, 30, 0)
    // Die Verkleidung sitzt 0,6 m vor dem Raumquader.
    world.move(p, v, 0.85, 0.15, [])
    expect(p.x).toBeCloseTo(8.55, 2)
    expect(p.y).toBeCloseTo(4.5, 2)
    expect(v.x).toBeCloseTo(0, 5)
    expect(v.y).toBeCloseTo(30, 2)
    p.set(0, 0, 0)
    v.set(500, 500, 500)
    world.move(p, v, 0.85, 0.5, [])
    for (const coordinate of p.toArray()) {
      expect(coordinate).toBeGreaterThan(3)
      expect(coordinate).toBeLessThan(8.6)
    }
  })

  it('prüft Sichtlinien, räumliche Tunnelränder und die Bewegung durch Türöffnungen', () => {
    const data = airlock('red')
    const world = new World(data)
    const s = createState(data, 1)
    const inside = new Vector3(0, 0, -36)
    const start = new Vector3()
    expect(world.clear(start, inside, s.doors)).toBe(false)
    expect(world.route(start, inside, s.doors)).toEqual(start)
    s.doors[0].open = 0.65
    expect(world.clear(start, inside, s.doors, 0.85)).toBe(true)
    expect(world.clear(new Vector3(0, 3, 0), new Vector3(0, 3, -36), s.doors)).toBe(false)
    s.doors[0].open = 1
    expect(world.clear(new Vector3(3, 0, 0), new Vector3(3, 0, -36), s.doors)).toBe(true)
    expect(world.clear(new Vector3(3, 0, 0), new Vector3(3, 0, -36), s.doors, 0.85)).toBe(false)
    const v = new Vector3(0, 0, -150)
    world.move(start, v, 0.85, 0.24, s.doors)
    expect(start.toArray()).toEqual([0, 0, -36])
    expect(world.room(start)?.id).toBe('B')
    start.set(6.5, 0, 0)
    world.move(start, v, 0.85, 0.02, s.doors)
    expect(start.z).toBeGreaterThan(-3.01)
    for (let i = 0; i < 20; i++) world.move(start, v.set(0, 0, -20), 0.85, 0.02, s.doors)
    expect(world.room(start)?.id).toBe('A')
  })

  it('führt um Wände durch horizontale und vertikale Portale', () => {
    const data = level({
      rooms: [room('A', [0, 0, 0]), room('B', [0, 0, -36]), room('C', [0, 30, -36])],
      links: [
        { a: 'A', b: 'B' },
        { a: 'B', b: 'C' },
      ],
    })
    const world = new World(data)
    const s = createState(data, 1)
    const start = new Vector3(7, 0, 0)
    const end = new Vector3(0, 30, -36)
    expect(world.clear(start, end, s.doors)).toBe(false)
    const horizontal = world.route(start, end, s.doors)
    expect(horizontal.x).toBe(0)
    expect(horizontal.y).toBe(0)
    expect(horizontal.z).toBeLessThan(0)
    const vertical = world.route(new Vector3(0, 0, -36), end, s.doors)
    expect(vertical).toEqual(end)
  })

  it('führt weiter auf eine geschlossene Automatiktür zu, sobald das Schiff ausgerichtet ist', () => {
    const data = airlock('auto')
    const world = new World(data)
    const s = createState(data, 1)
    const target = new Vector3(0, 0, -36)
    for (const z of [-8, -9.85, -12]) {
      const position = new Vector3(0, 0, z)
      expect(world.route(position, target, s.doors)).toEqual(new Vector3(0, 0, -18))
    }
  })
})

describe('Interaktion und Mission', () => {
  it('öffnet automatische Türen auch für Gegner', () => {
    const data = airlock('auto')
    data.enemies.push({ kind: 'scout', at: [0, 0, -26.5] })
    const world = new World(data)
    const s = createState(data, 1)
    tick(s, world, idle, options, dt)
    expect(s.doors[0].open).toBeGreaterThan(0)
    expect(s.events.some((event) => event.type === 'door')).toBe(true)
  })

  it('nimmt Schlüssel auf, aktiviert Kontrollpunkte und gibt Ziele nach Zugang frei', () => {
    const data = airlock('red')
    data.items.push(
      { type: 'red', at: [0, 0, -6] },
      { type: 'checkpoint', at: [0, 0, -7] },
      { type: 'terminal', at: [0, 0, -36], objective: 'Signal freigeben' },
      { type: 'exit', at: [0, 0, -41] },
    )
    const world = new World(data)
    const s = createState(data, 1)
    expect(target(s).toArray()).toEqual([0, 0, -6])
    s.player.p.set(0, 0, -6)
    tick(s, world, idle, options, dt)
    expect(s.player.keys).toEqual(['red'])
    expect(s.doors[0].unlocked).toBe(true)
    expect(s.events.some((event) => event.type === 'checkpoint')).toBe(true)
    expect(target(s).toArray()).toEqual([0, 0, -36])
    s.player.p.copy(target(s))
    tick(s, world, { ...idle, use: true }, options, dt)
    expect(objectives(s)).toEqual([])
    expect(s.status).toBe('playing')
    s.player.p.copy(target(s))
    tick(s, world, idle, options, dt)
    expect(s.status).toBe('won')
    expect(s.events.some((event) => event.type === 'won')).toBe(true)
  })

  it('interagiert mit versteckten Türen und zählt Geheimräume einmalig', () => {
    const data = airlock('secret')
    data.rooms[1].secret = true
    const world = new World(data)
    const s = createState(data, 1)
    s.player.p.set(0, 0, -16)
    tick(s, world, idle, options, dt)
    expect(s.hint).toContain('[F]')
    tick(s, world, { ...idle, use: true }, options, dt)
    expect(s.doors[0].unlocked).toBe(true)
    s.player.p.set(0, 0, -36)
    tick(s, world, idle, options, dt)
    expect(s.visited).toEqual(['A', 'B'])
    expect(s.score).toBe(450)
    tick(s, world, idle, options, dt)
    expect(s.score).toBe(450)
  })

  it('beginnt die Flucht erst nach allen Zielen und beendet einen fehlgeschlagenen Lauf', () => {
    const data = airlock('mission')
    data.escape = 1
    data.items.push(
      { type: 'machine', at: [0, 0, 0], objective: 'Reaktor abschalten' },
      { type: 'exit', at: [0, 0, -36] },
    )
    const world = new World(data)
    const s = createState(data, 1)
    tick(s, world, idle, options, dt)
    expect(s.escape).toBe(0)
    expect(s.doors[0].unlocked).toBe(false)
    tick(s, world, { ...idle, use: true }, options, dt)
    expect(s.doors[0].unlocked).toBe(true)
    expect(s.escape).toBe(1)
    expect(target(s).toArray()).toEqual([0, 0, -36])
    for (let i = 0; i < 91; i++) tick(s, world, idle, options, dt)
    expect(s.escape).toBe(0)
    expect(s.status).toBe('dead')
    expect(s.events.filter((event) => event.type === 'dead')).toHaveLength(1)
  })
})

it('klinkt die Rettungskapsel nur einmal aus, auch nach erneutem Laden', () => {
  const data = level({
    items: [
      { type: 'rescue', at: [0, 0, 0], objective: 'Besatzung retten' },
      { type: 'exit', at: [8, 0, 0] },
    ],
  })
  const world = new World(data)
  const s = createState(data, 0)
  s.player.shield = 40
  tick(s, world, idle, options, dt)
  expect(objectives(s)).toHaveLength(1)
  tick(s, world, { ...idle, use: true }, options, dt)
  expect(objectives(s)).toHaveLength(0)
  expect(s.score).toBe(900)
  expect(s.player.shield).toBeGreaterThanOrEqual(60)
  const saved = restore(encode(s, 1), data)
  tick(saved, world, { ...idle, use: true }, options, dt)
  expect(saved.score).toBe(900)
  expect(saved.events.some((e) => e.type === 'terminal')).toBe(false)
})
it('setzt nach Zeitablauf den Kontrollpunkt mit offener Mission fort', () => {
  const data = level({
    escape: 0.5,
    items: [
      { type: 'checkpoint', at: [0, 0, 0] },
      { type: 'machine', at: [0, 0, 1], objective: 'Start' },
      { type: 'exit', at: [8, 0, 0] },
    ],
  })
  const world = new World(data)
  const s = createState(data, 1)
  tick(s, world, idle, options, dt)
  expect(s.events.some((e) => e.type === 'checkpoint')).toBe(true)
  const checkpoint = encode(s, 1)
  tick(s, world, { ...idle, use: true }, options, dt)
  for (let i = 0; i < 60; i++) tick(s, world, idle, options, dt)
  expect(s.status).toBe('dead')
  const next = restore(checkpoint, data)
  expect(next.status).toBe('playing')
  expect(next.escape).toBe(0)
  expect(objectives(next)).toHaveLength(1)
  tick(next, world, { ...idle, use: true }, options, dt)
  next.player.p.set(8, 0, 0)
  tick(next, world, idle, options, dt)
  expect(next.status).toBe('won')
})

it('staffelt Gegnerzahl und Vorräte in allen vier Schwierigkeitsgraden', () => {
  const data = level({
    enemies: [0, 1, 2, 3].map((minDifficulty) => ({
      kind: 'scout',
      at: [8, 8, 7 - minDifficulty * 4],
      minDifficulty,
    })),
    items: [{ type: 'energy', at: [0, 0, 0] }],
  })
  const world = new World(data)
  const supply = [0, 1, 2, 3].map((grade) => {
    const s = createState(data, grade)
    expect(s.enemies).toHaveLength(grade + 1)
    s.player.energy = 0
    tick(s, world, idle, options, dt)
    return s.player.energy
  })
  expect(supply[0]).toBeGreaterThan(supply[1])
  expect(supply[1]).toBeGreaterThan(supply[2])
  expect(supply[2]).toBeGreaterThan(supply[3])
})
