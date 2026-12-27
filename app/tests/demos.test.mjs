// The demo models against what their files hold (0.5.8). Run: node tests/demos.test.mjs. A clone without demo/ has nothing to check.
// Every demo's model must be the one its present keys train, and a description that quotes figures must quote the file's.
// Found on 27 December 2026: the interview notes said "80 of the 110 notes are keyed" and "25 of the 30" after keys had been added.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { features, place, jobOf, DIMS } from '../model.js';
import { latestKeys, hashOf } from '../keying.js';
const demo = new URL('../../demo/', import.meta.url);
if (!existsSync(demo)) { console.log('demos: no demo/ folder here, nothing checked'); process.exit(0); }
let n = 0;
for (const f of readdirSync(demo).filter((f) => f.endsWith('-demo.json'))) {
  const d = JSON.parse(readFileSync(new URL(f, demo), 'utf8')), m = d.model; if (!m) continue;
  const job = jobOf(d.slots), K = ['rank', 'span'].includes(job) ? 1 : d.slots['answers with'] === 'yes or no' ? 2 : d.kinds.length, keys = latestKeys(d.keys, K, job);
  assert.equal(hashOf(keys, { starts: d.slots['starts from'] || 'nothing', reads: d.slots.reads || '', kinds: K, dims: DIMS, ...(job === 'one' ? {} : { job }) }, m.head), m.trainedOn, f + ': its model is the one its keys train');
  assert.equal(m.measured.keys, keys.filter((k) => job !== 'rank' || k.key).length, f + ': the model says how many keys it was trained on');
  n++;
}
// The interview notes quote three figures: how many are keyed, of how many, and how many of the unkeyed 30 the model sorts as they were written.
const d = JSON.parse(readFileSync(new URL('interview-notes-demo.json', demo), 'utf8')), said = d.about.match(/(\d+) of the (\d+) notes are keyed, (\d+) of them as none of the three[\s\S]*\((\d+) of the 30 came out as they were written\)/);
assert.ok(said, 'the interview notes say how many are keyed and how the rest came out');
const src = readFileSync(new URL('make-interview-demo.mjs', demo), 'utf8'), lists = [...src.matchAll(/\[(\d), `([^`]*)`\]/g)].map((x) => [Number(x[1]), x[2].split('\n')]);
const left = lists.filter(([k]) => k).flatMap(([key, notes]) => notes.slice(20).map((text) => ({ text, key }))), keyed = new Set(d.keys.map((k) => k.text));
assert.equal(left.length, 30); assert.ok(left.every((x) => !keyed.has(x.text) && d.texts[0].includes(x.text)), 'the 30 are in the text and not keyed');
const right = left.filter((x) => place(d.model.head, features('a sentence', x.text, 'nothing', d.model.head.marks)) === x.key - 1).length;
assert.deepEqual(said.slice(1).map(Number), [d.keys.length, d.keys.length + left.length, d.keys.filter((k) => k.key === 0).length, right], 'the description gives the file’s figures');
console.log(`demos: ${n} models are the ones their keys train; the interview notes say ${said.slice(1).join(', ')}, as the file holds`);
