import { Bone, SkinnedMesh, Vector3 } from 'three'
import { expect, it } from 'vitest'
import { kinds } from '../../src/core/types'
import { isBoss } from '../../src/combat/enemies'
import { flex } from '../../src/rendering/models/creature'
import { enemyPrototypes } from '../../src/rendering/models/enemies'

const models = enemyPrototypes()

function skin(kind: (typeof kinds)[number], source = models) {
  const meshes: SkinnedMesh[] = []
  const joints: Bone[] = []
  source.get(kind)!.traverse((part) => {
    if (part instanceof SkinnedMesh) meshes.push(part)
    if (part.userData.joint) joints.push(part as Bone)
  })
  return { meshes, joints }
}

it.each(kinds)('%s ist ein einziges Netz mit gültiger Haut', (kind) => {
  const { meshes, joints } = skin(kind)
  expect(meshes).toHaveLength(1)
  expect(joints.length).toBeGreaterThan(4)
  const { geometry, skeleton } = meshes[0]
  const count = geometry.attributes.position.count
  expect(count).toBeLessThan(12_000)
  for (const name of ['position', 'normal', 'color', 'glow', 'skinIndex', 'skinWeight']) {
    const { array } = geometry.attributes[name]
    expect(geometry.attributes[name].count, name).toBe(count)
    expect(array.every(Number.isFinite), name).toBe(true)
  }
  const { skinIndex, skinWeight } = geometry.attributes
  for (let i = 0; i < count; i++) {
    expect(skinWeight.getX(i) + skinWeight.getY(i)).toBeCloseTo(1)
    expect(Math.max(skinIndex.getX(i), skinIndex.getY(i))).toBeLessThan(skeleton.bones.length)
  }
  expect(Math.max(...geometry.index!.array)).toBeLessThan(count)
})

it.each(kinds)('%s bewegt sich und bleibt dabei in seiner Größe', (kind) => {
  const { meshes, joints } = skin(kind)
  const [mesh] = meshes
  const model = models.get(kind)!
  const { position } = mesh.geometry.attributes
  const pose = (time: number, flare: number) => {
    flex(joints, time, 1, 1, flare)
    model.updateMatrixWorld(true)
    mesh.skeleton.update()
    return Array.from({ length: position.count }, (_, i) =>
      mesh.getVertexPosition(i, new Vector3()).applyMatrix4(mesh.matrixWorld),
    )
  }
  const calm = pose(0, 0)
  let moved = 0
  for (const [time, flare] of [
    [0.7, 0],
    [1.9, 1],
    [3.3, 1],
  ])
    pose(time, flare).forEach((p, i) => {
      moved = Math.max(moved, p.distanceTo(calm[i]))
      // Entspricht der Grenze für die engen Gänge.
      expect(p.length()).toBeLessThan(isBoss(kind) ? 7 : 4)
    })
  expect(moved).toBeGreaterThan(0.1)
})

it('kommt auf niedriger Stufe mit deutlich weniger Punkten aus', () => {
  const small = enemyPrototypes(0.65)
  for (const kind of kinds) {
    const points = (source: typeof models) => skin(kind, source).meshes[0].geometry.attributes.position.count
    expect(points(small)).toBeLessThan(points(models) * (kind === 'warden' ? 0.9 : 0.8))
  }
})
