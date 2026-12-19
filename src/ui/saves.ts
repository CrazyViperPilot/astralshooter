import { encode, get, put, read, restore } from '../core/storage'
import type { State, Level } from '../core/types'
import { button, esc, panel, toast } from './menu'
export const slots = ['auto', '1', '2', '3', '4', '5']
export const slotName = (id: string) => (id === 'auto' ? 'Automatisch' : 'Platz ' + id)
export function latest() {
  return slots
    .map((id) => {
      try {
        return { id, date: read(get(id)!).date }
      } catch {
        return { id, date: 0 }
      }
    })
    .filter((s) => s.date)
    .sort((a, b) => b.date - a.date)[0]?.id
}
export function store(id: string, s: State, unlocked: number) {
  const saved = put(id, encode(s, unlocked))
  if (!saved) toast('Speicher nicht verfügbar. Prüfe den freien Platz im Browser.')
  return saved
}
export function showSaves(save: boolean, levels: Level[]) {
  panel(
    'Flugspeicher',
    save ? 'Spiel speichern' : 'Spiel laden',
    slots
      .slice(save ? 1 : 0)
      .map((id) => {
        let info = 'Leer',
          valid = false
        const raw = get(id)
        if (raw)
          try {
            const rec = read(raw)
            const level = levels.find((l) => l.id === rec.level)!
            restore(raw, level)
            info = esc(level.name) + '<br><small>' + new Date(rec.date).toLocaleString('de-DE') + '</small>'
            valid = true
          } catch {
            info = 'Beschädigt'
          }
        return `<div class="slot">${button((save ? 'write-' : 'read-') + id, slotName(id) + ' · ' + info, '', false, !save && !valid)}${valid ? `<button data-id="export-${id}">Export</button>` : ''}</div>`
      })
      .join('') + (save ? '' : button('import', 'Spielstand importieren', 'load')),
  )
}
export function download(id: string) {
  const url = URL.createObjectURL(new Blob([get(id)!], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url
  a.download = 'Astralshooter-' + id + '.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}
export function importSave(load: (raw: string) => void) {
  const input = document.createElement('input')
  input.type = 'file'
  input.accept = '.json'
  input.onchange = async () => {
    try {
      const file = input.files?.[0]
      if (!file || file.size > 4000000) throw Error()
      load(await file.text())
    } catch {
      toast('Import fehlgeschlagen. Prüfe Version und Dateiformat.')
    }
  }
  input.click()
}
