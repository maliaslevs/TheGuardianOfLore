import { rootLandmass } from '@/lib/locationCards';
import { isFloating } from '@/lib/floatingIslands';

// A landmass can have a beach all along the sea, a little under a mile wide, when its WorldMap.beach asks for one
// (by itself the land runs straight down to the water). 'auto': sand south of the equator; north of it stretches of
// gravel come in between, more of them the further north.
// On the flat map and in 3D alike it is measured from the shoreline as it is drawn.
export const BEACH_KM = 1.4; // 0.87 miles
export const BEACHES = [['', 'None (paint or shape your own)'], ['auto', 'By hemisphere (sand, some gravel in the north)'], ['sand', 'Sand everywhere'], ['mixed', 'Sand and gravel'], ['gravel', 'Gravel everywhere']];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const soft = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; };

// The beaches of a map: { gravel: how much of the shore is gravel (0–1), at: where the map lies on its landmass }, or null for none.
// (nor on the plan of a town, which draws its own ground)
// (a kingdom or region has those of the landmass it was cut from, stretch for stretch)
export function beachOf(map, maps = [], lat = null) {
  const root = rootLandmass(maps, map.id) || map, kind = root.beach || ''; if (!kind || kind === 'none' || ['town', 'interior'].includes(map.scale_type) || isFloating(root) || isFloating(map)) return null;
  const north = lat ?? root.globe_lat ?? 0, gravel = kind === 'sand' ? 0 : kind === 'gravel' ? 1 : kind === 'mixed' ? 0.5 : north > 0 ? clamp(0.25 + north / 110, 0.25, 0.85) : 0;
  let x = 0, y = 0, k = 1; for (let m = map, n = 0; m && m.id !== root.id && n < 20; n++) {
    const up = maps.find((q) => q.id === m.parent_map_id); let r = null; try { r = JSON.parse(m.parent_rect || 'null'); } catch { /* not cut from its parent */ } if (!up || !r?.w) break;
    const s = r.w / (m.width || 800); x = (r.x || 0) + x * s; y = (r.y || 0) + y * s; k *= s; m = up;
  }
  return { gravel, at: [x, y, k] };
}

// How far each spot of a grid of heights is from the shore, in squares of the grid (below 0: out in the water).
//   up(q): the height above the sea at q = row * w + column · counts(x, y): whether the water there is the sea
export function* shoreSteps(w, h, up, counts = null) {
  const FAR = 1e6, X = new Float32Array(w * h).fill(FAR), Y = new Float32Array(w * h).fill(FAR), D = new Float32Array(w * h).fill(1e12);
  const put = (q, i, j, x, y) => { const d = (x - i) ** 2 + (y - j) ** 2; if (d < D[q]) { D[q] = d; X[q] = x; Y[q] = y; } };
  let any = false;
  for (let j = 0; j < h; j++) { for (let i = 0; i < w; i++) {
    const q = j * w + i, a = up(q);
    if (i + 1 < w) { const b = up(q + 1); if ((a > 0) !== (b > 0)) { const t = a / (a - b), x = i + t; if (!counts || counts(x, j)) { any = true; put(q, i, j, x, j); put(q + 1, i + 1, j, x, j); } } }
    if (j + 1 < h) { const b = up(q + w); if ((a > 0) !== (b > 0)) { const t = a / (a - b), y = j + t; if (!counts || counts(i, y)) { any = true; put(q, i, j, i, y); put(q + w, i, j + 1, i, y); } } }
  } if (j % 96 === 95) yield; }
  if (any) {
    const from = (q, i, j, p) => { if (X[p] < FAR) put(q, i, j, X[p], Y[p]); };
    for (let j = 0; j < h; j++) { for (let i = 0; i < w; i++) { const q = j * w + i; if (i) from(q, i, j, q - 1); if (j) { from(q, i, j, q - w); if (i) from(q, i, j, q - w - 1); if (i + 1 < w) from(q, i, j, q - w + 1); } } for (let i = w - 2; i >= 0; i--) from(j * w + i, i, j, j * w + i + 1); if (j % 96 === 95) yield; }
    for (let j = h - 1; j >= 0; j--) { for (let i = w - 1; i >= 0; i--) { const q = j * w + i; if (i + 1 < w) from(q, i, j, q + 1); if (j + 1 < h) { from(q, i, j, q + w); if (i + 1 < w) from(q, i, j, q + w + 1); if (i) from(q, i, j, q + w - 1); } } for (let i = 1; i < w; i++) from(j * w + i, i, j, j * w + i - 1); if (j % 96 === 95) yield; }
  }
  for (let q = 0; q < D.length; q++) D[q] = Math.min(FAR, Math.sqrt(D[q])) * (up(q) > 0 ? 1 : -1);
  return { d: D, w, h };
}
const all = (steps) => { for (;;) { const s = steps.next(); if (s.done) return s.value; } };
export const shoreField = (...a) => all(shoreSteps(...a));
export const fieldAt = ({ d, w, h }, x, y) => {
  x = clamp(x, 0, w - 1.001); y = clamp(y, 0, h - 1.001); const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, q = j * w + i; return (d[q] * (1 - a) + d[q + 1] * a) * (1 - b) + (d[q + w] * (1 - a) + d[q + w + 1] * a) * b;
};

// The same for the land's own grid. Only the sea has beaches: water that reaches the edge of the map, or a hundredth of it. Lakes do not.
export function seaShore(hm, cols, rows, sea) {
  const N = cols * rows, body = new Uint8Array(N), wet = (q) => hm[(q / cols) | 0][q % cols] <= sea; // 1: a lake, 2: the sea
  for (let s = 0; s < N; s++) {
    if (body[s] || !wet(s)) continue; const list = [s]; let open = false; body[s] = 1;
    for (let n = 0; n < list.length; n++) { const q = list[n], i = q % cols, j = (q / cols) | 0; if (!i || !j || i === cols - 1 || j === rows - 1) open = true; for (const p of [i ? q - 1 : -1, i < cols - 1 ? q + 1 : -1, j ? q - cols : -1, j < rows - 1 ? q + cols : -1]) if (p >= 0 && !body[p] && wet(p)) { body[p] = 1; list.push(p); } }
    if (open || list.length > N * 0.01) for (const q of list) body[q] = 2;
  }
  return shoreField(cols, rows, (q) => hm[(q / cols) | 0][q % cols] - sea, (x, y) => { const a = Math.floor(y) * cols + Math.floor(x), b = Math.min(N - 1, Math.ceil(y) * cols + Math.ceil(x)); return body[a] === 2 || body[b] === 2; });
}

// The beach on a spot: [r, g, b, how much of the ground it covers], or null.
//   d: from the shore · wide: how wide the beach is · grain: how large one dot of the picture is (all in the same measure) · mx, my: the spot on the map
export function beachDot({ gravel, at }, d, wide, grain, mx, my) {
  const drawn = Math.max(wide, grain * 1.5); if (d > drawn * 1.3) return null; // (from far off: as thin as can still be seen)
  const u = at[0] + mx * at[2], v = at[1] + my * at[2], edge = drawn * (0.86 + 0.14 * soft(mx * 1.7 + 4, my * 1.7)), a = 1 - smooth(edge - Math.max(drawn * 0.16, grain * 0.7), edge + Math.max(drawn * 0.05, grain * 0.5), d); if (a <= 0) return null;
  const stones = gravel >= 1 ? 1 : gravel <= 0 ? 0 : smooth(-0.05, 0.05, gravel * 0.62 + 0.19 - (soft(u * 0.045 + 7, v * 0.045 + 3) * 0.7 + soft(u * 0.13, v * 0.13 + 9) * 0.3));
  const k = 1 + (soft(u * 3.1, v * 3.1) - 0.5) * 0.1 + (hash(mx * 97.3, my * 89.1) - 0.5) * (0.05 + stones * 0.2), damp = wide > grain * 4 ? 1 - 0.2 * (1 - smooth(0, wide * 0.16, d)) : 1, c = [219, 201, 154], g = [146, 142, 134];
  return [...c.map((q, i) => (q + (g[i] - q) * stones) * k * damp), a];
}
