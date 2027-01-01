import * as THREE from 'three';
import { as, bare } from './parts';

// What joins a building to the ground it stands on: steps from its doors down to wherever the ground is, and
// footings under its walls and yards where the land falls away further than they reach by themselves.
// Worked out anew when the building or the ground moves, and only for buildings one is near (see `steps` in buildings.js).
//   Lengths are the building's own metres, about its middle; `k`: how many of them a real metre is, so that
//   the steps of a building drawn twice as large are still made for people.
const RISE = 0.17, TREAD = 0.3, MOST = 70, { ceil, hypot, max, min } = Math;
const MADE = { stone: [as('stone', '#8f877a'), as('stone', '#a49b8c'), '#3b3a38'], metal: ['#56616c', '#8d99a4', '#3d464f'] };

// The flight before one door: pieces to stand on, each { u0, u1, v0, v1, y } with u out from the wall and v along it.
//   ground(x, z): how high the ground is there · blocked(x, z): whether a wall stands there
function flight(d, ground, blocked, k) {
  const tx = -d.nz, tz = d.nx, P = (u, v) => [d.x + d.nx * u + tx * v, d.z + d.nz * u + tz * v], G = (u, v) => ground(...P(u, v));
  const from = d.wall - 0.02, w = max((d.wide || 1) + 0.5 * k, 1.2 * k) / 2, drop = d.sill - min(...[-w, 0, w].map((v) => G(d.wall + 0.5 * k, v))); if (!(drop > 0.1 * k)) return null;
  const tall = drop > 0.6 * k, far = d.wall + (tall ? 1 : 0.45) * k, top = { u0: from, u1: far, v0: -w, v1: w, y: d.sill };
  // along: a spot t metres on from where the landing ends, s across → u, v
  const go = (along, half, piece) => {
    const low = (t) => min(...[-half, 0, half].map((s) => G(...along(t, s)))), list = []; let n = 0, end = low(0);
    while (n < MOST && d.sill - n * RISE * k - end > RISE * 1.02 * k) { n++; end = low(n * TREAD * k); if (blocked(...P(...along(n * TREAD * k, 0)))) return null; } // (the last step down is onto the ground itself)
    const met = d.sill - n * RISE * k - end <= RISE * 1.02 * k, rise = met ? max(0.03 * k, (d.sill - end) / (n + 1)) : RISE * k;
    for (let i = 1; i <= n; i++) list.push({ ...piece((i - 1) * TREAD * k, i * TREAD * k), y: d.sill - i * rise }); return { list, n, left: met ? 0 : d.sill - n * RISE * k - end };
  };
  const ways = [go((t, s) => [far + t, s], w, (a, b) => ({ u0: far + a, u1: far + b, v0: -w, v1: w }))].map((q) => q && { ...q, side: 0 });
  if (!ways[0] || ways[0].n > 14 || ways[0].left) { const deep = (far - from) / 2, mid = (far + from) / 2; for (const g of [-1, 1]) { const q = go((t, s) => [mid + s, g * (w + t)], deep * 0.9, (a, b) => ({ u0: from, u1: far, v0: min(g * (w + a), g * (w + b)), v1: max(g * (w + a), g * (w + b)) })); if (q) ways.push({ ...q, side: g }); } } // (down a steep hill: along the wall, if that is shorter)
  const best = ways.filter(Boolean).sort((a, b) => a.left - b.left || a.n + (a.side ? 2 : 0) - b.n - (b.side ? 2 : 0))[0]; if (!best) return null;
  return { d, P, G, w, far, from, side: best.side, tall: drop > 0.95 * k, pieces: [top, ...best.list] };
}

//   model: see planBuilding; its `walk` says where the doors are, what is under its edges and what its steps are made of
//   → { geo, pieces: what one can stand on, walls: where one can't step off or on, [ax, az, bx, bz, half as thick] } or null when there is nothing to add
export function groundwork(model, ground, k, hue) {
  const { walk } = model; if (!walk?.steps || model.outer?.own) return null;
  const pos = [], col = [], [sideOf, topOf, railOf] = MADE[walk.steps] || MADE.stone, C = new THREE.Color(), rgb = (c, by = 1) => { C.set(bare(c)); return [C.r * by, C.g * by, C.b * by]; }, usual = rgb(sideOf), chosen = hue && sideOf.part ? rgb(hue) : null;
  const shade = chosen ? { side: chosen, top: chosen.map((v) => min(1, v * 1.25)) } : { side: usual, top: rgb(topOf) }, rail = rgb(railOf);
  const quad = (a, b, c, d, q) => { for (const p of [a, b, c, a, c, d]) { pos.push(...p); col.push(...q); } };
  const walls = walk.walls || [], blocked = (x, z) => walls.some(([ax, az, bx, bz, h]) => { const dx = bx - ax, dz = bz - az, t = max(0, min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); return hypot(x - ax - dx * t, z - az - dz * t) < h + 0.25 * k; });
  const flights = (model.outer ? walk.doors : model.front || walk.doors || []).map((d) => (Number.isFinite(d.sill) ? flight(d, ground, blocked, k) : null)).filter(Boolean), solid = [];
  for (const f of flights) {
    const { P, G } = f, at = (u, v, y) => { const [x, z] = P(u, v); return [x, y, z]; };
    for (const { u0, u1, v0, v1, y } of f.pieces) { // a block of stone, down into the ground
      const low = min(y, G(u0, v0), G(u1, v0), G(u0, v1), G(u1, v1)) - 0.3 * k; quad(at(u0, v0, y), at(u0, v1, y), at(u1, v1, y), at(u1, v0, y), shade.top);
      for (const [a, b] of [[[u1, v0], [u1, v1]], [[u0, v1], [u0, v0]], [[u0, v0], [u1, v0]], [[u1, v1], [u0, v1]]]) quad(at(...a, low), at(...a, y), at(...b, y), at(...b, low), shade.side);
    }
    if (!f.tall) continue;
    // a rail down both sides of a tall flight, and round its landing
    const [top, ...steps] = f.pieces, end = steps.at(-1), last = end?.y ?? top.y, e = 0.06 * k, lines = [];
    if (!f.side) for (const g of [-1, 1]) lines.push([[top.u0 + 0.1 * k, g * (f.w - e), top.y], [f.far, g * (f.w - e), top.y], ...(end ? [[end.u1, g * (f.w - e), last]] : [])]);
    else { const g = f.side, out = f.far - e; lines.push([[top.u0 + 0.1 * k, -g * (f.w - e), top.y], [out, -g * (f.w - e), top.y], [out, g * f.w, top.y], ...(end ? [[out, g > 0 ? end.v1 : end.v0, last]] : [])]); }
    const post = (u, v, y) => { const r = 0.025 * k, h = 0.9 * k; for (const [a, b] of [[[r, -r], [r, r]], [[-r, r], [-r, -r]], [[-r, -r], [r, -r]], [[r, r], [-r, r]]]) quad(at(u + a[0], v + a[1], y), at(u + a[0], v + a[1], y + h), at(u + b[0], v + b[1], y + h), at(u + b[0], v + b[1], y), rail); };
    const bar = (a, b, h, r) => { const du = b[0] - a[0], dv = b[1] - a[1], l = hypot(du, dv) || 1, nu = (-dv / l) * r, nv = (du / l) * r, q = (p, s, y) => at(p[0] + nu * s, p[1] + nv * s, p[2] + h + y); quad(q(a, -1, r), q(a, 1, r), q(b, 1, r), q(b, -1, r), rail); quad(q(a, 1, -r), q(a, -1, -r), q(b, -1, -r), q(b, 1, -r), rail); for (const s of [-1, 1]) quad(q(a, s, -r), q(a, s, r), q(b, s, r), q(b, s, -r), rail); };
    for (const l of lines) for (let i = 1; i < l.length; i++) {
      const a = l[i - 1], b = l[i], far = hypot(b[0] - a[0], b[1] - a[1]), n = max(1, ceil(far / (1.3 * k))); for (const h of [0.9, 0.48]) bar(a, b, h * k, (h > 0.5 ? 0.032 : 0.018) * k);
      for (let q = i === 1 ? 0 : 1; q <= n; q++) { const t = q / n; post(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t); }
      const [ax, az] = P(a[0], a[1]), [bx, bz] = P(b[0], b[1]); solid.push([ax, az, bx, bz, 0.03 * k]);
    }
  }
  // footings: under every outside edge, where the ground lies lower than it reaches
  if (!model.outer) for (const [ax, az, bx, bz, half] of walk.foot || []) {
    const len = hypot(bx - ax, bz - az), n = max(1, ceil(len / (1.5 * k))), h = [], nx = (-(bz - az) / (len || 1)) * half, nz = ((bx - ax) / (len || 1)) * half, ex = ((bx - ax) / (len || 1)) * half, ez = ((bz - az) / (len || 1)) * half; if (len < 0.01) continue;
    for (let i = 0; i <= n; i++) { const t = i / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t; h.push(min(ground(x + nx, z + nz), ground(x - nx, z - nz))); } const top = -walk.deep + 0.06; if (min(...h) > -walk.deep + 0.05) continue;
    const low = (i) => min(top, h[i]) - 0.3 * k, X = (i) => (i === 0 ? ax - ex : i === n ? bx + ex : ax + ((bx - ax) * i) / n), Z = (i) => (i === 0 ? az - ez : i === n ? bz + ez : az + ((bz - az) * i) / n);
    for (let i = 1; i <= n; i++) for (const s of [-1, 1]) quad([X(i - 1) + nx * s, low(i - 1), Z(i - 1) + nz * s], [X(i) + nx * s, low(i), Z(i) + nz * s], [X(i) + nx * s, top, Z(i) + nz * s], [X(i - 1) + nx * s, top, Z(i - 1) + nz * s], shade.side);
    for (const i of [0, n]) quad([X(i) + nx, low(i), Z(i) + nz], [X(i) - nx, low(i), Z(i) - nz], [X(i) - nx, top, Z(i) - nz], [X(i) + nx, top, Z(i) + nz], shade.side);
  }
  if (!pos.length) return null; const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.computeVertexNormals();
  return { geo, flights, walls: solid };
}

// How high one stands at x, z (the building's own metres) on its steps or the floor of a yard, or null beside them.
export function standing(model, work, x, z) {
  let y = null; for (const f of work?.flights || []) { const dx = x - f.d.x, dz = z - f.d.z, u = dx * f.d.nx + dz * f.d.nz, v = -dx * f.d.nz + dz * f.d.nx; for (const p of f.pieces) if (u >= p.u0 && u <= p.u1 && v >= p.v0 && v <= p.v1) y = max(y ?? -99, p.y); }
  if (!model.outer) for (const { poly, y: h } of model.walk?.floors || []) if ((y ?? -99) < h && inside(poly, x, z)) y = h; return y;
}
const inside = (poly, x, y) => { let on = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [ax, ay] = poly[i], [bx, by] = poly[j]; if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) on = !on; } return on; };
