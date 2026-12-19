import { Group, Vector3 } from 'three'
import { at, axis, Builder, frame } from './builder'
import type { Frame, Primitives } from './builder'
import type { Materials } from './materials'
import { seeded } from './materials'
import type { Level, Link, Room } from '../../core/types'

export interface Passage {
  link: Link
  first: number
  second: number
  direction: number
  sign: number
  start: Vector3
  end: Vector3
  center: Vector3
}

export function passages(level: Level): Passage[] {
  return level.links.map(link => {
    const first = level.rooms.findIndex(room => room.id === link.a)
    const second = level.rooms.findIndex(room => room.id === link.b)
    const a = level.rooms[first]
    const b = level.rooms[second]
    const diff = new Vector3(...b.at).sub(new Vector3(...a.at))
    let direction = 0
    if (Math.abs(diff.y) > Math.abs(diff.x)) direction = 1
    if (Math.abs(diff.z) > Math.abs(diff.getComponent(direction))) direction = 2
    const sign = Math.sign(diff.getComponent(direction)) || 1
    const start = new Vector3(...a.at).addScaledVector(axis(direction,sign),a.size[direction]/2)
    const end = new Vector3(...b.at).addScaledVector(axis(direction,-sign),b.size[direction]/2)
    return {link,first,second,direction,sign,start,end,center:start.clone().lerp(end,.5)}
  })
}

export function face(origin: Vector3, direction: number, sign: number) {
  if (direction === 0) return frame(origin,axis(2,sign),axis(1))
  if (direction === 1) return frame(origin,axis(0),axis(2,sign))
  return frame(origin,axis(0,-sign),axis(1))
}

function bolt(builder: Builder, m: Materials, f: Frame, u: number, v: number, z: number, size = .067) {
  builder.roll(m.rubber,f,u,v,z,size*1.35,.035,'hex')
  builder.roll(m.trim,f,u,v,z+.03,size,.045,'hex',.8)
}

export function fixture(builder: Builder, m: Materials, f: Frame, u: number, v: number,
    depth: number, size: number, vertical = false, power = true) {
  const turn = vertical ? Math.PI/2 : 0
  builder.box(m.rubber,f,u,v,depth,size+.34,.37,.31,.8,turn)
  builder.box(m.trim,f,u,v,depth+.19,size+.12,.25,.13,.86,turn)
  builder.box(power ? m.white : m.faint,f,u,v,depth+.28,size,.116,.08,1,turn)
  for (const sign of [-1,1]) {
    const pos = (size/2+.065)*sign
    builder.box(m.paint,f,u+(vertical?0:pos),v+(vertical?pos:0),depth+.24,.136,.3,.11,1,turn)
  }
}

function bay(builder: Builder, m: Materials, f: Frame, u: number, v: number, width: number, height: number,
    room: Room, rand: () => number, verticalFace: boolean, floor: boolean, accent: boolean, quality: number) {
  const tint = .68 + rand() * .46
  const w = width - .075
  const h = height - .075
  if (w < .17 || h < .17) return
  const plate = m.plates[room.material] ?? m.steel
  if (!verticalFace) {
    builder.box(m.deck,f,u,v,-.13,w,h,.29,tint,0,Math.max(1,w/5),Math.max(1,h/5))
    builder.plate(floor ? plate : m.steel,f,u,v,.033,w-.08,h-.08,floor ? tint*.72 : tint*.62)
    if (w > 1.8 && h > 1.8) {
      builder.box(m.rubber,f,u,v-h*.37,.04,w-.19,.20,.045,.84)
      builder.box(m.trim,f,u,v-h*.39,.068,w-.24,.045,.048,tint*.78)
      if (accent) {
        builder.box(m.warning,f,u,v,.075,w*.73,.20,.037,.82,0,Math.max(1,w/2),1)
      } else {
        for (const s of [-1,1]) {
          builder.box(m.dark,f,u+s*w*.33,v,.061,w*.16,h*.55,.034,.77)
          builder.box(m.trim,f,u+s*w*.33,v,.077,.037,h*.42,.026,.64)
        }
      }
    }
    return
  }
  builder.box(m.dark,f,u,v,-.135,w,h,.36,tint)
  builder.plate(plate,f,u,v,.067,w-.04,h-.04,tint)
  if (w < 1.25 || h < 1.2) return
  builder.box(m.rubber,f,u,v+h*.325,.087,w*.84,.23,.062,.76)
  builder.box(accent ? m.brass : m.trim,f,u,v+h*.389,.102,w*.85,.066,.081,tint*.86)
  builder.box(m.dark,f,u,v-h*.34,.082,w*.78,.139,.058,tint*.71)
  builder.box(m.trim,f,u-w*.402,v,.095,.07,h*.621,.087,tint*.67)
  const vent = rand()
  if (vent < .25 && h > 2.5) {
    builder.box(m.rubber,f,u,v-h*.05,.113,w*.62,h*.423,.16,.91)
    for (let slat=0; slat<5; slat++) {
      builder.box(m.dark,f,u,v-h*.20+slat*h*.077,.223,w*.54,.085,.19,.77+slat*.05)
      builder.box(m.trim,f,u,v-h*.213+slat*h*.077,.325,w*.53,.036,.027,.75)
    }
  } else if (accent || vent < .48) {
    builder.box(m.paint,f,u,v,.095,w*.62,h*.522,.084,tint*.8)
    builder.plate(m.dark,f,u,v,.149,w*.56,h*.466,tint*.91)
    builder.box(m.trim,f,u-w*.238,v,.165,.052,h*.31,.06,tint)
    builder.box(m.glass,f,u-w*.20,v+h*.11,.169,w*.054,.048,.045,.72)
  }
  if (quality) {
    for (const dx of [-1,1]) for (const dy of [-1,1]) {
      bolt(builder,m,f,u+dx*w*.446,v+dy*h*.38,.10)
    }
  }
}

function tiles(builder: Builder, m: Materials, f: Frame, u0: number, u1: number, v0: number, v1: number,
    room: Room, rand: () => number, kind: number, quality: number) {
  if (u1-u0 < .1 || v1-v0 < .1) return
  const columns = Math.max(1,Math.round((u1-u0)/(kind===2 ? 5.5 : 6)))
  const rows = Math.max(1,Math.round((v1-v0)/(kind===2 ? 5 : 6)))
  const w = (u1-u0)/columns
  const h = (v1-v0)/rows
  builder.plane(m.rubber,f,(u1+u0)/2,(v1+v0)/2,-.33,u1-u0,v1-v0,.75)
  for (let x=0; x<columns; x++) for (let y=0; y<rows; y++) {
    bay(builder,m,f,u0+(x+.5)*w,v0+(y+.5)*h,w,h,room,rand,kind===2,kind===1,(x+2*y)%4===1,quality)
  }
}

function surround(builder: Builder, m: Materials, f: Frame, w: number, h: number, vertical: boolean,
    rand: () => number, portal: boolean, active: boolean) {
  for (const x of [-1,1]) {
    builder.box(m.rubber,f,x*(w/2-.32),0,.12,.61,h,.43,.75)
    builder.box(m.brass,f,x*(w/2-.46),0,.30,.043,h-.72,.06,.75)
  }
  for (const y of [-1,1]) {
    builder.box(m.rubber,f,0,y*(h/2-.25),.095,w,.48,.41,.76)
    builder.box(m.trim,f,0,y*(h/2-.36),.307,w-.92,.071,.07,.82)
  }
  if (vertical) {
    const baseline = -h/2+.66
    builder.box(m.dark,f,0,baseline,.27,w-.75,.31,.31,.8)
    builder.box(m.trim,f,0,baseline-.16,.44,w-.9,.049,.048,.68)
    for (let u=-w*.5+1; u<w*.5-1; u+=3.8) {
      if (portal && Math.abs(u)<4.7 && Math.abs(baseline)<4.3) continue
      builder.box(m.paint,f,u,baseline+.22,.31,.37,.75,.32,.88)
      if (rand() > .38) builder.box(m.faint,f,u,baseline+.21,.51,.069,.22,.069)
    }
  } else {
    for (const x of [-1,1]) {
      const row = w/2>10 ? w*.32 : w/2-.8
      if (portal && row<4.4) continue
      builder.box(m.warning,f,x*row,0,.052,.25,h-.65,.04,.62,0,1,Math.ceil(h/3))
      for (let v=-h*.42;v<h*.45;v+=5) fixture(builder,m,f,x*(row+.48),v,.088,.98,true,active)
    }
  }
}

function gate(builder: Builder, m: Materials, f: Frame, room: Room, target: Room, link: Link, vertical: boolean) {
  const secret = link.door === 'secret'
  const color = link.door === 'red' ? m.red : link.door === 'blue' ? m.blue : m.white
  for (const side of [-1,1]) {
    builder.box(m.rubber,f,side*4.54,0,.15,1.08,9.96,.48)
    builder.box(m.trim,f,side*4.34,0,.39,.61,9.66,.47)
    builder.box(secret?m.dark:m.paint,f,side*4.37,0,.67,.40,8.48,.24)
    builder.box(m.trim,f,side*4.94,0,.36,.15,9.55,.27,.68)
    if (!secret) {
      builder.box(m.brass,f,side*4.21,0,.82,.055,7.88,.059,.92)
      for (const y of [-2.7,2.7]) {
        builder.box(color,f,side*4.32,y,.84,.114,1.41,.066)
        builder.box(m.rubber,f,side*4.30,y,.88,.17,.072,.126)
      }
    }
    for (const y of [-1.25,1.25]) bolt(builder,m,f,side*4.49,y,.82,.095)
    builder.box(m.dark,f,side*4.64,side*4.63,.69,1.02,.37,.23,.84,side*Math.PI/4)
    builder.box(m.dark,f,side*4.64,-side*4.63,.69,1.02,.37,.23,.84,-side*Math.PI/4)
  }
  for (const side of [-1,1]) {
    builder.box(m.rubber,f,0,side*4.54,.15,9.41,1.08,.46)
    builder.box(m.trim,f,0,side*4.29,.40,8.41,.51,.45,.97)
    builder.box(secret?m.dark:m.warning,f,0,side*4.40,.67,7.5,.20,.08,1,0,3,1)
  }

  if (!secret) {
    const v = vertical ? 5.23 : 5.17
    builder.box(m.rubber,f,0,v,.24,7.8,1.38,.41)
    builder.plane(m.sign(target.name, link.door === 'mission' ? 'Freigabe erforderlich' :
      link.door === 'red' ? 'Zugangskarte Rot' : link.door === 'blue' ? 'Zugangskarte Blau' :
      vertical ? 'Schachtverbindung' : 'Druckschleuse',room.light),f,0,v,.47,7.54,1.12)
  }
}

export function makeRoom(primitives: Primitives, m: Materials, level: Level, index: number,
    links: Passage[], quality: number) {
  const room = level.rooms[index]
  const group = new Group()
  const b = new Builder(primitives)
  const rand = seeded((index + 17) * 7231 + level.theme * 83)
  for (let dir=0; dir<3; dir++) for (const sign of [-1,1]) {
    const near = links.find(link => link.direction===dir &&
      (link.first===index && link.sign===sign || link.second===index && link.sign===-sign))
    const f = face(new Vector3(...room.at).addScaledVector(axis(dir,sign),room.size[dir]/2),dir,sign)
    const w = room.size[dir===0 ? 2 : 0]
    const h = room.size[dir===1 ? 2 : 1]
    const kind = dir !== 1 ? 2 : sign < 0 ? 1 : 0
    if (near) {
      tiles(b,m,f,-w/2,-4,-h/2,h/2,room,rand,kind,quality)
      tiles(b,m,f,4,w/2,-h/2,h/2,room,rand,kind,quality)
      tiles(b,m,f,-4,4,-h/2,-4,room,rand,kind,quality)
      tiles(b,m,f,-4,4,4,h/2,room,rand,kind,quality)
      gate(b,m,f,room,level.rooms[near.first===index?near.second:near.first],near.link,dir===1)
    } else {
      tiles(b,m,f,-w/2,w/2,-h/2,h/2,room,rand,kind,quality)
    }
    surround(b,m,f,w,h,dir!==1,rand,Boolean(near),room.decor!=='blackout')
    if (dir !== 1) {
      const count = Math.max(2,Math.floor(w/9))
      for (let strip=0;strip<count;strip++) {
        const u=(strip+.5-count/2)*(w/count)
        if (near && Math.abs(u)<5.4) continue
        fixture(b,m,f,u,h/2-1.11,.22,Math.min(3.2,w/count-.45),false,room.decor!=='blackout')
      }
      for (const side of [-1,1]) {
        const u = side*(w/2-1.48)
        if (near && Math.abs(u)<5) continue
        b.box(m.rubber,f,u,0,.27,.48,h-1.05,.44,.73)
        b.box(m.dark,f,u,0,.53,.27,h-1.2,.26,.91)
        b.box(m.trim,f,u+side*.09,0,.66,.062,h-1.52,.045,.77)
      }
    }
  }
  return {group,builder:b}
}

export function makeTunnel(primitives: Primitives, m: Materials, level: Level, passage: Passage) {
  const group = new Group()
  const b = new Builder(primitives)
  const length = passage.start.distanceTo(passage.end)
  if (length < .01) return group
  const room = level.rooms[passage.first]
  const ramp = passage.direction===1
  const along=axis(passage.direction,passage.sign)
  for (let side=0;side<3;side++) {
    if (side===passage.direction) continue
    for (const sign of [-1,1]) {
      const normal=axis(side,-sign)
      const right=new Vector3().crossVectors(along,normal)
      const f=frame(passage.center.clone().addScaledVector(normal,-4),right,along)
      b.box(m.rubber,f,0,0,-.22,8.33,length,.38,.84,0,2,Math.ceil(length/4))
      const panels=Math.max(1,Math.ceil(length/3))
      for (let i=0;i<panels;i++) {
        const h=length/panels
        const v=(i+.5-panels*.5)*h
        const mat = m.plates[room.material] ?? m.steel
        b.box(m.dark,f,0,v,-.13,7.88,h-.075,.32,side===1?.79:1)
        b.plate(mat,f,0,v,.038,7.71,h-.14,side===1?.74:.92)
        for (const x of [-1,1]) {
          b.box(m.paint,f,x*2.85,v,.102,1.18,h-.14,.13,.82)
          b.box(m.rubber,f,x*2.85,v,.203,.53,h-.26,.18,.78)
        }
        b.box(m.trim,f,0,v-h/2+.074,.098,7.72,.143,.17,.82)
        b.box(m.dark,f,0,v-h/2+.175,.093,7.65,.098,.15,.78)
        if (i%2===0) fixture(b,m,f,side===1?2.85:0,v,.113,Math.min(1.9,h-.35),true)
        if (i%2===0 && ramp) fixture(b,m,f,-2.85,v,.113,Math.min(1.9,h-.35),true)
      }
      for (const x of [-1,1]) {
        b.box(m.rubber,f,x*3.71,0,.18,.39,length,.56,.81)
        b.box(m.brass,f,x*3.57,0,.47,.074,length-.06,.04,.88)
        b.box(m.warning,f,x*3.48,0,.105,.17,length,.062,.73,0,1,Math.ceil(length/2))
      }
    }
  }
  b.finish(group)
  return group
}
