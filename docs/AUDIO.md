# Audio und Automap

## Audio

`Sound` erzeugt Musik, Raumklang und Effekte mit Oszillatoren und synthetischen Rauschsignalen der Web Audio API. `start()` aktiviert den Audiokontext nach einer Nutzeraktion. `configure()` setzt getrennte Regler für Musik, Effekte, Umgebung und Gesamtlautstärke. Ein Dynamikkompressor am Ausgang begrenzt Spitzen, wenn mehrere Effekte zusammenfallen. `pause()` blendet Musik, Antrieb und Raumton aus und lässt Menüinteraktionen hörbar.

Räumliche Klänge verwenden HRTF und werden mit der Entfernung leiser. Wände und geschlossene Türen dämpfen den Direktschall. Ein synthetischer Faltungshall verlängert die Nachwirkung räumlicher Effekte in größeren Hallen. Der Grundton und die Filterung der Umgebung folgen der Soundzone, etwa dem Reaktor, einem vertikalen Schacht oder dem Kryolabor.

Die zehn Waffen haben jeweils eigene Klanghüllkurven. Raketen erhalten einen bewegten Antriebsklang. Der Schiffsantrieb reagiert auf Geschwindigkeit und Boost, während die Fusionsladung einen ansteigenden Ton steuert. Gegnerbewegungen, Lasertreffer, Metalleinschläge, Maschinen, Schilde und Explosionen haben eigene Klangmuster. Warnsignale melden kritische Schiffsstruktur und den Ablauf der Evakuierungszeit.

Funksprüche klingen als Knacken und eine wortlose Stimme in der Tonlage des Sprechers. Sie belegen nur wenige Klangquellen, damit das Gefecht hörbar bleibt. Gesprochene Sprache gibt es nicht, der Text steht in der Anzeige.

Der Synthesizer erzeugt in Echtzeit tiefe Flächen, Basssequenzen und metallische Percussion. Nahe aktive Gegner mit Sichtlinie erhöhen Tempo und Rhythmusdichte. Bosskämpfe fügen tiefe Akzente hinzu. Während der Erkundung bleiben Flächen und eine zurückhaltende Sequenz hörbar.

## Karte

`StarMap(container, state)` erzeugt eine holografische Three.js-Kartenansicht. `draw()` aktualisiert erkundete Räume, bekannte Verbindungen, markierte Missionsinfrastruktur und die relative Schiffsposition samt Blickrichtung. Unbesuchte Räume und ihre Links werden ausgelassen. Ziehen dreht die Ansicht, das Mausrad zoomt; `dispose()` entfernt Renderer und Eingabe-Handler. Die Anzeige schließt sich auch mit Escape.

Die Karte ist als überlagerte, eigenständige UI-Komponente ausgelegt; der aufrufende UI-Code verwaltet ihre Sichtbarkeit und ruft `draw()` nach relevanten Erkundungs-/Zustandsänderungen auf.
