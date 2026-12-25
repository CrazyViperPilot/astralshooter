import { readFileSync } from 'node:fs'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Vector3 } from 'three'
import { createState, objectives, tick } from '../../src/core/game'
import { defaults, encode, reached, relocate, restore } from '../../src/core/storage'
import type { Input, Level, Line, State } from '../../src/core/types'
import { World } from '../../src/core/world'
import { readLines, readRadio, writeLines, writeRadio } from '../../src/editor/script'
import { validate } from '../../src/levels'
import { cast } from '../../src/story/cast'
import { acts, epilogue, narrator, prologue, sheets, shiftNine } from '../../src/story/campaign'
import { chronicle, foundLogs, heardLines, record } from '../../src/story/chronicle'
import { Comms, duration } from '../../src/ui/comms'

const read = (id: string): Level => JSON.parse(readFileSync(`public/levels/${id}.json`, 'utf8')) as Level
const ids = JSON.parse(readFileSync('public/levels/registry.json', 'utf8')) as string[]
const levels = ids.map(read)
const still = {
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
} as unknown as Input
const settings = defaults()

const level = (changes: Partial<Level> = {}): Level => ({
  version: 1,
  id: 'probe',
  name: 'Probe',
  description: 'Probe',
  theme: 0,
  start: [0, 0, 0],
  rooms: [0, 1, 2].map((i) => ({
    id: 'abc'[i],
    name: 'abc'[i],
    at: [0, 0, -40 * i],
    size: [24, 20, 24],
    rotation: 0,
    material: 0,
    light: '#ffffff',
    decor: 'transit',
    sound: 'transit',
  })),
  links: [
    { a: 'a', b: 'b', door: 'mission', needs: 'Eins' },
    { a: 'b', b: 'c', door: 'mission' },
  ],
  items: [
    { type: 'terminal', at: [0, 0, -3], objective: 'Eins' },
    { type: 'terminal', at: [0, 0, -44], objective: 'Zwei' },
    { type: 'log', at: [0, 0, 3], text: 'Hallo', who: 'noor' },
    { type: 'exit', at: [0, 0, -84] },
  ],
  enemies: [
    { kind: 'scout', at: [6, 0, -46] },
    { kind: 'hunter', at: [-6, 0, -46], after: 'Eins' },
    { kind: 'heavy', at: [-6, 4, -46], after: 'Eins', minDifficulty: 2 },
  ],
  radio: [
    { on: 'start', lines: [{ who: 'mira', text: 'Los.' }] },
    { on: 'goal', at: 'Eins', lines: [{ who: 'lot', text: 'Danke.' }], calm: 9 },
    { on: 'room', at: 'b', lines: [{ who: 'lot', text: 'Leise.' }] },
    { on: 'log', at: 'noor', lines: [{ who: 'mira', text: 'Sie lebt.' }] },
    { on: 'complete', lines: [{ who: 'lot', text: 'Fertig.' }] },
  ],
  next: null,
  ...changes,
})
const fly = (s: State, world: World, input: Partial<Input> = {}, seconds = 1 / 90) => {
  for (let t = 0; t < seconds; t += 1 / 90) tick(s, world, { ...still, ...input }, settings, 1 / 90)
}
const heard = (s: State) => s.events.flatMap(({ type, id }) => (type === 'radio' ? [id] : []))

describe('Funk und Ablauf', () => {
  it('prüft das Probelevel als gültig', () => {
    expect(validate(level())).toEqual([])
  })

  it('sendet jeden Spruch genau einmal zu seinem Anlass', () => {
    const l = level()
    const s = createState(l, 0)
    const world = new World(l)
    s.god = true
    fly(s, world)
    expect(heard(s)).toEqual([0])
    s.player.p.set(0, 0, 3)
    fly(s, world, { use: true })
    expect(heard(s)).toEqual([0, 3])
    fly(s, world)
    s.player.p.set(0, 0, -2)
    fly(s, world, { use: true })
    expect(heard(s)).toEqual([0, 3, 1])
    s.player.p.set(0, 0, -43)
    fly(s, world)
    expect(heard(s)).toEqual([0, 3, 1, 2])
    fly(s, world, { use: true })
    expect(objectives(s)).toEqual([])
    expect(heard(s)).toEqual([0, 3, 1, 2, 4])
    fly(s, world, {}, 0.5)
    expect(heard(s)).toHaveLength(5)
  })

  it('öffnet Zwischenschotts und ruft Verstärkung erst nach dem genannten Ziel', () => {
    const l = level()
    const s = createState(l, 0)
    const world = new World(l)
    s.god = true
    fly(s, world, {}, 0.3)
    expect(s.enemies.map(({ kind }) => kind)).toEqual(['scout'])
    expect(s.doors.map(({ unlocked }) => unlocked)).toEqual([false, false])
    s.player.p.set(0, 0, -2)
    fly(s, world, { use: true })
    fly(s, world)
    expect(s.doors.map(({ unlocked }) => unlocked)).toEqual([true, false])
    expect(s.enemies.map(({ kind }) => kind)).toEqual(['scout', 'hunter'])
    expect(new Set(s.enemies.map(({ id }) => id)).size).toBe(2)
    expect(s.enemies.every(({ stun }) => stun > 8)).toBe(true)
  })

  it('meldet fehlerhafte Verweise und unerreichbare Schotts', () => {
    const broken = validate(
      level({
        enemies: [{ kind: 'scout', at: [6, 0, -46], after: 'Nie' }],
        radio: [{ on: 'room', at: 'zz', lines: [{ who: 'lot', text: 'x' }] }],
      }),
    ).join('\n')
    expect(broken).toContain('„Nie“ gibt es nicht')
    expect(broken).toContain('„zz“ gibt es nicht')
    const locked = validate(
      level({
        links: [
          { a: 'a', b: 'b', door: 'mission', needs: 'Zwei' },
          { a: 'b', b: 'c', door: 'mission' },
        ],
      }),
    ).join('\n')
    expect(locked).toContain('Missionsziel „Zwei“ ist unerreichbar')
    expect(validate(level({ radio: [{ on: 'start', lines: [] }] }))).not.toEqual([])
    expect(
      validate(level({ enemies: [{ kind: 'scout', at: [6, 0, -46], after: 'Eins', objective: 'Drei' }] })),
    ).not.toEqual([])
  })
})

describe('Spielstände', () => {
  const memory = new Map<string, string>()
  beforeEach(() => {
    memory.clear()
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => memory.get(key) ?? null,
      setItem: (key: string, value: string) => void memory.set(key, value),
    })
  })
  afterEach(() => vi.unstubAllGlobals())

  /** Baut einen Spielstand so um, wie ihn die erste Fassung geschrieben hätte. */
  const old = (s: State, unlocked: number, items: number) => {
    const { version, payload } = JSON.parse(encode(s, unlocked)) as { version: number; payload: string }
    const data = JSON.parse(payload) as Record<string, unknown> & { items: unknown[] }
    delete data.heard
    delete data.order
    data.items = data.items.slice(0, items)
    const text = JSON.stringify(data)
    let hash = 0
    for (let i = 0; i < text.length; i++) hash = (Math.imul(31, hash) + text.charCodeAt(i)) | 0
    return JSON.stringify({ version, checksum: hash, payload: text })
  }

  it.each(['outpost', 'mine', 'smelter', 'cryo', 'hive', 'singularity'])(
    'lädt Stände der ersten Fassung von %s und ergänzt neue Logbücher',
    (id) => {
      const l = read(id)
      const s = createState(l, 1)
      const before = l.items.findIndex((item) => item.type === 'exit') + 1
      expect(before).toBeLessThan(l.items.length)
      const loaded = restore(old(s, 3, before), l)
      expect(loaded.items).toHaveLength(l.items.length)
      expect(loaded.items.at(-1)!.p).toBeInstanceOf(Vector3)
      expect(loaded.items.at(-1)!.type).toBe('log')
      // Der Startfunk ist in einem laufenden Flug längst vorbei.
      expect(loaded.heard).toContain(l.radio!.findIndex(({ on }) => on === 'start'))
    },
  )

  it('behält gehörten Funk über das Speichern', () => {
    const s = createState(read('shaft'), 1)
    s.heard = [0, 1]
    expect(restore(encode(s, 5), s.level).heard).toEqual([0, 1])
  })

  it('überträgt den Freischaltstand genau einmal auf die neue Reihenfolge', () => {
    const before = ['outpost', 'mine', 'smelter', 'cryo', 'hive', 'singularity']
    before.forEach((id, i) => expect(ids[relocate(i + 1) - 1]).toBe(id))
    memory.set('astral.1.progress', '6')
    expect(reached()).toBe(8)
    expect(reached()).toBe(8)
    memory.clear()
    expect(reached()).toBe(1)
    memory.set('astral.1.progress', '5')
    expect(reached()).toBe(5)
  })

  it('führt die Chronik über mehrere Flüge zusammen', () => {
    const l = read('mine')
    const s = createState(l, 0)
    s.heard = [0]
    record(s)
    const again = createState(l, 0)
    again.heard = [2]
    again.items.find(({ who }) => who === 'noor')!.used = true
    again.status = 'won'
    record(again)
    const entry = chronicle().mine
    expect(entry.radio).toEqual([0, 2])
    expect(entry.done).toBe(true)
    expect(heardLines(l, entry.radio)).toHaveLength(l.radio![0].lines.length + l.radio![2].lines.length)
    expect(foundLogs(l, entry.logs)).toMatchObject([{ who: 'noor' }])
    memory.set('astral.1.chronicle', '{"mine":{"radio":7}}')
    expect(chronicle()).toEqual({})
    memory.set('astral.1.chronicle', 'kaputt')
    expect(chronicle()).toEqual({})
  })
})

describe('Funkanzeige', () => {
  it('spielt Zeilen nacheinander und verliert am Ausgang keine', () => {
    const started: string[] = []
    const comms = new Comms(({ text }) => started.push(text))
    const [a, b, c]: Line[] = ['Eins', 'Zwei', 'Drei'].map((text) => ({ who: 'lot', text }))
    comms.push([a, b])
    comms.push([c])
    expect(comms.current).toBe(a)
    comms.update(duration(a) + 0.01)
    expect(comms.current).toBe(b)
    expect(comms.spoken.length).toBeLessThan(b.text.length)
    expect(comms.drain()).toEqual([b, c])
    expect(comms.current).toBeUndefined()
    expect(started).toEqual(['Eins', 'Zwei'])
  })
})

describe('Kampagne', () => {
  const talk = (l: Level): [string, Line[]][] => [
    ['Lagebesprechung', l.briefing ?? []],
    ...(l.radio ?? []).map(({ on, at, lines }): [string, Line[]] => [`${on} ${at ?? ''}`, lines]),
    ['Nachbesprechung', l.debriefing ?? []],
  ]

  it('verteilt alle neun Missionen auf drei Akte', () => {
    expect(acts.flatMap((act) => act.levels)).toEqual(ids)
  })

  it.each(levels.map((l) => [l.id, l] as const))('%s erzählt vollständig und in lesbaren Zeilen', (_, l) => {
    expect(l.place).toBeTruthy()
    expect(l.briefing!.length).toBeGreaterThan(2)
    expect(l.debriefing!.length).toBeGreaterThan(2)
    expect(l.radio!.length).toBeGreaterThan(4)
    for (const [where, lines] of talk(l)) {
      expect(lines.length, where).toBeLessThanOrEqual(where.endsWith('besprechung') ? 7 : 6)
      for (const { who, text } of lines) {
        expect(cast[who], `${where}: ${who}`).toBeDefined()
        expect(text.length, text).toBeLessThanOrEqual(150)
        expect(text, text).toMatch(/[.!?…]$/)
      }
    }
    for (const { who } of l.items) if (who) expect(cast[who], who).toBeDefined()
  })

  it('lässt jede Figur erst nach ihrer Rettung mitreden', () => {
    const rescued: Record<string, string> = {
      mira: 'outpost',
      jost: 'mine',
      ines: 'smelter',
      amal: 'cryo',
      viktor: 'hive',
      thea: 'salt',
    }
    for (const [who, first] of Object.entries(rescued)) {
      const start = ids.indexOf(first)
      levels.forEach((l, i) => {
        const early = i < start ? talk(l) : i === start ? talk(l).slice(0, 1) : []
        for (const [where, lines] of early)
          expect(
            lines.map((line) => line.who),
            `${l.id} ${where}`,
          ).not.toContain(who)
      })
      const l = levels[start]
      const goal = l.items.find((item) => item.type === 'rescue')!.objective
      const first_ = talk(l)
        .slice(1, -1)
        .filter(([, lines]) => lines.some((line) => line.who === who))
      expect(
        first_.map(([where]) => where),
        who,
      ).toContain(`goal ${goal}`)
    }
  })

  it('zählt überall dieselben Menschen', () => {
    expect(shiftNine).toHaveLength(41)
    expect(new Set(shiftNine).size).toBe(41)
    expect(shiftNine[16]).toBe('Tomas Voss')
    // LOT liest die Namen immer in der Reihenfolge der Tafel.
    const roll = shiftNine.slice(0, 4).join('. ')
    const calls = levels
      .flatMap((l) => talk(l).flatMap(([, lines]) => lines))
      .filter(({ who, text }) => who === 'lot' && text.startsWith('Adam Brandt'))
    expect(calls.length).toBeGreaterThan(1)
    for (const { text } of calls) expect(`${roll}.`).toContain(text)
  })

  it('verrät den Vornamen der Kommandantin erst am Ende der zweiten Mission', () => {
    const early = [...talk(levels[0]), ...talk(levels[1]).slice(0, -1)].flatMap(([, lines]) => lines)
    for (const { text } of early) expect(text).not.toContain('Edda')
    expect(cast.voss.name).not.toContain('Edda')
  })

  it('endet mit dem einen Wort des Piloten', () => {
    expect(prologue.lines.every(({ who }) => who === narrator)).toBe(true)
    expect(epilogue.at(-2)!.next).toBe('„Hier.“')
    for (const { lines } of epilogue)
      for (const { who, text } of lines) {
        if (who !== narrator) expect(cast[who], who).toBeDefined()
        expect(text.length, text).toBeLessThanOrEqual(150)
      }
  })

  it('teilt lange Seiten für die Tafel im Cockpit, ohne eine Zeile zu verlieren', () => {
    for (const page of [prologue, ...epilogue]) {
      const parts = sheets(page)
      expect(parts.flatMap(({ lines }) => lines)).toEqual(page.lines)
      expect(parts.at(-1)!.next).toBe(page.next)
    }
  })
})

describe('Funk im Editor', () => {
  it.each(levels.map((l) => [l.id, l] as const))('schreibt und liest %s verlustfrei', (_, l) => {
    expect(readRadio(writeRadio(l.radio))).toEqual(l.radio)
    expect(readLines(writeLines(l.briefing))).toEqual(l.briefing)
  })
})
