import './ui/style.css'
import './ui/hud.css'
import { NoToneMapping, WebGLRenderer } from 'three'
import { Sound } from './audio/sound'
import { createState, tick } from './core/game'
import { World } from './core/world'
import { Controls } from './core/input'
import { defaults, settings, put, get, read, restore, encode } from './core/storage'
import { advance, stats } from './core/campaign'
import type { State, Level } from './core/types'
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
  toast,
} from './ui/menu'
import { hud, updateHud } from './ui/hud'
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
  unlocked = Math.max(1, Number(get('progress')) || 1)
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
function pointer() {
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
  input.clear()
  sound.pause()
  document.exitPointerLock?.()
  hud.hidden = true
  meter.hidden = true
  toast('')
}
function dispose() {
  debug?.dispose()
  view?.dispose()
  starMap?.dispose()
  view = debug = starMap = undefined
}
function menu() {
  screen = 'home'
  stopFlight()
  dispose()
  renderer.toneMapping = NoToneMapping
  renderer.toneMappingExposure = 1
  renderer.setPixelRatio(Math.min(1, cfg.resolution))
  renderer.setSize(innerWidth, innerHeight, false)
  home(!!latest(), !cfg.master)
}
function play() {
  if (dirty) {
    dispose()
    view = new View(renderer, state, cfg)
    if (debugging) debug = new Debug(state, view)
    dirty = false
  }
  starMap?.dispose()
  starMap = undefined
  ui.innerHTML = ''
  shade.className = ''
  hud.hidden = false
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
    begin(saved)
    entry = encode(createState(level, saved.difficulty), unlocked)
  } catch {
    toast('Dieser Spielstand lässt sich nicht laden.')
  }
}
function pause() {
  screen = 'pause'
  stopFlight()
  const logs = state.items.filter((i) => (i.type === 'log' || i.type === 'rescue') && i.used).length
  panel(
    'Flug unterbrochen',
    state.level.name,
    button('resume', 'Fortsetzen', 'play', true) +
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
  panel(
    more ? 'Mission abgeschlossen' : 'Übertragung beendet',
    more ? state.level.name : testing ? 'Test erfolgreich' : 'Kampagne abgeschlossen',
    (!more && !testing
      ? '<p>Die Singularität verstummt. Aus den sechs Stationen melden sich die ersten Überlebenden. Falke 07 hat den Orbit erreicht.</p>'
      : '') +
      stats(state) +
      button(more ? 'next' : 'credits', more ? 'Nächste Mission' : 'Abspann', 'play', true) +
      button('home', 'Hauptmenü'),
    false,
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
    case 'result':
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
      begin(advance(state, levels))
      return
    case 'new':
    case 'level':
      selected = levels[k === 'new' ? 0 : Number(n)]
      screen = 'difficulty'
      difficulty(
        selected.name,
        (selected === levels[0]
          ? '2387. Eine Maschinenintelligenz kontrolliert die Bergbaustationen. Finde die Überlebenden und unterbrich das Signal. '
          : '') + selected.description,
      )
      return
    case 'start':
      begin(createState(selected, Number(n)))
      return
    case 'levels':
      screen = k
      panel(
        'Kampagne',
        'Levelauswahl',
        levels
          .map((l, i) =>
            button(
              'level-' + i,
              String(i + 1).padStart(2, '0') + '　' + esc(l.name) + (i >= unlocked ? ' · Gesperrt' : ''),
              '',
              false,
              i >= unlocked,
            ),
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
          state.items
            .filter((i) => (i.type === 'log' || i.type === 'rescue') && i.used)
            .map((i) => '<p>' + esc(i.text) + '</p>')
            .join(''),
      )
      return
    case 'credits':
      screen = k
      panel(
        'Astralshooter',
        'Abspann',
        '<p>Falke 07 kehrt zur Flotte zurück.</p><h3>Entwicklung</h3><p>CrazyViperPilot · Konzeption und Produktion<br>Codex · Programmierung, Grafik und Klang</p><h3>Technik</h3><p>Three.js · Web Audio · TypeScript · Vite</p><h3>Schriften</h3><p>Orbitron · Rajdhani · IBM Plex Mono</p>' +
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
  if (screen === 'flight') pause()
})
document.addEventListener('pointerlockchange', () => {
  // A browser may grant a pending request after the mission has ended.
  if (document.pointerLockElement === canvas && screen !== 'flight') document.exitPointerLock()
  if (!document.pointerLockElement && screen === 'flight') pause()
})
window.addEventListener('resize', () => {
  if (view) view.resize(cfg)
  else renderer?.setSize(innerWidth, innerHeight, false)
})
function frame(now: number) {
  requestAnimationFrame(frame)
  const delta = Math.max(0, (now - previous) / 1000)
  previous = now
  if (!view) {
    if (now - menuTime > (screen === 'home' ? 33 : 120)) {
      renderer.info.reset()
      orbit.draw(renderer, now * 0.001)
      menuTime = now
    }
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
  for (const event of s.events) {
    if (event.type === 'message' && event.text) toast(event.text, event.text.length > 50 ? 7000 : 2800)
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
    const id = query.get('level')
    if (testing || (debugging && id)) {
      const level = testing
        ? parseLevel(JSON.parse(sessionStorage.astralTest))
        : levels.find((l) => l.id === id)!
      begin(createState(level, 0))
    } else menu()
    requestAnimationFrame(frame)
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
