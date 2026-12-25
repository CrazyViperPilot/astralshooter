import { readFileSync } from 'node:fs'
import { Vector3, type BufferGeometry } from 'three'
import { expect, it } from 'vitest'
import { terrainOf } from '../../src/core/terrain'
import type { Level } from '../../src/core/types'
import { caveMeshes } from '../../src/rendering/station/cave'

it.each(['mine', 'cryo'])('%s zeigt genau die Wände, an denen das Schiff anstößt', (name) => {
  const level = JSON.parse(readFileSync(`public/levels/${name}.json`, 'utf8')) as Level
  const terrain = terrainOf(level)
  const { rooms, tunnels } = caveMeshes(terrain, level)
  const p = new Vector3()
  const n = new Vector3()
  let count = 0
  let worst = 0
  let inward = 0
  for (const geometry of [...rooms, ...tunnels].filter(Boolean) as BufferGeometry[]) {
    const { position, normal } = geometry.attributes
    for (let i = 0; i < position.count; i += 7) {
      p.fromBufferAttribute(position, i)
      n.fromBufferAttribute(normal, i)
      worst = Math.max(worst, Math.abs(terrain.at(p)))
      p.addScaledVector(n, 0.5)
      if (terrain.at(p) > 0) inward++
      count++
    }
  }
  expect(count).toBeGreaterThan(1000)
  expect(worst).toBeLessThan(0.6)
  expect(inward / count).toBeGreaterThan(0.97)
})
