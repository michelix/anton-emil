const test = require('node:test'); const assert = require('node:assert');
const M = require('../spiele/memory.js');
const fixed = () => 0.5;
const idx = (st, id) => st.cards.map((c, i) => c.id === id ? i : -1).filter(i => i >= 0);
const ids = st => [...new Set(st.cards.map(c => c.id))];
const other = (st, id) => ids(st).find(x => x !== id);
test('level 1 is 4x4: 16 cards, each id twice', () => { const st = M.newGame(Math.random); assert.strictEqual(st.cards.length, 16); assert.strictEqual(ids(st).length, 8); for (const id of ids(st)) assert.strictEqual(idx(st, id).length, 2); assert.strictEqual(st.moves, 0); });
test('levels grow 4x4, 4x5, 4x6, 5x6, then stay at 6x6', () => {
  assert.deepStrictEqual([1, 2, 3, 4, 5, 6, 9].map(l => M.newGame(Math.random, l).cards.length), [16, 20, 24, 30, 36, 36, 36]);
});
test('there are enough pictures for the biggest level', () => { assert.strictEqual(new Set(M.IDS).size, 18); assert.strictEqual(ids(M.newGame(Math.random, 5)).length, 18); });
test('tapping the same card twice is ignored', () => { const st = M.newGame(fixed); assert.strictEqual(M.flip(st, 0), 'first'); assert.strictEqual(M.flip(st, 0), 'ignored'); });
test('a pair is a match and counts one move', () => { const st = M.newGame(fixed); const id = st.cards[0].id; const [a, b] = idx(st, id); M.flip(st, a); assert.strictEqual(M.flip(st, b), 'match'); assert.strictEqual(st.moves, 1); assert.ok(st.cards[a].done && st.cards[b].done); });
test('a miss blocks a third card until cover', () => { const st = M.newGame(fixed); const [x, y, z] = ids(st); const a = idx(st, x)[0], b = idx(st, y)[0], c = idx(st, z)[0]; M.flip(st, a); assert.strictEqual(M.flip(st, b), 'miss'); assert.strictEqual(st.busy, true); assert.strictEqual(M.flip(st, c), 'ignored'); M.cover(st); assert.strictEqual(st.cards[a].open, false); assert.strictEqual(M.flip(st, c), 'first'); });
test('finding all pairs wins', () => { const st = M.newGame(fixed); for (const id of ids(st)) { const [a, b] = idx(st, id); M.flip(st, a); M.flip(st, b); } assert.strictEqual(M.won(st), true); assert.strictEqual(st.moves, 8); });
test('matched cards are ignored', () => { const st = M.newGame(fixed); const [a, b] = idx(st, st.cards[0].id); M.flip(st, a); M.flip(st, b); assert.strictEqual(M.flip(st, a), 'ignored'); });
test('a miss with two new cards costs nothing', () => { const st = M.newGame(fixed); const [x, y] = ids(st); M.flip(st, idx(st, x)[0]); M.flip(st, idx(st, y)[0]); assert.strictEqual(st.slip, false); });
test('a wrong second card is a slip only once it was open twice before', () => {
  const st = M.newGame(fixed); const [x, y, z, w] = ids(st);
  M.flip(st, idx(st, x)[0]); M.flip(st, idx(st, y)[0]); M.cover(st);          // y seen once
  M.flip(st, idx(st, z)[0]); M.flip(st, idx(st, y)[0]); assert.strictEqual(st.slip, false); M.cover(st);
  M.flip(st, idx(st, w)[0]); assert.strictEqual(M.flip(st, idx(st, y)[0]), 'miss'); assert.strictEqual(st.slip, true);
});
test('missing a partner you already saw twice is a slip', () => {
  const st = M.newGame(fixed); const [x, y, z, w] = ids(st);
  M.flip(st, idx(st, x)[0]); M.flip(st, idx(st, y)[0]); M.cover(st);
  M.flip(st, idx(st, x)[0]); M.flip(st, idx(st, w)[0]); M.cover(st);          // first x seen twice
  M.flip(st, idx(st, x)[1]); M.flip(st, idx(st, z)[0]); assert.strictEqual(st.slip, true);  // the other x was known
});
test('opening a known card first and then a new wrong one is no slip if its partner was never seen', () => {
  const st = M.newGame(fixed); const [x, y, z] = ids(st);
  M.flip(st, idx(st, x)[0]); M.flip(st, idx(st, y)[0]); M.cover(st);
  M.flip(st, idx(st, x)[0]); M.flip(st, idx(st, z)[0]); assert.strictEqual(st.slip, false);
});
test('no level uses the same picture twice per pair', () => { const st = M.newGame(Math.random, 4); assert.strictEqual(other(st, st.cards[0].id) !== undefined, true); for (const id of ids(st)) assert.strictEqual(idx(st, id).length, 2); });

test('the first look shows all cards, blocks taps and counts as nothing seen', () => {
  const st = M.newGame(fixed); M.peek(st); assert.ok(st.cards.every(c => c.open)); assert.strictEqual(M.flip(st, 0), 'ignored');
  M.cover(st); assert.ok(st.cards.every(c => !c.open && c.seen === 0)); assert.strictEqual(M.flip(st, 0), 'first');
});
test('three pairs in a row give a heart back, a miss starts over', () => {
  const st = M.newGame(fixed), [a, b, c, d, e] = ids(st), pair = id => idx(st, id).forEach(i => M.flip(st, i));
  pair(a); pair(b); assert.strictEqual(M.heartBack(st), false);
  M.flip(st, idx(st, c)[0]); M.flip(st, idx(st, d)[0]); M.cover(st); assert.strictEqual(M.heartBack(st), false);
  pair(c); pair(d); assert.strictEqual(M.heartBack(st), false); pair(e); assert.strictEqual(M.heartBack(st), true);
});
test('Flocke finds pairs in advance, at most half of them', () => {
  assert.strictEqual(M.newGame(Math.random, 1, 2).cards.filter(c => c.done).length, 4);
  assert.strictEqual(M.newGame(Math.random, 1, 99).cards.filter(c => c.done).length, 8);
});
