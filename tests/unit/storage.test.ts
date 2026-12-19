import { describe, it, expect, vi } from 'vitest'
import { Vector3, Quaternion } from 'three'
import { readFileSync } from 'node:fs'
import { createState, tick } from '../../src/core/game'
import { World } from '../../src/core/world'
import { defaults, settings, encode, restore, read } from '../../src/core/storage'
import { advance } from '../../src/core/campaign'
import type { Level } from '../../src/core/types'
const levels: Level[] = JSON.parse(readFileSync('public/levels/registry.json', 'utf8')).map((id: string) =>
  JSON.parse(readFileSync('public/levels/' + id + '.json', 'utf8')),
)
describe('Lokaler Spielstand', () => {
  it('serialisiert Quaternion, Geschosse, Gegner und Missionsdaten und setzt Simulation fort', () => {
    const s = createState(levels[0], 1),
      w = new World(s.level)
    const input = {
      x: 1,
      y: 0,
      z: 0,
      pitch: 0.1,
      yaw: 0.03,
      roll: 1,
      fire: true,
      alt: true,
      boost: false,
      use: false,
    }
    tick(s, w, input, defaults(), 1 / 90)
    s.player.keys.push('red')
    s.visited.push('hall')
    s.items[0].used = true
    s.doors[3].unlocked = true
    const raw = encode(s, 4),
      other = restore(raw, s.level)
    expect(read(raw).unlocked).toBe(4)
    expect(other.player.q).toBeInstanceOf(Quaternion)
    expect(other.player.q.angleTo(s.player.q)).toBeCloseTo(0)
    expect(other.shots.length).toBeGreaterThan(0)
    expect(other.enemies[0].p).toBeInstanceOf(Vector3)
    expect(other.items).toEqual(s.items)
    expect(other.player.keys).toEqual(['red'])
    expect(other.doors[3].unlocked).toBe(true)
    tick(other, w, input, defaults(), 1 / 90)
    expect(other.time).toBeGreaterThan(s.time)
  })
  it('erkennt falsche Version, Schäden und fremde Level', () => {
    const raw = encode(createState(levels[0], 0), 1)
    for (const x of [
      raw.slice(0, -2),
      raw.replace('outpost', 'cryo'),
      raw.replace('"version":1', '"version":2'),
    ])
      expect(() => restore(x, levels[0])).toThrow()
    expect(() => restore(raw, levels[1])).toThrow()
  })
  it('liest nur gültige Einstellungen', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => JSON.stringify({ music: 0.65, keys: { map: 'KeyP' }, resolution: 20, aa: 'no' }),
    })
    expect(settings()).toMatchObject({ music: 0.65, keys: { map: 'KeyP' }, resolution: 1, aa: true })
    vi.unstubAllGlobals()
  })
  it('behält Upgrades und Punkte bei jedem Übergang', () => {
    let s = createState(levels[0], 2)
    s.player.upgrade = 3
    s.score = 400
    expect(() => advance(s, levels)).toThrow()
    for (const next of levels.slice(1)) {
      s.status = 'won'
      s = advance(s, levels)
      expect(s.level.id).toBe(next.id)
      expect(s.difficulty).toBe(2)
      expect(s.player.upgrade).toBe(3)
      expect(s.score).toBe(400)
    }
    expect(s.level.next).toBeNull()
  })
})
