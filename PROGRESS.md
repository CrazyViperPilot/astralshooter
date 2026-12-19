Phase 0 • Leeres GitHub-Repository lokal geklont, Vite und TypeScript eingerichtet. Chromium vorhanden.
Schnittstellen umgesetzt. Das Hauptmenü mit eigenem Schiff und Orbit-Hintergrund wurde in Chromium bei 1366 × 768 geprüft. Simulation, Audio und Leveldaten werden integriert. Die Freigabe für Quellcode, Build und ZIP-Archive im öffentlichen Repo auf main liegt vor.
Phasen 1–6 • Sechs Level mit 93 Räumen geladen, Simulation und Darstellung verbunden, deutscher Editor implementiert. Fünf manuelle Speicherplätze mit JSON-Transfer, Kontrollpunkte, Karte und lokale Einstellungen sind eingebunden. Die Flugroute an langen Tunneln mit Automatikschott wurde korrigiert und mit einem Regressionstest abgesichert.
Phase 7 • Produktionsbuild erstellt. Browserprüfung des Editors bestanden. Der automatisierte Pilot hat die ersten beiden Stationen abgeschlossen. Weitere Prüfungen laufen.

Die sechs parallelen Aufträge sind abgeschlossen. Rettungen, Bordbuch, Zielerfassung beim Levelwechsel und Sichtbarkeit wurden überarbeitet. Drei vollständige Simulationsdurchläufe auf Einsteiger sind gelungen. Ein Teststand unmittelbar vor jedem Ausgang kann über PILOT_SAVE_DIR erzeugt werden. Der Produktionsbuild, die Levelprüfung, 47 Unit-Tests, zwei Chromium-Tests und die Sichtkontrolle der acht Aufnahmen sind erfolgreich. Eine zusätzliche Browserprüfung für den Abspann und die Paketkontrolle laufen.

Phase 8 • Der erste Firefox-Endtest deckte ein Problem beim Wechsel von Flug zu Abspann auf. Die Freigabe der Maus wurde korrigiert und per Regressionstest geprüft. Der entpackte statische Build mit 51 Dateien bestand alle drei Playwright-Fälle in Firefox 162 und Chromium 156. Der aus dem Projektarchiv neu erstellte Build entsprach dem Ausgangsstand. In einer gesonderten Kopie bestand eine zusätzliche registrierte Mission ihren Pilotentest. Die Auslieferung umfasst zwei getrennte Archive, die acht Vergleichsbilder, die Anleitungen, den Testbericht und den Entwicklungsstand. Offen bleiben die in BUGS.md benannten Hardware- und Nutzertests.

Gegnergröße • Modelle und Trefferkugeln skalieren gemeinsam auf bis zu 8×. Die Flugradien bleiben unverändert. 49 Tests, Neubau und sechs Pilotmissionen bestanden.

WebXR • Immersive Sitzung über Three.js, schiffsfester Pilotensitz, getrennte Kopfkamera, Touch-Steuerung, Pausenkarte, Komfortmodus und lokale Speicherstände integriert. Die Hardwareabnahme steht aus.
Gegner und Trefferflächen in jeder Entfernung und im Schacht gegenüber der WebXR-Erstfassung halbiert. Navigation unverändert. Alle elf Typen im vertikalen Schacht geprüft.
Quest-Steuerung • Rechter Stick auf beiden Achsen stufenlos. Komfortmodus verlangsamt beide Achsen identisch. 54 Unit-Tests und simulierter WebXR-Flug bestanden.
Grafik • Elf Gegner mit neuen Außenhüllen, grüne und rote Laserpulse sowie eine schiffsfeste VR-Kabine mit Live-Anzeigen integriert. Trefferflächen und Steuerung unverändert. Hardwaretest der neuen Grafik ausstehend.
