import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CylinderGeometry,
  Group,
  Material,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Vector3,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

type Point = [number, number, number]
export type Section = [z: number, width: number, top: number, bottom: number]

export function metal(color: number, metalness = 0.57, roughness = 0.49) {
  return new MeshStandardMaterial({ color, metalness, roughness, flatShading: true })
}

export function glow(color: number, intensity = 2.8) {
  return new MeshStandardMaterial({ color, emissive: color, emissiveIntensity: intensity, roughness: 0.63 })
}

export function luminous(color: number) {
  return new MeshBasicMaterial({ color, toneMapped: false })
}

export function mesh(parent: Group, geometry: BufferGeometry, material: Material, x = 0, y = 0, z = 0) {
  const part = new Mesh(geometry, material)
  part.position.set(x, y, z)
  parent.add(part)
  return part
}

export function box(
  parent: Group,
  material: Material,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
) {
  return mesh(parent, new BoxGeometry(w, h, d), material, x, y, z)
}

export function tube(
  parent: Group,
  material: Material,
  x: number,
  y: number,
  z: number,
  front: number,
  rear: number,
  length: number,
  sides = 8,
  open = false,
) {
  const part = mesh(parent, new CylinderGeometry(front, rear, length, sides, 1, open), material, x, y, z)
  part.rotation.x = -Math.PI / 2
  return part
}

export function rod(parent: Group, material: Material, a: Point, b: Point, radius: number, sides = 6) {
  const direction = new Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2])
  const part = mesh(
    parent,
    new CylinderGeometry(radius, radius, direction.length(), sides),
    material,
    (a[0] + b[0]) / 2,
    (a[1] + b[1]) / 2,
    (a[2] + b[2]) / 2,
  )
  part.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), direction.normalize())
  return part
}

function geometry(points: Point[]) {
  const result = new BufferGeometry()
  result.setAttribute('position', new BufferAttribute(new Float32Array(points.flat()), 3))
  result.computeVertexNormals()
  return result
}

// Plates are specified in counter-clockwise order as seen from above.
export function plate(parent: Group, material: Material, contour: Point[], thickness = 0.1, edge?: Material) {
  const top: Point[] = []
  const walls: Point[] = []
  const floor = contour.map(([x, y, z]): Point => [x, y - thickness, z])
  for (let i = 1; i < contour.length - 1; i++) {
    top.push(contour[0], contour[i], contour[i + 1])
    walls.push(floor[0], floor[i + 1], floor[i])
  }
  for (let i = 0; i < contour.length; i++) {
    const next = (i + 1) % contour.length
    walls.push(contour[i], floor[i], floor[next], contour[i], floor[next], contour[next])
  }
  mesh(parent, geometry(top), material)
  mesh(parent, geometry(walls), edge ?? material)
}

export function loft(parent: Group, material: Material, sections: Section[], shoulder = 0.72) {
  const rings = sections.map(([z, width, top, bottom]): Point[] => {
    const height = top - bottom
    return [
      [-width * shoulder, top, z],
      [width * shoulder, top, z],
      [width, top - height * 0.32, z],
      [width * 0.94, bottom + height * 0.22, z],
      [width * 0.62, bottom, z],
      [-width * 0.62, bottom, z],
      [-width * 0.94, bottom + height * 0.22, z],
      [-width, top - height * 0.32, z],
    ]
  })
  const triangles: Point[] = []
  for (let i = 0; i < rings.length - 1; i++) {
    const a = rings[i]
    const b = rings[i + 1]
    for (let j = 0; j < a.length; j++) {
      const k = (j + 1) % a.length
      triangles.push(a[j], b[k], a[k], a[j], b[j], b[k])
    }
  }
  const front = rings[0]
  const rear = rings[rings.length - 1]
  for (let i = 1; i < front.length - 1; i++) {
    triangles.push(front[0], front[i], front[i + 1], rear[0], rear[i + 1], rear[i])
  }
  return mesh(parent, geometry(triangles), material)
}

export function footprint(
  parent: Group,
  material: Material,
  side: number,
  points: Point[],
  thickness = 0.1,
  edge?: Material,
) {
  const contour = points.map(([x, y, z]): Point => [x * side, y, z])
  if (side < 0) contour.reverse()
  plate(parent, material, contour, thickness, edge)
}

// Bake stationary subassemblies by material while keeping separate moving groups.
export function bake(parent: Group) {
  const batches = new Map<Material, BufferGeometry[]>()
  const transform = new Matrix4()
  parent.updateMatrixWorld(true)
  const inverse = parent.matrixWorld.clone().invert()
  parent.traverse((part) => {
    if (!(part instanceof Mesh) || Array.isArray(part.material)) return
    const original = part.geometry as BufferGeometry
    const shape = original.index ? original.toNonIndexed() : original.clone()
    transform.multiplyMatrices(inverse, part.matrixWorld)
    shape.applyMatrix4(transform)
    for (const attribute of Object.keys(shape.attributes)) {
      if (attribute !== 'position' && attribute !== 'normal') shape.deleteAttribute(attribute)
    }
    const batch = batches.get(part.material) ?? []
    batch.push(shape)
    batches.set(part.material, batch)
    original.dispose()
  })
  parent.clear()
  for (const [material, shapes] of batches) {
    const combined = mergeGeometries(shapes)
    if (combined) mesh(parent, combined, material)
    for (const shape of shapes) shape.dispose()
  }
  return parent
}
