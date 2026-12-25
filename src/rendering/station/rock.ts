import {
  Color,
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  MeshStandardMaterial,
  NoColorSpace,
  RepeatWrapping,
  RGBAFormat,
} from 'three'
import { hash, hash01, smoothstep } from '../../core/noise'

interface Look {
  low: string
  high: string
  /** Zweiter Farbton, der großflächig einsickert. */
  stain: string
  glow: string
  power: number
  /** Anteil des Leuchtens, der pulsiert. */
  pulse: number
  rough: number
  metal: number
  /** Schimmer an flach angesehenen Flächen. */
  rim: number
  scale: number
  bump: number
}

const looks: Look[] = [
  // Außenposten: blaugrauer Fels
  {
    low: '#2c3438',
    high: '#93a0a1',
    stain: '#4c6a68',
    glow: '#93ead9',
    power: 0.35,
    pulse: 0.2,
    rough: 0.93,
    metal: 0.02,
    rim: 0.05,
    scale: 9,
    bump: 2.6,
  },
  // Förderanlage: geschichteter Fels mit Erz
  {
    low: '#2a211d',
    high: '#c0a68c',
    stain: '#7a4f34',
    glow: '#ffab2e',
    power: 1.15,
    pulse: 0.15,
    rough: 0.92,
    metal: 0.04,
    rim: 0.05,
    scale: 10,
    bump: 3.4,
  },
  // Schmelzkern: Basalt mit Glutrissen
  {
    low: '#1a1617',
    high: '#5e5150',
    stain: '#4a2a22',
    glow: '#ff5316',
    power: 3.2,
    pulse: 0.35,
    rough: 0.86,
    metal: 0.08,
    rim: 0.06,
    scale: 15,
    bump: 1.9,
  },
  // Kryostation: blaues Eis
  {
    low: '#1c4a78',
    high: '#b9e0f2',
    stain: '#7fb8da',
    glow: '#4cbcff',
    power: 0.55,
    pulse: 0.1,
    rough: 0.36,
    metal: 0.02,
    rim: 0.42,
    scale: 15,
    bump: 1.3,
  },
  // Drohnennest: Harz, Waben und Adern
  {
    low: '#1d2413',
    high: '#7f8048',
    stain: '#6b4a2a',
    glow: '#a9f046',
    power: 1.35,
    pulse: 0.65,
    rough: 0.5,
    metal: 0.05,
    rim: 0.24,
    scale: 13,
    bump: 2.2,
  },
  // Singularität: dunkles Gewebe mit violetten Fäden
  {
    low: '#17112c',
    high: '#6d5f9c',
    stain: '#2f3f78',
    glow: '#dc4bff',
    power: 1.9,
    pulse: 0.6,
    rough: 0.44,
    metal: 0.22,
    rim: 0.34,
    scale: 15,
    bump: 1.9,
  },
  // Salzstock: helle Würfelkristalle mit rosigen Bändern
  {
    low: '#a4846f',
    high: '#fff4e6',
    stain: '#e6a886',
    glow: '#ffa23c',
    power: 0.7,
    pulse: 0.12,
    rough: 0.42,
    metal: 0.01,
    rim: 0.4,
    scale: 13,
    bump: 1.7,
  },
  // Hohe Warte: heller Verbundwerkstoff
  {
    low: '#59606a',
    high: '#e3e6e6',
    stain: '#a9b2b8',
    glow: '#ffc65c',
    power: 0.5,
    pulse: 0.2,
    rough: 0.6,
    metal: 0.2,
    rim: 0.12,
    scale: 11,
    bump: 1.2,
  },
]

const wrap = (value: number, period: number) => ((value % period) + period) % period
const ease = (t: number) => t * t * (3 - 2 * t)

/** Kachelbares Rauschen von 0 bis 1. */
function grain(u: number, v: number, period: number, seed: number): number {
  const x = u * period
  const y = v * period
  const i = Math.floor(x)
  const j = Math.floor(y)
  const a = ease(x - i)
  const b = ease(y - j)
  const at = (p: number, q: number) => hash01(wrap(p, period), wrap(q, period), seed, 9)
  return (
    (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b
  )
}

function fractal(u: number, v: number, period: number, seed: number, octaves: number): number {
  let sum = 0
  let weight = 0.5
  for (let i = 0; i < octaves; i++) {
    sum += grain(u, v, period << i, seed + i) * weight
    weight *= 0.5
  }
  return sum / (1 - weight * 2)
}

/** Kachelbare Zellen: Abstand zur Zellgrenze und Zufallswert der Zelle. */
function cells(u: number, v: number, period: number, seed: number, jitter: number, out: number[]) {
  const x = u * period
  const y = v * period
  const i = Math.floor(x)
  const j = Math.floor(y)
  let first = 9
  let second = 9
  let id = 0
  for (let b = -1; b <= 1; b++)
    for (let a = -1; a <= 1; a++) {
      const h = hash(wrap(i + a, period), wrap(j + b, period), seed, 3)
      const row = wrap(j + b, 2) * 0.5
      const dx = i + a + row * (1 - jitter) + 0.25 + jitter * (((h & 1023) / 1023) * 0.8 - 0.15) - x
      const dy = j + b + 0.5 + jitter * ((((h >> 10) & 1023) / 1023) * 0.8 - 0.4) - y
      const d = Math.sqrt(dx * dx + dy * dy)
      if (d < first) {
        second = first
        first = d
        id = ((h >>> 20) & 1023) / 1023
      } else if (d < second) second = d
    }
  out[0] = second - first
  out[1] = id
  out[2] = first
}

/** Kachelbare Bruchflächen: Jede Zelle ist eine zufällig gekippte Ebene, wie bei gesprengtem Fels. */
function facets(u: number, v: number, period: number, seed: number, octaves: number): number {
  let sum = 0
  let weight = 0.5
  for (let octave = 0; octave < octaves; octave++) {
    const size = period << octave
    const x = u * size
    const y = v * size
    const i = Math.floor(x)
    const j = Math.floor(y)
    let best = -9
    for (let b = -1; b <= 1; b++)
      for (let a = -1; a <= 1; a++) {
        const h = hash(wrap(i + a, size), wrap(j + b, size), seed + octave, 5)
        const dx = x - (i + a + (h & 255) / 255)
        const dy = y - (j + b + ((h >> 8) & 255) / 255)
        const tilt = (((h >> 16) & 255) / 255) * Math.PI * 2
        // Die jeweils höchste Ebene gewinnt, dadurch entstehen scharfe Kanten.
        const plane = 0.55 + 0.34 * (dx * Math.cos(tilt) + dy * Math.sin(tilt)) - 0.42 * (dx * dx + dy * dy)
        best = Math.max(best, plane + ((h >>> 24) / 255) * 0.3)
      }
    sum += best * weight
    weight *= 0.5
  }
  return sum / (1 - weight * 2)
}

/** Höhe, Farbmischung und Leuchtmaske eines Punkts der kachelbaren Wandtextur. */
function relief(theme: number, u: number, v: number, out: Float32Array, cell: number[]) {
  const fine = fractal(u, v, 16, 50, 3)
  const bends = fractal(u, v, 4, 30, 3) - 0.5
  switch (theme) {
    case 1: {
      const rock = facets(u + bends * 0.03, v + bends * 0.03, 4, 13, 4)
      const band = Math.sin((v * 5 + bends * 1.3) * Math.PI * 2) * 0.5 + 0.5
      const line = Math.abs(fractal(u + bends * 0.06, v + 0.4, 3, 23, 4) - 0.5)
      const vein = 1 - smoothstep(0.004, 0.03, line)
      out[0] = rock * 1.05 + fine * 0.12 + band * 0.07
      out[1] = (rock - 0.35) * 1.05 + band * 0.12 + (fine - 0.5) * 0.35
      out[2] = vein * smoothstep(0.42, 0.62, fractal(u, v, 9, 29, 3))
      break
    }
    case 2: {
      cells(u + bends * 0.05, v + bends * 0.05, 6, 7, 1, cell)
      const crack = 1 - smoothstep(0.015, 0.11, cell[0])
      const plate = smoothstep(0, 0.3, cell[0])
      out[0] = plate * 0.55 + cell[1] * 0.25 + fine * 0.3
      out[1] = plate * 0.3 + cell[1] * 0.35 + fine * 0.42 - crack * 0.25
      out[2] = crack
      break
    }
    case 3: {
      const flow = fractal(u, v + bends * 0.05, 3, 11, 4)
      const line = Math.abs(fractal(u + bends * 0.08, v, 3, 19, 4) - 0.5)
      const crack = 1 - smoothstep(0, 0.02, line)
      const haze = 1 - smoothstep(0, 0.12, line)
      const frost = smoothstep(0.5, 0.72, fractal(u, v, 6, 41, 4))
      out[0] = flow * 0.8 + fine * 0.08 + frost * 0.1 - crack * 0.12
      out[1] = flow * 0.55 + haze * 0.24 + frost * 0.5 + crack * 0.25
      out[2] = (1 - smoothstep(0.25, 0.6, flow)) * (1 - frost)
      break
    }
    case 4: {
      cells(u + bends * 0.025, v + bends * 0.025, 8, 5, 0.32, cell)
      const wall = 1 - smoothstep(0.05, 0.26, cell[0])
      const pit = smoothstep(0.12, 0.6, cell[0])
      const vein = 1 - smoothstep(0, 0.035, Math.abs(fractal(u, v, 4, 61, 4) - 0.5))
      const filled = smoothstep(0.42, 0.5, cell[1])
      out[0] = wall * 0.62 + (filled ? 0.36 * (1 - cell[2]) : -pit * 0.3) + vein * 0.25 + fine * 0.14 + 0.2
      out[1] = wall * 0.55 + filled * 0.28 + fine * 0.3 + vein * 0.15
      out[2] = Math.max(vein * 0.9, filled * pit * smoothstep(0.86, 0.95, cell[1]) * 0.85)
      break
    }
    case 5: {
      const swirl = fractal(u + bends * 0.12, v - bends * 0.12, 4, 71, 4)
      const thread = 1 - smoothstep(0, 0.026, Math.abs(swirl - 0.5))
      const fibre = Math.abs(Math.sin((swirl * 9 + bends * 2) * Math.PI))
      const knot = smoothstep(0.62, 0.72, fractal(u, v, 7, 77, 3))
      out[0] = fibre * 0.42 + swirl * 0.4 + knot * 0.35 + fine * 0.1
      out[1] = fibre * 0.38 + swirl * 0.4 + fine * 0.2
      out[2] = Math.max(thread, knot * 0.35 * fibre)
      break
    }
    case 6: {
      // Würfelflächen in drei Größen, dazwischen klare Spaltflächen
      const p = u + bends * 0.012
      const q = v - bends * 0.012
      const step = (n: number, salt: number) =>
        hash01(wrap(Math.floor(p * n), n), wrap(Math.floor(q * n), n), salt, 21)
      const edge = (n: number) => {
        const a = Math.abs(p * n - Math.floor(p * n) - 0.5)
        const b = Math.abs(q * n - Math.floor(q * n) - 0.5)
        return smoothstep(0.42, 0.5, Math.max(a, b))
      }
      const band = Math.sin((v * 3 + bends * 1.6) * Math.PI * 2) * 0.5 + 0.5
      out[0] = step(5, 1) * 0.5 + step(11, 2) * 0.28 + step(23, 3) * 0.14 + fine * 0.08
      out[1] =
        0.46 + step(11, 2) * 0.22 + step(5, 1) * 0.16 + band * 0.18 - edge(5) * 0.16 + (fine - 0.5) * 0.2
      out[2] = band * band * step(23, 3) * smoothstep(0.55, 0.8, fractal(u, v, 5, 33, 3))
      break
    }
    default: {
      const rock = facets(u + bends * 0.03, v + bends * 0.03, 4, 43, 4)
      out[0] = rock * 1.1 + fine * 0.12
      out[1] = (rock - 0.35) * 1.1 + (fine - 0.5) * 0.4
      out[2] = 0
    }
  }
}

function wallTextures(theme: number, size: number, look: Look) {
  const heights = new Float32Array(size * size)
  const color = new Uint8Array(size * size * 4)
  const detail = new Uint8Array(size * size * 4)
  const low = new Color(look.low).convertLinearToSRGB()
  const high = new Color(look.high).convertLinearToSRGB()
  const sample = new Float32Array(3)
  const cell = [0, 0, 0]
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = y * size + x
      relief(theme, x / size, y / size, sample, cell)
      heights[i] = sample[0]
      const mix = Math.max(0, Math.min(1, sample[1]))
      color[i * 4] = (low.r + (high.r - low.r) * mix) * 255
      color[i * 4 + 1] = (low.g + (high.g - low.g) * mix) * 255
      color[i * 4 + 2] = (low.b + (high.b - low.b) * mix) * 255
      color[i * 4 + 3] = Math.max(0, Math.min(1, sample[2])) * 255
    }
  const strength = (look.bump * size) / 34
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = y * size + x
      const dx =
        (heights[y * size + ((x + 1) % size)] - heights[y * size + ((x + size - 1) % size)]) * strength
      const dy =
        (heights[((y + 1) % size) * size + x] - heights[((y + size - 1) % size) * size + x]) * strength
      const length = Math.sqrt(dx * dx + dy * dy + 1)
      detail[i * 4] = 127.5 - (dx / length) * 127
      detail[i * 4 + 1] = 127.5 - (dy / length) * 127
      detail[i * 4 + 2] = Math.max(0, Math.min(1, heights[i])) * 255
      detail[i * 4 + 3] = 255
    }
  return [color, detail].map((data) => {
    const map = new DataTexture(data, size, size, RGBAFormat)
    map.wrapS = map.wrapT = RepeatWrapping
    map.magFilter = LinearFilter
    map.minFilter = LinearMipmapLinearFilter
    map.generateMipmaps = true
    map.anisotropy = 4
    map.colorSpace = NoColorSpace
    map.needsUpdate = true
    return map
  })
}

/**
 * Wandmaterial für gewachsene Flächen. Die Textur wird aus drei Richtungen projiziert,
 * deshalb brauchen Höhlennetz und Bewuchs keine UV-Koordinaten.
 */
export class Rock {
  readonly material: MeshStandardMaterial
  readonly look: Look
  private readonly maps: DataTexture[]
  private readonly time = { value: 0 }
  private readonly alarm = { value: 0 }

  constructor(theme: number, quality: number) {
    const look = looks[theme] ?? looks[1]
    this.look = look
    this.maps = wallTextures(looks[theme] ? theme : 1, quality >= 2 ? 512 : 256, look)
    this.material = new MeshStandardMaterial({
      color: 0xffffff,
      roughness: look.rough,
      metalness: look.metal,
      vertexColors: true,
    })
    const detailed = quality > 0
    // Zweite, feinere Lage gegen verwaschene Flächen aus der Nähe.
    const fine = quality >= 2
    const uniforms = {
      rockColor: { value: this.maps[0] },
      rockDetail: { value: this.maps[1] },
      rockStain: { value: new Color(look.stain) },
      rockGlow: { value: new Color(look.glow).multiplyScalar(look.power) },
      rockTime: this.time,
      rockAlarm: this.alarm,
    }
    this.material.customProgramCacheKey = () => `rock-${theme}-${detailed}-${fine}`
    this.material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms)
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 rockP;\nvarying vec3 rockN;')
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          rockP = (modelMatrix * vec4(position, 1.0)).xyz;
          rockN = normalize(mat3(modelMatrix) * normal);`,
        )
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          varying vec3 rockP;
          varying vec3 rockN;
          uniform sampler2D rockColor;
          uniform sampler2D rockDetail;
          uniform vec3 rockStain;
          uniform vec3 rockGlow;
          uniform float rockTime;
          uniform float rockAlarm;
          vec3 rockWeight;
          vec4 rockTexel;
          float rockZone;
          float rockHeight;`,
        )
        .replace(
          '#include <map_fragment>',
          `vec3 rockQ = rockP * ${(1 / look.scale).toFixed(5)};
          rockWeight = pow(abs(normalize(rockN)), vec3(5.0));
          rockWeight /= rockWeight.x + rockWeight.y + rockWeight.z;
          rockTexel = texture2D(rockColor, rockQ.zy) * rockWeight.x
            + texture2D(rockColor, rockQ.xz) * rockWeight.y
            + texture2D(rockColor, rockQ.xy) * rockWeight.z;
          rockTexel.rgb *= rockTexel.rgb;
          rockZone = 0.5 + 0.25 * sin(rockP.x * 0.21 + 2.0 * sin(rockP.y * 0.17))
            + 0.25 * sin(rockP.z * 0.19 + 1.7 * sin(rockP.x * 0.13 + rockP.y * 0.11));
          diffuseColor.rgb *= mix(rockTexel.rgb, rockStain * (0.25 + 1.6 * dot(rockTexel.rgb, vec3(0.333))), rockZone * 0.62);
          diffuseColor.rgb *= vColor.r * (0.62 + 0.55 * rockZone);`,
        )
        .replace(
          '#include <normal_fragment_maps>',
          detailed
            ? `vec3 rockA = texture2D(rockDetail, rockQ.zy).xyz;
          vec3 rockB = texture2D(rockDetail, rockQ.xz).xyz;
          vec3 rockC = texture2D(rockDetail, rockQ.xy).xyz;
          rockHeight = dot(rockWeight, vec3(rockA.z, rockB.z, rockC.z));
          vec3 rockBend = vec3(0.0, rockA.y - 0.5, rockA.x - 0.5) * rockWeight.x
            + vec3(rockB.x - 0.5, 0.0, rockB.y - 0.5) * rockWeight.y
            + vec3(rockC.x - 0.5, rockC.y - 0.5, 0.0) * rockWeight.z;
${
  fine
    ? `vec3 rockF = rockQ * 4.3 + 0.37;
          vec3 fineA = texture2D(rockDetail, rockF.zy).xyz;
          vec3 fineB = texture2D(rockDetail, rockF.xz).xyz;
          vec3 fineC = texture2D(rockDetail, rockF.xy).xyz;
          rockHeight = mix(rockHeight, dot(rockWeight, vec3(fineA.z, fineB.z, fineC.z)), 0.4);
          rockBend += 0.5 * (vec3(0.0, fineA.y - 0.5, fineA.x - 0.5) * rockWeight.x
            + vec3(fineB.x - 0.5, 0.0, fineB.y - 0.5) * rockWeight.y
            + vec3(fineC.x - 0.5, fineC.y - 0.5, 0.0) * rockWeight.z);`
    : ''
}
          normal = normalize((viewMatrix * vec4(normalize(normalize(rockN) + rockBend * 2.1), 0.0)).xyz);
          diffuseColor.rgb *= 0.4 + 1.1 * rockHeight;
          roughnessFactor = clamp(roughnessFactor * (0.8 + 0.35 * rockHeight), 0.08, 1.0);`
            : 'rockHeight = 0.5;',
        )
        .replace(
          '#include <emissivemap_fragment>',
          `float rockBeat = 1.0 - ${look.pulse.toFixed(2)} * (0.5 + 0.5 * sin(rockTime * 2.1 - rockP.x * 0.31 - rockP.z * 0.42 + rockP.y * 0.27));
          float rockLit = rockTexel.a * rockTexel.a * smoothstep(0.46, 0.86, rockZone + 0.3 * (rockTexel.g - 0.3));
          totalEmissiveRadiance += rockGlow * rockLit * rockBeat * (1.0 + rockAlarm);
          float rockEdge = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0);
          totalEmissiveRadiance += diffuseColor.rgb * rockEdge * ${look.rim.toFixed(2)};`,
        )
    }
  }

  update(time: number, alarm: boolean) {
    this.time.value = time
    this.alarm.value = alarm ? 0.6 + 0.6 * Math.sin(time * 8) : 0
  }

  dispose() {
    this.material.dispose()
    this.maps.forEach((map) => map.dispose())
  }
}
