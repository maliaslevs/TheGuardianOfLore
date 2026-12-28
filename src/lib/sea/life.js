import * as THREE from 'three';

// The shapes of the sea creatures (see creatures.js for what each of them is), in two packed files that are only fetched
// once something of the sea is to be seen. Each of them is 1 long with its head towards +z, in the colours of its corners.
// The first 130 were made by MATICS 0456 (“Fish (130)”, sketchfab.com, CC BY 4.0) and packed smaller for this app; the About page says so.
// Those after them are the app's own, modelled by scripts/build-sea-life.mjs.
//   attributes: position, normal, color · limb: which limb a corner belongs to (PART), and how far out on it (0–1) · shine: 0 skin, 1 eyes, 2 gives light of its own
export const PART = { body: 0, tail: 1, wingL: 2, wingR: 3, clawL: 4, clawR: 5, legsA: 6, legsB: 7, tentacles: 8, armsA: 9, armsB: 10, shell: 11, mid: 12, finL: 13, finR: 14, fin: 15 };
const FILE = `${import.meta.env?.BASE_URL || '/'}sea/life.bin`, MORE = `${import.meta.env?.BASE_URL || '/'}sea/more.bin`, LONG = 16000; // (one length in the file's own steps)
let asked = null, book = null; const made = new Map();

// → a promise of { has(id) }; asking again after it failed tries again
const fetched = async (file) => {
  const r = await fetch(file); if (!r.ok) throw new Error(`The sea creatures could not be fetched (${r.status})`); const b = await r.arrayBuffer();
  return new Uint8Array(b, 0, 2).join() === '31,139' ? new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : b;
};
export const loadLife = () => (asked ||= Promise.all([fetched(FILE), fetched(MORE).catch((err) => { console.warn('Some of the sea creatures are not here', err); return null; })]).then(([b, more]) => { read(b); if (more) readMore(more); return book; }).catch((err) => { asked = null; throw err; }));
export function read(b) {
  const v = new DataView(b); if (v.getUint32(0, true) !== 0x31414553) throw new Error('The file of sea creatures is not what it should be'); const long = v.getUint32(4, true), from = 8 + long; // (“SEA1”)
  book = new Map(JSON.parse(new TextDecoder().decode(new Uint8Array(b, 8, long))).map(([id, at, n, m, low, high, wide]) => [id, { b, at: from + at, n, m, low, high, wide }]));
  return book;
}
// The second file is packed closer (see the end of scripts/build-sea-life.mjs): each number only says how it differs from the one before.
// Where two colours meet, a corner has something of both (mix: so many 128ths of the other).
// It is laid out as the first one is, and the way its skin faces is worked out from the skin itself.
export function readMore(b) {
  const v = new DataView(b); if (v.getUint32(0, true) !== 0x32414553) throw new Error('The second file of sea creatures is not what it should be'); const long = v.getUint32(4, true), all = new Uint8Array(b, 8 + long); // (“SEA2”)
  for (const [id, from, n, m, low, high, wide, hues] of JSON.parse(new TextDecoder().decode(new Uint8Array(b, 8, long)))) {
    let o = from; const next = (k) => { const q = all.subarray(o, o + k); o += k; return q; }, apart = (k) => { const lo = next(k), hi = next(k), out = new Int32Array(k); let was = 0; for (let i = 0; i < k; i++) { const z = lo[i] | (hi[i] << 8); was += z & 1 ? -((z + 1) >> 1) : z >> 1; out[i] = was; } return out; };
    const P = [apart(n), apart(n), apart(n)], hue = next(n), hue2 = next(n), mix = next(n), part = next(n), far = next(n), ix = apart(m), to = new ArrayBuffer(n * 14 + m * 2), pos = new Int16Array(to, 0, n * 3), M = new Int8Array(to, n * 6, n * 4), C = new Uint8Array(to, n * 10, n * 4), I = new DataView(to, n * 14);
    const spots = new Map(), at = new Int32Array(n), N = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const [x, y, z] = [P[0][i], P[1][i], P[2][i]], key = `${x},${y},${z}`; if (!spots.has(key)) spots.set(key, i); at[i] = spots.get(key); pos.set([x * 4, y * 4, z * 4], i * 3); const c = parseInt(hues.substr(hue[i] * 6, 6), 16); C.set([c >> 16, (c >> 8) & 255, c & 255, far[i]], i * 4); M[i * 4 + 3] = part[i]; }
    for (let i = 0; i < m; i++) I.setUint16(i * 2, ix[i], true); // (every corner takes the way its triangles face, the larger ones counting for more)
    for (let i = 0; i < m; i += 3) { const [a, q, c] = [ix[i], ix[i + 1], ix[i + 2]], u = [0, 1, 2].map((k) => P[k][q] - P[k][a]), w = [0, 1, 2].map((k) => P[k][c] - P[k][a]), f = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; for (const e of [at[a], at[q], at[c]]) for (let k = 0; k < 3; k++) N[e * 3 + k] += f[k]; }
    for (let i = 0; i < n; i++) { const e = at[i] * 3, l = Math.hypot(N[e], N[e + 1], N[e + 2]) || 1; for (let k = 0; k < 3; k++) M[i * 4 + k] = Math.round((N[e + k] / l) * 127); }
    const hexOf = (k) => `#${hues.substr(k * 6, 6)}`; book.set(id, { b: to, at: 0, n, m, low, high, wide, mix, other: Array.from(hue2, hexOf) });
  } return book;
}
export const lifeReady = () => !!book;
export const boxOf = (id) => book?.get(id) || null; // → { low, high, wide } in lengths, about the middle of its body

// The colours a creature is made of, the most used first: [{ hex, part: 'Body' | 'Fins' | 'Eyes' | 'Glow' | 'Legs' | 'Arms' | 'Shell' }]
const HUES = new Map(), hexAt = (C, i) => `#${((1 << 24) | (C[i * 4] << 16) | (C[i * 4 + 1] << 8) | C[i * 4 + 2]).toString(16).slice(1)}`;
export function huesOf(id) {
  if (HUES.has(id)) return HUES.get(id); const q = book?.get(id); if (!q) return []; const { b, at, n } = q, o = at + n * 6, M = new Int8Array(b, o, n * 4), C = new Uint8Array(b, o + n * 4, n * 4), sum = new Map();
  for (let i = 0; i < n; i++) { const k = hexAt(C, i), s = C[i * 4 + 3] >> 6, l = M[i * 4 + 3], part = s === 2 ? 'Glow' : s === 1 ? 'Eyes' : l === PART.tentacles ? 'Arms' : l === PART.shell ? 'Shell' : l === PART.tail || l >= PART.finL ? 'Fins' : l >= PART.clawL && l <= PART.armsB ? 'Legs' : 'Body', v = sum.get(k) || { hex: k, n: 0, by: {} }; v.n++; v.by[part] = (v.by[part] || 0) + 1; sum.set(k, v); }
  const out = [...sum.values()].sort((x, y) => y.n - x.n).map(({ hex, by }) => ({ hex, part: Object.entries(by).sort((x, y) => y[1] - x[1])[0][0] })); HUES.set(id, out); return out;
}
// paint: { '#as it is made': '#as it should be' } · → a name for what is really changed by it, '' for nothing
export const paintKey = (paint) => Object.entries(paint || {}).filter(([a, b]) => /^#[0-9a-f]{6}$/i.test(b) && a.toLowerCase() !== b.toLowerCase()).map(([a, b]) => `${a}${b}`.toLowerCase()).sort().join('');

// → its shape; shared, so never dispose of it (null until loadLife is done). fine: rounder, with four times the triangles (those with enough of their own stay as they are)
const PAINTED = 60; // (so many painted ones are kept)
export function shapeOf(id, fine = false, paint = null) {
  const dye = paintKey(paint), key = `${id}${fine ? '+' : ''}${dye}`; if (made.has(key)) return made.get(key); const q = book?.get(id); if (!q) return null; const to = dye ? new Map(Object.entries(paint).map(([a, v]) => [a.toLowerCase(), v])) : null; if (dye) { const old = [...made.keys()].filter((k) => k.includes('#')); if (old.length > PAINTED) { made.get(old[0]).dispose(); made.delete(old[0]); } }
  const { b, at, n, m } = q, P = new Int16Array(b, at, n * 3), o = at + n * 6, M = new Int8Array(b, o, n * 4), C = new Uint8Array(b, o + n * 4, n * 4), I = new Uint16Array(b.slice(o + n * 8, o + n * 8 + m * 2));
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), limb = new Float32Array(n * 2), shine = new Float32Array(n), c = new THREE.Color(), D = new THREE.Color();
  for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) { pos[i * 3 + k] = P[i * 3 + k] / LONG; nor[i * 3 + k] = M[i * 4 + k] / 127; } limb[i * 2] = M[i * 4 + 3]; limb[i * 2 + 1] = (C[i * 4 + 3] & 63) / 63; const other = to?.get(hexAt(C, i)); if (other) c.set(other); else c.setRGB(C[i * 4] / 255, C[i * 4 + 1] / 255, C[i * 4 + 2] / 255, THREE.SRGBColorSpace); if (q.mix?.[i]) c.lerp(D.set(to?.get(q.other[i]) || q.other[i]), q.mix[i] / 128); col.set([c.r, c.g, c.b], i * 3); shine[i] = C[i * 4 + 3] >> 6; }
  const g = fine && m < 3600 ? rounder({ pos, nor, col, limb, shine, ix: I }) : dress({ pos, nor, col, limb, shine, ix: I }); made.set(key, g); return g;
}
const dress = ({ pos, nor, col, limb, shine, ix }) => { const g = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 3], ['limb', limb, 2], ['shine', shine, 1]]) g.setAttribute(k, new THREE.BufferAttribute(a, n)); g.setIndex(new THREE.BufferAttribute(ix, 1)); g.userData.kept = true; g.computeBoundingBox(); g.computeBoundingSphere(); return g; };

// Each triangle in four, its new corners drawn out to where the smooth skin would be. Corners that share a spot share how
// far they are drawn out, so no seam opens between two colours.
function rounder({ pos, nor, col, limb, shine, ix }) {
  const n = pos.length / 3, at = new Map(), spot = new Int32Array(n), sum = []; for (let i = 0; i < n; i++) { const k = `${Math.round(pos[i * 3] * 4000)},${Math.round(pos[i * 3 + 1] * 4000)},${Math.round(pos[i * 3 + 2] * 4000)}`; let s = at.get(k); if (s === undefined) { s = sum.length; at.set(k, s); sum.push([0, 0, 0, 0]); } spot[i] = s; const q = sum[s]; q[0] += nor[i * 3]; q[1] += nor[i * 3 + 1]; q[2] += nor[i * 3 + 2]; q[3]++; }
  for (const q of sum) { const l = Math.hypot(q[0], q[1], q[2]); q[3] = l / q[3] > 0.8 ? 1 : 0; if (l) { q[0] /= l; q[1] /= l; q[2] /= l; } } // (at a sharp edge, such as the rim of a fin, it stays where it is)
  const P = [...pos], N = [...nor], C = [...col], T = [...limb], S = [...shine], out = [], mids = new Map();
  const mid = (a, b) => {
    const key = a < b ? a * n + b : b * n + a, had = mids.get(key); if (had !== undefined) return had; const i = P.length / 3, A = sum[spot[a]], B = sum[spot[b]], d = [0, 1, 2].map((k) => pos[b * 3 + k] - pos[a * 3 + k]), along = (q) => d[0] * q[0] + d[1] * q[1] + d[2] * q[2], u = A[3] && B[3] ? along(A) / 8 : 0, v = A[3] && B[3] ? along(B) / 8 : 0;
    for (let k = 0; k < 3; k++) { P.push((pos[a * 3 + k] + pos[b * 3 + k]) / 2 - A[k] * u + B[k] * v); N.push((nor[a * 3 + k] + nor[b * 3 + k]) / 2); C.push((col[a * 3 + k] + col[b * 3 + k]) / 2); } T.push(limb[a * 2], (limb[a * 2 + 1] + limb[b * 2 + 1]) / 2); S.push(shine[a]); mids.set(key, i); return i;
  };
  for (let i = 0; i < ix.length; i += 3) { const [a, b, c] = [ix[i], ix[i + 1], ix[i + 2]], ab = mid(a, b), bc = mid(b, c), ca = mid(c, a); out.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca); }
  return dress({ pos: new Float32Array(P), nor: new Float32Array(N), col: new Float32Array(C), limb: new Float32Array(T), shine: new Float32Array(S), ix: new Uint16Array(out) });
}
