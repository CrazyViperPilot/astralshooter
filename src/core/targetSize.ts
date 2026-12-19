import type { Enemy, State } from './types'

// Keep the navigation radius independent so existing routes and saves stay valid.
export function targetRadius(s: State, enemy: Enemy): number {
  const { p, radius } = enemy
  const limit = Math.min(4 * radius, 0.16 * p.distanceTo(s.player.p))
  const minimum = radius * 0.5
  const shaft = Math.max(minimum, 1.25)
  if (limit <= minimum) return minimum
  for (const { at, size } of s.level.rooms) {
    const clearance = Math.min(
      size[0] / 2 - Math.abs(p.x - at[0]),
      size[1] / 2 - Math.abs(p.y - at[1]),
      size[2] / 2 - Math.abs(p.z - at[2]),
    )
    if (clearance >= 0) return Math.min(limit, Math.max(shaft, clearance * 0.45))
  }
  return Math.min(limit, shaft)
}
