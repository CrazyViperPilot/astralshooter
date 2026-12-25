import {
  CanvasTexture,
  Color,
  MeshBasicMaterial,
  MeshStandardMaterial,
  NoColorSpace,
  RepeatWrapping,
  SRGBColorSpace,
  Vector2,
} from 'three'
import type { Material, Texture } from 'three'

interface Palette {
  name: string
  steel: string
  shade: string
  trim: string
  paint: string
  accent: string
  lamp: string
  hazard: string
}

export const palettes: Palette[] = [
  {
    name: 'AUSSENPOSTEN',
    steel: '#809ca0',
    shade: '#3c5357',
    trim: '#9db5b6',
    paint: '#466c6b',
    accent: '#e5b05c',
    lamp: '#93ead9',
    hazard: '#d78c47',
  },
  {
    name: 'FÖRDERANLAGE',
    steel: '#999594',
    shade: '#55565d',
    trim: '#c2b9a2',
    paint: '#795c44',
    accent: '#e8b746',
    lamp: '#aad6ec',
    hazard: '#d0993e',
  },
  {
    name: 'SCHMELZKERN',
    steel: '#a18071',
    shade: '#543e40',
    trim: '#bba190',
    paint: '#863c29',
    accent: '#ff5d21',
    lamp: '#ffc18a',
    hazard: '#e37331',
  },
  {
    name: 'KRYOSTATION',
    steel: '#89adbf',
    shade: '#3e5576',
    trim: '#bdd6e0',
    paint: '#456da2',
    accent: '#6a91ff',
    lamp: '#92e8ff',
    hazard: '#7ea9cf',
  },
  {
    name: 'DROHNENNEST',
    steel: '#9c9b8a',
    shade: '#4b5442',
    trim: '#b8bca7',
    paint: '#657640',
    accent: '#d59537',
    lamp: '#beed82',
    hazard: '#d6a649',
  },
  {
    name: 'SINGULARITÄT',
    steel: '#9393b0',
    shade: '#433c67',
    trim: '#b7aecb',
    paint: '#68558b',
    accent: '#ee63fd',
    lamp: '#a39dff',
    hazard: '#c379c9',
  },
  {
    name: 'SALZARCHIV',
    steel: '#b3a596',
    shade: '#5b483e',
    trim: '#e2d4c0',
    paint: '#8f5b3c',
    accent: '#ffab4d',
    lamp: '#ffe4b8',
    hazard: '#d98a3c',
  },
  {
    name: 'HOHE WARTE',
    steel: '#c6cacc',
    shade: '#3b424b',
    trim: '#e8e4d8',
    paint: '#8d98a3',
    accent: '#e0a93a',
    lamp: '#eef5ff',
    hazard: '#e0a93a',
  },
]

const surfaces = [
  '#9ab4b4',
  '#b0c1bf',
  '#557b79',
  '#748a82',
  '#877c6d',
  '#a9a097',
  '#786a50',
  '#bdab82',
  '#823f37',
  '#bb8574',
  '#735251',
  '#ba785c',
  '#a8d1df',
  '#769ac7',
  '#b2bfcf',
  '#777e58',
  '#a4a675',
  '#596953',
  '#7973a0',
  '#a29bbb',
]

export function seeded(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0
    return (seed >>> 0) / 4294967296
  }
}

function canvas(width: number, height = width) {
  const element = document.createElement('canvas')
  element.width = width
  element.height = height
  const context = element.getContext('2d')
  if (!context) throw new Error('Texturen konnten nicht erstellt werden.')
  return context
}

function texture(context: CanvasRenderingContext2D, color = false) {
  const map = new CanvasTexture(context.canvas)
  map.wrapS = map.wrapT = RepeatWrapping
  map.colorSpace = color ? SRGBColorSpace : NoColorSpace
  map.anisotropy = 4
  return map
}

function metalMaps(size: number) {
  const albedo = canvas(size)
  const normal = canvas(size)
  const roughness = canvas(size)
  const occlusion = canvas(size)
  const paintData = albedo.createImageData(size, size)
  const normalData = normal.createImageData(size, size)
  const roughData = roughness.createImageData(size, size)
  const aoData = occlusion.createImageData(size, size)
  const rand = seeded(193825)
  const grain = new Float32Array(size)
  for (let x = 0; x < size; x++) grain[x] = rand()
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4
      const u = x / size
      const v = y / size
      const mottling = Math.sin(u * 18 + Math.sin(v * 26) * 3) * Math.sin(v * 24 - u * 13)
      const brushed = (grain[x] - 0.5) * 12 + (rand() - 0.5) * 20
      const edge = Math.min(x, y, size - x - 1, size - y - 1) / size
      const dark = Math.max(0, 0.04 - edge) * 1600
      const wear = 235 + mottling * 13 + brushed - dark
      paintData.data[i] = wear
      paintData.data[i + 1] = wear - 2
      paintData.data[i + 2] = wear - 5
      const band = x < size * 0.028 ? -22 : x > size * 0.972 ? 22 : 0
      normalData.data[i] = 128 + (rand() - 0.5) * 19 + band
      normalData.data[i + 1] =
        128 + (rand() - 0.5) * 15 + Math.sign(0.5 - v) * Math.max(0, 0.025 - edge) * 950
      normalData.data[i + 2] = 252
      const rough = 197 + mottling * 14 + brushed * 0.8 + dark * 0.3
      roughData.data[i] = roughData.data[i + 1] = roughData.data[i + 2] = rough
      const shade = 255 - dark
      aoData.data[i] = aoData.data[i + 1] = aoData.data[i + 2] = shade
      paintData.data[i + 3] = normalData.data[i + 3] = roughData.data[i + 3] = aoData.data[i + 3] = 255
    }
  }
  albedo.putImageData(paintData, 0, 0)
  normal.putImageData(normalData, 0, 0)
  roughness.putImageData(roughData, 0, 0)
  occlusion.putImageData(aoData, 0, 0)
  for (let n = 0; n < 720; n++) {
    const x = rand() * size
    const y = rand() * size
    const length = (0.003 + rand() ** 3 * 0.13) * size
    albedo.strokeStyle = n % 3 ? 'rgba(36,31,26,.17)' : 'rgba(255,255,255,.32)'
    albedo.lineWidth = n % 9 === 0 ? 2 : 1
    albedo.beginPath()
    albedo.moveTo(x, y)
    albedo.lineTo(x + length * 0.09, y + length)
    albedo.stroke()
    if (n < 90) {
      normal.strokeStyle = n % 2 ? '#6d7ef8' : '#9189fa'
      normal.lineWidth = 1
      normal.beginPath()
      normal.moveTo(x, y)
      normal.lineTo(x + length * 0.09, y + length)
      normal.stroke()
    }
  }
  const corner = albedo.createRadialGradient(
    size * 0.5,
    size * 0.45,
    size * 0.22,
    size * 0.5,
    size * 0.5,
    size * 0.71,
  )
  corner.addColorStop(0, 'rgba(54,41,20,0)')
  corner.addColorStop(1, 'rgba(47,32,14,.36)')
  albedo.fillStyle = corner
  albedo.fillRect(0, 0, size, size)
  return [texture(albedo, true), texture(normal), texture(roughness), texture(occlusion)] as const
}

function lampMap() {
  const ctx = canvas(128, 32)
  const glow = ctx.createLinearGradient(0, 0, 0, 32)
  glow.addColorStop(0, '#555555')
  glow.addColorStop(0.24, '#eeeeee')
  glow.addColorStop(0.43, '#ffffff')
  glow.addColorStop(0.76, '#dddddd')
  glow.addColorStop(1, '#666666')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, 128, 32)
  ctx.fillStyle = 'rgba(20,25,30,.17)'
  for (let x = 0; x < 128; x += 7) ctx.fillRect(x, 0, 1, 32)
  return texture(ctx)
}

export class Materials {
  private readonly owned = new Set<Material>()
  private readonly textures = new Set<Texture>()
  private readonly maps: ReturnType<typeof metalMaps>
  private readonly lens: Texture
  private readonly signs = new Map<string, Material>()
  private readonly lights = new Map<string, MeshStandardMaterial>()
  readonly palette: Palette
  readonly plates: MeshStandardMaterial[]
  readonly dark: MeshStandardMaterial
  readonly steel: MeshStandardMaterial
  readonly deck: MeshStandardMaterial
  readonly paint: MeshStandardMaterial
  readonly trim: MeshStandardMaterial
  readonly brass: MeshStandardMaterial
  readonly rubber: MeshStandardMaterial
  readonly warning: MeshStandardMaterial
  readonly white: MeshStandardMaterial
  readonly amber: MeshStandardMaterial
  readonly faint: MeshStandardMaterial
  readonly red: MeshStandardMaterial
  readonly blue: MeshStandardMaterial
  readonly glass: MeshStandardMaterial

  constructor(
    theme: number,
    private readonly quality: number,
  ) {
    this.palette = palettes[theme] ?? palettes[0]
    this.maps = metalMaps(quality ? 1024 : 512)
    this.lens = lampMap()
    this.maps.forEach((map) => this.textures.add(map))
    this.textures.add(this.lens)
    const p = this.palette
    // Auf der Hohen Warte sind alle Platten fast weiß und nur noch leicht getönt.
    const plate = (color: string) =>
      theme === 7 ? '#' + new Color(color).lerp(new Color('#e4e5e1'), 0.78).getHexString() : color
    this.plates = surfaces.map((color) => this.metal(plate(color), 0.82, 0.22))
    this.dark = this.metal(p.shade, 0.78, 0.34)
    this.steel = this.metal(p.steel, 0.73, 0.32)
    this.deck = this.metal(p.shade, 0.94, 0.06)
    this.paint = this.metal(p.paint, 0.8, 0.14)
    this.trim = this.metal(p.trim, 0.64, 0.48)
    this.brass = this.metal(p.accent, 0.71, 0.35)
    this.rubber = this.metal('#2a3036', 0.96, 0.05)
    this.warning = this.makeWarning(p.hazard)
    this.white = this.light(p.lamp, 1.65)
    this.amber = this.light(p.accent, 1.35)
    this.faint = this.light(p.lamp, 0.32)
    this.red = this.light('#ff634d', 1.55)
    this.blue = this.light('#66baff', 1.55)
    this.glass = this.metal(p.lamp, 0.27, 0.48)
    this.glass.emissive.set(p.lamp)
    this.glass.emissiveIntensity = 0.18
  }

  private metal(color: string, roughness: number, metalness: number) {
    const [map, normalMap, roughnessMap, aoMap] = this.maps
    return this.own(
      new MeshStandardMaterial({
        color,
        map,
        normalMap: this.quality ? normalMap : null,
        roughnessMap: this.quality ? roughnessMap : null,
        aoMap: this.quality ? aoMap : null,
        aoMapIntensity: 0.7,
        roughness,
        metalness,
        normalScale: new Vector2(0.42, 0.42),
        vertexColors: true,
      }),
    )
  }

  private makeWarning(color: string) {
    const ctx = canvas(256)
    ctx.fillStyle = '#24272a'
    ctx.fillRect(0, 0, 256, 256)
    ctx.fillStyle = color
    for (let x = -256; x < 384; x += 64) {
      ctx.beginPath()
      ctx.moveTo(x, 0)
      ctx.lineTo(x + 33, 0)
      ctx.lineTo(x + 289, 256)
      ctx.lineTo(x + 256, 256)
      ctx.fill()
    }
    const rand = seeded(34482)
    for (let i = 0; i < 4800; i++) {
      ctx.fillStyle = i % 3 ? 'rgba(26,24,21,.19)' : 'rgba(225,219,199,.18)'
      ctx.fillRect(rand() * 256, rand() * 256, rand() * 5 + 1, rand() * 2 + 1)
    }
    const map = texture(ctx, true)
    this.textures.add(map)
    return this.own(new MeshStandardMaterial({ map, roughness: 0.74, metalness: 0.16, vertexColors: true }))
  }

  light(color: string, intensity = 1) {
    const key = color + ':' + intensity
    const existing = this.lights.get(key)
    if (existing) return existing
    const value = new Color(color)
    const material = this.own(
      new MeshStandardMaterial({
        color: value.clone().multiplyScalar(0.45),
        emissive: value,
        emissiveIntensity: intensity,
        emissiveMap: this.lens,
        roughness: 0.58,
        metalness: 0.1,
        vertexColors: true,
      }),
    )
    this.lights.set(key, material)
    return material
  }

  sign(title: string, sub: string, color = this.palette.lamp, tactical = false) {
    const key = [title, sub, color, tactical].join('|')
    const existing = this.signs.get(key)
    if (existing) return existing
    const ctx = canvas(512, 160)
    const gradient = ctx.createLinearGradient(0, 0, 0, 160)
    gradient.addColorStop(0, tactical ? '#182e35' : '#202c31')
    gradient.addColorStop(1, '#080d12')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, 512, 160)
    ctx.fillStyle = color
    ctx.globalAlpha = 0.8
    ctx.fillRect(0, 0, 10, 160)
    ctx.fillRect(500, 0, 12, 10)
    ctx.fillRect(500, 150, 12, 10)
    ctx.globalAlpha = 0.42
    ctx.fillRect(24, 18, 463, 2)
    ctx.fillRect(24, 142, 463, 2)
    for (let i = 148; i < 492; i += 6) ctx.fillRect(i, 124, 1, 6)
    if (tactical) {
      ctx.globalAlpha = 0.16
      for (let i = 29; i < 132; i += 4) ctx.fillRect(16, i, 480, 1)
    }
    ctx.globalAlpha = 1
    ctx.textBaseline = 'middle'
    ctx.font = 'bold 53px monospace'
    ctx.fillText(title.toLocaleUpperCase('de-DE'), 25, 68, 463)
    ctx.globalAlpha = 0.7
    ctx.font = '22px monospace'
    ctx.fillText(sub.toLocaleUpperCase('de-DE'), 28, 112, 452)
    const map = texture(ctx, true)
    this.textures.add(map)
    const material = this.own(new MeshBasicMaterial({ map, color: '#d5deeb', toneMapped: true }))
    this.signs.set(key, material)
    return material
  }

  own<T extends Material>(material: T) {
    this.owned.add(material)
    return material
  }

  dispose() {
    this.owned.forEach((material) => material.dispose())
    this.textures.forEach((map) => map.dispose())
  }
}
