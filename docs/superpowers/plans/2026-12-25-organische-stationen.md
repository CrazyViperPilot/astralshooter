# Organische Stationen Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Gewölbte Stationen mit passender Kollision und elf neue biomechanische Gegner.

**Architecture:** `Terrain` tastet ein Abstandsfeld pro Level auf einem 1-m-Gitter in 16er-Blöcken ab. `World` und `Station` teilen sich dieselbe Instanz. Gegner bestehen aus einem gemeinsamen Material mit Farb- und Leuchtattributen und benannten Gelenken.

**Tech Stack:** TypeScript, Three.js, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-25-organische-stationen-design.md`

## Global Constraints

- Levelformat, Spielstände, `targetRadius` und Gegnerprofile bleiben unverändert.
- Keine neuen Abhängigkeiten. UI und Dokumentation auf Deutsch.
- Freier Gangkern 3,1 m Radius, seitliches Ausweichen höchstens 2,5 m, Radius an Türen unter 4 m.
- Keine Veröffentlichung nach `gh-pages` oder `main`.

## Review Focus

- Alter Spielstand mit Position im neuen Fels: Schiff landet im Freiraum (Task 1).
- Editorlevel mit Objekt in einer Raumecke: Objekt bleibt erreichbar (Task 1).
- Editorlevel mit gebrochenen Koordinaten oder sehr weit entfernten Räumen: Aufbau bleibt schnell und dicht (Task 1).
- Geschlossene Tür: kein Spalt zwischen Tor und Fels (Task 1).
- Levelwechsel und Neustart: Grafikspeicher wächst nicht (Task 5).

### Task 1: Abstandsfeld und Kollision

**Files:** Create `src/core/terrain.ts`, `tests/unit/terrain.test.ts`. Modify `src/core/world.ts`, `tests/unit/flight.test.ts`.

**Interfaces:** Produces `terrainOf(level: Level): Terrain` (je Level einmal), `terrain.at(p): number` (positiv = frei, in Metern), `terrain.normal(p, out): Vector3` (zeigt in den Freiraum), `terrain.volumes` mit Raum- und Gangquadern.

- [ ] Tests: Gangkern aller Kampagnenlevel mindestens 2,6 m frei. Start, Objekte und Gegner frei. Freiraum endet innerhalb der Quader. An Türen kein Freiraum außerhalb 4 m. Raumecke ist Fels, Bewegung bleibt immer außerhalb der Wand. Position im Fels wird befreit. Weit entfernte und gebrochene Räume.
- [ ] Umsetzen, Einheitentests, `npm run test:campaign`. Commit.

### Task 2: Höhlennetz und Material

**Files:** Create `src/rendering/station/cave.ts`, `src/rendering/station/rock.ts`. Modify `station.ts`, `station/shell.ts`, `station/landmarks.ts`.

**Interfaces:** Produces `caveMeshes(level): BufferGeometry[]` (Räume, dann Gänge) mit Attributen `position`, `normal`, `color`; `Rock` mit `material`, `update(time)`, `dispose()`.

- [ ] Test: Netzpunkte liegen auf der Nullfläche des Felds, Normalen zeigen nach innen.
- [ ] Förderanlage in Bildern prüfen, Bilder zeigen. Commit.

### Task 3: Gegnerbaukasten und die ersten zwei Gegner

**Files:** Create `src/rendering/models/creature.ts`. Modify `models/enemies.ts`, `models.ts`, `tests/unit/combat.test.ts`. Delete `models/hull.ts`.

**Interfaces:** Produces `enemyPrototypes(): Map<Kind, Group>` mit Gelenken, `animate(view, enemy, time)`, Material mit `damage`, `flash` und `opacity` je Gegner.

- [ ] Test: alle Typen passen weiter durch den Gang, jeder Typ hat bewegliche Gelenke, `position`/`normal`/`color`/`glow` sind vorhanden.
- [ ] Aufklärer und Jäger bauen, Bilder zeigen. Commit.

### Task 4: Übrige Stationen und Gegner

- [ ] Fünf weitere Stationsthemen samt Bewuchs, neun weitere Gegner, Bilder jeder Station und jedes Gegners prüfen. Commit.

### Task 5: Abnahme

- [ ] `npm test`, `validate-levels`, `test:campaign`, `build`, `test:e2e`, `test:performance` (Speicher stabil).
- [ ] Vergleichsbilder, Dokumentation, `dist` und ZIP-Pakete erneuern. Push auf den Arbeitszweig.
