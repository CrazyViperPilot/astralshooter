import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { targetRadius } from '../core/targetSize'
import {
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  Quaternion,
  SkinnedMesh,
  TorusGeometry,
  Vector3,
  type BufferGeometry,
  type Material,
  type Object3D,
  type PerspectiveCamera,
  type Scene,
} from 'three'
import type { Enemy, Kind, Settings, State } from '../core/types'
import { Cockpit } from './models/cockpit'
import { Effects } from './models/effects'
import { creatureHide, flex } from './models/creature'
import type { Hide } from './models/creature'
import { enemyColors, enemyPrototypes } from './models/enemies'
import { glow } from './models/kit'
import { Weapons } from './models/weapons'

export { ship } from './models/ship'

type EnemyView = {
  root: Group
  model: Group
  joints: Object3D[]
  rotor?: Object3D
  weak?: Object3D
  hide: Hide
  warning: Mesh
  kind: Kind
  seen: number
  bank: number
  /** Laufende Uhr der Gelenke, damit Tempowechsel nicht springen. */
  beat: number
  flare: number
  fresh: boolean
}

export class Models {
  private readonly enemyRoot = new Group()
  private readonly prototypes: Map<Kind, Group>
  private readonly hides: Hide[] = []
  private readonly enemies = new Map<number, EnemyView>()
  private readonly inactive = new Map<Kind, EnemyView[]>()
  private readonly warningGeometry = new IcosahedronGeometry(1, 1)
  private readonly chargeRoot = new Group()
  private readonly chargeBall: Mesh
  private readonly chargeRing: Mesh
  private readonly warningMaterials = new Map<Kind, Material>()
  private readonly look = new Matrix4()
  private readonly position = new Vector3()
  private readonly up = new Vector3()
  private readonly right = new Vector3()
  private readonly rotation = new Quaternion()
  private readonly zero = new Vector3()
  private readonly vertical = new Vector3(0, 1, 0)
  private readonly cockpit: Cockpit
  private readonly weapons: Weapons
  private readonly effects: Effects
  private readonly fine: boolean
  private frame = 0

  constructor(scene: Scene, camera: PerspectiveCamera, options: Settings) {
    this.fine = options.quality > 0
    this.prototypes = enemyPrototypes(this.fine ? 1 : 0.65)
    scene.add(this.enemyRoot)
    if (options.shadows)
      for (const model of this.prototypes.values())
        model.traverse((o) => {
          if (o instanceof Mesh) o.castShadow = true
        })
    for (const [kind, color] of Object.entries(enemyColors))
      this.warningMaterials.set(kind as Kind, glow(color, 4.5))
    this.cockpit = new Cockpit(camera, options)
    this.weapons = new Weapons(scene)
    this.effects = new Effects(scene, camera, options)
    this.chargeBall = new Mesh(new IcosahedronGeometry(0.088, 1), glow(0xff964a, 3.8))
    this.chargeRing = new Mesh(new TorusGeometry(0.156, 0.019, 6, 16), glow(0xffba77, 2.4))
    this.chargeRoot.add(this.chargeBall, this.chargeRing)
    this.chargeRoot.visible = false
    this.chargeRoot.position.set(0.13, -0.166, -0.9)
    camera.add(this.chargeRoot)
  }

  get particleCount() {
    return this.effects.count
  }

  private show(enemy: Enemy) {
    const pool = this.inactive.get(enemy.kind)
    const reuse = pool?.pop()
    if (reuse) {
      this.enemyRoot.add(reuse.root)
      reuse.fresh = true
      reuse.bank = 0
      return reuse
    }
    const model = clone(this.prototypes.get(enemy.kind)!) as Group
    const root = new Group()
    const warning = new Mesh(this.warningGeometry, this.warningMaterials.get(enemy.kind))
    root.name = enemy.kind
    root.add(model, warning)
    warning.visible = false
    this.enemyRoot.add(root)
    const hide = creatureHide(enemyColors[enemy.kind], this.fine)
    this.hides.push(hide)
    const joints: Object3D[] = []
    model.traverse((part) => {
      if (part instanceof Mesh) part.material = hide.material
      if (part.userData.joint) joints.push(part)
    })
    return {
      root,
      model,
      joints,
      hide,
      warning,
      rotor: model.getObjectByName('rotor'),
      weak: model.getObjectByName('weak'),
      kind: enemy.kind,
      bank: 0,
      beat: enemy.id * 1.7,
      flare: 0,
      seen: 0,
      fresh: true,
    }
  }

  private pose(view: EnemyView, enemy: Enemy, time: number, dt: number) {
    const damping = 1 - Math.exp(-14 * dt)
    const { root, hide, warning } = view
    const bob = Math.sin(
      time * (enemy.kind === 'heavy' || enemy.kind === 'forge' ? 2.5 : 4.3) + enemy.id * 2.399,
    )
    root.position.copy(enemy.p)
    root.position.y += bob * (enemy.kind === 'core' ? 0.045 : 0.066)
    if (enemy.dir.lengthSq() > 0.00001) {
      this.up.copy(this.vertical)
      const closeness = Math.abs(enemy.dir.y)
      if (closeness > 0.76 && !view.fresh) {
        this.position.copy(this.vertical).applyQuaternion(root.quaternion)
        this.up.lerp(this.position, Math.min(1, (closeness - 0.76) * 4.2)).normalize()
      }
      this.look.lookAt(this.zero, enemy.dir, this.up)
      this.rotation.setFromRotationMatrix(this.look)
      this.right.set(1, 0, 0).applyQuaternion(this.rotation)
      const lateral = Math.max(-0.35, Math.min(0.35, enemy.v.dot(this.right) * -0.045))
      view.bank += (lateral - view.bank) * damping
      if (view.fresh) root.quaternion.copy(this.rotation)
      else root.quaternion.slerp(this.rotation, damping)
      view.model.rotation.z = view.bank + bob * 0.035
    }
    view.fresh = false
    const exposed = enemy.mode === 'exposed'
    const wind = enemy.wind > 0
    // Getarnt bleibt nur ein bläulicher Schimmer der Umrisse.
    const { material } = hide
    if (material.transparent !== enemy.cloaked) {
      material.transparent = enemy.cloaked
      material.depthWrite = !enemy.cloaked
      material.opacity = enemy.cloaked ? 0.13 : 1
      material.needsUpdate = true
    }
    hide.time.value = time
    hide.damage.value = 1 - Math.max(0, enemy.hp / enemy.max)
    view.flare += ((wind ? 1 : exposed ? 0.7 : 0) - view.flare) * (1 - Math.exp(-9 * dt))
    hide.charge.value = view.flare
    const stunned = enemy.stun > 0
    const speed = Math.min(1, enemy.v.length() / 12)
    view.beat += dt * (stunned ? 0.25 : 0.8 + speed * 0.7 + enemy.phase * 0.25)
    flex(view.joints, view.beat, 1, stunned ? 0.45 : 1, view.flare)
    if (view.rotor) view.rotor.rotation.z = view.beat * (0.7 + enemy.phase * 0.5)
    if (view.weak) {
      const pulse = Math.sin(time * (exposed ? 15 : 6) + enemy.id)
      view.weak.scale.setScalar(1 + pulse * (exposed ? 0.12 : 0.04) + (exposed ? 0.08 : 0))
    }
    warning.visible = wind && !enemy.cloaked
    if (warning.visible) {
      warning.position.set(0, enemy.kind === 'forge' ? 0.32 : 0.1, -enemy.radius * 0.94)
      const pulse = 1 - Math.min(1, enemy.wind * 1.18)
      warning.scale.setScalar(enemy.radius * (0.086 + pulse * 0.16 + Math.sin(time * 28) * 0.026))
      warning.rotation.set(time * 6, time * 4.5, 0)
    }
  }

  update(state: State, dt: number, visibleAt: (p: Vector3) => boolean) {
    this.frame++
    for (const enemy of state.enemies) {
      if (enemy.hp <= 0 || !visibleAt(enemy.p)) continue
      let view = this.enemies.get(enemy.id)
      if (view && view.kind !== enemy.kind) {
        this.release(view)
        view = undefined
      }
      if (!view) {
        view = this.show(enemy)
        this.enemies.set(enemy.id, view)
      }
      view.seen = this.frame
      this.pose(view, enemy, state.time, dt)
      view.root.scale.setScalar(targetRadius(state, enemy) / enemy.radius)
    }
    for (const [id, view] of this.enemies) {
      if (view.seen === this.frame) continue
      this.release(view)
      this.enemies.delete(id)
    }
    this.chargeRoot.visible = state.player.primary === 4 && state.player.charge > 0.045
    if (this.chargeRoot.visible) {
      const size = 0.51 + state.player.charge * 0.72 + 0.075 * Math.sin(state.time * 30)
      this.chargeRoot.scale.setScalar(size)
      this.chargeBall.rotation.set(state.time * 6, state.time * 10, 0)
      this.chargeRing.rotation.set(
        0.19 * Math.sin(state.time * 6),
        0.42 * Math.cos(state.time * 4),
        state.time * 5,
      )
    }
    this.cockpit.update(state, dt)
    this.weapons.update(state.shots, state.player.q)
    this.effects.update(state, dt)
  }

  vrCockpit() {
    this.cockpit.root.scale.setScalar(0.68)
  }
  private release(view: EnemyView) {
    view.root.removeFromParent()
    const pool = this.inactive.get(view.kind) ?? []
    pool.push(view)
    this.inactive.set(view.kind, pool)
  }

  dispose() {
    for (const pool of this.inactive.values()) for (const view of pool) this.enemyRoot.add(view.root)
    const geometries = new Set<BufferGeometry>()
    const materials = new Set<Material>()
    const roots = [
      this.enemyRoot,
      this.chargeRoot,
      this.cockpit.root,
      this.weapons.root,
      this.effects.root,
      ...this.prototypes.values(),
    ]
    for (const root of roots) {
      root.traverse((object) => {
        if ('geometry' in object) geometries.add(object.geometry as BufferGeometry)
        if ('material' in object) {
          const material = object.material as Material | Material[]
          if (Array.isArray(material)) for (const item of material) materials.add(item)
          else materials.add(material)
        }
        if (object instanceof InstancedMesh) object.dispose()
        if (object instanceof SkinnedMesh) object.skeleton.dispose()
      })
      root.removeFromParent()
    }
    for (const geometry of geometries) geometry.dispose()
    for (const material of this.warningMaterials.values()) materials.add(material)
    for (const { material } of this.hides) materials.add(material)
    this.warningGeometry.dispose()
    for (const material of materials) material.dispose()
    this.cockpit.dispose()
    this.enemies.clear()
    this.inactive.clear()
  }
}
