# Minispiele für Anton und Emil (Design, kurz)

## Wozu
Bonus nach dem geknackten Schloss: drei kleine Spiele im Comic-Stil, damit die Seite auch nach dem Rätsel Spaß macht.

## Ziele / Nicht-Ziele
- Ziel: drei Spiele, per Tippen auf Handy/Tablet spielbar, Figuren aus dem Comic, kein Lesen nötig außer kurzen Hinweisen.
- Rekord je Spieler (Anton / Emil) bleibt im Browser gespeichert (localStorage).
- Nicht-Ziel: Online-Bestenliste, Konten, Werbung, externe Bibliotheken.
- Anti-Ziel: nichts Gruseliges, kein Frust (keine Game-Over-Strafen, immer Lob am Ende).

## Ansätze
1. **Eine Spielseite `spiele.html` mit drei Spielen hinter Kacheln** (gewählt): ein Ort, gemeinsames Spielerwahl-/Rekord-System, gleiche Optik.
2. Drei getrennte Seiten: mehr Dateien, doppelter Code.
3. Spiele direkt in `geheimnis.html`: Seite würde zu lang und schwer.

## Aufbau
- `spiele.html`: Kopf „Flockes Spielecke“, Auswahl „Wer spielt? Anton / Emil“, drei Kacheln mit Rekorden.
- Erreichbar über einen Knopf auf `geheimnis.html` (nach dem Rätsel), nicht von der Startseite.
- Stil: Bilderbuch-Look wie Comic und Druckseiten (cremiger Grund, goldene Rahmen, Baloo 2 / Gochi Hand), Bilder aus `img/`.

### Spiel 1: Schneeballschlacht
9 Schneehaufen (3×3). Grinch-Kopf taucht auf → antippen = Treffer (+1, Schneeball-Platsch). Manchmal taucht Flocke auf → nicht treffen (−1, „Aua, ich bin's doch!“). 45 Sekunden, wird schneller.

### Spiel 2: Iglu bauen
Flocke unten, per Wischen/Ziehen oder Pfeiltasten nach links/rechts. Schneeblöcke fallen, gefangene Blöcke bauen das Iglu Reihe für Reihe sichtbar auf. Ab und zu fällt ein grüner Grinch-Schneeball: fangen = ein Block fällt wieder ab. Fertig bei 20 Blöcken, Rekord = schnellste Zeit.

### Spiel 3: Comic-Memory
12 Karten (6 Paare: Flocke, Grinch, Christkind, Iglu, Familie, Geschenk). Rückseite mit grüner Pfote. Rekord = wenigste Züge.

## Dem Bauenden überlassen
Genaue Geschwindigkeiten, Töne (kurze WebAudio-Klänge wie auf den anderen Seiten), Animationen.
