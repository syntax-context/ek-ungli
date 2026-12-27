// Keying again: second keys are counted beside the first, never trained on, never in the check (Prayas, 27 December 2026: "build").
import assert from 'node:assert/strict';
import { AGAIN, seconds, sameness, drawAgain, trainAndCheck } from '../keying.js';

const S = (i, first, key) => ({ id: 'i' + i, text: 'item ' + i, first, key });
// 20 items, two even answers, 18 the same: 90% where luck gives 50%, so (0.9 - 0.5) / 0.5 = 0.8, steady.
const steady = Array.from({ length: 20 }, (_, i) => S(i, i % 2 ? 1 : 2, i < 2 ? (i % 2 ? 2 : 1) : i % 2 ? 1 : 2));
let s = sameness(steady, 2, 'one');
assert.equal(s.n, 20); assert.equal(s.same, 18); assert.ok(Math.abs(s.luck - 0.5) < 1e-9); assert.equal(s.steady, true);
assert.ok(s.low < 0.9 && s.high > 0.9 && s.low > 0.6, 'the range holds the share');
assert.equal(s.differ.length, 2); assert.deepEqual(s.each.map((e) => e.keys), [10, 10, 0]);
// 14 of 20 the same at 50% luck is 0.4 of the way: not steady.
const loose = steady.map((x, i) => (i < 6 ? { ...x, key: x.first === 1 ? 2 : 1 } : x));
assert.equal(sameness(loose, 2, 'one').steady, false);
// The line itself: 16 of 20 is exactly 0.6 of the way from 50%, and passes; 15 does not.
const at = (n) => Array.from({ length: 20 }, (_, i) => S(i, i % 2 ? 1 : 2, i < 20 - n ? (i % 2 ? 2 : 1) : i % 2 ? 1 : 2));
assert.equal(AGAIN.steady, 0.6); assert.equal(sameness(at(16), 2, 'one').steady, true); assert.equal(sameness(at(15), 2, 'one').steady, false);
// Too few, all one answer, or a job where keys can be partly the same: no reading.
assert.equal(sameness(steady.slice(0, 19), 2, 'one').steady, null);
assert.equal(sameness(Array.from({ length: 20 }, (_, i) => S(i, 1, 1)), 2, 'one').steady, null);
assert.equal(sameness(Array.from({ length: 20 }, (_, i) => S(i, [1], [1])), 2, 'several').steady, null);
// A later second key for the same item wins; an invalid one is left out.
assert.equal(seconds([S(1, 1, 2), S(1, 1, 1), S(2, 9, 1)], 2, 'one').length, 1);
assert.equal(seconds([S(1, 1, 2), S(1, 1, 1)], 2, 'one')[0].key, 1);
// Drawing: never an item already keyed again, each answer in turn, so a rare one is drawn.
const keys = [...Array.from({ length: 27 }, (_, i) => ({ id: 'k' + i, text: 't' + i, key: 1 })), { id: 'r1', text: 'r1', key: 2 }, { id: 'r2', text: 'r2', key: 0 }];
const d = drawAgain(keys, [{ id: 'k0', text: 't0', first: 1, key: 1 }], 2, 'one', 3, (l) => [...l]);
assert.equal(d.length, 3); assert.ok(!d.some((k) => k.id === 'k0')); assert.ok(d.some((k) => k.id === 'r1') && d.some((k) => k.id === 'r2'));
// The model and its check do not change with second keys: trainAndCheck is given the keys alone, and nothing it reads holds them.
assert.ok(!trainAndCheck.toString().includes('again'));
console.log('again: all passed');
