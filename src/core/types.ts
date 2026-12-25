import type { Vector3 as V, Quaternion } from 'three'
export type XYZ = [number, number, number]
export type Kind =
  | 'scout'
  | 'gunner'
  | 'heavy'
  | 'hunter'
  | 'repair'
  | 'ghost'
  | 'miner'
  | 'sniper'
  | 'forge'
  | 'queen'
  | 'core'
  | 'warden'
export const kinds: Kind[] = [
  'scout',
  'gunner',
  'heavy',
  'hunter',
  'repair',
  'ghost',
  'miner',
  'sniper',
  'forge',
  'queen',
  'core',
  'warden',
]
export type ItemType =
  | 'shield'
  | 'energy'
  | 'repair'
  | 'rockets'
  | 'ammo'
  | 'upgrade'
  | 'invincible'
  | 'cloak'
  | 'damage'
  | 'red'
  | 'blue'
  | 'charger'
  | 'workshop'
  | 'terminal'
  | 'machine'
  | 'log'
  | 'barrel'
  | 'factory'
  | 'checkpoint'
  | 'exit'
  | 'heat'
  | 'rescue'
export const itemTypes: ItemType[] = [
  'shield',
  'energy',
  'repair',
  'rockets',
  'ammo',
  'upgrade',
  'invincible',
  'cloak',
  'damage',
  'red',
  'blue',
  'charger',
  'workshop',
  'terminal',
  'machine',
  'log',
  'barrel',
  'factory',
  'checkpoint',
  'exit',
  'heat',
  'rescue',
]
export interface Room {
  id: string
  name: string
  at: XYZ
  size: XYZ
  rotation: number
  material: number
  light: string
  decor: string
  sound: string
  secret?: boolean
}
export interface Link {
  a: string
  b: string
  door?: 'auto' | 'red' | 'blue' | 'secret' | 'mission'
  /** Missionsschott, das schon nach diesem Ziel öffnet statt erst nach allen. */
  needs?: string
}
export interface Item {
  type: ItemType
  at: XYZ
  text?: string
  objective?: string
  /** Sprecher des Textes, siehe src/story/cast.ts. */
  who?: string
}
export interface Spawn {
  kind: Kind
  at: XYZ
  objective?: string
  minDifficulty?: number
  /** Erscheint erst, wenn dieses Missionsziel erledigt ist. */
  after?: string
}
export interface Line {
  who: string
  text: string
}
export const cues = ['start', 'room', 'goal', 'log', 'complete', 'boss'] as const
export interface Radio {
  on: (typeof cues)[number]
  /** Raum-ID, Missionsziel, Sprecher des Logbuchs oder Bossphase (1 oder 2). */
  at?: string
  lines: Line[]
  /** So viele Sekunden halten alle Maschinen inne. */
  calm?: number
}
export interface Level {
  version: 1
  id: string
  name: string
  description: string
  theme: number
  start: XYZ
  rooms: Room[]
  links: Link[]
  items: Item[]
  enemies: Spawn[]
  next: string | null
  escape?: number
  /** Ortsangabe über der Lagebesprechung. */
  place?: string
  briefing?: Line[]
  radio?: Radio[]
  debriefing?: Line[]
}
// World XYZ, identity looks -Z. Room at=center, size=FULL world dimensions (rotation 0..3 visual quarter turns, editor swaps XZ). Axis-aligned links join centers, cross-section 8x8, door plane at gap midpoint. Themes 0..7. Material 0..19. Secret door F. Mission door opens after all objectives or the one in needs.
export interface Pilot {
  p: V
  v: V
  q: Quaternion
  shield: number
  hull: number
  energy: number
  boost: number
  ammo: number
  rockets: number[]
  primary: number
  secondary: number
  upgrade: number
  keys: string[]
  invincible: number
  cloak: number
  damage: number
  charge: number
  cool: number
  altCool: number
  lock: number
}
export interface Enemy {
  id: number
  kind: Kind
  p: V
  v: V
  dir: V
  last: V
  hp: number
  max: number
  radius: number
  mode: string
  cool: number
  stun: number
  memory: number
  phase: number
  cloaked: boolean
  wind: number
  objective?: string
  [key: string]: unknown
}
export interface Shot {
  p: V
  v: V
  type: number
  hostile: boolean
  ttl: number
  power: number
  target: number
  age: number
}
export interface Prop extends Item {
  p: V
  used: boolean
  hp: number
}
export interface Door {
  open: number
  unlocked: boolean
}
export interface State {
  level: Level
  player: Pilot
  enemies: Enemy[]
  shots: Shot[]
  items: Prop[]
  doors: Door[]
  visited: string[]
  /** Bereits gesendete Einträge aus level.radio. */
  heard: number[]
  time: number
  score: number
  kills: number
  difficulty: number
  status: 'playing' | 'dead' | 'won'
  escape: number
  hint: string
  events: FX[]
  god?: boolean
  free?: boolean
}
export interface FX {
  type: string
  p?: V
  id?: number
  text?: string
  who?: string
  end?: V
}
export interface Input {
  x: number
  y: number
  z: number
  yaw: number
  pitch: number
  roll: number
  fire: boolean
  alt: boolean
  boost: boolean
  use: boolean
}
export interface Settings {
  quality: number
  resolution: number
  fov: number
  shadows: boolean
  bloom: boolean
  particles: number
  aa: boolean
  cockpit: boolean
  shake: boolean
  sensitivity: number
  invert: boolean
  assist: boolean
  inertia: number
  accel: number
  master: number
  music: number
  sfx: number
  ambient: number
  monitor: boolean
  keys: Record<string, string>
}
