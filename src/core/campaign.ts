import type { State, Level } from './types'
import { createState } from './game'
export function advance(s: State, levels: Level[]) {
  const level = levels.find((l) => l.id === s.level.next)
  if (!level || s.status !== 'won') throw Error('Keine Folgemission verfügbar')
  const next = createState(level, s.difficulty)
  const p = next.player
  p.upgrade = s.player.upgrade
  p.primary = s.player.primary
  p.secondary = s.player.secondary
  p.ammo = Math.max(p.ammo, s.player.ammo)
  p.rockets = p.rockets.map((n, i) => Math.max(n, s.player.rockets[i]))
  next.score = s.score
  return next
}
export const clock = (t: number) => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0')
export function stats(s: State) {
  const pods = s.items.filter((i) => i.type === 'rescue')
  const secrets = s.level.rooms.filter((r) => r.secret)
  return [
    ['Zeit', clock(s.time)],
    ['Abschüsse', s.kills],
    ['Rettungskapseln', pods.filter((i) => i.used).length + ' / ' + pods.length],
    ['Geheimräume', secrets.filter((r) => s.visited.includes(r.id)).length + ' / ' + secrets.length],
    ['Erkundet', s.visited.length + ' / ' + s.level.rooms.length],
    ['Punktestand', s.score],
  ]
    .map(([k, v]) => `<div class="setting">${k}<b style="margin-left:auto">${v}</b></div>`)
    .join('')
}
