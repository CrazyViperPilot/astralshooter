# Testbericht für Astralshooter 1.0

## Kampagne „Niemand bleibt unter Tage“

Stand vom 25. Dezember 2026. 159 Unit-Tests, alle neun Levelprüfungen, 9/9 Pilotmissionen auf Einsteiger, der Produktionsbuild und fünf Chromium-Tests einschließlich simuliertem WebXR-Flug bestanden. Zusammen brauchte der Pilot rund 24 Minuten Simulationszeit.

Neue Tests prüfen die Funkanlässe, Zwischenschotts, nachrückende Gegner und das Innehalten, die Übernahme alter Spielstände aller sechs ersten Missionen samt Freischaltung, die Chronik sowie Sprecher, Zeilenlängen und die Reihenfolge der 41 Namen. Die Browsertests führen durch Prolog, Lagebesprechung, Funk und Chronik, vom letzten Ausgang durch den ganzen Epilog bis zum Abspann, und durch die Seiten im simulierten Headset. Ein weiterer Test bestätigt, dass der Editor jedes Element von Schacht Neun und Hohe Warte ohne Verlust übernimmt.

Die Oberfläche wurde in 1280 × 720, 844 × 390 und 390 × 844 angesehen. `npm run test:performance` lief abwechselnd dreimal mit der vorigen und dreimal mit dieser Fassung auf demselben Rechner: im Mittel 5,2 gegenüber 4,9 FPS auf SwiftShader bei gleicher Zahl von Zeichenaufrufen und Dreiecken. Die neue Fassung lag in jedem Paar leicht darunter. Der Startfunk ist in dieser Messung eingeblendet.

**UNVERIFIED** bleiben die Wirkung der Geschichte auf menschliche Spieler, die Spielzeit, der Klang der Funkstimmen, höhere Schwierigkeitsgrade im vollständigen Durchlauf und alles auf einer echten Quest 3 oder Grafikkarte.

## Organische Stationen und Gegner

Stand vom 25. Dezember 2026. 107 Unit-Tests, alle sechs Levelprüfungen, 6/6 Pilotmissionen auf Einsteiger, der Produktionsbuild und drei Chromium-Tests einschließlich simuliertem WebXR-Flug bestanden. Neue Tests prüfen, dass Wege, Objekte und Türen in den gewölbten Räumen frei bleiben, dass in Förderanlage und Kryostation die sichtbaren Wände mit der Kollision übereinstimmen und dass jeder Gegner ein gültiges, bewegliches Netz besitzt.

`npm run test:performance` auf vier virtuellen CPUs mit SwiftShader, Außenposten in niedriger Qualität: zwei Läufe mit 6,9 und 5,8 FPS gegenüber 6,4 FPS der vorigen Fassung auf demselben Rechner. Die Streuung ist größer als der Unterschied. 91 Zeichenaufrufe wie zuvor, 29.918 statt 22.902 Dreiecke. Der Ressourcenverbrauch bleibt über Levelwechsel gleich und wird am Ende freigegeben. Das Abstandsfeld eines Levels entsteht in etwa 0,4 bis 0,8 Sekunden.

Die Ansichten in `docs/images` stammen aus dieser Fassung, ausgenommen `drohne.jpg` und `vr-simulation.png`. Bildrate und räumlicher Eindruck auf der Quest 3 und auf echten Grafikkarten bleiben UNVERIFIED.

## Kabine, Gegner und Laserpulse

54 Unit-Tests, Produktionsbuild und simulierter WebXR-Flug mit Sitz, Touch, Pause und Rückkehr zum Browser bestanden. Mit `node tools/check-art.mjs` wurden inszenierte Ansichten eines Gefechts und der Kabine in Chromium aufgenommen und auf Sichtfreiheit und Lesbarkeit geprüft. Die Stereoaufnahme stammt aus dem separaten WebXR-Test. Räumlicher Eindruck und Bildrate dieser Version auf der Quest 3 bleiben UNVERIFIED.

## Stufenlose VR-Steuerung

54 Unit-Tests und der simulierte WebXR-Flug bestanden. Die Achsentests prüfen geringe, mittlere und volle Auslenkung, gehaltenen Stick und Richtungswechsel mit und ohne Komfortmodus. Der Praxistest der geänderten Steuerung auf der Quest steht aus.

## Aktuelle Gegnergröße

Modelle und Trefferflächen sind halb so groß wie in der WebXR-Erstfassung, maximal vierfach gegenüber der ursprünglichen Größe. 53 Tests und sechs Pilotmissionen bestanden. Der neue Test prüft die Geometrie aller elf Modelle in Grundpose und die Bewegung ihrer Flugradien entlang der Mitte eines vertikalen 8-m-Schachts. Frühere Vergleichsbilder zeigen den jeweiligen damaligen Stand.

## WebXR-Aktualisierung

Der Build mit WebXR bestand 52 Unit-Tests, die Prüfung aller sechs Level, den Kampagnentest auf Einsteiger und vier Chromium-Tests einschließlich Spielstandimport vor dem letzten Ausgang. Der WebXR-Test simuliert eine Sitzung mit zwei Augen und zwei Controllern. Er prüft Blickdrehung bei unveränderter Schiffsausrichtung, Vorwärtsflug, Pause, Ausstieg und gespeicherten Fortschritt. Die [Stereoaufnahme](docs/images/vr-simulation.png) zeigt das Pausenmenü. Die Ausgabe und Geschwindigkeit auf einer echten Quest 3 sind **UNVERIFIED**. Siehe [Quest-Anleitung](docs/QUEST.md).

## Frühere Versionen

**Aktualisierung der Gegnergröße** · 49/49 Unit-Tests einschließlich seitlichem Treffer bei achtfacher Größe und Begrenzung im Tunnel und Nahbereich. Neubau und 6/6 Pilotmissionen erfolgreich. [Neue Cockpitaufnahme](docs/images/drohne.jpg). Die folgenden Browserreihen, Messungen und Prüfsummen beziehen sich auf die ursprüngliche Fassung. Aktuelle Prüfsummen liegen unter downloads/SHA256SUMS im Repository.

**Prüfstand vom 19. Dezember 2026** · Auslieferungskandidat. Offene Nachweise stehen unten und in [BUGS.md](BUGS.md). Die Ergebnisse beziehen sich auf die jeweils beschriebenen Testbedingungen.

## Reproduzierbarkeit

Linux Debian 13 mit zwei virtuellen CPUs, Node.js 24.22.3, Three.js 0.187.0, Vite 8 und Vitest 5. Chromium 156.0.8078.79 lief mit ANGLE und Vulkan SwiftShader. Playwright-Firefox 162.0.1 lief mit Software-GL in einem virtuellen X11-Display. Keiner der beiden Browser nutzte eine dedizierte Spiele-GPU.

```sh
npm ci
npm run validate-levels
npm run test
npm run build
npm run test:campaign
npm run test:e2e
npm run screenshots
npm run test:performance
```

Die [Startanleitung](README.md) beschreibt die Browserinstallation. Für den zusätzlichen Endtest in einer POSIX-Shell nach der Installation die folgenden Befehle verwenden. Der Pilot speichert kurz vor dem Ausgang jeder Mission den tatsächlich erreichten Zustand.

```sh
export PILOT_SAVE_DIR="$PWD/test-results-pilot"
npm run test:campaign
npm run test:e2e
npx playwright install firefox
TEST_BROWSER=firefox npm run test:e2e -- --headed
```

Für Firefox unter Linux ohne grafische Sitzung kann `xvfb-run -a` vor den npm-Aufruf gesetzt werden. Im reinen Headless-Modus stellte Firefox hier keinen WebGL-2-Kontext bereit. `PLAYABLE_URL=http://127.0.0.1:3000` richtet die Tests auf einen bereits gestarteten entpackten Build.

## Automatisierte Prüfungen

| Prüfung | Beobachtung |
| --- | --- |
| Level-Validator | 6/6 gültig. 15, 15, 15, 15, 16 und 17 Räume. 95 fest eingetragene Gegnerpositionen vor Schwierigkeitsfilter und Nachschub. |
| Vitest | 47/47 in fünf Dateien. Davon 23 für Kampf und KI, 13 für Flug und Missionsablauf, fünf für Leveldaten, vier für Speicherstand und Übergänge, zwei für Eingaben. |
| TypeScript und Vite | `tsc --noEmit` und beide Build-Einstiege erfolgreich. |
| Spiel im Browser | Kampagnenstart, Umbelegung und erneutes Laden der Seite, Waffenwechsel, Automap, Pause, manuelles Speichern und Laden sowie Qualitätseinstellung geprüft. |
| Editor | Förderanlage importiert, Raum hinzugefügt, Änderung rückgängig gemacht, Wiederholen verfügbar. Export als JSON mit dem Original verglichen. Separater Testflug aus dem Editor. |
| Web Audio | Chromium-Smoke-Test nach Nutzeraktion mit zehn Waffen, Antrieb, Musik und Pause. Die interne Kampfintensität stieg im Bosskontakt bis ca. 0,71 und sank danach auf ca. 0,05. Kein Hörtest mit Kopfhörern. |
| Eingaben | Sechs lokale Achsen und Quaternion-Norm, Boost und Abbremsen, Tastenwechsel, Mausdelta und simulierte Controller-Eingaben. |
| Physik und Missionslogik | Wanddurchdringung bei hohem Tempo, Gleitbewegung, Sichtlinien und Durchflug, Schlüsselkarten, Geheimtür, einmalige Bergung, kontrollierter Tod bei Zeitablauf und erneuter Versuch ab Kontrollpunkt. |
| Kampfsystem | Alle zehn Waffen einschließlich Ladung, Munition, Minen, Ionenkette, Explosionen hinter Türen, Schild und Hülle, Wahrnehmung, Angriffe und beide Phasenwechsel aller drei Bosse. |

## Durchspielen

Drei vollständige, erfolgreiche Simulationsläufe auf **Einsteiger** mit dem überarbeiteten Piloten. Die Tabelle zeigt den letzten Lauf. Der Pilot kennt Ziele, Gegnerpositionen und Navigationsgraph und liefert reguläre Eingaben an die 90-Hz-Simulation. Er benutzt weder Unverwundbarkeit noch Teleportation. Die Kampagnenübergänge übernehmen Ausrüstung und Punkte. Es handelt sich um Simulationszeit, nicht um gemessene Erstspielzeit eines Menschen.

| Station | Sekunden, gerundet | Abschüsse | Hülle | Schild | Offene Ziele |
| --- | ---: | ---: | ---: | ---: | ---: |
| Außenposten | 107 | 8 | 100 | 94 | 0 |
| Förderanlage | 113 | 11 | 100 | 79 | 0 |
| Schmelzkern | 130 | 10 | 100 | 53 | 0 |
| Kryostation | 164 | 13 | 100 | 100 | 0 |
| Drohnennest | 176 | 20 | 50 | 0 | 0 |
| Singularität | 147 | 13 | 100 | 51 | 0 |

Rund 14 Minuten für den direkten Weg. Die Gesamtdauer von 60 bis 120 Minuten für neue Spieler bleibt **UNVERIFIED**. Der Test misst keinen Umweg zu optionalen Räumen. Er prüft keine perfekte Abschlussquote bei allen Schwierigkeitsgraden. Ein früher Versuch verfehlte den Ausgang beim Zeitlimit. Der Pilot nutzt jetzt den Nachbrenner in der Flucht. Das Zeitfenster bleibt bei 52 Sekunden.

## Bildprüfung

Die erste Serie zeigte beim schnellen Levelwechsel kurz das Ziel der vorigen Mission. Nach Korrektur des HUD-Zustands, der Cockpitposition und der Sichtbarkeit folgte eine weitere Bildserie. Verglichen wurden Lesbarkeit, Kontrast, Lichtfarben, Türöffnungen und sichtbare Geometrie im laufenden Chromium bei 1280 × 720. Der letzte Aufruf von `npm run screenshots` endete ohne protokollierte Konsolen-, Seiten- oder HTTP-Fehler.

| Aufnahme | Prüfschwerpunkt |
| --- | --- |
| [Hauptmenü](docs/images/menu.jpg) | Schrift, Schaltflächen, Schiff und Planet |
| [Außenposten](docs/images/outpost.jpg) | Einstiegshinweise, Sicht über die Konsole, Beschilderung |
| [Förderanlage](docs/images/mine.jpg) | Vertikaler Schacht, Neigung und Lichtführung |
| [Schmelzkern](docs/images/smelter.jpg) | Gegner vor warmer Maschinenbeleuchtung |
| [Kryostation](docs/images/cryo.jpg) | Kaltes Licht und Lesbarkeit dunkler Flächen |
| [Drohnennest](docs/images/hive.jpg) | Königin und Maschinenkonturen im grünen Licht |
| [Singularität](docs/images/singularity.jpg) | Kern und Phasenanzeige im Gefecht |
| [Editor](docs/images/editor.jpg) | Raumübersicht, Werkzeugleiste und Eigenschaften |

`tools/screens.mjs` setzt für die Vergleichsbilder definierte Kamerapositionen und im Bossraum einen Ioneneffekt über das normale Ereignissystem. Diese inszenierten Aufnahmen dokumentieren die Darstellung. Die Nachweise für den Missionsabschluss stammen aus den getrennten Spieltests.

## Messung und Ressourcen

`npm run test:performance`, Entwicklungsbuild im Außenposten, 1280 × 720 CSS-Pixel, niedrige Qualität mit Faktor 0,6 und 768 × 432 Renderpixeln. Über zwölf Bildintervalle nach dem Anlauf ergaben sich **0,64 FPS** und **1.562 ms je Bild** auf SwiftShader. Im erfassten Bild wurden 91 Zeichenaufrufe und 22.902 Dreiecke ausgegeben. In dieser Umgebung ist der Flug in Echtzeit zu langsam.

| Abschnitt | Geometrien | Texturen |
| --- | ---: | ---: |
| Außenposten | 91 | 14 |
| Förderanlage | 103 | 14 |
| Außenposten aus Spielstand | 91 | 14 |
| Erneut laden | 91 | 14 |
| Nach Explosionen, Tod und erneutem Start | 91 | 14 |

80 gleichzeitige Explosionsereignisse ergaben 720 aktive Partikel. Die Zähler von `renderer.info.memory` kehrten zum Ausgangswert zurück. Dabei wurde der Tod gezielt ausgelöst. Die Messung erfasst weder den gesamten JavaScript-Heap noch Treiberspeicher. Ein Langzeitleck lässt sich damit nicht ausschließen.

## Offene Nachweise

**UNVERIFIED** bleiben 60 FPS bei 1920 × 1080 auf Hoch, 30 FPS auf schwächerer Hardware, mehrstündiger Echtzeitbetrieb, die Spielzeit neuer Spieler, die räumliche Wiedergabe über Kopfhörer, physische Controller sowie separate Tests in Google Chrome, Edge und Safari. Die [Abnahmeliste](PROJECT.md#24-definition-of-done) unterscheidet diese Nachweise vom getesteten Funktionsumfang.

## Abnahme der Pakete

Der entpackte Spielbuild wurde über das mitgelieferte `start.py` auf 127.0.0.1 bereitgestellt. Lediglich das automatische Öffnen des Standardbrowsers wurde in der Testumgebung unterdrückt. Die Tests starteten eigene Browser und verwendeten den unveränderten Inhalt des Archivs.

| Produktionsbuild | Spiel und Speichern | Editor-Rundlauf | Import, Abschluss und Abspann |
| --- | --- | --- | --- |
| Chromium 156 | bestanden | bestanden | bestanden |
| Firefox 162 | bestanden | bestanden | bestanden |

Der erste Firefox-Endtest hatte einen ausbleibenden Klick auf den Abspann gezeigt. Nach der Änderung an der Mausfreigabe bestanden der gezielte Wiederholungstest und die gesamte Serie. Der importierte Stand wurde im regulären Simulationslauf kurz vor dem Ausgang der Singularität erzeugt. Das Spiel erreichte das Ergebnisfenster, ließ die Maus frei, setzte die lokale Abschlussmarkierung und öffnete den Abspann. Bei der abschließenden Serie trat kein HTTP-404 auf. In den geprüften Abläufen blieben keine kritischen Laufzeitfehler bekannt.

- Das Spielarchiv enthält 51 Dateien. SHA-256 des getesteten Archivs ist `2a2ebcc32b234dca6d21f0567bcc80c5a6f7c235367a3222f8dfd66cc788fbb4`.
- `tools/package.py` vergleicht jeden Archiveintrag mit den Bytes im Git-Baum. Das Projektarchiv umfasst Quellcode, Dokumentation, Tests, Bilder und Build. Es enthält keine installierten Pakete und keine verschachtelten ZIPs.
- In einer ausgepackten Projektkopie liefen `npm ci`, der Neubau, alle 47 Unit-Tests und die Levelprüfung erfolgreich. Das Verzeichnis `dist` stimmte beim Dateivergleich mit dem Ausgangsbuild überein.
- In einer separaten Kopie wurde eine Variante des Außenpostens unter der neuen Kennung `flugschule` an den Anfang der Registry gesetzt. Die Prüfung aller sieben Karten und der Pilotendurchlauf der neuen Karte gelangen ohne Engine-Änderung. Das ausgelieferte Projekt enthält ausschließlich die sechs regulären Stationen.
