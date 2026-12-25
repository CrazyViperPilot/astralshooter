import { Touch } from './core/touch'
import { FlightDeck } from './rendering/vr'
import type { Settings } from './core/types'
import './ui/style.css'
import './ui/hud.css'
import { NoToneMapping, WebGLRenderer } from 'three'
import { Sound } from './audio/sound'
import { createState, tick } from './core/game'
import { World } from './core/world'
import { Controls } from './core/input'
import { defaults, settings, put, get, read, reached, restore, encode } from './core/storage'
import { advance, stats } from './core/campaign'
import type { Line, State, Level } from './core/types'
import { Orbit } from './rendering/orbit'
import { View } from './rendering/view'
import { Debug } from './rendering/debug'
import { registry, loadLevel, parseLevel } from './levels'
import {
  ui,
  shade,
  button,
  esc,
  icon,
  panel,
  difficulty,
  difficulties,
  home,
  options,
  keyPanel,
  page,
  toast,
  transcript,
} from './ui/menu'
import { hud, updateComms, updateHud } from './ui/hud'
import { Comms, speaking } from './ui/comms'
import { speaker } from './story/cast'
import { actOf, acts, epilogue, prologue, sheets, shiftNine, title } from './story/campaign'
import type { Page } from './story/campaign'
import { chronicle, foundLogs, heardLines, record } from './story/chronicle'
import { StarMap } from './ui/map'
import { download, importSave, latest, showSaves, store } from './ui/saves'

const query = new URLSearchParams(location.search)
const debugging = import.meta.env.DEV && query.get('debug') === '1'
const testing = query.get('test') === '1'
const canvas = document.querySelector<HTMLCanvasElement>('#space')!
const meter = document.getElementById('meter')!
const input = new Controls(),
  sound = new Sound()
let cfg = settings(),
  unlocked = reached()
let renderer: WebGLRenderer, orbit: Orbit
let view: View | undefined, debug: Debug | undefined, starMap: StarMap | undefined
let state: State,
  world: World,
  levels: Level[] = [],
  selected: Level
let screen = 'loading',
  bind = '',
  checkpoint = '',
  entry = '',
  dirty = false
let previousVolume = cfg.master || 0.55
let previous = 0,
  acc = 0,
  frames = 0,
  elapsed = 0,
  menuTime = 0,
  lastAuto = 0
const comms = new Comms((line) => sound.radio(speaker(line.who).pitch, speaking(line)))
// Mission hinter der Lagebesprechung, noch nicht gestartet
let ahead: State | undefined
// Funk, der beim Erreichen des Ausgangs noch nicht gesprochen war
let unsaid: Line[] = []
// Erzählseiten auf der Tafel im VR-Cockpit
let pages: Page[] = []
const step = 1 / 90
const normal = () => !testing && !debugging
function prefs() {
  sound.configure(cfg)
  if (!put('settings', JSON.stringify(cfg))) toast('Einstellungen konnten nicht gespeichert werden.')
}
function progress(n: number) {
  if (!normal()) return
  unlocked = Math.max(unlocked, Math.min(n, levels.length))
  put('progress', String(unlocked))
}
let vr: XRSession | undefined
let deck: FlightDeck | undefined
let touch = new Touch()
let suspended = true,
  comfort = get('vrComfort') !== 'off',
  entering = false
let vrCfg: Settings
let vrAvailable = false
let connected = false
function vrPanel() {
  screen = 'vrSetup'
  panel(
    'WebXR  /  Meta Quest 3',
    'VR starten',
    '<p>Im Sitzen spielen. Beide Controller einschalten und geradeaus schauen. Linken Stick drücken für Pause. Bei Unwohlsein sofort beenden.</p>' +
      '<label class="setting">Komfort · Sanfteres Drehen und Rollen<input id="comfort" type="checkbox" ' +
      (comfort ? 'checked' : '') +
      '></label>' +
      (view
        ? button('enter-resume', 'Aktuellen Flug in VR fortsetzen', 'play', true)
        : (latest() ? button('enter-load', 'Spielstand in VR fortsetzen', 'continue', true) : '') +
          '<h3>Neue Kampagne</h3>' +
          difficulties.map((d, i) => button('enter-' + i, d, 'play', i === 0)).join('')),
  )
}
function leaveVR() {
  if (!vr) return
  vr = undefined
  renderer.xr.enabled = false
  entering = false
  dirty = true
  if (!view) {
    menu()
    return
  }
  renderer.setSize(innerWidth, innerHeight, false)
  if (state.status === 'playing') {
    if (normal()) store('auto', state, unlocked)
    pause()
  } else finish()
}
async function enterVR(mode: string) {
  if (entering || vr) return
  if (!navigator.xr) {
    toast('Bitte im Quest-Browser über HTTPS öffnen.')
    return
  }
  entering = true
  comfort = document.querySelector<HTMLInputElement>('#comfort')!.checked
  put('vrComfort', comfort ? 'on' : 'off')
  try {
    let next: State | undefined
    if (mode === 'load') {
      const raw = get(latest()!)!
      const rec = read(raw)
      next = restore(
        raw,
        levels.find((l) => l.id === rec.level)!,
      )
    } else if (mode !== 'resume') next = createState(levels[0], Number(mode))
    sound.start()
    const session = await navigator.xr.requestSession('immersive-vr')
    vr = session
    session.addEventListener('visibilitychange', () => {
      if (session === vr && session.visibilityState !== 'visible') {
        suspended = true
        sound.pause()
      }
    })
    renderer.xr.enabled = true
    renderer.xr.setReferenceSpaceType('local')
    renderer.xr.setFramebufferScaleFactor(0.82)
    renderer.xr.setFoveation(0.55)
    vrCfg = {
      ...cfg,
      quality: 0,
      aa: false,
      bloom: false,
      shadows: false,
      particles: Math.min(0.3, cfg.particles),
      shake: false,
      cockpit: true,
      assist: true,
    }
    touch = new Touch()
    suspended = true
    await renderer.xr.setSession(session)
    if (vr !== session) return
    if (session.supportedFrameRates?.includes(72)) session.updateTargetFrameRate?.(72).catch(() => {})

    if (next) mode === 'load' ? begin(next) : brief(next, true)
    else {
      dirty = true
      play()
    }
    entering = false
  } catch (e) {
    console.warn('WebXR', e)
    entering = false
    if (vr) {
      await vr.end().catch(() => {})
      leaveVR()
    }
    toast('VR-Start fehlgeschlagen. Quest-Browser, Berechtigung und Spielstand prüfen.', 6000)
  }
}
function vrStep() {
  const controls = touch.read(vr!.inputSources, step, comfort)
  connected = controls.connected
  if (!connected || vr!.visibilityState !== 'visible') {
    if (!suspended) sound.pause()
    suspended = true
    return
  }
  if (controls.pause && state.status === 'playing') {
    suspended = !suspended
    if (suspended) sound.pause()
    return
  }
  if (suspended || state.status !== 'playing') {
    if (controls.missile) {
      void vr!.end()
      return
    }
    if (deck && controls.cycle) deck.map = !deck.map
    if (deck?.map) deck.angle += controls.input.x * step * 2.5
    if (controls.center) deck?.center()
    if (controls.mode) {
      comfort = !comfort
      put('vrComfort', comfort ? 'on' : 'off')
    }
    if (controls.input.use) {
      if (state.status !== 'dead' && pages.length) {
        pages.shift()
        if (pages.length) return
      }
      if (state.status === 'playing') {
        suspended = false
        sound.start()
      } else if (state.status === 'dead') choose('retry')
      else if (state.level.next) choose('next')
      else void vr!.end().then(() => choose('credits'))
    }
    return
  }
  if (controls.cycle) action('cycle')
  if (controls.missile) action('missile')
  tick(state, world, controls.input, vrCfg, step)
  if (state.status !== 'playing') {
    suspended = true
    finish()
  }
}

function pointer() {
  if (vr) return
  if (document.pointerLockElement || !canvas.requestPointerLock) return
  try {
    canvas.requestPointerLock()?.catch(() => {
      if (screen === 'flight') toast('Ins Bild klicken, um die Maus zu binden.')
    })
  } catch {
    /* arrows and mouse drag stay available */
  }
}
function stopFlight() {
  updateComms(comms, false)
  input.clear()
  sound.pause()
  document.exitPointerLock?.()
  hud.hidden = true
  meter.hidden = true
  toast('')
}
function dispose() {
  deck?.dispose()
  deck = undefined
  debug?.dispose()
  view?.dispose()
  starMap?.dispose()
  view = debug = starMap = undefined
}
/** Beendet den Flug und zeigt wieder den Mond aus dem Orbit. */
function toOrbit() {
  stopFlight()
  dispose()
  comms.clear()
  renderer.toneMapping = NoToneMapping
  renderer.toneMappingExposure = 1
  renderer.setPixelRatio(Math.min(1, cfg.resolution))
  renderer.setSize(innerWidth, innerHeight, false)
}
function menu() {
  screen = 'home'
  toOrbit()
  home(!!latest(), !cfg.master, vrAvailable)
}
const briefing = ({ id, name, place, briefing: lines = [] }: Level): Page => ({
  tag: [actOf(id), place].filter(Boolean).join('  ·  '),
  title: name,
  lines,
  next: 'Mission starten',
})
/** Lagebesprechung vor der Mission. Im Headset erscheint sie auf der Tafel im Cockpit. */
function brief(s: State, intro = false) {
  const { level } = s
  const story = intro && level === levels[0]
  if (!level.briefing) {
    begin(s)
    return
  }
  if (vr) {
    begin(s)
    pages = [...(story ? [prologue] : []), briefing(level)].flatMap((entry) => sheets(entry))
    return
  }
  ahead = s
  screen = 'briefing'
  const entry = story ? prologue : briefing(level)
  page(
    entry.tag,
    entry.title,
    transcript(entry.lines),
    button(story ? 'brief' : 'launch', entry.next, 'play', true) + button('back', 'Zurück', 'back'),
  )
}
function play() {
  if (dirty) {
    dispose()
    view = new View(renderer, state, vr ? vrCfg : cfg)
    if (vr) {
      deck = new FlightDeck(view.camera)
      suspended = true
    }
    if (debugging) debug = new Debug(state, view)
    dirty = false
  }
  starMap?.dispose()
  starMap = undefined
  ui.innerHTML = ''
  shade.className = ''
  hud.hidden = !!vr
  screen = 'flight'
  previous = performance.now()
  acc = 0
  input.clear()
  if (navigator.userActivation?.isActive) {
    sound.start()
    pointer()
  }
}
function begin(s: State, fresh = true) {
  dispose()
  comms.clear()
  unsaid = []
  pages = []
  state = s
  world = new World(s.level)
  selected = s.level
  if (fresh) {
    checkpoint = entry = encode(s, unlocked)
  }
  if (normal()) store('auto', s, unlocked)
  dirty = true
  lastAuto = s.time
  play()
  if (debugging) Object.assign(window, { astral: { state, world, view, renderer, begin, levels } })
}
function load(raw: string | null) {
  try {
    if (!raw) throw Error()
    const rec = read(raw)
    const level = levels.find((l) => l.id === rec.level)!
    const saved = restore(raw, level)
    progress(rec.unlocked)
    if (saved.time === 0) brief(saved, true)
    else begin(saved)
    entry = encode(createState(level, saved.difficulty), unlocked)
  } catch {
    toast('Dieser Spielstand lässt sich nicht laden.')
  }
}
function pause() {
  screen = 'pause'
  stopFlight()
  const logs = state.heard.length + state.items.filter((i) => i.type === 'log' && i.used).length
  panel(
    'Flug unterbrochen',
    state.level.name,
    button('resume', 'Fortsetzen', 'play', true) +
      (vrAvailable && normal() ? button('vr', 'VR starten', 'play') : '') +
      (normal() ? button('save', 'Spiel speichern', 'load') + button('load', 'Spiel laden', 'load') : '') +
      button('journal', 'Bordbuch · ' + logs, 'levels') +
      button('settings', 'Einstellungen', 'settings') +
      button('keys', 'Steuerung', 'keys') +
      button('restart', 'Mission neu starten', 'continue') +
      button('home', 'Hauptmenü', 'back'),
    false,
  )
}
function finish() {
  stopFlight()
  const won = state.status === 'won'
  unsaid.push(...comms.drain())
  screen = 'result'
  if (!won) {
    panel(
      'Signal verloren',
      'Schiff zerstört',
      stats(state) +
        button('retry', 'Letzter Kontrollpunkt', 'continue', true) +
        button('restart', 'Mission neu starten') +
        button('home', 'Hauptmenü'),
      false,
    )
    return
  }
  const more = state.level.next && !testing
  if (more) {
    progress(levels.findIndex((l) => l.id === state.level.next) + 1)
    if (normal()) store('auto', advance(state, levels), unlocked)
  } else if (normal()) put('completed', '1')
  if (normal()) record(state)
  const lines = [...unsaid, ...(state.level.debriefing ?? [])]
  const outcome = more ? 'Mission abgeschlossen' : testing ? 'Test erfolgreich' : 'Kampagne abgeschlossen'
  if (vr) {
    const story = [
      { tag: outcome, title: state.level.name, lines, next: more ? 'Nächste Mission' : 'Weiter' },
    ]
    if (lines.length) pages = [...story, ...(more ? [] : epilogue)].flatMap((entry) => sheets(entry))
  }
  page(
    outcome,
    state.level.name,
    transcript(lines) +
      `<details${lines.length ? '' : ' open'}><summary>Flugdaten</summary>${stats(state)}</details>`,
    (testing
      ? ''
      : button(more ? 'next' : 'epilogue-0', more ? 'Nächste Mission' : 'Zum Appell', 'play', true)) +
      button('home', testing ? 'Zurück zum Editor' : 'Hauptmenü', 'back'),
  )
}
/** Schlussappell vor dem Mond im Orbit. */
function showEpilogue(n: number) {
  if (view) toOrbit()
  screen = 'epilogue'
  const { tag, title: heading, lines, next } = epilogue[n]
  const last = n === epilogue.length - 1
  // Falke 07 meldet sich zum ersten Mal selbst.
  if (last) sound.radio(196, 0.7)
  page(
    tag,
    heading,
    transcript(lines),
    button(last ? 'credits' : 'epilogue-' + (n + 1), next, last ? 'play' : '', true),
  )
  shade.className = 'vista'
}
function showChronicle(n?: number) {
  const all = chronicle()
  const done = get('completed') === '1'
  if (n === undefined) {
    screen = 'chronicle'
    const list = levels.flatMap((level, i) =>
      all[level.id] ? [button('chronicle-' + i, esc(level.name), 'chronicle')] : [],
    )
    panel(
      title,
      'Chronik',
      list.length
        ? '<p>Alles, was du bisher gehört und gefunden hast.</p>' +
            list.join('') +
            (done ? button('epilogue-0', 'Der Appell', 'play') : '')
        : '<p>Noch keine Einträge. Die Chronik füllt sich mit Funksprüchen und Logbüchern deiner Flüge.</p>',
    )
    return
  }
  screen = 'chapter'
  const level = levels[n]
  const entry = all[level.id]
  const total = level.items.filter(({ type }) => type === 'log').length
  const section = (heading: string, lines: Line[] = []) =>
    lines.length ? `<h3>${heading}</h3>` + transcript(lines) : ''
  page(
    [actOf(level.id), level.place].filter(Boolean).join('  ·  '),
    level.name,
    section('Lagebesprechung', level.briefing) +
      section('Funk', heardLines(level, entry.radio)) +
      section(`Logbücher · ${entry.logs.length} / ${total}`, foundLogs(level, entry.logs)) +
      (entry.done ? section('Nachbesprechung', level.debriefing) : ''),
    button('chronicle', 'Zurück zur Chronik', 'back'),
  )
}
function map() {
  if (screen === 'map') {
    play()
    return
  }
  screen = 'map'
  stopFlight()
  starMap = new StarMap(ui, state)
  ui.querySelector('button')!.addEventListener('click', play)
}
function back() {
  bind = ''
  switch (screen) {
    case 'pause':
    case 'map':
      play()
      break
    case 'chapter':
      showChronicle()
      break
    case 'result':
    case 'epilogue':
    case 'home':
    case 'loading':
      break
    case 'flight':
      pause()
      break
    default:
      if (view && state.status === 'playing') pause()
      else if (view) finish()
      else menu()
  }
}
function action(k: string) {
  if (screen !== 'flight') return
  const p = state.player
  if (k === 'use') input.use = true
  if (k === 'pause') pause()
  if (k === 'comms') comms.skip()
  if (k === 'map') map()
  if (k === 'cycle') p.primary = (p.primary + 1) % 5
  if (k === 'missile') p.secondary = (p.secondary + 1) % 5
  if (/^p[0-4]$/.test(k)) p.primary = Number(k[1])
}
function bindOrPress(code: string) {
  if (bind) {
    const old = Object.keys(cfg.keys).find((k) => cfg.keys[k] === code)
    if (old) cfg.keys[old] = cfg.keys[bind]
    cfg.keys[bind] = code
    bind = ''
    prefs()
    toast('')
    keyPanel(cfg)
    return
  }
  const key = Object.keys(cfg.keys).find((k) => cfg.keys[k] === code)
  if (screen === 'map' && key === 'map') {
    play()
    return
  }
  if (screen !== 'flight') return
  input.pressed.add(code)
  if (key) action(key)
}
function choose(id: string) {
  const [k, n] = id.split('-')
  sound.menu()
  switch (k) {
    case 'vr':
      vrPanel()
      return
    case 'enter':
      void enterVR(n)
      return
    case 'full':
      ;(document.fullscreenElement
        ? document.exitFullscreen()
        : document.documentElement.requestFullscreen?.()
      )?.catch(() => toast('Vollbild ist hier gesperrt.'))
      return
    case 'mute':
      if (cfg.master) previousVolume = cfg.master
      cfg.master = cfg.master ? 0 : previousVolume
      prefs()
      ui.querySelector('[data-id=mute]')!.innerHTML = icon(cfg.master ? 'volume' : 'mute')
      return
    case 'home':
      if (testing) {
        location.href = './editor.html'
        return
      }
      menu()
      return
    case 'back':
      back()
      return
    case 'resume':
      play()
      return
    case 'retry':
      begin(restore(checkpoint, selected), false)
      return
    case 'restart':
      checkpoint = entry
      begin(restore(entry, selected), false)
      return
    case 'continue':
      load(get(latest()!))
      return
    case 'next':
      brief(advance(state, levels))
      return
    case 'brief':
      brief(ahead!)
      return
    case 'launch':
      begin(ahead!)
      return
    case 'epilogue':
      showEpilogue(Number(n))
      return
    case 'chronicle':
      showChronicle(n === undefined ? undefined : Number(n))
      return
    case 'new':
    case 'level':
      selected = levels[k === 'new' ? 0 : Number(n)]
      screen = 'difficulty'
      difficulty(selected.name, selected.description)
      return
    case 'start':
      brief(createState(selected, Number(n)), true)
      return
    case 'levels':
      screen = k
      panel(
        title,
        'Kampagne',
        acts
          .map(
            (act) =>
              `<h3>${act.name}</h3>` +
              levels
                .map((l, i) => {
                  if (!act.levels.includes(l.id)) return ''
                  // Die Namen späterer Stationen verraten schon zu viel.
                  const locked = i >= unlocked
                  const label = locked ? 'Noch nicht erreicht' : esc(l.name)
                  return button(
                    'level-' + i,
                    String(i + 1).padStart(2, '0') + '　' + label,
                    '',
                    false,
                    locked,
                  )
                })
                .join(''),
          )
          .join(''),
      )
      return
    case 'journal':
      screen = k
      panel(
        difficulties[state.difficulty],
        'Bordbuch',
        '<p>' +
          esc(state.level.description) +
          '</p>' +
          stats(state) +
          '<h3>Funk</h3>' +
          transcript(heardLines(state.level, state.heard)) +
          '<h3>Logbücher</h3>' +
          transcript(
            foundLogs(
              state.level,
              state.items.flatMap((item, i) => (item.used ? [i] : [])),
            ),
          ),
      )
      return
    case 'credits':
      screen = k
      panel(
        'Astralshooter',
        'Abspann',
        (get('completed') === '1'
          ? '<h3>Schicht Neun</h3><p class="names">' + shiftNine.map(esc).join('<br>') + '</p>'
          : '') +
          '<h3>Entwicklung</h3><p>CrazyViperPilot · Konzeption und Produktion<br>Codex · Programmierung, Grafik und Klang</p><h3>Technik</h3><p>Three.js · Web Audio · TypeScript · Vite</p><h3>Schriften</h3><p>Orbitron · Rajdhani · IBM Plex Mono</p>' +
          button('home', 'Hauptmenü', 'back'),
      )
      return
    case 'save':
    case 'load':
      screen = k
      showSaves(k === 'save', levels)
      return
    case 'write':
      if (get(n)) {
        panel(
          'Speicherplatz ' + n,
          'Überschreiben?',
          button('confirm-' + n, 'Spielstand ersetzen') + button('save', 'Abbrechen'),
          false,
        )
        return
      }
    // empty slot
    case 'confirm':
      if (store(n, state, unlocked)) {
        pause()
        toast('Gespeichert auf Platz ' + n)
      }
      return
    case 'read':
      load(get(n))
      return
    case 'export':
      download(n)
      return
    case 'import':
      importSave(load)
      return
    case 'settings':
      screen = k
      options(cfg)
      return
    case 'reset':
      cfg = { ...defaults(), keys: cfg.keys }
      dirty = true
      prefs()
      options(cfg)
      return
    case 'keys':
      screen = k
      keyPanel(cfg)
      return
    case 'resetKeys':
      cfg.keys = defaults().keys
      prefs()
      keyPanel(cfg)
      return
    case 'key':
      bind = n
      toast('Jetzt Taste oder Maustaste drücken', 15000)
      return
  }
}
ui.addEventListener('click', (e) => {
  const button = (e.target as Element).closest('button')
  if (button?.dataset.id) choose(button.dataset.id)
})
ui.addEventListener('input', (e) => {
  const el = e.target as HTMLInputElement
  const key = el.dataset.option
  if (!key) return
  const value = el.type === 'checkbox' ? el.checked : Number(el.value)
  Object.assign(cfg, { [key]: value })
  if (el.type === 'range') el.nextElementSibling!.textContent = String(value)
  if (key === 'quality' && cfg.quality < 4) {
    const i = cfg.quality
    Object.assign(cfg, {
      resolution: [0.6, 0.8, 1, 1.25][i],
      aa: i > 0,
      bloom: i >= 2,
      shadows: i >= 2,
      particles: [0.22, 0.5, 0.8, 1][i],
    })
    options(cfg)
  } else if (['aa', 'resolution', 'bloom', 'shadows', 'particles'].includes(key)) {
    cfg.quality = 4
    ui.querySelector<HTMLSelectElement>('select')!.value = '4'
  }
  dirty = true
  prefs()
})
window.addEventListener('keydown', (e) => {
  if (vr || entering) return
  if (e.metaKey || e.altKey || e.code === 'F11') return
  if (bind) {
    e.preventDefault()
    if (e.code === 'Escape' && bind !== 'pause') {
      bind = ''
      toast('Belegung abgebrochen')
      return
    }
    bindOrPress(e.code)
    return
  }
  if (e.code === 'Escape') {
    if (!e.repeat) back()
    return
  }
  if (screen === 'flight' || screen === 'map') {
    if (screen === 'flight' && !e.repeat) sound.start()
    e.preventDefault()
    if (!e.repeat) {
      debug?.key(e.code)
      bindOrPress(e.code)
    }
    return
  }
  if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return
  const buttons = Array.from(
    ui.querySelectorAll<HTMLButtonElement>('.row:not(:disabled),button.setting,.back'),
  )
  if (!buttons.length) return
  const idx = buttons.indexOf(document.activeElement as HTMLButtonElement)
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault()
    buttons[(idx + (e.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length].focus()
  } else if (e.key === 'Enter' && document.activeElement === document.body) {
    e.preventDefault()
    buttons[0].click()
  }
})
window.addEventListener('keyup', (e) => input.pressed.delete(e.code))
window.addEventListener('mousedown', (e) => {
  if (bind) {
    e.preventDefault()
    e.stopPropagation()
    bindOrPress('Mouse' + e.button)
    return
  }
  if (screen === 'flight') {
    e.preventDefault()
    sound.start()
    pointer()
    bindOrPress('Mouse' + e.button)
  }
})
window.addEventListener('mouseup', (e) => input.pressed.delete('Mouse' + e.button))
window.addEventListener('mousemove', (e) => {
  if (screen === 'flight' && (document.pointerLockElement === canvas || e.buttons)) {
    input.dx += e.movementX
    input.dy += e.movementY
  }
})
window.addEventListener('contextmenu', (e) => e.preventDefault())
window.addEventListener('wheel', (e) => {
  if (screen === 'flight') state.player.primary = (state.player.primary + Math.sign(e.deltaY) + 5) % 5
})
window.addEventListener('blur', () => {
  if (!vr && screen === 'flight') pause()
})
document.addEventListener('pointerlockchange', () => {
  if (vr) return
  // A browser may grant a pending request after the mission has ended.
  if (document.pointerLockElement === canvas && screen !== 'flight') document.exitPointerLock()
  if (!document.pointerLockElement && screen === 'flight') pause()
})
window.addEventListener('resize', () => {
  if (vr) return
  if (view) view.resize(cfg)
  else renderer?.setSize(innerWidth, innerHeight, false)
})
/** Leitet neuen Funk an die Anzeige und hält ihn in der Chronik fest. */
function listen(s: State) {
  comms.receive(s)
  if (normal() && s.events.some(({ type, who }) => type === 'radio' || (type === 'message' && who))) record(s)
}
function frame(now: number) {
  if (entering) return
  const delta = Math.max(0, (now - previous) / 1000)
  previous = now
  if (!view) {
    if (now - menuTime > (screen === 'home' || screen === 'epilogue' ? 33 : 120)) {
      renderer.info.reset()
      orbit.draw(renderer, now * 0.001)
      menuTime = now
    }
    return
  }
  if (vr && deck) {
    const ref = renderer.xr.getReferenceSpace()
    const pose = ref && renderer.xr.getFrame()?.getViewerPose(ref)
    if (!pose) {
      if (!suspended) sound.pause()
      suspended = true
      return
    }
    deck.track(pose.transform)
    const dt = Math.min(0.06, delta)
    acc += dt
    while (acc >= step && vr) {
      acc -= step
      vrStep()
    }
    if (!vr || !deck || !view) return
    listen(state)
    if (!suspended) comms.update(dt, state.escape > 0)
    deck.draw(state, world, suspended, connected, comfort, now, cfg.monitor, comms, pages[0])
    view.draw(state, suspended ? 0 : dt, vrCfg, deck.head)
    if (!suspended) sound.update(state, world, dt, deck.head)
    for (const event of state.events)
      if (event.type === 'checkpoint' && state.status === 'playing') {
        checkpoint = encode(state, unlocked)
        if (normal()) store('auto', state, unlocked)
      }
    if (
      normal() &&
      state.time - lastAuto >= 60 &&
      state.status === 'playing' &&
      state.player.hull > 35 &&
      !state.escape
    ) {
      store('auto', state, unlocked)
      lastAuto = state.time
    }
    state.events.length = 0
    return
  }
  if (screen !== 'flight') return
  const dt = Math.min(0.125, delta)
  acc += dt
  while (acc >= step && state.status === 'playing') {
    const controls = input.sample(cfg, step, action)
    if (screen !== 'flight') return
    tick(state, world, controls, cfg, step)
    acc -= step
  }
  const s = state
  sound.update(s, world, dt)
  view.draw(s, dt, cfg)
  updateHud(s, world, view.camera, cfg, dt)
  listen(s)
  comms.update(dt, s.escape > 0)
  updateComms(comms, s.status === 'playing')
  for (const event of s.events) {
    if (event.type === 'message' && event.text && !event.who)
      toast(event.text, event.text.length > 50 ? 7000 : 2800)
    if (event.type === 'checkpoint' && s.status === 'playing') {
      checkpoint = encode(s, unlocked)
      if (normal()) store('auto', s, unlocked)
      toast('Kontrollpunkt erreicht')
    }
  }
  if (normal() && s.time - lastAuto >= 60 && s.status === 'playing' && s.player.hull > 35 && !s.escape) {
    store('auto', s, unlocked)
    lastAuto = s.time
  }
  s.events.length = 0
  elapsed += delta
  frames++
  meter.hidden = !cfg.monitor && !debug?.ai
  if (elapsed >= 0.6) {
    const info = renderer.info.render
    meter.textContent =
      `${Math.round(frames / elapsed)} FPS   ${((1000 * elapsed) / frames).toFixed(1)} ms\n${info.calls} Aufrufe · ${info.triangles} Dreiecke\n${s.enemies.filter((e) => e.hp > 0).length} Gegner · ${s.shots.length} Geschosse · ${view.models.particleCount} Partikel` +
      (debug?.ai ? '\n' + s.enemies.map((e) => e.kind + ' ' + e.mode).join('\n') : '')
    elapsed = frames = 0
  }
  if (s.status !== 'playing') finish()
}
async function boot() {
  try {
    panel('Astralshooter', 'Systemstart', '<p>Flugdaten werden geladen …</p>', false)
    renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
    renderer.info.autoReset = false
    renderer.setSize(innerWidth, innerHeight, false)
    orbit = new Orbit(renderer)
    levels = await Promise.all((await registry()).map(loadLevel))
    sound.configure(cfg)
    vrAvailable = !!(await navigator.xr?.isSessionSupported('immersive-vr').catch(() => false))
    const id = query.get('level')
    if (testing || (debugging && id)) {
      const level = testing
        ? parseLevel(JSON.parse(sessionStorage.astralTest))
        : levels.find((l) => l.id === id)!
      begin(createState(level, 0))
    } else menu()
    renderer.xr.addEventListener('sessionend', leaveVR)
    renderer.setAnimationLoop(frame)
  } catch (e) {
    panel(
      'Start fehlgeschlagen',
      'Systemfehler',
      `<p>WebGL 2 und ein lokaler Webserver sind erforderlich.</p><p>${esc(String(e))}</p>`,
      false,
    )
    console.error(e)
  }
}
void boot()
