# Übergabe
Der Entwicklungsstand von Hauptspiel und Editor liegt auf main. Freigabe für Quellcode, Build und ZIP-Archive im öffentlichen Repo CrazyViperPilot/astralshooter liegt vor. Keine andere Veröffentlichung. Die Hauptsitzung hält .session-lock. Die Fortsetzungsaufgabe Astralshooter fortsetzen kontrolliert bei Unterbrechungen den Stand.
Zuletzt abgeschlossen wurden Integration, Prüfung der Leveldaten, der erste Build und der Fix der Wegführung. Aktuell läuft Phase 7. A, C, D und E haben geliefert. B prüft Stationsansichten, F die Kampagne in tools/pilot.ts. Hauptarbeit ist QA, Feinschliff und Lieferung.
Als Nächstes Browserdurchlauf und Pilot auswerten, bei Fehlern reparieren, alle sechs Ansichten prüfen, Dokumentation und Abnahme aktualisieren, fertiges dist und ZIP-Dateien liefern. Noch keine finale Abnahme. Die Cloud hat zwei virtuelle CPUs und Software-WebGL. Performance auf Spielehardware bleibt ungeprüft.
Befehle im Repo
```sh
npm ci
npm run dev
npm run validate-levels
npm test
npm run test:campaign
npm run build
npm run test:e2e
```
Siehe ARCHITECTURE.md, src/main.ts, public/levels, tests, docs/LEVELS.md.
