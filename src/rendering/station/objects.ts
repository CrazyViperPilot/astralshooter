import { Group, Vector3 } from 'three'
import { axis, Builder, frame } from './builder'
import type { Primitives } from './builder'
import type { Materials } from './materials'
import { face } from './shell'
import type { Passage } from './shell'
import type { Item, ItemType } from '../../core/types'

export interface DoorModel {
  group: Group
  slabs: Group[]
}

export function doorModel(primitives: Primitives,m: Materials,passage: Passage): DoorModel {
  const group=new Group()
  const slabs: Group[]=[]
  if (!passage.link.door) return {group,slabs}
  const door=passage.link.door
  const secret=door==='secret'
  const f=passage.direction===1
    ? frame(new Vector3(),axis(0,-1),axis(2))
    : face(new Vector3(),passage.direction,-1)
  group.position.copy(passage.center)
  group.quaternion.copy(f.rotation)
  const status=door==='red'?m.red:door==='blue'?m.blue:door==='mission'?m.amber:m.white
  for (let i=0;i<4;i++) {
    const slab=new Group()
    const b=new Builder(primitives)
    const panel=frame(new Vector3(),axis(0),axis(1))
    b.box(m.rubber,panel,0,0,0,8.08,1.998,.69,.88)
    b.box(secret?m.steel:m.dark,panel,0,0,0,7.99,1.93,.77)
    for (const dir of [-1,1]) {
      const side=frame(new Vector3(),axis(0,dir),axis(1))
      b.plate(m.paint,side,0,0,.40,7.61,1.79,secret?.86:1.04)
      b.box(m.trim,side,0,-.87,.42,7.55,.085,.12,.87)
      for (const x of [-1,1]) {
        b.box(m.dark,side,x*2.83,0,.43,1.11,1.61,.12,.94)
        b.box(m.trim,side,x*3.12,0,.51,.17,1.44,.12,.75)
        b.box(secret?m.dark:status,side,x*3.45,0,.48,.082,1.17,.09)
      }
      if (!secret) {
        b.box(i===0?m.warning:m.dark,side,0,-.38,.49,4.14,.20,.09,.91,0,2,1)
        if (i===2) {
          const label=door==='auto'?'SCHLEUSE 01':door==='mission'?'VERRIEGELT':door==='red'?'ZUTRITT ROT':'ZUTRITT BLAU'
          const sub=door==='auto'?'Automatik · Schleusensteuerung':'Zutrittskontrolle · Autorisierung'
          b.plane(m.sign(label,sub),side,0,.15,.54,4.32,.98)
        }
      }
    }
    b.finish(slab)
    slab.position.y=i*2-3
    group.add(slab)
    slabs.push(slab)
  }
  return {group,slabs}
}

const tokens: Partial<Record<ItemType,[string,string]>> = {
  shield:['#58c9ff','SCHILD'],
  energy:['#72ffd9','ENERGIE'],
  repair:['#b9edff','REPARATUR'],
  rockets:['#ffac62','RAKETEN'],
  ammo:['#ffdc87','MUNITION'],
  upgrade:['#aef786','UPGRADE'],
  invincible:['#f4c27e','SCHUTZFELD'],
  cloak:['#a58bff','TARNUNG'],
  damage:['#ff686b','SCHADENSBONUS'],
  red:['#ff4e47','ZUGANG · ROT'],
  blue:['#61b6ff','ZUGANG · BLAU'],
}

const equipment: Partial<Record<ItemType,[string,string]>> = {
  terminal:['#83ffc5','TERMINAL'],
  machine:['#eccc86','STEUERUNG'],
  log:['#6fd5ff','LOGBUCH'],
  charger:['#75ffd3','LADESTATION'],
  workshop:['#94cae9','WERKSTATT'],
}

export interface ItemModel {
  type: ItemType
  group: Group
  active: Group
  spent: Group
  spin: number
  bob: number
  owner: number
}

export function itemModel(primitives: Primitives,m: Materials,item: Item,owner: number) {
  const group=new Group()
  const active=new Group()
  const spent=new Group()
  const model: ItemModel={type:item.type,group,active,spent,spin:0,bob:0,owner}
  group.position.set(...item.at)
  group.add(active,spent)
  const b=new Builder(primitives)
  const f=frame(new Vector3(),axis(0),axis(1))
  const flat=frame(new Vector3(),axis(0),axis(2))
  const token=tokens[item.type]
  const station=equipment[item.type]
  if (token) {
    const [color,label]=token
    const light=m.light(color,1.32)
    model.spin = .78
    model.bob = .22
    const isKey=item.type==='red'||item.type==='blue'
    const size=isKey ? 1.01:.95
    b.roll(m.dark,f,0,0,0,.38*size,.44,'hex')
    b.roll(m.trim,f,0,0,0,.32*size,.59,'hex')
    if (isKey) {
      b.box(m.paint,f,0,0,0,.85,.58,.21)
      b.box(light,f,.23,0,.13,.29,.28,.13)
      b.box(light,f,.23,0,-.13,.29,.28,.13)
      b.box(m.trim,f,-.36,0,0,.074,.56,.27)
    } else {
      b.roll(light,f,0,0,0,.234*size,.65,item.type==='rockets'?'cone':'hex')
      if (item.type==='repair') {
        b.box(light,f,0,0,0,.88,.17,.22)
        b.box(light,f,0,0,0,.17,.88,.22)
      }
    }
    b.ring(light,flat,0,0,-.36,.63*size)
    b.ring(m.faint,f,0,0,0,.69*size)
    b.plane(m.sign(label,'Bergungsmodul',color,true),f,0,-.88,.08,1.40,.34)
  } else if (station) {
    const [color,label]=station
    const light=m.light(color,1.42)
    const log=item.type==='log'
    const wide=log?.97:1.67
    const tall=log?1.18:2.60
    const depth=log?.38:.83
    model.spin=log?.39:0
    model.bob=log?.20:0
    b.box(m.rubber,f,0,0,0,wide,tall,depth,.89)
    b.box(m.paint,f,0,0,0,wide*.88,tall*.93,depth*1.1,1.14)
    b.ring(light,flat,0,0,-tall*.7,wide*.77)
    for(const dir of [-1,1]) {
      const side=frame(new Vector3(),axis(0,dir),axis(1))
      b.box(m.trim,side,0,-tall*.36,depth*.62,wide*.9,tall*.12,depth*.36)
      b.box(m.dark,side,0,tall*.16,depth*.56,wide*.8,tall*.39,depth*.22)
      b.plane(m.sign(label,log?'Besatzungsarchiv':'Subsystem · Bereit',color,true),side,0,tall*.18,depth*.71,wide*.73,tall*.21)
      b.box(light,side,0,-tall*.14,depth*.67,wide*.58,.048,.045)
      for(const x of [-1,1]) b.box(m.brass,side,x*wide*.42,0,depth*.68,.059,tall*.8,.06)
    }
    if (!log) {
      const inactive=new Builder(primitives)
      inactive.box(m.rubber,f,0,0,0,wide,tall,depth)
      inactive.box(m.dark,f,0,0,0,wide*.88,tall*.93,depth*1.1)
      for(const dir of [-1,1]) {
        const side=frame(new Vector3(),axis(0,dir),axis(1))
        inactive.plane(m.sign(label,'Subsystem · Ausgeführt','#83b2a1',true),side,0,tall*.18,depth*.71,wide*.73,tall*.21)
      }
      inactive.finish(spent)
    }
  } else if (item.type==='barrel') {
    b.roll(m.dark,flat,0,0,0,.61,1.53,'round')
    b.roll(m.warning,flat,0,0,0,.63,.63,'round')
    for (const h of [-.70,-.47,.47,.70]) b.roll(m.trim,flat,0,0,h,.68,.14,'round')
    b.roll(m.red,flat,0,0,-.805,.25,.041,'hex')
  } else if (item.type==='factory') {
    b.box(m.rubber,f,0,0,0,4.65,4.25,2.1)
    b.box(m.paint,f,0,0,0,4.4,3.98,2.2,1.09)
    for(const dir of [-1,1]) {
      const side=frame(new Vector3(),axis(0,dir),axis(1))
      b.roll(m.rubber,side,0,.19,1.22,1.37,.7,'round')
      b.ring(m.red,side,0,.19,1.62,1.26)
      b.ring(m.amber,side,0,.19,1.64,.48)
      b.plane(m.sign('PRODUKTION','Fertigung · Live',m.palette.accent,true),side,0,-1.47,1.13,3.31,.72)
      for (const x of [-1,1]) b.box(m.warning,side,x*1.89,0,1.15,.42,3.48,.21,.9,0,1,2.25)
    }
  } else if (item.type==='checkpoint'||item.type==='exit') {
    const exit=item.type==='exit'
    const r=exit?2.77:1.64
    const light=exit?m.white:m.blue
    const label=exit?'AUSGANG':'CHECKPOINT'
    for(let i=0;i<8;i++){
      const angle=Math.PI*i/4
      const x=Math.cos(angle)*r
      const y=Math.sin(angle)*r
      b.box(m.dark,f,x,y,0,r*.58,r*.17,.65,1,angle+Math.PI/2)
      b.box(m.trim,f,x,y,.36,r*.47,r*.09,.14,.95,angle+Math.PI/2)
      b.box(light,f,x,y,.45,r*.36,r*.045,.075,1,angle+Math.PI/2)
    }
    b.ring(light,f,0,0,0,r*.98)
    b.ring(m.faint,f,0,0,-.20,r*.89)
    b.plane(m.sign(label,exit?'Freigabe · Ausflug':'Navigationsdaten speichern',m.palette.lamp,true),f,0,r+.39,.25,r*1.3,r*.28)
    b.plane(m.sign(label,exit?'Freigabe · Ausflug':'Navigationsdaten speichern',m.palette.lamp,true),frame(new Vector3(),axis(0,-1),axis(1)),0,r+.39,.25,r*1.3,r*.28)
  } else if (item.type==='heat') {
    model.spin=.34
    const hot=m.light('#ff5018',1.64)
    const glow=m.light('#ff993f',.82)
    b.roll(m.rubber,flat,0,0,0,1.1,.38,'hex',.8)
    b.roll(m.warning,flat,0,0,0,1.13,.24,'hex')
    b.ring(hot,flat,0,0,-.26,1.17)
    b.ring(glow,flat,0,0,0,3.43)
    b.ring(hot,flat,0,0,0,4.61)
    for (let i=0;i<8;i++) {
      const angle=i*Math.PI/4
      b.box(m.red,flat,Math.cos(angle)*4.84,Math.sin(angle)*4.84,0,.35,.19,.04,1,angle)
    }
  }
  b.finish(active)
  return model
}
