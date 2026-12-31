import { inPoly, newId, nodeMap } from '@/lib/floorplanGeom';
import { openingBase, openingSpan, wallSamples } from '@/lib/floorplan';
import { itemDef } from '@/lib/floorplanItems';
import { THICK } from './planLook';
import { lentPiece } from './decor/lent';

// Furnishes one room of a floorplan from a list of what belongs in it. Every piece finds its own place,
// its back to a wall or in the middle, clear of doors, windows and stairs. What has no space is left out.
//   a list is pieces with spaces between them: kind*how many@where+seat*how many
//     where: wall (usual), far (the wall across from the door), mid (the middle of a wall), corner, c (the middle of the room),
//       row (rows over the whole room), ring (evenly round the walls), up (hung on a wall), hang (from the ceiling)
//     a|b: a, or b where a has no space · ~lamp1: a piece of the ready-made room this one goes with · ~eden/terrace:palm1: one of another's
// Lengths are squares, but for what a ready-made piece is said to be, which is in metres.
const rad = Math.PI / 180, r3 = (n) => Math.round(n * 1000) / 1000;
const box = (x, y, w, h, rot = 0) => ({ x, y, w, h, rot, c: Math.cos(rot * rad), n: Math.sin(rot * rad) });
const corners = (b, more = 0) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => { const u = i * (b.w / 2 + more), v = j * (b.h / 2 + more); return [b.x + u * b.c - v * b.n, b.y + u * b.n + v * b.c]; });
export const boxOf = (it, more = 0) => box(it.x, it.y, (it.w || 1) + more, (it.h || 1) + more, it.rot || 0);
export function hits(p, q, gap = 0) { // do two turned boxes come nearer than `gap`?
  if (Math.hypot(p.x - q.x, p.y - q.y) > (Math.hypot(p.w, p.h) + Math.hypot(q.w, q.h)) / 2 + gap) return false; const A = corners(p), B = corners(q);
  for (const [ux, uy] of [[p.c, p.n], [-p.n, p.c], [q.c, q.n], [-q.n, q.c]]) { const s = (l) => l.map(([x, y]) => x * ux + y * uy), m = s(A), n = s(B); if (Math.min(...m) >= Math.max(...n) + gap || Math.min(...n) >= Math.max(...m) + gap) return false; }
  return true;
}
// does the line p–q pass through the box, made `more` larger all round?
export function crosses(b, p, q, more = 0) {
  const to = ([x, y]) => { const dx = x - b.x, dy = y - b.y; return [dx * b.c + dy * b.n, dy * b.c - dx * b.n]; }, P = to(p), Q = to(q), half = [b.w / 2 + more, b.h / 2 + more]; let a = 0, z = 1;
  for (const k of [0, 1]) { const d = Q[k] - P[k]; if (Math.abs(d) < 1e-9) { if (Math.abs(P[k]) >= half[k]) return false; continue; } const s = (-half[k] - P[k]) / d, t = (half[k] - P[k]) / d; a = Math.max(a, Math.min(s, t)); z = Math.min(z, Math.max(s, t)); if (a >= z) return false; }
  return true;
}
const TALL = /^(bookshelf|wardrobe|shelves|library_wall|potion_wall|potion_cabinet|apothecary|wand_wall|great_hearth|fireplace|weapon_rack|larder|ale_rack|clothes_rail|bakery_shelves|shop_shelves|spell_books|arms_display|media_wall|server_racks|tool_rack|pipe_organ|capsule_bunks|suit_locker|long_clock|folding_screen|neon_shelf|cryo_tube|specimen_tank|vend_machine|grow_rack|bubble_wall|four_poster|robe_rail|kelp_screen|armor_stand|bath_canopy|bean_wall|sweet_shelves|cheese_shelves|back_bar|wine_rack|meat_rail|clock_wall|vault_door|deposit_boxes|barber_station|fitting_mirror|shoe_shelves|pot_shelves|glass_shelves|lumber_rack|toy_shelves|type_case|letter_rack|news_stand|medicine_cabinet|telephone_box|cell_bars|puppet_booth)/;
const FLAT = new Set(['rug', 'stepping_stones', 'gravel_path', 'spell_circle']);

// what a room is like: its walls inside, its doors and windows, and what stands in it
function spaceOf(f, face, type, M) {
  const nodes = nodeMap(f), rings = [face.poly, ...(face.holes || []).map((h) => h.poly)], edges = rings.flatMap((r) => r.map((p, i) => [p, r[(i + 1) % r.length]])), inset = ((THICK[type] || 0.35) / 2 + 0.03) / M, ways = [], panes = [], bare = [];
  for (const w of f.walls) {
    if (!face.walls.has(w.id)) continue; const sm = wallSamples(w, nodes); if (w.style?.dash === 'none') for (let i = 1; i < sm.length; i++) bare.push([sm[i - 1], sm[i]]);
    for (const o of w.openings || []) { const s = openingSpan(o, sm), kind = openingBase(o.kind); if (kind === 'window' || kind === 'slit') { panes.push([s.p0, s.p1]); continue; } ways.push({ x: s.mid[0], y: s.mid[1], wide: s.width, a: Math.atan2(s.p1[1] - s.p0[1], s.p1[0] - s.p0[0]) / rad, kind }); }
  }
  // straight stretches of wall: [from, to, length, the way in]
  const runs = [];
  for (const ring of rings) {
    const list = []; ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < 1e-4) return; const d = [(q[0] - p[0]) / L, (q[1] - p[1]) / L], last = list[list.length - 1]; if (last && last.d[0] * d[0] + last.d[1] * d[1] > 0.9999) { last.b = q; last.L += L; } else list.push({ a: p, b: q, d, L }); });
    if (list.length > 2) { const p = list[list.length - 1], q = list[0]; if (p.d[0] * q.d[0] + p.d[1] * q.d[1] > 0.9999) { q.a = p.a; q.L += p.L; list.pop(); } }
    for (const r of list) { const m = [(r.a[0] + r.b[0]) / 2, (r.a[1] + r.b[1]) / 2]; let n = [-r.d[1], r.d[0]]; if (!inside(face, [m[0] + n[0] * 0.05, m[1] + n[1] * 0.05])) n = [-n[0], -n[1]]; runs.push({ ...r, n, bent: list.length > 12, used: 0 }); }
  }
  return { face, edges, runs, inset, ways, panes, bare, taken: ways.map((w) => box(w.x, w.y, Math.max(0.9, w.wide) + 0.16, 2.3, w.a)), mid: face.label };
}
const inside = (face, p) => inPoly(p, face.poly) && !(face.holes || []).some((h) => inPoly(p, h.poly));
const ok = (R, b, pad = R.inset, gap = 0.05) => inside(R.face, [b.x, b.y]) && !R.edges.some(([p, q]) => crosses(b, p, q, pad - 0.012)) && !R.taken.some((t) => hits(t, b, gap));
const rotOf = (n) => (Math.round((Math.atan2(-n[0], n[1]) / rad) * 100) / 100 + 360) % 360; // its back to a wall whose way in is n

// every place with its back to a wall
function wallSpots(R, w, h) {
  const out = []; for (const r of R.runs) { const rot = rotOf(r.n), at = (s, more = 0) => [r.a[0] + r.d[0] * s + r.n[0] * (R.inset + h / 2 + more), r.a[1] + r.d[1] * s + r.n[1] * (R.inset + h / 2 + more)];
    if (r.bent) { for (const more of [0, 0.08, 0.2, 0.35, 0.55]) out.push({ p: at(r.L / 2, more), rot, r, s: r.L / 2, end: 1 + more }); continue; }
    const lo = w / 2 + R.inset, hi = r.L - lo; if (hi < lo - 0.001) continue; const n = Math.max(1, Math.ceil((hi - lo) / 0.18)); for (let i = 0; i <= n; i++) { const s = lo + ((hi - lo) * i) / n; out.push({ p: at(s), rot, r, s, end: Math.min(s - lo, hi - s) }); } }
  return out;
}
const near = (R, b, list, more) => list.some(([p, q]) => crosses(b, p, q, more));

//   f, room: the floor and one of its rooms · type: the kind of building · M: metres in a square · H: how high the room is
//   from: 'theme/look' of the ready-made room whose pieces are lent
export function fitOut(f, room, type, recipe, { M = 1.524, H = 3, from = '' } = {}) {
  const face = f._faces.rooms.find((q) => q.roomId === room.id); if (!face || !recipe) return; const R = spaceOf(f, face, type, M);
  for (const it of f.items) if (inside(face, [it.x, it.y])) R.taken.push(boxOf(it, 0.1));
  const defs = new Map(), defOf = (kind) => { // how large it is, or null where it can't be used here
    if (defs.has(kind)) return defs.get(kind); let d = null;
    if (kind[0] !== '~') { const q = itemDef(kind); d = { w: q.w, h: q.h, tall: TALL.test(kind), flat: FLAT.has(kind), put: FLAT.has(kind) ? 'flat' : 'stand' }; } else {
      const [on, q] = kind.includes(':') ? kind.slice(1).split(':') : [from, kind.slice(1)], p = lentPiece(on, q);
      if (p) { const [w, h, deep] = p.size, free = p.put === 'hang' ? H - 2.05 : H - 0.12, s = h > free ? free / h : 1; if (s > (p.put === 'hang' ? 0.5 : 0.72)) d = { w: (w * s) / M, h: Math.max(0.06, (deep * s) / M), high: h * s, tall: p.put === 'stand' && h * s > 1.5, flat: p.put === 'flat', put: p.put === 'table' ? 'stand' : p.put, lent: { from: on, q }, s }; }
    } defs.set(kind, d); return d;
  };
  const make = (kind, x, y, rot, more = {}) => { // the piece as the plan keeps it
    const d = defOf(kind), k = more.k || 1, it = { id: newId(), kind: d.lent ? 'decor' : kind, x: r3(x), y: r3(y), w: r3(d.w * k), h: r3(d.h * k), rot: Math.round(rot * 10) / 10 }; if (!d.lent) return it;
    const s = r3(d.s * k); return { ...it, d3: { ...(s !== 1 ? { s } : {}), ...(more.high !== undefined ? { y: r3(more.high) } : {}), ...(d.put === 'hang' && d.w * M > 0.9 ? { up: 1 } : {}), k: 'room', ...d.lent, t: r3((d.high || 0) * k), fw: it.w } };
  };
  const door = R.ways[0] || { x: R.mid[0], y: Math.max(...face.poly.map((p) => p[1])) }, xs = face.poly.map((p) => p[0]), ys = face.poly.map((p) => p[1]), B = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], wide = B[2] - B[0] >= B[3] - B[1];
  const add = (kind, x, y, rot) => { const d = defOf(kind); f.items.push(make(kind, x, y, rot)); const b = box(x, y, d.w, d.h, rot); R.taken.push(b); return b; };
  const seats = (b, seat, n) => { // chairs round a table, or one in front of a desk
    const d = defOf(seat); if (!d) return; const put = (u, v, r) => { const x = b.x + u * b.c - v * b.n, y = b.y + u * b.n + v * b.c, q = box(x, y, d.w, d.h, b.rot + r); if (ok(R, q, R.inset, 0)) add(seat, x, y, (b.rot + r) % 360); }, away = b.h / 2 + d.h / 2 + 0.06, side = b.w / 2 + d.h / 2 + 0.06;
    if (n === 1) { put(0, away, 180); return; } const ends = n >= 6 && b.w > 1.7 ? 2 : n === 4 && b.w < b.h * 1.5 ? 2 : 0, per = Math.max(1, Math.min(Math.round((n - ends) / 2), Math.floor((b.w * 0.94) / (d.w + 0.05)) || 1)); for (let i = 0; i < per; i++) { const u = ((i + 0.5) / per - 0.5) * b.w * 0.94; put(u, -away, 0); put(u, away, 180); } if (ends) { put(-side, 0, 270); put(side, 0, 90); }
  };
  const byWall = (kind, how) => {
    const { w, h, tall } = defOf(kind); let best = null;
    const list = wallSpots(R, w, h).map((q) => { const far = Math.hypot(q.p[0] - door.x, q.p[1] - door.y), off = Math.abs(q.s - q.r.L / 2); return { ...q, score: how === 'far' ? far - off * 0.4 - q.r.used * 0.4 : how === 'mid' ? q.r.L * 0.2 - off - q.r.used * 1.5 + (q.r.bent ? far * 0.2 : 0) : how === 'corner' ? -q.end * 6 + far * 0.25 : -Math.min(q.end, 1.2) - q.r.used * 0.5 + q.r.L * 0.05 + far * 0.04 }; }).sort((a, b) => b.score - a.score);
    for (const q of list) { const b = box(q.p[0], q.p[1], w, h, q.rot); if (!ok(R, b) || near(R, b, R.bare, 0.3) || (tall && near(R, b, R.panes, R.inset + 0.12))) continue; best = q; break; }
    if (!best) return null; best.r.used += 1; return add(kind, best.p[0], best.p[1], best.rot);
  };
  const middle = (kind) => { const { w, h } = defOf(kind), rots = (w >= h) === wide ? [0, 90] : [90, 0], spots = []; for (let x = B[0] + 0.4; x < B[2]; x += 0.2) for (let y = B[1] + 0.4; y < B[3]; y += 0.2) spots.push([x, y, Math.hypot(x - R.mid[0], y - R.mid[1])]); spots.push([R.mid[0], R.mid[1], -1]); spots.sort((a, b) => a[2] - b[2]); for (const pad of [0.85, 0.5, 0.25]) for (const rot of rots) for (const [x, y] of spots) if (ok(R, box(x, y, w, h, rot), R.inset + pad, 0.3)) return add(kind, x, y, rot); return null; };
  // rows of the same thing over the whole room: seat, how many go round each
  const rows = (kind, most, seat, n) => { const { w, h } = defOf(kind), gap = 0.9, room2 = seat ? defOf(seat).h * 2 + 0.5 : 0, turn = (w >= h) !== wide && !seat ? 90 : 0, [u, v] = turn ? [h, w] : [w, h], px = u + gap + (n >= 6 ? room2 : seat ? 0.4 : 0), py = v + gap + room2, nx = Math.max(1, Math.floor((B[2] - B[0] - 2 * R.inset - 0.5 + gap) / px)), ny = Math.max(1, Math.floor((B[3] - B[1] - 2 * R.inset - 0.5 + gap) / py)), spots = []; for (let i = 0; i < nx; i++) for (let k = 0; k < ny; k++) spots.push([(B[0] + B[2]) / 2 + (i - (nx - 1) / 2) * px, (B[1] + B[3]) / 2 + (k - (ny - 1) / 2) * py]); let placed = 0; for (const [x, y] of spots.sort((a, b) => Math.hypot(a[0] - R.mid[0], a[1] - R.mid[1]) - Math.hypot(b[0] - R.mid[0], b[1] - R.mid[1]))) { if (placed >= most) break; const q = box(x, y, w, h, turn); if (!ok(R, q, R.inset + (seat ? 0.45 : 0.2), seat ? 0.35 : 0.12)) continue; const b = add(kind, x, y, turn); placed++; if (seat) seats(b, seat, n); } };
  // evenly round the walls
  const spread = () => { const whole = R.runs.reduce((q, r) => q + r.L, 0); let at = 0; for (const r of R.runs) { r.at = at; at += r.L; } return whole; };
  const ring = (kind, n) => { const { w, h } = defOf(kind), all = wallSpots(R, w, h), whole = spread(); for (let i = 0; i < n; i++) { const want = ((i + 0.5) / n) * whole; const q = all.map((e) => ({ ...e, d: Math.abs(e.r.at + e.s - want) })).sort((a, b) => a.d - b.d).slice(0, 14).find((e) => ok(R, box(e.p[0], e.p[1], w, h, e.rot)) && !near(R, box(e.p[0], e.p[1], w, h, e.rot), R.bare, 0.3)); if (q) add(kind, q.p[0], q.p[1], q.rot); } };
  // on the wall itself, clear of doors, windows, tall furniture and what else hangs there
  const hung = [], onWall = (kind) => {
    const { w, high } = defOf(kind), half = w / 2 + 0.12, list = []; for (const r of R.runs) { if (r.bent ? w > r.L * 1.6 : r.L < w + 0.3) continue; const n = r.bent ? 0 : Math.ceil((r.L - w - 0.3) / 0.2); for (let i = 0; i <= n; i++) { const s = r.bent ? r.L / 2 : half + 0.03 + ((r.L - 2 * half - 0.06) * i) / Math.max(1, n); list.push({ r, s, p: [r.a[0] + r.d[0] * s, r.a[1] + r.d[1] * s], off: Math.abs(s - r.L / 2) }); } }
    const free = (q) => { const b = box(q.p[0], q.p[1], w + 0.2, 0.7, rotOf(q.r.n)); return !near(R, b, R.panes, 0) && !near(R, b, R.bare, 0.1) && !R.ways.some((v) => hits(b, box(v.x, v.y, v.wide + 0.2, 0.7, v.a))) && !hung.some((t) => hits(t, b, 0.1)) && !f.items.some((it) => (it.d3?.t || (TALL.test(it.kind) ? 2 : 1)) > 1.25 && hits(boxOf(it), b)); };
    const q = list.sort((a, b) => a.r.used * 0.4 + a.off - (b.r.used * 0.4 + b.off)).find(free); if (!q) return null; q.r.used += 1; const y = Math.min(H - high / 2 - 0.2, Math.max(1.65, high / 2 + 0.85)), deep = R.inset + Math.max(0.06 / M, defOf(kind).h / 2); f.items.push(make(kind, q.p[0] + q.r.n[0] * deep, q.p[1] + q.r.n[1] * deep, rotOf(q.r.n), { high: y })); const b = box(q.p[0], q.p[1], w, 0.4, rotOf(q.r.n)); hung.push(b); return b;
  };
  const fromAbove = (kind, n) => { const long = wide ? B[2] - B[0] : B[3] - B[1], many = Math.max(1, Math.min(n, Math.floor(long / 2))); let any = null; for (let i = 0; i < many; i++) { const off = ((i + 0.5) / many - 0.5) * long * (many > 1 ? 0.9 : 1), x = many === 1 ? R.mid[0] : (B[0] + B[2]) / 2 + (wide ? off : 0), y = many === 1 ? R.mid[1] : (B[1] + B[3]) / 2 + (wide ? 0 : off); if (!inside(face, [x, y])) continue; f.items.push(make(kind, x, y, wide ? 0 : 90)); any = true; } return any; };
  const carpet = (kind) => { // as large as it can be, at most its own size
    const { w, h } = defOf(kind); for (const k of defOf(kind).lent ? [1, 0.85, 0.7, 0.55] : [1]) for (const turn of (w >= h) === wide ? [0, 90] : [90, 0]) { const b = box(R.mid[0], R.mid[1], w * k, h * k, turn); if (!inside(face, R.mid) || R.edges.some(([p, q]) => crosses(b, p, q, R.inset + 0.1))) continue; f.items.unshift(make(kind, R.mid[0], R.mid[1], turn, { k })); return b; } return null;
  };

  for (const raw of recipe.split(/\s+/).filter(Boolean)) {
    const m = /^([\w|~/:.-]+)(?:\*(\d+))?(?:@(\w+))?(?:\+([\w|~/:.-]+)(?:\*(\d+))?)?$/.exec(raw); if (!m) throw new Error(`a list that cannot be read: ${raw}`); const [, kinds, many = '1', where = 'wall', by, round = '1'] = m, right = { up: 'wall', hang: 'hang' }[where], list = kinds.split('|').filter((k) => { const put = defOf(k)?.put; return put && (right ? put === right : put !== 'wall' && put !== 'hang'); }), seat = by?.split('|').find(defOf); if (!list.length) continue;
    if (where === 'row') { rows(list[0], Number(many), seat, Number(round)); continue; } if (where === 'ring') { ring(list[0], Number(many)); continue; } if (where === 'hang') { list.some((k) => fromAbove(k, Number(many))); continue; } if (defOf(list[0]).flat) { list.some(carpet); continue; }
    for (let i = 0; i < Number(many); i++) { let b = null; for (const kind of list) { b = where === 'up' ? onWall(kind) : where === 'c' ? middle(kind) : byWall(kind, where); if (b) break; } if (!b) break; if (seat) seats(b, seat, Number(round)); }
  }
}

// Moves what stands before a new door to the nearest place that will do, with what is on it and the chairs drawn up to it.
//   ids: the furniture in the way → the ids of what still is
export function stepAside(f, room, type, ids, M = 1.524) {
  const face = f._faces?.rooms.find((q) => q.roomId === room.id), left = []; if (!face) return ids; const mine = () => f.items.filter((it) => inside(face, [it.x, it.y]));
  for (const id of ids) {
    const it = f.items.find((q) => q.id === id); if (!it || !inside(face, [it.x, it.y])) { if (it) left.push(id); continue; }
    const R = spaceOf(f, face, type, M), b = boxOf(it), low = (q) => q.kind !== 'rug' && !FLAT.has(q.kind) && !q.d3?.up && !(q.d3?.k && (q.d3.t || 0) < 0.05) && !(q.d3?.y > 1.9), within = (q) => Math.abs((q.x - it.x) * b.c + (q.y - it.y) * b.n) < b.w / 2 && Math.abs((q.y - it.y) * b.c - (q.x - it.x) * b.n) < b.h / 2, seat = (q) => /chair|stool|bench|seat/.test(q.kind) || /chair|stool/.test(q.d3?.q || '');
    const all = mine().filter((q) => q !== it && !(q.kind === 'rug' || FLAT.has(q.kind))), top = all.filter((q) => within(q) && !low(q)), by = seat(it) ? [] : all.filter((q) => seat(q) && hits(boxOf(q), b, 0.3) && !top.includes(q)), rest = all.filter((q) => low(q) && !top.includes(q) && !by.includes(q)); for (const q of rest) R.taken.push(boxOf(q));
    const wasBy = R.runs.some((r) => { const d = (it.x - r.a[0]) * r.n[0] + (it.y - r.a[1]) * r.n[1], s = (it.x - r.a[0]) * r.d[0] + (it.y - r.a[1]) * r.d[1]; return s > 0 && s < r.L && d < it.h / 2 + R.inset + 0.3 && d > 0; }), tall = TALL.test(it.kind) || (it.d3?.t || 0) > 1.5, d3 = !!it.d3?.k;
    const moved = (q, at) => { const a = (at.rot - (it.rot || 0)) * rad, dx = q.x - it.x, dy = q.y - it.y, c = Math.cos(a), n = Math.sin(a); return { x: at.x + dx * c - dy * n, y: at.y + dx * n + dy * c, rot: ((q.rot || 0) + at.rot - (it.rot || 0) + 360) % 360 }; };
    const wall = wasBy ? wallSpots(R, it.w || 1, it.h || 1).map((q) => ({ x: q.p[0], y: q.p[1], rot: q.rot, wall: true })) : [], floor = []; if (!wasBy || (!tall && !d3)) for (let x = -2.4; x <= 2.41; x += 0.2) for (let y = -2.4; y <= 2.41; y += 0.2) floor.push({ x: it.x + x, y: it.y + y, rot: it.rot || 0 });
    const spots = [...wall, ...floor].map((q) => ({ ...q, far: Math.hypot(q.x - it.x, q.y - it.y) + (wasBy && !q.wall ? 3 : 0) })).sort((p, q) => p.far - q.far), fits = (at, who) => who.every((q) => { const t = moved(q, at), w = box(t.x, t.y, q.w || 1, q.h || 1, t.rot); return ok(R, w, R.inset, 0.02) && !near(R, w, R.bare, 0.3) && !(tall && q === it && near(R, w, R.panes, R.inset + 0.12)); });
    const at = spots.find((q) => fits(q, [it, ...by])); if (!at) { left.push(id); continue; } const to = [it, ...top, ...by].map((q) => [q, moved(q, at)]); for (const [q, t] of to) Object.assign(q, { x: r3(t.x), y: r3(t.y), rot: Math.round(t.rot * 10) / 10 });
  } return left;
}
