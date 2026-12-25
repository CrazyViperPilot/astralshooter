# Übergabe

**Stand** · Auslieferungskandidat 1.0 auf `main` von `CrazyViperPilot/astralshooter`. Der Projektinhaber hat dort Quellcode, Build und ZIP-Dateien ausdrücklich freigegeben. Keine weitere Veröffentlichung. Es laufen keine Subagenten. Flug, Kampf, Stationen, Modelle, Level und Audio wurden integriert. Für Entwicklungssitzungen gilt die Sperre aus [AGENTS.md](AGENTS.md).

**Zuletzt bearbeitet** · Rettungen, Wegführung, HUD beim Levelwechsel, Ressourcenprüfung und Abspann nach Spielstandimport. Der letzte technische Fix gibt eine verspätete Mausbindung im Ergebnisbildschirm frei. Die beiden Pakete entstehen mit `tools/package.py` aus den committeten Quellen und `dist`. Prüfstand und Einschränkungen stehen in [TEST_RESULTS.md](TEST_RESULTS.md) und [BUGS.md](BUGS.md).

**Offene Abnahme** · Keine laufenden Entwicklungsaufträge. Die folgenden Schritte benötigen reale Geräte oder Testpersonen. Das Projekt ist deshalb nicht als vollständig abgenommen gekennzeichnet.

1. Auf einem durchschnittlichen Spiele-PC in 1920 × 1080 und Qualität Hoch die Leistungsanzeige einschalten. Außenposten, Drohnennest und Singularität mit Explosionen messen. Auf schwächerer Hardware in Niedrig wiederholen. Hardware, Treiber, Browser, Auflösung und Bildzeiten dokumentieren. Zielwerte sind 60 bzw. 30 FPS.
2. Eine mehrstündige Sitzung mit Speichern, Laden und Neustarts beobachten. Gamepad, Kopfhörer, Vollbild und Mausbindung auch in Chrome, Edge und Safari prüfen.
3. Menschliche Erstspieler ohne Routenkenntnis durch die Kampagne begleiten, Missionsdauer und Fehlversuche messen und anhand der Daten die Balance beurteilen. Offene Punkte und Abnahmeliste erst nach Nachweis aktualisieren.

## Organische Stationen und Gegner

Liegt auf dem Branch `claude/sweet-sagan-wi019h` und ist **nicht veröffentlicht**. `main` und `gh-pages` enthalten den vorherigen Stand. Nach Freigabe durch den Projektinhaber zusammenführen und gh-pages aus `dist` erneuern. Wandformen und Relief je Station stehen in `src/core/terrain.ts`, die Oberflächen in `src/rendering/station/rock.ts`, die Gegner in `src/rendering/models/enemies.ts`.

## Einstieg

```sh
git status
npm ci
npm run validate-levels
npm run test
npm run test:campaign
npm run build
npm run test:e2e
npm run dev
```

`src/main.ts` steuert Menü und 90-Hz-Simulation, `src/core/world.ts` die räumlichen Abfragen, `src/core/game.ts` die Missionen. `src/rendering/` enthält die Grafik. JSON-Daten stehen in `public/levels/`. Spiel und Editor teilen sich `src/levels/index.ts`. Einstiege sind `/` und `/editor.html`. [Architektur](ARCHITECTURE.md), [Entscheidungen](DECISIONS.md), [Editor](docs/LEVELS.md) und [Spielanleitung](docs/SPIELANLEITUNG.md) erläutern die Details.

Im reinen Software-WebGL dieser Cloud sind Hardwarewerte und subjektive Hörtests nicht nachweisbar. Keine automatische Wiederholung bereits abgeschlossener Prüfungen ohne Änderung oder neu verfügbare Ressourcen.

## Ergänzung für WebXR

Die Veröffentlichung über GitHub Pages wurde freigegeben. Der Branch gh-pages enthält den Inhalt von dist ohne start.py und mit .nojekyll. Bei Änderungen am Spiel auch die beiden ZIP-Archive und Prüfsummen erneuern. Der WebXR-Modus liegt in src/core/touch.ts, src/rendering/vr.ts und src/main.ts. Anleitung und offene Hardwaretests siehe docs/QUEST.md und BUGS.md.
