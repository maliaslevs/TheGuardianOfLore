import * as THREE from 'three';
import { mesh, place, sphere } from './mesh';

// What is worn on the head. R: the head's radius, as everything here is measured by it; the middle of the head is at 0
const GOLD = '#e5b93a', BRASS = '#d9ab45', FINE = { metal: 0.75, rough: 0.26, asIs: true }, { sin, cos, PI, max, min, abs, hypot } = Math, TAU = PI * 2;
const soft = (a, b, v) => { const t = min(1, max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); }, bell = (v) => Math.exp(-v * v), V = (x, y, z) => new THREE.Vector3(x, y, z);
// a net from at(u, v) → [x, y, z], both 0–1 · closed: u goes round
function net(nu, nv, at, closed = true) {
  const pos = [], idx = [], w = nu + 1; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) pos.push(...at(closed && i === nu ? 0 : i / nu, j / nv)); for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * w + i; idx.push(a, a + 1, a + w, a + 1, a + w + 1, a + w); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  if (closed) { const n = g.attributes.normal, p = V(); for (let j = 0; j <= nv; j++) { p.fromBufferAttribute(n, j * w).add(V().fromBufferAttribute(n, j * w + nu)).normalize(); for (const i of [0, nu]) n.setXYZ(j * w + i, p.x, p.y, p.z); } } return g;
}
// a bar along a line of points, as thick as r(t) says
function bar(points, r, closed = false, n = 90) {
  const c = new THREE.CatmullRomCurve3(points, closed), f = c.computeFrenetFrames(n, closed), P = V();
  return net(14, n, (u, t) => { const i = Math.round(t * n), k = r(t), a = u * TAU; c.getPointAt(t, P); return [P.x + (f.normals[i].x * cos(a) + f.binormals[i].x * sin(a)) * k, P.y + (f.normals[i].y * cos(a) + f.binormals[i].y * sin(a)) * k, P.z + (f.normals[i].z * cos(a) + f.binormals[i].z * sin(a)) * k]; });
}
const loop = (n, at) => Array.from({ length: n }, (_, i) => V(...at((i / n) * TAU))), gem = (r, color) => { const m = sphere(r, color, { rough: 0.08, metal: 0.1, glow: true }); m.material.emissiveIntensity = 0.35; return m; };
const cloth = { double: true, asIs: true, rough: 0.86 };

function helmet(g, a, R, horns) {
  // a bowl that comes to a soft ridge, longer at the back, with a brass band, rivets and a guard for the nose
  const low = (t) => 0.06 - 0.36 * soft(-0.25, -0.95, cos(t)), bowl = (t, k, out = 0) => { const e = k * PI / 2, r = sin(e), y = cos(e), l = low(t), ridge = 0.05 * bell(sin(t) * r / 0.13); return [sin(t) * r * (1.13 + out) * R, ((y > 0.001 ? y ** 0.92 : 0) * (1.02 + ridge + out) + l * soft(0.72, 1, k) - 0.02) * R, cos(t) * r * (1.16 + out - (cos(t) < 0 ? 0.03 : 0)) * R]; };
  g.add(mesh(net(56, 26, (u, v) => bowl(u * TAU, v)), a.metal, { ...FINE, double: true }));
  g.add(mesh(bar(loop(40, (t) => bowl(t, 1, 0.012)), () => R * 0.062, true), BRASS, FINE));
  g.add(mesh(bar(Array.from({ length: 15 }, (_, i) => { const k = i / 14 * 2 - 1, p = bowl(k > 0 ? 0 : PI, abs(k), 0.012); return V(...p); }), () => R * 0.045), BRASS, FINE));
  for (let i = 0; i < 12; i++) { const t = ((i + 0.5) / 12) * TAU, p = bowl(t, 0.82, 0.012); g.add(place(sphere(R * 0.036, BRASS, FINE), ...p)); }
  { const s = new THREE.Shape(); s.moveTo(-0.1, 0.05); s.lineTo(0.1, 0.05); s.quadraticCurveTo(0.07, -0.2, 0.085, -0.42); s.quadraticCurveTo(0, -0.54, -0.085, -0.42); s.quadraticCurveTo(-0.07, -0.2, -0.1, 0.05); const n = new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 4, curveSegments: 10 }); n.scale(R, R, R); g.add(place(mesh(n, a.metal, FINE), 0, R * 0.05, R * 1.13, 0.02)); }
  if (horns) for (const s of [-1, 1]) {
    const way = [[1.02, 0.42, 0.05], [1.42, 0.5, 0.06], [1.72, 0.78, 0.1], [1.78, 1.18, 0.16], [1.6, 1.52, 0.2]].map(([x, y, z]) => V(s * x * R, y * R, z * R));
    g.add(mesh(bar(way, (t) => R * (0.2 * (1 - t) ** 0.75 + 0.012) * (1 + 0.035 * sin(t * 60) * (1 - t))), '#efe2c6', { rough: 0.5, asIs: true })); const p = way[0].clone().lerp(way[1], 0.22), q = V(s, 0.2, 0).normalize(), c = mesh(new THREE.TorusGeometry(R * 0.2, R * 0.05, 10, 28), BRASS, FINE); c.position.copy(p); c.quaternion.setFromUnitVectors(V(0, 0, 1), q); g.add(c);
  }
}
function hood(g, a, R) {
  // round the face, over the hair to a soft point behind, and gathered round the neck
  const open = 0.74, at = (u, v, out = 0) => { const t = open + u * (TAU - 2 * open), e = v * PI, y = cos(e * 0.86), r = sin(max(0.0, e * 0.86)) ** 0.82, back = soft(0.2, -1, cos(t)), tip = back * bell((v - 0.24) / 0.24), k = 1.1 + out; const pinch = 1 - 0.2 * soft(0.72, 1, v), fold = 0.028 * soft(0.5, 0.95, v) * sin(t * 7 + 1); return [sin(t) * r * k * R * (1 - 0.12 * tip) * (pinch + fold), (y * 1.2 + 0.0 + 0.06 * tip) * R, (cos(t) * r * k * (pinch + fold) - 0.04 - 0.36 * tip + 0.12 * soft(0.5, 0, v) * (1 - back)) * R]; };
  g.add(mesh(net(60, 34, (u, v) => at(u, v), false), a.primary, cloth));
  const edge = []; for (let i = 26; i >= 1; i--) edge.push(V(...at(0, i / 26))); edge.push(V(...at(0, 0.0))); for (let i = 1; i <= 26; i++) edge.push(V(...at(1, i / 26))); g.add(mesh(bar(edge, () => R * 0.062, false, 120), a.secondary, { rough: 0.8, asIs: true }));
  g.add(mesh(bar(Array.from({ length: 30 }, (_, i) => V(...at(i / 29, 1))), () => R * 0.075, false, 80), a.primary, { rough: 0.86, asIs: true }));
}
function wizardHat(g, a, R) {
  const brim = (t, k) => { const r = 0.98 + k * (0.92 + 0.07 * sin(t * 2 + 0.6)); return [sin(t) * r * R, (0.58 + k * k * (0.1 * sin(t * 2 - 0.9) + 0.07 * sin(t * 3 + 1) - 0.14) - 0.12 * cos(t) * 0.5) * R, cos(t) * r * R * 1.02]; };
  const lay = (d) => net(64, 12, (u, v) => { const p = brim(u * TAU, v); p[1] += d * R; return p; }); g.add(mesh(lay(0), a.primary, cloth)); const under = mesh(lay(-0.035), a.primary, cloth); under.material.color.multiplyScalar(0.72); g.add(under);
  g.add(mesh(bar(loop(64, (t) => brim(t, 1).map((v, i) => (i === 1 ? v - 0.017 * R : v))), () => R * 0.036, true, 128), a.secondary, { rough: 0.8, asIs: true }));
  // the cone leans back and its tip falls over; it creases where it bends
  const way = new THREE.CatmullRomCurve3([[0, 0.48, 0], [0, 1.05, -0.05], [0.03, 1.72, -0.24], [0.12, 2.25, -0.62], [0.3, 2.42, -1.12], [0.44, 2.2, -1.5]].map((p) => V(...p).multiplyScalar(R))), n = 54, f = [], P = V(), T = V();
  for (let i = 0; i <= n; i++) { way.getPointAt(i / n, P); way.getTangentAt(i / n, T); const x = V(1, 0, 0).addScaledVector(T, -T.x).normalize(), z = V().crossVectors(x, T).normalize(); f.push([P.clone(), x, z]); }
  g.add(mesh(net(48, n, (u, v) => { const [p, x, z] = f[Math.round(v * n)], t = u * TAU, r = R * (1.03 * (1 - v) ** 0.86 + 0.035 * (1 - v ** 9)) * (1 + (0.075 * bell((v - 0.42) / 0.07) - 0.07 * bell((v - 0.5) / 0.04) + 0.06 * bell((v - 0.64) / 0.06) - 0.08 * bell((v - 0.72) / 0.035)) * (1 - 0.5 * cos(t + PI))); return [p.x + (x.x * sin(t) + z.x * cos(t)) * r, p.y + (x.y * sin(t) + z.y * cos(t)) * r, p.z + (x.z * sin(t) + z.z * cos(t)) * r]; }), a.primary, cloth));
  g.add(mesh(net(48, 8, (u, v) => { const t = u * TAU, k = 1.1 + 0.03 * sin(v * PI) - v * 0.08; return [sin(t) * k * R, (0.56 + v * 0.27 - 0.06 * cos(t)) * R, (cos(t) * k - 0.01 - v * 0.02) * R]; }), a.secondary, cloth));
  const s = new THREE.Shape(), h = new THREE.Path(), sq = (o, w) => { o.moveTo(-w, -w); o.lineTo(w, -w); o.lineTo(w, w); o.lineTo(-w, w); o.lineTo(-w, -w); }; sq(s, 0.15); sq(h, 0.085); s.holes.push(h); const b = new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 4 }); b.scale(R, R, R); g.add(place(mesh(b, a.metal, FINE), 0, R * 0.63, R * 1.09, -0.12));
}
function crown(g, a, R) {
  // eight rounded points, taller at the front, with a rolled foot and a ball on each
  const N = 8, tall = (t) => 0.27 + (0.2 + 0.1 * soft(-0.2, 1, cos(t))) * (0.5 + 0.5 * cos(t * N)) ** 1.5, at = (t, v, d) => { const r = 0.86 + 0.09 * v * v + d; return [sin(t) * r * R, (0.5 + tall(t) * v) * R, cos(t) * r * R]; };
  g.add(mesh(net(160, 12, (u, v) => { const k = v * 2, out = k <= 1; return at(u * TAU, out ? k : 2 - k, out ? 0.02 : -0.02); }), GOLD, { ...FINE, double: true }));
  g.add(mesh(bar(loop(48, (t) => at(t, 0.02, 0.012)), () => R * 0.05, true), GOLD, FINE), mesh(bar(loop(48, (t) => { const p = at(t, 0, 0.02); p[1] += R * 0.2; return p; }), () => R * 0.02, true), GOLD, FINE));
  for (let i = 0; i < N; i++) { const t = (i / N) * TAU; g.add(place(sphere(R * 0.052, GOLD, FINE), ...at(t, 1.06, 0))); const p = at(t, 0, 0.035); p[1] += R * 0.115; const j = place(gem(R * (i ? 0.045 : 0.07), i % 2 ? a.secondary : a.primary), ...p); j.scale.z = 0.6; j.rotation.y = t; g.add(j); }
}
function circlet(g, a, R) {
  const dip = (t) => 0.36 - 0.13 * bell(((t + PI) % TAU - PI) / 0.32) - 0.1 * (0.5 - 0.5 * cos(t)), ring = (up, r) => loop(72, (t) => [sin(t) * 0.99 * R, (dip(t) + up(t)) * R, cos(t) * 0.99 * R]), near = (t) => bell(((t + PI) % TAU - PI) / 0.75);
  g.add(mesh(bar(ring(() => 0), () => R * 0.026, true, 140), GOLD, FINE), mesh(bar(ring((t) => 0.11 * near(t) * (0.55 + 0.45 * cos(t * 9))), () => R * 0.017, true, 180), GOLD, FINE));
  const big = place(gem(R * 0.085, a.primary), 0, R * 0.2, R * 1.0); big.scale.set(0.8, 1.15, 0.55); g.add(big, place(mesh(new THREE.TorusGeometry(R * 0.082, R * 0.018, 8, 30), GOLD, FINE), 0, R * 0.2, R * 1.0)); g.children.at(-1).scale.set(0.84, 1.2, 1);
  for (const s of [-1, 1]) { const t = s * 0.34, p = place(gem(R * 0.036, a.primary), sin(t) * R, (dip(t < 0 ? t + TAU : t) + 0.05) * R, cos(t) * R * 1.005); g.add(p); }
}

export function buildHeadgear(sock, a, R, dims) {
  const hg = a.headgear, g = new THREE.Group(), helm = hg === 'helmet' || hg === 'horned_helm'; if (hg === 'none') return;
  // a head is deeper than it is wide, and hair takes some room
  const hair = helm || a.hair === 'bald' ? 0 : hg === 'hood' ? 0.13 : hg === 'circlet' ? 0.03 : { long: 0.07, bob: 0.06, wavy: 0.1, wild: 0.14, curly: 0.14, coily: 0.16 }[a.hair] ?? 0.03; g.scale.set((dims.width / (R * 2)) * (1 + hair), 1, (dims.depth / (R * 2)) * (1 + hair)); if (helm) g.position.set(0, R * 0.24, -R * 0.06); sock.add(g);
  if (helm) helmet(g, a, R, hg === 'horned_helm');
  if (hg === 'hood') hood(g, a, R);
  if (hg === 'wizard_hat') wizardHat(g, a, R);
  if (hg === 'crown') crown(g, a, R);
  if (hg === 'circlet') circlet(g, a, R);
}
