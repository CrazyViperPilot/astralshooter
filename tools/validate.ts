import { readFile, readdir } from 'node:fs/promises'
import { validate, validateRegistry } from '../src/levels'
import type { Level } from '../src/core/types'

const directory = new URL('../public/levels/', import.meta.url)
const readJson = async (name: string): Promise<unknown> =>
  JSON.parse(await readFile(new URL(name, directory), 'utf8'))

async function run(): Promise<void> {
  const registry = await readJson('registry.json')
  if (!validateRegistry(registry))
    throw new Error('Die Level-Registry ist leer oder enthält ungültige oder doppelte IDs.')
  const byId = new Map<string, Level>()
  const errors: string[] = []
  for (const id of registry) {
    try {
      const entry = await readJson(`${id}.json`)
      const issues = validate(entry)
      if (issues.length) {
        errors.push(...issues.map((issue) => `${id}: ${issue}`))
        continue
      }
      const level = entry as Level
      if (level.id !== id) {
        errors.push(`${id}: Dateiname und Level-ID stimmen nicht überein.`)
        continue
      }
      byId.set(id, level)
      console.log(`✓ ${level.name} · ${level.rooms.length} Räume · ${level.enemies.length} Gegner`)
    } catch (error) {
      errors.push(`${id}: ${error instanceof Error ? error.message : String(error)}`)
    }
  }
  const files = await readdir(directory)
  for (const file of files) {
    if (
      file.endsWith('.json') &&
      !['registry.json', 'level.schema.json'].includes(file) &&
      !registry.includes(file.slice(0, -5))
    ) {
      errors.push(`${file}: Die Leveldatei fehlt in der Registry.`)
    }
  }
  for (const level of byId.values()) {
    if (level.next !== null && !byId.has(level.next))
      errors.push(`${level.id}: Nachfolger „${level.next}“ fehlt in der Registry oder ist ungültig.`)
    const chain = new Set([level.id])
    let next = level.next
    while (next !== null && byId.has(next)) {
      if (chain.has(next)) {
        errors.push(`${level.id}: Zyklus in den Levelübergängen.`)
        break
      }
      chain.add(next)
      next = byId.get(next)!.next
    }
  }
  if (errors.length) {
    console.error(errors.join('\n'))
    process.exitCode = 1
    return
  }
  console.log(`${registry.length} Level erfolgreich geprüft.`)
}

run().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error))
  process.exitCode = 1
})
