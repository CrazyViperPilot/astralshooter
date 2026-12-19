import * as T from 'three'
import { kinds, type State } from '../core/types'
import { spawn } from '../core/combat'
import type { View } from './view'
import { toast } from '../ui/menu'
export class Debug {
  overlay = new T.Group()
  index = 0
  ai = false
  constructor(
    private s: State,
    view: View,
  ) {
    view.scene.add(this.overlay)
    const line = new T.LineBasicMaterial({
      color: 0x5cffff,
      depthTest: false,
      transparent: true,
      opacity: 0.6,
    })
    const edges: T.Vector3[] = []
    for (const room of s.level.rooms) {
      const b = new T.Box3().setFromCenterAndSize(new T.Vector3(...room.at), new T.Vector3(...room.size))
      this.overlay.add(new T.Box3Helper(b, 0x55ffab))
    }
    for (const l of s.level.links)
      for (const id of [l.a, l.b]) edges.push(new T.Vector3(...s.level.rooms.find((r) => r.id === id)!.at))
    this.overlay.add(new T.LineSegments(new T.BufferGeometry().setFromPoints(edges), line))
    this.overlay.visible = false
  }
  key(code: string) {
    const s = this.s
    switch (code) {
      case 'KeyG':
        s.god = !s.god
        toast('Unverwundbar ' + (s.god ? 'an' : 'aus'))
        break
      case 'KeyV':
        s.free = !s.free
        toast('Freiflug ' + (s.free ? 'an' : 'aus'))
        break
      case 'KeyN':
        this.overlay.visible = !this.overlay.visible
        break
      case 'KeyI':
        this.ai = !this.ai
        break
      case 'KeyB':
        this.index = (this.index + 1) % kinds.length
        toast(kinds[this.index])
        break
      case 'KeyJ':
        s.enemies.push(
          spawn(
            kinds[this.index],
            new T.Vector3(0, 0, -6).applyQuaternion(s.player.q).add(s.player.p),
            Math.max(0, ...s.enemies.map((e) => e.id)) + 1,
          ),
        )
        break
      case 'KeyU':
        s.player.ammo = 100
        s.player.energy = 100
        s.player.rockets.fill(99)
        break
    }
  }
  dispose() {
    this.overlay.traverse((o) => {
      if (o instanceof T.Line) {
        o.geometry.dispose()
        o.material.dispose()
      }
    })
    this.overlay.removeFromParent()
  }
}
