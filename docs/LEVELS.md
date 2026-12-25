# Level erstellen

Starte das Projekt mit `npm run dev` und öffne `/editor.html`. Mit **Laden** öffnest du ein registriertes Kampagnenlevel, etwa den [Verlorenen Außenposten](../public/levels/outpost.json). **Neues Level** beginnt mit einer Andockstation und einem Ausgang. Speichere Änderungen als JSON-Export. Die Datei lässt sich später im Editor wieder importieren.

## Editor

1. **Daten** öffnet ID, Name, Beschreibung, Umgebungsthema, Nachfolger und optionale Fluchtzeit.
2. Unter **Räume** platzierst du Räume, änderst Koordinaten und Abmessungen, drehst sie in 90-Grad-Schritten und wählst Material, Lichtfarbe, Dekor und Klangzone aus. Eine Vierteldrehung tauscht X- und Z-Ausdehnung. Objekte und Gegner haben eigene Weltkoordinaten.
3. **Korridore** verbindet zwei Räume. Wähle die beiden Enden und einen Türtyp. Bei roten oder blauen Türen platzierst du eine passende Zugangskarte unter **Objekte**. Geheimtüren sind mit **F** bedienbar.
4. Über **Objekte** platzierst du Vorräte, Maschinen, Schlüsselkarten, Kontrollpunkte, einen Ausgang und andere Requisiten. Gegner bekommen Typ, Spawnposition und bei Bedarf eine Mindestschwierigkeit. Ein Text unter **Missionsziel** macht Aktivierung respektive Zerstörung zum Pflichtziel.
5. Lege unter **Start** die Spielerposition fest. Das Schiff blickt beim Start entlang der negativen Z-Achse.
6. Speichere bearbeitete Eigenschaften mit **Übernehmen**. Ziehen in der Vorschau dreht die Ansicht. Ziehen mit der rechten Maustaste verschiebt die Ansicht. **Fokus** zentriert die Auswahl und **Gesamt** zeigt die Karte. Bei aktivem Snapping runden Koordinatenänderungen auf die gewählte Schrittweite. Die Verlaufsschaltflächen im Werkzeugbereich oder **Strg+Z** und **Strg+Umschalt+Z** verwalten den Verlauf.
7. **Validieren** listet Struktur- und Spielfehler. **Testspielen** startet die aktuelle Karte in einem neuen Tab. **JSON exportieren** speichert auch Zwischenstände, die du anschließend wieder importieren kannst.

## Format und Einbindung

Das [JSON-Schema](../public/levels/level.schema.json) dokumentiert Formatversion 1. Die Engine verwendet dasselbe Format für Kampagne und Testflug.

| Feld | Bedeutung |
| --- | --- |
| `id`, `name`, `description`, `version` | Kennung aus Kleinbuchstaben, Ziffern, Bindestrichen oder Unterstrichen, Anzeigename, Beschreibung und Formatversion |
| `theme` | Palette von 0 bis 7 für Außenposten, Förderanlage, Schmelzkern, Kryostation, Drohnennest, Singularität, Salzarchiv und Hohe Warte |
| `start` | Spielerstart als `[x,y,z]`, Y zeigt nach oben |
| `rooms` | Räume mit Weltmittelpunkt `at` und vollen Weltmaßen `size`, visueller Drehung `rotation`, Materialindex 0–19, Lichtfarbe, Dekor, Soundzone und optionalem `secret` |
| `links` | Zwei Raum-IDs, aus denen das Spiel einen Tunnel, bei Bedarf eine Tür und den Navigationsübergang erzeugt. Mit `needs` öffnet ein Missionsschott schon nach dem genannten Missionsziel |
| `items` | Interaktive Objekte und Auslöser, darunter Schlüsselkarten, Maschinen, Fabriken, Wärmequellen, Kontrollpunkte und Ausgang. `who` nennt den Sprecher eines Logbuchs |
| `enemies` | Gegnertyp und Spawnposition, optional mit Mindestschwierigkeit und Missionsziel. Mit `after` erscheint der Gegner erst nach dem genannten Missionsziel |
| `next` | ID des nächsten Levels oder `null` für das Ende |
| `escape` | Optionale Frist in Sekunden ab Abschluss aller Missionsziele |
| `place` | Optionale Ortsangabe über der Lagebesprechung |
| `briefing`, `debriefing` | Optionale Gespräche vor und nach der Mission als Liste aus `who` und `text` |
| `radio` | Optionaler Funk im Flug, siehe unten |

Ein Tunnel belegt einen Querschnitt von 8 × 8. Im Spiel wird daraus ein runder, leicht gewundener Gang, und die Räume erhalten gewölbte Wände. Um Objekte und Gegner hält das Spiel automatisch Platz frei, auch dicht an der Raumgrenze. Seine Raumzentren müssen in zwei Koordinaten übereinstimmen und sich in der dritten unterscheiden. Die Tür sitzt mittig zwischen den Raumwänden. Mit `red` und `blue` öffnet die passende Berechtigung die Tür, mit `auto` die Annäherung. `secret` reagiert auf Bedienung und `mission` auf erledigte Pflichtziele. Für Pflichtziele eignen sich Terminals und Maschinen zur Bedienung sowie zerstörbare Fabriken, Fässer und Gegner. Ein Ausgang löst den Übergang erst nach Erfüllung der Pflichtziele aus.

## Geschichte und Funk

Unter **Daten** nimmt der Editor Ortsangabe, Lagebesprechung, Funk und Nachbesprechung als einfachen Text entgegen. Jede Zeile beginnt mit dem Sprecher. Beim Funk steht darüber der Anlass in eckigen Klammern:

```text
[Start]
mira: Vierhundert Meter. Ab hier hilft dir der Himmel nicht mehr.

[Raum dunkel | Stille 14]
lot: Adam Brandt. Pavel Anders. Leyla Aksoy.

[Ziel Kühlkreislauf aktivieren]
lot: Kühlung ein. Danke.
```

| Anlass | `on` | Zeitpunkt |
| --- | --- | --- |
| `[Start]` | `start` | Beginn der Mission |
| `[Raum id]` | `room` | Erstes Betreten des Raums |
| `[Ziel Name]` | `goal` | Abschluss des Missionsziels |
| `[Logbuch Sprecher]` | `log` | Lesen eines Logbuchs mit diesem Sprecher |
| `[Fertig]` | `complete` | Alle Pflichtziele erledigt |
| `[Boss 1]`, `[Boss 2]` | `boss` | Zweite und dritte Phase des Bosses |

Jeder Spruch läuft einmal je Mission. `| Stille 14` (`calm`) lässt alle Gegner für 14 Sekunden innehalten. Eine Zeile sollte höchstens 150 Zeichen lang sein. Bekannte Sprecher stehen in [cast.ts](../src/story/cast.ts), andere Namen erscheinen unverändert. In einem Zwischenschott oder bei nachrückenden Gegnern wählst du das auslösende Missionsziel direkt am Element aus.

## Registrieren

Speichere dein Level als `public/levels/<id>.json`. Trage die ID in [registry.json](../public/levels/registry.json) ein und setze für einen Kampagnenübergang bei Bedarf das `next`-Feld des Vorgängers. `npm run validate-levels` prüft alle registrierten Dateien einschließlich Dateinamen, Zielreferenzen, zyklischen Übergängen, Verbindungen und Erreichbarkeit. Danach lädt das Spiel die Karte über die Levelauswahl.

## Beispiel für eine Bergung

Platziere unter **Objekte** eine Rettungskapsel (`rescue`) in einem erreichbaren Raum. Trage unter **Missionsziel** etwa „Techniker bergen“ und als Nachricht den Funkspruch ein. Ohne Missionsziel ist die Rettung optional. Im Testflug dicht an die Kapsel fliegen und F drücken. Die Rettung erhöht den Schild um bis zu 20 Punkte und erscheint im Bordbuch. Das Objekt lässt sich nur einmal bedienen.

![Editor mit dem Außenposten](images/editor.jpg)

Die Levelauswahl folgt dem gespeicherten Freischaltstand. Um eine angehängte Mission regulär freizuschalten, verknüpfe sie über `next` mit einem erreichbaren Vorgänger. Für den direkten Test genügt **Testspielen** im Editor. Bei einem blockierten neuen Tab die Pop-up-Freigabe für den lokalen Server prüfen.
