import { cabin } from './models/cabin'
import {
  CanvasTexture,
  Group,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  PerspectiveCamera,
  Quaternion,
  SRGBColorSpace,
  Vector3,
  LinearFilter,
  RingGeometry,
} from 'three'
import { target, objectives } from '../core/game'
import { weapons } from '../combat/weapons'
import type { State } from '../core/types'
import type { World } from '../core/world'
import { speaker } from '../story/cast'
import type { Page } from '../story/campaign'
import type { Comms } from '../ui/comms'

// The ship is the parent of the seat, instruments and gun sight. Only the eyes track the head.
export class FlightDeck {
  readonly head = new PerspectiveCamera(75, 1, 0.04, 450)
  private cabin = cabin()
  private seat = new Group()
  private canvas = document.createElement('canvas')
  private ctx = this.canvas.getContext('2d')!
  private texture = new CanvasTexture(this.canvas)
  private panel = new Mesh(
    new PlaneGeometry(1.42, 0.71),
    new MeshBasicMaterial({
      map: this.texture,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    }),
  )
  private sight = new Mesh(
    new RingGeometry(0.011, 0.013, 36),
    new MeshBasicMaterial({
      color: 0x78edff,
      depthTest: false,
      depthWrite: false,
      transparent: true,
      toneMapped: false,
    }),
  )
  map = false
  angle = 0.45
  private start = 0
  private frames = 0
  private fps = 0
  private next = 0
  private notice = ''
  private expiry = 0
  private centered = false
  private point = new Vector3()
  private inverse = new Quaternion()
  constructor(ship: PerspectiveCamera) {
    this.canvas.width = 1024
    this.canvas.height = 512
    this.texture.colorSpace = SRGBColorSpace
    this.texture.generateMipmaps = false
    this.texture.minFilter = LinearFilter
    this.panel.renderOrder = 9999
    this.seat.add(this.head)
    this.sight.position.z = -12
    this.sight.scale.setScalar(12)
    this.sight.renderOrder = 9998
    ship.add(this.seat, this.panel, this.sight, this.cabin.hull)
  }
  center() {
    this.centered = false
  }
  track(pose: XRRigidTransform) {
    if (this.centered) return
    const { position: p, orientation: q } = pose
    const forward = new Vector3(0, 0, -1).applyQuaternion(new Quaternion(q.x, q.y, q.z, q.w))
    this.seat.rotation.y = Math.atan2(forward.x, -forward.z)
    this.seat.position.set(-p.x, -p.y, -p.z).applyQuaternion(this.seat.quaternion)
    this.centered = true
  }
  draw(
    s: State,
    world: World,
    paused: boolean,
    connected: boolean,
    comfort: boolean,
    now: number,
    monitor: boolean,
    comms: Comms,
    page?: Page,
  ) {
    if (!this.start) this.start = now
    this.frames++
    if (now - this.start > 1000) {
      this.fps = Math.round((1000 * this.frames) / (now - this.start))
      this.start = now
      this.frames = 0
    }
    const p = s.player
    const message = s.events.find((e) => e.type === 'message' && e.text && !e.who)
    if (message) {
      this.notice = message.text!
      this.expiry = now + 4000
      this.next = 0
    }
    const menu = paused || s.status !== 'playing'
    this.sight.visible = !menu
    this.sight.material.color.setHex(p.lock >= 0 ? 0xff8b43 : 0x85faff)
    if (!menu) this.map = false
    this.panel.position.set(0, 0, menu ? -1.35 : -1.85)
    if (now < this.next) return
    this.next = now + 66
    this.cabin.update(s)
    const c = this.ctx
    c.clearRect(0, 0, 1024, 512)
    c.fillStyle = 'rgba(3,14,24,.91)'
    if (menu) c.fillRect(0, 0, 1024, 512)
    else {
      c.fillRect(0, 0, 1024, 66)
      c.fillRect(0, 408, 1024, 104)
    }
    const line = (text: string, y: number, color = '#e7fbff', size = 31) => {
      c.font = 'bold ' + size + 'px sans-serif'
      c.textAlign = 'center'
      c.fillStyle = color
      c.shadowColor = 'black'
      c.shadowBlur = 5
      c.fillText(text, 512, y, 984)
    }
    /** Bricht einen Text in Zeilen um, die auf die Tafel passen. */
    const wrap = (text: string, size: number, width = 936) => {
      c.font = 'bold ' + size + 'px sans-serif'
      const rows: string[] = []
      for (const word of text.split(' ')) {
        const last = rows.at(-1)
        if (last !== undefined && c.measureText(last + ' ' + word).width <= width)
          rows[rows.length - 1] = last + ' ' + word
        else rows.push(word)
      }
      return rows
    }
    if (page && menu && connected && s.status !== 'dead') {
      line(page.tag, 36, '#ff9944', 23)
      line(page.title, 82, '#ffffff', 38)
      let y = 128
      let last = ''
      for (const { who, text } of page.lines) {
        const { name, color } = speaker(who)
        if (who && who !== last) {
          line(name, y, color, 23)
          y += 30
        }
        last = who
        for (const row of wrap(text, 27)) {
          line(row, y, who ? '#e7fbff' : '#b9cbdb', 27)
          y += 32
        }
        y += 8
      }
      line('A   ' + page.next + '      /      B   VR verlassen', 480, '#ffad65', 30)
    } else if (menu && this.map && connected && s.status === 'playing') {
      line('KARTE   /   ' + (world.room(p.p)?.name ?? 'Tunnel'), 48, '#ff9944')
      const rooms = s.level.rooms.filter((r) => s.visited.includes(r.id))
      const scale = 155 / Math.max(24, ...rooms.map((r) => new Vector3(...r.at).distanceTo(p.p)))
      const project = (v: Vector3) =>
        v
          .sub(p.p)
          .applyAxisAngle(new Vector3(0, 1, 0), this.angle)
          .applyAxisAngle(new Vector3(1, 0, 0), 0.8)
          .multiplyScalar(scale)
      const points = new Map(rooms.map((r) => [r.id, project(new Vector3(...r.at))]))
      c.save()
      c.translate(512, 250)
      c.scale(1, -1)
      c.lineWidth = 4
      s.level.links.forEach((link, i) => {
        const a = points.get(link.a),
          b = points.get(link.b)
        if (!a || !b) return
        c.strokeStyle = s.doors[i].unlocked ? '#59a8cd' : '#ff9d47'
        c.beginPath()
        c.moveTo(a.x, a.y)
        c.lineTo(b.x, b.y)
        c.stroke()
      })
      for (const room of rooms) {
        const a = points.get(room.id)!
        c.fillStyle = room.secret ? '#ba83ff' : '#83f8ff'
        c.fillRect(a.x - 6, a.y - 6, 12, 12)
      }
      const aim = project(new Vector3(0, 0, -1).applyQuaternion(p.q).add(p.p)).normalize()
      c.fillStyle = '#ff9944'
      c.rotate(Math.atan2(aim.y, aim.x))
      c.beginPath()
      c.moveTo(16, 0)
      c.lineTo(-9, 9)
      c.lineTo(-9, -9)
      c.fill()
      c.restore()
      line('Linker Stick drehen   ·   Rechter Stickdruck zurück', 456)
    } else if (menu) {
      const victory = s.status === 'won'
      line(
        victory
          ? s.level.next
            ? 'MISSION ERFÜLLT'
            : 'KAMPAGNE ABGESCHLOSSEN'
          : s.status === 'dead'
            ? 'SCHIFF ZERSTÖRT'
            : 'FALKE 07   /   FLUGPAUSE',
        58,
        '#ff9944',
        40,
      )
      line(s.level.name + '   ·   ' + s.score + ' Punkte   ·   ' + s.kills + ' Abschüsse', 107)
      if (!connected) line('Beide Touch-Controller aktivieren', 184, '#ffad65')
      else if (s.status === 'playing') {
        line('Links fliegen   ·   Rechts zielen   ·   X / Y rollen', 172)
        line('Griffe ↓ / ↑   ·   Beide Griffe für Boost', 218)
        line('Trigger feuern   ·   A bedienen   ·   B Raketenwahl', 264)
        line('Rechter Stickdruck   ·   Jetzt Karte, im Flug Waffenwahl', 310)
        line('X zentrieren   ·   Y Komfort ' + (comfort ? 'AN' : 'AUS'), 372, '#76edff')
      } else wrap(s.level.description, 31).forEach((row, i) => line(row, 200 + i * 40))
      const action =
        paused && s.status === 'playing'
          ? 'Weiter'
          : victory
            ? s.level.next
              ? 'Nächste Mission'
              : 'Abspann im Browser'
            : 'Kontrollpunkt'
      line('A   ' + action + '      /      B   VR verlassen', 460, '#ffad65', 36)
    } else {
      const goal = target(s)
      const objective = s.items.find((t) => t.p === goal)
      const title =
        objective?.type === 'red'
          ? 'Rote Karte suchen'
          : objective?.type === 'blue'
            ? 'Blaue Karte suchen'
            : objective?.objective ||
              s.enemies.find((e) => e.p === goal)?.objective ||
              objectives(s)[0] ||
              'Zum Ausgang'
      line(
        title +
          '   ·   ' +
          Math.round(goal.distanceTo(p.p)) +
          ' m' +
          (s.escape ? '   ·   ' + Math.ceil(s.escape) + ' s' : ''),
        44,
        '#ffc075',
      )
      const d = this.point
        .copy(world.route(p.p, goal, s.doors))
        .sub(p.p)
        .applyQuaternion(this.inverse.copy(p.q).invert())
      const angle = Math.atan2(-d.y, d.x)
      const dist = d.z >= 0 ? 1 : Math.min(1, (Math.hypot(d.x, d.y) / -d.z) * 5)
      c.save()
      c.translate(512 + Math.cos(angle) * dist * 400, 256 + Math.sin(angle) * dist * 116)
      c.rotate(angle)
      if (dist < 0.08) c.globalAlpha = 0
      c.strokeStyle = '#ffae54'
      c.lineWidth = 5
      c.beginPath()
      c.moveTo(-10, -12)
      c.lineTo(7, 0)
      c.lineTo(-10, 12)
      c.stroke()
      c.restore()

      if (comms.current) {
        const { name, color } = speaker(comms.current.who)
        const rows = wrap(comms.current.text, 25)
        const top = 378 - rows.length * 29
        c.fillStyle = 'rgba(3,14,24,.78)'
        c.fillRect(20, top - 50, 984, rows.length * 29 + 52)
        c.fillStyle = color
        c.fillRect(20, top - 50, 6, rows.length * 29 + 52)
        line(name, top - 22, color, 22)
        rows.forEach((row, i) => line(row, top + 7 + i * 29, '#fff', 25))
      }
      line(s.hint.replace('[F]', '[A]') || (now < this.expiry ? this.notice : ''), 395, '#fff', 27)
      line(
        'Schild ' +
          Math.ceil(p.shield) +
          '   Hülle ' +
          Math.ceil(p.hull) +
          '   Schub ' +
          Math.ceil(p.boost) +
          '   Energie ' +
          Math.ceil(p.energy),
        448,
        p.hull < 30 ? '#ff754c' : '#80faff',
      )
      line(
        weapons[p.primary].name +
          (p.primary === 2 ? ' ' + p.ammo : '') +
          '   /   ' +
          weapons[p.secondary + 5].name +
          ' ' +
          p.rockets[p.secondary],
        492,
      )
    }
    if (monitor) {
      c.fillStyle = '#78ecff'
      c.font = 'bold 24px monospace'
      c.fillText(this.fps + ' FPS', 938, 94)
    }
    this.texture.needsUpdate = true
  }
  dispose() {
    this.cabin.dispose()
    this.sight.removeFromParent()
    this.sight.geometry.dispose()
    this.sight.material.dispose()
    this.panel.removeFromParent()
    this.seat.removeFromParent()
    this.texture.dispose()
    this.panel.material.dispose()
    this.panel.geometry.dispose()
  }
}
