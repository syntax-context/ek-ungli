// A model in a link (his words, 1 December 2026: "give share option in ek ungli which makes ready to run in ek ungli runner on
// click"). The trained model, never the keys or the texts, is packed into the part of the address after #, which a browser never
// sends to a server, so sharing stores nothing anywhere: the link is the model. Only the weights in use are kept (a count no item
// ever touched stays zero), as whole numbers of hundred-thousandths, the precision training rounds to, so the runner answers
// exactly as ek-ungli does. Packed as JSON, squeezed with the browser's own deflate, written in URL-safe base64.
import { DIMS } from './model.js';

const b64 = (bytes) => { let s = ''; for (const c of bytes) s += String.fromCharCode(c); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unb64 = (t) => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const squeeze = async (bytes, how) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new (how ? CompressionStream : DecompressionStream)('deflate-raw'))).arrayBuffer());

// m: { name, about, answers, reads, starts, job, measured, head }  ->  the text after "#m=" (starts only when it is not nothing, so older links read the same)
export async function pack(m) {
  const W = m.head.weights, used = [];
  for (let i = 0; i < DIMS; i++) if (W.some((r) => r[i] !== 0)) used.push(i);
  const int = (v) => Math.round(v * 1e5);
  const o = { v: 1, n: m.name, b: m.about || '', a: m.answers, r: m.reads, ...(m.starts && m.starts !== 'nothing' ? { s: m.starts } : {}), ...(m.job && m.job !== 'one' ? { j: m.job } : {}), m: m.measured,
    h: { ...(m.head.marks ? { k: m.head.marks === 'whole' ? 2 : 1 } : {}), ...(m.head.line ? { l: m.head.line } : {}), b: m.head.bias.map(int), i: used.map((v, k) => (k ? v - used[k - 1] : v)), w: W.map((r) => used.map((i) => int(r[i]))) } };
  return b64(await squeeze(new TextEncoder().encode(JSON.stringify(o)), true));
}

export async function unpack(text) {
  const o = JSON.parse(new TextDecoder().decode(await squeeze(unb64(text), false)));
  if (o.v !== 1) throw new Error('This link was made by a newer ek-ungli.');
  const idx = []; o.h.i.reduce((at, d, k) => { const v = k ? at + d : d; idx.push(v); return v; }, 0);
  const weights = o.h.w.map((row) => { const r = new Array(DIMS).fill(0); row.forEach((v, k) => { r[idx[k]] = v / 1e5; }); return r; });
  return { name: o.n, about: o.b, answers: o.a, reads: o.r, starts: o.s, job: o.j || 'one', measured: o.m, head: { weights, bias: o.h.b.map((v) => v / 1e5), ...(o.h.k ? { marks: o.h.k === 2 ? 'whole' : true } : {}), ...(o.h.l ? { line: o.h.l } : {}) } };
}

// ---- a model in one QR code (0.5.7; Prayas, 27 December 2026: "build") ----
// One code holds some 4,300 characters of this kind, and a link as above is usually longer. So each weight is rounded to the nearest of a few steps across
// the range the model uses: 6 bits give 63 steps, 3 bits give 7. A rounded model is another model: it is checked again as rounded
// (keying.js, trainAndCheck's round) and carries its own figures. Old links are read as before, by unpack().
const A43 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ$*+-./:';   // QR's own characters that are safe after # in an address: three of them hold two bytes
const to43 = (bytes) => { let s = ''; for (let i = 0; i < bytes.length; i += 2) { const one = i + 1 === bytes.length; let v = one ? bytes[i] : bytes[i] << 8 | bytes[i + 1]; for (let k = one ? 2 : 3; k > 0; k--) { s += A43[v % 43]; v = Math.floor(v / 43); } } return s; };
const from43 = (t) => { const out = []; for (let i = 0; i < t.length; i += 3) { const c = [...t.slice(i, i + 3)].map((x) => A43.indexOf(x)); if (c.includes(-1)) throw new Error('not a code'); if (c.length === 3) { const v = c[0] + c[1] * 43 + c[2] * 1849; out.push(v >> 8, v & 255); } else out.push(c[0] + c[1] * 43); } return Uint8Array.from(out); };
export const BITS = [6, 5, 4, 3];   // tried in this order: the finest that fits one code and passes is used
export const rounded = (bits) => (head) => {
  const max = head.weights.reduce((m, r) => r.reduce((a, v) => Math.max(a, Math.abs(v)), m), 0) || 1, step = max / (2 ** (bits - 1) - 1);
  return { ...head, weights: head.weights.map((r) => r.map((v) => Math.round(v / step) * step || 0)), step, bits };
};
// m as for pack(), its head from rounded()  ->  the text after "#q=". A short heading as JSON, then the gaps between the counts in use
// (one byte, or 255 and two more), then each weight as its number of steps, a byte each; deflate squeezes the few values that occur.
export async function packCode(m) {
  const W = m.head.weights, used = [], int = (v) => Math.round(v * 1e5), short = (k, v) => (typeof v === 'number' && !Number.isInteger(v) ? Math.round(v * 1e4) / 1e4 : v);
  for (let i = 0; i < W[0].length; i++) if (W.some((r) => r[i] !== 0)) used.push(i);
  const o = { v: 2, n: m.name, b: m.about || '', a: m.answers, r: m.reads, ...(m.job && m.job !== 'one' ? { j: m.job } : {}), m: JSON.parse(JSON.stringify(m.measured, short)),
    h: { ...(m.head.marks ? { k: m.head.marks === 'whole' ? 2 : 1 } : {}), ...(m.head.line ? { l: m.head.line } : {}), b: m.head.bias.map(int), t: m.head.step, q: m.head.bits, w: W.length, c: used.length } };
  const heading = new TextEncoder().encode(JSON.stringify(o)), gaps = [];
  used.forEach((v, k) => { const d = k ? v - used[k - 1] : v; if (d < 255) gaps.push(d); else gaps.push(255, d >> 8, d & 255); });
  return to43(await squeeze(Uint8Array.from([heading.length >> 8, heading.length & 255, ...heading, ...gaps, ...W.flatMap((r) => used.map((i) => Math.round(r[i] / m.head.step) + 128))]), true));
}
export async function unpackCode(text) {
  const bytes = await squeeze(from43(text), false), n = bytes[0] << 8 | bytes[1], o = JSON.parse(new TextDecoder().decode(bytes.slice(2, 2 + n)));
  if (o.v !== 2) throw new Error('This code was made by a newer ek-ungli.');
  let at = 2 + n, i = 0; const idx = [];
  for (let k = 0; k < o.h.c; k++) { let d = bytes[at++]; if (d === 255) { d = bytes[at] << 8 | bytes[at + 1]; at += 2; } i = k ? i + d : d; idx.push(i); }
  const weights = Array.from({ length: o.h.w }, () => { const r = new Array(DIMS).fill(0); for (const j of idx) r[j] = (bytes[at++] - 128) * o.h.t || 0; return r; });
  return { name: o.n, about: o.b, answers: o.a, reads: o.r, job: o.j || 'one', measured: o.m, rounded: o.h.q, head: { weights, bias: o.h.b.map((v) => v / 1e5), step: o.h.t, bits: o.h.q, ...(o.h.k ? { marks: o.h.k === 2 ? 'whole' : true } : {}), ...(o.h.l ? { line: o.h.l } : {}) } };
}

// What to say of a passed model whose saying none was never checked, because fewer than five of its keys were none; nothing otherwise.
// m.nones is missing on models measured before 0.5.1, and null where no key was none.
export function noneNote(m, job) {
  if (job === 'rank' || !m || m.nones === undefined || m.nones?.keys >= 5) return '';
  return 'It was not checked whether this model says “none” when no answer fits, because ' + (m.nones ? 'only ' + m.nones.keys : 'no') + (m.nones?.keys === 1 ? ' item was' : ' items were') + ' keyed as “none”. It may give such an item an answer.';
}
