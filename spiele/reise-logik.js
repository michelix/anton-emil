/* Die Reise zum Grinch: Stationen, Sterne, Punkte und Spielstand ohne Anzeige, im Browser als window.Reise */
(function (root) {
  // spiel + runde zeigen auf vorhandene Runden: memory = Level, sonst Runde; bild = Hintergrund unter dem Eis
  const STATIONEN = [
    { kapitel: 1, spiel: 'memory', runde: 1, titel: 'Rucksack packen' },
    { kapitel: 1, spiel: 'iglu', runde: 1, titel: 'Die Schneehöhle' },
    { kapitel: 1, spiel: 'rubbel', runde: 1, bild: 'stube', titel: 'Geschenke unterm Eis' },
    { kapitel: 1, spiel: 'schneeball', runde: 1, titel: 'Grinch am Iglu' },
    { kapitel: 2, spiel: 'memory', runde: 2, titel: 'Noch mehr Gepäck' },
    { kapitel: 2, spiel: 'iglu', runde: 2, titel: 'Iglu im Bergwald' },
    { kapitel: 2, spiel: 'rubbel', runde: 4, bild: 'wald', titel: 'Grüne Pfoten im Eis', was: 'Rubble die Geschenke frei! Grüne Pfoten führen zum Grinch. Wacht er auf, kitzel ihn schnell, sonst friert er alles zu!' },
    { kapitel: 2, spiel: 'schneeball', runde: 3, titel: 'Durch das Eisfenster' },
    { kapitel: 3, spiel: 'memory', runde: 3, titel: 'Alles für den Gipfel' },
    { kapitel: 3, spiel: 'iglu', runde: 3, titel: 'Die Windnacht' },
    { kapitel: 3, spiel: 'rubbel', runde: 6, bild: 'gipfel', titel: 'Jagd unterm Eis', was: 'Der Grinch flitzt unter dem Eis herum. Kitzel ihn dreimal durch schnelles Rubbeln!' },
    { kapitel: 3, spiel: 'schneeball', runde: 5, titel: 'Der Grinch am Gipfel' }
  ];
  const KAPITEL = ['Ums Haus herum', 'Im Bergwald', 'Am Gipfel'];
  // kurze Comic-Szenen; {name} wird zu Anton oder Emil. Schlüssel: nach welcher Station (0 = Anfang)
  const SZENEN = {
    0: [
      { bild: 'img/reise/klau.jpg', wer: 'Grinch', text: 'Hähähä! Diese 12 Geschenke gehören jetzt MIR!' },
      { bild: 'img/christkind.jpg', wer: 'Christkind', text: 'Grüne Fußspuren! {name}, hilfst du mir?' },
      { bild: 'img/flocke.jpg', wer: 'Flocke', text: 'Ich kenne jeden Schleichweg! Pack zuerst deinen Rucksack.' }
    ],
    4: [
      { bild: 'img/grinch.jpg', wer: 'Grinch', text: 'Grrr! Mich kriegst du nie! Ab in den Bergwald!' },
      { bild: 'img/reise/spur.jpg', wer: 'Flocke', text: 'Er ist weg! Aber schau, da ist seine Spur.' }
    ],
    8: [
      { bild: 'img/grinch.jpg', wer: 'Grinch', text: 'Schon wieder du? Dann eben hoch auf den Gipfel!' },
      { bild: 'img/flocke.jpg', wer: 'Flocke', text: 'Da oben ist es eisig kalt. Das wird ihm nicht gefallen!' }
    ],
    12: [
      { bild: 'img/reise/niesen.jpg', wer: 'Grinch', text: 'Brrr … haaa … TSCHIII!' },
      { bild: 'img/reise/fang.jpg', wer: 'Flocke', text: 'Hab ihn! Alle 12 Geschenke sind wieder da!' },
      { bild: 'img/christkind.jpg', wer: 'Christkind', text: 'Danke, {name}! In jedem steckt etwas für deinen Baum!' }
    ]
  };
  const HERZEN = { memory: 5, iglu: 3, schneeball: 3 };
  const zehner = n => Math.max(0, Math.round(n / 10) * 10);

  /* d.herzen = übrige Herzen, d.nochmal = Runde musste neu beginnen (Iglu) oder Flocke hat geholfen (Memory, Kakao bei den Eis-Detektiven) */
  function sterne(spiel, d) {
    if (spiel === 'rubbel') { const w = d.warm >= 60 ? 3 : d.warm >= 30 ? 2 : 1; return d.nochmal ? Math.min(2, w) : w; }
    const r = d.herzen / HERZEN[spiel], s = r >= 0.8 ? 3 : r >= 0.4 ? 2 : 1;
    return d.nochmal ? Math.min(2, s) : s;
  }
  // Punkte als Zeilen, damit das Ende sie einzeln hochzählen kann
  function punkte(spiel, d) {
    if (spiel === 'rubbel') return [{ text: 'Station geschafft', wert: 500 }, { text: 'Gefunden und gekitzelt', wert: zehner(d.punkte) }, { text: 'Warme Hände', wert: zehner(3 * d.warm) }].filter(z => z.wert > 0);
    const zeilen = [{ text: 'Station geschafft', wert: 500 }, { text: `${d.herzen} ${d.herzen === 1 ? 'Herz' : 'Herzen'} übrig`, wert: zehner(300 * d.herzen / HERZEN[spiel]) }];
    if (spiel === 'memory') zeilen.push({ text: 'Gut gemerkt', wert: zehner(300 * (1 - (d.zuege - d.paare) / (d.paare * 2))) });
    if (spiel === 'schneeball') zeilen.push({ text: 'Gut gezielt', wert: zehner(300 - 40 * Math.max(0, d.wuerfe - 3)) });
    if (spiel === 'iglu') {
      zeilen.push({ text: 'Schnell gebaut', wert: zehner(300 * (1 - d.sekunden / (d.reihen * 30))) });
      if (d.doppelt) zeilen.push({ text: 'Mehrere Reihen auf einmal', wert: 100 * d.doppelt });
    }
    return zeilen.filter(z => z.wert > 0);
  }
  // Freies Spiel: alle geschafften Runden zusammengezählt; treffer = Treffer in der Runde, in der Schluss war
  function freiPunkte(spiel, runden, treffer = 0) {
    const text = { 'Station geschafft': `${runden.length} ${spiel === 'memory' ? 'Level' : runden.length === 1 ? 'Runde' : 'Runden'} geschafft` }, wert = new Map();
    runden.forEach(d => punkte(spiel, d).forEach(z => {
      const t = / übrig$/.test(z.text) ? 'Übrige Herzen' : text[z.text] || z.text;
      wert.set(t, (wert.get(t) || 0) + z.wert);
    }));
    if (treffer) wert.set(spiel === 'memory' ? 'Paare im letzten Level' : 'Treffer in der letzten Runde', treffer * (spiel === 'memory' ? 20 : 100));
    return [...wert].map(([t, w]) => ({ text: t, wert: w }));
  }
  const summe = zeilen => zeilen.reduce((a, z) => a + z.wert, 0);

  const key = spieler => `spiele:reise:${spieler}`;
  const leer = () => ({ st: {}, szenen: [] });
  // Spielstände aus der Zeit mit 9 Stationen (ohne v): alte Nummern auf die neuen Plätze legen
  const NEU = [0, 1, 2, 4, 5, 6, 8, 9, 10, 12];
  function umziehen(d) {
    const st = {}; for (let n = 1; n <= 9; n++) if (d.st && d.st[n]) st[NEU[n]] = d.st[n];
    return { st, szenen: Array.isArray(d.szenen) ? d.szenen.map(n => NEU[n]) : [] };
  }
  function laden(store, spieler) {
    let d; try { d = JSON.parse(store.getItem(key(spieler))); } catch (_) { d = null; }
    const out = leer();
    if (!d || typeof d !== 'object') return out;
    if (d.v !== 2) d = umziehen(d);
    for (let n = 1; n <= STATIONEN.length; n++) {        // nur lückenlos geschaffte Stationen; fehlt nur eine neue Eis-Station, bleibt das Spätere aufgehoben
      const e = d.st && d.st[n];
      if (!e && STATIONEN[n - 1].spiel === 'rubbel') continue;
      if (!e || !(e.s >= 1 && e.s <= 3) || !(e.p >= 0)) break;
      out.st[n] = { s: Math.floor(e.s), p: Math.floor(e.p) };
    }
    if (Array.isArray(d.szenen)) out.szenen = d.szenen.filter(n => SZENEN[n]);
    const b = d.baum;                              // der geschmückte Baum: Plätze in Prozent, fertig = Stern sitzt, gesehen = wie oft der Film lief
    if (b && typeof b === 'object' && Array.isArray(b.da)) out.baum = { da: Array.from({ length: STATIONEN.length - 1 }, (_, i) => { const o = b.da[i]; return Array.isArray(o) && o.length === 2 && o.every(v => v >= 0 && v <= 100) ? o : null; }), fertig: b.fertig === true, gesehen: Math.max(0, Math.floor(b.gesehen) || 0) };
    return out;
  }
  function sichern(store, spieler, stand) { try { store.setItem(key(spieler), JSON.stringify({ v: 2, ...stand })); } catch (_) { /* Speicher voll: weiterspielen geht trotzdem */ } }
  const geschafft = stand => { let n = 0; while (stand.st[n + 1]) n++; return n; };
  const zaehlt = stand => Object.keys(stand.st).filter(n => n <= geschafft(stand)).map(n => stand.st[n]);
  const naechste = stand => Math.min(STATIONEN.length, geschafft(stand) + 1);
  const offen = (stand, nr) => nr >= 1 && nr <= geschafft(stand) + 1 && nr <= STATIONEN.length;
  // Freies Spiel: öffnet sich, sobald die erste Station mit diesem Spiel geschafft ist
  const oeffnetNach = spiel => STATIONEN.findIndex(s => s.spiel === spiel) + 1;
  const frei = (stand, spiel) => geschafft(stand) >= oeffnetNach(spiel);
  const alleSterne = stand => zaehlt(stand).reduce((a, e) => a + e.s, 0);
  const allePunkte = stand => zaehlt(stand).reduce((a, e) => a + e.p, 0);
  // Ergebnis eintragen; Sterne und Punkte bleiben je für sich auf dem Bestwert
  function eintragen(stand, nr, s, p) {
    const alt = stand.st[nr] || null;
    stand.st[nr] = { s: Math.max(s, alt ? alt.s : 0), p: Math.max(p, alt ? alt.p : 0) };
    return { neu: !alt, alt: alt ? alt.p : null, rekord: !alt || p > alt.p };
  }
  const Reise = { STATIONEN, KAPITEL, SZENEN, HERZEN, sterne, punkte, freiPunkte, summe, laden, sichern, geschafft, naechste, offen, oeffnetNach, frei, alleSterne, allePunkte, eintragen };
  if (typeof module !== 'undefined' && module.exports) module.exports = Reise; else root.Reise = Reise;
})(this);
