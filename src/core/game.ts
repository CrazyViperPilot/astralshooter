import { Quaternion, Vector3 } from 'three'
import { combat, damagePlayer, spawn } from './combat'
import { itemTypes } from './types'
import type { Input, ItemType, Kind, Level, Prop, Settings, State } from './types'
import { broadcast } from './radio'
import { World } from './world'

const playerRadius = 0.85
const touchReach = 2.45
const useReach = 4.25
const doorReach = 10
const factorySpawnRadius = 0.9
const clamp = (amount: number, min: number, max: number) => Math.min(max, Math.max(min, amount))
const resource = (amount: number) => clamp(amount, 0, 100)

const pickups: Partial<Record<ItemType, string>> = {
  shield: 'Schilde geladen',
  energy: 'Energie aufgenommen',
  repair: 'Schiffsstruktur repariert',
  rockets: 'Raketen aufgenommen',
  ammo: 'Munition aufgenommen',
  upgrade: 'Waffen verbessert',
  invincible: 'Schutzfeld aktiviert',
  cloak: 'Tarnung aktiviert',
  damage: 'Schadensbonus aktiviert',
  red: 'Rote Zugangskarte aufgenommen',
  blue: 'Blaue Zugangskarte aufgenommen',
}
const actions: Partial<Record<ItemType, string>> = {
  charger: 'Energie und Boost laden [F]',
  workshop: 'Schiff reparieren [F]',
  terminal: 'Terminal bedienen [F]',
  machine: 'Maschine schalten [F]',
  log: 'Logbuch lesen [F]',
  rescue: 'Rettungskapsel ausklinken [F]',
}
const missionHint = 'Missionsziele abschließen'
const worlds = new WeakMap<Level, World>()
const previousInput = new WeakMap<State, { use: boolean; boost: boolean }>()

export function createState(level: Level, difficulty: number): State {
  const p = new Vector3(...level.start)
  const grade = clamp(Number.isFinite(difficulty) ? Math.round(difficulty) : 1, 0, 3)
  const items = level.items.map((item) => ({
    ...item,
    p: new Vector3(...item.at),
    used: false,
    hp: item.type === 'factory' ? 100 : item.type === 'barrel' ? 22 : 1,
  }))
  const enemies = level.enemies
    .filter((enemy) => !enemy.after && (enemy.minDifficulty ?? 0) <= grade)
    .map((enemy, id) => spawn(enemy.kind, new Vector3(...enemy.at), id, enemy.objective))
  const room = level.rooms.find((room) =>
    room.at.every((coordinate, i) => Math.abs(coordinate - level.start[i]) <= room.size[i] / 2),
  )
  return {
    level,
    difficulty: grade,
    items,
    enemies,
    shots: [],
    visited: room ? [room.id] : [],
    heard: [],
    doors: level.links.map((link) => ({
      open: link.door ? 0 : 1,
      unlocked: !link.door || link.door === 'auto',
    })),
    player: {
      p,
      v: new Vector3(),
      q: new Quaternion(),
      shield: 100,
      hull: 100,
      energy: 100,
      boost: 100,
      ammo: grade === 0 ? 90 : 75,
      rockets: grade === 0 ? [10, 5, 4, 3, 4] : [8, 4, 3, 2, 3],
      primary: 0,
      secondary: 0,
      upgrade: 0,
      keys: [],
      invincible: 0,
      cloak: 0,
      damage: 0,
      charge: 0,
      cool: 0,
      altCool: 0,
      lock: -1,
    },
    time: 0,
    score: 0,
    kills: 0,
    status: 'playing',
    escape: 0,
    hint: '',
    events: [],
  }
}

const itemPending = (item: Prop) => !!item.objective && !item.used && item.hp > 0

export function objectives(s: State): string[] {
  const pending = new Set<string>()
  for (const item of s.items) if (itemPending(item) && item.objective) pending.add(item.objective)
  for (const enemy of s.enemies) if (enemy.hp > 0 && enemy.objective) pending.add(enemy.objective)
  return [...pending]
}

export function target(s: State): Vector3 {
  const { p } = s.player
  const exits = s.items.filter((item) => item.type === 'exit' && !item.used)
  if (s.escape > 0) return nearest(p, exits)?.p ?? p
  let world = worlds.get(s.level)
  if (!world) {
    world = new World(s.level)
    worlds.set(s.level, world)
  }
  const reachable = world.reachable(p, s.doors)
  const goals = [
    ...s.items.filter(itemPending),
    ...s.enemies.filter((enemy) => enemy.hp > 0 && enemy.objective),
  ]
  const candidates = goals.length ? goals : exits
  const reachableGoal = nearest(
    p,
    candidates.filter((goal) => reachable(goal.p)),
  )
  if (reachableGoal) return reachableGoal.p
  const keys = s.items.filter(
    (item) =>
      !item.used &&
      (item.type === 'red' || item.type === 'blue') &&
      !s.player.keys.includes(item.type) &&
      s.level.links.some((link, index) => link.door === item.type && !s.doors[index]?.unlocked),
  )
  return (
    (
      nearest(
        p,
        keys.filter((key) => reachable(key.p)),
      ) ?? nearest(p, candidates)
    )?.p ?? p
  )
}

function nearest<T extends { p: Vector3 }>(p: Vector3, items: T[]): T | undefined {
  let selected: T | undefined
  let best = Infinity
  for (const item of items) {
    const distance = item.p.distanceToSquared(p)
    if (distance >= best) continue
    selected = item
    best = distance
  }
  return selected
}

function fly(s: State, world: World, input: Input, options: Settings, dt: number): boolean {
  const pilot = s.player
  // Incremental local rotations leave the pilot free to fly inverted.
  const turn = new Vector3(input.pitch, -input.yaw, input.roll * 1.9 * dt)
  const angle = turn.length()
  if (angle > 0)
    pilot.q.multiply(new Quaternion().setFromAxisAngle(turn.divideScalar(angle), angle)).normalize()

  const boosting = input.boost && pilot.boost > 0
  pilot.boost = resource(pilot.boost + (boosting ? -32 : input.boost ? 0 : 16) * dt)
  const thrust = new Vector3(input.x, input.y, -input.z).clampLength(0, 1)
  if (boosting && thrust.lengthSq() < 0.01) thrust.set(0, 0, -1)
  thrust.applyQuaternion(pilot.q)
  const moving = thrust.lengthSq() > 0.001
  const inertia = clamp(options.inertia, 0, 1)
  const damping = moving ? 0.5 + (1 - inertia) * 0.8 : 0.35 + (1 - inertia) * 3.5
  if (options.assist && moving) {
    const direction = thrust.clone().normalize()
    const sideways = pilot.v.clone().addScaledVector(direction, -pilot.v.dot(direction))
    pilot.v.addScaledVector(sideways, Math.exp(-5 * dt) - 1)
  }
  const retained = Math.exp(-damping * dt)
  const acceleration = clamp(options.accel, 10, 80) * (boosting ? 1.65 : 1)
  pilot.v.multiplyScalar(retained).addScaledVector(thrust, (acceleration * (1 - retained)) / damping)
  const limit = boosting ? 36 : 20
  // Bleed off extra boost speed over a short interval when releasing the thrust.
  const speed = pilot.v.length()
  if (speed > limit) pilot.v.setLength(boosting ? limit : limit + (speed - limit) * Math.exp(-7 * dt))
  if (!moving && pilot.v.lengthSq() < 0.0001) pilot.v.set(0, 0, 0)
  if (s.free) pilot.p.addScaledVector(pilot.v, dt)
  else world.move(pilot.p, pilot.v, playerRadius, dt, s.doors)
  return boosting
}

function collect(s: State, item: Prop): void {
  const player = s.player
  const amount = [1.32, 1, 0.88, 0.75][s.difficulty]
  switch (item.type) {
    case 'shield':
      player.shield = resource(player.shield + 34 * amount)
      break
    case 'energy':
      player.energy = resource(player.energy + 42 * amount)
      break
    case 'repair':
      player.hull = resource(player.hull + 24 * amount)
      break
    case 'rockets': {
      const supplies = [5, 3, 2, 2, 2]
      player.rockets = player.rockets.map((count, i) => resource(count + Math.ceil(supplies[i] * amount)))
      break
    }
    case 'ammo':
      player.ammo = resource(player.ammo + 40 * amount)
      break
    case 'upgrade':
      player.upgrade = Math.min(4, player.upgrade + 1)
      break
    case 'invincible':
      player.invincible = Math.max(player.invincible, 10)
      break
    case 'cloak':
      player.cloak = Math.max(player.cloak, 15)
      break
    case 'damage':
      player.damage = Math.max(player.damage, 14)
      break
    case 'red':
    case 'blue':
      if (!player.keys.includes(item.type)) player.keys.push(item.type)
      break
  }
  item.used = true
  s.score += item.objective ? 500 : item.type === 'red' || item.type === 'blue' ? 200 : 50
  s.events.push({ type: 'pickup', p: item.p, id: itemTypes.indexOf(item.type), text: pickups[item.type] })
  s.events.push({ type: 'message', p: item.p, text: item.text || pickups[item.type] })
}

function operate(s: State, item: Prop): void {
  const player = s.player
  let text = item.text
  switch (item.type) {
    case 'charger':
      player.energy = 100
      player.boost = 100
      text ||= 'Energie und Boost vollständig geladen.'
      break
    case 'workshop':
      player.hull = 100
      player.shield = 100
      text ||= 'Schiff einsatzbereit.'
      break
    case 'terminal':
      text ||= 'Terminal aktiviert.'
      break
    case 'machine':
      text ||= 'Maschine geschaltet.'
      break
    case 'rescue':
      player.shield = resource(player.shield + 20)
      s.score += 400
      text ||= 'Rettungskapsel im Orbit. Die Flotte bestätigt die Bergung.'
      break
    case 'log':
      text ||= 'Logbucheintrag geborgen.'
      break
  }
  const station = item.type === 'charger' || item.type === 'workshop'
  if (!item.used && (item.objective || !station)) s.score += item.objective ? 500 : 100
  if (item.objective || !station) item.used = true
  s.events.push(
    { type: 'terminal', p: item.p, id: itemTypes.indexOf(item.type) },
    { type: 'message', p: item.p, text, who: item.who ?? (item.type === 'log' ? 'log' : undefined) },
  )
}

function secureDoors(s: State, world: World, dt: number, pending: string[]): void {
  const player = s.player
  for (const portal of world.portals) {
    const { center, link, index } = portal
    if (!link.door) continue
    const door = s.doors[index]
    const near = center.distanceToSquared(player.p) < doorReach * doorReach
    if (link.door === 'mission' && (link.needs ? !pending.includes(link.needs) : !pending.length))
      door.unlocked = true
    if ((link.door === 'red' || link.door === 'blue') && player.keys.includes(link.door)) door.unlocked = true
    const triggered =
      link.door === 'auto'
        ? near ||
          s.enemies.some((enemy) => enemy.hp > 0 && center.distanceToSquared(enemy.p) < doorReach * doorReach)
        : door.unlocked
    if (triggered && door.open === 0) s.events.push({ type: 'door', p: center, id: index })
    door.open = clamp(door.open + (triggered ? 3.4 : -1.6) * dt, 0, 1)
  }
}

function interact(s: State, world: World, use: boolean): void {
  const { player } = s
  const room = world.room(player.p)
  if (room && !s.visited.includes(room.id)) {
    s.visited.push(room.id)
    if (room.secret) {
      s.score += 300
      s.events.push({ type: 'message', p: player.p.clone(), text: `Geheimraum entdeckt: ${room.name}` })
    }
  }
  let action: (() => void) | undefined
  let best = useReach * useReach
  s.hint = ''
  for (const item of s.items) {
    const distance = item.p.distanceToSquared(player.p)
    const station = item.type === 'charger' || item.type === 'workshop'
    if (distance > useReach * useReach || item.hp <= 0 || (item.used && !station)) continue
    if (pickups[item.type] && distance <= touchReach * touchReach && world.clear(player.p, item.p, s.doors)) {
      collect(s, item)
    } else if (
      item.type === 'checkpoint' &&
      distance <= touchReach * touchReach &&
      world.clear(player.p, item.p, s.doors)
    ) {
      item.used = true
      s.events.push({ type: 'checkpoint', p: item.p, text: 'Kontrollpunkt erreicht' })
    } else if (actions[item.type] && distance < best && world.clear(player.p, item.p, s.doors)) {
      best = distance
      s.hint = actions[item.type] ?? ''
      action = () => operate(s, item)
    }
  }
  for (const portal of world.portals) {
    const { link, index, center } = portal
    if (!link.door || s.doors[index].unlocked || center.distanceToSquared(player.p) >= best) continue
    best = center.distanceToSquared(player.p)
    action = undefined
    if (link.door === 'secret') {
      s.hint = 'Verdächtige Wand untersuchen [F]'
      action = () => {
        s.doors[index].unlocked = true
        s.score += 150
        s.events.push({ type: 'message', p: center, text: 'Geheimgang geöffnet.' })
      }
    } else if (link.door === 'red') s.hint = 'Rote Zugangskarte erforderlich'
    else if (link.door === 'blue') s.hint = 'Blaue Zugangskarte erforderlich'
    else if (link.door === 'mission') s.hint = link.needs ? 'Verriegelt · ' + link.needs : missionHint
  }
  if (use && action) action()
}

function hazards(s: State, world: World, dt: number): void {
  const { player } = s
  for (const [index, item] of s.items.entries()) {
    if (
      item.type === 'heat' &&
      item.p.distanceToSquared(player.p) < 25 &&
      world.clear(player.p, item.p, s.doors)
    ) {
      const room = world.room(item.p)
      const off =
        room &&
        s.items.some(
          (machine) => machine.type === 'machine' && machine.used && world.room(machine.p) === room,
        )
      if (!off) {
        damagePlayer(s, (8 + 2 * s.difficulty) * dt, item.p)
        s.hint ||= 'Thermische Gefahr'
      }
    }
    if (item.type !== 'factory' || item.used || item.hp <= 0 || item.p.distanceToSquared(player.p) > 85 * 85)
      continue
    const period = 16 - 2 * s.difficulty
    const phase = 3 + (index % 7)
    if (
      s.time < phase ||
      Math.floor((s.time - phase) / period) === Math.floor((s.time - dt - phase) / period)
    )
      continue
    const active = s.enemies.filter(
      (enemy) => enemy.hp > 0 && enemy.p.distanceToSquared(item.p) < 30 * 30,
    ).length
    if (active >= 4 + s.difficulty) continue
    const points = [
      new Vector3(3.2, 0, 0),
      new Vector3(-3.2, 0, 0),
      new Vector3(0, 3.2, 0),
      new Vector3(0, 0, 3.2),
    ]
    const p = points
      .map((offset) => offset.add(item.p))
      .find(
        (point) =>
          point.distanceToSquared(player.p) > 16 &&
          world.clear(item.p, point, s.doors, factorySpawnRadius) &&
          !s.enemies.some((enemy) => enemy.hp > 0 && enemy.p.distanceToSquared(point) < 9),
      )
    if (!p) continue
    const id = s.enemies.reduce((highest, enemy) => Math.max(highest, enemy.id), -1) + 1
    const kind: Kind = s.difficulty > 1 && (id + index) % 3 === 0 ? 'hunter' : id % 2 ? 'gunner' : 'scout'
    s.enemies.push(spawn(kind, p, id))
    s.events.push({ type: 'alarm', p: item.p })
  }
}

/** Ruft die Gegner, die auf ein erledigtes Ziel gewartet haben. */
function follow(s: State, goal: string): void {
  const wave = s.level.enemies.filter(
    (enemy) => enemy.after === goal && (enemy.minDifficulty ?? 0) <= s.difficulty,
  )
  let id = s.enemies.reduce((highest, enemy) => Math.max(highest, enemy.id), -1)
  for (const { kind, at } of wave) s.enemies.push(spawn(kind, new Vector3(...at), ++id))
  if (wave.length) s.events.push({ type: 'alarm', p: s.player.p.clone() })
}

export function tick(s: State, world: World, input: Input, options: Settings, dt: number): void {
  if (s.status !== 'playing' || dt <= 0) return
  worlds.set(s.level, world)
  s.time += dt
  const pilot = s.player
  pilot.invincible = Math.max(0, pilot.invincible - dt)
  pilot.cloak = Math.max(0, pilot.cloak - dt)
  pilot.damage = Math.max(0, pilot.damage - dt)
  pilot.energy = resource(pilot.energy + (input.fire ? 1 : 3.5) * dt)

  const previous = previousInput.get(s)
  const boosting = fly(s, world, input, options, dt)
  if (boosting && !previous?.boost) s.events.push({ type: 'boost', p: pilot.p.clone() })
  const before = objectives(s)
  interact(s, world, input.use && !previous?.use)
  previousInput.set(s, { use: input.use, boost: boosting })
  secureDoors(s, world, dt, before)
  hazards(s, world, dt)
  if (pilot.hull > 0) combat(s, world, input, dt)
  if (pilot.hull <= 0) {
    s.status = 'dead'
    s.events.push({ type: 'dead', p: pilot.p.clone() })
    return
  }

  const pending = objectives(s)
  for (const goal of before) if (!pending.includes(goal)) follow(s, goal)
  broadcast(s, pending)
  if (pending.length) return
  if (before.length) {
    for (const [index, link] of s.level.links.entries())
      if (link.door === 'mission') s.doors[index].unlocked = true
    s.events.push({ type: 'message', text: 'Missionsziele erfüllt. Ausgang freigegeben.' })
    if (s.hint === missionHint) s.hint = ''
  }
  const escapeTime = s.level.escape ?? 0
  if (escapeTime > 0 && s.escape === 0) {
    s.escape = escapeTime
    s.events.push(
      { type: 'alarm', p: pilot.p.clone() },
      { type: 'message', text: 'Evakuierung! Flug zum Ausgang.' },
    )
  } else if (s.escape > 0) s.escape = Math.max(0, s.escape - dt)
  for (const item of s.items) {
    if (
      item.type !== 'exit' ||
      item.used ||
      item.p.distanceToSquared(pilot.p) > 3.25 * 3.25 ||
      !world.clear(pilot.p, item.p, s.doors)
    )
      continue
    item.used = true
    s.status = 'won'
    s.score += 1000 + Math.round(pilot.hull * 2 + pilot.shield + s.escape * 5)
    s.events.push({ type: 'won', p: item.p })
    return
  }
  if (escapeTime > 0 && s.escape === 0) {
    s.status = 'dead'
    s.hint = 'Evakuierungszeit abgelaufen'
    s.events.push({ type: 'dead', p: pilot.p.clone(), text: s.hint })
  }
}
