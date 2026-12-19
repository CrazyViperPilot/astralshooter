import type { State } from '../../core/types'
import {
  LinearFilter,
  CanvasTexture,
  Group,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  SRGBColorSpace,
} from 'three'
import { bake, box, rod, tube, metal, luminous, loft } from './kit'

// Dimensions in metres, relative to the neutral seated eye position. The forward
// frame and instrument hood join the original Falke dashboard at z = -1.1.
export function cabin() {
  const hull = new Group()
  const panel = (color: number) => {
    const m = metal(color, 0.38, 0.53)
    m.emissive.copy(m.color).multiplyScalar(0.44)
    return m
  }
  const dark = panel(0x0e1723),
    deck = panel(0x253849),
    rib = panel(0x51677b),
    edge = panel(0x879baa)
  const orange = panel(0xda5923),
    ice = luminous(0x78edff),
    amber = luminous(0xff943b),
    red = luminous(0xff3f35)
  const rubber = panel(0x171f29)
  // Sealed footwell, pressure bulkhead and armoured spine
  box(hull, dark, 0, -1.06, -0.34, 2.52, 0.13, 2.64)
  box(hull, deck, 0, -0.85, -1.24, 2.56, 0.64, 0.16)
  box(hull, dark, 0, -0.12, 0.8, 2.18, 2.04, 0.15)
  box(hull, deck, 0, -0.06, 0.688, 1.5, 1.76, 0.11)
  box(hull, dark, 0, 0.7, -0.12, 1.36, 0.1, 1.8)
  box(hull, deck, 0, 0.64, -0.25, 0.44, 0.066, 1.52)
  box(hull, dark, 0, 0.589, -0.45, 0.31, 0.05, 0.64)
  for (let i = 0; i < 10; i++) box(hull, rib, 0, 0.556, -0.7 + i * 0.053, 0.22, 0.02, 0.023)
  box(hull, dark, 0, 0.655, -1.043, 2.31, 0.13, 0.14)
  box(hull, rib, 0, 0.587, -1.03, 1.99, 0.022, 0.12)
  box(hull, deck, 0, 0.564, -1.05, 0.48, 0.12, 0.19)
  for (let i = 0; i < 7; i++)
    box(hull, i === 3 ? amber : ice, (i - 3) * 0.05, 0.541, -0.95, 0.027, 0.012, 0.013)
  // Crash seat and quilted backrest
  loft(hull, rubber, [
    [-0.51, 0.25, -0.61, -0.77],
    [-0.34, 0.32, -0.57, -0.77],
    [0.36, 0.35, -0.54, -0.84],
  ])
  box(hull, dark, 0, -0.21, 0.555, 0.69, 1.21, 0.2)
  box(hull, deck, 0, 0.11, 0.455, 0.45, 0.43, 0.12)
  for (let i = 0; i < 8; i++) box(hull, rubber, 0, -0.53 + i * 0.092, 0.42, 0.465, 0.079, 0.075)
  for (const s of [-1, 1]) {
    const X = (x: number) => s * x
    // Join the lower dashboard and the canopy bow without blocking side vision.
    box(hull, dark, X(0.59), -0.78, -1.03, 0.47, 0.54, 0.24)
    box(hull, rib, X(0.76), -0.447, -0.978, 0.082, 0.46, 0.085).rotation.z = s * 0.235
    rod(hull, dark, [X(0.87), -0.155, -1.16], [X(1.59), -0.47, -1.53], 0.06)
    rod(hull, rib, [X(0.87), -0.155, -1.16], [X(1.53), -0.13, -1.18], 0.049)
    rod(hull, ice, [X(0.86), -0.13, -1.14], [X(1.31), -0.113, -1.167], 0.008)
    for (let i = 0; i < 5; i++) {
      box(hull, amber, X(0.272), -0.315 + i * 0.023, 0.278, 0.043, 0.01, 0.015).rotation.z = s * 0.32
    }
    // Continuous lower wall and stepped window sill
    box(hull, deck, X(0.935), -0.676, -0.23, 0.23, 0.96, 2.11)
    box(hull, dark, X(0.83), -0.565, -0.27, 0.1, 0.79, 2)
    box(hull, rib, X(0.876), -0.17, -0.28, 0.19, 0.075, 2.02)
    box(hull, dark, X(0.88), -0.119, -0.28, 0.13, 0.038, 2)
    box(hull, ice, X(0.775), -0.178, -0.28, 0.012, 0.009, 1.86)
    box(hull, deck, X(0.87), 0.24, 0.558, 0.22, 0.83, 0.44)
    box(hull, rib, X(0.809), 0.21, 0.325, 0.125, 0.79, 0.05)
    for (const z of [-1.04, -0.48, 0.29]) {
      const forward = z < -0.9
      const x = forward ? 1.12 : 0.59
      rod(
        hull,
        dark,
        [X(forward ? 1.53 : 0.87), -0.15, z - 0.14],
        [X(x), 0.65, z],
        forward ? 0.066 : 0.044,
        8,
      )
      rod(hull, rib, [X(forward ? 1.49 : 0.843), -0.15, z - 0.14], [X(x - 0.022), 0.63, z], 0.024)
      if (!forward) rod(hull, ice, [X(0.808), -0.055, z - 0.13], [X(0.74), 0.137, z - 0.098], 0.005)
    }
    rod(hull, rib, [X(1.13), 0.65, -1.05], [X(0.57), 0.65, -0.48], 0.071)
    rod(hull, rib, [X(0.58), 0.65, -0.48], [X(0.58), 0.65, 0.71], 0.071)
    box(hull, dark, X(0.422), 0.618, -0.08, 0.14, 0.08, 1.4)
    for (let i = 0; i < 4; i++) {
      box(hull, edge, X(0.422), 0.57, -0.62 + i * 0.32, 0.085, 0.018, 0.275)
      box(hull, ice, X(0.422), 0.557, -0.62 + i * 0.32, 0.039, 0.01, 0.242)
    }
    for (const z of [-0.84, -0.25, 0.28]) {
      box(hull, rib, X(0.748), -0.71, z, 0.09, 0.65, 0.065)
      box(hull, edge, X(0.703), -0.67, z, 0.016, 0.54, 0.017)
    }
    // Twin console trays with guarded toggles, faders, trim wheels and throttle
    box(hull, dark, X(0.58), -0.62, -0.23, 0.424, 0.45, 1.39)
    box(hull, rib, X(0.58), -0.408, -0.23, 0.41, 0.068, 1.39)
    for (let j = 0; j < 4; j++) box(hull, dark, X(0.58), -0.37, -0.72 + j * 0.316, 0.37, 0.025, 0.296)
    for (let i = 0; i < 6; i++) {
      const x = X(0.45 + i * 0.052)
      box(hull, deck, x, -0.345, -0.543, 0.043, 0.026, 0.172)
      box(hull, i === 0 || i === 5 ? amber : ice, x, -0.327, -0.597, 0.028, 0.012, 0.023)
      box(hull, edge, x, -0.313, -0.514, 0.019, 0.069, 0.024).rotation.x = i % 3 ? 0.38 : -0.38
      box(hull, i === 5 ? red : dark, x, -0.279, -0.514 + (i % 3 ? 0.013 : -0.013), 0.032, 0.023, 0.032)
    }
    for (let i = 0; i < 3; i++) {
      const x = X(0.635 + i * 0.045)
      box(hull, rib, x, -0.352, -0.22, 0.024, 0.016, 0.23)
      box(hull, i === 1 ? orange : edge, x, -0.335, -0.29 + i * 0.055, 0.045, 0.028, 0.056)
    }
    box(hull, deck, X(0.492), -0.343, -0.188, 0.141, 0.04, 0.252)
    rod(hull, dark, [X(0.488), -0.34, -0.16], [X(0.471), -0.19, -0.237], 0.044, 10)
    box(hull, rubber, X(0.47), -0.181, -0.241, 0.129, 0.072, 0.077).rotation.x = -0.38
    box(hull, orange, X(0.474), -0.143, -0.236, 0.058, 0.018, 0.039)
    for (let i = 0; i < 4; i++) {
      const x = X(0.456 + i * 0.079)
      rod(hull, rib, [x, -0.36, 0.085], [x, -0.312, 0.085], 0.031, 12)
      box(hull, ice, x, -0.308, 0.075, 0.006, 0.007, 0.021).rotation.y = i * 0.4
    }
    box(hull, rubber, X(0.523), -0.318, 0.299, 0.246, 0.112, 0.29)
    box(hull, dark, X(0.266), -0.174, 0.36, 0.105, 0.795, 0.12)
    box(hull, orange, X(0.272), -0.178, 0.292, 0.059, 0.746, 0.019)
    box(hull, rib, X(0.27), -0.083, 0.271, 0.094, 0.133, 0.039)
    box(hull, dark, X(0.27), -0.083, 0.245, 0.052, 0.09, 0.015)
    for (let i = 0; i < 5; i++) {
      box(hull, deck, X(0.55), -0.34 + i * 0.187, 0.572, 0.302, 0.172, 0.102)
      box(hull, i === 3 ? amber : ice, X(0.55), -0.34 + i * 0.187, 0.517, 0.142, 0.017, 0.015)
      box(hull, dark, X(0.55), -0.39 + i * 0.187, 0.517, 0.235, 0.037, 0.015)
    }
    for (let i = 0; i < 2; i++)
      rod(hull, orange, [X(0.705 + i * 0.047), -0.42, 0.45], [X(0.705 + i * 0.047), 0.57, 0.45], 0.017)
    for (let i = 0; i < 8; i++) box(hull, rib, X(0.33), -0.987, -0.95 + i * 0.144, 0.56, 0.035, 0.038)
    box(hull, deck, X(0.219), -0.84, -0.818, 0.235, 0.31, 0.077).rotation.x = -0.42
    for (let i = 0; i < 5; i++)
      box(hull, dark, X(0.219), -0.932 + i * 0.049, -0.732 - i * 0.022, 0.18, 0.022, 0.02)
    // Visible engine cowls outside the side windows
    loft(hull, deck, [
      [-1.42, 0.09, -0.255, -0.55],
      [-0.34, 0.23, -0.145, -0.59],
      [0.52, 0.21, -0.19, -0.52],
    ]).position.x = X(1.19)
    box(hull, orange, X(1.19), -0.17, -0.29, 0.19, 0.018, 0.71).rotation.x = -0.08
    tube(hull, rib, X(0.54), 0.44, 0.55, 0.11, 0.14, 0.14, 12)
    tube(hull, dark, X(0.54), 0.44, 0.46, 0.085, 0.1, 0.06, 12)
  }
  bake(hull)
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 256
  const c = canvas.getContext('2d')!
  let last = ''
  function update({ player: p }: State) {
    const values = [p.shield, p.hull, p.boost, p.energy, (p.v.length() / 36) * 100].map((n) =>
      Math.round(n * 0.23),
    )
    const key = values.join(',')
    if (key === last) return
    last = key
    c.fillStyle = '#061621'
    c.fillRect(0, 0, 512, 256)
    c.strokeStyle = '#144457'
    c.lineWidth = 2
    for (let i = 0; i < 16; i++) {
      c.strokeRect(i * 32, 0, 32, 256)
      c.strokeRect(0, i * 32, 512, 32)
    }
    c.fillStyle = '#80edff'
    c.font = 'bold 34px monospace'
    c.fillText('FALKE  /  07', 22, 46)
    c.fillStyle = p.hull < 30 ? '#ff3035' : '#fa923e'
    c.fillText(p.hull < 30 ? 'ALARM' : 'SYS OK', 354, 46)
    for (let i = 0; i < 5; i++) {
      c.fillStyle = '#b9e8ef'
      c.font = 'bold 21px monospace'
      c.fillText(['SCHILD', 'HÜLLE', 'SCHUB', 'ENERGIE', 'TEMPO'][i], 22, 86 + i * 37)
      for (let j = 0; j < 23; j++) {
        c.fillStyle =
          j >= values[i] ? '#174058' : i === 1 && p.hull < 30 ? '#ff3435' : i === 2 ? '#ff964a' : '#49dafc'
        c.fillRect(142 + j * 15, 71 + i * 37, 11, 15)
      }
    }
    map.needsUpdate = true
  }
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  map.generateMipmaps = false
  map.minFilter = LinearFilter
  const display = new MeshBasicMaterial({ map, toneMapped: false })
  const plane = new PlaneGeometry(0.324, 0.169)
  for (const s of [-1, 1]) {
    const screen = new Mesh(plane, display)
    screen.position.set(s * 0.58, -0.316, -0.761)
    screen.rotation.x = -1.05
    hull.add(screen)
  }
  return {
    hull,
    update,
    dispose() {
      hull.removeFromParent()
      map.dispose()
      hull.traverse((m) => {
        if (m instanceof Mesh) {
          m.material.dispose()
          m.geometry.dispose()
        }
      })
    },
  }
}
