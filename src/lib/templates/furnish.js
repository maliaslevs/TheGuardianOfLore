import { inPoly, newId, nodeMap } from '@/lib/floorplanGeom';
import { openingBase, openingSpan, wallSamples } from '@/lib/floorplan';
import { itemDef } from '@/lib/floorplanItems';
import { THICK, letsSky } from '@/lib/room/planLook';
import { bounds } from './draw';
import { recipeFor } from './recipes';

// Furnishes the rooms of a floorplan by what they are called: each name has a list of what belongs
// there (recipes.js), and every piece finds its own place, its back to a wall or in the middle, clear
// of doors, windows and stairs. What has no space is left out. Lengths are squares.
const SQ = 1.524, rad = Math.PI / 180;
const box = (x, y, w, h, rot = 0) => ({ x, y, w, h, rot, c: Math.cos(rot * rad), n: Math.sin(rot * rad) });
const corners = (b, more = 0) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => { const u = i * (b.w / 2 + more), v = j * (b.h / 2 + more); return [b.x + u * b.c - v * b.n, b.y + u * b.n + v * b.c]; });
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
const TALL = /^(bookshelf|wardrobe|shelves|library_wall|potion_wall|potion_cabinet|apothecary|wand_wall|great_hearth|fireplace|weapon_rack|larder|ale_rack|clothes_rail|bakery_shelves|shop_shelves|spell_books|arms_display|media_wall|server_racks|tool_rack|pipe_organ|capsule_bunks|suit_locker|long_clock|folding_screen|neon_shelf|cryo_tube|specimen_tank|vend_machine|grow_rack|bubble_wall|four_poster|banner|robe_rail|kelp_screen|armor_stand|bath_canopy|bean_wall|sweet_shelves|cheese_shelves|back_bar|wine_rack|meat_rail|clock_wall|vault_door|deposit_boxes|barber_station|fitting_mirror|shoe_shelves|pot_shelves|glass_shelves|lumber_rack|toy_shelves|type_case|letter_rack|news_stand|medicine_cabinet|telephone_box|cell_bars|puppet_booth)/;
export const FLAT = new Set(['rug', 'stepping_stones', 'gravel_path', 'spell_circle']);

// what a room is like: its walls inside, its doors and windows, and what stands in it
function spaceOf(f, face, type, open) {
  const nodes = nodeMap(f), rings = [face.poly, ...(face.holes || []).map((h) => h.poly)], edges = rings.flatMap((r) => r.map((p, i) => [p, r[(i + 1) % r.length]])), inset = open ? 0.18 : ((THICK[type] || 0.35) / 2 + 0.03) / SQ, ways = [], panes = [], bare = [];
  for (const w of f.walls) {
    if (!bounds(face, w.id)) continue; const sm = wallSamples(w, nodes); if (w.style?.dash === 'none') for (let i = 1; i < sm.length; i++) bare.push([sm[i - 1], sm[i]]);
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

const LONG = new Set(['bed', 'bed_double', 'sleep_pod', 'capsule_bunks', 'bedroll', 'elf_bed']); // (may lie along a wall where they cannot stand out from it)
// every place with its back to a wall
function wallSpots(R, w, h) {
  const out = []; for (const r of R.runs) { const rot = rotOf(r.n), at = (s, more = 0) => [r.a[0] + r.d[0] * s + r.n[0] * (R.inset + h / 2 + more), r.a[1] + r.d[1] * s + r.n[1] * (R.inset + h / 2 + more)];
    if (r.bent) { for (const more of [0, 0.08, 0.2, 0.35, 0.55]) out.push({ p: at(r.L / 2, more), rot, r, s: r.L / 2, end: 1 + more }); continue; }
    const lo = w / 2 + R.inset, hi = r.L - lo; if (hi < lo - 0.001) continue; const n = Math.max(1, Math.ceil((hi - lo) / 0.18)); for (let i = 0; i <= n; i++) { const s = lo + ((hi - lo) * i) / n; out.push({ p: at(s), rot, r, s, end: Math.min(s - lo, hi - s) }); } }
  return out;
}
const near = (R, b, list, more) => list.some(([p, q]) => crosses(b, p, q, more));

export function furnishRoom(f, room, type, recipe, taken = []) {
  const face = f._faces.rooms.find((q) => q.roomId === room.id); if (!face || !recipe) return; const R = spaceOf(f, face, type, !!room.open), ways = R.taken.length; R.taken.push(...taken);
  for (const it of f.items) if (inside(face, [it.x, it.y])) R.taken.push(box(it.x, it.y, it.w + 0.1, it.h + 0.1, it.rot || 0));
  const door = R.ways[0] || { x: R.mid[0], y: Math.max(...face.poly.map((p) => p[1])) }, xs = face.poly.map((p) => p[0]), ys = face.poly.map((p) => p[1]), B = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], wide = B[2] - B[0] >= B[3] - B[1];
  const add = (kind, x, y, rot, flat = false) => { const d = itemDef(kind), b = box(x, y, d.w, d.h, rot), it = { id: newId(), kind, x, y, w: d.w, h: d.h, rot: Math.round(rot * 10) / 10 }; if (flat) f.items.unshift(it); else { f.items.push(it); R.taken.push(b); } return b; };
  const seats = (b, seat, n) => { // chairs round a table, or one in front of a desk
    const d = itemDef(seat), put = (u, v, r) => { const x = b.x + u * b.c - v * b.n, y = b.y + u * b.n + v * b.c, q = box(x, y, d.w, d.h, b.rot + r); if (ok(R, q, R.inset, 0)) add(seat, x, y, (b.rot + r) % 360); }, away = b.h / 2 + d.h / 2 + 0.06, side = b.w / 2 + d.h / 2 + 0.06;
    if (n === 1) { put(0, away, 180); return; } const ends = n >= 6 && b.w > 1.7 ? 2 : n === 4 && b.w < b.h * 1.5 ? 2 : 0, per = Math.max(1, Math.round((n - ends) / 2)); for (let i = 0; i < per; i++) { const u = ((i + 0.5) / per - 0.5) * b.w * 0.94; put(u, -away, 0); put(u, away, 180); } if (ends) { put(-side, 0, 270); put(side, 0, 90); }
  };
  const byWall = (kind, how) => {
    const { w, h } = itemDef(kind), tall = TALL.test(kind); let best = null;
    const list = wallSpots(R, w, h).map((q) => { const far = Math.hypot(q.p[0] - door.x, q.p[1] - door.y), off = Math.abs(q.s - q.r.L / 2); return { ...q, score: how === 'far' ? far - off * 0.4 - q.r.used * 0.4 : how === 'mid' ? q.r.L * 0.2 - off - q.r.used * 1.5 + (q.r.bent ? far * 0.2 : 0) : how === 'corner' ? -q.end * 6 + far * 0.25 : -Math.min(q.end, 1.2) - q.r.used * 0.5 + q.r.L * 0.05 + far * 0.04 }; }).sort((a, b) => b.score - a.score);
    for (const pass of tall ? [0.12, -1] : [-1]) { for (const q of list) { const b = box(q.p[0], q.p[1], w, h, q.rot); if (!ok(R, b) || near(R, b, R.bare, 0.3)) continue; if (pass > 0 && near(R, b, R.panes, R.inset + pass)) continue; if (pass < 0 && tall && list.length && near(R, b, R.panes, R.inset + 0.12)) continue; best = q; break; } if (best) break; }
    if (!best && LONG.has(kind)) { best = wallSpots(R, h, w).map((q) => ({ ...q, rot: (q.rot + 90) % 360, far: Math.hypot(q.p[0] - door.x, q.p[1] - door.y) - q.r.used * 2 - (q.end > 1 ? q.end : 0) })).sort((a, b) => b.far - a.far).find((q) => { const b = box(q.p[0], q.p[1], w, h, q.rot); return ok(R, b) && !near(R, b, R.bare, 0.3); }); }
    if (!best) return null; best.r.used += 1; return add(kind, best.p[0], best.p[1], best.rot);
  };
  const middle = (kind) => { const { w, h } = itemDef(kind), rots = (w >= h) === wide ? [0, 90] : [90, 0], spots = []; for (let x = B[0] + 0.4; x < B[2]; x += 0.2) for (let y = B[1] + 0.4; y < B[3]; y += 0.2) spots.push([x, y, Math.hypot(x - R.mid[0], y - R.mid[1])]); spots.push([R.mid[0], R.mid[1], -1]); spots.sort((a, b) => a[2] - b[2]); for (const pad of [0.85, 0.5, 0.25]) for (const rot of rots) for (const [x, y] of spots) if (ok(R, box(x, y, w, h, rot), R.inset + pad, 0.3)) return add(kind, x, y, rot); return null; };
  // rows of the same thing over the whole room: seat, how many go round each
  const rows = (kind, most, seat, n, gap) => { const { w, h } = itemDef(kind), room2 = seat ? itemDef(seat).h * 2 + 0.5 : 0, turn = (w >= h) !== wide && !seat ? 90 : 0, [u, v] = turn ? [h, w] : [w, h], px = u + gap + (n >= 6 ? room2 : seat ? 0.4 : 0), py = v + gap + room2, nx = Math.max(1, Math.floor((B[2] - B[0] - 2 * R.inset - 0.5 + gap) / px)), ny = Math.max(1, Math.floor((B[3] - B[1] - 2 * R.inset - 0.5 + gap) / py)), spots = []; for (let i = 0; i < nx; i++) for (let k = 0; k < ny; k++) spots.push([(B[0] + B[2]) / 2 + (i - (nx - 1) / 2) * px, (B[1] + B[3]) / 2 + (k - (ny - 1) / 2) * py]); let placed = 0; for (const [x, y] of spots.sort((a, b) => Math.hypot(a[0] - R.mid[0], a[1] - R.mid[1]) - Math.hypot(b[0] - R.mid[0], b[1] - R.mid[1]))) { if (placed >= most) break; const q = box(x, y, w, h, turn); if (!ok(R, q, R.inset + (seat ? 0.45 : 0.2), seat ? 0.35 : 0.12)) continue; const b = add(kind, x, y, turn); placed++; if (seat) seats(b, seat, n); } };
  // benches in two columns, facing the far end
  const aisle = (kind, most, n0 = 0) => { const { w, h } = itemDef(kind), dx = R.mid[0] - door.x, dy = R.mid[1] - door.y, along = Math.abs(dy) >= Math.abs(dx) ? 1 : 0, dir = Math.sign([dx, dy][along]) || -1, a0 = door[along ? 'y' : 'x'], len = 2 * Math.abs(R.mid[along] - a0), cross = R.mid[1 - along], half = (along ? B[2] - B[0] : B[3] - B[1]) / 2 - R.inset, rot = along ? (dir < 0 ? 180 : 0) : dir < 0 ? 90 : 270, two = half >= w + 0.7, cols = two ? [-(0.55 + w / 2), 0.55 + w / 2] : [0]; let n = n0; for (let s = 2; s < len - 2.6 && n < most; s += h + 0.85) for (const c of cols) { const [x, y] = along ? [cross + c, a0 + dir * s] : [a0 + dir * s, cross + c]; if (n < most && ok(R, box(x, y, w, h, rot), R.inset + 0.1, 0.1)) { add(kind, x, y, rot); n++; } } };
  // evenly round the walls
  const ring = (kind, n) => { const { w, h } = itemDef(kind), all = wallSpots(R, w, h), whole = R.runs.reduce((q, r) => q + r.L, 0); let at = 0; for (const r of R.runs) { r.at = at; at += r.L; } for (let i = 0; i < n; i++) { const want = ((i + 0.5) / n) * whole; const q = all.map((e) => ({ ...e, d: Math.abs(e.r.at + e.s - want) })).sort((a, b) => a.d - b.d).slice(0, 14).find((e) => ok(R, box(e.p[0], e.p[1], w, h, e.rot)) && !near(R, box(e.p[0], e.p[1], w, h, e.rot), R.bare, 0.3)); if (q) add(kind, q.p[0], q.p[1], q.rot); else if (LONG.has(kind)) byWall(kind, 'far'); } };

  for (const raw of recipe.split(/\s+/).filter(Boolean)) {
    const m = /^([\w|]+)(?:\*(\d+))?(?:@(\w+))?(?:\+(\w+)(?:\*(\d+))?)?$/.exec(raw); if (!m) throw new Error(`a recipe that cannot be read: ${raw}`); const [, kinds, many = '1', where = 'wall', seat, round = '1'] = m, list = kinds.split('|');
    if (where === 'row' || where === 'field') { rows(list[0], Number(many), seat, Number(round), where === 'field' ? 0.15 : 0.9); continue; } if (where === 'aisle') { aisle(list[0], Number(many)); continue; } if (where === 'ring') { ring(list[0], Number(many)); continue; }
    if (FLAT.has(list[0])) { const { w, h } = itemDef(list[0]), turn = (w >= h) === wide ? 0 : 90, b = box(R.mid[0], R.mid[1], w, h, turn); if (inside(face, R.mid) && !R.edges.some(([p, q]) => crosses(b, p, q, R.inset)) && !R.taken.slice(ways).some((t) => hits(t, b))) add(list[0], R.mid[0], R.mid[1], turn, true); continue; }
    for (let i = 0; i < Number(many); i++) { let b = null; for (const kind of list) { b = where === 'c' ? middle(kind) : byWall(kind, where); if (b) break; } if (!b) break; if (seat) seats(b, seat, Number(round)); }
  }
}
// the space a stair needs: itself, and somewhere to step off at either end
const stairRoom = (it) => (['stairs_spiral', 'stairs_tower', 'stairs_helix', 'grav_lift', 'lift', 'ladder', 'trapdoor'].includes(it.kind) ? box(it.x, it.y, it.w + 0.5, it.h + 0.5, it.rot || 0) : box(it.x, it.y, it.w + 0.2, it.h + 1.7, it.rot || 0));

// Furnishes a whole floorplan. names: for each floor, a Map(id of a room → its name in the list) · fill: { a room’s name: a recipe of its own }
//   only: 'open' furnishes only what lies under the sky or behind glass, and the rooms called `seen`, for a building that stands on a map with its roof on
export function furnishPlan(plan, type, { names = [], fill = {}, light = 'lamp', only = null, seen = [] } = {}) {
  plan.floors.forEach((f, i) => {
    const below = plan.floors.find((q) => q.level === f.level - 1), taken = [...(below?.items || []), ...f.items].filter((it) => it.to).map(stairRoom);
    for (const r of f.rooms) {
      const key = names[i]?.get(r.id) || r.name; if (only === 'open' && !r.open && !seen.includes(key) && !(r.look?.finish === 'glass' && letsSky(r.look))) continue; const name = key.replace(/~\w+$/, ''), own = fill[key] ?? fill[name];
      const recipe = own ?? recipeFor(name, { open: r.open, water: r.floor === 'water', type }); furnishRoom(f, r, type, recipe === null ? '' : `${recipe}${r.open || !recipe || /lamp|torch|light|brazier/.test(recipe) ? '' : ` ${light}@corner`}`, taken);
    }
  });
  return plan;
}
