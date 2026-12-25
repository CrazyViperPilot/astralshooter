import { bindings } from '../core/storage'
import { keyName } from '../core/input'
import type { Line, Settings } from '../core/types'
import { speaker } from '../story/cast'
export const ui = document.querySelector<HTMLElement>('#ui')!
export const shade = document.querySelector<HTMLElement>('#shade')!
export const esc = (txt: unknown) =>
  String(txt)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
const glyphs: Record<string, string> = {
  play: 'M6 3L20 12 6 21Z',
  continue: 'M3 12a9 9 0 1 1 3 6M3 5v7h7M12 7v5l3 2',
  load: 'M3 7V5h7l2 3h9v12H3zM12 10v7m-3-3 3 3 3-3',
  levels: 'M12 2 2 7l10 5 10-5zM2 12l10 5 10-5M2 17l10 5 10-5',
  settings: 'M3 6h5m5 0h8M3 12h10m5 0h3M3 18h5m5 0h8M8 4h5v4H8zM13 10h5v4h-5zM8 16h5v4H8z',
  keys: 'M2 5h20v14H2zM5 9h1m3 0h1m3 0h1m3 0h1M5 12h1m3 0h1m3 0h1m3 0h1M8 15h8',
  credits: 'M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z',
  volume: 'M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8M19 5q7 7 0 14',
  mute: 'M3 9h4l5-5v16l-5-5H3zM16 9l6 6m0-6-6 6',
  full: 'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
  next: 'M8 5l7 7-7 7',
  back: 'M20 12H4m7-7-7 7 7 7',
  chronicle: 'M4 4h7q1 0 1 2q0-2 1-2h7v15h-7q-1 0-1 1q0-1-1-1H4zM12 6v14',
  edit: 'M3 21l5-1 13-13-4-4L4 16zM14 6l4 4',
}
export const icon = (name: string) =>
  `<svg viewBox="0 0 24 24" fill="${name === 'play' ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${glyphs[name]}"/></svg>`
export function button(id: string, label: string, ico = '', active = false, disabled = false) {
  return `<button data-id="${id}" class="row ${active ? 'accent' : ''}" ${disabled ? 'disabled' : ''}>${ico ? icon(ico) : ''}<span>${label}</span>${icon('next')}</button>`
}
export function home(hasSave: boolean, muted: boolean, vrAvailable = false) {
  shade.className = 'orbit'
  ui.innerHTML = `<section class="home"><header><img src="./mark.svg" alt=""> <b>ASTRAL</b><i></i> FLOTTE 07 <aside><button data-id="mute" aria-label="Ton umschalten" title="Ton umschalten">${icon(muted ? 'mute' : 'volume')}</button><button data-id="full" aria-label="Vollbild" title="Vollbild">${icon('full')}</button></aside></header>
 <div class="stack"><h1>ASTRAL<br><em>SHOOTER</em></h1>
 <nav>${vrAvailable ? button('vr', 'VR starten', 'play') : ''}${hasSave ? button('continue', 'Fortsetzen', 'continue', true) : ''}${button('new', 'Neues Spiel', 'play', !hasSave)}${!hasSave ? button('continue', 'Fortsetzen', 'continue', false, true) : ''}${button('load', 'Spiel laden', 'load')}${button('levels', 'Kampagne', 'levels')}${button('chronicle', 'Chronik', 'chronicle')}<hr>${button('settings', 'Einstellungen', 'settings')}${button('keys', 'Steuerung', 'keys')}${button('credits', 'Credits', 'credits')}</nav></div>
 <div class="callout"><b>FALKE <strong>07</strong></b><small>TAKTISCHER ABFANGJÄGER</small></div>
 <footer><span><kbd>↑</kbd> <kbd>↓</kbd> Navigieren</span><span><kbd>↵</kbd> Auswählen</span><a href="./editor.html">${icon('edit')} Level-Editor</a></footer></section>`
}
/** Wortwechsel mit Namen und Farbe. Zeilen ohne Sprecher sind Erzähltext. */
export const transcript = (lines: Line[]) =>
  lines
    .map(({ who, text }, i) => {
      const { name, color } = speaker(who)
      return `<div class="line${who ? '' : ' narrator'}" style="--voice:${color};--turn:${i}">${who && who !== lines[i - 1]?.who ? `<b>${esc(name)}</b>` : ''}<p>${esc(text)}</p></div>`
    })
    .join('')
/** Erzählseite: Text rollt, die Schaltflächen darunter bleiben sichtbar. */
export function page(tag: string, title: string, body: string, actions: string) {
  panel(tag, title, body, false)
  const section = ui.querySelector('.panel')!
  section.classList.add('story')
  section.insertAdjacentHTML('beforeend', `<div class="actions">${actions}</div>`)
}
export function panel(tag: string, title: string, body: string, back = true) {
  shade.className = 'dim'
  ui.innerHTML = `<section class="panel"><div class="tag">${esc(tag)}</div><h2>${esc(title)}</h2><article>${body}</article>${back ? `<button class="back" data-id="back">${icon('back')} Zurück</button>` : ''}</section>`
}
export function keyPanel(cfg: Settings) {
  panel(
    'Eingabe',
    'Steuerung',
    `<p>Maus zum Zielen · Mausrad zum Waffenwechsel · Pfeiltasten als Alternative zur Maus. Wähle eine Belegung und drücke die neue Taste.</p>${Object.entries(
      bindings,
    )
      .map(
        ([k, [label]]) =>
          `<button class="setting" data-id="key-${k}">${label}<kbd>${esc(keyName(cfg.keys[k]))}</kbd></button>`,
      )
      .join('')}${button('resetKeys', 'Standardbelegung')}`,
  )
}
type Field = [keyof Settings, string, number?, number?, number?]
const groups: Record<string, Field[]> = {
  Grafik: [
    ['resolution', 'Renderauflösung', 0.5, 1.5, 0.05],
    ['fov', 'Sichtfeld', 55, 110, 1],
    ['shadows', 'Schatten'],
    ['bloom', 'Bloom'],
    ['aa', 'Kantenglättung'],
    ['particles', 'Partikeldichte', 0, 1, 0.05],
    ['cockpit', '3D-Cockpit'],
    ['shake', 'Kamerawackeln'],
    ['monitor', 'Leistungsanzeige'],
  ],
  Audio: [
    ['master', 'Gesamtlautstärke', 0, 1, 0.01],
    ['music', 'Musik', 0, 1, 0.01],
    ['sfx', 'Effekte', 0, 1, 0.01],
    ['ambient', 'Umgebung', 0, 1, 0.01],
  ],
  Flug: [
    ['assist', 'Flugassistent'],
    ['accel', 'Beschleunigung', 10, 80, 1],
    ['inertia', 'Trägheit', 0, 1, 0.05],
    ['sensitivity', 'Mausgeschwindigkeit', 0.1, 4, 0.05],
    ['invert', 'Maus invertieren'],
  ],
}
export function options(cfg: Settings) {
  panel(
    'System',
    'Einstellungen',
    `<label class="setting">Qualität<select data-option="quality">${['Niedrig', 'Mittel', 'Hoch', 'Ultra', 'Benutzerdefiniert'].map((q, i) => `<option value="${i}" ${i === cfg.quality ? 'selected' : ''}>${q}</option>`).join('')}</select></label>` +
      Object.entries(groups)
        .map(
          ([name, fields]) =>
            `<h3>${name}</h3>` +
            fields
              .map(
                ([id, label, min, max, step]) =>
                  `<label class="setting">${label}${min === undefined ? `<input type="checkbox" data-option="${id}" ${cfg[id] ? 'checked' : ''}>` : `<input data-option="${id}" type="range" min="${min}" max="${max}" step="${step}" value="${cfg[id]}"><output>${cfg[id]}</output>`}</label>`,
              )
              .join(''),
        )
        .join('') +
      button('full', 'Vollbild umschalten', 'full') +
      button('reset', 'Standardwerte'),
  )
}
export const difficulties = ['Einsteiger', 'Normal', 'Veteran', 'Albtraum']
export function difficulty(title: string, story: string) {
  panel(
    'Kampagne  /  Schwierigkeit',
    title,
    `<p>${esc(story)}</p>` +
      difficulties.map((label, i) => button('start-' + i, label, 'play', i === 1)).join(''),
  )
}
let timeout = 0
export function toast(text: string, delay = 2800) {
  const el = document.querySelector<HTMLElement>('#toast')!
  el.textContent = text
  window.clearTimeout(timeout)
  timeout = window.setTimeout(() => (el.textContent = ''), delay)
}
