const test = require('node:test'); const assert = require('node:assert');
const L = require('../spiele/schnee3d-logic.js');
const ctx = (r, from = 'links', foe = 'grinch', wind = 0) => ({ from, foe, round: L.ROUNDS[r], wind });
// Anteil der Pfeil-/Stärke-Stellungen mit diesem Ausgang
function share(c, want, t0 = 0) {
  let n = 0, all = 0;
  for (let a = L.ANGLE_MIN; a <= L.ANGLE_MAX; a += 3) for (let p = 0; p <= 1; p += 0.025) { all++; if (L.simulate(L.velocity(c.from, a, p), c, t0).hit === want) n++; }
  return n / all;
}
test('Pfeil schwenkt zwischen den Grenzen auf und ab', () => {
  assert.strictEqual(L.angleAt(0), L.ANGLE_MIN);
  assert.ok(Math.abs(L.angleAt(L.ANGLE_SECS / 2) - L.ANGLE_MAX) < 1e-9);
  for (let t = 0; t < 10; t += 0.05) assert.ok(L.angleAt(t) >= L.ANGLE_MIN && L.angleAt(t) <= L.ANGLE_MAX);
});
test('Stärke läuft von 0 nach 1 und zurück', () => {
  assert.strictEqual(L.powerAt(0), 0);
  assert.ok(Math.abs(L.powerAt(L.POWER_SECS / 2) - 1) < 1e-9);
  assert.ok(L.powerAt(L.POWER_SECS * 0.99) < 0.05);
});
test('jede Runde ist schaffbar, zu jeder Zeit und bei jedem Wind', () => {
  L.ROUNDS.forEach((r, i) => {
    for (const from of ['links', 'rechts']) for (const wind of r.wind ? [-r.wind, r.wind] : [0]) for (let t = 0; t < 5; t += r.fahrt ? 1.25 : 5) {
      const s = share(ctx(i, from, 'kind', wind), L.other(from), t);
      assert.ok(s > 0.04 && s < 0.4, `Runde ${i + 1} ${from} Wind ${wind} t ${t}: ${(s * 100).toFixed(1)} %`);
    }
  });
});
test('Anton und Emil haben genau gleiche Chancen', () => {
  L.ROUNDS.slice(0, 4).forEach((r, i) => assert.strictEqual(share(ctx(i, 'links', 'kind'), 'rechts', 1), share(ctx(i, 'rechts', 'kind'), 'links', 1)));
});
test('Turm muss überworfen, Fenster durchschossen werden', () => {
  assert.strictEqual(L.hitTest({ x: 0, y: 2.4 }, ctx(1), 0), 'hindernis');
  assert.strictEqual(L.hitTest({ x: 0, y: 2.8 }, ctx(1), 0), null);
  assert.strictEqual(L.hitTest({ x: 0, y: 2.4 }, ctx(2), 0), null);
  assert.strictEqual(L.hitTest({ x: 0, y: 1.4 }, ctx(2), 0), 'hindernis');
  assert.strictEqual(L.hitTest({ x: 0, y: 3.4 }, ctx(2), 0), 'hindernis');
});
test('fahrendes Fenster bewegt sich, festes nicht', () => {
  assert.deepStrictEqual(L.wallParts(L.ROUNDS[2], 0), L.wallParts(L.ROUNDS[2], 1.3));
  assert.notDeepStrictEqual(L.wallParts(L.ROUNDS[3], 0), L.wallParts(L.ROUNDS[3], 1.3));
});
test('Wind schiebt den Ball', () => {
  const c = w => ({ from: 'links', foe: 'kind', round: { kind: 'turm', top: -2 }, wind: w }), v = L.velocity('links', 45, 0.35);
  assert.ok(L.simulate(v, c(-1.4)).x < L.simulate(v, c(0)).x && L.simulate(v, c(0)).x < L.simulate(v, c(1.4)).x);
  assert.strictEqual(L.windFor(L.ROUNDS[0]), 0);
  for (let i = 0; i < 20; i++) assert.ok(Math.abs(L.windFor(L.ROUNDS[4])) >= 0.7);
});
test('Grinch findet in jeder Runde Treffer und Fehlwürfe', () => {
  L.ROUNDS.forEach((r, i) => {
    for (let k = 0; k < 40; k++) {
      const c = ctx(i, 'rechts', 'grinch', L.windFor(r)), t = Math.random() * 5;
      assert.ok(L.plan(['links'], c, t), `Runde ${i + 1}: Treffer`);
      assert.ok(L.plan(['boden', 'hindernis'], c, t), `Runde ${i + 1}: daneben`);
    }
  });
});
test('Flocke steht nur beim Grinch im Weg', () => {
  const p = { x: L.FLOCKE.x, y: L.FLOCKE.y };
  assert.strictEqual(L.hitTest(p, ctx(1), 0), 'flocke');
  assert.strictEqual(L.hitTest(p, ctx(1, 'links', 'kind'), 0), null);
});
test('erster Grinch-Wurf geht immer daneben, später wird er besser', () => {
  assert.strictEqual(L.grinchHits(0, L.ROUNDS[4], () => 0), false);
  assert.strictEqual(L.grinchHits(1, L.ROUNDS[0], () => 0.4), false);
  assert.strictEqual(L.grinchHits(1, L.ROUNDS[4], () => 0.4), true);
});
test('zwei Treffer in Folge machen den nächsten Ball golden, einmal', () => {
  let s = { n: 0, golden: false };
  s = L.streak(s, true); assert.strictEqual(s.golden, false);
  s = L.streak(s, false); s = L.streak(s, true); assert.strictEqual(s.golden, false);
  s = L.streak(s, true); assert.strictEqual(s.golden, true);
  s = L.streak(s, true); assert.deepStrictEqual(s, { n: 0, golden: false });
});
