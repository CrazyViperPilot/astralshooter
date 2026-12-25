import { cues, itemTypes, kinds } from '../core/types'
import type { Level, Link, Room, XYZ } from '../core/types'

export const roomAssets = [
  'dock',
  'transit',
  'storage',
  'reactor',
  'antenna',
  'workshop',
  'shaft',
  'excavator',
  'conveyor',
  'smelter',
  'turbine',
  'coolant',
  'cryo',
  'lab',
  'blackout',
  'assembly',
  'foundry',
  'server',
  'lattice',
  'singularity',
  'egress',
  'seal',
  'secret',
  'capsules',
  'tags',
  'wreck',
] as const
export const doors = ['auto', 'red', 'blue', 'secret', 'mission'] as const
const objectiveItems = ['terminal', 'machine', 'factory', 'barrel', 'rescue']
const idPattern = /^[a-z0-9][a-z0-9_-]*$/
const geometryAxes = [0, 1, 2] as const
type RecordData = Record<string, unknown>

const record = (value: unknown): value is RecordData =>
  value !== null && typeof value === 'object' && !Array.isArray(value)
const label = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0
const id = (value: unknown): value is string => typeof value === 'string' && idPattern.test(value)
const integer = (value: unknown, min: number, max: number): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max
const finite = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)
const xyz = (value: unknown): value is XYZ =>
  Array.isArray(value) && value.length === 3 && value.every(finite)
const oneOf = (value: unknown, list: readonly string[]): value is string =>
  typeof value === 'string' && list.includes(value)

function validateRoom(value: unknown, errors: string[], index: number): void {
  const path = `Raum ${index + 1}`
  if (!record(value)) {
    errors.push(`${path}: Objekt erwartet.`)
    return
  }
  if (!id(value.id)) errors.push(`${path}: Ungültige ID.`)
  if (!label(value.name)) errors.push(`${path}: Name fehlt.`)
  if (!xyz(value.at)) errors.push(`${path}: Ungültige Position (X, Y, Z).`)
  if (!xyz(value.size) || value.size.some((size) => size < 8))
    errors.push(`${path}: Raumgröße muss auf jeder Achse mindestens 8 betragen.`)
  if (!integer(value.rotation, 0, 3)) errors.push(`${path}: Drehung muss 0–3 sein.`)
  if (!integer(value.material, 0, 19)) errors.push(`${path}: Material fehlt oder ist unbekannt.`)
  if (typeof value.light !== 'string' || !/^#[0-9a-f]{6}$/i.test(value.light))
    errors.push(`${path}: Lichtfarbe im Format #RRGGBB erwartet.`)
  if (!oneOf(value.decor, roomAssets)) errors.push(`${path}: Deko-Asset fehlt oder ist unbekannt.`)
  if (!oneOf(value.sound, roomAssets)) errors.push(`${path}: Soundzone fehlt oder ist unbekannt.`)
  if (value.secret !== undefined && typeof value.secret !== 'boolean')
    errors.push(`${path}: Geheimraum-Markierung muss ein Wahrheitswert sein.`)
}

function validateLink(value: unknown, errors: string[], index: number): void {
  const path = `Verbindung ${index + 1}`
  if (!record(value)) {
    errors.push(`${path}: Objekt erwartet.`)
    return
  }
  if (!id(value.a) || !id(value.b)) errors.push(`${path}: Zwei gültige Raum-IDs sind erforderlich.`)
  if (value.door !== undefined && !oneOf(value.door, doors)) errors.push(`${path}: Türtyp ist unbekannt.`)
  if (value.needs !== undefined && (!label(value.needs) || value.door !== 'mission'))
    errors.push(`${path}: Nur ein Missionsschott kann auf ein einzelnes Missionsziel warten.`)
}

function validateItem(value: unknown, errors: string[], index: number): void {
  const path = `Objekt ${index + 1}`
  if (!record(value)) {
    errors.push(`${path}: Objekt erwartet.`)
    return
  }
  if (!oneOf(value.type, itemTypes)) errors.push(`${path}: Objekttyp ist unbekannt.`)
  if (!xyz(value.at)) errors.push(`${path}: Ungültige Position (X, Y, Z).`)
  if (value.text !== undefined && typeof value.text !== 'string') errors.push(`${path}: Text erwartet.`)
  if (value.who !== undefined && !label(value.who)) errors.push(`${path}: Sprecher erwartet.`)
  if (value.objective !== undefined && (!label(value.objective) || !oneOf(value.type, objectiveItems))) {
    errors.push(
      `${path}: Ein Missionsziel braucht eine Bezeichnung und ein Terminal, eine Maschine, eine Fabrik, eine Rettungskapsel oder ein Fass.`,
    )
  }
}

function validateEnemy(value: unknown, errors: string[], index: number): void {
  const path = `Gegner ${index + 1}`
  if (!record(value)) {
    errors.push(`${path}: Objekt erwartet.`)
    return
  }
  if (!oneOf(value.kind, kinds)) errors.push(`${path}: Gegner-Asset ist unbekannt.`)
  if (!xyz(value.at)) errors.push(`${path}: Ungültige Spawnposition (X, Y, Z).`)
  if (value.minDifficulty !== undefined && !integer(value.minDifficulty, 0, 3))
    errors.push(`${path}: Schwierigkeitsgrenze muss 0–3 betragen.`)
  if (value.objective !== undefined && !label(value.objective))
    errors.push(`${path}: Missionsziel braucht eine Bezeichnung.`)
  if (value.after !== undefined && (!label(value.after) || value.objective !== undefined))
    errors.push(`${path}: Verstärkung wartet auf ein Missionsziel und kann selbst keines sein.`)
}

function validateLines(value: unknown, errors: string[], path: string): void {
  if (!Array.isArray(value) || !value.length) {
    errors.push(`${path}: Mindestens eine Funkzeile erwartet.`)
    return
  }
  value.forEach((line, i) => {
    if (!record(line) || !label(line.who) || !label(line.text) || line.text.length > 240)
      errors.push(`${path}, Zeile ${i + 1}: Sprecher und Text (höchstens 240 Zeichen) erwartet.`)
  })
}

function validateRadio(value: unknown, errors: string[], index: number): void {
  const path = `Funkspruch ${index + 1}`
  if (!record(value)) {
    errors.push(`${path}: Objekt erwartet.`)
    return
  }
  if (!oneOf(value.on, cues)) errors.push(`${path}: Anlass ist unbekannt.`)
  if (['room', 'goal', 'log'].includes(value.on as string) && !label(value.at))
    errors.push(`${path}: Raum, Missionsziel oder Logbuch fehlt.`)
  if (value.on === 'boss' && value.at !== '1' && value.at !== '2')
    errors.push(`${path}: Bossphase muss 1 oder 2 sein.`)
  if (value.calm !== undefined && (!finite(value.calm) || value.calm <= 0 || value.calm > 30))
    errors.push(`${path}: Funkstille muss zwischen 0 und 30 Sekunden dauern.`)
  validateLines(value.lines, errors, path)
}

export function linkAxis(a: Room, b: Room): 0 | 1 | 2 | undefined {
  const different = geometryAxes.filter((axis) => a.at[axis] !== b.at[axis])
  return different.length === 1 ? different[0] : undefined
}

function overlap(atA: XYZ, sizeA: XYZ, atB: XYZ, sizeB: XYZ): boolean {
  return geometryAxes.every((axis) => Math.abs(atA[axis] - atB[axis]) < (sizeA[axis] + sizeB[axis]) / 2)
}

function touchesFace(atA: XYZ, sizeA: XYZ, atB: XYZ, sizeB: XYZ): boolean {
  const distances = geometryAxes.map(
    (axis) => Math.abs(atA[axis] - atB[axis]) - (sizeA[axis] + sizeB[axis]) / 2,
  )
  return (
    distances.filter((value) => Math.abs(value) < 1e-7).length === 1 &&
    distances.every((value) => value < 1e-7)
  )
}

function contains(at: XYZ, size: XYZ, point: XYZ, margin: number): boolean {
  return geometryAxes.every((axis) => Math.abs(point[axis] - at[axis]) <= size[axis] / 2 - margin)
}

function analyzeGraph(level: Level, errors: string[]): void {
  const rooms = new Map(level.rooms.map((room) => [room.id, room]))
  if (rooms.size !== level.rooms.length) errors.push('Raum-IDs müssen eindeutig sein.')
  level.rooms.forEach((room, index) => {
    for (const other of level.rooms.slice(index + 1)) {
      if (overlap(room.at, room.size, other.at, other.size))
        errors.push(`Räume „${room.id}“ und „${other.id}“ überlappen sich.`)
      else if (touchesFace(room.at, room.size, other.at, other.size))
        errors.push(`Räume „${room.id}“ und „${other.id}“ berühren sich ohne Korridor.`)
    }
  })
  const arcs = new Map(level.rooms.map((room) => [room.id, [] as { room: string; link: Link }[]]))
  const pairs = new Set<string>()
  const tunnels: {
    at: XYZ
    size: XYZ
    name: string
    near: string
    far: string
    axis: number
    door: Link['door']
  }[] = []
  for (const link of level.links) {
    const a = rooms.get(link.a)
    const b = rooms.get(link.b)
    const name = `${link.a} ↔ ${link.b}`
    if (!a || !b || a === b) {
      errors.push(`Verbindung ${name}: Raumreferenz ungültig.`)
      continue
    }
    const pair = [a.id, b.id].sort().join('/')
    if (pairs.has(pair)) {
      errors.push(`Verbindung ${name}: Doppelte Verbindung.`)
      continue
    }
    pairs.add(pair)
    const axis = linkAxis(a, b)
    if (axis === undefined) {
      errors.push(`Verbindung ${name}: Zentren müssen sich auf genau einer Achse unterscheiden.`)
      continue
    }
    const [near, far] = a.at[axis] < b.at[axis] ? [a, b] : [b, a]
    const from = near.at[axis] + near.size[axis] / 2
    const to = far.at[axis] - far.size[axis] / 2
    if (to - from < 1) {
      errors.push(`Verbindung ${name}: Mindestens eine Einheit Platz zwischen den Raumwänden erforderlich.`)
      continue
    }
    const at: XYZ = [...a.at]
    const size: XYZ = [8, 8, 8]
    at[axis] = (from + to) / 2
    size[axis] = to - from
    if (level.rooms.some((room) => room !== a && room !== b && overlap(at, size, room.at, room.size))) {
      errors.push(`Verbindung ${name}: Korridor schneidet einen anderen Raum.`)
    }
    for (const tunnel of tunnels) {
      if (overlap(at, size, tunnel.at, tunnel.size))
        errors.push(`Verbindung ${name}: Korridor schneidet ${tunnel.name}.`)
    }
    tunnels.push({ at, size, name, near: near.id, far: far.id, axis, door: link.door })
    arcs.get(a.id)?.push({ room: b.id, link })
    arcs.get(b.id)?.push({ room: a.id, link })
  }
  function position(point: XYZ, margin: number): string | undefined {
    const room = level.rooms.find((entry) => contains(entry.at, entry.size, point, margin))
    if (room) return room.id
    const tunnel = tunnels.find((entry) => contains(entry.at, entry.size, point, margin))
    if (!tunnel) return
    const offset = point[tunnel.axis] - tunnel.at[tunnel.axis]
    if (tunnel.door && Math.abs(offset) < margin + 0.4) return
    return offset < 0 ? tunnel.near : tunnel.far
  }
  const start = level.rooms.find((room) => contains(room.at, room.size, level.start, 0.85))?.id
  if (!start) errors.push('Spielerstart liegt in einer Wand oder außerhalb eines Raums.')
  const enemyLocations = level.enemies.map((enemy) =>
    position(enemy.at, ['forge', 'queen', 'core', 'warden'].includes(enemy.kind) ? 2.5 : 1),
  )
  const itemLocations = level.items.map((item) => position(item.at, 0.6))
  enemyLocations.forEach((room, i) => {
    if (!room) errors.push(`Gegner ${i + 1}: Spawnpunkt liegt in einer Wand oder außerhalb der Spielwelt.`)
  })
  itemLocations.forEach((room, i) => {
    if (!room)
      errors.push(
        `Objekt ${i + 1} (${level.items[i].type}): Liegt in einer Wand oder außerhalb der Spielwelt.`,
      )
  })
  const exits = level.items.filter((item) => item.type === 'exit')
  if (exits.length !== 1) errors.push('Genau ein Ausgang ist erforderlich.')
  if (!start) return

  function reachable(keys: Set<string>, done: (goal?: string) => boolean, ignoreDoors = false): Set<string> {
    const seen = new Set([start!])
    const queue = [start!]
    for (const room of queue) {
      for (const arc of arcs.get(room) ?? []) {
        const { door, needs } = arc.link
        const passable =
          ignoreDoors ||
          !door ||
          door === 'auto' ||
          door === 'secret' ||
          (door === 'mission' ? done(needs) : keys.has(door))
        if (passable && !seen.has(arc.room)) {
          seen.add(arc.room)
          queue.push(arc.room)
        }
      }
    }
    return seen
  }
  const connected = reachable(new Set(), () => false, true)
  for (const room of level.rooms) {
    if (!connected.has(room.id)) errors.push(`Raum „${room.name}“: Verbindung zum Start fehlt.`)
  }

  const objectives = [
    ...level.items.flatMap((item, index) =>
      item.objective ? [{ text: item.objective, room: itemLocations[index] }] : [],
    ),
    ...level.enemies.flatMap((enemy, index) =>
      enemy.objective ? [{ text: enemy.objective, room: enemyLocations[index] }] : [],
    ),
  ]
  const goals = new Set(objectives.map(({ text }) => text))
  const known = (goal: string | undefined, path: string) => {
    if (goal !== undefined && !goals.has(goal)) errors.push(`${path}: Missionsziel „${goal}“ gibt es nicht.`)
  }
  level.links.forEach(({ a, b, needs }) => known(needs, `Verbindung ${a} ↔ ${b}`))
  level.enemies.forEach(({ after }, i) => known(after, `Gegner ${i + 1}`))
  level.radio?.forEach(({ on, at }, i) => {
    if (on === 'goal') known(at, `Funkspruch ${i + 1}`)
    if (on === 'log' && !level.items.some((item) => item.type === 'log' && item.who === at))
      errors.push(`Funkspruch ${i + 1}: Logbuch von „${at}“ gibt es nicht.`)
    if (on === 'room' && !rooms.has(at ?? '')) errors.push(`Funkspruch ${i + 1}: Raum „${at}“ gibt es nicht.`)
  })
  const keys = new Set<string>()
  let seen = reachable(keys, () => false)
  let previousCount: number
  do {
    previousCount = seen.size
    level.items.forEach((item, index) => {
      if ((item.type === 'red' || item.type === 'blue') && seen.has(itemLocations[index] ?? ''))
        keys.add(item.type)
    })
    const before = seen
    seen = reachable(keys, (goal) =>
      objectives.every(({ text, room }) => (goal && text !== goal) || before.has(room ?? '')),
    )
  } while (seen.size > previousCount)
  for (const color of ['red', 'blue']) {
    if (!level.links.some((link) => link.door === color)) continue
    const germanColor = color === 'red' ? 'Roter' : 'Blauer'
    const exists = level.items.some((item) => item.type === color)
    if (!keys.has(color))
      errors.push(
        exists
          ? `${germanColor} Schlüssel ist hinter einer verschlossenen Tür oder unerreichbar.`
          : `${germanColor} Schlüssel für verschlossene Tür fehlt.`,
      )
  }
  for (const objective of objectives) {
    if (!seen.has(objective.room ?? '')) errors.push(`Missionsziel „${objective.text}“ ist unerreichbar.`)
  }
  if (exits.length && !seen.has(itemLocations[level.items.indexOf(exits[0])] ?? ''))
    errors.push('Ausgang ist unerreichbar.')
  for (const room of level.rooms) {
    if (connected.has(room.id) && !seen.has(room.id)) errors.push(`Raum „${room.name}“ bleibt verschlossen.`)
  }
}

export function validateShape(data: unknown): string[] {
  const errors: string[] = []
  if (!record(data)) return ['Level muss ein JSON-Objekt sein.']
  if (data.version !== 1) errors.push('Level-Formatversion 1 erwartet.')
  if (!id(data.id) || data.id === 'registry')
    errors.push('Level-ID fehlt oder ist ungültig (a–z, 0–9, Bindestrich, Unterstrich).')
  if (!label(data.name)) errors.push('Levelname fehlt.')
  if (!label(data.description)) errors.push('Levelbeschreibung fehlt.')
  if (!integer(data.theme, 0, 7)) errors.push('Umgebungsthema muss 0–7 sein.')
  if (!xyz(data.start)) errors.push('Spielerstart muss drei endliche Koordinaten haben.')
  if (data.next !== null && !id(data.next)) errors.push('Nächstes Level muss eine gültige ID oder null sein.')
  if (data.next === data.id && id(data.id))
    errors.push('Ein Level kann sich nicht selbst als Nachfolger referenzieren.')
  if (data.escape !== undefined && (!finite(data.escape) || data.escape <= 0))
    errors.push('Fluchtzeit muss größer als null sein.')
  if (Array.isArray(data.rooms) && data.rooms.length)
    data.rooms.forEach((room, i) => validateRoom(room, errors, i))
  else errors.push('Mindestens ein Raum ist erforderlich.')
  if (Array.isArray(data.links)) data.links.forEach((link, i) => validateLink(link, errors, i))
  else errors.push('Verbindungen müssen eine Liste sein.')
  if (Array.isArray(data.items)) data.items.forEach((item, i) => validateItem(item, errors, i))
  else errors.push('Objekte müssen eine Liste sein.')
  if (Array.isArray(data.enemies)) data.enemies.forEach((enemy, i) => validateEnemy(enemy, errors, i))
  else errors.push('Gegner müssen eine Liste sein.')
  if (data.place !== undefined && !label(data.place)) errors.push('Ortsangabe darf nicht leer sein.')
  if (Array.isArray(data.radio)) data.radio.forEach((entry, i) => validateRadio(entry, errors, i))
  else if (data.radio !== undefined) errors.push('Funksprüche müssen eine Liste sein.')
  if (data.briefing !== undefined) validateLines(data.briefing, errors, 'Lagebesprechung')
  if (data.debriefing !== undefined) validateLines(data.debriefing, errors, 'Nachbesprechung')
  return errors
}

export function validate(data: unknown): string[] {
  const errors = validateShape(data)
  if (!errors.length) analyzeGraph(data as Level, errors)
  return errors
}

export function validateRegistry(data: unknown): data is string[] {
  return (
    Array.isArray(data) &&
    data.length > 0 &&
    data.every((value) => id(value) && value !== 'registry') &&
    new Set(data).size === data.length
  )
}

export function parseLevel(data: unknown): Level {
  const errors = validate(data)
  if (errors.length) throw new Error(errors.join('\n'))
  return data as Level
}

async function readJson(path: string): Promise<unknown> {
  const response = await fetch(new URL(`./levels/${path}.json`, location.href))
  if (!response.ok)
    throw new Error(`Leveldatei „${path}.json“ konnte nicht geladen werden (HTTP ${response.status}).`)
  return response.json()
}

export async function registry(): Promise<string[]> {
  const value = await readJson('registry')
  if (!validateRegistry(value))
    throw new Error('Die Level-Registry enthält ungültige oder doppelte Level-IDs.')
  return value
}

export async function loadLevel(levelId: string): Promise<Level> {
  if (!id(levelId) || levelId === 'registry') throw new Error('Ungültige Level-ID.')
  const level = parseLevel(await readJson(levelId))
  if (level.id !== levelId) throw new Error(`Datei und Level-ID stimmen bei „${levelId}“ nicht überein.`)
  return level
}
