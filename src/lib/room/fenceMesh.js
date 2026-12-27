import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { fenceGate, fenceHigh, fenceOf, fenceParts, stoneWall } from '@/lib/fences';

// Builds a fence out of its parts (lib/fences.js), for a room or for the 3D map.
//   len: metres · gaps: [{ u0, u1, open: no gate in it }] · P(u, z) → [x, z] on the ground, z out from the middle · N(u) → [x, z], the way z goes
//   put(material, geometry): where each piece goes, already in its place · curved: it bends, so long pieces are divided
//   sink: how far what stands on the ground goes into it · y0: where the ground is
const lerp = (a, b, t) => a + (b - a) * t, UP = new THREE.Vector3(0, 1, 0);
const odd = (i, k = 1) => { const s = Math.sin(i * 91.7 + k * 47.3) * 24634.6345; return s - Math.floor(s); };

//   slim: how deep it may be at most, for a thick wall that is only a railing
//   Y(u): how high the ground is along it, for one that climbs (a stair railing)
export function buildFence(style, { len, gaps = [], P, N, put, curved = false, coarse = false, sink = 0, y0 = 0, Y = null, at = {}, slim = 0 }) {
  const h = fenceHigh(style, at), f = fenceOf(style), sides = coarse ? 5 : 8, base = (u) => y0 + (Y ? Y(u) : 0);
  // axes at a place: along it, up, out
  const frame = (u, y, z, turn = 0) => { const n = N(u), X = new THREE.Vector3(n[1], 0, -n[0]), Z = new THREE.Vector3(n[0], 0, n[1]), [x, q] = P(u, z), m = new THREE.Matrix4().makeBasis(X, UP, Z); if (turn) m.multiply(new THREE.Matrix4().makeRotationZ(turn)); return m.setPosition(x, base(u) + y, q); };
  const set = (m, g, to) => { g.applyMatrix4(to); put(m, g); }, down = (v) => (v < 0.03 ? v - sink : v);
  const point = (u, y, z) => { const [x, q] = P(u, z); return new THREE.Vector3(x, base(u) + y, q); };
  // a square bar between two points of the fence
  const bar = (m, u0, v0, u1, v1, w, d, z) => { const n = curved ? Math.max(1, Math.ceil(Math.abs(u1 - u0) / 0.45)) : 1; for (let i = 0; i < n; i++) { const a = point(lerp(u0, u1, i / n), lerp(v0, v1, i / n), z), b = point(lerp(u0, u1, (i + 1) / n), lerp(v0, v1, (i + 1) / n), z), x = b.clone().sub(a), l = x.length(); if (l < 0.004) continue; x.divideScalar(l); const q = N((u0 + (u1 - u0) * (i + 0.5) / n)), Z = new THREE.Vector3(q[0], 0, q[1]), Y = Z.clone().cross(x).normalize(); set(m, new THREE.BoxGeometry(l + (n > 1 ? 0.006 : 0), w, d), new THREE.Matrix4().makeBasis(x, Y, x.clone().cross(Y)).setPosition(a.add(b).multiplyScalar(0.5))); } };
  // a shape across it ([[y, z]…], going round), drawn out from u0 to u1 and closed at both ends
  const extrude = (m, u0, u1, shape, step, rough = 0) => {
    const n = curved || rough ? Math.max(1, Math.ceil((u1 - u0) / step)) : 1, rows = []; for (let i = 0; i <= n; i++) { const u = lerp(u0, u1, i / n); rows.push(shape.map(([y, z], j) => { const k = rough && y > 0.01 ? 1 + (odd(Math.round(u * 40), j + 1) - 0.5) * rough : 1; return point(u, y * (rough ? 1 + (k - 1) * 0.35 : 1), z * k); })); }
    const pos = [], mid = shape.reduce((s, q) => [s[0] + q[0] / shape.length, s[1] + q[1] / shape.length], [0, 0]), tri = (a, b, c) => pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z), k = shape.length;
    for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) { const q = (j + 1) % k, [a, b, c, d] = [rows[i][j], rows[i + 1][j], rows[i + 1][q], rows[i][q]]; tri(a, b, c); tri(a, c, d); }
    for (const [i, turn] of [[0, 1], [n, 0]]) { const c = point(i ? u1 : u0, ...mid); for (let j = 0; j < k; j++) { const a = rows[i][j], b = rows[i][(j + 1) % k]; if (turn) tri(c, a, b); else tri(c, b, a); } }
    let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); if (rough) g = mergeVertices(g, 1e-3); g.computeVertexNormals(); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); put(m, g);
  };
  const reach = (p, from) => { const a = from + p.u0, b = from + p.u1, d = p.d / 2; return [a < 1e-3 ? -d : a, b > len - 1e-3 ? len + d : b]; }; // a wall's ends go on by half its depth, so corners are whole
  const thin = slim && fenceOf(style).thick > slim ? slim / fenceOf(style).thick : 1, slimmed = (p) => (thin === 1 ? p : { ...p, ...Object.fromEntries(['d', 'd1', 'z'].filter((k) => p[k]).map((k) => [k, p[k] * thin])), ...(p.pts && { pts: p.pts.map(([a, v, z]) => [a, v, z * thin]) }) });
  const bent = (pts) => pts.flatMap((q, i) => { const o = pts[i - 1], n = o ? Math.max(1, Math.ceil(Math.abs(q[0] - o[0]) / 0.3)) : 1; return Array.from({ length: n }, (_, k) => (o ? q.map((v, j) => lerp(o[j], v, (k + 1) / n)) : q)); }); // a long rail follows the bend
  const draw = (parts, from) => {
    for (const p of parts.map(slimmed)) {
      const m = p.m, u = from + (p.u || 0);
      if (p.t === 'box') { const lo = p.y - p.h / 2, foot = lo < 0.03 ? sink : 0; set(m, new THREE.BoxGeometry(p.w, p.h + foot, p.d), frame(u, p.y - foot / 2, p.z)); }
      else if (p.t === 'bar') bar(m, from + p.a[0], p.a[1], from + p.b[0], p.b[1], p.w, p.d, p.z);
      else if (p.t === 'pale') { const s = new THREE.Shape([[-1, 0.04 - sink], [1, 0.04 - sink], [1, p.h - p.tip], [0, p.h], [-1, p.h - p.tip]].map(([a, v]) => new THREE.Vector2((a * p.w) / 2, v))); set(m, new THREE.ExtrudeGeometry(s, { depth: p.d, bevelEnabled: false }).translate(0, 0, -p.d / 2), frame(u, 0, p.z)); }
      else if (p.t === 'post') { const lo = down(p.y0), l = p.y1 - lo, n = p.r < 0.03 ? Math.min(6, sides) : sides; set(m, new THREE.CylinderGeometry(p.r1, p.r, l, n, 1, !!p.tip), frame(u, lo + l / 2, p.z)); if (p.tip) set(m, new THREE.ConeGeometry(p.r1 * (p.flare || 1), p.tip, n), frame(u, p.y1 + p.tip / 2, p.z)); }
      else if (p.t === 'ball') set(m, new THREE.SphereGeometry(p.r, coarse ? 6 : 12, coarse ? 4 : 8), frame(u, p.y, p.z));
      else if (p.t === 'line') { const pts = curved ? bent(p.pts) : p.pts, c = new THREE.CatmullRomCurve3(pts.map(([a, v, z]) => point(from + a, v, z)), false, 'centripetal'); put(m, new THREE.TubeGeometry(c, Math.max(2, (pts.length - 1) * (coarse ? 1 : pts.length > 8 ? 3 : 2)), p.r, coarse ? 3 : 5)); }
      else if (p.t === 'turned') { const l = p.y1 - p.y0, r = p.r; set(m, new THREE.LatheGeometry([[0.62, 0], [0.62, 0.05], [0.42, 0.09], [0.9, 0.26], [1, 0.36], [0.82, 0.5], [0.46, 0.7], [0.4, 0.82], [0.62, 0.88], [0.62, 1]].map(([a, v]) => new THREE.Vector2(a * r, v * l)), coarse ? 5 : 10), frame(u, p.y0, 0)); }
      else if (p.t === 'run') { const lo = down(p.y0); extrude(m, ...reach(p, from), [[lo, p.d / 2], [p.y1, p.d1 / 2], [p.y1, -p.d1 / 2], [lo, -p.d / 2]], 0.4); }
      else if (p.t === 'hedge') {
        const { h: H, d } = p, q = d / 2, c = Math.min(0.13, q * 0.6), lo = -sink; extrude(m, ...reach(p, from), [[lo, q * 0.9], [H * 0.25, q], [H * 0.5, q], [H * 0.75, q], [H - c, q], [H - c * 0.3, q - c * 0.3], [H, q - c], [H, 0], [H, c - q], [H - c * 0.3, c * 0.3 - q], [H - c, -q], [H * 0.75, -q], [H * 0.5, -q], [H * 0.25, -q], [lo, -q * 0.9]], coarse ? 0.6 : 0.22, coarse ? 0 : 0.16);
        if (coarse) continue; const long = p.u1 - p.u0, area = long * (H * 2 + d), n = Math.min(16000, Math.round(area * 300)), pos = [], A = new THREE.Vector3(), B = new THREE.Vector3(); // leaves standing out of it
        for (let i = 0; i < n; i++) { const a = odd(i), t = odd(i, 2) * (H * 2 + d), at = from + p.u0 + a * long, [y, z, ny, nz] = t < H ? [t, q, 0, 1] : t < H * 2 ? [t - H, -q, 0, -1] : [H, t - H * 2 - q, 1, 0], o = point(at, y, z), nn = N(at), s = 0.026 + odd(i, 5) * 0.026; A.set(odd(i, 6) - 0.5, odd(i, 7) - 0.5, odd(i, 8) - 0.5).normalize(); B.set(nn[0] * nz, ny, nn[1] * nz).multiplyScalar(0.8).add(new THREE.Vector3(odd(i, 9) - 0.5, odd(i, 10) - 0.3, odd(i, 11) - 0.5)).normalize(); o.addScaledVector(B, -0.01); const l = o.clone().addScaledVector(A, s * 0.6).addScaledVector(B, s), r = o.clone().addScaledVector(A, -s * 0.6).addScaledVector(B, s), e = o.clone().addScaledVector(B, s * 2.1); for (const v of [o, l, e, o, e, r]) pos.push(v.x, v.y, v.z); }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2)); put('sprig', g);
      }
    }
  };
  let from = 0; for (const g of [...[...gaps].sort((a, b) => a.u0 - b.u0), { u0: len, u1: len }]) { if (g.u0 - from > 0.03) draw(fenceParts(style, g.u0 - from, h, { coarse, at }), from); from = Math.max(from, g.u1); }
  for (const g of gaps) {
    const wide = g.u1 - g.u0, { parts, posts: q } = fenceGate(style, wide - q0(f), h); for (const u of [g.u0, g.u1]) { const foot = sink; set(q.m, new THREE.BoxGeometry(q.w, q.h + foot, q.w), frame(u, (q.h - foot) / 2, 0)); if (['rubble', 'brick', 'stone', 'outside'].includes(q.m)) set(q.m === 'brick' || (q.m === 'outside' && !stoneWall(style, at)) ? 'cap' : q.m, new THREE.BoxGeometry(q.w + 0.09, 0.08, q.w + 0.09), frame(u, q.h + 0.04, 0)); }
    if (!g.open) draw(parts, g.u0 + q0(f) / 2);
  }
}
const q0 = (f) => (f.key === 'iron' ? 0.1 : !f.key ? 0.58 : ['rubble', 'brick', 'stone', 'fitted', 'chevron', 'adobe'].includes(f.mat) ? 0.38 : 0.18); // what the posts take of the opening
