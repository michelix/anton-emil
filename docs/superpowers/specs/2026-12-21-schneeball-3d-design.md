# Schneeballschlacht in 3D (Design, kurz)

## Wozu
Die 2D-Schneeballschlacht ist zu langweilig. Wunsch: spannender, in 3D, mit Sound, mit Anton bzw. Emil als Figur. Open-Source-Engine im Browser.

## Ziele / Nicht-Ziele / Anti-Ziele
- Ziel: 3D-Nachtszene am Nebelhorn (Sterne, Berge, Tannen, leuchtendes Iglu), Sicht über die Schulter des gewählten Kindes hinter einer Schneemauer.
- Tippen/Klicken auf einen Punkt → Schneeball fliegt mit Wurfbahn dorthin.
- Grinch springt hinter Schneehaufen/Tannen hervor, rennt seitwärts, wirft grüne Schneebälle zurück; die kann man in der Luft abschießen. Treffer auf den Spieler: Bildschirm kurz voll Schnee, kein Ausscheiden.
- Flocke taucht auf, nicht treffen (−1, min 0).
- 3 Wellen à 15 s (gesamt 45 s), letzte Welle Grinch auf Schlitten. 3 Treffer in Folge → goldener Riesen-Schneeball (3 Punkte).
- Sound: Wurf, Platsch, Treffer, Grinch-Lachen, Flocke-Aua, Wellen-Gong, Musik leise; stummschaltbar.
- Spielerfigur Anton/Emil mit Gesicht aus der Iglu-Illustration (img/iglu-nacht.jpg; links = Anton, rechts = Emil, Annahme, leicht tauschbar).
- Rekorde wie bisher (Core, Spiel 'schneeball', höchste Punkte).
- Nicht-Ziel: Blender-Modelle (Blender nicht verfügbar), Online-Rekorde.
- Anti-Ziel: gruselig, ruckelig auf Handy, Laden von fremden Servern.

## Ansätze
1. **Three.js (MIT), lokal im Repo, Figuren als Low-Poly im Code** (gewählt): klein, schnell auf Handy, keine Asset-Pipeline.
2. Babylon.js: mächtiger, aber deutlich größer.
3. Blender-GLB-Modelle: schöner möglich, aber Blender fehlt hier und Dateien werden groß.

## Rahmen
- Kein CDN; three.module.min.js + LICENSE unter `vendor/three/`.
- Fällt auf die bisherige 2D-Version zurück, wenn WebGL fehlt.
- Pause bei Tab-Wechsel, Größenanpassung beim Drehen, prefers-reduced-motion (weniger Partikel/Wackeln).
- Jede Änderung als PR, Autor michelix.
