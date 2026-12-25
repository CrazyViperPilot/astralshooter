import {
  Bone,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  MeshStandardMaterial,
  Skeleton,
  SkinnedMesh,
  Uint8BufferAttribute,
  Vector3,
} from 'three'
import type { Object3D } from 'three'

export type Point = [number, number, number]
/** Punkt einer Körperlinie mit halber Breite und halber Höhe. */
export type Rib = [x: number, y: number, z: number, wide: number, tall: number]

export interface Skin {
  /** Rückenfarbe */
  back: number
  /** Bauchfarbe, sonst wie der Rücken */
  belly?: number
  /** Farbe zur Spitze hin */
  tip?: number
  /** Leuchtstärke am Anfang und Ende */
  glow?: number
  glowTip?: number
  /** Anzahl überlappender Panzerringe */
  plates?: number
  /** Höhe der Panzerkanten */
  lip?: number
  /** Leuchtende Fugen zwischen den Panzerringen */
  seam?: number
  sides?: number
  steps?: number
}

export interface Joint {
  /** Ausschlag um die drei Achsen */
  swing: Point
  speed: number
  phase: number
  /** Zusätzliche Drehung, wenn der Gegner zum Schuss ausholt */
  flare: Point
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t

/** Gemeinsame Punkte aller Körperteile eines Gegners. */
class Mold {
  readonly position: number[] = []
  readonly normal: number[] = []
  readonly color: number[] = []
  readonly glow: number[] = []
  readonly bone: number[] = []
  readonly weight: number[] = []
  readonly index: number[] = []
  readonly bones: Bone[] = []

  constructor(readonly detail: number) {}
}

/**
 * Formt ein Wesen aus weichen Körpern und Häuten. Jeder Teil hängt an einem Knochen,
 * alle zusammen ergeben ein einziges Netz und damit einen einzigen Zeichenaufruf.
 */
export class Sculpt {
  readonly bone = new Bone()
  private readonly id: number

  constructor(
    detail: number | Mold = 1,
    name = 'body',
    private readonly origin = new Vector3(),
  ) {
    this.mold = typeof detail === 'number' ? new Mold(detail) : detail
    this.bone.name = name
    this.id = this.mold.bones.push(this.bone) - 1
  }

  private readonly mold: Mold

  /** Beweglicher Teil. Seine Formen werden weiter in Körperkoordinaten angegeben. */
  joint(pivot: Point, joint: Partial<Joint>, name = 'joint'): Sculpt {
    const child = this.part(name, pivot)
    child.bone.userData.joint = {
      swing: joint.swing ?? [0, 0, 0],
      speed: joint.speed ?? 2,
      phase: joint.phase ?? 0,
      flare: joint.flare ?? [0, 0, 0],
    } satisfies Joint
    return child
  }

  part(name: string, pivot: Point = [0, 0, 0]): Sculpt {
    const origin = new Vector3(...pivot)
    const child = new Sculpt(this.mold, name, origin)
    child.bone.position.copy(origin).sub(this.origin)
    this.bone.add(child.bone)
    return child
  }

  private get size() {
    return this.mold.glow.length
  }

  private count(sides: number) {
    return Math.max(5, Math.round(sides * this.mold.detail))
  }

  /** `reach` verteilt den Punkt weich auf eine Kette von Knochen (0 Anfang, 1 Ende). */
  private push(p: Vector3, n: Vector3, color: Color, glow: number, chain?: Sculpt[], reach = 0) {
    const { mold } = this
    mold.position.push(p.x, p.y, p.z)
    mold.normal.push(n.x, n.y, n.z)
    mold.color.push(color.r, color.g, color.b)
    mold.glow.push(glow)
    if (!chain) {
      mold.bone.push(this.id, 0, 0, 0)
      mold.weight.push(1, 0, 0, 0)
      return
    }
    const at = Math.max(0, Math.min(chain.length - 1, reach * chain.length - 0.5))
    const first = Math.min(chain.length - 1, Math.floor(at))
    const second = Math.min(chain.length - 1, first + 1)
    const f = at - first
    mold.bone.push(chain[first].id, chain[second].id, 0, 0)
    mold.weight.push(1 - f, f, 0, 0)
  }

  private weave(start: number, rows: number, columns: number) {
    const row = columns + 1
    for (let i = 0; i < rows; i++)
      for (let j = 0; j < columns; j++) {
        const a = start + i * row + j
        this.mold.index.push(a, a + row, a + 1, a + 1, a + row, a + row + 1)
      }
  }

  /** Geschlossener Körper mit elliptischem Querschnitt entlang einer weichen Linie. */
  sweep(ribs: Rib[], skin: Skin, chain?: Sculpt[]): this {
    const curve = new CatmullRomCurve3(
      ribs.map(([x, y, z]) => new Vector3(x, y, z)),
      false,
      'centripetal',
    )
    const plates = skin.plates ?? 0
    const sides = this.count(skin.sides ?? 12)
    const spans: number[] = []
    // An den Panzerkanten liegen die Ringe dichter, damit sie scharf bleiben.
    if (plates)
      for (let k = 0; k < plates; k++)
        for (const s of [0, 0.12, 0.45, 0.8, 0.94]) spans.push((k + s) / plates)
    else {
      const count = skin.steps ?? Math.max(6, (ribs.length - 1) * 3)
      for (let k = 0; k < count; k++) spans.push(k / count)
    }
    spans.push(1)
    const steps = spans.length - 1
    const lip = skin.lip ?? 0.12
    const seam = skin.seam === undefined ? undefined : new Color(skin.seam)
    const back = new Color(skin.back)
    const belly = new Color(skin.belly ?? skin.back).lerp(back, 0.34)
    const tip = skin.tip === undefined ? undefined : new Color(skin.tip)
    const color = new Color()
    const tangent = new Vector3()
    const right = new Vector3(1, 0, 0)
    const up = new Vector3()
    const before = new Vector3(1, 0, 0)
    const rings: {
      p: Vector3
      right: Vector3
      up: Vector3
      w: number
      h: number
      t: number
      edge: number
    }[] = []
    for (let i = 0; i <= steps; i++) {
      const t = spans[i]
      const along = t * (ribs.length - 1)
      const a = Math.min(ribs.length - 2, Math.floor(along))
      const f = along - a
      const ease = f * f * (3 - 2 * f)
      let w = mix(ribs[a][3], ribs[a + 1][3], ease)
      let h = mix(ribs[a][4], ribs[a + 1][4], ease)
      let edge = 0
      if (plates) {
        // Jeder Ring schwillt an und fällt an der Kante unter den nächsten.
        const s = i === steps ? 1 : [0, 0.12, 0.45, 0.8, 0.94][i % 5]
        const swell = lip * ([-0.9, 0.05, 0.5, 0.9, -0.85, -0.9][i === steps ? 5 : i % 5] ?? 0)
        edge = s < 0.05 || s > 0.9 ? 1 : 0
        w *= 1 + swell
        h *= 1 + swell
      }
      curve.getTangent(t, tangent)
      up.set(0, 1, 0)
      right.crossVectors(tangent, up)
      if (right.lengthSq() < 0.03) right.copy(before)
      right.addScaledVector(tangent, -right.dot(tangent)).normalize()
      if (i && right.dot(before) < 0) right.negate()
      before.copy(right)
      up.crossVectors(right, tangent).normalize()
      rings.push({ p: curve.getPoint(t), right: right.clone(), up: up.clone(), w, h, t, edge })
    }
    const start = this.size
    const p = new Vector3()
    const n = new Vector3()
    rings.forEach((ring, i) => {
      const last = rings[Math.max(0, i - 1)]
      const next = rings[Math.min(steps, i + 1)]
      const length = Math.max(1e-4, next.p.distanceTo(last.p))
      const slope = (next.w + next.h - last.w - last.h) / 2 / length
      tangent.crossVectors(ring.up, ring.right)
      if (tangent.dot(p.copy(next.p).sub(last.p)) < 0) tangent.negate()
      for (let j = 0; j <= sides; j++) {
        const angle = (j / sides) * Math.PI * 2
        const c = Math.cos(angle)
        const s = Math.sin(angle)
        p.copy(ring.p)
          .addScaledVector(ring.right, c * ring.w)
          .addScaledVector(ring.up, s * ring.h)
        n.copy(ring.right)
          .multiplyScalar(c * Math.max(ring.h, 1e-3))
          .addScaledVector(ring.up, s * Math.max(ring.w, 1e-3))
          .normalize()
          .addScaledVector(tangent, -Math.max(-2.5, Math.min(2.5, slope)))
          .normalize()
        color.copy(belly).lerp(back, Math.max(0, Math.min(1, (n.y + 0.35) * 1.15)))
        if (tip) color.lerp(tip, ring.t ** 1.6)
        let shine = mix(skin.glow ?? 0, skin.glowTip ?? skin.glow ?? 0, ring.t)
        if (ring.edge && seam && i && i < steps) {
          color.copy(seam)
          shine = 1.9
        } else if (ring.edge) color.multiplyScalar(0.12)
        this.push(p, n, color, shine, chain, ring.t)
      }
    })
    this.weave(start, steps, sides)
    return this
  }

  /** Glatte Kugel oder Ellipse, etwa für Augen und Kapseln. */
  orb(at: Point, size: number | Point, color: number, glow = 0, facets = 10): this {
    const detail = this.count(facets)
    const [w, h, d] = typeof size === 'number' ? [size, size, size] : size
    const tone = new Color(color)
    const start = this.size
    const p = new Vector3()
    const n = new Vector3()
    const rows = Math.max(5, Math.round(detail * 0.7))
    for (let i = 0; i <= rows; i++) {
      const theta = (i / rows) * Math.PI
      for (let j = 0; j <= detail; j++) {
        const phi = (-j / detail) * Math.PI * 2
        const x = Math.sin(theta) * Math.cos(phi)
        const y = Math.cos(theta)
        const z = Math.sin(theta) * Math.sin(phi)
        p.set(at[0] + x * w, at[1] + y * h, at[2] + z * d)
        n.set(x / w, y / h, z / d).normalize()
        this.push(p, n, tone, glow)
      }
    }
    this.weave(start, rows, detail)
    return this
  }

  /** Kantiger Quader mit halben Maßen, um die Z-Achse gedreht. Für alles, was gebaut statt gewachsen ist. */
  block(at: Point, half: Point, color: number, glow = 0, turn = 0): this {
    const tone = new Color(color)
    const shade = new Color()
    const spin = (v: Vector3) => {
      const { x, y } = v
      return v.set(x * Math.cos(turn) - y * Math.sin(turn), x * Math.sin(turn) + y * Math.cos(turn), v.z)
    }
    const p = new Vector3()
    const n = new Vector3()
    const u = new Vector3()
    const v = new Vector3()
    for (let axis = 0; axis < 3; axis++)
      for (const sign of [-1, 1]) {
        n.set(0, 0, 0).setComponent(axis, sign)
        u.set(0, 0, 0).setComponent((axis + 1) % 3, 1)
        v.crossVectors(n, u)
        const start = this.size
        for (let i = 0; i < 4; i++) {
          p.copy(n)
            .addScaledVector(u, i % 2 ? 1 : -1)
            .addScaledVector(v, i > 1 ? 1 : -1)
          p.set(p.x * half[0], p.y * half[1], p.z * half[2])
          spin(p).add(new Vector3(...at))
          shade.copy(tone).multiplyScalar(glow ? 1 : 0.82 + 0.18 * (i > 1 ? 1 : 0))
          this.push(p, spin(n.clone()), shade, glow)
        }
        this.mold.index.push(start, start + 1, start + 2, start + 2, start + 1, start + 3)
      }
    return this
  }

  /** Auge aus dunkler Fassung, leuchtender Iris und hellem Kern. Blickt nach -Z. */
  eye(at: Point, size: number, color: number, power = 1.5): this {
    const [x, y, z] = at
    this.orb([x, y, z + size * 0.25], [size * 1.32, size * 1.2, size * 0.95], 0x10151b, 0, 16)
    this.orb([x, y, z - size * 0.3], [size * 0.92, size * 0.84, size * 0.62], color, power, 16)
    this.orb([x, y, z - size * 0.78], [size * 0.3, size * 0.42, size * 0.22], 0xffffff, power * 1.5, 8)
    return this
  }

  /** Gespannte Haut zwischen Fingern gleicher Punktzahl. */
  membrane(fingers: Point[][], root: number, edge: number, glow = 0.5, chain?: Sculpt[]): this {
    const curves = fingers.map((points) => new CatmullRomCurve3(points.map((p) => new Vector3(...p))))
    const steps = chain ? 10 : 6
    const inner = new Color(root)
    const outer = new Color(edge)
    const color = new Color()
    const start = this.size
    const n = new Vector3()
    const columns = (curves.length - 1) * 3
    const at = (i: number, j: number) => {
      const t = i / steps
      const f = (j / columns) * (curves.length - 1)
      const a = Math.min(curves.length - 2, Math.floor(f))
      const between = f - a
      const first = curves[a].getPoint(t)
      const second = curves[a + 1].getPoint(t)
      // Zwischen den Fingern hängt die Haut leicht durch und zieht sich am Rand ein.
      const sag = Math.sin(between * Math.PI)
      const p = first.lerp(second, between)
      p.lerp(curves[a].getPoint(0), sag * t * t * 0.13)
      p.y -= sag * t * 0.05
      return { p, t, sag }
    }
    for (let i = 0; i <= steps; i++)
      for (let j = 0; j <= columns; j++) {
        const { p, t, sag } = at(i, j)
        const u = at(Math.min(steps, i + 1), j).p.sub(at(Math.max(0, i - 1), j).p)
        const v = at(i, Math.min(columns, j + 1)).p.sub(at(i, Math.max(0, j - 1)).p)
        n.crossVectors(u, v)
        if (n.y < 0) n.negate()
        if (n.lengthSq() < 1e-9) n.set(0, 1, 0)
        n.normalize()
        color.copy(inner).lerp(outer, t ** 1.4)
        this.push(p, n, color, glow * (t ** 3 * 0.8 + (1 - sag) * 0.12), chain, t)
      }
    this.weave(start, steps, columns)
    return this
  }

  /** Fügt alle Formen zu einem Netz mit Skelett zusammen. */
  finish(material: MeshStandardMaterial): Group {
    const { mold } = this
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new Float32BufferAttribute(mold.position, 3))
    geometry.setAttribute('normal', new Float32BufferAttribute(mold.normal, 3))
    geometry.setAttribute('color', new Float32BufferAttribute(mold.color, 3))
    geometry.setAttribute('glow', new Float32BufferAttribute(mold.glow, 1))
    geometry.setAttribute('skinIndex', new Uint8BufferAttribute(mold.bone, 4))
    geometry.setAttribute('skinWeight', new Float32BufferAttribute(mold.weight, 4))
    geometry.setIndex(mold.index)
    geometry.computeBoundingSphere()
    const mesh = new SkinnedMesh(geometry, material)
    // Welche Gegner sichtbar sind, entscheidet schon die Raumprüfung.
    mesh.frustumCulled = false
    const group = new Group()
    group.add(mesh, this.bone)
    group.updateMatrixWorld(true)
    mesh.bind(new Skeleton(mold.bones))
    return group
  }
}

export interface Hide {
  material: MeshStandardMaterial
  rim: { value: Color }
  /** 0 unversehrt bis 1 fast zerstört */
  damage: { value: number }
  /** Aufladung vor dem Schuss */
  charge: { value: number }
  time: { value: number }
}

/** Chitinpanzer mit Randlicht, Leuchtorganen und aufbrechenden Schäden. */
export function creatureHide(rimColor: number, fine = true): Hide {
  const material = new MeshStandardMaterial({
    vertexColors: true,
    metalness: 0.3,
    roughness: 0.52,
    side: DoubleSide,
    // Getarnt zählt nur die vorderste Fläche, sonst addieren sich die Schichten.
    forceSinglePass: true,
  })
  const hide: Hide = {
    material,
    rim: { value: new Color(rimColor) },
    damage: { value: 0 },
    charge: { value: 0 },
    time: { value: 0 },
  }
  material.customProgramCacheKey = () => `creature-${fine}`
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      hideRim: hide.rim,
      hideDamage: hide.damage,
      hideCharge: hide.charge,
      hideTime: hide.time,
    })
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute float glow;\nvarying float hideGlow;\nvarying vec3 hideP;',
      )
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nhideGlow = glow;\nhideP = position;')
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying float hideGlow;
        varying vec3 hideP;
        uniform vec3 hideRim;
        uniform float hideDamage;
        uniform float hideCharge;
        uniform float hideTime;
        // Feine Poren und Wachstumslinien des Panzers.
        float hideRelief(vec3 p) {
          p *= 23.0;
          return 0.011 * (sin(p.x + 1.3 * sin(p.z * 0.8)) * sin(p.z * 1.3 + 1.1 * sin(p.y)) + 0.7 * sin(p.y * 1.4 + p.x * 0.6));
        }`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec3 hideQ = hideP * 5.2;
        float hideGrain = sin(hideQ.x * 2.1 + 1.6 * sin(hideQ.z * 1.7)) * sin(hideQ.y * 2.6 + 1.4 * sin(hideQ.x * 1.9 + hideQ.z));
        diffuseColor.rgb *= (0.82 + 0.34 * hideGrain) * (1.0 - 0.8 * min(1.0, hideGlow));
        float hideLine = abs(sin(hideQ.x * 1.3 + 2.0 * sin(hideQ.y * 1.1 + hideQ.z * 0.7)) + 0.6 * sin(hideQ.z * 1.9 + 1.7 * sin(hideQ.x * 0.9)));
        float hideBurn = smoothstep(0.75 - hideDamage * 0.9, 1.15 - hideDamage * 0.7, 0.5 + 0.5 * hideGrain) * step(0.02, hideDamage);
        float hideCrack = (1.0 - smoothstep(0.0, 0.03 + 0.13 * hideDamage, hideLine)) * smoothstep(-0.35, 0.3, hideGrain) * smoothstep(0.12, 0.45, hideDamage);
        diffuseColor.rgb *= 1.0 - 0.72 * hideBurn * (1.0 - min(1.0, hideGlow));`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        fine
          ? `#include <normal_fragment_maps>
        float hideSoft = 1.0 - min(1.0, hideGlow);
        float hideFlat = hideRelief(hideP);
        float hideX = (hideRelief(hideP + dFdx(hideP)) - hideFlat) * hideSoft;
        float hideY = (hideRelief(hideP + dFdy(hideP)) - hideFlat) * hideSoft;
        vec3 hideU = dFdx(-vViewPosition);
        vec3 hideV = dFdy(-vViewPosition);
        vec3 hideA = cross(hideV, normal);
        vec3 hideB = cross(normal, hideU);
        float hideDet = dot(hideU, hideA) * faceDirection;
        vec3 hideSlope = sign(hideDet) * (hideX * hideA + hideY * hideB);
        normal = normalize(abs(hideDet) * normal - hideSlope);`
          : '#include <normal_fragment_maps>',
      )
      .replace(
        '#include <emissivemap_fragment>',
        `float hidePulse = 0.86 + 0.14 * sin(hideTime * 4.0 + hideP.z * 3.0);
        totalEmissiveRadiance += vColor.rgb * hideGlow * hidePulse * (1.0 + 0.9 * hideCharge);
        float hideView = min(1.0, abs(dot(normal, normalize(vViewPosition))));
        // Eigenlicht zur Kamera hin hält die Zeichnung auch in dunklen Räumen lesbar.
        totalEmissiveRadiance += diffuseColor.rgb * (0.08 + 0.24 * hideView * hideView);
        float hideEdge = pow(1.0 - hideView, 3.4);
        totalEmissiveRadiance += hideRim * hideEdge * (0.62 + 0.5 * hideCharge);
        totalEmissiveRadiance += vec3(1.0, 0.32, 0.06) * hideCrack * (1.6 + 0.8 * sin(hideTime * 13.0 + hideP.x * 9.0));`,
      )
  }
  return hide
}

/** Bewegt alle Gelenke eines Gegners. */
export function flex(joints: Object3D[], time: number, tempo: number, effort: number, flare: number) {
  for (const object of joints) {
    const { swing, speed, phase, flare: spread } = object.userData.joint as Joint
    const wave = Math.sin(time * speed * tempo + phase) * effort
    object.rotation.set(
      swing[0] * wave + spread[0] * flare,
      swing[1] * wave + spread[1] * flare,
      swing[2] * wave + spread[2] * flare,
    )
  }
}
