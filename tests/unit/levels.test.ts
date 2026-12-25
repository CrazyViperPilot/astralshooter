import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { Level } from '../../src/core/types'
import { validate, validateRegistry } from '../../src/levels'

const read = (file: string): unknown =>
  JSON.parse(readFileSync(new URL(`../../public/levels/${file}.json`, import.meta.url), 'utf8'))
const campaign = read('registry') as string[]
const first = () => read('outpost') as Level

describe('Leveldaten', () => {
  it('prüft alle registrierten Level und ihre Kampagnenübergänge', () => {
    expect(validateRegistry(campaign)).toBe(true)
    expect(campaign).toHaveLength(9)
    campaign.forEach((id, index) => {
      const level = read(id) as Level
      expect(validate(level), id).toEqual([])
      expect(level.id).toBe(id)
      expect(level.next).toBe(campaign[index + 1] ?? null)
      expect(level.rooms.filter((room) => room.secret).length).toBeGreaterThanOrEqual(2)
      expect(
        level.links.some(
          (link) =>
            level.rooms.find((room) => room.id === link.a)?.at[1] !==
            level.rooms.find((room) => room.id === link.b)?.at[1],
        ),
      ).toBe(true)
    })
  })

  it('erkennt Schlüssel hinter der eigenen Tür, unerreichbare Ziele und einen gesperrten Ausgang', () => {
    const level = first()
    const red = level.items.find((item) => item.type === 'red')!
    red.at = [0, 0, -122]
    const issues = validate(level).join('\n')
    expect(issues).toMatch(/Roter Schlüssel .* verschlossenen Tür/)
    expect(issues).toMatch(/Missionsziel .* unerreichbar/)
    expect(issues).toContain('Ausgang ist unerreichbar.')
  })

  it('findet einen Schlüssel hinter einem zuvor freigeschalteten Missionsschott', () => {
    const level = first()
    level.links.find((link) => link.a === 'hall' && link.b === 'security')!.door = 'mission'
    level.links.find((link) => link.a === 'security' && link.b === 'seal')!.door = 'red'
    level.items.find((item) => item.type === 'red')!.at = [0, 0, -124]
    level.items.find((item) => item.objective)!.at = [0, 0, -81]
    expect(validate(level)).toEqual([])
  })

  it('erkennt ungültige Korridore, unverbundene Räume und Spawns in Wänden', () => {
    const level = first()
    level.links.find((link) => link.a === 'hall' && link.b === 'channel')!.b = 'reserve'
    level.enemies[0].at = [0, 10, -36]
    const issues = validate(level).join('\n')
    expect(issues).toContain('Zentren müssen sich auf genau einer Achse unterscheiden')
    expect(issues).toContain('Verbindung zum Start fehlt')
    expect(issues).toContain('Spawnpunkt liegt in einer Wand')
  })

  it('erkennt unbekannte Asset- und Materialreferenzen', () => {
    const level = first()
    level.rooms[0].decor = 'unbekannt'
    level.rooms[0].material = 20
    const issues = validate(level).join('\n')
    expect(issues).toContain('Deko-Asset fehlt oder ist unbekannt')
    expect(issues).toContain('Material fehlt oder ist unbekannt')
  })
})
