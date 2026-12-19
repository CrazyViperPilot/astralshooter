import { readFile, mkdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { Vector3 } from 'three'
import { createState, objectives, target, tick } from '../src/core/game'
import { advance } from '../src/core/campaign'
import { defaults, encode } from '../src/core/storage'
import { World } from '../src/core/world'
import type { Input, Level, State } from '../src/core/types'

const dt = 1 / 90
const difficulty = 0 // Einsteiger
const maxTicksPerLevel = Number(process.env.PILOT_MAX_TICKS ?? 32_400)
const campaign = JSON.parse(await readFile(resolve('public/levels/registry.json'), 'utf8')) as string[]
const registry = process.env.PILOT_LEVELS
  ? campaign.filter((id) => process.env.PILOT_LEVELS!.split(',').includes(id))
  : campaign
if (!registry.length) throw Error('Keine Mission im Testlauf')
const settings = { ...defaults(), accel: 42, inertia: 0.35, assist: true }
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n))

type LevelResult = {
  id: string
  name: string
  status: string
  ticks: number
  seconds: number
  kills: number
  score: number
  hull: number
  shield: number
  goals: number
  alive: number
  position: string
  reason?: string
}

function bestEnemy(s: State, world: World) {
  return s.enemies
    .filter((e) => e.hp > 0 && !e.cloaked && world.clear(s.player.p, e.p, s.doors))
    .map((e) => ({ e, distance: e.p.distanceToSquared(s.player.p) }))
    .filter((x) => x.distance < 72 ** 2)
    .sort((a, b) => Number(!!b.e.objective) - Number(!!a.e.objective) || a.distance - b.distance)[0]?.e
}

function pilotInput(s: State, world: World, frame: number): Input {
  const enemy = bestEnemy(s, world)
  const goal = target(s)
  const objectiveProp = s.items.find(
    (item) =>
      item.objective &&
      !item.used &&
      item.hp > 0 &&
      (item.type === 'factory' || item.type === 'barrel') &&
      item.p.distanceToSquared(goal) < 0.01,
  )
  const waypoint = world.route(s.player.p, goal, s.doors)
  const travel = waypoint.clone().sub(s.player.p)
  const distance = travel.length()

  // Proportional velocity guidance uses only the pilot's observable state and regular thrust axes.
  const desiredSpeed =
    s.escape > 0 ? Math.min(17, distance * 1.15) : Math.min(10, Math.max(0.25, distance * 0.72))
  const desiredVelocity = distance > 0.01 ? travel.multiplyScalar(desiredSpeed / distance) : new Vector3()
  const acceleration = desiredVelocity
    .sub(s.player.v)
    .clampLength(0, 42)
    .multiplyScalar(1 / 42)
  const localThrust = acceleration.applyQuaternion(s.player.q.clone().invert())
  const aim = enemy
    ? enemy.p.clone().sub(s.player.p)
    : objectiveProp
      ? objectiveProp.p.clone().sub(s.player.p)
      : waypoint.clone().sub(s.player.p)
  if (aim.lengthSq() < 1e-8) aim.set(0, 0, -1).applyQuaternion(s.player.q)
  const localAim = aim.normalize().applyQuaternion(s.player.q.clone().invert())
  const yawError = Math.atan2(localAim.x, -localAim.z)
  const pitchError = Math.atan2(localAim.y, Math.hypot(localAim.x, localAim.z))
  const canInteract = s.items.some(
    (item) =>
      item.objective &&
      !item.used &&
      ['terminal', 'machine', 'rescue', 'log', 'workshop', 'charger'].includes(item.type) &&
      item.p.distanceToSquared(goal) < 0.01,
  )
  const use = canInteract && s.player.p.distanceToSquared(goal) < 3.8 ** 2 && frame % 30 === 0
  return {
    x: localThrust.x,
    y: localThrust.y,
    z: -localThrust.z,
    yaw: clamp(yawError * 2.4, -0.055, 0.055),
    pitch: clamp(pitchError * 2.4, -0.055, 0.055),
    roll: 0,
    fire: !!enemy || (!!objectiveProp && world.clear(s.player.p, objectiveProp.p, s.doors)),
    alt: !!enemy && enemy.p.distanceToSquared(s.player.p) < 48 ** 2,
    boost: s.escape > 0 && distance > 12 && s.player.boost > 5,
    use, // use is sampled as an edge-triggered, ordinary interaction input by tick()
  }
}

let previous: State | undefined
async function flyLevel(id: string): Promise<LevelResult> {
  const level = JSON.parse(await readFile(resolve('public/levels', `${id}.json`), 'utf8')) as Level
  const s = previous?.level.next === level.id ? advance(previous, [level]) : createState(level, difficulty)
  previous = s
  const world = new World(level)
  let ticks = 0
  let previousHint = ''
  const saveDir = process.env.PILOT_SAVE_DIR
  const exit = s.items.find((item) => item.type === 'exit')
  let captured = false
  for (; ticks < maxTicksPerLevel && s.status === 'playing'; ticks++) {
    if (saveDir && !captured && exit && s.player.p.distanceTo(exit.p) < 3.45 && !objectives(s).length) {
      await mkdir(saveDir, { recursive: true })
      await writeFile(resolve(saveDir, id + '.json'), encode(s, campaign.indexOf(id) + 1))
      captured = true
    }
    const input = pilotInput(s, world, ticks)
    tick(s, world, input, settings, dt)
    if (s.hint && s.hint !== previousHint) previousHint = s.hint
    if (ticks > 0 && ticks % 9_000 === 0) {
      const goal = target(s),
        next = world.route(s.player.p, goal, s.doors)
      console.log(
        `  ${id}: ${Math.round(ticks * dt)}s · pos ${s.player.p
          .toArray()
          .map((n) => n.toFixed(0))
          .join(', ')} · v ${s.player.v
          .toArray()
          .map((n) => n.toFixed(1))
          .join(', ')} · Ziel ${goal
          .toArray()
          .map((n) => n.toFixed(0))
          .join(', ')} · Route ${next
          .toArray()
          .map((n) => n.toFixed(0))
          .join(
            ', ',
          )} · ${objectives(s).length} Ziele · Rumpf ${Math.round(s.player.hull)} · Gegner ${s.enemies.filter((e) => e.hp > 0).length}`,
      )
    }
    // The game shell consumes events after each rendered frame. Avoid retaining the flight log in memory.
    s.events.length = 0
  }
  let reason: string | undefined
  if (s.status === 'playing')
    reason = `Zeitlimit: ${maxTicksPerLevel} Ticks; ${objectives(s).length} Missionsziel(e) offen; Hinweis: ${s.hint || previousHint || 'keiner'}`
  if (s.status === 'dead')
    reason = `Schiff zerstört bei ${s.player.p
      .toArray()
      .map((n) => n.toFixed(1))
      .join(', ')}; Hinweis: ${s.hint || previousHint || 'keiner'}`
  return {
    id,
    name: level.name,
    status: s.status === 'won' ? 'ERFOLG' : s.status === 'dead' ? 'ZERSTÖRT' : 'BLOCKIERT',
    ticks,
    seconds: Math.round(ticks * dt),
    kills: s.kills,
    score: s.score,
    hull: Math.round(s.player.hull),
    shield: Math.round(s.player.shield),
    goals: objectives(s).length,
    alive: s.enemies.filter((e) => e.hp > 0).length,
    position: s.player.p
      .toArray()
      .map((n) => n.toFixed(1))
      .join(', '),
    reason,
  }
}

const results: LevelResult[] = []
console.log(`Automatischer Pilot · Einsteiger · ${registry.length} Missionen · reguläre game.tick-Eingaben`)
for (const id of registry) {
  const result = await flyLevel(id)
  results.push(result)
  console.log(
    `${result.status.padEnd(10)} ${result.id.padEnd(12)} ${result.seconds}s · Abschüsse ${result.kills} · Rumpf ${result.hull} · Schilde ${result.shield} · Ziele offen ${result.goals}${result.reason ? ` · ${result.reason}` : ''}`,
  )
  if (result.status !== 'ERFOLG') {
    console.log('Kampagne gestoppt: Der reguläre Pilot kann die nächste Mission noch nicht laden.')
    break
  }
}
const complete = results.length === registry.length && results.every((result) => result.status === 'ERFOLG')
console.log(
  `Kampagne: ${results.filter((r) => r.status === 'ERFOLG').length}/${registry.length} abgeschlossen · ${complete ? 'ALLE MISSIONEN ERFOLGREICH' : 'UNVOLLSTÄNDIG'}`,
)
if (!complete) process.exitCode = 1
