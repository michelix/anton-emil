# Flockes Spielecke Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Eine Seite `spiele.html` mit drei Minispielen (Schneeballschlacht, Iglu bauen, Comic-Memory), Spielerwahl Anton/Emil und Rekorden.

**Architecture:** Statische Seite wie der Rest (kein Build). Spiel-Logik als reine Funktionen in `spiele/*.js` (im Browser als globale Objekte, in Node per `module.exports`), getestet mit `node --test`. `spiele.html` enthält nur Oberfläche, Zeichnen, Eingaben, Töne.

**Tech Stack:** HTML/CSS/Vanilla-JS, WebAudio, localStorage, Node `node:test` für Logik-Tests, Playwright für einen Klick-Test.

**Spec:** `docs/superpowers/specs/2026-12-21-minispiele-design.md`

## Global Constraints
- Keine externen Bibliotheken oder CDNs; Fonts aus `fonts/`, Bilder aus `img/`.
- Bilderbuch-Look: cremiger Grund `#fdf3df`, goldene Rahmen `#d4a640`, Rot `#c8202a`, Grün `#1f5a2c`/`#56a82e`, Schriften Baloo 2 und Gochi Hand.
- Alle Texte Deutsch, kurz, kindgerecht; kein Game-Over, am Ende immer Lob von Flocke.
- Per Tippen bedienbar (Handy/Tablet, mind. 48px Ziele); Tastatur als Zusatz.
- Rekorde je Spieler (`anton`/`emil`) in localStorage; Schneeball = höchste Punkte, Iglu = schnellste Zeit (Sekunden), Memory = wenigste Züge.
- `prefers-reduced-motion` respektieren.

## Review Focus
1. localStorage gesperrt (privater Modus) → Spiele laufen, nur ohne Rekord, kein Absturz.
2. Doppeltippen / schnelles Tippen bei Memory (dieselbe Karte, dritte Karte während Vergleich) → wird ignoriert.
3. Punkte bei Schneeball fallen nie unter 0; Iglu-Blöcke nie unter 0.
4. Tab wechseln / Handy sperren während Spiel → Spiel pausiert, Zeit läuft nicht weiter.
5. Handy quer/hoch drehen beim Iglu-Spiel → Spielfeld skaliert, Flocke bleibt im Feld.

---

### Task 1: Rekorde und Spielerwahl (`spiele/core.js`)
**Files:** Create `spiele/core.js`, Test `tests/core.test.js`
**Interfaces — Produces:** `Core.getBest(store, game, player) -> number|null`, `Core.saveScore(store, game, player, value, mode:'high'|'low') -> {best:number, isNew:boolean}`, `Core.safeStore(win) -> {getItem,setItem}` (Fallback auf Speicher im Arbeitsspeicher bei Fehler). Schlüssel: `spiele:<game>:<player>`.
- [ ] Tests: `saveScore` mit 'high' speichert 5 dann 3 → best 5, isNew false; 'low' 12 dann 9 → best 9, isNew true; erster Wert immer isNew true; `safeStore` mit werfendem localStorage liefert funktionierenden Ersatz.
- [ ] `node --test tests/` → FAIL, implementieren, → PASS, commit.

### Task 2: Schneeballschlacht-Logik (`spiele/schneeball.js`)
**Interfaces — Produces:** `Schneeball.DURATION = 45000`, `Schneeball.spawnDelay(elapsedMs) -> ms` = `max(450, 1100 - elapsedMs/45000*650)`, `Schneeball.pickKind(r:number) -> 'grinch'|'flocke'` (flocke wenn r<0.2), `Schneeball.hit(score, kind) -> {score, delta}` (grinch +1, flocke −1, Minimum 0).
- [ ] Tests: spawnDelay(0)=1100, spawnDelay(45000)=450; pickKind(0.1)='flocke', (0.5)='grinch'; hit(0,'flocke') → score 0; hit(3,'grinch') → 4.
- [ ] FAIL → implementieren → PASS → commit.

### Task 3: Iglu-Logik (`spiele/iglu.js`)
**Interfaces — Produces:** `Iglu.GOAL = 20`, `Iglu.caught(bearX, bearW, itemX, itemW) -> boolean` (Überlappung in normierten 0..1-Koordinaten), `Iglu.apply(blocks, kind:'block'|'grinch') -> number` (block +1 max GOAL, grinch −1 min 0), `Iglu.rows(blocks) -> number[]` (Blöcke je Reihe für Kuppel 6/5/4/3/2 = 20).
- [ ] Tests: caught(.5,.2,.55,.1) true, caught(.1,.2,.8,.1) false; apply(0,'grinch')=0; apply(19,'block')=20, apply(20,'block')=20; rows(7) → [6,1,0,0,0].
- [ ] FAIL → implementieren → PASS → commit.

### Task 4: Memory-Logik (`spiele/memory.js`)
**Interfaces — Produces:** `Memory.IDS = ['flocke','grinch','christkind','iglu','familie','geschenk']`, `Memory.newGame(rand) -> {cards:[{id,open,done}], first:null|number, moves:0, busy:false}`, `Memory.flip(state, i) -> 'ignored'|'first'|'match'|'miss'`, `Memory.cover(state)` (schließt offene, nicht gefundene Karten, busy=false), `Memory.won(state) -> boolean`.
- [ ] Tests: newGame hat 12 Karten, jede ID zweimal; flip auf dieselbe Karte zweimal → 'ignored'; Paar → 'match', moves 1; Fehlpaar → 'miss', busy true, dritte flip → 'ignored', nach cover wieder möglich; alle Paare → won true.
- [ ] FAIL → implementieren → PASS → commit.

### Task 5: Seite `spiele.html` mit allen drei Spielen
**Files:** Create `spiele.html`, `img/geschenk.jpg` (Ausschnitt aus Comic Bild 1), Modify `geheimnis.html` (Knopf „Zu Flockes Spielecke“ in der Story-Sektion).
**Consumes:** Task 1–4.
- Kopf mit Flocke-Bild, Spielerwahl (zwei große Knöpfe, Auswahl gemerkt in localStorage `spiele:spieler`), drei Kacheln mit Bild + Rekord des Spielers.
- Schneeballschlacht: 3×3 Schneehaufen (Buttons), Grinch/Flocke-Bild ploppt hoch, Zeitbalken, Treffer-Platsch, Flocke-Treffer „Aua, ich bin's doch!“.
- Iglu: Canvas, Flocke per Ziehen/Tippen links-rechts und Pfeiltasten, Blöcke (weiß) und Grinch-Bälle (grün) fallen, Kuppel wächst nach `Iglu.rows`, Stoppuhr.
- Memory: 4×3 Karten, Rückseite grüne Pfote, Vorderseite Comic-Bild.
- `visibilitychange` pausiert Schneeball/Iglu (Review Focus 4); Canvas skaliert bei `resize` (5).
- [ ] Playwright-Test `tests/spiele.e2e.js`: Seite lädt ohne Konsolenfehler; Spieler wählen; Memory starten und 12 Karten sichtbar; Schneeball starten, Haufen antippen ohne Fehler; Iglu starten, Canvas vorhanden; Rekord erscheint nach `Core.saveScore` auf Kachel.
- [ ] Screenshots Handy (390×844) und Desktop prüfen, commit, push → Vercel prüfen.
