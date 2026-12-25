import type { Line } from '../core/types'

export interface Page {
  tag: string
  title: string
  lines: Line[]
  /** Beschriftung der Schaltfläche, die weiterführt. */
  next: string
}

export const title = 'Niemand bleibt unter Tage'

/** Zuordnung der Missionen zu den drei Akten. */
export const acts = [
  { name: 'Akt I · Stille', levels: ['outpost', 'mine', 'smelter'] },
  { name: 'Akt II · Stimmen', levels: ['cryo', 'shaft', 'hive'] },
  { name: 'Akt III · Appell', levels: ['salt', 'singularity', 'warden'] },
]
export const actOf = (level: string) => acts.find(({ levels }) => levels.includes(level))?.name

/** Erzähltext ohne Sprecher. */
export const narrator = ''

const lines = (...entries: [who: string, text: string][]): Line[] =>
  entries.map(([who, text]) => ({ who, text }))

export const prologue: Page = {
  tag: 'Prolog',
  title,
  lines: lines(
    [
      narrator,
      'Vesper ist ein Bergbaumond. Jeden Morgen fahren die Leute ein und hängen eine Messingmarke ans Brett. Jeden Abend nehmen sie sie wieder ab.',
    ],
    [narrator, 'Hängt abends noch eine Marke, ist noch jemand unten. Dann geht keiner nach Hause.'],
    [narrator, 'Vor neunzehn Tagen, um 11:42 Uhr, ging auf Vesper das Licht aus. Seitdem hängen 212.'],
    [narrator, 'Sechs Piloten sind hinuntergeflogen. Du bist der siebte Falke.'],
  ),
  next: 'Lagebesprechung',
}

export const epilogue: Page[] = [
  {
    tag: 'Epilog · Medizinschiff Barke',
    title: 'Der Appell',
    lines: lines(
      [
        'jost',
        'So. Das Brett steht. Wer seinen Namen hört, sagt Hier und nimmt seine Marke ab. Das machen wir immer so.',
      ],
      ['jost', 'Taal, Mira.'],
      ['mira', 'Hier. Und der Kaffee ist furchtbar.'],
      ['jost', 'Okoro, Ines.'],
      ['ines', 'Hier! Also, ja. Hier.'],
      ['jost', 'Reuter, Amal. Halm, Viktor. Morgen, Thea.'],
      ['amal', 'Hier.'],
      ['viktor', 'Hier. Wenn ich darf.'],
      ['thea', 'Hier. Steht schon im Protokoll.'],
    ),
    next: 'Weiter',
  },
  {
    tag: 'Epilog · Medizinschiff Barke',
    title: 'Hundertsiebzig',
    lines: lines(
      [
        'jost',
        'Die hundertfünfundsechzig von der Grube haben wir heute früh gemacht. Hat zwei Stunden gedauert. Keiner wollte, dass es schneller geht.',
      ],
      ['jost', 'Falke 01 bis 05.'],
      ['amal', 'Alle fünf hier. Einer schläft noch. Freiwillig.'],
      ['jost', 'Falke 06.'],
      ['noor', 'Hier.'],
      ['voss', 'Voss, Edda. Ich stehe nicht auf dem Brett. Ich war nie unten.'],
      ['jost', 'Nein. Aber du liest jetzt vor. Die nächsten einundvierzig.'],
    ),
    next: 'Weiter',
  },
  {
    tag: 'Epilog · Falke 07, Bordspeicher',
    title: 'Schicht Neun',
    lines: lines(
      ['voss', 'Brandt, Adam.'],
      ['schicht', 'Hier.'],
      ['voss', 'Anders, Pavel.'],
      ['schicht', 'Hier. Wie spät ist es?'],
      ['amal', 'Gleich Morgen, Pavel.'],
      [narrator, 'Sie liest jeden Namen. Vor dem siebzehnten braucht sie einen Moment.'],
      ['voss', 'Voss, Tomas.'],
      ['tomas', 'Hier, Edda. Danke fürs Aufmachen.'],
    ),
    next: 'Weiter',
  },
  {
    tag: 'Epilog · Falke 07, Bordspeicher',
    title: 'Nummer zweiundvierzig',
    lines: lines(
      ['ines', 'Moment. In deinem Speicher steht noch ein Eintrag. Nummer zweiundvierzig. Er heißt Niemand.'],
      ['mira', 'LOT hat doch gesagt, mehr passt nicht hinein.'],
      ['tomas', 'Wir sind ein bisschen zusammengerückt.'],
      ['jost', 'Na gut. Dann der Reihe nach. … Niemand?'],
      ['lot', 'Hier.'],
      [
        narrator,
        'Falke 07 dreht eine Runde über der Tagseite. Zweiundvierzig sehen zu, wie die Sonne aufgeht.',
      ],
    ),
    next: 'Weiter',
  },
  {
    tag: 'Epilog · Das Brett',
    title: 'Die letzte Marke',
    lines: lines(
      ['jost', 'Eine hängt noch.'],
      ['mira', 'Dein Sender ist wieder drin. Ich habe ihn selbst angelötet. Du kannst jetzt etwas sagen.'],
      ['jost', 'Falke 07?'],
    ),
    next: '„Hier.“',
  },
  {
    tag: title,
    title: 'Alles im Lot',
    lines: lines([narrator, 'Das Brett ist leer.']),
    next: 'Abspann',
  },
]

/** Teilt lange Seiten auf, damit sie auf die Tafel im VR-Cockpit passen. */
export function sheets(page: Page, rows = 10): Page[] {
  const out: Page[] = []
  let used = Infinity
  for (const line of page.lines) {
    const need = Math.ceil(line.text.length / 58) + (line.who ? 1.2 : 0.3)
    if (used + need > rows) {
      out.push({ ...page, lines: [], next: 'Weiter' })
      used = 0
    }
    used += need
    out.at(-1)!.lines.push(line)
  }
  if (!out.length) return [page]
  out.at(-1)!.next = page.next
  return out
}

/** Schicht Neun in der Reihenfolge, in der die Marken hängen. */
export const shiftNine = [
  'Adam Brandt',
  'Pavel Anders',
  'Leyla Aksoy',
  'Henrik Sund',
  'Rosa Lindqvist',
  'Dimitri Kowal',
  'Fatou Diarra',
  'Emil Castor',
  'Hanna Weidlich',
  'Kenji Moriyama',
  'Bogdan Ilić',
  'Selma Haug',
  'Arturo Benavides',
  'Nele Jansen',
  'Tariq Rahmani',
  'Oskar Pohl',
  'Tomas Voss',
  'Milena Dvořák',
  'Cem Yıldız',
  'Ruth Abelson',
  'Jonas Kettler',
  'Ama Owusu',
  'Viggo Thorsen',
  'Lucía Ferrer',
  'Stefan Grote',
  'Irina Belova',
  'Matteo Rinaldi',
  'Greta Sommer',
  'Farid Nasser',
  'Klara Zeman',
  'Björn Aspelund',
  'Thandi Nkosi',
  'Paul Wegener',
  'Aylin Demir',
  'Marek Sobota',
  'Ida Kronberg',
  'Rafael Quintana',
  'Svea Lund',
  'Yusuf Kaplan',
  'Magda Wolny',
  'Lukas Ebner',
]
