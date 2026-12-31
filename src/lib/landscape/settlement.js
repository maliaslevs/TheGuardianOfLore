import * as THREE from 'three';
import { composeGround, createGroundLayers, fillBase, paintAll } from '@/lib/town/ground';
import { drawStampOnMap, findAsset } from '@/lib/town/assets';
import { ROOFS } from '@/lib/town/drawBuildings';
import { parseTownDoc, townEdge } from '@/lib/town/townDoc';
import { groundStrokes } from '@/lib/town/streets';
import { buildWall, wallOf } from '@/lib/town/townWall';
import { rng } from '@/lib/town/textures';
import { sunward } from './plantKit';
import { PLANTS } from './plants';
import { WHAT, yearly } from './yearLook';
import { FINE_BUILD, finePen } from './townFine';
import { TOWN_BOATS, as, bare, createMarks } from './parts';
import { AMBER, SEA_BUILD, SEA_SMALL, seaFine, SEA_WILD, seaFor, styleOf } from './seaTown';

// A town map as a place you can stand on the land: every house, tower, tree and
// lane drawn on it, in 3D and at its true size. Lengths are metres about the
// middle of what is drawn; north is −z, as on the map.
export const TOWN_M = 0.25; // metres in one unit of a town map: a cottage is about 11 m long
export const SETTLEMENTS = ['city', 'town', 'hamlet'];
export const TOWN_COLOURS = { wall: '#e0d3b8', roof: '#a5553c' };

export const PLASTER = ['#e6dcc6', '#dccdae', '#d6c4a4', '#e3d5bd', '#cfc0a5'], STONE = '#a39c90', DARK = '#3a3631', WOOD = '#6d4d31', PANE = '#4c5560', DOOR = '#5a3c26', OPENING = as(null, DARK); // (a doorway with nothing in it)
// which part of a house each colour of its trim is (see parts.js), and what stands about a town that is no house
const PART_OF = new Map([...[WOOD, DOOR, '#e6dcc8', '#3c2718', '#8a6a45', '#9b7040', '#a5552f', '#2f6f73', '#2f5a57', '#7d2f20', '#3f7a4a'].map((c) => [c, as('wood', c)]), ...[PANE, DARK, '#e9c46a'].map((c) => [c, as('glass', c)]), ...[STONE, '#8a8178', '#9a9186'].map((c) => [c, as('stone', c)]), ['#eee5cf', as('sail', '#eee5cf')]]), LAMPLIT = as('glass', AMBER);
const LOOSE = new Set(['boat', 'fence', 'crates', 'campfire', 'bush', 'rock', 'boulders', 'mountain', 'bridge', 'seatreasure', 'pearllamp', 'bubblespring']);
const TAU = Math.PI * 2;

// A place with nothing drawn on it yet stands as a plain one of its kind.
export function standIn(kind, seed) {
  const r = rng(`${seed}-place`), doc = { v: 2, base: 'grass', seed, strokes: [], stamps: [] }, cx = 400, cy = 300;
  const [reach, most, size] = { hamlet: [125, 11, 44], town: [215, 44, 44], city: [285, 120, 38] }[kind] || [215, 44, 44];
  const lane = kind === 'city' ? 'cobble' : 'dirt', tilt = r() * 0.6 - 0.3, wide = kind === 'hamlet' ? 16 : 22, lines = [];
  const road = (pts, s = wide) => { lines.push(pts); doc.strokes.push({ t: lane, h: 0.6, s, p: pts.flat().map(Math.round) }); };
  for (let i = 0; i < (kind === 'hamlet' ? 1 : 2); i++) { const a = tilt + (i * Math.PI) / 2, bend = (r() - 0.5) * 40; road([-1, -0.4, 0, 0.4, 1].map((k) => [cx + Math.cos(a) * reach * k * 1.05 - Math.sin(a) * bend * (1 - k * k), cy + Math.sin(a) * reach * k * 1.05 + Math.cos(a) * bend * (1 - k * k)])); }
  if (kind !== 'hamlet') for (const k of kind === 'city' ? [0.38, 0.72] : [0.55]) road(Array.from({ length: 25 }, (_, i) => [cx + Math.cos((i / 24) * TAU) * reach * k, cy + Math.sin((i / 24) * TAU) * reach * k * 0.92]), wide * 0.8);
  if (kind !== 'hamlet') doc.strokes.push({ t: 'cobble', h: 0.7, s: kind === 'city' ? 96 : 70, p: [cx, cy] });
  let id = 0; const put = (stampId, x, y, s, rot = 0) => doc.stamps.push({ id: ++id, stampId, x, y, size: s, rot, seed: `${seed}${id}`, variant: Math.floor(r() * 4) });
  const near = (x, y) => { let best = [1e9, 0]; for (const l of lines) for (let i = 1; i < l.length; i++) { const [ax, ay] = l[i - 1], [bx, by] = l[i], dx = bx - ax, dy = by - ay, k = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))), d = Math.hypot(x - ax - dx * k, y - ay - dy * k); if (d < best[0]) best = [d, Math.atan2(dy, dx)]; } return best; };
  put('well', cx, cy, 20); if (kind === 'city') { put('castle', cx + reach * 0.5, cy - reach * 0.32, 104); put('temple', cx - reach * 0.2, cy + reach * 0.2, 62, tilt); } if (kind === 'town') put('manor', cx + 62, cy - 58, 66, tilt);
  for (let i = 0, n = 0; i < 2400 && n < most; i++) {
    const k = Math.sqrt((i + 0.5) / 2400), a = i * 2.39996, x = cx + Math.cos(a) * reach * k * 0.97, y = cy + Math.sin(a) * reach * k * 0.9, [d, turn] = near(x, y), s = size * (0.85 + r() * 0.3);
    if (d < wide * 0.5 + s * 0.36 || d > (kind === 'city' ? 70 : 52) || Math.hypot(x - cx, y - cy) < 52 || doc.stamps.some((q) => Math.hypot(q.x - x, q.y - y) < (q.size + s) * 0.48)) continue;
    put(n % 11 === 4 ? 'tavern' : n % 7 === 3 ? 'longhouse' : 'house', x, y, n % 11 === 4 ? s * 1.25 : s, turn); n++;
  }
  for (let i = 0; i < (kind === 'city' ? 26 : 18); i++) { const a = r() * TAU, k = 0.3 + r() * 0.75, x = cx + Math.cos(a) * reach * k, y = cy + Math.sin(a) * reach * k * 0.92; if (near(x, y)[0] > 20 && !doc.stamps.some((q) => Math.hypot(q.x - x, q.y - y) < q.size * 0.6 + 12)) put('tree', x, y, 26 + r() * 12); }
  if (kind === 'city') doc.ring = { x: cx, y: cy, rx: reach * 1.06, ry: reach * 1.0, gates: [0, 1, 2, 3].map((i) => tilt + (i * Math.PI) / 2) };
  return doc;
}

// `within`: places standing in it already, [{ x, y, r }] in map units: a house drawn on the same spot makes way
// `sea`: it lies under the sea, and is built the way they build there ('auto' or a key of SEA_STYLES)
// `fine`: only its shapes, as they are drawn while the eye is near (see townFine.js and buildings.js)
export function settlementModel(map, kind = 'town', within = [], sea = null, fine = false) {
  let doc = parseTownDoc(map.canvas_data, map.seed || map.id); const known = doc.stamps.filter((s) => s.stampId !== 'label' && findAsset(s.stampId)), marked = townEdge(map), drawn = known.length > 0 || doc.strokes.length > 0 || !!doc.streets?.length || !!marked;
  if (!drawn) { const bare = doc.wall?.kind === 'none'; doc = { ...standIn(kind, map.seed || map.id || 'town'), base: doc.base }; if (bare && doc.ring) doc.ring.bare = true; } else doc = { ...doc, stamps: known };
  const strokes = groundStrokes(doc), way = sea && styleOf(sea, kind); if (way) doc = { ...doc, stamps: doc.stamps.flatMap((q) => { const id = seaFor(q.stampId, way, rng(`${q.seed || q.id}-sea`)); return id ? [{ ...q, stampId: id }] : []; }) };
  const W = map.width || 800, H = map.height || 600; let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const spread = (x, y, r) => { x0 = Math.min(x0, x - r); y0 = Math.min(y0, y - r); x1 = Math.max(x1, x + r); y1 = Math.max(y1, y + r); };
  const base = way ? 'grass' : doc.base; // (the sea bed is its ground)
  if (marked) marked.edge.forEach(([x, y]) => spread(x, y, 8)); else if (base !== 'grass') { x0 = y0 = 0; x1 = W; y1 = H; } doc.stamps.forEach((s) => spread(s.x, s.y, s.size * 0.6)); strokes.forEach((s) => { for (let i = 0; i + 1 < s.p.length; i += 2) spread(s.p[i], s.p[i + 1], s.s / 2); }); if (doc.ring) spread(doc.ring.x, doc.ring.y, doc.ring.rx + 8); within.forEach((q) => spread(q.x, q.y, q.r)); if (way) { const [gx, gy] = [(x1 - x0) * 0.1, (y1 - y0) * 0.1]; x0 -= gx; x1 += gx; y0 -= gy; y1 += gy; }
  if (marked) { const [ax, ay] = marked.at, w = Math.max(ax - x0, x1 - ax), h = Math.max(ay - y0, y1 - ay); x0 = ax - w; x1 = ax + w; y0 = ay - h; y1 = ay + h; } // (its middle stays where it is)
  else { x0 = Math.max(0, x0); y0 = Math.max(0, y0); x1 = Math.min(W, x1); y1 = Math.min(H, y1); if (x1 - x0 < 60) { const m = (x0 + x1) / 2; x0 = m - 30; x1 = m + 30; } if (y1 - y0 < 60) { const m = (y0 + y1) / 2; y0 = m - 30; y1 = m + 30; } }
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, M = TOWN_M;

  // ── shapes ── `own`: which thing each corner belongs to, so that each rides on its own bit of ground
  const kinds = ['walls', 'roof', 'trim', ...(sea || doc.stamps.some((q) => SEA_BUILD[q.stampId]) ? ['glass', 'clear'] : [])], lists = () => Object.fromEntries(kinds.map((k) => [k, []])), mass = lists(), tint = lists(), own = lists(), round = lists(), spots = [], green = [], lies = lists(), bent = lists(), grown = doc.stamps.reduce((n, q) => n + ({ tree: 1, pine: 1, bush: 1, forest: 9 }[q.stampId] || 0), 0), leaves = grown < 70 ? 2 : grown < 420 ? 1 : 0; let top = 0; // green: the corners of plants, [which, what, …] (see `yearly` in yearLook) · round: corners whose lie is known, [which, x, y, z]
  const seen = new Map(), marks = createMarks(), rgb = (c) => { let q = seen.get(c); if (!q) { const v = new THREE.Color(bare(c)); q = [v.r, v.g, v.b]; seen.set(c, q); } return q; };
  // draws one thing: (u, v) are across and down it, in parts of its size
  const pen = (s) => {
    const S = s.size * M, c = Math.cos(s.rot || 0), n = Math.sin(s.rot || 0), X = (s.x - cx) * M, Z = (s.y - cy) * M, me = spots.push([X, Z, S * (SEA_SMALL.has(s.stampId) ? 0.16 : 0.4), 0, s.stampId, s.id, s.rot || 0, s.out]) - 1; // (the last three: what it is, for the people who live there; see lib/life/sites.js)
    const built = findAsset(s.stampId)?.layer === 1 && !LOOSE.has(s.stampId), boat = s.stampId === 'boat', note = (to, col, first) => { const q = boat ? to === 'trim' && as(`${TOWN_BOATS}.wood`, bare(col)) : built && (to === 'trim' ? PART_OF.get(col) : to === 'glass' && col === AMBER ? LAMPLIT : null); if (q) marks.note(to, q, mass[to], first); };
    const at = ([u, y, v]) => { top = Math.max(top, y * S); spots[me][3] = Math.max(spots[me][3], y * S); return [X + (u * c - v * n) * S, y * S, Z + (u * n + v * c) * S]; };
    const tri = (to, a, b, d, col, k = 1) => { const q = rgb(col); mass[to].push(...at(a), ...at(b), ...at(d)); for (let i = 0; i < 3; i++) { tint[to].push(q[0] * k, q[1] * k, q[2] * k); own[to].push(me); } note(to, col, mass[to].length / 3 - 3); };
    const face = (to, at3, n3, col, k) => { const o = mass[to].length / 3, [a, b, d] = at3, e = [0, 1, 2].map((i) => b[i] - a[i]), g = [0, 1, 2].map((i) => d[i] - a[i]), m = n3[0], back = (e[1] * g[2] - e[2] * g[1]) * m[0] + (e[2] * g[0] - e[0] * g[2]) * m[1] + (e[0] * g[1] - e[1] * g[0]) * m[2] < 0; tri(to, ...(back ? [a, d, b] : at3), col, k); (back ? [n3[0], n3[2], n3[1]] : n3).forEach(([x, y, z], i) => bent[to].push(o + i, x * c - z * n, y, x * n + z * c)); }; // (n3: how it lies at each corner)
    const quad = (to, a, b, d, e, col, k) => { tri(to, a, b, d, col, k); tri(to, a, d, e, col, k); };
    const P = {
      S, tri, quad, face,
      box(to, u, v, w, d, a, b, col, turn = 0) { const q = Math.cos(turn), z = Math.sin(turn), p = (i, j, y) => [u + (i * w * q - j * d * z) / 2, y, v + (i * w * z + j * d * q) / 2], r = [[-1, -1], [1, -1], [1, 1], [-1, 1]]; r.forEach((e, i) => { const f = r[(i + 1) % 4]; quad(to, p(...e, a), p(...f, a), p(...f, b), p(...e, b), col, i % 2 ? 0.94 : 1); }); quad(to, p(-1, -1, b), p(1, -1, b), p(1, 1, b), p(-1, 1, b), col); },
      round(to, u, v, r, a, b, col, { r2 = r, n: N = 10, lid = true } = {}) { for (let i = 0; i < N; i++) { const p = (i / N) * TAU, q = ((i + 1) / N) * TAU, o = (t, rad, y) => [u + Math.cos(t) * rad, y, v + Math.sin(t) * rad]; if (r2 > 0) quad(to, o(p, r, a), o(q, r, a), o(q, r2, b), o(p, r2, b), col); else tri(to, o(p, r, a), o(q, r, a), [u, b, v], col); if (lid && r2 > 0) tri(to, o(p, r2, b), o(q, r2, b), [u, b, v], col); } },
      dome(to, u, v, r, y, high, col, N = 10) { const R = [[1, 0], [0.87, 0.5], [0.5, 0.87], [0, 1]]; for (let i = 1; i < 4; i++) P.round(to, u, v, r * R[i - 1][0], y + high * R[i - 1][1], y + high * R[i][1], col, { r2: r * R[i][0], n: N, lid: false }); },
      // four walls under a ridged roof; `turn` 1 runs the ridge the other way
      house(u, v, w, d, high, rise, wall, roof, { turn = 0, eave = 0.03, door = true, panes = 2, chimney = false, hip = 0, base = 0 } = {}) {
        const o = (a, y, b) => (turn ? [u - b, y, v + a] : [u + a, y, v + b]), hw = w / 2, hd = d / 2, lo = base || -0.3; const ring = [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]];
        ring.forEach((e, i) => { const f = ring[(i + 1) % 4]; quad('walls', o(e[0], lo, e[1]), o(f[0], lo, f[1]), o(f[0], base + high, f[1]), o(e[0], base + high, e[1]), wall, i % 2 ? 0.95 : 1); });
        if (built && !base && high > 0.1) marks.hint('trim', PART_OF.get(STONE), S * S * 0.5); /* (the stone it stands on is there from close by, see townFine.js) */ const y = base + high, r = y + rise, drop = y - (rise * eave) / hd; if (!hip) for (const s2 of [-1, 1]) tri('walls', o(s2 * hw, y, -hd), o(s2 * hw, y, hd), o(s2 * hw, r, 0), wall, 0.95);
        const e = hw + (hip ? eave : eave * 0.8), g = hw - hip; for (const s2 of [-1, 1]) quad('roof', o(-e, drop, s2 * (hd + eave)), o(e, drop, s2 * (hd + eave)), o(hip ? g : e, r, 0), o(hip ? -g : -e, r, 0), roof, s2 < 0 ? 1.06 : 0.9); if (hip) for (const s2 of [-1, 1]) tri('roof', o(s2 * e, drop, -hd - eave), o(s2 * e, drop, hd + eave), o(s2 * g, r, 0), roof);
        const f = hd + 0.006, pane = (a, b, y0, y1, side, col) => quad('trim', o(a, base + y0, side * f), o(b, base + y0, side * f), o(b, base + y1, side * f), o(a, base + y1, side * f), col); if (door) pane(-0.045, 0.045, 0, high * 0.72, 1, DOOR);
        for (let i = 0; i < panes; i++) { const a = ((i + 0.5) / panes - 0.5) * w * 0.86; for (const side of [-1, 1]) if (side < 0 || !door || Math.abs(a) > 0.1) pane(a - 0.035, a + 0.035, high * 0.38, high * 0.74, side, PANE); }
        if (chimney) P.box('trim', ...((q) => [q[0], q[2]])(o(hw * 0.5, 0, -hd * 0.35)), 0.07, 0.07, y, r + 0.07, '#8a8178');
      },
      plant(shape, u, v, high, made = null) { const g = made || yearly(PLANTS[shape](), shape), p = g.attributes.position, q = g.attributes.color, a = made ? { count: (g.index || p).count, getX: ((o) => (i) => o[i])(sunward(g)) } : g.index, what = g.attributes.yearly, foot = at([u, 0, v]); const N = a ? a.count : p.count, m = made && g.attributes.normal, l = m && new Float32Array(N * 3); if (l) lies.trim.push([mass.trim.length, l]); for (let i = 0; i < N; i++) { const j = a ? a.getX(i) : i, k = what.getX(j); if (l) { const x = m.getX(j), z = m.getZ(j); l[i * 3] = x * c - z * n; l[i * 3 + 1] = m.getY(j); l[i * 3 + 2] = x * n + z * c; } const o = k === WHAT.TWIG ? at([u + what.getY(j) * high, 0, v + what.getZ(j) * high]).map((w, n) => w - foot[n]) : foot; green.push(mass.trim.length / 3, k, o[0], o[2]); mass.trim.push(...at([u + p.getX(j) * high, p.getY(j) * high, v + p.getZ(j) * high])); tint.trim.push(q.getX(j), q.getY(j), q.getZ(j)); own.trim.push(me); } g.dispose(); },
      // any shape at all, smooth as it was made: at (u, y, v), s times its size, turned about x, z and then y
      put(to, g, col, { u = 0, y = 0, v = 0, s: k = 1, rx = 0, ry = 0, rz = 0 } = {}) {
        const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), a = g.attributes.position, b = g.attributes.normal, ix = g.index, N = ix ? ix.count : a.count, q = rgb(col), w = new THREE.Vector3(), first = mass[to].length / 3; for (let i = 0; i < N; i++) { const j = ix ? ix.getX(i) : i; w.fromBufferAttribute(a, j).applyMatrix4(m).multiplyScalar(k); const o = mass[to].length / 3; mass[to].push(...at([u + w.x, y + w.y, v + w.z])); tint[to].push(q[0], q[1], q[2]); own[to].push(me); w.fromBufferAttribute(b, j).applyMatrix4(m); round[to].push([o, w.x * c - w.z * n, w.y, w.x * n + w.z * c]); } note(to, col, first); g.dispose();
      },
      lump(u, v, r, y, col, flatness = 0.8) { P.dome('trim', u, v, r, y - r * 0.1, r * flatness * 1.4, col, 6); },
    }; return fine ? Object.assign({}, P, finePen(P, { S, leaves }), { close: true }) : P;
  };

  const build = {
    ...SEA_BUILD,
    house: (p, r, v) => p.house(0, 0, 1, 0.62, 0.27, 0.27, PLASTER[Math.floor(r() * 5)], ROOFS[v][0], { chimney: true }),
    longhouse: (p, r, v) => p.house(0, 0, 1, 0.4, 0.2, 0.22, PLASTER[Math.floor(r() * 5)], ROOFS[v][0], { panes: 4, chimney: true }),
    tavern: (p, r, v) => { const w = PLASTER[Math.floor(r() * 5)]; p.house(-0.08, -0.12, 0.8, 0.42, 0.32, 0.22, w, ROOFS[v][0], { chimney: true, panes: 4 }); p.house(0.18, 0.12, 0.55, 0.38, 0.3, 0.2, w, ROOFS[v][0], { turn: 1, door: false }); p.box('trim', -0.3, 0.12, 0.16, 0.02, 0.2, 0.28, WOOD); },
    manor: (p, r, v) => { const w = PLASTER[Math.floor(r() * 5)], c = ROOFS[v % 2 ? 1 : 0][0]; p.house(0, -0.12, 1, 0.4, 0.36, 0.2, w, c, { panes: 6, chimney: true }); for (const s of [-1, 1]) p.house(s * 0.36, 0.18, 0.42, 0.26, 0.32, 0.14, w, c, { turn: 1, door: false }); },
    tower: (p, r, v) => { p.round('walls', 0, 0, 0.45, -0.4, 1.7, STONE, { r2: 0.4 }); p.round('walls', 0, 0, 0.47, 1.7, 1.9, STONE); p.round('roof', 0, 0, 0.5, 1.9, 2.75, ROOFS[v % 2 ? 1 : 0][0], { r2: 0 }); for (const a of [0.6, 2.7, 4.8]) p.box('trim', Math.cos(a) * 0.42, Math.sin(a) * 0.42, 0.06, 0.1, 1.05, 1.35, DARK, a); p.box('trim', 0, 0.44, 0.2, 0.05, 0, 0.42, DOOR); },
    castle: (p, r, v) => {
      const c = ROOFS[v % 2 ? 0 : 1][0], t = 0.07, k = 0.5 - t / 2; for (const s of [-1, 1]) { p.box('walls', s * k, 0, t, 0.94, -0.12, 0.26, STONE); p.box('walls', 0, -k, 0.94, t, -0.12, 0.26, STONE); p.box('walls', s * 0.285, k, 0.43, t, -0.12, 0.26, STONE); } p.box('walls', 0, k, 0.14, t, 0.17, 0.32, STONE); p.box('trim', 0, k, 0.14, 0.02, 0, 0.17, DOOR);
      for (let i = -8; i <= 8; i++) for (const s of [-1, 1]) { p.box('walls', s * (0.5 - 0.01), i * 0.052, 0.02, 0.026, 0.26, 0.29, STONE); p.box('walls', i * 0.052, s * (0.5 - 0.01), 0.026, 0.02, 0.26, 0.29, STONE); }
      for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { p.round('walls', x * 0.49, z * 0.49, 0.085, -0.12, 0.42, STONE); p.round('roof', x * 0.49, z * 0.49, 0.105, 0.42, 0.62, c, { r2: 0 }); }
      p.box('walls', -0.08, -0.06, 0.4, 0.36, -0.12, 0.44, STONE); p.house(-0.08, -0.06, 0.38, 0.34, 0.02, 0.15, STONE, ROOFS[1][0], { door: false, panes: 0, eave: 0.01, base: 0.44 }); p.round('walls', 0.14, -0.2, 0.06, 0, 0.62, STONE); p.round('roof', 0.14, -0.2, 0.078, 0.62, 0.8, c, { r2: 0 }); p.box('trim', -0.08, 0.125, 0.07, 0.01, 0, 0.12, DOOR);
      for (const x of [-0.2, -0.08, 0.04]) for (const y of [0.2, 0.32]) p.box('trim', x, 0.125, 0.025, 0.006, y, y + 0.06, DARK);
    },
    windmill: (p, r) => { p.round('walls', 0, 0, 0.22, -0.2, 0.62, '#d8d0c0', { r2: 0.15 }); p.dome('roof', 0, 0, 0.17, 0.62, 0.14, ROOFS[3][0]); const a = r() * 1.5; for (let i = 0; i < 4; i++) { const q = a + (i * Math.PI) / 2, c = Math.cos(q), s = Math.sin(q), n = 0.055, o = (l, w) => [c * l - s * w, 0.62 + s * l + c * w, 0.2]; p.quad('trim', o(0.04, -n), o(0.46, -n), o(0.46, n), o(0.04, n), '#eee5cf'); } p.box('trim', 0, 0.18, 0.03, 0.06, 0.6, 0.64, WOOD); p.box('trim', 0, 0.21, 0.09, 0.02, 0, 0.18, DOOR); },
    stall: (p, r, v) => { const c = ['#c0392b', '#2e6da4', '#2f7d4a'][v % 3]; for (const x of [-0.42, 0.42]) for (const z of [-0.24, 0.24]) p.box('trim', x, z, 0.03, 0.03, -0.1, 0.5, WOOD); p.box('trim', 0, 0, 0.8, 0.34, -0.1, 0.22, '#9b7040'); for (let i = 0; i < 6; i++) { const a = -0.46 + (i * 0.92) / 6; for (const s of [-1, 1]) p.quad('roof', [a, 0.46, s * 0.3], [a + 0.154, 0.46, s * 0.3], [a + 0.154, 0.62, 0], [a, 0.62, 0], i % 2 ? '#f1e6cf' : c); } },
    well: (p) => { p.round('walls', 0, 0, 0.4, -0.2, 0.3, STONE); p.round('trim', 0, 0, 0.28, 0.29, 0.31, '#22394a'); for (const s of [-1, 1]) p.box('trim', s * 0.36, 0, 0.06, 0.06, 0.2, 0.95, WOOD); p.house(0, 0, 0.9, 0.6, 0.01, 0.25, WOOD, ROOFS[3][0], { base: 0.92, door: false, panes: 0 }); },
    tent: (p, r, v) => { const c = [['#e8dcc0', '#b8442e'], ['#e8dcc0', '#2f5a8a'], ['#d9c9a0', '#a0803a']][v % 3]; for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU, b = ((i + 1) / 10) * TAU, o = (t, q, y) => [Math.cos(t) * q, y, Math.sin(t) * q]; p.quad('walls', o(a, 0.44, -0.05), o(b, 0.44, -0.05), o(b, 0.45, 0.2), o(a, 0.45, 0.2), c[0]); p.tri('roof', o(a, 0.48, 0.2), o(b, 0.48, 0.2), [0, 0.62, 0], c[i % 2]); } p.box('trim', 0, 0, 0.02, 0.02, 0.6, 0.76, WOOD); },
    // from many cultures
    minka: (p) => p.house(0, 0, 0.95, 0.62, 0.2, 0.46, '#d9cdb4', '#8d7647', { eave: 0.08, hip: 0.16, panes: 3 }),
    pagoda: (p) => { for (let i = 0; i < 5; i++) { const w = 0.5 - i * 0.07, y = i * 0.3; p.box('walls', 0, 0, w, w, i ? y : -0.2, y + 0.2, '#a5432f'); const e = w * 0.86, o = [[-1, -1], [1, -1], [1, 1], [-1, 1]], h = i === 4 ? 0 : w * 0.36; o.forEach((q, k) => { const n = o[(k + 1) % 4]; p.quad('roof', [q[0] * e, y + 0.18, q[1] * e], [n[0] * e, y + 0.18, n[1] * e], [n[0] * h, y + 0.32, n[1] * h], [q[0] * h, y + 0.32, q[1] * h], '#46595a', k % 2 ? 0.9 : 1); }); } p.box('trim', 0, 0, 0.025, 0.025, 1.5, 1.85, '#c9a13b'); },
    courtyard: (p) => { for (const s of [-1, 1]) { p.house(0, s * 0.37, 0.94, 0.22, 0.2, 0.12, '#b9b2a6', '#5a626a', { door: s > 0, panes: 4 }); p.house(s * 0.37, 0, 0.5, 0.2, 0.18, 0.1, '#b9b2a6', '#5a626a', { turn: 1, door: false }); } },
    yurt: (p) => { p.round('walls', 0, 0, 0.42, -0.1, 0.25, '#ece4d2', { n: 14 }); p.round('roof', 0, 0, 0.45, 0.25, 0.44, '#e3d8c0', { r2: 0.07, n: 14 }); p.box('trim', 0, 0.42, 0.16, 0.03, 0, 0.22, '#a5552f'); },
    tipi: (p) => { p.round('roof', 0, 0, 0.42, -0.05, 0.95, '#dcc7a0', { r2: 0.03 }); for (const a of [0, 2, 4]) p.box('trim', Math.cos(a) * 0.04, Math.sin(a) * 0.04, 0.02, 0.02, 0.9, 1.12, WOOD); p.box('trim', 0, 0.37, 0.12, 0.05, 0, 0.26, OPENING); },
    pueblo: (p) => { const c = '#c89467'; p.box('walls', 0, 0, 0.96, 0.7, -0.2, 0.24, c); p.box('walls', -0.1, -0.08, 0.62, 0.48, 0.24, 0.46, c); p.box('walls', -0.2, -0.12, 0.32, 0.32, 0.46, 0.66, c); for (const x of [-0.3, 0, 0.3]) p.box('trim', x, 0.352, 0.07, 0.008, 0.05, 0.17, OPENING); for (const x of [-0.25, 0.05]) p.box('trim', x, 0.162, 0.06, 0.008, 0.3, 0.4, DARK); p.box('trim', 0.34, 0.37, 0.03, 0.03, 0, 0.42, WOOD, 0.3); },
    pyramid: (p) => { for (let i = 0; i < 6; i++) p.box('walls', 0, 0, 1 - i * 0.14, 1 - i * 0.14, i ? i * 0.1 : -0.2, (i + 1) * 0.1, i % 2 ? '#b8a98a' : '#c5b797'); for (let i = 0; i < 6; i++) p.box('trim', 0, 0.5 - i * 0.07 + 0.03, 0.2, 0.08, i * 0.1 - 0.1, i * 0.1 + 0.05, '#d9ccac'); p.box('walls', 0, 0, 0.2, 0.18, 0.6, 0.76, '#c5b797'); p.box('trim', 0, 0.09, 0.07, 0.01, 0.6, 0.71, OPENING); },
    rondavel: (p) => { p.round('walls', 0, 0, 0.38, -0.2, 0.27, '#c7a077'); p.round('roof', 0, 0, 0.48, 0.24, 0.62, '#b3934f', { r2: 0 }); p.box('trim', 0, 0.37, 0.12, 0.03, 0, 0.22, OPENING); },
    riad: (p) => { const c = '#dcc3a0'; for (const s of [-1, 1]) { p.box('walls', 0, s * 0.36, 0.94, 0.22, -0.2, 0.36, c); p.box('walls', s * 0.36, 0, 0.22, 0.5, -0.2, 0.34, c); } p.box('trim', 0, 0, 0.18, 0.18, 0, 0.05, '#4f93a5'); p.box('trim', 0, 0.475, 0.1, 0.01, 0, 0.2, '#2f6f73'); for (const x of [-0.3, 0.3]) p.box('trim', x, 0.475, 0.05, 0.01, 0.18, 0.28, DARK); },
    mosque: (p) => { const c = '#eae0cb'; p.box('walls', 0, 0.04, 0.72, 0.72, -0.2, 0.32, c); p.round('walls', 0, 0.04, 0.28, 0.32, 0.4, c); p.dome('roof', 0, 0.04, 0.28, 0.4, 0.3, '#4c8f8a', 14); p.round('walls', 0.4, -0.38, 0.07, -0.2, 0.95, c, { r2: 0.055 }); p.round('walls', 0.4, -0.38, 0.085, 0.8, 0.84, c); p.round('roof', 0.4, -0.38, 0.07, 0.95, 1.12, '#4c8f8a', { r2: 0 }); p.box('trim', 0, 0.403, 0.14, 0.01, 0, 0.23, '#2f5a57'); },
    villa: (p) => { p.house(0, -0.14, 0.96, 0.38, 0.24, 0.13, '#eadcc0', '#c0673f', { panes: 5 }); p.house(-0.33, 0.18, 0.4, 0.28, 0.22, 0.11, '#eadcc0', '#c0673f', { turn: 1, door: false }); for (const x of [0, 0.15, 0.3, 0.44]) p.round('trim', x, 0.22, 0.02, 0, 0.2, '#f1e8d6', { n: 6 }); p.box('roof', 0.22, 0.14, 0.52, 0.2, 0.2, 0.225, '#c0673f'); },
    temple: (p) => { const c = '#e7dfcd'; p.box('walls', 0, 0, 1, 0.62, -0.2, 0.06, c); p.box('walls', 0, 0, 0.7, 0.34, 0.06, 0.4, c); for (let i = 0; i < 7; i++) for (const s of [-1, 1]) p.round('walls', -0.45 + i * 0.15, s * 0.26, 0.028, 0.06, 0.4, c, { n: 7 }); for (const s of [-1, 1]) for (const z of [-0.09, 0.09]) p.round('walls', s * 0.45, z, 0.028, 0.06, 0.4, c, { n: 7 }); p.house(0, 0, 0.98, 0.6, 0.05, 0.14, c, '#b56a4c', { base: 0.4, door: false, panes: 0, eave: 0.015 }); },
    roundhouse: (p) => { p.round('walls', 0, 0, 0.42, -0.2, 0.18, '#a9916c', { n: 14 }); p.round('roof', 0, 0, 0.5, 0.15, 0.62, '#a98c50', { r2: 0, n: 14 }); p.box('trim', 0, 0.42, 0.14, 0.04, 0, 0.17, OPENING); },
    chalet: (p) => { p.house(0, 0, 0.8, 0.7, 0.36, 0.22, '#a87749', '#6d5138', { turn: 1, eave: 0.09, panes: 3 }); p.box('trim', 0, 0.43, 0.6, 0.08, 0.2, 0.23, WOOD); },
    onion: (p) => { const c = '#efe8da'; p.box('walls', 0, 0, 0.62, 0.62, -0.2, 0.45, c); for (const [x, z, r2, y, k] of [[0, 0, 0.14, 0.72, '#c9a13b'], [-0.23, -0.23, 0.08, 0.58, '#3f6f9e'], [0.23, -0.23, 0.08, 0.58, '#3f6f9e'], [-0.23, 0.23, 0.08, 0.58, '#3f8a5c'], [0.23, 0.23, 0.08, 0.58, '#3f8a5c']]) { p.round('walls', x, z, r2 * 0.75, 0.45, y, c); p.round('roof', x, z, r2 * 0.75, y, y + r2 * 0.6, k, { r2: r2 * 1.15, lid: false }); p.round('roof', x, z, r2 * 1.15, y + r2 * 0.6, y + r2 * 1.4, k, { r2: r2 * 0.5, lid: false }); p.round('roof', x, z, r2 * 0.5, y + r2 * 1.4, y + r2 * 2.6, k, { r2: 0 }); } p.box('trim', 0, 0.313, 0.13, 0.01, 0, 0.24, DOOR); },
    igloo: (p) => { p.dome('walls', 0, -0.06, 0.4, -0.02, 0.42, '#eef4f8', 12); p.box('walls', 0, 0.38, 0.22, 0.2, -0.05, 0.18, '#e2ebf1'); p.box('trim', 0, 0.483, 0.12, 0.006, 0, 0.13, OPENING); },
    stilt: (p) => { for (const x of [-0.4, 0, 0.4]) for (const z of [-0.24, 0.24]) p.round('trim', x, z, 0.025, -0.5, 0.26, WOOD, { n: 5 }); p.box('trim', 0, 0.04, 0.96, 0.7, 0.24, 0.27, '#8a6a45'); p.house(0, -0.02, 0.8, 0.5, 0.2, 0.28, '#a5824f', '#9a8347', { base: 0.27, eave: 0.07 }); p.box('trim', 0, 0.46, 0.14, 0.2, 0, 0.14, WOOD); },
    burrow: (p) => { p.dome('trim', 0, -0.05, 0.5, -0.06, 0.36, '#6f8f46', 12); p.box('walls', 0, 0.36, 0.44, 0.14, -0.1, 0.24, '#d9c7a2'); p.round('trim', 0, 0.436, 0.001, 0.02, 0.2, '#3f7a4a'); p.box('trim', 0, 0.434, 0.12, 0.008, 0.02, 0.18, '#3f7a4a'); for (const x of [-0.15, 0.15]) p.box('trim', x, 0.434, 0.06, 0.008, 0.08, 0.15, '#e9c46a'); p.box('trim', 0.2, -0.1, 0.05, 0.05, 0.2, 0.42, '#8a8178'); },
    // nature and odds and ends
    tree: (p) => p.plant('oak', 0, 0, 1.1), pine: (p) => p.plant('pine', 0, 0, 1.35), bush: (p) => p.plant('bush', 0, 0, 0.9),
    forest: (p, r) => { for (let i = 0; i < 9; i++) { const a = i * 2.4, d = Math.sqrt(i / 9) * 0.44, h = 0.3 + r() * 0.1, x = Math.cos(a) * d, z = Math.sin(a) * d; p.box('trim', x, z, 0.02, 0.02, 0, h * 0.4, '#5b4632'); p.lump(x, z, h * 0.36, h * 0.42, r() < 0.5 ? '#4f7a37' : '#5d8a40', 0.9); } },
    rock: (p) => { p.lump(0, 0, 0.42, 0, '#8d877c', 0.55); p.lump(0.22, 0.14, 0.22, 0, '#7f796f', 0.6); }, boulders: (p, r) => { for (let i = 0; i < 6; i++) p.lump((r() - 0.5) * 0.8, (r() - 0.5) * 0.8, 0.1 + r() * 0.12, 0, i % 2 ? '#8d877c' : '#7a746a', 0.7); },
    mountain: (p) => { p.round('trim', 0, 0, 0.5, -0.2, 0.35, '#7d766b', { r2: 0.27, n: 7 }); p.round('trim', 0, 0, 0.27, 0.35, 0.72, '#99938a', { r2: 0, n: 7 }); p.round('trim', 0.24, 0.16, 0.25, -0.1, 0.36, '#867f74', { r2: 0, n: 6 }); },
    bridge: (p) => { p.box('walls', 0, 0, 1, 0.36, 0.05, 0.12, STONE); for (const s of [-1, 1]) { p.box('walls', 0, s * 0.17, 1, 0.03, 0.12, 0.2, STONE); p.box('walls', s * 0.42, 0, 0.12, 0.36, -0.3, 0.05, STONE); } },
    boat: (p) => { const c = '#7a5232'; p.quad('trim', [-0.36, 0, -0.1], [0.3, 0, -0.1], [0.34, 0.14, -0.17], [-0.42, 0.14, -0.17], c); p.quad('trim', [-0.36, 0, 0.1], [0.3, 0, 0.1], [0.34, 0.14, 0.17], [-0.42, 0.14, 0.17], c); for (const s of [-1, 1]) p.tri('trim', [0.3, 0, s * 0.1], [0.34, 0.14, s * 0.17], [0.52, 0.17, 0], c, 0.9); p.quad('trim', [-0.36, 0, -0.1], [-0.36, 0, 0.1], [-0.42, 0.14, 0.17], [-0.42, 0.14, -0.17], c, 0.8); p.quad('trim', [-0.38, 0.05, -0.12], [0.36, 0.05, -0.12], [0.36, 0.05, 0.12], [-0.38, 0.05, 0.12], '#a67c4d'); for (const x of [-0.2, 0.08]) p.box('trim', x, 0, 0.05, 0.3, 0.09, 0.11, WOOD); },
    fence: (p) => { for (let i = 0; i < 6; i++) p.box('trim', -0.48 + i * 0.192, 0, 0.03, 0.03, -0.1, 0.13, WOOD); for (const y of [0.05, 0.1]) p.box('trim', 0, 0, 0.98, 0.015, y, y + 0.015, WOOD); },
    crates: (p) => { p.box('trim', -0.18, 0, 0.32, 0.32, 0, 0.32, '#a57a48', 0.1); p.box('trim', 0.2, 0.14, 0.26, 0.26, 0, 0.26, '#946b3d', -0.3); p.box('trim', -0.16, 0, 0.24, 0.24, 0.32, 0.56, '#b18552', 0.4); p.round('trim', 0.2, -0.2, 0.13, 0, 0.32, '#7a5232', { n: 8 }); },
    campfire: (p) => { for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU; p.lump(Math.cos(a) * 0.34, Math.sin(a) * 0.34, 0.09, 0, '#7f796f', 0.7); } p.box('trim', 0, 0, 0.44, 0.08, 0, 0.08, WOOD, 0.5); p.box('trim', 0, 0, 0.44, 0.08, 0.02, 0.1, WOOD, 2); p.round('trim', 0, 0, 0.13, 0.08, 0.42, '#ee8a2e', { r2: 0, n: 6 }); },
    ...(fine ? FINE_BUILD : {}),
  };
  if (sea) { // what grows there by itself, between the houses and about the town
    const q = rng(`${map.seed || map.id}-wild`), rx = (x1 - x0) * 0.5, ry = (y1 - y0) * 0.5, much = Math.min(190, Math.round((rx * ry) / 700)), put = []; for (let i = 0; i < much * 5 && put.length < much; i++) { const a = q() * TAU, k = Math.sqrt(q()), x = cx + Math.cos(a) * rx * k, y = cy + Math.sin(a) * ry * k, [grows, lo, hi] = SEA_WILD[Math.floor(q() * SEA_WILD.length)], size = lo + q() * (hi - lo); if ([...doc.stamps, ...put, ...within.map((o) => ({ ...o, size: o.r * 1.6 }))].some((o) => Math.hypot(o.x - x, o.y - y) < (o.size + size) * 0.5) || strokes.some((l) => { for (let j = 0; j + 1 < l.p.length; j += 2) if (Math.hypot(l.p[j] - x, l.p[j + 1] - y) < l.s / 2 + size * 0.5) return true; for (let j = 2; j + 1 < l.p.length; j += 2) { const [ax, ay, bx, by] = [l.p[j - 2], l.p[j - 1], l.p[j], l.p[j + 1]], dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))); if (Math.hypot(x - ax - dx * t, y - ay - dy * t) < l.s / 2 + size * 0.5) return true; } return false; })) continue; put.push({ id: `w${i}`, stampId: grows, x, y, size, rot: q() * TAU, seed: `w${i}`, variant: Math.floor(q() * 6) }); } doc = { ...doc, stamps: [...doc.stamps, ...put] };
  }
  seaFine(doc.stamps.filter((s) => SEA_BUILD[s.stampId]).length, fine);
  for (const s of doc.stamps) {
    const a = findAsset(s.stampId); if (!a || !build[s.stampId]) continue; if (a.layer === 1 && within.some((q) => Math.hypot(q.x - s.x, q.y - s.y) < q.r + s.size * 0.25)) continue;
    const from = Object.fromEntries(Object.entries(tint).map(([k, v]) => [k, v.length])); build[s.stampId](pen(s), rng(s.seed || String(s.id)), (s.variant || 0) % (SEA_BUILD[s.stampId] ? 6 : 4));
    if (s.tint) { const q = rgb(s.tint), k = s.tintAmt ?? 0.8; for (const g of ['roof', a.layer === 1 && tint.roof.length > from.roof ? '' : 'walls', a.layer === 2 || (tint.roof.length === from.roof && tint.walls.length === from.walls) ? 'trim' : '']) if (g) for (let i = from[g]; i < tint[g].length; i += 3) { const l = Math.min(1.3, (tint[g][i] * 0.3 + tint[g][i + 1] * 0.6 + tint[g][i + 2] * 0.1) / 0.32); for (let j = 0; j < 3; j++) tint[g][i + j] += (q[j] * l - tint[g][i + j]) * k; } } // recoloured on its map
  }
  buildWall(doc, pen, M);
  if (doc.ring && !doc.ring.bare) { // a plain city's walls, open where the roads come in
    const { x, y, rx, ry, gates } = doc.ring, N = 44, facing = (a, len) => Object.assign([Math.cos(a), Math.sin(a)], { len }), at = (a) => [x + Math.cos(a) * rx, y + Math.sin(a) * ry]; for (let i = 0; i < N; i++) {
      const a = (i / N) * TAU, b = ((i + 1) / N) * TAU, m = (a + b) / 2, off = Math.min(...gates.map((g) => Math.abs(Math.atan2(Math.sin(m - g), Math.cos(m - g))))), [ax, ay] = at(a), [bx, by] = at(b), l = Math.hypot(bx - ax, by - ay); if (off < 0.045) continue;
      const p = pen({ x: (ax + bx) / 2, y: (ay + by) / 2, size: 36, rot: Math.atan2(by - ay, bx - ax), out: facing(m, l * M) }); p.box('walls', 0, 0, l / 36 + 0.05, 0.2, -0.8, 0.75, STONE); for (let k = -2; k <= 2; k++) p.box('walls', (k * l) / 36 / 5, 0.08, l / 36 / 9, 0.05, 0.75, 0.88, STONE);
      if (i % 4 === 0 || off < 0.045 + TAU / N) { const t = pen({ x: ax, y: ay, size: 36, out: Object.assign(facing(a), { post: true }) }); t.round('walls', 0, 0, 0.27, -0.8, 1.15, STONE); t.round('roof', 0, 0, 0.33, 1.15, 1.65, ROOFS[1][0], { r2: 0 }); }
    }
  }

  const shapes = () => {
    const geo = {}; for (const k of Object.keys(mass)) {
      /* (all three, even when there is nothing of one: seen from near there may be) */ const g = new THREE.BufferGeometry(), c = new Float32Array(tint[k]), plain = new Float32Array(c.length); for (let i = 0; i < c.length; i += 3) plain.fill(0.86 + Math.min(0.24, (c[i] * 0.3 + c[i + 1] * 0.6 + c[i + 2] * 0.1) * 0.3), i, i + 3);
      g.setAttribute('position', new THREE.Float32BufferAttribute(mass[k], 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals(); for (const [i, x, y, z] of round[k]) g.attributes.normal.setXYZ(i, x, y, z); for (const [o, l] of lies[k]) g.attributes.normal.array.set(l, o); for (let i = 0, q = bent[k]; i < q.length; i += 4) g.attributes.normal.setXYZ(q[i], q[i + 1], q[i + 2], q[i + 3]); g.userData = { plain: new THREE.BufferAttribute(plain, 3), own: own[k], ...(marks.of(k) ? { parts: marks.of(k) } : {}) }; if (k === 'trim' && green.length) { const y = new Float32Array(c.length); for (let i = 0; i < green.length; i += 4) y.set([green[i + 1], green[i + 2], green[i + 3]], green[i] * 3); g.setAttribute('yearly', new THREE.BufferAttribute(y, 3)); } geo[k] = g;
    }
    return geo;
  }; if (fine) return { geo: shapes() };

  // ── what is painted on the ground: lanes, squares, ponds, fields ──
  const w = x1 - x0, d = y1 - y0, flat = doc.stamps.filter((s) => findAsset(s.stampId)?.layer === 0); let ground = null;
  if (way || strokes.length || flat.length || base !== 'grass') {
    const rs = Math.min(1.25, Math.min(4096, Math.max(2048, Math.max(W, H) * 0.64)) / Math.max(W, H)), layers = createGroundLayers(W, H, rs), full = document.createElement('canvas'); full.width = W * rs; full.height = H * rs; const x = full.getContext('2d'); x.setTransform(rs, 0, 0, rs, 0, 0);
    if (base !== 'grass') fillBase(layers, doc, null); paintAll(layers, way ? strokes.filter((s) => !['water', 'grass', 'meadow', 'forest', 'snow'].includes(s.t)).map((s) => ({ ...s, t: s.t === 'sand' ? 'sand' : 'cobble' })) : strokes); composeGround(x, layers);
    if (way) { x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(255,238,224,0.8)'; x.fillRect(0, 0, W, H); x.globalCompositeOperation = 'source-over'; } else flat.forEach((s) => drawStampOnMap(x, s)); // down there: lanes of crushed shell
    if (way) for (const s of doc.stamps) { const low = SEA_SMALL.has(s.stampId) || s.stampId === 'searocks', r = s.size * (low ? 0.46 : 0.66), q = x.createRadialGradient(s.x, s.y, r * 0.1, s.x, s.y, r); q.addColorStop(0, low ? 'rgba(12,58,70,0.36)' : 'rgba(10,48,62,0.62)'); q.addColorStop(low ? 0.4 : 0.66, low ? 'rgba(12,58,70,0.2)' : 'rgba(10,48,62,0.42)'); q.addColorStop(1, 'rgba(12,58,70,0)'); x.fillStyle = q; x.fillRect(s.x - r, s.y - r, r * 2, r * 2); } // and the shade things stand in
    ground = document.createElement('canvas'); ground.width = Math.max(2, Math.round(w * rs)); ground.height = Math.max(2, Math.round(d * rs)); const g = ground.getContext('2d'); g.drawImage(full, x0 * rs, y0 * rs, w * rs, d * rs, 0, 0, ground.width, ground.height);
    g.globalCompositeOperation = 'destination-in'; if (marked && base !== 'grass') { g.filter = `blur(${Math.round(6 * rs)}px)`; g.fillStyle = '#000'; g.beginPath(); marked.edge.forEach(([a, b]) => g.lineTo((a - x0) * rs, (b - y0) * rs)); g.fill(); g.filter = 'none'; } const f = base === 'grass' ? 0.025 : 0.1; for (const [a, b] of [[ground.width, 0], [0, ground.height]]) { const q = g.createLinearGradient(0, 0, a, b); q.addColorStop(0, 'rgba(0,0,0,0)'); q.addColorStop(f, '#000'); q.addColorStop(1 - f, '#000'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, ground.width, ground.height); } // it melts into the land
  }
  const geo = shapes();
  const width = w * M, depth = d * M;
  const reach = marked && marked.edge.map(([x, y]) => Math.hypot(x - cx, y - cy) * M);
  return { settlement: true, near: () => settlementModel(map, kind, within, sea, true), sea: way || null, vents: way ? doc.stamps.filter((q) => q.stampId === 'bubblespring').map((q) => [(q.x - cx) * M, (q.y - cy) * M, 1.4]) : null, reach: way ? Math.max(18, ...spots.map(([x, z, q]) => Math.hypot(x, z) + q)) : 0, wallHue: wallOf(doc)?.hue, bare: doc.wall?.kind === 'none', ...(marked ? { room: reach.reduce((a, b) => a + b, 0) / reach.length } : {}), geo, spots, ground, storeys: [], width, depth, extent: Math.max(width, depth), height: Math.max(4, top), sink: 0, colours: TOWN_COLOURS, drawn, middle: [cx, cy], streets: strokes.filter((q) => ['dirt', 'cobble', 'stone', 'sand', 'path'].includes(q.t) && q.p.length > 3 && q.s < 60).map((q) => ({ p: Array.from({ length: q.p.length >> 1 }, (_, i) => [q.p[i * 2] * M, q.p[i * 2 + 1] * M]), w: q.s * M })) };
}
