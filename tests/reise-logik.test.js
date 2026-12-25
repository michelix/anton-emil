const test = require('node:test'); const assert = require('node:assert'); const fs = require('fs'); const path = require('path');
const R = require('../spiele/reise-logik.js'), Iglu = require('../spiele/iglu.js'), L = require('../spiele/schnee3d-logic.js');
const mem = () => { const m = {}; return { getItem: k => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); } }; };
test('jede Station zeigt auf eine vorhandene Runde, jedes Kapitel endet beim Grinch', () => {
  assert.strictEqual(R.STATIONEN.length, 12);
  R.STATIONEN.forEach((s, i) => {
    if (s.spiel === 'iglu') assert.ok(Iglu.ROUNDS[s.runde - 1]);
    if (s.spiel === 'schneeball') assert.ok(L.ROUNDS[s.runde - 1]);
    assert.strictEqual(s.kapitel, Math.floor(i / 4) + 1);
    if (i % 4 === 3) assert.strictEqual(s.spiel, 'schneeball');
  });
});
test('Bilder der Szenen gibt es', () => { Object.values(R.SZENEN).flat().forEach(z => assert.ok(fs.existsSync(path.join(__dirname, '..', z.bild)), z.bild)); });
test('Sterne nach Herzen, nach einem Neustart höchstens zwei', () => {
  assert.deepStrictEqual([3, 2, 1].map(h => R.sterne('schneeball', { herzen: h })), [3, 2, 1]);
  assert.deepStrictEqual([5, 4, 3, 2, 1].map(h => R.sterne('memory', { herzen: h })), [3, 3, 2, 2, 1]);
  assert.strictEqual(R.sterne('iglu', { herzen: 3, nochmal: true }), 2);
});
test('besser spielen gibt mehr Punkte, nie Minuspunkte', () => {
  const p = (s, d) => R.summe(R.punkte(s, d));
  assert.ok(p('memory', { herzen: 5, zuege: 10, paare: 8 }) > p('memory', { herzen: 5, zuege: 20, paare: 8 }));
  assert.ok(p('schneeball', { herzen: 3, wuerfe: 3 }) > p('schneeball', { herzen: 3, wuerfe: 6 }));
  assert.ok(p('iglu', { herzen: 3, sekunden: 60, reihen: 4, doppelt: 1 }) > p('iglu', { herzen: 3, sekunden: 60, reihen: 4, doppelt: 0 }));
  R.punkte('memory', { herzen: 1, zuege: 99, paare: 8 }).forEach(z => assert.ok(z.wert > 0));
  assert.strictEqual(p('memory', { herzen: 1, zuege: 99, paare: 8 }), 560);
});
test('Stationen öffnen sich der Reihe nach', () => {
  const s = R.laden(mem(), 'anton');
  assert.ok(R.offen(s, 1)); assert.ok(!R.offen(s, 2));
  R.eintragen(s, 1, 3, 900); assert.ok(R.offen(s, 2)); assert.strictEqual(R.naechste(s), 2);
  for (let n = 2; n <= 12; n++) R.eintragen(s, n, 1, 500);
  assert.strictEqual(R.naechste(s), 12); assert.ok(!R.offen(s, 13)); assert.strictEqual(R.alleSterne(s), 14);
});
test('Bestwerte bleiben, Rekord nur bei mehr Punkten', () => {
  const s = R.laden(mem(), 'anton');
  assert.deepStrictEqual(R.eintragen(s, 1, 2, 800), { neu: true, alt: null, rekord: true });
  assert.deepStrictEqual(R.eintragen(s, 1, 3, 700), { neu: false, alt: 800, rekord: false });
  assert.deepStrictEqual(s.st[1], { s: 3, p: 800 });
  assert.strictEqual(R.eintragen(s, 1, 1, 800).rekord, false);
});
test('Spielstand je Kind, kaputte Daten stören nicht', () => {
  const m = mem(), s = R.laden(m, 'anton'); R.eintragen(s, 1, 2, 800); s.szenen.push(0); R.sichern(m, 'anton', s);
  assert.deepStrictEqual(R.laden(m, 'anton'), s); assert.strictEqual(R.geschafft(R.laden(m, 'emil')), 0);
  m.setItem('spiele:reise:emil', '{kaputt'); assert.strictEqual(R.geschafft(R.laden(m, 'emil')), 0);
  m.setItem('spiele:reise:emil', '{"st":{"1":{"s":2,"p":5},"5":{"s":3,"p":9}},"szenen":[0,77]}');
  assert.deepStrictEqual(R.laden(m, 'emil'), { st: { 1: { s: 2, p: 5 } }, szenen: [0] });
});
test('Christbaum wird mitgesichert, kaputte Plätze fallen weg', () => {
  const m = mem(), s = R.laden(m, 'anton'); assert.strictEqual(s.baum, undefined); s.baum = { da: [[50, 22], null, [120, 5], 'x'], fertig: true, gesehen: 2 }; R.sichern(m, 'anton', s);
  const b = R.laden(m, 'anton').baum; assert.strictEqual(b.da.length, 11); assert.deepStrictEqual(b.da.slice(0, 4), [[50, 22], null, null, null]); assert.strictEqual(b.fertig, true); assert.strictEqual(b.gesehen, 2);
});
test('Spiele öffnen sich nach ihrer ersten Station', () => {
  const s = R.laden(mem(), 'anton'), offen = () => ['memory', 'iglu', 'rubbel', 'schneeball'].filter(g => R.frei(s, g));
  assert.deepStrictEqual(['memory', 'iglu', 'rubbel', 'schneeball'].map(R.oeffnetNach), [1, 2, 3, 4]);
  assert.deepStrictEqual(offen(), []); R.eintragen(s, 1, 1, 500); assert.deepStrictEqual(offen(), ['memory']);
  R.eintragen(s, 2, 1, 500); R.eintragen(s, 3, 1, 500); R.eintragen(s, 4, 1, 500); assert.strictEqual(offen().length, 4);
});
test('freies Spiel zählt alle Runden zusammen und wächst mit jeder Runde', () => {
  const r = { herzen: 3, wuerfe: 3 }, eins = R.freiPunkte('schneeball', [r]), zwei = R.freiPunkte('schneeball', [r, r], 2);
  assert.strictEqual(R.summe(eins), 1100); assert.strictEqual(R.summe(zwei), 2400);
  assert.deepStrictEqual(zwei.map(z => z.text), ['2 Runden geschafft', 'Übrige Herzen', 'Gut gezielt', 'Treffer in der letzten Runde']);
  assert.deepStrictEqual(R.freiPunkte('memory', []), []);
});
test('alter Spielstand mit 9 Stationen: Eis-Station 3 ist dran, der Rest bleibt aufgehoben', () => {
  const m = mem(), st = {}; for (let n = 1; n <= 9; n++) st[n] = { s: 2, p: 100 * n };
  m.setItem('spiele:reise:anton', JSON.stringify({ st, szenen: [0, 3, 6, 9] }));
  const s = R.laden(m, 'anton'); assert.strictEqual(R.naechste(s), 3); assert.ok(!R.frei(s, 'rubbel')); assert.deepStrictEqual(s.szenen, [0, 4, 8, 12]); assert.strictEqual(s.st[12].p, 900);
  R.eintragen(s, 3, 3, 700); R.sichern(m, 'anton', s); const t = R.laden(m, 'anton'); assert.strictEqual(R.geschafft(t), 6); assert.ok(R.frei(t, 'rubbel'));
});
test('Eis-Detektive: Sterne nach Handwärme, mit Kakao höchstens zwei', () => {
  assert.deepStrictEqual([90, 40, 5].map(warm => R.sterne('rubbel', { warm })), [3, 2, 1]); assert.strictEqual(R.sterne('rubbel', { warm: 90, nochmal: true }), 2);
  assert.strictEqual(R.summe(R.punkte('rubbel', { warm: 50, punkte: 610 })), 1260);
});
