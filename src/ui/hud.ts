import { Vector3, PerspectiveCamera } from 'three'
import { objectives, target } from '../core/game'
import type { State, Settings } from '../core/types'
import type { World } from '../core/world'
import { keyName } from '../core/input'
import { speaker } from '../story/cast'
import type { Comms } from './comms'
import { esc } from './menu'
const prim = ['Puls-Laser', 'Plasmawerfer', 'Gatling', 'Ionenkanone', 'Fusionskanone']
const sec = ['Raketen', 'Lenkraketen', 'Schwarm', 'Sprengraketen', 'Minen']
export const hud = document.getElementById('hud')!
const point = new Vector3()
let previousHtml = ''
let owner: State | undefined
let hurt = 0,
  hit = 0,
  last = -1,
  waypoint = new Vector3(),
  dest = '',
  distance = 0
function gauge(label: string, n: number) {
  return `<div class="gauge">${label}<b>${Math.ceil(n)}</b><div><i style="width:${Math.max(0, Math.min(100, Math.ceil(n)))}%"></i></div></div>`
}
const radio = document.getElementById('comms')!
/** Funkzeile unten in der Mitte, getrennt vom übrigen HUD, damit sie nicht flackert. */
export function updateComms(comms: Comms, visible: boolean) {
  const line = visible ? comms.current : undefined
  radio.hidden = !line
  if (!line) return
  const { name, role, color, pitch } = speaker(line.who)
  if (radio.dataset.line !== line.who + line.text) {
    radio.dataset.line = line.who + line.text
    radio.dataset.mood = pitch && pitch < 80 ? 'hostile' : ''
    radio.style.setProperty('--voice', color)
    radio.innerHTML = `<b>${esc(name)}<small>${esc(role)}</small></b><p><span></span><i></i></p>`
  }
  const [spoken, rest] = Array.from(radio.querySelectorAll('p > *'))
  spoken.textContent = comms.spoken
  // Der ungesprochene Rest hält den Platz frei, sonst springt der Kasten.
  rest.textContent = line.text.slice(comms.spoken.length)
}
export function updateHud(s: State, world: World, camera: PerspectiveCamera, cfg: Settings, dt: number) {
  if (owner !== s) {
    owner = s
    last = -1
    hurt = hit = 0
  }
  const p = s.player
  hurt = Math.max(0, hurt - dt)
  hit = Math.max(0, hit - dt)
  if (s.events.some((e) => e.type === 'hurt')) hurt = 0.45
  if (s.events.some((e) => e.type === 'hit')) hit = 0.18
  if (last < 0 || s.time < last || s.time - last > 0.16) {
    const goal = target(s)
    const item = s.items.find((t) => t.p === goal)
    dest =
      item?.type === 'red'
        ? 'Rote Karte finden'
        : item?.type === 'blue'
          ? 'Blaue Karte finden'
          : item?.objective ||
            s.enemies.find((e) => e.p === goal)?.objective ||
            objectives(s)[0] ||
            'Zum Ausgang'
    distance = Math.round(goal.distanceTo(p.p))
    waypoint = world.route(p.p, goal, s.doors).clone()
    last = s.time
  }
  const x = point.copy(waypoint).applyMatrix4(camera.matrixWorldInverse)
  const behind = x.z >= 0
  point.z = -Math.max(0.01, Math.abs(point.z))
  point.applyMatrix4(camera.projectionMatrix)
  if (behind) {
    point.x = Math.sign(point.x || 1) * 2
  }
  const factor = Math.max(1, Math.abs(point.x) / 0.84, Math.abs(point.y) / 0.64)
  const left = (50 + (50 * point.x) / factor).toFixed(2),
    top = (50 - (50 * point.y) / factor).toFixed(2)
  const threat = s.enemies.filter((e) => e.hp > 0 && e.memory > 0 && e.p.distanceToSquared(p.p) < 1500)
  const boss = threat.find((e) => e.max >= 300)
  const key = (k: string) => esc(keyName(cfg.keys[k]))
  const buffs = [
    p.cloak > 0 ? 'Tarnung' : null,
    p.invincible > 0 ? 'Schutzfeld' : null,
    p.damage > 0 ? 'Überladung' : null,
    p.keys.includes('red') ? 'Rote Karte' : null,
    p.keys.includes('blue') ? 'Blaue Karte' : null,
  ]
    .filter(Boolean)
    .join(' · ')
  const html = `<div class="mission"><small>${esc(world.room(p.p)?.name ?? 'Verbindungstunnel')}</small>${esc(dest)}<small>${buffs}</small></div>
 <div class="score"><small>${esc(s.level.name)}</small>${String(s.score).padStart(6, '0')} <small>${key('map')} · Karte</small></div>
 <div class="alerts">${s.escape > 0 ? 'EVAKUIERUNG  ' + Math.ceil(s.escape) + ' s' : p.hull < 25 ? 'HÜLLE KRITISCH' : threat.length ? '⚠  FEINDKONTAKT  × ' + threat.length : ''}${boss ? gauge('Boss · Phase ' + (boss.phase + 1), (100 * boss.hp) / boss.max) : ''}</div>
 <div class="way" style="left:${left}%;top:${top}%">${factor > 1 ? `<span style="display:block;transform:rotate(${Math.atan2(-point.y, point.x)}rad)">➤</span>` : '◇'}<small>${distance} m</small></div>
 <div class="sight ${hit ? 'hit' : ''} ${p.lock !== -1 ? 'locked' : ''}"><svg viewBox="0 0 80 80" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M7 40h14M59 40h14M40 59v9M24 25a22 22 0 0 0 0 30M56 25a22 22 0 0 1 0 30"/><circle cx="40" cy="40" r="2" fill="currentColor"/>${hit ? '<path d="M28 28l7 7m10 10 7 7M28 52l7-7m10-10 7-7"/>' : ''}</svg>${p.lock !== -1 ? '<small>ERFASST</small>' : ''}</div>
 <div class="prompt">${esc(s.hint).replaceAll('[F]', '[' + key('use') + ']') || (p.charge > 0 ? 'Fusion ' + Math.ceil(100 * p.charge) + ' %' : s.level.theme === 0 && s.time < 12 ? `${key('forward')} ${key('back')} Schub   ·   ${key('left')} ${key('right')} Seitwärts   ·   ${key('up')} / ${key('down')} Höhe   ·   ${key('use')} Interaktion` : '')}</div>
 <div class="gauges">${gauge('Schild', p.shield)}${gauge('Hülle', p.hull)}${gauge('Schub', p.boost)}</div>
 <div class="weapons">${gauge('Energie', p.energy)}<div>${prim[p.primary]} ${p.upgrade ? '+' + p.upgrade : ''} <b>${p.primary === 2 ? p.ammo : key('fire')}</b></div><div>${sec[p.secondary]} [${key('missile')}] <b>${p.rockets[p.secondary]}</b></div></div>`
  if (previousHtml !== html) {
    const next = document.createElement('template')
    next.innerHTML = html
    const parts = Array.from(next.content.children)
    if (hud.children.length !== parts.length) hud.replaceChildren(...parts)
    else
      parts.forEach((element, i) => {
        const old = hud.children[i]
        if (!old.isEqualNode(element)) old.replaceWith(element)
      })
    previousHtml = html
  }
  hud.style.boxShadow = hurt ? `inset 0 0 12vw rgba(255,60,35,${hurt * 1.6})` : ''
}
