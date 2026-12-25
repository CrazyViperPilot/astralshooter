/** Reproduzierbares Rauschen für Gelände und Bewuchs. */
export function hash(x: number, y: number, z: number, seed = 0): number {
  let h =
    Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647) ^ Math.imul(seed, 1274126177)
  h = Math.imul(h ^ (h >>> 13), 1103515245)
  h = Math.imul(h ^ (h >>> 16), 2246822519)
  return (h ^ (h >>> 14)) >>> 0
}

export const hash01 = (x: number, y: number, z: number, seed = 0) => hash(x, y, z, seed) / 4294967296

const slope = (h: number, x: number, y: number, z: number): number => {
  switch (h % 12) {
    case 0:
      return x + y
    case 1:
      return y - x
    case 2:
      return x - y
    case 3:
      return -x - y
    case 4:
      return x + z
    case 5:
      return z - x
    case 6:
      return x - z
    case 7:
      return -x - z
    case 8:
      return y + z
    case 9:
      return z - y
    case 10:
      return y - z
    default:
      return -y - z
  }
}
const ease = (t: number) => t * t * t * (t * (t * 6 - 15) + 10)

/** Gradientenrauschen, ungefähr -1 bis 1. */
export function noise(x: number, y: number, z: number, seed = 0): number {
  const i = Math.floor(x)
  const j = Math.floor(y)
  const k = Math.floor(z)
  const fx = x - i
  const fy = y - j
  const fz = z - k
  const u = ease(fx)
  const v = ease(fy)
  const w = ease(fz)
  const near =
    (slope(hash(i, j, k, seed), fx, fy, fz) * (1 - u) + slope(hash(i + 1, j, k, seed), fx - 1, fy, fz) * u) *
      (1 - v) +
    (slope(hash(i, j + 1, k, seed), fx, fy - 1, fz) * (1 - u) +
      slope(hash(i + 1, j + 1, k, seed), fx - 1, fy - 1, fz) * u) *
      v
  const far =
    (slope(hash(i, j, k + 1, seed), fx, fy, fz - 1) * (1 - u) +
      slope(hash(i + 1, j, k + 1, seed), fx - 1, fy, fz - 1) * u) *
      (1 - v) +
    (slope(hash(i, j + 1, k + 1, seed), fx, fy - 1, fz - 1) * (1 - u) +
      slope(hash(i + 1, j + 1, k + 1, seed), fx - 1, fy - 1, fz - 1) * u) *
      v
  return near * (1 - w) + far * w
}

export const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
