import * as THREE from 'three';
import { isPlain } from '@/lib/room/finer';
import { chance } from './plantKit';

// The trees of a garden lose their leaves one by one, and stand bare in winter. Those of the 3D map do this on the graphics
// card (see yearLook); here, where there are few and one walks right up to them, their shapes themselves change, so rays,
// shadows and the pointer all meet the tree that is seen.
//   A shape that can: geo.userData.sheds = { items, base: its corners with every leaf and every branch in place }
//   items, W numbers each: where its corners begin, how many, the point it draws together into, when it goes (0–1), what it is
const W = 7, LEAF = 0, CORE = 1, TWIG = 2, TAU = Math.PI * 2; // CORE: the leaves in the depth of a crown, one solid clump
const step = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// ── branches ── the ones hidden by the leaves in summer: each clump of leaves had a bough of its own, that parts again and again until it ends where the leaves were
// clouds: [{ c: its middle, e: how far it reaches along x, y, z }] · wood: points on the trunk and boughs there are · ends: where those were cut off, [{ p, d: the way they went, r: how thick they still were }] ·
//   → [{ root, pos, nor }], each a set of branches that draw together into root
export function branches(clouds, wood, ends = []) {
  const size = (q) => Math.cbrt(q.e.x * q.e.y * q.e.z), most = Math.max(0, ...clouds.map(size)), top = Math.max(0, ...clouds.map((q) => q.c.y + q.e.y)), plain = isPlain(); if (!wood.length || most < top * 0.05) return [];
  const nodes = wood.slice(), out = [], A = V(), B = V(), T = V(), P = V(), Q = V();
  const wide = Math.max(0, ...clouds.map((q) => Math.max(q.e.x, q.e.z))), hanging = (q, from) => q.e.y > 2.5 * Math.max(q.e.x, q.e.z) && Math.max(q.e.x, q.e.z) < wide * 0.4 && from.y > q.c.y - q.e.y * 0.3, tall = (q) => q.e.y > 2.5 * Math.max(q.e.x, q.e.z);
  const list = clouds.filter((q) => size(q) > most * 0.45 || (tall(q) && q.e.y > top * 0.06)).sort((a, b) => a.c.y - b.c.y); // (apples have no boughs)
  const share = list.map((q) => size(q) / most * (tall(q) ? 1.4 : 1)), all = share.reduce((a, k) => a + k, 0), room = plain ? 22 : 46; // (as many branches in a crown of thirteen clumps as in one of four)
  // a branch through several points, round, and thinner towards its end
  const into = (set) => (pts, r0, r1, sides) => {
      const rings = pts.map((p, i) => { T.copy(pts[Math.min(pts.length - 1, i + 1)]).sub(pts[Math.max(0, i - 1)]).normalize(); A.set(Math.abs(T.x) < 0.8 ? 1 : 0, 0, Math.abs(T.x) < 0.8 ? 0 : 1); A.addScaledVector(T, -A.dot(T)).normalize(); B.crossVectors(T, A); const r = r0 + (r1 - r0) * (i / (pts.length - 1)); return Array.from({ length: sides + 1 }, (_, k) => { const a = (k / sides) * TAU, d = A.clone().multiplyScalar(Math.cos(a)).addScaledVector(B, Math.sin(a)); return [p.clone().addScaledVector(d, r), d]; }); });
      for (let i = 1; i < rings.length; i++) for (let k = 0; k < sides; k++) { const [a, b, d, f] = [rings[i - 1][k], rings[i - 1][k + 1], rings[i][k + 1], rings[i][k]]; for (const [p, m] of i === rings.length - 1 && r1 < r0 * 0.2 ? [a, b, f] : [a, b, d, a, d, f]) { set.pos.push(p.x, p.y, p.z); set.nor.push(m.x, m.y, m.z); } }
  };
  // the trunk and the boughs go on into the leaves, until they are thin
  for (const { p, d, r } of ends) {
    let q = null, near = Infinity; for (const x of list) { const k = Math.hypot((p.x - x.c.x) / x.e.x, (p.y - x.c.y) / x.e.y, (p.z - x.c.z) / x.e.z); if (k < near) { near = k; q = x; } } if (!q) continue;
    const goal = V(q.c.x, q.c.y + q.e.y * 0.8, q.c.z).lerp(p.clone().addScaledVector(d, q.e.y), 0.4); P.copy(goal).sub(q.c); const l = Math.hypot(P.x / q.e.x, P.y / q.e.y, P.z / q.e.z); if (l > 0.9) goal.copy(q.c).addScaledVector(P, 0.9 / l); const long = p.distanceTo(goal), set = { root: p.clone(), pos: [], nor: [] }; if (long < r * 3 || goal.clone().sub(p).dot(d) < long * 0.3) continue; // (it is at its end already)
    const back = p.clone().addScaledVector(d, -r * 0.5), way = new THREE.QuadraticBezierCurve3(back, p.clone().addScaledVector(d, long * 0.45), goal), pts = [0, 0.2, 0.4, 0.6, 0.8, 1].map((t) => way.getPoint(t)); into(set)(pts, r * (1 + (0.42 * r) / long), r * 0.16, plain ? 6 : 12); // (as thick as the wood it goes on from, where that ends)
     nodes.push(...pts.slice(2)); wood = [...wood, ...pts.slice(2)]; out.push(set);
  }
  list.forEach((cloud, n) => {
    const { c, e } = cloud, R = (e.x + e.y + e.z) / 3, set = { root: null, pos: [], nor: [] }, branch = into(set); let seed = n * 97;
    const inside = (p, k = 0.95) => { P.copy(p).sub(c); const l = Math.hypot(P.x / e.x, P.y / e.y, P.z / e.z); if (l > k) p.copy(c).addScaledVector(P, k / l); return p; };
    // it leaves the wood that is nearest, and rather from below
    let from = nodes[0], best = Infinity; for (const w of nodes) { const k = w.distanceTo(c) + Math.max(0, w.y - (c.y - R * 0.4)) * 1.5; if (k < best) { best = k; from = w; } } set.root = from.clone();
    const drop = hanging(cloud, from), thick = Math.min(from.distanceTo(c) * 0.05 + R * 0.028, top * 0.014), spine = [from.clone()];
    if (drop) { // a long shoot, straight down
      const head = V(c.x, c.y + e.y * 0.9, c.z), m = from.clone().lerp(head, 0.55); m.y += from.distanceTo(head) * 0.14; const pts = [from.clone(), m, head]; for (let i = 1; i <= 5; i++) pts.push(V(c.x + (chance(seed + i, 1) - 0.5) * e.x * 0.9, head.y - (i / 5) * e.y * 1.75, c.z + (chance(seed + i, 2) - 0.5) * e.z * 0.9)); branch(pts, thick * 0.45, thick * 0.05, 4);
      for (let i = 0; i < (plain ? 0 : 6); i++) { const p = pts[2 + (i % 5)], q = inside(p.clone().add(Q.set(Math.cos(i * 2.4) * e.x, -e.y * 0.24, Math.sin(i * 2.4) * e.z))); branch([p, q], thick * 0.12, 0, 3); } out.push(set); return;
    }
    const end = V(c.x, c.y + e.y * (tall(cloud) ? 0.9 : 0.55), c.z), far = from.distanceTo(end), sway = Math.min(far * 0.16, Math.min(e.x, e.z) * 0.6); { const m = from.clone().lerp(end, 0.5); m.x += (chance(seed, 3) - 0.5) * sway; m.z += (chance(seed, 4) - 0.5) * sway; m.y += far * (Math.hypot(end.x - from.x, end.z - from.z) > far * 0.5 ? -0.05 : 0); const line = new THREE.CatmullRomCurve3([from.clone(), m, end]); for (let i = 1; i <= 6; i++) spine.push(line.getPoint(i / 6)); } branch(spine, thick, thick * 0.24, plain ? 5 : 7); nodes.push(...spine.slice(1));
    // from it, and from any other wood within, to all sides
    const own = [...spine.map((p, i) => [p, thick * (1 - 0.76 * (i / 6))]), ...wood.filter((w) => Math.hypot((w.x - c.x) / e.x, (w.y - c.y) / e.y, (w.z - c.z) / e.z) < 0.8).map((w) => [w, thick * 0.8])], many = Math.max(3, Math.min(plain ? 8 : 16, Math.round((room * share[n]) / all)));
    for (let i = 0; i < many; i++) {
      seed++; const u = 0.96 - ((i + 0.5) / many) * 1.4, a = i * 2.4 + n, k = Math.sqrt(Math.max(0, 1 - u * u)), tip = V(c.x + Math.cos(a) * k * e.x * 0.94, c.y + u * e.y * 0.94, c.z + Math.sin(a) * k * e.z * 0.94); let S = own[0], near = Infinity; for (const o of own) { const d = o[0].distanceTo(tip) + Math.max(0, o[0].y - tip.y + o[0].distanceTo(tip) * 0.35) * 1.2 + chance(seed, 5) * 0.02 * R; if (d < near) { near = d; S = o; } }
      const [s, r] = S, l = s.distanceTo(tip), r0 = Math.min(r * 0.62, l * 0.035), bend = s.clone().lerp(tip, 0.5); bend.x += (chance(seed, 6) - 0.5) * l * 0.24; bend.z += (chance(seed, 7) - 0.5) * l * 0.24; bend.y += (chance(seed, 8) - 0.35) * l * 0.2; inside(bend); const way = new THREE.QuadraticBezierCurve3(s, bend, tip); branch([0, 0.3, 0.65, 1].map((t) => way.getPoint(t)), r0, r0 * 0.22, plain ? 4 : 5);
      const twig = (at, dir, long, thin, left) => { const q = inside(at.clone().addScaledVector(dir, long)), mid = at.clone().lerp(q, 0.55); mid.y -= long * 0.05; branch([at, mid, q], thin, 0, 3); if (!left) return; for (let j = 0; j < 2; j++) { seed++; const d = dir.clone().add(Q.set(chance(seed, 9) - 0.5, (chance(seed, 10) - 0.35) * 0.9, chance(seed, 11) - 0.5).multiplyScalar(1.7)).normalize(); twig(at.clone().lerp(q, 0.38 + j * 0.3), d, long * 0.55, thin * 0.6, left - 1); } };
      for (let j = 0; j < (plain ? 2 : 5); j++) { seed++; const t = 0.3 + j * (plain ? 0.35 : 0.16), at = way.getPoint(t), dir = way.getTangent(t).add(Q.set(chance(seed, 9) - 0.5, (chance(seed, 10) - 0.3) * 0.8, chance(seed, 11) - 0.5).multiplyScalar(1.9)).normalize(); twig(at, dir, l * (0.5 - t * 0.2), r0 * (0.62 - t * 0.3), plain ? 0 : 1); }
    }
    out.push(set);
  });
  return out;
}

// ── a tree that is being made ── b: a Builder with its shapes, before they are joined · leaf, bark: what its leaves and its wood are called in it · also: what else falls, like fruit
//   → (name, geo) to be told of each shape once they are joined
export function shedding(b, { leaf = 'main', bark, also = [] }) {
  const leaves = b.parts[leaf] || [], timber = b.parts[bark] || [], stems = timber.filter((g) => !g.userData.falls), tables = {}, clouds = [], box = new THREE.Box3(), v = V(); if (!leaves.length || !stems.length) return () => {};
  const bounds = (g, from, n) => { const p = g.attributes.position; box.makeEmpty(); for (let i = from; i < from + n; i++) box.expandByPoint(v.fromBufferAttribute(p, i)); return { c: box.getCenter(V()), e: box.getSize(V()).multiplyScalar(0.5) }; };
  const whole = leaves.map((g) => bounds(g, 0, g.attributes.position.count)), widest = Math.max(...whole.map((q) => Math.max(q.e.x, q.e.y, q.e.z)));
  let nth = 0; const itemsOf = (list, falls) => { const items = []; let at = 0; list.forEach((g, i) => {
    const n = g.attributes.position.count, { core, cards } = g.userData, B = falls ? bounds(g, 0, n) : whole[i], small = n <= 48 || Math.max(B.e.x, B.e.y, B.e.z) < widest * 0.16, solid = core ?? (small ? 0 : n), each = cards || n;
    if (!falls && (!small || cards)) clouds.push(B); if (solid) { const { c } = solid === n ? B : bounds(g, 0, solid); items.push(at, solid, c.x, c.y, c.z, 0, CORE); }
    for (let k = solid; k < n; k += each) { const m = Math.min(each, n - k), { c } = m === n ? B : bounds(g, k, m); items.push(at + k, m, c.x, c.y, c.z, (falls ? 0.45 : 0.88) * chance(++nth, 21) + 0.02, LEAF); } at += n;
  }); return items; };
  tables[leaf] = itemsOf(leaves, false); for (const k of also) if (b.parts[k]) tables[k] = itemsOf(b.parts[k], true);
  // its branches, as dark or light as the wood they grow from
  const wood = [], hue = [0, 0, 0]; let high = 0, lit = 0; for (const g of stems) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) high = Math.max(high, p.getY(i)); }
  for (const g of stems) { const p = g.attributes.position, q = g.attributes.color, by = Math.max(1, Math.floor(p.count / 90)); for (let i = 0; i < p.count; i += by) if (p.getY(i) > high * 0.3) wood.push(V().fromBufferAttribute(p, i)); if (q) for (let i = 0; i < p.count; i += 3) if (p.getY(i) > high * 0.6) { hue[0] += q.getX(i); hue[1] += q.getY(i); hue[2] += q.getZ(i); lit++; } }
  // where each of them was cut off, unless another goes on from there
  const ends = [], low = V(), up = V(), d = V(), all = stems.map((g) => { const p = g.attributes.position; const by = Math.max(1, Math.floor(p.count / 700)); return Array.from({ length: Math.floor(p.count / by) }, (_, i) => V().fromBufferAttribute(p, i * by)); });
  all.forEach((pts) => {
    let y0 = Infinity, y1 = -Infinity; for (const p of pts) { y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); } if (y1 < high * 0.35) return; const half = (y0 + y1) / 2, mean = (l, to) => { to.set(0, 0, 0); l.forEach((p) => to.add(p)); return to.multiplyScalar(1 / Math.max(1, l.length)); }; mean(pts.filter((p) => p.y <= half), low); mean(pts.filter((p) => p.y > half), up); d.copy(up).sub(low).normalize(); if (!(d.lengthSq() > 0.5)) return;
    const far = pts.map((p) => p.dot(d)), t1 = Math.max(...far), t0 = Math.min(...far), tip = pts.filter((_, i) => far[i] > t1 - (t1 - t0) * 0.05), p = mean(tip, V()), r = tip.reduce((m, q) => Math.max(m, v.copy(q).sub(p).addScaledVector(d, -v.dot(d)).length()), 0);
    if (r < high * 0.0025 || r > (t1 - t0) * 0.4 /* (it lies the other way) */ || all.some((l) => l !== pts && l.some((q) => { v.copy(q).sub(p); const on = v.dot(d); return on > r * 0.8 && on < r * 5 && v.addScaledVector(d, -on).length() < r * 1.3; }))) return; ends.push({ p, d: d.clone(), r });
  });
  const coloured = !!stems[0].attributes.color, twigs = []; let at = 0; for (const g of timber) { const n = g.attributes.position.count; const { falls, cards } = g.userData; if (falls) for (let k = 0; k < n; k += cards || n) { const m = Math.min(cards || n, n - k), { c } = bounds(g, k, m); twigs.push(at + k, m, c.x, c.y, c.z, (cards ? 0.88 : 0.45) * chance(++nth, 21) + 0.02, LEAF); } at += n; } // (some fruit counts as wood, and the leaves of hops)
  for (const { root, pos, nor } of branches(clouds, wood, ends)) {
    const g = new THREE.BufferGeometry(), n = pos.length / 3; g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    if (coloured) { const c = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) c[i] = lit ? hue[i % 3] / lit : 0.85; g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.userData.coloured = true; }
    const { base } = b; b.base = new THREE.Matrix4(); b.add(bark, g, new THREE.Matrix4()); b.base = base; twigs.push(at, n, root.x, root.y, root.z, 0, TWIG); at += n; g.dispose();
  }
  if (twigs.length) tables[bark] = twigs;
  return (name, geo) => { if (tables[name]) shed(geo, tables[name]); };
}
// from now on this shape can lose what `items` lists; it stands in full leaf
export function shed(geo, items) {
  geo.computeBoundingBox(); geo.computeBoundingSphere(); // (with all of it: they stay as they are while it changes)
  geo.userData = { ...geo.userData, sheds: { items: Float64Array.from(items), base: geo.attributes.position.array.slice() } }; bareTo(geo, 0); return geo;
}
// what a shape can lose, once it has been moved by m and stands behind `at` other corners
export const carried = ({ items }, m, at) => { const out = Array.from(items), p = V(); for (let i = 0; i < out.length; i += W) { out[i] += at; p.set(out[i + 2], out[i + 3], out[i + 4]).applyMatrix4(m); out[i + 2] = p.x; out[i + 3] = p.y; out[i + 4] = p.z; } return out; };

// How much of it is left. bare: 0 (in full leaf) to 1 (nothing but branches)
export function bareTo(geo, bare) {
  const { items, base } = geo.userData.sheds, at = geo.attributes.position, p = at.array, grown = step(0.08, 0.4, bare), core = 1 - step(0.05, 0.8, bare);
  for (let i = 0; i < items.length; i += W) {
    const what = items[i + 6], t = items[i + 5], k = what === TWIG ? grown : what === CORE ? core : 1 - step(t, t + 0.1, bare), x = items[i + 2], y = items[i + 3], z = items[i + 4], from = items[i] * 3, to = from + items[i + 1] * 3;
    if (k === 1) for (let j = from; j < to; j++) p[j] = base[j]; else for (let j = from; j < to; j += 3) { p[j] = x + (base[j] - x) * k; p[j + 1] = y + (base[j + 1] - y) * k; p[j + 2] = z + (base[j + 2] - z) * k; }
  }
  at.needsUpdate = true;
}

// The trees of one room. (Shapes are shared by every room that has such a tree, so a room changes copies of its own.)
export function createFall() {
  const mine = new Map(), state = new WeakMap(); let bare = 0, ever = false, told = 0;
  return {
    get bare() { return bare; },
    set(k) { bare = Math.round(Math.min(1, Math.max(0, k)) * 64) / 64; ever ||= bare > 0; },
    dress(o) { const g = o.geometry; if (!ever || !g?.userData.sheds) return; let own = state.has(g) ? g : mine.get(g); if (!own) mine.set(g, (own = g.clone())); if (state.get(own) !== bare) { bareTo(own, bare); state.set(own, bare); } o.geometry = own; },
    // whether the trees look different enough from last time for the shadows to be drawn again
    get fell() { if (bare === told || (Math.abs(bare - told) < 0.08 && bare > 0 && bare < 1)) return false; told = bare; return true; },
    dispose() { mine.forEach((g) => g.dispose()); mine.clear(); },
  };
}
