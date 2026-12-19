import {
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  Color,
  Group,
  Line,
  LineBasicMaterial,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  Scene,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  Vector3,
  WebGLRenderer,
} from 'three'
import type { Texture } from 'three'
import type { State, Room } from '../core/types'

/** Holografische, ausschließlich aus bereits besuchten Räumen aufgebaute 3D-Karte. */
export class StarMap {
  private readonly root: HTMLElement
  private readonly canvas: HTMLCanvasElement
  private readonly renderer: WebGLRenderer
  private readonly scene = new Scene()
  private readonly camera = new PerspectiveCamera(48, 1, 0.1, 2000)
  private readonly geometry = new Group()
  private yaw = 0.72
  private pitch = 0.42
  private distance = 68
  private dragging = false
  private lastX = 0
  private lastY = 0
  private disposed = false
  private frame = 0
  private readonly onResize = () => this.resize()
  private readonly onDown = (e: PointerEvent) => {
    if (e.target === this.canvas) {
      this.dragging = true
      this.lastX = e.clientX
      this.lastY = e.clientY
      this.canvas.setPointerCapture(e.pointerId)
    }
  }
  private readonly onMove = (e: PointerEvent) => {
    if (!this.dragging) return
    this.yaw += (e.clientX - this.lastX) * 0.008
    this.pitch = Math.max(-1.35, Math.min(1.35, this.pitch + (e.clientY - this.lastY) * 0.008))
    this.lastX = e.clientX
    this.lastY = e.clientY
    this.orbit()
  }
  private readonly onUp = () => {
    this.dragging = false
  }
  private readonly onWheel = (e: WheelEvent) => {
    e.preventDefault()
    this.distance = Math.max(22, Math.min(420, this.distance * Math.exp(e.deltaY * 0.001)))
    this.orbit()
  }
  private readonly onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') this.dispose()
  }

  constructor(
    container: HTMLElement,
    private readonly state: State,
  ) {
    this.root = document.createElement('section')
    this.root.className = 'astral-map'
    Object.assign(this.root.style, {
      position: 'absolute',
      inset: '0',
      zIndex: '20',
      display: 'flex',
      flexDirection: 'column',
      color: '#bdfaff',
      background: 'radial-gradient(ellipse at 50% 42%,rgba(4,38,61,.96),rgba(2,8,22,.985) 72%)',
      font: '13px "IBM Plex Mono",monospace',
      overflow: 'hidden',
      border: '1px solid rgba(64,230,255,.55)',
      boxSizing: 'border-box',
    })
    const header = document.createElement('header')
    Object.assign(header.style, {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: '12px 18px',
      borderBottom: '1px solid rgba(64,230,255,.3)',
      background: 'rgba(0,12,28,.65)',
      letterSpacing: '.12em',
    })
    const title = document.createElement('strong')
    title.textContent = 'KARTENPROJEKTION  //  ' + state.level.name.toLocaleUpperCase('de')
    title.style.color = '#7cefff'
    const close = document.createElement('button')
    close.type = 'button'
    close.textContent = 'SCHLIESSEN  [ESC]'
    Object.assign(close.style, {
      color: '#ffcb75',
      background: 'transparent',
      border: '1px solid #80613d',
      padding: '7px 10px',
      cursor: 'pointer',
      font: 'inherit',
    })
    close.addEventListener('click', () => this.dispose())
    header.append(title, close)
    this.canvas = document.createElement('canvas')
    this.canvas.setAttribute('aria-label', 'Drehbare 3D-Karte erkundeter Bereiche')
    Object.assign(this.canvas.style, {
      width: '100%',
      height: '100%',
      display: 'block',
      touchAction: 'none',
      cursor: 'grab',
    })
    const view = document.createElement('div')
    Object.assign(view.style, { flex: '1', minHeight: '0', position: 'relative' })
    view.append(this.canvas)
    const footer = document.createElement('footer')
    footer.textContent = 'MAUS ZIEHEN · DREHEN   /   RAD · ZOOM   /   POSITION RELATIV ZUM SCHIFF'
    Object.assign(footer.style, {
      padding: '10px 14px',
      color: '#83aebe',
      background: 'rgba(0,12,28,.75)',
      borderTop: '1px solid rgba(64,230,255,.22)',
      textAlign: 'center',
      fontSize: '11px',
      letterSpacing: '.08em',
    })
    this.root.append(header, view, footer)
    container.append(this.root)
    this.renderer = new WebGLRenderer({ canvas: this.canvas, alpha: true, antialias: true })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.7))
    this.renderer.setClearColor(0x020817, 0)
    this.scene.add(this.geometry)
    this.canvas.addEventListener('pointerdown', this.onDown)
    this.canvas.addEventListener('pointermove', this.onMove)
    this.canvas.addEventListener('pointerup', this.onUp)
    this.canvas.addEventListener('pointercancel', this.onUp)
    this.canvas.addEventListener('wheel', this.onWheel, { passive: false })
    window.addEventListener('resize', this.onResize)
    window.addEventListener('keydown', this.onKey)
    this.resize()
    this.draw()
    this.animate()
  }

  draw(): void {
    if (this.disposed) return
    while (this.geometry.children.length) {
      const object = this.geometry.children.pop()!
      object.traverse((o) => {
        const m = o as Mesh
        m.geometry?.dispose()
        const materials = Array.isArray(m.material) ? m.material : m.material ? [m.material] : []
        materials.forEach((x) => {
          if ('map' in x) (x.map as Texture | null)?.dispose()
          x.dispose()
        })
      })
    }
    const known = new Set(this.state.visited)
    const rooms = this.state.level.rooms.filter((r) => known.has(r.id))
    const colors = [0x35d9f6, 0x4ab7ff, 0x70f0d7, 0x86c8ff]
    rooms.forEach((room, i) => {
      const center = this.relative(room.at),
        sx = room.size[0],
        sy = room.size[1],
        sz = room.size[2]
      const geom = new BoxGeometry(sx, sy, sz)
      const mat = new MeshBasicMaterial({
        color: colors[i % colors.length],
        wireframe: true,
        transparent: true,
        opacity: 0.43,
        depthWrite: false,
      })
      const shell = new Mesh(geom, mat)
      shell.position.copy(center)
      this.geometry.add(shell)
      this.geometry.add(
        this.label(room.name || room.id, center.clone().add(new Vector3(0, sy * 0.58 + 1.4, 0)), '#93f4ff'),
      )
      if (room.secret)
        this.geometry.add(
          this.label('GEHEIMBEREICH', center.clone().add(new Vector3(0, -sy * 0.58 - 1.2, 0)), '#ffbd67'),
        )
    })
    // Verbindungslinien nur, wenn beide Enden erkundet wurden. Verschlüsse bleiben amber.
    for (const [i, link] of this.state.level.links.entries()) {
      if (!known.has(link.a) && !known.has(link.b)) continue
      const a = this.state.level.rooms.find((r) => r.id === link.a),
        b = this.state.level.rooms.find((r) => r.id === link.b)
      if (!a || !b) continue
      const locked = link.door && !this.state.doors[i].unlocked
      if (!known.has(link.a) || !known.has(link.b)) {
        if (!link.door || (link.door === 'secret' && locked)) continue
        const seen = known.has(link.a) ? a : b
        const other = seen === a ? b : a
        const axis = seen.at.findIndex((v, i) => v !== other.at[i])
        if (axis < 0) continue
        const gate = this.relative(seen.at)
        gate.setComponent(
          axis,
          gate.getComponent(axis) + Math.sign(other.at[axis] - seen.at[axis]) * seen.size[axis] * 0.5,
        )
        this.geometry.add(this.label(locked ? 'GESPERRT' : 'SCHOTT', gate, locked ? '#ffc06a' : '#5beaff'))
        continue
      }
      const material = new LineBasicMaterial({
        color: locked ? 0xffb84f : 0x4de8ff,
        transparent: true,
        opacity: 0.85,
      })
      this.geometry.add(
        new Line(new BufferGeometry().setFromPoints([this.relative(a.at), this.relative(b.at)]), material),
      )
      const mid = this.relative(a.at).add(this.relative(b.at)).multiplyScalar(0.5)
      this.geometry.add(this.label(locked ? '◆ GESPERRT' : '···', mid, locked ? '#ffc06a' : '#5beaff'))
    }
    for (const item of this.state.items) {
      if (
        !rooms.some((room) => this.contains(room, item.at)) ||
        item.used ||
        ![
          'rescue',
          'machine',
          'factory',
          'terminal',
          'charger',
          'checkpoint',
          'exit',
          'workshop',
          'red',
          'blue',
        ].includes(item.type)
      )
        continue
      const color = item.type === 'red' || item.type === 'exit' ? '#ffc16a' : '#79f5cd'
      const pos = this.relative([item.p.x, item.p.y, item.p.z])
      const marker = new Mesh(
        new SphereGeometry(1.1, 8, 6),
        new MeshBasicMaterial({ color: new Color(color) }),
      )
      marker.position.copy(pos)
      this.geometry.add(marker)
      this.geometry.add(
        this.label(item.objective || this.itemName(item.type), pos.clone().add(new Vector3(0, 2, 0)), color),
      )
    }
    const ship = this.relative([this.state.player.p.x, this.state.player.p.y, this.state.player.p.z])
    const marker = new Mesh(new SphereGeometry(1.45, 12, 8), new MeshBasicMaterial({ color: 0xffc15e }))
    marker.position.copy(ship)
    this.geometry.add(marker)
    const velocity = this.state.player.q
    const heading = new Vector3(0, 0, -7).applyQuaternion(velocity)
    this.geometry.add(
      new Line(
        new BufferGeometry().setFromPoints([ship.clone(), ship.clone().add(heading)]),
        new LineBasicMaterial({ color: 0xffcf70 }),
      ),
    )
    this.geometry.add(
      this.label(
        'DU · ' +
          (this.state.level.rooms.find(
            (r) =>
              known.has(r.id) &&
              this.contains(r, [this.state.player.p.x, this.state.player.p.y, this.state.player.p.z]),
          )?.name ?? 'UNBEKANNTE POSITION'),
        ship.clone().add(new Vector3(0, 3.2, 0)),
        '#ffd184',
      ),
    )
    this.orbit()
  }

  dispose(): void {
    if (this.disposed) return
    this.disposed = true
    cancelAnimationFrame(this.frame)
    this.canvas.removeEventListener('pointerdown', this.onDown)
    this.canvas.removeEventListener('pointermove', this.onMove)
    this.canvas.removeEventListener('pointerup', this.onUp)
    this.canvas.removeEventListener('pointercancel', this.onUp)
    this.canvas.removeEventListener('wheel', this.onWheel)
    window.removeEventListener('resize', this.onResize)
    window.removeEventListener('keydown', this.onKey)
    this.geometry.traverse((obj) => {
      const m = obj as Mesh
      m.geometry?.dispose()
      const materials = Array.isArray(m.material) ? m.material : m.material ? [m.material] : []
      for (const mat of materials) {
        if ('map' in mat) (mat.map as Texture | null)?.dispose()
        mat.dispose()
      }
    })
    this.renderer.dispose()
    this.renderer.forceContextLoss()
    this.root.remove()
  }

  private contains(r: Room, p: number[]): boolean {
    return (
      Math.abs(p[0] - r.at[0]) <= r.size[0] / 2 &&
      Math.abs(p[1] - r.at[1]) <= r.size[1] / 2 &&
      Math.abs(p[2] - r.at[2]) <= r.size[2] / 2
    )
  }
  private relative(p: number[]): Vector3 {
    const origin = this.state.player.p
    return new Vector3(p[0] - origin.x, p[1] - origin.y, p[2] - origin.z)
  }
  private itemName(type: string): string {
    return (
      (
        {
          rescue: 'RETTUNGSKAPSEL',
          factory: 'FABRIK',
          machine: 'MASCHINE',
          terminal: 'TERMINAL',
          charger: 'LADESTATION',
          checkpoint: 'CHECKPOINT',
          exit: 'AUSGANG',
          workshop: 'WERKSTATT',
          red: 'ROTE KARTE',
          blue: 'BLAUE KARTE',
        } as Record<string, string>
      )[type] ?? type.toLocaleUpperCase('de')
    )
  }
  private label(text: string, point: Vector3, color: string): Sprite {
    const canvas = document.createElement('canvas'),
      ctx = canvas.getContext('2d')!
    canvas.width = 512
    canvas.height = 64
    ctx.font = 'bold 25px "IBM Plex Mono", monospace'
    ctx.textAlign = 'center'
    ctx.fillStyle = 'rgba(0,12,25,.75)'
    ctx.fillRect(4, 6, 504, 52)
    ctx.strokeStyle = color
    ctx.globalAlpha = 0.5
    ctx.strokeRect(4, 6, 504, 52)
    ctx.globalAlpha = 1
    ctx.fillStyle = color
    ctx.fillText(text.toLocaleUpperCase('de').slice(0, 34), 256, 42)
    const tex = new CanvasTexture(canvas)
    tex.colorSpace = 'srgb'
    const sprite = new Sprite(new SpriteMaterial({ map: tex, transparent: true, depthTest: false }))
    sprite.position.copy(point)
    sprite.scale.set(18, 2.25, 1)
    return sprite
  }
  private resize(): void {
    if (this.disposed) return
    const rect = this.canvas.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    this.renderer.setSize(rect.width, rect.height, false)
    this.camera.aspect = rect.width / rect.height
    this.camera.updateProjectionMatrix()
  }
  private orbit(): void {
    const target = new Vector3(0, 0, 0)
    this.camera.position.set(
      this.distance * Math.sin(this.yaw) * Math.cos(this.pitch),
      this.distance * Math.sin(this.pitch),
      this.distance * Math.cos(this.yaw) * Math.cos(this.pitch),
    )
    this.camera.lookAt(target)
    this.camera.updateProjectionMatrix()
  }
  private animate = (): void => {
    if (this.disposed) return
    this.frame = requestAnimationFrame(this.animate)
    this.renderer.render(this.scene, this.camera)
  }
}
