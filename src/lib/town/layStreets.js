import { pointInPolygon } from '@/lib/borderSnap';
import { rng } from './textures';

// Streets laid out for a whole place at once, inside its border. Its high streets lead out
// over the border, so a wall opens there.
export const LAYOUTS = [
  { key: 'cross', label: 'Crossroads', hint: 'Two high streets with a few lanes off them' },
  { key: 'grid', label: 'Grid', hint: 'Straight blocks, as in a planned city' },
  { key: 'rings', label: 'Rings', hint: 'Streets round the middle, following the border' },
  { key: 'winding', label: 'Winding', hint: 'One long street with lanes wandering off it' },
];
const r1 = (v) => Math.round(v * 10) / 10, dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
// the part of a line through p that lies in the border, or null: the stretch nearest p
function chord(edge, p, a) {
  const d = [Math.cos(a), Math.sin(a)], at = []; edge.forEach((q, i) => { const f = edge[(i + 1) % edge.length], ex = f[0] - q[0], ey = f[1] - q[1], c = d[0] * ey - d[1] * ex; if (Math.abs(c) < 1e-9) return; const t = ((q[0] - p[0]) * ey - (q[1] - p[1]) * ex) / c, u = ((q[0] - p[0]) * d[1] - (q[1] - p[1]) * d[0]) / c; if (u >= 0 && u < 1) at.push(t); });
  at.sort((x, y) => x - y); let best = null; for (let i = 0; i + 1 < at.length; i += 2) { const off = at[i] <= 0 && at[i + 1] >= 0 ? 0 : Math.min(Math.abs(at[i]), Math.abs(at[i + 1])); if (!best || off < best.off) best = { off, t: [at[i], at[i + 1]] }; }
  return best && { a: best.t[0], b: best.t[1], on: (t) => [p[0] + d[0] * t, p[1] + d[1] * t] };
}

// gap: map units between two streets · → [{ id, p, w, t, c, n }]
export function layStreets({ kind, edge, W, H, gap = 144, seed = 1, n = 0, wide = 28 }) {
  const r = rng(`lay${seed}`), ring = edge || [[14, 14], [W - 14, 14], [W - 14, H - 14], [14, H - 14]], out = []; let area = 0, mx = 0, my = 0; ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length], c = p[0] * q[1] - q[0] * p[1]; area += c; mx += (p[0] + q[0]) * c; my += (p[1] + q[1]) * c; }); const lane = Math.max(12, wide * 0.5), within = lane / 2 + 16; let mid = [mx / (3 * area), my / (3 * area)];
  // the middle, or where that lies too near a side (a bent border), the spot with the most room round it
  const roomAt = (p) => (pointInPolygon(p, ring) ? Math.min(...ring.map((q, i) => { const f = ring[(i + 1) % ring.length], ex = f[0] - q[0], ey = f[1] - q[1], k = Math.max(0, Math.min(1, ((p[0] - q[0]) * ex + (p[1] - q[1]) * ey) / (ex * ex + ey * ey || 1))); return Math.hypot(p[0] - q[0] - ex * k, p[1] - q[1] - ey * k); })) : 0);
  let best = [roomAt(mid), mid]; if (best[0] < within * 1.5) for (let i = 1; i < 24; i++) for (let j = 1; j < 24; j++) { const p = [(W * i) / 24, (H * j) / 24], d = roomAt(p); if (d > best[0]) best = [d, p]; } mid = best[1];
  let far = [0, 0]; for (const p of ring) for (const q of ring) if (dist(p, q) > dist(far, [0, 0])) far = [q[0] - p[0], q[1] - p[1]]; const long = Math.atan2(far[1], far[0]), reach = Math.hypot(...far), over = edge ? 14 : -6;
  const add = (p, w = lane, t = w > lane ? 'cobble' : 'dirt', c = 1) => { if (p.length < 2) return; out.push({ id: Math.random().toString(36).slice(2, 9), p: p.map((q) => [r1(Math.max(2, Math.min(W - 2, q[0]))), r1(Math.max(2, Math.min(H - 2, q[1])))]), w, t, ...(c ? { c: 1 } : {}), n }); };
  // right across the place, a little bent
  const main = (a, bend, w = wide) => { const q = chord(ring, mid, a); if (!q) return null; const nx = -Math.sin(a), ny = Math.cos(a), L = q.b - q.a, at = (k) => { const t = q.a - over + (L + 2 * over) * k, [x, y] = q.on(t), o = Math.sin(k * Math.PI * 2) * bend * L; return [x + nx * o, y + ny * o]; }, p = (bend ? [0, 0.18, 0.34, 0.5, 0.66, 0.82, 1] : [0, 0.5, 1]).map(at); add(p, w, 'cobble', bend ? 1 : 0); return { at, L, a }; };
  // a lane from a street, ending before the border or the next street
  const branch = (from, a, most, bend) => { const q = chord(ring, [from[0] + Math.cos(a) * 2, from[1] + Math.sin(a) * 2], a); if (!q || q.a > 4) return; const L = Math.min(most, q.b - within * 1.6); if (L < gap * 0.35) return; const nx = -Math.sin(a), ny = Math.cos(a), p = [0, 0.35, 0.7, 1].map((k) => [from[0] + Math.cos(a) * L * k + nx * bend * L * k * k, from[1] + Math.sin(a) * L * k + ny * bend * L * k * k]); let i = p.length; while (i > 1 && !pointInPolygon(p[i - 1], ring)) i--; add(p.slice(0, i)); };
  if (kind === 'grid') {
    main(long, 0); main(long + Math.PI / 2, 0);
    for (const a of [long, long + Math.PI / 2]) { const g = a === long ? gap : gap * 1.6, nx = -Math.sin(a), ny = Math.cos(a); for (const s of [-1, 1]) for (let i = 1; i * g < reach; i++) { const p = [mid[0] + nx * g * i * s, mid[1] + ny * g * i * s], q = chord(ring, p, a); if (!q || q.off > 0) continue; const x = q.a + within, y = q.b - within; if (y - x > gap * 0.8) add([q.on(x), q.on((x + y) / 2), q.on(y)], lane, 'cobble', 0); } }
  } else if (kind === 'rings') {
    const rays = 40, line = Array.from({ length: rays }, (_, i) => { const a = (i / rays) * Math.PI * 2, q = chord(ring, mid, a); return [a, q ? q.b : 0]; }), near = Math.min(...line.map((q) => q[1])), rows = Math.max(1, Math.floor((near - within) / gap)), spokes = Math.max(3, Math.min(8, Math.round((near * 2) / gap) + 2)), turn = r() * 0.5;
    if (near > within * 2.2) for (let j = 1; j <= rows; j++) { const k = (j * gap * 0.92) / near, p = line.map(([a, d]) => { const m = Math.min(Math.max(within, d - within), d * k * 0.6 + near * k * 0.4); return [mid[0] + Math.cos(a) * m, mid[1] + Math.sin(a) * m]; }).filter((_, i) => i % 2 === 0); add([...p, p[0]], lane, 'cobble'); }
    for (let i = 0; i < spokes; i++) { const a = long + turn + (i / spokes) * Math.PI * 2, q = chord(ring, mid, a); if (q) add([0.02, 0.5, 1].map((k) => q.on(k * (q.b + over))), i % 2 && spokes > 4 ? lane * 1.3 : wide, 'cobble', 0); }
  } else if (kind === 'winding') {
    const m = main(long + (r() - 0.5) * 0.3, 0.07 + r() * 0.03); if (m) { let side = r() < 0.5 ? 1 : -1; const many = Math.max(2, Math.round(m.L / (gap * 0.62))); for (let i = 1; i < many; i++) { const k = i / many, a = m.at(k - 0.01), b = m.at(k + 0.01); branch(m.at(k), Math.atan2(b[1] - a[1], b[0] - a[0]) + side * (1.2 + r() * 0.5), reach, (r() - 0.5) * 0.7); side = -side; } }
  } else {
    const ms = [main(long + (r() - 0.5) * 0.2, 0.025), main(long + Math.PI / 2 + (r() - 0.5) * 0.3, 0.025)]; for (const m of ms) { if (!m) continue; const many = Math.floor(m.L / 2 / (gap * 1.25)); for (const s of [-1, 1]) for (let i = 1; i <= many; i++) { const k = 0.5 + (s * i * gap * 1.25) / m.L, a = m.at(k - 0.01), b = m.at(k + 0.01), t = Math.atan2(b[1] - a[1], b[0] - a[0]); for (const e of [-1, 1]) if (r() < 0.75) branch(m.at(k), t + e * (Math.PI / 2 + (r() - 0.5) * 0.3), Math.max(gap * 1.1, reach * 0.3) * (1 + r() * 0.4), (r() - 0.5) * 0.3); } }
  }
  return out;
}
