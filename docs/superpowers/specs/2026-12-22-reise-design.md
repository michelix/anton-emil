# Die Reise zum Grinch

Wunsch von Michl (22.12.): eine übergeordnete Geschichte mit einem Ziel wie bei Super Mario. Man spielt den Comic als Reise nach und fängt am Ende den Grinch. Skizze der Karte von ihm freigegeben, Musik von ihm ausgesucht.

- **Karte:** 12 Stationen in 3 Kapiteln, jeweils Memory, Iglu, Eis-Detektive (seit 23.12.), Schneeball-Duell (`Reise.STATIONEN`). Quer für den Computer, hoch fürs Handy. Die nächste Station öffnet sich erst, wenn die davor geschafft ist; geschaffte lassen sich wiederholen.
- **Geschichte:** kurze Comic-Szenen am Anfang und nach Station 3, 6 und 9 (`Reise.SZENEN`). Der Grinch entwischt zweimal, am Gipfel muss er niesen und wird gefangen. Das Christkind bringt die Geschenke zurück.
- **Stationen** nutzen je eine Runde der vorhandenen Spiele. Wer verliert, wiederholt nur diese Station.
- **Memory leichter** (Wunsch 22.12.): Am Anfang jedes Levels liegen alle Karten kurz offen. Ein Herz kostet erst eine Karte, die schon zweimal offen war. Drei Paare hintereinander bringen ein Herz zurück. Wer eine Memory-Station verliert, bekommt beim nächsten Versuch zwei Paare geschenkt (dann höchstens 2 Sterne), nach jedem weiteren Mal zwei mehr, bis zur Hälfte.
- **Belohnung:** bis zu 3 Sterne nach übrigen Herzen, ein Geschenk je Station, Punkte zählen zur Rekordmarke hoch. Der große Jubel kommt nur bei einem neuen Rekord oder drei Sternen beim ersten Mal. Keine Zufallsbelohnungen, keine täglichen Serien.
- **Speicher:** `spiele:reise:<kind>` im Browser, für Anton und Emil getrennt. Freies Spielen und alte Rekorde bleiben unberührt.
- **Musik:** die Kartenmusik läuft nur auf der Karte, jedes Spiel hat ein eigenes Stück (Reise und freies Spiel). Der Stumm-Knopf im Duell schaltet auch die Musik stumm.
- **Finale je Spiel:** übrige Herzen fliegen als goldene Schneebälle auf den Grinch; die gebauten Iglus leuchten nacheinander auf und Flocke zieht ein; die gefundenen Sachen hüpfen in den Rucksack. Bei „weniger Bewegung“ entfallen sie.
- **Freies Spiel:** Punkte aller Runden zusammen (`Reise.freiPunkte`, Rekord `<spiel>-punkte`), nach jeder Runde gesichert. Alte Rekorde werden angezeigt, bis es Punkte gibt. Anton gegen Emil bleibt ohne Rekord.
- **Freischalten** (Wunsch 22.12.): die drei Spiele öffnen sich in der Spielecke erst auf der Reise, Memory nach Station 1, Iglu nach 2, Schneeball nach 3, je Kind (`Reise.frei`). Alte Rekorde öffnen nichts, und ohne gewählten Spieler ist alles zu.
- **Film** (Wunsch 22.12.): „Das gestohlene Geschenk“ (2 Minuten, ohne Sprache, `film/`) ist die große Belohnung nach Station 9, danach über „Film ansehen“ auf der Karte. Er zeigt das Iglu und verrät damit das Geschenk, darum gibt es ihn erst, wenn das Geheimnis auf dem Gerät gelüftet ist (`geheimnis:offen`). Vorher steht dort ein Hinweis auf das Zahlenschloss.
- **Karte als Verfolgungsjagd** (Wunsch 24.12.): gemalte Karte in zwei Fassungen (hochkant und quer, `img/karte/`). Kind und Flocke rennen als ganze Figuren, das Geschenk fliegt zum Stapel am Iglu, zum Gipfel hin schneit und stürmt es stärker. Der Grinch lugt hervor, wird mit Schneebällen beworfen und flüchtet (`spiele/jagd.js`). Seine Sprüche bleiben bis zum Tippen stehen, und er verdeckt nie eine offene Station. An Station 12 steht er selbst.
- **Handy:** Die Adressleiste löst `resize` aus, darum wird nur beim Drehen neu gezeichnet. Bilder in den Stationsknöpfen liegen absolut, sonst verzerrt Safari sie.
- **Später:** Reise-Code, um den Stand auf ein anderes Gerät mitzunehmen.
- **Alternative:** nur Finale und Pokalregal ohne Geschichte (die Spiele stünden weiter einzeln nebeneinander).
