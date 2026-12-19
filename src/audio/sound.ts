import type { State, Settings, FX } from '../core/types'
import type { World } from '../core/world'

type AudioKit = { context: AudioContext; master: GainNode; music: GainNode; sfx: GainNode; ambient: GainNode }
const heavyZones = new Set(['reactor', 'smelter', 'turbine', 'assembly', 'foundry', 'conveyor', 'excavator', 'lattice', 'singularity', 'server'])
const quietZones = new Set(['cryo', 'lab', 'secret', 'blackout', 'egress'])

/** Prozeduraler Synthesizer: sämtliche Klänge werden lokal im Browser erzeugt. */
export class Sound {
  private kit?: AudioKit
  private settings?: Settings
  private musicClock = 0
  private beat = 0
  private ambientClock = 0
  private readonly heard = new WeakSet<FX>()
  private musicLevel = 0
  private disposed = false

  start(): void {
    if (this.disposed || typeof window === 'undefined' || !window.AudioContext) return
    if (!this.kit) {
      const context = new AudioContext()
      const master = context.createGain(), music = context.createGain(), sfx = context.createGain(), ambient = context.createGain()
      music.connect(master); sfx.connect(master); ambient.connect(master); master.connect(context.destination)
      this.kit = { context, master, music, sfx, ambient }
      this.configure(this.settings ?? { master: .8, music: .45, sfx: .8, ambient: .45 } as Settings)
    }
    if (this.kit.context.state === 'suspended') void this.kit.context.resume()
  }

  configure(options: Settings): void {
    this.settings = options
    if (!this.kit) return
    const now = this.kit.context.currentTime
    for (const [node, value] of [[this.kit.master, options.master], [this.kit.music, options.music], [this.kit.sfx, options.sfx], [this.kit.ambient, options.ambient]] as const) {
      node.gain.setTargetAtTime(Math.max(0, Math.min(1, value ?? .5)), now, .08)
    }
  }

  menu(): void { this.start(); this.tone(660, .055, 'sine', .12, this.kit?.sfx) }
  pause(): void {
    if (!this.kit) return
    const now = this.kit.context.currentTime
    this.kit.music.gain.setTargetAtTime(0, now, .08)
    if (this.kit.context.state === 'suspended') void this.kit.context.resume()
  }

  update(s: State, world: World, dt: number): void {
    if (!this.kit || this.disposed) return
    const { context } = this.kit
    if (context.state === 'suspended') void context.resume()
    this.setListener(s)
    const room = world.room(s.player.p)
    const soundZone = room?.sound ?? 'transit'
    const ambientTarget = heavyZones.has(soundZone) ? .16 : quietZones.has(soundZone) ? .045 : .09
    this.ambientClock += dt
    if (this.ambientClock > 5.8) { this.ambientClock = 0; this.ambientBed(ambientTarget, this.zonePitch(soundZone)) }
    for (const event of s.events) if (!this.heard.has(event)) { this.heard.add(event); this.playEvent(event, s, world) }

    const danger = Math.max(s.enemies.filter(e => e.hp > 0).length / 5, s.enemies.some(e => e.kind === 'queen' || e.kind === 'core') ? .9 : 0, s.player.hull < 30 ? .75 : 0)
    const target = s.status === 'playing' ? Math.min(1, danger) : 0
    this.musicLevel += (target - this.musicLevel) * Math.min(1, dt * .7)
    const gain = this.kit.music.gain
    gain.setTargetAtTime((this.settings?.music ?? .5) * (s.status === 'playing' ? .36 : 0), context.currentTime, .35)
    this.musicClock += dt
    if (this.musicClock > (this.musicLevel > .55 ? .32 : .62)) {
      this.musicClock = 0; this.musicStep(this.musicLevel, s.time)
    }
  }

  private setListener(s: State): void {
    const k = this.kit!, listener = k.context.listener, p = s.player.p, forward = { x: 0, y: 0, z: -1 }, up = { x: 0, y: 1, z: 0 }
    const f = forward, u = up
    // Three.js Quaternion stores the listener orientation; rotate canonical -Z and +Y.
    const q = s.player.q
    const rotate = (v: typeof f) => ({ x: v.x + 2 * (q.w * (q.y * v.z - q.z * v.y) + q.y * (q.x * v.y - q.y * v.x) - q.z * (q.z * v.x - q.x * v.z)), y: v.y + 2 * (q.w * (q.z * v.x - q.x * v.z) + q.z * (q.x * v.y - q.y * v.x) - q.x * (q.y * v.z - q.z * v.y)), z: v.z + 2 * (q.w * (q.x * v.y - q.y * v.x) + q.x * (q.z * v.x - q.x * v.z) - q.y * (q.x * v.y - q.y * v.x)) })
    const look = rotate(f), top = rotate(u)
    if (listener.positionX) { listener.positionX.setTargetAtTime(p.x, k.context.currentTime, .04); listener.positionY.setTargetAtTime(p.y, k.context.currentTime, .04); listener.positionZ.setTargetAtTime(p.z, k.context.currentTime, .04) }
    else listener.setPosition(p.x, p.y, p.z)
    if (listener.forwardX) { listener.forwardX.setValueAtTime(look.x, k.context.currentTime); listener.forwardY.setValueAtTime(look.y, k.context.currentTime); listener.forwardZ.setValueAtTime(look.z, k.context.currentTime); listener.upX.setValueAtTime(top.x, k.context.currentTime); listener.upY.setValueAtTime(top.y, k.context.currentTime); listener.upZ.setValueAtTime(top.z, k.context.currentTime) }
    else listener.setOrientation(look.x, look.y, look.z, top.x, top.y, top.z)
  }

  private playEvent(event: FX, s: State, world: World): void {
    const p = event.p, type = event.type, weapon = event.id ?? 0
    const recipes: Record<string, [number, number, OscillatorType, number]> = {
      fire: [[110, 180, 260, 390, 520][weapon % 5], .11, weapon === 2 ? 'sawtooth' : 'triangle', .17], enemyFire: [170, .13, 'square', .08], impact: [92, .16, 'triangle', .2], explosion: [52, .75, 'sawtooth', .27], death: [62, .8, 'triangle', .26], lock: [760, .09, 'sine', .11], charge: [440, .22, 'sine', .1], arc: [360, .24, 'sawtooth', .14], hit: [210, .08, 'square', .1], hurt: [74, .3, 'sawtooth', .18], shieldBreak: [122, .65, 'sawtooth', .22], door: [98, .5, 'triangle', .16], terminal: [580, .12, 'sine', .12], pickup: [880, .22, 'sine', .13], boost: [68, .4, 'sawtooth', .11], checkpoint: [520, .42, 'sine', .14], won: [660, .8, 'triangle', .2], dead: [48, .9, 'sawtooth', .2], alarm: [430, .4, 'square', .12], message: [500, .07, 'sine', .06] }
    const recipe = recipes[type]
    if (recipe) this.tone(recipe[0], recipe[1], recipe[2], recipe[3], this.kit!.sfx, p, p && !world.clear(s.player.p, p, s.doors))
  }

  private tone(freq: number, duration: number, wave: OscillatorType, volume: number, bus?: GainNode, p?: { x: number; y: number; z: number }, muffled = false): void {
    if (!this.kit) return
    const { context } = this.kit, t = context.currentTime
    const osc = context.createOscillator(), amp = context.createGain(), filter = context.createBiquadFilter()
    osc.type = wave; osc.frequency.setValueAtTime(freq, t); osc.frequency.exponentialRampToValueAtTime(Math.max(24, freq * .48), t + duration)
    filter.type = 'lowpass'; filter.frequency.value = Math.max(400, freq * 5)
    amp.gain.setValueAtTime(.0001, t); amp.gain.exponentialRampToValueAtTime(volume, t + .012); amp.gain.exponentialRampToValueAtTime(.0001, t + duration)
    osc.connect(filter); filter.connect(amp)
    if (p) {
      const pan = context.createPanner(); pan.panningModel = 'HRTF'; pan.distanceModel = 'inverse'; pan.refDistance = 3; pan.maxDistance = 90; pan.rolloffFactor = 1.15
      if (pan.positionX) { pan.positionX.value = p.x; pan.positionY.value = p.y; pan.positionZ.value = p.z } else pan.setPosition(p.x, p.y, p.z)
      if (muffled) { const muffler = context.createBiquadFilter(); muffler.type = 'lowpass'; muffler.frequency.value = 620; amp.connect(muffler); muffler.connect(pan) } else amp.connect(pan)
      pan.connect(bus ?? this.kit.sfx)
    } else amp.connect(bus ?? this.kit.sfx)
    osc.start(t); osc.stop(t + duration + .03)
  }

  private ambientBed(volume: number, root: number): void {
    this.tone(root, 3.8, 'sine', volume, this.kit?.ambient)
    this.tone(root * 1.497, 2.8, 'triangle', volume * .28, this.kit?.ambient)
  }
  private zonePitch(zone: string): number {
    const pitches: Record<string, number> = { dock: 38, transit: 34, storage: 31, reactor: 48, antenna: 56, workshop: 42, shaft: 28, excavator: 32, conveyor: 40, smelter: 36, turbine: 44, coolant: 52, cryo: 62, lab: 58, blackout: 27, assembly: 35, foundry: 30, server: 46, lattice: 50, singularity: 25, egress: 41, seal: 33, secret: 54 }
    return pitches[zone] ?? 34
  }
  private musicStep(intensity: number, time: number): void {
    this.beat++
    const scale = [0, 3, 5, 7, 10, 12, 15, 17], note = scale[(this.beat * 3 + Math.floor(time / 7)) % scale.length]
    const root = 55 * Math.pow(2, note / 12)
    this.tone(this.beat % 4 === 0 ? 42 : root, this.beat % 4 === 0 ? .19 : .28, this.beat % 4 === 0 ? 'sawtooth' : 'triangle', this.beat % 4 === 0 ? .19 : .07 + intensity * .1, this.kit?.music)
    if (intensity > .25 && this.beat % 2 === 0) this.tone(root * 2, .08, 'square', .045 + intensity * .045, this.kit?.music)
  }
}
