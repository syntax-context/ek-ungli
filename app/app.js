// ek-ungli: one NSMnum laid out from blocks, keyed by the person on a blind sheet from their own texts, trained in this page
// from nothing, and downloadable only once keys held out of training show a difference (the gate in keying.js, as in taali:
// Prayas, 30 November 2026, "dysfunctional nsmnum projects should not be exportable"). Nothing is sent anywhere.
import { features, DIMS, place, pictureOf, SIDE, ENCODER, soundOf, soundSamples, RATE, isSoundRead } from './model.js';
import { GATE, FOLDS, latestKeys, keyCounts, decide, trainAndCheck, untrainedHead, hashOf } from './keying.js';
import { pack } from './share.js';

const $ = (id) => document.getElementById(id);
const json = (id) => JSON.parse($(id).textContent);
const PARTS = json('parts-data'), MODELS = json('models-data'), LESSONS = json('lessons-data'), DEMOS = json('demos-data'), MODELJS = json('modeljs-data');
const VERSION = document.body.dataset.version;
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
const button = (text, cls, fn, title) => { const b = el('button', cls, text); b.type = 'button'; b.onclick = fn; if (title) b.title = title; return b; };
const fnv = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.codePointAt(0), 16777619) >>> 0; return h.toString(36); };
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const block = (part, name) => PARTS.find((t) => t.name === part)?.elements.find((x) => x.name === name) || {};
const has = (part, name) => Boolean(block(part, name).name);
const ESSENTIAL = PARTS.filter((t) => t.need === 'essential').map((t) => t.name);
const WEIGHT = { does: 3, 'answers with': 2, reads: 2, 'starts from': 2, 'learns from': 1, 'runs on': 1 };
const MAX = { 'a kind': 6, 'an item': 8 };
let toastTimer;
function toast(t) { const n = $('toast'); n.textContent = t; n.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { n.hidden = true; }, 3600); }

// ---------- the model, kept in this browser ----------
const KEY = 'ek-ungli-models';
const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { return []; } };
const write = (all) => { try { localStorage.setItem(KEY, JSON.stringify(all)); } catch (e) { toast('This browser would not keep the model. Save it as a file to keep it.'); } };
const FIXED = Object.fromEntries(PARTS.filter((t) => t.fixed).map((t) => [t.name, t.fixed]));   // keying is compulsory, as in taali
const blank = () => ({ id: newId(), name: '', about: '', slots: { ...FIXED }, kinds: ['', ''], texts: [], keys: [], model: null, unplaced: [], at: new Date().toISOString() });
// A file or a kept model from an older version is filled in, never refused.
const upgrade = (d) => ({ ...blank(), ...d, slots: { ...(d.slots || {}), ...FIXED }, kinds: Array.isArray(d.kinds) ? d.kinds : ['', ''], texts: d.texts || [], keys: d.keys || [], unplaced: d.unplaced || [] });
let doc, keepTimer;
function keep() { clearTimeout(keepTimer); keepTimer = setTimeout(() => { doc.at = new Date().toISOString(); write([doc, ...read().filter((d) => d.id !== doc.id)]); }, 300); }

const kinds = () => (doc.slots['answers with'] === 'yes or no' ? ['yes', 'no'] : doc.kinds);
const K = () => kinds().length;
const named = () => kinds().every((k) => k.trim()) && new Set(kinds().map((k) => k.trim().toLowerCase())).size === K();
const complete = () => ESSENTIAL.every((p) => doc.slots[p]);
const UNITS = { 'two sentences': ['pair of sentences', 'pairs of sentences'], 'a passage': ['passage', 'passages'], 'numbers': ['row of numbers', 'rows of numbers'],
  'a window of sensor readings': ['window of readings', 'windows of readings'], 'codes': ['code', 'codes'], 'an image': ['image', 'images'], 'a second of sound': ['second of sound', 'seconds of sound'], 'a spoken word': ['word', 'words'], 'a short sound': ['sound', 'sounds'] };
const unit = () => (UNITS[doc.slots.reads] || ['sentence'])[0];
const units = (n) => n + ' ' + (UNITS[doc.slots.reads] || ['sentence', 'sentences'])[n === 1 ? 0 : 1];
const NOT_TEXT = ['numbers', 'a window of sensor readings', 'codes', 'an image', 'a second of sound', 'a spoken word', 'a short sound'];   // read one to a line, never cut at full stops
const isImage = () => doc.slots.reads === 'an image';
const isSound = () => isSoundRead(doc.slots.reads);
const running = () => doc.slots.reads === 'a second of sound';   // running sound: every second of a recording is an item, the quiet ones too
const isFile = (text) => /^(img|snd):/.test(text);   // an item that is not words: an image's small copy, or a second of sound
const fromEncoder = () => doc.slots['starts from'] === ENCODER;
const feat = (t, marks, starts = doc.slots['starts from']) => features(doc.slots.reads, t, starts, marks);   // what this model's blocks make of an item
const fits = () => !fromEncoder() || isImage();   // the encoder reads only images
// an item as a person sees it: the text, or for an image the small copy the model reads, shown large with its pixels square
let speaker;
function play(text) {   // a second of sound, heard as the model reads it
  speaker ||= new (window.AudioContext || window.webkitAudioContext)(); speaker.resume();
  const s = soundSamples(text), b = speaker.createBuffer(1, s.length, RATE), n = speaker.createBufferSource(); b.copyToChannel(s, 0); n.buffer = b; n.connect(speaker.destination); n.start();
}
function soundView(text, size) {   // a button that plays it, drawn with how loud it is as the second goes by
  const b = button('', 'btn sound', () => play(text)), c = el('canvas'), g = c.getContext('2d'), s = soundSamples(text), W = Math.round(size * 1.6), H = Math.max(24, Math.round(size / 3));
  c.width = W; c.height = H; g.fillStyle = '#e6cf4e';
  for (let x = 0; x < W; x++) { let m = 0; for (let i = Math.floor(x * s.length / W); i < Math.floor((x + 1) * s.length / W); i++) m = Math.max(m, Math.abs(s[i])); g.fillRect(x, (H - m * H) / 2, 1, Math.max(1, m * H)); }
  b.append(c, el('span', null, 'Play')); b.setAttribute('aria-label', 'Play this sound'); return b;
}
function itemView(text, size = 128) {
  if (text.startsWith('snd:')) return soundView(text, size);
  if (!text.startsWith('img:')) { const [a, b] = text.split('\n'), t = el('span'); t.append(a); if (b) t.append(el('span', 'second', b)); return t; }
  const c = el('canvas', 'pic'), g = c.getContext('2d'), d = g.createImageData(SIDE, SIDE), raw = atob(text.slice(4).split('|')[0]);   // the small copy; an encoder's numbers follow '|'
  c.width = c.height = SIDE; c.style.width = c.style.height = size + 'px'; c.setAttribute('role', 'img'); c.setAttribute('aria-label', 'an image');
  for (let i = 0; i < SIDE * SIDE; i++) d.data.set([raw.charCodeAt(i * 3), raw.charCodeAt(i * 3 + 1), raw.charCodeAt(i * 3 + 2), 255], i * 4);
  g.putImageData(d, 0, 0); return c;
}
async function picturesOf(files) {   // each file to an item: the small copy, and the encoder's numbers when the model starts from it
  let read = pictureOf;
  if (fromEncoder()) { toast('Loading the image encoder (about 40 MB, once) …'); read = (await import('/encoder/encoder.js')).encodedPicture; }
  const out = []; for (const f of files) { try { out.push(await read(f)); } catch (e) { toast(f.name + ' could not be read as an image.'); } } return out;
}
async function soundsOf(files, every = running()) { const out = []; for (const f of files) { try { out.push(...[await soundOf(f, every)].flat()); } catch (e) { toast((f.name || 'That') + ' could not be read as a sound.'); } } return out; }
const filesOf = (files) => (isSound() ? soundsOf(files, false) : picturesOf(files));   // to test: one item, the loudest second
// From the microphone: a second and a half, of which the loudest second is kept; or, for running sound, ten seconds, every second kept.
// Nothing is recorded until the button is pressed.
async function record(every = false) {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true }), rec = new MediaRecorder(stream), parts = [];
  rec.ondataavailable = (e) => parts.push(e.data);
  const done = new Promise((r) => { rec.onstop = r; }); rec.start(); await new Promise((r) => setTimeout(r, every ? 10300 : 1600)); rec.stop(); await done;
  stream.getTracks().forEach((t) => t.stop());
  return soundOf(new Blob(parts, { type: rec.mimeType }), every);
}
function recordButton(got, every = false) {
  const b = button(every ? 'Record ten seconds' : 'Record a second', 'btn go', async () => {
    b.disabled = true; b.textContent = 'Listening…';
    try { got(await record(every)); } catch (e) { toast('The microphone could not be used: ' + e.message); }
    b.disabled = false; b.textContent = 'Record another';
  });
  return b;
}
const base = () => ({ starts: doc.slots['starts from'] || 'nothing', reads: doc.slots.reads || '', kinds: K(), dims: DIMS });   // what the head's numbers depend on
const pct = (v) => Math.round(v * 100) + '%';
const keysNow = () => latestKeys(doc.keys, K());
const passes = () => Boolean(doc.model) && doc.model.trainedOn === hashOf(keysNow(), base(), doc.model.head);

// The texts, cut into what the model reads, by the "reads" block. Sentences end at . ! ? or the danda; a passage is a paragraph,
// its first 250 words.
const sentences = (t) => t.replace(/\s+/g, ' ').split(/(?<=[.!?।])\s+(?=\S)/).map((s) => s.trim()).filter((s) => s.length > 1);
function items() {
  const out = new Map();
  for (const t of doc.texts) {
    let cut;
    if (NOT_TEXT.includes(doc.slots.reads)) cut = t.split('\n').map((l) => l.trim()).filter(Boolean);
    else if (doc.slots.reads === 'a passage') cut = t.split(/\n\s*\n/).map((p) => p.replace(/\s+/g, ' ').trim().split(' ').slice(0, 250).join(' ')).filter((p) => p.length > 1);
    else if (doc.slots.reads === 'two sentences') { const s = sentences(t); cut = []; for (let i = 0; i + 1 < s.length; i += 2) cut.push(s[i] + '\n' + s[i + 1]); }
    else cut = sentences(t);
    for (const text of cut) out.set('i' + fnv(text), { id: 'i' + fnv(text), text });
  }
  return [...out.values()].slice(0, 3000);
}

// ---------- the blocks: placed only by dragging ----------
const family = () => block('reads', doc.slots.reads).family;
const fitsRead = (x) => !x.fits || !family() || x.fits.includes(family());
function blocks() {
  const box = $('parts'); box.replaceChildren();
  for (const t of PARTS.filter((x) => !x.fixed)) {
    const g = el('div', 'group'), h = el('h3', null, t.name);
    if (t.need === 'optional') h.append(el('small', null, 'optional'));
    g.append(h);
    for (const x of t.elements) {
      if (!fitsRead(x)) continue;   // the palette follows “reads”: a block that does not go with what the model reads is not shown
      const c = el('span', 'chip', x.name); c.title = x.description; c.draggable = true; c.tabIndex = 0; c.append(info(t, x));
      c.ondragstart = (e) => { e.dataTransfer.setData('text/plain', JSON.stringify([t.name, x.name])); e.dataTransfer.effectAllowed = 'copy'; };
      touchDrag(c, t.name, x.name);
      g.append(c);
    }
    box.append(g);
  }
}
// The ? on a block opens what the element means: the syntax's own words and a drawing (boardgameBuilder's ? on every block).
// It never starts a drag and never places the block.
function info(t, x) {
  const q = button('?', 'info', (e) => { e.stopPropagation(); explain(t, x); }, 'What does “' + x.name + '” mean?');
  q.draggable = false; q.ondragstart = (e) => { e.preventDefault(); e.stopPropagation(); }; q.onmousedown = (e) => e.stopPropagation();
  return q;
}
function explain(t, x) {
  dialog((box) => {
    const d = el('div', 'drawing'); d.innerHTML = x.svg;
    box.append(el('p', 'eyebrow', t.name), el('h2', null, x.name), d, el('p', 'meaning', x.description.charAt(0).toUpperCase() + x.description.slice(1) + '.'), ...(x.svg.includes('class="none"') ? [el('p', 'quiet', 'The dashed circle is none, which code reads as don’t know.')] : []), el('p', 'quiet', t.name.charAt(0).toUpperCase() + t.name.slice(1) + ': ' + t.description.charAt(0).toLowerCase() + t.description.slice(1)));
  });
}
// A finger or a pen drags a copy of the block, and the slot under it takes it on release (ungli's touch drag).
function touchDrag(c, part, name) {
  c.onpointerdown = (e) => {
    if (e.pointerType === 'mouse' || e.target.closest('.info')) return;
    e.preventDefault();
    const ghost = c.cloneNode(true); ghost.classList.add('ghost'); document.body.append(ghost);
    let over = null, y = e.clientY, rolling = true, lifted = false;
    // The page scrolls under the finger near the top of the screen, or near the tray's edge on a phone once the finger has been up in
    // the page (leaving the tray crosses that edge and must not scroll), so a slot off screen can be reached.
    const roll = () => {
      if (!rolling) return;
      const tray = $('parts').closest('.blocks'), floor = getComputedStyle(tray).position === 'fixed' ? tray.getBoundingClientRect().top : innerHeight;
      if (y < floor - 80) lifted = true;
      if (y < 70) scrollBy(0, -10); else if (lifted && y > floor - 40 && y < floor + 10) scrollBy(0, 10);
      requestAnimationFrame(roll);
    };
    requestAnimationFrame(roll);
    const move = (ev) => {
      y = ev.clientY;
      ghost.style.left = ev.clientX + 'px'; ghost.style.top = ev.clientY + 'px';
      ghost.hidden = true; const v = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('[data-slot]'); ghost.hidden = false;
      if (over !== v) { over?.classList.remove('over'); v?.classList.add('over'); over = v; }
    };
    const end = (ev) => {
      rolling = false; removeEventListener('pointermove', move); removeEventListener('pointerup', end); removeEventListener('pointercancel', end);
      ghost.remove(); over?.classList.remove('over');
      const under = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('[data-slot]');   // where the finger lifts, after any scrolling
      if (ev.type === 'pointerup' && under) dropOn(under, part, name);
    };
    move(e); addEventListener('pointermove', move); addEventListener('pointerup', end); addEventListener('pointercancel', end);
  };
}
function dropOn(v, part, name) {
  if (part !== v.dataset.slot) return toast('That block belongs in “' + part + '”.');
  const before = JSON.stringify(base());
  doc.slots[part] = name;
  doc.unplaced = doc.unplaced.filter((u) => u[0] !== part);
  if (part === 'answers with' && MAX[name] && doc.kinds.length > MAX[name]) doc.kinds = doc.kinds.slice(0, MAX[name]);
  keep(); draw();
  if (JSON.stringify(base()) !== before) resetKeying();
}
function unplace(part) {
  const before = JSON.stringify(base());
  delete doc.slots[part]; keep(); draw();
  if (JSON.stringify(base()) !== before) resetKeying();
}

// ---------- the slate: the slots ----------
function slots() {
  const box = $('slots'); box.replaceChildren();
  for (const t of PARTS) {
    const v = el('div', 'slot' + (t.need === 'optional' ? ' opt' : '') + (doc.slots[t.name] ? ' filled' : '')); v.dataset.slot = t.name;
    const h = el('div', 't', t.name); if (t.need === 'optional') h.append(el('small', null, 'optional')); v.append(h);
    const placed = t.elements.find((x) => x.name === (t.fixed || doc.slots[t.name]));
    const value = () => { const d = el('div', 'v', placed ? placed.name : t.fixed || doc.slots[t.name]); if (placed) d.append(info(t, placed)); return d; };
    if (t.fixed) v.append(value(), el('div', 'note', 'Compulsory: it learns only from your keys.'));
    else if (doc.slots[t.name]) { v.append(value(), button('×', 'x', () => unplace(t.name), 'Take this block off')); }
    else v.append(el('div', 'empty', 'Drag a block here'));
    const u = doc.unplaced.find((x) => x[0] === t.name);
    if (u) v.append(el('div', 'note', u[2] + '’s record has “' + u[1] + '”, which this page cannot train.'));
    v.ondragover = (e) => { e.preventDefault(); v.classList.add('over'); };
    v.ondragleave = () => v.classList.remove('over');
    v.ondrop = (e) => { e.preventDefault(); v.classList.remove('over'); try { const [p, n] = JSON.parse(e.dataTransfer.getData('text/plain')); dropOn(v, p, n); } catch (x) {} };
    box.append(v);
  }
}

// ---------- its answers ----------
function kindsSheet() {
  const box = $('kindsSheet'); box.replaceChildren(el('h2', null, 'Its answers'));
  const a = doc.slots['answers with'];
  box.append(el('p', null, !a ? 'Place an “answers with” block first; the list follows from it. Every answer can also be none, which code reads as don’t know.'
    : a === 'yes or no' ? 'Yes or no, set by the block. It can also answer none, which code reads as don’t know.'
      : a === 'an item' ? 'Write the list it matches against, two to eight items. It can also answer none, which code reads as don’t know.'
        : 'Name the kinds it sorts into, two to six. It can also answer none, which code reads as don’t know.'));
  const row = el('div', 'kinds');
  kinds().forEach((k, i) => {
    const c = el('div', 'kind' + (a === 'yes or no' ? ' fixed' : '')); c.append(el('b', null, String(i + 1)));
    if (a === 'yes or no') c.append(el('span', null, k));
    else {
      const input = el('input'); input.value = k; input.placeholder = a === 'an item' ? 'item ' + (i + 1) : 'kind ' + (i + 1); input.setAttribute('aria-label', 'answer ' + (i + 1));
      input.oninput = () => { doc.kinds[i] = input.value; keep(); keysSheet(); exportSheet(); };
      c.append(input);
      if (doc.kinds.length > 2) { let asked = false; const used = keysNow().filter((x) => x.key === i + 1).length;
        const x = button('×', 'btn q', () => { if (used && !asked) { asked = true; x.textContent = 'Remove it and its ' + used + ' keys?'; return; } removeKind(i); }, 'Remove'); c.append(x); }
    }
    row.append(c);
  });
  const none = el('div', 'kind fixed'); none.append(el('b', null, '0'), el('span', null, 'none: don’t know')); row.append(none);
  if (a !== 'yes or no' && doc.kinds.length < (MAX[a] || 6)) row.append(button('+ Add', 'btn', () => { doc.kinds.push(''); keep(); draw(); resetKeying(); }));
  box.append(row);
  if (!named() && kinds().some((k) => k.trim())) box.append(el('p', 'locked', 'Every answer needs a name of its own.'));
}
// Removing an answer removes its keys, and the keys after it move up one place.
function removeKind(i) {
  doc.keys = keysNow().filter((k) => k.key !== i + 1).map((k) => (k.key > i + 1 ? { ...k, key: k.key - 1 } : k));
  doc.kinds.splice(i, 1); keep(); draw(); resetKeying();
}

// ---------- the texts ----------
function textsSheet() {
  const box = $('textsSheet'); box.replaceChildren(el('h2', null, 'Your texts'));
  box.append(el('p', null, 'Bring the texts it will read: paste them, or open .txt files. They stay in this browser and in the files you save. ek-ungli cuts them by the “reads” block: into sentences, into pairs of sentences that follow each other, or into paragraphs.'));
  const n = items().length;
  box.append(el('p', 'count-paper', doc.texts.length ? doc.texts.length + (doc.texts.length === 1 ? ' text, cut into ' : ' texts, cut into ') + units(n) + '.' : 'No texts yet.'));
  const row = el('div', 'row'); row.append(button(isSound() ? 'Add sounds' : 'Add texts', 'btn go', showAddTexts));
  if (doc.texts.length) { let asked = false; const c = button('Clear texts', 'btn q', () => { if (!asked) { asked = true; c.textContent = 'Really clear? Your keys stay.'; return; } doc.texts = []; keep(); draw(); }); row.append(c); }
  box.append(row);
}
function showAddTexts() {
  if (isSound()) return dialog((box) => {
    box.append(el('h2', null, 'Add sounds'), el('p', null, (running() ? 'Record ten seconds of the place the model will listen in, or open sound files. The page keeps every second of each as its own item, the quiet seconds too, so you can key them none.' : 'Record a word or a sound, one at a time, or open sound files. The page keeps the loudest second of each.') + ' It is kept in this browser, in the form the model hears: one channel, ' + RATE.toLocaleString('en-GB') + ' samples a second. Nothing is uploaded. Record each word or sound many times, and in more than one voice if more than one person will use it.'));
    const file = el('input'), last = el('div', 'item'); file.type = 'file'; file.accept = 'audio/*'; file.multiple = true; file.hidden = true;
    file.onchange = async () => { addTexts(await soundsOf(file.files)); close(); };
    const row = el('div', 'row'); row.append(recordButton((t) => { const got = [t].flat(); addTexts(got); last.replaceChildren(...got.slice(0, 10).map((x) => itemView(x, 90))); }, running()), button('Open sound files', 'btn', () => file.click()), file); box.append(row, last);
  });
  if (isImage()) return dialog((box) => {
    box.append(el('h2', null, 'Add images'), el('p', null, 'Open one or more images: photographs, drawings or diagrams. Each is shrunk to ' + SIDE + ' by ' + SIDE + ' pixels here, in this browser, and only that small copy is read and kept. The original image is not uploaded or saved.'));
    const file = el('input'); file.type = 'file'; file.accept = 'image/*'; file.multiple = true; file.hidden = true;
    file.onchange = async () => { addTexts(await picturesOf(file.files)); close(); };
    const row = el('div', 'row'); row.append(button('Open images', 'btn go', () => file.click()), file); box.append(row);
  });
  dialog((box) => {
    box.append(el('h2', null, 'Add texts'), el('p', null, 'Paste a text, or open one or more .txt files. Each is added as it is; ek-ungli cuts it into what the model reads.'));
    const area = el('textarea'); area.setAttribute('aria-label', 'A text to add');
    const file = el('input'); file.type = 'file'; file.accept = '.txt,text/plain'; file.multiple = true; file.hidden = true;
    file.onchange = async () => { const added = []; for (const f of file.files) added.push(await f.text()); addTexts(added); close(); };
    const row = el('div', 'row');
    row.append(button('Add this text', 'btn go', () => { if (!area.value.trim()) return toast('Paste a text first.'); addTexts([area.value]); close(); }), button('Open .txt files', 'btn', () => file.click()), file);
    box.append(area, row);
    area.focus();
  });
}
function addTexts(list) {
  const before = items().length;
  doc.texts.push(...list.map((t) => t.trim()).filter(Boolean)); keep(); draw();
  toast('Added: ' + units(items().length - before) + ' to key.');
}

// ---------- keys: a blind sheet, nothing typed, as in taali ----------
let check = null, checking = false, token = 0, trainedCount = 0, queue = [], skipped = new Set(), shown = 0;
const sig = () => JSON.stringify([keysNow().map((k) => [k.id, k.key]), base()]);
const fresh = () => check && check.sig === sig();
function resetKeying() {
  check = null; checking = false; ++token; trainedCount = 0; queue = []; skipped = new Set(); shown = 0;
  if (passes()) { const keys = keysNow(); check = { sig: sig(), scores: doc.model.measured, gate: decide(keyCounts(keys, K()), doc.model.measured) }; trainedCount = keys.length; }
  else if (keysNow().length >= GATE.minKeys && complete() && named()) retrain();
  keysSheet(); testerSheet(); exportSheet();
}
// Keys changed: train again after every five new keys, or at once when a key was changed or deleted.
function keysChanged(edited) { keep(); keysSheet(); exportSheet(); if (edited || keysNow().length - trainedCount >= 5) retrain(); }
async function retrain() {
  if (!complete() || !named() || !fits()) return;
  const mine = ++token, keys = keysNow(), s = sig(); trainedCount = keys.length; checking = true; keysSheet();
  await new Promise((r) => setTimeout(r, 30));
  try {
    const result = await trainAndCheck(keys, K(), DIMS, (k) => feat(k.text, true), () => new Promise((r) => setTimeout(r)));
    if (mine !== token) return;
    if (result.head) result.head.marks = true;   // how it reads words stays with the head, in every file, link and page made from it (model.js, words())
    const plain = fromEncoder() && mine === token ? await trainAndCheck(keys, K(), DIMS, (k) => feat(k.text, true, 'nothing'), () => new Promise((r) => setTimeout(r))) : null;   // the same keys, from nothing
    if (mine !== token) return;
    check = { ...result, sig: s, ...(plain ? { plain: plain.scores.trained } : {}) };
    doc.model = result.gate.passed ? { head: result.head, measured: result.scores, trainedOn: hashOf(result.keys, base(), result.head) } : null;
    keep();
  } catch (e) { if (mine === token) toast('Training stopped: ' + e.message); }
  if (mine === token) { checking = false; keysSheet(); testerSheet(); exportSheet(); reading(); }
}

// The tally: one stroke a key, in fives, with the strokes still needed for the gate drawn faint.
function tally(n) {
  const target = Math.max(GATE.minKeys, Math.ceil(n / 5) * 5), shownN = Math.min(target, 100), groups = shownN / 5, perRow = 10;
  const rows = Math.ceil(groups / perRow), W = Math.min(groups, perRow) * 58 + 8, H = rows * 64 + 6;
  const jitter = (i) => ((Math.sin(i * 12.9898) * 43758.5453) % 1) * 2.4;
  let s = '';
  for (let i = 0; i < shownN; i++) {
    const g = Math.floor(i / 5), k = i % 5, x = 10 + (g % perRow) * 58, y = 10 + Math.floor(g / perRow) * 64, on = i < n;
    const st = on ? 'stroke="#efeee6" stroke-width="3.4"' : 'stroke="#8e9a94" stroke-width="2" stroke-dasharray="3 4" opacity=".7"';
    s += k < 4 ? `<path d="M${x + k * 10 + jitter(i)} ${y + jitter(i + 7)} L${x + k * 10 - jitter(i + 3)} ${y + 46}" ${st} stroke-linecap="round"/>`
      : `<path d="M${x - 6} ${y + 38} L${x + 40} ${y + 6}" ${on ? 'stroke="#e6cf4e" stroke-width="3.4"' : st} stroke-linecap="round"/>`;
  }
  const svg = new DOMParser().parseFromString(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" class="tally" role="img" aria-label="${n} keys given; ${GATE.minKeys} needed">${s}</svg>`, 'image/svg+xml').documentElement;
  return document.importNode(svg, true);
}
function keysSheet() {
  const box = $('keys'); box.replaceChildren(el('h2', null, 'Keys'));
  const why = !complete() ? 'First fill every slot that is not dotted.' : !fits() ? 'A frozen image encoder reads only images: choose an image under reads, or nothing under starts from.' : !named() ? 'Name every answer first.' : !items().length && !keysNow().length ? 'Add texts first: the items you key are cut from them.' : null;
  box.append(el('p', 'sub', 'You key items cut from your own texts, each with the answer you think it should get. It cannot be downloaded until it passes.'));
  const keys = keysNow(), counts = keyCounts(keys, K()), now = fresh() ? check.scores : null, gate = decide(counts, now);
  if (fromEncoder()) { const bare = keys.filter((k) => !k.text.includes('|emb:')).length; if (bare) box.append(el('p', 'quiet', bare + (bare === 1 ? ' image was' : ' images were') + ' added before the encoder was chosen, so ' + (bare === 1 ? 'it has' : 'they have') + ' no encoder numbers yet. Open ' + (bare === 1 ? 'it' : 'them') + ' again.')); }
  box.append(tally(keys.length));
  box.append(el('p', 'count', keys.length + (keys.length === 1 ? ' key' : ' keys') + (gate.moreKeys ? ', ' + gate.moreKeys + ' more needed.' : '.')));
  box.append(el('p', 'quiet', 'At least ' + GATE.minKeys + ' keys, and at least ' + GATE.minPerKind + ' for each answer: ' + kinds().map((k, i) => (k.trim() || 'answer ' + (i + 1)) + ' ' + counts.perKind[i]).join(' · ') + ' · none ' + counts.none + '.'));
  if (now) {
    const bars = el('div', 'bars');
    for (const [label, v, mine] of [['Your model', now.trained, true], ...(fromEncoder() && check.plain != null ? [['From nothing, same keys', check.plain]] : []), ['Commonest key', now.majority], ['Untrained', now.untrained]]) {
      const b = el('div', 'bar' + (mine ? ' mine' : '')), track = el('div', 'track'), fill = el('div', 'fill'); fill.style.width = Math.round(v * 100) + '%'; track.append(fill);
      b.append(el('span', null, label), track, el('span', null, Math.round(v * 100) + '%')); bars.append(b);
    }
    box.append(bars, el('p', 'quiet', 'How often each agrees with keys it was not trained on (' + now.folds + ' rounds, each time keeping a fifth of your keys out). “Commonest key” always gives the key you gave most. Yours must be at least ' + Math.round(GATE.overMajority * 100) + ' points above both.'));
    if (now.named) box.append(el('p', 'quiet', 'On the ' + now.named.keys + ' keys that are not none: your model ' + pct(now.named.trained) + ', always giving the commonest of them ' + pct(now.named.majority) + '. It must be ' + Math.round(GATE.overMajority * 100) + ' points above there too, so that easy nones cannot hide guessing.'));
  }
  const verdict = el('p', 'verdict');
  if (why) verdict.textContent = why;
  else if (checking) verdict.textContent = 'Checking against keys held out of training…';
  else if (now && passes() && now.named === undefined) verdict.textContent = 'Passed an earlier check, which sometimes let a guessing model through. This model is kept as it was and can still be downloaded. Press Train to check it by the present one; that replaces it, so save the file first if you want to keep it.';
  else if (gate.passed && passes()) { verdict.classList.add('ok'); verdict.textContent = 'Passed. On keys it was not trained on, it is at least 20 points above both always giving your commonest key and the same model untrained, so it can be downloaded.'; }
  else if (!gate.enoughKeys || !gate.enoughPerKind) verdict.textContent = 'Not yet. Key ' + (gate.moreKeys ? gate.moreKeys + ' more items' : 'the answers that have too few keys') + ', and use every answer.';
  else if (now) verdict.textContent = 'Not yet. It does not beat ' + (gate.overMajority && gate.overUntrained ? 'the commonest of the keys that are not none' : 'the commonest key and the untrained model') + ' by enough. Key more items, and key alike items alike.';
  else verdict.textContent = 'Enough keys. Press Train, or key five more: it trains itself after every five.';
  box.append(verdict);
  const row = el('div', 'row');
  row.append(button('Key items', 'btn go', () => (why ? toast(why) : showKeying())), button('My keys (' + keys.length + ')', 'btn', showKeys));
  // Train is always there; until training can run it says why instead.
  const notYet = why || (!gate.enoughKeys || !gate.enoughPerKind ? 'Not enough keys yet: at least ' + GATE.minKeys + ', and ' + GATE.minPerKind + ' for each answer.' : null);
  const train = button(checking ? 'Training…' : 'Train', 'btn', () => (notYet ? toast(notYet) : retrain())); train.disabled = checking; row.append(train);
  box.append(row);
}
function addKey(item, key) { const edited = keysNow().some((k) => k.id === item.id); doc.keys = [...keysNow(), { id: item.id, key, text: item.text }]; keysChanged(edited); }
function changeKey(id, key) { doc.keys = [...keysNow(), { ...keysNow().find((k) => k.id === id), key }]; keysChanged(true); }
function deleteKey(id) { doc.keys = keysNow().filter((k) => k.id !== id); keysChanged(true); }
// A keyed text changed where it stands: the key stays, the text under it is the new one, and the same change is made in the texts it was
// cut from, so the old wording does not come back to be keyed (his words, 3 December 2026: "make keyed texts editable in place, add new ones").
function editKey(id, text) {
  const old = keysNow().find((k) => k.id === id); text = text.trim();
  if (!old || !text || text === old.text) return false;
  const nid = 'i' + fnv(text);
  doc.keys = keysNow().filter((k) => k.id !== nid || k.id === id).map((k) => (k.id === id ? { id: nid, key: old.key, text } : k));
  doc.texts = doc.texts.map((t) => t.replace(old.text, () => text));
  keysChanged(true); textsSheet(); return true;
}
// The sheet's order is shuffled by code, so items do not come in the order of the text and nothing steers the key.
function refill() {
  const keyed = new Set(keysNow().map((k) => k.id)), pool = items().filter((i) => !keyed.has(i.id) && !skipped.has(i.id));
  let seed = parseInt(fnv(doc.id + shown), 36);
  const next = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  queue = pool;
}
function showKeying() {
  dialog((box) => {
    box.classList.add('key');
    box.append(el('h2', null, 'Key items'), el('p', null, 'Press the answer this ' + unit() + ' should get: 1 to ' + K() + ' for the answers, 0 for none, S to skip.'));
    const why = el('details'); why.append(el('summary', null, 'What is this?'), el('p', null, 'Each item is cut from your own texts. The model learns from your keys and from nothing else, and no model’s answer is shown here. You write nothing; each answer is one press. A key you give again to the same item replaces the first.'));
    const sheet = el('div'); sheet.id = 'sheet';
    box.append(why, sheet);
    refill(); showItem();
  });
}
function showItem() {
  const sheet = $('sheet'); if (!sheet) return;
  if (!queue.length) refill();
  const item = queue.shift();
  if (!item) { sheet.replaceChildren(el('p', 'verdict', 'Every item in your texts is keyed or skipped. Add texts to key more.')); return; }
  shown++;
  const t = el('div', 'item'); t.append(itemView(item.text, 192));
  if (item.text.startsWith('snd:')) try { play(item.text); } catch (e) {}   // heard as it is shown; the button plays it again
  const presses = el('div', 'presses');
  const press = (label, key, hint) => { const p = button('', 'btn', () => { if (key === 's') skipped.add(item.id); else addKey(item, key); showItem(); }); p.dataset.press = hint.toLowerCase(); p.append(el('b', null, label), el('small', null, hint)); return p; };
  kinds().forEach((k, i) => presses.append(press(k, i + 1, String(i + 1))));
  presses.append(press('none', 0, '0'), press('skip', 's', 'S'));
  sheet.replaceChildren(el('h3', null, 'Item ' + shown + ' · ' + keysNow().length + ' of ' + GATE.minKeys + ' keys'), t, presses);
}
function showKeys() {
  dialog((box) => {
    box.append(el('h2', null, 'My keys'), el('p', null, 'Every key you have given, newest last. Change a key with its menu, or delete it.' + (isImage() || isSound() ? '' : ' To change a ' + unit() + ', edit it in the list. To add one, write it in the top row and give it a key.') + ' The model is trained again afterwards, and nothing can be downloaded until it passes again.'));
    const options = (s) => { kinds().forEach((name, j) => { const o = el('option', null, name || 'answer ' + (j + 1)); o.value = j + 1; s.append(o); }); const o = el('option', null, 'none'); o.value = 0; s.append(o); };
    const field = (value, label) => { const t = el('textarea', 'keytext'); t.value = value; t.rows = Math.min(6, Math.max(value.split('\n').length, Math.ceil(value.length / 70)) || 1); t.setAttribute('aria-label', label); return t; };
    const list = el('div');
    if (!isImage() && !isSound()) {   // a new one, written here and keyed here
      const r = el('div', 'keyrow new'), t = field('', 'A new ' + unit()), s = el('select'); s.setAttribute('aria-label', 'its key'); options(s);
      t.placeholder = 'A new ' + unit() + (doc.slots.reads === 'two sentences' ? ': the first sentence, a new line, the second' : '');
      r.append(t, s, button('Add', 'btn go', () => { const text = t.value.trim(); if (!text) return toast('Write the ' + unit() + ' first.'); if (keysNow().some((k) => k.text === text)) return toast('That one is keyed already.'); doc.keys = [...keysNow(), { id: 'i' + fnv(text), key: Number(s.value), text }]; keysChanged(true); t.value = ''; fill(); }));   // trained again at once, as after any change made here
      box.append(r);
    }
    const fill = () => {
      list.replaceChildren();
      if (!keysNow().length) list.append(el('p', null, 'No keys yet.'));
      keysNow().forEach((k, i) => {
        const r = el('div', 'keyrow'), s = el('select'); s.setAttribute('aria-label', 'key ' + (i + 1));
        options(s); s.value = k.key; s.onchange = () => { changeKey(k.id, Number(s.value)); fill(); };
        let asked = false; const del = button('Delete', 'btn q', () => { if (!asked) { asked = true; del.textContent = 'Really delete?'; return; } deleteKey(k.id); fill(); });
        let shown;
        if (isFile(k.text)) shown = itemView(k.text, 40);
        else { shown = field(k.text, unit() + ' ' + (i + 1)); shown.onchange = () => { if (editKey(k.id, shown.value)) fill(); else shown.value = k.text; }; }
        r.append(shown, s, del); list.append(r);
      });
    };
    fill(); box.append(list);
  });
}

// ---------- test it: any text, answered by the model as last trained and by the same model untrained ----------
// Shown from the first training, passed or not, so a person can see what the keys have taught so far.
function testerSheet() {
  const box = $('tester'); box.replaceChildren(el('h2', null, 'Test it'));
  const head = passes() ? doc.model.head : fresh() ? check.head : null;
  const bring = isSound() ? 'record or choose a sound' : isImage() ? 'choose an image' : 'write or paste a ' + unit();
  if (!head) { box.append(el('p', 'sub', 'Once the model has been trained on your keys, ' + bring + ' here to see what it answers.')); return; }
  box.append(el('p', 'sub', passes() ? bring[0].toUpperCase() + bring.slice(1) + ' it has not ' + (isSound() ? 'heard' : 'seen') + ', and see what it answers.' : 'Trained on your keys, but not passed yet: test it to see what the keys have taught so far. It cannot be downloaded until it passes.'));
  const two = doc.slots.reads === 'two sentences', a = el('textarea'), b = el('textarea');
  a.placeholder = two ? 'First sentence' : 'A ' + unit() + ' to test'; a.setAttribute('aria-label', a.placeholder);
  b.placeholder = 'Second sentence'; b.setAttribute('aria-label', 'Second sentence');
  const out = el('div', 'answers'); out.setAttribute('aria-live', 'polite');
  const names = [...kinds().map((k, i) => k.trim() || 'answer ' + (i + 1)), 'none: don’t know'];
  const run = () => {
    const text = two ? a.value.trim() + '\n' + b.value.trim() : a.value.trim();
    if (!text.trim()) return toast('Write or paste a ' + unit() + ' first.');
    const x = feat(text, head.marks), cell = (label, ans, cls) => { const d = el('div', cls); d.append(el('small', null, label), el('b', null, names[ans])); return d; };
    out.replaceChildren(cell('Your model', place(head, x), 'mine'), cell('Untrained', place(untrainedHead(DIMS, K()), x)));
  };
  if (isImage() || isSound()) {   // an image or a sound to test: chosen from a file or recorded, made small here, answered here
    const file = el('input'), shown = el('div', 'item'); file.type = 'file'; file.accept = isSound() ? 'audio/*' : 'image/*'; file.hidden = true;
    const ask = (t) => { if (!t) return; shown.replaceChildren(itemView(t, 128)); const x = feat(t), cell = (label, ans, cls) => { const d = el('div', cls); d.append(el('small', null, label), el('b', null, names[ans])); return d; };
      out.replaceChildren(cell('Your model', place(head, x), 'mine'), cell('Untrained', place(untrainedHead(DIMS, K()), x))); };
    file.onchange = async () => { ask((await filesOf([...file.files].slice(0, 1)))[0]); file.value = ''; };
    const row = el('div', 'row'); if (isSound()) row.append(recordButton(ask));
    row.append(button(isSound() ? 'Choose a sound file' : 'Choose an image', 'btn' + (isSound() ? '' : ' go'), () => file.click()), file); box.append(row, shown, out); return;
  }
  box.append(a); if (two) box.append(b);
  const row = el('div', 'row'); row.append(button('Answer', 'btn go', run)); box.append(row, out);
}

// ---------- download: only a model that passed ----------
const LOCKED = 'Not yet: the model has not passed. Key until the slate says Passed.';
function exportSheet() {
  const box = $('exportSheet'); box.replaceChildren(el('h2', null, 'Download'));
  const ok = passes(), m = doc.model;
  box.append(el('p', null, ok ? 'Trained on ' + m.measured.keys + ' keys. On keys it was not trained on it agreed ' + pct(m.measured.trained) + ' of the time; always giving your commonest key agreed ' + pct(m.measured.majority) + ', and the same model untrained ' + pct(m.measured.untrained) + '. The files hold what it learnt, never your keys or your texts.'
    : 'Three ways to take the model with you: the model file, a page that runs it in any browser with nothing to install, and code for a program. Each is made only once the model has passed.'));
  const row = el('div', 'row');
  for (const [label, fn] of [['Try it', showTry], ['Share', share], ['Model file', saveModel], ['Page', savePage], ['Code', saveCode]]) {
    const b = button(label, label === 'Try it' ? 'btn' : 'btn go', () => (passes() ? fn() : toast(LOCKED)));
    if (!ok) b.setAttribute('aria-disabled', 'true');
    row.append(b);
  }
  box.append(row);
  if (!ok) box.append(el('p', 'locked', LOCKED));
}
const slug = () => (doc.name || 'ek-ungli-model').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'ek-ungli-model';
const fileName = (ext, text) => slug() + '-' + fnv(text).padStart(6, '0').slice(-6) + ext;   // a name and a hash of the content, never a date
function save(text, name, type) { const a = el('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); }
function modelObject() {
  return {
    format: 'NSMnum model', made_with: 'ek-ungli ' + VERSION, name: doc.name || 'Unnamed model', about: doc.about, blocks: doc.slots,
    answers: kinds().map((k) => k.trim()), none: 'The place after the answers is none, which code reads as don’t know.',
    starts_from: fromEncoder() ? 'a frozen image encoder, DINOv2-small (Meta, Apache-2.0), unchanged; only the head was learnt from the keys' : 'nothing: every weight was learnt from the keys',
    reads: ['numbers', 'a window of sensor readings'].includes(doc.slots.reads) ? 'Each row of numbers becomes ' + DIMS + ' counts of how big each number is, how each changes from the one before, and how the last compares with the rest, placed by a hash and scaled to length one (features() in the code).'
      : isImage() && fromEncoder() ? 'Each image is placed whole on a white square of 224 by 224 pixels and read by a frozen image encoder, DINOv2-small (Meta, Apache-2.0), which gives 384 numbers; the head reads those, scaled to length one (encoder/encoder.js and features() in the code).'
      : isImage() ? 'Each image is shrunk to ' + SIDE + ' by ' + SIDE + ' colour pixels on white (imageText() in the code), and becomes ' + DIMS + ' counts of the brightness, colour and edge directions in each of sixteen parts, and of how much of it is white page and how much is edge, placed by a hash and scaled to length one (features() in the code).'
      : doc.slots.reads === 'codes' ? 'Each code becomes ' + DIMS + ' counts of the code and each of its beginnings, placed by a hash and scaled to length one (features() in the code).'
      : isSound() ? 'Each sound is cut to its loudest second, in one channel at ' + RATE + ' samples a second (soundText() in the code), and becomes ' + DIMS + ' counts of how loud each of sixteen bands of pitch is in each eighth of the second and over the whole of it, which band is loudest as the second goes by, and how much of the second has sound in it, placed by a hash and scaled to length one (features() in the code).'
      : 'Each text becomes ' + DIMS + ' counts of its words, its pairs of neighbouring words and the three-letter pieces inside its words, placed by a hash and scaled to length one (hashed() in the code). Two sentences are given as one text with a line break between them.',
    head: doc.model.head, measured: doc.model.measured, trained_on: doc.model.trainedOn,
    keys: 'The keys stay with the person who keyed them; this file holds only what was learnt from them.',
  };
}
// Share: a link that opens the model in the runner, ready to run (share.js packs it into the address after #, so nothing is stored
// anywhere). On a phone the system's share sheet sends it; elsewhere it is shown with Copy.
async function share() {
  const m = modelObject();
  let link;
  try { link = new URL('run.html', location.href).href + '#m=' + await pack({ name: m.name, about: m.about, answers: m.answers, reads: doc.slots.reads, starts: doc.slots['starts from'], measured: m.measured, head: m.head }); }
  catch (e) { return toast('This browser cannot make a share link; send the Model file instead.'); }
  const long = link.length > 60000;
  dialog((box) => {
    box.append(el('h2', null, 'Share'), el('p', null, 'A link that opens “' + m.name + '” in Run a model, ready to run. It carries what the model learnt and its figures, never your keys or your texts, and the model travels inside the link itself: nothing is stored anywhere.'));
    const field = el('textarea', 'sharelink'); field.readOnly = true; field.value = link; field.setAttribute('aria-label', 'The share link');
    box.append(field, el('p', 'quiet', link.length.toLocaleString('en-IN') + ' characters.' + (long ? ' That is long enough for some apps to cut it; if it does not open, send the Model file and let them open it in Run a model.' : '')));
    const row = el('div', 'row');
    if (navigator.share) row.append(button('Send…', 'btn go', () => navigator.share({ title: m.name, text: m.name + ', an NSMnum made in ek-ungli. Open it to run it:', url: link }).catch(() => {})));
    row.append(button('Copy the link', navigator.share ? 'btn' : 'btn go', async () => { try { await navigator.clipboard.writeText(link); toast('Copied.'); } catch (e) { field.select(); toast('Select the link and copy it.'); } }));
    const open = el('a', 'btn', 'Open it in the runner'); open.href = link; open.target = '_blank'; open.rel = 'noopener'; row.append(open);
    box.append(row);
  });
}
function saveModel() { const t = JSON.stringify(modelObject()); save(t, fileName('.nsmnum.json', t), 'application/json'); }
// The code: model.js as it runs here, the model, and one function. In a browser or in Node, nothing to install.
function moduleText() {
  const m = modelObject();
  return `// ${m.name}: an NSMnum made in ek-ungli ${VERSION} (https://ek-ungli.koher.app/).
// answer(text) gives one of MODEL.answers (${m.answers.join(', ')}), or null for none, which code reads as don't know.
// For two sentences, answer(first, second). Runs in a browser or in Node, with nothing to install.
${MODELJS}
export const MODEL = ${JSON.stringify(m)};
export function answer(text, second) {
  const p = place(MODEL.head, features(MODEL.blocks.reads, second == null ? String(text) : text + '\\n' + second, MODEL.blocks['starts from'], MODEL.head.marks));
  return p < MODEL.answers.length ? MODEL.answers[p] : null;
}
`;
}
function saveCode() { const t = moduleText(); save(t, fileName('.js', t), 'text/javascript'); }
function savePage() {
  const m = modelObject(), two = doc.slots.reads === 'two sentences', esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const t = `<!doctype html>
<html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(m.name)}</title>
<style>
body{margin:0;background:#f5f4ee;color:#1d2523;font:16px/1.5 "Hind","Noto Sans","Helvetica Neue",sans-serif}
main{max-width:720px;margin:0 auto;padding:28px 18px 40px}
h1{font:700 30px/1.15 "Kalam","Segoe Print",cursive;margin:0 0 6px}
.slate{background:#243230;color:#efeee6;border:8px solid #4a3b2c;border-radius:12px;padding:18px;margin:18px 0}
textarea{width:100%;box-sizing:border-box;min-height:90px;border:1px solid #8e9a94;border-radius:8px;padding:10px;font:inherit;background:#2e3d3a;color:#efeee6;margin-bottom:8px}
button{font:inherit;border:0;border-radius:999px;padding:7px 18px;background:#efeee6;color:#243230;cursor:pointer}
#out{font:400 26px/1.3 "Kalam","Segoe Print",cursive;margin:14px 0 0;color:#e6cf4e;min-height:1.3em}
p.small{color:#56605c;font-size:14px}
</style></head><body><main>
<h1>${esc(m.name)}</h1>
${m.about ? `<p>${esc(m.about)}</p>` : ''}
<p class="small">It answers with one of: ${m.answers.map(esc).join(', ')}; or none, which means don’t know. On keys it was not trained on it agreed ${pct(m.measured.trained)} of the time. It runs on this device; nothing is sent anywhere.</p>
<div class="slate">
${isSound() ? '<input id="a" type="file" accept="audio/*" capture aria-label="A sound: record one, or choose a file">' : isImage() ? '<input id="a" type="file" accept="image/*" aria-label="An image">' : `<textarea id="a" aria-label="${two ? 'First sentence' : 'Text'}" placeholder="${two ? 'First sentence' : 'Paste or write a ' + unit()}"></textarea>`}
${two ? '<textarea id="b" aria-label="Second sentence" placeholder="Second sentence"></textarea>' : ''}
<button id="go" type="button">Answer</button>
<p id="out" aria-live="polite"></p>
</div>
<p class="small">Made in ek-ungli ${VERSION}, https://ek-ungli.koher.app/</p>
</main>
<script type="module">
${moduleText().replace(/<\/script/gi, '<\\/script')}
const b = document.getElementById('b');
document.getElementById('go').onclick = async () => { const a = document.getElementById('a'), r = a.type === 'file' ? (a.files[0] ? answer(await (MODEL.blocks['starts from'] === 'a frozen image encoder' ? (await import('https://ek-ungli.koher.app/encoder/encoder.js')).encodedPicture : isSoundRead(MODEL.blocks.reads) ? soundOf : pictureOf)(a.files[0])) : undefined) : answer(a.value, b ? b.value : undefined); if (r !== undefined) document.getElementById('out').textContent = r === null ? 'none: don’t know' : r; };
</script>
</body></html>
`;
  save(t, fileName('.html', t), 'text/html');
}
// The difference a person can see: the same items answered by the model untrained and by the model trained on their keys.
function showTry() {
  dialog((box) => {
    const keyed = new Set(keysNow().map((k) => k.id)), fresh = items().filter((i) => !keyed.has(i.id)), list = fresh.length ? fresh : items();
    const blankHead = untrainedHead(DIMS, K()), names = [...kinds(), 'none'];
    const rows = list.map((i) => { const x = feat(i.text, doc.model.head.marks); return { text: i.text, before: place(blankHead, x), after: place(doc.model.head, x) }; });
    const differ = rows.filter((r) => r.before !== r.after).length;
    box.append(el('h2', null, 'Untrained and trained'), el('p', null, (fresh.length ? 'The ' + units(rows.length) + ' of your texts you have not keyed' : 'Every item of your texts is keyed, so these are the keyed ones') + ', answered by the same model twice: once untrained, once trained on your keys.'));
    box.append(el('p', 'count-paper', 'They give different answers for ' + differ + ' of ' + rows.length + '.'));
    const tally = (k) => names.map((_, c) => rows.filter((r) => r[k] === c).length);
    const tb = el('table', 'try'), head = el('tr'); ['', 'Untrained', 'Trained'].forEach((h) => head.append(el('th', null, h))); tb.append(head);
    names.forEach((n, c) => { const r = el('tr'); r.append(el('td', null, n), el('td', null, String(tally('before')[c])), el('td', null, String(tally('after')[c]))); tb.append(r); });
    box.append(tb);
    const t2 = el('table', 'try'), h2 = el('tr'); [unit()[0].toUpperCase() + unit().slice(1), 'Untrained', 'Trained'].forEach((h) => h2.append(el('th', null, h))); t2.append(h2);
    for (const r of rows.slice(0, 40)) { const tr = el('tr'), first = el('td'); first.append(isFile(r.text) ? itemView(r.text, 48) : r.text.replace('\n', ' / ')); tr.append(first, el('td', null, names[r.before]), el('td', r.before !== r.after ? 'diff' : null, names[r.after])); t2.append(tr); }
    box.append(t2);
    if (rows.length > 40) box.append(el('p', 'count-paper', 'The first 40 are shown.'));
  });
}

// ---------- the reading: what the choices rest on ----------
function nearest() {
  const picked = Object.keys(doc.slots).filter((k) => doc.slots[k]);
  if (!picked.length) return [];
  return MODELS.map((m) => {
    const same = picked.filter((k) => m.elements[k] === doc.slots[k]), differ = picked.filter((k) => m.elements[k] && m.elements[k] !== doc.slots[k]);
    return { m, same, differ, score: same.reduce((a, k) => a + (WEIGHT[k] || 1), 0) };
  }).filter((r) => r.score > 0).sort((a, b) => b.score - a.score || b.m.results.length - a.m.results.length).slice(0, 3);
}
function card({ m, same, differ }) {
  const c = el('article', 'model');
  c.append(el('h4', null, m.name), el('p', 'what', m.job + ' · ' + m.status));
  c.append(el('p', null, 'Shares ' + (same.join(', ') || 'nothing') + (differ.length ? '; differs in ' + differ.map((k) => k + ' (' + m.elements[k] + ')').join(', ') : '') + '.'));
  if (m.results.length) { const l = el('ul'); for (const x of m.results) { const i = el('li'); i.append(el('b', null, x.value), document.createTextNode(' ' + x.what + '. Tested on ' + x.test + (x.date ? ', ' + x.date : '') + '.')); l.append(i); } c.append(l); }
  else c.append(el('p', 'what', 'Not measured yet.'));
  return c;
}
const applies = (l) => Object.entries(l.when).every(([k, vs]) => vs.includes(doc.slots[k]));
function reading() {
  const r = $('reading'); r.replaceChildren(el('h2', null, 'Reading'));
  const missing = ESSENTIAL.filter((p) => !doc.slots[p]);
  r.append(el('p', 'sub', missing.length ? 'Still empty: ' + missing.join(', ') + '.' : 'Every slot is filled.'));
  const gives = ['reads', 'does', 'answers with'].filter((k) => doc.slots[k]).map((k) => block(k, doc.slots[k]).gives).filter(Boolean);
  if (gives.length) r.append(el('p', 'gives', gives.join(' ') + ' Code checks every answer and decides what follows; none counts as don’t know.'));
  const odd = (doc.slots.does === 'matches' && doc.slots['answers with'] && doc.slots['answers with'] !== 'an item') ? '“matches” answers with an item from a list written in advance; the slots say otherwise.'
    : (doc.slots.does === 'sorts' && doc.slots['answers with'] === 'an item') ? '“sorts” answers with a kind, or yes or no; “an item” goes with “matches”.'
    : (() => { const [k, v] = Object.entries(doc.slots).find(([k, v]) => k !== 'reads' && v && !fitsRead(block(k, v))) || []; return v ? '“' + v + '” does not go with “' + doc.slots.reads + '”. Drag another block onto “' + k + '”.' : null; })();
  if (odd) r.append(el('p', 'warn', odd));
  r.append(el('h3', null, 'What it starts from'), el('p', null, fromEncoder() ? 'A frozen image encoder, DINOv2-small (Meta, Apache-2.0), trained by Meta on images only. It turns each image into 384 numbers, and your model learns one weight for each number and each answer, from your keys. The encoder is not changed.' : 'Nothing: no trained model is under it. Each ' + unit() + ' becomes ' + DIMS.toLocaleString('en-GB') + ' counts of ' + (isSound() ? 'how loud each band of pitch is in each eighth of its loudest second, which band is loudest as the second goes by, and how much of it has sound' : isImage() ? 'the brightness, colour and edges in each part of a small copy of the image' : doc.slots.reads === 'codes' ? 'the code and each of its beginnings' : NOT_TEXT.includes(doc.slots.reads) ? 'how big each number is, how each changes from the one before, and how the last compares with the rest' : 'its words, its pairs of neighbouring words and the three-letter pieces inside its words') + ', and the model learns one weight for each count and each answer, from your keys alone. It writes nothing; it only gives an answer from the list.'));
  r.append(el('h3', null, 'How it is tested'), el('p', null, 'On your own keys, given blind: ' + FOLDS + ' rounds, each keeping a fifth of your keys out of training and asking the model about them. It is compared with always giving your commonest key, and with the same model untrained.'));
  if (doc.unplaced.length) { r.append(el('h3', null, 'Not on this page')); for (const [k, v, from] of doc.unplaced) r.append(el('p', 'sub', from + '’s record has “' + v + '” for ' + k + '. ek-ungli has no block for it; ungli lays it out.')); }
  const near = nearest();
  r.append(el('h3', null, 'Nearest NSMnum already built'));
  if (!near.length) r.append(el('p', 'sub', 'Fill a slot to see them.'));
  for (const n of near) r.append(card(n));
  const ws = LESSONS.filter((l) => Object.keys(l.when).length && applies(l));
  if (ws.length) { r.append(el('h3', null, 'What their records say to check')); for (const w of ws) { const d = el('div', 'warn'); d.append(el('div', null, w.text), el('div', 'from', 'From ' + (MODELS.find((m) => m.slug === w.from) || { name: w.from }).name)); r.append(d); } }
}

// ---------- the spec and the files ----------
function spec() {
  const keys = keysNow(), counts = keyCounts(keys, K()), L = ['# ' + (doc.name || 'Unnamed model'), ''];
  if (doc.about) L.push(doc.about, '');
  L.push('One NSMnum, laid out in ek-ungli ' + VERSION + ' on the NSMnum syntax (https://syntax.prayasabhinav.net/nsmnum/).', '', '## Blocks', '');
  for (const t of PARTS) L.push('- **' + t.name + '**: ' + (doc.slots[t.name] || '(empty)'));
  L.push('', '## Answers', '', ...kinds().map((k, i) => (i + 1) + '. ' + (k.trim() || '(unnamed)')), '0. none: don’t know', '');
  L.push('## Texts and keys', '', doc.texts.length + ' texts, cut into ' + units(items().length) + '. ' + keys.length + ' keys: ' + kinds().map((k, i) => (k.trim() || 'answer ' + (i + 1)) + ' ' + counts.perKind[i]).join(', ') + ', none ' + counts.none + '.', '');
  L.push('## Measured', '', passes() ? 'On keys held out of training (' + FOLDS + ' rounds): the model ' + pct(doc.model.measured.trained) + ', the commonest key ' + pct(doc.model.measured.majority) + ', untrained ' + pct(doc.model.measured.untrained) + '. Passed.' : 'Not passed yet.', '');
  return L.join('\n');
}

// ---------- dialogs ----------
function dialog(fill) { const box = $('box'); box.className = 'box'; box.replaceChildren(button('Close', 'btn q close', close)); fill(box); $('veil').hidden = false; }
function close() {
  const keyed = Boolean($('sheet')); $('veil').hidden = true; $('box').replaceChildren();
  if (keyed && keysNow().length !== trainedCount && keysNow().length >= GATE.minKeys) retrain();   // closing the sheet checks the keys not yet checked
}
function load(d) { doc = upgrade(d); $('name').value = doc.name; $('about').value = doc.about; draw(); resetKeying(); }
function draw() { blocks(); slots(); kindsSheet(); textsSheet(); keysSheet(); testerSheet(); exportSheet(); reading(); }

// The build keeps only the records of built and public NSMnum. One opens here only if this page can train it, which is when
// every element in its record is a block here (his words, 3 December 2026: "if exemplars cannot be trained in ek-ungli do not put open button").
const needs = (m) => Object.entries(m.elements).filter(([k, v]) => PARTS.some((t) => t.name === k) && FIXED[k] !== v && !(has(k, v) && !FIXED[k]));
function openRecord(m) {
  const d = blank(); d.name = 'Like ' + m.name; d.about = m.job;
  for (const [k, v] of Object.entries(m.elements)) if (has(k, v) && !FIXED[k]) d.slots[k] = v;
  if (d.slots['answers with'] === 'an item') d.kinds = ['', '', ''];
  load(d); keep(); history.replaceState(null, '', '#' + m.slug);
}
const entry = (name, d, open) => { const e = el('div', 'entry'), t = el('div'); t.append(el('b', null, name), el('div', 'd', d)); e.append(t, button('Open', 'btn', () => { close(); open(); })); return e; };
// A demo is only shown when opened; it goes into My models once the person changes it. Kept on opening, fifteen demos filled the browser's store.
async function openDemo(d) {
  try { const r = await fetch('demos/' + d.file); if (!r.ok) throw new Error(); load(await r.json()); history.replaceState(null, '', location.pathname); } catch (e) { toast('That demo model did not load.'); }
}
function showExemplars() {
  dialog((box) => {
    box.append(el('h2', null, 'Exemplars'), el('p', null, 'The NSMnum I have built and made public. A model opens here only if this page can train it; for the others, the list names what each needs that this page cannot train. Their keys and texts stay with them: you key your own.'));
    const list = el('div', 'list');
    for (const m of MODELS) {
      const n = needs(m), e = entry(m.name, m.job + ' · ' + m.status + (n.length ? ' · Not trained here. It needs blocks this page does not have: ' + n.map(([k, v]) => v + ' (in “' + k + '”)').join(', ') + '.' : ''), () => openRecord(m));
      if (n.length) e.lastChild.remove();
      list.append(e);
    }
    box.append(list);
  });
}
// Demo models have their own section, apart from Exemplars (his words, 3 December 2026: "do no put demo models in exemplars - make demo models section").
function showDemos() {
  dialog((box) => {
    box.append(el('h2', null, 'Demo models'), el('p', null, 'Models made to show the tool. Each opens whole, with its texts, pictures or sounds and its keys, so you can look at the keys, train it and test it. One, of real recordings, opens without keys for you to key. Their texts and keys were made for this, some written and some made by code: never train a real model on them.'));
    const list = el('div', 'list'); for (const d of DEMOS) list.append(entry(d.name, d.about, () => openDemo(d)));
    box.append(list);
  });
}
function showModels() {
  dialog((box) => {
    box.append(el('h2', null, 'My models'), el('p', null, 'The models kept in this browser. Save a file to keep one anywhere else.'));
    const list = el('div', 'list'), all = read();
    if (!all.length) list.append(el('p', null, 'None yet.'));
    for (const d of all) {
      const e = el('div', 'entry'), t = el('div'), n = (d.keys || []).length;
      t.append(el('b', null, d.name || 'Unnamed model'), el('div', 'd', Object.keys(d.slots || {}).length + ' slots filled · ' + n + (n === 1 ? ' key' : ' keys') + (d.model ? ' · passed' : '')));
      const acts = el('div', 'row'); let asked = false;
      const del = button('Delete', 'btn q', () => { if (!asked) { asked = true; del.textContent = 'Really delete?'; return; } write(read().filter((x) => x.id !== d.id)); close(); showModels(); });
      acts.append(button('Open', 'btn', () => { close(); load(d); }), del); e.append(t, acts); list.append(e);
    }
    box.append(list);
  });
}
const PLATE = (inner) => `<svg viewBox="0 0 150 90" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><rect width="150" height="90" rx="8" fill="#4a3b2c"/><rect x="5" y="5" width="140" height="80" rx="5" fill="#243230"/>${inner}</svg>`;
const HOW = [
  [PLATE('<rect x="18" y="22" width="44" height="16" rx="3" fill="#efeee6"/><rect x="84" y="40" width="50" height="30" rx="4" fill="none" stroke="#e6cf4e" stroke-width="2" stroke-dasharray="4 3"/><path d="M62 34 Q78 34 86 48" fill="none" stroke="#b8c0ba" stroke-width="1.6"/>'), 'Drag a block onto each slot of the slate. Blocks are placed only by dragging; a click places nothing.'],
  [PLATE('<text x="20" y="38" font-family="Kalam,cursive" font-size="16" fill="#efeee6">1 rain</text><text x="20" y="60" font-family="Kalam,cursive" font-size="16" fill="#efeee6">2 exam</text><text x="20" y="80" font-family="Kalam,cursive" font-size="12" fill="#8e9a94">0 none</text>'), 'Name its answers. Every answer can also be none, which code reads as don’t know.'],
  [PLATE('<path d="M24 24h100M24 38h86M24 52h96M24 66h60" stroke="#b8c0ba" stroke-width="3" stroke-linecap="round"/>'), 'Bring your own texts. They are cut into what the model reads, and they stay in this browser.'],
  [PLATE('<path d="M30 22v44M40 22v44M50 22v44M60 22v44" stroke="#efeee6" stroke-width="3" stroke-linecap="round"/><path d="M24 58L68 28" stroke="#e6cf4e" stroke-width="3" stroke-linecap="round"/><path d="M90 22v44M100 22v44" stroke="#8e9a94" stroke-width="2" stroke-dasharray="3 4"/>'), 'Key items one at a time on a blind sheet, by pressing an answer. The model is trained here on your keys alone, and checked on keys it was not trained on.'],
  [PLATE('<rect x="22" y="28" width="96" height="10" rx="5" fill="#3b4c48"/><rect x="22" y="28" width="80" height="10" rx="5" fill="#e6cf4e"/><rect x="22" y="48" width="96" height="10" rx="5" fill="#3b4c48"/><rect x="22" y="48" width="38" height="10" rx="5" fill="#b8c0ba"/>'), 'Once it is at least 20 points above always giving your commonest key, and above the same model untrained, on keys it was not trained on, download it: a model file, a page that runs it, or code.'],
];
// Help: the whole guide (help/help.md, made into HTML at build time), with its contents at the top; #help opens it (the class
// area links here). His words, 1 December 2026: "make detailed help menu and help content for taali and ek-ungli".
function showHelp() {
  dialog((box) => {
    box.classList.add('help');
    const body = el('div', 'help-body'); body.innerHTML = JSON.parse($('help-data').textContent);
    const toc = el('nav', 'help-toc'); toc.setAttribute('aria-label', 'Contents');
    for (const h of body.querySelectorAll('h2')) {
      const a = el('a', null, h.textContent); a.href = '#' + h.id;
      a.onclick = (e) => { e.preventDefault(); h.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
      toc.append(a);
    }
    box.append(el('p', 'eyebrow', 'Help'), body);
    body.querySelector('h1')?.after(toc);
  });
}
function showHow() {
  dialog((box) => {
    box.append(el('h2', null, 'How it works'), el('p', null, 'ek-ungli makes one NSMnum: a narrow small model that answers with one of a few kinds, or with none, and leaves the decision to code. It starts from nothing and learns only from your keys. Nothing you bring or key leaves this browser.'));
    const ol = el('ol', 'steps');
    for (const [svg, text] of HOW) { const li = el('li'); li.innerHTML = svg; li.append(el('p', null, text)); ol.append(li); }
    box.append(ol, el('p', null, 'The gate: at least ' + GATE.minKeys + ' keys, at least ' + GATE.minPerKind + ' for each answer, and agreement on held-out keys at least ' + Math.round(GATE.overMajority * 100) + ' points above always giving your commonest key and above the same model untrained.'));
  });
  try { localStorage.setItem('ek-ungli-seen', '1'); } catch (e) {}
}

// ---------- wiring ----------
$('name').oninput = () => { doc.name = $('name').value; keep(); };
$('about').oninput = () => { doc.about = $('about').value; keep(); };
$('howBtn').onclick = showHow;
$('behindBtn').onclick = () => { const open = $('behind').hidden; $('behind').hidden = !open; $('behindBtn').setAttribute('aria-expanded', String(open)); };   // Koher's architecture-visibility pattern, behind the page (8 December 2026)
$('exemplarsBtn').onclick = showExemplars;
$('demosBtn').onclick = showDemos;
$('modelsBtn').onclick = showModels;
// On a phone the blocks are a tray along the bottom of the screen, so a block and its slot are on screen together; it folds away.
$('helpBtn').onclick = showHelp;
$('trayBtn').onclick = () => { const closed = document.body.classList.toggle('tray-closed'); $('trayBtn').textContent = closed ? 'Show' : 'Hide'; $('trayBtn').setAttribute('aria-expanded', String(!closed)); };
$('newBtn').onclick = () => { load(blank()); history.replaceState(null, '', location.pathname); };
$('specBtn').onclick = () => { const t = spec(); save(t, fileName('.md', t), 'text/markdown'); };
$('saveBtn').onclick = () => { const t = JSON.stringify({ format: 'ek-ungli model', version: VERSION, ...doc }); save(t, fileName('.json', t), 'application/json'); };
$('openBtn').onclick = () => $('openFile').click();
$('openFile').onchange = async () => {
  const f = $('openFile').files[0]; if (!f) return;
  try { const d = JSON.parse(await f.text()); if (d.format !== 'ek-ungli model') throw new Error(); load(d); keep(); } catch (e) { toast('That file is not an ek-ungli model.'); }
  $('openFile').value = '';
};
$('veil').onclick = (e) => { if (e.target === $('veil')) close(); };
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') return close();
  if ($('veil').hidden || !$('sheet') || e.ctrlKey || e.metaKey || e.altKey) return;
  [...$('sheet').querySelectorAll('[data-press]')].find((b) => b.dataset.press === e.key.toLowerCase())?.click();
});

const start = MODELS.find((m) => !needs(m).length && '#' + m.slug === location.hash);
if (start) openRecord(start);
else load(read()[0] || blank());
let seen = false; try { seen = localStorage.getItem('ek-ungli-seen') === '1'; } catch (e) {}
if (location.hash === '#help') showHelp();
else if (!seen && !start) showHow();
