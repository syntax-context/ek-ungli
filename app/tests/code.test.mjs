// A model in one QR code (0.5.7). Run: node tests/code.test.mjs. The code is drawn by qr.js and read back by zbarimg, a decoder that is
// not ours (brew install zbar); without it the reading back is skipped, and the test says so. Then, for a demo model of each job that the
// page offers a code for: the finest rounding that fits one code and passes the check, drawn, read back, unpacked, and asked every keyed
// item, whose answers must be those of the rounded model that was checked. Demo models are made-up; a clone without demo/ skips that part.
import assert from 'node:assert/strict';
import { writeFileSync, readFileSync, existsSync, mkdtempSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { execFileSync } from 'node:child_process';
import { qr, room, sizeOf } from '../qr.js';
import { pack, unpack, BITS, rounded, packCode, unpackCode } from '../share.js';
import { trainAndCheck } from '../keying.js';
import { features, gapFeatures, wordRows, answerOf, jobOf, DIMS } from '../model.js';

const dir = mkdtempSync(tmpdir() + '/ek-ungli-qr-');
let zbar = true; try { execFileSync('zbarimg', ['--version'], { stdio: 'ignore' }); } catch (e) { zbar = false; }
const readBack = (q, name) => {   // the code as a grey picture, four pixels a square with the quiet border, read by zbarimg
  const px = 4, n = (q.size + 8) * px, buf = Buffer.alloc(n * n, 255);
  q.modules.forEach((row, y) => row.forEach((on, x) => { if (on) for (let dy = 0; dy < px; dy++) buf.fill(0, ((y + 4) * px + dy) * n + (x + 4) * px, ((y + 4) * px + dy) * n + (x + 5) * px); }));
  const file = dir + '/' + name + '.pgm'; writeFileSync(file, Buffer.concat([Buffer.from(`P5\n${n} ${n}\n255\n`), buf]));
  try { return execFileSync('zbarimg', ['--raw', '-q', file]).toString().replace(/\n$/, ''); } catch (e) { return null; }
};

// 1. Every size: a text that fills it exactly comes out in that size, and reads back the same.
assert.equal(room(1), 17); assert.equal(room(9), 230); assert.equal(room(10), 271); assert.equal(room(40), 2953);
const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'; let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
for (let v = 1; v <= 40; v++) {
  const text = Array.from({ length: room(v) }, () => A[Math.floor(rnd() * 64)]).join(''), q = qr(text);
  assert.equal(q.version, v); assert.equal(q.size, v * 4 + 17); assert.equal(q.modules.length, q.size);
  if (zbar) assert.equal(readBack(q, 'v' + v), text, 'size ' + v + ' reads back');
}
assert.throws(() => qr('x'.repeat(2954)), RangeError);
// A tail in capitals, digits and signs is packed tighter: the same size holds more, and it still reads back, at an odd and an even length.
for (const n of [40, 41, 700, 2001, 4200]) { const text = 'https://ek-ungli.koher.app/run.html#q=' + Array.from({ length: n }, () => '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ$*+-./:'[Math.floor(rnd() * 43)]).join(''), q = qr(text); assert.ok(q.version <= sizeOf(text.toLowerCase()) || !sizeOf(text.toLowerCase())); if (zbar) assert.equal(readBack(q, 'tail' + n), text, 'a tail of ' + n + ' reads back'); }
assert.equal(sizeOf('https://ek-ungli.koher.app/run.html#q=' + 'A'.repeat(4300)), 0);
console.log(zbar ? 'ok   all 40 sizes drawn and read back by zbarimg' : 'ok   all 40 sizes drawn; NOT read back: zbarimg is not installed');

// 2. Rounding and packing: names in Devanagari come back whole, the weights are the rounded ones exactly, and an old link reads as before.
const w = [new Array(DIMS).fill(0), new Array(DIMS).fill(0)]; w[0][3] = 0.5; w[0][300] = -1.2; w[1][4000] = 0.31; w[1][3] = -0.07;
const h6 = rounded(6)({ weights: w, bias: [0.12345, -0.5], marks: 'whole', line: 0.61 });
const m6 = await unpackCode(await packCode({ name: 'पानी और शाळा', about: 'नोट्स', answers: ['पाणी', 'शाळा'], reads: 'a sentence', job: 'one', measured: { trained: 0.8333333333, keys: 60 }, head: h6 }));
assert.equal(m6.name, 'पानी और शाळा'); assert.deepEqual(m6.answers, ['पाणी', 'शाळा']); assert.equal(m6.about, 'नोट्स'); assert.equal(m6.rounded, 6);
assert.deepEqual(m6.head.weights, h6.weights); assert.deepEqual(m6.head.bias, [0.12345, -0.5]); assert.equal(m6.head.line, 0.61); assert.equal(m6.head.marks, 'whole');
assert.equal(new Set(rounded(3)({ weights: [Array.from({ length: 50 }, (_, i) => i / 49 - 0.5)], bias: [0] }).weights[0]).size <= 7, true, '3 bits give at most 7 values');
const old = await unpack(await pack({ name: 'old', about: '', answers: ['a', 'b'], reads: 'a sentence', job: 'one', measured: { trained: 0.9 }, head: { weights: w, bias: [0.1, 0.2], marks: 'whole' } }));
assert.deepEqual(old.head.weights, w); assert.equal(old.rounded, undefined);
console.log('ok   rounded weights and Devanagari names come back whole; an old link reads as before');

// 3. A demo model of each job, through the whole chain.
const demo = new URL('../../demo/', import.meta.url), FILES = ['class-notices-demo', 'interview-notes-demo', 'answer-check-demo', 'society-notice-demo', 'rti-office-demo', 'water-remarks-demo', 'how-long-they-waited-demo', 'in-on-at-demo', 'urgent-first-demo'];
if (!existsSync(demo)) console.log('skip the demo models: no demo/ folder here');
else for (const f of FILES) {
  const d = JSON.parse(readFileSync(new URL(f + '.json', demo), 'utf8')), job = jobOf(d.slots), reads = d.slots.reads;
  const answers = ['rank', 'span'].includes(job) ? [d.ask || ''] : d.slots['answers with'] === 'yes or no' ? ['yes', 'no'] : d.kinds, K = answers.length;
  const feat = (t) => features(reads, t, 'nothing', 'whole'), rows = (k) => (job === 'gap' ? gapFeatures(k.text) : job === 'span' ? wordRows(k.text) : job === 'rank' ? k.text.split('\n').map(feat) : feat(k.text));
  const full = await trainAndCheck(d.keys, K, DIMS, rows, undefined, job);
  if (!full.gate.passed) { console.log(`     ${f} | ${job} | does not pass the present check as it is, so the page offers it no code`); continue; }
  let made = null; const tried = [];
  for (const bits of BITS) {
    const r = await trainAndCheck(d.keys, K, DIMS, rows, undefined, job, rounded(bits)); r.head.marks = 'whole';
    const link = 'https://ek-ungli.koher.app/run.html#q=' + await packCode({ name: d.name, about: d.about, answers, reads, job, measured: r.scores, head: r.head });
    if (!sizeOf(link)) { tried.push(bits + ' bits: ' + link.length + ' characters'); continue; }
    if (!r.gate.passed) { tried.push(bits + ' bits: fits, refused'); continue; }
    made = { bits, r, link }; break;
  }
  if (!made) { console.log(`     ${f} | ${job} | ${d.keys.length} keys | no code: ${tried.join('; ')}`); continue; }
  const q = qr(made.link), back = zbar ? readBack(q, f) : made.link;
  assert.equal(back, made.link, f + ': the picture reads back as the address');
  const m = await unpackCode(back.split('#q=')[1]);
  assert.deepEqual(m.answers, answers); assert.equal(m.job, job); assert.equal(m.rounded, made.bits);
  for (const k of d.keys) for (const t of job === 'rank' ? k.text.split('\n') : [k.text]) assert.deepEqual(answerOf(job, m.head, m.reads, t, 'nothing'), answerOf(job, made.r.head, reads, t, 'nothing'), f + ': the same answer after the code');
  console.log(`ok   ${f} | ${job}, ${reads} | ${made.r.keys.length} keys | ${made.bits} bits (${2 ** made.bits - 1} steps)${tried.length ? ' after ' + tried.join('; ') : ''} | ${made.link.length} characters, size ${q.version} | agreed ${Math.round(made.r.scores.trained * 100)}% rounded, ${Math.round(full.scores.trained * 100)}% as it is`);
}
console.log('code: all passed');
