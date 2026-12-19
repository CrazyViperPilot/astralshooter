import { Group, TorusGeometry } from 'three'
import { bake, box, footprint, glow, loft, mesh, metal, plate, rod, tube } from './kit'
import { exhaustPlumes } from './exhaust'
import { canopyGlass } from './glass'

type Point = [number, number, number]

export function ship() {
  const result = new Group()
  result.name = 'F-07'
  const pearl = metal(0xc8d3db, .36, .34)
  const white = metal(0xebedef, .29, .41)
  const sideArmor = metal(0x667783, .64, .48)
  const graphite = metal(0x273340, .67, .44)
  const black = metal(0x131e27, .58, .50)
  const steel = metal(0x7f919e, .82, .35)
  const orange = metal(0xc8511c, .43, .47)
  const lettering = metal(0xb9c7ca, .23, .62)
  const ceramic = metal(0x202c34, .27, .59)
  const canopy = canopyGlass()
  const glassEdge = metal(0x2d6872, .54, .24)
  const cyan = glow(0x17c8fc, 3.2)
  const ice = glow(0xa6f4ff, 3.8)
  const amber = glow(0xff6929, 1.65)
  const red = glow(0xff323d, 2.3)

  loft(result, graphite, [
    [-5.62, .18, .04, -.2], [-4.6, .59, .25, -.45], [-2.7, 1.04, .50, -.64],
    [-.75, 1.46, .71, -.85], [1.3, 1.64, .70, -1.02], [3.58, 1.34, .49, -.85],
    [4.1, .91, .21, -.61],
  ])
  loft(result, pearl, [
    [-5.67, .16, .08, -.12], [-4.96, .44, .22, -.17], [-3.6, .81, .46, .02],
    [-2.5, 1.04, .56, .10], [-1.57, 1.19, .60, .12], [-1.32, 1.29, .56, .21],
  ])
  loft(result, sideArmor, [
    [-4.86, .32, -.08, -.28], [-3.92, .54, -.17, -.51], [-2.6, .73, -.25, -.79],
    [-.30, 1.07, -.46, -1.05], [2.26, 1.11, -.52, -1.13], [3.68, .69, -.35, -.81],
  ])
  loft(result, white, [
    [.63, 1.25, .75, .21], [1.38, 1.45, .90, .07], [2.65, 1.37, .88, .04],
    [3.55, 1.27, .59, .02], [4.19, .85, .30, -.21],
  ])
  plate(result, orange, [[-.14, .093, -5.66], [-.28, .225, -4.96], [-.39, .361, -4.16], [.12, .361, -4.16], [.07, .225, -4.96], [.02, .093, -5.66]], .006)
  plate(result, graphite, [[-.25, .435, -3.78], [-.31, .495, -3.41], [.45, .495, -3.41], [.36, .435, -3.78]], .012)
  plate(result, ceramic, [[-.46, .527, -3.2], [-.55, .599, -2.41], [.53, .599, -2.41], [.47, .527, -3.2]], .012)
  for (let i = 0; i < 5; i++) box(result, steel, -.34 + .17 * i, .553, -2.96, .075, .027, .25).rotation.x = -.105
  for (const x of [-.40, .40]) box(result, ice, x, .608, -2.52, .059, .019, .13)
  for (const side of [-1, 1]) {
    const p = (x: number) => x * side
    footprint(result, pearl, side, [[.16,.272,-4.59],[.21,.383,-4.00],
      [.44,.391,-3.96],[.51,.340,-4.25],[.38,.276,-4.57]], .013, graphite)
    footprint(result, ceramic, side, [[.20,.365,-4.11],[.23,.391,-3.95],
      [.44,.394,-3.94],[.43,.373,-4.06]], .009)
    box(result, steel, p(.314), .389, -3.987, .158, .016, .029).rotation.x = -.17
    rod(result, graphite, [p(.34),.211,-5.00],[p(.48),.316,-4.37],.009)
    rod(result, sideArmor, [p(.33),.494,-3.38],[p(.56),.522,-3.01],.010)
    rod(result, graphite, [p(.62),.498,-3.13],[p(.76),.555,-2.61],.012)
    const sideHatch = new Group()
    sideHatch.position.set(p(.804), .135, -3.42)
    sideHatch.rotation.y = Math.PI / 2 * side
    sideHatch.rotation.x = side * -.14
    result.add(sideHatch)
    box(sideHatch, graphite, 0,0,0,.45,.116,.053)
    box(sideHatch, sideArmor, 0,.012,.028,.34,.070,.022)
    for (let i=0;i<4;i++) box(sideHatch, orange, .022+i*.060,-.008,.041,.031,.019,.012).rotation.z = -.53
    box(sideHatch, steel, -.139,.012,.042,.030,.038,.014)
  }

  loft(result, black, [
    [-2.72, .35, .59, .40], [-1.99, .78, .97, .44], [-.91, .93, 1.53, .44],
    [.23, .91, 1.61, .47], [1.14, .66, 1.22, .58], [1.63, .51, .88, .58],
  ], .70)
  loft(result, canopy, [
    [-2.48, .34, .627, .593], [-1.94, .72, .993, .59], [-.86, .865, 1.555, .622],
    [.18, .84, 1.635, .64], [1.02, .59, 1.28, .72], [1.46, .42, .94, .75],
  ], .70)
  for (const side of [-1, 1]) {
    const sx = (x: number) => side * x
    const rail: Point[] = [[sx(.32), .626, -2.5], [sx(.71), .71, -1.93], [sx(.856), .887, -.86],
      [sx(.834), .945, .18], [sx(.58), .94, 1.02], [sx(.41), .89, 1.47]]
    for (let i = 1; i < rail.length; i++) rod(result, glassEdge, rail[i - 1], rail[i], .028)
    rod(result, graphite, [sx(.60), 1.552, -.86], [sx(.865), 1.26, -.86], .024)
    rod(result, graphite, [sx(.585), 1.638, .18], [sx(.84), 1.32, .18], .028)
    rod(result, steel, [sx(.24), .742, -2.32], [sx(.51), 1.416, -1.10], .018)
  }
  rod(result, graphite, [-.603, 1.557, -.86], [.603, 1.557, -.86], .024)
  rod(result, steel, [-.586, 1.642, .18], [.586, 1.642, .18], .029)
  rod(result, graphite, [.0, .635, -2.48], [.0, .996, -1.94], .016)

  for (const side of [-1, 1]) {
    const put = (x: number) => x * side
    footprint(result, graphite, side, [[.8, .26, -3.05], [.64, .19, 3.46], [2.29, .08, 3.77],
      [3.54, -.12, 3.03], [5.4, -.30, 1.81], [5.57, -.31, .89], [4.79, -.22, .37], [2.30, .19, -.74]], .28, black)
    footprint(result, sideArmor, side, [[2.10, .311, -.84], [1.66, .32, 2.67], [3.50, -.005, 2.95],
      [5.35, -.194, 1.77], [5.52, -.205, .94], [4.72, -.123, .49]], .23, graphite)
    footprint(result, white, side, [[1.94, .365, -.90], [1.76, .35, 2.42], [3.40, .08, 2.73],
      [4.13, -.025, 2.27], [4.70, -.103, 1.62], [5.21, -.165, 1.10], [4.60, -.084, .60]], .083, sideArmor)
    footprint(result, pearl, side, [[4.62, -.062, .61], [4.17, .013, 1.37], [4.42, -.005, 1.55],
      [5.28, -.141, 1.21], [5.41, -.171, .99]], .062, graphite)
    footprint(result, orange, side, [[3.46, .117, -.126], [3.17, .160, .52], [3.73, .075, .85],
      [4.43, -.039, .56]], .018, graphite)
    footprint(result, orange, side, [[4.10, .019, 1.09], [3.67, .081, 1.32], [4.39, -.015, 1.95],
      [4.59, -.063, 1.72], [4.81, -.095, 1.51]], .014)
    footprint(result, graphite, side, [[4.12, .028, 1.47], [3.83, .080, 1.67], [3.98, .048, 1.80],
      [4.55, -.033, 1.75]], .011)
    footprint(result, ceramic, side, [[4.59, -.077, 1.89], [4.37, -.038, 2.19], [4.81, -.143, 2.12],
      [5.19, -.175, 1.82]], .081, graphite)
    footprint(result, graphite, side, [[1.06, .471, -2.08], [.92, .445, .86], [1.57, .38, 1.30],
      [2.57, .18, .31], [2.22, .25, -.39]], .16, black)
    footprint(result, pearl, side, [[1.06, .521, -2.10], [1.08, .53, -.55], [1.48, .44, -.25],
      [2.15, .29, -.44], [1.88, .37, -1.01]], .17, graphite)
    footprint(result, white, side, [[1.22, .405, 1.13], [.99, .38, 3.34], [2.19, .29, 3.57],
      [2.85, .18, 2.75], [2.49, .22, 1.67]], .10, sideArmor)
    footprint(result, graphite, side, [[1.32, .451, 1.5], [1.17, .43, 2.57], [1.84, .39, 2.52], [2.19, .33, 1.86]], .039, black)
    for (let i = 0; i < 6; i++) {
      const fin = box(result, steel, put(1.48 + i * .025), .448 - i * .002, 1.77 + .125 * i, .54, .032, .046)
      fin.rotation.y = side * -.3
      fin.rotation.z = side * -.11
    }

    const nacelle = new Group()
    nacelle.position.set(put(2.40), -.24, 0)
    result.add(nacelle)
    loft(nacelle, black, [[-2.39, .218, .24, -.25], [-1.65, .49, .44, -.48],
      [-.44, .66, .55, -.54], [1.68, .77, .70, -.74], [3.4, .77, .65, -.79], [4.10, .59, .53, -.63]])
    loft(nacelle, pearl, [[-2.36, .23, .29, .01], [-1.64, .47, .50, -.03],
      [-.56, .63, .57, -.148], [.12, .675, .54, -.17]])
    loft(nacelle, white, [[.31, .64, .56, -.09], [1.04, .76, .70, -.17],
      [2.20, .79, .76, -.20], [3.30, .79, .62, -.33], [3.79, .63, .48, -.35]])
    loft(nacelle, sideArmor, [[-.47, .63, -.23, -.45], [1.41, .80, -.263, -.73], [2.96, .82, -.28, -.75], [3.90, .62, -.36, -.61]])
    footprint(nacelle, graphite, side, [[.019,.447,-1.85],[.065,.522,-1.34],[.24,.533,-1.28],
      [.335,.512,-1.56],[.196,.470,-1.75]], .016)
    footprint(nacelle, sideArmor, side, [[.040,.449,-1.85],[.080,.492,-1.67],[.246,.501,-1.61],[.192,.474,-1.74]], .012)
    for (let i=0;i<5;i++) {
      const rail = box(nacelle, i === 4 ? ice : steel, put(.19 - i*.009), .497 + i*.006, -1.60 + i*.052, .155 + i*.006, .016, .025)
      rail.rotation.y = side * .19
      rail.rotation.x = -.092
    }
    footprint(nacelle, orange, side, [[-.29,.54,-1.2],[-.32,.56,-.92],[-.18,.562,-.91],[-.145,.542,-1.18]], .008)
    rod(nacelle, graphite, [put(.24),.426,-1.996],[put(.33),.504,-1.649],.011)
    rod(nacelle, graphite, [put(.33),.504,-1.649],[put(.40),.525,-1.28],.011)
    rod(nacelle, sideArmor, [put(.34),.569,-.59],[put(.32),.553,-.13],.010)
    rod(nacelle, sideArmor, [put(.35),.638,.72],[put(.34),.688,1.016],.012)
    for (const z of [-1.01,-.78,-.52]) {
      const crease = box(nacelle, graphite, put(.51), .248, z, .026,.10,.118)
      crease.rotation.y = -side * .19
    }
    tube(nacelle, steel, 0, -.025, 3.88, .64, .66, .48, 12)
    tube(nacelle, graphite, 0, -.025, 4.12, .67, .56, .42, 12, true)
    tube(nacelle, black, 0, -.025, 4.245, .50, .47, .13, 12)
    tube(nacelle, cyan, 0, -.025, 4.274, .43, .435, .083, 12)
    tube(nacelle, ice, 0, -.025, 4.322, .239, .306, .018, 12)
    mesh(nacelle, new TorusGeometry(.386, .042, 6, 12), ice, 0, -.025, 4.335)
    mesh(nacelle, new TorusGeometry(.552, .039, 5, 12), steel, 0, -.025, 4.295)
    for (let i = 0; i < 12; i++) {
      const angle = (i + .5) * Math.PI / 6
      const x = Math.cos(angle) * .61
      const y = Math.sin(angle) * .61 - .025
      const clamp = box(nacelle, i % 3 ? steel : orange, x, y, 4.023, .082, .09, .40)
      clamp.rotation.z = angle
    }
    footprint(nacelle, graphite, side, [[.055, .546, -.64], [-.21, .586, -.48], [-.31, .602, .04],
      [.31, .602, .04], [.26, .548, -.56]], .043, black)
    for (let i = 0; i < 4; i++) box(nacelle, i === 3 ? cyan : sideArmor, 0, .598, -.39 + i * .12, .4 + i * .025, .023, .045)
    for (const z of [1.37, 1.63, 1.89, 2.15]) {
      box(nacelle, graphite, put(.699), .229, z, .13, .17, .164)
      box(nacelle, steel, put(.763), .236, z, .022, .081, .085)
    }
    box(nacelle, cyan, put(.768), .216, 2.595, .017, .05, .26)
    box(nacelle, cyan, put(.76), .21, 2.94, .016, .05, .26)
    box(nacelle, black, put(.32), .734, 1.88, .42, .045, 1.25).rotation.z = side * -.12
    for (let i = 0; i < 8; i++) {
      box(nacelle, i % 2 ? steel : graphite, put(.32), .762, 1.40 + i * .132, .34, .025, .055).rotation.z = side * -.12
    }
    const fin = new Group()
    fin.position.set(put(2.84), .31, 2.48)
    fin.rotation.z = side * -.29
    result.add(fin)
    footprint(fin, sideArmor, side, [[-.17, .02, -1.45], [-.22, .1, 1.08], [.09, .20, 1.35], [.19, .07, -.20]], .17, graphite)
    loft(fin, pearl, [[-1.42, .085, .08, -.01], [-.75, .109, .91, -.05],
      [.45, .105, 1.88, -.015], [1.17, .087, 1.42, .02], [1.33, .072, .12, .02]], .69)
    loft(fin, orange, [[.23, .108, 1.698, 1.31], [.45, .112, 1.894, 1.427], [.96, .099, 1.56, 1.148], [1.12, .089, 1.459, 1.071]], .70)
    rod(fin, graphite, [put(.096), 1.18, .4], [put(.091), 1.02, 1.04], .022)
    box(fin, ice, put(.087), 1.531, .78, .026, .035, .28).rotation.x = .55
    rod(fin, graphite, [put(.097),.28,-.45],[put(.108),.57,.14],.009)
    rod(fin, graphite, [put(.108),.57,.14],[put(.104),.63,1.00],.009)
    rod(fin, steel, [put(.101),.241,-.32],[put(.104),.435,.02],.011)
    const placard = new Group()
    placard.position.set(put(.112),.688,.54)
    placard.rotation.y = side * Math.PI / 2
    fin.add(placard)
    box(placard, sideArmor, -.067,.102,.008,.47,.216,.012)
    box(placard, pearl, -.067,.102,.017,.444,.195,.01)
    const code = [
      [-.194,.164,.099,.021],[-.239,.124,.019,.073],[-.148,.124,.019,.073],
      [-.239,.071,.019,.060],[-.148,.071,.019,.060],[-.194,.043,.099,.021],
      [-.031,.164,.102,.021],[-.011,.092,.019,.135],
    ]
    for (const [x,y,w,h] of code) {
      const glyph = box(placard, ceramic, x,y,.024,w,h,.009)
      if (x === -.011) glyph.rotation.z = -.29
    }
    for (let i=0;i<3;i++) box(placard, orange, .062+i*.036,.055,.025,.02,.113,.008).rotation.z = -.32

    const gun = new Group()
    gun.position.set(put(4.44), -.25, .30)
    result.add(gun)
    loft(gun, graphite, [[-1.21, .10, .087, -.10], [-.60, .22, .154, -.16], [.59, .264, .162, -.16],
      [1.45, .172, .085, -.146]])
    loft(gun, pearl, [[-.59, .214, .18, .08], [.55, .254, .198, .07], [1.23, .192, .132, .04]])
    tube(gun, steel, 0, -.015, -1.195, .087, .13, .735, 8)
    tube(gun, graphite, 0, -.015, -1.61, .12, .123, .26, 8)
    tube(gun, black, 0, -.015, -1.751, .076, .077, .035, 8)
    tube(gun, cyan, 0, -.015, -1.771, .035, .036, .01, 8)
    for (const z of [-1.43, -1.22, -1.0]) tube(gun, graphite, 0, -.015, z, .116, .117, .057, 8)
    for (let i = 0; i < 5; i++) box(gun, black, put(.179), .15, -.41 + i * .13, .060, .05, .055)
    box(result, side > 0 ? cyan : red, put(5.43), -.22, 1.009, .15, .055, .27).rotation.y = side * -.51
    box(result, ice, put(5.37), -.158, 1.08, .11, .018, .10)
    box(result, amber, put(3.75), -.01, 2.65, .12, .037, .17).rotation.y = side * .56

    for (const [x, y, z] of [[.42, .227, -4.95], [.677, .391, -3.92], [.78, .477, -3.39], [.97, .564, -2.38],
      [1.15, .501, -1.84], [2.35, .299, -.25], [2.5, .286, .31], [3.27, .168, .98], [3.34, .123, 2.42],
      [4.41, -.009, 1.48], [4.66, -.070, .72], [1.21, .412, 3.12], [1.89, .362, 3.21]]) {
      const rivet = tube(result, steel, put(x), y, z, .028, .034, .019, 6)
      rivet.rotation.x = 0
    }

    for (const [x1, y1, z1, x2, y2, z2] of [[.63, .326, -4.10, .306, .326, -4.12],
      [.51, .454, -3.62, .75, .456, -3.44], [1.13, .477, -1.24, 1.74, .409, -1.03],
      [2.57, .245, .81, 3.05, .212, .40], [2.76, .233, 1.06, 3.55, .142, 1.57],
      [3.08, .162, 2.37, 3.47, .101, 2.62], [1.15, .526, 2.80, 1.82, .418, 3.07]]) {
      rod(result, graphite, [put(x1), y1, z1], [put(x2), y2, z2], .011)
    }
  }

  for (const x of [-.46, .46]) {
    box(result, graphite, x, .84, 2.36, .56, .091, 1.0)
    for (let i = 0; i < 6; i++) box(result, i === 3 ? cyan : steel, x, .897, 2.01 + i * .146, .47, .028, .056)
  }
  box(result, black, 0, .872, 2.52, .15, .036, .76)
  for (let i = 0; i < 3; i++) box(result, amber, 0, .899, 2.24 + i * .18, .077, .020, .071)

  // Industrial stencil markings use beveled strokes as fixed pieces of the livery.
  const numeral = (x: number, z: number, scale: number, y: number, flags: string, tilt = 0) => {
    const strokes = [[.025,.03,.17,.028], [.019,.09,.028,.105], [.173,.09,.028,.105],
      [.025,.15,.17,.027], [.019,.216,.028,.107], [.173,.216,.028,.107], [.025,.278,.17,.028]]
    const group = new Group()
    group.position.set(x, y, z)
    group.rotation.z = tilt
    result.add(group)
    for (const index of flags) {
      const [a,b,w,d] = strokes[Number(index)]
      box(group, ceramic, ((index === '0' || index === '3' || index === '6') ? .096 : a) * scale, 0, b * scale, w * scale, .012, d * scale)
    }
  }
  numeral(2.80, 1.08, 1.48, .218, '012456', -.16)
  numeral(3.117, 1.08, 1.48, .165, '025', -.16)
  numeral(-3.39, 1.08, 1.48, .126, '012456', .16)
  numeral(-3.07, 1.08, 1.48, .177, '025', .16)
  for (let i = 0; i < 4; i++) {
    const hazard = box(result, lettering, .83 + .053 * i, .847, 1.58, .029, .012, .174)
    hazard.rotation.y = -.37
  }
  const ant = new Group()
  ant.position.set(-.94, .60, 3.22)
  result.add(ant)
  rod(ant, graphite, [0, 0, 0], [-.046, .36, .22], .034)
  rod(ant, steel, [-.046, .36, .22], [-.11, .68, .51], .014)
  box(ant, red, -.11, .68, .51, .039, .038, .046)
  bake(result)
  exhaustPlumes(result)
  return result
}
