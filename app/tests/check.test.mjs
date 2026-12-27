// Run: node tests/check.test.mjs. The check refuses what it let through before 0.4.6: keys given at random, and guessing hidden by easy nones.
import { hashed, DIMS } from '../model.js';
import { trainAndCheck, decide } from '../keying.js';
import assert from 'node:assert';

const WORDS = 'water tap morning queue bus school fees rent market sister walk road light night work shop phone letter office form line wait rain roof door street child teacher doctor clinic ticket train paper bank loan field seed well pump tank'.split(' ');
const f = (k) => hashed(k.text, true);
const seeded = (s) => () => { s = (s + 0x6d2b79f5) | 0; let x = Math.imul(s ^ (s >>> 15), 1 | s); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
const RUNS = Number(process.argv[2] || 100);
for (const [n, most] of [[30, 0.12], [60, 0.04]]) {
  let passed = 0;
  for (let r = 0; r < RUNS; r++) {
    const R = seeded(n * 1000 + r), keys = Array.from({ length: n }, (_, i) => ({ id: String(i), key: (i % 2) + 1, text: Array.from({ length: 12 }, () => WORDS[Math.floor(R() * WORDS.length)]).join(' ') }));
    const o = await trainAndCheck(keys, 2, DIMS, f);
    assert.ok(o.scores.majority >= 0.5, 'the commonest key never counts for less than its share');
    passed += o.gate.passed;
  }
  console.log(`${n} random keys, two even answers: ${passed} of ${RUNS} passed`);
  assert.ok(passed / RUNS <= most, 'random keys pass far less often than the 27 in 100 before 0.4.6');
}

// nones easy to tell, the two answers given at random
const R = seeded(9), some = (list, n) => Array.from({ length: n }, () => list[Math.floor(R() * list.length)]).join(' ');
const hidden = Array.from({ length: 90 }, (_, i) => ({ id: String(i), key: i % 3, text: i % 3 ? some(WORDS, 12) : some(['chair', 'cement', 'violet', 'ladder', 'copper'], 8) }));
const h = await trainAndCheck(hidden, 2, DIMS, f);
console.log('easy nones, guessed answers', h.scores, h.gate.passed);
assert.ok(h.gate.overMajority && !h.gate.overNamed && !h.gate.passed, 'its total passes and its answers do not');

// one answer and none (a model that spots a thing) has no second answer to tell apart
const spot = Array.from({ length: 40 }, (_, i) => ({ id: String(i), key: i % 2, text: i % 2 ? some(['drum', 'bucket', 'pipe', 'leak'], 6) : some(['exam', 'marks', 'paper', 'hall'], 6) }));
const p = await trainAndCheck(spot, 1, DIMS, f);
assert.ok(p.gate.passed && p.scores.named === null);
// a model measured before has no named figure and keeps its result
assert.ok(decide({ total: 40, perKind: [20, 20], none: 0 }, { trained: 0.9, majority: 0.5, untrained: 0.5 }).passed);
console.log('ok');

// a model that never says none passes on its answers alone (found by the lab's prover in the interview tool, 26 December 2026): 8 of 50 are none
for (let r = 0; r < 5; r++) {
  const all = Array.from({ length: 50 }, (_, i) => { const key = i < 8 ? 0 : 1 + (i % 2); return { id: String(i), key, text: some(WORDS, 8) + ' ' + (key ? some([['drum', 'bucket', 'pipe', 'leak'], ['exam', 'marks', 'paper', 'hall']][key - 1], 3) : some(WORDS, 4)) }; });
  const o = await trainAndCheck(all, 2, DIMS, f);
  assert.ok(o.gate.overMajority && o.gate.overUntrained && o.gate.overNamed, 'it passed everything asked before 0.5.1');
  assert.equal(o.gate.passed, o.scores.nones.right >= 0.5); assert.ok(!o.gate.passed, 'and is refused now');
}
assert.ok(h.scores.nones.right > 0.9);

// a passed model says when its saying none was not checked
const { noneNote } = await import('../share.js');
assert.match(noneNote({ nones: null }, 'one'), /because no items were keyed as “none”/); assert.match(noneNote({ nones: { keys: 4, right: 1 } }, 'span'), /only 4 items were keyed as “none”/);
assert.equal(noneNote({ nones: { keys: 5, right: 0.6 } }, 'one') + noneNote({}, 'one') + noneNote({ nones: null }, 'rank'), '');

// an answer the model hardly ever gives rightly is hidden by the others (found by the lab's prover, 26 December 2026): 6 keys in the second answer's words
for (const job of ['one', 'several']) {
  const all = Array.from({ length: 66 }, (_, i) => { const key = i < 60 ? 1 + (i % 2) : 3; return { id: String(i), key: job === 'one' ? key : [key], text: some(WORDS, 6) + ' ' + some([['drum', 'bucket', 'pipe', 'leak'], ['exam', 'marks', 'paper', 'hall']][key === 1 ? 0 : 1], 3) }; });
  const o = await trainAndCheck(all, 3, DIMS, f, undefined, job);
  assert.ok(o.gate.overMajority && o.gate.overUntrained && o.gate.overNamed && o.gate.enoughNone, 'it passed everything asked before 0.5.3');
  assert.ok(!o.gate.passed, 'and is refused now');
  assert.deepEqual(o.scores.each.map((e) => e.keys), [30, 30, 6]); assert.deepEqual(o.gate.weak, [2]);
}
// a model measured before has no figure for each answer and keeps its result
assert.deepEqual(decide({ total: 40, perKind: [20, 20], none: 0 }, { trained: 0.9, majority: 0.5, untrained: 0.5 }).weak, []);
