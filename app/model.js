// One NSMnum as it answers. It starts from nothing: no trained model is under it, and every weight is learnt from the keys.
// What it reads becomes a list of counts, one weight for each count and each answer gives each answer a score, and the place
// of the highest is the answer; the last place is none, which code reads as don't know. Nothing fetched here, and no DOM except
// pictureOf(), which only a browser calls, so the page, the tests and every exported model run this same file (build.py puts its text
// into the page for the exports).

export const DIMS = 4096;   // the length of the list of counts

const fnv = (s) => { let h = 2166136261; for (const ch of s) h = Math.imul(h ^ ch.codePointAt(0), 16777619) >>> 0; return h; };
// Until 0.4.5 a word was letters and digits only, which cut every vowel sign, virama and nasal mark out of the Indian scripts (पानी was
// read as प and न). A head trained since then carries marks: true and reads whole words, joiners included; a head without it was
// trained on the cut words, so it goes on reading them and its answers never change. From 0.5.0 a head carries marks: 'whole': it also
// reads the whole text where the earlier ones read its first two lines, and the two invisible joiners no longer make two words of one.
const CUT = /[\p{L}\p{N}]+(?:['’]\p{L}+)?/gu;
const WHOLE = /[\p{L}\p{N}][\p{L}\p{N}\p{M}\u200c\u200d]*(?:['’]\p{L}[\p{L}\p{M}\u200c\u200d]*)?/gu;
export const words = (text, marks) => (marks === 'whole' ? text.replace(/[\u200c\u200d]/g, '') : text).toLowerCase().normalize('NFKC').match(marks ? WHOLE : CUT) || [];

// Starting from nothing: each word, each pair of neighbouring words and each three letters inside a word is counted into one
// of DIMS places, chosen by a hash, with a sign from the same hash. The second of two sentences is counted apart from the first.
// The list is scaled to length one. Returned sparse: the places used and their values.
export function hashed(text, marks, two) {
  const counts = new Map();
  const add = (f) => { const h = fnv(f), i = h % DIMS; counts.set(i, (counts.get(i) || 0) + (h >>> 31 ? -1 : 1)); };
  const cut = text.indexOf('\n'), parts = marks !== 'whole' ? text.split('\n').slice(0, 2) : two && cut >= 0 ? [text.slice(0, cut), text.slice(cut + 1)] : [text];
  parts.forEach((part, n) => {
    const w = words(part, marks), p = n ? '2' : '';
    w.forEach((x, i) => {
      add(p + 'w ' + x);
      if (i) add(p + 'b ' + w[i - 1] + ' ' + x);
      const padded = '<' + x + '>';
      for (let j = 0; j + 3 <= padded.length; j++) add(p + 'c ' + padded.slice(j, j + 3));
    });
  });
  const idx = [...counts.keys()].filter((i) => counts.get(i) !== 0), val = idx.map((i) => counts.get(i));
  const length = Math.hypot(...val) || 1;
  return { idx, val: val.map((v) => v / length) };
}

// Models that read no text (his words, 1 December 2026: "add examples of non-reader models too - routes and models"): numbers, a window
// of sensor readings, or codes become counts in the same DIMS places, so one head and one trainer serve them all; text goes on through
// hashed() unchanged. features(reads, input, starts, marks) is what every caller uses, with the model's own "reads" and its head's marks.
const NUMERIC = new Set(['numbers', 'a window of sensor readings']);
// what to put in an ask box for a model that reads no text (none for text)
const SOUND = new Set(['a second of sound', 'a spoken word', 'a short sound']);   // the three reads that hear
export const isSoundRead = (reads) => SOUND.has(reads);
export const askFor = (reads) => (SOUND.has(reads) ? 'Choose a sound' : { 'an image': 'Choose an image', 'numbers': 'Numbers in order, such as 210, 205, 230', 'a window of sensor readings': 'Readings in order, oldest first, such as 80, 72, 61, 50', 'codes': 'A code, such as 998313' }[reads]);
export const ENCODER = 'a frozen image encoder';   // the one start that is not nothing: an image model may start from it (encoder/encoder.js)
export function features(reads, input, starts, marks) {
  if (NUMERIC.has(reads)) return counted(numberFeatures(String(input)));
  if (reads === 'codes') return counted(codeFeatures(String(input)));
  if (reads === 'an image') return starts === ENCODER ? encoded(String(input)) : counted(imageFeatures(String(input)));
  if (SOUND.has(reads)) return counted(soundFeatures(String(input)));
  return hashed(String(input), marks, reads === 'two sentences');
}
function counted(feats) {   // as hashed() counts: a place by hash, a sign from the same hash, scaled to length one
  const counts = new Map();
  for (const f of feats) { const h = fnv(f), i = h % DIMS; counts.set(i, (counts.get(i) || 0) + (h >>> 31 ? -1 : 1)); }
  const idx = [...counts.keys()].filter((i) => counts.get(i) !== 0), val = idx.map((i) => counts.get(i));
  const length = Math.hypot(...val) || 1;
  return { idx, val: val.map((v) => v / length) };
}
// Numbers, in order (a row of readings, a month's units): how big each is (its power of ten and first one or two digits), where it
// stands, how each changes from the one before, and how the last compares with the rest and with the first. A ratio is put in one of
// seven bands; below zero only the direction of a change is counted.
const BANDS = [[0.5, 'far below'], [0.8, 'below'], [0.95, 'a little below'], [1.05, 'level'], [1.25, 'a little above'], [2, 'above'], [Infinity, 'far above']];
const band = (a, b) => (a > 0 && b > 0 ? BANDS.find(([t]) => a / b < t)[1] : a > b ? 'up' : a < b ? 'down' : 'level');
function size(v) {
  if (v === 0) return ['0', '0'];
  const e = Math.floor(Math.log10(Math.abs(v))), m = Math.abs(v) / 10 ** e, s = v < 0 ? '-' : '';
  return [`${s}e${e} ${Math.floor(m)}`, `${s}e${e} ${Math.floor(m * 10) / 10}`];
}
function numberFeatures(text) {
  const v = (text.match(/-?\d+(?:\.\d+)?/g) || []).map(Number).slice(0, 64), f = ['count ' + v.length];
  if (!v.length) return f;
  const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length, last = v[v.length - 1];
  v.forEach((x, i) => { const [c, d] = size(x); f.push(`p${i} ${c}`, `p${i} ${d}`, `v ${c}`); if (i) { const b = band(x, v[i - 1]); f.push('step ' + b, `step${i} ${b}`); } });
  f.push(...size(last).map((s) => 'last ' + s));
  if (v.length > 1) f.push('last to the rest ' + band(last, mean(v.slice(0, -1))), 'last to first ' + band(last, v[0]));
  return f;
}
// Codes (an HSN or SAC code, a PIN code, a diagnosis code): each code whole and each of its beginnings, since a code's first digits
// usually say its family (every SAC code for a service begins 99).
function codeFeatures(text) {
  const f = [];
  for (const c of (text.toUpperCase().match(/[A-Z0-9.]+/g) || []).slice(0, 32)) { f.push('code ' + c); for (let n = 1; n < Math.min(c.length, 7); n++) f.push(`code${n} ${c.slice(0, n)}`); }
  return f;
}

// Images (his words, 1 December 2026: "can ek-ungli have image and diagram as data too?"): a picture, a photograph or a diagram, is
// shrunk where it is opened to SIDE by SIDE colour pixels on white, and that copy, written as 'img:' and its bytes in base64, is the item;
// the model never sees more than that. Counted, in each of sixteen parts of the picture: how bright it is, its colour, and the direction of
// its edges; and over the whole, how much of it is white page and how much is edge, which is what sets a diagram or a chart apart from a
// photograph. As everywhere here, it starts from nothing: no image model is under it.
export const SIDE = 32;
export function imageText(rgba, w, h) {   // any RGBA pixels, w by h, to the item; each small pixel is the mean of the pixels it covers
  const out = new Uint8Array(SIDE * SIDE * 3);
  for (let y = 0; y < SIDE; y++) for (let x = 0; x < SIDE; x++) {
    const x0 = Math.floor(x * w / SIDE), x1 = Math.max(x0 + 1, Math.floor((x + 1) * w / SIDE)), y0 = Math.floor(y * h / SIDE), y1 = Math.max(y0 + 1, Math.floor((y + 1) * h / SIDE));
    const sum = [0, 0, 0]; let n = 0;
    for (let yy = y0; yy < y1; yy++) for (let xx = x0; xx < x1; xx++) { const i = (yy * w + xx) * 4, a = rgba[i + 3] / 255; for (let c = 0; c < 3; c++) sum[c] += rgba[i + c] * a + 255 * (1 - a); n++; }
    for (let c = 0; c < 3; c++) out[(y * SIDE + x) * 3 + c] = Math.round(sum[c] / n);
  }
  let bin = ''; for (const b of out) bin += String.fromCharCode(b);
  return 'img:' + btoa(bin);
}
export async function pictureOf(file) {   // in a browser: an image file, or anything createImageBitmap takes, to the item
  const bmp = await createImageBitmap(file), k = Math.min(1, 512 / Math.max(bmp.width, bmp.height)), w = Math.max(1, Math.round(bmp.width * k)), h = Math.max(1, Math.round(bmp.height * k));
  const c = new OffscreenCanvas(w, h), g = c.getContext('2d'); g.drawImage(bmp, 0, 0, w, h);
  return imageText(g.getImageData(0, 0, w, h).data, w, h);
}
// An image that starts from the encoder: the encoder's 384 numbers kept in the item after '|emb:', one signed byte each, scaled to length one.
// An item without them (an image added before the encoder was chosen) gives nothing.
function encoded(text) {
  const m = /\|emb:([A-Za-z0-9+/=]+)$/.exec(text); if (!m) return { idx: [], val: [] };
  const raw = atob(m[1]), v = Array.from(raw, (c) => (c.charCodeAt(0) << 24) >> 24), length = Math.hypot(...v) || 1;
  return { idx: v.map((_, i) => i), val: v.map((x) => x / length) };
}
function imageFeatures(text) {
  if (!text.startsWith('img:')) return [];
  const raw = atob(text.slice(4).split('|')[0]); if (raw.length !== SIDE * SIDE * 3) return [];
  const px = (x, y) => { const i = (y * SIDE + x) * 3; return [raw.charCodeAt(i), raw.charCodeAt(i + 1), raw.charCodeAt(i + 2)]; };
  const grey = (x, y) => { const [r, g, b] = px(x, y); return 0.299 * r + 0.587 * g + 0.114 * b; };
  const f = []; let white = 0, edges = 0;
  for (let y = 0; y < SIDE; y++) for (let x = 0; x < SIDE; x++) {
    const [r, g, b] = px(x, y), v = grey(x, y), hi = Math.max(r, g, b), lo = Math.min(r, g, b), part = 'p' + ((y >> 3) * 4 + (x >> 3));
    f.push(`${part} light ${v < 64 ? 0 : v < 128 ? 1 : v < 192 ? 2 : 3}`);
    let hue = 'grey';
    if (hi - lo >= 30) { const d = hi - lo, hh = hi === r ? ((g - b) / d + 6) % 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4; hue = 'hue ' + Math.floor(hh); }
    f.push(`${part} ${hue}`, 'all ' + hue);
    if (v > 230 && hi - lo < 20) white++;
    if (x > 0 && x < SIDE - 1 && y > 0 && y < SIDE - 1) {
      const gx = grey(x + 1, y) - grey(x - 1, y), gy = grey(x, y + 1) - grey(x, y - 1);
      if (Math.hypot(gx, gy) > 40) { const o = Math.floor((((Math.atan2(gy, gx) + Math.PI) % Math.PI) / Math.PI) * 4) % 4; f.push(`${part} edge ${o}`, 'all edge ' + o); edges++; }
    }
  }
  f.push('white ' + Math.round(white / (SIDE * SIDE) * 10), 'edges ' + Math.round(edges / (SIDE * SIDE) * 20));
  return f;
}

// Sound (his words, 3 December 2026: "add a soundmodel and sound samples to data to be keyed if trainable in browser - like hoja parakhi"):
// a recording or a sound file is cut where it is opened to its loudest second, in one channel at RATE samples a second and one byte a
// sample, and that second, written as 'snd:' and its bytes in base64, is the item: it is what the model reads and what a person hears
// when keying. Counted: how loud each of sixteen bands of pitch is in each eighth of the second and over the whole of it, which band is
// loudest as the second goes by and whether that rises or falls, how much of the second has sound in it, and in how many bursts.
// As everywhere here, it starts from nothing: no sound model is under it.
export const RATE = 8000;
const MU = 255, FRAME = 256, HOP = 128, BANDS_N = 16, PARTS_N = 8;
// A word or a short sound is one item, its loudest second. Running sound ("a second of sound") is cut into every second of it, one item
// each, up to EVERY_MAX, all scaled by the loudest moment of the whole recording, so a quiet second stays quiet.
const EVERY_MAX = 60;
export function soundText(samples, rate, every = false) {   // any mono samples between -1 and 1, at any rate, to the item (or, for every, the items)
  const n = Math.floor(samples.length * RATE / rate), at = new Float32Array(Math.max(n, RATE)), step = rate / RATE;
  for (let i = 0; i < n; i++) { const a = Math.floor(i * step), b = Math.max(a + 1, Math.floor((i + 1) * step)); let s = 0; for (let j = a; j < b && j < samples.length; j++) s += samples[j]; at[i] = s / (b - a); }
  const item = (cut, peak) => { let bin = ''; for (const v of cut) { const x = Math.max(-1, Math.min(1, v / peak)), m = Math.sign(x) * Math.log1p(MU * Math.abs(x)) / Math.log1p(MU); bin += String.fromCharCode(Math.round((m + 1) * 127.5)); } return 'snd:' + btoa(bin); };
  const peakOf = (cut) => cut.reduce((m, v) => Math.max(m, Math.abs(v)), 0) || 1;
  if (every) { const peak = peakOf(at); return Array.from({ length: Math.min(EVERY_MAX, Math.floor(at.length / RATE)) }, (_, k) => item(at.subarray(k * RATE, (k + 1) * RATE), peak)); }
  let best = 0, bestE = -1, e = 0;   // the loudest second
  for (let i = 0; i < at.length; i++) { e += at[i] * at[i]; if (i >= RATE) e -= at[i - RATE] * at[i - RATE]; if (i >= RATE - 1 && e > bestE) { bestE = e; best = i - RATE + 1; } }
  const cut = at.subarray(best, best + RATE);
  return item(cut, peakOf(cut));
}
export function soundSamples(text) {   // the item back to samples between -1 and 1, RATE a second (to play it, and to count it)
  if (!text.startsWith('snd:')) return new Float32Array(0);
  const raw = atob(text.slice(4)), out = new Float32Array(raw.length);
  for (let i = 0; i < raw.length; i++) { const m = raw.charCodeAt(i) / 127.5 - 1; out[i] = Math.sign(m) * (Math.pow(1 + MU, Math.abs(m)) - 1) / MU; }
  return out;
}
export async function soundOf(file, every = false) {   // in a browser: a sound file or a recording to the item, or to every second of it
  const ctx = new (globalThis.AudioContext || globalThis.webkitAudioContext)();
  try {
    const buf = await ctx.decodeAudioData(await file.arrayBuffer()), mono = new Float32Array(buf.length);
    for (let c = 0; c < buf.numberOfChannels; c++) { const d = buf.getChannelData(c); for (let i = 0; i < d.length; i++) mono[i] += d[i] / buf.numberOfChannels; }
    return soundText(mono, buf.sampleRate, every);
  } finally { ctx.close(); }
}
function spectrum(re) {   // the power at each pitch of FRAME samples (a plain radix-2 FFT)
  const n = re.length, im = new Float64Array(n);
  for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) [re[i], re[j]] = [re[j], re[i]]; }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = -2 * Math.PI / len;
    for (let i = 0; i < n; i += len) for (let k = 0; k < len / 2; k++) {
      const wr = Math.cos(ang * k), wi = Math.sin(ang * k), a = i + k, b = a + len / 2, xr = re[b] * wr - im[b] * wi, xi = re[b] * wi + im[b] * wr;
      re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
    }
  }
  return Array.from({ length: n / 2 }, (_, i) => re[i] * re[i] + im[i] * im[i]);
}
function soundFeatures(text) {
  const s = soundSamples(text); if (s.length < FRAME) return [];
  const edge = (b) => Math.round(3 * Math.pow(128 / 3, b / BANDS_N));   // sixteen bands from about 100 Hz to 4,000 Hz, each wider than the one below
  const frames = [];
  for (let at = 0; at + FRAME <= s.length; at += HOP) {
    const re = new Float64Array(FRAME); for (let i = 0; i < FRAME; i++) re[i] = s[at + i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / (FRAME - 1)));
    const p = spectrum(re); frames.push(Array.from({ length: BANDS_N }, (_, b) => { let e = 0; for (let i = edge(b); i < Math.max(edge(b) + 1, edge(b + 1)); i++) e += p[i]; return e; }));
  }
  const top = Math.max(...frames.flat()) || 1, level = (e) => { const db = 10 * Math.log10(e / top + 1e-12); return db > -10 ? 3 : db > -20 ? 2 : db > -35 ? 1 : 0; };
  const f = [], whole = new Array(BANDS_N).fill(0), peaks = [];
  for (let t = 0; t < PARTS_N; t++) {
    const mine = frames.slice(Math.floor(t * frames.length / PARTS_N), Math.floor((t + 1) * frames.length / PARTS_N)), band = whole.map((_, b) => mine.reduce((a, fr) => a + fr[b], 0) / mine.length);
    band.forEach((e, b) => { whole[b] += e / PARTS_N; if (level(e)) f.push(`t${t} b${b} l${level(e)}`); });
    const hi = Math.max(...band); if (level(hi) >= 2) peaks.push(band.indexOf(hi));
  }
  whole.forEach((e, b) => f.push(`b${b} l${level(e)}`));
  peaks.forEach((p, i) => { f.push('peak ' + p); if (i) { f.push(`peak ${peaks[i - 1]} ${p}`, 'move ' + (p > peaks[i - 1] ? 'up' : p < peaks[i - 1] ? 'down' : 'same')); } });
  const loud = frames.map((fr) => level(Math.max(...fr)) >= 2);
  f.push('sounding ' + Math.round(loud.filter(Boolean).length / loud.length * 6), 'bursts ' + Math.min(6, loud.filter((v, i) => v && !loud[i - 1]).length));
  const rms = Math.sqrt(s.reduce((a, v) => a + v * v, 0) / s.length), db = 20 * Math.log10(rms + 1e-9);   // how loud the second is against the loudest moment of its recording
  f.push('loud ' + (db > -12 ? 4 : db > -20 ? 3 : db > -30 ? 2 : db > -42 ? 1 : 0));
  return f;
}

export const scores = (head, x) => head.weights.map((row, c) => x.idx.reduce((s, i, k) => s + row[i] * x.val[k], head.bias[c]));

// The answer: the place of the highest score. Places 0 to kinds-1 are the kinds; the place after them is none.
export function place(head, x) {
  const s = scores(head, x);
  return s.indexOf(Math.max(...s));
}


// ---------- the five jobs ----------
// What a model does with its scores (his words, 26 December 2026: "sorting is not the only potential of nsmnum models - look at likhlike
// models", "ranking needs to be seen as nsmnum work"). Each is the same head on the same counts; what a row is, and what code does with
// the numbers, is what differs. The model never writes: it gives a number, and code turns numbers into one of these.
//   one      one answer from a list (sorts, matches, spots)
//   several  every answer that fits, or none: one row of weights an answer, kept when its number is above zero
//   span     which words of the text answer: a number a word, and the run of words with the highest total, or none
//   rank     a number for the whole item, learnt from which of two comes first; code sorts by it
//   gap      which word from a list goes in the gap, from the words on each side of it
export const jobOf = (slots) => (slots.does === 'ranks' ? 'rank' : slots.does === 'points' ? 'span' : slots.does === 'fills a gap' ? 'gap' : slots['answers with'] === 'several kinds' ? 'several' : 'one');
export const GAP = '____';
export const tokens = (text) => String(text).trim().split(/\s+/).filter(Boolean);

// The words on each side of the gap, each with how far it stands from it: likhlike reads a place for an article this way, by its
// neighbours, because there the words nearby decide and their order matters.
export function gapFeatures(text) {
  const [before, after = ''] = String(text).split(GAP), L = words(before, 'whole').reverse(), R = words(after, 'whole'), f = [];
  for (let i = 0; i < 4; i++) f.push(`l${i} ${L[i] ?? '^'}`, `r${i} ${R[i] ?? '$'}`);
  f.push(`l10 ${L[1] ?? '^'} ${L[0] ?? '^'}`, `r01 ${R[0] ?? '$'} ${R[1] ?? '$'}`, `lr ${L[0] ?? '^'} ${R[0] ?? '$'}`);
  if (R[0]) { f.push('rb ' + R[0].slice(0, 1), 'rb ' + R[0].slice(0, 2), 're ' + R[0].slice(-3), 're ' + R[0].slice(-2)); }
  if (L[0]) f.push('le ' + L[0].slice(-3));
  for (const w of [...L.slice(0, 12), ...R.slice(0, 12)]) f.push('near ' + w);
  return counted(f);
}
// One row for each word of a text: the word, its neighbours and the pieces inside it.
export function wordRows(text) {
  const ws = tokens(text).map((t) => words(t, 'whole').join(' ') || t);
  const at = (i) => ws[i] ?? (i < 0 ? '^' : '$');
  return ws.map((w, i) => {
    const f = ['w ' + w, 'w ' + w, 'a ' + at(i - 1), 'b ' + at(i - 2), 'c ' + at(i + 1), 'd ' + at(i + 2), `aw ${at(i - 1)} ${w}`, `wc ${w} ${at(i + 1)}`];
    if (/\p{N}/u.test(w)) f.push('number', 'number');
    if (/\p{N}/u.test(at(i - 1))) f.push('after a number');
    if (/\p{N}/u.test(at(i + 1))) f.push('before a number');
    if (i === 0) f.push('first');
    const p = '<' + w + '>'; for (let j = 0; j + 3 <= p.length; j++) f.push('t ' + p.slice(j, j + 3));
    return counted(f);
  });
}
// The run of words with the highest total of numbers; none where no total is above zero.
export function bestRun(v) {
  let best = 0, run = 0, from = 0, out = null;
  v.forEach((x, i) => { if (run <= 0) { run = 0; from = i; } run += x; if (run > best) { best = run; out = [from, i]; } });
  return out;
}
export const chances = (s) => { const top = Math.max(...s), e = s.map((v) => Math.exp(v - top)), sum = e.reduce((a, v) => a + v, 0); return e.map((v) => v / sum); };

// What a model answers, one shape for every job, and the only place an answer is made: the page, the runner and every download call it.
//   one, gap   { place, unsure }   place is an answer's place, or the number of answers for none; unsure when no answer stands clear of
//                                  the rest, by the line kept with the head. The place is then only its best guess.
//   several    { places }          the places that fit; empty is none
//   span       { run }             [first word, last word], or null for none
//   rank       { number }          higher comes first
export function answerOf(job, head, reads, input, starts) {
  if (job === 'span') return { run: bestRun(wordRows(input).map((x) => scores(head, x)[0])) };
  const x = job === 'gap' ? gapFeatures(input) : features(reads, input, starts, head.marks), s = scores(head, x);
  if (job === 'rank') return { number: s[0] };
  if (job === 'several') return { places: s.flatMap((v, i) => (v > 0 ? [i] : [])) };
  const at = s.indexOf(Math.max(...s));
  return { place: at, unsure: head.line > 0 && chances(s)[at] < head.line };
}
// The answer in words, the same on the page, in the runner and in what is downloaded. For a span, the words of the text itself.
export function inWords(job, answers, input, a) {
  if (job === 'rank') return a.number.toFixed(2);
  if (job === 'span') return a.run ? tokens(input).slice(a.run[0], a.run[1] + 1).join(' ') : 'none: not in this text';
  if (job === 'several') return a.places.length ? a.places.map((p) => answers[p]).join(' + ') : 'none of them';
  const name = answers[a.place] ?? 'none';
  return a.unsure ? 'unsure (nearest: ' + name + ')' : a.place < answers.length ? name : 'none: don’t know';
}
