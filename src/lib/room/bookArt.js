import * as THREE from 'three';
import { atNewDetail, isFinest, isPlain } from '@/lib/detailSetting';
import { seeded } from './builder';

// Books to look at, for any bookcase: rounded spines with raised bands, covers standing out past the pages,
// gilt lines and lettering, labels. Each shape fills a cube of side 1 about the origin, its spine towards +z,
// and is stretched to the size of the book. style: 'bound' (leather, with bands) | 'cloth' (smooth)
const { PI } = Math, V = (x, y, z) => new THREE.Vector3(x, y, z), Z = V(0, 0, 1), Y = V(0, 1, 0);
const kept = new Map(); atNewDetail(() => kept.clear());
const BOARD = 0.075, RAISE = 0.02, NIP = 0.02, LOOK = { bound: { curve: 0.06, bands: [-0.34, -0.17, 0, 0.17, 0.34] }, cloth: { curve: 0.035, bands: [] } };
export const GILTS = 4; // how many ways of gilding there are
const lettered = (style) => (style === 'cloth' ? 3 : 0); // the one with words where a label goes

// quads, wound so that they face along the way given
function sheets() {
  const P = [], N = [], U = [], a = V(0, 0, 0), b = V(0, 0, 0), c = V(0, 0, 0);
  const quad = (pts, ns) => { a.set(...pts[0]); b.set(...pts[1]).sub(a); c.set(...pts[2]).sub(a); const n = ns[0], turned = b.cross(c).dot(V(...n)) < 0; for (const i of turned ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]) { P.push(...pts[i]); const q = V(...(ns[i] || n)).normalize(); N.push(q.x, q.y, q.z); U.push(pts[i][0] + 0.5, pts[i][1] + 0.5); } };
  return { quad, done() { const g = new THREE.BufferGeometry(); for (const [k, list, n] of [['position', P, 3], ['normal', N, 3], ['uv', U, 2]]) g.setAttribute(k, new THREE.Float32BufferAttribute(list, n)); return g; } };
}
const spine = (style) => { const B = LOOK[style].curve, top = 0.5 - RAISE; return { edge: top - B, at: (k, lift = 0) => [k - 0.5, top - B * (2 * k - 1) ** 2 + lift * (1 - (2 * k - 1) ** 6)], out: (k) => 4 * B * (2 * k - 1) }; };

function coverShape(style) {
  const { quad, done } = sheets(), S = spine(style), segs = isPlain() ? 3 : isFinest() ? 8 : 5, all = LOOK[style].bands, bands = isPlain() ? all.filter((_, i) => i % 2 === 0) : all;
  const levels = [[-0.5, 0], ...bands.flatMap((y) => [[y - 0.016, 0], [y - 0.009, RAISE], [y + 0.009, RAISE], [y + 0.016, 0]]), [0.5, 0]];
  for (let i = 0; i < segs; i++) {
    const k0 = i / segs, k1 = (i + 1) / segs;
    for (let j = 1; j < levels.length; j++) { const [y0, l0] = levels[j - 1], [y1, l1] = levels[j], up = -(l1 - l0) / (y1 - y0), p = (k, y, l) => { const [x, z] = S.at(k, l); return [x, y, z]; }, n = (k) => [S.out(k), up, 1]; quad([p(k0, y0, l0), p(k1, y0, l0), p(k1, y1, l1), p(k0, y1, l1)], [n(k0), n(k1), n(k1), n(k0)]); }
    for (const e of [-1, 1]) { const [x0, z0] = S.at(k0), [x1, z1] = S.at(k1); quad([[x0, e * 0.5, z0], [x1, e * 0.5, z1], [x1, e * 0.5, S.edge - 0.02], [x0, e * 0.5, S.edge - 0.02]], [[0, e, 0]]); }
  }
  for (const s of [-1, 1]) { // the boards, with the groove they open along
    const o = s * 0.5, i = s * (0.5 - BOARD), dip = s * 0.462, line = [[o, S.edge], [dip, S.edge - 0.03], [dip, S.edge - 0.045], [o, S.edge - 0.075], [o, -0.5]];
    for (let q = 1; q < line.length; q++) { const [x0, z0] = line[q - 1], [x1, z1] = line[q]; quad([[x0, -0.5, z0], [x1, -0.5, z1], [x1, 0.5, z1], [x0, 0.5, z0]], [[s * Math.abs(z1 - z0), 0, s * (x1 - x0) * (z1 < z0 ? 1 : -1)]]); }
    for (const e of [-1, 1]) { quad([[o, e * 0.5, S.edge], [i, e * 0.5, S.edge], [i, e * 0.5, -0.5], [o, e * 0.5, -0.5]], [[0, e, 0]]); quad([[i, e * 0.47, S.edge], [i, e * 0.47, -0.5], [i, e * 0.5, -0.5], [i, e * 0.5, S.edge]], [[-s, 0, 0]]); }
    quad([[o, -0.5, -0.5], [i, -0.5, -0.5], [i, 0.5, -0.5], [o, 0.5, -0.5]], [[0, 0, -1]]);
  }
  return done();
}
function pageShape(style) {
  const { quad, done } = sheets(), S = spine(style), x = 0.5 - BOARD, y = 0.5 - NIP, a = S.edge - 0.02, back = (k) => [x * (2 * k - 1), -0.468 - 0.014 * (1 - (2 * k - 1) ** 2)], n = 3;
  for (const e of [-1, 1]) quad([[-x, e * y, a], [x, e * y, a], [x, e * y, -0.468], [-x, e * y, -0.468]], [[0, e, 0]]);
  for (let i = 0; i < n; i++) { const [x0, z0] = back(i / n), [x1, z1] = back((i + 1) / n); quad([[x0, -y, z0], [x1, -y, z1], [x1, y, z1], [x0, y, z0]], [[0, 0, -1]]); }
  return done();
}
// what is stamped on a spine: strips that follow its curve, from k0 to k1 across it
function stamped(style, list, segs = 4) {
  const { quad, done } = sheets(), S = spine(style);
  for (const [y0, y1, k0 = 0.03, k1 = 0.97, off = 0.006] of list) { const n = Math.max(1, Math.round(segs * (k1 - k0))); for (let i = 0; i < n; i++) { const a = k0 + ((k1 - k0) * i) / n, b = k0 + ((k1 - k0) * (i + 1)) / n, [xa, za] = S.at(a, off), [xb, zb] = S.at(b, off); quad([[xa, y0, za], [xb, y0, zb], [xb, y1, zb], [xa, y1, za]], [[S.out(a), 0, 1], [S.out(b), 0, 1], [S.out(b), 0, 1], [S.out(a), 0, 1]]); } }
  return done();
}
const rule = (y, t = 0.0032) => [y - t / 2, y + t / 2];
// a word or two running down the spine, and a line of it across: short strokes, which is all one sees of them from the room
const down = (y0, y1, seed) => { const r = seeded(seed), out = []; let y = y1; while (y > y0 + 0.012) { const h = 0.009 + r() * 0.007; if (r() < 0.16) { y -= 0.018; continue; } const k = r(); if (k < 0.55) { out.push([y - h, y - h * 0.62, 0.34, 0.66], [y - h * 0.62, y, 0.34, 0.43]); if (k < 0.3) out.push([y - h * 0.62, y, 0.57, 0.66]); } else if (k < 0.8) out.push([y - h * 0.4, y, 0.34, 0.66]); else out.push([y - h, y, 0.34, 0.42], [y - h, y, 0.5, 0.58]); y -= h + 0.006; } return out; };
const across = (y, seed, h = 0.013) => { const r = seeded(seed), out = [], wide = 0.42 + r() * 0.24; for (let k = 0.5 - wide / 2; k < 0.5 + wide / 2; k += 0.085) out.push([y - h / 2, y + h / 2, k, k + 0.045]); return out; };
const lozenge = (y, h = 0.05) => [0, 1, 2, 3, 4].map((i) => { const t = (i - 2) / 2, w = (1 - Math.abs(t)) * 0.13 + 0.025; return [y + t * h * 0.5 - h * 0.1, y + t * h * 0.5 + h * 0.1, 0.5 - w, 0.5 + w]; });
function giltShape(style, kind) {
  const B = LOOK[style].bands, by = B.flatMap((y) => [rule(y - 0.024), rule(y + 0.024)]), ends = [rule(-0.455), rule(-0.44, 0.0018), rule(0.455), rule(0.44, 0.0018)], label = [rule(0.2, 0.0026), rule(0.311, 0.0026), ...across(0.272, 5), ...across(0.24, 8)];
  if (style === 'cloth') return stamped(style, [[...ends, ...down(-0.2, 0.34, 4)], [rule(0.36, 0.006), rule(-0.36, 0.006), ...down(-0.1, 0.32, 9)], [...across(0.36, 3, 0.018), ...across(0.33, 6, 0.018), ...lozenge(-0.4, 0.045)], [rule(0.31), rule(0.2), ...across(0.27, 5), ...across(0.24, 8), rule(-0.42)]][kind]);
  return stamped(style, [[...by, ...label, ...ends], [...by, ...lozenge(-0.255), ...lozenge(-0.085), ...lozenge(0.085), ...across(0.268, 5), ...across(0.24, 8), ...ends], [...ends, ...across(0.27, 11, 0.018), ...across(0.235, 7), ...across(-0.4, 2)], [...by, ...across(0.268, 13), ...across(0.24, 4), ...lozenge(-0.41, 0.04)]][kind]);
}
const labelShape = (style) => stamped(style, [[0.194, 0.317, 0.04, 0.96, 0.003]]);
const shape = (key, make) => { if (!kept.has(key)) kept.set(key, make()); return kept.get(key); };
export const bookShape = (style, part, kind = 0) => shape(`${style} ${part} ${kind}`, () => ({ cover: coverShape, pages: pageShape, gilt: giltShape, label: labelShape })[part](style, kind));

// Where a book is: standing, its spine's foot from x on at the front of a shelf (z: the front) · lean: its top towards −x (or, below 0, +x)
export function standing(x, y, z, t, h, d, lean = 0) { const a = Math.abs(lean), w = t * Math.cos(a) + h * Math.sin(a); return new THREE.Matrix4().compose(V(x + w / 2, y + (h * Math.cos(a) + t * Math.sin(a)) / 2, z - d / 2), new THREE.Quaternion().setFromAxisAngle(Z, lean), V(t * 0.975, h, d)); }
// …and lying about (x, z) on something at y: its spine to the front, or its pages (away)
export function lying(x, y, z, t, h, d, turn = 0, away = false) { return new THREE.Matrix4().compose(V(x, y + t / 2, z), new THREE.Quaternion().setFromAxisAngle(Y, turn + (away ? PI : 0)).multiply(new THREE.Quaternion().setFromAxisAngle(Z, PI / 2)), V(t, h, d)); }

// A shelf filled as people fill them: sets of volumes that belong together, odd ones, one that leans, a few lying flat, room left over.
//   w, tall, deep: what the shelf holds · hues: how many colours there are · gaps, stacks: how often · things: leave places for other things
//   → [{ m, c: colour, v: how light, g: gilding or −1, l: label or −1 } | { thing, x, wide }], from the left end of the shelf, its front at z = 0
export function layBooks(w, tall, deep, seed, { hues = 6, gaps = 0.12, stacks = 0.1, things = false } = {}) {
  const r = seeded(seed * 7919 + 17), out = [], pick = (n) => Math.floor(r() * n), most = Math.min(tall * 0.97, 0.34);
  const like = () => ({ t: 0.019 + r() ** 1.7 * 0.038, h: most * (0.66 + r() * 0.33), d: deep * (0.72 + r() * 0.26), c: pick(hues), v: 0.66 + r() * 0.5, g: r() < 0.78 ? pick(GILTS) : -1, l: r() < 0.34 ? pick(3) : -1 });
  const add = (m, q) => out.push({ m, c: q.c, v: q.v, g: q.g, l: q.l });
  let x = 0.004, last = 0, full = false;
  while (!full && x < w - 0.022) {
    const roll = r(), left = w - x;
    if (x > 0.03 && roll < gaps) { const thing = things && left > 0.2 && r() < 0.7; if (thing) out.push({ thing: pick(5), x: x + 0.085, wide: 0.15 }); x += thing ? 0.17 : 0.03 + r() * 0.09; last = 0; continue; }
    if (roll < gaps + stacks && left > 0.27 && tall > 0.16) { const L = Math.min(most * 0.86, 0.205 + r() * 0.035), n = 2 + pick(3); let y = 0; for (let i = 0; i < n; i++) { const q = like(), t = Math.max(0.024, q.t), h = L - i * 0.013 - r() * 0.012, d = Math.min(deep, h * 0.72); if (y + t > tall * 0.8) break; add(lying(x + L / 2, y, -d / 2 - 0.006 - r() * 0.01, t, h, d, (r() - 0.5) * 0.14, r() < 0.2), q); y += t; } x += L + 0.016; last = 0; continue; }
    const set = r() < 0.52, n = set ? 3 + pick(5) : 1 + pick(5), first = like();
    for (let i = 0; i < n; i++) { const q = set ? { ...first, t: first.t * (0.88 + r() * 0.24) } : like(); if (x + q.t > w) { full = true; break; } add(standing(x, 0, -r() * (set ? 0.002 : 0.009), q.t, q.h, q.d), q); x += q.t + 0.0006; last = q.h; }
    if (!full && last && r() < 0.26) { const q = like(), lean = 0.09 + r() * 0.13, t = q.t, h = Math.min(q.h, last * 0.98), wide = t * Math.cos(lean) + h * Math.sin(lean); if (x + wide < w) { add(standing(x, 0, -0.004, t, h, q.d, lean), q); x += wide + 0.004; last = 0; } }
  }
  return out;
}

// ── as part of a room's or a piece's own shapes (b: its Builder) ──
//   covers: what the covers are made of, one of them for each book · page, gilt: what those are · labels
export function addBook(b, m, { cover, page = 'paper', gilt = 'gold', label = 'dark', g = -1, l = -1, style = 'bound' }) {
  if (l >= 0) g = lettered(style); b.add(cover, bookShape(style, 'cover'), m).add(page, bookShape(style, 'pages'), m); if (l >= 0) b.add(label, bookShape(style, 'label'), m); if (g >= 0) b.add(gilt, bookShape(style, 'gilt', g), m);
}
// books along a shelf from x0 to x1, standing on y, their spines at z · thing(kind, x, wide): puts something else in a gap
export function shelfOf(b, { x0, x1, y, z, deep, tall, seed, covers, cloth = [], page, gilt, label, thing = null, ...rest }) {
  const M = new THREE.Matrix4().makeTranslation(x0, y, z);
  for (const q of layBooks(x1 - x0, tall, deep, seed, { hues: covers.length, things: !!thing, ...rest })) { if (q.m) { const cover = covers[q.c]; addBook(b, q.m.premultiply(M), { cover, page, gilt, label: label === cover ? 'accent' : label, g: q.g, l: q.l, style: cloth.includes(cover) ? 'cloth' : 'bound' }); } else thing(q.thing, x0 + q.x, q.wide); }
}

// ── a great many of them ── list: [{ m, c, v, g, l }] → { meshes, paint(colour of each: (book, i, colour) → colour) }
//   skin, gold: the materials to use · goldTag: the gilding's name for the paint brush, in rooms that had some before (the books are always the first unnamed part)
const LABELS = ['#241712', '#5a1d1a', '#1d3328'];
export function bookSet(list, { style = 'bound', skin = null, gold = null, goldTag = '' } = {}) {
  const std = (o) => new THREE.MeshStandardMaterial(o), c = new THREE.Color(), copy = (...a) => bookShape(style, ...a).clone(), meshes = [];
  list.forEach((q) => { if (q.l >= 0) q.g = lettered(style); });
  const put = (geo, mat, some, name, box) => { const o = new THREE.InstancedMesh(geo, mat, some.length); some.forEach((q, i) => o.setMatrixAt(i, q.m)); o.name = name; o.receiveShadow = true; o.userData.outline = box; meshes.push(o); return o; };
  const covers = put(copy('cover'), skin || std({ roughness: 0.55, userData: { stuff: 'leather' } }), list, '', 'box'); covers.castShadow = true; Object.assign(covers.userData, { tag: '~0', word: 'Books' }); list.forEach((q, i) => covers.setColorAt(i, c.set('#888')));
  put(copy('pages'), std({ color: '#d8c9a4', roughness: 0.95, userData: { stuff: '' } }), list, 'bookpages', 'none');
  const labelled = list.filter((q) => q.l >= 0); if (labelled.length) { const o = put(copy('label'), std({ roughness: 0.5, userData: { stuff: 'leather' } }), labelled, 'booklabel', 'none'); labelled.forEach((q, i) => o.setColorAt(i, c.set(LABELS[q.l]))); }
  const foil = gold || std({ color: '#c79f4e', roughness: 0.36, metalness: 0.85, userData: { stuff: 'metal' } }); for (let k = 0; k < GILTS; k++) { const some = list.filter((q) => q.g === k); if (!some.length) continue; const o = put(copy('gilt', k), foil, some, goldTag ? '' : 'bookgilt', 'none'); if (goldTag) Object.assign(o.userData, { tag: goldTag, word: 'Gilding on the books' }); }
  return { covers, meshes, paint(of) { list.forEach((q, i) => covers.setColorAt(i, of(q, i, c))); covers.instanceColor.needsUpdate = true; } };
}
// gilding and a label for books that a room has placed itself
export const adorned = (list, seed = 3) => { const r = seeded(seed); let g = 0, l = 0, left = 0, was = null; for (const q of list) { if (left-- <= 0 || q.c !== was) { g = r() < 0.8 ? Math.floor(r() * GILTS) : -1; l = r() < 0.3 ? Math.floor(r() * 3) : -1; left = 1 + Math.floor(r() * 7); was = q.c; } q.g = g; q.l = l; } return list; };

// Small things that stand between books. tall: how high one may be · mats: what each is made of
const lathe = (pts) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 22);
export function keepsake(b, kind, x, y, z, tall, { metal = 'gold', clay = 'clay', dark = 'dark', hue = 'accent', page = 'paper' } = {}) {
  const k = Math.min(1, tall / 0.24), p = [x, y, z], S = (pts, mat, q = p) => b.add(mat, lathe(pts), { p: q, s: k });
  if (kind === 0) { // a globe on its stand
    const r = 0.062, c = y + 0.125 * k; S([[0.0005, 0], [0.044, 0], [0.046, 0.007], [0.024, 0.014], [0.009, 0.024], [0.007, 0.05], [0.0005, 0.056]], dark); b.add(hue, new THREE.SphereGeometry(r, 24, 16), { p: [x, c, z], s: k }); b.add(metal, new THREE.TorusGeometry(r + 0.008, 0.0026, 6, 32, PI * 1.1), { p: [x, c, z], r: [0, 0.35, -PI * 0.55 - 0.4], s: k }); b.add(metal, new THREE.TorusGeometry(r + 0.0005, 0.0013, 5, 32), { p: [x, c, z], r: [PI / 2, 0.4, 0], s: k });
  } else if (kind === 1) S([[0.0005, 0], [0.026, 0], [0.03, 0.006], [0.05, 0.045], [0.054, 0.08], [0.04, 0.118], [0.021, 0.14], [0.019, 0.16], [0.028, 0.176], [0.024, 0.176], [0.016, 0.16], [0.0005, 0.15]], clay); // a vase
  else if (kind === 2) { S([[0.0005, 0], [0.04, 0], [0.042, 0.005], [0.018, 0.013], [0.008, 0.026], [0.013, 0.04], [0.007, 0.055], [0.008, 0.084], [0.024, 0.092], [0.025, 0.098], [0.0005, 0.098]], metal); S([[0.0005, 0.098], [0.011, 0.098], [0.0115, 0.168], [0.009, 0.174], [0.0005, 0.172]], page); } // a candle
  else if (kind === 3) { // an hourglass
    for (const q of [0, 0.146]) S([[0.0005, q], [0.036, q], [0.038, q + 0.005], [0.036, q + 0.011], [0.0005, q + 0.011]], dark); for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5; b.add(dark, new THREE.CylinderGeometry(0.0032, 0.0032, 0.136, 8), { p: [x + Math.cos(a) * 0.031 * k, y + 0.078 * k, z + Math.sin(a) * 0.031 * k], s: k }); }
    S([[0.0005, 0.011], [0.022, 0.012], [0.02, 0.026], [0.0005, 0.044]], hue); S([[0.0005, 0.079], [0.004, 0.081], [0.018, 0.105], [0.0005, 0.107]], hue);
  } else { b.box(dark, 0.12 * k, 0.05 * k, 0.085 * k, { p: [x, y + 0.025 * k, z] }, 0.004); b.box(dark, 0.126 * k, 0.022 * k, 0.09 * k, { p: [x, y + 0.062 * k, z] }, 0.007); for (const s of [-1, 1]) b.box(metal, 0.008 * k, 0.075 * k, 0.093 * k, { p: [x + s * 0.038 * k, y + 0.0365 * k, z] }, 0.001); b.box(metal, 0.018 * k, 0.022 * k, 0.006, { p: [x, y + 0.047 * k, z + 0.046 * k] }, 0.002); } // a casket
}
