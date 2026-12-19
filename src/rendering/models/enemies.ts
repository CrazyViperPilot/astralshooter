import {
  DodecahedronGeometry, Group, IcosahedronGeometry, Mesh, OctahedronGeometry, TorusGeometry,
} from 'three'
import { kinds, type Kind } from '../../core/types'
import { bake, box, footprint, glow, loft, mesh, metal, rod, tube } from './kit'

export const enemyColors: Record<Kind, number> = {
  scout: 0xffc05c, gunner: 0xff5757, heavy: 0xff7c35, hunter: 0xd7b5ff,
  repair: 0x4af5c2, ghost: 0x5ba8fa, miner: 0xf1ed6b, sniper: 0xff7ad0,
  forge: 0xff4b2c, queen: 0x37edbb, core: 0xa584ff,
}

const armorColors: Record<Kind, number> = {
  scout: 0xa57e41, gunner: 0x9d645c, heavy: 0x867060, hunter: 0x888198,
  repair: 0x69a79a, ghost: 0x516985, miner: 0x777e58, sniper: 0x876286,
  forge: 0x8c5848, queen: 0x54786c, core: 0x625386,
}

export function enemyPrototypes() {
  const dark = metal(0x26303b)
  const silver = metal(0xa6b2bb, .65, .42)
  const black = metal(0x101821)
  const white = glow(0xd0eeff, 2.4)
  const engine = glow(0x45baff, 2.5)
  const warning = glow(0xff582e, 3.8)
  const source = new Map<Kind, Group>()

  for (const kind of kinds) {
    const armor = metal(armorColors[kind], .43, .47)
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
      tube(target, black, x, y, z + .018, size * 1.24, size * 1.22, size * .42, 8)
      tube(target, light, x, y, z - size * .23, size * .87, size, size * .16, 8)
      tube(target, white, x, y, z - size * .32, size * .30, size * .38, size * .06, 8)
    }
    const nozzle = (x: number, y: number, z: number, size: number) => {
      tube(frame, dark, x, y, z, size * .83, size, size * 1.06, 8)
      tube(frame, silver, x, y, z + size * .54, size, size * .87, size * .22, 8)
      tube(aft, engine, x, y, z + size * .65, size * .72, size * .54, size * .17, 8)
    }
    const cannon = (target: Group, x: number, y: number, z: number, size: number, barrel: number) => {
      tube(target, black, x, y, z, size * .85, size, barrel, 8)
      tube(target, silver, x, y, z - barrel * .49, size, size * 1.08, size * .38, 8)
      tube(target, light, x, y, z - barrel * .49 - size * .2, size * .48, size * .51, .025, 8)
    }
    const torus = (target: Group, material: typeof dark, radius: number, thickness: number, z = 0, segments = 16) =>
      mesh(target, new TorusGeometry(radius, thickness, 5, segments), material, 0, 0, z)

    switch (kind) {
      case 'scout':
        loft(frame, armor, [[-.68,.18,.11,-.22],[-.32,.37,.31,-.27],[.30,.33,.32,-.23],[.69,.13,.06,-.12]])
        eye(0, .04, -.69, .14)
        nozzle(0, -.03, .61, .19)
        for (const side of [-1, 1]) {
          footprint(frame, dark, side, [[.18,.14,-.27],[.20,.04,.47],[.53,-.01,.57],[.77,-.06,.25],[.64,.01,-.44],[.36,.1,-.28]], .105, black)
          footprint(frame, armor, side, [[.32,.162,-.30],[.33,.092,.35],[.62,.02,.22],[.69,.026,-.32],[.56,.082,-.46]], .068, dark)
          box(frame, light, side * .665, .01, -.2, .08, .045, .18)
          rod(rotor, dark, [0, .24, .12], [side * .39, .51, .12], .028)
          box(rotor, light, side * .4, .52, .12, .09, .052, .08)
        }
        rod(frame, armor, [0,.28,.12], [0,.54,.12], .035)
        break

      case 'gunner':
        loft(frame, armor, [[-.77,.39,.19,-.22],[-.40,.63,.36,-.37],[.54,.48,.30,-.26],[.84,.30,.15,-.20]])
        loft(frame, dark, [[-.58,.27,.25,-.28],[.03,.31,.52,-.30],[.68,.22,.35,-.15]])
        eye(0, .1, -.795, .21)
        for (const side of [-1, 1]) {
          footprint(frame, armor, side, [[.48,.21,-.51],[.46,.17,.48],[.94,.07,.63],[.98,.12,-.33],[.77,.16,-.58]], .31, dark)
          cannon(frame, side * .70, -.07, -.46, .125, .64)
          nozzle(side * .38, -.05, .72, .19)
          box(frame, light, side * .90, .10, .45, .05, .06, .25)
        }
        break

      case 'heavy':
        loft(frame, dark, [[-1.11,.57,.45,-.43],[-.55,1.08,.65,-.67],[.77,1.11,.62,-.62],[1.16,.81,.39,-.40]])
        loft(frame, armor, [[-.80,.73,.60,.27],[-.38,.95,.77,.24],[.51,.97,.72,.24],[1.12,.87,.45,.16]])
        loft(frame, armor, [[-.85,.49,-.18,-.43],[-.28,.91,-.22,-.72],[.79,.92,-.27,-.67],[1.13,.69,-.29,-.44]])
        eye(0, .15, -1.14, .22)
        box(frame, silver, 0, .21, -1.04, .62, .105, .31)
        for (const side of [-1, 1]) {
          footprint(frame, armor, side, [[.65,.53,-.94],[.70,.57,.79],[1.15,.42,1.02],[1.28,.314,.53],[1.27,.309,-.68],[1.09,.42,-.95]], .72, dark)
          for (let i = 0; i < 3; i++) {
            cannon(frame, side * (.74 + .18 * i), .06, -.99, .103, .60)
            box(frame, silver, side * (1.20 + .026 * (i % 2)), .004, .14 + i * .172, .13, .29, .078)
          }
          nozzle(side * .63, -.14, .98, .30)
        }
        eye(0, .59, -.80, .115, weak)
        break

      case 'hunter':
        loft(frame, armor, [[-1.03,.16,.03,-.12],[-.55,.37,.22,-.22],[.32,.44,.28,-.24],[.79,.31,.12,-.13]])
        eye(0, .06, -1.034, .109)
        for (const side of [-1, 1]) {
          footprint(frame, armor, side, [[.26,.14,-.67],[.33,.17,.28],[.65,.06,.65],
            [1.01,-.03,.45],[1.08,-.06,-.25],[.94,-.01,-.63],[.68,.075,-.48]], .125, dark)
          loft(frame, dark, [[-.33,.18,-.21,-.44],[.04,.27,-.15,-.52],[.71,.19,-.19,-.37]])
          tube(frame, silver, side * .7, -.16, -.09, .125, .15, .81, 8)
          tube(frame, light, side * .7, -.16, -.52, .092, .106, .06, 6)
          tube(frame, dark, side * .7, -.16, .37, .16, .138, .18, 8)
          nozzle(side * .28, -.02, .75, .16)
        }
        break

      case 'repair':
        mesh(frame, new DodecahedronGeometry(.57, 0), armor).scale.set(.92,.74,1.04)
        torus(rotor, silver, .65, .065, -.02, 10).rotation.x = Math.PI / 2
        torus(rotor, light, .65, .022, -.02, 10).rotation.x = Math.PI / 2
        eye(0, .03, -.55, .22)
        nozzle(0, -.09, .47, .24)
        for (const side of [-1, 1]) {
          const arm = side > 0 ? starboard : port
          rod(arm, dark, [side * .43,-.14,-.10], [side * .74,-.30,-.35], .073)
          rod(arm, silver, [side * .74,-.30,-.35], [side * .64,-.42,-.57], .065)
          box(arm, light, side * .62,-.422,-.59,.102,.069,.086)
          box(frame, white, side * .34, .18, -.35, .038, .14, .046)
          box(frame, white, side * .34, .18, -.35, .115, .034, .046)
        }
        break

      case 'ghost':
        loft(frame, dark, [[-.91,.11,.08,-.04],[-.34,.4,.19,-.19],[.32,.49,.21,-.17],[.68,.29,.12,-.11]])
        eye(0, .038, -.81, .10, weak)
        for (const side of [-1, 1]) {
          footprint(frame, armor, side, [[.09,.14,-.72],[.14,.20,.25],[.24,.15,.69],[.55,.065,.87],
            [.93,-.083,.22],[.799,-.025,-.03],[.72,.071,-.53],[.41,.126,-.28]], .084, dark)
          footprint(frame, dark, side, [[.32,.173,-.22],[.31,.185,.40],[.51,.10,.41],
            [.77,.008,.19],[.63,.092,-.30]], .04, black)
          rod(frame, light, [side * .13,.15,-.66], [side * .49,.103,-.42], .022)
          nozzle(side * .22, -.016, .60, .12)
        }
        break

      case 'miner':
        mesh(frame, new IcosahedronGeometry(.64, 0), armor).scale.set(.91, 1.04, .96)
        eye(0, .025, -.62, .168)
        torus(frame, dark, .51, .082, -.14, 8)
        torus(rotor, silver, .69, .067, .12, 8)
        for (let i = 0; i < 6; i++) {
          const a = i * Math.PI / 3
          const x = Math.cos(a)
          const y = Math.sin(a)
          const cell = tube(rotor, dark, x * .71, y * .71, .12, .15, .11, .26, 6)
          cell.rotation.set(0, 0, a - Math.PI / 2)
          mesh(rotor, new OctahedronGeometry(.101, 0), light, x * .845, y * .845, .12)
        }
        nozzle(0, 0, .60, .23)
        break

      case 'sniper':
        loft(frame, armor, [[-1.02,.185,.12,-.12],[-.5,.27,.26,-.21],[.29,.34,.36,-.30],[.64,.29,.205,-.20],[.89,.145,.12,-.12]])
        eye(0, .25, -.59, .15)
        cannon(frame, 0, -.065, -.65, .12, .83)
        eye(0, -.07, -1.13, .083, weak)
        for (const side of [-1, 1]) {
          footprint(frame, dark, side, [[.17,.19,-.63],[.2,.22,.53],[.39,.14,.81],[.80,-.10,.59],
            [.76,-.07,-.32],[.53,.045,-.55]], .11, armor)
          rod(frame, silver, [side * .74,-.037,-.30], [side * .435,.117,.59], .037)
          rod(frame, light, [side * .70,-.012,-.24], [side * .48,.113,.43], .024)
          nozzle(side * .30, -.055, .60, .16)
        }
        break

      case 'forge':
        loft(frame, black, [[-2.0,.77,.60,-.81],[-1.40,1.65,1.1,-1.23],[-.18,1.8,1.21,-1.21],[1.57,1.79,1.09,-1.16],[2.08,1.36,.72,-.83]])
        loft(frame, armor, [[-1.82,.79,.78,.28],[-1.29,1.29,1.17,.41],[.19,1.47,1.43,.44],[1.41,1.21,1.13,.39],[1.87,.88,.84,.30]])
        loft(frame, armor, [[-1.87,.69,-.16,-.77],[-.73,1.32,-.37,-1.36],[1.19,1.34,-.41,-1.25],[1.98,.91,-.29,-.96]])
        tube(frame, silver, 0, -.12, 2.13, .86, .73, .42, 10)
        torus(rotor, light, .61, .058, 2.38)
        tube(weak, warning, 0, -.12, 2.37, .45, .54, .12, 10)
        tube(weak, white, 0,-.12,2.44,.24,.31,.055,8)
        eye(0, .33, -1.982, .30)
        for (const side of [-1, 1]) {
          footprint(frame, armor, side, [[1.14,.81,-1.62],[1.22,.91,1.52],[1.87,.65,1.89],[2.12,.50,1.05],
            [2.28,.48,-.77],[2.02,.54,-1.46]], .85, dark)
          for (let i = 0; i < 3; i++) {
            const x = side * (1.28 + i * .3)
            cannon(frame, x, -.16, -1.47 + i * .09,.157,.82)
            box(frame, silver, x, .84 - i * .08, .69, .159, .058, .5)
            box(frame, light, side * 2.03, .26, -.12 + i * .45,.073,.12,.21)
          }
          nozzle(side * 1.27,-.28,1.89,.34)
        }
        break

      case 'queen':
        loft(frame, armor, [[-1.82,.23,.09,-.19],[-1.16,.70,.48,-.48],[.01,.94,.71,-.67],
          [.85,.81,.61,-.47],[1.57,.39,.38,-.29],[1.91,.236,.13,-.11]])
        loft(frame, dark, [[-.99,.40,.50,.23],[-.12,.62,.91,.38],[.94,.51,.73,.35],[1.46,.27,.41,.26]])
        eye(0, .124, -1.73, .24)
        nozzle(0, .01, 1.79, .29)
        for (const side of [-1, 1]) {
          const wing = side > 0 ? starboard : port
          footprint(wing, armor, side, [[.54,.53,-.80],[.50,.52,.62],[1.08,.34,1.37],[1.86,.13,.99],
            [2.11,-.02,.16],[2.01,.11,-.78],[1.84,.243,-1.35],[1.37,.37,-.80]], .14, dark)
          footprint(wing, black, side, [[1.29,.35,-.71],[.93,.40,.39],[1.53,.26,.59],[1.88,.18,-.16],[1.80,.25,-.70]], .058)
          rod(wing, light, [side*1.35,.373,-.69],[side*1.8,.267,-.68],.043)
          rod(wing, dark, [side*.60,-.29,.25],[side*1.17,-.43,-.66],.095)
          rod(wing, silver, [side*1.17,-.43,-.66],[side*1.08,-.36,-1.34],.066)
          mesh(weak,new OctahedronGeometry(.27,0),light,side*.88,-.02,.22).scale.set(.47,1.05,1)
          cannon(frame, side*.56, -.18, -.85, .139,.54)
        }
        break

      case 'core':
        mesh(frame, new DodecahedronGeometry(1.48, 0), armor).scale.set(1,1,1.14)
        torus(frame, dark, 1.58, .131, .04, 12)
        torus(rotor, silver, 1.72, .081, 0, 12)
        torus(rotor, light, 1.76, .026, 0, 12)
        tube(frame, dark, 0, 0, -1.47, .87, .94, .46, 10)
        torus(frame, silver, .77, .098, -1.69, 10)
        torus(weak, light, .55, .079, -1.76, 10)
        mesh(weak, new IcosahedronGeometry(.56, 1), light, 0, 0, -1.73 ).scale.set(1,1,.59)
        mesh(weak, new OctahedronGeometry(.23,0),white,0,0,-2.015).scale.set(1.15,1.15,.41)
        for (let i = 0; i < 8; i++) {
          const part = new Group()
          part.rotation.z = i * Math.PI / 4
          frame.add(part)
          rod(part, dark, [1.24,0,.26],[1.96,0,.08],.166)
          const shell = mesh(part, new DodecahedronGeometry(.47, 0), armor, 2.05,0,.02)
          shell.scale.set(1.08,.70,1.40)
          box(part, silver, 2.12,0,-.47,.38,.26,.21)
          box(part, light, 2.20,0,-.59,.23,.10,.045)
          if (i % 2 === 0) nozzle(Math.cos(i*Math.PI/4)*1.01,Math.sin(i*Math.PI/4)*1.01,1.33,.25)
          box(rotor, light, Math.cos(i*Math.PI/4)*1.76, Math.sin(i*Math.PI/4)*1.76, .065, .10, .10, .23)
        }
        break
    }

    for (const part of [frame, rotor, weak, aft, port, starboard]) {
      if (part.children.length) root.add(bake(part))
    }
    source.set(kind, root)
  }
  return source
}

export function fadeMaterials(root: Group) {
  const faded = new Map<object, ReturnType<typeof metal>>()
  root.traverse(part => {
    if (!(part instanceof Mesh)) return
    const base = part.material
    let material = faded.get(base)
    if (!material) {
      material = metal(0x528bd4, .5, .2)
      material.emissive.setHex(0x16478a)
      material.emissiveIntensity = .48
      material.transparent = true
      material.opacity = .105
      material.depthWrite = false
      faded.set(base, material)
    }
    part.material = material
  })
}
