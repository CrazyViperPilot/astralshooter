import { Vector3 } from 'three'
import type { Vector3 as V } from 'three'
import type { Door, Level, Link, Room } from './types'

type Axis = 'x' | 'y' | 'z'
type Bounds = { min: V; max: V }
type Face = Bounds & { axis: Axis; inward: number }
type Contact = { time: number; normal: V }
type Portal = {
  link: Link
  index: number
  from: number
  to: number
  axis: Axis
  center: V
  fromSide: V
  toSide: V
  tunnel?: Bounds
  face: Face
}

const axes: Axis[] = ['x', 'y', 'z']
const epsilon = 1e-7
const skin = 1e-5
const portalHalfWidth = 4
const approachRadius = 1.1

const pointIn = (p: V, b: Bounds, r = -epsilon) =>
  p.x >= b.min.x + r &&
  p.x <= b.max.x - r &&
  p.y >= b.min.y + r &&
  p.y <= b.max.y - r &&
  p.z >= b.min.z + r &&
  p.z <= b.max.z - r

function overlapsFace(face: Face, b: Bounds): boolean {
  const { axis, inward } = face
  const plane = face.min[axis]
  return inward < 0
    ? b.min[axis] <= plane + epsilon && b.max[axis] > plane + epsilon
    : b.max[axis] >= plane - epsilon && b.min[axis] < plane - epsilon
}

// A wall is the external boundary of the room/tunnel union. At a join, remove
// only the rectangle covered by the adjacent volume, leaving the portal rim.
function exposedFaces(boxes: Bounds[]): Face[] {
  const faces: Face[] = []
  for (const box of boxes) {
    for (const axis of axes) {
      const [u, v] = axes.filter((other) => other !== axis)
      for (const inward of [1, -1]) {
        const min = box.min.clone()
        const max = box.max.clone()
        min[axis] = max[axis] = inward > 0 ? box.min[axis] : box.max[axis]
        let pieces: Face[] = [{ min, max, axis, inward }]
        for (const other of boxes) {
          if (other === box || !overlapsFace({ min, max, axis, inward }, other)) continue
          const uncovered: Face[] = []
          for (const piece of pieces) {
            const u0 = Math.max(piece.min[u], other.min[u])
            const u1 = Math.min(piece.max[u], other.max[u])
            const v0 = Math.max(piece.min[v], other.min[v])
            const v1 = Math.min(piece.max[v], other.max[v])
            if (u1 - u0 <= epsilon || v1 - v0 <= epsilon) {
              uncovered.push(piece)
              continue
            }
            const add = (a: number, b: number, c: number, d: number) => {
              if (b - a <= epsilon || d - c <= epsilon) return
              const min = piece.min.clone()
              const max = piece.max.clone()
              min[u] = a
              max[u] = b
              min[v] = c
              max[v] = d
              uncovered.push({ min, max, axis, inward })
            }
            add(piece.min[u], u0, piece.min[v], piece.max[v])
            add(u1, piece.max[u], piece.min[v], piece.max[v])
            add(u0, u1, piece.min[v], v0)
            add(u0, u1, v1, piece.max[v])
          }
          pieces = uncovered
        }
        faces.push(...pieces)
      }
    }
  }
  return faces
}

function sweepFace(start: V, delta: V, radius: number, face: Face, nearest: number): Contact | undefined {
  const { axis, min, max } = face
  let first = 0
  let last = nearest
  for (const key of axes) {
    const speed = delta[key]
    if (Math.abs(speed) < epsilon) {
      if (start[key] < min[key] - radius - epsilon || start[key] > max[key] + radius + epsilon) return
      continue
    }
    const enter = (min[key] - radius - start[key]) / speed
    const leave = (max[key] + radius - start[key]) / speed
    first = Math.max(first, Math.min(enter, leave))
    last = Math.min(last, Math.max(enter, leave))
    if (first > last + epsilon) return
  }

  const contact = (time: number): Contact | undefined => {
    const center = start.clone().addScaledVector(delta, time)
    const normal = center.clone().sub(center.clone().clamp(min, max))
    if (normal.lengthSq() > epsilon * epsilon) {
      normal.normalize()
      if (face.inward && normal[axis] * face.inward < -epsilon) return
    } else {
      normal.set(0, 0, 0)
      normal[axis] = face.inward || -Math.sign(delta[axis])
    }
    if (delta.dot(normal) >= -epsilon) return
    return { time: Math.max(0, time), normal }
  }
  if (radius <= epsilon) return contact(first)

  // Distance to the closest point of this rectangle is quadratic on each
  // interval where the clamped coordinates stay on the same features.
  const intervals = [first, last]
  for (const key of axes) {
    if (key === axis || Math.abs(delta[key]) < epsilon) continue
    for (const edge of [min[key], max[key]]) {
      const time = (edge - start[key]) / delta[key]
      if (time > first && time < last) intervals.push(time)
    }
  }
  intervals.sort((a, b) => a - b)
  for (let i = 1; i < intervals.length; i++) {
    const lo = intervals[i - 1]
    const hi = intervals[i]
    const middle = (lo + hi) / 2
    let squaredSpeed = 0
    let speedOffset = 0
    let squaredOffset = -radius * radius
    for (const key of axes) {
      const middlePosition = start[key] + middle * delta[key]
      if (key !== axis && middlePosition >= min[key] && middlePosition <= max[key]) continue
      const edge = middlePosition > max[key] ? max[key] : min[key]
      const offset = start[key] + lo * delta[key] - edge
      squaredSpeed += delta[key] * delta[key]
      speedOffset += offset * delta[key]
      squaredOffset += offset * offset
    }
    if (squaredOffset <= epsilon) {
      const hit = contact(lo)
      if (hit) return hit
      continue
    }
    if (squaredSpeed <= epsilon || speedOffset >= 0) continue
    const discriminant = speedOffset * speedOffset - squaredSpeed * squaredOffset
    if (discriminant < 0) continue
    const time = lo + squaredOffset / (-speedOffset + Math.sqrt(discriminant))
    if (time <= hi + epsilon) {
      const hit = contact(time)
      if (hit) return hit
    }
  }
}

export class World {
  private readonly rooms: Bounds[]
  private readonly boxes: Bounds[]
  private readonly walls: Face[]
  readonly portals: Portal[]
  private readonly connections: Portal[][]

  constructor(readonly level: Level) {
    this.rooms = level.rooms.map((room) => {
      const center = new Vector3(...room.at)
      const half = new Vector3(...room.size).multiplyScalar(0.5)
      return { min: center.clone().sub(half), max: center.clone().add(half) }
    })
    this.boxes = [...this.rooms]
    this.portals = []
    this.connections = level.rooms.map(() => [])
    const indices = new Map(level.rooms.map((room, i) => [room.id, i]))
    for (const [index, link] of level.links.entries()) {
      const from = indices.get(link.a)
      const to = indices.get(link.b)
      if (from === undefined || to === undefined || from === to) continue
      const a = new Vector3(...level.rooms[from].at)
      const b = new Vector3(...level.rooms[to].at)
      const axis = axes.reduce((largest, key) =>
        Math.abs(b[key] - a[key]) > Math.abs(b[largest] - a[largest]) ? key : largest,
      )
      const sign = Math.sign(b[axis] - a[axis]) || 1
      const roomA = this.rooms[from]
      const roomB = this.rooms[to]
      const edgeA = sign > 0 ? roomA.max[axis] : roomA.min[axis]
      const edgeB = sign > 0 ? roomB.min[axis] : roomB.max[axis]
      const center = a.clone().lerp(b, 0.5)
      center[axis] = (edgeA + edgeB) / 2
      const min = center.clone().addScalar(-portalHalfWidth)
      const max = center.clone().addScalar(portalHalfWidth)
      min[axis] = max[axis] = center[axis]
      const face: Face = { min, max, axis, inward: 0 }
      const fromSide = center.clone()
      const toSide = center.clone()
      fromSide[axis] = edgeA - sign * Math.min(2, Math.abs(edgeA - a[axis]))
      toSide[axis] = edgeB + sign * Math.min(2, Math.abs(edgeB - b[axis]))
      const portal: Portal = { link, index, from, to, axis, center, fromSide, toSide, face }
      if ((edgeB - edgeA) * sign > epsilon) {
        const tunnel = { min: min.clone(), max: max.clone() }
        tunnel.min[axis] = Math.min(edgeA, edgeB)
        tunnel.max[axis] = Math.max(edgeA, edgeB)
        this.boxes.push(tunnel)
        portal.tunnel = tunnel
      }
      this.portals.push(portal)
      this.connections[from].push(portal)
      this.connections[to].push(portal)
    }
    this.walls = exposedFaces(this.boxes)
  }

  room(p: V): Room | undefined {
    return this.level.rooms[this.rooms.findIndex((bounds) => pointIn(p, bounds))]
  }

  private region(p: V): number {
    const room = this.rooms.findIndex((bounds) => pointIn(p, bounds))
    if (room >= 0) return room
    const portal = this.portals.find((portal) => portal.tunnel && pointIn(p, portal.tunnel))
    if (!portal) return -1
    return p.distanceToSquared(portal.fromSide) <= p.distanceToSquared(portal.toSide)
      ? portal.from
      : portal.to
  }

  private doorFace(portal: Portal, doors: Door[]): Face | undefined {
    if (!portal.link.door) return
    const open = doors[portal.index]?.open ?? 0
    if (open >= 1 - epsilon) return
    // Doors retract along the portal's local vertical, exposing the opening
    // from one edge and allowing shots through before the panel has cleared.
    const travel: Axis = portal.axis === 'y' ? 'z' : 'y'
    const face = portal.face
    const min = face.min.clone()
    min[travel] += Math.max(0, open) * 2 * portalHalfWidth
    return { ...face, min }
  }

  private sweep(start: V, delta: V, radius: number, doors: Door[]): Contact | undefined {
    let hit: Contact | undefined
    const padding = radius + epsilon
    const x0 = start.x + Math.min(0, delta.x) - padding,
      x1 = start.x + Math.max(0, delta.x) + padding
    const y0 = start.y + Math.min(0, delta.y) - padding,
      y1 = start.y + Math.max(0, delta.y) + padding
    const z0 = start.z + Math.min(0, delta.z) - padding,
      z1 = start.z + Math.max(0, delta.z) + padding
    for (const face of this.walls) {
      if (
        face.min.z > z1 ||
        face.max.z < z0 ||
        face.min.x > x1 ||
        face.max.x < x0 ||
        face.min.y > y1 ||
        face.max.y < y0
      )
        continue
      const next = sweepFace(start, delta, radius, face, hit?.time ?? 1)
      if (next && (!hit || next.time < hit.time)) hit = next
    }
    for (const portal of this.portals) {
      const face = this.doorFace(portal, doors)
      if (!face) continue
      const next = sweepFace(start, delta, radius, face, hit?.time ?? 1)
      if (next && (!hit || next.time < hit.time)) hit = next
    }
    return hit
  }

  move(p: V, v: V, radius: number, dt: number, doors: Door[]): void {
    if (dt <= 0 || !this.boxes.some((bounds) => pointIn(p, bounds))) return
    let remaining = dt
    for (let attempt = 0; attempt < 8 && remaining > epsilon && v.lengthSq() > epsilon; attempt++) {
      const delta = v.clone().multiplyScalar(remaining)
      // Each room is convex. A swept ball wholly inside one cannot touch a portal.
      const end = p.clone().add(delta)
      if (this.rooms.some((box) => pointIn(p, box, radius + skin) && pointIn(end, box, radius + skin))) {
        p.copy(end)
        return
      }
      const hit = this.sweep(p, delta, radius, doors)
      if (!hit) {
        p.add(delta)
        return
      }
      p.addScaledVector(delta, Math.max(0, hit.time - skin / delta.length()))
      remaining *= 1 - hit.time
      v.addScaledVector(hit.normal, -Math.min(0, v.dot(hit.normal)))
    }
  }

  clear(a: V, b: V, doors: Door[], radius = 0): boolean {
    if (this.rooms.some((box) => pointIn(a, box, radius + skin) && pointIn(b, box, radius + skin)))
      return true
    if (!this.boxes.some((bounds) => pointIn(a, bounds)) || !this.boxes.some((bounds) => pointIn(b, bounds)))
      return false
    if (radius > epsilon) {
      const nearest = new Vector3()
      const overlaps = (p: V, face: Face) =>
        nearest.copy(p).clamp(face.min, face.max).distanceToSquared(p) < radius * radius - epsilon
      if (this.walls.some((face) => overlaps(a, face) || overlaps(b, face))) return false
      for (const portal of this.portals) {
        const face = this.doorFace(portal, doors)
        if (face && (overlaps(a, face) || overlaps(b, face))) return false
      }
    }
    return !this.sweep(a, b.clone().sub(a), radius, doors)
  }

  private permits(portal: Portal, doors: Door[]): boolean {
    const door = doors[portal.index]
    return (
      !portal.link.door || portal.link.door === 'auto' || !!door?.unlocked || (door?.open ?? 0) >= 1 - epsilon
    )
  }

  reachable(a: V, doors: Door[]): (b: V) => boolean {
    const visited = new Set<number>()
    const room = this.region(a)
    if (room >= 0) {
      const frontier = [room]
      visited.add(room)
      for (let i = 0; i < frontier.length; i++) {
        for (const portal of this.connections[frontier[i]]) {
          const next = portal.from === frontier[i] ? portal.to : portal.from
          if (visited.has(next) || !this.permits(portal, doors)) continue
          visited.add(next)
          frontier.push(next)
        }
      }
    }
    return (b) => visited.has(this.region(b))
  }

  route(a: V, b: V, doors: Door[]): V {
    if (this.clear(a, b, doors, approachRadius)) return b.clone()
    const start = this.region(a)
    const end = this.region(b)
    if (start < 0 || end < 0) return a.clone()
    if (start === end) {
      // Enter the room squarely when the target is off-axis from this tunnel.
      const tunnel = this.portals.find((portal) => portal.tunnel && pointIn(a, portal.tunnel))
      if (tunnel) return (tunnel.from === start ? tunnel.fromSide : tunnel.toSide).clone()
      return b.clone()
    }

    const distances = this.rooms.map(() => Infinity)
    const firstPortal: (Portal | undefined)[] = []
    const remaining = new Set(this.rooms.map((_, i) => i))
    distances[start] = 0
    while (remaining.size) {
      let current = -1
      let best = Infinity
      for (const room of remaining) {
        if (distances[room] >= best) continue
        best = distances[room]
        current = room
      }
      if (current < 0 || current === end) break
      remaining.delete(current)
      for (const portal of this.connections[current]) {
        const next = portal.from === current ? portal.to : portal.from
        if (!remaining.has(next) || !this.permits(portal, doors)) continue
        const distance =
          best +
          portal.fromSide.distanceTo(portal.toSide) +
          (current === start ? a.distanceTo(portal.center) : 1)
        if (distance >= distances[next]) continue
        distances[next] = distance
        firstPortal[next] = firstPortal[current] ?? portal
      }
    }
    const portal = firstPortal[end]
    if (!portal) return a.clone()
    const near = portal.from === start ? portal.fromSide : portal.toSide
    const far = portal.from === start ? portal.toSide : portal.fromSide
    for (const waypoint of [far, portal.center]) {
      if (a.distanceToSquared(waypoint) > 0.25 && this.clear(a, waypoint, doors, approachRadius))
        return waypoint.clone()
    }
    // Keep an aligned pilot moving toward the door even when its panel blocks
    // sight, instead of steering back toward the approach point behind them.
    const axis = portal.axis
    const aligned = axes.every(
      (key) => key === axis || Math.abs(a[key] - portal.center[key]) <= portalHalfWidth - approachRadius,
    )
    const advanced = (a[axis] - near[axis]) * Math.sign(far[axis] - near[axis]) >= -0.5
    if (aligned && advanced) return portal.center.clone()
    return near.clone()
  }
}
