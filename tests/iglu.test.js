const test = require('node:test'); const assert = require('node:assert');
const I = require('../spiele/iglu.js');
test('goal is 20 blocks', () => assert.strictEqual(I.GOAL, 20));
test('caught when overlapping', () => { assert.strictEqual(I.caught(.5, .2, .55, .1), true); assert.strictEqual(I.caught(.1, .2, .8, .1), false); });
test('apply clamps between 0 and GOAL', () => { assert.strictEqual(I.apply(0, 'grinch'), 0); assert.strictEqual(I.apply(5, 'grinch'), 4); assert.strictEqual(I.apply(19, 'block'), 20); assert.strictEqual(I.apply(20, 'block'), 20); });
test('rows fill the dome 6/5/4/3/2', () => { assert.deepStrictEqual(I.rows(7), [6, 1, 0, 0, 0]); assert.deepStrictEqual(I.rows(20), [6, 5, 4, 3, 2]); assert.deepStrictEqual(I.rows(0), [0, 0, 0, 0, 0]); });
