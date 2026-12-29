import * as THREE from 'three';
import { DECK, isBerth, onPiles, ownBoards, plainEdge } from '@/lib/docks';
import { as } from './parts';
import { openingBase, openingSpan, roomSurface, wallLength } from '@/lib/floorplan';

// What carries a dock on the map: posts and beams under boards, or the wall of a stone quay; and what its boats are tied to.
// Heights are metres above the plan's own ground, on which the boards lie at 0.24.
const TOP = 0.24, SEA = TOP - DECK, FOOT = SEA - 7, PILE = as('wood', '#5b4a38'), WET = as('wood', '#3f3a2f', 0.01), RIM = as('wood', '#6f5638'), QUAY = as('stone', '#918a7e'), COPING = as('stone', '#b9b1a2'), WEED = as('stone', '#5c6a58', 0.01), IRON = '#2f3438';
export const SEA_LEVEL = SEA; // where the water is in a berth

//   st: a storey { rooms, walls } · k: { M, X, Z, part, run, block, shape, within } of planBuilding
// → { decks, edges, gates }: for walking on it, in metres about its middle · gates: the ways onto its boards, [x, z, and which way is out]
export function dressDock(st, { M, X, Z, part, run, block, shape, within }) {
  const from = [X(0), Z(0)], back = (v, i) => (v - from[i]) / M, deckOf = (r) => !!r && !isBerth('dock', r.room), pile = (x, z, r, to) => { shape('trim', new THREE.CylinderGeometry(r, r * 1.06, to - SEA - 0.5, 9).translate(0, (to + SEA + 0.5) / 2, 0), x, 0, z, PILE); shape('trim', new THREE.CylinderGeometry(r * 1.06, r * 1.15, SEA + 0.5 - FOOT, 9).translate(0, (SEA + 0.5 + FOOT) / 2, 0), x, 0, z, WET); };
  const edges = [], gates = [];
  for (const { w, sm, rooms } of st.walls) {
    const decks = rooms.filter(deckOf); if (!decks.length) continue; const L = wallLength(sm), pts = part(sm, 0, L, 0.08), solid = decks.filter((r) => !onPiles(r.room)), rim = decks.length === 1, stone = solid.length && (rim || solid.length < decks.length);
    if (rim) for (let i = 1; i < pts.length; i++) edges.push([...pts[i - 1], ...pts[i]]);
    if (rim && decks[0].open && rooms.length === 1) for (const o of w.openings || []) { if (!['door', 'double', 'arch', 'gate'].includes(openingBase(o.kind))) continue; const g = openingSpan(o, sm), [p, q] = part(sm, g.s0, g.s1), l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, n = [-(q[1] - p[1]) / l, (q[0] - p[0]) / l], x = (p[0] + q[0]) / 2, z = (p[1] + q[1]) / 2, k = within(decks[0], back(x + n[0] * 0.3, 0), back(z + n[1] * 0.3, 1)) ? -1 : 1; gates.push([x, z, n[0] * k, n[1] * k]); }
    if (stone) { run('trim', pts, 0.5, SEA + 0.35, TOP - 0.12, QUAY); run('trim', pts, 0.54, FOOT, SEA + 0.35, WEED); run('trim', pts, 0.66, TOP - 0.14, TOP + 0.015, COPING); } else if (rim) { run('trim', pts, 0.14, TOP - 0.36, TOP - 0.012, RIM); run('trim', pts, 0.09, SEA + 0.42, SEA + 0.56, PILE); }
    if (!rim || w.c && L < 1) continue; const open = decks[0].open && plainEdge('dock', w, rooms.map((r) => r.room)), ways = (w.openings || []).length > 0, long = L * M, each = stone ? 6 : 2.4, n = Math.max(1, Math.round(long / each)); if (long < 1) continue;
    for (let i = 0; i <= n; i++) { const [p] = part(sm, Math.min(L, Math.max(0, (L * i) / n)), L); if (stone) { if (!open || ways || i === n || !i) continue; const face = decks[0].face.label, dx = X(face[0]) - p[0], dz = Z(face[1]) - p[1], l = Math.hypot(dx, dz) || 1; shape('trim', new THREE.CylinderGeometry(0.2, 0.14, 0.14, 12).translate(0, 0.42, 0), p[0] + (dx / l) * 0.55, TOP, p[1] + (dz / l) * 0.55, IRON); shape('trim', new THREE.CylinderGeometry(0.12, 0.17, 0.36, 12).translate(0, 0.18, 0), p[0] + (dx / l) * 0.55, TOP, p[1] + (dz / l) * 0.55, IRON); } else pile(p[0], p[1], i % 2 || !open || ways ? 0.12 : 0.15, i % 2 || !open || ways ? TOP - 0.05 : TOP + 0.85); }
  }
  for (const r of st.rooms) {
    if (!deckOf(r)) continue; const [x0, y0, x1, y1] = r.box, w = x1 - x0, d = y1 - y0;
    if (onPiles(r.room)) { const nx = Math.max(1, Math.round((w * M) / 3.2)), ny = Math.max(1, Math.round((d * M) / 3.2)); for (let i = 1; i < nx; i++) for (let j = 1; j < ny; j++) { const x = x0 + (w * i) / nx, y = y0 + (d * j) / ny; if (within(r, x, y)) pile(X(x), Z(y), 0.11, TOP - 0.05); } }
    if (!r.open || !onPiles(r.room) || r.room.floor === 'plate') continue; // the gaps between its boards, which lie across it
    const across = w < d, from = across ? y0 : x0, to = across ? y1 : x1, step = 0.52 / M, dark = `#${new THREE.Color(roomSurface(r.room).line).multiplyScalar(0.55).getHexString()}`, seam = ownBoards('dock', r.room) ? as('wood', dark) : dark, rings = [r.face.poly, ...r.face.holes.map((h) => h.poly)];
    for (let v = from + step; v < to - step * 0.3; v += step) { const cuts = []; for (const ring of rings) ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length], a = across ? p[1] : p[0], b = across ? q[1] : q[0]; if (a > v === b > v) return; const t = (v - a) / (b - a); cuts.push(across ? p[0] + (q[0] - p[0]) * t : p[1] + (q[1] - p[1]) * t); }); cuts.sort((a, b) => a - b); for (let i = 1; i < cuts.length; i += 2) { const a = cuts[i - 1], b = cuts[i], mid = (a + b) / 2, len = (b - a) * M; if (len > 0.3) block('trim', across ? X(mid) : X(v), TOP - 0.02, across ? Z(v) : Z(mid), across ? len : 0.045, 0.032, across ? 0.045 : len, seam); } }
  }
  return { decks: st.rooms.filter(deckOf).map((r) => ({ poly: r.face.poly.map((p) => [X(p[0]), Z(p[1])]), y: TOP, open: !!r.open })), edges, gates };
}
