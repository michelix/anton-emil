const test = require('node:test'); const assert = require('node:assert');
const L = require('../spiele/schnee3d-logic.js');
test('constants', () => {
  assert.strictEqual(L.G, 9.8); assert.strictEqual(L.TOTAL, 45000);
  assert.strictEqual(L.MAX_OWN_BALLS, 3); assert.strictEqual(L.SNOWED_MS, 1200);
  assert.strictEqual(L.WAVES.length, 3); assert.strictEqual(L.WAVES[2].sled, true);
});
test('waveAt', () => {
  assert.strictEqual(L.waveAt(0).index, 0);
  assert.strictEqual(L.waveAt(15000).index, 1);
  assert.strictEqual(L.waveAt(44999).index, 2);
  assert.strictEqual(L.waveAt(44999).done, false);
  assert.strictEqual(L.waveAt(44999).msLeftInWave, 1);
  assert.strictEqual(L.waveAt(5000).msLeftInWave, 10000);
  assert.strictEqual(L.waveAt(45000).done, true);
});
test('launch lands on target', () => {
  const from = { x: 0, y: 1, z: 0 }, to = { x: 0, y: 1, z: 16 };
  const { v, t } = L.launch(from, to);
  assert.strictEqual(t, 1);
  const b = { p: { ...from }, v };
  for (let i = 0; i < 120; i++) L.stepBall(b, 1 / 120);
  assert.ok(Math.hypot(b.p.x - to.x, b.p.y - to.y, b.p.z - to.z) < 0.15);
});
test('launch clamps flight time', () => {
  assert.strictEqual(L.launch({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 1 }).t, 0.35);
  assert.strictEqual(L.launch({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 100 }).t, 1.1);
});
test('stepBall mutates and returns same ball', () => {
  const b = { p: { x: 0, y: 0, z: 0 }, v: { x: 1, y: 2, z: 3 } };
  assert.strictEqual(L.stepBall(b, 0.5), b);
  assert.ok(Math.abs(b.p.y - (2 - 4.9) * 0.5) < 1e-9); assert.strictEqual(b.p.x, 0.5); assert.strictEqual(b.p.z, 1.5);
  assert.ok(Math.abs(b.v.y - (2 - 4.9)) < 1e-9);
});
test('sphereHit boundaries', () => {
  const o = { x: 0, y: 0, z: 0 };
  assert.strictEqual(L.sphereHit(o, 1, { x: 1.9, y: 0, z: 0 }, 1), true);
  assert.strictEqual(L.sphereHit(o, 1, { x: 2, y: 0, z: 0 }, 1), true);
  assert.strictEqual(L.sphereHit(o, 1, { x: 2.1, y: 0, z: 0 }, 1), false);
});
test('score sequences', () => {
  let s = { score: 0, streak: 0, golden: false };
  const orig = s;
  for (let i = 0; i < 3; i++) s = L.score(s, 'grinch');
  assert.deepStrictEqual(s, { score: 3, streak: 0, golden: true });
  s = L.score(s, 'grinch');
  assert.deepStrictEqual(s, { score: 6, streak: 1, golden: false });
  assert.deepStrictEqual(orig, { score: 0, streak: 0, golden: false });
});
test('flocke, intercept, miss', () => {
  assert.strictEqual(L.score({ score: 0, streak: 2, golden: false }, 'flocke').score, 0);
  assert.strictEqual(L.score({ score: 0, streak: 2, golden: false }, 'flocke').streak, 0);
  assert.strictEqual(L.score({ score: 4, streak: 2, golden: false }, 'flocke').score, 3);
  assert.deepStrictEqual(L.score({ score: 1, streak: 2, golden: false }, 'intercept'), { score: 2, streak: 2, golden: false });
  assert.strictEqual(L.score({ score: 1, streak: 2, golden: false }, 'miss').streak, 0);
});
test('spawnKind: every 6th appearance is Flocke', () => {
  const kinds = Array.from({ length: 12 }, (_, n) => L.spawnKind(n));
  assert.deepStrictEqual(kinds.map((k, n) => k === 'flocke' ? n : -1).filter(n => n >= 0), [5, 11]);
  assert.ok(kinds.filter(k => k === 'grinch').length === 10);
});
test('lob reaches target in the given time', () => {
  const from = { x: 1, y: 2, z: -15 }, to = { x: 0, y: 1.8, z: 2.2 };
  const v = L.lob(from, to, 1.4);
  const b = { p: { ...from }, v };
  for (let i = 0; i < 140; i++) L.stepBall(b, 0.01);
  assert.ok(Math.hypot(b.p.x - to.x, b.p.y - to.y, b.p.z - to.z) < 0.1);
});
test('predict moves with velocity and optional gravity', () => {
  assert.deepStrictEqual(L.predict({ x: 0, y: 1, z: 0 }, { x: 2, y: 0, z: -1 }, 0.5, 0), { x: 1, y: 1, z: -0.5 });
  const p = L.predict({ x: 0, y: 0, z: 0 }, { x: 0, y: 10, z: 0 }, 1, 9.8);
  assert.ok(Math.abs(p.y - (10 - 4.9)) < 1e-9);
});
test('aim leads a moving target so the ball meets it', () => {
  const from = { x: 0, y: 1.6, z: 0 }, p = { x: -4, y: 0.9, z: -14 }, v = { x: 3, y: 0, z: 0 };
  const a = L.aim(from, p, v, 0);
  const meet = L.predict(p, v, a.t, 0);
  const b = { p: { ...from }, v: a.v };
  const steps = Math.round(a.t / 0.005);
  for (let i = 0; i < steps; i++) L.stepBall(b, a.t / steps);
  assert.ok(Math.hypot(b.p.x - meet.x, b.p.y - meet.y, b.p.z - meet.z) < 0.2);
  assert.ok(a.target.x > p.x);
});
test('sweptHit catches fast crossings and misses distant ones', () => {
  const o = { x: 0, y: 0, z: 0 };
  // a jumps through b within one step
  assert.strictEqual(L.sweptHit({ x: -2, y: 0, z: 0 }, { x: 2, y: 0, z: 0 }, o, o, 0.3), true);
  assert.strictEqual(L.sweptHit({ x: -2, y: 1, z: 0 }, { x: 2, y: 1, z: 0 }, o, o, 0.3), false);
  // both move: relative motion decides
  assert.strictEqual(L.sweptHit({ x: 0, y: 0, z: -1 }, { x: 0, y: 0, z: 1 }, { x: 0, y: 0, z: 1 }, { x: 0, y: 0, z: -1 }, 0.2), true);
  assert.strictEqual(L.sweptHit({ x: 0, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }, { x: 0, y: 0, z: 1 }, { x: 1, y: 0, z: 1 }, 0.5), false);
  // ends of the segment count
  assert.strictEqual(L.sweptHit({ x: 5, y: 0, z: 0 }, { x: 0.4, y: 0, z: 0 }, o, o, 0.5), true);
});
test('timeLeft is a 0..1 fraction of the whole game', () => {
  assert.strictEqual(L.timeLeft(0), 1);
  assert.strictEqual(L.timeLeft(22500), 0.5);
  assert.strictEqual(L.timeLeft(50000), 0);
  assert.strictEqual(L.timeLeft(-5), 1);
});
test('scoreBall: only a golden ball cashes in the golden bonus', () => {
  const ready = { score: 5, streak: 0, golden: true };
  assert.deepStrictEqual(L.scoreBall(ready, 'grinch', true), { score: 8, streak: 1, golden: false });
  // a plain ball thrown before the golden one was ready: +1, golden stays ready
  assert.deepStrictEqual(L.scoreBall(ready, 'grinch', false), { score: 6, streak: 1, golden: true });
  // second golden ball after the bonus was used: just +1
  assert.deepStrictEqual(L.scoreBall({ score: 8, streak: 1, golden: false }, 'grinch', true), { score: 9, streak: 2, golden: false });
  // golden ball that misses keeps golden ready
  assert.deepStrictEqual(L.scoreBall(ready, 'miss', true), { score: 5, streak: 0, golden: true });
  assert.deepStrictEqual(L.scoreBall(ready, 'intercept', false), { score: 6, streak: 0, golden: true });
});
test('dodge constants', () => {
  assert.deepStrictEqual(L.SPOTS, [-2.2, 0, 2.2]);
  assert.strictEqual(L.SWIPE_PX, 40); assert.strictEqual(L.DUCK_MAX_MS, 1500); assert.strictEqual(L.MOVE_MS, 250);
});
test('classifyGesture: small wobble is a tap, bigger moves are swipes', () => {
  assert.strictEqual(L.classifyGesture(0, 0), 'tap');
  assert.strictEqual(L.classifyGesture(25, -25), 'tap');       // 35 px Wackler
  assert.strictEqual(L.classifyGesture(39, 0), 'tap');
  assert.strictEqual(L.classifyGesture(40, 0), 'tap');         // genau 40 zählt noch als Tippen
  assert.strictEqual(L.classifyGesture(41, 0), 'right');
  assert.strictEqual(L.classifyGesture(-80, 20), 'left');
  assert.strictEqual(L.classifyGesture(10, 60), 'down');
  assert.strictEqual(L.classifyGesture(-20, -70), 'up');
  assert.strictEqual(L.classifyGesture(50, 50), 'right');      // Diagonale: waagerecht gewinnt
});
test('nextSpot moves one step and stays inside 0..2', () => {
  assert.strictEqual(L.nextSpot(1, 'left'), 0);
  assert.strictEqual(L.nextSpot(1, 'right'), 2);
  assert.strictEqual(L.nextSpot(0, 'left'), 0);
  assert.strictEqual(L.nextSpot(2, 'right'), 2);
  assert.strictEqual(L.nextSpot(1, 'down'), 1);
  assert.strictEqual(L.nextSpot(1, 'tap'), 1);
});
test('enemyHitsKid: only same spot and standing', () => {
  assert.strictEqual(L.enemyHitsKid({ targetSpot: 1, kidSpot: 1, ducking: false, moving: null }), true);
  assert.strictEqual(L.enemyHitsKid({ targetSpot: 1, kidSpot: 1, ducking: true, moving: null }), false);
  assert.strictEqual(L.enemyHitsKid({ targetSpot: 1, kidSpot: 0, ducking: false, moving: null }), false);
  // während eines Laufs zählt das Laufziel
  assert.strictEqual(L.enemyHitsKid({ targetSpot: 1, kidSpot: 1, ducking: false, moving: 2 }), false);
  assert.strictEqual(L.enemyHitsKid({ targetSpot: 2, kidSpot: 1, ducking: false, moving: 2 }), true);
  assert.strictEqual(L.enemyHitsKid({ targetSpot: 2, kidSpot: 1, ducking: true, moving: 2 }), false);
  assert.strictEqual(L.enemyHitsKid({ targetSpot: 0, kidSpot: 0 }), true);
});
