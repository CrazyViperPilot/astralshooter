import { outerHull } from './hull'
import {
  DodecahedronGeometry,
  Group,
  IcosahedronGeometry,
  Mesh,
  OctahedronGeometry,
  TorusGeometry,
} from 'three'
import { kinds, type Kind } from '../../core/types'
import { bake, box, footprint, glow, loft, mesh, metal, rod, tube } from './kit'

export const enemyColors: Record<Kind, number> = {
  scout: 0xffc05c,
  gunner: 0xff5757,
  heavy: 0xff7c35,
  hunter: 0xd7b5ff,
  repair: 0x4af5c2,
  ghost: 0x5ba8fa,
  miner: 0xf1ed6b,
  sniper: 0xff7ad0,
  forge: 0xff4b2c,
  queen: 0x37edbb,
  core: 0xa584ff,
}

const armorColors: Record<Kind, number> = {
  scout: 0xa57e41,
  gunner: 0x9d645c,
  heavy: 0x867060,
  hunter: 0x888198,
  repair: 0x69a79a,
  ghost: 0x516985,
  miner: 0x777e58,
  sniper: 0x876286,
  forge: 0x8c5848,
  queen: 0x54786c,
  core: 0x625386,
}

export function enemyPrototypes() {
  const dark = metal(0x26303b)
  const silver = metal(0xa6b2bb, 0.65, 0.42)
  const black = metal(0x101821)
  const white = glow(0xd0eeff, 2.4)
  const engine = glow(0x45baff, 2.5)
  const warning = glow(0xff582e, 3.8)
  const source = new Map<Kind, Group>()

  for (const kind of kinds) {
    const armor = metal(armorColors[kind], 0.36, 0.37)
    const light = glow(enemyColors[kind], 2.65)
    const root = new Group()
    const frame = new Group()
    const rotor = new Group()
    const weak = new Group()
    const aft = new Group()
    const port = new Group()
    const starboard = new Group()
    rotor.name = 'rotor'
    weak.name = 'weak'
    aft.name = 'aft'
    port.name = 'port'
    starboard.name = 'starboard'
    const eye = (x: number, y: number, z: number, size: number, target = frame) => {
      tube(target, black, x, y, z + 0.018, size * 1.24, size * 1.22, size * 0.42, 8)
      tube(target, light, x, y, z - size * 0.23, size * 0.87, size, size * 0.16, 8)
      tube(target, white, x, y, z - size * 0.32, size * 0.3, size * 0.38, size * 0.06, 8)
    }
    const nozzle = (x: number, y: number, z: number, size: number) => {
      tube(frame, dark, x, y, z, size * 0.83, size, size * 1.06, 8)
      tube(frame, silver, x, y, z + size * 0.54, size, size * 0.87, size * 0.22, 8)
      tube(aft, engine, x, y, z + size * 0.65, size * 0.72, size * 0.54, size * 0.17, 8)
    }
    const cannon = (target: Group, x: number, y: number, z: number, size: number, barrel: number) => {
      tube(target, black, x, y, z, size * 0.85, size, barrel, 8)
      tube(target, silver, x, y, z - barrel * 0.49, size, size * 1.08, size * 0.38, 8)
      tube(target, light, x, y, z - barrel * 0.49 - size * 0.2, size * 0.48, size * 0.51, 0.025, 8)
    }
    const torus = (
      target: Group,
      material: typeof dark,
      radius: number,
      thickness: number,
      z = 0,
      segments = 16,
    ) => mesh(target, new TorusGeometry(radius, thickness, 5, segments), material, 0, 0, z)

    switch (kind) {
      case 'scout':
        loft(frame, armor, [
          [-0.68, 0.18, 0.11, -0.22],
          [-0.32, 0.37, 0.31, -0.27],
          [0.3, 0.33, 0.32, -0.23],
          [0.69, 0.13, 0.06, -0.12],
        ])
        eye(0, 0.04, -0.69, 0.14)
        nozzle(0, -0.03, 0.61, 0.19)
        for (const side of [-1, 1]) {
          footprint(
            frame,
            dark,
            side,
            [
              [0.18, 0.14, -0.27],
              [0.2, 0.04, 0.47],
              [0.53, -0.01, 0.57],
              [0.77, -0.06, 0.25],
              [0.64, 0.01, -0.44],
              [0.36, 0.1, -0.28],
            ],
            0.105,
            black,
          )
          footprint(
            frame,
            armor,
            side,
            [
              [0.32, 0.162, -0.3],
              [0.33, 0.092, 0.35],
              [0.62, 0.02, 0.22],
              [0.69, 0.026, -0.32],
              [0.56, 0.082, -0.46],
            ],
            0.068,
            dark,
          )
          box(frame, light, side * 0.665, 0.01, -0.2, 0.08, 0.045, 0.18)
          rod(rotor, dark, [0, 0.24, 0.12], [side * 0.39, 0.51, 0.12], 0.028)
          box(rotor, light, side * 0.4, 0.52, 0.12, 0.09, 0.052, 0.08)
        }
        rod(frame, armor, [0, 0.28, 0.12], [0, 0.54, 0.12], 0.035)
        break

      case 'gunner':
        loft(frame, armor, [
          [-0.77, 0.39, 0.19, -0.22],
          [-0.4, 0.63, 0.36, -0.37],
          [0.54, 0.48, 0.3, -0.26],
          [0.84, 0.3, 0.15, -0.2],
        ])
        loft(frame, dark, [
          [-0.58, 0.27, 0.25, -0.28],
          [0.03, 0.31, 0.52, -0.3],
          [0.68, 0.22, 0.35, -0.15],
        ])
        eye(0, 0.1, -0.795, 0.21)
        for (const side of [-1, 1]) {
          footprint(
            frame,
            armor,
            side,
            [
              [0.48, 0.21, -0.51],
              [0.46, 0.17, 0.48],
              [0.94, 0.07, 0.63],
              [0.98, 0.12, -0.33],
              [0.77, 0.16, -0.58],
            ],
            0.31,
            dark,
          )
          cannon(frame, side * 0.7, -0.07, -0.46, 0.125, 0.64)
          nozzle(side * 0.38, -0.05, 0.72, 0.19)
          box(frame, light, side * 0.9, 0.1, 0.45, 0.05, 0.06, 0.25)
        }
        break

      case 'heavy':
        loft(frame, dark, [
          [-1.11, 0.57, 0.45, -0.43],
          [-0.55, 1.08, 0.65, -0.67],
          [0.77, 1.11, 0.62, -0.62],
          [1.16, 0.81, 0.39, -0.4],
        ])
        loft(frame, armor, [
          [-0.8, 0.73, 0.6, 0.27],
          [-0.38, 0.95, 0.77, 0.24],
          [0.51, 0.97, 0.72, 0.24],
          [1.12, 0.87, 0.45, 0.16],
        ])
        loft(frame, armor, [
          [-0.85, 0.49, -0.18, -0.43],
          [-0.28, 0.91, -0.22, -0.72],
          [0.79, 0.92, -0.27, -0.67],
          [1.13, 0.69, -0.29, -0.44],
        ])
        eye(0, 0.15, -1.14, 0.22)
        box(frame, silver, 0, 0.21, -1.04, 0.62, 0.105, 0.31)
        for (const side of [-1, 1]) {
          footprint(
            frame,
            armor,
            side,
            [
              [0.65, 0.53, -0.94],
              [0.7, 0.57, 0.79],
              [1.15, 0.42, 1.02],
              [1.28, 0.314, 0.53],
              [1.27, 0.309, -0.68],
              [1.09, 0.42, -0.95],
            ],
            0.72,
            dark,
          )
          for (let i = 0; i < 3; i++) {
            cannon(frame, side * (0.74 + 0.18 * i), 0.06, -0.99, 0.103, 0.6)
            box(frame, silver, side * (1.2 + 0.026 * (i % 2)), 0.004, 0.14 + i * 0.172, 0.13, 0.29, 0.078)
          }
          nozzle(side * 0.63, -0.14, 0.98, 0.3)
        }
        eye(0, 0.59, -0.8, 0.115, weak)
        break

      case 'hunter':
        loft(frame, armor, [
          [-1.03, 0.16, 0.03, -0.12],
          [-0.55, 0.37, 0.22, -0.22],
          [0.32, 0.44, 0.28, -0.24],
          [0.79, 0.31, 0.12, -0.13],
        ])
        eye(0, 0.06, -1.034, 0.109)
        for (const side of [-1, 1]) {
          footprint(
            frame,
            armor,
            side,
            [
              [0.26, 0.14, -0.67],
              [0.33, 0.17, 0.28],
              [0.65, 0.06, 0.65],
              [1.01, -0.03, 0.45],
              [1.08, -0.06, -0.25],
              [0.94, -0.01, -0.63],
              [0.68, 0.075, -0.48],
            ],
            0.125,
            dark,
          )
          loft(frame, dark, [
            [-0.33, 0.18, -0.21, -0.44],
            [0.04, 0.27, -0.15, -0.52],
            [0.71, 0.19, -0.19, -0.37],
          ])
          tube(frame, silver, side * 0.7, -0.16, -0.09, 0.125, 0.15, 0.81, 8)
          tube(frame, light, side * 0.7, -0.16, -0.52, 0.092, 0.106, 0.06, 6)
          tube(frame, dark, side * 0.7, -0.16, 0.37, 0.16, 0.138, 0.18, 8)
          nozzle(side * 0.28, -0.02, 0.75, 0.16)
        }
        break

      case 'repair':
        mesh(frame, new DodecahedronGeometry(0.57, 0), armor).scale.set(0.92, 0.74, 1.04)
        torus(rotor, silver, 0.65, 0.065, -0.02, 10).rotation.x = Math.PI / 2
        torus(rotor, light, 0.65, 0.022, -0.02, 10).rotation.x = Math.PI / 2
        eye(0, 0.03, -0.55, 0.22)
        nozzle(0, -0.09, 0.47, 0.24)
        for (const side of [-1, 1]) {
          const arm = side > 0 ? starboard : port
          rod(arm, dark, [side * 0.43, -0.14, -0.1], [side * 0.74, -0.3, -0.35], 0.073)
          rod(arm, silver, [side * 0.74, -0.3, -0.35], [side * 0.64, -0.42, -0.57], 0.065)
          box(arm, light, side * 0.62, -0.422, -0.59, 0.102, 0.069, 0.086)
          box(frame, white, side * 0.34, 0.18, -0.35, 0.038, 0.14, 0.046)
          box(frame, white, side * 0.34, 0.18, -0.35, 0.115, 0.034, 0.046)
        }
        break

      case 'ghost':
        loft(frame, dark, [
          [-0.91, 0.11, 0.08, -0.04],
          [-0.34, 0.4, 0.19, -0.19],
          [0.32, 0.49, 0.21, -0.17],
          [0.68, 0.29, 0.12, -0.11],
        ])
        eye(0, 0.038, -0.81, 0.1, weak)
        for (const side of [-1, 1]) {
          footprint(
            frame,
            armor,
            side,
            [
              [0.09, 0.14, -0.72],
              [0.14, 0.2, 0.25],
              [0.24, 0.15, 0.69],
              [0.55, 0.065, 0.87],
              [0.93, -0.083, 0.22],
              [0.799, -0.025, -0.03],
              [0.72, 0.071, -0.53],
              [0.41, 0.126, -0.28],
            ],
            0.084,
            dark,
          )
          footprint(
            frame,
            dark,
            side,
            [
              [0.32, 0.173, -0.22],
              [0.31, 0.185, 0.4],
              [0.51, 0.1, 0.41],
              [0.77, 0.008, 0.19],
              [0.63, 0.092, -0.3],
            ],
            0.04,
            black,
          )
          rod(frame, light, [side * 0.13, 0.15, -0.66], [side * 0.49, 0.103, -0.42], 0.022)
          nozzle(side * 0.22, -0.016, 0.6, 0.12)
        }
        break

      case 'miner':
        mesh(frame, new IcosahedronGeometry(0.64, 0), armor).scale.set(0.91, 1.04, 0.96)
        eye(0, 0.025, -0.62, 0.168)
        torus(frame, dark, 0.51, 0.082, -0.14, 8)
        torus(rotor, silver, 0.69, 0.067, 0.12, 8)
        for (let i = 0; i < 6; i++) {
          const a = (i * Math.PI) / 3
          const x = Math.cos(a)
          const y = Math.sin(a)
          const cell = tube(rotor, dark, x * 0.71, y * 0.71, 0.12, 0.15, 0.11, 0.26, 6)
          cell.rotation.set(0, 0, a - Math.PI / 2)
          mesh(rotor, new OctahedronGeometry(0.101, 0), light, x * 0.845, y * 0.845, 0.12)
        }
        nozzle(0, 0, 0.6, 0.23)
        break

      case 'sniper':
        loft(frame, armor, [
          [-1.02, 0.185, 0.12, -0.12],
          [-0.5, 0.27, 0.26, -0.21],
          [0.29, 0.34, 0.36, -0.3],
          [0.64, 0.29, 0.205, -0.2],
          [0.89, 0.145, 0.12, -0.12],
        ])
        eye(0, 0.25, -0.59, 0.15)
        cannon(frame, 0, -0.065, -0.65, 0.12, 0.83)
        eye(0, -0.07, -1.13, 0.083, weak)
        for (const side of [-1, 1]) {
          footprint(
            frame,
            dark,
            side,
            [
              [0.17, 0.19, -0.63],
              [0.2, 0.22, 0.53],
              [0.39, 0.14, 0.81],
              [0.8, -0.1, 0.59],
              [0.76, -0.07, -0.32],
              [0.53, 0.045, -0.55],
            ],
            0.11,
            armor,
          )
          rod(frame, silver, [side * 0.74, -0.037, -0.3], [side * 0.435, 0.117, 0.59], 0.037)
          rod(frame, light, [side * 0.7, -0.012, -0.24], [side * 0.48, 0.113, 0.43], 0.024)
          nozzle(side * 0.3, -0.055, 0.6, 0.16)
        }
        break

      case 'forge':
        loft(frame, black, [
          [-2.0, 0.77, 0.6, -0.81],
          [-1.4, 1.65, 1.1, -1.23],
          [-0.18, 1.8, 1.21, -1.21],
          [1.57, 1.79, 1.09, -1.16],
          [2.08, 1.36, 0.72, -0.83],
        ])
        loft(frame, armor, [
          [-1.82, 0.79, 0.78, 0.28],
          [-1.29, 1.29, 1.17, 0.41],
          [0.19, 1.47, 1.43, 0.44],
          [1.41, 1.21, 1.13, 0.39],
          [1.87, 0.88, 0.84, 0.3],
        ])
        loft(frame, armor, [
          [-1.87, 0.69, -0.16, -0.77],
          [-0.73, 1.32, -0.37, -1.36],
          [1.19, 1.34, -0.41, -1.25],
          [1.98, 0.91, -0.29, -0.96],
        ])
        tube(frame, silver, 0, -0.12, 2.13, 0.86, 0.73, 0.42, 10)
        torus(rotor, light, 0.61, 0.058, 2.38)
        tube(weak, warning, 0, -0.12, 2.37, 0.45, 0.54, 0.12, 10)
        tube(weak, white, 0, -0.12, 2.44, 0.24, 0.31, 0.055, 8)
        eye(0, 0.33, -1.982, 0.3)
        for (const side of [-1, 1]) {
          footprint(
            frame,
            armor,
            side,
            [
              [1.14, 0.81, -1.62],
              [1.22, 0.91, 1.52],
              [1.87, 0.65, 1.89],
              [2.12, 0.5, 1.05],
              [2.28, 0.48, -0.77],
              [2.02, 0.54, -1.46],
            ],
            0.85,
            dark,
          )
          for (let i = 0; i < 3; i++) {
            const x = side * (1.28 + i * 0.3)
            cannon(frame, x, -0.16, -1.47 + i * 0.09, 0.157, 0.82)
            box(frame, silver, x, 0.84 - i * 0.08, 0.69, 0.159, 0.058, 0.5)
            box(frame, light, side * 2.03, 0.26, -0.12 + i * 0.45, 0.073, 0.12, 0.21)
          }
          nozzle(side * 1.27, -0.28, 1.89, 0.34)
        }
        break

      case 'queen':
        loft(frame, armor, [
          [-1.82, 0.23, 0.09, -0.19],
          [-1.16, 0.7, 0.48, -0.48],
          [0.01, 0.94, 0.71, -0.67],
          [0.85, 0.81, 0.61, -0.47],
          [1.57, 0.39, 0.38, -0.29],
          [1.91, 0.236, 0.13, -0.11],
        ])
        loft(frame, dark, [
          [-0.99, 0.4, 0.5, 0.23],
          [-0.12, 0.62, 0.91, 0.38],
          [0.94, 0.51, 0.73, 0.35],
          [1.46, 0.27, 0.41, 0.26],
        ])
        eye(0, 0.124, -1.73, 0.24)
        nozzle(0, 0.01, 1.79, 0.29)
        for (const side of [-1, 1]) {
          const wing = side > 0 ? starboard : port
          footprint(
            wing,
            armor,
            side,
            [
              [0.54, 0.53, -0.8],
              [0.5, 0.52, 0.62],
              [1.08, 0.34, 1.37],
              [1.86, 0.13, 0.99],
              [2.11, -0.02, 0.16],
              [2.01, 0.11, -0.78],
              [1.84, 0.243, -1.35],
              [1.37, 0.37, -0.8],
            ],
            0.14,
            dark,
          )
          footprint(
            wing,
            black,
            side,
            [
              [1.29, 0.35, -0.71],
              [0.93, 0.4, 0.39],
              [1.53, 0.26, 0.59],
              [1.88, 0.18, -0.16],
              [1.8, 0.25, -0.7],
            ],
            0.058,
          )
          rod(wing, light, [side * 1.35, 0.373, -0.69], [side * 1.8, 0.267, -0.68], 0.043)
          rod(wing, dark, [side * 0.6, -0.29, 0.25], [side * 1.17, -0.43, -0.66], 0.095)
          rod(wing, silver, [side * 1.17, -0.43, -0.66], [side * 1.08, -0.36, -1.34], 0.066)
          mesh(weak, new OctahedronGeometry(0.27, 0), light, side * 0.88, -0.02, 0.22).scale.set(
            0.47,
            1.05,
            1,
          )
          cannon(frame, side * 0.56, -0.18, -0.85, 0.139, 0.54)
        }
        break

      case 'core':
        mesh(frame, new DodecahedronGeometry(1.48, 0), armor).scale.set(1, 1, 1.14)
        torus(frame, dark, 1.58, 0.131, 0.04, 12)
        torus(rotor, silver, 1.72, 0.081, 0, 12)
        torus(rotor, light, 1.76, 0.026, 0, 12)
        tube(frame, dark, 0, 0, -1.47, 0.87, 0.94, 0.46, 10)
        torus(frame, silver, 0.77, 0.098, -1.69, 10)
        torus(weak, light, 0.55, 0.079, -1.76, 10)
        mesh(weak, new IcosahedronGeometry(0.56, 1), light, 0, 0, -1.73).scale.set(1, 1, 0.59)
        mesh(weak, new OctahedronGeometry(0.23, 0), white, 0, 0, -2.015).scale.set(1.15, 1.15, 0.41)
        for (let i = 0; i < 8; i++) {
          const part = new Group()
          part.rotation.z = (i * Math.PI) / 4
          frame.add(part)
          rod(part, dark, [1.24, 0, 0.26], [1.96, 0, 0.08], 0.166)
          const shell = mesh(part, new DodecahedronGeometry(0.47, 0), armor, 2.05, 0, 0.02)
          shell.scale.set(1.08, 0.7, 1.4)
          box(part, silver, 2.12, 0, -0.47, 0.38, 0.26, 0.21)
          box(part, light, 2.2, 0, -0.59, 0.23, 0.1, 0.045)
          if (i % 2 === 0)
            nozzle(Math.cos((i * Math.PI) / 4) * 1.01, Math.sin((i * Math.PI) / 4) * 1.01, 1.33, 0.25)
          box(
            rotor,
            light,
            Math.cos((i * Math.PI) / 4) * 1.76,
            Math.sin((i * Math.PI) / 4) * 1.76,
            0.065,
            0.1,
            0.1,
            0.23,
          )
        }
        break
    }

    outerHull(frame, kind, enemyColors[kind])
    for (const part of [frame, rotor, weak, aft, port, starboard]) {
      if (part.children.length) root.add(bake(part))
    }
    source.set(kind, root)
  }
  return source
}

export function fadeMaterials(root: Group) {
  const faded = new Map<object, ReturnType<typeof metal>>()
  root.traverse((part) => {
    if (!(part instanceof Mesh)) return
    const base = part.material
    let material = faded.get(base)
    if (!material) {
      material = metal(0x528bd4, 0.5, 0.2)
      material.emissive.setHex(0x16478a)
      material.emissiveIntensity = 0.48
      material.transparent = true
      material.opacity = 0.105
      material.depthWrite = false
      faded.set(base, material)
    }
    part.material = material
  })
}
