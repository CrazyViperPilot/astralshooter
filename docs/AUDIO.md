# Audio und Automap

## Audio

`Sound` erzeugt Musik, Raumklang und Effekte vollständig mit der Web Audio API; es werden keine externen Audiodateien geladen. `start()` muss nach einer Nutzeraktion aufgerufen werden, damit Browser-Autoplay-Regeln eingehalten werden. `configure()` übernimmt die separaten Gesamt-, Musik-, Effekt- und Umgebungslautstärken. `update()` verarbeitet neue `State.events` genau einmal, folgt der Schiffsposition und -ausrichtung und passt Musikdichte sowie Raumton laufend an. Räumliche Ereignisse verwenden HRTF-Panning und Distanzabfall; ein Raumhindernis filtert den Direktschall. Die Synthese nutzt kurze Oszillator- und Filterhüllkurven für Waffen, Einschläge, Explosionen, Warnungen und Interaktionen. Der adaptive, eigens erzeugte Synth-Score verdichtet sich bei Gegnern, Bossen oder kritischem Rumpf.

## Karte

`StarMap(container, state)` erzeugt eine holografische Three.js-Kartenansicht. `draw()` aktualisiert erkundete Räume, bekannte Verbindungen, markierte Missionsinfrastruktur und die relative Schiffsposition samt Blickrichtung. Unbesuchte Räume und ihre Links werden ausgelassen. Ziehen dreht die Ansicht, das Mausrad zoomt; `dispose()` entfernt Renderer und Eingabe-Handler. Die Anzeige schließt sich auch mit Escape.

Die Karte ist als überlagerte, eigenständige UI-Komponente ausgelegt; der aufrufende UI-Code verwaltet ihre Sichtbarkeit und ruft `draw()` nach relevanten Erkundungs-/Zustandsänderungen auf.
