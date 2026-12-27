// Run a model: open an NSMnum made in ek-ungli, from any file ek-ungli gives (model file, page, code, or a Save file with a trained
// model), and run it on texts, one at a time or many at once. His words, 1 December 2026: "can we make browser tool to open file and
// run model?". It uses model.js, the same code the page and every download run, so an answer here is the answer anywhere.
import { jobOf, answerOf, inWords, GAP, DIMS, askFor, pictureOf, soundOf, isSoundRead } from '/model.js';
import { unpack, unpackCode, noneNote } from '/share.js';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
let M = null;   // { name, about, answers, reads, job, head, measured }
const OUTPUTS = { one: (n) => n + 1, gap: (n) => n + 1, several: (n) => n, span: () => 1, rank: () => 1 };   // rows of weights a model has, by its job

// Any file ek-ungli gives, read into one shape; anything else is refused with a reason.
function readModel(text, fileName) {
  let o;
  const inCode = /export const MODEL = (\{.*?\});\n/s.exec(text);   // the page and the code carry the model as one line of JSON
  try { o = inCode ? JSON.parse(inCode[1]) : JSON.parse(text); } catch (e) { throw new Error(`${fileName} is not a model ek-ungli made.`); }
  let m;
  if (o.format === 'NSMnum model') m = { name: o.name, about: o.about, answers: o.answers, reads: o.blocks?.reads, starts: o.blocks?.['starts from'], job: o.job, head: o.head, measured: o.measured };
  else if (o.format === 'ek-ungli model') {
    if (!o.model?.head) throw new Error(`${fileName} is an ek-ungli Save file whose model has not passed yet, so it has nothing to run. Open it in ek-ungli and key until it passes.`);
    const yn = o.slots?.['answers with'] === 'yes or no', job = jobOf(o.slots || {}), ask = job === 'rank' || job === 'span';
    m = { name: o.name, about: o.about, job, answers: ask ? [String(o.ask || '').trim()] : yn ? ['yes', 'no'] : (o.kinds || []).map((k) => String(k).trim()), reads: o.slots?.reads, starts: o.slots?.['starts from'], head: o.model.head, measured: o.model.measured };
  } else throw new Error(`${fileName} is not a model ek-ungli made.`);
  m.job ||= 'one';   // a file from before 0.5.0 sorts
  if (!OUTPUTS[m.job]) throw new Error(`${fileName} was made by a newer ek-ungli.`);
  const h = m.head, k = OUTPUTS[m.job](m.answers.length);
  const fits = Array.isArray(h?.weights) && h.weights.length === k && h.weights.every((r) => Array.isArray(r) && r.length === DIMS) && Array.isArray(h.bias) && h.bias.length === k;
  if (!fits) throw new Error(`${fileName} holds a model whose numbers do not fit its answers.`);
  return { ...m, name: m.name || 'Unnamed model', two: m.reads === 'two sentences' };
}

const textOf = (first, second) => (M.two ? first + '\n' + (second || '') : first);
const read = (first, second) => answerOf(M.job, M.head, M.reads, textOf(first, second), M.starts);
const answer = (first, second) => inWords(M.job, M.answers, textOf(first, second), read(first, second));
const ranks = () => M.job === 'rank';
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
  for (const a of M.answers) { const li = el('li'); li.append({ rank: 'puts in order by which is ', span: 'points at ', gap: 'fills the gap with ' }[M.job] || 'answers ', el('b', null, a)); facts.append(li); }
  if (!ranks()) facts.append(el('li', null, { span: 'or at nothing', several: 'every one that fits, or none' }[M.job] || 'or none: don’t know'));
  if (M.head.line) facts.append(el('li', null, 'or unsure, with its nearest guess'));
  card.append(facts);
  if (M.measured) {
    const f = el('p', 'figs');
    f.append('On keys it was not trained on it agreed ', el('b', null, pct(M.measured.trained)), ' of the time; ' + (['one', 'gap'].includes(M.job) ? 'always giving the commonest key' : 'guessing without looking at the item') + ' agreed ', el('b', null, pct(M.measured.majority)), ', and the same model untrained ', el('b', null, pct(M.measured.untrained)), '. Trained on ' + M.measured.keys + ' keys.' + (M.measured.answered < 1 ? ' It says unsure on some: it answered ' + pct(M.measured.answered) + ' of those keys and agreed with ' + pct(M.measured.whenSure) + ' of them.' : '') + ' ' + noneNote(M.measured, M.job));
    card.append(f);
  }
  if (M.rounded) card.append(el('p', 'figs', 'This model came in a QR code. To fit one code, each number it learnt was rounded to one of ' + (2 ** M.rounded - 1) + ' steps. It was checked again as rounded, and the figures above are the rounded model’s own.'));
  $('runAll').textContent = ranks() ? 'Put in order' : 'Answer them all'; card.hidden = false; $('work').hidden = false; $('cleared').hidden = true;
  const snd = isSoundRead(M.reads), pic = M.reads === 'an image' || snd;   // sounds are chosen from files as images are
  $('pics').accept = snd ? 'audio/*' : 'image/*'; $('choose').textContent = snd ? 'Choose sounds' : 'Choose images';   // an image model: images are chosen from files, shrunk and answered here, one or many
  $('a').hidden = pic; $('answer').hidden = pic; $('choose').hidden = !pic; $('picOut').hidden = true; $('tabMany').hidden = pic; $('tabOne').hidden = ranks() && !pic; tab(pic || !ranks());
  $('b').hidden = !M.two;
  $('a').placeholder = M.two ? 'First sentence' : M.job === 'gap' ? 'A sentence with ' + GAP + ' where the word is missing' : askFor(M.reads) || 'Write or paste ' + (M.reads === 'a passage' ? 'a passage' : 'a sentence');
  $('a').setAttribute('aria-label', $('a').placeholder);
  $('lines').placeholder = M.two ? 'One pair a line: the first sentence, a tab, the second.\nTo check the answers, add a tab and the answer you expect.' : 'One item a line.\nTo check the answers, add a tab and the answer you expect, such as:\nThe review has moved to room 12.\tvenue change';
  const checks = ['one', 'gap'].includes(M.job);   // an expected answer can be written beside an item only where there is one answer
  if (!checks) $('lines').placeholder = 'One item a line.';
  if (M.job === 'gap') $('lines').placeholder = 'One sentence a line, each with ' + GAP + ' where the word is missing.';
  $('manyNote').textContent = ranks() ? 'They come back in order, ' + M.answers[0] + ' first.' : checks ? 'Expected answers are optional: ' + [...M.answers, 'none'].join(', ') + '.' : '';
  $('oneOut').textContent = ''; $('results').replaceChildren(); $('summary').textContent = ''; $('csv').hidden = true;
  card.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// Many at once: one item a line; a tab before a last field that names an answer marks the answer expected.
let rows = [];
function runAll() {
  const names = new Map(['one', 'gap'].includes(M.job) ? [...M.answers, 'none'].map((a) => [a.toLowerCase(), a]) : []);
  rows = $('lines').value.split('\n').map((l) => l.replace(/\r$/, '')).filter((l) => l.trim()).map((line) => {
    const parts = line.split('\t'), last = parts[parts.length - 1].trim().toLowerCase(), need = M.two ? 2 : 1;
    const hasWant = parts.length > need && names.has(last), want = hasWant ? names.get(last) : undefined;
    const items = hasWant ? parts.slice(0, -1) : parts;
    const first = items[0].trim(), second = M.two ? (items[1] || '').trim() : undefined;
    const a = read(first, second), short = a.unsure ? 'unsure' : M.job === 'span' ? (a.run ? 'pointed' : 'none') : M.job === 'several' ? '' : M.answers[a.place] ?? 'none';
    return { first, second, got: answer(first, second), short, number: a.number, want, hasWant };
  });
  if (ranks()) rows.sort((p, q) => q.number - p.number);
  const t = $('results'); t.replaceChildren();
  rows.forEach((r, i) => {
    const tr = el('tr', r.hasWant && r.short !== r.want ? 'off' : '');
    tr.append(el('td', null, String(i + 1)), el('td', null, M.two ? r.first + ' / ' + r.second : r.first), el('td', 'ans', r.got));
    if (r.hasWant) tr.append(el('td', 'want', r.short === r.want ? 'as expected' : 'expected ' + r.want));
    t.append(tr);
  });
  const tally = M.job === 'several' ? M.answers.map((a, i) => [a, rows.filter((r) => read(r.first).places.includes(i)).length]) : [...new Set(M.job === 'span' ? ['pointed', 'none'] : [...M.answers, 'none', ...(M.head.line ? ['unsure'] : [])])].map((a) => [a, rows.filter((r) => r.short === a).length]);
  const counts = ranks() ? 'in order, ' + M.answers[0] + ' first' : tally.map(([a, n]) => a + ' ' + n).join(' · ');
  const checked = rows.filter((r) => r.hasWant), agree = checked.filter((r) => r.short === r.want).length;
  $('summary').textContent = rows.length ? rows.length + (rows.length === 1 ? ' item' : ' items') + ': ' + counts + (checked.length ? '. ' + agree + ' of ' + checked.length + ' as expected.' : '.') : 'Write one item a line first.';
  $('csv').hidden = !rows.length;
}
function csv() {
  const q = (s) => '"' + String(s ?? '').replace(/"/g, '""') + '"';
  const head = M.two ? ['first', 'second', 'answer', 'expected'] : ['item', 'answer', 'expected'];
  const body = rows.map((r) => (M.two ? [r.first, r.second] : [r.first]).concat([r.got, r.hasWant ? r.want : '']).map(q).join(','));
  const a = el('a'); a.href = URL.createObjectURL(new Blob([[head.join(','), ...body].join('\n') + '\n'], { type: 'text/csv' }));
  a.download = (M.name || 'model').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '-answers.csv';
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// A share link: the model is in the address after #m= (share.js); it opens ready to run. After #q= it came by a QR code, its numbers rounded.
function fromLink() {
  const code = location.hash.startsWith('#q=');
  if (!code && !location.hash.startsWith('#m=')) return;
  $('err').hidden = true;
  (code ? unpackCode : unpack)(location.hash.slice(3)).then((m) => {
    const fits = m.head.weights.length === OUTPUTS[m.job]?.(m.answers.length);
    if (!fits) throw new Error();
    M = { ...m, name: m.name || 'Unnamed model', two: m.reads === 'two sentences' }; show();
    document.title = M.name + ' · Run a model · ek-ungli';
  }).catch(() => { $('err').textContent = (code ? 'This code' : 'This link') + ' holds no model ek-ungli can read: it may have been cut short. Ask for the Model file instead.'; $('err').hidden = false; });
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
$('answer').onclick = () => { if (!$('a').value.trim()) { $('oneOut').textContent = 'Write or paste something first.'; return; } $('oneOut').textContent = M.job === 'gap' && !$('a').value.includes(GAP) ? 'Put ' + GAP + ' where the word is missing.' : answer($('a').value, $('b').value); };
$('runAll').onclick = runAll;
$('csv').onclick = csv;
$('choose').onclick = () => $('pics').click();
$('pics').onchange = async () => {
  const out = $('picOut'); out.replaceChildren(); out.hidden = false; $('oneOut').textContent = '';
  const open = M.starts === 'a frozen image encoder' ? (await import('/encoder/encoder.js')).encodedPicture : isSoundRead(M.reads) ? soundOf : pictureOf;   // an encoder model reads through the encoder
  const got = [];
  for (const f of $('pics').files) { const li = el('li'); let n = -Infinity; try { const t = await open(f); n = read(t).number ?? 0; li.append(el('span', null, f.name), ' ', el('b', null, answer(t))); } catch (e) { li.append(f.name + ': could not be read'); } got.push([n, li]); }
  if (ranks()) got.sort((p, q) => q[0] - p[0]);
  out.append(...got.map(([, li]) => li));
  $('pics').value = '';
};
const tab = (one) => { $('tabOne').setAttribute('aria-selected', String(one)); $('tabMany').setAttribute('aria-selected', String(!one)); $('one').hidden = !one; $('many').hidden = one; };
$('tabOne').onclick = () => tab(true);
$('tabMany').onclick = () => tab(false);
