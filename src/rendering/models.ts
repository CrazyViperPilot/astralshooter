import { targetRadius } from '../core/targetSize'
import {
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  Quaternion,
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
import { enemyColors, enemyPrototypes, fadeMaterials } from './models/enemies'
import { glow } from './models/kit'
import { Weapons } from './models/weapons'

export { ship } from './models/ship'

type EnemyParts = {
  rotor?: Object3D
  weak?: Object3D
  aft?: Object3D
  port?: Object3D
  starboard?: Object3D
}

type EnemyView = {
  root: Group
  model: Group
  parts: EnemyParts
  ghost?: Group
  warning: Mesh
  kind: Kind
  seen: number
  bank: number
  fresh: boolean
}

export class Models {
  private readonly enemyRoot = new Group()
  private readonly prototypes = enemyPrototypes()
  private readonly ghost = this.prototypes.get('ghost')!.clone()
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
  private frame = 0

  constructor(scene: Scene, camera: PerspectiveCamera, options: Settings) {
    scene.add(this.enemyRoot)
    if (options.shadows)
      for (const model of this.prototypes.values())
        model.traverse((o) => {
          if (o instanceof Mesh) o.castShadow = true
        })
    fadeMaterials(this.ghost)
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
    const model = this.prototypes.get(enemy.kind)!.clone()
    const root = new Group()
    const warning = new Mesh(this.warningGeometry, this.warningMaterials.get(enemy.kind))
    root.name = enemy.kind
    root.add(model, warning)
    warning.visible = false
    this.enemyRoot.add(root)
    const ghost = enemy.kind === 'ghost' ? this.ghost.clone() : undefined
    if (ghost) root.add(ghost)
    const parts: EnemyParts = {
      rotor: model.getObjectByName('rotor'),
      weak: model.getObjectByName('weak'),
      aft: model.getObjectByName('aft'),
      port: model.getObjectByName('port'),
      starboard: model.getObjectByName('starboard'),
    }
    return { root, model, parts, warning, ghost, kind: enemy.kind, bank: 0, seen: 0, fresh: true }
  }

  private pose(view: EnemyView, enemy: Enemy, time: number, damping: number) {
    const { root, parts, warning } = view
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
      if (view.ghost) view.ghost.rotation.z = view.model.rotation.z
    }
    view.fresh = false
    if (view.ghost) {
      view.ghost.visible = enemy.cloaked
      view.model.visible = !enemy.cloaked
    }
    const exposed = enemy.mode === 'exposed'
    const wind = enemy.wind > 0
    const spin = enemy.stun > 0 ? 0.9 : 2.5 + enemy.phase * 1.65 + (wind ? 3.2 : 0)
    if (parts.rotor) {
      if (enemy.kind === 'scout' || enemy.kind === 'repair') parts.rotor.rotation.y = time * spin + enemy.id
      else parts.rotor.rotation.z = time * spin + enemy.id
    }
    if (parts.weak) {
      const pulse = Math.sin(time * (exposed ? 15 : 6) + enemy.id)
      parts.weak.scale.setScalar(1 + pulse * (exposed ? 0.21 : 0.06) + (exposed ? 0.11 : 0))
    }
    if (parts.aft) parts.aft.scale.z = 1 + 0.029 * bob + 0.025 * Math.min(1, enemy.v.length() / 8)
    if (parts.port) parts.port.rotation.z = (0.059 + (wind ? 0.1 : 0)) * bob
    if (parts.starboard) parts.starboard.rotation.z = -(0.059 + (wind ? 0.1 : 0)) * bob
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
    const damping = 1 - Math.exp(-14 * dt)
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
      this.pose(view, enemy, state.time, damping)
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
    const geometries = new Set<BufferGeometry>()
    const materials = new Set<Material>()
    const roots = [
      this.enemyRoot,
      this.chargeRoot,
      this.cockpit.root,
      this.weapons.root,
      this.effects.root,
      ...this.prototypes.values(),
      this.ghost,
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
      })
      root.removeFromParent()
    }
    for (const geometry of geometries) geometry.dispose()
    for (const material of this.warningMaterials.values()) materials.add(material)
    this.warningGeometry.dispose()
    for (const material of materials) material.dispose()
    this.cockpit.dispose()
    this.enemies.clear()
    this.inactive.clear()
  }
}
