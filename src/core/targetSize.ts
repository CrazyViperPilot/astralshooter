import type { Enemy, State } from './types'

// Keep the navigation radius independent so existing routes and saves stay valid.
export function targetRadius(s: State, enemy: Enemy): number {
  const { p, radius } = enemy
  const limit = Math.min(8 * radius, 0.32 * p.distanceTo(s.player.p))
  if (limit <= radius) return radius
  for (const { at, size } of s.level.rooms) {
    const clearance = Math.min(
      size[0] / 2 - Math.abs(p.x - at[0]),
      size[1] / 2 - Math.abs(p.y - at[1]),
      size[2] / 2 - Math.abs(p.z - at[2]),
    )
    if (clearance >= 0) return Math.max(radius, Math.min(limit, Math.max(2.5, clearance * 0.9)))
  }
  return Math.max(radius, Math.min(limit, 2.5))
}
