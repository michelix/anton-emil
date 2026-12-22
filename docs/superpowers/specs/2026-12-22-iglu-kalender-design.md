# Iglu-Kalender „Flocke baut euer Iglu“

**Ziel:** Anton und Emil zählen von Heiligabend 2026 bis zur Iglu-Nacht am 14. Februar 2027 herunter und freuen sich jeden Tag ein bisschen mehr.

**Regeln** (`kalender/logik.js`)
- 52 Tage, 52 Steine: Jeder erledigte Tag setzt einen Stein.
- Anton und Emil sind abwechselnd dran, an Sonntagen und Festtagen beide zusammen.
- Verpasste Tage lassen sich nachholen, kommende bleiben zu.
- Am 14. Februar setzt Flocke fehlende Steine selbst, das Iglu wird also immer fertig und leuchtet.
- Der Stand liegt im Browser (`kalender:iglu`), für beide Kinder gemeinsam.

**Tageskarten** (`kalender/tage.js`): Aufgabe, Witz, Quiz, Wissen, Packen, Grinch, zusammen. Beim Quiz gibt es den Stein erst nach der richtigen Antwort, man darf beliebig oft raten.

**Link:** nur auf der Geheimnis-Seite, weil der Kalender das Geschenk verrät.

**Vorschau:** `kalender.html?vorschau` zeigt einen Regler für jeden Tag und speichert getrennt (`kalender:vorschau`).

**Alternative:** nur Steine ohne Aufgaben. Verworfen, weil dann jeder Tag gleich abläuft.
