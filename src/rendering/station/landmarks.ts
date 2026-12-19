import { Group, Vector3 } from 'three'
import { at, axis, Builder, frame } from './builder'
import type { Frame, Primitives } from './builder'
import { face, fixture } from './shell'
import type { Materials } from './materials'
import type { Room } from '../../core/types'

export interface Motion {
  object: Group
  speed: number
  phase: number
}

const massive = new Set(['reactor','turbine','antenna','excavator','smelter','foundry','singularity','seal'])
const panels = new Set(['server','lab','blackout','assembly','lattice'])

function conduit(b: Builder, m: Materials, f: Frame, u: number, x: number, y: number, h: number, d: number, r: number) {
  const bends = [
    at(f,u,y,d),at(f,u,y+h-r*2,d),at(f,u+x*.22,y+h,d),
    at(f,u+x*.72,y+h,d),at(f,u+x,y+h+r*2,d),at(f,u+x,y+h+r*2,d-.67),
  ]
  for (let i=1;i<bends.length;i++) b.tube(i===3?m.brass:m.dark,bends[i-1],bends[i],r)
  for (let i=1;i<bends.length-1;i++) {
    const p=bends[i]
    const collar=frame(p,f.right,f.up)
    b.roll(m.rubber,collar,0,0,0,r*1.35,r*1.24,'hex')
    b.roll(m.trim,collar,0,0,r*.26,r*1.11,r*1.12,'hex',.89)
  }
}

function tower(b: Builder, m: Materials, f: Frame, u: number, v: number, w: number,
    h: number, marker: string, powered = true, dock = false) {
  b.box(m.rubber,f,u,v,.47,w+.42,h+.19,.88,.85)
  b.box(m.dark,f,u,v,.84,w,h-.04,1.10,.91)
  b.plate(m.paint,f,u,v,1.42,w-.093,h-.15,1.09)
  for (const x of [-1,1]) {
    const side=u+x*w*.44
    b.box(m.trim,f,side,v,1.51,.155,h-.43,.22,.87)
    b.box(m.brass,f,side+x*.09,v,1.62,.061,h-.65,.066,.87)
    b.box(m.rubber,f,side,v+h*.325,1.64,.35,.76,.31,.89)
    if (powered) b.box(m.faint,f,side,v+h*.325,1.81,.088,.43,.075)
  }
  b.box(m.warning,f,u,v-h*.445,1.47,w*.777,.23,.09,.8,0,2,1)
  b.box(m.rubber,f,u,v+h*.29,1.49,w*.72,h*.205,.12,.87)
  for (let i=0;i<5;i++) {
    b.box(m.dark,f,u,v+h*(.218+i*.035),1.59,w*.62,h*.013,.15,1)
    b.box(m.trim,f,u,v+h*(.228+i*.035),1.65,w*.58,.039,.08,.8)
  }
  b.plane(m.sign(marker,dock?'Andockbucht · 01-A':powered?'Stromversorgung · Aktiv':'Notversorgung · Wartung',
    dock?m.palette.accent:m.palette.lamp,true),f,u,v-.31,1.54,w*.80,w*.228)
  const bottom=v-h*.24
  b.box(m.rubber,f,u,bottom,1.52,w*.58,h*.17,.18,1)
  b.box(m.steel,f,u,bottom,1.625,w*.46,h*.13,.105,1)
  b.box(m.glass,f,u,bottom,1.686,w*.35,h*.062,.04,.68)
}

function turbine(b: Builder, p: Primitives, m: Materials, group: Group, motions: Motion[],
    f: Frame, u: number, v: number, radius: number, marker: string, theme: number) {
  b.box(m.rubber,f,u,v,.86,radius*2.35,radius*2.35,1.75,.78)
  b.plate(m.paint,f,u,v,1.76,radius*2.30,radius*2.31,.91)
  b.roll(m.rubber,f,u,v,1.9,radius*1.09,.75,'round',.8)
  b.roll(m.trim,f,u,v,2.2,radius*1.04,.45,'round',.84)
  b.roll(m.dark,f,u,v,2.45,radius*.92,.28,'round',.81)
  b.roll(m.rubber,f,u,v,2.60,radius*.84,.10,'round',.72)
  b.ring(m.brass,f,u,v,2.586,radius*.976,.92)
  b.ring(m.faint,f,u,v,2.67,radius*.871)
  for (let i=0;i<8;i++) {
    const angle=i*Math.PI/4
    b.roll(m.trim,f,u+Math.cos(angle)*radius,v+Math.sin(angle)*radius,2.79,radius*.07,.23,'hex')
  }
  b.plane(m.sign(marker,'Mechanik · Vorsicht',m.palette.accent),f,u,v-radius*1.23,1.79,radius*1.92,radius*.35)
  const spin=new Group()
  const bf=frame(new Vector3(),axis(0),axis(1))
  const rotor=new Builder(p)
  const blades=theme===5 ? 7 : 6
  for (let i=0;i<blades;i++) {
    const ang=i*Math.PI*2/blades
    const x=Math.cos(ang)*radius*.48
    const y=Math.sin(ang)*radius*.48
    rotor.box(m.dark,bf,x,y,0,radius*.64,radius*.23,.21,1,ang+.33)
    rotor.box(m.steel,bf,x,y,.13,radius*.61,radius*.11,.07,.87,ang+.33)
    rotor.box(theme===5?m.amber:m.faint,bf,x,y,.18,radius*.50,.06,.044,.85,ang+.33)
  }
  rotor.roll(m.trim,bf,0,0,.2,radius*.234,.36,'hex')
  rotor.roll(m.rubber,bf,0,0,.42,radius*.174,.12,'round')
  rotor.roll(m.amber,bf,0,0,.49,radius*.091,.033,'round')
  rotor.finish(spin)
  const mount=new Group()
  mount.position.copy(at(f,u,v,2.78))
  mount.quaternion.copy(f.rotation)
  mount.add(spin)
  group.add(mount)
  motions.push({object:spin,speed:theme===5?.66:.43,phase:u*.733})
}

function furnace(b: Builder,m: Materials,f: Frame,u: number,v: number,w: number,h: number) {
  const heat=m.light('#ff6420',1.72)
  b.box(m.rubber,f,u,v,.40,w,h,.80,.83)
  b.plate(m.paint,f,u,v,.83,w*.96,h*.97,1.04)
  b.box(m.rubber,f,u,v,.89,w*.69,h*.75,.34)
  b.box(m.dark,f,u,v,1.12,w*.57,h*.69,.12)
  for(let i=0;i<8;i++) {
    const y=v+(i-3.5)*h*.073
    b.box(heat,f,u,y,1.20,w*.482,h*.042,.14,1)
    b.box(m.rubber,f,u,y+h*.026,1.31,w*.57,h*.019,.20,.88)
  }
  for(const s of [-1,1]) {
    b.box(m.trim,f,u+s*w*.338,v,1.05,w*.074,h*.819,.25,.90)
    b.box(m.brass,f,u+s*w*.342,v,1.19,.054,h*.73,.059,1)
  }
  b.box(m.warning,f,u,v-h*.442,.90,w*.52,h*.035,.12,.87,0,2,1)
  b.plane(m.sign('WÄRMESCHUTZ','Schleuse · Hochtemperatur','#ffb367',true),f,u,v+h*.41,.94,w*.75,h*.156)
}

function prism(b: Builder,m: Materials,f: Frame,u: number,v: number,w: number,h: number) {
  b.box(m.rubber,f,u,v,.38,w,h,.78,.70)
  b.plate(m.paint,f,u,v,.79,w*.95,h*.93,1.02)
  b.box(m.dark,f,u,v,1.13,w*.54,w*.54,.64,.85,Math.PI/4)
  b.box(m.trim,f,u,v,1.48,w*.44,w*.44,.19,.94,Math.PI/4)
  b.box(m.rubber,f,u,v,1.63,w*.41,w*.41,.16,.82,Math.PI/4)
  for(const s of [-1,1]) for(const y of [-1,1]) {
    const edgeX=u+s*w*.163
    const edgeY=v+y*w*.163
    b.box(m.amber,f,edgeX,edgeY,1.77,w*.438,.106,.12,1,Math.PI/4*-s*y)
    b.box(m.faint,f,u+s*w*.34,v+y*h*.32,1.0,.068,h*.196,.095,1,s*y*.27)
  }
  b.roll(m.glass,f,u,v,1.73,w*.11,.25,'hex',.89)
  b.ring(m.faint,f,u,v,1.89,w*.139)
  b.plane(m.sign('NULLPUNKT','Prismatischer Zugang',m.palette.accent,true),f,u,v-h*.358,.87,w*.78,h*.14)
}

function energyCrown(b: Builder,m: Materials,f: Frame,width: number,height: number,theme: number) {
  const radius=Math.min(8.7,height*.205,width*.22)
  const v=height*.5-radius-.86
  for(const s of [-1,1]) {
    b.tube(m.rubber,at(f,s*radius*1.04,v,1.42),at(f,s*width*.43,v,1.42),.72)
    b.tube(m.trim,at(f,s*radius*1.08,v,1.42),at(f,s*width*.42,v,1.42),.48)
    for(let i=0;i<5;i++){
      const x=s*(radius*1.13+(width*.41-radius*1.13)*i/4)
      b.box(m.dark,f,x,v,1.42,.24,1.4,1.42,.87)
      b.box(m.amber,f,x,v,2.18,.107,.63,.084,1)
    }
  }
  b.roll(m.rubber,f,0,v,1.07,radius*1.04,1.94,'round',.8)
  b.roll(m.dark,f,0,v,2.08,radius*.98,.37,'round',.89)
  b.ring(m.brass,f,0,v,2.37,radius*.925)
  b.ring(m.amber,f,0,v,2.79,radius*.808)
  b.ring(m.faint,f,0,v,2.87,radius*.652)
  b.ring(m.amber,f,0,v,2.92,radius*.315)
  b.roll(m.glass,f,0,v,2.84,radius*.269,.30,'hex')
  for(let i=0;i<12;i++){
    const angle=Math.PI*i/6
    const x=Math.cos(angle)*radius*.84
    const y=v+Math.sin(angle)*radius*.84
    b.box(m.trim,f,x,y,2.89,radius*.208,.166,.35,.92,angle)
    b.box(m.white,f,x,y,3.10,radius*.129,.084,.065,1,angle)
  }
  b.plane(m.sign(theme===5?'EREIGNISHORIZONT':'PRIMÄRVERTEILER',
    theme===5?'Kopplung · Nullpunkt':'Gefahr · Hochspannung',m.palette.lamp,true),
    f,0,v-radius*.48,2.93,radius*.93,radius*.24)
}

function cells(b: Builder, m: Materials, f: Frame, u: number, low: number, w: number, unit: number, theme: number) {
  const amount=theme===4?4:3
  const gap=w/(amount+.2)
  for (let i=0;i<amount;i++) {
    const x=u+(i-(amount-1)/2)*gap
    const top=low+unit*(6.8-(i%2)*.7)
    const bottom=low+unit*.83
    const r=gap*.34
    b.tube(m.rubber,at(f,x,bottom-.30,1.50),at(f,x,top+.38,1.50),r*1.32)
    b.tube(m.trim,at(f,x,bottom,1.50),at(f,x,top,1.50),r*1.1)
    b.tube(theme===2?m.amber:m.glass,at(f,x,bottom+.32,1.53),at(f,x,top-.33,1.53),r)
    for (let j=0;j<4;j++) {
      const y=bottom+(top-bottom)*j/3
      b.tube(m.rubber,at(f,x,y-.11,1.53),at(f,x,y+.11,1.53),r*1.19)
      b.box(m.trim,f,x,y,1.56+r,1.25*r,.08,.16,.82)
    }
    b.box(m.faint,f,x,bottom+(top-bottom)*.5,1.54+r,.083,(top-bottom)*.82,.14)
  }
  b.box(m.warning,f,u,low+.34,2.25,w,.21,.08,.81,0,2,1)
}

function freight(b: Builder,m: Materials,f: Frame,x: number,v: number,w: number,theme: number) {
  const n=theme===1?4:3
  for (let i=0;i<n;i++) {
    const u=x+(i-(n-1)/2)*w/n
    const width=w/n*.93
    const depth=1.6+i%2*.44
    const h=1.1+i%2*.49
    const y=v+h/2
    b.box(m.rubber,f,u,y,depth*.5,width,h,depth,.89)
    b.box(m.steel,f,u,y,depth*.64,width*.86,h*.89,depth*.74,.97)
    b.plate(m.paint,f,u,y,depth*1.014,width*.78,h*.74,1)
    for (const side of [-1,1]) {
      b.box(m.trim,f,u+side*width*.402,y,depth*1.029,.13,h*.81,.18,.83)
    }
    b.box(m.warning,f,u,y-h*.33,depth*1.022,width*.67,.12,.08,.85)
    b.box(m.rubber,f,u,y+h*.19,depth*1.066,width*.32,.15,.104,.75)
    b.box(m.faint,f,u,y+h*.2,depth*1.127,width*.18,.049,.044)
  }
}

function lattice(b: Builder, m: Materials, f: Frame, u: number,v: number,w: number,h: number, theme: number) {
  b.box(m.rubber,f,u,v,.22,w,h,.43,.7)
  const rows=theme===5?6:5
  for (let j=0;j<rows;j++) {
    const y=v+(j-(rows-1)/2)*h/rows
    b.box(m.dark,f,u,y,.54,w*.84,h*.135,.72,1)
    b.box(m.trim,f,u,y+h*.052,.954,w*.79,.058,.12,.75)
    b.box(m.paint,f,u,y,1.01,w*.69,h*.085,.15,.76)
    b.box(m.rubber,f,u,y,1.10,w*.48,h*.056,.10,.9)
    for(let i=0;i<8;i++) {
      const x=u+(i-3.5)*w*.052
      const light=(i+j)%3===1?m.amber:m.faint
      b.box(light,f,x,y,1.16,.045,h*.024,.037)
    }
  }
  for(const s of [-1,1]) b.box(m.brass,f,u+s*w*.452,v,.99,.063,h*.94,.092,.82)
}

export function landmarks(b: Builder, primitives: Primitives, m: Materials, room: Room, theme: number,
    index: number, group: Group, motions: Motion[]) {
  const dir=room.rotation%2===0 ? 2 : 0
  const sign=room.rotation<2 ? -1 : 1
  const f=face(new Vector3(...room.at).addScaledVector(axis(dir,sign),room.size[dir]*.5),dir,sign)
  const width=room.size[dir===2?0:2]
  const height=room.size[1]
  const low=-height*.5
  const high=height*.5
  const n=(index+1).toString().padStart(2,'0')
  const twinWidth=Math.min(8.5,(width-8.8)*.45)
  const p=Math.min(width*.5-twinWidth*.5-.40,4.62+twinWidth*.5)
  if (height>=30 && ['smelter','foundry','singularity'].includes(room.decor)) {
    energyCrown(b,m,f,width,height,theme)
  }
  if (twinWidth>=1.8) {
    for (const side of [-1,1]) {
      const u=p*side
      const unit=Math.min(1.46,height*.053)
      const active=room.decor!=='blackout'
      conduit(b,m,f,u-side*twinWidth*.39,side*twinWidth*.65,low+.46,height*.71,1.20,.142)
      if (room.decor==='dock' && theme===2) {
        furnace(b,m,f,u,low+height*.45,twinWidth*.87,height*.74)
      } else if (theme===5 && (room.decor==='dock' || room.decor==='lattice' && side>0)) {
        prism(b,m,f,u,low+height*.46,twinWidth*.91,height*.74)
      } else if (massive.has(room.decor) || room.decor==='dock' && theme===1) {
        const radius=Math.min(twinWidth*.41,height*.24,4.12)
        const label=room.decor==='singularity'?'Kernkopplung':theme===1?'Förderantrieb '+(side<0?'A':'B'):n+' · Rotor'
        turbine(b,primitives,m,group,motions,f,u,Math.min(1.5,low+height*.56),radius,label,theme)
        freight(b,m,f,u,low+.08,twinWidth*.8,theme)
      } else if (panels.has(room.decor) || room.decor==='dock' && theme===4) {
        lattice(b,m,f,u,low+height*.40,twinWidth,height*.62,theme)
        b.plane(m.sign(n+' · '+room.name,active?'Servicebus online':'Stromkreis ausgefallen',room.light,true),
          f,u,low+height*.76,1.05,twinWidth*.91,twinWidth*.21)
      } else if (['cryo','coolant','shaft','conveyor','workshop'].includes(room.decor) || room.decor==='dock' && theme===3) {
        cells(b,m,f,u,low+.45,twinWidth,unit,theme)
        b.plane(m.sign(room.name,theme===3?'Kühlmittel · unter Druck':'Mechanik · Magnetsystem',room.light,true),
          f,u,low+height*.66,1.79,twinWidth*.9,twinWidth*.21)
      } else if (room.decor==='storage' || room.secret) {
        freight(b,m,f,u,low+.13,twinWidth,theme)
        lattice(b,m,f,u,low+height*.43,twinWidth*.82,height*.34,theme)
        b.plane(m.sign(room.name,'Bestandsführung · Lager',room.light),f,u,low+height*.68,1.41,twinWidth*.95,twinWidth*.22)
      } else {
        const title=room.decor==='dock' ? side<0?'ASTRAL // 01':m.palette.name : n+' · '+room.name
        tower(b,m,f,u,low+height*.45,twinWidth*.88,height*.73,title,active,room.decor==='dock')
        freight(b,m,f,u,low+.04,twinWidth*.8,theme)
      }
      fixture(b,m,f,u,high-.72,.52,Math.min(3.1,twinWidth*.74),false,active)
    }
  }
}
