// One NSMnum as it answers. It starts from nothing: no trained model is under it, and every weight is learnt from the keys.
// What it reads becomes a list of counts, one weight for each count and each answer gives each answer a score, and the place
// of the highest is the answer; the last place is none, which code reads as don't know. No DOM and nothing fetched here, so
// the page, the tests and every exported model run this same file (build.py puts its text into the page for the exports).

export const DIMS = 4096;   // the length of the list of counts

const fnv = (s) => { let h = 2166136261; for (const ch of s) h = Math.imul(h ^ ch.codePointAt(0), 16777619) >>> 0; return h; };
const words = (text) => text.toLowerCase().normalize('NFKC').match(/[\p{L}\p{N}]+(?:['’]\p{L}+)?/gu) || [];

// Starting from nothing: each word, each pair of neighbouring words and each three letters inside a word is counted into one
// of DIMS places, chosen by a hash, with a sign from the same hash. The second of two sentences is counted apart from the first.
// The list is scaled to length one. Returned sparse: the places used and their values.
export function hashed(text) {
  const counts = new Map();
  const add = (f) => { const h = fnv(f), i = h % DIMS; counts.set(i, (counts.get(i) || 0) + (h >>> 31 ? -1 : 1)); };
  text.split('\n').slice(0, 2).forEach((part, n) => {
    const w = words(part), p = n ? '2' : '';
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

export const scores = (head, x) => head.weights.map((row, c) => x.idx.reduce((s, i, k) => s + row[i] * x.val[k], head.bias[c]));

// The answer: the place of the highest score. Places 0 to kinds-1 are the kinds; the place after them is none.
export function place(head, x) {
  const s = scores(head, x);
  return s.indexOf(Math.max(...s));
}
