import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  DynamicDrawUsage,
  Group,
  Line,
  LineBasicMaterial,
  Mesh,
  MeshBasicMaterial,
  Points,
  PointLight,
  Scene,
  ShaderMaterial,
  TorusGeometry,
  Vector3,
  type PerspectiveCamera,
} from 'three'
import { kinds, type FX, type Settings, type State } from '../../core/types'
import { enemyColors } from './enemies'
import { hostileColors, shotColors } from './weapons'

const maximum = 720
const vertices = 12

type Particle = {
  p: Vector3
  v: Vector3
  color: Color
  life: number
  total: number
  size: number
  style: number
}
type Ring = {
  mesh: Mesh<TorusGeometry, MeshBasicMaterial>
  life: number
  total: number
  radius: number
  spread: number
}
type Arc = {
  line: Line<BufferGeometry, LineBasicMaterial>
  from: Vector3
  to: Vector3
  life: number
}
type Flash = { light: PointLight; life: number; total: number; strength: number }
type Blast = { p: Vector3; color: number; life: number; bursts: number }

const vertex = `
  attribute vec3 tint;
  attribute float strength;
  attribute float radius;
  attribute float style;
  uniform float viewport;
  varying vec4 vTint;
  varying float vStyle;
  void main() {
    vec4 view = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * view;
    gl_PointSize = clamp(radius * viewport * projectionMatrix[1][1] / max(0.12, -view.z), 1.0, 153.0);
    vTint = vec4(tint, strength);
    vStyle = style;
  }
`
const fragment = `
  precision highp float;
  varying vec4 vTint;
  varying float vStyle;
  void main() {
    vec2 center = gl_PointCoord * 2.0 - 1.0;
    float r = length(center);
    float falloff = max(0.0, 1.0 - r);
    float alpha = vTint.a;
    vec3 col = vTint.rgb;
    if (vStyle < 0.5) {
      alpha *= pow(falloff, 1.15);
      col = mix(col, vec3(1.0, 1.0, .86), pow(falloff, 5.0) * .75);
    } else if (vStyle < 1.5) {
      alpha *= pow(falloff, 2.2);
      alpha *= .86 + .14 * sin(center.x * 8.0 + center.y * 6.0);
    } else if (vStyle < 2.5) {
      alpha *= smoothstep(.89, .30, abs(center.x) + abs(center.y));
    } else {
      alpha *= pow(falloff, 2.9);
      col *= 1.3;
    }
    if (alpha < .008) discard;
    gl_FragColor = vec4(col, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

export class Effects {
  readonly root = new Group()
  private readonly pool: Particle[] = []
  private readonly rings: Ring[] = []
  private readonly arcs: Arc[] = []
  private readonly flashes: Flash[] = []
  private readonly blasts: Blast[] = []
  private readonly geometry = new BufferGeometry()
  private readonly pointMaterial = new ShaderMaterial({
    uniforms: { viewport: { value: 420 } },
    vertexShader: vertex,
    fragmentShader: fragment,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
  })
  private readonly positions = new Float32Array(maximum * 3)
  private readonly colors = new Float32Array(maximum * 3)
  private readonly alpha = new Float32Array(maximum)
  private readonly radii = new Float32Array(maximum)
  private readonly styles = new Float32Array(maximum)
  private readonly temp = new Vector3()
  private readonly motion = new Vector3()
  private cursor = 0
  private nextRing = 0
  private nextArc = 0
  private nextFlash = 0
  private trailTime = 0
  private dustTime = 0
  count = 0

  constructor(
    scene: Scene,
    camera: PerspectiveCamera,
    private readonly options: Settings,
  ) {
    scene.add(this.root)
    for (let i = 0; i < maximum; i++)
      this.pool.push({
        p: new Vector3(),
        v: new Vector3(),
        color: new Color(),
        life: 0,
        total: 1,
        size: 0,
        style: 0,
      })
    for (const [name, values, width] of [
      ['position', this.positions, 3],
      ['tint', this.colors, 3],
      ['strength', this.alpha, 1],
      ['radius', this.radii, 1],
      ['style', this.styles, 1],
    ] as const)
      this.geometry.setAttribute(name, new BufferAttribute(values, width).setUsage(DynamicDrawUsage))
    this.geometry.setDrawRange(0, 0)
    const points = new Points(this.geometry, this.pointMaterial)
    points.frustumCulled = false
    points.renderOrder = 5
    points.onBeforeRender = (renderer) => {
      this.pointMaterial.uniforms.viewport.value = renderer.domElement.height * 0.5
    }
    this.root.add(points)
    const circle = new TorusGeometry(1, 0.018, 6, 40)
    for (let i = 0; i < 19; i++) {
      const material = new MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        toneMapped: false,
      })
      const mesh = new Mesh(circle, material)
      mesh.visible = false
      this.rings.push({ mesh, life: 0, total: 1, radius: 1, spread: 1 })
      this.root.add(mesh)
    }
    for (let i = 0; i < 8; i++) {
      const geometry = new BufferGeometry()
      geometry.setAttribute(
        'position',
        new BufferAttribute(new Float32Array(vertices * 3), 3).setUsage(DynamicDrawUsage),
      )
      const line = new Line(
        geometry,
        new LineBasicMaterial({
          color: 0xb6b8ff,
          transparent: true,
          depthWrite: false,
          blending: AdditiveBlending,
          toneMapped: false,
        }),
      )
      line.frustumCulled = false
      line.visible = false
      this.arcs.push({ line, from: new Vector3(), to: new Vector3(), life: 0 })
      this.root.add(line)
    }
    for (let i = 0; i < (options.quality < 2 ? 2 : 4); i++) {
      const light = new PointLight(0xffffff, 0, 6, 1.8)
      this.flashes.push({ light, life: 0, total: 1, strength: 0 })
      this.root.add(light)
    }
    for (let i = 0; i < 4; i++) this.blasts.push({ p: new Vector3(), color: 0xff9a5d, life: 0, bursts: 0 })
    this.view = camera
  }

  private readonly view: PerspectiveCamera

  private spawn(p: Vector3, color: number, style: number, size: number, life: number, speed: number) {
    const particle = this.pool[this.cursor]
    this.cursor = (this.cursor + 1) % maximum
    particle.p.copy(p)
    particle.v
      .set(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1)
      .normalize()
      .multiplyScalar(speed)
    particle.color.setHex(color)
    particle.style = style
    particle.size = size
    particle.life = life
    particle.total = life
    return particle
  }

  private scatter(p: Vector3, color: number, total: number, power: number, style = 0) {
    const count = Math.ceil(total * this.options.particles)
    for (let i = 0; i < count; i++) {
      const scale = 0.42 + Math.random() * 0.92
      this.spawn(
        p,
        color,
        style,
        (style === 1 ? 0.79 : style === 2 ? 0.093 : 0.15) * scale * power,
        (style === 1 ? 0.84 : 0.37) * scale,
        (style === 1 ? 2.6 : 8.3) * scale * power,
      )
    }
  }

  private ring(p: Vector3, color: number, radius: number, spread: number, total: number, facing = false) {
    const ring = this.rings[this.nextRing]
    this.nextRing = (this.nextRing + 1) % this.rings.length
    ring.mesh.position.copy(p)
    ring.mesh.scale.setScalar(radius)
    if (facing) ring.mesh.quaternion.copy(this.view.quaternion)
    else ring.mesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, 0)
    ring.mesh.material.color.setHex(color)
    ring.mesh.material.opacity = 0.78
    ring.mesh.visible = true
    ring.total = total
    ring.life = total
    ring.radius = radius
    ring.spread = spread
  }

  private sparkLight(p: Vector3, color: number, strength: number, life: number, reach: number) {
    const flash = this.flashes[this.nextFlash]
    this.nextFlash = (this.nextFlash + 1) % this.flashes.length
    flash.light.position.copy(p)
    flash.light.color.setHex(color)
    flash.light.distance = reach
    flash.light.intensity = strength
    flash.life = life
    flash.total = life
    flash.strength = strength
  }

  private burst(p: Vector3, color: number, power: number) {
    this.scatter(p, color, 19, power)
    this.scatter(p, 0xffe6aa, 10, power * 0.72)
    this.scatter(p, 0x7b4c3a, 11, power * 1.17, 1)
    this.scatter(p, 0xcb9266, 12, power, 2)
    this.ring(p, color, power * 0.22, power * 2.45, 0.35, true)
    this.sparkLight(p, color, 16 * power, 0.28, 8 * power)
    if (this.options.particles > 0) this.spawn(p, color, 3, power * 1.75, 0.29, 0)
  }

  private handle(event: FX) {
    const p = event.p
    if (!p) return
    const type = event.id ?? 0
    const color = shotColors[type] ?? 0x7fe3ff
    switch (event.type) {
      case 'fire':
      case 'enemyFire': {
        const hostile = event.type === 'enemyFire'
        const light = hostile ? (hostileColors[type] ?? color) : color
        const large = type === 4 || type === 8
        this.sparkLight(p, light, large ? 12 : type === 0 ? 8 : 4.5, large ? 0.19 : 0.084, large ? 9 : 5)
        this.scatter(p, light, large ? 12 : 4, large ? 1.08 : 0.5)
        if (this.options.particles > 0) this.spawn(p, light, 3, large ? 0.64 : 0.3, 0.105, 0)
        break
      }
      case 'charge':
        this.ring(p, color, 0.2, 0.63, 0.39, true)
        this.sparkLight(p, color, 3.8, 0.33, 5)
        break
      case 'impact':
        this.scatter(p, color, type === 2 ? 8 : 13, type === 2 ? 0.55 : 0.8)
        this.scatter(p, 0xf5ebca, 4, 0.63)
        this.sparkLight(p, color, 5.5, 0.123, 7)
        if (type !== 2) this.ring(p, color, 0.08, type === 3 ? 1.12 : 0.74, 0.165, true)
        break
      case 'explosion':
        this.burst(p, color, type === 8 ? 1.8 : type === 4 ? 1.35 : type === 7 ? 0.72 : 1)
        break
      case 'death': {
        const enemyColor = enemyColors[kinds[type]] ?? 0xff863b
        this.burst(p, enemyColor, type >= 8 ? 2.22 : type === 2 ? 1.24 : 0.96)
        if (type >= 8) {
          this.ring(p, 0xffe4b7, 0.42, 6.6, 0.65)
          this.ring(p, enemyColor, 0.52, 5.3, 0.73)
          const next = this.blasts.find((blast) => blast.bursts === 0)
          if (next) {
            next.p.copy(p)
            next.color = enemyColor
            next.bursts = 4
            next.life = 0.105
          }
        } else if (type === 4 || type === 5 || type === 7) {
          this.ring(p, enemyColor, 0.19, type === 4 ? 1.6 : 0.81, 0.38)
        }
        break
      }
      case 'hit':
        this.scatter(p, enemyColors[kinds[type]] ?? 0xff7c55, 6, 0.47)
        break
      case 'dead':
        this.burst(p, 0xff7c44, 2)
        break
      case 'hurt':
        this.scatter(p, 0x569bff, 7, 0.54)
        break
      case 'shieldBreak':
        this.ring(p, 0x5daaff, 0.72, 1.68, 0.44)
        this.scatter(p, 0x71bcff, 34, 0.91)
        this.sparkLight(p, 0x389dff, 8, 0.35, 7)
        break
      case 'lock':
        this.ring(p, 0x78edca, 0.36, 0.83, 0.31, true)
        break
      case 'arc': {
        if (!event.end) break
        const arc = this.arcs[this.nextArc]
        this.nextArc = (this.nextArc + 1) % this.arcs.length
        arc.from.copy(p)
        arc.to.copy(event.end)
        arc.life = 0.17
        arc.line.visible = true
        arc.line.material.opacity = 1
        this.sparkLight(p, 0x8981ff, 6, 0.15, 6)
        break
      }
      case 'boost':
        this.scatter(p, 0x79dfff, 21, 1)
        break
      case 'pickup':
      case 'checkpoint':
        this.scatter(p, 0x64ffb9, 14, 0.62)
        this.ring(p, 0x62ffc0, 0.15, 1.25, 0.4)
        break
      case 'alarm':
        this.ring(p, 0xff653e, 0.15, 2.1, 0.36)
        break
    }
  }

  update(state: State, dt: number) {
    for (const event of state.events) this.handle(event)
    const density = this.options.particles
    this.trailTime += dt
    if (this.trailTime >= 0.028 && density > 0) {
      this.trailTime %= 0.028
      let budget = 46
      for (const shot of state.shots) {
        const type = shot.type
        if (type === 0 || type === 2 || type === 9 || shot.age < 0.035 || budget-- < 0) continue
        if (Math.random() > density) continue
        this.motion.copy(shot.v).normalize()
        this.temp.copy(shot.p).addScaledVector(this.motion, -(type >= 5 ? 0.52 : 0.27))
        const smoke = type >= 5 && Math.random() < 0.61
        const color = (shot.hostile ? hostileColors : shotColors)[type]
        const scale = type === 4 || type === 8 ? 1.6 : type === 7 ? 0.62 : 1
        const particle = this.spawn(
          this.temp,
          smoke ? 0x695846 : color,
          smoke ? 1 : 0,
          (smoke ? 0.46 : 0.17) * scale,
          (smoke ? 0.48 : 0.19) * scale,
          smoke ? 1.1 : 1.65,
        )
        particle.v.addScaledVector(this.motion, -1.23)
      }
    }
    this.dustTime += dt * density
    if (this.dustTime > 0.051 && this.options.quality > 0) {
      this.dustTime %= 0.051
      this.temp.set((Math.random() - 0.5) * 18, (Math.random() - 0.5) * 12, -2 - Math.random() * 19)
      this.temp.applyQuaternion(state.player.q).add(state.player.p)
      this.spawn(this.temp, 0x6695a4, 1, 0.038, 1.3 + Math.random() * 1.7, 0.17)
    }
    for (const blast of this.blasts) {
      if (!blast.bursts) continue
      blast.life -= dt
      if (blast.life > 0) continue
      this.temp
        .set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5)
        .multiplyScalar(3.9)
        .add(blast.p)
      this.burst(this.temp, blast.bursts % 2 ? blast.color : 0xffbc66, 0.9 + blast.bursts * 0.19)
      blast.bursts--
      blast.life = 0.135 + Math.random() * 0.115
    }
    let count = 0
    for (const particle of this.pool) {
      if (particle.life <= 0) continue
      particle.life -= dt
      if (particle.life <= 0) continue
      const pct = particle.life / particle.total
      particle.p.addScaledVector(particle.v, dt)
      if (particle.style === 2) particle.v.y -= 4.6 * dt
      const offset = count * 3
      this.positions[offset] = particle.p.x
      this.positions[offset + 1] = particle.p.y
      this.positions[offset + 2] = particle.p.z
      this.colors[offset] = particle.color.r
      this.colors[offset + 1] = particle.color.g
      this.colors[offset + 2] = particle.color.b
      this.alpha[count] = pct * (particle.style === 1 ? 0.34 : 0.88)
      this.radii[count] = particle.size * (particle.style === 1 ? 1.7 - pct * 0.7 : 0.36 + pct * 0.64)
      this.styles[count] = particle.style
      count++
    }
    this.count = count
    this.geometry.setDrawRange(0, count)
    for (const attribute of Object.values(this.geometry.attributes)) attribute.needsUpdate = true
    for (const ring of this.rings) {
      if (ring.life <= 0) continue
      ring.life -= dt
      const fraction = Math.max(0, ring.life / ring.total)
      ring.mesh.visible = fraction > 0
      ring.mesh.scale.setScalar(ring.radius + ring.spread * (1 - fraction))
      ring.mesh.material.opacity = fraction * 0.72
    }
    for (const arc of this.arcs) {
      if (arc.life <= 0) continue
      arc.life -= dt
      arc.line.visible = arc.life > 0
      arc.line.material.opacity = Math.max(0, arc.life / 0.17)
      const attr = arc.line.geometry.getAttribute('position')
      for (let i = 0; i < vertices; i++) {
        const offset = i === 0 || i === vertices - 1 ? 0 : 0.31
        this.temp.lerpVectors(arc.from, arc.to, i / (vertices - 1))
        attr.setXYZ(
          i,
          this.temp.x + (Math.random() - 0.5) * offset,
          this.temp.y + (Math.random() - 0.5) * offset,
          this.temp.z + (Math.random() - 0.5) * offset,
        )
      }
      attr.needsUpdate = true
    }
    for (const flash of this.flashes) {
      flash.life = Math.max(0, flash.life - dt)
      flash.light.intensity = flash.strength * (flash.life / flash.total) ** 2
    }
  }
}
