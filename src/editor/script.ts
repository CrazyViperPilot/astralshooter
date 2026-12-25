import type { Line, Radio } from '../core/types'

// Funk als einfacher Text: eine Kopfzeile in eckigen Klammern je Anlass, darunter „Sprecher: Satz“.
const cueNames: Record<Radio['on'], string> = {
  start: 'Start',
  room: 'Raum',
  goal: 'Ziel',
  log: 'Logbuch',
  complete: 'Fertig',
  boss: 'Boss',
}
const calmPattern = /\s*\|\s*Stille\s+([\d.,]+)\s*$/i

export const writeLines = (lines: Line[] = []) => lines.map(({ who, text }) => `${who}: ${text}`).join('\n')

const readLine = (row: string): Line => {
  const colon = row.indexOf(':')
  // Ohne Doppelpunkt fehlt der Sprecher. Das meldet die Prüfung.
  return colon < 0
    ? { who: '', text: row.trim() }
    : { who: row.slice(0, colon).trim(), text: row.slice(colon + 1).trim() }
}
const rows = (text: string) => text.split(/\r?\n/).filter((row) => row.trim())
export const readLines = (text: string): Line[] => rows(text).map(readLine)

export const writeRadio = (radio: Radio[] = []) =>
  radio
    .map(
      ({ on, at, calm, lines }) =>
        `[${cueNames[on]}${at ? ' ' + at : ''}${calm ? ' | Stille ' + calm : ''}]\n${writeLines(lines)}`,
    )
    .join('\n\n')

export function readRadio(text: string): Radio[] {
  const radio: Radio[] = []
  for (const row of rows(text)) {
    const head = /^\s*\[(.*)\]\s*$/.exec(row)?.[1]
    if (head === undefined) {
      if (!radio.length) radio.push({ on: 'start', lines: [] })
      radio.at(-1)!.lines.push(readLine(row))
      continue
    }
    const calm = calmPattern.exec(head)
    const [name, ...rest] = head.replace(calmPattern, '').trim().split(/\s+/)
    const on = (Object.keys(cueNames) as Radio['on'][]).find(
      (cue) => cueNames[cue].toLowerCase() === name.toLowerCase(),
    )
    radio.push({
      // Unbekannte Anlässe bleiben stehen, damit die Prüfung sie benennt.
      on: on ?? (name as Radio['on']),
      ...(rest.length && { at: rest.join(' ') }),
      ...(calm && { calm: Number(calm[1].replace(',', '.')) }),
      lines: [],
    })
  }
  return radio
}
