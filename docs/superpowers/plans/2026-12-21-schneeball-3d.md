# Schneeballschlacht 3D Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Die Schneeballschlacht in `spiele.html` wird ein 3D-Spiel mit Three.js: Wurfbahnen, Grinch wirft zurück, 3 Wellen, Sound, Anton/Emil als Figur.

**Architecture:** Reine Spiel-Logik in `spiele/schnee3d-logic.js` (UMD wie die anderen Module, Node-Tests). 3D-Welt und Figuren in `spiele/schnee3d-scene.js` (ES-Modul, importiert `../vendor/three/three.module.min.js`). Spielablauf, Eingabe, Sound, HUD in `spiele/schnee3d.js` (ES-Modul), angedockt an `spiele/ui.js` über eine kleine Brücke `window.Schnee3D`. Ohne WebGL läuft die bestehende 2D-Version.

**Tech Stack:** Three.js (MIT, npm-Paket `three`, Version aktuell stabil), WebAudio, node:test, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-21-schneeball-3d-design.md`

## Global Constraints
- Kein CDN, keine fremden Server; Three.js liegt in `vendor/three/` mit LICENSE.
- Alle Texte Deutsch, kurz, kindgerecht; kein Ausscheiden, am Ende Lob von Flocke (bestehender `finish()`-Dialog in ui.js).
- Gesamtdauer 45 s = 3 Wellen à 15 s; Rekord über `Core.saveScore(store,'schneeball',player,score,'high')` wie bisher.
- Punkte: Grinch +1, goldener Ball auf Grinch +3, Flocke −1 (min 0), abgeschossener Grinch-Ball +1; getroffen werden kostet keine Punkte, nur 1,2 s Schnee auf dem Schirm.
- Gesichter: `img/anton-gesicht.jpg` = linker Junge, `img/emil-gesicht.jpg` = rechter Junge aus `img/iglu-nacht.jpg`.
- Bilderbuch-Farben wie der Rest (Rot #c8202a, Grün #1f5a2c/#56a82e, Gold #d4a640); Grinch moosgrün mit dunkelgrüner Kapuze, Flocke weiß mit rot-weißem Schal.
- Muss auf einem Mittelklasse-Handy flüssig laufen: Pixelratio max 2, keine Schatten-Maps größer 1024, < 150 Draw-Calls.
- prefers-reduced-motion: keine Kamerawackler, weniger Partikel.
- Commits als `michelix <3996174+michelix@users.noreply.github.com>` mit Co-Authored-By Claude.

## Review Focus
1. Kein WebGL (oder Kontext verloren) → 2D-Version startet, kein leerer Schirm.
2. Tab wechseln während Welle → alles friert ein (auch Grinch-Würfe und Musik), weiter ohne Zeitsprung.
3. Schnelles Mehrfach-Tippen → nicht mehr als 3 eigene Bälle gleichzeitig in der Luft; kein Absturz, keine Speicherlecks (Bälle/Partikel werden entfernt).
4. Zurück zum Menü mitten im Spiel → Render-Loop, Audio-Knoten und WebGL-Renderer werden aufgeräumt; Neustart doppelt nichts.
5. Drehen des Handys → Kamera-Seitenverhältnis und Renderer-Größe passen sich an, Tippen trifft weiter dort, wo der Finger ist.

---

### Task 1: Spiel-Logik `spiele/schnee3d-logic.js`
**Files:** Create `spiele/schnee3d-logic.js`, Test `tests/schnee3d-logic.test.js`
**Interfaces — Produces (global `Schnee3DLogic` / module.exports):**
- `G = 9.8`, `TOTAL = 45000`, `MAX_OWN_BALLS = 3`, `SNOWED_MS = 1200`
- `WAVES = [{dur:15000, spawnEvery:1500, throwChance:0.15, sled:false}, {dur:15000, spawnEvery:1150, throwChance:0.3, sled:false}, {dur:15000, spawnEvery:900, throwChance:0.45, sled:true}]`
- `waveAt(ms) -> {index, wave, msLeftInWave, done}` (done wenn ms ≥ TOTAL)
- `launch(from:{x,y,z}, to:{x,y,z}) -> {v:{x,y,z}, t}` mit Flugzeit `t = clamp(dist/16, 0.35, 1.1)` und `v = (to-from)/t + (0, G*t/2, 0)`
- `stepBall(ball:{p,v}, dt) -> ball` (in place; v.y -= G*dt; p += v*dt)
- `sphereHit(a:{x,y,z}, ra, b:{x,y,z}, rb) -> boolean`
- `score(state:{score, streak, golden}, event:'grinch'|'flocke'|'intercept'|'miss') -> state` (neu): grinch +1 bzw. +3 wenn `golden`, golden danach false, streak+1, bei streak 3 → golden true & streak 0; flocke −1 min 0, streak 0; intercept +1 (streak unverändert); miss streak 0.
- [ ] Tests zuerst: waveAt(0).index 0, waveAt(15000).index 1, waveAt(44999).index 2, waveAt(45000).done true; launch von (0,1,0) nach (0,1,16): t=1, landet nach stepBall-Schritten (dt 1/120 bis t) innerhalb 0.15 am Ziel; sphereHit Grenzfälle; score-Sequenzen: 3× grinch → golden true; dann grinch → +3, golden false; flocke bei 0 → 0; miss setzt streak 0.
- [ ] `node --test tests/*.test.js` FAIL → implementieren → PASS (bestehende 21 bleiben grün) → commit.

### Task 2: Three.js lokal + Welt und Figuren `spiele/schnee3d-scene.js`
**Files:** Create `vendor/three/three.module.min.js`, `vendor/three/LICENSE` (aus npm-Paket `three`, z. B. `npm pack three` in /tmp), `spiele/schnee3d-scene.js`, `img/anton-gesicht.jpg`, `img/emil-gesicht.jpg`, `tests/schnee3d-scene.html` (Vorschauseite), `tests/schnee3d-scene.e2e.js`
**Interfaces — Produces (ES-Exporte):**
- `createWorld(THREE, {reducedMotion}) -> {scene, camera, lanes:[{x,z}], cover:[{x,z,kind:'mound'|'tree'}], iglooPos, wallZ, dispose()}` — Nachthimmel mit Sternen, Bergkette, Tannen, Schneeboden, leuchtendes Iglu hinten, Schneemauer vorne, warmes + kaltes Licht.
- `makeGrinch(THREE) -> Object3D` (Low-Poly: zottiger grüner Körper, gelbe Augen, breites Grinsen, Kapuzenumhang; Kinder-tauglich-frech), mit `userData.anim(t, state:'idle'|'run'|'throw'|'hit')`.
- `makeFlocke(THREE) -> Object3D` (runder Eisbär, rot-weißer Schal) mit `userData.anim(t,state)`.
- `makeKid(THREE, faceTexture) -> Object3D` (Kind in grünem Pulli, blonde Haare, Gesicht als Textur auf der Kopf-Vorderseite) mit `userData.anim(t,'idle'|'throw'|'snowed')`.
- `makeSled(THREE) -> Object3D`, `makeSnowball(THREE, kind:'own'|'golden'|'enemy') -> Mesh` (enemy grün).
- `makeSplash(THREE, pos, color) -> {object, update(dt)->alive}` (Partikelwolke).
- Kamera: über die rechte Schulter des Kindes, Kind links unten im Bild, Blick in die Szene; Feld ca. 14 m breit, Ziele 8–22 m entfernt.
- [ ] Gesichter aus `img/iglu-nacht.jpg` (1400×933) zuschneiden: linker Junge ca. Gesicht um (870,640)/1536-Skala, rechter um (1015,650) — visuell prüfen, quadratisch, 256×256.
- [ ] e2e: Vorschauseite rendert Welt + alle Figuren nebeneinander; Test prüft keine Konsolenfehler und dass das Canvas nicht einfarbig ist (Pixel-Varianz). Screenshot ansehen und Figuren nachbessern bis sie gut aussehen.
- [ ] Commit.

### Task 3: Spielablauf, Eingabe, Sound, HUD `spiele/schnee3d.js` + Anbindung
**Files:** Create `spiele/schnee3d.js`; Modify `spiele.html` (Container, HUD, Stumm-Knopf, `<script type="module">`), `spiele/ui.js` (Schneeball startet `window.Schnee3D.start({player, onEnd(score)})` wenn `window.Schnee3D && Schnee3D.supported()`, sonst 2D; `stop()` ruft `Schnee3D.stop()`; Pause/Weiter über `Schnee3D.pause(bool)`), `tests/spiele.e2e.js` (3D-Fälle).
**Consumes:** Task 1 (`Schnee3DLogic`), Task 2 (Exporte), bestehend `Core`, `finish()` in ui.js.
**Produces:** `window.Schnee3D = {supported(), start({container, player, reducedMotion, onEnd}), pause(on), stop()}`.
- Tippen/Klick: Raycast auf Boden/Figuren-Ebene → `launch` vom Kind-Hand-Punkt; max 3 eigene Bälle (Review Focus 3); Kind-Wurfanimation.
- Grinch-Spawns nach `WAVES[i].spawnEvery` an `cover`-Punkten, laufen seitwärts, verschwinden nach 1,6–2,5 s; mit `throwChance` werfen sie einen grünen Ball zur Kamera (Flugzeit ~1,4 s, abschießbar). Welle 3: zusätzlich Schlitten-Grinch quer (2 Punkte? nein: +1 wie Grinch, aber schneller).
- Flocke taucht ca. jede 6. Erscheinung auf.
- Getroffen: Schnee-Overlay (CSS) 1,2 s, kleines Kamerawackeln (nicht bei reduced motion).
- HUD: Punkte, Wellenanzeige „Welle 2 von 3“, Zeitbalken, Hinweis „3 in Folge = goldener Schneeball!“, goldene Anzeige wenn bereit.
- Sound (WebAudio, nur nach Tippen): Wurf-Wusch (Rauschen), Platsch, Treffer-Glocke, Grinch-„Hähä“ (Formant-Ton), Flocke-„Aua“, Wellen-Gong, leise Schlitten-Glöckchen in Welle 3, Musik-Loop leise; Stumm-Knopf.
- Ende nach 45 s → `onEnd(score)` → bestehendes `finish('schneeball', …)`.
- Review Focus 1–5 umsetzen (WebGL-Fallback inkl. `webglcontextlost`, Pause, Aufräumen mit `renderer.dispose()`, Resize).
- [ ] e2e erweitern: 3D startet (Canvas WebGL), Tippen erzeugt Ball, nach Zurück keine laufende Animation (Zähler im `window.Schnee3D` Debug-Getter `_frames` steht still), Fallback wenn `HTMLCanvasElement.prototype.getContext` für webgl null liefert → 2D-Raster erscheint; 390×844 und 1200×900 Screenshots ansehen.
- [ ] Alle Tests grün, commit.
