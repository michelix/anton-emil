const test = require('node:test'); const assert = require('node:assert');
const I = require('../spiele/iglu.js');
const rng = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const put = (g, kind, x, y = 0) => { g.piece = { kind, color: 'eis', cells: I.SHAPES[kind].map(c => c.slice()), x, y }; };
const fill = (g, y, gaps = []) => { g.grid[y] = g.grid[y].map((_, x) => (gaps.includes(x) ? null : 'eis')); };

test('fünf Runden, jedes Iglu wird größer und keine wird langsamer', () => {
  assert.deepStrictEqual(I.ROUNDS.map(r => r.goal), [4, 6, 8, 10, 12]);
  I.ROUNDS.slice(1).forEach((r, i) => assert.ok(r.fall < I.ROUNDS[i].fall));
  I.ROUNDS.forEach(r => r.bag.forEach(k => assert.ok(I.SHAPES[k] && I.COLOR[k])));
});
test('Schieben hält am Rand an', () => {
  const g = I.newRound(1, rng(1)); put(g, 'paar', 0);
  assert.strictEqual(I.move(g, -1), false);
  for (let i = 0; i < 5; i++) assert.strictEqual(I.move(g, 1), true);
  assert.strictEqual(I.move(g, 1), false); assert.strictEqual(g.piece.x, 5);
});
test('viermal drehen ergibt wieder dieselbe Form', () => {
  Object.values(I.SHAPES).forEach(s => {
    const sort = c => c.map(String).sort();
    assert.deepStrictEqual(sort(I.turn(I.turn(I.turn(I.turn(s))))), sort(s));
  });
});
test('Drehen an der Wand rückt zur Seite', () => {
  const g = I.newRound(1, rng(1)); put(g, 'balken', 0, 3);
  assert.ok(I.rotate(g)); while (I.move(g, 1));
  assert.ok(I.rotate(g)); assert.ok(g.piece.cells.every(([x]) => g.piece.x + x < I.COLS));
});
test('volle Reihe verschwindet, wird ein Ring und der Rest rutscht nach', () => {
  const g = I.newRound(1, rng(1)); fill(g, 9, [3]); g.grid[8][0] = 'minze'; put(g, 'krume', 3);
  const r = I.land(g);
  assert.strictEqual(r.rows.length, 1); assert.strictEqual(r.rows[0].y, 9); assert.strictEqual(g.rings, 1);
  assert.strictEqual(g.grid[9][0], 'minze'); assert.strictEqual(g.grid[8][0], null); assert.strictEqual(g.grid.length, I.ROWS);
  assert.strictEqual(r.won, false); assert.ok(g.piece);
});
test('letzter Ring gewinnt, Ringe gehen nicht über das Ziel', () => {
  const g = I.newRound(1, rng(1)); g.rings = 3; fill(g, 9, [3, 4]); fill(g, 8, [3, 4]); put(g, 'klotz', 3);
  const r = I.land(g);
  assert.strictEqual(r.rows.length, 2); assert.strictEqual(r.won, true); assert.strictEqual(g.rings, 4); assert.strictEqual(g.piece, null);
});
test('Stapel zu hoch: ein Herz weg, vier Reihen frei; beim dritten Mal verloren', () => {
  const g = I.newRound(1, rng(1));
  for (let n = 2; n >= 0; n--) {
    for (let y = 1; y < I.ROWS; y++) fill(g, y, [0]);
    put(g, 'krume', 3);
    const r = I.land(g);
    assert.strictEqual(r.shoveled, true); assert.strictEqual(g.hearts, n); assert.strictEqual(r.lost, n === 0);
    assert.ok(g.grid.slice(0, 4).every(row => row.every(c => !c)));
  }
});
test('landY zeigt die Stelle, an der der Brocken landet', () => {
  const g = I.newRound(1, rng(1)); g.grid[7][3] = 'eis'; put(g, 'krume', 3);
  assert.strictEqual(I.landY(g), 6); assert.strictEqual(I.grounded(g), false); g.piece.y = 6; assert.strictEqual(I.grounded(g), true);
});
test('jede Runde ist zu schaffen (einfacher Mitspieler, 20 Durchgänge)', () => {
  const place = g => {   // probiert jede Lage und nimmt die mit wenigsten Löchern und niedrigstem Stapel
    let best = null;
    let cells = I.SHAPES[g.piece.kind];
    for (let t = 0; t < 4; t++, cells = I.turn(cells)) for (let x = 0; x <= I.COLS - I.width(cells); x++) {
      const c = { grid: g.grid, piece: { cells, x, y: 0 } };
      const free = cells.every(([a, b]) => !g.grid[b][x + a]); if (!free) continue;
      const y = I.landY(c), grid = g.grid.map(r => r.slice()); cells.forEach(([a, b]) => { grid[y + b][x + a] = 1; });
      let cost = 0;
      for (let i = 0; i < I.COLS; i++) { let top = false; for (let j = 0; j < I.ROWS; j++) { if (grid[j][i]) { if (!top) cost += (I.ROWS - j) ** 2 * .1; top = true; } else if (top) cost += 5; } }
      cost -= grid.filter(r => r.every(Boolean)).length * 6;
      if (!best || cost < best.cost) best = { cost, cells, x };
    }
    if (best) { g.piece.cells = best.cells; g.piece.x = best.x; }
    return I.land(g);
  };
  for (let n = 1; n <= 5; n++) for (let s = 1; s <= 20; s++) {
    const g = I.newRound(n, rng(s * 7919)); let r, k = 0;
    do { r = place(g); } while (!r.won && !r.lost && ++k < 400);
    assert.ok(r.won, `Runde ${n}, Durchgang ${s}`);
  }
});
