import { pulse } from './pulse'
import type { Quaternion as Rotation } from 'three'
import {
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  OctahedronGeometry,
  Quaternion,
  TorusGeometry,
  Vector3,
  type Scene,
} from 'three'
import type { Shot } from '../../core/types'
import { bake, box, glow, loft, mesh, metal, tube } from './kit'

export const shotColors = [
  0x18ff9e, 0x55ffb7, 0xfac06a, 0x8c88ff, 0xff8046, 0xffa45d, 0x71ddff, 0xcd84ff, 0xff5937, 0xefaf40,
]
export const hostileColors = [
  0xff2036, 0x67ff9b, 0xffc96e, 0xab86ff, 0xff69a5, 0xffa272, 0xff6756, 0xe275ff, 0xff502b, 0xff9542,
]

const maximum = 160
const forward = new Vector3(0, 0, -1)

export class Weapons {
  readonly root = new Group()
  private readonly models: InstancedMesh[][] = []
  private readonly used = new Uint16Array(20)
  private readonly matrix = new Matrix4()
  private readonly direction = new Vector3()
  private readonly size = new Vector3()
  private readonly rotation = new Quaternion()
  private readonly mineRotation = new Quaternion()
  private readonly vertical = new Vector3(0, 1, 0)

  constructor(scene: Scene) {
    scene.add(this.root)
    const metalBody = metal(0x5c6e7c, 0.58, 0.36)
    const dark = metal(0x293b4a)
    const white = glow(0xebf9ff, 3.25)
    for (const colors of [shotColors, hostileColors]) {
      for (let type = 0; type < colors.length; type++) {
        const batch = new Group()
        const color = colors[type]
        const primary = glow(color, 3.6)
        const halo = glow(color, 1.65)
        switch (type) {
          case 0:
            box(batch, pulse(colors === hostileColors), 0, 0, 1.26, 1.14, 1.14, 3.68)
            break
          case 1:
            mesh(batch, new IcosahedronGeometry(0.205, 1), primary).scale.set(0.91, 0.91, 1.32)
            mesh(batch, new OctahedronGeometry(0.154, 0), white, 0, 0, -0.153).scale.z = 0.8
            loft(batch, halo, [
              [0.13, 0.14, 0.12, -0.12],
              [0.36, 0.096, 0.098, -0.098],
              [0.66, 0.018, 0.024, -0.024],
            ])
            break
          case 2:
            tube(batch, white, 0, 0, -0.32, 0.027, 0.039, 0.2, 6)
            tube(batch, metalBody, 0, 0, -0.159, 0.038, 0.033, 0.15, 6)
            loft(batch, primary, [
              [-0.22, 0.026, 0.032, -0.032],
              [0.19, 0.021, 0.022, -0.021],
              [0.63, 0.011, 0.012, -0.012],
            ])
            break
          case 3:
            mesh(batch, new OctahedronGeometry(0.115, 0), white).scale.z = 2.4
            for (const x of [-0.096, 0.096]) {
              const bolt = mesh(batch, new OctahedronGeometry(0.101, 0), primary, x, 0, 0.048)
              bolt.scale.z = 2.95
              bolt.rotation.y = x
            }
            mesh(batch, new TorusGeometry(0.106, 0.021, 4, 8), primary, 0, 0, 0.127)
            break
          case 4:
            mesh(batch, new IcosahedronGeometry(0.31, 1), primary).scale.set(1, 1, 1.6)
            mesh(batch, new OctahedronGeometry(0.235, 0), white, 0, 0, -0.334).scale.z = 1.31
            for (const z of [-0.12, 0.15, 0.43])
              mesh(batch, new TorusGeometry(0.308 - z * 0.49, 0.031, 5, 12), halo, 0, 0, z)
            break
          case 9:
            tube(batch, dark, 0, 0, 0, 0.257, 0.257, 0.155, 8).rotation.x = 0
            tube(batch, metalBody, 0, 0.048, 0, 0.189, 0.251, 0.075, 8).rotation.x = 0
            tube(batch, primary, 0, 0.094, 0, 0.097, 0.098, 0.047, 8).rotation.x = 0
            mesh(batch, new TorusGeometry(0.219, 0.029, 5, 12), halo, 0, 0.034, 0).rotation.x = Math.PI / 2
            for (let i = 0; i < 4; i++) {
              const yaw = (i * Math.PI) / 2
              box(
                batch,
                metalBody,
                Math.sin(yaw) * 0.25,
                0.019,
                Math.cos(yaw) * 0.25,
                0.14,
                0.092,
                0.1,
              ).rotation.y = yaw
            }
            break
          default: {
            const heavy = type === 8
            const swarm = type === 7
            const width = heavy ? 0.16 : swarm ? 0.067 : 0.102
            const length = heavy ? 0.88 : swarm ? 0.46 : 0.66
            tube(batch, metalBody, 0, 0, 0, width, width * 0.89, length, 8)
            tube(batch, primary, 0, 0, -length * 0.49, width * 0.29, width, length * 0.29, 8)
            tube(batch, dark, 0, 0, length * 0.43, width * 0.97, width * 1.14, length * 0.19, 8)
            tube(batch, white, 0, 0, length * 0.54, width * 0.62, width * 0.63, length * 0.04, 8)
            loft(batch, primary, [
              [length * 0.58, width * 0.62, width * 0.58, -width * 0.58],
              [length * 0.82, width * 0.55, width * 0.47, -width * 0.47],
              [length * 1.33, width * 0.13, width * 0.14, -width * 0.14],
            ])
            for (let i = 0; i < 4; i++) {
              const yaw = i * Math.PI * 0.5 + (type === 6 ? Math.PI / 4 : 0)
              box(
                batch,
                dark,
                Math.sin(yaw) * width * 1.17,
                Math.cos(yaw) * width * 1.17,
                length * 0.24,
                width * 0.35,
                width * 0.75,
                length * 0.32,
              ).rotation.z = -yaw
            }
          }
        }
        bake(batch)
        const models: InstancedMesh[] = []
        for (const child of batch.children) {
          if (!(child instanceof Mesh)) continue
          const instances = new InstancedMesh(child.geometry, child.material, maximum)
          instances.count = 0
          instances.frustumCulled = false
          this.root.add(instances)
          models.push(instances)
        }
        this.models.push(models)
      }
    }
  }

  private offsets = new WeakMap<Shot, Vector3>()
  private center = new Vector3()
  private barrel = 1
  update(shots: Shot[], orientation: Rotation) {
    this.used.fill(0)
    for (const shot of shots) {
      const type = shot.type + (shot.hostile ? 10 : 0)
      const models = this.models[type]
      if (!models || this.used[type] >= maximum) continue
      this.size.setScalar(shot.type === 4 ? 0.88 + Math.min(0.6, shot.power * 0.16) : 1)
      if (shot.type === 9) {
        this.mineRotation.setFromAxisAngle(this.vertical, shot.age * (shot.age < 1 ? 1 : 2.2))
        this.size.setScalar(1 + 0.105 * Math.sin(shot.age * (shot.age < 1 ? 7 : 12)))
        this.matrix.compose(shot.p, this.mineRotation, this.size)
      } else {
        this.direction.copy(shot.v).normalize()
        this.center.copy(shot.p)
        if (shot.type === 0) {
          // Grow the trail behind the leading edge and converge on the physical shot line.
          const travel = shot.age * shot.v.length()
          this.size.z = Math.max(0.02, Math.min(1, (travel - 0.65) / 3.2))
          if (!shot.hostile) {
            let offset = this.offsets.get(shot)
            if (!offset) {
              this.barrel *= -1
              offset = new Vector3(0.94 * this.barrel, -0.47, 0).applyQuaternion(orientation)
              this.offsets.set(shot, offset)
            }
            this.center.addScaledVector(offset, Math.max(0, 1 - travel / 21))
            if (travel < 21) this.direction.addScaledVector(offset, -1 / 21).normalize()
          }
        }
        this.rotation.setFromUnitVectors(forward, this.direction)
        this.matrix.compose(this.center, this.rotation, this.size)
      }
      const index = this.used[type]++
      for (const model of models) model.setMatrixAt(index, this.matrix)
    }
    for (let type = 0; type < this.models.length; type++) {
      for (const model of this.models[type]) {
        model.count = this.used[type]
        model.visible = model.count > 0
        if (model.count) model.instanceMatrix.needsUpdate = true
      }
    }
  }
}
