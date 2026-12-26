// Run: node tests/words.test.mjs. Words in Indian scripts stay whole for a head trained since 0.4.5, a head without marks goes on
// reading as it did, and the mark survives a share link.
import { words, hashed, features, place, DIMS } from '../model.js';
import { trainAndCheck, hashOf } from '../keying.js';
import { pack, unpack } from '../share.js';
import assert from 'node:assert';

const whole = (t) => words(t, true), same = (a, b) => assert.deepStrictEqual(a, b);
same(whole('पानी नहीं आता।'), ['पानी', 'नहीं', 'आता']);                    // Hindi
same(whole('मुलांना शाळेत पाठवतो'), ['मुलांना', 'शाळेत', 'पाठवतो']);        // Marathi
same(whole('પાણી નથી આવતું'), ['પાણી', 'નથી', 'આવતું']);                    // Gujarati
same(whole('தண்ணீர் வரவில்லை'), ['தண்ணீர்', 'வரவில்லை']);                    // Tamil
assert.strictEqual(new Set(['की', 'का', 'के'].map((w) => JSON.stringify(hashed(w, true)))).size, 3, 'की, का and के differ');
same(whole('दर\u094d\u200dया क\u094d\u200cष'), ['दर\u094d\u200dया', 'क\u094d\u200cष']);   // joiner and non-joiner
same(whole('\u200d \u093e'), []);                                          // a joiner or a sign with no letter is no word
same(words('पानी नहीं आता'), ['प', 'न', 'नह', 'आत']);                       // the old way, kept for heads without marks
for (const t of ['Don’t shut the café’s naïve façade at 9.30', 'Zürich, coöperate; résumé', 'e\u0301te\u0301 in Pune']) same(hashed(t, true), hashed(t));

// Two answers that only a vowel sign tells apart (आता and आती), in sentences otherwise alike.
const pairs = [['पानी आता है', 1], ['पानी आती है', 2]], who = ['राम', 'सीमा', 'गीता', 'मोहन', 'लता', 'कमल', 'रीना', 'अमर', 'नीला', 'विमल', 'सरला', 'दीपक', 'उमा', 'हरि', 'मीना', 'रवि', 'शोभा', 'अनिल'];
const keys = who.flatMap((w, i) => pairs.map(([t, key]) => ({ id: i + '-' + key, text: `${w} कहता है ${t}`, key })));
const old = await trainAndCheck(keys, 2, DIMS, (k) => hashed(k.text)), now = await trainAndCheck(keys, 2, DIMS, (k) => hashed(k.text, true));
console.log('vowel signs decide: cut words', old.scores.trained, old.gate.passed, '· whole words', now.scores.trained, now.gate.passed);
assert.ok(now.gate.passed && !old.gate.passed);

const plain = hashOf(now.keys, {}, now.head);
now.head.marks = true;
assert.notStrictEqual(hashOf(now.keys, {}, now.head), plain, 'the gate covers the way of reading');
const m = { name: 'पानी', answers: ['आता', 'आती'], reads: 'a sentence', measured: now.scores };
const back = await unpack(await pack({ ...m, head: now.head })), before = await unpack(await pack({ ...m, head: old.head }));
assert.ok(back.head.marks === true && !('marks' in before.head), 'a link carries the mark, and an old one has none');
same({ line: 0, ...back.head }, now.head);
for (const k of keys) assert.strictEqual(place(back.head, features(back.reads, k.text, undefined, back.head.marks)), k.key - 1);
console.log('ok');
