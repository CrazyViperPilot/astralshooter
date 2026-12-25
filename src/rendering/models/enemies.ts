import { Group } from 'three'
import { profiles } from '../../combat/enemies'
import { kinds, type Kind } from '../../core/types'
import { creatureHide, Sculpt } from './creature'
import type { Point, Rib, Skin } from './creature'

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
  warden: 0xffb52e,
}

const carbon = 0x1b2129
const bone = 0x9c9482
const both = [-1, 1]

/** Mehrgliedriges Bein mit Knien und Klaue. */
function leg(
  body: Sculpt,
  points: Point[],
  thick: number,
  skin: { back: number; tip: number },
  phase: number,
  swing: Point,
  flare: Point = [0, 0, 0],
) {
  const [hip, knee, ankle, claw] = points
  const upper = body.joint(hip, { swing, speed: 3.1, phase, flare })
  const span = (a: Point, b: Point, t: number): Point => [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ]
  const rib = (p: Point, r: number): Rib => [...p, r, r]
  upper.sweep([rib(hip, thick * 0.8), rib(span(hip, knee, 0.45), thick * 1.25), rib(knee, thick * 0.62)], {
    back: skin.back,
    belly: carbon,
    sides: 8,
    steps: 6,
  })
  upper.orb(knee, thick * 0.78, carbon, 0, 7)
  const lower = upper.joint(knee, {
    swing: [swing[0] * 1.3, swing[1] * 1.2, swing[2] * -1.5],
    speed: 3.1,
    phase: phase + 0.9,
    flare: [flare[0] * 0.6, flare[1] * 0.6, flare[2] * 0.6],
  })
  lower.sweep(
    [
      rib(knee, thick * 0.6),
      rib(span(knee, ankle, 0.4), thick * 0.82),
      rib(ankle, thick * 0.42),
      rib(claw, 0.006),
    ],
    { back: skin.back, belly: carbon, tip: skin.tip, sides: 8, steps: 8 },
  )
}

/** Biegsame Kette für Schwänze und Tentakel, weich über mehrere Knochen verteilt. */
function chain(
  body: Sculpt,
  points: Point[],
  radius: (t: number) => number,
  skin: Skin,
  options: { swing: Point; speed: number; phase: number; flare?: Point },
) {
  const links: Sculpt[] = []
  for (let i = 0; i < 4; i++) {
    const pivot = points[Math.round((i * (points.length - 1)) / 4)]
    links.push(
      (links[i - 1] ?? body).joint(pivot, {
        swing: options.swing,
        speed: options.speed,
        phase: options.phase - i * 0.8,
        flare: options.flare,
      }),
    )
  }
  body.sweep(
    points.map((p, i): Rib => {
      const r = radius(i / (points.length - 1))
      return [...p, r, r]
    }),
    skin,
    links,
  )
  return links[3]
}

const flip = (side: number, points: Point[]) => points.map(([x, y, z]): Point => [x * side, y, z])

// Alle Körper sind auf eine Trefferkugel mit Radius 1 entworfen und blicken nach -Z.
const shapes: Record<Kind, (body: Sculpt, color: number) => void> = {
  /** Aufklärer: schlanke Libelle mit vier schwirrenden Flügeln. */
  scout(body, color) {
    body.sweep(
      [
        [0, 0.06, -0.98, 0.05, 0.05],
        [0, 0.08, -0.72, 0.27, 0.23],
        [0, 0.12, -0.28, 0.35, 0.36],
        [0, 0.1, 0.12, 0.25, 0.25],
        [0, 0.04, 0.32, 0.12, 0.13],
      ],
      { back: 0xb57a26, belly: 0x3a2a1c, plates: 3, lip: 0.16, sides: 14 },
    )
    for (const side of both) {
      body.orb([side * 0.23, 0.15, -0.76], [0.19, 0.22, 0.25], 0x1a120c, 0, 18)
      body.orb([side * 0.28, 0.18, -0.83], [0.115, 0.14, 0.16], color, 1.5, 18)
      body.sweep(
        [
          [side * 0.09, 0.27, -0.82, 0.025, 0.025],
          [side * 0.22, 0.52, -1.08, 0.016, 0.016],
          [side * 0.38, 0.56, -1.36, 0.004, 0.004],
        ],
        { back: carbon, tip: color, glowTip: 1.4, sides: 6 },
      )
      const jaw = body.joint([side * 0.1, -0.06, -0.86], {
        swing: [0, 0.16, 0],
        speed: 5,
        phase: side,
        flare: [0, side * -0.4, 0],
      })
      jaw.sweep(
        [
          [side * 0.1, -0.05, -0.84, 0.07, 0.06],
          [side * 0.2, -0.1, -1.04, 0.06, 0.05],
          [side * 0.06, -0.13, -1.24, 0.005, 0.005],
        ],
        { back: carbon, tip: bone, sides: 7 },
      )
      for (const [k, z] of [-0.36, 0.0].entries()) {
        const wing = body.joint([side * 0.18, 0.36, z], {
          swing: [0.05, 0, side * 0.62],
          speed: 27,
          phase: k * 2.4,
        })
        const reach = k ? 1.32 : 1.55
        const back = k ? 0.42 : 0.06
        wing.membrane(
          [
            flip(side, [
              [0.18, 0.36, z - 0.05],
              [0.85, 0.52, z - 0.2 + back],
              [reach, 0.5, z - 0.05 + back],
            ]),
            flip(side, [
              [0.18, 0.36, z + 0.02],
              [0.8, 0.5, z + 0.08 + back],
              [reach * 0.97, 0.47, z + 0.17 + back],
            ]),
            flip(side, [
              [0.18, 0.35, z + 0.1],
              [0.62, 0.44, z + 0.3 + back],
              [reach * 0.72, 0.42, z + 0.38 + back],
            ]),
          ],
          0x6b4a1c,
          color,
          0.9,
        )
        wing.sweep(
          flip(side, [
            [0.16, 0.36, z - 0.05],
            [0.85, 0.525, z - 0.2 + back],
            [reach, 0.5, z - 0.05 + back],
          ]).map((p, i): Rib => [...p, 0.035 - i * 0.013, 0.03 - i * 0.011]),
          { back: carbon, sides: 6 },
        )
      }
      for (const [k, z] of [-0.45, -0.12].entries())
        leg(
          body,
          flip(side, [
            [0.16, -0.14, z],
            [0.42, -0.4, z - 0.12],
            [0.4, -0.72, z + 0.02],
            [0.3, -0.86, z - 0.12],
          ]),
          0.05,
          { back: 0x8a5d22, tip: bone },
          k * 1.7 + side,
          [0.14, 0, 0.1],
          [0.5, 0, 0],
        )
    }
    chain(
      body,
      [
        [0, 0.05, 0.3],
        [0, 0.0, 0.55],
        [0, -0.04, 0.8],
        [0, -0.07, 1.04],
        [0, -0.12, 1.25],
        [0, -0.24, 1.42],
        [0, -0.44, 1.5],
      ],
      (t) => 0.17 * (1 - t) ** 0.7 + 0.012,
      { back: 0xb57a26, belly: 0x3a2a1c, tip: color, plates: 8, glowTip: 1.5, sides: 10 },
      { swing: [0.13, 0.07, 0], speed: 2.6, phase: 0 },
    )
  },

  /** Schütze: breiter Käfer mit zwei Kanonenarmen. */
  gunner(body, color) {
    body.sweep(
      [
        [0, -0.02, -0.78, 0.2, 0.15],
        [0, 0.0, -0.52, 0.48, 0.32],
        [0, 0.06, 0.02, 0.66, 0.44],
        [0, 0.03, 0.52, 0.52, 0.36],
        [0, -0.03, 0.92, 0.12, 0.1],
      ],
      { back: 0x3b1c1f, belly: carbon, sides: 16 },
    )
    for (const side of both) {
      // Flügeldecken
      const cover = body.joint([side * 0.1, 0.4, -0.3], {
        swing: [0, 0, side * 0.03],
        speed: 2.2,
        phase: 0,
        flare: [0.12, 0, side * -0.34],
      })
      cover.sweep(
        [
          [side * 0.26, 0.24, -0.5, 0.16, 0.1],
          [side * 0.36, 0.33, -0.12, 0.33, 0.21],
          [side * 0.36, 0.29, 0.42, 0.32, 0.2],
          [side * 0.24, 0.12, 0.98, 0.05, 0.05],
        ],
        { back: 0xb02b2f, belly: 0x5b1c20, plates: 3, lip: 0.14, sides: 12 },
      )
      cover.sweep(
        [
          [side * 0.4, 0.53, -0.18, 0.02, 0.012],
          [side * 0.46, 0.515, 0.16, 0.045, 0.018],
          [side * 0.4, 0.45, 0.5, 0.02, 0.012],
        ],
        { back: color, glow: 1.3, sides: 6 },
      )
      body.eye([side * 0.17, 0.12, -0.8], 0.085, color, 1.7)
      body.orb([side * 0.31, 0.2, -0.66], 0.052, color, 1.4, 8)
      // Kanonenarm
      const arm = body.joint([side * 0.58, -0.05, -0.3], {
        swing: [0.05, side * 0.06, 0],
        speed: 1.7,
        phase: side,
        flare: [-0.08, side * 0.16, 0],
      })
      arm.sweep(
        [
          [side * 0.52, -0.04, -0.22, 0.15, 0.15],
          [side * 0.86, 0.02, -0.3, 0.19, 0.18],
          [side * 0.93, -0.04, -0.62, 0.21, 0.2],
          [side * 0.87, -0.09, -0.94, 0.15, 0.14],
        ],
        { back: 0x98292c, belly: carbon, plates: 3, sides: 12 },
      )
      arm.sweep(
        [
          [side * 0.87, -0.09, -0.86, 0.09, 0.09],
          [side * 0.86, -0.1, -1.18, 0.075, 0.075],
          [side * 0.86, -0.1, -1.26, 0.105, 0.105],
        ],
        { back: carbon, sides: 10 },
      )
      arm.orb([side * 0.86, -0.1, -1.27], [0.066, 0.066, 0.03], color, 1.9, 9)
      for (const [k, z] of [-0.12, 0.24, 0.55].entries())
        leg(
          body,
          flip(side, [
            [0.42, -0.16, z],
            [0.84, -0.12, z + 0.1],
            [0.98, -0.52, z + 0.2],
            [0.86, -0.76, z + 0.14],
          ]),
          0.08,
          { back: 0x8f2a2c, tip: bone },
          k * 2.1 + side * 1.4,
          [0.1, 0.1, side * 0.1],
        )
      const mandible = body.joint([side * 0.1, -0.12, -0.8], {
        swing: [0, side * 0.14, 0],
        speed: 4.2,
        phase: 0,
      })
      mandible.sweep(
        [
          [side * 0.1, -0.12, -0.76, 0.06, 0.05],
          [side * 0.21, -0.16, -0.98, 0.05, 0.04],
          [side * 0.05, -0.18, -1.12, 0.004, 0.004],
        ],
        { back: carbon, tip: bone, sides: 7 },
      )
    }
    body.part('aft').orb([0, -0.02, 0.88], [0.13, 0.11, 0.1], color, 1.5)
  },

  /** Schwerer Brecher: gepanzerte Assel mit Rammhorn und Mörsern. */
  heavy(body, color) {
    body.sweep(
      [
        [0, -0.06, -0.94, 0.26, 0.22],
        [0, 0.0, -0.64, 0.58, 0.48],
        [0, 0.08, -0.1, 0.8, 0.68],
        [0, 0.05, 0.5, 0.72, 0.6],
        [0, -0.04, 0.95, 0.36, 0.3],
        [0, -0.12, 1.14, 0.06, 0.06],
      ],
      { back: 0x8d5533, belly: 0x2a211d, plates: 7, lip: 0.2, sides: 18 },
    )
    body.sweep(
      [
        [0, -0.12, -0.72, 0.34, 0.24],
        [0, -0.14, -1.02, 0.27, 0.2],
        [0, -0.12, -1.18, 0.1, 0.08],
      ],
      { back: 0x4b3427, belly: carbon, sides: 14 },
    )
    body.sweep(
      [
        [0, 0.02, -1.0, 0.13, 0.12],
        [0, 0.16, -1.26, 0.075, 0.075],
        [0, 0.44, -1.42, 0.006, 0.006],
      ],
      { back: 0x4b3427, tip: bone, sides: 9 },
    )
    const crest = body.part('weak', [0, 0.72, -0.1])
    for (const [k, z] of [-0.36, -0.06, 0.24, 0.52].entries())
      crest.orb([0, 0.76 - k * 0.045, z], [0.09, 0.055, 0.1], color, 1.7, 9)
    for (const side of both) {
      body.eye([side * 0.19, -0.03, -1.05], 0.08, color, 1.8)
      body.orb([side * 0.3, -0.03, -0.96], 0.045, color, 1.4, 7)
      const mortar = body.joint([side * 0.58, 0.4, 0.06], {
        swing: [0.05, 0, 0],
        speed: 1.2,
        phase: side * 1.5,
        flare: [-0.2, 0, 0],
      })
      mortar.orb([side * 0.6, 0.45, 0.06], [0.24, 0.22, 0.28], 0x5a4032, 0, 12)
      mortar.sweep(
        [
          [side * 0.6, 0.49, 0.02, 0.17, 0.17],
          [side * 0.62, 0.55, -0.42, 0.15, 0.15],
          [side * 0.62, 0.57, -0.7, 0.2, 0.2],
          [side * 0.62, 0.575, -0.76, 0.14, 0.14],
        ],
        { back: carbon, plates: 2, lip: 0.1, sides: 12 },
      )
      mortar.orb([side * 0.62, 0.575, -0.75], [0.125, 0.125, 0.04], color, 1.7, 10)
      for (let k = 0; k < 4; k++) {
        const z = -0.52 + k * 0.38
        leg(
          body,
          flip(side, [
            [0.55, -0.3, z],
            [0.98, -0.2, z - 0.04],
            [1.08, -0.6, z + 0.05],
            [0.98, -0.86, z - 0.08],
          ]),
          0.115,
          { back: 0x7a4a2e, tip: bone },
          k * 1.6 + side * 1.2,
          [0.09, 0.08, side * 0.07],
        )
      }
    }
    body.part('aft').orb([0, -0.08, 1.06], [0.16, 0.13, 0.12], color, 1.4)
  },

  /** Jäger: Gottesanbeterin mit Sicheln und Lenkraketen. */
  hunter(body, color) {
    body.sweep(
      [
        [0, 0.14, -1.18, 0.03, 0.03],
        [0, 0.16, -0.98, 0.17, 0.12],
        [0, 0.16, -0.72, 0.2, 0.17],
        [0, 0.1, -0.5, 0.1, 0.11],
        [0, 0.08, -0.22, 0.24, 0.26],
        [0, 0.05, 0.22, 0.3, 0.32],
        [0, 0.0, 0.62, 0.17, 0.18],
      ],
      { back: 0x43335f, belly: 0x211a2e, plates: 6, lip: 0.12, sides: 14 },
    )
    chain(
      body,
      [
        [0, 0.0, 0.58],
        [0, 0.03, 0.82],
        [0, 0.1, 1.04],
        [0, 0.2, 1.24],
        [0, 0.33, 1.4],
        [0, 0.52, 1.52],
        [0, 0.74, 1.54],
      ],
      (t) => 0.18 * (1 - t) ** 0.8 + 0.01,
      { back: 0x43335f, belly: 0x211a2e, tip: color, plates: 12, glowTip: 0.8, sides: 10 },
      { swing: [0.09, 0.13, 0], speed: 2.1, phase: 1 },
    )
    for (const side of both) {
      body.orb([side * 0.17, 0.22, -0.86], [0.09, 0.11, 0.15], 0x120c1a, 0, 10)
      body.orb([side * 0.205, 0.235, -0.92], [0.055, 0.075, 0.1], color, 1.7, 9)
      body.sweep(
        [
          [side * 0.06, 0.28, -0.82, 0.05, 0.05],
          [side * 0.2, 0.52, -0.62, 0.035, 0.035],
          [side * 0.24, 0.64, -0.3, 0.004, 0.004],
        ],
        { back: 0x3b2f50, tip: bone, sides: 7 },
      )
      // Sichelarm
      const arm = body.joint([side * 0.22, 0.02, -0.3], {
        swing: [0.09, side * 0.06, 0],
        speed: 1.9,
        phase: side * 0.7,
        flare: [-0.5, side * -0.2, 0],
      })
      arm.sweep(
        [
          [side * 0.2, 0.02, -0.28, 0.1, 0.1],
          [side * 0.55, 0.22, -0.34, 0.1, 0.12],
          [side * 0.72, 0.3, -0.62, 0.07, 0.08],
        ],
        { back: 0x4d3b6b, belly: carbon, sides: 9 },
      )
      const blade = arm.joint([side * 0.72, 0.3, -0.62], {
        swing: [0.13, 0, 0],
        speed: 1.9,
        phase: side * 0.7 + 1,
        flare: [0.75, 0, 0],
      })
      blade.sweep(
        [
          [side * 0.72, 0.31, -0.6, 0.06, 0.09],
          [side * 0.72, 0.12, -0.98, 0.045, 0.13],
          [side * 0.62, -0.24, -1.2, 0.03, 0.1],
          [side * 0.48, -0.62, -1.14, 0.003, 0.004],
        ],
        { back: 0x7d6d96, belly: 0x3a2d52, tip: 0xcdbfe0, sides: 9, steps: 12 },
      )
      // Raketenkapseln unter den Flügeln
      const wing = body.joint([side * 0.2, 0.26, 0.05], {
        swing: [0, 0, side * 0.09],
        speed: 2.4,
        phase: 0,
        flare: [0, 0, side * 0.2],
      })
      wing.membrane(
        [
          flip(side, [
            [0.18, 0.28, -0.12],
            [0.72, 0.5, 0.12],
            [1.32, 0.42, 0.66],
          ]),
          flip(side, [
            [0.18, 0.26, 0.1],
            [0.62, 0.42, 0.42],
            [1.02, 0.34, 0.96],
          ]),
          flip(side, [
            [0.16, 0.22, 0.32],
            [0.42, 0.28, 0.66],
            [0.6, 0.2, 1.1],
          ]),
        ],
        0x3a2d52,
        color,
        0.6,
      )
      wing.sweep(
        flip(side, [
          [0.16, 0.28, -0.12],
          [0.72, 0.51, 0.12],
          [1.32, 0.42, 0.66],
        ]).map((p, i): Rib => [...p, 0.06 - i * 0.024, 0.055 - i * 0.022]),
        { back: 0x4d3b6b, sides: 8 },
      )
      body.sweep(
        [
          [side * 0.42, -0.14, -0.3, 0.05, 0.05],
          [side * 0.45, -0.15, -0.1, 0.12, 0.12],
          [side * 0.43, -0.13, 0.3, 0.11, 0.11],
          [side * 0.34, -0.08, 0.5, 0.03, 0.03],
        ],
        { back: 0x3b2f50, plates: 2, sides: 10 },
      )
      body.orb([side * 0.42, -0.14, -0.29], [0.06, 0.06, 0.05], color, 1.8, 8)
      leg(
        body,
        flip(side, [
          [0.16, -0.18, 0.2],
          [0.42, -0.42, 0.4],
          [0.36, -0.7, 0.66],
          [0.3, -0.8, 0.9],
        ]),
        0.06,
        { back: 0x43335f, tip: bone },
        side,
        [0.1, 0, 0.06],
      )
    }
  },

  /** Reparaturdrohne: Qualle mit greifenden Fangarmen. */
  repair(body, color) {
    body.sweep(
      [
        [0, 0.66, 0, 0.02, 0.02],
        [0, 0.6, 0, 0.36, 0.36],
        [0, 0.38, 0, 0.66, 0.66],
        [0, 0.08, 0, 0.78, 0.78],
        [0, -0.12, 0, 0.7, 0.7],
        [0, -0.06, 0, 0.44, 0.44],
      ],
      { back: 0x2f8472, belly: 0x174238, plates: 4, lip: 0.07, sides: 20, steps: 20 },
    )
    body.orb([0, 0.02, 0], [0.42, 0.34, 0.42], 0x0e2722, 0, 12)
    body.part('weak').orb([0, -0.14, 0], [0.27, 0.23, 0.27], color, 1.5, 12)
    body.eye([0, 0.2, -0.72], 0.15, color, 1.6)
    for (let i = 0; i < 10; i++) {
      const angle = (i / 10) * Math.PI * 2 + 0.3
      const x = Math.sin(angle)
      const z = -Math.cos(angle)
      body.orb([x * 0.76, 0.0, z * 0.76], [0.045, 0.065, 0.045], color, 1.6, 7)
      if (i % 2) continue
      const reach = i % 4 ? 0.95 : 1.15
      chain(
        body,
        [
          [x * 0.52, -0.1, z * 0.52],
          [x * 0.6, -0.34, z * 0.6],
          [x * 0.55, -0.6, z * 0.55 + 0.08],
          [x * 0.46, -0.84 * reach, z * 0.46 + 0.2],
          [x * 0.44, -1.06 * reach, z * 0.44 + 0.36],
          [x * 0.5, -1.22 * reach, z * 0.5 + 0.56],
          [x * 0.56, -1.28 * reach, z * 0.56 + 0.76],
        ],
        (t) => 0.082 * (1 - t) ** 0.6 + 0.018,
        { back: 0x3fa38c, belly: 0x174238, tip: color, glowTip: 1.2, sides: 8 },
        { swing: [0.17, 0, 0.17], speed: 1.9, phase: i * 1.3, flare: [x * 0.14, 0, z * 0.14] },
      )
    }
    for (const side of both) {
      const arm = body.joint([side * 0.5, -0.06, -0.4], {
        swing: [0.16, side * 0.12, 0],
        speed: 2.7,
        phase: side * 1.2,
        flare: [-0.4, 0, 0],
      })
      arm.sweep(
        [
          [side * 0.5, -0.06, -0.4, 0.07, 0.07],
          [side * 0.74, -0.24, -0.68, 0.075, 0.075],
          [side * 0.56, -0.36, -1.0, 0.05, 0.05],
        ],
        { back: 0xb9d6cd, belly: 0x2c5a4f, plates: 3, sides: 9 },
      )
      for (const spread of both)
        arm.sweep(
          [
            [side * 0.56, -0.36, -0.98, 0.035, 0.035],
            [side * 0.56 + spread * 0.12, -0.4, -1.1, 0.03, 0.03],
            [side * 0.56 + spread * 0.03, -0.44, -1.24, 0.004, 0.004],
          ],
          { back: carbon, tip: bone, sides: 6 },
        )
    }
  },

  /** Phantom: Manta mit schlagenden Schwingen und Peitschenschwanz. */
  ghost(body, color) {
    body.sweep(
      [
        [0, 0.02, -0.95, 0.1, 0.05],
        [0, 0.05, -0.66, 0.31, 0.16],
        [0, 0.07, -0.1, 0.38, 0.24],
        [0, 0.05, 0.46, 0.22, 0.17],
        [0, 0.02, 0.8, 0.07, 0.07],
      ],
      { back: 0x3a6a96, belly: 0xc4d6e2, plates: 4, lip: 0.08, sides: 16 },
    )
    chain(
      body,
      [
        [0, 0.02, 0.74],
        [0, 0.02, 0.98],
        [0, 0.03, 1.22],
        [0, 0.05, 1.46],
        [0, 0.08, 1.68],
        [0, 0.12, 1.9],
        [0, 0.17, 2.1],
      ],
      (t) => 0.075 * (1 - t) + 0.008,
      { back: 0x274666, tip: color, glowTip: 1.6, sides: 8 },
      { swing: [0.08, 0.2, 0], speed: 2.3, phase: 0 },
    )
    const eyes = body.part('weak', [0, 0.1, -0.8])
    for (const side of both) {
      eyes.orb([side * 0.2, 0.14, -0.79], [0.07, 0.045, 0.1], color, 1.9, 9)
      // Kopfflossen
      body.sweep(
        [
          [side * 0.2, 0.0, -0.8, 0.07, 0.05],
          [side * 0.33, -0.05, -1.04, 0.065, 0.035],
          [side * 0.25, -0.12, -1.28, 0.006, 0.006],
        ],
        { back: 0x3a6a96, belly: 0xc4d6e2, sides: 8 },
      )
      const wing = body.joint([side * 0.26, 0.06, 0], {
        swing: [0, 0, side * 0.24],
        speed: 2.7,
        phase: 0,
        flare: [0, 0, side * 0.3],
      })
      const tip = wing.joint([side * 0.86, 0.08, 0], {
        swing: [0, 0, side * 0.34],
        speed: 2.7,
        phase: -0.9,
        flare: [0, 0, side * 0.2],
      })
      body.membrane(
        [
          flip(side, [
            [0.2, 0.07, -0.66],
            [0.6, 0.11, -0.52],
            [1.05, 0.08, -0.12],
            [1.6, 0.0, 0.5],
          ]),
          flip(side, [
            [0.24, 0.12, -0.32],
            [0.62, 0.14, -0.22],
            [1.03, 0.09, 0.08],
            [1.5, 0.0, 0.56],
          ]),
          flip(side, [
            [0.24, 0.12, 0.06],
            [0.58, 0.12, 0.12],
            [0.94, 0.07, 0.3],
            [1.34, 0.0, 0.64],
          ]),
          flip(side, [
            [0.16, 0.08, 0.5],
            [0.46, 0.08, 0.5],
            [0.78, 0.05, 0.56],
            [1.08, 0.0, 0.76],
          ]),
        ],
        0x1d3a58,
        color,
        0.8,
        [wing, tip],
      )
      wing.sweep(
        flip(side, [
          [0.22, 0.1, -0.6],
          [0.56, 0.12, -0.5],
          [0.87, 0.09, -0.24],
        ]).map((p, i): Rib => [...p, 0.075 - i * 0.018, 0.065 - i * 0.016]),
        { back: 0x1c3550, sides: 8 },
      )
      for (let k = 0; k < 3; k++)
        body.sweep(
          [
            [side * (0.15 + k * 0.012), 0.255 - k * 0.012, -0.3 + k * 0.2, 0.012, 0.008],
            [side * (0.23 + k * 0.004), 0.225 - k * 0.012, -0.24 + k * 0.2, 0.02, 0.012],
            [side * 0.29, 0.17, -0.16 + k * 0.2, 0.008, 0.006],
          ],
          { back: color, glow: 1.3, sides: 5 },
        )
    }
  },

  /** Minenleger: Zecke mit Brutkapseln auf dem Hinterleib. */
  miner(body, color) {
    body.sweep(
      [
        [0, -0.04, -0.98, 0.1, 0.08],
        [0, 0.0, -0.78, 0.27, 0.23],
        [0, 0.02, -0.52, 0.24, 0.22],
        [0, 0.08, -0.22, 0.6, 0.56],
        [0, 0.1, 0.24, 0.76, 0.7],
        [0, 0.04, 0.68, 0.48, 0.44],
        [0, -0.04, 0.94, 0.08, 0.08],
      ],
      { back: 0x70682c, belly: 0x2c2a19, plates: 5, lip: 0.1, sides: 18 },
    )
    const sacs = body.part('weak', [0, 0.1, 0.2])
    for (let i = 0; i < 9; i++) {
      const angle = i * 2.399
      const up = 0.42 + 0.5 * (i / 9)
      const ring = Math.sqrt(1 - up * up)
      const x = Math.cos(angle) * ring * 0.74
      const y = 0.1 + up * 0.7
      const z = 0.24 + Math.sin(angle) * ring * 0.72
      body.orb([x * 0.96, y * 0.96, z], [0.17, 0.15, 0.17], 0x3b381d, 0, 12)
      sacs.orb(
        [x * 1.13, y * 1.12, z * 1.06 - 0.014],
        [0.11, 0.115, 0.11],
        color,
        i % 3 === 0 ? 1.4 : 0.8,
        13,
      )
    }
    for (const side of both) {
      body.eye([side * 0.13, 0.05, -0.94], 0.062, color, 1.7)
      body.eye([side * 0.22, 0.13, -0.84], 0.042, color, 1.5)
      const fang = body.joint([side * 0.1, -0.1, -0.92], {
        swing: [0.1, side * 0.18, 0],
        speed: 4,
        phase: 0,
        flare: [0.3, 0, 0],
      })
      fang.sweep(
        [
          [side * 0.1, -0.08, -0.9, 0.055, 0.055],
          [side * 0.18, -0.2, -1.12, 0.045, 0.045],
          [side * 0.05, -0.36, -1.24, 0.004, 0.004],
        ],
        { back: carbon, tip: bone, sides: 7 },
      )
      for (let k = 0; k < 4; k++) {
        const fan = -0.75 + k * 0.5
        const x = Math.cos(fan * 0.8)
        const z = Math.sin(fan * 1.1)
        leg(
          body,
          flip(side, [
            [0.42 * x + 0.05, -0.08, -0.2 + z * 0.42],
            [0.98 * x + 0.05, 0.28, -0.2 + z * 0.9],
            [1.26 * x + 0.05, -0.28, -0.2 + z * 1.14],
            [1.3 * x + 0.05, -0.62, -0.2 + z * 1.2],
          ]),
          0.07,
          { back: 0x7d7433, tip: bone },
          k * 1.9 + side,
          [0.08, 0.13, side * 0.12],
          [0, 0, side * 0.24],
        )
      }
    }
  },

  /** Scharfschütze: Skorpion mit langem Lauf und Linsenschwanz. */
  sniper(body, color) {
    body.sweep(
      [
        [0, 0.0, -0.66, 0.12, 0.11],
        [0, 0.04, -0.42, 0.28, 0.24],
        [0, 0.06, 0.02, 0.34, 0.28],
        [0, 0.04, 0.46, 0.25, 0.22],
        [0, 0.08, 0.76, 0.14, 0.14],
      ],
      { back: 0x77395f, belly: 0x26161f, plates: 5, lip: 0.15, sides: 14 },
    )
    // Lauf aus verwachsenem Horn
    body.sweep(
      [
        [0, -0.04, -0.5, 0.14, 0.14],
        [0, -0.05, -0.82, 0.095, 0.095],
        [0, -0.05, -1.2, 0.07, 0.07],
        [0, -0.05, -1.48, 0.085, 0.085],
        [0, -0.05, -1.55, 0.05, 0.05],
      ],
      { back: 0x3a2433, belly: carbon, plates: 5, lip: 0.22, sides: 12 },
    )
    body.part('weak', [0, -0.05, -1.52]).orb([0, -0.05, -1.55], [0.055, 0.055, 0.05], color, 2.2, 9)
    const last = chain(
      body,
      [
        [0, 0.08, 0.7],
        [0, 0.22, 0.98],
        [0, 0.48, 1.14],
        [0, 0.76, 1.08],
        [0, 0.96, 0.86],
        [0, 1.02, 0.58],
        [0, 0.96, 0.34],
      ],
      (t) => 0.15 * (1 - t * 0.55),
      { back: 0x77395f, belly: 0x26161f, plates: 8, lip: 0.2, sides: 10 },
      { swing: [0.05, 0.07, 0], speed: 1.4, phase: 0, flare: [-0.07, 0, 0] },
    )
    last.eye([0, 0.94, 0.24], 0.14, color, 1.8)
    for (const side of both) {
      body.eye([side * 0.13, 0.17, -0.6], 0.06, color, 1.6)
      const claw = body.joint([side * 0.26, -0.04, -0.34], {
        swing: [0, side * 0.09, 0],
        speed: 1.6,
        phase: side,
        flare: [0, side * -0.18, 0],
      })
      claw.sweep(
        [
          [side * 0.26, -0.02, -0.32, 0.08, 0.08],
          [side * 0.64, 0.04, -0.4, 0.085, 0.085],
          [side * 0.74, -0.02, -0.7, 0.12, 0.09],
          [side * 0.64, -0.06, -0.94, 0.06, 0.05],
          [side * 0.5, -0.07, -1.16, 0.004, 0.004],
        ],
        { back: 0x8c4370, belly: carbon, tip: bone, sides: 10, steps: 14 },
      )
      const pincer = claw.joint([side * 0.68, -0.02, -0.82], {
        swing: [0, side * 0.2, 0],
        speed: 3.2,
        phase: side,
      })
      pincer.sweep(
        [
          [side * 0.7, -0.02, -0.8, 0.05, 0.05],
          [side * 0.84, -0.02, -0.98, 0.045, 0.04],
          [side * 0.64, -0.04, -1.2, 0.004, 0.004],
        ],
        { back: 0x8c4370, tip: bone, sides: 7 },
      )
      for (const [k, z] of [-0.18, 0.14, 0.44].entries())
        leg(
          body,
          flip(side, [
            [0.24, -0.08, z],
            [0.66, 0.16, z + 0.06],
            [0.9, -0.24, z + 0.16],
            [0.94, -0.52, z + 0.2],
          ]),
          0.055,
          { back: 0x77395f, tip: bone },
          k * 2 + side,
          [0.07, 0.09, side * 0.09],
        )
    }
  },

  /** Schmiede: Krabbe mit glühendem Leib, Essen und Hammerscheren. */
  forge(body, color) {
    body.sweep(
      [
        [0, -0.04, -0.82, 0.3, 0.2],
        [0, 0.02, -0.6, 0.72, 0.42],
        [0, 0.08, -0.05, 0.96, 0.6],
        [0, 0.05, 0.5, 0.82, 0.52],
        [0, -0.04, 0.86, 0.38, 0.32],
      ],
      { back: 0x7a3a2a, belly: 0x2a1c19, plates: 5, lip: 0.17, seam: 0xff5a14, sides: 20 },
    )
    const furnace = body.part('weak', [0, -0.02, 0.88])
    furnace.orb([0, -0.02, 0.9], [0.27, 0.23, 0.13], 0xff5a1a, 2.1, 14)
    furnace.orb([0, -0.02, 0.98], [0.14, 0.12, 0.09], 0xffd9a0, 2.4, 10)
    body.sweep(
      [
        [0, -0.12, -0.7, 0.36, 0.16],
        [0, -0.15, -0.94, 0.26, 0.12],
        [0, -0.14, -1.06, 0.07, 0.05],
      ],
      { back: 0x3c211c, belly: carbon, sides: 14 },
    )
    for (const side of both) {
      body.eye([side * 0.15, 0.02, -0.96], 0.085, color, 1.9)
      body.eye([side * 0.32, 0.06, -0.86], 0.055, color, 1.6)
      const stack = body.joint([side * 0.42, 0.5, 0.28], {
        swing: [0.03, 0, side * 0.03],
        speed: 1.6,
        phase: side,
        flare: [0.12, 0, side * -0.1],
      })
      for (const [k, [x, z]] of [
        [0.38, 0.22],
        [0.6, 0.46],
      ].entries()) {
        const top = 1.0 - k * 0.16
        stack.sweep(
          [
            [side * x, 0.42, z, 0.17, 0.17],
            [side * (x + 0.04), 0.7, z + 0.05, 0.12, 0.12],
            [side * (x + 0.07), top, z + 0.14, 0.15, 0.15],
          ],
          { back: 0x3a2723, plates: 3, lip: 0.2, sides: 12 },
        )
        stack.orb([side * (x + 0.07), top, z + 0.14], [0.115, 0.05, 0.115], 0xff6a1e, 2, 10)
      }
      // Hammerschere
      const arm = body.joint([side * 0.74, 0.0, -0.36], {
        swing: [0.05, side * 0.07, side * 0.04],
        speed: 1.3,
        phase: side * 1.3,
        flare: [-0.3, side * -0.1, 0],
      })
      arm.sweep(
        [
          [side * 0.7, 0.0, -0.32, 0.18, 0.17],
          [side * 1.08, 0.08, -0.42, 0.2, 0.19],
          [side * 1.18, 0.02, -0.72, 0.16, 0.16],
        ],
        { back: 0x7a3526, belly: carbon, plates: 3, sides: 12 },
      )
      arm.sweep(
        [
          [side * 1.18, 0.02, -0.64, 0.15, 0.15],
          [side * 1.17, 0.0, -0.94, 0.29, 0.26],
          [side * 1.02, -0.03, -1.22, 0.16, 0.16],
          [side * 0.82, -0.05, -1.44, 0.008, 0.008],
        ],
        { back: 0x8f3f2a, belly: carbon, tip: bone, plates: 2, lip: 0.1, sides: 14 },
      )
      const hammer = arm.joint([side * 1.2, 0.0, -0.98], {
        swing: [0, side * 0.17, 0],
        speed: 2,
        phase: side,
        flare: [0, side * 0.45, 0],
      })
      hammer.sweep(
        [
          [side * 1.24, 0.0, -0.96, 0.1, 0.12],
          [side * 1.36, 0.0, -1.2, 0.1, 0.11],
          [side * 1.08, -0.02, -1.5, 0.006, 0.006],
        ],
        { back: 0x8f3f2a, tip: bone, sides: 9 },
      )
      arm.orb([side * 1.17, 0.21, -0.94], [0.1, 0.05, 0.14], 0xff6a1e, 1.7, 9)
      for (let k = 0; k < 4; k++) {
        const z = -0.24 + k * 0.32
        leg(
          body,
          flip(side, [
            [0.68, -0.16, z],
            [1.16, 0.16, z + 0.04],
            [1.44, -0.34, z + 0.1],
            [1.4, -0.76, z + 0.06],
          ]),
          0.1,
          { back: 0x74352a, tip: 0xff7a30 },
          k * 1.7 + side * 1.1,
          [0.06, 0.08, side * 0.07],
        )
      }
    }
  },

  /** Drohnenkönigin: Krone, Schwingen und ein Hinterleib voller Brut. */
  queen(body, color) {
    body.sweep(
      [
        [0, 0.12, -1.1, 0.05, 0.05],
        [0, 0.15, -0.94, 0.22, 0.18],
        [0, 0.17, -0.7, 0.24, 0.22],
        [0, 0.12, -0.52, 0.12, 0.13],
        [0, 0.12, -0.24, 0.34, 0.34],
        [0, 0.1, 0.08, 0.3, 0.31],
        [0, 0.04, 0.26, 0.15, 0.16],
      ],
      { back: 0x2e6a58, belly: 0x15251f, plates: 6, lip: 0.12, sides: 16 },
    )
    const abdomen = body.joint([0, 0.04, 0.22], { swing: [0.07, 0.05, 0], speed: 1.5, flare: [0.18, 0, 0] })
    abdomen.sweep(
      [
        [0, 0.04, 0.2, 0.14, 0.14],
        [0, 0.02, 0.44, 0.42, 0.4],
        [0, -0.04, 0.86, 0.5, 0.48],
        [0, -0.18, 1.28, 0.32, 0.32],
        [0, -0.4, 1.56, 0.1, 0.1],
        [0, -0.62, 1.66, 0.008, 0.008],
      ],
      { back: 0x347361, belly: 0x9fb58a, plates: 7, lip: 0.15, sides: 18 },
    )
    const brood = body.part('weak', [0, 0, 0.8])
    for (const side of both)
      for (let k = 0; k < 4; k++) {
        const z = 0.5 + k * 0.22
        const w = [0.4, 0.5, 0.46, 0.36][k]
        brood.orb([side * w, -0.06 - k * 0.04, z], [0.1, 0.13, 0.11], color, k % 2 ? 1.2 : 1.7, 10)
      }
    for (const side of both) {
      body.orb([side * 0.2, 0.2, -0.86], [0.1, 0.13, 0.17], 0x0c1a16, 0, 12)
      body.orb([side * 0.245, 0.215, -0.92], [0.06, 0.085, 0.11], color, 1.9, 10)
      // Krone
      for (let k = 0; k < 3; k++)
        body.sweep(
          [
            [side * (0.05 + k * 0.06), 0.34 - k * 0.03, -0.78, 0.045, 0.045],
            [side * (0.1 + k * 0.17), 0.62 - k * 0.07, -0.66, 0.035, 0.035],
            [side * (0.12 + k * 0.24), 0.92 - k * 0.16, -0.74 + k * 0.06, 0.004, 0.004],
          ],
          { back: 0x245446, tip: k ? bone : color, glowTip: k ? 0 : 1.4, sides: 7 },
        )
      const jaw = body.joint([side * 0.1, 0.02, -0.98], {
        swing: [0, side * 0.16, 0],
        speed: 3.4,
        flare: [0, side * -0.35, 0],
      })
      jaw.sweep(
        [
          [side * 0.1, 0.03, -0.96, 0.06, 0.05],
          [side * 0.26, -0.03, -1.2, 0.05, 0.045],
          [side * 0.06, -0.08, -1.42, 0.004, 0.004],
        ],
        { back: carbon, tip: bone, sides: 8 },
      )
      for (const [k, name] of [side > 0 ? 'starboard' : 'port', 'hind'].entries()) {
        const z = -0.2 + k * 0.2
        const wing = body.joint(
          [side * 0.2, 0.4, z],
          {
            swing: [0.03, 0, side * (k ? 0.24 : 0.3)],
            speed: 7.5,
            phase: k * 1.5,
            flare: [0, 0, side * 0.25],
          },
          name,
        )
        const reach = k ? 1.35 : 1.78
        const sweep = k ? 0.74 : 0.34
        wing.membrane(
          [
            flip(side, [
              [0.18, 0.4, z],
              [0.86, 0.84, z - 0.12 + sweep * 0.4],
              [reach, 0.8, z + sweep],
            ]),
            flip(side, [
              [0.19, 0.4, z + 0.05],
              [0.84, 0.76, z + 0.14 + sweep * 0.4],
              [reach * 0.95, 0.68, z + 0.3 + sweep],
            ]),
            flip(side, [
              [0.19, 0.39, z + 0.1],
              [0.7, 0.62, z + 0.36 + sweep * 0.4],
              [reach * 0.78, 0.52, z + 0.52 + sweep],
            ]),
            flip(side, [
              [0.18, 0.36, z + 0.15],
              [0.46, 0.46, z + 0.44 + sweep * 0.4],
              [reach * 0.52, 0.36, z + 0.62 + sweep],
            ]),
          ],
          0x1d4a3d,
          color,
          0.75,
        )
        wing.sweep(
          flip(side, [
            [0.16, 0.39, z],
            [0.86, 0.85, z - 0.12 + sweep * 0.4],
            [reach, 0.8, z + sweep],
          ]).map((p, i): Rib => [...p, 0.06 - i * 0.022, 0.055 - i * 0.02]),
          { back: 0x245446, sides: 7 },
        )
      }
      for (const [k, z] of [-0.34, -0.14, 0.06].entries())
        leg(
          body,
          flip(side, [
            [0.26, -0.08, z],
            [0.72, 0.02 + k * 0.03, z - 0.34 + k * 0.32],
            [0.82, -0.42, z - 0.56 + k * 0.52],
            [0.64, -0.78, z - 0.7 + k * 0.6],
          ]),
          0.075,
          { back: 0x347361, tip: bone },
          k * 1.8 + side,
          [0.12, 0.07, side * 0.08],
          k ? [0, 0, 0] : [-0.5, 0, 0],
        )
    }
  },

  /** Der Kern: ein Auge in lebenden Panzerblättern, umringt von Tentakeln. */
  core(body, color) {
    body.sweep(
      [
        [0, 0, -0.5, 0.5, 0.5],
        [0, 0, -0.2, 0.68, 0.68],
        [0, 0, 0.24, 0.66, 0.66],
        [0, 0, 0.66, 0.36, 0.36],
        [0, 0, 0.88, 0.05, 0.05],
      ],
      { back: 0x3a2f63, belly: 0x231c40, plates: 5, lip: 0.14, seam: 0x8a5cff, sides: 22 },
    )
    body.orb([0, 0, -0.42], [0.5, 0.5, 0.26], 0x120d22, 0, 20)
    const iris = body.part('weak', [0, 0, -0.55])
    iris.orb([0, 0, -0.56], [0.36, 0.36, 0.2], color, 1.15, 20)
    iris.orb([0, 0, -0.72], [0.17, 0.24, 0.07], 0x1a0d33, 0, 14)
    iris.orb([0, 0, -0.785], [0.055, 0.12, 0.025], 0xffffff, 2.4, 10)
    const ring = body.part('rotor')
    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2
      ring.orb([Math.cos(angle) * 0.44, Math.sin(angle) * 0.44, -0.6], [0.035, 0.035, 0.05], 0xe8b8ff, 1.8, 7)
    }
    for (let i = 0; i < 8; i++) {
      const angle = ((i + 0.5) / 8) * Math.PI * 2
      const c = Math.cos(angle)
      const s = Math.sin(angle)
      // Blätter öffnen sich, bevor der Kern feuert.
      const petal = body.joint([c * 0.62, s * 0.62, 0], {
        swing: [s * 0.05, -c * 0.05, 0],
        speed: 1.3,
        phase: i * 0.8,
        flare: [s * -0.42, c * 0.42, 0],
      })
      petal.sweep(
        [
          [c * 0.62, s * 0.62, 0.24, 0.1, 0.1],
          [c * 0.84, s * 0.84, -0.1, 0.24, 0.16],
          [c * 0.82, s * 0.82, -0.52, 0.19, 0.12],
          [c * 0.6, s * 0.6, -0.94, 0.008, 0.008],
        ],
        { back: 0x5a4a94, belly: 0x2c2350, tip: bone, plates: 3, lip: 0.13, sides: 12 },
      )
      petal.orb([c * 1.0, s * 1.0, -0.14], [0.05, 0.05, 0.12], color, 1.6, 8)
      const a = ((i + 1) / 8) * Math.PI * 2
      const x = Math.cos(a)
      const y = Math.sin(a)
      const long = i % 2 ? 1 : 1.18
      chain(
        body,
        [
          [x * 0.5, y * 0.5, 0.36],
          [x * 0.78, y * 0.78, 0.6],
          [x * 1.04, y * 1.04, 0.72],
          [x * 1.26 * long, y * 1.26 * long, 0.66],
          [x * 1.42 * long, y * 1.42 * long, 0.44],
          [x * 1.48 * long, y * 1.48 * long, 0.14],
          [x * 1.4 * long, y * 1.4 * long, -0.18],
        ],
        (t) => 0.135 * (1 - t) ** 0.7 + 0.012,
        { back: 0x4a3c80, belly: 0x231c40, tip: color, plates: 8, glowTip: 1.7, sides: 10 },
        { swing: [0.1, 0.1, 0.13], speed: 1.35, phase: i * 1.1, flare: [y * 0.12, -x * 0.12, 0] },
      )
    }
    body.part('aft').orb([0, 0, 0.82], [0.16, 0.16, 0.14], color, 1.6, 12)
  },
  /** Der Riegel: ein wanderndes Schloss. Nichts an ihm ist gewachsen. */
  warden(body, color) {
    const shell = 0xcfcabd
    const gold = 0xb98a34
    const dark = 0x1c2026
    body.block([0, 0, 0.1], [0.62, 0.62, 0.42], dark)
    body.block([0, 0, 0.12], [0.7, 0.46, 0.34], shell)
    body.block([0, 0, 0.12], [0.46, 0.7, 0.34], shell)
    body.block([0, 0, 0.56], [0.36, 0.36, 0.12], gold)
    body.block([0, 0, -0.36], [0.44, 0.44, 0.08], gold, 0, Math.PI / 4)
    body.block([0, 0, -0.42], [0.36, 0.36, 0.06], dark, 0, Math.PI / 4)
    // Schlüsselloch
    const hole = body.part('weak', [0, 0, -0.5])
    hole.orb([0, 0.1, -0.48], [0.17, 0.17, 0.08], color, 1.6, 18)
    hole.block([0, -0.12, -0.48], [0.065, 0.19, 0.06], color, 1.6)
    hole.orb([0, 0.1, -0.545], [0.07, 0.07, 0.04], 0xffffff, 2.4, 12)
    const ring = body.part('rotor')
    for (let i = 0; i < 16; i++) {
      const angle = (i / 16) * Math.PI * 2
      const at: Point = [Math.cos(angle) * 0.95, Math.sin(angle) * 0.95, 0.24]
      ring.block(at, [0.075, 0.2, 0.09], i % 2 ? gold : shell, 0, angle)
      if (i % 4 === 0) ring.block([at[0] * 1.03, at[1] * 1.03, 0.13], [0.05, 0.12, 0.03], color, 1.8, angle)
    }
    for (let i = 0; i < 4; i++) {
      const angle = (i / 4) * Math.PI * 2 + Math.PI / 4
      const c = Math.cos(angle)
      const s = Math.sin(angle)
      const on = (r: number, z: number): Point => [c * r, s * r, z]
      // Klammern schnappen auf, bevor der Riegel feuert.
      const arm = body.joint(on(0.66, 0.16), {
        swing: [s * 0.07, -c * 0.07, 0],
        speed: 1.1,
        phase: i * 1.6,
        flare: [s * -0.55, c * 0.55, 0],
      })
      arm.block(on(0.96, 0.1), [0.34, 0.15, 0.16], shell, 0, angle)
      arm.block(on(0.98, 0.1), [0.3, 0.17, 0.07], dark, 0, angle)
      arm.block(on(1.24, -0.06), [0.13, 0.19, 0.26], gold, 0, angle)
      const claw = arm.joint(on(1.24, -0.22), {
        swing: [s * 0.05, -c * 0.05, 0],
        speed: 1.1,
        phase: i * 1.6 + 0.8,
        flare: [s * 0.3, c * -0.3, 0],
      })
      claw.block(on(1.24, -0.52), [0.1, 0.15, 0.34], shell, 0, angle)
      claw.block(on(1.13, -0.5), [0.025, 0.06, 0.28], color, 1.5, angle)
      claw.block(on(1.12, -0.82), [0.2, 0.13, 0.07], dark, 0, angle)
      // Bolzen zwischen den Klammern
      const between = angle + Math.PI / 4
      const x = Math.cos(between)
      const y = Math.sin(between)
      const bolt = body.joint([x * 0.7, y * 0.7, 0.1], {
        swing: [0, 0, 0.05],
        speed: 1.7,
        phase: i,
        flare: [y * 0.16, x * -0.16, 0],
      })
      bolt.block([x * 0.92, y * 0.92, 0.02], [0.3, 0.09, 0.09], gold, 0, between)
      bolt.block([x * 1.24, y * 1.24, 0.02], [0.07, 0.13, 0.13], dark, 0, between)
      bolt.block([x * 1.32, y * 1.32, 0.02], [0.02, 0.08, 0.08], color, 1.7, between)
    }
    body.part('aft').orb([0, 0, 0.7], [0.18, 0.18, 0.09], color, 1.6, 12)
  },
}

/** Vorlagen aller Gegner in ihrer Fluggröße. Jede Kopie erhält ihre eigene Haut. */
export function enemyPrototypes(detail = 1) {
  const source = new Map<Kind, Group>()
  for (const kind of kinds) {
    const body = new Sculpt(detail)
    shapes[kind](body, enemyColors[kind])
    const root = new Group()
    const model = body.finish(creatureHide(enemyColors[kind]).material)
    model.scale.setScalar(profiles[kind].radius)
    root.add(model)
    source.set(kind, root)
  }
  return source
}
