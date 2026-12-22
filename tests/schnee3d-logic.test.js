const test = require('node:test'); const assert = require('node:assert');
const L = require('../spiele/schnee3d-logic.js');
test('Pfeil schwenkt zwischen den Grenzen auf und ab', () => {
  assert.strictEqual(L.angleAt(0), L.ANGLE_MIN);
  assert.ok(Math.abs(L.angleAt(L.ANGLE_SECS / 2) - L.ANGLE_MAX) < 1e-9);
  assert.ok(Math.abs(L.angleAt(L.ANGLE_SECS / 4) - L.angleAt(L.ANGLE_SECS * 3 / 4)) < 1e-9);
  for (let t = 0; t < 10; t += 0.05) assert.ok(L.angleAt(t) >= L.ANGLE_MIN && L.angleAt(t) <= L.ANGLE_MAX);
});
test('Stärke läuft von 0 nach 1 und zurück', () => {
  assert.strictEqual(L.powerAt(0), 0);
  assert.ok(Math.abs(L.powerAt(L.POWER_SECS / 2) - 1) < 1e-9);
  assert.ok(L.powerAt(L.POWER_SECS * 0.99) < 0.05);
});
test('mehr Stärke wirft weiter', () => {
  const x = p => L.simulate({ x: -100, y: 1 }, L.kidVelocity(45, p), 'kid').x;
  assert.ok(x(0.2) < x(0.5) && x(0.5) < x(0.9));
});
test('zu schwach, Iglu, Grinch und zu weit sind alle möglich', () => {
  const hit = (a, p) => L.simulate(L.KID_HAND, L.kidVelocity(a, p), 'kid').hit;
  const seen = new Set();
  for (let a = 15; a <= 75; a += 2) for (let p = 0; p <= 1; p += 0.02) seen.add(hit(a, p));
  assert.deepStrictEqual([...seen].sort(), ['boden', 'flocke', 'grinch', 'iglu']);
});
test('für Kinder schaffbar: bei gutem Winkel trifft ein breiter Teil der Stärke', () => {
  for (const a of [40, 50, 60]) {
    let n = 0;
    for (let i = 0; i <= 100; i++) if (L.simulate(L.KID_HAND, L.kidVelocity(a, i / 100), 'kid').hit === 'grinch') n++;
    assert.ok(n >= 15 && n <= 45, `${a}°: ${n} %`);
  }
});
test('Grinch-Würfe treffen bzw. verfehlen immer wie geplant', () => {
  for (let i = 0; i < 2000; i++) {
    assert.strictEqual(L.simulate(L.GRINCH_HAND, L.grinchThrow(true), 'grinch').hit, 'kid');
    assert.strictEqual(L.simulate(L.GRINCH_HAND, L.grinchThrow(false), 'grinch').hit, 'boden');
  }
});
test('erster Grinch-Wurf geht immer daneben', () => {
  assert.strictEqual(L.grinchHits(0, () => 0), false);
  assert.strictEqual(L.grinchHits(1, () => 0), true);
  assert.strictEqual(L.grinchHits(1, () => 0.99), false);
});
test('schneller Ball fliegt nicht durch ein Ziel hindurch', () => {
  assert.strictEqual(L.hitTest({ x: 0, y: 1.7 }, { x: 8, y: 1.7 }, 'kid'), 'grinch');
});
