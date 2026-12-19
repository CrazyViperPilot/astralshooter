import { Group, TorusGeometry } from 'three'
import { bake, box, footprint, glow, loft, mesh, metal, plate, rod, tube } from './kit'
import { exhaustPlumes } from './exhaust'
import { canopyGlass } from './glass'

type Point = [number, number, number]

export function ship() {
  const result = new Group()
  result.name = 'F-07'
  const pearl = metal(0xc8d3db, 0.36, 0.34)
  const white = metal(0xebedef, 0.29, 0.41)
  const sideArmor = metal(0x667783, 0.64, 0.48)
  const graphite = metal(0x273340, 0.67, 0.44)
  const black = metal(0x131e27, 0.58, 0.5)
  const steel = metal(0x7f919e, 0.82, 0.35)
  const orange = metal(0xc8511c, 0.43, 0.47)
  const lettering = metal(0xb9c7ca, 0.23, 0.62)
  const ceramic = metal(0x202c34, 0.27, 0.59)
  const canopy = canopyGlass()
  const glassEdge = metal(0x2d6872, 0.54, 0.24)
  const cyan = glow(0x17c8fc, 3.2)
  const ice = glow(0xa6f4ff, 3.8)
  const amber = glow(0xff6929, 1.65)
  const red = glow(0xff323d, 2.3)

  loft(result, graphite, [
    [-5.62, 0.18, 0.04, -0.2],
    [-4.6, 0.59, 0.25, -0.45],
    [-2.7, 1.04, 0.5, -0.64],
    [-0.75, 1.46, 0.71, -0.85],
    [1.3, 1.64, 0.7, -1.02],
    [3.58, 1.34, 0.49, -0.85],
    [4.1, 0.91, 0.21, -0.61],
  ])
  loft(result, pearl, [
    [-5.67, 0.16, 0.08, -0.12],
    [-4.96, 0.44, 0.22, -0.17],
    [-3.6, 0.81, 0.46, 0.02],
    [-2.5, 1.04, 0.56, 0.1],
    [-1.57, 1.19, 0.6, 0.12],
    [-1.32, 1.29, 0.56, 0.21],
  ])
  loft(result, sideArmor, [
    [-4.86, 0.32, -0.08, -0.28],
    [-3.92, 0.54, -0.17, -0.51],
    [-2.6, 0.73, -0.25, -0.79],
    [-0.3, 1.07, -0.46, -1.05],
    [2.26, 1.11, -0.52, -1.13],
    [3.68, 0.69, -0.35, -0.81],
  ])
  loft(result, white, [
    [0.63, 1.25, 0.75, 0.21],
    [1.38, 1.45, 0.9, 0.07],
    [2.65, 1.37, 0.88, 0.04],
    [3.55, 1.27, 0.59, 0.02],
    [4.19, 0.85, 0.3, -0.21],
  ])
  plate(
    result,
    orange,
    [
      [-0.14, 0.093, -5.66],
      [-0.28, 0.225, -4.96],
      [-0.39, 0.361, -4.16],
      [0.12, 0.361, -4.16],
      [0.07, 0.225, -4.96],
      [0.02, 0.093, -5.66],
    ],
    0.006,
  )
  plate(
    result,
    graphite,
    [
      [-0.25, 0.435, -3.78],
      [-0.31, 0.495, -3.41],
      [0.45, 0.495, -3.41],
      [0.36, 0.435, -3.78],
    ],
    0.012,
  )
  plate(
    result,
    ceramic,
    [
      [-0.46, 0.527, -3.2],
      [-0.55, 0.599, -2.41],
      [0.53, 0.599, -2.41],
      [0.47, 0.527, -3.2],
    ],
    0.012,
  )
  for (let i = 0; i < 5; i++)
    box(result, steel, -0.34 + 0.17 * i, 0.553, -2.96, 0.075, 0.027, 0.25).rotation.x = -0.105
  for (const x of [-0.4, 0.4]) box(result, ice, x, 0.608, -2.52, 0.059, 0.019, 0.13)
  for (const side of [-1, 1]) {
    const p = (x: number) => x * side
    footprint(
      result,
      pearl,
      side,
      [
        [0.16, 0.272, -4.59],
        [0.21, 0.383, -4.0],
        [0.44, 0.391, -3.96],
        [0.51, 0.34, -4.25],
        [0.38, 0.276, -4.57],
      ],
      0.013,
      graphite,
    )
    footprint(
      result,
      ceramic,
      side,
      [
        [0.2, 0.365, -4.11],
        [0.23, 0.391, -3.95],
        [0.44, 0.394, -3.94],
        [0.43, 0.373, -4.06],
      ],
      0.009,
    )
    box(result, steel, p(0.314), 0.389, -3.987, 0.158, 0.016, 0.029).rotation.x = -0.17
    rod(result, graphite, [p(0.34), 0.211, -5.0], [p(0.48), 0.316, -4.37], 0.009)
    rod(result, sideArmor, [p(0.33), 0.494, -3.38], [p(0.56), 0.522, -3.01], 0.01)
    rod(result, graphite, [p(0.62), 0.498, -3.13], [p(0.76), 0.555, -2.61], 0.012)
    const sideHatch = new Group()
    sideHatch.position.set(p(0.804), 0.135, -3.42)
    sideHatch.rotation.y = (Math.PI / 2) * side
    sideHatch.rotation.x = side * -0.14
    result.add(sideHatch)
    box(sideHatch, graphite, 0, 0, 0, 0.45, 0.116, 0.053)
    box(sideHatch, sideArmor, 0, 0.012, 0.028, 0.34, 0.07, 0.022)
    for (let i = 0; i < 4; i++)
      box(sideHatch, orange, 0.022 + i * 0.06, -0.008, 0.041, 0.031, 0.019, 0.012).rotation.z = -0.53
    box(sideHatch, steel, -0.139, 0.012, 0.042, 0.03, 0.038, 0.014)
  }

  loft(
    result,
    black,
    [
      [-2.72, 0.35, 0.59, 0.4],
      [-1.99, 0.78, 0.97, 0.44],
      [-0.91, 0.93, 1.53, 0.44],
      [0.23, 0.91, 1.61, 0.47],
      [1.14, 0.66, 1.22, 0.58],
      [1.63, 0.51, 0.88, 0.58],
    ],
    0.7,
  )
  loft(
    result,
    canopy,
    [
      [-2.48, 0.34, 0.627, 0.593],
      [-1.94, 0.72, 0.993, 0.59],
      [-0.86, 0.865, 1.555, 0.622],
      [0.18, 0.84, 1.635, 0.64],
      [1.02, 0.59, 1.28, 0.72],
      [1.46, 0.42, 0.94, 0.75],
    ],
    0.7,
  )
  for (const side of [-1, 1]) {
    const sx = (x: number) => side * x
    const rail: Point[] = [
      [sx(0.32), 0.626, -2.5],
      [sx(0.71), 0.71, -1.93],
      [sx(0.856), 0.887, -0.86],
      [sx(0.834), 0.945, 0.18],
      [sx(0.58), 0.94, 1.02],
      [sx(0.41), 0.89, 1.47],
    ]
    for (let i = 1; i < rail.length; i++) rod(result, glassEdge, rail[i - 1], rail[i], 0.028)
    rod(result, graphite, [sx(0.6), 1.552, -0.86], [sx(0.865), 1.26, -0.86], 0.024)
    rod(result, graphite, [sx(0.585), 1.638, 0.18], [sx(0.84), 1.32, 0.18], 0.028)
    rod(result, steel, [sx(0.24), 0.742, -2.32], [sx(0.51), 1.416, -1.1], 0.018)
  }
  rod(result, graphite, [-0.603, 1.557, -0.86], [0.603, 1.557, -0.86], 0.024)
  rod(result, steel, [-0.586, 1.642, 0.18], [0.586, 1.642, 0.18], 0.029)
  rod(result, graphite, [0.0, 0.635, -2.48], [0.0, 0.996, -1.94], 0.016)

  for (const side of [-1, 1]) {
    const put = (x: number) => x * side
    footprint(
      result,
      graphite,
      side,
      [
        [0.8, 0.26, -3.05],
        [0.64, 0.19, 3.46],
        [2.29, 0.08, 3.77],
        [3.54, -0.12, 3.03],
        [5.4, -0.3, 1.81],
        [5.57, -0.31, 0.89],
        [4.79, -0.22, 0.37],
        [2.3, 0.19, -0.74],
      ],
      0.28,
      black,
    )
    footprint(
      result,
      sideArmor,
      side,
      [
        [2.1, 0.311, -0.84],
        [1.66, 0.32, 2.67],
        [3.5, -0.005, 2.95],
        [5.35, -0.194, 1.77],
        [5.52, -0.205, 0.94],
        [4.72, -0.123, 0.49],
      ],
      0.23,
      graphite,
    )
    footprint(
      result,
      white,
      side,
      [
        [1.94, 0.365, -0.9],
        [1.76, 0.35, 2.42],
        [3.4, 0.08, 2.73],
        [4.13, -0.025, 2.27],
        [4.7, -0.103, 1.62],
        [5.21, -0.165, 1.1],
        [4.6, -0.084, 0.6],
      ],
      0.083,
      sideArmor,
    )
    footprint(
      result,
      pearl,
      side,
      [
        [4.62, -0.062, 0.61],
        [4.17, 0.013, 1.37],
        [4.42, -0.005, 1.55],
        [5.28, -0.141, 1.21],
        [5.41, -0.171, 0.99],
      ],
      0.062,
      graphite,
    )
    footprint(
      result,
      orange,
      side,
      [
        [3.46, 0.117, -0.126],
        [3.17, 0.16, 0.52],
        [3.73, 0.075, 0.85],
        [4.43, -0.039, 0.56],
      ],
      0.018,
      graphite,
    )
    footprint(
      result,
      orange,
      side,
      [
        [4.1, 0.019, 1.09],
        [3.67, 0.081, 1.32],
        [4.39, -0.015, 1.95],
        [4.59, -0.063, 1.72],
        [4.81, -0.095, 1.51],
      ],
      0.014,
    )
    footprint(
      result,
      graphite,
      side,
      [
        [4.12, 0.028, 1.47],
        [3.83, 0.08, 1.67],
        [3.98, 0.048, 1.8],
        [4.55, -0.033, 1.75],
      ],
      0.011,
    )
    footprint(
      result,
      ceramic,
      side,
      [
        [4.59, -0.077, 1.89],
        [4.37, -0.038, 2.19],
        [4.81, -0.143, 2.12],
        [5.19, -0.175, 1.82],
      ],
      0.081,
      graphite,
    )
    footprint(
      result,
      graphite,
      side,
      [
        [1.06, 0.471, -2.08],
        [0.92, 0.445, 0.86],
        [1.57, 0.38, 1.3],
        [2.57, 0.18, 0.31],
        [2.22, 0.25, -0.39],
      ],
      0.16,
      black,
    )
    footprint(
      result,
      pearl,
      side,
      [
        [1.06, 0.521, -2.1],
        [1.08, 0.53, -0.55],
        [1.48, 0.44, -0.25],
        [2.15, 0.29, -0.44],
        [1.88, 0.37, -1.01],
      ],
      0.17,
      graphite,
    )
    footprint(
      result,
      white,
      side,
      [
        [1.22, 0.405, 1.13],
        [0.99, 0.38, 3.34],
        [2.19, 0.29, 3.57],
        [2.85, 0.18, 2.75],
        [2.49, 0.22, 1.67],
      ],
      0.1,
      sideArmor,
    )
    footprint(
      result,
      graphite,
      side,
      [
        [1.32, 0.451, 1.5],
        [1.17, 0.43, 2.57],
        [1.84, 0.39, 2.52],
        [2.19, 0.33, 1.86],
      ],
      0.039,
      black,
    )
    for (let i = 0; i < 6; i++) {
      const fin = box(
        result,
        steel,
        put(1.48 + i * 0.025),
        0.448 - i * 0.002,
        1.77 + 0.125 * i,
        0.54,
        0.032,
        0.046,
      )
      fin.rotation.y = side * -0.3
      fin.rotation.z = side * -0.11
    }

    const nacelle = new Group()
    nacelle.position.set(put(2.4), -0.24, 0)
    result.add(nacelle)
    loft(nacelle, black, [
      [-2.39, 0.218, 0.24, -0.25],
      [-1.65, 0.49, 0.44, -0.48],
      [-0.44, 0.66, 0.55, -0.54],
      [1.68, 0.77, 0.7, -0.74],
      [3.4, 0.77, 0.65, -0.79],
      [4.1, 0.59, 0.53, -0.63],
    ])
    loft(nacelle, pearl, [
      [-2.36, 0.23, 0.29, 0.01],
      [-1.64, 0.47, 0.5, -0.03],
      [-0.56, 0.63, 0.57, -0.148],
      [0.12, 0.675, 0.54, -0.17],
    ])
    loft(nacelle, white, [
      [0.31, 0.64, 0.56, -0.09],
      [1.04, 0.76, 0.7, -0.17],
      [2.2, 0.79, 0.76, -0.2],
      [3.3, 0.79, 0.62, -0.33],
      [3.79, 0.63, 0.48, -0.35],
    ])
    loft(nacelle, sideArmor, [
      [-0.47, 0.63, -0.23, -0.45],
      [1.41, 0.8, -0.263, -0.73],
      [2.96, 0.82, -0.28, -0.75],
      [3.9, 0.62, -0.36, -0.61],
    ])
    footprint(
      nacelle,
      graphite,
      side,
      [
        [0.019, 0.447, -1.85],
        [0.065, 0.522, -1.34],
        [0.24, 0.533, -1.28],
        [0.335, 0.512, -1.56],
        [0.196, 0.47, -1.75],
      ],
      0.016,
    )
    footprint(
      nacelle,
      sideArmor,
      side,
      [
        [0.04, 0.449, -1.85],
        [0.08, 0.492, -1.67],
        [0.246, 0.501, -1.61],
        [0.192, 0.474, -1.74],
      ],
      0.012,
    )
    for (let i = 0; i < 5; i++) {
      const rail = box(
        nacelle,
        i === 4 ? ice : steel,
        put(0.19 - i * 0.009),
        0.497 + i * 0.006,
        -1.6 + i * 0.052,
        0.155 + i * 0.006,
        0.016,
        0.025,
      )
      rail.rotation.y = side * 0.19
      rail.rotation.x = -0.092
    }
    footprint(
      nacelle,
      orange,
      side,
      [
        [-0.29, 0.54, -1.2],
        [-0.32, 0.56, -0.92],
        [-0.18, 0.562, -0.91],
        [-0.145, 0.542, -1.18],
      ],
      0.008,
    )
    rod(nacelle, graphite, [put(0.24), 0.426, -1.996], [put(0.33), 0.504, -1.649], 0.011)
    rod(nacelle, graphite, [put(0.33), 0.504, -1.649], [put(0.4), 0.525, -1.28], 0.011)
    rod(nacelle, sideArmor, [put(0.34), 0.569, -0.59], [put(0.32), 0.553, -0.13], 0.01)
    rod(nacelle, sideArmor, [put(0.35), 0.638, 0.72], [put(0.34), 0.688, 1.016], 0.012)
    for (const z of [-1.01, -0.78, -0.52]) {
      const crease = box(nacelle, graphite, put(0.51), 0.248, z, 0.026, 0.1, 0.118)
      crease.rotation.y = -side * 0.19
    }
    tube(nacelle, steel, 0, -0.025, 3.88, 0.64, 0.66, 0.48, 12)
    tube(nacelle, graphite, 0, -0.025, 4.12, 0.67, 0.56, 0.42, 12, true)
    tube(nacelle, black, 0, -0.025, 4.245, 0.5, 0.47, 0.13, 12)
    tube(nacelle, cyan, 0, -0.025, 4.274, 0.43, 0.435, 0.083, 12)
    tube(nacelle, ice, 0, -0.025, 4.322, 0.239, 0.306, 0.018, 12)
    mesh(nacelle, new TorusGeometry(0.386, 0.042, 6, 12), ice, 0, -0.025, 4.335)
    mesh(nacelle, new TorusGeometry(0.552, 0.039, 5, 12), steel, 0, -0.025, 4.295)
    for (let i = 0; i < 12; i++) {
      const angle = ((i + 0.5) * Math.PI) / 6
      const x = Math.cos(angle) * 0.61
      const y = Math.sin(angle) * 0.61 - 0.025
      const clamp = box(nacelle, i % 3 ? steel : orange, x, y, 4.023, 0.082, 0.09, 0.4)
      clamp.rotation.z = angle
    }
    footprint(
      nacelle,
      graphite,
      side,
      [
        [0.055, 0.546, -0.64],
        [-0.21, 0.586, -0.48],
        [-0.31, 0.602, 0.04],
        [0.31, 0.602, 0.04],
        [0.26, 0.548, -0.56],
      ],
      0.043,
      black,
    )
    for (let i = 0; i < 4; i++)
      box(nacelle, i === 3 ? cyan : sideArmor, 0, 0.598, -0.39 + i * 0.12, 0.4 + i * 0.025, 0.023, 0.045)
    for (const z of [1.37, 1.63, 1.89, 2.15]) {
      box(nacelle, graphite, put(0.699), 0.229, z, 0.13, 0.17, 0.164)
      box(nacelle, steel, put(0.763), 0.236, z, 0.022, 0.081, 0.085)
    }
    box(nacelle, cyan, put(0.768), 0.216, 2.595, 0.017, 0.05, 0.26)
    box(nacelle, cyan, put(0.76), 0.21, 2.94, 0.016, 0.05, 0.26)
    box(nacelle, black, put(0.32), 0.734, 1.88, 0.42, 0.045, 1.25).rotation.z = side * -0.12
    for (let i = 0; i < 8; i++) {
      box(
        nacelle,
        i % 2 ? steel : graphite,
        put(0.32),
        0.762,
        1.4 + i * 0.132,
        0.34,
        0.025,
        0.055,
      ).rotation.z = side * -0.12
    }
    const fin = new Group()
    fin.position.set(put(2.84), 0.31, 2.48)
    fin.rotation.z = side * -0.29
    result.add(fin)
    footprint(
      fin,
      sideArmor,
      side,
      [
        [-0.17, 0.02, -1.45],
        [-0.22, 0.1, 1.08],
        [0.09, 0.2, 1.35],
        [0.19, 0.07, -0.2],
      ],
      0.17,
      graphite,
    )
    loft(
      fin,
      pearl,
      [
        [-1.42, 0.085, 0.08, -0.01],
        [-0.75, 0.109, 0.91, -0.05],
        [0.45, 0.105, 1.88, -0.015],
        [1.17, 0.087, 1.42, 0.02],
        [1.33, 0.072, 0.12, 0.02],
      ],
      0.69,
    )
    loft(
      fin,
      orange,
      [
        [0.23, 0.108, 1.698, 1.31],
        [0.45, 0.112, 1.894, 1.427],
        [0.96, 0.099, 1.56, 1.148],
        [1.12, 0.089, 1.459, 1.071],
      ],
      0.7,
    )
    rod(fin, graphite, [put(0.096), 1.18, 0.4], [put(0.091), 1.02, 1.04], 0.022)
    box(fin, ice, put(0.087), 1.531, 0.78, 0.026, 0.035, 0.28).rotation.x = 0.55
    rod(fin, graphite, [put(0.097), 0.28, -0.45], [put(0.108), 0.57, 0.14], 0.009)
    rod(fin, graphite, [put(0.108), 0.57, 0.14], [put(0.104), 0.63, 1.0], 0.009)
    rod(fin, steel, [put(0.101), 0.241, -0.32], [put(0.104), 0.435, 0.02], 0.011)
    const placard = new Group()
    placard.position.set(put(0.112), 0.688, 0.54)
    placard.rotation.y = (side * Math.PI) / 2
    fin.add(placard)
    box(placard, sideArmor, -0.067, 0.102, 0.008, 0.47, 0.216, 0.012)
    box(placard, pearl, -0.067, 0.102, 0.017, 0.444, 0.195, 0.01)
    const code = [
      [-0.194, 0.164, 0.099, 0.021],
      [-0.239, 0.124, 0.019, 0.073],
      [-0.148, 0.124, 0.019, 0.073],
      [-0.239, 0.071, 0.019, 0.06],
      [-0.148, 0.071, 0.019, 0.06],
      [-0.194, 0.043, 0.099, 0.021],
      [-0.031, 0.164, 0.102, 0.021],
      [-0.011, 0.092, 0.019, 0.135],
    ]
    for (const [x, y, w, h] of code) {
      const glyph = box(placard, ceramic, x, y, 0.024, w, h, 0.009)
      if (x === -0.011) glyph.rotation.z = -0.29
    }
    for (let i = 0; i < 3; i++)
      box(placard, orange, 0.062 + i * 0.036, 0.055, 0.025, 0.02, 0.113, 0.008).rotation.z = -0.32

    const gun = new Group()
    gun.position.set(put(4.44), -0.25, 0.3)
    result.add(gun)
    loft(gun, graphite, [
      [-1.21, 0.1, 0.087, -0.1],
      [-0.6, 0.22, 0.154, -0.16],
      [0.59, 0.264, 0.162, -0.16],
      [1.45, 0.172, 0.085, -0.146],
    ])
    loft(gun, pearl, [
      [-0.59, 0.214, 0.18, 0.08],
      [0.55, 0.254, 0.198, 0.07],
      [1.23, 0.192, 0.132, 0.04],
    ])
    tube(gun, steel, 0, -0.015, -1.195, 0.087, 0.13, 0.735, 8)
    tube(gun, graphite, 0, -0.015, -1.61, 0.12, 0.123, 0.26, 8)
    tube(gun, black, 0, -0.015, -1.751, 0.076, 0.077, 0.035, 8)
    tube(gun, cyan, 0, -0.015, -1.771, 0.035, 0.036, 0.01, 8)
    for (const z of [-1.43, -1.22, -1.0]) tube(gun, graphite, 0, -0.015, z, 0.116, 0.117, 0.057, 8)
    for (let i = 0; i < 5; i++) box(gun, black, put(0.179), 0.15, -0.41 + i * 0.13, 0.06, 0.05, 0.055)
    box(result, side > 0 ? cyan : red, put(5.43), -0.22, 1.009, 0.15, 0.055, 0.27).rotation.y = side * -0.51
    box(result, ice, put(5.37), -0.158, 1.08, 0.11, 0.018, 0.1)
    box(result, amber, put(3.75), -0.01, 2.65, 0.12, 0.037, 0.17).rotation.y = side * 0.56

    for (const [x, y, z] of [
      [0.42, 0.227, -4.95],
      [0.677, 0.391, -3.92],
      [0.78, 0.477, -3.39],
      [0.97, 0.564, -2.38],
      [1.15, 0.501, -1.84],
      [2.35, 0.299, -0.25],
      [2.5, 0.286, 0.31],
      [3.27, 0.168, 0.98],
      [3.34, 0.123, 2.42],
      [4.41, -0.009, 1.48],
      [4.66, -0.07, 0.72],
      [1.21, 0.412, 3.12],
      [1.89, 0.362, 3.21],
    ]) {
      const rivet = tube(result, steel, put(x), y, z, 0.028, 0.034, 0.019, 6)
      rivet.rotation.x = 0
    }

    for (const [x1, y1, z1, x2, y2, z2] of [
      [0.63, 0.326, -4.1, 0.306, 0.326, -4.12],
      [0.51, 0.454, -3.62, 0.75, 0.456, -3.44],
      [1.13, 0.477, -1.24, 1.74, 0.409, -1.03],
      [2.57, 0.245, 0.81, 3.05, 0.212, 0.4],
      [2.76, 0.233, 1.06, 3.55, 0.142, 1.57],
      [3.08, 0.162, 2.37, 3.47, 0.101, 2.62],
      [1.15, 0.526, 2.8, 1.82, 0.418, 3.07],
    ]) {
      rod(result, graphite, [put(x1), y1, z1], [put(x2), y2, z2], 0.011)
    }
  }

  for (const x of [-0.46, 0.46]) {
    box(result, graphite, x, 0.84, 2.36, 0.56, 0.091, 1.0)
    for (let i = 0; i < 6; i++)
      box(result, i === 3 ? cyan : steel, x, 0.897, 2.01 + i * 0.146, 0.47, 0.028, 0.056)
  }
  box(result, black, 0, 0.872, 2.52, 0.15, 0.036, 0.76)
  for (let i = 0; i < 3; i++) box(result, amber, 0, 0.899, 2.24 + i * 0.18, 0.077, 0.02, 0.071)

  // Industrial stencil markings use beveled strokes as fixed pieces of the livery.
  const numeral = (x: number, z: number, scale: number, y: number, flags: string, tilt = 0) => {
    const strokes = [
      [0.025, 0.03, 0.17, 0.028],
      [0.019, 0.09, 0.028, 0.105],
      [0.173, 0.09, 0.028, 0.105],
      [0.025, 0.15, 0.17, 0.027],
      [0.019, 0.216, 0.028, 0.107],
      [0.173, 0.216, 0.028, 0.107],
      [0.025, 0.278, 0.17, 0.028],
    ]
    const group = new Group()
    group.position.set(x, y, z)
    group.rotation.z = tilt
    result.add(group)
    for (const index of flags) {
      const [a, b, w, d] = strokes[Number(index)]
      box(
        group,
        ceramic,
        (index === '0' || index === '3' || index === '6' ? 0.096 : a) * scale,
        0,
        b * scale,
        w * scale,
        0.012,
        d * scale,
      )
    }
  }
  numeral(2.8, 1.08, 1.48, 0.218, '012456', -0.16)
  numeral(3.117, 1.08, 1.48, 0.165, '025', -0.16)
  numeral(-3.39, 1.08, 1.48, 0.126, '012456', 0.16)
  numeral(-3.07, 1.08, 1.48, 0.177, '025', 0.16)
  for (let i = 0; i < 4; i++) {
    const hazard = box(result, lettering, 0.83 + 0.053 * i, 0.847, 1.58, 0.029, 0.012, 0.174)
    hazard.rotation.y = -0.37
  }
  const ant = new Group()
  ant.position.set(-0.94, 0.6, 3.22)
  result.add(ant)
  rod(ant, graphite, [0, 0, 0], [-0.046, 0.36, 0.22], 0.034)
  rod(ant, steel, [-0.046, 0.36, 0.22], [-0.11, 0.68, 0.51], 0.014)
  box(ant, red, -0.11, 0.68, 0.51, 0.039, 0.038, 0.046)
  bake(result)
  exhaustPlumes(result)
  return result
}
