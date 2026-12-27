// Reading the shape of a coast: where the sea is held by the land (gulfs, bays and coves), squeezed between two lands
// (straits), where the land reaches out (peninsulas and capes) or narrows between two lands (an isthmus), and where
// islands lie together (archipelagos).
//
// It works like rolling a ball along the shore. A ball rolling out at sea can't get into a bay: what it can't reach is
// a pocket. One opening to the pocket makes it a bay, two make it a passage. The same from the land's side finds
// what sticks out (one neck) and what joins (two necks). Big balls find the big shapes, small ones the small.

export const COAST_KINDS = {
  gulf: { name: 'Gulf', sea: true, hint: 'a large part of the sea with land round it' },
  bay: { name: 'Bay', sea: true, hint: 'sea partly held by the land' },
  cove: { name: 'Cove', sea: true, hint: 'a small, sheltered bay' },
  strait: { name: 'Strait', sea: true, hint: 'a narrow passage between two lands' },
  peninsula: { name: 'Peninsula', hint: 'a large arm of land in the sea' },
  cape: { name: 'Cape', hint: 'a point of land in the sea' },
  isthmus: { name: 'Isthmus', hint: 'a narrow strip joining two lands' },
  archipelago: { name: 'Archipelago', sea: true, hint: 'islands lying together' },
};

const FAR = 1e12;
// the squared distance of every cell to the nearest marked one (Felzenszwalb's way: along the columns, then the rows)
function distances(mark, w, h) {
  const d = new Float64Array(w * h), n = Math.max(w, h), f = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
  for (let i = 0; i < d.length; i++) d[i] = mark[i] ? 0 : FAR;
  const line = (at, step, len) => {
    for (let q = 0; q < len; q++) f[q] = d[at + q * step];
    let k = 0; v[0] = 0; z[0] = -Infinity; z[1] = Infinity;
    for (let q = 1; q < len; q++) {
      let s = (f[q] + q * q - f[v[k]] - v[k] * v[k]) / (2 * q - 2 * v[k]);
      while (k > 0 && s <= z[k]) { k--; s = (f[q] + q * q - f[v[k]] - v[k] * v[k]) / (2 * q - 2 * v[k]); }
      if (s <= z[k]) { v[0] = q; z[1] = Infinity; k = 0; continue; }
      k++; v[k] = q; z[k] = s; z[k + 1] = Infinity;
    }
    k = 0; for (let q = 0; q < len; q++) { while (z[k + 1] < q) k++; d[at + q * step] = (q - v[k]) ** 2 + f[v[k]]; }
  };
  for (let x = 0; x < w; x++) line(x, w, h);
  for (let y = 0; y < h; y++) line(y * w, 1, w);
  return d;
}

// the separate patches of a mask: { of: which patch each cell is in (0: none), list: [{ id, cells, edge }] }
function patches(mask, w, h, wide = false) {
  const of = new Int32Array(w * h), list = [], stack = [];
  for (let s = 0; s < mask.length; s++) {
    if (!mask[s] || of[s]) continue;
    const p = { id: list.length + 1, cells: [], edge: false }; list.push(p); of[s] = p.id; stack.push(s);
    while (stack.length) {
      const i = stack.pop(), x = i % w, y = (i / w) | 0; p.cells.push(i); if (!x || !y || x === w - 1 || y === h - 1) p.edge = true;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if ((!dx && !dy) || (!wide && dx && dy)) continue; const a = x + dx, b = y + dy; if (a < 0 || b < 0 || a >= w || b >= h) continue;
        const j = b * w + a; if (mask[j] && !of[j]) { of[j] = p.id; stack.push(j); }
      }
    }
  }
  return { of, list };
}

// What a ball of radius r can't reach within `space`
function pockets(space, r, w, h) {
  const shut = new Uint8Array(w * h); for (let i = 0; i < shut.length; i++) shut[i] = space[i] ? 0 : 1;
  const d = distances(shut, w, h), core = new Uint8Array(w * h); let any = false;
  for (let i = 0; i < core.length; i++) if (d[i] > r * r) { core[i] = 1; any = true; }
  const out = new Uint8Array(w * h); if (!any) return { out, reached: out };
  const back = distances(core, w, h), reached = new Uint8Array(w * h);
  for (let i = 0; i < out.length; i++) if (space[i]) { if (back[i] > (r + 0.75) ** 2) out[i] = 1; else reached[i] = 1; }
  return { out, reached };
}

// Where a pocket opens on the space around it: its cells beside `reached` (or at the edge of the map), grouped, widest first
function mouthsOf(p, reached, w, h) {
  const door = new Uint8Array(w * h);
  for (const i of p.cells) {
    const x = i % w, y = (i / w) | 0; if (!x || !y || x === w - 1 || y === h - 1) { door[i] = 1; continue; }
    if (reached[i - 1] || reached[i + 1] || reached[i - w] || reached[i + w]) door[i] = 1;
  }
  return patches(door, w, h, true).list.map((m) => {
    let far = 0; const a = m.cells[0], reach = (q) => { let best = q, most = -1; for (const c of m.cells) { const l = Math.hypot((c % w) - (q % w), ((c / w) | 0) - ((q / w) | 0)); if (l > most) { most = l; best = c; } } far = most; return best; };
    reach(reach(a)); let x = 0, y = 0; for (const c of m.cells) { x += c % w; y += (c / w) | 0; } x /= m.cells.length; y /= m.cells.length;
    let mid = a, near = Infinity; for (const c of m.cells) { const l = Math.hypot((c % w) - x, ((c / w) | 0) - y); if (l < near) { near = l; mid = c; } }
    return { width: far + 1, mid, cells: m.cells };
  }).sort((a, b) => b.width - a.width);
}

// The way through a patch from one cell to another, keeping to its middle (depth: squared distance to its shore)
function wayThrough(p, of, from, to, depth, w, h) {
  const cost = new Map([[from, 0]]), was = new Map(), heap = [[0, from]], done = new Set();
  const push = (q) => { heap.push(q); let i = heap.length - 1; while (i) { const u = (i - 1) >> 1; if (heap[u][0] <= heap[i][0]) break; [heap[u], heap[i]] = [heap[i], heap[u]]; i = u; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { let c = i * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[i][0] <= heap[c][0]) break; [heap[c], heap[i]] = [heap[i], heap[c]]; i = c; } } return top; };
  while (heap.length) {
    const [c, i] = pop(); if (done.has(i)) continue; done.add(i); if (i === to) break; const x = i % w, y = (i / w) | 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue; const a = x + dx, b = y + dy; if (a < 0 || b < 0 || a >= w || b >= h) continue; const j = b * w + a; if (of[j] !== p.id) continue;
      const n = c + Math.hypot(dx, dy) * (1 + 24 / Math.max(1, depth[j])); if (n < (cost.get(j) ?? Infinity)) { cost.set(j, n); was.set(j, i); push([n, j]); }
    }
  }
  if (!cost.has(to)) return []; const out = [to]; while (out[0] !== from) out.unshift(was.get(out[0])); return out;
}

const lengthOf = (pts) => pts.reduce((s, q, i) => s + (i ? Math.hypot(q[0] - pts[i - 1][0], q[1] - pts[i - 1][1]) : 0), 0);
// `n` points evenly along a line, evened out
function thin(pts, n) {
  if (pts.length < 2) return pts; const all = lengthOf(pts), out = []; let k = 1, gone = 0;
  for (let i = 0; i < n; i++) { const want = (all * i) / (n - 1); while (k < pts.length - 1 && gone + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]) < want) { gone += Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]); k++; } const l = Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]) || 1, t = Math.max(0, Math.min(1, (want - gone) / l)); out.push([pts[k - 1][0] + (pts[k][0] - pts[k - 1][0]) * t, pts[k - 1][1] + (pts[k][1] - pts[k - 1][1]) * t]); }
  return out.map((q, i) => (i && i < n - 1 ? [(out[i - 1][0] + q[0] * 2 + out[i + 1][0]) / 4, (out[i - 1][1] + q[1] * 2 + out[i + 1][1]) / 4] : q));
}
// A line lengthwise through some cells, bending with them. Shapes about as wide as they are long are read straight across.
function spine(cells, w) {
  let mx = 0, my = 0; for (const c of cells) { mx += c % w; my += (c / w) | 0; } mx /= cells.length; my /= cells.length;
  let xx = 0, yy = 0, xy = 0; for (const c of cells) { const a = (c % w) - mx, b = ((c / w) | 0) - my; xx += a * a; yy += b * b; xy += a * b; }
  const turn = Math.atan2(2 * xy, xx - yy) / 2, mean = (xx + yy) / 2, off = Math.hypot((xx - yy) / 2, xy), long = Math.sqrt((mean + off) / Math.max(1e-6, mean - off));
  const a = long > 1.35 ? turn : 0, c = Math.cos(a), s = Math.sin(a), along = cells.map((i) => { const x = (i % w) - mx, y = ((i / w) | 0) - my; return [x * c + y * s, y * c - x * s]; });
  let lo = Infinity, hi = -Infinity; for (const [u] of along) { if (u < lo) lo = u; if (u > hi) hi = u; }
  const N = 5, sums = Array.from({ length: N }, () => [0, 0]), wide = Math.max(1, hi - lo);
  for (const [u, v] of along) { const q = sums[Math.min(N - 1, Math.floor(((u - lo) / wide) * N))]; q[0] += v; q[1]++; }
  const mids = sums.map(([v, n]) => (n ? v / n : 0)), pts = mids.map((v, i) => { const u = lo + ((i + 0.5) / N) * wide, k = long > 1.35 ? 1 : 0.35, q = v * k; return [mx + u * c - q * s, my + u * s + q * c]; });
  return { mid: [mx, my], pts: thin(pts, 5), wide };
}

/**
 * terrain: { heightmap, cols, rows } · W, H: the map's size in its own units
 * → [{ id, kind, x, y, line: [[x, y] × 5], size, area }], the largest first; all in map units
 *   (size: how far across it is; line: where its name can run, left to right)
 */
export function findCoastShapes({ terrain, seaLevel, W, H, most = 40 }) {
  const { heightmap: hm, cols, rows } = terrain, k = Math.max(1, Math.max(cols, rows) / 260), iw = Math.max(8, Math.round(cols / k)), ih = Math.max(8, Math.round(rows / k));
  // beyond the edge of the map its sea and its land simply go on, or the edge itself would look like a coast
  const pad = Math.ceil(Math.max(iw, ih) * 0.22), w = iw + pad * 2, h = ih + pad * 2, inside = (i) => { const x = (i % w) - pad, y = ((i / w) | 0) - pad; return x >= 0 && y >= 0 && x < iw && y < ih; }, within = (v, n) => Math.max(0, Math.min(n - 1, v - pad));
  const at = (x, y) => hm[Math.round((within(y, ih) / (ih - 1)) * (rows - 1))][Math.round((within(x, iw) / (iw - 1)) * (cols - 1))];
  const dry = new Uint8Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) dry[y * w + x] = at(x, y) > seaLevel ? 1 : 0;
  // the open sea reaches the edge of the map; lakes count as land, and so do puddles along the shore
  const wet = new Uint8Array(w * h), water = patches(dry.map((v) => 1 - v), w, h); for (const p of water.list) if (p.edge) for (const i of p.cells) wet[i] = 1;
  const land = wet.map((v) => 1 - v), lands = patches(land, w, h, true), sizes = lands.list.map((p) => p.cells.reduce((n, i) => n + inside(i), 0)), total = sizes.reduce((s, n) => s + n, 0);
  if (total < 30 || total > iw * ih * 0.985) return [];
  const main = Math.max(...sizes), S = Math.sqrt(main), found = [], taken = [];
  const toMap = ([x, y]) => [((x - pad) / (iw - 1)) * W, ((y - pad) / (ih - 1)) * H], unit = (W / (iw - 1) + H / (ih - 1)) / 2;
  const landDeep = distances(wet, w, h), seaDeep = distances(land, w, h);
  const add = (kind, cells, line, size) => {
    const { mid } = spine(cells, w); let pts = line.map(toMap); if (pts[0][0] > pts[pts.length - 1][0]) pts = pts.reverse(); const [x, y] = pts[2] || toMap(mid);
    found.push({ kind, x, y, line: pts, size: size * unit, area: cells.length * unit * unit });
  };
  // mostly the same ground as something found already, or a good part of it (a cove at the head of a gulf is its own)
  const known = (cells, side) => taken.some((t) => { if (t.side !== side) return false; let n = 0; for (const i of cells) if (t.set.has(i)) n++; return n > cells.length * 0.3 && cells.length > t.set.size * 0.12; });
  const keep = (cells, side) => taken.push({ side, set: new Set(cells) });

  for (const share of [0.3, 0.2, 0.13, 0.085, 0.055, 0.035]) {
    const r = share * S; if (r < 1.6) break; if (r > pad - 2) continue;
    for (const side of ['sea', 'land']) {
      const space = side === 'sea' ? wet : land, deep = side === 'sea' ? seaDeep : landDeep, { out, reached } = pockets(space, r, w, h), cut = patches(out, w, h);
      const cores = side === 'land' ? patches(reached, w, h, true) : null;
      for (const p of cut.list) {
        const n = p.cells.length; if (n < Math.max(7, r * r * 0.35) || known(p.cells, side) || p.cells.reduce((s, i) => s + inside(i), 0) < n * 0.75) continue;
        const mouths = mouthsOf(p, reached, w, h).filter((m) => m.width > 1.5); if (!mouths.length) continue; // (nothing opens on it: an island too small for the ball)
        const [a, b] = mouths, across = Math.sqrt(n);
        if (b && b.width > a.width * 0.35) { // a passage
          if (mouths.length > 2 && mouths[2].width > a.width * 0.5) continue;
          const way = wayThrough(p, cut.of, a.mid, b.mid, deep, w, h); if (way.length < 4) continue;
          const pts = way.map((i) => [i % w, (i / w) | 0]), long = lengthOf(pts), narrow = 2 * Math.sqrt(Math.min(...way.map((i) => deep[i])));
          if (long < narrow * 0.9 || narrow > S * 0.3) continue;
          const beside = new Map(); for (const i of p.cells) { const x = i % w, y = (i / w) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = x + dx, v = y + dy; if (u < 0 || v < 0 || u >= w || v >= h) continue; const id = side === 'sea' ? lands.of[v * w + u] : cores.of[v * w + u]; if (id) beside.set(id, (beside.get(id) || 0) + 1); } }
          const both = [...beside.keys()].map((id) => (side === 'sea' ? lands : cores).list[id - 1].cells.length).sort((q, s) => s - q);
          if (both.length < 2 || both[1] < Math.max(20, main * (side === 'sea' ? 0.012 : 0.04))) continue;
          keep(p.cells, side); add(side === 'sea' ? 'strait' : 'isthmus', p.cells, thin(pts, 5), long);
        } else { // as deep as half a circle on its opening would be, or near it: that is what makes a bay a bay
          if (a.width > 2 && n < 0.62 * (Math.PI / 8) * a.width * a.width) continue; if (a.cells.some((i) => { const x = i % w, y = (i / w) | 0; return !x || !y || x === w - 1 || y === h - 1; }) && side === 'land') continue;
          const line = spine(p.cells, w), size = across / S;
          const kind = side === 'sea' ? (size > 0.24 ? 'gulf' : size > 0.1 ? 'bay' : 'cove') : size > 0.2 ? 'peninsula' : 'cape';
          keep(p.cells, side); add(kind, p.cells, line.pts, Math.max(across, line.wide));
        }
      }
    }
  }
  // islands lying together
  const isles = lands.list.filter((p) => p.cells.length < main * 0.12 && p.cells.length >= 2 && !p.edge).map((p) => ({ p, ...spine(p.cells, w), r: Math.sqrt(p.cells.length / Math.PI) })), group = isles.map((_, i) => i), root = (i) => (group[i] === i ? i : (group[i] = root(group[i])));
  const reach = Math.max(5, Math.min(S * 0.16, Math.max(iw, ih) * 0.09));
  isles.forEach((a, i) => isles.forEach((b, j) => { if (j > i && Math.hypot(a.mid[0] - b.mid[0], a.mid[1] - b.mid[1]) - a.r - b.r < reach) group[root(i)] = root(j); }));
  const groups = new Map(); isles.forEach((a, i) => { const g = root(i); if (!groups.has(g)) groups.set(g, []); groups.get(g).push(a); });
  for (const g of groups.values()) if (g.length >= 4) { const cells = g.flatMap((q) => q.p.cells), line = spine(cells, w); add('archipelago', cells, line.pts, line.wide); }

  // a fair share of every kind, the largest of each first
  const least = W / 40, by = new Map(); found.filter((f) => f.size >= least).sort((a, b) => b.area - a.area).forEach((f) => { if (!by.has(f.kind)) by.set(f.kind, []); by.get(f.kind).push(f); });
  const out = []; for (let i = 0; out.length < most && [...by.values()].some((l) => l[i]); i++) for (const l of by.values()) if (l[i] && out.length < most) out.push(l[i]);
  return out.sort((a, b) => b.area - a.area).map((f) => ({ ...f, id: `${f.kind}-${Math.round(f.x)}-${Math.round(f.y)}` }));
}

// ── names ──
const HEADS = ['Al', 'Ar', 'Bel', 'Bran', 'Cal', 'Cor', 'Dun', 'El', 'Fen', 'Gal', 'Har', 'Il', 'Kel', 'Lor', 'Mar', 'Mor', 'Nar', 'Or', 'Per', 'Quel', 'Ros', 'Sel', 'Tal', 'Thal', 'Ul', 'Val', 'Vor', 'Wen', 'Yr', 'Zan'];
const MIDS = ['a', 'e', 'i', 'o', 'ae', 'an', 'en', 'ir', 'or', 'ad', 'eth', 'il'];
const TAILS = ['dor', 'dran', 'duin', 'lan', 'las', 'mere', 'mir', 'nor', 'rath', 'ren', 'rin', 'ros', 'sar', 'th', 'this', 'thor', 'var', 'wyn'];
const TELLING = { sea: ['Quiet', 'Drowned', 'Silver', 'Broken', 'Gull', 'Amber', 'Lantern', 'Mist', 'Storm', 'Pearl', 'Whale', 'Winter'], land: ['Raven', 'Iron', 'Broken', 'Watcher’s', 'Storm', 'Gull', 'Long', 'Widow’s', 'Red', 'Last', 'Wolf', 'Lantern'] };
const FORMS = {
  gulf: [(n) => `Gulf of ${n}`, (n) => `${n} Gulf`], bay: [(n) => `${n} Bay`, (n) => `Bay of ${n}`], cove: [(n) => `${n} Cove`], strait: [(n) => `Strait of ${n}`, (n) => `${n} Strait`],
  peninsula: [(n) => `${n} Peninsula`], cape: [(n) => `Cape ${n}`, (n) => `${n} Point`], isthmus: [(n) => `Isthmus of ${n}`], archipelago: [(n) => `${n} Isles`, (n) => `${n} Archipelago`],
};
const TELLING_FORM = { gulf: 'Gulf', bay: 'Bay', cove: 'Cove', strait: 'Strait', peninsula: 'Peninsula', cape: 'Point', isthmus: 'Neck', archipelago: 'Isles' };
const COASTAL = /\b(bay|cove|gulf|strait|sound|cape|point|peninsula|isthmus|neck|isles?|islands?|archipelago|sea|ocean|lake|river|quay|harbou?r|port)\b/i; // (no Cape Something Bay)
/** A name for a shape. near: names of places close by, which it may take · used: names already on the map */
export function coastName(kind, { near = [], used = new Set(), random = Math.random } = {}) {
  const one = (l) => l[Math.floor(random() * l.length)], had = (n) => used.has(n.toLowerCase());
  for (let i = 0; i < 40; i++) {
    const roll = random(), side = COAST_KINDS[kind].sea ? 'sea' : 'land', close = near.filter((n) => n.length < 18 && n.split(' ').length < 3 && !COASTAL.test(n)); let name;
    if (close.length && roll < 0.4 && i < 8) name = one(FORMS[kind])(one(close)); else if (roll < 0.62) name = `${one(TELLING[side])} ${TELLING_FORM[kind]}`; else name = one(FORMS[kind])(one(HEADS) + (random() < 0.45 ? one(MIDS) : '') + one(TAILS));
    if (!had(name)) return name;
  }
  return one(FORMS[kind])(one(HEADS) + one(MIDS) + one(TAILS));
}

/** The label for a shape: a curved line, and letters small enough to fit it. */
export function coastLabel(shape, text, { W = 800 } = {}) {
  const long = lengthOf(shape.line), most = W / 28, least = W / 75, spacing = COAST_KINDS[shape.kind].sea ? 0.14 : 0.06, per = Math.max(1, text.length) * (0.6 + spacing), size = Math.max(least, Math.min(most, (long * 1.05) / per)), need = size * per * 1.1; let line = shape.line;
  if (need > long) { // the shape is shorter than its name: the line runs on past both ends, more and more level
    const [a, b] = [line[0], line[line.length - 1]], dx = b[0] - a[0], dy = (b[1] - a[1]) * Math.min(1, long / need + 0.15), l = Math.hypot(dx, dy) || 1, half = need / 2, [x, y] = [shape.x, shape.y], bend = Math.max(-0.12, Math.min(0.12, (line[2][1] - (a[1] + b[1]) / 2) / (long || 1)));
    line = [-1, -0.5, 0, 0.5, 1].map((t) => [x + (dx / l) * half * t, y + (dy / l) * half * t - bend * need * t * t]);
  }
  const r = (v) => Math.round(v * 10) / 10; return { text, x: r(shape.x), y: r(shape.y), size: r(size), spacing, path: JSON.stringify(line.map((q) => q.map(r))) };
}

/** Whether a shape has a name on the map already: a label running through its middle. */
export const alreadyNamed = (shape, labels) => labels.some((l) => { const pts = (() => { try { const p = JSON.parse(l.path || '[]'); return p.length ? p : [[l.x, l.y]]; } catch { return [[l.x, l.y]]; } })(), mid = pts[pts.length >> 1], near = Math.max(8, shape.size * 0.3); return Math.hypot((l.x ?? mid[0]) - shape.x, (l.y ?? mid[1]) - shape.y) < near || Math.hypot(mid[0] - shape.x, mid[1] - shape.y) < near; });
