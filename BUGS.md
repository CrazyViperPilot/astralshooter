# Einschränkungen und behobene Fehler

## Offene Prüfungen

- **Hardware und Dauerbetrieb · UNVERIFIED.** Auf dem virtuellen Rechner rendert SwiftShader den gemessenen Flug mit nur 0,64 FPS. Für die Zielwerte 60 FPS auf Hoch bei 1080p und 30 FPS mit reduzierten Details sind reale GPUs erforderlich. Der Ressourcentest erfasst begrenzte Szenenwechsel und keine mehrstündige Sitzung.
- **Spielzeit und Balance · UNVERIFIED.** Der automatisierte Pilot kennt Weg und Gegner. Er benötigt auf Einsteiger rund 24 Minuten Simulationszeit für alle neun Missionen, ohne Lagebesprechungen und Epilog. Es ist möglich, dass erfahrene Spieler die angestrebten 60 bis 120 Minuten deutlich unterschreiten. Für höhere Schwierigkeitsgrade gibt es Funktionstests, keinen vollständigen Durchlauf pro Stufe.
- **Geräte · UNVERIFIED.** Kein physischer Gamepad-Test und kein subjektiver Hörtest von HRTF und Hall. Gamepad-Eingaben im Flug sind implementiert. Die Menüs setzen Tastatur oder Maus voraus.
- **Browser · UNVERIFIED.** Separate Tests in Google Chrome, Edge und Safari stehen aus. Die ausgeführten Browserläufe sind in [TEST_RESULTS.md](TEST_RESULTS.md) aufgeführt.
- **Geometrie.** Die gewölbten Wände stimmen mit der Kollision überein. Dekorative Rohre, Tropfsteine, Kristalle, Ranken und Maschinen können teilweise durchflogen werden. Der Editor rotiert Räume in 90-Grad-Schritten.
- **Lokale Speicherung.** Website-Daten werden pro Browserprofil, Host und Port gespeichert. Beim Löschen gehen die Stände ohne vorherigen Export verloren. Geänderte Levelstrukturen können alte Stände ungültig machen.
- **Organische Stationen und Gegner · UNVERIFIED.** Bildrate und Eindruck der neuen Wände und Wesen auf der Quest 3 und auf echten Grafikkarten sind nicht gemessen. Bei Ruckeln zuerst die Qualität auf Niedrig stellen.
- **Kampagne und Funk · UNVERIFIED.** Verständlichkeit, Erzähltempo und Wirkung der Geschichte sind noch von keinem Menschen im Spiel beurteilt worden. Bei schnellem Flug können mehrere Funksprüche hintereinander warten. Nicht mehr gezeigte Zeilen erscheinen auf der Ergebnisseite. Der Klang der Funkstimmen wurde nicht angehört.

## Behoben und nachgeprüft

- In langen Tunneln konnte die Flugroute vor einem Automatikschott umkehren. Die Anflugrichtung führt jetzt bis zum Schott. Ein Regressionstest deckt die betroffenen Positionen ab.
- Die Automap zeigte Objekte in unerforschten Räumen und unzutreffende Türzustände. Sie filtert nun nach besuchten Bereichen und prüft die tatsächliche Verriegelung.
- Beim unmittelbaren Wechsel zwischen zwei Missionen konnte der vorherige Zieltext stehen bleiben. Der HUD-Cache ist an den aktiven Lauf gebunden.
- Durch fehlendes Seitensymbol entstand beim Editoraufruf eine 404-Antwort. Der Editor lädt jetzt das lokale Signet. Die erneute Bildserie lief fehlerfrei.
- Bei einem importierten Spielstand unmittelbar vor dem letzten Ausgang konnte der erste Klick auf den Abspann in Firefox wirkungslos bleiben. Das Spiel gibt auch verspätet eintreffende Mausbindungen außerhalb des Flugs frei. Der Endtest prüft Mausfreigabe, Abschlussmarkierung und Abspann.
- Parallel laufende Entwicklungsserver konnten den Browsertest verzögern. Die Browserprüfung nutzt eine eigene Build-Vorschau oder eine ausdrücklich gesetzte URL zum entpackten Paket.

## WebXR auf der Quest 3

**UNVERIFIED** · Es war keine physische Quest angeschlossen. Die simulierte Sitzung verwendet eine WebGL-Basisschicht. Der tatsächliche WebXR-Compositor, das Tracking, die Belegung echter Controller, Foveation, Lesbarkeit im Headset, Sitzkomfort und konstante 72 FPS sind offen. Handtracking ohne Controller wird nicht unterstützt. Der Editor, manuelle Speicherplätze und der Abspann bleiben in der Browseransicht.
