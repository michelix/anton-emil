const test = require('node:test'); const assert = require('node:assert');
const K = require('../kalender/logik.js'), T = require('../kalender/tage.js');
const store = () => { const m = {}; return { getItem: k => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); } }; };
test('Heiligabend ist Tag 0, der 14. Februar Tag 52, auch kurz vor Mitternacht', () => {
  assert.strictEqual(K.tagNr(new Date(2026, 11, 24)), 0); assert.strictEqual(K.tagNr(new Date(2027, 1, 14, 23, 59)), 52); assert.strictEqual(K.tagNr(new Date(2026, 11, 23, 23, 59)), -1);
  assert.strictEqual(K.datum(52).getMonth(), 1); assert.strictEqual(K.datum(52).getDate(), 14);
});
test('für jeden Tag gibt es genau eine Karte und einen Stein', () => {
  assert.strictEqual(T.length, 53); assert.strictEqual(K.REIHEN.reduce((a, b) => a + b, 0), K.STEINE);
  assert.strictEqual(new Set(T.map(t => t.text)).size, 53);
});
test('Karten sind vollständig und kurz, Quizfragen haben eine richtige Antwort', () => {
  T.forEach((t, i) => {
    assert.ok(['aufgabe', 'witz', 'quiz', 'wissen', 'packen', 'grinch', 'zusammen'].includes(t.art), `Tag ${i}`); assert.ok(t.text.length <= 150, `Tag ${i} ist zu lang`);
    if (t.art === 'witz' || t.art === 'quiz') assert.ok(t.auf, `Tag ${i} ohne Auflösung`);
    if (t.art === 'quiz') assert.ok(t.wahl.length === 3 && t.wahl[t.richtig], `Tag ${i}`);
    assert.strictEqual(t.art === 'zusammen', K.wer(i) === 'beide', `Tag ${i}: wer dran ist passt nicht zur Karte`);
  });
});
test('Anton und Emil sind gleich oft dran', () => {
  const z = { anton: 0, emil: 0, beide: 0 }; for (let i = 0; i <= 52; i++) z[K.wer(i)]++;
  assert.ok(Math.abs(z.anton - z.emil) <= 1); assert.strictEqual(K.wer(1), 'anton'); assert.strictEqual(K.wer(2), 'emil');
});
test('kommende Tage bleiben zu, verpasste lassen sich nachholen', () => {
  let s = K.setzen([], 5, 4); assert.deepStrictEqual(s, []);
  s = K.setzen(s, 4, 4); s = K.setzen(s, 1, 4); s = K.setzen(s, 1, 4); assert.deepStrictEqual(s, [1, 4]); assert.strictEqual(K.steine(s), 2);
  assert.strictEqual(K.offen(0, -1), false);
});
test('am Ziel macht Flocke das Iglu fertig', () => { const s = K.setzen([0, 3], 52, 52); assert.strictEqual(K.steine(s), 52); assert.ok(s.includes(52)); });
test('kaputter Speicher ergibt einen leeren Stand', () => {
  const m = store(); assert.deepStrictEqual(K.laden(m, 'x'), []); m.setItem('x', '{kaputt'); assert.deepStrictEqual(K.laden(m, 'x'), []);
  m.setItem('x', '[3,1,3,99,"a"]'); assert.deepStrictEqual(K.laden(m, 'x'), [1, 3]); K.sichern(m, 'x', [2]); assert.deepStrictEqual(K.laden(m, 'x'), [2]);
});
