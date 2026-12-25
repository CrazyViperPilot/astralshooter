# Astralshooter mit der Meta Quest 3

**WebXR-Testversion.** Der VR-Modus wurde mit simulierten Augenansichten und Touch-Controllern in Chromium geprüft. Die Abnahme mit einer echten Quest 3 steht aus. Die folgenden Schritte sind für den ersten Test im Sitzen gedacht.

## Erster Flug

1. Beide Touch-Controller aktivieren. In der Brille den Meta Quest Browser öffnen und [Astralshooter auf GitHub Pages](https://crazyviperpilot.github.io/astralshooter/) laden.
2. **VR starten** antippen. Den Komfortmodus für den ersten Flug eingeschaltet lassen. **Einsteiger** für eine neue Kampagne wählen oder den letzten lokalen Spielstand fortsetzen. Die VR-Freigabe des Browsers bestätigen.
3. Geradeaus schauen. Das Spiel beginnt in der Flugpause. Mit **X** den Pilotensitz bei Bedarf neu zentrieren. Mit **A** losfliegen.
4. Zum Anhalten den linken Stick hineindrücken. In der Pause beendet **B** die VR-Sitzung und öffnet die Browseransicht. Bei Unwohlsein sofort aufhören. Mit dem Systemmenü der Quest lässt sich die Sitzung auch ohne aktive Spielsteuerung verlassen.

Der Kopf steuert die Blickrichtung. Das Schiff und seine Waffen folgen dem rechten Stick. Bei Blicken zur Seite bleibt das Visier daher vor der Schiffsnase. Das orange Zeichen weist zum nächsten Wegpunkt. Der Ring wechselt bei Zielerfassung die Farbe.

## Touch-Belegung im Flug

| Eingabe | Aktion |
| --- | --- |
| Linker Stick | Vorwärts, rückwärts und seitwärts fliegen |
| Rechter Stick | Schiff nach links, rechts, oben und unten drehen |
| Linke / rechte Grifftaste | Sinken / steigen |
| Beide Grifftasten | Nachbrenner |
| X / Y | Links / rechts rollen |
| Rechter / linker Zeigefingerabzug | Primärwaffe / Sekundärwaffe abfeuern |
| Rechten Stick drücken | Nächste Primärwaffe |
| B | Nächste Sekundärwaffe |
| A | Geräte, Rettungskapseln und Geheimtüren bedienen |
| Linken Stick drücken | Pause ein- oder ausschalten |

## In der Pause

| Eingabe | Aktion |
| --- | --- |
| A | In Prolog, Lagebesprechung und Epilog weiterblättern. Sonst weiterfliegen, nach Zerstörung zum Kontrollpunkt, nach Erfolg zur Folgemission bzw. zum Abspann im Browser |
| B | VR beenden |
| X | Sitzposition und Blick nach vorn neu festlegen |
| Y | Komfortmodus wechseln |
| Rechten Stick drücken | Karte der besuchten Räume öffnen oder schließen |
| Linker Stick seitlich | Karte drehen |

Beide Achsen des rechten Sticks drehen stufenlos. Je weiter du den Stick auslenkst, desto schneller dreht sich das Schiff. Der Komfortmodus verlangsamt beide Achsen und das Rollen. Die Kamera wackelt in VR bei Treffern nicht. Der Flugassistent und das Cockpit sind immer aktiv. Bei fehlendem Tracking, unterbrochener Sichtbarkeit oder fehlenden Controllern pausiert der Flug. Zum Fortsetzen beide Controller aktivieren und A drücken.

## Speichern und Leistung

Die VR-Sitzung verwendet die automatischen Speicherpunkte der Kampagne. Ein regulärer Ausstieg während einer laufenden Mission speichert den aktuellen Flug automatisch. Das Starten einer neuen Kampagne ersetzt den automatischen Stand. Manuelle Speicherplätze sind über das Pausenmenü im Browser erreichbar. Spielstände sind lokal an Browser und Gerät gebunden. Zum Wechsel vom PC auf die Quest kann eine exportierte Datei über **Spiel laden** importiert werden. Im Pausenmenü des geladenen Flugs erneut **VR starten** wählen.

Vor dem VR-Start kann unter **Einstellungen** die Leistungsanzeige aktiviert werden. Ihr FPS-Wert zählt gerenderte App-Bilder. Wenn der Browser die Frequenz anbietet, fordert das Spiel 72 Hz an. Die tatsächliche Bildrate hängt von Szene und Hardware ab. Für die Brille sind Schatten, Bloom und die zusätzliche Kantenglättung nach dem Rendern ausgeschaltet. Auflösung und Partikeleffekte sind reduziert.

## Falls „VR starten“ fehlt

Die Schaltfläche erscheint, wenn der Browser eine immersive WebXR-Sitzung unterstützt. Die HTTPS-Adresse direkt im Quest Browser aufrufen, den Browser aktualisieren und die Berechtigungen der Seite prüfen. Ein lokaler Test über eine unverschlüsselte LAN-Adresse am PC genügt für WebXR gewöhnlich nicht. Bei einer älteren Menüversion die Seite neu laden. Handtracking ohne Touch-Controller ist für den Flug nicht vorgesehen.

## Vorschau aus dem Browsertest

![Zwei simulierte Augenansichten des Cockpits mit eingeblendeter Pause](images/vr-simulation.png)

Die Aufnahme zeigt die simulierte Doppeldarstellung im Chromium-Testfenster. Sie entstand ohne physisches Headset.
