export interface Weapon {
  name: string
  speed: number
  power: number
  cooldown: number
  lifetime: number
  radius: number
  energy?: number
  ammo?: number
  blast?: number
  turnRate?: number
  armTime?: number
  stun?: number
  spread?: number
  count?: number
}

// Array position is the projectile ID used by simulation, rendering and audio.
export const weapons: readonly Weapon[] = [
  { name: 'Puls-Laser', speed: 105, power: 14, cooldown: 0.15, lifetime: 1.55, radius: 0.12, energy: 0.8 },
  {
    name: 'Plasmawerfer',
    speed: 51,
    power: 27,
    cooldown: 0.27,
    lifetime: 2.45,
    radius: 0.29,
    energy: 3.8,
    blast: 3.8,
  },
  {
    name: 'Gatling-Kanone',
    speed: 150,
    power: 9,
    cooldown: 0.071,
    lifetime: 1.25,
    radius: 0.08,
    ammo: 1,
    spread: 0.014,
  },
  {
    name: 'Ionenkanone',
    speed: 94,
    power: 28,
    cooldown: 0.43,
    lifetime: 1.15,
    radius: 0.2,
    energy: 5.2,
    stun: 1.05,
  },
  {
    name: 'Fusionskanone',
    speed: 78,
    power: 94,
    cooldown: 0.46,
    lifetime: 2,
    radius: 0.32,
    energy: 16,
    blast: 4.2,
  },
  { name: 'Standardraketen', speed: 74, power: 56, cooldown: 0.6, lifetime: 2.7, radius: 0.22, blast: 5.2 },
  {
    name: 'Lenkraketen',
    speed: 54,
    power: 46,
    cooldown: 0.78,
    lifetime: 3.75,
    radius: 0.24,
    blast: 4.4,
    turnRate: 1.7,
  },
  {
    name: 'Schwarmraketen',
    speed: 58,
    power: 15,
    cooldown: 0.85,
    lifetime: 3.2,
    radius: 0.15,
    blast: 2.35,
    turnRate: 2.05,
    spread: 0.15,
    count: 5,
  },
  {
    name: 'Schwere Sprengraketen',
    speed: 45,
    power: 107,
    cooldown: 1.24,
    lifetime: 3.05,
    radius: 0.34,
    blast: 10.2,
  },
  {
    name: 'Annäherungsminen',
    speed: 4,
    power: 66,
    cooldown: 0.65,
    lifetime: 32,
    radius: 0.29,
    blast: 6.2,
    armTime: 0.92,
  },
]

export const fusion = { chargeTime: 1.05, minimumCharge: 0.14, minimumPower: 0.4, minimumEnergy: 0.43 }
export const ion = { jumps: 2, range: 8, falloff: 0.59 }
