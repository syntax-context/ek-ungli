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
const open = async (name, kinds, rows, answers = 'a kind') => {   // rows: [text, key]
  const slots = { does: 'sorts', reads: 'a sentence', 'answers with': answers, 'starts from': 'nothing', 'learns from': 'your own keys', 'runs on': "a phone's browser", 'data comes from': 'texts people wrote', 'how many': 'a few dozen' };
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

// An answer hidden by the others: 6 keys written in the second answer's words (0.5.3)
const pick = (l, i) => l[i % l.length], A = ['drum', 'bucket', 'pipe', 'leak', 'tank'], B = ['exam', 'marks', 'class', 'hall', 'book'];
await open('weak', ['water', 'school', 'kindness'], Array.from({ length: 66 }, (_, i) => { const key = i < 60 ? 1 + (i % 2) : 3, W = key === 1 ? A : B; return [`Note ${i} on the ${pick(W, i)} and the ${pick(W, i * 3 + 1)} near the ${pick(W, i + 2)}.`, key]; }));
await p.locator('#keys .btn', { hasText: /^Train$/ }).click();
await p.waitForFunction(() => /^(Passed|Not yet)/.test(document.querySelector('#keys .verdict').textContent), null, { timeout: 60000 });
const weak = await verdict(); console.log('     ' + weak);
check('an answer it mostly misses is named, with its count and what to do', /(\d|none) of the 6 items you keyed as “kindness”/.test(weak) && /at least half/.test(weak) && /remove it/.test(weak));
check('the slate gives the count for every answer', /water \d+ of 30 · school \d+ of 30 · kindness \d of 6/.test(await p.innerText('#keys')));

// With only two answers, or yes or no, there is nothing to remove, so it is told only to key more
const two = Array.from({ length: 100 }, (_, i) => [i < 78 ? 'The drum has a leak.' : 'The exam is in the hall.', i < 50 ? 1 : 2]);   // 28 of the second answer's 50 keys are on the first one's sentence
for (const answers of ['a kind', 'yes or no']) {
  await open('two ' + answers, ['water', 'school'], two, answers);
  await p.locator('#keys .btn', { hasText: /^Train$/ }).click();
  await p.waitForFunction(() => /^(Passed|Not yet)/.test(document.querySelector('#keys .verdict').textContent), null, { timeout: 60000 });
  const said = await verdict(); console.log('     ' + said); check('two answers, ' + answers + ': only told to key more', /of the 50 items you keyed as “school”|of the 50 items you keyed as “no”/.test(said) && !/remove/.test(said));
}

// The same notes keyed three ways: each opens as keys to train, and the page says of each what the example says (a clone without demo/ has none)
if (await p.locator('#keys .btn', { hasText: 'What keys that teach' }).count()) {
  for (const [i, passes] of [true, false, false].entries()) {
    await p.locator('#keys .btn', { hasText: 'What keys that teach' }).click();
    if (!i && process.argv[3]) for (const w of [1920, 760]) { await p.setViewportSize({ width: w, height: 1080 }); await p.evaluate(() => { document.getElementById('box').scrollTop = 0; }); await p.screenshot({ path: `${process.argv[3]}/teach-${w}.png` }); check('no sideways scroll at ' + w, await p.evaluate(() => { const x = document.getElementById('box'); return x.scrollWidth <= x.clientWidth + 1; })); }
    await p.locator('.way .btn').nth(i).click();
    await p.locator('#keys .btn', { hasText: /^Train$/ }).click();
    await p.waitForFunction(() => /^(Passed|Not yet)/.test(document.querySelector('#keys .verdict').textContent), null, { timeout: 60000 });
    const said = await verdict(); check('example ' + (i + 1) + (passes ? ' passes' : ' is refused'), said.startsWith('Passed') === passes);
  }
}
// Keying again (0.5.4): the first key hidden, stop and go on, the count beside luck, and the refusal read three ways
await open('floats again', ['floats', 'sinks'], THINGS.map(([t, k]) => [`Tell me about the ${t} in the water.`, +k]));
await p.locator('#keys .btn', { hasText: /^Train$/ }).click();
await p.waitForFunction(() => /^(Passed|Not yet)/.test(document.querySelector('#keys .verdict').textContent), null, { timeout: 60000 });
const bars = await p.innerText('#keys .bars'), before = await verdict();
check('with no second keys, the refusal says it cannot tell which', /cannot tell whether you would give the same items the same keys again/.test(before) && /Key some again/.test(before));
const firstOf = (text) => +THINGS.find(([t]) => text.includes(`the ${t} in`))[1];
const keyAgain = async (count, how) => { for (let i = 0; i < count; i++) { const text = await p.innerText('#sheet .item'); await p.keyboard.press(String(how(firstOf(text), i))); } };
await p.locator('#keys .btn', { hasText: 'Key some again' }).click();
const sheet = await p.innerText('#box'), lit = await p.locator('#sheet .on, #sheet [aria-pressed="true"]').count();
check('the sheet asks again with the first key not shown, and says what a repeat measures', /keyed again/.test(sheet) && /remembering/.test(sheet));
await keyAgain(10, (k) => k); await p.keyboard.press('Escape');
check('no key is shown as given on the second sheet', lit === 0);
check('stopped at 10: no reading yet, and how many more', /same key to 10 of 10 items[\s\S]*Key 10 more again/.test(await p.innerText('#keys .again')));
await p.locator('#keys .btn', { hasText: 'Key some again' }).click(); await keyAgain(20, (k) => k); await p.keyboard.press('Escape');
const steadySaid = await verdict(); console.log('     ' + steadySaid);
check('steady and refused: this model could not learn them', /your keys were steady, and this model could not learn them/.test(steadySaid));
const agv = await p.innerText('#keys .again');
check('the count sits beside luck and a range', /by luck/.test(agv) && /anywhere from \d+% to \d+%/.test(agv) && /floats \d+ of \d+ · sinks \d+ of \d+/.test(agv));
check('the model and its keys are as they were', (await p.innerText('#keys .bars')) === bars && /My keys \(40\)/.test(await p.innerText('#keys')));
await p.locator('#keys .again .btn', { hasText: 'Forget these second keys' }).click(); await p.locator('#keys .again .btn', { hasText: 'Really forget' }).click();
await p.locator('#keys .btn', { hasText: 'Key some again' }).click(); await keyAgain(30, (k, i) => (i % 2 ? k : 3 - k)); await p.keyboard.press('Escape');
const loose = await verdict(); console.log('     ' + loose);
check('not steady: not known yet, and where they differ', /not steady enough to say whether this model could learn/.test(loose) && /items where your two keys differ/.test(await p.innerText('#keys .again')));
const all = await p.innerText('#keys');
await p.locator('#keys .again details').evaluate((d) => { d.open = true; });
check('where the keys differ, each is named by its answer', /first\s*(floats|sinks)\s*second\s*(floats|sinks)/.test(await p.innerText('#keys .again details')) && !/don’t know/.test(await p.innerText('#keys .again details')));
check('a difference is never called a mistake', !/\b(error|errors|wrong|mistake|mistakes|unreliable|inconsistent)\b/i.test(all.split('Keyed again')[1] || ''));
for (const w of [1920, 760, 390]) { await p.setViewportSize({ width: w, height: 1000 }); await p.locator('#keys .again details').evaluate((d) => { d.open = true; }); if (process.argv[3]) await p.locator('#keys').screenshot({ path: `${process.argv[3]}/again-${w}.png` }); }
// Removing an answer while second keys exist: those that held it go, the rest are moved with the keys and counted as before
{ const slots = { does: 'sorts', reads: 'a sentence', 'answers with': 'a kind', 'starts from': 'nothing', 'learns from': 'your own keys', 'runs on': "a phone's browser", 'data comes from': 'texts people wrote', 'how many': 'a few dozen' };
  const W = [['drum', 'bucket', 'pipe'], ['exam', 'marks', 'hall'], ['friend', 'gift', 'help']], keys = Array.from({ length: 36 }, (_, i) => ({ id: 'r' + i, text: `Note ${i} about the ${W[i % 3][i % 2]} and the ${W[i % 3][2]}.`, key: 1 + (i % 3) }));
  const pick = (want, n) => keys.filter((k) => k.key === want).slice(0, n);
  const again = [...pick(1, 8).map((k) => ({ ...k, first: 1 })), ...pick(3, 6).map((k) => ({ ...k, first: 3 })), ...pick(2, 3).map((k) => ({ ...k, first: 2 })), ...pick(1, 11).slice(8).map((k) => ({ ...k, first: 1, key: 2 }))].map(({ id, text, first, key }) => ({ id, text, first, key }));
  const doc = { format: 'ek-ungli model', version: '0.5.4', id: 'useremove', name: 'remove', about: '', slots, kinds: ['water', 'school', 'kindness'], texts: [keys.map((k) => k.text).join(' ')], keys, again, unplaced: [], at: '2026-12-27T07:00:00.000Z' };
  await p.setInputFiles('#openFile', { name: 'remove.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(doc)) });
  await p.waitForFunction(() => document.getElementById('name').value === 'remove');
  check('a file with second keys opens with them', /same key to 17 of 20 items/.test(await p.innerText('#keys .again')));
  const x = p.locator('#kindsSheet button[title="Remove"]').nth(1); await x.click(); await x.click();
  await p.waitForFunction(() => !/school/.test(document.getElementById('kindsSheet').innerText) || document.querySelectorAll('#kindsSheet input').length === 2, null, { timeout: 10000 }).catch(() => {});
  const left = await p.innerText('#keys .again').catch(() => '');
  check('removing an answer drops the second keys that held it and moves the rest', /same key to 14 of 14 items/.test(left) && /water 8 of 8 · kindness 6 of 6/.test(left) && !/school/.test(left)); }
// Unsure (0.5.5): kept apart from keys and from none, saved with the file, never trained on and never in the check
{ const rows = THINGS.map(([t, k]) => [`Tell me about the ${t} in the water.`, +k]), extra = ['Tell me about the kettle in the water.', 'Tell me about the sponge in the water.', 'Tell me about the glove in the water.', 'Tell me about the chalk in the water.'];
  const slots = { does: 'sorts', reads: 'a sentence', 'answers with': 'a kind', 'starts from': 'nothing', 'learns from': 'your own keys', 'runs on': "a phone's browser", 'data comes from': 'texts people wrote', 'how many': 'a few dozen' };
  const doc = { format: 'ek-ungli model', version: '0.5.4', id: 'useunsure', name: 'unsure', about: '', slots, kinds: ['floats', 'sinks'], texts: [extra.join(' ')], keys: rows.map(([text, key], i) => ({ id: 'u' + i, text, key })), again: [], unplaced: [], at: '2026-12-27T07:40:00.000Z' };
  await p.setInputFiles('#openFile', { name: 'unsure.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(doc)) });
  await p.waitForFunction(() => document.getElementById('name').value === 'unsure');
  check('a file from before 0.5.5 opens with no unsure items', !/You were unsure/.test(await p.innerText('#keys')));
  await p.locator('#keys .btn', { hasText: /^Key items$/ }).click();
  check('the sheet offers unsure and says what it does', /Press U if you are unsure/.test(await p.innerText('#box')) && await p.locator('#sheet [data-press="u"]').count() === 1);
  if (process.argv[3]) for (const w of [1920, 390]) { await p.setViewportSize({ width: w, height: 900 }); await p.screenshot({ path: `${process.argv[3]}/unsure-sheet-${w}.png` }); }
  const seen = []; for (let i = 0; i < 3; i++) { seen.push(await p.innerText('#sheet .item')); await p.keyboard.press('u'); }
  const next = await p.innerText('#sheet .item'); await p.keyboard.press('Escape');
  check('an unsure item is not offered again', !seen.includes(next) && new Set(seen).size === 3);
  const k = await p.innerText('#keys');
  check('the slate counts unsure apart, and the keys are as they were', /You were unsure of 3 items/.test(k) && /My keys \(40\)/.test(k) && /none 0/.test(k));
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#saveBtn')]), saved = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
  check('unsure items are saved in the file, apart from keys', saved.unsure?.length === 3 && saved.keys.length === 40 && !saved.keys.some((x) => seen.some((t) => t.includes(x.text))));
  await open('floats', ['floats', 'sinks'], rows); await p.setInputFiles('#openFile', { name: 'again.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(saved)) });
  await p.waitForFunction(() => /You were unsure of 3/.test(document.getElementById('keys').innerText), null, { timeout: 10000 }).catch(() => {});
  check('and come back when the file is opened again', /You were unsure of 3 items/.test(await p.innerText('#keys')));
  await p.locator('#keys .btn', { hasText: /^My keys/ }).click();
  check('My keys lists them at the end, apart', /Unsure \(3\)/.test(await p.innerText('#box')));
  await p.locator('#box .btn', { hasText: 'Key it' }).first().click(); await p.keyboard.press('1'); await p.keyboard.press('Escape');
  const after = await p.innerText('#keys');
  if (process.argv[3]) for (const w of [1920, 390]) { await p.setViewportSize({ width: w, height: 1000 }); await p.locator('#keys').screenshot({ path: `${process.argv[3]}/unsure-slate-${w}.png` }); }
  check('keying an unsure item takes it off the list and adds one key', /You were unsure of 2 items/.test(after) && /My keys \(41\)/.test(after)); }
// Unsure, two gaps closed before release (0.5.5): the key an item had is kept with its unsure entry, and unsure can be pressed when keying again
{ await open('gaps', ['floats', 'sinks'], THINGS.map(([t, k]) => [`Tell me about the ${t} in the water.`, +k]));
  await p.locator('#keys .btn', { hasText: /^My keys/ }).click();
  await p.locator('#box .keyrow:not(.new) select').first().selectOption({ label: 'unsure' }).catch(() => {});
  check('My keys can mark a keyed item unsure, and shows the key it had', /Unsure \(1\)/.test(await p.innerText('#box')) && /unsure, was (floats|sinks)/.test(await p.innerText('#box')));
  await p.keyboard.press('Escape'); await settled();
  check('the key leaves the keys and is counted as unsure', /You were unsure of 1 item/.test(await p.innerText('#keys')) && /My keys \(39\)/.test(await p.innerText('#keys')));
  await p.locator('#keys .btn', { hasText: 'Key some again' }).click();
  check('the sheet for keying again offers unsure', await p.locator('#sheet [data-press="u"]').count() === 1);
  const doubt = await p.innerText('#sheet .item'); await p.keyboard.press('u'); await keyAgain(2, (k) => k);
  let back = false; for (let i = 0; i < 27; i++) { if (!(await p.locator('#sheet .item').count())) break; if ((await p.innerText('#sheet .item')) === doubt) back = true; await p.keyboard.press('s'); }
  await p.keyboard.press('Escape');
  const ag = await p.innerText('#keys .again').catch(() => '');
  check('unsure when keying again is kept, left out of the count, and not asked again', /same key to 2 of 2 items/.test(ag) && /unsure of 1 item/.test(ag) && !back);
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#saveBtn')]), saved = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
  const dlText = await p.innerText('#exportSheet');
  check('the download section offers the working file before the model has passed, and says what is kept for the next version', /Not yet|has not passed/.test(dlText) && /Working file/.test(dlText) && /Kept in it for the next version of your model: 1 item you were unsure of, 1 item you were unsure of when asked again/.test(dlText));
  if (process.argv[3]) for (const w of [1920, 390]) { await p.setViewportSize({ width: w, height: 1400 }); if (w === 390) await p.evaluate(() => document.body.classList.add('tray-closed')); await p.locator('#exportSheet').screenshot({ path: `${process.argv[3]}/work-${w}.png` }); }
  const [dl2] = await Promise.all([p.waitForEvent('download'), p.locator('#exportSheet .btn', { hasText: 'Working file' }).click()]), work = JSON.parse(fs.readFileSync(await dl2.path(), 'utf8'));
  check('the download section says never to share the working file, and why', /Never share this file or publish it with a model/.test(dlText) && /holds every text in full/.test(dlText) && /cannot take it back/.test(dlText));
  check('the working file holds the keys, the second keys and both kinds of unsure', work.format === 'ek-ungli model' && work.keys.length === 39 && work.unsure.length === 1 && work.again.length === 3 && work.texts.length === 1);
  check('both are saved in the file', [1, 2].includes(saved.unsure?.[0]?.was) && saved.again?.filter((x) => x.key === 'u').length === 1 && saved.again?.length === 3); }
// A model in one QR code (0.5.7): offered once passed, for models that read text; drawn, saved, read back by a decoder that is not ours, opened in the runner
{ const { execFileSync } = await import('node:child_process'), { unpackCode } = await import('../share.js'), { answerOf } = await import('../model.js');
  const train = async () => { await p.locator('#keys .btn', { hasText: /^Train$/ }).click(); await p.waitForFunction(() => /^(Passed|Not yet)/.test(document.querySelector('#keys .verdict').textContent), null, { timeout: 60000 }); };
  const teach = new URL('../../demo/keys-that-teach.json', import.meta.url);
  if (fs.existsSync(teach)) {
    await p.setViewportSize({ width: 1920, height: 1000 });
    await p.locator('#keys .btn', { hasText: 'What keys that teach' }).click(); await p.locator('.way .btn').nth(0).click(); await train();
    check('a passed model that reads text is offered a QR code beside Share', await p.locator('#exportSheet .btn', { hasText: /^QR code$/ }).count() === 1 && (await p.innerText('#keys .verdict')).startsWith('Passed'));
    await p.locator('#exportSheet .btn', { hasText: /^QR code$/ }).click();
    await p.waitForSelector('#box canvas.qr', { timeout: 180000 });
    const said = await p.innerText('#box'); console.log('     ' + said.replace(/\s+/g, ' ').slice(0, 900));
    check('the dialog says how the model was rounded, gives the rounded model’s own figure, and the size of the code', /rounded to one of (63|31|15|7) steps/.test(said) && /it agreed \d+% of the time\. The model before rounding agreed \d+%/.test(said) && /QR size \d+ of 40: \d+ squares across/.test(said) && /has not been tried/.test(said) && /never your keys or your texts/.test(said));
    if (process.argv[3]) for (const w of [1920, 390]) { await p.setViewportSize({ width: w, height: 1000 }); await p.screenshot({ path: `${process.argv[3]}/code-${w}.png` }); }
    const link = await p.locator('#box a.btn', { hasText: 'Open it in the runner' }).getAttribute('href');
    const [dl] = await Promise.all([p.waitForEvent('download'), p.locator('#box .btn', { hasText: 'Save as a picture' }).click()]), png = await dl.path();
    if (process.argv[3]) fs.copyFileSync(png, `${process.argv[3]}/code-saved.png`);
    let read = ''; try { read = execFileSync('zbarimg', ['--raw', '-q', png]).toString().replace(/\n$/, ''); } catch (e) { read = 'zbarimg could not read it, or is not installed (brew install zbar)'; }
    check('the saved picture reads back, by zbarimg, as the address the dialog opens', read === link && /run\.html#q=[0-9A-Z$*+\-./:]+$/.test(link));
    const m = await unpackCode(link.split('#q=')[1]), notes = JSON.parse(fs.readFileSync(teach, 'utf8')).notes.filter((t) => { const a = answerOf('one', m.head, m.reads, t, 'nothing'); return a.place < m.answers.length && !a.unsure; }).slice(0, 4);
    const r = await b.newPage(); await r.goto(read === link ? read : link); await r.waitForSelector('#card:not([hidden])', { timeout: 20000 });
    const card = await r.innerText('#card');
    check('the address opens the runner with the model ready, and says it came in a code with its numbers rounded', card.includes(m.name) && /came in a QR code/.test(card) && /rounded to one of (63|31|15|7) steps/.test(card));
    let same = notes.length > 0; for (const t of notes) { await r.fill('#a', t); await r.click('#answer'); const out = await r.innerText('#oneOut'); if (!out.includes(m.answers[answerOf('one', m.head, m.reads, t, 'nothing').place])) same = false; }
    check('the runner gives the rounded model’s answers', same); await r.close(); await p.keyboard.press('Escape');
  }
  // a model that passes and is too large for one code even at the coarsest rounding: no code, and why
  let s5 = 5; const R = () => (s5 = (s5 * 16807) % 2147483647) / 2147483647, word = () => Array.from({ length: 4 + Math.floor(R() * 5) }, () => 'abcdefghijklmnopqrstuvwxyz'[Math.floor(R() * 26)]).join('');
  const pools = Array.from({ length: 8 }, () => Array.from({ length: 6 }, word)), big = [];
  for (let a = 0; a < 8; a++) for (let i = 0; i < 12; i++) big.push([[pools[a][i % 6], pools[a][(i + 1) % 6], ...Array.from({ length: 12 }, word)].sort(() => R() - 0.5).join(' ') + '.', a + 1]);
  await p.setViewportSize({ width: 1920, height: 1000 });
  await open('big', pools.map((_, i) => 'kind ' + (i + 1)), big); await train();
  await p.locator('#exportSheet .btn', { hasText: /^QR code$/ }).click();
  await p.waitForFunction(() => /No code was made/.test(document.getElementById('box').innerText), null, { timeout: 180000 }).catch(() => {});
  const none = await p.innerText('#box'); console.log('     ' + none.replace(/\s+/g, ' ').slice(0, 400));
  check('a model too large for one code gets none, is told why, and is pointed to the link', /No code was made/.test(none) && /more than one QR code holds/.test(none) && /Share a link instead/.test(none) && await p.locator('#box canvas').count() === 0);
  await p.keyboard.press('Escape');
  // a model that does not read text is not offered one
  const slots = { does: 'sorts', reads: 'codes', 'answers with': 'a kind', 'starts from': 'nothing', 'learns from': 'your own keys', 'runs on': "a phone's browser", 'data comes from': 'texts people wrote', 'how many': 'a few dozen' };
  const codes = Array.from({ length: 40 }, (_, i) => ({ id: 'c' + i, text: (i % 2 ? '99' : '10') + String(1000 + i * 7), key: 1 + (i % 2) }));
  await p.setInputFiles('#openFile', { name: 'codes.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ format: 'ek-ungli model', version: '0.5.6', id: 'usecodes', name: 'codes', about: '', slots, kinds: ['goods', 'service'], texts: [codes.map((c) => c.text).join('\n')], keys: codes, unplaced: [], at: '2026-12-27T09:00:00.000Z' })) });
  await p.waitForFunction(() => document.getElementById('name').value === 'codes'); await train();
  check('a model that reads codes passes and is offered no QR code', (await p.innerText('#keys .verdict')).startsWith('Passed') && await p.locator('#exportSheet .btn', { hasText: /^QR code$/ }).count() === 0 && await p.locator('#exportSheet .btn', { hasText: /^Share$/ }).count() === 1); }
await b.close(); srv.close(); console.log(bad ? bad + ' failed' : 'all ok'); process.exit(bad ? 1 : 0);
