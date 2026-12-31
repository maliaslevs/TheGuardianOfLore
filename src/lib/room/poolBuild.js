import * as THREE from 'three';
import { RAISED, lilies, poolLine, poolMiddle } from '@/lib/pools';
import { darker, usualHue } from '@/lib/roadSurface';
import { finishOf, patternOf } from './finishes';

// The pools of a floor in 3D: a tiled basin sunk into the floor, its edge, and moving water. The floor itself has holes where they are (see planRoom).
const N = 256, TAU = Math.PI * 2, { max, min, hypot, sin, cos, floor } = Math, EDGE = 0.24, LIP = 0.035, LOW = 0.07;
// Ripples that repeat without a seam: a relief for the surface, and the bright net that light draws on the ground beneath
let art = null;
function ripples() {
  if (art) return art; const W = [[1, 2, 0.4], [2, -1, 1.9], [3, 1, 4.1], [-1, 4, 2.7], [4, 3, 5.2], [-3, 5, 0.9]], h = new Float32Array(N * N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let v = 0; for (const [a, b, p] of W) v += sin((a * x + b * y) * (TAU / N) + p + sin((b * x - a * y) * (TAU / N) + p) * 0.9) / (0.6 + hypot(a, b) * 0.35); h[y * N + x] = v; }
  const draw = (f) => { const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), d = g.createImageData(N, N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) f(d.data, (y * N + x) * 4, x, y); g.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }, at = (x, y) => h[((y + N) % N) * N + ((x + N) % N)];
  const relief = draw((d, i, x, y) => { const a = (at(x - 1, y) - at(x + 1, y)) * 5, b = (at(x, y - 1) - at(x, y + 1)) * 5, l = hypot(a, b, 1); d[i] = (a / l) * 127 + 128; d[i + 1] = (b / l) * 127 + 128; d[i + 2] = (1 / l) * 127 + 128; d[i + 3] = 255; });
  const net = draw((d, i, x, y) => { const v = max(0, 1 - Math.abs(at(x, y)) * 1.5) ** 5 * 255; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; }); return (art = { relief, net });
}
const puff = () => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); };

// Its edge in the room, in metres, anticlockwise as seen from above: [[x, z]…] · at: from the plan into the room
export const poolRing = (p, at) => { const l = poolLine(p, 8).map((q) => at(q[0], q[1])); return l.reduce((n, a, i) => { const b = l[(i + 1) % l.length]; return n + a[0] * b[1] - b[0] * a[1]; }, 0) < 0 ? l.reverse() : l; };
export const inRing = (ring, x, z) => { let hit = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [a, b] = ring[i], [c, d] = ring[j]; if (b > z !== d > z && x < ((c - a) * (z - b)) / (d - b) + a) hit = !hit; } return hit; };
const nearRing = (ring, x, z) => { let best = Infinity; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [a, b] = ring[j], dx = ring[i][0] - a, dz = ring[i][1] - b, t = max(0, min(1, ((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz || 1))); best = min(best, hypot(x - a - dx * t, z - b - dz * t)); } return best; };

class Faces { // triangles with their own normals and places in the pattern
  constructor() { this.p = []; this.n = []; this.u = []; }
  quad(P, Q, U) { for (const i of [0, 1, 2, 0, 2, 3]) { this.p.push(...P[i]); this.n.push(...Q[i]); this.u.push(...U[i]); } }
  geometry() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); return g; }
}
// taken: the outlines of pools that have this part already (they join up) · cut(tris, rings): what is left without them
function flat(ring, y, T, taken = [], cut = null) {
  const f = new Faces(); let tris = []; try { tris = THREE.ShapeUtils.triangulateShape(ring.map((q) => new THREE.Vector2(...q)), []).map((t) => t.map((i) => ring[i])); } catch { /* an impossible shape */ }
  if (taken.length && cut) tris = cut(tris.map((t) => t.map(([x, z]) => [x, y, z])), taken).map((t) => t.map((q) => [q[0], q[2]]));
  for (const t of tris) { const [a, b, c] = t, l = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0 ? [a, c, b] : [a, b, c]; for (const q of l) { f.p.push(q[0], y, q[1]); f.n.push(0, 1, 0); f.u.push(q[0] / T, -q[1] / T); } } return f.geometry();
}

// Where the way from a to b crosses these outlines: [0, …, 1]
const crossings = (a, b, rings) => { const at = [0, 1]; for (const r of rings) r.forEach((c, i) => { const d = r[(i + 1) % r.length], x = b[0] - a[0], z = b[1] - a[1], u = d[0] - c[0], v = d[1] - c[1], k = x * v - z * u; if (Math.abs(k) < 1e-9) return; const t = ((c[0] - a[0]) * v - (c[1] - a[1]) * u) / k, w = ((c[0] - a[0]) * z - (c[1] - a[1]) * x) / k; if (t > 1e-4 && t < 1 - 1e-4 && w >= 0 && w <= 1) at.push(t); }); return at.sort((p, q) => p - q); };

// list: [{ pool, up: how high its floor lies }] · at: plan → room · M: metres to a square
export function buildPools(list, at, M, cut = null) {
  const group = new THREE.Group(), mats = [], own = [], moves = [], all = []; group.name = 'pools'; const mat = (o, C = THREE.MeshStandardMaterial) => { const m = new C(o); mats.push(m); return m; };
  const put = (geo, m, y = 0) => { const o = new THREE.Mesh(geo, m); o.position.y = y; o.receiveShadow = true; group.add(o); return o; };
  const outlines = list.map(({ pool, up = 0 }) => ({ ring: poolRing(pool, at), up, deep: pool.depth }));
  for (const [me, { pool, up = 0 }] of list.entries()) {
    const { ring } = outlines[me], others = outlines.map((q, i) => ({ ...q, i })).filter((q) => q.i !== me && q.up === up && q.ring.length > 2), taken = others.filter((q) => q.i < me).map((q) => q.ring), over = (x, z) => others.find((q) => inRing(q.ring, x, z)), n = ring.length; if (n < 3) continue; const deep = pool.depth, high = pool.edge === 'raised' ? RAISED : pool.edge === 'none' ? 0 : LIP, water = high > 0.1 ? high - LOW : -LOW, [mx, mz] = at(...poolMiddle(pool)); all.push({ ring, deep, up, high, water, rim: pool.edge === 'none' ? 0 : EDGE });
    const k = pool.surface, T = finishOf(k)?.[2] || 1, rough = finishOf(k)?.[3] || 0, hue = pool.color || usualHue(k), map = patternOf(k), stone = mat({ map, bumpMap: rough ? map : null, bumpScale: rough || 1, color: hue, roughness: ['tiles', 'marble', 'mosaic', 'zellige'].includes(k) ? 0.3 : 0.9 });
    const lip = pool.kind === 'fountain' ? stone : mat({ map, bumpMap: rough ? map : null, bumpScale: rough || 1, color: darker(hue, 0.82), roughness: 0.6 });
    // which way each edge faces outward, and each corner; round bends are shaded round
    const face = ring.map((a, i) => { const b = ring[(i + 1) % n], l = hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; }), corner = ring.map((_, i) => { const a = face[(i + n - 1) % n], b = face[i], d = a[0] * b[0] + a[1] * b[1], l = hypot(a[0] + b[0], a[1] + b[1]) || 1; return { v: [(a[0] + b[0]) / l, (a[1] + b[1]) / l], long: min(1.6, 1 / Math.sqrt(max(0.2, (1 + d) / 2))), round: d > 0.86 }; });
    const nor = (i, e, s) => { const v = corner[i].round ? corner[i].v : face[e]; return [v[0] * s, 0, v[1] * s]; }, away = (i, r) => [ring[i][0] + corner[i].v[0] * r * corner[i].long, ring[i][1] + corner[i].v[1] * r * corner[i].long], sides = new Faces(), rim = new Faces(); let far = 0;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, [a, b] = [ring[i], ring[j]], to = far + hypot(b[0] - a[0], b[1] - a[1]), P = (q, y) => [q[0], y, q[1]];
      const top = pool.edge === 'rocks' ? 0 : high, on = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], cuts = others.length ? crossings(a, b, others.map((q) => q.ring)) : [0, 1], rimmed = pool.edge === 'flat' || pool.edge === 'raised', c = away(i, EDGE), d = away(j, EDGE), out = (t) => [c[0] + (d[0] - c[0]) * t, c[1] + (d[1] - c[1]) * t], Y = [[0, 1, 0], [0, 1, 0], [0, 1, 0], [0, 1, 0]];
      for (let k = 0; k + 1 < cuts.length; k++) {
        const [t0, t1] = [cuts[k], cuts[k + 1]], p = on(t0), q = on(t1), [f0, f1] = [far + (to - far) * t0, far + (to - far) * t1], hit = over(...on((t0 + t1) / 2)), wall = (f, p, q, lo, hi, s) => { const m0 = nor(i, i, s), m1 = nor(j, i, s); f.quad([P(p, lo), P(q, lo), P(q, hi), P(p, hi)], [t0 ? m1 : m0, t1 < 1 ? m0 : m1, t1 < 1 ? m0 : m1, t0 ? m1 : m0], [[f0 / T, lo / T], [f1 / T, lo / T], [f1 / T, hi / T], [f0 / T, hi / T]]); };
        if (hit) { if (hit.i > me && Math.abs(hit.deep - deep) > 0.005) wall(sides, p, q, -max(deep, hit.deep), -min(deep, hit.deep), -1); continue; } // two pools that meet: no wall between them, only a step where one is deeper
        wall(sides, p, q, -deep, top, -1); if (!rimmed) continue;
        const c0 = out(t0), d0 = out(t1); rim.quad([P(p, high), P(q, high), P(d0, high), P(c0, high)], Y, [[f0 / T, 0], [f1 / T, 0], [f1 / T, EDGE / T], [f0 / T, EDGE / T]]); wall(rim, c0, d0, -0.01, high, 1);
      }
      far = to;
    }
    stone.side = lip.side = THREE.DoubleSide; put(sides.geometry(), stone, up); put(flat(ring, -deep, T, taken, cut), stone, up); if (rim.p.length) put(rim.geometry(), lip, up).castShadow = high > 0.1;
    // the water, and light playing on the ground beneath it
    const { relief, net } = ripples(), skin = relief.clone(), glow = net.clone(); own.push(skin, glow); skin.needsUpdate = glow.needsUpdate = true;
    const clear = pool.kind === 'pond' ? 0.78 : min(0.74, 0.42 + deep * 0.16), wet = mat({ color: pool.water, roughness: 0.17, metalness: 0.1, transparent: true, opacity: clear, depthWrite: false, normalMap: skin, normalScale: new THREE.Vector2(0.32, 0.32), emissive: pool.water, emissiveIntensity: pool.lit ? 0.75 : 0.05, side: THREE.DoubleSide }), sheet = put(flat(ring, water, 1.7, taken, cut), wet, up); sheet.renderOrder = 3; sheet.name = 'water';
    if (pool.kind !== 'pond') { const m = mat({ map: glow, color: pool.water, transparent: true, opacity: pool.lit ? 0.6 : 0.26, blending: THREE.AdditiveBlending, depthWrite: false }, THREE.MeshBasicMaterial), o = put(flat(ring, -deep + 0.012, 1.3, taken, cut), m, up); o.renderOrder = 2; o.raycast = () => {}; }
    moves.push((t) => { skin.offset.set(t * 0.021, t * 0.034); glow.offset.set(-t * 0.026 + sin(t * 0.4) * 0.02, t * 0.019); });
    if (pool.lit) { const l = new THREE.PointLight(pool.water, 5, 9, 1.8); l.position.set(mx, up + water + 0.5, mz); group.add(l); }
    const rnd = ((s) => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; })(n * 977 + 5), M4 = new THREE.Matrix4(), E = new THREE.Euler(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3();
    const many = (geo, m, spots) => { const o = new THREE.InstancedMesh(geo, m, spots.length); spots.forEach(([x, y, z, sx, sy, sz, a = 0, b = 0, c = 0], i) => o.setMatrixAt(i, M4.compose(V.set(x, y, z), Q.setFromEuler(E.set(a, b, c)), S.set(sx, sy, sz)))); o.castShadow = o.receiveShadow = true; o.position.y = up; o.frustumCulled = false; group.add(o); return o; };
    if (pool.edge === 'rocks') { // stones of all sizes lying round it
      const geo = new THREE.IcosahedronGeometry(1, 1), p = geo.attributes.position, spots = [], shift = new Map(); for (let i = 0; i < p.count; i++) { const key = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => v.toFixed(3)).join(), f = shift.get(key) ?? 0.8 + rnd() * 0.35; shift.set(key, f); p.setXYZ(i, p.getX(i) * f, p.getY(i) * f, p.getZ(i) * f); } geo.computeVertexNormals(); let next = 0, run = 0;
      for (let i = 0; i < n; i++) { const a = ring[i], b = ring[(i + 1) % n], l = hypot(b[0] - a[0], b[1] - a[1]); while (next < run + l && spots.length < 900) { const t = (next - run) / l, r = 0.12 + rnd() * 0.13, o = r * 0.55 + (rnd() - 0.4) * 0.12; if (!over(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)) spots.push([a[0] + (b[0] - a[0]) * t + face[i][0] * o, r * 0.12, a[1] + (b[1] - a[1]) * t + face[i][1] * o, r * (1 + rnd() * 0.4), r * (0.55 + rnd() * 0.35), r, rnd() * 0.5, rnd() * TAU, rnd() * 0.4]); next += r * 1.45; } run += l; }
      const rocks = patternOf('rock'), m = mat({ map: rocks, color: '#a39c8f', roughness: 0.95 }), o = many(geo, m, spots); spots.forEach((_, i) => o.setColorAt(i, new THREE.Color().setScalar(0.72 + ((i * 37) % 17) / 40)));
    }
    if (pool.kind === 'pond') {
      const pads = lilies(pool, M), leaf = new THREE.CircleGeometry(1, 18, 0.22, TAU - 0.44).rotateX(-Math.PI / 2), petal = new THREE.ConeGeometry(0.5, 1, 7, 1, true).rotateX(Math.PI), spots = pads.map(([x, y, r, o]) => { const [X, Z] = at(x, y); return [X, water + 0.012 + o * 0.006, Z, r * M, 1, r * M, 0, o * TAU, 0]; }), blooms = spots.filter((_, i) => pads[i][3] > 0.66).map(([x, y, z, r]) => [x, y + r * 0.28, z, r * 0.55, r * 0.5, r * 0.55]);
      if (spots.length) many(leaf, mat({ color: '#5b9a4c', roughness: 0.55, side: THREE.DoubleSide }), spots); else leaf.dispose(); if (blooms.length) many(petal, mat({ color: '#f3bfd0', roughness: 0.6, side: THREE.DoubleSide, flatShading: true }), blooms); else petal.dispose();
    }
    if (pool.kind === 'spring') {
      const pic = puff(); own.push(pic); const [x0, x1, z0, z1] = [min(...ring.map((q) => q[0])), max(...ring.map((q) => q[0])), min(...ring.map((q) => q[1])), max(...ring.map((q) => q[1]))], puffs = [];
      for (let i = 0; i < 400 && puffs.length < 16; i++) { const x = x0 + rnd() * (x1 - x0), z = z0 + rnd() * (z1 - z0); if (!inRing(ring, x, z)) continue; const m = mat({ map: pic, transparent: true, opacity: 0, depthWrite: false, color: '#ffffff' }, THREE.SpriteMaterial), s = new THREE.Sprite(m); s.raycast = () => {}; group.add(s); puffs.push({ s, m, x, z, o: rnd(), v: 0.05 + rnd() * 0.05 }); }
      moves.push((t) => { for (const q of puffs) { const f = (t * q.v + q.o) % 1; q.s.position.set(q.x + sin(t * 0.3 + q.o * 9) * 0.15, up + water + 0.1 + f * 1.5, q.z); q.s.scale.setScalar(0.5 + f * 1.1); q.m.opacity = sin(f * Math.PI) * 0.34; } });
    }
    if (pool.kind === 'fountain') {
      const room = nearRing(ring, mx, mz), tall = min(1.25, max(0.4, room)), wide = min(room * 0.6, 0.95), T0 = Math.sqrt((2 * tall) / 3.2), jets = 14, drops = 700, o = many(new THREE.SphereGeometry(1, 5, 4), mat({ color: '#f2fbfd', roughness: 0.15, emissive: '#cfe9f2', emissiveIntensity: 0.18, transparent: true, opacity: 0.62, depthWrite: false }), Array.from({ length: drops }, () => [0, 0, 0, 1, 1, 1])); o.castShadow = false; o.renderOrder = 4; o.raycast = () => {};
      const pipe = new THREE.LatheGeometry([[0, 0], [0.2, 0], [0.16, 0.06], [0.07, 0.12], [0.055, deep + water + 0.02], [0.13, deep + water + 0.09], [0.15, deep + water + 0.12], [0, deep + water + 0.1]].map((q) => new THREE.Vector2(...q)), 20); const stem = put(pipe, lip, up - deep); stem.position.x = mx; stem.position.z = mz; stem.castShadow = true;
      const ups = new THREE.Vector3(0, 1, 0), way = new THREE.Vector3(); // each drop is drawn out along its way, so that together they are a jet
      moves.push((t) => { for (let i = 0; i < drops; i++) { const f = (t / (T0 * 2) + ((i * 0.618) % 1)) % 1, s = f * T0 * 2, jet = i % jets, mid = jet < 3, a = mid ? i * 2.4 : (jet - 3) * (TAU / (jets - 3)) + sin(i * 12.9) * 0.05, r = (mid ? 0.07 : 1) * wide, y = water + 0.12 + 3.2 * T0 * s - 1.6 * s * s - f * 0.12, z = 0.0045 + ((i * 7) % 5) * 0.0011; way.set((cos(a) * r) / (T0 * 2), 3.2 * T0 - 3.2 * s, (sin(a) * r) / (T0 * 2)); const l = way.length(); o.setMatrixAt(i, M4.compose(V.set(mx + cos(a) * r * f, y, mz + sin(a) * r * f), Q.setFromUnitVectors(ups, way.divideScalar(l || 1)), S.set(z, z * (1.5 + l * 2.6), z))); } o.instanceMatrix.needsUpdate = true; });
    }
  }
  let t = 0; const update = (dt, still) => { if (!still) t += min(dt, 0.1); moves.forEach((f) => f(t)); }; update(0);
  return {
    group, update, any: all.length > 0, rings: all.map((p) => p.ring), wet: (x, z, up = 0) => all.some((p) => Math.abs(p.up - up) < 0.02 && (inRing(p.ring, x, z) || nearRing(p.ring, x, z) < p.rim + 0.05)), // is there water at this spot, or its edge
    ground(x, z) { let down = 0, step = 0, any = false; for (const p of all) { if (Math.abs(p.up) > 0.02) continue; const d = nearRing(p.ring, x, z); if (inRing(p.ring, x, z)) { any = true; down = max(down, min(p.deep, 1.36) * min(1, d / 0.35)); } else if (d < p.rim && p.high > 0.1) step = p.high; } return any ? -down : step; }, // how high one stands there: in deep water one floats
    deepAt(x, z) { const p = all.find((q) => Math.abs(q.up) < 0.02 && inRing(q.ring, x, z)); return p ? p.deep + p.water : 0; }, // how deep the water is there, 0 where there is none
    dispose() { mats.forEach((m) => m.dispose()); own.forEach((q) => q.dispose()); }, // (the shapes go with the room, the patterns are shared)
  };
}
