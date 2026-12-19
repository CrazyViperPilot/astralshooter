import {
  Group, IcosahedronGeometry, InstancedMesh, Matrix4, Mesh, OctahedronGeometry, Quaternion,
  TorusGeometry, Vector3, type Scene,
} from 'three'
import type { Shot } from '../../core/types'
import { bake, box, glow, loft, mesh, metal, tube } from './kit'

export const shotColors = [0x62eaff,0x55ffb7,0xfac06a,0x8c88ff,0xff8046,0xffa45d,0x71ddff,0xcd84ff,0xff5937,0xefaf40]
export const hostileColors = [0xff4e50,0x67ff9b,0xffc96e,0xab86ff,0xff69a5,0xffa272,0xff6756,0xe275ff,0xff502b,0xff9542]

const maximum = 160
const forward = new Vector3(0,0,-1)

export class Weapons {
  readonly root = new Group()
  private readonly models: InstancedMesh[][] = []
  private readonly used = new Uint16Array(20)
  private readonly matrix = new Matrix4()
  private readonly direction = new Vector3()
  private readonly size = new Vector3()
  private readonly rotation = new Quaternion()
  private readonly mineRotation = new Quaternion()
  private readonly vertical = new Vector3(0,1,0)

  constructor(scene: Scene) {
    scene.add(this.root)
    const metalBody = metal(0x5c6e7c, .58, .36)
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
            loft(batch, primary, [[-.55,.012,.014,-.014],[-.35,.043,.045,-.045],[.24,.037,.039,-.039],[.52,.012,.016,-.016]])
            loft(batch, white, [[-.58,.009,.009,-.009],[-.32,.024,.024,-.024],[.27,.016,.018,-.018]])
            break
          case 1:
            mesh(batch, new IcosahedronGeometry(.205,1), primary).scale.set(.91,.91,1.32)
            mesh(batch, new OctahedronGeometry(.154,0), white, 0,0,-.153).scale.z = .8
            loft(batch, halo, [[.13,.14,.12,-.12],[.36,.096,.098,-.098],[.66,.018,.024,-.024]])
            break
          case 2:
            tube(batch, white,0,0,-.32,.027,.039,.2,6)
            tube(batch, metalBody,0,0,-.159,.038,.033,.15,6)
            loft(batch, primary, [[-.22,.026,.032,-.032],[.19,.021,.022,-.021],[.63,.011,.012,-.012]])
            break
          case 3:
            mesh(batch, new OctahedronGeometry(.115,0), white).scale.z = 2.4
            for (const x of [-.096,.096]) {
              const bolt = mesh(batch, new OctahedronGeometry(.101,0), primary,x,0,.048)
              bolt.scale.z = 2.95
              bolt.rotation.y = x
            }
            mesh(batch, new TorusGeometry(.106,.021,4,8), primary,0,0,.127)
            break
          case 4:
            mesh(batch, new IcosahedronGeometry(.31,1), primary).scale.set(1,1,1.6)
            mesh(batch, new OctahedronGeometry(.235,0), white,0,0,-.334).scale.z = 1.31
            for (const z of [-.12,.15,.43]) mesh(batch, new TorusGeometry(.308 - z * .49,.031,5,12), halo,0,0,z)
            break
          case 9:
            tube(batch,dark,0,0,0,.257,.257,.155,8).rotation.x = 0
            tube(batch,metalBody,0,.048,0,.189,.251,.075,8).rotation.x = 0
            tube(batch,primary,0,.094,0,.097,.098,.047,8).rotation.x = 0
            mesh(batch, new TorusGeometry(.219,.029,5,12), halo,0,.034,0).rotation.x = Math.PI / 2
            for (let i=0;i<4;i++) {
              const yaw = i * Math.PI / 2
              box(batch,metalBody,Math.sin(yaw)*.25,.019,Math.cos(yaw)*.25,.14,.092,.1).rotation.y = yaw
            }
            break
          default: {
            const heavy = type === 8
            const swarm = type === 7
            const width = heavy ? .16 : swarm ? .067 : .102
            const length = heavy ? .88 : swarm ? .46 : .66
            tube(batch, metalBody,0,0,0,width,width * .89,length,8)
            tube(batch, primary,0,0,-length*.49,width*.29,width,length*.29,8)
            tube(batch, dark,0,0,length*.43,width*.97,width*1.14,length*.19,8)
            tube(batch, white,0,0,length*.54,width*.62,width*.63,length*.04,8)
            loft(batch, primary, [[length*.58,width*.62,width*.58,-width*.58],
              [length*.82,width*.55,width*.47,-width*.47],[length*1.33,width*.13,width*.14,-width*.14]])
            for (let i=0;i<4;i++) {
              const yaw = i * Math.PI * .5 + (type === 6 ? Math.PI/4 : 0)
              box(batch,dark,Math.sin(yaw)*width*1.17,Math.cos(yaw)*width*1.17,length*.24,width*.35,width*.75,length*.32).rotation.z = -yaw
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

  update(shots: Shot[]) {
    this.used.fill(0)
    for (const shot of shots) {
      const type = shot.type + (shot.hostile ? 10 : 0)
      const models = this.models[type]
      if (!models || this.used[type] >= maximum) continue
      this.size.setScalar(shot.type === 4 ? .88 + Math.min(.60, shot.power * .16) : 1)
      if (shot.type === 9) {
        this.mineRotation.setFromAxisAngle(this.vertical,shot.age * (shot.age < 1 ? 1 : 2.2))
        this.size.setScalar(1 + .105 * Math.sin(shot.age * (shot.age < 1 ? 7 : 12)))
        this.matrix.compose(shot.p,this.mineRotation,this.size)
      } else {
        this.direction.copy(shot.v).normalize()
        this.rotation.setFromUnitVectors(forward,this.direction)
        this.matrix.compose(shot.p,this.rotation,this.size)
      }
      const index = this.used[type]++
      for (const model of models) model.setMatrixAt(index, this.matrix)
    }
    for (let type = 0; type < this.models.length; type++) {
      for (const model of this.models[type]) {
        model.count = this.used[type]
        if (model.count) model.instanceMatrix.needsUpdate = true
      }
    }
  }
}
