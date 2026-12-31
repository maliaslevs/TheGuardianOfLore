import { streetLine, streetsOf } from './streets';

// What stands on a town's border: doc.wall = { kind, tall, hue }. It opens wherever a street crosses it.
//   high and thick are metres
export const WALLS = [
  { key: '', label: 'Only its line' },
  { key: 'none', label: 'No wall, no line' },
  { key: 'hedge', label: 'Hedge', high: 1.6, thick: 1.1, hue: '#4f7038' },
  { key: 'fence', label: 'Wooden fence', high: 1.2, thick: 0.16, hue: '#8a6a45' },
  { key: 'palisade', label: 'Palisade', high: 3.4, thick: 0.5, hue: '#75563a' },
  { key: 'stone', label: 'Stone wall', high: 4.8, thick: 1.5, hue: '#a39c90' },
];
export const wallOf = (doc) => { const k = doc?.edge && WALLS.find((w) => w.high && w.key === doc.wall?.kind); return k ? { ...k, high: k.high * (doc.wall.tall || 1), hue: doc.wall.hue || k.hue } : null; };
const PIECE = 12; // a piece is about 3 m, so the wall follows the ground

// a street that stops just inside the wall leads through it too, so both its ends go on a little
const reach = (l, more) => { const on = (p, q) => { const d = Math.hypot(p[0] - q[0], p[1] - q[1]) || 1; return [p[0] + ((p[0] - q[0]) / d) * more, p[1] + ((p[1] - q[1]) / d) * more]; }, n = l.length - 1; return [on(l[0], l[1]), ...l, on(l[n], l[n - 1])]; };

// Where water is painted on a town's map: no wall stands in it. → (x, y) => true, or null when there is none
function paintedWater(doc) {
  const l = doc.strokes || []; if (doc.base !== 'water' && !l.some((s) => s.t === 'water')) return null;
  const boxes = l.map((s) => { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (let i = 0; i + 1 < s.p.length; i += 2) { a = Math.min(a, s.p[i]); c = Math.max(c, s.p[i]); b = Math.min(b, s.p[i + 1]); d = Math.max(d, s.p[i + 1]); } const r = s.s / 2; return [a - r, b - r, c + r, d + r]; });
  return (x, y) => { for (let k = l.length - 1; k >= 0; k--) { const [a, b, c, d] = boxes[k], { p, s, t } = l[k]; if (x < a || y < b || x > c || y > d) continue; for (let i = 0; i + 1 < p.length; i += 2) { const j = Math.max(0, i - 2), ex = p[i] - p[j], ey = p[i + 1] - p[j + 1], u = Math.max(0, Math.min(1, ((x - p[j]) * ex + (y - p[j + 1]) * ey) / (ex * ex + ey * ey || 1))); if (Math.hypot(x - p[j] - ex * u, y - p[j + 1] - ey * u) < s / 2) return t === 'water'; } } return doc.base === 'water'; };
}

// → { pieces: [{ x, y, rot, len }], posts: [{ x, y, gate }], gates: [{ x, y, rot, len }] } in map units
export function wallParts(doc) {
  const { edge } = doc, wet = paintedWater(doc), side = edge.reduce((n, a, i) => { const b = edge[(i + 1) % edge.length]; return n + a[0] * b[1] - b[0] * a[1]; }, 0) > 0 ? 1 : -1, lines = streetsOf(doc).map((s) => ({ w: s.w, l: reach(streetLine(s), s.w / 2 + 26) })), pieces = [], posts = [], gates = [];
  edge.forEach((a, i) => {
    const b = edge[(i + 1) % edge.length], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy); if (L < 0.5) return; const rot = Math.atan2(dy, dx), out = [(dy / L) * side, (-dx / L) * side], at = (d) => [a[0] + (dx * d) / L, a[1] + (dy * d) / L]; let open = [];
    for (const { w, l } of lines) for (let k = 1; k < l.length; k++) {
      const [px, py] = l[k - 1], ex = l[k][0] - px, ey = l[k][1] - py, cross = dx * ey - dy * ex; if (Math.abs(cross) < 1e-9) continue; const t = ((px - a[0]) * ey - (py - a[1]) * ex) / cross, u = ((px - a[0]) * dy - (py - a[1]) * dx) / cross; if (t < 0 || t > 1 || u < 0 || u > 1) continue;
      const half = Math.min(w * 1.6, (w / 2 + 3) / Math.max(0.2, Math.abs(cross) / (L * Math.hypot(ex, ey)))); open.push([Math.max(0, t * L - half), Math.min(L, t * L + half)]);
    }
    open.sort((p, q) => p[0] - q[0]); open = open.reduce((o, q) => { const last = o[o.length - 1]; if (last && q[0] <= last[1] + 6) last[1] = Math.max(last[1], q[1]); else o.push([...q]); return o; }, []);
    let from = 0; const run = (d0, d1) => { const n = Math.ceil((d1 - d0) / PIECE - 1e-6); for (let k = 0; k < n; k++) { const len = (d1 - d0) / n, [x, y] = at(d0 + (k + 0.5) * len); if (!wet?.(x, y)) pieces.push({ x, y, rot, len, out }); } };
    if (!open.some(([d]) => d < 1)) if (!wet?.(...a)) posts.push({ x: a[0], y: a[1], rot, out });
    for (const [d0, d1] of open) { if (d0 - from > 0.5) run(from, d0); const m = at((d0 + d1) / 2); const over = !wet?.(...at(d0)) && !wet?.(...at(d1)); if (over) gates.push({ x: m[0], y: m[1], rot, len: d1 - d0, out }); for (const d of [d0, d1]) { const [x, y] = at(d); if (!wet?.(x, y)) posts.push({ x, y, rot, gate: true, out }); } from = d1; } if (L - from > 0.5) run(from, L);
  });
  return { pieces, posts, gates };
}

const shade = (hex, k) => { const n = parseInt(hex.slice(1), 16); return `rgb(${[n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.max(0, Math.min(255, Math.round(v * k)))).join(',')})`; };
// Seen from above, on the flat map. unit: map units to a metre
export function drawWall(ctx, doc, unit) {
  const w = wallOf(doc); if (!w) return; const { pieces, posts, gates } = wallParts(doc), T = Math.max(1.6, w.thick * unit); ctx.save();
  const each = (q, f) => { ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.rot || 0); f(q); ctx.restore(); }, box = (x, y, a, b) => ctx.fillRect(x, y, a, b);
  ctx.fillStyle = 'rgba(15,20,10,0.32)'; const drop = Math.min(7, w.high * 1.3); ctx.save(); ctx.translate(drop, drop); pieces.forEach((q) => each(q, () => box(-q.len / 2 - 0.4, -T / 2, q.len + 0.8, T))); ctx.restore();
  pieces.forEach((q, i) => each(q, () => {
    if (w.key === 'hedge') { for (let k = 0; k < 4; k++) { ctx.fillStyle = shade(w.hue, 0.82 + ((i * 7 + k * 3) % 5) * 0.09); ctx.beginPath(); ctx.arc(-q.len / 2 + ((k + 0.5) * q.len) / 4, ((i + k) % 2 ? 1 : -1) * T * 0.09, T * 0.56, 0, Math.PI * 2); ctx.fill(); } return; }
    if (w.key === 'palisade') { const n = Math.max(2, Math.round(q.len / 2)); for (let k = 0; k < n; k++) { ctx.fillStyle = shade(w.hue, k % 2 ? 0.9 : 1.12); ctx.beginPath(); ctx.arc(-q.len / 2 + ((k + 0.5) * q.len) / n, 0, T * 0.6, 0, Math.PI * 2); ctx.fill(); } return; }
    ctx.fillStyle = shade(w.hue, 0.72); box(-q.len / 2 - 0.4, -T / 2, q.len + 0.8, T); if (w.key === 'stone') { ctx.fillStyle = shade(w.hue, 1.1); box(-q.len / 2 - 0.4, -T * 0.26, q.len + 0.8, T * 0.52); for (let k = 0; k < 4; k++) box(-q.len / 2 + (k * q.len) / 4, -T / 2, q.len / 8, T); } else { ctx.fillStyle = shade(w.hue, 1.15); for (const e of [-q.len / 2, 0]) box(e - 0.8, -1.2, 1.6, 2.4); }
  }));
  if (w.key === 'stone' || w.key === 'palisade') gates.forEach((q) => each(q, () => { if (q.len > 64) return; ctx.fillStyle = shade(w.hue, w.key === 'stone' ? 0.95 : 0.8); box(-q.len / 2, -T * 0.4, q.len, T * 0.8); }));
  posts.forEach((q) => { const r = (w.key === 'stone' ? (q.gate ? 2 : 1.7) : w.key === 'palisade' ? 0.55 : w.key === 'hedge' ? 0.7 : 0.2) * unit; ctx.fillStyle = shade(w.hue, 0.65); ctx.beginPath(); ctx.arc(q.x, q.y, r, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = shade(w.hue, 1.12); ctx.beginPath(); ctx.arc(q.x, q.y, r * 0.72, 0, Math.PI * 2); ctx.fill(); });
  ctx.restore();
}

// The same in 3D. pen: see settlement.js · M: metres in a map unit
export function buildWall(doc, pen, M) {
  const w = wallOf(doc); if (!w) return; const { pieces, posts, gates } = wallParts(doc), H = w.high, T = w.thick, c = w.hue, to = 'trim', dark = shade(c, 0.72), deep = -1.2;
  // each piece is as solid as its spot is wide; what hangs over a gate is not solid at all
  const at = (q, metres = 4) => { const p = pen({ x: q.x, y: q.y, size: metres / M, rot: q.rot || 0, out: Object.assign([...q.out], q.len && !q.arch ? { len: q.len * M } : { post: true }) }), k = 1 / metres; return { box: (x, z, a, b, y0, y1, col = c, turn) => p.box(to, x * k, z * k, a * k, b * k, y0 * k, y1 * k, col, turn), round: (x, z, r, y0, y1, col = c, r2 = r, n = 10) => p.round(to, x * k, z * k, r * k, y0 * k, y1 * k, col, { r2: r2 * k, n }) }; };
  pieces.forEach((q, i) => {
    const p = at(q), L = q.len * M;
    if (w.key === 'hedge') { p.box(0, 0, L + 0.3, T * 0.86, deep, H * 0.92, shade(c, 0.86 + (i % 3) * 0.07)); p.box(0, 0, L * 0.96, T * (0.98 + (i % 2) * 0.12), 0.15, H * (0.8 + (i % 4) * 0.035), shade(c, 0.95 + (i % 2) * 0.09)); }
    else if (w.key === 'fence') { for (const x of [-L / 2, 0]) p.box(x, 0, 0.14, 0.14, deep, H * 1.06, dark); for (const y of [0.32, 0.62, 0.9]) p.box(0, 0.05, L + 0.1, 0.06, H * y, H * y + 0.12); }
    else if (w.key === 'palisade') { const n = Math.max(2, Math.round(L / 0.42)), r = (L / n) * 0.54; for (let k = 0; k < n; k++) { const x = -L / 2 + ((k + 0.5) * L) / n, h = H * (0.96 + ((i * 5 + k * 3) % 7) * 0.012), col = k % 2 ? c : shade(c, 0.88); p.round(x, 0, r, deep, h - 0.45, col, r, 6); p.round(x, 0, r, h - 0.45, h, col, 0, 6); } p.box(0, -r * 1.1, L + 0.1, 0.12, H * 0.62, H * 0.62 + 0.18, dark); }
    else { p.box(0, 0, L + 0.12, T, deep, H); const n = Math.max(1, Math.round(L / 1.5)); for (let k = 0; k < n; k++) for (const z of [-1, 1]) p.box(-L / 2 + ((k + 0.5) * L) / n, z * (T / 2 - 0.16), (L / n) * 0.55, 0.32, H, H + 0.7); }
  });
  posts.forEach((q) => {
    if (w.key === 'stone') { const r = q.gate ? 2 : 1.7, h = H * (q.gate ? 1.4 : 1.22), p = at(q, r * 2.6); p.round(0, 0, r, deep, h, c, r * 0.94, 12); p.round(0, 0, r * 1.1, h, h + 0.5, shade(c, 0.92), r * 1.1, 12); for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; p.box(Math.cos(a) * r * 0.95, Math.sin(a) * r * 0.95, 0.4, 0.75, h + 0.5, h + 1.1, c, a); } }
    else { const [r, h, m] = w.key === 'palisade' ? [0.32, q.gate ? 1.35 : 1.08, 1.4] : w.key === 'hedge' ? [q.gate ? 0.7 : 0.62, q.gate ? 1.25 : 1.02, 1.8] : [0.12, q.gate ? 1.35 : 1.06, 0.8], p = at(q, m); p.round(0, 0, r, deep, H * h, w.key === 'hedge' ? c : dark, r, w.key === 'hedge' ? 9 : 7); }
  });
  if (w.key === 'stone' || w.key === 'palisade') gates.forEach((q) => { const L = q.len * M; if (L > 16) return; const p = at({ ...q, arch: true }, 0.1); if (w.key === 'stone') { const y = Math.max(3, H * 0.86); p.box(0, 0, L, T * 1.1, y, y + 1.6); p.box(0, 0, L, T * 0.9, y - 0.25, y, dark); } else p.box(0, 0, L + 0.6, 0.35, H * 1.18, H * 1.18 + 0.4, dark); });
}
