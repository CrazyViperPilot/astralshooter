import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CylinderGeometry,
  Group,
  Matrix4,
  Mesh,
  PlaneGeometry,
  Quaternion,
  Shape,
  ShapeGeometry,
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

export class Primitives {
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
    const part = source.clone()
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
