import { Vector3 } from 'three'
import type { Vector3 as V } from 'three'
import { terrainOf } from './terrain'
import type { Terrain } from './terrain'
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
// Spielraum für Schiffe, die an der Wand anliegen.
const touch = 0.03
const portalHalfWidth = 4
const approachRadius = 1.1
// Wegpunkte liegen hinter dem Wandrelief im Raum.
const approachDepth = 4

const pointIn = (p: V, b: Bounds, r = -epsilon) =>
  p.x >= b.min.x + r &&
  p.x <= b.max.x - r &&
  p.y >= b.min.y + r &&
  p.y <= b.max.y - r &&
  p.z >= b.min.z + r &&
  p.z <= b.max.z - r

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
  private readonly terrain: Terrain
  readonly portals: Portal[]
  private readonly connections: Portal[][]

  constructor(readonly level: Level) {
    this.terrain = terrainOf(level)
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
      fromSide[axis] = edgeA - sign * Math.min(approachDepth, Math.abs(edgeA - a[axis]))
      toSide[axis] = edgeB + sign * Math.min(approachDepth, Math.abs(edgeB - b[axis]))
      const portal: Portal = { link, index, from, to, axis, center, fromSide, toSide, face }
      if ((edgeB - edgeA) * sign > epsilon) {
        const tunnel = { min: min.clone(), max: max.clone() }
        tunnel.min[axis] = Math.min(edgeA, edgeB)
        tunnel.max[axis] = Math.max(edgeA, edgeB)
        const slack = this.terrain.tunnels.find((entry) => entry.link === index)?.slack ?? 0
        for (const other of axes) {
          if (other === axis) continue
          tunnel.min[other] -= slack
          tunnel.max[other] += slack
        }
        this.boxes.push(tunnel)
        portal.tunnel = tunnel
      }
      this.portals.push(portal)
      this.connections[from].push(portal)
      this.connections[to].push(portal)
    }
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

  private wallHit(start: V, delta: V, radius: number, limit: number): Contact | undefined {
    const length = delta.length()
    if (length < epsilon) return
    const p = start.clone()
    const normal = new Vector3()
    let before = 0
    let travelled = 0
    const end = length * limit
    while (true) {
      const free = this.terrain.at(p) - radius
      if (free <= skin) {
        this.terrain.normal(p, normal)
        if (delta.dot(normal) < -epsilon || normal.lengthSq() === 0) {
          // Den ersten Kontakt zwischen zwei Abtastpunkten eingrenzen.
          let low = before
          let high = travelled
          for (let i = 0; i < 8 && high - low > skin; i++) {
            const middle = (low + high) / 2
            p.copy(start).addScaledVector(delta, middle / length)
            if (this.terrain.at(p) - radius <= skin) high = middle
            else low = middle
          }
          p.copy(start).addScaledVector(delta, high / length)
          this.terrain.normal(p, normal)
          return { time: low / length, normal }
        }
      }
      if (travelled >= end) return
      before = travelled
      travelled = Math.min(end, travelled + Math.max(0.05, free * 0.6))
      p.copy(start).addScaledVector(delta, travelled / length)
    }
  }

  private sweep(start: V, delta: V, radius: number, doors: Door[]): Contact | undefined {
    let hit = this.wallHit(start, delta, radius, 1)
    for (const portal of this.portals) {
      const face = this.doorFace(portal, doors)
      if (!face) continue
      const next = sweepFace(start, delta, radius, face, hit?.time ?? 1)
      if (next && (!hit || next.time < hit.time)) hit = next
    }
    return hit
  }

  /** Schiebt eine Kugel aus dem Fels in den Freiraum. */
  settle(p: V, radius: number, v?: V): void {
    const normal = new Vector3()
    for (let i = 0; i < 60; i++) {
      const missing = radius - this.terrain.at(p)
      if (missing <= skin) return
      this.terrain.normal(p, normal)
      // Aus Mulden im tiefen Fels führt der Weg zur Raummitte.
      if (normal.lengthSq() === 0 || (i >= 12 && missing > radius)) {
        const region = this.region(p)
        if (region < 0) return
        normal.set(...this.level.rooms[region].at).sub(p)
        if (normal.lengthSq() < epsilon) return
        normal.normalize()
      }
      p.addScaledVector(normal, Math.max(0.01, Math.min(0.5, missing)))
      v?.addScaledVector(normal, -Math.min(0, v.dot(normal)))
    }
  }

  move(p: V, v: V, radius: number, dt: number, doors: Door[]): void {
    if (dt <= 0 || !this.boxes.some((bounds) => pointIn(p, bounds))) return
    this.settle(p, radius, v)
    let remaining = dt
    for (let attempt = 0; attempt < 8 && remaining > epsilon && v.lengthSq() > epsilon; attempt++) {
      const delta = v.clone().multiplyScalar(remaining)
      const hit = this.sweep(p, delta, radius, doors)
      if (!hit) {
        p.add(delta)
        break
      }
      p.addScaledVector(delta, Math.max(0, hit.time - skin / delta.length()))
      remaining *= 1 - hit.time
      v.addScaledVector(hit.normal, -Math.min(0, v.dot(hit.normal)))
    }
    this.settle(p, radius, v)
  }

  clear(a: V, b: V, doors: Door[], radius = 0): boolean {
    const needed = Math.max(epsilon, radius - touch)
    if (this.terrain.at(a) < needed || this.terrain.at(b) < needed) return false
    if (radius > epsilon) {
      const nearest = new Vector3()
      for (const portal of this.portals) {
        const face = this.doorFace(portal, doors)
        if (!face) continue
        for (const p of [a, b])
          if (nearest.copy(p).clamp(face.min, face.max).distanceToSquared(p) < radius * radius - epsilon)
            return false
      }
    }
    const delta = b.clone().sub(a)
    const length = delta.length()
    for (const portal of this.portals) {
      const face = this.doorFace(portal, doors)
      if (face && sweepFace(a, delta, radius, face, 1)) return false
    }
    const p = a.clone()
    for (let travelled = 0; travelled < length;) {
      const free = this.terrain.at(p) - needed
      if (free < 0) return false
      travelled += Math.max(0.05, free * 0.6)
      if (travelled < length) p.copy(a).addScaledVector(delta, travelled / length)
    }
    return true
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

  /** Wegpunkt am Ende des Gangs, damit Schiffe den Raum gerade anfliegen. */
  private exit(a: V, region: number): V | undefined {
    if (this.rooms.some((bounds) => pointIn(a, bounds))) return
    const tunnel = this.portals.find((portal) => portal.tunnel && pointIn(a, portal.tunnel))
    return tunnel && (tunnel.from === region ? tunnel.fromSide : tunnel.toSide).clone()
  }

  route(a: V, b: V, doors: Door[]): V {
    if (this.clear(a, b, doors, approachRadius)) return b.clone()
    const start = this.region(a)
    const end = this.region(b)
    if (start < 0 || end < 0) return a.clone()
    if (start === end) {
      return this.exit(a, start) ?? b.clone()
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
    if (!this.clear(a, near, doors, approachRadius)) {
      const exit = this.exit(a, start)
      if (exit) return exit
    }
    return near.clone()
  }
}
