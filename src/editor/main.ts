import '@fontsource/rajdhani/500.css'
import '@fontsource/rajdhani/700.css'
import '@fontsource/ibm-plex-mono/400.css'
import './style.css'
import { itemTypes, kinds } from '../core/types'
import type { Item, Level, Link, Room, Spawn, XYZ } from '../core/types'
import { readLines, readRadio, writeLines, writeRadio } from './script'
import { doors, linkAxis, loadLevel, registry, roomAssets, validate, validateShape } from '../levels'
import { Preview } from './preview'
import type { Selection } from './preview'

const themes = [
  'Außenposten',
  'Förderanlage',
  'Schmelzkern',
  'Kryostation',
  'Drohnennest',
  'Singularität',
  'Salzstock',
  'Hohe Warte',
]
const collections = { room: 'rooms', link: 'links', item: 'items', enemy: 'enemies' } as const
const detailNames = {
  room: 'Raum',
  link: 'Korridor',
  item: 'Objekt',
  enemy: 'Gegner',
  start: 'Startposition',
}
const tabs = { room: 'Räume', link: 'Korridore', item: 'Objekte', enemy: 'Gegner', start: 'Start' }
const doorLabels = {
  auto: 'Automatik',
  red: 'Roter Schlüssel',
  blue: 'Blauer Schlüssel',
  secret: 'Geheimtür',
  mission: 'Missionsschott',
}
const itemLabels: Record<Item['type'], string> = {
  shield: 'Schild',
  energy: 'Energie',
  repair: 'Reparatur',
  rockets: 'Raketen',
  ammo: 'Munition',
  upgrade: 'Waffenupgrade',
  invincible: 'Unverwundbarkeit',
  cloak: 'Tarnung',
  damage: 'Schadensverstärker',
  red: 'Roter Schlüssel',
  blue: 'Blauer Schlüssel',
  charger: 'Ladestation',
  workshop: 'Werkstatt',
  terminal: 'Terminal',
  machine: 'Maschine',
  log: 'Logbuch',
  barrel: 'Fass',
  rescue: 'Rettungskapsel',
  factory: 'Fabrik',
  checkpoint: 'Kontrollpunkt',
  exit: 'Ausgang',
  heat: 'Wärmequelle',
}
const enemyLabels: Record<Spawn['kind'], string> = {
  scout: 'Scout-Drohne',
  gunner: 'Angriffsdrohne',
  heavy: 'Schwerer Wächter',
  hunter: 'Raketenjäger',
  repair: 'Reparaturdrohne',
  ghost: 'Tarnjäger',
  miner: 'Minenleger',
  sniper: 'Scharfschütze',
  forge: 'Hüter der Schmelze',
  queen: 'Drohnenkönigin',
  core: 'Singularitätskern',
  warden: 'Der Riegel',
}
const assetLabels: Record<(typeof roomAssets)[number], string> = {
  dock: 'Andockstation',
  transit: 'Transit',
  storage: 'Lager',
  reactor: 'Reaktor',
  antenna: 'Antenne',
  workshop: 'Werkstatt',
  shaft: 'Schacht',
  excavator: 'Fördermaschine',
  conveyor: 'Förderband',
  smelter: 'Schmelzofen',
  turbine: 'Turbine',
  coolant: 'Kühlung',
  cryo: 'Kryotechnik',
  lab: 'Labor',
  blackout: 'Stromausfall',
  assembly: 'Montage',
  foundry: 'Gießerei',
  server: 'Serverraum',
  lattice: 'Gitterstruktur',
  singularity: 'Singularität',
  egress: 'Ausgang',
  seal: 'Schleuse',
  secret: 'Geheimraum',
  capsules: 'Schlafkapseln',
  tags: 'Markentafel',
  wreck: 'Schiffswrack',
}
const root = document.querySelector<HTMLElement>('#editor')!
root.innerHTML = `
  <header class="masthead">
    <a class="brand" href="./index.html" aria-label="Zurück zum Spiel">
      <svg width="26" height="26" viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="M16 3 29 26l-13-6L3 26 16 3Z" stroke="currentColor" stroke-width="2"/><path d="m16 10 5 10-5-3-5 3 5-10Z" fill="currentColor"/></svg>
      <span>ASTRALSHOOTER</span>
    </a>
    <h1>Level-Editor</h1>
    <div class="top-actions">
      <button id="validate">Validieren</button>
      <button id="play" class="primary">Testspielen <svg viewBox="0 0 16 16" width="12" height="12" fill="none" aria-hidden="true"><path d="M4 12 12 4m-5 0h5v5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
    </div>
  </header>
  <div class="toolbar" aria-label="Datei und Verlauf">
    <button id="new">Neues Level</button>
    <select id="campaign" aria-label="Kampagnenlevel"><option value="">Kampagnenlevel</option></select>
    <button id="load">Laden</button>
    <label class="button" for="import-file" tabindex="0" role="button">JSON importieren</label>
    <input type="file" id="import-file" accept=".json,application/json" hidden>
    <button id="export">JSON exportieren</button>
    <div class="history">
      <button id="undo" aria-label="Rückgängig" title="Rückgängig (Strg+Z)">↶</button>
      <button id="redo" aria-label="Wiederholen" title="Wiederholen (Strg+Umschalt+Z)">↷</button>
    </div>
  </div>
  <main>
    <aside class="navigation" aria-label="Levelstruktur">
      <div class="panel-heading"><h2>Levelstruktur</h2><button id="metadata" type="button">Daten</button></div>
      <div id="tabs" class="tabs"></div>
      <button id="add" class="secondary"></button>
      <div id="entries" class="entries"></div>
    </aside>
    <section class="canvas" aria-label="3D-Vorschau">
      <div class="viewbar">
        <strong>3D-Vorschau</strong>
        <div class="view-actions">
          <label><input id="grid" type="checkbox" checked>Raster</label>
          <label><input id="snap" type="checkbox" checked>Snapping</label>
          <label>Schritt <select id="step" aria-label="Rasterschritt"><option>1</option><option>2</option><option selected>4</option><option>8</option></select></label>
          <button id="center" title="Auswahl zentrieren">Fokus</button>
          <button id="overview" title="Gesamtes Level anzeigen">Gesamt</button>
        </div>
      </div>
      <div id="preview"></div>
      <p class="view-note">Ziehen zum Drehen · Rechts ziehen zum Verschieben · Scrollen zum Zoomen</p>
    </section>
    <aside id="inspector" class="inspector" aria-label="Eigenschaften"></aside>
  </main>
  <footer id="status" role="status" aria-live="polite"></footer>
`

function element<T extends HTMLElement>(id: string): T {
  return document.getElementById(id) as T
}

function initialLevel(): Level {
  return {
    version: 1,
    id: 'neuer-sektor',
    name: 'Neuer Sektor',
    description: 'Eine Station im Randgebiet.',
    theme: 0,
    start: [0, 0, 4],
    rooms: [
      {
        id: 'dock',
        name: 'Andockstation',
        at: [0, 0, 0],
        size: [28, 20, 24],
        rotation: 0,
        material: 0,
        light: '#73dfff',
        decor: 'dock',
        sound: 'dock',
      },
    ],
    links: [],
    items: [{ type: 'exit', at: [0, 0, -6] }],
    enemies: [],
    next: null,
  }
}

let level = initialLevel()
let selection: Selection = { type: 'room', index: 0 }
let tab: Selection['type'] = 'room'
let metadata = false
let past: Level[] = []
let future: Level[] = []
let campaign: string[] = []
let preview: Preview | undefined
const escapeHtml = (value: string | number) =>
  String(value).replace(
    /[&<>"']/g,
    (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!,
  )
const vector = () =>
  element<HTMLInputElement>('snap').checked ? Number(element<HTMLSelectElement>('step').value) : 0
const snap = (value: number) => (vector() ? Math.round(value / vector()) * vector() : value)

function notice(message: string, issues: string[] = []): void {
  const box = element('status')
  box.className = issues.length ? 'warning' : 'success'
  box.innerHTML =
    `<strong>${escapeHtml(message)}</strong>` +
    (issues.length ? `<ul>${issues.map((issue) => `<li>${escapeHtml(issue)}</li>`).join('')}</ul>` : '')
}

try {
  preview = new Preview(element('preview'), (value) => {
    selection = value
    tab = value.type
    metadata = false
    render()
  })
} catch {
  element('preview').innerHTML =
    '<p class="graphics-error">Die 3D-Vorschau benötigt WebGL. Die Bearbeitung ist weiterhin verfügbar.</p>'
}

function selectedName(): string {
  if (selection.type === 'start') return 'Spielerstart'
  const { type, index } = selection
  switch (type) {
    case 'room':
      return level.rooms[index]?.name ?? 'Raum'
    case 'link':
      return level.links[index] ? `${level.links[index].a} ↔ ${level.links[index].b}` : 'Korridor'
    case 'item':
      return level.items[index] ? itemLabels[level.items[index].type] : 'Objekt'
    case 'enemy':
      return level.enemies[index] ? enemyLabels[level.enemies[index].kind] : 'Gegner'
  }
}

function ensureSelection(): void {
  if (tab === 'start') {
    selection = { type: 'start' }
    return
  }
  const count = level[collections[tab]].length
  const proposed = selection.type === tab && 'index' in selection ? selection.index : 0
  selection = { type: tab, index: Math.max(0, Math.min(proposed, count - 1)) }
}

function store(next: Level, message: string): void {
  if (JSON.stringify(next) === JSON.stringify(level)) {
    render()
    notice(message)
    return
  }
  past.push(level)
  if (past.length > 50) past.shift()
  future = []
  level = next
  render()
  notice(message)
}

function change(edit: (draft: Level) => void, message: string): void {
  const next = structuredClone(level)
  edit(next)
  store(next, message)
}

function history(reverse: boolean): void {
  const source = reverse ? past : future
  const destination = reverse ? future : past
  const previous = source.pop()
  if (!previous) return
  destination.push(level)
  level = previous
  render()
  notice(reverse ? 'Änderung rückgängig gemacht.' : 'Änderung wiederhergestellt.')
}

function nameForId(prefix: string): string {
  let index = 1
  while (level.rooms.some((room) => room.id === `${prefix}-${index}`)) index++
  return `${prefix}-${index}`
}

function selectedPosition(): XYZ {
  if (selection.type === 'start') return level.start
  if (selection.type === 'link') {
    const link = level.links[selection.index]
    const from = level.rooms.find((room) => room.id === link?.a)
    const to = level.rooms.find((room) => room.id === link?.b)
    if (from && to) return from.at.map((value, axis) => (value + to.at[axis]) / 2) as XYZ
  }
  if (selection.type === 'room') return level.rooms[selection.index]?.at ?? level.start
  if (selection.type === 'item') return level.items[selection.index]?.at ?? level.start
  if (selection.type === 'enemy') return level.enemies[selection.index]?.at ?? level.start
  return level.start
}

function addSelection(): void {
  metadata = false
  if (tab === 'start') return
  const active = tab
  if (active === 'room') {
    const index = level.rooms.length
    const base = level.rooms[selection.type === 'room' ? selection.index : 0]
    const id = nameForId('raum')
    const at: XYZ = base
      ? [
          base.at[0],
          base.at[1],
          snap(Math.min(...level.rooms.map((room) => room.at[2] - room.size[2] / 2)) - 26),
        ]
      : [0, 0, 0]
    selection = { type: active, index }
    change(
      (draft) =>
        draft.rooms.push({
          id,
          name: `Raum ${index + 1}`,
          at,
          size: [24, 18, 24],
          rotation: 0,
          material: 0,
          light: '#73dfff',
          decor: 'transit',
          sound: 'transit',
        }),
      'Raum platziert.',
    )
    preview?.frame(at)
    return
  }
  if (active === 'link') {
    const pairs = level.rooms.flatMap((first, index) =>
      level.rooms.slice(index + 1).map((second) => [first, second]),
    )
    const available = pairs.filter(
      ([a, b]) =>
        !level.links.some(
          (link) => (link.a === a.id && link.b === b.id) || (link.a === b.id && link.b === a.id),
        ),
    )
    const pair = available.find(([a, b]) => linkAxis(a, b) !== undefined) ?? available[0]
    if (!pair) {
      notice('Korridor konnte nicht ergänzt werden.', ['Zwei noch nicht verbundene Räume sind erforderlich.'])
      return
    }
    selection = { type: active, index: level.links.length }
    change((draft) => draft.links.push({ a: pair[0].id, b: pair[1].id }), 'Korridor hinzugefügt.')
    return
  }
  const room =
    level.rooms.find((entry) =>
      entry.at.every((value, axis) => Math.abs(level.start[axis] - value) < entry.size[axis] / 2),
    ) ?? level.rooms[0]
  const at: XYZ = room ? [room.at[0], room.at[1], room.at[2]] : [...level.start]
  if (active === 'item') {
    selection = { type: active, index: level.items.length }
    change((draft) => draft.items.push({ type: 'shield', at }), 'Objekt platziert.')
  } else {
    selection = { type: active, index: level.enemies.length }
    change((draft) => draft.enemies.push({ kind: 'scout', at }), 'Gegner platziert.')
  }
}

function removeSelection(): void {
  if (selection.type === 'start') return
  const { type, index } = selection
  if (type === 'room' && level.rooms.length <= 1) {
    notice('Der letzte Raum bleibt erforderlich.', ['Ein Level benötigt mindestens einen Raum.'])
    return
  }
  change((draft) => {
    if (type === 'room') {
      const room = draft.rooms[index]
      draft.links = draft.links.filter((link) => link.a !== room.id && link.b !== room.id)
    }
    draft[collections[type]].splice(index, 1)
  }, `${detailNames[type]} gelöscht.`)
}

const option = (value: string | number, text: string | number, current: string | number) =>
  `<option value="${escapeHtml(value)}"${value === current ? ' selected' : ''}>${escapeHtml(text)}</option>`
const textInput = (name: string, title: string, value: string, required = false) =>
  `<label>${title}<input name="${name}" value="${escapeHtml(value)}"${required ? ' required' : ''}></label>`
const numeric = (name: string, title: string, value: number | string, attributes = '') =>
  `<label>${title}<input type="number" step="any" name="${name}" value="${escapeHtml(value)}" ${attributes}></label>`
const picker = (name: string, title: string, choices: string) =>
  `<label>${title}<select name="${name}">${choices}</select></label>`
const vectorInputs = (name: string, title: string, values: XYZ, minimum = '') => `
  <fieldset><legend>${title}</legend><div class="axis-inputs">
    ${values.map((value, i) => numeric(`${name}${i}`, ['X', 'Y', 'Z'][i], value, `required ${minimum}`)).join('')}
  </div></fieldset>`
const roomOption = (selected: string) =>
  level.rooms.map((room) => option(room.id, room.name, selected)).join('')

const area = (name: string, title: string, value: string, rows: number, hint = '') =>
  `<label>${title}<textarea name="${name}" rows="${rows}" placeholder="${escapeHtml(hint)}">${escapeHtml(value)}</textarea></label>`
/** Auswahl eines vorhandenen Missionsziels. */
const goalPicker = (name: string, title: string, none: string, current = '') =>
  picker(
    name,
    title,
    [
      ...new Set([
        ...level.items.flatMap(({ objective }) => objective ?? []),
        ...level.enemies.flatMap(({ objective }) => objective ?? []),
        ...(current ? [current] : []),
      ]),
    ]
      .map((goal) => option(goal, goal, current))
      .reduce((all, entry) => all + entry, option('', none, current)),
  )

function metadataInputs(): string {
  return (
    textInput('id', 'Level-ID', level.id, true) +
    textInput('name', 'Name', level.name, true) +
    `<label>Beschreibung<textarea name="description" rows="3" required>${escapeHtml(level.description)}</textarea></label>` +
    picker('theme', 'Umgebung', themes.map((theme, index) => option(index, theme, level.theme)).join('')) +
    textInput('next', 'Nächstes Level', level.next ?? '') +
    numeric('escape', 'Fluchtzeit in Sekunden', level.escape ?? '', 'min=".01"') +
    textInput('place', 'Ortsangabe', level.place ?? '') +
    area('briefing', 'Lagebesprechung', writeLines(level.briefing), 5, 'mira: Text der Zeile') +
    area(
      'radio',
      'Funk im Flug',
      writeRadio(level.radio),
      14,
      '[Raum dock | Stille 10]\nlot: Text der Zeile',
    ) +
    `<p class="empty">Anlässe: [Start], [Raum id], [Ziel Name], [Logbuch Sprecher], [Fertig], [Boss 1]. Mit „| Stille 10“ halten alle Maschinen zehn Sekunden inne.</p>` +
    area('debriefing', 'Nachbesprechung', writeLines(level.debriefing), 5)
  )
}

function details(): string {
  if (metadata) return metadataInputs()
  if (selection.type === 'start') return vectorInputs('at', 'Position', level.start)
  const { type, index } = selection
  if (type === 'room') {
    const room = level.rooms[index]
    if (!room) return ''
    return (
      textInput('id', 'Raum-ID', room.id, true) +
      textInput('name', 'Name', room.name, true) +
      vectorInputs('at', 'Position', room.at) +
      vectorInputs('size', 'Größe', room.size, 'min="8"') +
      picker(
        'rotation',
        'Drehung',
        [0, 1, 2, 3].map((i) => option(i, `${i * 90}°`, room.rotation)).join(''),
      ) +
      picker(
        'material',
        'Material',
        Array.from({ length: 20 }, (_, i) =>
          option(i, `Material ${String(i + 1).padStart(2, '0')}`, room.material),
        ).join(''),
      ) +
      `<label>Lichtfarbe<input type="color" name="light" value="${escapeHtml(room.light)}"></label>` +
      picker(
        'decor',
        'Dekoration',
        roomAssets.map((asset) => option(asset, assetLabels[asset], room.decor)).join(''),
      ) +
      picker(
        'sound',
        'Soundzone',
        roomAssets.map((asset) => option(asset, assetLabels[asset], room.sound)).join(''),
      ) +
      `<label class="check"><input type="checkbox" name="secret"${room.secret ? ' checked' : ''}>Geheimraum</label>`
    )
  }
  if (type === 'link') {
    const link = level.links[index]
    if (!link) return ''
    return (
      picker('a', 'Von', roomOption(link.a)) +
      picker('b', 'Nach', roomOption(link.b)) +
      picker(
        'door',
        'Tür',
        option('', 'Offen', link.door ?? '') +
          doors.map((door) => option(door, doorLabels[door], link.door ?? '')).join(''),
      ) +
      goalPicker('needs', 'Missionsschott öffnet nach', 'Allen Zielen', link.needs)
    )
  }
  if (type === 'item') {
    const item = level.items[index]
    if (!item) return ''
    return (
      picker('type', 'Typ', itemTypes.map((kind) => option(kind, itemLabels[kind], item.type)).join('')) +
      vectorInputs('at', 'Position', item.at) +
      textInput('text', 'Anzeige / Logbuchtext', item.text ?? '') +
      textInput('who', 'Sprecher', item.who ?? '') +
      textInput('objective', 'Missionsziel', item.objective ?? '')
    )
  }
  const enemy = level.enemies[index]
  if (!enemy) return ''
  return (
    picker('kind', 'Typ', kinds.map((kind) => option(kind, enemyLabels[kind], enemy.kind)).join('')) +
    vectorInputs('at', 'Spawnposition', enemy.at) +
    picker(
      'minDifficulty',
      'Ab Schwierigkeit',
      Array.from({ length: 4 }, (_, i) =>
        option(i, ['Alle', 'Normal', 'Schwer', 'Extrem'][i], enemy.minDifficulty ?? 0),
      ).join(''),
    ) +
    goalPicker('after', 'Erscheint', 'Von Anfang an', enemy.after) +
    textInput('objective', 'Missionsziel', enemy.objective ?? '')
  )
}

function updateDetails(data: FormData): void {
  const get = (key: string) => String(data.get(key) ?? '').trim()
  const coord = (name: string, previous?: XYZ) =>
    [0, 1, 2].map((axis) => {
      const value = Number(get(name + axis))
      return previous && previous[axis] !== value ? snap(value) : value
    }) as XYZ
  change((draft) => {
    if (metadata) {
      draft.id = get('id')
      draft.name = get('name')
      draft.description = get('description')
      draft.next = get('next') || null
      draft.theme = Number(get('theme'))
      const escape = Number(get('escape'))
      if (escape) draft.escape = escape
      else delete draft.escape
      const story = {
        place: get('place'),
        briefing: readLines(get('briefing')),
        radio: readRadio(get('radio')),
        debriefing: readLines(get('debriefing')),
      }
      for (const key of ['place', 'briefing', 'radio', 'debriefing'] as const)
        if (story[key].length) Object.assign(draft, { [key]: story[key] })
        else delete draft[key]
      return
    }
    if (selection.type === 'start') {
      draft.start = coord('at', draft.start)
      return
    }
    const { type, index } = selection
    if (type === 'room') {
      const previous = draft.rooms[index]
      const rotation = Number(get('rotation'))
      const size = coord('size')
      if ((rotation - previous.rotation) % 2 !== 0) [size[0], size[2]] = [size[2], size[0]]
      const room: Room = {
        id: get('id'),
        name: get('name'),
        at: coord('at', previous.at),
        size,
        rotation,
        material: Number(get('material')),
        light: get('light'),
        decor: get('decor'),
        sound: get('sound'),
        ...(data.has('secret') && { secret: true }),
      }
      draft.rooms[index] = room
      draft.links.forEach((link) => {
        if (link.a === previous.id) link.a = room.id
        if (link.b === previous.id) link.b = room.id
      })
      draft.radio?.forEach((entry) => {
        if (entry.on === 'room' && entry.at === previous.id) entry.at = room.id
      })
    } else if (type === 'link') {
      const door = get('door') as Link['door']
      const needs = door === 'mission' && get('needs')
      draft.links[index] = { a: get('a'), b: get('b'), ...(door && { door }), ...(needs && { needs }) }
    } else if (type === 'item') {
      const text = get('text'),
        who = get('who'),
        objective = get('objective')
      draft.items[index] = {
        type: get('type') as Item['type'],
        at: coord('at', draft.items[index].at),
        ...(text && { text }),
        ...(who && { who }),
        ...(objective && { objective }),
      }
    } else {
      const objective = get('objective'),
        after = get('after'),
        minDifficulty = Number(get('minDifficulty'))
      draft.enemies[index] = {
        kind: get('kind') as Spawn['kind'],
        at: coord('at', draft.enemies[index].at),
        ...(objective && { objective }),
        ...(after && { after }),
        ...(minDifficulty && { minDifficulty }),
      }
    }
  }, 'Eigenschaften übernommen.')
}

function entries(): string[] {
  switch (tab) {
    case 'room':
      return level.rooms.map((room) => room.name)
    case 'link':
      return level.links.map((link) => `${link.a} ↔ ${link.b}`)
    case 'item':
      return level.items.map((item) =>
        item.objective ? `${itemLabels[item.type]} · ${item.objective}` : itemLabels[item.type],
      )
    case 'enemy':
      return level.enemies.map((enemy) =>
        enemy.objective ? `${enemyLabels[enemy.kind]} · ${enemy.objective}` : enemyLabels[enemy.kind],
      )
    case 'start':
      return ['Spielerstart']
  }
}

function render(): void {
  ensureSelection()
  element('tabs').innerHTML = Object.entries(tabs)
    .map(([type, title]) => `<button data-tab="${type}" aria-pressed="${tab === type}">${title}</button>`)
    .join('')
  element('tabs')
    .querySelectorAll<HTMLButtonElement>('[data-tab]')
    .forEach(
      (button) =>
        (button.onclick = () => {
          tab = button.dataset.tab as Selection['type']
          metadata = false
          render()
        }),
    )
  const add = element<HTMLButtonElement>('add')
  add.hidden = tab === 'start'
  add.textContent = `+ ${detailNames[tab]} hinzufügen`
  element('entries').innerHTML = entries()
    .map(
      (name, index) =>
        `<button data-entry="${index}" aria-pressed="${!metadata && (selection.type === 'start' || selection.index === index)}">${escapeHtml(name)}</button>`,
    )
    .join('')
  element('entries')
    .querySelectorAll<HTMLButtonElement>('[data-entry]')
    .forEach(
      (button) =>
        (button.onclick = () => {
          selection = tab === 'start' ? { type: 'start' } : { type: tab, index: Number(button.dataset.entry) }
          metadata = false
          render()
        }),
    )
  const content = details()
  element('inspector').innerHTML =
    `<div class="panel-heading"><h2>${metadata ? 'Leveldaten' : escapeHtml(selectedName())}</h2></div>` +
    (content
      ? `<form id="details">${content}<div class="form-actions"><button class="secondary" type="submit">Übernehmen</button>
      ${metadata || selection.type === 'start' ? '' : '<button id="delete" type="button">Löschen</button>'}</div></form>`
      : '<p class="empty">Wähle oder platziere ein Element.</p>')
  document.querySelector<HTMLFormElement>('#details')?.addEventListener('submit', (event) => {
    event.preventDefault()
    updateDetails(new FormData(event.currentTarget as HTMLFormElement))
  })
  document.querySelector<HTMLButtonElement>('#delete')?.addEventListener('click', removeSelection)
  element<HTMLButtonElement>('undo').disabled = !past.length
  element<HTMLButtonElement>('redo').disabled = !future.length
  preview?.update(level, selection)
}

function inspect(): boolean {
  const issues = validate(level)
  if (level.next && !campaign.includes(level.next))
    issues.push(`Nächstes Level „${level.next}“ fehlt in der geladenen Registry.`)
  if (issues.length) {
    notice(`${issues.length} Punkte prüfen`, issues)
    return false
  }
  notice(`${level.name} ist gültig.`)
  return true
}

element('new').onclick = () => {
  tab = 'room'
  metadata = false
  selection = { type: 'room', index: 0 }
  store(initialLevel(), 'Neues Level erstellt.')
  preview?.frame([0, 0, 0])
}
element('load').onclick = async () => {
  const id = element<HTMLSelectElement>('campaign').value
  if (!id) {
    notice('Level auswählen.', ['Wähle ein Level aus der Kampagnenliste.'])
    return
  }
  try {
    const next = await loadLevel(id)
    tab = 'room'
    metadata = false
    selection = { type: 'room', index: 0 }
    store(next, `${next.name} geladen.`)
    frameLevel()
  } catch (error) {
    notice('Level konnte nicht geladen werden.', [String(error)])
  }
}
const importFile = element<HTMLInputElement>('import-file')
document.querySelector<HTMLLabelElement>('label[for="import-file"]')?.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault()
    importFile.click()
  }
})
importFile.onchange = async () => {
  const file = importFile.files?.[0]
  if (!file) return
  try {
    const imported: unknown = JSON.parse(await file.text())
    const issues = validateShape(imported)
    if (issues.length) {
      notice('JSON-Datei konnte nicht importiert werden.', issues)
      return
    }
    const next = imported as Level
    tab = 'room'
    metadata = false
    selection = { type: 'room', index: 0 }
    store(next, `${next.name} importiert.`)
    frameLevel()
  } catch (error) {
    notice('JSON-Datei konnte nicht gelesen werden.', [String(error)])
  } finally {
    importFile.value = ''
  }
}
element('export').onclick = () => {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(level, null, 2) + '\n'], { type: 'application/json' }),
  )
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = `${level.id.replace(/[^a-z0-9_-]/gi, '-') || 'level'}.json`
  anchor.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  notice('JSON exportiert.')
}
element('undo').onclick = () => history(true)
element('redo').onclick = () => history(false)
element('metadata').onclick = () => {
  metadata = true
  render()
}
element('add').onclick = addSelection
element('validate').onclick = inspect
element('play').onclick = () => {
  if (!inspect()) return
  try {
    sessionStorage.setItem('astralTest', JSON.stringify(level))
    const testWindow = window.open('./index.html?test=1', '_blank')
    if (!testWindow) location.href = './index.html?test=1'
  } catch (error) {
    notice('Testspiel konnte nicht gestartet werden.', [String(error)])
  }
}
const grid = element<HTMLInputElement>('grid')
const step = element<HTMLSelectElement>('step')
const refreshGrid = () => preview?.showGrid(grid.checked, Number(step.value))
grid.onchange = refreshGrid
step.onchange = refreshGrid
function frameLevel() {
  const lower = [0, 1, 2].map((axis) =>
    Math.min(...level.rooms.map((room) => room.at[axis] - room.size[axis] / 2)),
  )
  const upper = [0, 1, 2].map((axis) =>
    Math.max(...level.rooms.map((room) => room.at[axis] + room.size[axis] / 2)),
  )
  const midpoint = lower.map((value, axis) => (value + upper[axis]) / 2) as XYZ
  const spread = Math.max(...lower.map((value, axis) => upper[axis] - value))
  preview?.frame(midpoint, Math.max(55, spread))
}
element('center').onclick = () => preview?.frame(selectedPosition())
element('overview').onclick = frameLevel
window.addEventListener('keydown', (event) => {
  if ((event.target as HTMLElement)?.closest('input, textarea, select')) return
  if (!(event.ctrlKey || event.metaKey)) return
  const key = event.key.toLowerCase()
  if (key !== 'z' && key !== 'y') return
  event.preventDefault()
  history(key === 'z' && !event.shiftKey)
})
registry()
  .then((ids) => {
    campaign = ids
    element('campaign').insertAdjacentHTML('beforeend', ids.map((id) => option(id, id, '')).join(''))
  })
  .catch((error) => notice('Kampagnenliste konnte nicht geladen werden.', [String(error)]))
render()
notice('Neuer Sektor · Bearbeitung bereit')
