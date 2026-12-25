import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  CylinderGeometry,
  Group,
  Matrix4,
  Mesh,
  PlaneGeometry,
  Quaternion,
  Shape,
  ShapeGeometry,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from 'three'
import type { Material } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export interface Frame {
  origin: Vector3
  right: Vector3
  up: Vector3
  normal: Vector3
  rotation: Quaternion
}

export function frame(origin: Vector3, right: Vector3, up: Vector3): Frame {
  const normal = new Vector3().crossVectors(right, up)
  const rotation = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(right, up, normal))
  return { origin, right, up, normal, rotation }
}

export function at(f: Frame, x: number, y: number, z = 0) {
  return f.origin.clone().addScaledVector(f.right, x).addScaledVector(f.up, y).addScaledVector(f.normal, z)
}

export function axis(index: number, sign = 1) {
  return new Vector3().setComponent(index, sign)
}

/** Gebogener, leicht unregelmäßiger Zapfen mit der Spitze bei y = 1. */
function spikeGeometry() {
  const geometry = new CylinderGeometry(0.04, 1, 1, 9, 6, false)
  const p = geometry.getAttribute('position')
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) + 0.5
    const angle = Math.atan2(p.getZ(i), p.getX(i))
    const lump =
      (1 + 0.14 * Math.sin(angle * 3 + y * 7) + 0.1 * Math.sin(y * 17)) * (1 - 0.42 * Math.sin(y * 3))
    p.setXYZ(i, p.getX(i) * lump + y * y * 0.35, y, p.getZ(i) * lump)
  }
  geometry.computeVertexNormals()
  return geometry
}

/** Sechskantiger Kristall mit schräger Spitze. */
function crystalGeometry() {
  const geometry = new CylinderGeometry(0.01, 1, 1, 6, 3, false).toNonIndexed()
  const p = geometry.getAttribute('position')
  for (let i = 0; i < p.count; i++) {
    const level = Math.round((p.getY(i) + 0.5) * 3)
    const angle = Math.atan2(p.getZ(i), p.getX(i))
    const radius = [0.72, 1, 0.86, 0][level]
    p.setXYZ(
      i,
      Math.cos(angle) * radius + (level === 3 ? 0.3 : 0),
      [0, 0.12, 0.72, 1][level],
      Math.sin(angle) * radius,
    )
  }
  geometry.computeVertexNormals()
  return geometry
}

/** Prall gefüllte Kapsel, die auf y = 0 sitzt. */
function podGeometry() {
  const geometry = new SphereGeometry(1, 10, 6)
  const p = geometry.getAttribute('position')
  for (let i = 0; i < p.count; i++) {
    const y = (p.getY(i) + 1) / 2
    const taper = 1 - 0.38 * y
    p.setXYZ(i, p.getX(i) * taper, y, p.getZ(i) * taper)
  }
  geometry.computeVertexNormals()
  return geometry
}

export type Growth = 'spike' | 'crystal' | 'pod'

export class Primitives {
  readonly spike = spikeGeometry()
  readonly crystal = crystalGeometry()
  readonly pod = podGeometry()
  readonly box = new BoxGeometry()
  readonly plane = new PlaneGeometry()
  readonly pipe = new CylinderGeometry(1, 1, 1, 10, 1, false)
  readonly round = new CylinderGeometry(1, 1, 1, 20, 1, false)
  readonly hex = new CylinderGeometry(1, 1, 1, 6, 1, false)
  readonly cone = new CylinderGeometry(0.66, 1, 1, 10, 1, false)
  readonly ring = new TorusGeometry(1, 0.055, 5, 28)
  readonly plate: ShapeGeometry

  constructor() {
    const shape = new Shape()
    shape.moveTo(-0.5, -0.38)
    shape.lineTo(-0.42, -0.5)
    shape.lineTo(0.42, -0.5)
    shape.lineTo(0.5, -0.38)
    shape.lineTo(0.5, 0.38)
    shape.lineTo(0.42, 0.5)
    shape.lineTo(-0.42, 0.5)
    shape.lineTo(-0.5, 0.38)
    shape.closePath()
    this.plate = new ShapeGeometry(shape)
    const uv = this.plate.getAttribute('uv')
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) + 0.5, uv.getY(i) + 0.5)
  }

  dispose() {
    Object.values(this).forEach((geometry: BufferGeometry) => geometry.dispose())
  }
}

const yAxis = new Vector3(0, 1, 0)

export class Builder {
  private readonly batches = new Map<Material, BufferGeometry[]>()
  private readonly angle = new Quaternion()
  private readonly localRotation = new Quaternion()
  private readonly matrix = new Matrix4()
  private readonly scale = new Vector3()

  constructor(private readonly primitives: Primitives) {}

  private add(
    source: BufferGeometry,
    m: Material,
    p: Vector3,
    x: number,
    y: number,
    z: number,
    rotation: Quaternion,
    tint: number,
    repeatX: number,
    repeatY: number,
  ) {
    // Alle Teile eines Materials werden verschmolzen und brauchen denselben Aufbau.
    const part = source.index ? source.toNonIndexed() : source.clone()
    this.matrix.compose(p, rotation, this.scale.set(x, y, z))
    part.applyMatrix4(this.matrix)
    const uv = part.getAttribute('uv')
    if (repeatX !== 1 || repeatY !== 1) {
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * repeatX, uv.getY(i) * repeatY)
    }
    const colors = new Float32Array(part.getAttribute('position').count * 3)
    colors.fill(tint)
    part.setAttribute('color', new BufferAttribute(colors, 3))
    const batch = this.batches.get(m)
    if (batch) batch.push(part)
    else this.batches.set(m, [part])
  }

  box(
    m: Material,
    f: Frame,
    u: number,
    v: number,
    depth: number,
    w: number,
    h: number,
    thick: number,
    tint = 1,
    rotation = 0,
    repeatX = 1,
    repeatY = 1,
  ) {
    this.localRotation.setFromAxisAngle(axis(2), rotation)
    this.angle.copy(f.rotation).multiply(this.localRotation)
    this.add(this.primitives.box, m, at(f, u, v, depth), w, h, thick, this.angle, tint, repeatX, repeatY)
  }

  plane(
    m: Material,
    f: Frame,
    u: number,
    v: number,
    depth: number,
    w: number,
    h: number,
    tint = 1,
    repeatX = 1,
    repeatY = 1,
  ) {
    this.add(this.primitives.plane, m, at(f, u, v, depth), w, h, 1, f.rotation, tint, repeatX, repeatY)
  }

  plate(m: Material, f: Frame, u: number, v: number, depth: number, w: number, h: number, tint = 1) {
    this.add(this.primitives.plate, m, at(f, u, v, depth), w, h, 1, f.rotation, tint, 1, 1)
  }

  roll(
    m: Material,
    f: Frame,
    u: number,
    v: number,
    depth: number,
    radius: number,
    width: number,
    mode: 'round' | 'cone' | 'hex' = 'round',
    tint = 1,
  ) {
    this.angle.setFromUnitVectors(yAxis, f.normal)
    this.add(this.primitives[mode], m, at(f, u, v, depth), radius, width, radius, this.angle, tint, 1, 1)
  }

  tube(m: Material, a: Vector3, b: Vector3, radius: number, tint = 1) {
    const direction = b.clone().sub(a)
    const length = direction.length()
    this.angle.setFromUnitVectors(yAxis, direction.divideScalar(length))
    this.add(this.primitives.pipe, m, a.clone().lerp(b, 0.5), radius, length, radius, this.angle, tint, 1, 1)
  }

  ring(m: Material, f: Frame, u: number, v: number, depth: number, radius: number, tint = 1) {
    this.add(this.primitives.ring, m, at(f, u, v, depth), radius, radius, radius, f.rotation, tint, 1, 1)
  }

  /** Gewachsenes Teil, das von p aus in Richtung direction ragt. */
  grow(
    m: Material,
    kind: Growth,
    p: Vector3,
    direction: Vector3,
    radius: number,
    length: number,
    tint = 1,
    turn = 0,
  ) {
    this.angle.setFromUnitVectors(yAxis, direction)
    this.localRotation.setFromAxisAngle(yAxis, turn)
    this.angle.multiply(this.localRotation)
    this.add(this.primitives[kind], m, p, radius, length, radius, this.angle, tint, 1, 1)
  }

  /** Durchgehender Schlauch mit wechselndem Radius entlang einer Punktfolge. */
  hose(m: Material, points: Vector3[], radius: (t: number) => number, sides = 7, tint = 1) {
    if (points.length < 2) return
    const curve = new CatmullRomCurve3(points)
    const steps = (points.length - 1) * 2
    const frames = curve.computeFrenetFrames(steps, false)
    const positions: number[] = []
    const normals: number[] = []
    const uv: number[] = []
    const ring = (i: number, j: number) => {
      const t = i / steps
      const angle = (j / sides) * Math.PI * 2
      const n = frames.normals[i]
        .clone()
        .multiplyScalar(Math.cos(angle))
        .addScaledVector(frames.binormals[i], Math.sin(angle))
      const p = curve.getPoint(t).addScaledVector(n, radius(t))
      positions.push(p.x, p.y, p.z)
      normals.push(n.x, n.y, n.z)
      uv.push(j / sides, t * steps * 0.3)
    }
    for (let i = 0; i < steps; i++)
      for (let j = 0; j < sides; j++) {
        ring(i, j)
        ring(i, j + 1)
        ring(i + 1, j)
        ring(i + 1, j)
        ring(i, j + 1)
        ring(i + 1, j + 1)
      }
    const part = new BufferGeometry()
    part.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
    part.setAttribute('normal', new BufferAttribute(new Float32Array(normals), 3))
    part.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2))
    part.setAttribute('color', new BufferAttribute(new Float32Array(positions.length).fill(tint), 3))
    const batch = this.batches.get(m)
    if (batch) batch.push(part)
    else this.batches.set(m, [part])
  }

  finish(parent: Group) {
    this.batches.forEach((batch, material) => {
      const geometry = mergeGeometries(batch)
      batch.forEach((part) => part.dispose())
      if (!geometry) return
      geometry.computeBoundingSphere()
      const mesh = new Mesh(geometry, material)
      mesh.castShadow = false
      mesh.receiveShadow = false
      parent.add(mesh)
    })
    this.batches.clear()
  }
}
