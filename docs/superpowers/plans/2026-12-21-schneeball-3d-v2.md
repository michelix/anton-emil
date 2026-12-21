# Schneeballschlacht 3D v2 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Figuren aus Blender statt Foto-Kopf, Ausweichen (Laufen/Ducken mit Landeschatten), echte CC0-Geräusche.

**Architecture:** Auf Branch `schneeball-3d` (PR #1) aufbauend. Modelle per `bpy`-Skript → `models/*.glb`, geladen über lokalen `GLTFLoader` in `schnee3d-scene.js` (gleiche API wie bisher). Ausweich-Regeln als reine Funktionen in `schnee3d-logic.js` (Node-Tests), Eingabe/Animation in `schnee3d.js`. Sound über `AudioBuffer`-Samples aus `sounds/*.mp3`.

**Tech Stack:** Blender 5.3 als Python-Modul (`python3.13 -c "import bpy"`, schon installiert), three r188 (`vendor/three/`), GLTFLoader aus npm `three@0.188.0` `examples/jsm/loaders/GLTFLoader.js` (+ benötigte `utils/BufferGeometryUtils.js`), WebAudio, ffmpeg, node:test, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-21-schneeball-3d-v2-design.md` (und v1 `docs/superpowers/specs/2026-12-21-schneeball-3d-design.md`)

## Global Constraints
- Kein CDN, keine fremden Server zur Laufzeit; alles im Repo.
- Alle Texte Deutsch, kurz, kindgerecht; kein Ausscheiden, getroffen werden kostet keine Punkte.
- Bestehende Tests müssen grün bleiben: `node --test tests/*.test.js`, `node tests/spiele.e2e.js`, `node tests/schnee3d-scene.e2e.js`.
- Handy: Pixelratio max 2, < 150 Draw-Calls, `.glb` gesamt < 1,5 MB, Sounds gesamt < 300 KB.
- Keine Fotos auf 3D-Köpfen. Foto-Gesicht nur im runden HUD-Avatar.
- Commits als `michelix <3996174+michelix@users.noreply.github.com>`, Nachricht endet mit
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` und `Claude-Session: https://claude.ai/code/session_017UJwffrKpUjAztm8cGBM3c`.

## Review Focus
1. `.glb` lädt nicht (404/Fehler) → Code-Modelle als Rückfall, Spiel startet trotzdem.
2. Wischen vs. Tippen: kleiner Wackler beim Tippen (< 40 px) darf nicht als Wisch zählen; Wisch darf nie einen Ball werfen.
3. Ducken + Laufen während eines Wurfs / während Pause: keine hängenden Zustände (Kind bleibt nie dauerhaft geduckt, Laufziel immer eine der 3 Stellen).
4. Sound vor dem ersten Tippen (iOS-Autoplay) und stumm geschaltet → nichts spielt, kein Fehler; Samples laden lazy und nur einmal.
5. Landeschatten wird mit dem Ball entfernt (abgeschossen, gelandet, Spielende, Stop) – keine Leichen in der Szene.

---

### Task 1: Figuren aus Blender
**Files:** Create `tools/blender/figuren.py`, `models/anton.glb`, `models/emil.glb`, `models/grinch.glb`, `models/flocke.glb`, `vendor/three/addons/loaders/GLTFLoader.js` (+ `vendor/three/addons/utils/BufferGeometryUtils.js`, Importpfad auf `../../three.module.min.js` umgestellt); Modify `spiele/schnee3d-scene.js`, `tests/schnee3d-scene.html`, `tests/schnee3d-scene.e2e.js`.
**Interfaces:** Produces `loadModels(THREE): Promise<{anton, emil, grinch, flocke} | null>` (export aus scene.js; null bei Fehler). `makeKid(THREE, faceTextureOrNull, models?, who)` mit `who` = `'anton'|'emil'`, `makeGrinch(THREE, models?)`, `makeFlocke(THREE, models?)`: mit `models` → geklontes glb (SkeletonUtils nicht nötig, wenn keine Skins: Animation per Teil-Transform), ohne → bisherige Code-Modelle. `userData.anim(t, state)`, `hand`, `radius`, `center`, Kid-`ball` bleiben. Die glb-Teile werden benannt (`Kopf`, `ArmL`, `ArmR`, `Koerper`, `BeinL`, `BeinR`, …), damit `anim` sie bewegen kann.
- [ ] Skript bauen: `python3.13 tools/blender/figuren.py` erzeugt die 4 glb (Metaballs oder subdividierte Grundkörper, Toon-taugliche Materialfarben, glatte Normalen, Größe in Metern wie bisherige Figuren, Origin an den Füßen, Blick +Z zur Kamera bei Kid-Intro bzw. zum Spieler bei Grinch/Flocke). Je Datei < 400 KB.
- [ ] Vorschau-Renderings je Figur (Blender-Workbench- oder Three-Screenshot) anschauen und überarbeiten, bis sie freundlich/comic wirken; Gesichter besonders sorgfältig (Augen mit Glanzpunkt, Lachen).
- [ ] e2e: Vorschau-Seite lädt glb ohne Konsolenfehler; Draw-Calls Spielansicht < 150; Fallback-Test: glb-Pfad auf 404 umbiegen → Code-Modelle, kein Fehler.
- [ ] Commit.

### Task 2: Ausweichen
**Files:** Modify `spiele/schnee3d-logic.js`, `tests/schnee3d-logic.test.js`, `spiele/schnee3d.js`, `spiele.html` (Anleitung), `tests/spiele.e2e.js`.
**Interfaces:** Logic: `SPOTS = [-2.2, 0, 2.2]` (x-Positionen), `SWIPE_PX = 40`, `DUCK_MAX_MS = 1500`, `MOVE_MS = 250`; `classifyGesture(dx, dy) -> 'tap'|'left'|'right'|'down'|'up'`; `nextSpot(i, dir) -> i` (geklemmt 0..2); `enemyHitsKid({targetSpot, kidSpot, ducking, moving}) -> bool` (Treffer nur wenn gleiche Stelle, nicht geduckt; während Lauf zählt die Zielstelle des Laufs). Grinch-Ball zielt auf aktuelle Kid-Stelle (Kopfhöhe), Landeschatten-Ring am Boden an der Zielstelle, wächst über die Flugzeit.
- [ ] Tests zuerst für `classifyGesture`, `nextSpot`, `enemyHitsKid`; rot sehen; implementieren; grün.
- [ ] `schnee3d.js`: pointerdown/pointerup mit Bewegungsauswertung (Tippen wirft beim pointerup oder pointerdown wie bisher, aber nur wenn kein Wisch), Pfeiltasten; Kid läuft/duckt animiert; geduckt kein Wurf; „Knapp vorbei!“-Banner beim Ausweichen; Schatten wird mit Ball entfernt. Kamera folgt dem Kind sanft seitlich (reduced-motion: ohne Gleiten, springt).
- [ ] Anleitung kurz beim Start einblenden (2 s, Symbole Tippen/Wischen).
- [ ] e2e: Wisch nach links bewegt Kind und wirft keinen Ball; kleiner Wackler wirft; geduckt → Grinch-Ball trifft nicht; stehen bleiben → wird getroffen; Schatten verschwindet.
- [ ] Commit.

### Task 3: Echte Geräusche
**Files:** Create `sounds/*.mp3`, `sounds/LICENSE.md`; Modify `spiele/schnee3d.js` (Sound-Teil), `tests/spiele.e2e.js`.
**Interfaces:** Quelle: `/home/user/kenneynl/starter-kit-3d-platformer/sounds/*.ogg` und `/home/user/kenneynl/starter-kit-fps/sounds/*.ogg` (offizielle Kenney-Kits, Assets CC0 laut README). Mit ffmpeg nach mp3 (mono, 64 kbit/s, Stille am Anfang weg, leicht normalisiert). Zuordnung wie Spec Abschnitt 3. Synthetische Musik und Töne entfernen (die bestehende Stumm-Logik `spiele:stumm` bleibt).
- [ ] Dateien konvertieren, Spektrogramm/Dauer prüfen (keine > 1,5 s außer Ende).
- [ ] Sound-Modul: lädt Samples lazy nach erstem Tippen, `play(name, {volume, rate})` mit leichter Tonhöhen-Variation, Master 0,5; stumm → nichts.
- [ ] e2e: Samples werden geladen (Netzwerk-Requests), stumm → kein AudioBufferSource gestartet, kein Konsolenfehler.
- [ ] Commit.
