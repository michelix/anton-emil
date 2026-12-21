# Schneeballschlacht 3D – Version 2 (Figuren, Ausweichen, Sound)

Feedback von Michl nach dem ersten Test (21.12.):
1. „Das Gesicht am Anfang sieht schrecklich aus.“ (Foto auf Low-Poly-Kopf beim Intro)
2. „Wieso kann ich nicht ausweichen?“
3. „Der Sound ist schrecklich.“ (synthetische WebAudio-Töne)

## 1. Figuren aus Blender
- Anton, Emil, Grinch und Flocke werden mit Blender (Python-Modul `bpy`, Open Source) modelliert und als `.glb` nach `models/` exportiert. Ein Generator-Skript `tools/blender/figuren.py` liegt im Repo, damit man sie neu bauen kann.
- Stil: Bilderbuch/Comic, runde weiche Formen (Subdivision), große Augen, freundlich. Keine Fotos auf 3D-Köpfen.
- Anton und Emil: kurze blonde, strubbelige Haare, blau-graue Augen, breites Lachen, dunkelgrüner Weihnachtspulli (Muster angedeutet), rote Bommelmütze, dunkle Hose, Stiefel. Die beiden unterscheiden sich leicht (Anton: rote Mütze, Emil: blaue Mütze), damit man sie erkennt.
- Grinch: moosgrün, struppig, dunkelgrüne Kapuze, gelbe Augen, verschmitztes Grinsen – lustig, nicht gruselig.
- Flocke: kleiner Eisbär, weiß, rot-weißer Schal.
- Laden mit Three.js `GLTFLoader` (lokal in `vendor/three/addons/`). Die bestehende API (`makeKid/makeGrinch/makeFlocke`, `userData.anim/hand/radius/center`) bleibt gleich, damit `schnee3d.js` weiter funktioniert. Fällt das Laden aus, bleiben die bisherigen Code-Modelle als Rückfall.
- Das Foto-Gesicht bleibt nur als rundes Bild in der Anzeige oben.

## 2. Ausweichen
- Hinter der Mauer gibt es 3 Stellen (links, Mitte, rechts). Wischen links/rechts oder Pfeiltasten wechselt die Stelle (kurzer Lauf, ~0,25 s).
- Wischen nach unten / Pfeil runter: ducken hinter die Mauer, solange man nicht wieder wischt/tippt (max. 1,5 s, dann steht man automatisch auf). Geduckt ist man sicher, kann aber nicht werfen.
- Kurzes Tippen wirft wie bisher. Ein Wisch ist eine Bewegung > 40 px; alles darunter ist Tippen.
- Der Grinch zielt auf die Stelle, an der das Kind beim Abwurf steht. Am Landepunkt erscheint ein wachsender Schatten-Kreis (Warnung). Trifft der Ball das Kind nur, wenn es beim Aufprall noch an dieser Stelle steht und nicht geduckt ist.
- Ausgewichen = kleines Lob („Knapp vorbei!“). Getroffen kostet weiter keine Punkte, nur 1,2 s Schnee auf dem Schirm.
- Kurze Anleitung beim Start: „Tippen = werfen · Wischen = ausweichen“ (mit kleinen Symbolen).

## 3. Sound
- Echte Geräusch-Aufnahmen von Kenney (CC0), aus den offiziellen Kenney-Starter-Kits (github.com/KenneyNL/starter-kit-3d-platformer und starter-kit-fps), als `.mp3` (iOS-sicher) in `sounds/` mit `sounds/LICENSE.md`.
- Zuordnung: Wurf → jump; Treffer Grinch → break; Treffer am Boden/Mauer → land; goldener Ball → coin; Ausweichen/Laufen → walking (kurz); Grinch wirft → enemy_attack; Flocke getroffen → enemy_hurt; Ende → coin mehrfach.
- Keine synthetische Musik mehr. Leise Lautstärke (Master 0,5), Stumm-Knopf bleibt.
