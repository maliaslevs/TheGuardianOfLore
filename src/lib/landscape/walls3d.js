import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { onRoad, roadBends, roadLine, ROAD_STYLES } from '@/lib/roadPath';
import { wallKind } from '@/lib/wallKinds';
import { finishOf, patternOf } from '@/lib/room/finishes';
import { roadWide, SPANS } from './roads3d';

// The great walls and fences of the 3D map. Like the roads they are laid over the ground as it is drawn, and anew once the eye has
// moved on: a body all along the line, and near the eye everything that stands on it: battlements, towers, stakes, posts and bars.
// They are open wherever a road leads through and wherever there is water.
//   layer, drawn, waterAt: see roads3d. Lengths here are metres until they are put on the table.
const { max, min, hypot, atan2, abs, floor, ceil, PI } = Math, MOST = 5200, DOTS = 1350;

// where the line of a wall is crossed by roads → [{ i, t, half }]: on the way from point i to the next, and half the width of that road
export function crossings(bends, roads) {
  const out = [], EACH = bends.out ? 14 : 1, segs = []; let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (let i = 0; i < bends.pts.length - 1; i++) { let a = bends.pts[i]; for (let k = 1; k <= EACH; k++) { const b = k === EACH ? bends.pts[i + 1] : onRoad(bends, i, k / EACH); segs.push([a, b, i, (k - 1) / EACH]); a = b; } }
  for (const [a, b] of segs) for (const p of [a, b]) { x0 = min(x0, p[0]); x1 = max(x1, p[0]); z0 = min(z0, p[1]); z1 = max(z1, p[1]); }
  for (const r of roads) for (let k = 1; k < r.line.length; k++) {
    const p = r.line[k - 1], q = r.line[k]; if (max(p[0], q[0]) < x0 || min(p[0], q[0]) > x1 || max(p[1], q[1]) < z0 || min(p[1], q[1]) > z1) continue; const ex = q[0] - p[0], ez = q[1] - p[1];
    for (const [a, b, i, t] of segs) {
      const dx = b[0] - a[0], dz = b[1] - a[1], cross = dx * ez - dz * ex; if (abs(cross) < 1e-15) continue; const s = ((p[0] - a[0]) * ez - (p[1] - a[1]) * ex) / cross, u = ((p[0] - a[0]) * dz - (p[1] - a[1]) * dx) / cross;
      if (s < 0 || s > 1 || u < 0 || u > 1) continue; const slant = max(0.35, abs(cross) / (hypot(dx, dz) * hypot(ex, ez))); if (!out.some((o) => o.i === i && abs(o.t - t - s / EACH) < 1e-6)) out.push({ i, t: t + s / EACH, wide: r.wide / slant });
    }
  }
  return out.sort((a, b) => a.i - b.i || a.t - b.t);
}

// ── its parts ── each in metres, standing on 0; white, but for what is dark
const tint = (g, v) => { const n = g.attributes.position.count, c = new Float32Array(n * 3).fill(v); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; };
const meter = (g, T) => { const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) { const nx = abs(n.getX(i)), ny = abs(n.getY(i)), nz = abs(n.getZ(i)); uv.setXY(i, (nx > nz && nx > ny ? p.getZ(i) : p.getX(i)) / T, (ny > nx && ny > nz ? p.getZ(i) : p.getY(i)) / T); } return g; };
const box = (x, z, a, b, y0, y1, v = 1) => { const g = new THREE.BoxGeometry(a, y1 - y0, b); g.translate(x, (y0 + y1) / 2, z); return tint(g, v); };
const drum = (x, z, r, y0, y1, v = 1, top = r, n = 14) => { const g = new THREE.CylinderGeometry(top, r, y1 - y0, n); g.translate(x, (y0 + y1) / 2, z); return tint(g, v); };
const whole = (l, T) => { const g = mergeGeometries(l); l.forEach((q) => q.dispose()); return meter(g, T); };
const PARTS = {
  merlon: () => whole([box(0, 0, 1, 0.5, -0.1, 0.85)], 2.4),
  // a square watchtower astride the wall, H: how high the wall is
  watch: (H) => { const top = H + 5, l = [box(0, 0, 9, 8.4, -5, top), box(0, 0, 9.8, 9.2, top, top + 0.5, 0.92)]; for (const s of [-1, 1]) { for (let k = -2; k <= 2; k++) { l.push(box(k * 2.05, s * 4.3, 1.1, 0.5, top + 0.5, top + 1.6)); if (abs(k) < 2) l.push(box(s * 4.6, k * 2.05, 0.5, 1.1, top + 0.5, top + 1.6)); } for (const k of [-2.4, 0, 2.4]) l.push(box(k, s * 4.17, 0.9, 0.14, H + 1.7, H + 3.5, 0.16)); l.push(box(s * 4.47, 0, 0.14, 1.4, H + 0.05, H + 2.2, 0.16)); } return whole(l, 2.4); },
  round: (H) => { const r = 2.6, top = H + 2.2, l = [drum(0, 0, r * 1.08, -4, top, 1, r), drum(0, 0, r * 1.12, top, top + 0.45, 0.92, r * 1.12)]; for (let k = 0; k < 8; k++) { const g = box(0, 0, 0.5, 1, top + 0.45, top + 1.35); g.translate(r * 0.95, 0, 0); g.rotateY((k / 8) * PI * 2); l.push(g); } for (let k = 0; k < 4; k++) { const g = box(0, 0, 0.1, 0.3, H - 0.6, H + 0.9, 0.12); g.translate(r * 1.03, 0, 0); g.rotateY((k / 4) * PI * 2); l.push(g); } return whole(l, 2.4); },
  stake: (H) => whole([drum(0, 0, 0.23, -1, H - 0.5, 1, 0.21, 7), drum(0, 0, 0.21, H - 0.5, H, 1, 0.01, 7)], 1.2),
  pier: (H) => whole([box(0, 0, 0.7, 0.7, -1, H + 0.15), box(0, 0, 0.86, 0.86, H + 0.15, H + 0.3, 0.85)], 1),
  post: (H) => whole([box(0, 0, 0.15, 0.15, -0.7, H * 1.06, 0.82)], 1.2),
  pale: (H) => { const l = [box(0, 0, 0.09, 0.03, 0.06, H * 0.92)], g = new THREE.ConeGeometry(0.064, H * 0.1, 4); g.rotateY(PI / 4); g.scale(1, 1, 0.34); g.translate(0, H * 0.97, 0); return whole([...l, tint(g, 1)], 1.2); },
  bar: (H) => whole([drum(0, 0, 0.014, 0.05, H * 0.93, 1, 0.014, 5), drum(0, 0, 0.034, H * 0.93, H, 1, 0.002, 5)], 1),
  bush: (H) => { const g = new THREE.IcosahedronGeometry(0.72, 1); g.scale(1, 0.55, 0.95); g.translate(0, H * 0.86, 0); return meter(tint(g, 1), 0.8); },
};
// what stands along each kind: [part, metres between two, how large it looks, how far to the side of the middle]
const ALONG = {
  great: (T) => [['merlon', 2.1, 0.9, -T / 2 + 0.25], ['merlon', 2.1, 0.9, T / 2 - 0.25]], stone: (T) => [['merlon', 1.7, 0.9, -T / 2 + 0.25], ['merlon', 1.7, 0.9, T / 2 - 0.25]], brick: () => [['pier', 6, 0.8, 0]],
  palisade: () => [['stake', 0.44, 0.5, 0]], fence: () => [['post', 2.4, 0.3, 0]], picket: () => [['post', 2.2, 0.3, 0.06], ['pale', 0.16, 0.16, -0.04]], iron: () => [['pier', 9, 0.8, 0], ['bar', 0.14, 0.07, 0]], hedge: () => [['bush', 0.95, 0.9, 0]], dry: () => [], ice: () => [],
};
// Its body: outlines across it, each a run of [to the side, up, how light]; `G` stands for the ground.
const G = null;
const BODY = {
  great: (H, T) => { const h = T / 2; return [[[-h - 0.5, G, 1], [-h, H, 1], [-h, H + 1.05, 1], [-h + 0.5, H + 1.05, 0.95], [-h + 0.5, H, 0.9], [h - 0.5, H, 0.9], [h - 0.5, H + 1.05, 0.95], [h, H + 1.05, 1], [h, H, 1], [h + 0.5, G, 1]]]; },
  stone: (H, T) => { const h = T / 2; return [[[-h - 0.15, G, 1], [-h, H, 1], [h, H, 0.95], [h + 0.15, G, 1]]]; },
  ice: (H, T) => { const h = T / 2; return [[[-h * 1.25, G, 0.82], [-h * 1.02, H * 0.45, 0.9], [-h * 0.92, H, 1], [h * 0.92, H, 1.12], [h * 1.02, H * 0.45, 0.9], [h * 1.25, G, 0.82]]]; },
  brick: (H, T) => { const h = T / 2; return [[[-h, G, 1], [-h, H - 0.12, 1], [-h - 0.07, H - 0.12, 0.8], [-h - 0.07, H, 0.8], [h + 0.07, H, 0.85], [h + 0.07, H - 0.12, 0.8], [h, H - 0.12, 0.8], [h, G, 1]]]; },
  dry: (H, T) => { const h = T / 2; return [[[-h * 1.15, G, 1], [-h * 0.72, H, 1], [h * 0.72, H, 1.06], [h * 1.15, G, 1]]]; },
  hedge: (H, T) => { const h = T / 2; return [[[-h, G, 0.7], [-h * 1.02, H * 0.6, 0.95], [-h * 0.8, H, 1.05], [h * 0.8, H, 1.1], [h * 1.02, H * 0.6, 0.95], [h, G, 0.7]]]; },
  palisade: (H) => [[[-0.05, G, 0.6], [-0.05, H - 0.5, 0.6], [0.05, H - 0.5, 0.6], [0.05, G, 0.6]], ...[0.3, 0.72].map((y) => [[-0.34, H * y, 0.8], [-0.34, H * y + 0.2, 0.85], [-0.2, H * y + 0.2, 0.9]])],
  fence: (H) => [0.3, 0.6, 0.9].map((y) => [[-0.04, H * y, 0.95], [-0.04, H * y + 0.13, 1], [0.04, H * y + 0.13, 1.05], [0.04, H * y, 0.95], [-0.04, H * y, 0.8]]),
  picket: (H) => [0.28, 0.72].map((y) => [[-0.02, H * y, 0.9], [-0.02, H * y + 0.09, 0.95], [0.04, H * y + 0.09, 1], [0.04, H * y, 0.9], [-0.02, H * y, 0.8]]),
  iron: (H) => [0.08, 0.86].map((y) => [[-0.02, H * y, 1], [-0.02, H * y + 0.045, 1], [0.02, H * y + 0.045, 1.1], [0.02, H * y, 1], [-0.02, H * y, 0.8]]),
};
const TOWER = { great: { part: 'watch', r: 4.8 }, stone: { part: 'round', r: 2.8 } };

export function createWalls({ layer, drawn, waterAt }) {
  let list = [], meshes = [], solids = [], drums = [], seen = true; const mats = {}, parts = new Map();
  const matOf = (k) => (mats[k] ||= (() => { const [skin, c] = k.split('|'), map = patternOf(skin), deep = finishOf(skin)?.[3] || 0, ice = skin === 'rock', iron = skin === 'plain'; return new THREE.MeshStandardMaterial({ map, bumpMap: deep ? map : null, bumpScale: deep || 1, color: c, vertexColors: true, side: THREE.DoubleSide, roughness: ice ? 0.35 : iron ? 0.5 : 0.93, metalness: iron ? 0.6 : 0 }); })());
  const partOf = (k, H) => { const key = `${k}|${H.toFixed(2)}`; if (!parts.has(key)) parts.set(key, PARTS[k](H)); return parts.get(key); };
  const clearOf = (m) => { layer.remove(m); if (m.isInstancedMesh) m.dispose(); else m.geometry.dispose(); };

  // All of it for the eye at `dist` from `spot` (see roads3d). Nothing changes until all of it is ready.
  function* build({ spot, dist, grow, flat, held = false, real = 1, metre }) {
    const heaps = {}, crowds = new Map(), firm = [], round = [], O = [spot.x, drawn(spot.x, spot.z), spot.z], one = roadWide(grow, dist, { held, real }); let since = 0, many = 0;
    const heap = (k) => (heaps[k] ||= { v: [], uv: [], c: [], ix: [] }), q4 = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
    // stand: one of its parts · s: across, up, along are drawn that much larger than life
    const stand = (kind, H, mat, x, y, z, turn, s) => { if (many++ > 60000) return; const key = `${kind}|${H.toFixed(2)}|${mat}`; if (!crowds.has(key)) crowds.set(key, { kind, H, mat, l: [] }); crowds.get(key).l.push(x - O[0], y - O[1], z - O[2], turn, s[0] * metre, (s[1] * metre) / flat, s[2] * metre); };
    for (const w of list) {
      const { kind: K, bends } = w, H = K.high, T = K.thick, up1 = metre * H, up = max(1, (dist * (held ? 0.0052 : K.far ? 0.0036 : 0.0018)) / up1), big = max(up, (dist * (held || K.far ? 0.0021 : 0.0009)) / (metre * T)); // (how much larger than life: its height, its thickness)
      if (!K.far && !held && up > 40) continue; const mat = `${K.skin}|${K.c}`, tile = (finishOf(K.skin)?.[2] || 1) * 2 ** max(0, Math.round(Math.log2(up))), away = (x, z) => max(dist, hypot(x - spot.x, z - spot.z));
      // openings, and the spots along the line where one begins or ends
      const n0 = bends.pts.length, opens = w.cross.map((o) => { const L = hypot(bends.pts[o.i + 1][0] - bends.pts[o.i][0], bends.pts[o.i + 1][1] - bends.pts[o.i][1]) || 1e-9, half = (one * o.wide) / 2 + 0.9 * up * metre, t = half / L; return { i: o.i, a: max(0, o.t - t), b: min(1, o.t + t), wide: half * 2 }; });
      const pt = [], gap = []; let left = MOST; // gap[q]: which opening lies between point q - 1 and q
      for (let i = 0; i < n0 - 1; i++) {
        const L = hypot(bends.pts[i + 1][0] - bends.pts[i][0], bends.pts[i + 1][1] - bends.pts[i][1]) || 1e-9, own = opens.filter((o) => o.i === i), stops = [...own.flatMap((o) => [o.a, o.b]), 1].filter((t) => t > 0).sort((a, b) => a - b); let t = 0;
        for (const stop of stops) while (t < stop - 1e-9) { const p = onRoad(bends, i, t); let to = left-- > 0 ? t + min(0.18, max(2.5 * up * metre, away(...p) * 0.007)) / L : stop; if (stop - to < 0.25 * (to - t)) to = stop; const mid = (t + to) / 2; pt.push(p); gap[pt.length] = own.find((o) => mid > o.a && mid < o.b) || null; t = to; }
      }
      pt.push(bends.pts[n0 - 1]); const n = pt.length, far = [0], side = [], base = [], wet = []; for (let i = 1; i < n; i++) far[i] = far[i - 1] + hypot(pt[i][0] - pt[i - 1][0], pt[i][1] - pt[i - 1][1]);
      for (let i = 0; i < n; i++) {
        const p = pt[i], a = pt[bends.ring && !i ? n - 2 : max(0, i - 1)], b = pt[bends.ring && i === n - 1 ? 1 : min(n - 1, i + 1)], l = hypot(b[0] - a[0], b[1] - a[1]) || 1, h = (T / 2) * big * metre; side[i] = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l];
        wet[i] = waterAt(p[0], p[1]) !== null; const y = drawn(p[0], p[1]); base[i] = T * metre * big > away(...p) * 0.002 ? max(y, min(drawn(p[0] + side[i][0] * h, p[1] + side[i][1] * h), y + up1 / flat), min(drawn(p[0] - side[i][0] * h, p[1] - side[i][1] * h), y + up1 / flat)) : y; if (++since % 40 === 0) yield;
      }
      if (bends.ring) base[0] = base[n - 1] = max(base[0], base[n - 1]);
      { const more = new Float64Array(n); for (let i = 1; i < n; i++) { const d = drawn((pt[i][0] + pt[i - 1][0]) / 2, (pt[i][1] + pt[i - 1][1]) / 2) - (base[i] + base[i - 1]) / 2; if (d > 0) { more[i - 1] = max(more[i - 1], d); more[i] = max(more[i], d); } if (++since % 60 === 0) yield; } for (let i = 0; i < n; i++) base[i] += more[i]; } // (a hill between two points lifts it over)
      const shut = (q) => gap[q] || wet[q] || wet[q - 1], at = (x) => x * metre * big, rise = (y) => (y * metre * up) / flat;
      // the body, run by run. low: how high its underside is, over a gate; else it goes into the ground
      let nearest = 0, best = Infinity; pt.forEach((p, i) => { const d = hypot(p[0] - spot.x, p[1] - spot.z); if (d < best) { best = d; nearest = far[i]; } });
      const h0 = heap(mat), here = Math.round(nearest / (tile * metre)), body = (from, to, low = null) => {
        const shapes = BODY[K.key](H, T); for (const line of shapes) {
          const pts = low === null ? line : [...line, line[0]], ys = (i, e) => { const [s, y] = pts[e]; const x = pt[i][0] + side[i][0] * at(s), z = pt[i][1] + side[i][1] * at(s); return [x, y === G ? (low === null ? min(base[i], drawn(x, z)) - rise(0.8) : base[i] + rise(low)) : base[i] + rise(y), z]; };
          let across = 0; for (let e = 1; e < pts.length; e++) {
            const a = pts[e - 1], b = pts[e], wide = hypot(b[0] - a[0], (b[1] ?? 0) - (a[1] ?? 0)), v0 = h0.v.length / 3;
            for (let i = from; i <= to; i++) { for (const [q, k] of [[e - 1, 0], [e, 1]]) { const [x, y, z] = ys(i, q), v = pts[q][2]; h0.v.push(x - O[0], y - O[1], z - O[2]); h0.uv.push(far[i] / (tile * metre) - here, (across + wide * k) / tile); h0.c.push(v, v, v); } if (i > from) { const o = v0 + (i - from) * 2; h0.ix.push(o - 2, o, o - 1, o - 1, o, o + 1); } }
            across += wide;
          }
          if (line.length > 3) for (const i of [from, to]) { if (bends.ring && !shut(1) && !shut(n - 1) && (i === 0 || i === n - 1)) continue; const v0 = h0.v.length / 3; line.forEach((q, e) => { const [x, y, z] = ys(i, e); h0.v.push(x - O[0], y - O[1], z - O[2]); h0.uv.push(q[0] / tile, (q[1] ?? low ?? 0) / tile); h0.c.push(0.95, 0.95, 0.95); }); for (let e = 0; e < floor(line.length / 2) - 1; e++) { const m = line.length - 1 - e; h0.ix.push(v0 + e, v0 + e + 1, v0 + m, v0 + e + 1, v0 + m - 1, v0 + m); } } // (its ends are closed)
        }
      };
      const ends = []; // where towers belong: [which point, how far to go into the wall]
      for (let q = 1; q < n;) {
        if (shut(q)) { const g = gap[q]; let j = q; while (j + 1 < n && gap[j + 1] === g && shut(j + 1)) j++; const deep = wet.slice(q - 1, j + 1).some(Boolean); if (g && !deep && K.gate && g.wide < 16 * metre * up && H > 3) { const open = max(H * 0.62, min(H - 0.9, 4.4)); if (K.gate === 'arch') body(q - 1, j, open); else { const mid = floor((q - 1 + j) / 2), a = pt[q - 1], b = pt[j], o = heap(mat); for (const s of [0, 1]) { const v0 = o.v.length / 3; for (const [p, i] of [[a, q - 1], [b, j]]) for (const [d, y] of [[-0.2, H * 1.05], [-0.2, H * 1.05 + 0.4], [0.2, H * 1.05 + 0.4], [0.2, H * 1.05]]) { o.v.push(p[0] + side[mid][0] * at(d) - O[0], max(base[q - 1], base[j]) + rise(y) - O[1], p[1] + side[mid][1] * at(d) - O[2]); o.uv.push(d, i === j ? 3 : 0); o.c.push(0.8, 0.8, 0.8); } if (!s) for (let e = 0; e < 4; e++) { const f = (e + 1) % 4; o.ix.push(v0 + e, v0 + f, v0 + 4 + e, v0 + f, v0 + 4 + f, v0 + 4 + e); } } } } q = j + 1; continue; }
        let j = q; while (j + 1 < n && !shut(j + 1)) j++; body(q - 1, j); if (q > 1 || !bends.ring) ends.push([q - 1, 1]); if (j < n - 1 || !bends.ring) ends.push([j, -1]); q = j + 1; yield;
      }
      // what stands on it, as far as it can be told apart
      const s3 = [big, up, big], tops = K.key === 'great' ? H + 1.05 : K.key === 'stone' ? H : 0, along = ALONG[K.key](T), row = (d, each, size, f) => {
        const step = each * up * metre, reach = (size * up * metre * DOTS) / 1.3; if (reach < dist) return;
        for (let i = 1; i < n; i++) { if (shut(i)) continue; const a = pt[i - 1], b = pt[i], L = far[i] - far[i - 1], x = b[0] - a[0], z = b[1] - a[1], u = max(0, min(1, ((spot.x - a[0]) * x + (spot.z - a[1]) * z) / (L * L || 1))); if (hypot(a[0] + x * u - spot.x, a[1] + z * u - spot.z) > reach) continue; const turn = atan2(-z, x); for (let k = ceil((far[i - 1] + 1e-12) / step); k * step <= far[i]; k++) { const t = (k * step - far[i - 1]) / L, sx = side[i - 1][0] + (side[i][0] - side[i - 1][0]) * t, sz = side[i - 1][1] + (side[i][1] - side[i - 1][1]) * t, px = a[0] + x * t + sx * at(d), pz = a[1] + z * t + sz * at(d); if (hypot(px - spot.x, pz - spot.z) < reach) f(px, base[i - 1] + (base[i] - base[i - 1]) * t, pz, turn); } }
      };
      for (const [part, each, size, d] of along) { row(d, each, size, (x, y, z, turn) => stand(part, H, part === 'pier' && K.key === 'iron' ? 'blocks|#a8a195' : mat, x, y + rise(tops && part === 'merlon' ? tops : 0), z, turn, s3)); yield; }
      const tower = TOWER[K.key]; if (tower) {
        const put = (x, y, z, turn) => { stand(tower.part, H, mat, x, y, z, turn, s3); if (up === 1) round.push([x, z, tower.r * metre * big, y + rise(H + 5)]); }, placed = [], lone = (x, z, room = 2.4) => { const r = tower.r * room * metre * big; if (placed.some((p) => hypot(p[0] - x, p[1] - z) < r)) return false; placed.push([x, z]); return true; };
        const turnAt = (i) => atan2(-(pt[min(n - 1, i + 1)][1] - pt[max(0, i - 1)][1]), pt[min(n - 1, i + 1)][0] - pt[max(0, i - 1)][0]);
        for (const [i, way] of ends) { const j = max(0, min(n - 1, i + way)), l = hypot(pt[j][0] - pt[i][0], pt[j][1] - pt[i][1]) || 1, back = min(l, gap[i + (way < 0 ? 1 : 0)] ? at(tower.r) : 0), x = pt[i][0] + ((pt[j][0] - pt[i][0]) / l) * back, z = pt[i][1] + ((pt[j][1] - pt[i][1]) / l) * back; if (!wet[i] && lone(x, z)) put(x, base[i], z, turnAt(i)); }
        let corner = 0; for (let i = 1; i < n - 1; i++) { const a = pt[i - 1], b = pt[i], c = pt[i + 1], u = hypot(b[0] - a[0], b[1] - a[1]) * hypot(c[0] - b[0], c[1] - b[1]) || 1, bent = Math.acos(max(-1, min(1, ((b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1])) / u))); corner = bent; if (corner > 0.42 && !shut(i) && !shut(i + 1) && lone(...b)) put(b[0], base[i], b[1], turnAt(i)); } // (at sharp corners)
        row(0, K.towers, tower.r * 2, (x, y, z, turn) => { if (lone(x, z, 6)) put(x, y, z, turn); });
      }
      // what one can't walk through, near the eye
      if (up === 1) for (let i = 1; i < n; i++) if (!shut(i) && min(hypot(pt[i][0] - spot.x, pt[i][1] - spot.z), hypot(pt[i - 1][0] - spot.x, pt[i - 1][1] - spot.z)) < max(dist * 2, 160 * metre)) firm.push([...pt[i - 1], ...pt[i], (T / 2) * metre * big, max(base[i - 1], base[i]) + rise(H)]);
      yield;
    }
    const next = [], put = (m) => { m.position.set(...O); m.castShadow = m.receiveShadow = true; m.visible = seen; next.push(m); };
    for (const [k, h] of Object.entries(heaps)) { if (!h.ix.length) continue; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(h.v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(h.uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(h.c, 3)); g.setIndex(h.ix); g.computeVertexNormals(); put(new THREE.Mesh(g, matOf(k))); yield; }
    const M = new THREE.Matrix4(), P = new THREE.Vector3(), S = new THREE.Vector3(); for (const { kind, H, mat, l } of crowds.values()) { const m = new THREE.InstancedMesh(partOf(kind, H), matOf(mat), l.length / 7); for (let i = 0; i < l.length; i += 7) { m.setMatrixAt(i / 7, M.compose(P.set(l[i], l[i + 1], l[i + 2]), q4.setFromAxisAngle(UP, l[i + 3]), S.set(l[i + 4], l[i + 5], l[i + 6]))); if (i % 7000 === 0) yield; } m.computeBoundingSphere(); put(m); }
    meshes.forEach(clearOf); meshes = next; solids = firm; drums = round; meshes.forEach((m) => layer.add(m));
  }

  return {
    build, get any() { return list.length > 0 || meshes.length > 0; }, get meshes() { return meshes; },
    // walls, roads: [{ points: [[x, z], …], style, surface, color, width }]
    set(walls, roads = []) {
      const ways = roads.filter((r) => r.style !== 'area' && r.style !== 'sea' && r.points.length > 1).map((r) => ({ line: roadLine(r.points, ROAD_STYLES[r.style]?.straight), wide: (SPANS[r.style] || 1) * (Number(r.width) || 1) }));
      list = walls.map((w) => ({ kind: wallKind(w), bends: roadBends(w.points) })).filter((w) => w.bends.pts.length > 1 && ![w.bends.into || [], w.bends.out || []].flat(2).some((v) => !Number.isFinite(v))).map((w) => ({ ...w, cross: crossings(w.bends, ways) }));
    },
    see(on) { seen = on; for (const m of meshes) m.visible = on; },
    // Someone r wide who stands at x, z, with their feet at y: where they are pushed to, or null
    pushed(x, z, r, y) {
      if (!seen) return null; let moved = false; for (let pass = 0; pass < 2; pass++) for (const [ax, az, bx, bz, h, top] of solids) { if (y > top) continue; const dx = bx - ax, dz = bz - az, t = max(0, min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))), px = ax + dx * t, pz = az + dz * t, d = hypot(x - px, z - pz), R = h + r; if (d < R && d > 1e-9) { x = px + ((x - px) / d) * R; z = pz + ((z - pz) / d) * R; moved = true; } }
      for (const [cx, cz, c, top] of drums) { if (y > top) continue; const d = hypot(x - cx, z - cz), R = c + r; if (d < R && d > 1e-9) { x = cx + ((x - cx) / d) * R; z = cz + ((z - cz) / d) * R; moved = true; } } return moved ? { x, z } : null;
    },
    get solids() { return seen ? solids : []; },
    dispose() { meshes.forEach(clearOf); meshes = []; for (const g of parts.values()) g.dispose(); parts.clear(); for (const m of Object.values(mats)) m.dispose(); },
  };
}
