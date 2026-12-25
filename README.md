# Astralshooter


**[Im Browser spielen](https://crazyviperpilot.github.io/astralshooter/)** · [Meta Quest 3 und Touch-Steuerung](docs/QUEST.md) · WebXR-Testversion mit ausstehendem Headset-Test
Ein deutschsprachiger 3D-Weltraumshooter für Desktop-Browser. Vor neunzehn Tagen ging auf dem Bergbaumond Vesper das Licht aus. 212 Menschen waren unter Tage, sechs Piloten sind nicht zurückgekommen. Fliege die **Falke 07** durch 142 Räume und vertikale Schächte und finde heraus, wer die Tore wirklich geschlossen hat.

**Niemand bleibt unter Tage** erzählt eine durchgehende Geschichte in neun Missionen und drei Akten, mit Funk im Flug, Lagebesprechungen, Epilog und einer Chronik zum Nachlesen.

![Hauptmenü mit Falke 07 vor dem Planeten](docs/images/menu.jpg)

[Gegner und Laserpulse](docs/images/pulse.jpg) · [Blick aus der VR-Kabine](docs/images/front.jpg) · [Seitenkonsole](docs/images/cabin.jpg) · Inszenierte Testszenen im Spiel

**[Spiel-ZIP](https://github.com/CrazyViperPilot/astralshooter/raw/refs/heads/main/downloads/Astralshooter-Spiel.zip)** · [Projekt-ZIP](https://github.com/CrazyViperPilot/astralshooter/raw/refs/heads/main/downloads/Astralshooter-Projekt.zip) · [Steuerung und Kampagne](docs/SPIELANLEITUNG.md) · [Eigene Level](docs/LEVELS.md)

## Spielen

1. Spiel-ZIP vollständig entpacken und ein Terminal im Ordner `Astralshooter` mit `index.html` öffnen. Beim Projekt-ZIP liegt das Spiel in `Astralshooter/dist`.
2. Unter Windows `py start.py` ausführen. Unter Linux und macOS `python3 start.py` verwenden. Das Skript benötigt Python ab 3.8, bindet nur an die lokale Adresse und öffnet [das Spiel](http://127.0.0.1:3000/) im Browser. Das Terminal bis zum Spielende offen lassen. Strg+C beendet den Server.
3. **Neues Spiel** und für den ersten Flug **Einsteiger** wählen. Klicke ins Bild, um die Maus zu fangen. Mit W fliegst du vorwärts, mit der Maus zielst du. F bedient Geräte, M öffnet die Karte und Esc pausiert.

Benötigt werden ein aktueller Desktop-Browser mit WebGL 2 und aktivierter Grafikbeschleunigung, Maus und Tastatur. Alle Spieldaten sind lokal enthalten. Für die Module und Leveldateien muss der Ordner über HTTP bereitstehen. Direktes Öffnen mit `file://` funktioniert nicht. Jeder statische Webserver genügt. Alternativ im Spielordner `python3 -m http.server 3000 --bind 127.0.0.1` ausführen und die Adresse oben aufrufen.

![Cockpit beim ersten Anflug](docs/images/outpost.jpg)

## Entwickeln

Getestet mit Node.js 24 und npm. Im Projektstamm mit `package.json` ausführen.

```sh
npm ci
npm run dev
```

`npm install` ist ebenfalls möglich. Die von Vite ausgegebene Adresse aufrufen. Unter `/editor.html` liegt der [3D-Editor](docs/LEVELS.md). `npm run build` prüft TypeScript und erstellt beide Einstiegspunkte samt Assets in `dist/`. `npm run preview` stellt dieses Verzeichnis lokal bereit. Für statisches Hosting den **Inhalt** von `dist/` unverändert übernehmen, einschließlich `levels/` und `assets/`. Relative Pfade unterstützen Unterverzeichnisse.

| Befehl | Zweck |
| --- | --- |
| `npm run test` | Unit- und Integrationstests der Simulation und Daten |
| `npm run validate-levels` | Level und Kampagnenverweise prüfen |
| `npm run test:campaign` | Neun Missionen mit automatischem Piloten durchfliegen |
| `npm run test:e2e` | Produktionsbuild erstellen und Spiel und Editor mit Playwright prüfen |
| `npm run screenshots` | Vergleichsbilder der elf Ansichten in `docs/images` erneuern |
| `npm run test:performance` | Kurzer WebGL-Test mit Levelwechseln, Effekten und Neustart |

Für die letzten drei Befehle einmalig `npx playwright install chromium` ausführen oder `CHROMIUM_PATH` auf einen lokalen Chromium-Browser setzen. Unter Linux wird `/usr/bin/chromium` automatisch erkannt. Die Tests starten eigene lokale Server.

## Dokumentation und Prüfstand

- [Spielanleitung und Fehlerhilfe](docs/SPIELANLEITUNG.md) · [Screenshots](docs/images)
- [Architektur und Debug-Modus](ARCHITECTURE.md) · [Audio und Karte](docs/AUDIO.md) · [Level-Format](public/levels/level.schema.json)
- [Testbericht mit Messumgebung](TEST_RESULTS.md) · [Einschränkungen](BUGS.md) · [Abnahme](PROJECT.md#24-definition-of-done) · [Lizenzen](ASSET_LICENSES.md)

Die Kampagne wurde per Simulation auf Einsteiger abgeschlossen. Spielzeit menschlicher Erstspieler, reale GPU-Leistung und die Prüfung mit einem physischen Controller sind offen.

Der optionale Endtest erzeugt über `PILOT_SAVE_DIR` einen Spielstand vor dem letzten Ausgang, importiert ihn im Browser und prüft den Abspann. Die Befehle für Chromium und Firefox stehen im [Testbericht](TEST_RESULTS.md#reproduzierbarkeit).
