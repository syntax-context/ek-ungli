// A QR code, drawn here so that nothing is fetched and no library is added: at the lowest level of error correction (L), in the
// smallest of the 40 sizes ("versions") that holds the text, a byte to a character except for a long tail in QR's own 45 characters. Written for ek-ungli after ISO/IEC 18004, with Project Nayuki's
// QR Code generator (MIT) as the reference for the steps. No DOM here, so Node tests run the same code.
const ECC = [0, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30];   // error-correction bytes in a block, by version
const BLOCKS = [0, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25];   // blocks, by version
const rawBytes = (v) => { let n = (16 * v + 128) * v + 64; if (v >= 2) { const a = Math.floor(v / 7) + 2; n -= (25 * a - 10) * a - 55; if (v >= 7) n -= 36; } return n >> 3; };   // every byte a version holds
const dataBytes = (v) => rawBytes(v) - ECC[v] * BLOCKS[v];
export const room = (v = 40) => dataBytes(v) - (v < 10 ? 2 : 3);   // characters a version holds when each takes a byte: 2,953 in the largest
const ALNUM = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:';
// The text as bits. A long tail written only in those 45 capitals, digits and signs goes 11 bits to a pair, which is how a model's
// code is written (share.js) and why it holds about a third more; everything before the tail goes a byte to a character.
function bitsOf(text, v) {
  let cut = text.length; while (cut > 0 && ALNUM.includes(text[cut - 1])) cut--;
  if (text.length - cut < 16) cut = text.length;
  const bits = [], put = (value, n) => { for (let i = n - 1; i >= 0; i--) bits.push((value >>> i) & 1); }, head = new TextEncoder().encode(text.slice(0, cut)), tail = text.slice(cut);
  if (head.length) { put(4, 4); put(head.length, v < 10 ? 8 : 16); for (const b of head) put(b, 8); }
  if (tail) { put(2, 4); put(tail.length, v < 10 ? 9 : v < 27 ? 11 : 13); for (let i = 0; i < tail.length; i += 2) { if (i + 1 < tail.length) put(ALNUM.indexOf(tail[i]) * 45 + ALNUM.indexOf(tail[i + 1]), 11); else put(ALNUM.indexOf(tail[i]), 6); } }
  return bits;
}
export const sizeOf = (text) => { for (let v = 1; v <= 40; v++) if (bitsOf(text, v).length <= dataBytes(v) * 8) return v; return 0; };   // the version that holds it, or 0 when none does

// Reed-Solomon over GF(256), reduced by x^8 + x^4 + x^3 + x^2 + 1
const mul = (x, y) => { let z = 0; for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11d); z ^= ((y >>> i) & 1) * x; } return z; };
function divisor(degree) {
  const r = Array(degree).fill(0); r[degree - 1] = 1;
  for (let i = 0, root = 1; i < degree; i++, root = mul(root, 2)) for (let j = 0; j < degree; j++) { r[j] = mul(r[j], root); if (j + 1 < degree) r[j] ^= r[j + 1]; }
  return r;
}
function remainder(data, div) { const r = div.map(() => 0); for (const b of data) { const f = b ^ r.shift(); r.push(0); div.forEach((c, i) => { r[i] ^= mul(c, f); }); } return r; }

// The text's bits with their padding, cut into blocks, each with its error-correction bytes, and dealt out in turn.
function codewords(text, v) {
  const bits = bitsOf(text, v), put = (value, n) => { for (let i = n - 1; i >= 0; i--) bits.push((value >>> i) & 1); }, total = dataBytes(v) * 8;
  put(0, Math.min(4, total - bits.length)); put(0, (8 - bits.length % 8) % 8);
  for (let pad = 0xec; bits.length < total; pad ^= 0xec ^ 0x11) put(pad, 8);
  const data = []; for (let i = 0; i < bits.length; i += 8) data.push(bits.slice(i, i + 8).reduce((a, b) => (a << 1) | b, 0));
  const nb = BLOCKS[v], ecc = ECC[v], raw = rawBytes(v), short = nb - raw % nb, len = Math.floor(raw / nb), div = divisor(ecc), blocks = [];
  for (let i = 0, k = 0; i < nb; i++) { const d = data.slice(k, k + len - ecc + (i < short ? 0 : 1)); k += d.length; const e = remainder(d, div); if (i < short) d.push(0); blocks.push(d.concat(e)); }
  const out = []; for (let i = 0; i < blocks[0].length; i++) blocks.forEach((b, j) => { if (i !== len - ecc || j >= short) out.push(b[i]); });
  return out;
}

const MASKS = [(x, y) => (x + y) % 2, (x, y) => y % 2, (x) => x % 3, (x, y) => (x + y) % 3, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2, (x, y) => x * y % 2 + x * y % 3, (x, y) => (x * y % 2 + x * y % 3) % 2, (x, y) => ((x + y) % 2 + x * y % 3) % 2];
// How hard a pattern is to read: long runs, 2 by 2 blocks, shapes like the corner squares, and an uneven share of dark. The lowest wins.
function penalty(m) {
  const size = m.length; let p = 0, dark = 0;
  const line = (cells) => { let run = 1; for (let i = 1; i <= size; i++) { if (i < size && cells[i] === cells[i - 1]) run++; else { if (run >= 5) p += run - 2; run = 1; } } const s = cells.join(''); for (const shape of ['10111010000', '00001011101']) for (let at = s.indexOf(shape); at >= 0; at = s.indexOf(shape, at + 1)) p += 40; };
  for (let i = 0; i < size; i++) { line(m[i]); line(m.map((row) => row[i])); }
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { dark += m[y][x]; if (x + 1 < size && y + 1 < size && m[y][x] === m[y][x + 1] && m[y][x] === m[y + 1][x] && m[y][x] === m[y + 1][x + 1]) p += 3; }
  return p + (Math.ceil(Math.abs(dark * 20 - size * size * 10) / (size * size)) - 1) * 10;
}

// text -> { version, size, modules }, modules[y][x] being 1 for dark. Throws when it is too long for one code.
export function qr(text) {
  const v = sizeOf(text);
  if (!v) throw new RangeError('Too long for one QR code: ' + text.length + ' characters.');
  const size = v * 4 + 17, m = Array.from({ length: size }, () => Array(size).fill(0)), fixed = m.map((r) => r.map(() => false));
  const set = (x, y, dark) => { if (x >= 0 && x < size && y >= 0 && y < size) { m[y][x] = dark ? 1 : 0; fixed[y][x] = true; } };
  for (let i = 0; i < size; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }   // the two dotted lines
  for (const [cx, cy] of [[3, 3], [size - 4, 3], [3, size - 4]]) for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const d = Math.max(Math.abs(dx), Math.abs(dy)); set(cx + dx, cy + dy, d !== 2 && d !== 4); }   // the three corner squares
  const n = v === 1 ? 0 : Math.floor(v / 7) + 2, step = Math.floor((v * 8 + n * 3 + 5) / (n * 4 - 4)) * 2, at = n ? [6] : [];   // the small squares
  for (let pos = size - 7; at.length < n; pos -= step) at.splice(1, 0, pos);
  at.forEach((x, i) => at.forEach((y, j) => { if ((i === 0 && j === 0) || (i === 0 && j === n - 1) || (i === n - 1 && j === 0)) return; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(x + dx, y + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1); }));
  const format = (mask) => {   // level L and the mask, 15 bits, written twice
    let rem = 8 | mask; for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
    const bits = (((8 | mask) << 10) | rem) ^ 0x5412, bit = (i) => (bits >>> i) & 1;
    for (let i = 0; i <= 5; i++) set(8, i, bit(i)); set(8, 7, bit(6)); set(8, 8, bit(7)); set(7, 8, bit(8)); for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i));
    for (let i = 0; i < 8; i++) set(size - 1 - i, 8, bit(i)); for (let i = 8; i < 15; i++) set(8, size - 15 + i, bit(i)); set(8, size - 8, 1);
  };
  format(0);   // marked as fixed before the text is laid; rewritten for the mask chosen
  if (v >= 7) { let rem = v; for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25); const bits = (v << 12) | rem; for (let i = 0; i < 18; i++) { const a = size - 11 + i % 3, b = Math.floor(i / 3); set(a, b, (bits >>> i) & 1); set(b, a, (bits >>> i) & 1); } }
  const data = codewords(text, v); let i = 0;   // the text, up and down in columns two wide, from the right
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert++) for (let j = 0; j < 2; j++) { const x = right - j, y = ((right + 1) & 2) === 0 ? size - 1 - vert : vert; if (!fixed[y][x] && i < data.length * 8) { m[y][x] = (data[i >>> 3] >>> (7 - (i & 7))) & 1; i++; } }
  }
  let best = null;
  for (let mask = 0; mask < 8; mask++) {
    const flip = () => { for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (!fixed[y][x] && MASKS[mask](x, y) === 0) m[y][x] ^= 1; };
    flip(); format(mask); const p = penalty(m);
    if (!best || p < best.p) best = { p, modules: m.map((r) => [...r]) };
    flip();
  }
  return { version: v, size, modules: best.modules };
}
