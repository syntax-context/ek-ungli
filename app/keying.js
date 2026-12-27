// Keying, as in taali: a person keys items from their own texts on a blind sheet, a small head is trained on those keys
// alone, and the model can be exported only when keys held out of training show a difference a person can see.
// No DOM here, so Node tests run the same code. Features come in already made (model.js, or the encoder's worker).

// The gate, with taali's numbers (AgentJS/taali/app/keying.js, 30 November 2026), which are a proposal for Prayas to set.
// Change them here and nowhere else.
import { place, scores as numbers, bestRun, chances } from './model.js';

export const GATE = {
  minKeys: 30,          // keys in all
  minPerKind: 5,        // keys for each kind in the list
  overMajority: 0.2,    // held-out agreement must beat always answering the most common key by this much (20 points)
  overUntrained: 0.2,   // and beat an untrained head by this much
  // On the keys that are not none, it must also beat the commonest of them by overMajority (decide(), from 0.4.6).
  eachRight: 0.5,       // of the keys of each answer (from 0.5.3), and of 5 or more keys of none (from 0.5.1), at least this many must come out right
  minSources: 5,        // with keys from this many texts or more, whole texts are kept out together (from 0.5.0)
  sure: 0.9,            // a model says unsure where that brings the answers it does give to 9 right in 10,
  answers: 0.5,         // as long as it still answers at least half
};
// Keying some items a second time (0.5.4): the least that says anything, the number asked for, and how far from luck (0) to always
// the same (1) the count must lie to be called steady: with two answers drawn evenly, luck gives half, so 0.6 is 8 in 10. steady was set by Prayas on 27 December 2026, 07:11:10 ("agreed", through academic); the trials behind it are in demo/try-keying-twice.mjs and NOTES.md.
export const AGAIN = { least: 20, asked: 30, steady: 0.6 };
export const FOLDS = 5;                         // agreement is measured on keys held out of training, 5-fold
const EPOCHS = 300, RATE = 0.05, L2 = 1e-3;     // fixed, so the same keys give the same weights and the same scores
const FOLD_SEED = 11, UNTRAINED_SEED = 1;

// ---- keys: {id, key, text, from}; from is the text the item was cut from ----
// The key is, by job: one and gap, a kind's place counted from 1, 0 for none; several, the list of places, empty for none; span, the
// first and last word counted from 0, or 0 for none; rank, 1 or 2 for which comes first, 0 for no telling (text is the two, a gap between).
const place1 = (v, kinds) => Number.isInteger(v) && v >= 1 && v <= kinds;
const VALID = {
  one: (v, kinds) => v === 0 || place1(v, kinds), gap: (v, kinds) => v === 0 || place1(v, kinds), rank: (v) => v === 0 || place1(v, 2),
  several: (v, kinds) => Array.isArray(v) && v.every((x) => place1(x, kinds)),
  span: (v) => v === 0 || (Array.isArray(v) && v.length === 2 && v.every(Number.isInteger) && v[0] >= 0 && v[1] >= v[0]),
};
// The latest key for an item wins. Anything outside the list is left out, never guessed.
export function latestKeys(list = [], kinds, job = 'one') {
  const latest = new Map();
  for (const k of list) if (k && typeof k.id === 'string' && typeof k.text === 'string' && VALID[job](k.key, kinds)) { latest.delete(k.id); latest.set(k.id, k); }
  return [...latest.values()];
}
// Second keys: {id, text, first, key}, kept in a list of their own. first is the key as it was when the item was keyed again, so changing
// or deleting a key later does not change this count. Nothing that trains or checks a model reads them.
export function seconds(list = [], kinds, job = 'one') {
  const latest = new Map();
  for (const s of list) if (s && typeof s.id === 'string' && typeof s.text === 'string' && VALID[job](s.first, kinds) && VALID[job](s.key, kinds)) { latest.delete(s.id); latest.set(s.id, s); }
  return [...latest.values()];
}
export const sameKey = (a, b) => JSON.stringify(a) === JSON.stringify(b);
// The answers a key is counted under: places from 0, and one more place, the last, for none.
const PLACES = { span: 1, rank: 2 };
export const under = (key, kinds, job) => (isNone(key) ? [PLACES[job] ?? kinds] : job === 'span' ? [0] : [key].flat().map((v) => v - 1));
// How many second keys are the same as the first, over all and for each answer first given, with the range the true share could lie in
// (Wilson, 95 in 100), and the share that would match by luck: the same first and second keys, dealt to these items without looking.
// steady is null with too few, where every key is one answer so that luck gives all, and for the two jobs where one key can be partly the same as another.
export function sameness(list, kinds, job = 'one') {
  const all = seconds(list, kinds, job), n = all.length, same = all.filter((s) => sameKey(s.first, s.key)).length, z = 1.96, p = n ? same / n : 0;
  const mid = (p + z * z / (2 * n)) / (1 + z * z / n), half = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / (1 + z * z / n);
  const each = Array.from({ length: (PLACES[job] ?? kinds) + 1 }, (_, i) => { const own = all.filter((s) => under(s.first, kinds, job).includes(i)); return { keys: own.length, same: own.filter((s) => sameKey(s.first, s.key)).length }; });
  const share = (side) => { const m = new Map(); for (const s of all) { const v = JSON.stringify(s[side]); m.set(v, (m.get(v) || 0) + 1 / n); } return m; }, first = share('first'), again = share('key');
  const luck = [...first].reduce((a, [v, q]) => a + q * (again.get(v) || 0), 0);
  return { n, same, luck, low: n ? Math.max(0, mid - half) : 0, high: n ? Math.min(1, mid + half) : 1, each, differ: all.filter((s) => !sameKey(s.first, s.key)), steady: n < AGAIN.least || luck > 1 - 1e-9 || ['several', 'span'].includes(job) ? null : (p - luck) / (1 - luck) >= AGAIN.steady - 1e-9 };
}
// What to key again: as many as asked for, taken from each answer in turn, so that a rare one is not missed, and then shuffled.
export function drawAgain(keys, list, kinds, job, want, mix) {
  const done = seconds(list, kinds, job), have = new Set(done.map((s) => s.id)), left = mix(keys.filter((k) => !have.has(k.id))), out = [];
  const count = Array((PLACES[job] ?? kinds) + 1).fill(0); for (const s of done) for (const i of under(s.first, kinds, job)) count[i]++;
  while (out.length < want && left.length) {
    const open = count.map((n, i) => [n, i]).filter(([, i]) => left.some((k) => under(k.key, kinds, job).includes(i))).sort((a, b) => a[0] - b[0]);
    const k = left.splice(left.findIndex((k) => under(k.key, kinds, job).includes(open[0][1])), 1)[0]; out.push(k); for (const i of under(k.key, kinds, job)) count[i]++;
  }
  return mix(out);
}
export const isNone = (key) => key === 0 || (Array.isArray(key) && !key.length);
export function keyCounts(keys, kinds, job = 'one') {
  const perKind = Array(job === 'span' ? 1 : job === 'rank' ? 2 : kinds).fill(0);
  let none = 0;
  for (const { key } of keys) if (isNone(key)) none++; else if (job === 'span') perKind[0]++; else for (const v of [key].flat()) perKind[v - 1]++;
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
  // And the other way round: a model that never says none can pass on its answers alone, and would give every stray item one of them.
  const nones = scores?.nones, enoughNone = !nones || nones.keys < GATE.minPerKind || nones.right >= GATE.eachRight;
  // Nor may it hardly ever give one of its answers rightly while the others carry the total: the places of those it does not.
  const weak = (scores?.each || []).flatMap((e, i) => (e.right >= GATE.eachRight ? [] : [i]));
  return { passed: enoughKeys && enoughPerKind && overMajority && overUntrained && overNamed && enoughNone && !weak.length, enoughKeys, enoughPerKind, moreKeys, needPerKind, overMajority, overUntrained, overNamed, enoughNone, weak };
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
  const used = [...new Set(rows.flatMap((r) => r.x.idx))], gW = W.map(() => new Float64Array(dims));
  for (let t = 1; t <= EPOCHS; t++) {
    const gb = new Float64Array(C); for (const g of gW) g.fill(0);
    for (const { x, y } of rows) {
      const s = W.map((row, c) => x.idx.reduce((a, i, k) => a + row[i] * x.val[k], b[c]));
      const top = Math.max(...s), e = s.map((v) => Math.exp(v - top)), sum = e.reduce((a, v) => a + v, 0);
      for (let c = 0; c < C; c++) {
        const d = (e[c] / sum - (c === y ? 1 : 0)) / rows.length;
        gb[c] += d;
        for (let k = 0; k < x.idx.length; k++) gW[c][x.idx[k]] += d * x.val[k];
      }
    }
    const step = (p, g, m, v, i) => { m[i] = 0.9 * m[i] + 0.1 * g; v[i] = 0.999 * v[i] + 0.001 * g * g; p[i] -= RATE * (m[i] / (1 - 0.9 ** t)) / (Math.sqrt(v[i] / (1 - 0.999 ** t)) + 1e-8); };
    for (let c = 0; c < C; c++) {
      for (const i of used) step(W[c], gW[c][i] + L2 * W[c][i], mW[c], vW[c], i);
      step(b, gb[c], mb, vb, c);
    }
  }
  return { weights: W.map((row) => Array.from(row, (v) => Math.round(v * 1e5) / 1e5)), bias: Array.from(b, (v) => Math.round(v * 1e5) / 1e5) };
}


// ---- the jobs: how each fits a head, answers, and agrees with a key ----
// Two answers trained against each other come to one row of numbers, above zero for yes.
const yesNo = (rows, dims) => { const h = trainHead(rows, dims, 1), r = (v) => Math.round(v * 1e5) / 1e5; return { w: h.weights[0].map((v, i) => r(v - h.weights[1][i])), b: r(h.bias[0] - h.bias[1]) }; };
const minus = (a, b) => { const m = new Map(a.idx.map((i, k) => [i, a.val[k]])); b.idx.forEach((i, k) => m.set(i, (m.get(i) || 0) - b.val[k])); return { idx: [...m.keys()], val: [...m.values()] }; };
const overlap = (a, b) => { const both = a.filter((v) => b.includes(v)).length, all = new Set([...a, ...b]).size; return all ? both / all : 1; };   // two sets, both empty agree
const runOverlap = (a, b) => { if (!a || !b) return a === b ? 1 : 0; const both = Math.max(0, Math.min(a[1], b[1]) - Math.max(a[0], b[0]) + 1); return both / (a[1] - a[0] + b[1] - b[0] + 2 - both); };
// Each: y, what a key teaches; fit(rows) the head; say(head, row) its answer; agree(answer, row) from 0 to 1; and always(rows), what a
// person could answer without reading at all, the best of which is what the model must beat.
const sorting = {
  y: (key, kinds) => (key === 0 ? kinds : key - 1), fit: trainHead, say: (h, r) => place(h, r.x), agree: (a, r) => (a === r.y ? 1 : 0),
  always: (rows, kinds) => Array.from({ length: kinds + 1 }, (_, i) => () => i),
};
const JOBS = {
  one: sorting, gap: sorting,
  several: {
    y: (key) => key.map((v) => v - 1),
    fit: (rows, dims, kinds) => { const hs = Array.from({ length: kinds }, (_, c) => yesNo(rows.map((r) => ({ x: r.x, y: r.y.includes(c) ? 0 : 1 })), dims)); return { weights: hs.map((h) => h.w), bias: hs.map((h) => h.b) }; },
    say: (h, r) => numbers(h, r.x).flatMap((v, i) => (v > 0 ? [i] : [])), agree: (a, r) => overlap(a, r.y),
    always: (rows, kinds) => [[], ...rows.map((r) => r.y), Array.from({ length: kinds }, (_, i) => i)].map((set) => () => set),
  },
  span: {   // x is a row for each word
    y: (key) => key || null,
    fit: (rows, dims) => { const h = yesNo(rows.flatMap((r) => r.x.map((x, i) => ({ x, y: r.y && i >= r.y[0] && i <= r.y[1] ? 0 : 1 }))), dims); return { weights: [h.w], bias: [h.b] }; },
    say: (h, r) => bestRun(r.x.map((x) => numbers(h, x)[0])), agree: (a, r) => runOverlap(a, r.y),
    // nothing, or the same stretch of every text, by quarters of its length
    always: () => [() => null, ...[0, 1, 2, 3].flatMap((a) => [1, 2, 3, 4].filter((b) => b > a).map((b) => (r) => { const n = r.x.length, from = Math.min(n - 1, Math.floor(a * n / 4)); return [from, Math.max(from, Math.ceil(b * n / 4) - 1)]; }))],
  },
  rank: {   // x is the two items' counts; a pair is learnt both ways round, so which was shown first teaches nothing
    y: (key) => key - 1,
    fit: (rows, dims) => { const h = yesNo(rows.flatMap((r) => { const [a, b] = r.y ? [r.x[1], r.x[0]] : r.x; return [{ x: minus(a, b), y: 0 }, { x: minus(b, a), y: 1 }]; }), dims); return { weights: [h.w], bias: [0] }; },
    say: (h, r) => (numbers(h, r.x[0])[0] >= numbers(h, r.x[1])[0] ? 0 : 1), agree: (a, r) => (a === r.y ? 1 : 0),
    always: () => [() => 0, () => 1, (r) => (r.long ? 0 : 1), (r) => (r.long ? 1 : 0)],   // the first, the second, the longer, the shorter
  },
};
const outputs = (job, kinds) => (job === 'several' ? kinds : 1);
export function blankHead(dims, kinds, job = 'one') {
  if (job === 'one' || job === 'gap') return untrainedHead(dims, kinds);
  const h = untrainedHead(dims, Math.max(1, outputs(job, kinds) - 1)); return { weights: h.weights.slice(0, outputs(job, kinds)), bias: h.bias.slice(0, outputs(job, kinds)) };
}
// Which fifth each key is kept out with. With keys from five texts or more, a whole text goes out together, the largest first into the
// emptiest fifth, so nothing from one text is on both sides; with fewer the keys are shared out by chance.
function shareOut(rows, sources) {
  const next = seeded(FOLD_SEED), order = rows.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  const fold = Array(rows.length);
  if (sources < GATE.minSources) { order.forEach((i, n) => { fold[i] = n % FOLDS; }); return fold; }
  const groups = new Map(); for (const i of order) { const g = rows[i].from; if (!groups.has(g)) groups.set(g, []); groups.get(g).push(i); }
  const load = Array(FOLDS).fill(0);
  for (const g of [...groups.values()].sort((a, b) => b.length - a.length)) { const f = load.indexOf(Math.min(...load)); load[f] += g.length; for (const i of g) fold[i] = f; }
  return fold;
}
// The line below which it says unsure: the lowest that brings what it still answers to GATE.sure right while it answers GATE.answers of the
// items; where none does, the best it can do at that share; none where it is that good without.
function lineFor(told) {
  const up = [...told].sort((a, b) => b.p - a.p), least = Math.ceil(up.length * GATE.answers);
  let right = 0, line = 0, best = -1;
  for (let n = 1; n <= up.length; n++) {
    right += up[n - 1].right; if (n < least || up[n]?.p === up[n - 1].p) continue;
    const share = right / n; if (share >= GATE.sure) { line = up[n - 1].p; best = 1; } else if (best < 1 && share > best) { best = share; line = up[n - 1].p; }
  }
  return right / up.length >= GATE.sure ? 0 : Math.floor(line * 1e5) / 1e5;
}

// Trains on the keys alone and measures on keys held out: FOLDS-fold, each key held out once, never trained on when it is
// scored. `featuresOf(key)` gives each key's counts (for a span one for each word, for a rank one for each of the two). Returns the keys,
// their counts, the agreements, the gate and the head trained on all of them. `pause` lets a page breathe between folds.
// round, when given, is applied to the model of every round and to the final one before any of them is asked: a model that is to travel
// with its numbers rounded (share.js, rounded()) is checked as rounded, by the same numbers.
export async function trainAndCheck(list, kinds, dims, featuresOf, pause = async () => {}, job = 'one', round = (head) => head) {
  const J = JOBS[job], keys = latestKeys(list, kinds, job), counts = keyCounts(keys, kinds, job);
  const early = decide(counts, null);
  if (!early.enoughKeys || !early.enoughPerKind) return { keys, counts, scores: null, gate: early, head: null };
  const rows = keys.filter((k) => job !== 'rank' || k.key).map((k) => ({ x: featuresOf(k), y: J.y(k.key, kinds), none: isNone(k.key), from: k.from ?? '?', parts: k.parts || [], long: job === 'rank' && k.text.split('\n')[0].length >= k.text.length / 2 }));
  // A pair joins two texts, so for a rank no text can be kept whole; an item in a pair kept out is kept out of training with it.
  const sources = job === 'rank' ? 0 : new Set(rows.map((r) => r.from)).size, fold = shareOut(rows, sources);
  const n = rows.length, share = (fn, of = rows) => of.reduce((a, r, i) => a + J.agree(fn(r), r), 0) / of.length;
  const told = [];
  for (let f = 0; f < FOLDS; f++) {
    const held = rows.filter((_, i) => fold[i] === f), shown = new Set(held.flatMap((r) => r.parts)), rest = rows.filter((r, i) => fold[i] !== f && !r.parts.some((p) => shown.has(p)));
    if (!held.length) continue;
    const head = round(rest.length ? J.fit(rest, dims, kinds) : blankHead(dims, kinds, job));
    for (const r of held) { const a = J.say(head, r); told.push({ r, f, a, right: J.agree(a, r), p: J === sorting ? chances(numbers(head, r.x))[a] : 1 }); }
    await pause();
  }
  const mean = (l) => l.reduce((a, t) => a + t.right, 0) / l.length;
  const always = J.always(rows, kinds), best = (of) => Math.max(...always.map((fn) => share(fn, of)));
  const blank = blankHead(dims, kinds, job), said = rows.filter((r) => !r.none), saidTold = told.filter((t) => !t.r.none);
  const named = job !== 'rank' && counts.none && (kinds > 1 || job === 'span') ? { trained: mean(saidTold), majority: best(said), keys: said.length } : null;
  const noneTold = told.filter((t) => t.r.none), nones = job !== 'rank' && noneTold.length ? { keys: noneTold.length, right: mean(noneTold) } : null;
  // For each answer, the keys that hold it and how many of those the model gave it to. A span and a rank have no list of answers.
  const holds = (v, i) => (Array.isArray(v) ? v.includes(i) : v === i);
  const each = job === 'rank' || job === 'span' ? null : Array.from({ length: kinds }, (_, i) => { const own = told.filter((t) => holds(t.r.y, i)); return { keys: own.length, right: own.filter((t) => holds(t.a, i)).length / own.length }; });
  const head = round(J.fit(rows, dims, kinds)), scores = { trained: mean(told), majority: best(rows), named, nones, each, untrained: share((r) => J.say(blank, r)), folds: FOLDS, keys: n, sources };
  if (J === sorting) {   // unsure: each fifth is judged by a line drawn on the other four, so the figure is of keys the line never saw
    let kept = 0, right = 0;
    for (let f = 0; f < FOLDS; f++) { const others = told.filter((t) => t.f !== f); if (!others.length) continue; const line = lineFor(others); for (const t of told) if (t.f === f && t.p >= line) { kept++; right += t.right; } }
    head.line = lineFor(told); scores.answered = kept / n; scores.whenSure = kept ? right / kept : 0;
  }
  return { keys, counts, scores, gate: decide(counts, scores), head };
}

// The head belongs to the keys it was trained on: a hash of both is kept beside it, and export checks it.
export const hashOf = (keys, base, head) => {
  const text = JSON.stringify([keys.map((k) => [k.id, k.key]), base, head]);
  let h = 2166136261; for (const ch of text) h = Math.imul(h ^ ch.codePointAt(0), 16777619) >>> 0;
  return h.toString(36);
};
