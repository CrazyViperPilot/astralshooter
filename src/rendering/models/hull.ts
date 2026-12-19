import { Group, Color } from 'three'
import { metal, glow, loft, footprint, rod, tube, box } from './kit'
import type { Kind } from '../../core/types'
import { profiles } from '../../combat/enemies'

// Sweep, dihedral, span and nacelle position in units of the navigation radius.
const silhouettes: Record<Kind, number[]> = {
  scout: [0.55, 0.13, 1.35, 0.76],
  gunner: [0.23, -0.26, 1.31, 0.91],
  heavy: [0.38, 0.05, 1.19, 0.88],
  hunter: [0.78, -0.18, 1.44, 0.58],
  ghost: [-0.46, 0.36, 1.32, 0.68],
  sniper: [0.84, 0.22, 1.12, 0.57],
  miner: [-0.26, -0.32, 1.22, 0.84],
  repair: [0.34, 0.4, 1.17, 0.73],
  queen: [-0.58, 0.52, 1.49, 0.9],
  forge: [0.21, -0.25, 1.22, 0.96],
  core: [0.14, 0.42, 1.24, 0.94],
}
export function outerHull(parent: Group, kind: Kind, color: number) {
  const [sweep, rise, span, x] = silhouettes[kind]
  const hull = new Group()
  hull.scale.setScalar(profiles[kind].radius)
  parent.add(hull)
  const porcelain = metal(0xe4edf2, 0.22, 0.35)
  porcelain.emissive.setHex(0x424d59)
  const stripe = metal(color, 0.28, 0.36)
  stripe.emissive.copy(new Color(color)).multiplyScalar(0.25)
  const carbon = metal(0x142332, 0.42, 0.38)
  carbon.emissive.setHex(0x09131f)
  const visor = metal(0x06182e, 0.65, 0.14)
  visor.emissive.setHex(0x103554)
  const led = glow(color, 1.7)
  const central = kind === 'core' || kind === 'queen'
  if (!central) {
    const deck =
      kind === 'forge' || kind === 'heavy' ? 0.52 : kind === 'miner' || kind === 'repair' ? 0.55 : 0.32
    const cowling = new Group()
    hull.add(cowling)
    cowling.position.y = deck
    loft(cowling, porcelain, [
      [-0.97, 0.08, -0.06, -0.14],
      [-0.6, 0.29, 0.085, -0.25],
      [-0.02, 0.37, 0.19, -0.18],
      [0.46, 0.27, 0.12, -0.14],
      [0.82, 0.11, 0, -0.12],
    ])
    loft(
      cowling,
      visor,
      [
        [-0.76, 0.11, 0.06, -0.04],
        [-0.33, 0.245, 0.26, 0.02],
        [0.04, 0.21, 0.3, 0.1],
        [0.31, 0.16, 0.17, 0.08],
      ],
      0.53,
    )
    loft(cowling, carbon, [
      [-0.11, 0.245, 0.301, 0.145],
      [0.09, 0.24, 0.315, 0.13],
      [0.49, 0.16, 0.145, 0.05],
    ])
    for (const side of [-1, 1]) {
      rod(cowling, led, [side * 0.11, 0.05, -0.76], [side * 0.21, 0.19, -0.33], 0.012)
      rod(cowling, porcelain, [side * 0.205, 0.2, -0.33], [side * 0.21, 0.24, 0.06], 0.018)
      for (let i = 0; i < 4; i++)
        box(cowling, carbon, side * 0.26, 0.132 - i * 0.009, 0.13 + i * 0.074, 0.09, 0.028, 0.036)
    }
  }
  for (const sign of [-1, 1]) {
    const wing = new Group()
    hull.add(wing)
    wing.scale.x = sign
    // Creased leading edge, recessed liner and painted tip.
    footprint(
      wing,
      carbon,
      1,
      [
        [0.17, 0.18, -0.56],
        [0.19, 0.05, 0.51],
        [span - 0.12, rise, 0.36 + sweep * 0.72],
        [span, rise, 0.08 + sweep * 0.7],
        [0.73, 0.14, -0.38],
      ],
      0.115,
    )
    footprint(
      wing,
      porcelain,
      1,
      [
        [0.28, 0.21, -0.49],
        [0.34, 0.14, 0.27],
        [span - 0.19, rise + 0.039, 0.24 + sweep * 0.72],
        [span - 0.05, rise + 0.05, 0.08 + sweep * 0.7],
        [0.72, 0.18, -0.345],
      ],
      0.055,
      carbon,
    )
    footprint(
      wing,
      stripe,
      1,
      [
        [0.34, 0.226, -0.34],
        [0.39, 0.18, -0.18],
        [span - 0.08, rise + 0.077, 0.16 + sweep * 0.7],
        [span - 0.05, rise + 0.075, 0.08 + sweep * 0.7],
      ],
      0.018,
    )
    rod(wing, led, [0.73, 0.14, -0.39], [span, rise, 0.08 + sweep * 0.7], 0.015)
    const pod = new Group()
    wing.add(pod)
    pod.position.set(x, 0.12 + rise * 0.35, 0.03)
    loft(pod, carbon, [
      [-0.79, 0.06, 0.02, -0.08],
      [-0.49, 0.17, 0.13, -0.17],
      [0.53, 0.155, 0.14, -0.15],
      [0.77, 0.12, 0.08, -0.12],
    ])
    loft(pod, porcelain, [
      [-0.73, 0.06, 0.055, -0.01],
      [-0.38, 0.17, 0.22, 0.04],
      [0.18, 0.15, 0.21, 0.06],
      [0.55, 0.13, 0.12, 0.08],
    ])
    loft(pod, stripe, [
      [-0.71, 0.033, 0.068, 0.025],
      [-0.36, 0.055, 0.23, 0.17],
      [0.21, 0.04, 0.22, 0.19],
    ])
    for (let j = 0; j < 4; j++) box(pod, carbon, 0, 0.224 - j * 0.002, -0.23 + 0.085 * j, 0.21, 0.025, 0.038)
    tube(pod, carbon, 0, -0.052, -0.68, 0.06, 0.09, 0.41)
    tube(pod, led, 0, -0.052, -0.891, 0.043, 0.045, 0.02)
    tube(pod, led, 0, -0.01, 0.78, 0.095, 0.075, 0.08)
    const fin = new Group()
    pod.add(fin)
    fin.rotation.z = -0.42
    loft(fin, porcelain, [
      [0.02, 0.025, 0.1, 0.08],
      [0.37, 0.032, 0.47, 0.09],
      [0.61, 0.024, 0.52, 0.11],
      [0.67, 0.022, 0.2, 0.13],
    ])
    loft(fin, stripe, [
      [0.29, 0.033, 0.399, 0.35],
      [0.37, 0.034, 0.48, 0.42],
      [0.61, 0.027, 0.53, 0.46],
    ])
    if (central) {
      const blade = wing.clone()
      blade.rotation.x = Math.PI
      hull.add(blade)
    }
  }
}
