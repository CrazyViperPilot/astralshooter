import type { Level, State } from '../core/types'
import { get, put } from '../core/storage'

/** Was je Mission schon gehört und gefunden wurde, über alle Spielstände hinweg. */
interface Entry {
  radio: number[]
  logs: number[]
  done?: boolean
}
type Chronicle = Record<string, Entry>

export function chronicle(): Chronicle {
  try {
    const saved: unknown = JSON.parse(get('chronicle') || '{}')
    if (!saved || typeof saved !== 'object') return {}
    return Object.fromEntries(
      Object.entries(saved as Chronicle)
        .filter(([, entry]) => Array.isArray(entry?.radio) && Array.isArray(entry?.logs))
        .map(([id, { radio, logs, done }]) => [
          id,
          { radio: radio.filter(Number.isInteger), logs: logs.filter(Number.isInteger), done: done === true },
        ]),
    )
  } catch {
    return {}
  }
}

const merge = (a: number[], b: number[]) => [...new Set([...a, ...b])]

/** Übernimmt den Stand eines Flugs. Einmal Gehörtes bleibt erhalten. */
export function record(s: State): void {
  const all = chronicle()
  const before = all[s.level.id] ?? { radio: [], logs: [] }
  const found = s.items.flatMap((item, i) => (item.type === 'log' && item.used ? [i] : []))
  all[s.level.id] = {
    radio: merge(before.radio, s.heard),
    logs: merge(before.logs, found),
    done: before.done || s.status === 'won',
  }
  put('chronicle', JSON.stringify(all))
}

/** Gehörte Funksprüche in der Reihenfolge der Mission. */
export const heardLines = (level: Level, radio: number[]) =>
  (level.radio ?? []).flatMap(({ lines }, i) => (radio.includes(i) ? lines : []))
export const foundLogs = (level: Level, logs: number[]) =>
  level.items.flatMap(({ type, text, who }, i) =>
    type === 'log' && text && logs.includes(i) ? [{ who: who ?? 'log', text }] : [],
  )
