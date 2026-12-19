import {
  BoxGeometry,
  Color,
  EdgesGeometry,
  GridHelper,
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  Raycaster,
  Scene,
  SphereGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import type { Level, XYZ } from '../core/types'
import { linkAxis } from '../levels'

export type Selection = { type: 'room' | 'link' | 'item' | 'enemy'; index: number } | { type: 'start' }

export class Preview {
  private scene = new Scene()
  private content = new Group()
  private grid = new GridHelper(480, 120, 0x406879, 0x18303f)
  private camera = new PerspectiveCamera(46, 1, 0.1, 4000)
  private renderer: WebGLRenderer
  private orbit: OrbitControls
  private ray = new Raycaster()
  private pointer = new Vector2()
  private resize: ResizeObserver
  private down = new Vector2()

  constructor(container: HTMLElement, onSelect: (selection: Selection) => void) {
    this.scene.background = new Color('#0a1220')
    this.scene.add(this.content, this.grid)
    this.grid.position.y = -10
    this.renderer = new WebGLRenderer({ antialias: true })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    this.renderer.domElement.setAttribute('aria-label', 'Dreidimensionale Level-Vorschau')
    container.append(this.renderer.domElement)
    this.resize = new ResizeObserver(() => {
      const width = Math.max(1, container.clientWidth)
      const height = Math.max(1, container.clientHeight)
      this.renderer.setSize(width, height)
      this.camera.aspect = width / height
      this.camera.updateProjectionMatrix()
      this.draw()
    })
    this.resize.observe(container)
    this.orbit = new OrbitControls(this.camera, this.renderer.domElement)
    this.orbit.addEventListener('change', () => this.draw())
    this.frame([0, 0, 0])
    this.renderer.domElement.addEventListener('pointerdown', (event) =>
      this.down.set(event.clientX, event.clientY),
    )
    this.renderer.domElement.addEventListener('pointerup', (event) => {
      if (event.button !== 0 || this.down.distanceTo(new Vector2(event.clientX, event.clientY)) > 5) return
      const bounds = this.renderer.domElement.getBoundingClientRect()
      this.pointer.set(
        ((event.clientX - bounds.left) / bounds.width) * 2 - 1,
        (-(event.clientY - bounds.top) / bounds.height) * 2 + 1,
      )
      this.ray.setFromCamera(this.pointer, this.camera)
      const hits = this.ray.intersectObjects(
        this.content.children.filter((child) => child instanceof Mesh),
        false,
      )
      const markers = hits.find((hit) =>
        ['item', 'enemy', 'start'].includes(hit.object.userData.selection?.type),
      )
      const selection = (markers ?? hits[0])?.object.userData.selection as Selection | undefined
      if (selection) onSelect(selection)
    })
  }

  private draw() {
    this.renderer.render(this.scene, this.camera)
  }

  frame(at: XYZ, distance = 55) {
    this.orbit.target.fromArray(at)
    this.camera.position.copy(this.orbit.target).add(new Vector3(distance, distance * 0.78, distance))
    this.orbit.update()
    this.draw()
  }

  showGrid(visible: boolean, step: number) {
    if (step > 0) {
      this.grid.scale.set(step / 4, 1, step / 4)
    }
    this.grid.visible = visible
    this.draw()
  }

  update(level: Level, selection: Selection) {
    for (const object of [...this.content.children]) {
      if (object instanceof Mesh || object instanceof LineSegments) {
        object.geometry.dispose()
        object.material.dispose()
      }
      this.content.remove(object)
    }
    const selected = (type: Selection['type'], index?: number) =>
      selection.type === type && (!('index' in selection) || selection.index === index)

    const box = (at: XYZ, size: XYZ, color: string, selection: Selection, opacity: number) => {
      const geometry = new BoxGeometry(...size)
      const mesh = new Mesh(
        geometry,
        new MeshBasicMaterial({ color, opacity, transparent: true, depthWrite: false }),
      )
      mesh.position.fromArray(at)
      mesh.userData.selection = selection
      this.content.add(mesh)
      const outline = new LineSegments(
        new EdgesGeometry(geometry),
        new LineBasicMaterial({ color, transparent: true, opacity: 0.8 }),
      )
      outline.position.copy(mesh.position)
      this.content.add(outline)
      return mesh
    }
    const marker = (at: XYZ, color: string, selection: Selection, radius: number) => {
      const sphere = new Mesh(
        new SphereGeometry(radius, 12, 8),
        new MeshBasicMaterial({ color, depthTest: false }),
      )
      sphere.position.fromArray(at)
      sphere.userData.selection = selection
      sphere.renderOrder = 2
      this.content.add(sphere)
    }

    level.links.forEach((link, index) => {
      const a = level.rooms.find((room) => room.id === link.a)
      const b = level.rooms.find((room) => room.id === link.b)
      if (!a || !b) return
      const axis = linkAxis(a, b)
      if (axis === undefined) return
      const [near, far] = a.at[axis] < b.at[axis] ? [a, b] : [b, a]
      const from = near.at[axis] + near.size[axis] / 2
      const to = far.at[axis] - far.size[axis] / 2
      const at: XYZ = [...a.at]
      at[axis] = (from + to) / 2
      const size: XYZ = [8, 8, 8]
      size[axis] = Math.max(1, to - from)
      const color = selected('link', index) ? '#ffe4a3' : '#3a9daf'
      box(at, size, color, { type: 'link', index }, 0.16)
      if (link.door) {
        size[axis] = 0.8
        const colors = {
          auto: '#9ffaf2',
          red: '#ff616f',
          blue: '#5989ff',
          secret: '#bd79ff',
          mission: '#ffcc75',
        }
        box(at, size, colors[link.door], { type: 'link', index }, 0.75)
      }
    })
    level.rooms.forEach((room, index) => {
      const active = selected('room', index)
      box(room.at, room.size, active ? '#ffe0a0' : room.light, { type: 'room', index }, active ? 0.24 : 0.095)
      const frame = box(room.at, [3, 1, 6], active ? '#ffe0a0' : room.light, { type: 'room', index }, 0.4)
      frame.position.y -= room.size[1] / 2 - 0.5
      frame.rotation.y = (room.rotation * Math.PI) / 2
    })
    level.items.forEach((item, index) =>
      marker(
        item.at,
        selected('item', index) ? '#fff7ab' : item.objective ? '#ed9bff' : '#82ffcf',
        { type: 'item', index },
        1.15,
      ),
    )
    level.enemies.forEach((enemy, index) =>
      marker(enemy.at, selected('enemy', index) ? '#fff7ab' : '#ff766c', { type: 'enemy', index }, 1.3),
    )
    marker(level.start, selected('start') ? '#fff7ab' : '#e8ffff', { type: 'start' }, 1.45)
    this.draw()
  }
}
