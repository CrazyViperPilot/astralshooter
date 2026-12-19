import { Vector3 } from 'three'
import type { Vector3 as V } from 'three'
import type { Enemy, Input, State } from '../core/types'
import type { World } from '../core/world'
import { launch, noTarget, spread } from './projectiles'
import { fusion, weapons } from './weapons'

function targets(
  s: State,
  world: World,
  direction: V,
  angle: number,
  range: number,
): { enemy: Enemy; priority: number }[] {
  const visible: { enemy: Enemy; priority: number }[] = []
  for (const enemy of s.enemies) {
    if (enemy.hp <= 0 || enemy.cloaked) continue
    const delta = enemy.p.clone().sub(s.player.p)
    const distance = delta.length()
    if (distance > range || distance < 0.001) continue
    const alignment = direction.dot(delta.divideScalar(distance))
    if (alignment < angle || !world.clear(s.player.p, enemy.p, s.doors)) continue
    visible.push({ enemy, priority: alignment - distance / (range * 6) })
  }
  return visible.sort((a, b) => b.priority - a.priority)
}

export function firePlayer(s: State, world: World, input: Input, dt: number): boolean {
  const player = s.player
  player.cool = Math.max(0, player.cool - dt)
  player.altCool = Math.max(0, player.altCool - dt)
  const direction = new Vector3(0, 0, -1).applyQuaternion(player.q)
  const rockets = player.secondary === 1 || player.secondary === 2
  const availableTargets = rockets ? targets(s, world, direction, 0.81, 68) : []
  const best = availableTargets[0]
  const previous = availableTargets.find((candidate) => player.lock === candidate.enemy.id)
  const locked = (previous && best && previous.priority >= best.priority - 0.035 ? previous : best)?.enemy
  const nextLock = locked?.id ?? noTarget
  if (nextLock !== player.lock && locked)
    s.events.push({ type: 'lock', p: locked.p.clone(), id: player.secondary + 5 })
  player.lock = nextLock

  const fired = (type: number, power: number, heading: V, target = noTarget) => {
    launch(s, world, player.p, heading, type, power, false, target, type === 9 ? 1.8 : 0)
  }
  const report = (type: number) => {
    s.events.push({ type: 'fire', p: player.p.clone().addScaledVector(direction, 1.14), id: type })
  }
  const bonus = player.damage > 0 ? 1.72 : 1
  const primaryPower = bonus * (1 + Math.min(player.upgrade, 5) * 0.17)
  let noise = false
  const primary = weapons[player.primary]
  if (player.primary === 4) {
    if (input.fire) {
      if (player.cool === 0 && player.energy >= (primary.energy ?? 0) * fusion.minimumEnergy) {
        if (player.charge === 0) s.events.push({ type: 'charge', p: player.p.clone(), id: 4 })
        player.charge = Math.min(1, player.charge + dt / fusion.chargeTime)
      }
    } else if (player.charge > 0) {
      const charge = player.charge
      player.charge = 0
      const cost = (primary.energy ?? 0) * (fusion.minimumEnergy + (1 - fusion.minimumEnergy) * charge)
      if (charge >= fusion.minimumCharge && player.energy >= cost && player.cool === 0) {
        const power = primary.power * (fusion.minimumPower + (1 - fusion.minimumPower) * charge)
        firePrimary(cost, power, direction)
      }
    }
  } else {
    player.charge = 0
    if (
      primary &&
      input.fire &&
      player.cool === 0 &&
      player.energy >= (primary.energy ?? 0) &&
      player.ammo >= (primary.ammo ?? 0)
    ) {
      const scatter = primary.spread ?? 0
      const heading = scatter
        ? spread(direction, Math.sin(s.time * 222) * scatter, Math.cos(s.time * 167) * scatter)
        : direction
      firePrimary(primary.energy ?? 0, primary.power, heading)
    }
  }

  function firePrimary(cost: number, power: number, heading: V): void {
    player.energy -= cost
    player.ammo -= primary.ammo ?? 0
    player.cool = primary.cooldown
    fired(player.primary, power * primaryPower, heading)
    report(player.primary)
    noise = true
  }

  const secondary = weapons[player.secondary + 5]
  if (secondary && input.alt && player.altCool === 0 && player.rockets[player.secondary] > 0) {
    const type = player.secondary + 5
    const count = secondary.count ?? 1
    player.rockets[player.secondary]--
    player.altCool = secondary.cooldown
    for (let index = 0; index < count; index++) {
      const angle = (index * Math.PI * 2) / count
      const scatter = secondary.spread ?? 0
      const heading = scatter
        ? spread(direction, Math.cos(angle) * scatter, Math.sin(angle) * scatter)
        : direction
      const target =
        type === 7 && availableTargets.length > 0
          ? availableTargets[index % availableTargets.length].enemy.id
          : nextLock
      fired(type, secondary.power * bonus, heading, target)
    }
    report(type)
    noise = true
  }
  return noise
}
