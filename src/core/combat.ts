import type { Input, State } from './types'
import type { World } from './world'
import { runAI } from '../combat/ai'
import { firePlayer } from '../combat/player'
import { updateShots } from '../combat/projectiles'

export { spawn } from '../combat/ai'
export { damagePlayer } from '../combat/projectiles'

export function combat(s: State, world: World, input: Input, dt: number): void {
  if (s.status !== 'playing') return
  const fired = firePlayer(s, world, input, dt)
  const engineNoise = input.boost && s.player.v.lengthSq() > 14 ** 2
  runAI(s, world, fired || engineNoise, dt)
  updateShots(s, world, dt)
}
