// Run: node tests/keying.test.mjs. The gate passes keys that follow a pattern and refuses keys given at random.
import { hashed, DIMS, place } from '../model.js';
import { trainAndCheck } from '../keying.js';
import assert from 'node:assert';

const rain = ['The monsoon came early and the fields flooded', 'Rain fell all night on the tin roof', 'The river rose after three days of rain', 'Clouds gathered and the first drops fell', 'Water stood in the lanes after the storm', 'The well filled with rainwater', 'Thunder and a heavy shower in the evening', 'The drains overflowed in the downpour'];
const exam = ['The exam timetable was posted on the board', 'She revised the syllabus twice before the test', 'Marks were announced on Friday', 'The invigilator collected the answer sheets', 'He failed one paper and passed the rest', 'The question paper had five sections', 'Students queued for their hall tickets', 'The results came out in June'];
const items = [];
for (let r = 0; r < 3; r++) for (const [kind, list] of [[1, rain], [2, exam]]) list.forEach((t, i) => items.push({ id: kind + '-' + r + '-' + i, text: t + (r ? ' ' + ['again', 'that year'][r - 1] : ''), key: kind }));
const f = (k) => hashed(k.text);

const good = await trainAndCheck(items, 2, DIMS, f);
console.log('patterned', good.scores, good.gate.passed);
assert.ok(good.gate.passed, 'keys that follow a pattern pass');
assert.strictEqual(place(good.head, hashed('Heavy rain flooded the road')), 0);
assert.strictEqual(place(good.head, hashed('The board exam results are out')), 1);

let s = 5; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
const random = items.map((k) => ({ ...k, key: 1 + Math.floor(rnd() * 2) }));
const bad = await trainAndCheck(random, 2, DIMS, f);
console.log('random', bad.scores, bad.gate.passed);
assert.ok(!bad.gate.passed, 'keys given at random do not pass');

const few = await trainAndCheck(items.slice(0, 20), 2, DIMS, f);
assert.ok(!few.gate.passed && few.gate.moreKeys === 10 && few.scores === null, 'too few keys are not trained');
console.log('ok');
