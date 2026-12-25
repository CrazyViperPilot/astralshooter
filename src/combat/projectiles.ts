import { targetRadius } from '../core/targetSize'
import { Vector3 } from 'three'
import type { Vector3 as V } from 'three'
import type { Enemy, Prop, Shot, State } from '../core/types'
import { kinds } from '../core/types'
import type { World } from '../core/world'
import { isBoss, profiles } from './enemies'
import { ion, weapons } from './weapons'

export const noTarget = -1
export const pilotTarget = -2

export function damagePlayer(s: State, power: number, at: V = s.player.p): void {
  const player = s.player
  if (s.god || player.invincible > 0 || player.hull <= 0 || power <= 0) return
  const absorbed = Math.min(player.shield, power)
  player.shield -= absorbed
  player.hull = Math.max(0, player.hull - (power - absorbed))
  s.events.push({ type: 'hurt', p: at.clone() })
  if (absorbed > 0 && player.shield === 0) s.events.push({ type: 'shieldBreak', p: player.p.clone() })
}

function multiplier(enemy: Enemy, origin: V): number {
  const side = origin.clone().sub(enemy.p).normalize().dot(enemy.dir)
  if (isBoss(enemy.kind)) {
    if (typeof enemy.phaseGuard === 'number' && enemy.phaseGuard > 0) return 0.52
    if (enemy.mode === 'exposed') return 1.65
    switch (enemy.kind) {
      case 'forge':
        return side < -0.43 ? 1.52 : 0.78
      case 'queen':
        return Math.abs(side) < 0.48 ? 1.36 : 0.9
      case 'core':
        return side > 0.48 ? 1.27 : 0.74
      case 'warden':
        return side > 0.62 ? 1.2 : 0.68
    }
  }
  switch (enemy.kind) {
    case 'heavy':
      return side < -0.37 ? 1.44 : side > 0.56 ? 0.79 : 1
    case 'scout':
      return side < -0.53 ? 1.2 : 1
    case 'gunner':
      return Math.abs(side) < 0.33 ? 1.18 : 1
    case 'hunter':
      return side < -0.42 ? 1.26 : 1
    case 'repair':
      return side > 0.53 ? 1.24 : 1
    case 'ghost':
      return enemy.cloaked ? 1.28 : 1
    case 'miner':
      return side < -0.24 ? 1.24 : 1
    case 'sniper':
      return enemy.wind > 0 ? 1.34 : 1
  }
  return 1
}

function damageEnemy(s: State, enemy: Enemy, power: number, origin: V, stun = 0): void {
  if (enemy.hp <= 0 || power <= 0) return
  enemy.hp = Math.max(0, enemy.hp - power * multiplier(enemy, origin))
  enemy.stun = Math.max(enemy.stun, stun * (isBoss(enemy.kind) ? 0.38 : 1))
  enemy.cloaked = false
  enemy.cloakDelay = 1.2
  if (enemy.memory < 0.15) {
    enemy.last.copy(origin)
    enemy.memory = 2.2
  }
  if (enemy.hp > 0) {
    s.events.push({ type: 'hit', p: enemy.p.clone(), id: kinds.indexOf(enemy.kind) })
    return
  }
  s.kills++
  s.score += profiles[enemy.kind].score
  if (s.player.lock === enemy.id) s.player.lock = noTarget
  s.events.push({ type: 'death', p: enemy.p.clone(), id: kinds.indexOf(enemy.kind) })
}

function blastFalloff(distance: number, radius: number): number {
  return Math.max(0.19, 1 - distance / radius)
}

function damageProp(s: State, world: World, prop: Prop, power: number): void {
  const destroyed: Prop[] = []
  const hit = (item: Prop, amount: number) => {
    if (item.hp <= 0 || item.used || amount <= 0) return
    item.hp = Math.max(0, item.hp - amount)
    if (item.hp > 0) return
    item.used = true
    destroyed.push(item)
    s.score += item.type === 'factory' ? 350 : 30
  }
  hit(prop, power)
  for (const item of destroyed) {
    const radius = item.type === 'factory' ? 7 : 6
    const damage = item.type === 'factory' ? 48 : 65
    s.events.push({ type: 'explosion', p: item.p.clone(), id: 8 })
    for (const enemy of s.enemies) {
      const distance = enemy.p.distanceTo(item.p)
      if (enemy.hp > 0 && distance < radius && world.clear(item.p, enemy.p, s.doors)) {
        damageEnemy(s, enemy, damage * blastFalloff(distance, radius), item.p)
      }
    }
    const pilotDistance = s.player.p.distanceTo(item.p)
    if (pilotDistance < radius && world.clear(item.p, s.player.p, s.doors)) {
      damagePlayer(s, damage * 0.64 * blastFalloff(pilotDistance, radius), item.p)
    }
    for (const other of s.items) {
      if (!destructible(other)) continue
      const distance = other.p.distanceTo(item.p)
      if (distance < radius && world.clear(item.p, other.p, s.doors)) {
        hit(other, damage * blastFalloff(distance, radius))
      }
    }
  }
}

function destructible(prop: Prop): boolean {
  return !prop.used && prop.hp > 0 && (prop.type === 'barrel' || prop.type === 'factory')
}

export function launch(
  s: State,
  world: World,
  start: V,
  direction: V,
  type: number,
  power: number,
  hostile = false,
  target = noTarget,
  muzzle = 0,
): void {
  const weapon = weapons[type]
  const p = start.clone().addScaledVector(direction, muzzle)
  if (muzzle > 0 && !world.clear(start, p, s.doors, weapon.radius)) p.copy(start)
  s.shots.push({
    p,
    v: direction.clone().multiplyScalar(weapon.speed * (hostile && type !== 9 ? 0.62 : 1)),
    type,
    hostile,
    ttl: weapon.lifetime,
    power,
    target,
    age: 0,
  })
}

export function spread(direction: V, horizontal: number, vertical: number): V {
  const up = Math.abs(direction.y) > 0.95 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0)
  const right = direction.clone().cross(up).normalize()
  up.crossVectors(right, direction).normalize()
  return direction.clone().addScaledVector(right, horizontal).addScaledVector(up, vertical).normalize()
}

// First intersection along a swept projectile step, expressed as a fraction of that step.
function sphereHit(origin: V, step: V, center: V, radius: number): number {
  const offset = origin.clone().sub(center)
  const outside = offset.lengthSq() - radius * radius
  if (outside <= 0) return 0
  const speed = step.lengthSq()
  if (speed === 0) return Infinity
  const across = offset.dot(step)
  const discriminant = across * across - speed * outside
  if (across >= 0 || discriminant < 0) return Infinity
  const time = (-across - Math.sqrt(discriminant)) / speed
  return time <= 1 ? time : Infinity
}

function steer(s: State, world: World, shot: Shot, dt: number): void {
  const rate = weapons[shot.type].turnRate
  if (!rate || shot.target === noTarget) return
  let location: V | undefined
  if (shot.target === pilotTarget) {
    if (s.player.cloak <= 0) location = s.player.p
  } else {
    const enemy = s.enemies.find((enemy) => enemy.id === shot.target && enemy.hp > 0 && !enemy.cloaked)
    location = enemy?.p
  }
  if (!location || !world.clear(shot.p, location, s.doors)) return
  const heading = shot.v.clone().normalize()
  const aim = location.clone().sub(shot.p).normalize()
  if (aim.lengthSq() === 0) return
  const angle = heading.angleTo(aim)
  const turn = rate * dt
  const speed = shot.v.length()
  if (angle <= turn) {
    shot.v.copy(aim).multiplyScalar(speed)
    return
  }
  const axis = heading.clone().cross(aim)
  if (axis.lengthSq() < 1e-8)
    axis.crossVectors(heading, Math.abs(heading.y) < 0.95 ? new Vector3(0, 1, 0) : new Vector3(1, 0, 0))
  shot.v.applyAxisAngle(axis.normalize(), turn)
}

function arc(s: State, world: World, shot: Shot, first: Enemy): void {
  let previous = first
  const used = new Set([first.id])
  for (let jump = 1; jump <= ion.jumps; jump++) {
    let next: Enemy | undefined
    let distance = ion.range ** 2
    for (const enemy of s.enemies) {
      if (enemy.hp <= 0 || used.has(enemy.id)) continue
      const candidate = previous.p.distanceToSquared(enemy.p)
      if (candidate < distance && world.clear(previous.p, enemy.p, s.doors)) {
        next = enemy
        distance = candidate
      }
    }
    if (!next) return
    s.events.push({ type: 'arc', p: previous.p.clone(), end: next.p.clone(), id: shot.type })
    damageEnemy(
      s,
      next,
      shot.power * ion.falloff ** jump,
      previous.p,
      (weapons[shot.type].stun ?? 0) * ion.falloff ** jump,
    )
    previous = next
    used.add(next.id)
  }
}

function detonate(
  s: State,
  world: World,
  shot: Shot,
  previous: V,
  enemy?: Enemy,
  prop?: Prop,
  pilot = false,
): void {
  const weapon = weapons[shot.type]
  s.events.push({ type: weapon.blast ? 'explosion' : 'impact', p: shot.p.clone(), id: shot.type })
  if (pilot) damagePlayer(s, shot.power, shot.p)
  if (enemy) {
    damageEnemy(s, enemy, shot.power, previous, weapon.stun)
    if (shot.type === 3) arc(s, world, shot, enemy)
  }
  if (prop) damageProp(s, world, prop, shot.power)
  if (!weapon.blast) return
  const radius = weapon.blast
  if (!shot.hostile) {
    for (const other of s.enemies) {
      if (other === enemy || other.hp <= 0) continue
      const distance = shot.p.distanceTo(other.p)
      if (distance < radius && world.clear(shot.p, other.p, s.doors)) {
        damageEnemy(s, other, shot.power * 0.88 * blastFalloff(distance, radius), shot.p)
      }
    }
  }
  if (!pilot && (shot.hostile || shot.type === 8)) {
    const distance = shot.p.distanceTo(s.player.p)
    if (distance < radius && world.clear(shot.p, s.player.p, s.doors)) {
      damagePlayer(s, shot.power * (shot.hostile ? 0.84 : 0.63) * blastFalloff(distance, radius), shot.p)
    }
  }
  for (const other of s.items) {
    if (other === prop || !destructible(other)) continue
    const distance = shot.p.distanceTo(other.p)
    if (distance < radius && world.clear(shot.p, other.p, s.doors)) {
      damageProp(s, world, other, shot.power * blastFalloff(distance, radius))
    }
  }
}

function advance(s: State, world: World, shot: Shot, dt: number): boolean {
  const weapon = weapons[shot.type]
  const stepTime = Math.min(dt, shot.ttl)
  if (!weapon || !(stepTime > 0)) return false
  shot.age += stepTime
  shot.ttl -= dt
  const stillFlying = shot.ttl > 0
  steer(s, world, shot, stepTime)
  const armTime = weapon.armTime
  if (armTime !== undefined) {
    shot.v.multiplyScalar(Math.exp(-4.3 * stepTime))
    if (shot.v.lengthSq() < 0.015) shot.v.set(0, 0, 0)
    if (shot.age >= armTime) {
      const radius = (weapon.blast ?? 0) * 0.68
      const detected = shot.hostile
        ? shot.p.distanceToSquared(s.player.p) < radius ** 2 && world.clear(shot.p, s.player.p, s.doors)
        : s.enemies.some(
            (enemy) =>
              enemy.hp > 0 &&
              shot.p.distanceToSquared(enemy.p) < radius ** 2 &&
              world.clear(shot.p, enemy.p, s.doors),
          )
      if (detected) {
        detonate(s, world, shot, shot.p)
        return false
      }
    }
    if (shot.v.lengthSq() === 0) return stillFlying
  }

  const origin = shot.p.clone()
  const step = shot.v.clone().multiplyScalar(stepTime)
  const destination = origin.clone().add(step)
  let wall = Infinity
  if (!world.clear(origin, destination, s.doors, weapon.radius)) {
    let low = 0
    let high = 1
    for (let i = 0; i < 9; i++) {
      const midpoint = (low + high) / 2
      if (
        world.clear(origin, destination.copy(origin).addScaledVector(step, midpoint), s.doors, weapon.radius)
      )
        low = midpoint
      else high = midpoint
    }
    wall = low
  }
  if (armTime !== undefined) {
    if (wall < Infinity) shot.v.set(0, 0, 0)
    shot.p.addScaledVector(step, Math.min(1, wall))
    return stillFlying
  }

  let earliest = wall
  let enemy: Enemy | undefined
  let prop: Prop | undefined
  let pilot = false
  if (shot.hostile) {
    const time = sphereHit(origin, step, s.player.p, 0.85 + weapon.radius)
    if (time < earliest) {
      earliest = time
      pilot = true
    }
  } else {
    for (const other of s.enemies) {
      if (other.hp <= 0) continue
      const time = sphereHit(origin, step, other.p, targetRadius(s, other) + weapon.radius)
      if (time < earliest && world.clear(origin.clone().addScaledVector(step, time), other.p, s.doors)) {
        earliest = time
        enemy = other
      }
    }
  }
  for (const item of s.items) {
    if (!destructible(item)) continue
    const radius = (item.type === 'factory' ? 1.65 : 0.94) + weapon.radius
    const time = sphereHit(origin, step, item.p, radius)
    if (time >= earliest) continue
    earliest = time
    pilot = false
    enemy = undefined
    prop = item
  }
  shot.p.addScaledVector(step, Math.min(1, earliest))
  if (earliest === Infinity) return stillFlying
  detonate(s, world, shot, origin, enemy, prop, pilot)
  return false
}

export function updateShots(s: State, world: World, dt: number): void {
  let remaining = 0
  for (const shot of s.shots) {
    if (advance(s, world, shot, dt)) s.shots[remaining++] = shot
  }
  s.shots.length = remaining
}
