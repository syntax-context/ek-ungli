// Run a model: open an NSMnum made in ek-ungli, from any file ek-ungli gives (model file, page, code, or a Save file with a trained
// model), and run it on texts, one at a time or many at once. His words, 1 December 2026: "can we make browser tool to open file and
// run model?". It uses model.js, the same code the page and every download run, so an answer here is the answer anywhere.
import { features, place, DIMS, askFor, pictureOf, soundOf, isSoundRead } from '/model.js';
import { unpack } from '/share.js';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
let M = null;   // { name, about, answers, reads, head, measured }

// Any file ek-ungli gives, read into one shape; anything else is refused with a reason.
function readModel(text, fileName) {
  let o;
  const inCode = /export const MODEL = (\{.*?\});\n/s.exec(text);   // the page and the code carry the model as one line of JSON
  try { o = inCode ? JSON.parse(inCode[1]) : JSON.parse(text); } catch (e) { throw new Error(`${fileName} is not a model ek-ungli made.`); }
  let m;
  if (o.format === 'NSMnum model') m = { name: o.name, about: o.about, answers: o.answers, reads: o.blocks?.reads, starts: o.blocks?.['starts from'], head: o.head, measured: o.measured };
  else if (o.format === 'ek-ungli model') {
    if (!o.model?.head) throw new Error(`${fileName} is an ek-ungli Save file whose model has not passed yet, so it has nothing to run. Open it in ek-ungli and key until it passes.`);
    const yn = o.slots?.['answers with'] === 'yes or no';
    m = { name: o.name, about: o.about, answers: yn ? ['yes', 'no'] : (o.kinds || []).map((k) => String(k).trim()), reads: o.slots?.reads, starts: o.slots?.['starts from'], head: o.model.head, measured: o.model.measured };
  } else throw new Error(`${fileName} is not a model ek-ungli made.`);
  const h = m.head, k = m.answers.length + 1;   // the answers, then none
  const fits = Array.isArray(h?.weights) && h.weights.length === k && h.weights.every((r) => Array.isArray(r) && r.length === DIMS) && Array.isArray(h.bias) && h.bias.length === k;
  if (!fits) throw new Error(`${fileName} holds a model whose numbers do not fit its answers.`);
  return { ...m, name: m.name || 'Unnamed model', two: m.reads === 'two sentences' };
}

const answer = (first, second) => { const p = place(M.head, features(M.reads, M.two ? first + '\n' + (second || '') : first, M.starts, M.head.marks)); return p < M.answers.length ? M.answers[p] : null; };
const shown = (a) => (a === null ? 'none: don’t know' : a);
const pct = (v) => Math.round(v * 100) + '%';

async function open(file) {
  $('err').hidden = true;
  try {
    M = readModel(await file.text(), file.name);
  } catch (e) { $('err').textContent = e.message; $('err').hidden = false; return; }
  show();
}
function show() {
  const card = $('card'); card.replaceChildren(el('h2', null, M.name));
  if (M.about) card.append(el('p', 'about', M.about));
  const facts = el('ul', 'facts');
  facts.append(el('li', null, 'reads ' + (M.reads || 'a sentence')));
  for (const a of M.answers) { const li = el('li'); li.append('answers ', el('b', null, a)); facts.append(li); }
  facts.append(el('li', null, 'or none: don’t know'));
  card.append(facts);
  if (M.measured) {
    const f = el('p', 'figs');
    f.append('On keys it was not trained on it agreed ', el('b', null, pct(M.measured.trained)), ' of the time; always giving the commonest key agreed ', el('b', null, pct(M.measured.majority)), ', and the same model untrained ', el('b', null, pct(M.measured.untrained)), '. Trained on ' + M.measured.keys + ' keys.');
    card.append(f);
  }
  card.hidden = false; $('work').hidden = false; $('cleared').hidden = true;
  const snd = isSoundRead(M.reads), pic = M.reads === 'an image' || snd;   // sounds are chosen from files as images are
  $('pics').accept = snd ? 'audio/*' : 'image/*'; $('choose').textContent = snd ? 'Choose sounds' : 'Choose images';   // an image model: images are chosen from files, shrunk and answered here, one or many
  $('a').hidden = pic; $('answer').hidden = pic; $('choose').hidden = !pic; $('picOut').hidden = true; $('tabMany').hidden = pic; if (pic) tab(true);
  $('b').hidden = !M.two;
  $('a').placeholder = M.two ? 'First sentence' : askFor(M.reads) || 'Write or paste ' + (M.reads === 'a passage' ? 'a passage' : 'a sentence');
  $('a').setAttribute('aria-label', $('a').placeholder);
  $('lines').placeholder = M.two ? 'One pair a line: the first sentence, a tab, the second.\nTo check the answers, add a tab and the answer you expect.' : 'One item a line.\nTo check the answers, add a tab and the answer you expect, such as:\nThe review has moved to room 12.\tvenue change';
  $('manyNote').textContent = 'Expected answers are optional: ' + [...M.answers, 'none'].join(', ') + '.';
  $('oneOut').textContent = ''; $('results').replaceChildren(); $('summary').textContent = ''; $('csv').hidden = true;
  card.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// Many at once: one item a line; a tab before a last field that names an answer marks the answer expected.
let rows = [];
function runAll() {
  const names = new Map([...M.answers, 'none'].map((a) => [a.toLowerCase(), a === 'none' ? null : a]));
  rows = $('lines').value.split('\n').map((l) => l.replace(/\r$/, '')).filter((l) => l.trim()).map((line) => {
    const parts = line.split('\t'), last = parts[parts.length - 1].trim().toLowerCase(), need = M.two ? 2 : 1;
    const hasWant = parts.length > need && names.has(last), want = hasWant ? names.get(last) : undefined;
    const items = hasWant ? parts.slice(0, -1) : parts;
    const first = items[0].trim(), second = M.two ? (items[1] || '').trim() : undefined;
    return { first, second, got: answer(first, second), want, hasWant };
  });
  const t = $('results'); t.replaceChildren();
  rows.forEach((r, i) => {
    const tr = el('tr', r.hasWant && r.got !== r.want ? 'off' : '');
    tr.append(el('td', null, String(i + 1)), el('td', null, M.two ? r.first + ' / ' + r.second : r.first), el('td', 'ans', shown(r.got)));
    if (r.hasWant) tr.append(el('td', 'want', r.got === r.want ? 'as expected' : 'expected ' + shown(r.want)));
    t.append(tr);
  });
  const counts = [...M.answers, null].map((a) => shown(a) + ' ' + rows.filter((r) => r.got === a).length).join(' · ');
  const checked = rows.filter((r) => r.hasWant), agree = checked.filter((r) => r.got === r.want).length;
  $('summary').textContent = rows.length ? rows.length + (rows.length === 1 ? ' item' : ' items') + ': ' + counts + (checked.length ? '. ' + agree + ' of ' + checked.length + ' as expected.' : '.') : 'Write one item a line first.';
  $('csv').hidden = !rows.length;
}
function csv() {
  const q = (s) => '"' + String(s ?? '').replace(/"/g, '""') + '"';
  const head = M.two ? ['first', 'second', 'answer', 'expected'] : ['item', 'answer', 'expected'];
  const body = rows.map((r) => (M.two ? [r.first, r.second] : [r.first]).concat([shown(r.got), r.hasWant ? shown(r.want) : '']).map(q).join(','));
  const a = el('a'); a.href = URL.createObjectURL(new Blob([[head.join(','), ...body].join('\n') + '\n'], { type: 'text/csv' }));
  a.download = (M.name || 'model').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '-answers.csv';
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// A share link: the model is in the address after #m= (share.js); it opens ready to run.
function fromLink() {
  if (!location.hash.startsWith('#m=')) return;
  $('err').hidden = true;
  unpack(location.hash.slice(3)).then((m) => {
    const fits = m.head.weights.length === m.answers.length + 1;
    if (!fits) throw new Error();
    M = { ...m, name: m.name || 'Unnamed model', two: m.reads === 'two sentences' }; show();
    document.title = M.name + ' · Run a model · ek-ungli';
  }).catch(() => { $('err').textContent = 'This link holds no model ek-ungli can read: it may have been cut short. Ask for the Model file instead.'; $('err').hidden = false; });
}
fromLink();
addEventListener('hashchange', fromLink);

// Clear (his words, 1 December 2026: "wipe whatever is kept if runner clicks clear"): the runner keeps nothing in the browser's
// storage; Clear forgets the model it has open, every text written into it, the answers, and the model in the address bar.
function clearAll() {
  M = null; rows = [];
  for (const id of ['a', 'b', 'lines']) $(id).value = '';
  $('oneOut').textContent = ''; $('summary').textContent = ''; $('results').replaceChildren(); $('csv').hidden = true;
  $('card').replaceChildren(); $('card').hidden = true; $('work').hidden = true; $('err').hidden = true;
  history.replaceState(null, '', location.pathname);
  document.title = 'Run a model · ek-ungli';
  $('cleared').hidden = false; setTimeout(() => { $('cleared').hidden = true; }, 4000);
}
$('clear').onclick = clearAll;
$('file').onchange = () => { const f = $('file').files[0]; if (f) open(f); $('file').value = ''; };
const drop = $('drop');
drop.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('file').click(); } };
drop.ondragover = (e) => { e.preventDefault(); drop.classList.add('over'); };
drop.ondragleave = () => drop.classList.remove('over');
drop.ondrop = (e) => { e.preventDefault(); drop.classList.remove('over'); const f = e.dataTransfer.files[0]; if (f) open(f); };
$('answer').onclick = () => { if (!$('a').value.trim()) { $('oneOut').textContent = 'Write or paste something first.'; return; } $('oneOut').textContent = shown(answer($('a').value, $('b').value)); };
$('runAll').onclick = runAll;
$('csv').onclick = csv;
$('choose').onclick = () => $('pics').click();
$('pics').onchange = async () => {
  const out = $('picOut'); out.replaceChildren(); out.hidden = false; $('oneOut').textContent = '';
  const read = M.starts === 'a frozen image encoder' ? (await import('/encoder/encoder.js')).encodedPicture : isSoundRead(M.reads) ? soundOf : pictureOf;   // an encoder model reads through the encoder
  for (const f of $('pics').files) { const li = el('li'); try { li.append(el('span', null, f.name), ' ', el('b', null, shown(answer(await read(f))))); } catch (e) { li.append(f.name + ': could not be read'); } out.append(li); }
  $('pics').value = '';
};
const tab = (one) => { $('tabOne').setAttribute('aria-selected', String(one)); $('tabMany').setAttribute('aria-selected', String(!one)); $('one').hidden = !one; $('many').hidden = one; };
$('tabOne').onclick = () => tab(true);
$('tabMany').onclick = () => tab(false);
