import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { Vector3 } from 'three'
import { hash01 } from '../../src/core/noise'
import { Terrain, terrainOf } from '../../src/core/terrain'
import type { Level, Room, XYZ } from '../../src/core/types'
import { World } from '../../src/core/world'

const read = (file: string): unknown =>
  JSON.parse(readFileSync(new URL(`../../public/levels/${file}.json`, import.meta.url), 'utf8'))
const campaign = (read('registry') as string[]).map((id) => read(id) as Level)
const bosses = ['forge', 'queen', 'core']
const shipRadius = 0.85

const room = (id: string, at: XYZ, size: XYZ): Room => ({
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
const custom = (theme: number, changes: Partial<Level>): Level => ({
  version: 1,
  id: 'test',
  name: 'Test',
  description: '',
  theme,
  start: [0, 0, 0],
  rooms: [room('A', [0, 0, 0], [24, 20, 24])],
  links: [],
  items: [],
  enemies: [],
  next: null,
  ...changes,
})
const open = (level: Level) => level.links.map(() => ({ open: 1, unlocked: true }))

describe.each(campaign)('Gelände · $name', (level) => {
  const terrain = terrainOf(level)
  const world = new World(level)

  it('hält Start, Objekte und Gegner frei und von der Raummitte aus erreichbar', () => {
    const spots = [
      { at: level.start, radius: shipRadius },
      ...level.items.map((item) => ({ at: item.at, radius: shipRadius })),
      ...level.enemies.map((enemy) => ({ at: enemy.at, radius: bosses.includes(enemy.kind) ? 2.6 : 1.42 })),
    ]
    for (const { at, radius } of spots) {
      const p = new Vector3(...at)
      const home = world.room(p)!
      expect(terrain.at(p), at.join()).toBeGreaterThan(radius)
      expect(world.clear(new Vector3(...home.at), p, [], shipRadius), at.join()).toBe(true)
    }
  })

  it('lässt jeden Gegner gerade durch jeden Gang', () => {
    for (const portal of world.portals)
      expect(world.clear(portal.fromSide, portal.toSide, open(level), 2.6), String(portal.index)).toBe(true)
  })

  it('bleibt in den Quadern und an Türen hinter dem Torblatt', () => {
    const p = new Vector3()
    for (const { axis, door, center, from, to } of terrain.tunnels) {
      if (!door) continue
      const [u, v] = [0, 1, 2].filter((i) => i !== axis)
      for (let i = 0; i < 48; i++) {
        p.set(...center)
        p.setComponent(u, center[u] + Math.cos((i * Math.PI) / 24) * 4)
        p.setComponent(v, center[v] + Math.sin((i * Math.PI) / 24) * 4)
        expect(terrain.at(p), `${from}–${to}`).toBeLessThan(0)
      }
    }
    for (const { min, max } of terrain.chambers)
      for (let i = 0; i < 60; i++) {
        const axis = i % 3
        const at = min.map((value, k) => value + hash01(i, k, 5) * (max[k] - value)) as XYZ
        at[axis] = i % 2 ? min[axis] : max[axis]
        p.set(...at)
        const passage = terrain.tunnels.some((tunnel) =>
          at.every((value, k) => k === tunnel.axis || Math.abs(value - tunnel.center[k]) < 7),
        )
        if (!passage) expect(terrain.at(p), at.join()).toBeLessThan(0)
      }
  })

  it('hält das Schiff bei wildem Flug immer vor der Wand', () => {
    const p = new Vector3(...level.start)
    const v = new Vector3()
    const doors = open(level)
    for (let i = 0; i < 2500; i++) {
      if (i % 40 === 0)
        v.set(hash01(i, 0, 1) - 0.5, hash01(i, 1, 1) - 0.5, hash01(i, 2, 1) - 0.62).setLength(36)
      world.move(p, v, shipRadius, 1 / 60, doors)
      expect(terrain.at(p)).toBeGreaterThan(shipRadius - 0.05)
    }
  })
})

describe('Gelände im Editor', () => {
  it('formt gewölbte Räume statt Ecken', () => {
    for (let theme = 1; theme < 7; theme++) {
      const terrain = new Terrain(custom(theme, {}))
      expect(terrain.at(new Vector3(0, 0, 0))).toBeGreaterThan(5)
      expect(terrain.at(new Vector3(11, 9, 11))).toBeLessThan(0)
    }
  })

  it('holt Schiffe aus alten Spielständen aus dem Fels', () => {
    const level = custom(1, {})
    const world = new World(level)
    for (const at of [
      [11.1, 9.1, 11.1],
      [-11.1, 0, 0],
      [0, -9.1, 11],
    ]) {
      const p = new Vector3(...at)
      world.move(p, new Vector3(), shipRadius, 1 / 60, [])
      expect(terrainOf(level).at(p)).toBeGreaterThan(shipRadius - 0.05)
    }
  })

  it('erreicht Objekte in Raumecken', () => {
    for (let theme = 0; theme < 8; theme++) {
      const at: XYZ = [11.3, 9.3, -11.3]
      const world = new World(custom(theme, { items: [{ type: 'energy', at }] }))
      const p = new Vector3()
      const goal = new Vector3(...at)
      for (let i = 0; i < 300; i++) world.move(p, goal.clone().sub(p).setLength(12), shipRadius, 1 / 60, [])
      // Aufnahmereichweite des Schiffs
      expect(p.distanceTo(goal), String(theme)).toBeLessThan(2)
      expect(world.clear(p, goal, []), String(theme)).toBe(true)
    }
  })

  it('trennt enge, gebrochene Nachbarräume und verkraftet riesige, weit entfernte Räume', () => {
    const level = custom(0, {
      rooms: [
        room('A', [0.35, 0, 0], [20.3, 20, 20.1]),
        room('B', [21.75, 0, 0], [20.3, 20, 20.1]),
        room('C', [0.35, 5000, 0], [700, 700, 700]),
      ],
    })
    const world = new World(level)
    for (let y = -8; y <= 8; y += 0.5)
      for (let z = -8; z <= 8; z += 0.5)
        expect(world.clear(new Vector3(0.35, y, z), new Vector3(21.75, y, z), [])).toBe(false)
    expect(terrainOf(level).at(new Vector3(0, 5000, 0))).toBeGreaterThan(100)
  })
})
