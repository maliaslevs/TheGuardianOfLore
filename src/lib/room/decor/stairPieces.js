import * as THREE from 'three';
import { NO_RAIL, RAIL_SIDES, across, openingsOf, patch, runsOf } from '@/lib/stairs';
import { buildFence } from '../fenceMesh';
import { V, ball, cyl, ring, rod, tube } from './pieces';
import { SCI_LOOKS } from './sciStairs';
import { STAGES } from './stages';

// Stairs that are more than a straight flight: built along the runs of lib/stairs.js.
//   o: H how high they climb · open: under the sky · to: 'up' | 'down' · wy, tw: see runsOf
//   look: { tread: its material · solid: stone down to the floor · thick: of a tread · rails: the sides with a railing, for each run · rail: 'wood' | 'iron' | 'stone' · runner: a carpet · strings: boards along the sides }
const PI = Math.PI, lerp = (a, b, t) => a + (b - a) * t, gap = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
// a flat piece with this outline, its top at y
const slab = (b, mat, pts, y, thick) => { if (pts.length < 3) return; const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map((p) => new THREE.Vector2(p[0], p[1]))), { depth: Math.max(0.0001, thick), bevelEnabled: false }); b.add(mat, g, { p: [0, y, 0], r: [PI / 2, 0, 0] }); };
const board = (b, mat, p, q, wide, tall) => { const a = V(...p), c = V(...q), x = c.clone().sub(a), l = x.length(); if (l < 0.01) return; x.divideScalar(l); const z = V(-x.z, 0, x.x).normalize(), y = z.clone().cross(x).normalize(); b.box(mat, l + 0.01, tall, wide, new THREE.Matrix4().makeBasis(x, y, z).setPosition(a.add(c).multiplyScalar(0.5)), 0.006); };
const inside = (p, pts) => { let on = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, yi] = pts[i], [xj, yj] = pts[j]; if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) on = !on; } return on; };
// the edges round some patches that lie side by side, without those between them
const edges = (list) => list.flatMap((pts, k) => { let area = 0; pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; area += p[0] * q[1] - q[0] * p[1]; }); const s = area > 0 ? 1 : -1; return pts.map((p, i) => { const q = pts[(i + 1) % pts.length], l = gap(p, q); return { p, q, l, n: [(s * (q[1] - p[1])) / l, (-s * (q[0] - p[0])) / l] }; }).filter((e) => e.l > 0.01 && !list.some((o, j) => j !== k && inside([(e.p[0] + e.q[0]) / 2 + e.n[0] * 0.04, (e.p[1] + e.q[1]) / 2 + e.n[1] * 0.04], o))); });
const upright = (b, mat, e, y0, y1) => { const g = new THREE.BufferGeometry(), A = [e.p[0], y0, e.p[1]], B = [e.q[0], y0, e.q[1]], C = [e.q[0], y1, e.q[1]], D = [e.p[0], y1, e.p[1]], t = [A, B, C, A, C, D], all = [...t, ...[...t].reverse()]; g.setAttribute('position', new THREE.Float32BufferAttribute(all.flat(), 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(all.flatMap(() => [-e.n[0], 0, -e.n[1]]), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(all.flatMap((v) => [v[0] + v[2], v[1]]), 2)); b.add(mat, g, {}); };

// short edges that carry on from each other, as one line: a railing has its big posts only where it ends or turns
function joined(edgesOf) {
  const lines = edgesOf.map((e) => ({ es: [e] })), last = (l) => l.es[l.es.length - 1];
  for (let again = true; again;) { again = false; for (const l of lines) { const e = last(l), next = lines.find((o) => o !== l && gap(o.es[0].p, e.q) < 0.03 && o.es[0].n[0] * e.n[0] + o.es[0].n[1] * e.n[1] > 0.85); if (!next) continue; l.es.push(...next.es); lines.splice(lines.indexOf(next), 1); again = true; break; } }
  return lines.map(({ es }) => { const off = (p, ...ns) => { const x = ns.reduce((t, n) => t + n[0], 0), y = ns.reduce((t, n) => t + n[1], 0), l = Math.hypot(x, y) || 1; return [p[0] + (x / l) * 0.05, p[1] + (y / l) * 0.05]; }, pts = [off(es[0].p, es[0].n), ...es.map((e, i) => (es[i + 1] ? off(e.q, e.n, es[i + 1].n) : off(e.q, e.n)))]; return { pts, l: pts.reduce((t, p, i) => (i ? t + gap(p, pts[i - 1]) : 0), 0) }; });
}
const along = (pts, at) => { for (let i = 1; i < pts.length; i++) { const l = gap(pts[i - 1], pts[i]); if (at <= l || i === pts.length - 1) return [lerp(pts[i - 1][0], pts[i][0], Math.min(1, at / (l || 1))), lerp(pts[i - 1][1], pts[i][1], Math.min(1, at / (l || 1)))]; at -= l; } return pts[0]; };

// A railing chosen like a fence (lib/fences.js), climbing through points at the foot of it ([x, y, z]).
// Its parts are named fx~<material>, coloured as that fence is. Style { fence: 'none' }: no railing at all.
export function fenceRail(b, style, all) {
  if (style.fence === NO_RAIL) return;
  // a sharp corner ends one stretch and begins the next, so no rail cuts across it
  for (let from = 0, i = 1; i < all.length; i++) { const [p, q, r] = [all[i - 1], all[i], all[i + 1]], ax = q[0] - p[0], az = q[2] - p[2], bx = r && r[0] - q[0], bz = r && r[2] - q[2]; if (r && ax * bx + az * bz > 0.8 * Math.hypot(ax, az) * Math.hypot(bx, bz)) continue; stretch(b, style, all.slice(from, i + 1)); from = i; }
}
function stretch(b, style, pts) {
  const at = [0]; for (let i = 1; i < pts.length; i++) at.push(at[i - 1] + gap([pts[i][0], pts[i][2]], [pts[i - 1][0], pts[i - 1][2]])); const len = at[at.length - 1]; if (len < 0.05) return;
  const seg = (u) => { let i = 1; while (i < at.length - 1 && at[i] < u) i++; const l = at[i] - at[i - 1]; return [i, l > 1e-6 ? Math.max(0, Math.min(1, (u - at[i - 1]) / l)) : 0]; };
  const N = (u) => { const [i] = seg(u), a = pts[i - 1], c = pts[i], l = gap([a[0], a[2]], [c[0], c[2]]) || 1; return [-(c[2] - a[2]) / l, (c[0] - a[0]) / l]; };
  const P = (u, z) => { const [i, t] = seg(u), n = N(u); return [lerp(pts[i - 1][0], pts[i][0], t) + n[0] * z, lerp(pts[i - 1][2], pts[i][2], t) + n[1] * z]; };
  buildFence(style, { len, P, N, Y: (u) => { const [i, t] = seg(u); return lerp(pts[i - 1][1], pts[i][1], t); }, curved: pts.length > 2, slim: 0.2, at: { up: true }, put: (m, g) => b.add(`fx~${m === 'sprig' ? 'leaf' : m}`, g, {}) });
}

// a railing: posts and a rail, through points at the foot of it · rl: a fence style chosen for it instead
function railing(b, kind, pts, rl) {
  if (pts.length < 2) return; if (rl) { fenceRail(b, rl, pts); return; } const mat = kind === 'iron' ? 'iron' : kind === 'stone' ? 'carving' : 'dark', high = kind === 'stone' ? 0.84 : 0.9; let since = 0; const main = [];
  pts.forEach((p, i) => { if (i) since += gap([p[0], p[2]], [pts[i - 1][0], pts[i - 1][2]]); const end = i === 0 || i === pts.length - 1; if (!end && since < 0.12) return; since = 0;
    if (kind === 'stone') { if (end) { b.box(mat, 0.2, high + 0.08, 0.2, { p: [p[0], p[1] + (high + 0.08) / 2, p[2]] }, 0.01); b.add(mat, ball(0.11, 16, 12), { p: [p[0], p[1] + high + 0.17, p[2]] }); } else { rod(b, mat, [p[0], p[1], p[2]], [p[0], p[1] + high * 0.42, p[2]], 0.03, 0.055); rod(b, mat, [p[0], p[1] + high * 0.42, p[2]], [p[0], p[1] + high, p[2]], 0.055, 0.026); } } else if (kind === 'iron') rod(b, mat, p, [p[0], p[1] + high, p[2]], end ? 0.022 : 0.011); else if (end) { b.box(mat, 0.09, high + 0.12, 0.09, { p: [p[0], p[1] + (high + 0.12) / 2, p[2]] }, 0.01); b.add(mat, ball(0.055, 14, 10), { p: [p[0], p[1] + high + 0.16, p[2]] }); } else rod(b, mat, p, [p[0], p[1] + high, p[2]], 0.017); main.push(p); });
  const top = pts.map((p) => [p[0], p[1] + high + 0.01, p[2]]); if (kind === 'stone') for (let i = 1; i < top.length; i++) board(b, mat, top[i - 1], top[i], 0.17, 0.09); else { b.add(mat, tube(top, kind === 'iron' ? 0.02 : 0.032, Math.min(140, top.length * 5)), {}); if (kind === 'iron') for (const p of [top[0], top[top.length - 1]]) b.add(mat, ball(0.03, 14, 10), { p }); } // (a knob where it ends, over the post)
}

// a strip just in front of where a run begins, as wide as this patch of it: so that nothing lies flush with the first step
const before = (pts, R, deep) => { const mid = (t) => { const [p, q] = across(R, t); return [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; }, a = mid(0), c = mid(0.02), l = gap(a, c) || 1, d = [((a[0] - c[0]) / l) * deep, ((a[1] - c[1]) / l) * deep], front = [...pts].sort((p, q) => (q[0] * d[0] + q[1] * d[1]) - (p[0] * d[0] + p[1] * d[1])).slice(0, 2); return [front[0], front[1], [front[1][0] + d[0], front[1][1] + d[1]], [front[0][0] + d[0], front[0][1] + d[1]]]; };

export function stairway(b, q, w, d, o, look) {
  const runs = runsOf(q, w, d, o), down = o.to === 'down', H = down ? 2.6 : o.open ? 2.6 : o.H || 2.7, n = Math.max(6, Math.round(H / 0.185)), top = (y) => (down ? (y - 1) * H : y * H), pit = (m) => (down ? { light: 'pitlight', main: look.solid || look.stone ? 'pitstone' : 'pitlight' }[m] || `pit${m}` : m);
  const open = openingsOf(runs, H);
  runs.forEach((R, k) => {
    const deep = look.thick || 0.05, side = down ? '' : (look.rails || (o.rl && look.may) || [])[k] || ''; if (R.flat) { const y = top(R.y0); if (down && y < -2.1) return; if (look.landing) { look.landing({ b, R, y, down, H, kit: { slab, board } }); return; } const P = patch(R, 0, 1); slab(b, pit('main'), P, y, look.solid && !down ? y : Math.max(deep, 0.12)); if (look.runner && !down) slab(b, 'cloth', patch(R, 0, 0.96, [0.18, 0.82]), y + 0.012, 0.014); if (!look.solid && !look.stone && !down) for (const f of [0.02, 0.98]) for (const t of [0.06, 0.94]) { const [p, e] = across(R, t), x = lerp(p[0], e[0], f), z = lerp(p[1], e[1], f); rod(b, 'main', [x, 0, z], [x, y - 0.1, z], 0.05); } return; }
    const m = Math.max(2, Math.round((R.y1 - R.y0) * n)), rise = ((R.y1 - R.y0) * H) / m, nose = Math.min(0.12, 0.03 / (R.len / m)) / m, y = (i) => top(R.y0) + rise * (i + 1);
    for (let i = 0; i < m; i++) {
      const h = y(i), t0 = i / m, t1 = (i + 1) / m; if (down && h < -2.5) continue; const last = !down && i === m - 1 && R.y1 === 1; if (last && !o.open) continue; // (the floor above is the last step)
      if (look.step) { look.step({ b, R, i, m, t0, t1, h, rise, nose, down, H, kit: { slab, board } }); continue; } // built in a way of its own
      slab(b, pit('main'), patch(R, Math.max(0, t0 - nose), t1), h, look.solid && !down ? h : deep); if (!look.solid && !look.stone && !down) slab(b, 'main', patch(R, t0, Math.min(1, t0 + 0.02 / R.len)), h - deep, rise - deep);
      if (look.runner && !down) { slab(b, 'cloth', patch(R, Math.max(0, t0 - nose), t1, [0.18, 0.82]), h + 0.012, 0.014); slab(b, 'cloth', i ? patch(R, Math.max(0, t0 - nose - 0.012 / R.len), Math.max(0.0005, t0 - nose), [0.18, 0.82]) : before(patch(R, 0, 0.02, [0.18, 0.82]), R, 0.014), h + 0.012, i ? rise + 0.01 : h + 0.008); }
      if (look.strings && !down) for (const s of [0, 1]) { const p = across(R, t0)[s], e = across(R, t1)[s]; board(b, 'string', [p[0], h - rise - 0.06, p[1]], [e[0], h - 0.06, e[1]], 0.05, 0.3); }
      if (look.ties && !down && i % 2 === 0) { const [p, e] = across(R, (t0 + t1) / 2); board(b, 'dark', [p[0], h - deep - 0.05, p[1]], [lerp(p[0], e[0], 0.86), h - deep - 0.05, lerp(p[1], e[1], 0.86)], 0.1, 0.1); }
    }
    for (const s of side) { const pts = []; for (let i = 0; i <= m; i++) { const h = i === m ? top(R.y1) : y(i), [p, e] = across(R, i === m ? 1 : (i + 0.5) / m), f = 0.05 / Math.max(0.3, gap(p, e)), at = s === 'a' ? f : 1 - f; if (!o.open && h + 1 > H) break; if (i === m && R.y1 === 1) break; pts.push([lerp(p[0], e[0], at), h, lerp(p[1], e[1], at)]); } railing(b, look.rail || 'wood', pts, o.rl); }
  });
  if (look.core) look.core({ b, w, d, down, H, open: o.open });
  if (look.newel) { if (down) b.add('pitstone', cyl(0.15, 0.15, H, 22), { p: [0, -H / 2, 0] }); else { b.add('main', cyl(0.15, 0.17, H, 26), { p: [0, H / 2, 0] }); b.add('main', cyl(0.22, 0.24, 0.12, 26), { p: [0, 0.06, 0] }); } }
  if (o.open && !down) return;
  // the hole they go through: its sides, and what is dark beyond
  const y = down ? 0.004 : H - 0.012, far = down ? -2.62 : H + 1.39, round = edges(open); for (const P of open) { slab(b, 'mask', P, y, 0.0001); slab(b, 'pitdeep', P, far, 0.01); }
  for (const e of round) { upright(b, 'pitblock', e, down ? far : H, down ? 0 : far - 0.01); const x = e.n[0] * 0.04, z = e.n[1] * 0.04, h = down ? 0.02 : H - 0.03; board(b, look.solid || look.stone ? 'plinth' : 'wood', [e.p[0] + x, h, e.p[1] + z], [e.q[0] + x, h, e.q[1] + z], 0.09, 0.06); }
  if (down) { const R = runs.filter((r) => r.y1 === 1), entry = R.map((r) => across(r, 1)); // a railing round it, but not where you go down, nor along a wall
    const open2 = round.filter((e) => { const c = [(e.p[0] + e.q[0]) / 2, (e.p[1] + e.q[1]) / 2]; return !entry.some(([p, q2]) => gap(c, [(p[0] + q2[0]) / 2, (p[1] + q2[1]) / 2]) < 0.12) && !(look.wall && R.some((r) => r.a.some((p, i) => i && Math.abs(gap(p, c) + gap(r.a[i - 1], c) - gap(p, r.a[i - 1])) < 0.02))); });
    for (const line of joined(open2)) { const m = Math.max(1, Math.round(line.l / 0.3)); railing(b, look.rail === 'stone' ? 'stone' : 'iron', Array.from({ length: m + 1 }, (_, i) => { const [x, z] = along(line.pts, (line.l * i) / m); return [x, 0.03, z]; }), o.rl); } }
}

export const STAIR_LOOKS = {
  ...SCI_LOOKS,
  stairs_stone: { solid: true, may: RAIL_SIDES.stairs_stone }, stairs_ship: { thick: 0.045, strings: true, rails: RAIL_SIDES.stairs_ship, rail: 'wood' }, stairs_grand: { solid: true, runner: true, rails: RAIL_SIDES.stairs_grand, rail: 'stone' },
  stairs_corner: { strings: true, rails: RAIL_SIDES.stairs_corner, rail: 'wood' }, stairs_turn: { strings: true, rails: RAIL_SIDES.stairs_turn, rail: 'wood' }, stairs_split: { solid: true, runner: true, rails: RAIL_SIDES.stairs_split, rail: 'stone' },
  stairs_curved: { solid: true, rails: RAIL_SIDES.stairs_curved, rail: 'iron' }, stairs_tower: { stone: true, thick: 0.2, newel: true, rails: RAIL_SIDES.stairs_tower, rail: 'iron' }, stairs_winding: { stone: true, thick: 0.17, ties: true, rails: RAIL_SIDES.stairs_winding, rail: 'iron', wall: true },
};
// Whose railing can be chosen like a fence: stairs (may: none unless one is chosen), and a raised floor that has one (ra)
export const hasRail = (q, ra) => q === 'stairs' || q === 'stairs_spiral' || !!(STAIR_LOOKS[q]?.rails || STAIR_LOOKS[q]?.may) || (!!ra && STAGES.includes(q));
export const bareRail = (q) => !!STAIR_LOOKS[q]?.may; // has none of its own
// a tree trunk with steps cut in it, leaning
export const logSteps = (b, w, d, o) => { const H = o.open ? 2.6 : o.H || 2.7, l = Math.hypot(H + 0.25, d * 0.8), a = Math.atan2(d * 0.8, H + 0.25), r = Math.min(0.2, w * 0.4), at = (t, y = 0) => { const z = d * 0.4 - d * 0.8 * t, h = (H + 0.25) * t; return [0, h + y, z]; }; const g = cyl(r * 0.82, r, l, 22); b.add('main', g, { p: at(0.5), r: [-a, 0, 0] }); const n = Math.round(H / 0.3); for (let i = 0; i < n; i++) { const p = at((i + 0.7) / n * (H / (H + 0.25))); b.box('light', r * 1.7, 0.05, r * 0.95, { p: [0, p[1], p[2] + r * 0.62] }, 0.012); b.box('dark', r * 1.5, 0.12, 0.02, { p: [0, p[1] + 0.08, p[2] + r * 0.5] }, 0.004); } };
export const ropeLadder = (b, w, d, o) => { const down = o.to === 'down', H = down ? 2.4 : (o.open ? 2.8 : o.H || 2.7), W = Math.min(0.42, w * 0.7), y0 = down ? -2.4 : 0.12, y1 = down ? 0 : H, sway = (y) => Math.sin(y * 2.2) * 0.012; for (const s of [-1, 1]) b.add(down ? 'pitstraw' : 'straw', tube(Array.from({ length: 12 }, (_, i) => { const y = lerp(y0, y1, i / 11); return [s * W / 2 + sway(y), y, sway(y + 1)]; }), 0.014, 50), {}); for (let y = y0 + 0.14; y < y1 - 0.05; y += 0.3) { rod(b, down ? 'pitwood' : 'main', [-W / 2 - 0.05, y, sway(y + 1)], [W / 2 + 0.05, y, sway(y + 1)], 0.02); for (const s of [-1, 1]) b.add(down ? 'pitstraw' : 'straw', ring(0.022, 0.009, 14), { p: [s * W / 2 + sway(y), y, sway(y + 1)], r: [0, PI / 2, 0] }); } };