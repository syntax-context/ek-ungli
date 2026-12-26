// Run: node tests/jobs.test.mjs. For each job: keys that follow a rule pass, keys given at random do not, and the answer comes out of
// answerOf() in the same shape after a share link. Then the three repairs of 0.5.0: whole passages, whole texts kept out, and unsure.
import { features, hashed, gapFeatures, wordRows, tokens, answerOf, bestRun, place, words, DIMS, GAP } from '../model.js';
import { trainAndCheck, latestKeys, keyCounts } from '../keying.js';
import { pack, unpack } from '../share.js';
import assert from 'node:assert';

const seeded = (s) => () => { s = (s + 0x6d2b79f5) | 0; let x = Math.imul(s ^ (s >>> 15), 1 | s); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
const FILL = 'morning road sister walk letter office evening ticket corner child street shop'.split(' ');
const TOPIC = [['water', 'tap', 'tank', 'pipe'], ['school', 'exam', 'fees', 'teacher'], ['bus', 'fare', 'driver', 'stop']];
const pick = (R, l) => l[Math.floor(R() * l.length)], some = (R, l, n) => Array.from({ length: n }, () => pick(R, l));
const read = { one: (k) => hashed(k.text, 'whole'), several: (k) => hashed(k.text, 'whole'), gap: (k) => gapFeatures(k.text), span: (k) => wordRows(k.text), rank: (k) => k.text.split('\n').map((t) => hashed(t, 'whole')) };

const make = {
  several: (R, i) => { const on = [0, 1, 2].filter(() => R() < 0.45); return { text: [...some(R, FILL, 6), ...on.flatMap((t) => some(R, TOPIC[t], 3))].sort(() => R() - 0.5).join(' '), key: on.map((t) => t + 1) }; },
  span: (R, i) => { const before = some(R, FILL, 3 + Math.floor(R() * 6)), after = some(R, FILL, 3 + Math.floor(R() * 6)); if (i % 6 === 0) return { text: [...before, ...after].join(' '), key: 0 }; return { text: [...before, 'waited', String(2 + Math.floor(R() * 9)), 'hours', ...after].join(' '), key: [before.length, before.length + 2] }; },
  rank: (R, i) => { const item = (n) => [...some(R, FILL, 7), ...Array(n).fill('urgent'), ...some(R, ['later', 'calm', 'fine'], 3 - n)].sort(() => R() - 0.5).join(' '); const a = Math.floor(R() * 4); let b = Math.floor(R() * 4); if (a === b) b = (a + 1) % 4; return { text: item(a) + '\n' + item(b), key: a > b ? 1 : 2 }; },
  gap: (R, i) => { const [w, next] = pick(R, [[1, ['book', 'road', 'shop']], [2, ['umbrella', 'office', 'ink']], [3, ['water', 'rice', 'luck']]]); return { text: [...some(R, FILL, 2), GAP, pick(R, next), pick(R, FILL)].join(' '), key: w }; },
};
const KINDS = { several: 3, span: 1, rank: 1, gap: 3 }, N = { several: 80, span: 60, rank: 60, gap: 60 }, RUNS = Number(process.argv[2] || 20);
for (const job of Object.keys(make)) {
  const R = seeded(5), list = Array.from({ length: N[job] }, (_, i) => ({ id: 'k' + i, ...make[job](R, i) }));
  const t = performance.now(), r = await trainAndCheck(list, KINDS[job], DIMS, read[job], undefined, job), ms = Math.round(performance.now() - t);
  let through = 0;
  for (let s = 0; s < RUNS; s++) {   // the same items, the keys dealt out again by chance (a span is put anywhere in its text)
    const Q = seeded(100 + s), deal = list.map((k) => k.key).sort(() => Q() - 0.5);
    const mixed = list.map((k, i) => { if (job !== 'span') return { ...k, key: deal[i] }; if (!deal[i]) return { ...k, key: 0 }; const n = tokens(k.text).length, a = Math.floor(Q() * (n - 2)); return { ...k, key: [a, a + 2] }; });
    through += (await trainAndCheck(mixed, KINDS[job], DIMS, read[job], undefined, job)).gate.passed;
  }
  const f = (v) => Math.round(v * 100);
  console.log(`${job}: ${f(r.scores.trained)}% against ${f(r.scores.majority)}% and ${f(r.scores.untrained)}% untrained, ${ms} ms; dealt by chance ${through} of ${RUNS} pass`);
  assert.ok(r.gate.passed, job + ' learns a rule'); assert.ok(through <= RUNS / 10, job + ' refuses chance');
  r.head.marks = 'whole';
  const back = await unpack(await pack({ name: job, answers: ['a', 'b', 'c'], reads: 'a sentence', job, measured: r.scores, head: r.head }));
  assert.strictEqual(back.job, job);
  const texts = job === 'rank' ? list.flatMap((k) => k.text.split('\n')) : list.map((k) => k.text);
  for (const x of texts.slice(0, 20)) assert.deepStrictEqual(answerOf(job, back.head, 'a sentence', x), answerOf(job, r.head, 'a sentence', x), 'the same answer after a link');
}
assert.deepStrictEqual(bestRun([-1, 2, 3, -9, 4]), [1, 2]); assert.strictEqual(bestRun([-1, -2]), null);
assert.strictEqual(latestKeys([{ id: 'a', text: 't', key: [0, 9] }, { id: 'b', text: 't', key: 1 }], 3, 'several').length, 0, 'a key of another job is left out');
assert.deepStrictEqual(keyCounts([{ key: [1, 3] }, { key: [] }], 3, 'several'), { total: 2, perKind: [1, 0, 1], none: 1 });

// a passage is read to its end; a head from before reads its first two lines, as it did
const long = 'one\ntwo\nthree', same = (a, b) => assert.deepStrictEqual(a, b);
assert.notDeepStrictEqual(features('a passage', long, 'nothing', 'whole'), features('a passage', 'one\ntwo', 'nothing', 'whole'));
same(features('a passage', long, 'nothing', true), features('a passage', 'one\ntwo', 'nothing', true));
same(features('a passage', 'one two three', 'nothing', 'whole'), features('a passage', long, 'nothing', 'whole'));
assert.notDeepStrictEqual(features('two sentences', 'a b\nc', 'nothing', 'whole'), features('two sentences', 'c\na b', 'nothing', 'whole'));
same(words('क्\u200dष', 'whole'), words('क्ष', 'whole'));   // an invisible joiner makes no new word

// one person's words on both sides: every text has a habit of its own and the key goes with the person
const R = seeded(3), people = Array.from({ length: 10 }, (_, p) => ({ from: 'p' + p, key: (p % 2) + 1, tic: ['tic' + p, 'toc' + p] }));
const byPerson = people.flatMap((p) => Array.from({ length: 8 }, (_, i) => ({ id: p.from + i, from: p.from, key: p.key, text: [...some(R, FILL, 6), ...p.tic].join(' ') })));
const apart = await trainAndCheck(byPerson, 2, DIMS, read.one), mixed = await trainAndCheck(byPerson.map(({ from, ...k }) => k), 2, DIMS, read.one);
console.log(`the key goes with the person: ${Math.round(mixed.scores.trained * 100)}% with their words on both sides, ${Math.round(apart.scores.trained * 100)}% with whole texts kept out`);
assert.ok(mixed.gate.passed && !apart.gate.passed && apart.scores.sources === 10 && mixed.scores.sources === 1);

// unsure: half the items say nothing either way
const Q = seeded(8), foggy = Array.from({ length: 120 }, (_, i) => { const key = (i % 2) + 1; return { id: 'f' + i, key, text: [...some(Q, FILL, 5), ...(i % 5 < 3 ? some(Q, TOPIC[key - 1], 3) : [])].join(' ') }; });
const u = await trainAndCheck(foggy, 2, DIMS, read.one);
console.log(`foggy items: ${Math.round(u.scores.trained * 100)}% answering all; answers ${Math.round(u.scores.answered * 100)}% of them and is right on ${Math.round(u.scores.whenSure * 100)}% of those`);
assert.ok(u.scores.whenSure > u.scores.trained + 0.05 && u.scores.answered >= 0.4 && u.head.line > 0);
u.head.marks = 'whole';
assert.ok(answerOf('one', u.head, 'a sentence', 'zzz qqq').unsure && !answerOf('one', u.head, 'a sentence', 'water tap tank pipe').unsure);
assert.ok(!answerOf('one', { ...u.head, line: undefined }, 'a sentence', 'zzz qqq').unsure, 'a head from before never says unsure');
console.log('ok');
