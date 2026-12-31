// Pools, ponds, hot springs and fountains on a floorplan. A floor keeps them in `pools`, drawn like a road that closes on itself, with the same curves.
//   a pool: { id, pts: [[x, y, curve?]…] in squares (not closed), kind, depth (metres), edge, surface + color (its tiles), water (colour), lit, name }
import { ROUNDED, isRing, roadLine } from '@/lib/roadPath';
import { darker } from '@/lib/roadSurface';
import { inPoly } from '@/lib/floorplanGeom';

export const POOL_KINDS = [
  ['pool', 'Swimming pool', { depth: 1.5, edge: 'flat', surface: 'tiles', color: '#a9d3dc', water: '#3fa9c9' }],
  ['pond', 'Pond', { depth: 0.6, edge: 'rocks', surface: 'rock', color: '#6f7a5c', water: '#4c7a63' }],
  ['spring', 'Hot spring', { depth: 0.8, edge: 'rocks', surface: 'rock', color: '#8d8272', water: '#62b8b0' }],
  ['fountain', 'Fountain', { depth: 0.45, edge: 'raised', surface: 'marble', color: '#e6e0d4', water: '#6fb7cf' }],
];
export const POOL_EDGES = [['flat', 'Stone edge'], ['raised', 'Raised wall'], ['rocks', 'Natural rocks'], ['none', 'No edge']];
export const RAISED = 0.42, poolKind = (p) => POOL_KINDS.find(([k]) => k === p?.kind) || POOL_KINDS[0], poolName = (p) => p.name || poolKind(p)[1];
export const newPool = (id, kind, pts) => ({ id, kind, pts, ...POOL_KINDS.find(([k]) => k === kind)[2] });
const num = Number.isFinite, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), hex = (c, or) => (/^#[0-9a-f]{6}$/i.test(c) ? c : or);
// as saved → as used, with anything odd left out
export const readPools = (list) => (Array.isArray(list) ? list : []).filter((p) => p?.id && Array.isArray(p.pts) && p.pts.length > 2 && p.pts.every((q) => num(q?.[0]) && num(q?.[1]))).map((p) => { const d = poolKind(p)[2]; return { ...p, kind: poolKind(p)[0], pts: p.pts.map((q) => (num(q[2]) ? [q[0], q[1], clamp(q[2], 0, 1)] : [q[0], q[1]])), depth: clamp(num(p.depth) ? p.depth : d.depth, 0.15, 3), edge: POOL_EDGES.some(([k]) => k === p.edge) ? p.edge : d.edge, surface: p.surface || d.surface, color: hex(p.color, ''), water: hex(p.water, d.water) }; });
const r3 = (v) => Math.round(v * 1000) / 1000;
export const savedPools = (list) => list.map((p) => ({ ...p, pts: p.pts.map((q) => q.map(r3)) }));
export const copyPools = (list) => (list || []).map((p) => ({ ...p, pts: p.pts.map((q) => [...q]) }));

export const ringOf = (p) => [...p.pts, p.pts[0]];
// Its edge as it curves: [[x, y]…], not closed
export const poolLine = (p, each = 8) => { const ring = ringOf(p), l = isRing(ring) ? roadLine(ring, false, each) : p.pts; const out = l.filter((q, i) => !i || Math.hypot(q[0] - l[i - 1][0], q[1] - l[i - 1][1]) > 1e-4).map((q) => [q[0], q[1]]); if (out.length > 3 && Math.hypot(out[0][0] - out[out.length - 1][0], out[0][1] - out[out.length - 1][1]) < 1e-4) out.pop(); return out; };
export const poolBox = (p) => { const l = poolLine(p, 4), xs = l.map((q) => q[0]), ys = l.map((q) => q[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; };
export const poolMiddle = (p) => { const [a, b, c, d] = poolBox(p); return [(a + c) / 2, (b + d) / 2]; };
// the same outline, so much further out (its edge)
export const widerPool = (line, by) => { const turn = line.reduce((n, a, i) => { const b = line[(i + 1) % line.length]; return n + a[0] * b[1] - b[0] * a[1]; }, 0) > 0 ? 1 : -1; return line.map((p, i) => { const a = line[(i + line.length - 1) % line.length], b = line[(i + 1) % line.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [p[0] + ((b[1] - a[1]) / l) * by * turn, p[1] - ((b[0] - a[0]) / l) * by * turn]; }); };
export const poolAt = (floor, at) => [...(floor.pools || [])].reverse().find((p) => inPoly(at, poolLine(p, 4))) || null;
export const movePool = (p, dx, dy) => { p.pts = p.pts.map(([x, y, ...c]) => [x + dx, y + dy, ...c]); };
export const mapPool = (p, f) => { p.pts = p.pts.map(([x, y, ...c]) => [...f([x, y]), ...c]); };
// those lying in these rooms (their middle does), by the rooms as they were last found
export const poolsIn = (floor, roomIds) => (floor.pools || []).filter((p) => (floor._faces?.rooms || []).some((f) => roomIds.has(f.roomId) && inPoly(poolMiddle(p), f.poly) && !(f.holes || []).some((h) => inPoly(poolMiddle(p), h.poly))));
export const poolSize = (p) => { const l = poolLine(p); return Math.abs(l.reduce((n, a, i) => { const b = l[(i + 1) % l.length]; return n + a[0] * b[1] - b[0] * a[1]; }, 0)) / 2; };
// drawn from corner to corner
export const boxPool = (a, b, round) => { const [x0, x1] = [Math.min(a[0], b[0]), Math.max(a[0], b[0])], [y0, y1] = [Math.min(a[1], b[1]), Math.max(a[1], b[1])], mx = (x0 + x1) / 2, my = (y0 + y1) / 2; if (!round) return [[x0, y0, 0], [x1, y0, 0], [x1, y1, 0], [x0, y1, 0]]; return Array.from({ length: 8 }, (_, i) => { const t = (i / 8) * Math.PI * 2; return [r3(mx + (Math.cos(t) * (x1 - x0)) / 2), r3(my + (Math.sin(t) * (y1 - y0)) / 2), 1]; }); };
export const freePool = (pts) => pts.map((p) => (num(p[2]) ? p : [p[0], p[1], ROUNDED]));

// ── on the plan ──
export function poolPath(p, c) { const path = new Path2D(); poolLine(p).forEach(([x, y], i) => path[i ? 'lineTo' : 'moveTo'](x * c, y * c)); path.closePath(); return path; }
// all of a floor's: the edges first, so that pools that meet are one
export const drawPools = (ctx, list, c, M, pal) => { for (const p of list || []) drawPool(ctx, p, c, M, pal, 'edge'); for (const p of list || []) drawPool(ctx, p, c, M, pal, 'water'); };
export function drawPool(ctx, p, c, M = 1.5, pal = {}, only = '') {
  const path = poolPath(p, c), [x0, y0, x1, y1] = poolBox(p), wide = (0.24 / M) * c, plain = pal.floors === 'flat'; ctx.save(); ctx.lineJoin = 'round';
  if (p.edge !== 'none' && only !== 'water') { ctx.lineWidth = Math.max(1.6, wide * 2); ctx.strokeStyle = p.edge === 'rocks' ? '#8a8478' : '#cfc7b6'; if (p.edge === 'rocks') { ctx.setLineDash([Math.max(2, wide * 1.7), Math.max(1, wide * 0.5)]); ctx.lineCap = 'round'; } ctx.stroke(path); ctx.setLineDash([]); }
  if (only === 'edge') { ctx.restore(); return; }
  ctx.fillStyle = plain ? pal.paper || '#fff' : p.water; ctx.fill(path); ctx.clip(path);
  if (!plain) { ctx.strokeStyle = darker(p.water, 0.72); ctx.globalAlpha = 0.4; ctx.lineWidth = Math.max(2, c * 0.5); ctx.stroke(path); } // deeper towards the edge
  ctx.globalAlpha = 0.55; ctx.strokeStyle = plain ? pal.wall || '#333' : '#ffffff'; ctx.lineWidth = Math.max(0.8, c * 0.05); ctx.lineCap = 'round'; const gap = Math.max(0.9, (y1 - y0) / 14); let n = 0;
  if (c > 4) for (let y = y0 + gap * 0.7; y < y1; y += gap) for (let x = x0 + ((n++ % 3) + 0.4) * 0.8; x < x1; x += 2.7) { ctx.beginPath(); ctx.moveTo(x * c, y * c); ctx.quadraticCurveTo((x + 0.28) * c, (y - 0.18) * c, (x + 0.55) * c, y * c); ctx.quadraticCurveTo((x + 0.82) * c, (y + 0.18) * c, (x + 1.1) * c, y * c); ctx.stroke(); }
  if (p.kind === 'fountain') { const [mx, my] = poolMiddle(p); ctx.globalAlpha = 0.9; for (const r of [0.22, 0.5, 0.8]) { ctx.beginPath(); ctx.arc(mx * c, my * c, r * c, 0, Math.PI * 2); ctx.stroke(); } }
  if (p.kind === 'pond' && !plain) { ctx.globalAlpha = 0.95; for (const [x, y, r] of lilies(p, M)) { ctx.fillStyle = '#4f8a45'; ctx.beginPath(); ctx.moveTo(x * c, y * c); ctx.arc(x * c, y * c, r * c, 0.35, Math.PI * 2 - 0.1); ctx.fill(); } }
  ctx.restore();
}
// Where its lily pads float, always the same for the same pond: [x, y, how wide, a number of its own]
export function lilies(p, M) {
  const line = poolLine(p, 4), [x0, y0, x1, y1] = poolBox(p), want = Math.min(26, Math.round(poolSize(p) * M * M * 0.8)), out = []; let s = [...String(p.id)].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) >>> 0, 7); const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  for (let i = 0; i < want * 8 && out.length < want; i++) { const x = x0 + rnd() * (x1 - x0), y = y0 + rnd() * (y1 - y0), r = (0.13 + rnd() * 0.13) / M, own = rnd(); if (out.some((q) => Math.hypot(q[0] - x, q[1] - y) < q[2] + r) || ![0, 1, 2, 3, 4, 5].every((k) => inPoly([x + Math.cos(k) * r * 1.2, y + Math.sin(k) * r * 1.2], line))) continue; out.push([x, y, r, own]); } return out;
}
