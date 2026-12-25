import { Mesh } from 'three'
import { enemyPrototypes } from '../../src/rendering/models/enemies'
import { targetRadius } from '../../src/core/targetSize'
import { Vector3 } from 'three'
import { describe, expect, it } from 'vitest'
import { runAI } from '../../src/combat/ai'
import { launch, updateShots } from '../../src/combat/projectiles'
import { weapons } from '../../src/combat/weapons'
import { combat, damagePlayer, spawn } from '../../src/core/combat'
import { createState } from '../../src/core/game'
import type { Input, Level, Room } from '../../src/core/types'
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
const trigger = { ...idle, fire: true }
const secondary = { ...idle, alt: true }
const forward = new Vector3(0, 0, -1)

function room(id: string, z = 0): Room {
  return {
    id,
    name: id,
    at: [0, 0, z],
    size: [80, 46, 80],
    rotation: 0,
    material: 0,
    light: '#ffffff',
    decor: '',
    sound: '',
  }
}

function arena(changes: Partial<Level> = {}) {
  const level: Level = {
    version: 1,
    id: 'combat',
    name: 'Kampftest',
    description: '',
    theme: 0,
    start: [0, 0, 0],
    rooms: [room('arena')],
    links: [],
    items: [],
    enemies: [],
    next: null,
    ...changes,
  }
  return { s: createState(level, 1), world: new World(level) }
}

function simulate(s: ReturnType<typeof createState>, world: World, seconds: number, input = idle): void {
  for (let frame = 0; frame < Math.ceil(seconds / dt); frame++) {
    s.time += dt
    combat(s, world, input, dt)
  }
}

describe('Spielerwaffen', () => {
  it.each([0, 1, 2, 3])('feuert Primärwaffe %i mit den passenden Kosten und Abklingzeiten', (type) => {
    const { s, world } = arena()
    s.player.primary = type
    combat(s, world, trigger, dt)
    expect(s.shots[0]?.type).toBe(type)
    expect(s.player.energy).toBeCloseTo(100 - (weapons[type].energy ?? 0))
    expect(s.player.ammo).toBe(75 - (weapons[type].ammo ?? 0))
    expect(s.player.cool).toBe(weapons[type].cooldown)
    combat(s, world, trigger, dt)
    expect(s.shots).toHaveLength(1)
  })

  it('lädt Fusion und feuert einmal beim Loslassen', () => {
    const { s, world } = arena()
    s.player.primary = 4
    simulate(s, world, 1.15, trigger)
    expect(s.player.charge).toBe(1)
    expect(s.shots).toHaveLength(0)
    simulate(s, world, dt)
    expect(s.player.charge).toBe(0)
    expect(s.player.energy).toBe(84)
    expect(s.shots.map((shot) => shot.type)).toEqual([4])
    expect(s.events.filter((event) => event.type === 'charge')).toHaveLength(1)
  })

  it.each([0, 1, 2, 3, 4])('verwendet Sekundärmunitionsplatz %i und die dazugehörigen Projektile', (slot) => {
    const { s, world } = arena()
    s.player.secondary = slot
    const ammo = s.player.rockets[slot]
    combat(s, world, secondary, dt)
    expect(s.player.rockets[slot]).toBe(ammo - 1)
    expect(s.shots).toHaveLength(slot === 2 ? 5 : 1)
    expect(s.shots.every((shot) => shot.type === slot + 5)).toBe(true)
  })

  it('erfasst nur sichtbare Ziele und verteilt einen Schwarm auf mehrere Gegner', () => {
    const { s, world } = arena({
      enemies: [
        { kind: 'gunner', at: [2, 0, -22] },
        { kind: 'gunner', at: [-2, 0, -25] },
        { kind: 'ghost', at: [0, 0, -17] },
      ],
    })
    s.enemies[2].cloaked = true
    s.player.secondary = 2
    combat(s, world, secondary, dt)
    expect(s.player.lock).toBe(0)
    expect(new Set(s.shots.map((shot) => shot.target))).toEqual(new Set([0, 1]))
    expect(s.events.find((event) => event.type === 'lock')?.id).toBe(7)
  })
})

describe('Treffer und Schadenszonen', () => {
  it('trifft eine kleine Drohne mit einem schnellen Projektil über den gesamten Simulationsschritt', () => {
    const { s, world } = arena({ enemies: [{ kind: 'scout', at: [0, 0, -9] }] })
    launch(s, world, s.player.p, forward, 2, 90)
    updateShots(s, world, 0.13)
    expect(s.enemies[0].hp).toBe(0)
    expect(s.kills).toBe(1)
    expect(s.score).toBe(100)
    expect(s.shots).toHaveLength(0)
  })

  it('schützt Gegner hinter geschlossenen Toren vor Projektilen und Explosionen', () => {
    const { s, world } = arena({
      rooms: [room('vorne'), room('hinten', -90)],
      links: [{ a: 'vorne', b: 'hinten', door: 'red' }],
      start: [0, 0, -39],
    })
    const enemy = spawn('gunner', new Vector3(0, 0, -50.2), 0)
    s.enemies.push(enemy)
    launch(s, world, s.player.p, forward, 8, 100)
    updateShots(s, world, 0.5)
    expect(enemy.hp).toBe(enemy.max)
    expect(s.shots).toHaveLength(0)
    const blast = s.events.find((event) => event.type === 'explosion')
    expect(blast?.p?.z).toBeCloseTo(-44.66, 1)
  })

  it('betäubt bis zu drei Gegner mit einer Ionenkettenreaktion', () => {
    const { s, world } = arena({
      enemies: [
        { kind: 'heavy', at: [0, 0, -9] },
        { kind: 'gunner', at: [5, 0, -9] },
        { kind: 'gunner', at: [10, 0, -9] },
        { kind: 'gunner', at: [15, 0, -9] },
      ],
    })
    launch(s, world, s.player.p, forward, 3, 28)
    updateShots(s, world, 0.13)
    expect(s.enemies.slice(0, 3).every((enemy) => enemy.stun > 0 && enemy.hp < enemy.max)).toBe(true)
    expect(s.enemies[3].hp).toBe(s.enemies[3].max)
    expect(s.events.filter((event) => event.type === 'arc')).toHaveLength(2)
  })

  it('aktiviert Minen verzögert und explodiert bei einer nahen Drohne', () => {
    const { s, world } = arena({ enemies: [{ kind: 'scout', at: [0, 0, -3] }] })
    launch(s, world, s.player.p, forward, 9, 100)
    updateShots(s, world, 0.25)
    expect(s.shots).toHaveLength(1)
    expect(s.enemies[0].hp).toBe(s.enemies[0].max)
    updateShots(s, world, 0.8)
    expect(s.shots).toHaveLength(0)
    expect(s.enemies[0].hp).toBe(0)
  })

  it('zerstört Behälter und Fabriken mit Folgeschaden', () => {
    const { s, world } = arena({
      items: [
        { type: 'barrel', at: [0, 0, -8] },
        { type: 'barrel', at: [2.4, 0, -8] },
        { type: 'factory', at: [4, 0, -8] },
      ],
    })
    s.items[2].hp = 23
    launch(s, world, s.player.p, forward, 0, 24)
    updateShots(s, world, 0.12)
    expect(s.items.every((prop) => prop.used && prop.hp === 0)).toBe(true)
    expect(s.score).toBe(410)
    expect(s.events.filter((event) => event.type === 'explosion')).toHaveLength(3)
  })

  it('beansprucht zuerst den Schild und berücksichtigt Unverwundbarkeit', () => {
    const { s } = arena()
    s.player.shield = 18
    damagePlayer(s, 22)
    expect(s.player.shield).toBe(0)
    expect(s.player.hull).toBe(96)
    expect(s.events.some((event) => event.type === 'shieldBreak')).toBe(true)
    s.player.invincible = 1
    damagePlayer(s, 100)
    expect(s.player.hull).toBe(96)
  })
})

describe('Gegnerverhalten', () => {
  it('verfolgt hinter einem verschlossenen Tor zuletzt gehörte Geräusche und vergisst sie wieder', () => {
    const { s, world } = arena({
      rooms: [room('vorne'), room('hinten', -90)],
      links: [{ a: 'vorne', b: 'hinten', door: 'red' }],
      start: [0, 0, -39],
      enemies: [{ kind: 'gunner', at: [0, 0, -51] }],
    })
    const drone = s.enemies[0]
    runAI(s, world, true, dt)
    expect(drone.memory).toBeGreaterThan(0)
    expect(drone.mode).toBe('investigate')
    expect(s.shots).toHaveLength(0)
    simulate(s, world, 3.3)
    expect(drone.memory).toBe(0)
    expect(s.shots).toHaveLength(0)
  })

  it('telegraphiert einen Präzisionsschuss, bevor er ihn abfeuert', () => {
    const { s, world } = arena({ enemies: [{ kind: 'sniper', at: [0, 0, -22] }] })
    simulate(s, world, 0.8)
    expect(s.enemies[0].wind).toBeGreaterThan(0)
    expect(s.events.some((event) => event.type === 'enemyFire')).toBe(false)
    simulate(s, world, 1.2)
    expect(s.events.some((event) => event.type === 'enemyFire' && event.id === 4)).toBe(true)
  })

  it('legt eine Mine am Zugang zu einem Nachbarraum', () => {
    const { s, world } = arena({
      rooms: [
        { ...room('vorne'), size: [24, 24, 24] },
        { ...room('hinten', -36), size: [24, 24, 24] },
      ],
      links: [{ a: 'vorne', b: 'hinten', door: 'red' }],
      enemies: [{ kind: 'miner', at: [0, 0, -9] }],
    })
    simulate(s, world, 0.04)
    expect(s.enemies[0].mode).toBe('deploy')
    simulate(s, world, 0.65)
    const mine = s.shots.find((shot) => shot.hostile && shot.type === 9)
    expect(mine?.p.distanceTo(world.portals[0].fromSide)).toBeLessThan(3)
  })

  it.each(['forge', 'queen', 'core'] as const)(
    'wechselt mit %s in beide fortgeschrittenen Phasen und greift an',
    (kind) => {
      const { s, world } = arena({ enemies: [{ kind, at: [0, 0, -23], objective: 'Wächter besiegen' }] })
      const boss = s.enemies[0]
      s.god = true
      boss.hp = boss.max * 0.64
      simulate(s, world, dt)
      expect(boss.phase).toBe(1)
      expect(boss.wind).toBeGreaterThan(0)
      const phaseOneWeapon = { forge: 5, queen: 2, core: 9 }[kind]
      simulate(s, world, 1)
      expect(s.events.some((event) => event.type === 'enemyFire' && event.id === phaseOneWeapon)).toBe(true)
      boss.hp = boss.max * 0.29
      simulate(s, world, 3.5)
      expect(boss.phase).toBe(2)
      expect(s.events.filter((event) => event.type === 'alarm' && event.id && event.id >= 8)).toHaveLength(2)
      expect(s.events.some((event) => event.type === 'enemyFire')).toBe(true)
      expect(boss.objective).toBe('Wächter besiegen')
    },
  )
})

it('trifft eine vierfach vergrößerte Drohne auch drei Meter neben der Mitte', () => {
  const { s, world } = arena({ enemies: [{ kind: 'scout', at: [3, 0, -25] }] })
  const drone = s.enemies[0]
  expect(targetRadius(s, drone)).toBeCloseTo(4 * drone.radius)
  launch(s, world, s.player.p, forward, 2, 90)
  updateShots(s, world, 0.2)
  expect(drone.hp).toBe(0)
})

it('begrenzt die Zielgröße im Tunnel und nah am Cockpit', () => {
  const { s } = arena({ rooms: [room('A'), room('B', -90)], links: [{ a: 'A', b: 'B' }] })
  const drone = spawn('gunner', new Vector3(0, 0, -45), 0)
  expect(targetRadius(s, drone)).toBe(1.25)
  drone.p.set(0, 0, -2)
  expect(targetRadius(s, drone)).toBe(drone.radius * 0.5)
})

it('lässt alle zwölf Gegnermodelle samt Flugradius durch einen 8-m-Schacht', () => {
  const { s, world } = arena({
    rooms: [room('A'), { ...room('B'), at: [0, 60, 0] }],
    links: [{ a: 'A', b: 'B' }],
  })
  const models = enemyPrototypes()
  expect(models.size).toBe(12)
  for (const [kind, model] of models) {
    const enemy = spawn(kind, new Vector3(0, 30, 0), 0)
    const scale = targetRadius(s, enemy) / enemy.radius
    model.scale.setScalar(scale)
    model.updateMatrixWorld(true)
    let extent = 0
    const v = new Vector3()
    model.traverse((part) => {
      if (!(part instanceof Mesh)) return
      const positions = part.geometry.attributes.position
      for (let i = 0; i < positions.count; i++) {
        v.fromBufferAttribute(positions, i).applyMatrix4(part.matrixWorld)
        extent = Math.max(extent, v.length())
      }
    })
    expect(extent, kind).toBeGreaterThan(0)
    expect(extent, kind).toBeLessThan(4)
    const start = new Vector3()
    world.move(start, new Vector3(0, 60, 0), enemy.radius, 1, s.doors)
    expect(start.y, kind).toBeCloseTo(60)
  }
})
