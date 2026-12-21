const test = require('node:test'); const assert = require('node:assert');
const Core = require('../spiele/core.js');
const mem = () => { const m = {}; return { getItem: k => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); } }; };
test('first score is always new', () => { assert.deepStrictEqual(Core.saveScore(mem(), 'schneeball', 'anton', 5, 'high'), { best: 5, isNew: true }); });
test('high mode keeps the higher score', () => { const s = mem(); Core.saveScore(s, 'schneeball', 'anton', 5, 'high'); assert.deepStrictEqual(Core.saveScore(s, 'schneeball', 'anton', 3, 'high'), { best: 5, isNew: false }); assert.strictEqual(Core.getBest(s, 'schneeball', 'anton'), 5); });
test('low mode keeps the lower score', () => { const s = mem(); Core.saveScore(s, 'memory', 'emil', 12, 'low'); assert.deepStrictEqual(Core.saveScore(s, 'memory', 'emil', 9, 'low'), { best: 9, isNew: true }); });
test('players are kept apart', () => { const s = mem(); Core.saveScore(s, 'iglu', 'anton', 30, 'low'); assert.strictEqual(Core.getBest(s, 'iglu', 'emil'), null); });
test('safeStore survives a throwing localStorage', () => { const win = {}; Object.defineProperty(win, 'localStorage', { get() { throw new Error('blocked'); } }); const s = Core.safeStore(win); s.setItem('a', '1'); assert.strictEqual(s.getItem('a'), '1'); });
test('saveScore never throws when setItem fails', () => { const s = { getItem: () => null, setItem: () => { throw new Error('quota'); } }; let r; assert.doesNotThrow(() => { r = Core.saveScore(s, 'schneeball', 'anton', 5, 'high'); }); assert.deepStrictEqual(r, { best: 5, isNew: true }); });
