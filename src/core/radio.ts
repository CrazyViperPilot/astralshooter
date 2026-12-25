import type { Radio, State } from './types'

function due(s: State, { on, at }: Radio, pending: string[]): boolean {
  switch (on) {
    case 'start':
      return true
    case 'room':
      return s.visited.includes(at ?? '')
    case 'goal':
      return !pending.includes(at ?? '')
    case 'log':
      return s.items.some((item) => item.type === 'log' && item.used && item.who === at)
    case 'complete':
      return pending.length === 0
    case 'boss':
      return s.enemies.some((enemy) => enemy.objective && enemy.hp > 0 && enemy.phase >= Number(at))
  }
}

/** Nummern aller Funksprüche, deren Anlass eingetreten ist und die noch niemand gehört hat. */
export function waiting(s: State, pending: string[]): number[] {
  return (s.level.radio ?? []).flatMap((entry, i) =>
    !s.heard.includes(i) && due(s, entry, pending) ? [i] : [],
  )
}

export function broadcast(s: State, pending: string[]): void {
  for (const i of waiting(s, pending)) {
    s.heard.push(i)
    s.events.push({ type: 'radio', id: i })
    const calm = s.level.radio![i].calm
    if (calm) for (const enemy of s.enemies) if (enemy.hp > 0) enemy.stun = Math.max(enemy.stun, calm)
  }
}
