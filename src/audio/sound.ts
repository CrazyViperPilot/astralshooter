import { Vector3 } from 'three'
import { itemTypes } from '../core/types'
import type { FX, Settings, State } from '../core/types'
import type { World } from '../core/world'

type Point = { x: number; y: number; z: number }
type Layer = {
  wave?: OscillatorType
  pitch: number
  end: number
  seconds: number
  peak: number
  delay: number
  attack: number
}
type Bed = { pitch: OscillatorNode; low: OscillatorNode; color: BiquadFilterNode; gain: GainNode }
type Kit = {
  context: AudioContext
  master: GainNode
  music: GainNode
  sfx: GainNode
  ambient: GainNode
  score: GainNode
  room: GainNode
  reverb: ConvolverNode
  wet: GainNode
  noise: AudioBuffer
  station: Bed
  engine: Bed
  charge: OscillatorNode
  chargeGain: GainNode
  exhaust: GainNode
  exhaustFilter: BiquadFilterNode
  rocket: PannerNode
}

const limit = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value))
const hz = (note: number) => 440 * 2 ** ((note - 69) / 12)
const tone = (
  wave: OscillatorType,
  pitch: number,
  end: number,
  seconds: number,
  peak: number,
  delay = 0,
  attack = 0.012,
): Layer => ({ wave, pitch, end, seconds, peak, delay, attack })
const noise = (
  pitch: number,
  end: number,
  seconds: number,
  peak: number,
  delay = 0,
  attack = 0.008,
): Layer => ({ pitch, end, seconds, peak, delay, attack })
const floor = 0.0002
const bossKinds = new Set(['forge', 'queen', 'core', 'warden'])
const passiveModes = new Set(['patrol', 'investigate', 'search', 'stunned'])
const personal = new Set([
  'fire',
  'hurt',
  'shieldBreak',
  'boost',
  'lock',
  'pickup',
  'checkpoint',
  'won',
  'dead',
  'message',
])
const roomPresets: Record<string, [number, number, number]> = {
  dock: [37, 260, 0.32],
  transit: [33, 190, 0.2],
  storage: [31, 160, 0.24],
  reactor: [49, 390, 0.57],
  antenna: [55, 460, 0.33],
  workshop: [42, 350, 0.38],
  shaft: [26, 210, 0.46],
  excavator: [32, 490, 0.55],
  conveyor: [39, 420, 0.49],
  smelter: [36, 510, 0.63],
  turbine: [44, 565, 0.62],
  coolant: [52, 420, 0.35],
  cryo: [59, 780, 0.24],
  lab: [57, 580, 0.21],
  blackout: [27, 130, 0.25],
  assembly: [35, 510, 0.48],
  foundry: [30, 470, 0.57],
  server: [46, 640, 0.35],
  lattice: [49, 390, 0.32],
  singularity: [25, 690, 0.64],
  egress: [43, 320, 0.21],
  seal: [32, 210, 0.22],
  secret: [53, 390, 0.19],
}

// Layered envelopes in projectile order. The second layer contributes the
// material, exhaust or electrical transient that distinguishes weapon families.
const weapons: Layer[][] = [
  [tone('triangle', 950, 240, 0.125, 0.19), tone('sine', 1720, 660, 0.065, 0.045)],
  [
    tone('sawtooth', 240, 91, 0.21, 0.14),
    tone('sine', 510, 160, 0.26, 0.12, 0.02),
    noise(680, 240, 0.18, 0.07),
  ],
  [noise(1900, 280, 0.075, 0.19), tone('triangle', 118, 51, 0.085, 0.11)],
  [
    tone('sawtooth', 595, 113, 0.26, 0.13),
    tone('square', 680, 980, 0.14, 0.045),
    noise(3900, 940, 0.22, 0.09),
  ],
  [tone('triangle', 128, 39, 0.38, 0.2), tone('sawtooth', 360, 57, 0.41, 0.15), noise(1900, 330, 0.3, 0.17)],
  [tone('triangle', 142, 42, 0.27, 0.16), noise(980, 290, 0.34, 0.18)],
  [
    tone('triangle', 430, 170, 0.22, 0.095),
    tone('sine', 530, 920, 0.145, 0.08, 0.045),
    noise(1260, 360, 0.26, 0.16),
  ],
  [tone('square', 234, 117, 0.11, 0.11), noise(2050, 430, 0.18, 0.12), noise(1400, 500, 0.26, 0.13, 0.065)],
  [tone('sine', 106, 34, 0.52, 0.26), tone('sawtooth', 118, 53, 0.42, 0.11), noise(1100, 220, 0.51, 0.21)],
  [
    tone('triangle', 270, 98, 0.16, 0.15),
    noise(2700, 800, 0.12, 0.12),
    tone('sine', 870, 810, 0.13, 0.1, 0.145),
  ],
]
const blast = [
  tone('sine', 89, 29, 0.72, 0.29),
  noise(1600, 140, 0.62, 0.28),
  noise(3700, 180, 1.15, 0.12, 0.07, 0.06),
]
const impact = [
  noise(2700, 950, 0.11, 0.15),
  tone('triangle', 390, 180, 0.17, 0.082),
  tone('sine', 1345, 1200, 0.23, 0.052),
]
const electrical = [
  noise(4300, 320, 0.34, 0.17),
  tone('sawtooth', 290, 98, 0.27, 0.12),
  tone('triangle', 625, 115, 0.45, 0.075),
]

function chime(notes: number[], peak = 0.105, spacing = 0.095) {
  return notes.map((note, i) => tone('sine', hz(note), hz(note), 0.27 + i * 0.025, peak, i * spacing, 0.016))
}

function setPosition(panner: PannerNode, p: Point, time: number) {
  panner.positionX.setTargetAtTime(p.x, time, 0.025)
  panner.positionY.setTargetAtTime(p.y, time, 0.025)
  panner.positionZ.setTargetAtTime(p.z, time, 0.025)
}

function panner(context: AudioContext) {
  const node = context.createPanner()
  node.panningModel = 'HRTF'
  node.distanceModel = 'inverse'
  node.refDistance = 3.5
  node.maxDistance = 110
  node.rolloffFactor = 1.12
  return node
}

function noiseBuffer(context: AudioContext, seconds: number, channels = 1) {
  const buffer = context.createBuffer(channels, Math.floor(context.sampleRate * seconds), context.sampleRate)
  let random = 0x726af1
  for (let channel = 0; channel < channels; channel++) {
    const samples = buffer.getChannelData(channel)
    let last = 0
    for (let i = 0; i < samples.length; i++) {
      random = (Math.imul(random, 1664525) + 1013904223) >>> 0
      last = (random / 0x80000000 - 1) * 0.78 + last * 0.22
      samples[i] = channels === 1 ? last : last * (1 - i / samples.length) ** 2.8
    }
  }
  return buffer
}

function loop(context: AudioContext, buffer: AudioBuffer, node: AudioNode) {
  const source = context.createBufferSource()
  source.buffer = buffer
  source.loop = true
  source.connect(node)
  source.start()
}

function bed(context: AudioContext, buffer: AudioBuffer, output: AudioNode, wave: OscillatorType): Bed {
  const pitch = context.createOscillator(),
    low = context.createOscillator()
  const frequencyMix = context.createGain(),
    airMix = context.createGain()
  const color = context.createBiquadFilter(),
    gain = context.createGain()
  pitch.type = wave
  low.type = 'sine'
  pitch.frequency.value = 38
  low.frequency.value = 24
  frequencyMix.gain.value = 0.17
  airMix.gain.value = 0.27
  color.type = 'lowpass'
  color.frequency.value = 260
  color.Q.value = 0.65
  gain.gain.value = 0
  pitch.connect(frequencyMix)
  low.connect(frequencyMix)
  frequencyMix.connect(color)
  loop(context, buffer, airMix)
  airMix.connect(color)
  color.connect(gain)
  gain.connect(output)
  pitch.start()
  low.start()
  return { pitch, low, color, gain }
}

function createKit(): Kit {
  const context = new AudioContext()
  const master = context.createGain(),
    music = context.createGain(),
    sfx = context.createGain(),
    ambient = context.createGain()
  const score = context.createGain(),
    room = context.createGain(),
    reverb = context.createConvolver(),
    wet = context.createGain()
  const limiter = context.createDynamicsCompressor()
  limiter.threshold.value = -12
  limiter.knee.value = 5
  limiter.ratio.value = 16
  limiter.attack.value = 0.004
  limiter.release.value = 0.19
  reverb.buffer = noiseBuffer(context, 1.75, 2)
  wet.gain.value = 0.36
  score.gain.value = room.gain.value = 0
  score.connect(music)
  room.connect(ambient)
  reverb.connect(wet)
  wet.connect(sfx)
  music.connect(master)
  sfx.connect(master)
  ambient.connect(master)
  master.connect(limiter)
  limiter.connect(context.destination)

  const buffer = noiseBuffer(context, 2)
  const station = bed(context, buffer, room, 'triangle')
  const engine = bed(context, buffer, sfx, 'triangle')
  const charge = context.createOscillator(),
    chargeGain = context.createGain()
  charge.type = 'triangle'
  charge.frequency.value = 100
  chargeGain.gain.value = 0
  charge.connect(chargeGain)
  chargeGain.connect(sfx)
  charge.start()
  const exhaust = context.createGain(),
    exhaustFilter = context.createBiquadFilter(),
    rocket = panner(context)
  exhaust.gain.value = 0
  exhaustFilter.type = 'bandpass'
  exhaustFilter.Q.value = 0.9
  exhaustFilter.frequency.value = 720
  loop(context, buffer, exhaustFilter)
  exhaustFilter.connect(exhaust)
  exhaust.connect(rocket)
  rocket.connect(sfx)
  return {
    context,
    master,
    music,
    sfx,
    ambient,
    score,
    room,
    reverb,
    wet,
    noise: buffer,
    station,
    engine,
    charge,
    chargeGain,
    exhaust,
    exhaustFilter,
    rocket,
  }
}

export class Sound {
  private kit?: Kit
  private settings?: Settings
  private readonly heard = new WeakSet<FX>()
  private readonly cooldowns = new Map<string, number>()
  private readonly look = new Vector3()
  private readonly top = new Vector3()
  private voices = 0
  private intensity = 0
  private boss = 0
  private nextBeat = 0
  private beat = 0
  private echo = 0.12
  private boost = 0
  private lastTime = 0
  private level = ''

  start(): void {
    if (typeof window === 'undefined' || !window.AudioContext) return
    if (!this.kit) {
      this.kit = createKit()
      this.setVolumes()
    }
    if (this.kit.context.state === 'suspended') void this.kit.context.resume().catch(() => undefined)
  }

  configure(options: Settings): void {
    this.settings = options
    this.setVolumes()
  }

  private setVolumes() {
    if (!this.kit) return
    const { context, master, music, sfx, ambient } = this.kit
    const o = this.settings
    const volumes: [GainNode, number][] = [
      [master, o?.master ?? 0.8],
      [music, o?.music ?? 0.45],
      [sfx, o?.sfx ?? 0.8],
      [ambient, o?.ambient ?? 0.45],
    ]
    for (const [node, value] of volumes) node.gain.setTargetAtTime(limit(value), context.currentTime, 0.08)
  }

  menu(): void {
    this.start()
    this.play(chime([67, 74], 0.075, 0.045))
  }

  /** Funkknacken und ein Murmeln in der Tonlage des Sprechers. Ohne Tonhöhe nur ein kurzer Ton. */
  radio(pitch: number, seconds: number): void {
    if (!this.kit || this.kit.context.state !== 'running') return
    if (!pitch) {
      this.play(chime([72, 79], 0.05, 0.05))
      return
    }
    this.play([noise(2600, 1500, 0.07, 0.05), noise(3400, 900, 0.045, 0.035, 0.05)])
    const { context, sfx } = this.kit
    // Eine einzige Stimme mit Hüllkurve, damit der Funk dem Gefecht keine Klänge wegnimmt.
    const voice = context.createOscillator()
    const mouth = context.createGain()
    const low = pitch < 80
    voice.type = low ? 'sawtooth' : 'triangle'
    mouth.gain.value = 0
    let at = context.currentTime + 0.12
    const end = at + Math.min(4, seconds)
    for (let i = 0; at < end; i++) {
      // Goldener Schnitt statt Zufall: unregelmäßig, aber gleichmäßig verteilt.
      const sway = (i * 0.618) % 1
      voice.frequency.setTargetAtTime(pitch * (0.88 + sway * 0.26), at, 0.02)
      mouth.gain.setTargetAtTime(low ? 0.075 : 0.05, at, 0.012)
      mouth.gain.setTargetAtTime(0, at + 0.055 + sway * 0.04, 0.02)
      at += 0.12 + sway * 0.09
    }
    voice.connect(mouth)
    mouth.connect(sfx)
    voice.onended = () => mouth.disconnect()
    voice.start()
    voice.stop(at + 0.2)
  }

  pause(): void {
    if (!this.kit) return
    const kit = this.kit
    const now = kit.context.currentTime
    for (const node of [kit.score, kit.room, kit.engine.gain, kit.exhaust, kit.chargeGain])
      node.gain.setTargetAtTime(0, now, 0.05)
    this.nextBeat = 0
  }

  update(s: State, world: World, dt: number, head?: import('three').PerspectiveCamera): void {
    const kit = this.kit
    if (!kit || kit.context.state !== 'running') return
    const now = kit.context.currentTime
    const playing = s.status === 'playing'
    if (this.level !== s.level.id || s.time < this.lastTime) {
      this.level = s.level.id
      this.nextBeat = 0
      this.beat = 0
      this.intensity = this.boss = this.boost = 0
      this.cooldowns.clear()
    }
    this.lastTime = s.time
    this.listener(s, kit.context.listener, now, head)
    const chamber = world.room(s.player.p)
    const [pitch, color, rumble] = roomPresets[chamber?.sound ?? 'transit'] ?? roomPresets.transit
    const dimensions = chamber?.size ?? [8, 8, 8]
    const volume = dimensions[0] * dimensions[1] * dimensions[2]
    this.echo = 0.07 + limit((Math.cbrt(volume) - 10) / 35) * 0.52
    kit.room.gain.setTargetAtTime(playing ? 0.75 : 0, now, 0.24)
    kit.station.pitch.frequency.setTargetAtTime(pitch, now, 0.75)
    kit.station.low.frequency.setTargetAtTime(pitch * 0.73, now, 1)
    kit.station.color.frequency.setTargetAtTime(color, now, 0.5)
    kit.station.gain.gain.setTargetAtTime(rumble, now, 0.55)

    for (const event of s.events) {
      if (this.heard.has(event)) continue
      this.heard.add(event)
      this.event(event, s, world)
    }
    this.propulsion(s, world, dt)
    this.threats(s, world, dt)
    kit.score.gain.setTargetAtTime(playing ? 0.78 : 0, now, 0.27)
    if (playing) {
      this.warnings(s, now)
      this.music(now)
    } else this.nextBeat = 0
  }

  private listener(s: State, listener: AudioListener, now: number, head?: import('three').PerspectiveCamera) {
    const p = s.player.p
    if (head) {
      head.getWorldDirection(this.look)
      this.top.setFromMatrixColumn(head.matrixWorld, 1).normalize()
    } else {
      this.look.set(0, 0, -1).applyQuaternion(s.player.q)
      this.top.set(0, 1, 0).applyQuaternion(s.player.q)
    }
    listener.positionX.setTargetAtTime(p.x, now, 0.025)
    listener.positionY.setTargetAtTime(p.y, now, 0.025)
    listener.positionZ.setTargetAtTime(p.z, now, 0.025)
    listener.forwardX.setValueAtTime(this.look.x, now)
    listener.forwardY.setValueAtTime(this.look.y, now)
    listener.forwardZ.setValueAtTime(this.look.z, now)
    listener.upX.setValueAtTime(this.top.x, now)
    listener.upY.setValueAtTime(this.top.y, now)
    listener.upZ.setValueAtTime(this.top.z, now)
  }

  private propulsion(s: State, world: World, dt: number) {
    const { context, engine, charge, chargeGain, exhaust, exhaustFilter, rocket } = this.kit!
    const now = context.currentTime
    const flying = s.status === 'playing'
    const speed = limit(s.player.v.length() / 36)
    this.boost = Math.max(0, this.boost - dt * 0.64)
    const thrust = Math.max(speed, this.boost)
    engine.pitch.frequency.setTargetAtTime(37 + 59 * thrust, now, 0.09)
    engine.low.frequency.setTargetAtTime(28 + 28 * speed, now, 0.11)
    engine.color.frequency.setTargetAtTime(175 + 620 * thrust + this.boost * 420, now, 0.12)
    engine.gain.gain.setTargetAtTime(flying ? 0.21 + speed * 0.42 + this.boost * 0.28 : 0, now, 0.08)
    charge.frequency.setTargetAtTime(125 + 495 * s.player.charge ** 1.35, now, 0.055)
    chargeGain.gain.setTargetAtTime(
      flying && s.player.charge > 0 ? 0.032 + s.player.charge * 0.048 : 0,
      now,
      0.042,
    )

    let nearest: State['shots'][number] | undefined
    let range = 75 ** 2
    for (const shot of s.shots) {
      if (shot.type < 5 || shot.type > 8) continue
      const distance = shot.p.distanceToSquared(s.player.p)
      if (distance < range) {
        range = distance
        nearest = shot
      }
    }
    if (nearest && flying) {
      const blocked = !world.clear(s.player.p, nearest.p, s.doors)
      setPosition(rocket, nearest.p, now)
      exhaustFilter.frequency.setTargetAtTime(blocked ? 270 : nearest.type === 8 ? 460 : 880, now, 0.1)
      exhaust.gain.setTargetAtTime(blocked ? 0.085 : 0.19, now, 0.06)
    } else exhaust.gain.setTargetAtTime(0, now, 0.06)
  }

  private threats(s: State, world: World, dt: number) {
    const now = this.kit!.context.currentTime
    let danger = 0
    let boss = 0
    let audible: State['enemies'][number] | undefined
    let nearest = 38 ** 2
    for (const enemy of s.enemies) {
      if (enemy.hp <= 0) continue
      const distanceSq = enemy.p.distanceToSquared(s.player.p)
      if (distanceSq > 66 ** 2) continue
      const distance = Math.sqrt(distanceSq)
      const active = !passiveModes.has(enemy.mode)
      const visible = world.clear(s.player.p, enemy.p, s.doors)
      const closeness = 1 - distance / 66
      danger += closeness * (active ? 0.53 : 0.16) * (visible ? 1 : 0.22)
      if (bossKinds.has(enemy.kind) && active)
        boss = Math.max(boss, (visible ? 0.95 : 0.49) * (0.65 + closeness * 0.35))
      if ((!audible || nearest > distanceSq) && distanceSq < 38 ** 2 && enemy.v.lengthSq() > 5) {
        nearest = distanceSq
        audible = enemy
      }
    }
    if (audible && this.ready('motor', now, 0.36)) {
      const blocked = !world.clear(s.player.p, audible.p, s.doors)
      const pitch = bossKinds.has(audible.kind) ? 73 : 110 + audible.v.length() * 6
      this.play(
        [tone('triangle', pitch, pitch * 0.86, 0.3, 0.145, 0, 0.08), noise(380, 185, 0.3, 0.075, 0, 0.09)],
        audible.p,
        blocked,
      )
    }
    const pressure = s.level.escape && s.escape > 0 ? 0.83 : s.player.hull < 30 ? 0.53 : 0
    const target = Math.max(pressure, limit(danger), boss)
    this.intensity += (target - this.intensity) * (1 - Math.exp(-dt * (target > this.intensity ? 2 : 0.55)))
    this.boss += (boss - this.boss) * (1 - Math.exp(-dt * 1.4))
  }

  private ready(key: string, time: number, gap: number) {
    if ((this.cooldowns.get(key) ?? -Infinity) > time) return false
    this.cooldowns.set(key, time + gap)
    return true
  }

  private warnings(s: State, now: number) {
    if (s.escape > 0 && s.escape < 11 && this.ready('escape', now, s.escape < 5 ? 0.52 : 1)) {
      this.play([tone('square', 785, 765, 0.105, 0.062), tone('triangle', 587, 587, 0.15, 0.1, 0.14)])
    } else if (s.player.hull < 26 && this.ready('hull', now, 1.7)) {
      this.play([tone('triangle', 392, 382, 0.21, 0.115), tone('triangle', 262, 251, 0.28, 0.105, 0.22)])
    } else if (s.player.shield === 0 && this.ready('shield', now, 3.5)) {
      this.play([tone('sine', 244, 191, 0.19, 0.092)])
    }
  }

  private event(event: FX, s: State, world: World) {
    const now = this.kit!.context.currentTime
    const type = event.type
    const item = itemTypes[event.id ?? -1]
    const variant = event.id ?? 0
    const p = personal.has(type) ? undefined : event.p
    if (p && p.distanceToSquared(s.player.p) > 105 ** 2) return
    if (type === 'hurt' && !this.ready('hurt', now, 0.16)) return
    if ((type === 'impact' || type === 'hit') && !this.ready(type, now, 0.035)) return
    if (type === 'boost') this.boost = 1
    let layers: Layer[]
    switch (type) {
      case 'fire':
        layers = weapons[variant] ?? weapons[0]
        break
      case 'enemyFire':
        layers = (weapons[variant] ?? weapons[0]).map((layer) => ({
          ...layer,
          peak: layer.peak * 0.7,
          pitch: layer.pitch * 0.75,
        }))
        break
      case 'impact':
        layers = impact
        break
      case 'hit':
        layers = [noise(1720, 510, 0.13, 0.15), tone('triangle', 252, 97, 0.18, 0.11)]
        break
      case 'explosion':
        layers = blast
        break
      case 'death':
        layers =
          variant >= 8
            ? [...blast, tone('sawtooth', 91, 24, 1.35, 0.185), noise(760, 145, 0.8, 0.16, 0.27)]
            : blast
        break
      case 'lock':
        layers = chime([82, 87], 0.095, 0.08)
        break
      case 'charge':
        layers = [tone('sine', 174, 520, 0.44, 0.105, 0, 0.045), noise(920, 1800, 0.26, 0.055, 0.05, 0.07)]
        break
      case 'arc':
        layers = electrical
        break
      case 'hurt':
        layers =
          s.player.shield > 0
            ? [noise(5700, 460, 0.21, 0.15), tone('triangle', 470, 160, 0.33, 0.105)]
            : [noise(1020, 170, 0.28, 0.13), tone('sine', 125, 43, 0.32, 0.19)]
        break
      case 'shieldBreak':
        layers = [...electrical, tone('triangle', 700, 41, 0.67, 0.18, 0.1)]
        break
      case 'door':
        layers = [
          noise(560, 100, 0.55, 0.22, 0, 0.08),
          tone('triangle', 95, 78, 0.51, 0.14, 0, 0.1),
          ...impact.map((layer) => ({ ...layer, delay: 0.44, peak: layer.peak * 0.52 })),
        ]
        break
      case 'terminal':
        layers =
          item === 'machine'
            ? [noise(330, 185, 0.68, 0.18), tone('triangle', 44, 105, 0.71, 0.18, 0.06, 0.12)]
            : chime([69, 76], 0.105, 0.076)
        break
      case 'pickup':
        layers =
          item === 'upgrade' || item === 'rockets' || item === 'ammo'
            ? chime([52, 64, 71, 76], 0.12, 0.071)
            : chime([67, 72, 81])
        break
      case 'boost':
        layers = [noise(320, 1600, 0.47, 0.24, 0, 0.07), tone('sawtooth', 49, 104, 0.42, 0.13, 0.03, 0.04)]
        break
      case 'checkpoint':
        layers = chime([55, 62, 67, 71], 0.13)
        break
      case 'won':
        layers = [
          ...chime([50, 57, 62, 65, 69, 74], 0.13, 0.13),
          tone('triangle', 73, 73, 1.3, 0.14, 0, 0.12),
        ]
        break
      case 'dead':
        layers = [
          tone('sawtooth', 151, 34, 1.25, 0.16, 0, 0.045),
          noise(1450, 165, 0.85, 0.21),
          ...chime([49, 46, 38], 0.077, 0.22),
        ]
        break
      case 'alarm':
        layers = [
          tone('square', 415, 460, 0.22, 0.081),
          tone('triangle', 550, 460, 0.25, 0.16, 0.24),
          tone('square', 415, 460, 0.22, 0.081, 0.52),
        ]
        break
      case 'message':
        if (
          s.events.some((other) => other !== event && (other.type === 'terminal' || other.type === 'pickup'))
        )
          return
        layers = chime([65], 0.055)
        break
      default:
        return
    }
    this.play(layers, p, p ? !world.clear(s.player.p, p, s.doors) : false)
  }

  private music(now: number) {
    if (this.nextBeat < now - 0.2) this.nextBeat = now + 0.025
    const tempo = 84 + this.intensity * 23 + this.boss * 8
    for (let n = 0; n < 3 && this.nextBeat < now + 0.11; n++) {
      const length = 60 / tempo / 4
      const step = this.beat % 16
      const measure = Math.floor(this.beat / 16) % 8
      const root = [38, 38, 34, 36, 38, 41, 34, 37][measure]
      const intensity = this.intensity
      const boss = this.boss
      const layers: Layer[] = []
      if (step === 0) {
        const pad = [0, 7, 15, measure % 4 === 3 ? 18 : 22]
        for (const note of pad)
          layers.push(
            tone(
              note === 0 ? 'sine' : 'triangle',
              hz(root + note),
              hz(root + note) * 1.002,
              length * 18,
              0.058 + boss * 0.016,
              0,
              0.38,
            ),
          )
      }
      if ([0, 5, 8, 12, 14].includes(step)) {
        const note = step === 12 ? 7 : step === 14 ? 12 : 0
        layers.push(
          tone(
            'triangle',
            hz(root + note),
            hz(root + note) * 0.988,
            length * 2.6,
            0.055 + 0.105 * intensity,
            0,
            0.027,
          ),
        )
      }
      if ([0, 8].includes(step) || (intensity > 0.5 && [6, 11, 14].includes(step))) {
        layers.push(tone('sine', 118, 38, 0.22, 0.05 + intensity * 0.22, 0, 0.006))
      }
      if (step === 4 || step === 12) {
        layers.push(
          noise(1940, 510, 0.19, 0.033 + intensity * 0.115),
          tone('triangle', 176, 88, 0.22, intensity * 0.09 + 0.015),
        )
      }
      if (step % 2 === 1)
        layers.push(noise(6300, 3500, step % 4 === 3 ? 0.11 : 0.04, 0.013 + intensity * 0.056))
      if (step % 4 === 2 || (step === 15 && intensity > 0.35)) {
        const note = [12, 19, 22, 15, 17, 24, 15, 19][(this.beat >> 1) % 8]
        layers.push(
          tone(
            boss > 0.6 ? 'sawtooth' : 'triangle',
            hz(root + note),
            hz(root + note) * 1.005,
            length * 1.5,
            0.033 + intensity * 0.042,
            0,
            0.02,
          ),
        )
      }
      if (boss > 0.15 && [3, 7, 10, 15].includes(step)) {
        layers.push(
          noise(1230, 340, 0.24, 0.12 * boss),
          tone('sawtooth', hz(root - 1), hz(root - 13), 0.28, 0.073 * boss),
        )
      }
      this.play(layers, undefined, false, this.kit!.score, this.nextBeat)
      this.beat++
      this.nextBeat += length
    }
  }

  private play(layers: Layer[], p?: Point, blocked = false, output?: GainNode, start?: number) {
    const kit = this.kit
    if (!kit || !layers.length || this.voices + layers.length > 72) return
    const { context } = kit
    const now = Math.max(context.currentTime, start ?? 0)
    let sink: AudioNode = output ?? kit.sfx
    let cleanup = () => {}
    if (p) {
      const spatial = panner(context),
        filter = context.createBiquadFilter(),
        wet = context.createGain()
      spatial.positionX.value = p.x
      spatial.positionY.value = p.y
      spatial.positionZ.value = p.z
      filter.type = 'lowpass'
      filter.frequency.value = blocked ? 605 : 18000
      wet.gain.value = this.echo * (blocked ? 1.15 : 1)
      filter.connect(spatial)
      spatial.connect(sink)
      spatial.connect(wet)
      wet.connect(kit.reverb)
      if (blocked) {
        const muffled = context.createGain()
        muffled.gain.value = 0.55
        spatial.disconnect(sink)
        spatial.connect(muffled)
        muffled.connect(sink)
        cleanup = () => muffled.disconnect()
      }
      sink = filter
      const disconnect = cleanup
      cleanup = () => {
        filter.disconnect()
        spatial.disconnect()
        wet.disconnect()
        disconnect()
      }
    }
    let remaining = layers.length
    this.voices += remaining
    for (const layer of layers) {
      const t = now + layer.delay,
        finish = t + layer.seconds
      const gain = context.createGain()
      gain.gain.setValueAtTime(floor, t)
      gain.gain.exponentialRampToValueAtTime(Math.max(floor, layer.peak), t + layer.attack)
      gain.gain.exponentialRampToValueAtTime(floor, finish)
      gain.connect(sink)
      let source: AudioScheduledSourceNode
      let filter: BiquadFilterNode | undefined
      if (layer.wave) {
        const oscillator = context.createOscillator()
        oscillator.type = layer.wave
        oscillator.frequency.setValueAtTime(layer.pitch, t)
        oscillator.frequency.exponentialRampToValueAtTime(layer.end, finish)
        oscillator.connect(gain)
        source = oscillator
        oscillator.start(t)
      } else {
        const player = context.createBufferSource()
        player.buffer = kit.noise
        filter = context.createBiquadFilter()
        filter.type = 'bandpass'
        filter.Q.value = 0.62
        filter.frequency.setValueAtTime(layer.pitch, t)
        filter.frequency.exponentialRampToValueAtTime(layer.end, finish)
        player.connect(filter)
        filter.connect(gain)
        source = player
        player.start(t, (this.voices % 37) * 0.017)
      }
      source.onended = () => {
        source.disconnect()
        filter?.disconnect()
        gain.disconnect()
        this.voices--
        if (--remaining === 0) cleanup()
      }
      source.stop(finish + 0.025)
    }
  }
}
