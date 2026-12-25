import { Vector3 } from 'three'
import type { Vector3 as V } from 'three'
import { kinds } from '../core/types'
import type { Enemy, Kind, State } from '../core/types'
import type { World } from '../core/world'
import { difficultyDamage, difficultyTempo, isBoss, profiles } from './enemies'
import { damagePlayer, launch, noTarget, pilotTarget, spread } from './projectiles'
import { weapons } from './weapons'

const fullMemory = 6
const up = new Vector3(0, 1, 0)

export function spawn(kind: Kind, p: V, id: number, objective?: string): Enemy {
  const profile = profiles[kind]
  return {
    id,
    kind,
    p: p.clone(),
    v: new Vector3(),
    dir: new Vector3(0, 0, 1),
    last: p.clone(),
    hp: profile.hp,
    max: profile.hp,
    radius: profile.radius,
    mode: 'patrol',
    cool: 0.5 + (id % 8) * 0.045,
    stun: 0,
    memory: 0,
    phase: 0,
    cloaked: false,
    wind: 0,
    objective,
    homeX: p.x,
    homeY: p.y,
    homeZ: p.z,
  }
}

function number(enemy: Enemy, field: string, fallback = 0): number {
  const value = enemy[field]
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

function countdown(enemy: Enemy, field: string, dt: number): number {
  const value = Math.max(0, number(enemy, field) - dt)
  enemy[field] = value
  return value
}

function remember(enemy: Enemy, point: V, duration: number): void {
  enemy.last.copy(point)
  enemy.memory = duration
}

function reinforce(s: State, world: World, enemy: Enemy, kind: Kind, slot: number): boolean {
  const profile = profiles[kind]
  const room = world.room(enemy.p)
  if (
    !room ||
    s.enemies.filter((ally) => ally.hp > 0 && ally.p.distanceToSquared(enemy.p) < 42 ** 2).length >= 7
  )
    return false
  for (let index = 0; index < 6; index++) {
    const angle = ((slot + index) * Math.PI) / 3
    const point = enemy.p
      .clone()
      .add(new Vector3(Math.cos(angle) * 5, index % 2 ? 1.8 : -1.6, Math.sin(angle) * 5))
    if (point.distanceToSquared(s.player.p) < 70 || !world.clear(enemy.p, point, s.doors, profile.radius))
      continue
    if (
      s.enemies.some(
        (ally) => ally.hp > 0 && ally.p.distanceToSquared(point) < (ally.radius + profile.radius + 0.9) ** 2,
      )
    )
      continue
    const id = s.enemies.reduce((highest, ally) => Math.max(highest, ally.id), 0) + 1
    const recruit = spawn(kind, point, id)
    recruit.reinforcement = true
    remember(recruit, enemy.last, fullMemory * 0.74)
    s.enemies.push(recruit)
    return true
  }
  return false
}

function scan(
  s: State,
  world: World,
  enemy: Enemy,
  toward: V,
  distance: number,
  noise: boolean,
  dt: number,
): boolean {
  const profile = profiles[enemy.kind]
  const cloakRange = distance < (noise ? 8 : 4.5)
  const insideField = distance < 10 || enemy.dir.dot(toward) > (enemy.memory > 0 ? -0.66 : -0.22)
  const seen =
    distance < profile.sight &&
    insideField &&
    (s.player.cloak <= 0 || cloakRange) &&
    world.clear(enemy.p, s.player.p, s.doors)
  if (seen) {
    remember(enemy, s.player.p, fullMemory)
    enemy.reaction = number(enemy, 'reaction') + dt
    return true
  }
  enemy.reaction = Math.max(0, number(enemy, 'reaction') - dt * 0.7)
  enemy.memory = Math.max(0, enemy.memory - dt)
  if (noise && enemy.memory < 2.6 && distance < 30) {
    if (world.clear(enemy.p, s.player.p, s.doors)) {
      remember(enemy, s.player.p, 3.25)
    } else if (distance < 19) {
      const angle = s.time * 2.9 + enemy.id * 2.4
      const approximation = s.player.p
        .clone()
        .add(new Vector3(Math.cos(angle) * 2.8, 0, Math.sin(angle) * 2.8))
      const sourceRoom = world.room(s.player.p)
      if (world.room(approximation)) remember(enemy, approximation, 2.85)
      else if (sourceRoom) remember(enemy, new Vector3(...sourceRoom.at), 2.85)
    }
  }
  return false
}

function scoutAlarm(s: State, world: World, enemy: Enemy): void {
  enemy.alarm = 7
  for (const ally of s.enemies) {
    if (ally === enemy || ally.hp <= 0 || ally.memory > fullMemory * 0.7) continue
    const distance = enemy.p.distanceToSquared(ally.p)
    if (distance < 30 ** 2 || (distance < 57 ** 2 && world.clear(enemy.p, ally.p, s.doors))) {
      remember(ally, enemy.last, fullMemory * 0.75)
    }
  }
  s.events.push({ type: 'alarm', p: enemy.p.clone(), id: kinds.indexOf(enemy.kind) })
  if (
    s.difficulty > 0 &&
    !s.enemies.some((ally) => ally.reinforcement) &&
    reinforce(s, world, enemy, 'scout', enemy.id)
  ) {
    s.events.push({ type: 'message', text: 'Weitere Drohne im Anflug.' })
  }
}

function bossPhase(s: State, world: World, enemy: Enemy, seen: boolean): void {
  if (!isBoss(enemy.kind)) return
  const remaining = enemy.hp / enemy.max
  const phase = remaining < 0.3 ? 2 : remaining < 0.65 ? 1 : 0
  if (phase <= enemy.phase) return
  enemy.phase = phase
  enemy.exposure = 0
  enemy.pattern = phase
  enemy.phaseGuard = s.difficulty === 0 ? 0.56 : 0.84
  enemy.cool = Math.max(enemy.cool, 0.85)
  if (seen && enemy.stun === 0) {
    const type = profiles[enemy.kind].type
    tell(enemy, aimAt(s, enemy, type), s.difficulty === 0 ? 0.86 : 0.74)
    s.events.push({ type: 'charge', p: enemy.p.clone(), id: type })
  }
  s.events.push({ type: 'alarm', p: enemy.p.clone(), id: kinds.indexOf(enemy.kind) })
  const warning =
    enemy.kind === 'forge'
      ? 'Der Hüter der Schmelze erhöht den Reaktordruck.'
      : enemy.kind === 'queen'
        ? 'Die Drohnenkönigin wechselt das Angriffsmuster.'
        : enemy.kind === 'core'
          ? 'Der Singularitätskern aktiviert weitere Waffen.'
          : 'Der Riegel schließt weitere Klammern.'
  s.events.push({ type: 'message', text: warning })
  if (enemy.kind === 'queen') reinforce(s, world, enemy, phase === 1 ? 'scout' : 'ghost', phase)
  else if (enemy.kind === 'forge' && phase === 2) reinforce(s, world, enemy, 'repair', phase)
  else if (enemy.kind === 'core' && phase === 2) reinforce(s, world, enemy, 'heavy', phase)
  else if (enemy.kind === 'warden') reinforce(s, world, enemy, phase === 1 ? 'gunner' : 'hunter', phase)
}

function healAlly(s: State, world: World, repair: Enemy): Enemy | undefined {
  let selected: Enemy | undefined
  let priority = 0
  for (const ally of s.enemies) {
    if (ally === repair || ally.hp <= 0 || ally.kind === 'repair' || ally.hp > ally.max - 6) continue
    const distance = repair.p.distanceTo(ally.p)
    if (distance > 35) continue
    const score = (1 - ally.hp / ally.max) / (1 + distance * 0.055)
    if (score > priority && (distance < 14 || world.clear(repair.p, ally.p, s.doors))) {
      selected = ally
      priority = score
    }
  }
  return selected
}

function retreatPoint(s: State, world: World, enemy: Enemy): V | undefined {
  const current = world.room(enemy.p)
  if (!current) return undefined
  let best: V | undefined
  let distance = enemy.p.distanceToSquared(enemy.last) + 36
  for (const link of s.level.links) {
    if (link.a !== current.id && link.b !== current.id) continue
    const room = s.level.rooms.find((room) => room.id === (link.a === current.id ? link.b : link.a))
    if (!room) continue
    const point = new Vector3(...room.at)
    const distanceFromPlayer = point.distanceToSquared(enemy.last)
    if (distanceFromPlayer < distance) continue
    const step = world.route(enemy.p, point, s.doors)
    if (step.distanceToSquared(enemy.p) < 0.3) continue
    if (!world.clear(enemy.p, step, s.doors) && step.distanceToSquared(point) < 0.05) continue
    best = step
    distance = distanceFromPlayer
  }
  return best
}

function coverPoint(s: State, world: World, enemy: Enemy, toward: V, side: V): V | undefined {
  const preferred = enemy.id % 2 ? 1 : -1
  for (const sign of [preferred, -preferred]) {
    const point = enemy.p
      .clone()
      .addScaledVector(toward, -4)
      .addScaledVector(side, 7 * sign)
      .addScaledVector(up, 2 * sign)
    if (world.clear(enemy.p, point, s.doors, enemy.radius) && !world.clear(point, enemy.last, s.doors))
      return point
  }
}

function mineSite(s: State, world: World, enemy: Enemy): V | undefined {
  const room = world.room(enemy.p)
  if (!room) return undefined
  const index = s.level.rooms.indexOf(room)
  let best: V | undefined
  let priority = Infinity
  for (const portal of world.portals) {
    if (portal.from !== index && portal.to !== index) continue
    const site = portal.from === index ? portal.fromSide : portal.toSide
    const travel = enemy.p.distanceTo(site)
    if (travel > 17 || !world.clear(enemy.p, site, s.doors, enemy.radius)) continue
    if (
      s.shots.some(
        (shot) => shot.hostile && shot.type === 9 && shot.ttl > 0 && shot.p.distanceToSquared(site) < 25,
      )
    )
      continue
    const score = travel + site.distanceTo(enemy.last) * 0.55
    if (score < priority) {
      priority = score
      best = site
    }
  }
  return best
}

function patrolPoint(s: State, world: World, enemy: Enemy): V {
  const home = new Vector3(
    number(enemy, 'homeX', enemy.p.x),
    number(enemy, 'homeY', enemy.p.y),
    number(enemy, 'homeZ', enemy.p.z),
  )
  const room = world.room(home)
  if (!room) return home
  const phase = s.time * (enemy.kind === 'scout' ? 0.5 : 0.31) + enemy.id * 2.39996
  const radius = isBoss(enemy.kind) ? 2.9 : 6
  const p = home.add(
    new Vector3(Math.cos(phase) * radius, Math.sin(phase * 1.09) * 2.1, Math.sin(phase) * radius),
  )
  for (let axis = 0; axis < 3; axis++) {
    const margin = Math.max(0, room.size[axis] / 2 - enemy.radius - 0.35)
    p.setComponent(
      axis,
      Math.max(room.at[axis] - margin, Math.min(room.at[axis] + margin, p.getComponent(axis))),
    )
  }
  return p
}

function cross(toward: V): V {
  if (Math.abs(toward.y) < 0.94) return toward.clone().cross(up).normalize()
  return toward
    .clone()
    .cross(new Vector3(1, 0, 0))
    .normalize()
}

function dodge(s: State, enemy: Enemy, side: V): number {
  if (s.difficulty === 0 || ['heavy', 'forge', 'core', 'warden'].includes(enemy.kind)) return 0
  for (const shot of s.shots) {
    if (shot.hostile || shot.type === 9 || shot.age >= 0.8) continue
    const offset = enemy.p.clone().sub(shot.p)
    if (offset.lengthSq() > 13 ** 2 || shot.v.lengthSq() === 0) continue
    const intercept = offset.dot(shot.v) / shot.v.lengthSq()
    if (
      intercept <= 0.03 ||
      intercept > 0.34 ||
      offset.addScaledVector(shot.v, -intercept).lengthSq() > (enemy.radius + 0.65) ** 2
    )
      continue
    return (offset.dot(side) || (enemy.id % 2 ? 1 : -1)) > 0 ? 0.9 : -0.9
  }
  return 0
}

function drive(
  s: State,
  world: World,
  enemy: Enemy,
  direction: V,
  aim: V,
  throttle: number,
  dt: number,
): void {
  const profile = profiles[enemy.kind]
  for (const ally of s.enemies) {
    if (ally === enemy || ally.hp <= 0) continue
    const delta = enemy.p.clone().sub(ally.p)
    const keep = enemy.radius + ally.radius + 1.25
    const distance = delta.lengthSq()
    if (distance >= keep ** 2) continue
    if (distance < 0.0001) delta.set(enemy.id < ally.id ? 1 : -1, 0, 0)
    direction.addScaledVector(delta.normalize(), Math.max(0.22, 1.9 * (1 - Math.sqrt(distance) / keep)))
  }
  const fromPilot = enemy.p.clone().sub(s.player.p)
  if (fromPilot.lengthSq() < (enemy.radius + 1.7) ** 2 && number(enemy, 'dash') === 0)
    direction.addScaledVector(fromPilot.normalize(), 1.6)
  const intendsToMove = direction.lengthSq() > 0.2
  const speed = profile.speed * throttle
  const desired = direction.clampLength(0, 1).multiplyScalar(speed)
  const steering = desired.sub(enemy.v).clampLength(0, profile.acceleration * dt * (throttle > 1.3 ? 2.8 : 1))
  enemy.v.add(steering)
  const distance = enemy.p.clone()
  world.move(enemy.p, enemy.v, enemy.radius, dt, s.doors)
  if (throttle > 0.4 && intendsToMove && enemy.p.distanceToSquared(distance) < (0.9 * dt) ** 2) {
    enemy.blocked = number(enemy, 'blocked') + dt
  } else {
    enemy.blocked = Math.max(0, number(enemy, 'blocked') - dt * 2)
  }
  if (aim.lengthSq() > 0.001) {
    const blend = Math.min(1, dt * (isBoss(enemy.kind) ? 3.8 : 6.7))
    enemy.dir.lerp(aim.normalize(), blend).normalize()
  }
}

function aimAt(s: State, enemy: Enemy, type: number): V {
  const delta = s.player.p.clone().sub(enemy.p)
  const speed = weapons[type].speed * 0.62
  const time = Math.min(0.72, delta.length() / speed) * [0.44, 0.68, 0.84, 0.96][s.difficulty]
  const direction = delta.addScaledVector(s.player.v, time).normalize()
  const accuracy = [0.09, 0.052, 0.031, 0.016][s.difficulty]
  return spread(
    direction,
    Math.sin(s.time * 63 + enemy.id * 97) * accuracy,
    Math.sin(s.time * 43 - enemy.id * 61) * accuracy * 0.66,
  )
}

function tell(enemy: Enemy, aim: V, wind: number): void {
  enemy.aimX = aim.x
  enemy.aimY = aim.y
  enemy.aimZ = aim.z
  enemy.wind = wind
}

function rememberedAim(enemy: Enemy): V {
  return new Vector3(
    number(enemy, 'aimX', enemy.dir.x),
    number(enemy, 'aimY', enemy.dir.y),
    number(enemy, 'aimZ', enemy.dir.z),
  ).normalize()
}

function enemyFire(
  s: State,
  world: World,
  enemy: Enemy,
  aim: V,
  type: number,
  power: number,
  angles: [number, number][] = [[0, 0]],
): void {
  for (const [horizontal, vertical] of angles) {
    const heading = horizontal || vertical ? spread(aim, horizontal, vertical) : aim
    launch(
      s,
      world,
      enemy.p,
      heading,
      type,
      power * difficultyDamage[s.difficulty],
      true,
      type === 6 || type === 7 ? pilotTarget : noTarget,
      enemy.radius * 0.76,
    )
  }
  s.events.push({ type: 'enemyFire', p: enemy.p.clone(), id: type })
}

function deployMine(s: State, world: World, enemy: Enemy, aim: V, power: number): void {
  const active = s.shots.filter((shot) => shot.hostile && shot.type === 9)
  if (active.length >= 8) active[0].ttl = 0
  enemyFire(s, world, enemy, aim, 9, power)
  s.shots[s.shots.length - 1].ttl = 21
}

function release(s: State, world: World, enemy: Enemy): void {
  const profile = profiles[enemy.kind]
  const aim = rememberedAim(enemy)
  const pattern = number(enemy, 'pattern')
  const power = profile.power * (1 + enemy.phase * 0.098)
  switch (enemy.kind) {
    case 'heavy':
      enemyFire(s, world, enemy, aim, 1, power, [
        [-0.13, 0.045],
        [0, -0.07],
        [0.13, 0.045],
      ])
      break
    case 'sniper':
      enemyFire(s, world, enemy, aim, 4, power)
      break
    case 'forge':
      if (enemy.phase > 0 && pattern % 3 === 1) {
        enemyFire(s, world, enemy, aim, 5, power, [
          [-0.15, -0.06],
          [0.15, 0.06],
        ])
      } else {
        const shots: [number, number][] = [
          [0, 0],
          [-0.24, 0.1],
          [0.24, 0.1],
          [-0.13, -0.15],
          [0.13, -0.15],
        ]
        if (enemy.phase === 2) shots.push([0, 0.28], [0, -0.31])
        enemyFire(s, world, enemy, aim, 1, power, shots)
      }
      enemy.exposure = 1.38
      break
    case 'queen':
      if (enemy.phase > 0 && pattern % 2 === 1) {
        enemy.dash = 0.63
        enemy.rammed = false
        enemyFire(s, world, enemy, aim, 2, power, [
          [-0.18, -0.03],
          [0.18, 0.03],
        ])
      } else {
        const shots: [number, number][] = [
          [-0.25, 0.055],
          [0.25, 0.055],
          [0, -0.19],
        ]
        if (enemy.phase === 2) shots.push([-0.34, -0.22], [0.34, -0.22])
        enemyFire(s, world, enemy, aim, 7, power, shots)
        enemy.exposure = 1.04
      }
      break
    case 'core':
      if (enemy.phase >= 1 && pattern % 3 === 1) {
        deployMine(s, world, enemy, spread(aim, -0.6, 0), power)
        deployMine(s, world, enemy, spread(aim, 0.6, 0), power)
        enemyFire(s, world, enemy, aim, 3, power)
      } else {
        const shots: [number, number][] = [[0, 0]]
        const spokes = enemy.phase === 2 ? 8 : 5
        for (let index = 0; index < spokes; index++) {
          const angle = (index * Math.PI * 2) / spokes + pattern * 0.38
          shots.push([Math.cos(angle) * 0.34, Math.sin(angle) * 0.34])
        }
        enemyFire(s, world, enemy, aim, 3, power, shots)
      }
      enemy.exposure = 1.54
      break
    case 'warden': {
      // Gitterstäbe: abwechselnd eine waagerechte und eine senkrechte Reihe, am Ende beide zugleich.
      const reach = 3 + enemy.phase
      const bar = (upright: boolean) =>
        Array.from({ length: reach * 2 + 1 }, (_, i): [number, number] => {
          const angle = (i - reach) * 0.13
          return upright ? [0, angle] : [angle, 0]
        })
      if (enemy.phase > 0 && pattern % 3 === 2) {
        enemyFire(s, world, enemy, aim, 4, power, [
          [-0.09, 0],
          [0.09, 0],
        ])
        if (enemy.phase === 2) deployMine(s, world, enemy, spread(aim, 0, -0.5), power)
      } else if (enemy.phase === 2) {
        enemyFire(s, world, enemy, aim, 1, power, [...bar(false), ...bar(true)])
      } else enemyFire(s, world, enemy, aim, 1, power, bar(pattern % 2 === 1))
      enemy.exposure = 1.46
      break
    }
    default:
      enemyFire(s, world, enemy, aim, profile.type, power)
  }
  enemy.pattern = pattern + 1
  enemy.cool = profile.cooldown * difficultyTempo[s.difficulty] * (1 - enemy.phase * 0.1)
}

function navigate(
  s: State,
  world: World,
  enemy: Enemy,
  seen: boolean,
  toward: V,
  distance: number,
  supported: Enemy | undefined,
  mine: V | undefined,
  dt: number,
): void {
  const profile = profiles[enemy.kind]
  let heading = toward.clone()
  let movement: V
  let throttle = 1
  const side = cross(toward)
  const arc = Math.sin(s.time * (enemy.kind === 'scout' ? 1.9 : 1.1) + enemy.id * 1.62)
  const elevation = Math.sin(s.time * 1.55 + enemy.id * 2.23)
  if (number(enemy, 'dash') > 0) {
    movement = rememberedAim(enemy)
    heading = movement.clone()
    throttle = 2.6
    enemy.mode = 'dash'
    if (distance < enemy.radius + 2 && !enemy.rammed && world.clear(enemy.p, s.player.p, s.doors)) {
      damagePlayer(s, 22 * difficultyDamage[s.difficulty], enemy.p)
      enemy.rammed = true
    }
  } else if (supported) {
    const waypoint = world.route(enemy.p, supported.p, s.doors)
    movement = waypoint.clone().sub(enemy.p)
    const range = movement.length()
    heading = movement.clone()
    movement
      .normalize()
      .multiplyScalar(range > 6 ? 1 : -0.28)
      .addScaledVector(side, arc * 0.37)
    enemy.mode = 'support'
  } else if (mine) {
    movement = mine.clone().sub(enemy.p).clampLength(0, 1)
    if (!seen && movement.lengthSq() > 0.02) heading = movement.clone()
    enemy.mode = 'deploy'
  } else if (seen) {
    const lowHealth = enemy.hp / enemy.max < 0.25 && !isBoss(enemy.kind) && enemy.kind !== 'heavy'
    const relative = Math.max(-1, Math.min(1, (distance - profile.range) / 8))
    const flank =
      enemy.kind === 'ghost' || enemy.kind === 'queen' || (s.difficulty >= 2 && enemy.id % 3 === 0)
    const retreat = lowHealth
      ? (retreatPoint(s, world, enemy) ?? coverPoint(s, world, enemy, toward, side))
      : undefined
    if (retreat) {
      movement = retreat.clone().sub(enemy.p).normalize()
      enemy.mode = 'retreat'
    } else {
      const lateral = flank ? (enemy.id % 2 ? 0.77 : -0.77) + arc * 0.21 : arc * 0.76
      movement = toward
        .clone()
        .multiplyScalar(lowHealth ? Math.min(-0.46, relative) : relative)
        .addScaledVector(side, lateral + dodge(s, enemy, side))
        .addScaledVector(up, elevation * (flank ? 0.55 : 0.32))
      enemy.mode = lowHealth
        ? 'retreat'
        : flank
          ? 'flank'
          : distance > profile.range + 5
            ? 'pursue'
            : 'strafe'
    }
  } else if (enemy.memory > 0) {
    const close = enemy.p.distanceToSquared(enemy.last) < 5
    const waypoint = close
      ? enemy.last.clone().add(new Vector3(arc * 5, elevation * 2, Math.cos(s.time + enemy.id) * 5))
      : enemy.last
    movement = world.route(enemy.p, waypoint, s.doors).clone().sub(enemy.p).clampLength(0, 1)
    heading = movement.clone()
    throttle = close ? 0.58 : 0.94
    enemy.mode = close ? 'search' : 'investigate'
  } else {
    movement = world
      .route(enemy.p, patrolPoint(s, world, enemy), s.doors)
      .clone()
      .sub(enemy.p)
      .clampLength(0, 1)
    heading = movement.clone().addScaledVector(side, arc * 0.1)
    throttle = 0.41
    enemy.mode = 'patrol'
  }
  if (enemy.cloaked) enemy.mode = 'ambush'
  if (number(enemy, 'exposure') > 0) {
    enemy.mode = 'exposed'
    throttle *= 0.46
  } else if (enemy.wind > 0) {
    enemy.mode = 'windup'
    heading = rememberedAim(enemy)
    throttle *= enemy.kind === 'sniper' ? 0.21 : 0.52
  }
  if (number(enemy, 'blocked') > 0.34 && number(enemy, 'dash') === 0) {
    const escape = side
      .clone()
      .multiplyScalar(arc < 0 ? -0.9 : 0.9)
      .addScaledVector(up, elevation < 0 ? -0.48 : 0.48)
    const point = enemy.p.clone().addScaledVector(escape, enemy.radius + 1.5)
    movement = world.clear(enemy.p, point, s.doors, enemy.radius)
      ? escape
      : movement.addScaledVector(side, -arc * 0.8)
    if (number(enemy, 'blocked') > 1.2) enemy.blocked = 0
  }
  drive(s, world, enemy, movement, heading, throttle, dt)
}

function updateEnemy(s: State, world: World, enemy: Enemy, noise: boolean, dt: number): void {
  const profile = profiles[enemy.kind]
  const delta = s.player.p.clone().sub(enemy.p)
  const distance = delta.length()
  const toward = delta.normalize()
  const seen = scan(s, world, enemy, toward, distance, noise, dt)
  enemy.cool = Math.max(0, enemy.cool - dt)
  enemy.stun = Math.max(0, enemy.stun - dt)
  const dash = number(enemy, 'dash')
  if (countdown(enemy, 'dash', dt) === 0 && dash > 0) enemy.exposure = 1.45
  countdown(enemy, 'exposure', dt)
  countdown(enemy, 'alarm', dt)
  countdown(enemy, 'phaseGuard', dt)
  bossPhase(s, world, enemy, seen)
  if (enemy.stun > 0) {
    enemy.mode = 'stunned'
    enemy.wind = 0
    enemy.v.multiplyScalar(Math.exp(-4.6 * dt))
    world.move(enemy.p, enemy.v, enemy.radius, dt, s.doors)
    return
  }
  const ready = number(enemy, 'reaction') > profile.reaction * difficultyTempo[s.difficulty]
  if (enemy.kind === 'scout' && seen && ready && number(enemy, 'alarm') === 0) scoutAlarm(s, world, enemy)
  if (enemy.kind === 'ghost') {
    const delay = countdown(enemy, 'cloakDelay', dt)
    const window = countdown(enemy, 'cloakWindow', dt)
    if (delay === 0 && window === 0 && enemy.memory > 0 && distance > 9 && enemy.wind === 0) {
      enemy.cloakWindow = 2.18
      enemy.cloakDelay = 5.85
      enemy.cloaked = true
    } else if (window === 0 || distance < 8 || enemy.wind > 0) {
      enemy.cloaked = false
    }
  }
  const repair = enemy.kind === 'repair' ? healAlly(s, world, enemy) : undefined
  let mine =
    enemy.kind === 'miner' && enemy.memory > 0 && enemy.cool < 0.6 && distance > 8
      ? mineSite(s, world, enemy)
      : undefined
  if (
    repair &&
    enemy.cool === 0 &&
    repair.p.distanceToSquared(enemy.p) < 12 ** 2 &&
    world.clear(enemy.p, repair.p, s.doors)
  ) {
    repair.hp = Math.min(repair.max, repair.hp + (isBoss(repair.kind) ? 4 : 7))
    enemy.cool = 0.78
    s.events.push({ type: 'arc', p: enemy.p.clone(), end: repair.p.clone(), id: 3 })
  }
  if (mine && enemy.cool === 0 && enemy.p.distanceToSquared(mine) < 2.1 ** 2) {
    const aim = mine.clone().sub(enemy.p)
    deployMine(s, world, enemy, aim.lengthSq() > 0.1 ? aim.normalize() : enemy.dir, profile.power)
    enemy.cool = profile.cooldown * difficultyTempo[s.difficulty]
    mine = undefined
  } else if (enemy.wind > 0) {
    enemy.wind = Math.max(0, enemy.wind - dt)
    if (enemy.wind === 0) release(s, world, enemy)
  } else if (
    !mine &&
    seen &&
    ready &&
    enemy.cool === 0 &&
    distance < profile.range * 1.72 &&
    !enemy.cloaked &&
    number(enemy, 'dash') === 0 &&
    number(enemy, 'exposure') === 0
  ) {
    const aim = enemy.kind === 'miner' ? toward : aimAt(s, enemy, profile.type)
    if (enemy.dir.dot(toward) > 0.71) {
      if (enemy.kind === 'miner') {
        deployMine(s, world, enemy, aim, profile.power)
        enemy.cool = profile.cooldown * difficultyTempo[s.difficulty]
      } else if (
        isBoss(enemy.kind) ||
        enemy.kind === 'sniper' ||
        enemy.kind === 'heavy' ||
        enemy.kind === 'ghost'
      ) {
        const wind =
          enemy.kind === 'sniper'
            ? 1.04
            : enemy.kind === 'heavy'
              ? 0.57
              : enemy.kind === 'ghost'
                ? 0.33
                : 0.84
        tell(enemy, aim, wind * (s.difficulty === 0 ? 1.22 : 1))
        s.events.push({ type: 'charge', p: enemy.p.clone(), id: profile.type })
      } else {
        tell(enemy, aim, 0)
        release(s, world, enemy)
      }
    }
  }
  navigate(s, world, enemy, seen, toward, distance, repair, mine, dt)
}

export function runAI(s: State, world: World, noise: boolean, dt: number): void {
  const count = s.enemies.length
  for (let index = 0; index < count; index++) {
    const enemy = s.enemies[index]
    if (enemy.hp > 0) updateEnemy(s, world, enemy, noise, dt)
  }
}
