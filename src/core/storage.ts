import { Vector3, Quaternion } from 'three'
import { createState, objectives } from './game'
import { waiting } from './radio'
import { kinds, type Settings, type State, type Level } from './types'
export const bindings: Record<string, [string, string]> = {
  forward: ['Vorwärts', 'KeyW'],
  back: ['Rückwärts', 'KeyS'],
  left: ['Links', 'KeyA'],
  right: ['Rechts', 'KeyD'],
  up: ['Aufwärts', 'Space'],
  down: ['Abwärts', 'ControlLeft'],
  rollL: ['Rollen links', 'KeyQ'],
  rollR: ['Rollen rechts', 'KeyE'],
  boost: ['Schub', 'ShiftLeft'],
  use: ['Interaktion', 'KeyF'],
  map: ['Karte', 'KeyM'],
  fire: ['Primärfeuer', 'Mouse0'],
  alt: ['Sekundärfeuer', 'Mouse2'],
  cycle: ['Nächste Primärwaffe', 'KeyX'],
  missile: ['Sekundärwaffe wechseln', 'KeyR'],
  comms: ['Funkzeile überspringen', 'KeyT'],
  pause: ['Pause', 'Escape'],
  p0: ['Puls-Laser', 'Digit1'],
  p1: ['Plasmawerfer', 'Digit2'],
  p2: ['Gatling-Kanone', 'Digit3'],
  p3: ['Ionenkanone', 'Digit4'],
  p4: ['Fusionskanone', 'Digit5'],
}
export function defaults(): Settings {
  return {
    quality: 2,
    resolution: 1,
    fov: 78,
    shadows: true,
    bloom: true,
    particles: 0.8,
    aa: true,
    cockpit: true,
    shake: true,
    sensitivity: 1,
    invert: false,
    assist: true,
    inertia: 0.35,
    accel: 42,
    master: 0.55,
    music: 0.42,
    sfx: 0.78,
    ambient: 0.45,
    monitor: false,
    keys: Object.fromEntries(Object.entries(bindings).map(([id, v]) => [id, v[1]])),
  }
}
export function get(key: string) {
  try {
    return localStorage.getItem('astral.1.' + key)
  } catch {
    return null
  }
}
export function put(key: string, value: string) {
  try {
    localStorage.setItem('astral.1.' + key, value)
    return true
  } catch {
    return false
  }
}
export function settings(): Settings {
  const out = defaults()
  try {
    const saved = JSON.parse(get('settings') || '{}')
    for (const [k, v] of Object.entries(out)) {
      if (
        typeof v === 'number' &&
        Number.isFinite(saved[k]) &&
        saved[k] >= 0 &&
        saved[k] <= ({ resolution: 1.5, quality: 4, accel: 80, sensitivity: 4, fov: 115 }[k] ?? 1)
      )
        Object.assign(out, { [k]: saved[k] })
      if (typeof v === 'boolean' && typeof saved[k] === 'boolean') Object.assign(out, { [k]: saved[k] })
    }
    for (const key in bindings)
      if (typeof saved.keys?.[key] === 'string' && /^[a-zA-Z0-9]+$/.test(saved.keys[key]))
        out.keys[key] = saved.keys[key]
  } catch {
    /* damaged preferences revert to defaults */
  }
  out.resolution = Math.max(0.5, out.resolution)
  out.fov = Math.max(50, out.fov)
  out.accel = Math.max(10, out.accel)
  return out
}
// Zählt mit, wenn sich die Reihenfolge der Kampagne ändert.
const order = 2
/** Neuer Platz der sechs Missionen aus der ersten Fassung. */
const moved = [1, 1, 2, 3, 4, 6, 8]
export const relocate = (unlocked: number) => moved[Math.max(0, Math.min(6, unlocked))]
/** Zahl der freigeschalteten Missionen, bei Bedarf aus der ersten Fassung übertragen. */
export function reached(): number {
  let unlocked = Math.max(1, Math.floor(Number(get('progress'))) || 1)
  if (get('order') !== String(order)) {
    if (get('progress')) {
      unlocked = relocate(unlocked)
      put('progress', String(unlocked))
    }
    put('order', String(order))
  }
  return unlocked
}
function checksum(str: string) {
  let hash = 0
  for (let i = 0; i < str.length; i++) hash = (Math.imul(31, hash) + str.charCodeAt(i)) | 0
  return hash
}
export function encode(s: State, unlocked: number) {
  const payload = JSON.stringify(
    {
      ...s,
      level: s.level.id,
      events: [],
      god: undefined,
      free: undefined,
      unlocked,
      order,
      date: Date.now(),
    },
    (_, x) => (x?.isVector3 ? x.toArray() : x),
  )
  return JSON.stringify({ version: 1, checksum: checksum(payload), payload })
}
export function read(raw: string) {
  const rec = JSON.parse(raw)
  if (rec.version !== 1 || typeof rec.payload !== 'string' || checksum(rec.payload) !== rec.checksum)
    throw Error('Ungültiger Spielstand')
  const s = JSON.parse(rec.payload)
  if (
    typeof s.level !== 'string' ||
    !Number.isInteger(s.unlocked) ||
    !Number.isFinite(s.date) ||
    s.status !== 'playing' ||
    !s.player ||
    ![s.enemies, s.shots, s.doors, s.items, s.visited].every(Array.isArray)
  )
    throw Error('Spielstand unvollständig')
  if (s.order === undefined) s.unlocked = relocate(s.unlocked)
  return s
}
export function restore(raw: string, level: Level): State {
  const s = read(raw)
  const check = (ok: boolean) => {
    if (!ok) throw Error('Spielstand passt nicht zur Mission')
  }
  check(
    s.level === level.id &&
      s.items.length <= level.items.length &&
      s.doors.length <= level.links.length &&
      Number.isInteger(s.difficulty) &&
      s.difficulty >= 0 &&
      s.difficulty < 4,
  )
  function array(a: number[], n = 3) {
    check(Array.isArray(a) && a.length === n && a.every(Number.isFinite))
    return a
  }
  const vec = (a: number[]) => new Vector3().fromArray(array(a))
  const p = s.player
  p.p = vec(p.p)
  p.v = vec(p.v)
  p.q = new Quaternion().fromArray(array(p.q, 4)).normalize()
  array(p.rockets, 5)
  check(
    Array.isArray(p.keys) && [p.primary, p.secondary].every((x) => Number.isInteger(x) && x >= 0 && x < 5),
  )
  check(
    [
      p.shield,
      p.hull,
      p.energy,
      p.boost,
      p.ammo,
      p.charge,
      p.cool,
      p.altCool,
      p.cloak,
      p.damage,
      p.invincible,
      p.upgrade,
      s.time,
      s.kills,
      s.score,
      s.escape,
    ].every(Number.isFinite),
  )
  for (const e of s.enemies) {
    check(kinds.includes(e.kind) && Number.isFinite(e.hp))
    e.p = vec(e.p)
    e.v = vec(e.v)
    e.dir = vec(e.dir)
    e.last = vec(e.last)
  }
  for (const b of s.shots) {
    b.p = vec(b.p)
    b.v = vec(b.v)
    check(Number.isFinite(b.ttl))
  }
  s.items.forEach((v: State['items'][number], i: number) => {
    check(v.type === level.items[i].type)
    v.p = vec(v.p as unknown as number[])
    // Texte kommen immer aus der aktuellen Mission.
    const { text, objective, who } = level.items[i]
    Object.assign(v, { text, objective, who })
  })
  check(s.doors.every((d: State['doors'][number]) => Number.isFinite(d.open)))
  const state: State = { ...s, level, events: [], god: false, free: false }
  // Neue Objekte und Durchgänge stehen in den Leveldaten immer am Ende.
  const fresh = createState(level, s.difficulty)
  state.items.push(...fresh.items.slice(state.items.length))
  state.doors.push(...fresh.doors.slice(state.doors.length))
  if (Array.isArray(s.heard)) state.heard = s.heard.filter(Number.isInteger)
  else {
    state.heard = []
    state.heard = waiting(state, objectives(state))
  }
  return state
}
