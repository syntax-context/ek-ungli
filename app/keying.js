// Keying, as in taali: a person keys items from their own texts on a blind sheet, a small head is trained on those keys
// alone, and the model can be exported only when keys held out of training show a difference a person can see.
// No DOM here, so Node tests run the same code. Features come in already made (model.js, or the encoder's worker).

// The gate, with taali's numbers (AgentJS/taali/app/keying.js, 30 November 2026), which are a proposal for Prayas to set.
// Change them here and nowhere else.
import { place } from './model.js';

export const GATE = {
  minKeys: 30,          // keys in all
  minPerKind: 5,        // keys for each kind in the list
  overMajority: 0.2,    // held-out agreement must beat always answering the most common key by this much (20 points)
  overUntrained: 0.2,   // and beat an untrained head by this much
  // On the keys that are not none, it must also beat the commonest of them by overMajority (decide(), from 0.4.6).
};
export const FOLDS = 5;                         // agreement is measured on keys held out of training, 5-fold
const EPOCHS = 300, RATE = 0.05, L2 = 1e-3;     // fixed, so the same keys give the same weights and the same scores
const FOLD_SEED = 11, UNTRAINED_SEED = 1;

// ---- keys: {id, key, text}; key 1 to n is a kind's place counted from 1, 0 is none ----
// The latest key for an item wins. Anything outside the list is left out, never guessed.
export function latestKeys(list = [], kinds) {
  const latest = new Map();
  for (const k of list) if (k && typeof k.id === 'string' && typeof k.text === 'string' && Number.isInteger(k.key) && k.key >= 0 && k.key <= kinds) { latest.delete(k.id); latest.set(k.id, k); }
  return [...latest.values()];
}
export function keyCounts(keys, kinds) {
  const perKind = Array(kinds).fill(0);
  let none = 0;
  for (const k of keys) if (k.key === 0) none++; else perKind[k.key - 1]++;
  return { total: keys.length, perKind, none };
}

// ---- the gate's arithmetic: counts and scores in, what is still needed out ----
export function decide(counts, scores) {
  const moreKeys = Math.max(0, GATE.minKeys - counts.total);
  const needPerKind = counts.perKind.map((n) => Math.max(0, GATE.minPerKind - n));
  const enoughKeys = moreKeys === 0, enoughPerKind = needPerKind.every((n) => n === 0);
  const beats = (baseline, margin) => Boolean(scores) && scores.trained - baseline >= margin - 1e-9;   // the epsilon lets exactly 20 points pass
  const overMajority = beats(scores?.majority, GATE.overMajority), overUntrained = beats(scores?.untrained, GATE.overUntrained);
  // A model can get every easy none right and guess among the answers, and its total hides that. scores.named is missing on models
  // measured before 0.4.6, and null where there is one answer or no none, since then there is nothing more to ask.
  const named = scores?.named, overNamed = !named || named.trained - named.majority >= GATE.overMajority - 1e-9;
  return { passed: enoughKeys && enoughPerKind && overMajority && overUntrained && overNamed, enoughKeys, enoughPerKind, moreKeys, needPerKind, overMajority, overUntrained, overNamed };
}

// ---- the head: one weight for each place of the list and each answer, trained by softmax regression ----
const seeded = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const placeOf = (k, kinds) => (k.key === 0 ? kinds : k.key - 1);   // the answer a key teaches; the last place is none
export function untrainedHead(dims, kinds) {
  const next = seeded(UNTRAINED_SEED);
  return { weights: Array.from({ length: kinds + 1 }, () => Array.from({ length: dims }, () => (next() - 0.5) * 0.1)), bias: Array(kinds + 1).fill(0) };
}
// Full-batch Adam on the cross-entropy, from zero, with a little L2 so places no key uses stay at zero.
export function trainHead(rows, dims, kinds) {
  const C = kinds + 1, W = Array.from({ length: C }, () => new Float64Array(dims)), b = new Float64Array(C);
  const mW = W.map(() => new Float64Array(dims)), vW = W.map(() => new Float64Array(dims)), mb = new Float64Array(C), vb = new Float64Array(C);
  const used = [...new Set(rows.flatMap((r) => r.x.idx))];
  for (let t = 1; t <= EPOCHS; t++) {
    const gW = W.map(() => new Map()), gb = new Float64Array(C);
    for (const { x, y } of rows) {
      const s = W.map((row, c) => x.idx.reduce((a, i, k) => a + row[i] * x.val[k], b[c]));
      const top = Math.max(...s), e = s.map((v) => Math.exp(v - top)), sum = e.reduce((a, v) => a + v, 0);
      for (let c = 0; c < C; c++) {
        const d = (e[c] / sum - (c === y ? 1 : 0)) / rows.length;
        gb[c] += d;
        x.idx.forEach((i, k) => gW[c].set(i, (gW[c].get(i) || 0) + d * x.val[k]));
      }
    }
    const step = (p, g, m, v, i) => { m[i] = 0.9 * m[i] + 0.1 * g; v[i] = 0.999 * v[i] + 0.001 * g * g; p[i] -= RATE * (m[i] / (1 - 0.9 ** t)) / (Math.sqrt(v[i] / (1 - 0.999 ** t)) + 1e-8); };
    for (let c = 0; c < C; c++) {
      for (const i of used) step(W[c], (gW[c].get(i) || 0) + L2 * W[c][i], mW[c], vW[c], i);
      step(b, gb[c], mb, vb, c);
    }
  }
  return { weights: W.map((row) => Array.from(row, (v) => Math.round(v * 1e5) / 1e5)), bias: Array.from(b, (v) => Math.round(v * 1e5) / 1e5) };
}

// Trains on the keys alone and measures on keys held out: FOLDS-fold, each key held out once, never trained on when it is
// scored. `featuresOf(key)` gives each key's list of numbers. Returns the keys, their counts, the three agreements, the gate
// and the head trained on all of them. `pause` lets a page breathe between folds.
export async function trainAndCheck(list, kinds, dims, featuresOf, pause = async () => {}) {
  const keys = latestKeys(list, kinds), counts = keyCounts(keys, kinds);
  const early = decide(counts, null);
  if (!early.enoughKeys || !early.enoughPerKind) return { keys, counts, scores: null, gate: early, head: null };
  const rows = keys.map((k) => ({ x: featuresOf(k), y: placeOf(k, kinds) }));
  const next = seeded(FOLD_SEED), order = rows.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  let trained = 0, majority = 0, namedRight = 0;
  for (let f = 0; f < FOLDS; f++) {
    const held = order.filter((_, n) => n % FOLDS === f).map((i) => rows[i]), rest = order.filter((_, n) => n % FOLDS !== f).map((i) => rows[i]);
    const head = trainHead(rest, dims, kinds);
    const right = held.filter((r) => place(head, r.x) === r.y);
    trained += right.length;
    namedRight += right.filter((r) => r.y !== kinds).length;
    const tally = Array(kinds + 1).fill(0);
    for (const r of rest) tally[r.y]++;
    majority += held.filter((r) => r.y === tally.indexOf(Math.max(...tally))).length;
    await pause();
  }
  const blank = untrainedHead(dims, kinds);
  const untrained = rows.filter((r) => place(blank, r.x) === r.y).length;
  const head = trainHead(rows, dims, kinds);
  // The commonest key among those kept in is, when the answers are nearly even, the rarer one among those held out, so its score came
  // out far below its share and guessing beat it. It never counts for less than the commonest key's share of all the keys (0.4.6).
  const most = Math.max(...counts.perKind), nameds = rows.length - counts.none;
  const named = kinds > 1 && counts.none ? { trained: namedRight / nameds, majority: most / nameds, keys: nameds } : null;
  const scores = { trained: trained / rows.length, majority: Math.max(majority, most, counts.none) / rows.length, named, untrained: untrained / rows.length, folds: FOLDS, keys: rows.length };
  return { keys, counts, scores, gate: decide(counts, scores), head };
}

// The head belongs to the keys it was trained on: a hash of both is kept beside it, and export checks it.
export const hashOf = (keys, base, head) => {
  const text = JSON.stringify([keys.map((k) => [k.id, k.key]), base, head]);
  let h = 2166136261; for (const ch of text) h = Math.imul(h ^ ch.codePointAt(0), 16777619) >>> 0;
  return h.toString(36);
};
