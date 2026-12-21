const test = require('node:test'); const assert = require('node:assert');
const S = require('../spiele/schneeball.js');
test('round lasts 45 seconds', () => assert.strictEqual(S.DURATION, 45000));
test('spawn gets faster from 1100 to 450 ms', () => { assert.strictEqual(S.spawnDelay(0), 1100); assert.strictEqual(S.spawnDelay(45000), 450); assert.strictEqual(S.spawnDelay(90000), 450); });
test('pickKind: flocke below 0.2', () => { assert.strictEqual(S.pickKind(0.1), 'flocke'); assert.strictEqual(S.pickKind(0.5), 'grinch'); });
test('hitting the grinch adds a point', () => assert.deepStrictEqual(S.hit(3, 'grinch'), { score: 4, delta: 1 }));
test('hitting flocke never goes below zero', () => { assert.deepStrictEqual(S.hit(0, 'flocke'), { score: 0, delta: -1 }); assert.deepStrictEqual(S.hit(2, 'flocke'), { score: 1, delta: -1 }); });
