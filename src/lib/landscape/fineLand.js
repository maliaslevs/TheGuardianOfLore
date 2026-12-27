import { deflateSync, inflateSync, strFromU8, strToU8 } from 'three/examples/jsm/libs/fflate.module.js';
import { base44 } from '@/api/base44Client';

// The finer layer of the land. A square of the land's grid can be miles wide, so what is shaped at the size of a village
// is kept apart, as heights added on top of it. They stand on grids 8, 64, 512 … times as fine, in tiles which exist
// only where somebody shaped something there.
//
//   at      where its grids lie on the map: [x, y of their corner, width, height of a square of the land's grid], in map units.
//           (When the map grows, only these change; see moveFine.)
//   levels  [none, tiles of the grid 8 times as fine, of the one 64 times as fine, …]: number of the tile → its heights (as `up` in land: 1 is the highest peak)
//
// Saved in canvas_data as trees.fine: { d } a few, squeezed · { url } more, in a file of their own.
export const TILE = 32, STEP = 8, MOST_TILES = 2500; // (some 5 MB before it is squeezed)
const T2 = TILE * TILE, WIDE = 4194304, HALF = WIDE / 2, INLINE = 4000, NOTHING = 1e-7;
export const keyOf = (i, j) => (j + HALF) * WIDE + i + HALF, spotOf = (k) => { const j = Math.floor(k / WIDE); return [k - j * WIDE - HALF, j - HALF]; };

export const noFine = () => ({ at: null, levels: [], count: 0, rev: 0, saved: null, failed: null });
export const cellAt = (map, cols, rows) => [0, 0, (map.width || 800) / (cols - 1), (map.height || 600) / (rows - 1)];

// the tile a stroke writes to; → null when the map can't hold more
export function tileFor(f, L, key) {
  while (f.levels.length <= L) f.levels.push(new Map());
  let t = f.levels[L].get(key); if (!t) { if (f.count >= MOST_TILES) return null; t = new Float32Array(T2); f.levels[L].set(key, t); f.count++; } return t;
}
export function putTile(f, L, key, t) { // (null: none, as it was before)
  while (f.levels.length <= L) f.levels.push(new Map());
  const m = f.levels[L], had = m.has(key); if (t) m.set(key, t); else m.delete(key); f.count += (t ? 1 : 0) - (had ? 1 : 0);
}

// → (x, y in map units) => how much the finer layer adds there. Read as smooth curves, so no squares show however close by.
export function fineReader(f) {
  const wx = [0, 0, 0], wy = [0, 0, 0], lastKey = [], last = [];
  const tile = (L, i, j) => { const k = keyOf(i, j); if (lastKey[L] !== k) { lastKey[L] = k; last[L] = f.levels[L].get(k); } return last[L]; };
  const read = (x, y) => {
    if (!f.count) return 0; const [ox, oy, ux, uy] = f.at; let v = 0, k = 1; const cx = (x - ox) / ux, cy = (y - oy) / uy;
    for (let L = 1; L < f.levels.length; L++) {
      k *= STEP; if (!f.levels[L].size) continue; const fx = cx * k, fy = cy * k, i = Math.round(fx), j = Math.round(fy), a = Math.floor((i - 1) / TILE), b = Math.floor((j - 1) / TILE), a2 = Math.floor((i + 1) / TILE), b2 = Math.floor((j + 1) / TILE);
      const one = a === a2 && b === b2, t0 = one ? tile(L, a, b) : null; if (one && !t0) continue;
      const s = fx - i, t = fy - j; wx[0] = 0.5 * (0.5 - s) * (0.5 - s); wx[1] = 0.75 - s * s; wx[2] = 0.5 * (0.5 + s) * (0.5 + s); wy[0] = 0.5 * (0.5 - t) * (0.5 - t); wy[1] = 0.75 - t * t; wy[2] = 0.5 * (0.5 + t) * (0.5 + t);
      for (let q = 0; q < 3; q++) for (let p = 0; p < 3; p++) { const X = i - 1 + p, Y = j - 1 + q, A = Math.floor(X / TILE), B = Math.floor(Y / TILE), m = one ? t0 : tile(L, A, B); if (m) v += m[(Y - B * TILE) * TILE + X - A * TILE] * wx[p] * wy[q]; }
    }
    return v;
  };
  read.forget = () => { lastKey.length = last.length = 0; }; return read; // (tiles were added or taken away)
}
// how far apart the finest heights are around a spot, in map units (0: nothing finer there)
export function finestAt(f, x, y) {
  if (!f.count) return 0; const [ox, oy, ux, uy] = f.at;
  for (let L = f.levels.length - 1; L > 0; L--) { const k = STEP ** L; if (f.levels[L].size && f.levels[L].has(keyOf(Math.floor(((x - ox) / ux) * k / TILE), Math.floor(((y - oy) / uy) * k / TILE)))) return ux / k; } return 0;
}

// is anything shaped finer within this part of the map (map units), in tiles at least `wide` across?
export function holdsFine(f, x0, y0, x1, y1, wide = 0) {
  if (!f?.count) return false; const [ox, oy, ux, uy] = f.at;
  for (let L = 1; L < f.levels.length; L++) { const k = STEP ** L / TILE; if (ux / k < wide) return false; for (const key of f.levels[L].keys()) { const [i, j] = spotOf(key), x = (i / k) * ux + ox, y = (j / k) * uy + oy; if (x < x1 && y < y1 && x + ux / k > x0 && y + uy / k > y0) return true; } }
  return false;
}

// Tiles on which nothing is left are not kept. Heights are kept in 65,535 parts of the tallest in their tile, each as the step from the one before (which squeezes well).
export function packFine(f) {
  const tiles = [], data = []; f.levels.forEach((m, L) => m?.forEach((t, k) => { let most = 0; for (let i = 0; i < T2; i++) most = Math.max(most, Math.abs(t[i])); if (most > NOTHING) { tiles.push([L, ...spotOf(k), Number(most.toPrecision(7))]); data.push(t); } })); if (!tiles.length) return null;
  const n = tiles.length * T2, lo = new Uint8Array(n * 2); let o = 0;
  data.forEach((t, q) => { const by = 32767 / tiles[q][3]; for (let i = 0; i < T2; i++) { const v = Math.max(-32767, Math.min(32767, Math.round(t[i] * by))), up = i % TILE ? i - 1 : i - TILE, was = up < 0 ? 0 : Math.max(-32767, Math.min(32767, Math.round(t[up] * by))), d = (v - was) & 65535; lo[o] = d & 255; lo[n + o++] = d >> 8; } });
  const head = strToU8(JSON.stringify({ v: 1, at: f.at, tiles })), all = new Uint8Array(4 + head.length + lo.length); new DataView(all.buffer).setUint32(0, head.length); all.set(head, 4); all.set(lo, 4 + head.length); return deflateSync(all, { level: 4 });
}
export function unpackFine(bytes) {
  const all = inflateSync(bytes), len = new DataView(all.buffer, all.byteOffset).getUint32(0), { at, tiles } = JSON.parse(strFromU8(all.subarray(4, 4 + len))), d = all.subarray(4 + len), n = tiles.length * T2, f = noFine();
  if (!(at?.length === 4 && at.every(Number.isFinite) && at[2] > 0 && at[3] > 0) || d.length !== n * 2) throw new Error('not a finer layer'); f.at = at; let o = 0;
  for (const [L, i, j, most] of tiles) { const t = new Float32Array(T2), v = new Int16Array(T2), by = most / 32767; for (let q = 0; q < T2; q++, o++) { const up = q % TILE ? q - 1 : q - TILE; v[q] = (up < 0 ? 0 : v[up]) + (d[o] | (d[n + o] << 8)); t[q] = v[q] * by; } putTile(f, L, keyOf(i, j), t); }
  return f;
}

const toText = (u) => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); };
export async function readFine(saved) {
  if (!saved) return noFine();
  try {
    let bytes; if (saved.url) { const r = await fetch(saved.url); if (!r.ok) throw new Error(`finer land: ${r.status}`); bytes = new Uint8Array(await r.arrayBuffer()); } else bytes = Uint8Array.from(atob(saved.d), (c) => c.charCodeAt(0));
    const f = unpackFine(bytes); f.saved = { rev: 0, value: saved }; return f;
  } catch (err) { console.error('finer land not loaded', err); return { ...noFine(), failed: saved }; } // kept as it is: never saved over
}
export async function writeFine(f) {
  if (!f) return null; if (f.failed) return f.failed; if (f.saved?.rev === f.rev) return f.saved.value; const { rev } = f, bytes = packFine(f); let value = null; // (packed at once, so a stroke begun meanwhile doesn't get half into it)
  if (bytes) { if (bytes.length * 1.34 < INLINE) value = { d: toText(bytes) }; else value = { url: (await base44.integrations.Core.UploadPublicFile({ file: new File([bytes], `finer_${Date.now().toString(36)}.bin`, { type: 'application/octet-stream' }) })).file_url }; }
  f.saved = { rev, value }; return value;
}
// the map grew: all that is on it moved
export const moveFine = (f, s, sy, ox, oy) => { if (f?.at && !f.failed) { const [x, y, ux, uy] = f.at; f.at = [x * s + ox, y * sy + oy, ux * s, uy * sy]; f.rev++; } };
