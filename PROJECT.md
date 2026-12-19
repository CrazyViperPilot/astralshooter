# Projektvorgaben und Abnahme

Der praktische Prüfstand steht in [TEST_RESULTS.md](TEST_RESULTS.md). Für den Einstieg siehe [README.md](README.md).

# 5. Spielkonzept

Entwickle einen atmosphärischen Science-Fiction-Action-Shooter
mit vollständiger Bewegungsfreiheit im dreidimensionalen Raum.

Als mechanische Inspiration dient das klassische
Six-Degrees-of-Freedom-Shooter-Genre, beispielsweise Descent.

Das Spiel erhält eine vollständig eigenständige Identität.

Entwickle eigene:

- Raumschiffe
- Robotermodelle
- Waffenmodelle
- Levelgeometrien
- Texturen
- Soundeffekte
- Musik
- Benutzeroberflächen
- Hintergrundgeschichte
- Missionsnamen

Verwende keine kopierten Originalassets, Levelgrundrisse,
geschützten Figuren oder Sounds bestehender Spiele.

## Hintergrundgeschichte

Im Jahr 2387 ist der Kontakt zu mehreren unterirdischen
Industrie- und Forschungsstationen abgebrochen.

Eine experimentelle Maschinenintelligenz hat die Kontrolle über
Bergbaudrohnen, Sicherheitssysteme und autonome Fabriken übernommen.

Der Spieler steuert ein kleines, hochbewegliches Kampfschiff durch
enge Versorgungstunnel, gewaltige Maschinenhallen, Reaktorkammern
und außer Kontrolle geratene Industrieanlagen.

Seine Aufgabe ist es, die Stationen zu infiltrieren,
Überlebende zu lokalisieren, feindliche Systeme zu zerstören
und schließlich den Ursprung der Maschinenintelligenz zu finden.

## Gewünschtes Spielgefühl

- schnell
- präzise
- atmosphärisch
- düster
- technisch glaubwürdig
- intensive Feuergefechte
- räumliche Orientierung als Herausforderung
- befriedigendes Trefferfeedback
- starke audiovisuelle Rückmeldung
- Arcade-Spielbarkeit mit moderner Präsentation

Das Spiel soll sich wie ein hochwertiger Indie-Titel anfühlen.

---

# 6. Technologiestack

Bevorzugter Stack:

- Three.js
- TypeScript mit aktiviertem Strict Mode
- Vite
- WebGL 2
- Web Audio API
- Rapier 3D oder eine geeignete eigene Kollisionslösung
- Vitest
- Playwright
- glTF / GLB für geeignete 3D-Modelle
- JSON für Level- und Gameplay-Daten

Du darfst davon abweichen, wenn eine andere Technologie für die
konkreten Anforderungen nachweislich besser geeignet ist.

Babylon.js ist beispielsweise eine mögliche Alternative.

Dokumentiere wichtige Entscheidungen in DECISIONS.md.

## Grundanforderungen

- vollständig im Browser spielbar
- keine Browser-Plugins
- kein notwendiger Backend-Server für das Gameplay
- kein Benutzerkonto
- keine externen kostenpflichtigen Dienste
- keine zwingende Internetverbindung nach lokalem Download und
  Start über einen lokalen Webserver
- statisch deploybar
- Desktop-Browser als primäre Zielplattform
- Unterstützung aktueller Versionen von Chrome, Edge und Firefox
- möglichst auch Safari
- automatische Anpassung an Bildschirmgröße und Seitenverhältnis
- Vollbildmodus
- Pointer Lock
- lokales Speichern von Spielständen
- reproduzierbarer Build

Verwende lokal eingebundene Assets und Abhängigkeiten.

Vermeide unnötige externe Laufzeitabhängigkeiten.

---

# 7. Flugsteuerung — echte sechs Freiheitsgrade

Die Flugsteuerung ist eine der wichtigsten Komponenten.

Implementiere vollständige Six Degrees of Freedom.

Der Spieler muss sich unabhängig bewegen können entlang von:

- vorwärts und rückwärts
- links und rechts
- oben und unten

Zusätzlich muss er unabhängig rotieren können um:

- Pitch
- Yaw
- Roll

Es gibt im Weltraum keine dauerhaft festgelegte Oben-Richtung.

Verwende Quaternionen für die Schiffsrotation.

Verhindere Gimbal Lock.

Implementiere:

- lokale Bewegungsachsen
- konfigurierbare Beschleunigung
- sanftes Abbremsen
- einstellbare Trägheit
- begrenzte Maximalgeschwindigkeit
- präzises Strafing
- Boost
- optionalen Flugassistenten
- saubere Wandkollisionen
- Gleiten entlang von Oberflächen
- stabile Bewegung bei unterschiedlichen Bildraten
- angemessene Kameraeffekte

Die Steuerung muss präzise und intuitiv bleiben.

Kamerawackeln und Bewegungseffekte dürfen die Orientierung
nicht unnötig erschweren.

## Standardsteuerung

W / S          Vorwärts / rückwärts
A / D          Seitwärts
Leertaste      Aufwärts
Strg           Abwärts
Q / E          Rollen
Maus           Blickrichtung
Linksklick     Primärwaffe
Rechtsklick    Sekundärwaffe
Shift          Boost
Mausrad        Waffenwechsel
1–5            Primärwaffen auswählen
F              Interaktion
M              3D-Karte
Esc            Pause
F11            Browser-Vollbild, soweit verfügbar

Alle wichtigen Tasten müssen neu belegbar sein.

Ergänze nach Möglichkeit Gamepad-Unterstützung.

---

# 8. Grafik und Art Direction

Die visuelle Qualität hat hohe Priorität.

Das fertige Spiel darf nicht wie eine unbearbeitete
Three.js-Technikdemo aussehen.

## Stilrichtung

- düstere industrielle Science-Fiction
- glaubwürdige Metalloberflächen
- abgenutzte Maschinen
- Wartungstunnel
- schwere Stahltüren
- sichtbare Rohrleitungen
- Energieleitungen
- leuchtende Warnstreifen
- holografische Anzeigen
- animierte Maschinen
- farblich unterscheidbare Stationsbereiche
- geheimnisvolle Reaktorkammern
- räumlich wirkende Beleuchtung
- kontrollierte Neon-Akzente

Orientiere dich an einer modernen, detailreichen
Science-Fiction-Ästhetik mit bewusst gestalteten Farbkontrasten.

## Materialien und Texturen

Implementiere hochwertige Materialien mit:

- Albedo
- Normal Maps
- Roughness
- Metalness
- Ambient Occlusion, wo sinnvoll
- Emissive Maps
- wiederverwendbaren Trim Sheets
- Decals
- Schmutz
- Kratzern
- Verschleiß
- Schrauben
- Wartungsmarkierungen
- Stationsnummern
- Warnsymbolen

Verwende nach Möglichkeit Texturen mit 1024 oder 2048 Pixeln
Auflösung, abhängig vom Einsatzzweck und Performancebudget.

Erstelle eine wiederverwendbare Materialbibliothek.

Mindestens 20 visuell unterscheidbare, tatsächlich verwendete
Oberflächenmaterialien.

Wenn geeignete Assets fehlen:

- erstelle sie prozedural
- verwende verfügbare Bildgenerierungswerkzeuge
- generiere geometrische Details per Code
- verwende nachweislich geeignete CC0-Assets
- erstelle eigene Modelle mit verfügbaren 3D-Werkzeugen

Verwende ausschließlich Assets mit geeigneten Nutzungsrechten.

Dokumentiere Quellen und Lizenzen.

## Beleuchtung

Implementiere:

- dynamische Lichter
- emissive Oberflächen
- Lichtimpulse beim Abfeuern
- farbige Lichtquellen
- pulsierende Reaktoren
- flackernde defekte Lampen
- rote Alarmbeleuchtung
- lokale Nebeleffekte, wo sinnvoll
- vorberechnete Beleuchtung oder Ambient Occlusion
- performante Schattenlösungen

## Postprocessing

Implementiere je nach Performance:

- dezentes Bloom
- Tone Mapping
- Antialiasing
- dezente Vignette
- Trefferfeedback
- Energie- und Schildverzerrungen
- optionale Screen-Space-Effekte

Vermeide übertriebenes Bloom, starke Bewegungsunschärfe und
dauerhafte chromatische Aberration.

Die Lesbarkeit des Spiels steht an erster Stelle.

## Partikeleffekte

- Funken
- Rauch
- Trümmer
- Plasma
- Energieentladungen
- Raketenschweife
- Laser-Einschläge
- Explosionen
- Schildtreffer
- schwebende Staubpartikel
- elektrische Lichtbögen
- beschädigte Maschinen mit austretendem Dampf

Implementiere Partikel-Pooling und geeignete Performancegrenzen.

---

# 9. Spielerschiff und Cockpit

Erstelle ein eigenes futuristisches Kampfschiff.

Das Spiel wird aus der Ego-Perspektive gespielt.

Implementiere ein visuell hochwertiges optionales 3D-Cockpit mit:

- sichtbaren Cockpitrahmen
- animierten Instrumenten
- Energieanzeigen
- Schildanzeigen
- Munitionsanzeigen
- Warnleuchten
- Zielsystem
- dezenten Bewegungen bei Beschleunigung
- Schadenseffekten

Das Cockpit darf die Sicht nicht zu stark einschränken.

Biete zusätzlich einen minimalistischen HUD-Modus ohne Cockpit an.

---

# 10. Waffensystem

Entwickle ein datengetriebenes und modular erweiterbares
Waffensystem.

Waffenparameter sollen über Konfigurationsdateien anpassbar sein.

## Primärwaffen

### 1. Puls-Laser

- präzise
- hohe Feuerrate
- niedriger Energieverbrauch
- aufrüstbar
- sichtbare Energieprojektile

### 2. Plasmawerfer

- grüne oder türkise Plasmakugeln
- mittlerer Flächenschaden
- starke Beleuchtungseffekte
- höherer Energieverbrauch

### 3. Gatling-Kanone

- projektilbasiert
- hohe Feuerrate
- begrenzte Munition
- rotierende Waffenmechanik
- mechanischer Sound

### 4. Ionenkanone

- elektrische Entladungen
- zeitweise Störung gegnerischer Systeme
- begrenzte Kettenreaktionen

### 5. Fusionskanone

- aufladbarer Schuss
- sehr hoher Schaden
- hoher Energieverbrauch
- kräftiges audiovisuelles Feedback

## Sekundärwaffen

### 1. Standardraketen

- hohe Geschwindigkeit
- Explosionsradius
- begrenzte Munition

### 2. Lenkraketen

- Zielerfassung
- akustisches Lock-on-Feedback
- glaubwürdige Flugbahn
- begrenzte Wendigkeit

### 3. Schwarmraketen

- mehrere kleine Projektile
- Aufteilung auf geeignete Ziele

### 4. Schwere Sprengraketen

- großer Explosionsradius
- hoher Schaden
- mögliche Selbstbeschädigung

### 5. Annäherungsminen

- platzierbar
- Gegnererkennung
- verzögerte Aktivierung

## Allgemeine Waffenanforderungen

- individuelle Sounds
- individuelle Projektilmodelle
- individuelle Einschlagseffekte
- Mündungsfeuer
- dynamische Beleuchtung
- nachvollziehbare Treffererkennung
- kontinuierliche Kollisionsprüfung für schnelle Projektile
- keine Projektile durch Wände
- ausgewogenes Balancing
- unterschiedliche taktische Einsatzmöglichkeiten
- sichtbare Waffenupgrades

---

# 11. Gegner und künstliche Intelligenz

Die Gegner sollen intelligent, abwechslungsreich und fair wirken.

Sie dürfen den Spieler nicht einfach nur direkt anfliegen.

Implementiere ein modulares KI-System, beispielsweise auf Basis
einer hierarchischen Zustandsmaschine, Utility AI oder Behavior Trees.

## Wahrnehmung

Gegner berücksichtigen:

- tatsächliche Sichtlinie
- Sichtfeld
- Entfernung
- Geräusche
- Schüsse
- letzte bekannte Spielerposition
- Warnmeldungen anderer Gegner
- eigene verbleibende Lebensenergie
- verfügbare Fluchtrouten

Kein permanentes Wissen über die Spielerposition durch Wände.

## Navigation

Implementiere echte dreidimensionale Navigation.

Verwende beispielsweise:

- einen dreidimensionalen Navigationsgraphen
- verbundene Raum- und Portalgraphen
- A*-Pfadfindung
- lokale Hindernisvermeidung
- Ausweichmanöver
- Kollisionsvermeidung zwischen Gegnern
- Erkennung feststeckender Gegner
- dynamische Neuberechnung bei geschlossenen Türen

## Verhaltensweisen

- Patrouillieren
- Untersuchen von Geräuschen
- Suchen
- Verfolgen
- Distanz halten
- seitliches Ausweichen
- Angriff aus mehreren Richtungen
- Flankieren
- Hinterhalte
- Rückzug
- Deckung suchen
- Verstärkung rufen
- vorausberechnetes Zielen
- unterschiedliche Reaktionszeiten
- Zusammenarbeit verschiedener Gegnertypen

## Gegnertypen

Implementiere mindestens acht reguläre Gegnertypen.

1. Scout-Drohne
   Schnell, leicht gepanzert, alarmiert andere Einheiten.

2. Angriffsdrohne
   Ausgewogener Standardgegner mit Laserwaffen.

3. Schwerer Wächter
   Langsam, stark gepanzert, hohe Feuerkraft.

4. Raketenjäger
   Hält Abstand und verwendet Lenkraketen.

5. Reparaturdrohne
   Unterstützt beschädigte Gegner.

6. Tarnjäger
   Verwendet zeitweise optische Tarnung und Hinterhalte.

7. Minenleger
   Kontrolliert Engstellen und Fluchtwege.

8. Scharfschützendrohne
   Verwendet aufgeladene Präzisionsschüsse mit erkennbarer
   Vorwarnung.

Alle Gegnertypen erhalten:

- eigene erkennbare Silhouette
- eigenes 3D-Modell
- eigene Bewegungsmuster
- charakteristische Geräusche
- individuelles Verhalten
- eigene Bewaffnung
- unterschiedliche Schwachstellen
- eigene Zerstörungseffekte

## Endgegner

Implementiere mindestens drei eigenständige Bossgegner.

Jeder Boss besitzt:

- mehrere Kampfphasen
- sichtbare Schwachstellen
- erkennbare Angriffsmuster
- spezielle Fähigkeiten
- eine eigene Kampfarena
- eine dramatische Zerstörungssequenz

Erhöhe den Schwierigkeitsgrad durch anspruchsvollere
Verhaltensweisen und angemessenes Balancing.

Vermeide Gegner, deren Herausforderung ausschließlich aus
extrem hohen Lebenspunkten besteht.

---

# 12. Levelsystem und Erweiterbarkeit

Entwickle von Anfang an eine vollständig datengetriebene
Levelarchitektur.

Neue Level müssen später hinzugefügt werden können, ohne Änderungen
am eigentlichen Engine-Quellcode vornehmen zu müssen.

Verwende ein versioniertes Leveldatenformat, vorzugsweise JSON.

Ein Level enthält mindestens:

- ID
- Name
- Beschreibung
- Versionsnummer
- Umgebungsthema
- Spielerstartposition
- Räume
- Korridore
- Verbindungen
- Türen
- Schlüssel
- Materialien
- Lichtquellen
- Dekorationen
- Gegner
- Spawnpunkte
- Navigationsdaten
- Pickups
- Missionsziele
- Trigger
- Soundzonen
- Geheimräume
- Checkpoints
- Ausgang
- Verweis auf das nächste Level

Erstelle:

- ein dokumentiertes JSON-Schema
- einen Level-Loader
- einen Level-Validator
- eine Level-Registry
- wiederverwendbare Raum- und Tunnelmodule
- eine Beispiel-Leveldatei
- eine Anleitung zum Erstellen neuer Level
- ein Werkzeug zum Prüfen neuer Level

Erkenne automatisch:

- unerreichbare Missionsziele
- fehlende Verbindungen
- ungültige Referenzen
- Schlüssel hinter den zugehörigen verschlossenen Türen
- Spawnpunkte innerhalb von Wänden
- nicht erreichbare Ausgänge
- fehlende Materialien und Assets

## Kampagne

Erstelle mindestens sechs vollständig ausgearbeitete,
unterschiedliche und durchspielbare Level.

### Level 1 — Verlorener Außenposten

- Einführung in die Steuerung
- erste Kampfdrohnen
- Wartungstunnel
- kleine Industriehallen
- erste verschlossene Türen
- erste Geheimräume

### Level 2 — Die Förderanlage

- vertikale Bergbauschächte
- Fördermaschinen
- bewegliche Industrieanlagen
- größere Gegnergruppen
- verschiedene Zugangswege

### Level 3 — Der Schmelzkern

- glühende Schmelzöfen
- orangefarbene Beleuchtung
- thermische Gefahren
- komplexe industrielle Räume
- erster Bosskampf

### Level 4 — Kryostation

- vereiste Maschinen
- kalte bläuliche Beleuchtung
- beschädigte Stromversorgung
- eingeschränkte Sicht
- Hinterhalte und Tarngegner

### Level 5 — Das Drohnennest

- autonome Produktionsanlagen
- Gegnerfabriken
- komplexe räumliche Verbindungen
- zerstörbare Produktionsmodule
- zweiter Bosskampf

### Level 6 — Die Singularität

- fremdartige KI-Architektur
- gewaltige Energiekammern
- dynamische Beleuchtung
- anspruchsvolle Kämpfe
- mehrstufiger Endgegner
- abschließende Fluchtsequenz
- Abspann

## Umfang pro Level

Orientierungswerte:

- 12–25 sinnvoll gestaltete Räume oder vergleichbare Bereiche
- mehrere vertikale Verbindungen
- mindestens zwei Geheimnisse
- unterschiedliche Gegnerkombinationen
- mindestens ein individuelles Missionsziel
- mehrere markante Orientierungspunkte
- abwechslungsreiche Raumformen
- alternative Wege, wo sinnvoll
- ungefähr 10–20 Minuten Spielzeit beim ersten Durchspielen

Ziel ist eine Kampagne von ungefähr 60–120 Minuten.

Vermeide rein zufällig aneinandergereihte rechteckige Räume.

Jedes Level benötigt eine eigene visuelle und spielerische Identität.

---

# 13. Level-Editor

Erstelle zusätzlich einen separaten browserbasierten Level-Editor.

Dieser darf nach Fertigstellung des Kernspiels entwickelt werden,
gehört aber zum vollständigen Projektumfang.

Aufruf beispielsweise über:

/editor.html

Der Editor soll mindestens ermöglichen:

- Neues Level erstellen
- vorhandenes Level laden
- JSON importieren
- JSON exportieren
- Räume platzieren
- Räume verschieben und drehen
- Korridore erstellen
- Türen platzieren
- Gegner platzieren
- Pickups platzieren
- Lichtquellen bearbeiten
- Materialien auswählen
- Startposition festlegen
- Missionsziele definieren
- 3D-Vorschau
- Raster und Snapping
- Rückgängig und Wiederholen
- Level validieren
- Level direkt testspielen

Der Editor soll dieselben Datenformate und denselben Level-Loader
wie das Hauptspiel verwenden.

Dokumentiere den Editor so, dass ich später selbst eigene Level
erstellen kann.

---

# 14. Gameplay-Systeme

Implementiere:

- Schilde
- Schiffsstruktur
- Energie
- Munitionssystem
- Waffenupgrades
- Boost-Energie
- Energie-Ladestationen
- Reparaturstationen
- unterschiedliche Schlüssel oder Zugangskarten
- automatische Türen
- verriegelte Türen
- geheime Türen
- zerstörbare Objekte
- explosive Behälter
- schaltbare Maschinen
- interaktive Terminals
- Missionsziele
- Checkpoints
- Punktesystem
- Levelstatistiken
- Geheimnisse
- sammelbare Hintergrundinformationen

## Power-ups

- Schildaufladung
- Energieaufladung
- Reparatur
- Raketenmunition
- Spezialmunition
- Waffenverbesserungen
- temporäre Unverwundbarkeit
- temporäre Tarnung
- temporärer Schadensbonus

## Schwierigkeitsgrade

- Einsteiger
- Normal
- Veteran
- Albtraum

Passe dabei unter anderem an:

- Reaktionsgeschwindigkeit
- Zielgenauigkeit
- taktisches Verhalten
- Gegnerzusammensetzung
- Ressourcenverfügbarkeit
- Schaden

---

# 15. Dreidimensionale Automap

Implementiere eine interaktive 3D-Karte.

Die Karte zeigt:

- bereits erkundete Bereiche
- aktuelle Spielerposition
- Blickrichtung
- bekannte Türen
- verschlossene Bereiche
- entdeckte Missionsziele
- bekannte Ladestationen
- bereits entdeckte Geheimräume

Die Karte muss frei drehbar und zoombar sein.

Unbekannte Levelbereiche werden erst nach Erkundung sichtbar.

Gestalte die Karte als futuristische holografische Darstellung.

---

# 16. Sounddesign und Musik

Sound ist ein verpflichtender Bestandteil des Spiels.

Entwickle ein vollständiges Audiosystem mit Web Audio API.

## Räumliches Audio

- dreidimensionale Positionierung
- entfernungsabhängige Lautstärke
- Stereo-Panning oder HRTF
- unterschiedliche Raumakustik
- gedämpfte Geräusche hinter Wänden
- Hall in großen Maschinenhallen
- dynamische Lautstärkebegrenzung

## Soundeffekte

Erstelle individuelle Sounds für:

- alle Waffen
- aufladbare Waffen
- Laser-Einschläge
- Metalltreffer
- Explosionen
- Raketenantrieb
- Zielerfassung
- Schiffsantrieb
- Boost
- beschädigte Schilde
- zerstörte Schilde
- kritische Schiffsstruktur
- Türen
- Terminals
- Energieaufnahme
- Waffenaufnahme
- Maschinen
- Reaktoren
- Gegnerbewegungen
- Gegneralarme
- Bossgegner
- Menüinteraktionen
- Missionsabschluss

## Musik

Entwickle einen eigenständigen atmosphärischen
Industrial-Sci-Fi-Soundtrack.

Gewünschte Elemente:

- tiefe Synthesizer
- industrielle Percussion
- düstere Ambient-Flächen
- rhythmische elektronische Sequenzen
- dynamische Kampfmusik
- intensive Bossmusik
- ruhige Erkundungsmusik

Die Musik soll je nach Spielsituation dynamisch zwischen
verschiedenen Intensitätsstufen wechseln.

Nutze bei Bedarf prozedurale Synthese oder lokal generierte
Audiodateien.

Verwende keine unzulässig übernommenen Musikstücke.

Berücksichtige Browser-Autoplay-Beschränkungen.

Implementiere separate Lautstärkeregler für:

- Gesamtlautstärke
- Musik
- Soundeffekte
- Umgebungsgeräusche

---

# 17. Benutzeroberfläche

Erstelle eine hochwertige, konsistente
Science-Fiction-Benutzeroberfläche.

## Hauptmenü

- animierter 3D-Hintergrund
- eigenes Spiellogo
- Neues Spiel
- Fortsetzen
- Spiel laden
- Levelauswahl
- Einstellungen
- Steuerung
- Credits

## HUD

- Fadenkreuz
- Schildanzeige
- Schiffszustand
- Energie
- aktive Waffen
- Munition
- Zielerfassung
- Bedrohungsanzeige
- Trefferindikatoren
- Missionsziel
- Schlüssel
- Warnmeldungen

## Weitere Menüs

- Pause
- Spiel speichern
- Spiel laden
- Game Over
- Level abgeschlossen
- Kampagne abgeschlossen
- Statistikübersicht

## Einstellungen

- Grafikqualität
- Renderauflösung
- Sichtfeld
- Schatten
- Bloom
- Partikeldichte
- Antialiasing
- Cockpit ein/aus
- Kamerawackeln
- Mausgeschwindigkeit
- invertierte Maus
- Flugassistent
- individuelle Tastenbelegung
- Audioeinstellungen

Alle Einstellungen sollen persistent gespeichert werden.

---

# 18. Spielstände

Implementiere ein robustes lokales Spielstandsystem.

Verwende LocalStorage oder IndexedDB, abhängig von der Datenmenge.

Unterstütze:

- mindestens fünf manuelle Speicherplätze
- automatisches Speichern
- Checkpoints
- Kampagnenfortschritt
- freigeschaltete Level
- Waffen und Upgrades
- verbleibende Ressourcen
- Gegnerzustände
- Türzustände
- Missionsfortschritt
- Einstellungen
- versionierte Speicherformate
- Erkennung beschädigter Speicherstände
- Export und Import von Spielständen

---

# 19. Softwarearchitektur

Verwende eine übersichtliche, modulare Projektstruktur.

Beispiel:

src/
  core/
  engine/
  rendering/
  physics/
  input/
  player/
  weapons/
  enemies/
  ai/
  navigation/
  levels/
  missions/
  particles/
  audio/
  ui/
  editor/
  persistence/
  config/
  utils/

public/
  assets/
    textures/
    models/
    sounds/
    music/
    fonts/
  levels/

tests/
  unit/
  integration/
  e2e/

docs/
tools/

Trenne Spiellogik, Darstellung, Audio und Leveldaten sauber
voneinander.

Vermeide:

- riesige monolithische Dateien
- unnötige globale Zustände
- fest im Quellcode eingebaute Level
- duplizierte Gameplay-Logik
- unnötige Abhängigkeiten
- permanente Speicherallokationen innerhalb der Render-Schleife
- unkontrolliertes Erzeugen von GPU-Ressourcen

Implementiere geeignete Systeme für:

- Asset-Management
- Objekt-Pooling
- Event-Kommunikation
- Zustandsverwaltung
- Ressourcenfreigabe
- Levelwechsel
- Fehlerbehandlung
- Debugging

---

# 20. Performance

Performance ist ein verbindliches Entwicklungsziel.

Zielwerte auf einem geeigneten durchschnittlichen Gaming-PC:

- 60 FPS bei 1920 × 1080 und hoher Grafikqualität
- mindestens 30 FPS auf schwächerer Hardware mit reduzierten Details

Implementiere Qualitätsstufen:

- Niedrig
- Mittel
- Hoch
- Ultra
- Benutzerdefiniert

Nutze nach Bedarf:

- Frustum Culling
- Portal Culling
- raumbasiertes Visibility Culling
- Instanced Rendering
- zusammengefasste statische Geometrie
- Level of Detail
- Texture Atlases
- komprimierte Texturen
- Object Pooling
- begrenzte dynamische Lichtquellen
- adaptive Renderauflösung
- zeitlich verteilte KI-Berechnungen
- Spatial Partitioning
- effiziente Kollisionsabfragen
- Lazy Loading und Preloading

Implementiere einen deaktivierbaren Performance-Monitor mit:

- FPS
- Frame Time
- Draw Calls
- Dreiecksanzahl
- aktiven Gegnern
- aktiven Projektilen
- aktiven Partikeln

Prüfe insbesondere Speicherlecks bei:

- Levelwechsel
- Neustart
- Tod und Respawn
- Laden von Spielständen
- wiederholten Explosionen
- längeren Spielsitzungen

Dokumentiere gemessene Leistungswerte inklusive Testumgebung.

Behaupte keine Performancewerte, die du nicht tatsächlich messen
konntest.

---

# 21. Entwicklungsphasen

Bearbeite die folgenden Phasen selbstständig.

## Phase 0 — Projektinitialisierung

- Umgebung analysieren
- verfügbare Modelle und Werkzeuge prüfen
- Projektgedächtnis anlegen
- Architektur definieren
- Git initialisieren, falls erforderlich
- Abhängigkeiten installieren
- Build und Testsystem einrichten
- Aufgaben für Subagenten vorbereiten

## Phase 1 — Spielbarer technischer Kern

- 3D-Rendering
- Flugsteuerung
- Maussteuerung
- Kollisionen
- Testumgebung
- grundlegende Waffen
- erster Gegner
- grundlegender Sound

## Phase 2 — Hochwertiger Vertical Slice

Erstelle einen vollständig polierten Spielabschnitt mit:

- finalitätsnaher Grafik
- hochwertigen Texturen
- dynamischer Beleuchtung
- detaillierter Umgebung
- mehreren Gegnertypen
- Laser und Raketen
- Explosionen
- räumlichem Sound
- HUD
- einem Missionsziel
- funktionierendem Ausgang

Verwende diesen Abschnitt als Qualitätsreferenz für den Rest
des Spiels.

Fahre anschließend automatisch mit der nächsten Phase fort.

## Phase 3 — Vollständige Spielsysteme

- alle Waffen
- alle regulären Gegner
- vollständige KI
- Navigation
- Schilde und Energie
- Upgrades
- Türen und Schlüssel
- Missionen
- Spielstände
- Automap

## Phase 4 — Kampagne

- alle sechs Level
- alle drei Bosskämpfe
- Geheimnisse
- Missionsskripte
- Hintergrundgeschichte
- Levelübergänge
- Abschlusssequenz

## Phase 5 — Präsentation

- Hauptmenü
- Cockpit
- finales HUD
- Einstellungen
- Soundtrack
- Audio-Mixing
- visuelle Effekte
- Animationen
- Benutzerführung

## Phase 6 — Level-Editor

- Editoroberfläche
- Levelbearbeitung
- Import und Export
- Validierung
- Testspielmodus
- Dokumentation

## Phase 7 — Qualitätssicherung

- automatisierte Tests
- Browser-Tests
- vollständige Durchspieltests
- Balancing
- Performanceoptimierung
- Behebung gefundener Fehler
- Überprüfung der visuellen Qualität

## Phase 8 — Veröffentlichungsvorbereitung

- Produktionsbuild
- saubere Projektstruktur
- Installationsanleitung
- Benutzerhandbuch
- Entwicklerdokumentation
- Leveldesign-Anleitung
- Lizenzübersicht
- vollständiges Projektarchiv

Veröffentliche das Projekt nicht ohne entsprechende Autorisierung
auf externen Plattformen.

---

# 22. Visuelle Qualitätskontrolle

Prüfe das Ergebnis regelmäßig in einem tatsächlich ausgeführten
Browser, sofern entsprechende Werkzeuge verfügbar sind.

Erstelle Screenshots aus unterschiedlichen Spielsituationen.

Überprüfe diese Screenshots visuell.

Achte besonders auf:

- fehlende Texturen
- monotone Oberflächen
- unnatürliche Beleuchtung
- zu dunkle Räume
- überstrahlte Lichtquellen
- leere Räume
- schwebende Objekte
- fehlerhafte Geometrie
- schlecht erkennbare Gegner
- abgeschnittene HUD-Elemente
- unlesbare Schrift
- störende Kameraeffekte
- unprofessionell wirkende Menüs

Arbeite in einem wiederholten Qualitätszyklus:

Implementieren → Ausführen → Screenshot erstellen →
visuell beurteilen → verbessern → erneut testen.

Führe diesen Zyklus für alle sechs Level durch.

Vergleiche jedes Level mit dem festgelegten Qualitätsstandard
des Vertical Slice.

Ein technisch funktionierender Build allein genügt nicht als
visuelle Abnahme.

Wenn Browser- oder Screenshot-Werkzeuge fehlen, dokumentiere
die fehlende Prüfmöglichkeit und führe alle anderen verfügbaren
Tests durch.

---

# 23. Automatisierte Tests

Erstelle geeignete Unit-, Integrations- und End-to-End-Tests.

Teste mindestens:

- Quaternionenrotation
- Bewegung in allen sechs Freiheitsgraden
- bildratenunabhängige Bewegung
- Wandkollisionen
- Projektilkollisionen
- Explosionsschaden
- Waffenwechsel
- Energieverbrauch
- Munitionsverbrauch
- Schildschaden
- Tod und Respawn
- KI-Zustandswechsel
- Sichtlinienprüfung
- Navigation
- Türen
- Schlüssel
- Trigger
- Missionsabschluss
- Levelübergänge
- Speichern und Laden
- Einstellungen
- Levelvalidierung
- Editor-Import und -Export

Erstelle zusätzliche Entwicklungswerkzeuge für:

- direkte Levelauswahl
- Unverwundbarkeit im Debug-Modus
- freie Kamera
- Anzeige von Kollisionskörpern
- Anzeige von Navigationsgraphen
- Anzeige von KI-Zuständen
- Spawn einzelner Gegner
- Testen einzelner Waffen
- automatisierte Level-Prüfung

Debug-Funktionen dürfen im normalen Spielbetrieb nicht
versehentlich aktiv sein.

Teste wiederholt längere Spielsitzungen.

Prüfe die Browserkonsole auf Fehler und unbehandelte Exceptions.

Behebe reproduzierbare Fehler vor der finalen Abnahme.

---

# 24. Definition of Done

Das Projekt darf erst als vollständig abgeschlossen gelten, wenn
folgende Kriterien erfüllt sind. Die Häkchen beziehen sich auf die dokumentierten Tests und Sichtprüfungen. Für die sechs Missionen gilt der erfolgreiche Pilotendurchlauf auf Einsteiger. Einschränkungen siehe [BUGS.md](BUGS.md).

- [x] Das Spiel startet im Browser.
- [x] Der Produktionsbuild funktioniert.
- [x] Die vollständige 6DOF-Steuerung funktioniert.
- [x] Kollisionen sind stabil.
- [x] Alle fünf Primärwaffen funktionieren.
- [x] Alle fünf Sekundärwaffen funktionieren.
- [x] Mindestens acht reguläre Gegnertypen sind vorhanden.
- [x] Alle drei Bossgegner funktionieren.
- [x] Die Gegner navigieren durch dreidimensionale Räume.
- [x] Alle sechs Level sind vollständig spielbar.
- [x] Alle Level sind regulär abschließbar.
- [x] Die gesamte Kampagne besitzt einen Anfang und ein Ende.
- [x] Sämtliche Missionsziele funktionieren.
- [x] Die Grafik enthält hochwertige Texturen.
- [x] Beleuchtung und Effekte funktionieren.
- [x] Das Cockpit ist vorhanden.
- [x] Die Automap funktioniert.
- **UNVERIFIED** · Räumliche Soundeffekte sind per Web Audio implementiert und technisch angesteuert. Ein Hörtest fehlt.
- [x] Musik ist vorhanden.
- [x] Das Hauptmenü ist vollständig.
- [x] Einstellungen werden gespeichert.
- [x] Spielstände können gespeichert und geladen werden.
- [x] Die Schwierigkeitsgrade funktionieren.
- [x] Der Level-Editor funktioniert.
- [x] Neue Level können ohne Engine-Änderungen hinzugefügt werden.
- [x] Der Level-Validator funktioniert.
- [x] Automatisierte Tests sind erfolgreich.
- [x] Keine bekannten kritischen Fehler.
- [x] Keine offensichtlichen fehlenden Assets.
- [x] Keine sichtbaren Entwicklungsplatzhalter.
- [x] Keine relevanten unbehandelten Laufzeitfehler.
- [x] Performance wurde für die verfügbare Software-WebGL-Umgebung gemessen.
- **UNVERIFIED** · Die Bildraten auf den beiden Hardwarezielklassen sind offen.
- [x] Die Bedienungsanleitung ist vorhanden.
- [x] Die Entwicklerdokumentation ist vorhanden.
- [x] Die Asset-Lizenzen sind dokumentiert.
- [x] Ein vollständiges Projektarchiv ist vorhanden.
- [x] Ein statisch deploybarer Produktionsbuild ist vorhanden.

Markiere ausschließlich tatsächlich überprüfte Kriterien als
erfüllt.

Kann ein Kriterium aufgrund der Umgebung nicht überprüft werden,
markiere es ausdrücklich als UNVERIFIED.

Erkläre das Projekt nicht fälschlich für vollständig getestet.

---
