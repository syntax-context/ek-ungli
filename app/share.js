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

// What to say of a passed model whose saying none was never checked, because fewer than five of its keys were none; nothing otherwise.
// m.nones is missing on models measured before 0.5.1, and null where no key was none.
export function noneNote(m, job) {
  if (job === 'rank' || !m || m.nones === undefined || m.nones?.keys >= 5) return '';
  return 'It was not checked whether this model says “none” when no answer fits, because ' + (m.nones ? 'only ' + m.nones.keys : 'no') + (m.nones?.keys === 1 ? ' item was' : ' items were') + ' keyed as “none”. It may give such an item an answer.';
}
