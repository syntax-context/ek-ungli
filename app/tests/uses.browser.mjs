// Three things people met while using ek-ungli in a workshop, each turned into a test of what the page says (26 December 2026).
// Every text here is made up. Needs playwright and Chrome: NODE_PATH=$(npm root -g) node tests/uses.browser.mjs [a built site; ./site if not given]
import { createRequire } from 'node:module';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const { chromium } = createRequire(process.env.NODE_PATH + '/')('playwright');
const SITE = path.resolve(process.argv[2] || new URL('../site', import.meta.url).pathname), TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
const srv = http.createServer((q, r) => { let f = path.join(SITE, q.url.split('?')[0]); if (f.endsWith('/')) f += 'index.html'; if (!fs.existsSync(f)) return r.writeHead(404).end(); r.writeHead(200, { 'content-type': TYPE[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
await new Promise((ok) => srv.listen(0, ok));
const b = await chromium.launch({ channel: 'chrome' }), p = await b.newPage();
await p.addInitScript(() => localStorage.setItem('ek-ungli-seen', '1')); await p.goto('http://localhost:' + srv.address().port);
let bad = 0; const check = (what, ok) => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', what); };
const open = async (name, kinds, rows) => {   // rows: [text, key]
  const slots = { does: 'sorts', reads: 'a sentence', 'answers with': 'a kind', 'starts from': 'nothing', 'learns from': 'your own keys', 'runs on': "a phone's browser", 'data comes from': 'texts people wrote', 'how many': 'a few dozen' };
  const doc = { format: 'ek-ungli model', version: '0.5.1', id: 'use' + name, name, about: '', slots, kinds, texts: [rows.map((r) => r[0]).join(' ')], keys: rows.map(([text, key], i) => ({ id: 'u' + i, text, key })), unplaced: [], at: '2026-12-26T18:30:00.000Z' };
  await p.setInputFiles('#openFile', { name: name + '.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(doc)) });
  await p.waitForFunction((n) => document.getElementById('name').value === n, name);
};
const settled = () => p.waitForFunction(() => !/Checking/.test(document.querySelector('#keys .verdict').textContent), null, { timeout: 60000 });
let n = 0; const look = async () => { if (process.argv[3]) for (const w of [1920, 760]) { await p.setViewportSize({ width: w, height: 1000 }); await p.locator('#keys').screenshot({ path: `${process.argv[3]}/uses-${n}-${w}.png` }); } n++; };   // pictures of the slate, when a folder is given
const verdict = async () => { await settled(); await look(); return p.innerText('#keys .verdict'); };

// A question whose answer is in the world and not in the words: does it float?
const THINGS = 'cork 1,coconut 1,plank 1,feather 1,bottle 1,leaf 1,candle 1,apple 1,balloon 1,straw 1,pencil 1,boat 1,raft 1,bamboo 1,basket 1,matchstick 1,duck 1,lemon 1,oil 1,ice 1,brick 2,coin 2,spanner 2,marble 2,anchor 2,nail 2,needle 2,hammer 2,anklet 2,padlock 2,potato 2,pebble 2,bolt 2,spoon 2,chain 2,anvil 2,sand 2,grape 2,bell 2,ring 2'.split(',').map((x) => x.split(' '));
await open('floats', ['floats', 'sinks'], THINGS.map(([t, k]) => [`Tell me about the ${t} in the water.`, +k]));
check('before keying, the page says what such a model cannot learn', /knows nothing (else|more)/i.test(await p.innerText('#kindsSheet')));
await p.locator('#keys .btn', { hasText: /^Train$/ }).click();
await p.waitForFunction(() => /^(Passed|Not yet)/.test(document.querySelector('#keys .verdict').textContent), null, { timeout: 60000 });
const no = await verdict(); console.log('     ' + no);
check('it is refused', no.startsWith('Not yet'));
check('the refusal says what always giving one answer would have got, with that answer named', /“(floats|sinks)” every time/i.test(no) && /\d+%[\s\S]*\d+%/.test(no));
check('the refusal says when more keys will not help', /more keys will not help/i.test(no));

// Enough keys, and one answer that nobody used
await open('empty', ['deadline', 'venue change', 'lost and found'], THINGS.slice(0, 36).map(([t], i) => [`A note about the ${t} came today.`, i < 3 ? 2 : i < 34 ? 1 : 0]));
const short = await verdict(); console.log('     ' + short);
check('the answers with too few keys are named, with their counts', /“lost and found” has no keys/.test(short) && /“venue change” has (only )?3 keys/.test(short) && !/“deadline”/.test(short));
check('both ways out are offered', /at least 5/.test(short) && /remove/i.test(short));
await b.close(); srv.close(); console.log(bad ? bad + ' failed' : 'all ok'); process.exit(bad ? 1 : 0);
