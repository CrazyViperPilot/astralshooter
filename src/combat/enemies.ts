import type { Kind } from '../core/types'

interface EnemyProfile {
  hp: number
  radius: number
  speed: number
  acceleration: number
  range: number
  sight: number
  reaction: number
  cooldown: number
  type: number
  power: number
  score: number
}

export const profiles: Record<Kind, EnemyProfile> = {
  scout: {
    hp: 32,
    radius: 0.82,
    speed: 15.5,
    acceleration: 25,
    range: 13,
    sight: 43,
    reaction: 0.25,
    cooldown: 1.4,
    type: 0,
    power: 7,
    score: 100,
  },
  gunner: {
    hp: 52,
    radius: 1.05,
    speed: 11,
    acceleration: 19,
    range: 18,
    sight: 44,
    reaction: 0.36,
    cooldown: 1.25,
    type: 0,
    power: 9,
    score: 150,
  },
  heavy: {
    hp: 106,
    radius: 1.42,
    speed: 7,
    acceleration: 12,
    range: 22,
    sight: 48,
    reaction: 0.58,
    cooldown: 2.15,
    type: 1,
    power: 13,
    score: 240,
  },
  hunter: {
    hp: 69,
    radius: 1.08,
    speed: 12,
    acceleration: 20,
    range: 28,
    sight: 53,
    reaction: 0.53,
    cooldown: 2.55,
    type: 6,
    power: 16,
    score: 230,
  },
  repair: {
    hp: 40,
    radius: 0.88,
    speed: 10,
    acceleration: 17,
    range: 24,
    sight: 40,
    reaction: 0.57,
    cooldown: 2.1,
    type: 1,
    power: 6,
    score: 200,
  },
  ghost: {
    hp: 58,
    radius: 0.92,
    speed: 16,
    acceleration: 25,
    range: 12,
    sight: 45,
    reaction: 0.41,
    cooldown: 1.65,
    type: 2,
    power: 8,
    score: 225,
  },
  miner: {
    hp: 66,
    radius: 0.95,
    speed: 10,
    acceleration: 16,
    range: 16,
    sight: 43,
    reaction: 0.62,
    cooldown: 4.25,
    type: 9,
    power: 20,
    score: 210,
  },
  sniper: {
    hp: 55,
    radius: 1.02,
    speed: 10,
    acceleration: 15,
    range: 32,
    sight: 68,
    reaction: 0.58,
    cooldown: 3.28,
    type: 4,
    power: 22,
    score: 260,
  },
  forge: {
    hp: 380,
    radius: 2.45,
    speed: 6,
    acceleration: 10,
    range: 21,
    sight: 75,
    reaction: 0.62,
    cooldown: 2.2,
    type: 1,
    power: 15,
    score: 1200,
  },
  queen: {
    hp: 365,
    radius: 2.14,
    speed: 13,
    acceleration: 21,
    range: 19,
    sight: 74,
    reaction: 0.55,
    cooldown: 2.1,
    type: 7,
    power: 10,
    score: 1600,
  },
  core: {
    hp: 470,
    radius: 2.6,
    speed: 5.5,
    acceleration: 9,
    range: 24,
    sight: 82,
    reaction: 0.67,
    cooldown: 2.35,
    type: 3,
    power: 17,
    score: 2300,
  },
  warden: {
    hp: 560,
    radius: 2.6,
    speed: 7,
    acceleration: 12,
    range: 23,
    sight: 84,
    reaction: 0.6,
    cooldown: 2.05,
    type: 1,
    power: 14,
    score: 3000,
  },
}

export const bossKinds = ['forge', 'queen', 'core', 'warden'] as const
export const isBoss = (kind: Kind): kind is (typeof bossKinds)[number] =>
  bossKinds.some((boss) => boss === kind)
export const difficultyDamage = [0.64, 0.88, 1, 1.19]
export const difficultyTempo = [1.32, 1.12, 1, 0.84]
