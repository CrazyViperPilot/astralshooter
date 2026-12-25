# Entwicklung und Architektur

Das Projekt baut aus streng typisiertem TypeScript zwei statische Vite-Einstiege. `index.html` lädt das Spiel über `src/main.ts`, `editor.html` den Editor über `src/editor/main.ts`. Gemeinsame Datenverträge stehen in [types.ts](src/core/types.ts). Ein Backend ist nicht erforderlich.

## Ablauf eines Frames

1. `main.ts` verwaltet Menü, aktuelle Mission, Eingabefokus und die Schleife mit `requestAnimationFrame`. Die Zeitdifferenz fließt mit maximal 125 ms pro Bild in einen Akkumulator. Bei extrem niedrigen Bildraten verlangsamt sich die Simulation.
2. `Controls.sample` verdichtet Tasten, Maus und Controller zu `Input`. In Schritten von 1/90 s schreibt `tick` den veränderlichen `State` fort. Die Leveldefinition bleibt von Laufzeitdaten getrennt.
3. Das Schiff fliegt lokal nach −Z. X zeigt nach rechts, Y nach oben. Positive Eingaben für Gieren und Nicken blicken nach rechts und oben. Inkrementelle Quaternionen erhalten die freie Orientierung, exponentielle Dämpfung steuert das Ausgleiten. Ein Boost erlaubt kurzzeitig bis zu 36 m/s.
4. [terrain.ts](src/core/terrain.ts) formt aus den Raum- und Korridorquadern eines Levels ein Abstandsfeld mit gewölbten Kammern, runden Gängen und stationstypischem Relief. `World` nutzt es für Wände und ergänzt Türflächen und den Navigationsgraphen. `move` verfolgt die Flugbahn einer Kugel mit Radius 0,85 für den Spieler und lässt sie an den Wänden abgleiten. `clear` prüft freie Strecken. `route` liefert einen Zwischenpunkt durch erreichbare Portale. Auch geschlossene automatische Türen können angeflogen werden. Die Grundquader im Level bleiben achsenparallel. Dekoration besitzt keine allgemeine Mesh-Kollision.
5. [game.ts](src/core/game.ts) übernimmt Bedienung, Timer, Fabriken, Hitze, Rettungen und Abschluss. `objectives` sammelt offene Pflichtziele und `target` wählt ein erreichbares Ziel, einen benötigten Schlüssel oder einen Ausgang. `advance` überträgt ausgewählte Ressourcen in die Folgemission.
6. [combat](src/combat) enthält Feuerlogik, Zielerfassung, Projektile und KI. Die Waffenliste in `weapons.ts` verwendet IDs 0–4 für Primär- und 5–9 für Sekundärgeschosse. Die Reihenfolge ist auch für Sound und Grafik relevant. `ai.ts` entscheidet anhand von Sicht, Geräuschen, Erinnerung und Türzuständen. Die Bosse `forge`, `queen`, `core` und `warden` wechseln bei Schaden ihre Angriffsmuster.
7. Alle Simulationsschritte eines Bildes sammeln Ereignisse in `State.events`. Audio, Darstellung und UI konsumieren sie einmal. Erst danach löscht die Hauptschleife die Liste. [radio.ts](src/core/radio.ts) prüft in jedem Schritt, welcher Funkspruch fällig ist, merkt ihn in `State.heard` und meldet ihn als Ereignis `radio`. Pausen und die Karte unterbrechen die Simulation.

## Darstellung und Ressourcen

- `rendering/orbit.ts` zeichnet die Menüszene. `rendering/view.ts` verwaltet Kamera, Scheinwerfer, Schatten, ACES, optionales Bloom und FXAA. Ohne beide Nachbearbeitungseffekte wird direkt in den Canvas gerendert.
- `rendering/station.ts` wählt sichtbare Bereiche und Lichtquellen. Unter `station/` liegen modulare Hüllen, Materialien, Beschilderung, Türen, Objekte und thematische Maschinen. Ein reproduzierbarer Generator erzeugt Oberflächen im Browser.
- `station/cave.ts` erzeugt die sichtbaren Wände aus demselben Abstandsfeld wie die Kollision. `station/rock.ts` liefert das Gestein mit Adern und Puls, `station/growth.ts` Tropfsteine, Kristalle, Kapseln, Ranken und Gangringe.
- `rendering/models/creature.ts` ist der Baukasten der Gegner. `Sculpt` sammelt Körper, Glieder und Häute in einem Netz mit Skelett, `flex` bewegt die Gelenke und `creatureHide` zeigt Leuchtorgane, Aufladung, Schaden und Tarnung. Jeder Gegner braucht einen Zeichenaufruf. Die zwölf Baupläne stehen in `models/enemies.ts`.
- `rendering/models.ts` aktualisiert Schiff, Cockpit, Gegner, Feuer und Partikel. Instanzen mit leerem Bestand und Gegner außerhalb sichtbarer Stationsbereiche werden ausgeblendet. `dispose` gibt Szenenressourcen beim Wechsel von Mission oder Grafikoptionen frei.
- `ui/hud.ts` berechnet die Route in Intervallen und projiziert sie in jedem Bild. `ui/map.ts` erzeugt bei Bedarf eine eigene drehbare Kartenansicht. [Audio und Automap](docs/AUDIO.md) beschreibt die Verbindung mit dem Flugzustand.

- `story/` enthält Sprecher, Akte, Prolog, Epilog und die Chronik. Alles Missionsbezogene steht in den Leveldateien. `ui/comms.ts` reiht Funkzeilen auf und bestimmt ihre Dauer, `ui/hud.ts` und `rendering/vr.ts` zeichnen sie. `ui/menu.ts` stellt Gespräche als Seiten dar, im Headset blättert `sheets` dieselben Texte auf der Tafel im Cockpit.

## Speichern und Erweiterungen

`core/storage.ts` kodiert Spielstände als Version 1 mit Zeitstempel, Level-ID und einfacher Prüfsumme. Vektoren und Quaternionen werden zu Zahlenfeldern. Beim Einlesen werden Version, passende Mission und Zustandsfelder geprüft und die mathematischen Objekte wiederhergestellt. Die Prüfsumme dient zur Erkennung von Datenfehlern. Sie authentifiziert keine fremden Dateien. Stände der ersten Fassung mit sechs Missionen bleiben gültig. `restore` ergänzt neue Logbücher und übernimmt Texte aus dem Level, `reached` überträgt den Freischaltstand auf die neue Reihenfolge. Bei weiteren Formatänderungen Version erhöhen und eine Migration vor `restore` vorsehen. Speicherpräfix im Browser ist `astral.1.`.

Die Kampagne wird über `public/levels/registry.json` geladen. [Level erstellen](docs/LEVELS.md) erläutert den gemeinsamen Loader und die Registrierung. Testflüge aus dem Editor übertragen eine validierte Karte über `sessionStorage.astralTest` an `?test=1`. Die Kampagnenspeicher bleiben davon getrennt.

## Werkzeuge für Entwicklung und QA

`npm run dev` starten und an die ausgegebene Adresse `/?debug=1&level=outpost` anhängen. Weitere IDs sind `mine`, `smelter`, `cryo`, `shaft`, `hive`, `salt`, `singularity` und `warden`. Die Debug-Schalter benötigen den Vite-Entwicklungsmodus. Ein Debugflug schreibt keinen Kampagnenspielstand.

| Taste | Funktion |
| --- | --- |
| G | Unverwundbarkeit umschalten |
| V | Freiflug durch Wände |
| N | Raumgrenzen und Navigationsverbindungen anzeigen |
| I | KI-Zustände und Leistungsdaten einblenden |
| B und J | Gegnertyp durchschalten und vor dem Schiff erzeugen |
| U | Energie und Munition auffüllen |
| 1–5 und R | Primär- und Sekundärwaffen für Tests wählen |

[Prüfbefehle](README.md#entwickeln) und [Testergebnisse](TEST_RESULTS.md) beschreiben die Reproduktion. Der Pilot in `tools/pilot.ts` steuert die reguläre Simulation mit Ziel- und Routenkenntnis. `PILOT_LEVELS=mine` begrenzt den Test unter einer POSIX-Shell auf eine Mission. `CAPTURE_DIR` ändert das Zielverzeichnis von `npm run screenshots`.

## Paketierung

Nach `npm run build` die Quellen und `dist` auf Vollständigkeit prüfen. Die gebauten Dateien werden hier bewusst mit versioniert. Die beiden ZIP-Dateien liegen unter `downloads/`. Nach Änderungen `git add -f -A dist` ausführen, alle beabsichtigten Quellen und Dokumente mit dem Build committen und anschließend `python3 tools/package.py` aufrufen. Das Werkzeug archiviert den **committeten** Stand und verifiziert jede Datei. Die neu erzeugten ZIPs bei Bedarf separat mit `git add -f downloads/*.zip` versionieren.

## WebXR

Three.js steuert die gemeinsame Bildschleife über `renderer.setAnimationLoop`. Die Anfrage für `immersive-vr` erfolgt direkt aus der Nutzeraktion. Im lokalen Referenzraum trägt die Schiffskamera einen Sitz mit eigener Kopfkamera. Die erste Pose kalibriert Sitzversatz und horizontale Blickrichtung. Der WebXR-Manager übernimmt die beiden Augenmatrizen. Die Schiffsausrichtung bleibt Eigentum der Simulation. Der Audio-Listener bezieht die Orientierung aus der Kopfkamera.

`src/core/touch.ts` ordnet die Quellen anhand von `handedness` zu und wertet die XR-Standardbelegung aus. Beide Blickachsen nutzen dieselbe Totzone und Drehgeschwindigkeit. Tastendrücke werden per Flankenerkennung ausgewertet. `src/rendering/vr.ts` zeichnet Visier und Instrumententafel am Schiff. Die Auflösung der Instrumententextur beträgt 1024 × 512 Pixel. Ihre Aktualisierungsrate ist vom Headtracking entkoppelt. Der Renderer zeichnet in VR direkt ins XR-Ziel. Der Startwert für die Auflösung liegt bei 0,82 je Achse und die Foveation bei 0,55, soweit unterstützt.

Die VR-Ansicht verwendet dieselben Missionsdaten und dasselbe Speicherformat. Die Rückkehr aus einer Sitzung führt in das reguläre Pausen- oder Ergebnisfenster. Der Browser stellt die Desktop-Grafik beim Fortsetzen wieder her. Zum reproduzierbaren Test dient `npm run test:e2e -- -g WebXR`. Das Testprogramm simuliert WebXR-Schnittstellen ausschließlich im Playwright-Testkontext. Die ausgelieferte Anwendung verlangt eine echte WebXR-Sitzung.
