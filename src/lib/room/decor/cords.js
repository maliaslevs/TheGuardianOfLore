import * as THREE from 'three';
import { Builder, seeded } from '../builder';
import { leafShapes } from './lushPieces';
import { ROOT, curtain, drip } from './rockPieces';

// What a hanging piece hangs by once it has been lowered from the ceiling:
// a chain, a rope, a climbing plant… It grows as the piece goes down. All of it
// starts at the piece and goes up, so lowering a piece adds more at the top.
//   by: { kind, at: [[x, z, y]] } the places it is held at, in the piece's own metres
const TAU = Math.PI * 2, V = (x, y, z) => new THREE.Vector3(x, y, z), M4 = () => new THREE.Matrix4();
const ball = (r, w = 6, h = 5) => new THREE.SphereGeometry(r, w, h), ring = (r, t, n = 12) => new THREE.TorusGeometry(r, t, 6, n), cyl = (a, b, h, n = 8) => new THREE.CylinderGeometry(a, b, h, n);
const tube = (pts, r, sides = 6) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), Math.max(4, pts.length * 2), r, sides);
const plate = (b, mat, x, y, z, r) => b.add(mat, new THREE.LatheGeometry([[0.001, 0], [r, 0], [r * 0.94, -0.012], [r * 0.34, -0.03], [r * 0.2, -0.05], [0.001, -0.052]].map((p) => new THREE.Vector2(...p)), 20), { p: [x, y, z] }); // where it is fixed to the ceiling
const straight = (b, mat, x, z, y0, y1, r) => b.add(mat, cyl(r, r, y1 - y0), { p: [x, (y0 + y1) / 2, z] });
// a stem winding up round (x, z); → where it is at height y
const winding = (x, z, r, turns, a) => (y) => V(x + Math.cos(a + y * turns) * r, y, z + Math.sin(a + y * turns) * r);
const stem = (b, mat, f, y0, y1, r, from) => { const n = Math.max(2, Math.ceil((y1 - y0) / 0.09)), pts = Array.from({ length: n + 1 }, (_, i) => f(y0 + ((y1 - y0) * i) / n)); if (from) pts[0].copy(from); b.add(mat, tube(pts, r), {}); };
const leafy = (b, geo, p, turn, tip) => b.add('leaf', geo, M4().makeRotationY(turn).multiply(M4().makeRotationX(tip)).setPosition(p.x, p.y, p.z));

const KINDS = {
  // the rock itself, a little thicker the further up it goes
  rock(b, [x, z, , r, seed], y1) { drip(b, 'main', x, z, -0.03, y1 + ROOT, (y) => r * (1.01 + 0.3 * Math.max(0, y) / (y1 + 0.6)), seed); },
  curtain(b, [, , , w, d], y1) { curtain(b, 'main', w, d, () => 0.02, y1 + ROOT); },
  chain(b, [x, z, y0], y1, i, mat = 'main', k = 1) { const step = 0.047 * k, n = Math.floor((y1 - y0 - 0.03) / step); for (let j = 0; j <= n; j++) b.add(mat, ring(0.0155 * k, 0.0042 * k), { p: [x, y0 + j * step + 0.01, z], r: [0, (j % 2) * (Math.PI / 2), 0], s: [0.7, 1.75, 1] }); if (y1 - y0 > 0.06) { straight(b, mat, x, z, y0 + Math.max(0, n) * step, y1, 0.0042 * k); plate(b, mat, x, y1, z, 0.045 * k); } },
  // the thin dark wire of a lamp
  cable: (b, [x, z, y0], y1) => straight(b, 'dark', x, z, y0, y1, 0.0032),
  heavy: (b, at, y1, i) => KINDS.chain(b, at, y1, i, 'main', 1.7),
  rope(b, [x, z, y0], y1) { straight(b, 'rope', x, z, y0, y1, 0.007); const f = winding(x, z, 0.0055, 70, 0); for (let y = y0; y < y1 - 0.02; y += 0.35) stem(b, 'rope', f, y, Math.min(y1, y + 0.37), 0.0042); b.add('rope', ball(0.019, 10, 8), { p: [x, y0 + 0.01, z] }); if (y1 - y0 > 0.1) b.add('dark', ring(0.018, 0.005, 14), { p: [x, y1 - 0.016, z] }); },
  // rope with something green climbing it (hanging baskets and pots)
  ivy(b, at, y1, i) {
    KINDS.rope(b, at, y1); const [x, z, y0] = at, r = seeded(31 + i), f = winding(x, z, 0.022, 9, i * 2); if (y1 - y0 < 0.05) return; stem(b, 'leaf', f, y0, y1, 0.0045);
    for (let y = y0 + 0.02, j = 0; y < y1 - 0.02; y += 0.034, j++) { const p = f(y), a = j * 2.4 + r(); leafy(b, leafShapes.ivyLeaf(0.05 + r() * 0.04), p, a, 1.5 + r() * 0.9); if (j % 7 === 3) { const l = Math.min(0.45, 0.14 + r() * 0.32, y - y0 + 0.14), out = V(Math.sin(a) * 0.09, 0, Math.cos(a) * 0.09), q = p.clone().add(out); b.add('leaf', tube([p, p.clone().addScaledVector(out, 0.7).add(V(0, 0.03, 0)), q.clone().add(V(0, -l * 0.4, 0)), q.clone().add(V(out.x * 0.3, -l, out.z * 0.3))], 0.003, 5), {}); for (let k = 0; k < l / 0.05; k++) leafy(b, leafShapes.ivyLeaf(0.045 + r() * 0.03), q.clone().add(V(0, -k * 0.05, 0)), a + k * 2.2, 2.1 + r() * 0.6); } } // runners that trail down
  },
  // woody stems twined together, with leaves and hanging flowers
  wisteria(b, [x, z, y0], y1, i) {
    const r = seeded(11 + i * 5), L = y1 - y0; if (L < 0.03) return; const two = [winding(x, z, 0.03, 5.5, i), winding(x, z, 0.03, 5.5, i + Math.PI)]; two.forEach((f, j) => stem(b, 'bark', f, y0 - 0.03, y1, 0.013 - j * 0.004, V(x, y0 - 0.03, z)));
    for (let y = y0 + 0.03, j = 0; y < y1; y += 0.055, j++) {
      const p = two[j % 2](y), a = j * 2.4 + r() * 0.8; for (let k = 0; k < 2; k++) leafy(b, leafShapes.blade(0.05, 0.13 + r() * 0.07, 0.8, 3), p, a + k * 1.9, 0.9 + r() * 0.9);
      if (j % 3 !== 1) continue; const l = 0.16 + r() * 0.3, out = 0.05 + r() * 0.09, c = V(p.x + Math.sin(a) * out, p.y, p.z + Math.cos(a) * out); b.add('bark', tube([p, p.clone().lerp(c, 0.6).add(V(0, 0.02, 0)), c], 0.003, 5), {});
      for (let k = 0; k < l / 0.034; k++) { const t = (k * 0.034) / l, q = 0.046 * (1 - t) + 0.007; for (let m = 0; m < 3; m++) { const e = k * 1.3 + m * 2.1; b.add((k + m) % 3 ? 'second' : 'main', ball(0.017 * (1 - t * 0.5)), { p: [c.x + Math.cos(e) * q, c.y - 0.01 - k * 0.034, c.z + Math.sin(e) * q], s: [1, 0.8, 1] }); } }
    }
  },
  // the stalk of a great flower
  stalk(b, [x, z, y0], y1, i) { const f = (y) => { const t = Math.min(1, (y - y0) / 0.3) * Math.min(1, Math.max(0, y1 - y) / 0.2); return V(x + Math.sin(y * 6) * 0.03 * t, y, z + Math.cos(y * 4.3) * 0.02 * t); }; if (y1 - y0 < 0.03) return; stem(b, 'main', f, y0, y1, 0.009); for (let y = y0 + 0.16, j = 0; y < y1 - 0.05; y += 0.21, j++) { const p = f(y); b.add('main', leafShapes.blade(0.06, 0.2, 1.4), M4().makeRotationY(j * 2.4 + i).multiply(M4().makeRotationX(1.1)).setPosition(p.x, p.y, p.z)); if (j % 2) b.add('main', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 12 }, (_, k) => V(p.x + Math.sin(k * 0.8) * 0.05 * (1 - k / 14) + 0.04, p.y - k * 0.006, p.z + Math.cos(k * 0.8) * 0.05 * (1 - k / 14)))), 26, 0.003, 5), {}); } plate(b, 'main', x, y1, z, 0.05); },
  // little lamps all the way up
  lamps(b, [x, z, y0], y1) { straight(b, 'dark', x, z, y0, y1, 0.004); const hues = ['amber', 'ruby', 'sapphire', 'emerald', 'amethyst']; for (let y = y0 + 0.2, j = 0; y < y1 - 0.08; y += 0.24, j++) { b.add('main', cyl(0.008, 0.02, 0.025, 12), { p: [x, y, z] }); b.add(hues[j % 5], ball(0.03, 14, 10), { p: [x, y - 0.04, z], s: [1, 1.25, 1] }); } plate(b, 'main', x, y1, z, 0.03); },
  // a gathered length of the same cloth
  cloth(b, [x, z, y0], y1) { const L = y1 - y0; if (L < 0.03) return; const n = Math.max(6, Math.ceil(L / 0.06)), g = new THREE.CylinderGeometry(0.05, 0.05, L, 26, n, true), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) + L / 2, a = Math.atan2(p.getZ(i), p.getX(i)), e = Math.min(1, y / 0.18, (L - y) / 0.18 + 0.25), k = (0.4 + 0.75 * Math.max(0, e)) * (1 + 0.24 * Math.cos(a * 5 + y * 5)); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } g.computeVertexNormals(); b.add('main', g, { p: [x, y0 + L / 2, z] }); b.add('second', ring(0.032, 0.009, 20), { p: [x, y1 - 0.02, z], r: [Math.PI / 2, 0, 0] }); for (let y = y0 + 0.6; y < y1 - 0.3; y += 0.6) b.add('second', ring(0.064, 0.007, 22), { p: [x, y, z], r: [Math.PI / 2, 0, 0] }); },
  // twine with more bunches drying on it
  herbs(b, at, y1, i) { KINDS.rope(b, at, y1); const [x, z, y0] = at, r = seeded(3 + i); for (let y = y0 + 0.3, j = 0; y < y1 - 0.04; y += 0.3, j++) { b.add('rope', ring(0.014, 0.006, 12), { p: [x, y, z], r: [Math.PI / 2, 0, 0] }); for (let k = 0; k < 9; k++) leafy(b, leafShapes.blade(0.022, 0.15 + r() * 0.07, 0.3, 3), V(x, y, z), k * 0.7, Math.PI - 0.12 - r() * 0.4); } },
};

const BY = { hangplant: ['ivy'], hangbasket: ['ivy'], wisteria: ['wisteria', [[-0.62, 0.03, -0.03], [-0.2, -0.03, -0.03], [0.22, 0.03, -0.02], [0.62, 0, -0.04]]], bellflower: ['stalk'], stringlamps: ['lamps', [[-1.2, 0, -0.02], [1.2, 0, -0.02]]], swag: ['cloth', [[-1.18, 0, -0.02], [1.18, 0, -0.02]]], lampcluster: ['heavy'] };
// How a piece hangs. P: what is known about it (pieces.js, or furniture of a room), box: the space it takes up
export function hangingBy(it, P, name, box) {
  if (P?.by?.kind) return P.by; if (P?.by) return { kind: P.by[0], at: P.by[1] || [[0, 0, 0]] }; const own = BY[it.k]; if (own) return { kind: own[0], at: own[1] || [[0, 0, 0]] };
  const w = box ? (box.max.x - box.min.x) / 2 : 0.2, d = box ? (box.max.z - box.min.z) / 2 : 0.2, x = box ? (box.max.x + box.min.x) / 2 : 0, z = box ? (box.max.z + box.min.z) / 2 : 0, y = box ? box.max.y : 0, sides = (k) => [[x - w * k, z, y - 0.02], [x + w * k, z, y - 0.02]];
  if (/wisteria/i.test(name)) return { kind: 'wisteria', at: [-0.7, -0.24, 0.24, 0.7].map((k) => [x + w * k, z, y - 0.05]) };
  if (/basket|plant|fern/i.test(name)) return { kind: 'ivy', at: [[x, z, y]] };
  if (/flower/i.test(name)) return { kind: 'stalk', at: [[x, z, y]] };
  if (/herb/i.test(name)) return { kind: 'herbs', at: sides(0.7) };
  if (/string of/i.test(name)) return { kind: 'lamps', at: sides(0.97) };
  if (/rope/i.test(name)) return { kind: 'rope', at: [-0.9, -0.3, 0.3, 0.9].map((k) => [x + w * k, z, y - 0.02]) };
  if (/wheel/i.test(name)) return { kind: 'rope', at: [0, 1, 2, 3].map((i) => [x + Math.cos((i / 4) * TAU) * w * 0.8, z + Math.sin((i / 4) * TAU) * d * 0.8, y - 0.03]) };
  return { kind: /chandelier|cluster|ceiling/i.test(name) ? 'heavy' : 'chain', at: [[x, z, y]] };
}
// → [{ part, geo }]; tops: how far up each of its places goes
export function buildCords({ kind, at }, tops) {
  const b = new Builder(); at.forEach((p, i) => { if (tops[i] - (p[2] || 0) > 0.012) KINDS[kind](b, [p[0], p[1], p[2] || 0, ...p.slice(3)], tops[i], i); });
  return Object.keys(b.parts).length ? b.build({}, ['rock', 'curtain'].includes(kind) ? { main: 1.4 } : {}).children.map((m) => { m.material.dispose(); return { part: m.name, geo: m.geometry }; }) : [];
}
