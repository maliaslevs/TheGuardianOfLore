import { DEFAULT_WALL_STYLE, addRound, addWall, deleteWalls, inPoly, newId, roomFaceAt } from '@/lib/floorplanGeom';
import { blankFloor, buildingType, openingBase, openingKind, refreshFloor, suitTo, wallLength, wallSamples } from '@/lib/floorplan';
import { itemDef } from '@/lib/floorplanItems';

// Buildings written down as a short list of rooms (see homes.js and the others here), drawn as
// a floor of a floorplan: walls, doors, windows, yards and stairs. Lengths are squares of 1.5 m.
//   rooms: { name: where }: [x0, y0, x1, y1], round [cx, cy, r], ['cave', x0, y0, x1, y1] or ['poly', [x, y]…].
//     A round room or a cave cuts into what it overlaps. “Bedroom~2” is a second “Bedroom”.
//   doors: 'A>B' from one room to another, '>A' from outside, 'A|B' nothing between them; then :kind and @how far along the wall (0–1),
//     from outside @n, s, e or w first: '>Hall:double@s0.3'
//   yards: { name: what it is floored with }: rooms under the sky · floor: the same for rooms with a roof · tint: the colour of a room's floor
//   up: [[x, y, kind, turn]…]: the stairs to the floor above · bare: rooms with a roof but no outside walls · open: rooms with no walls at all round them
export const SQ = 1.524;
const plainName = (n) => n.replace(/~\w+$/, '');
const seeded = (n) => { let q = (n * 7919 + 101) % 2147483647 || 1; return () => { q = (q * 48271) % 2147483647; return q / 2147483647; }; };
const around = (cx, cy, r) => Array.from({ length: 48 }, (_, i) => [cx + Math.cos((i / 24) * Math.PI) * r, cy + Math.sin((i / 24) * Math.PI) * r]);
const segFar = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(a[0] + dx * t - p[0], a[1] + dy * t - p[1]); };
export const edgeFar = (p, poly) => poly.reduce((n, a, i) => Math.min(n, segFar(p, a, poly[(i + 1) % poly.length])), Infinity);

// one room's own outline, and how to draw it
function bodyOf(b, seed) {
  if (b[0] === 'poly') { const p = b.slice(1); return { poly: p, draw: (f, style) => p.forEach((a, i) => addWall(f, a, p[(i + 1) % p.length], { style })) }; }
  if (b[0] === 'cave') { // an uneven ring, the same one every time
    const [, x0, y0, x1, y1] = b, r = seeded(seed), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, rx = (x1 - x0) / 2, ry = (y1 - y0) / 2, n = Math.max(8, Math.min(16, Math.round((rx + ry) * 1.1)));
    const pts = Array.from({ length: n }, (_, i) => { const a = ((i + (r() - 0.5) * 0.4) / n) * Math.PI * 2, k = 0.86 + r() * 0.14; return [cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]; });
    const bends = pts.map((p, i) => { const q = pts[(i + 1) % n], mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2, l = Math.hypot(mx - cx, my - cy) || 1, out = (r() * 0.5 - 0.05) * Math.hypot(q[0] - p[0], q[1] - p[1]) * 0.35; return [mx + ((mx - cx) / l) * out, my + ((my - cy) / l) * out]; });
    const poly = pts.flatMap((p, i) => { const q = pts[(i + 1) % n], c = bends[i]; return [0, 0.25, 0.5, 0.75].map((t) => [0, 1].map((k) => p[k] * (1 - t) ** 2 + 2 * c[k] * t * (1 - t) + q[k] * t * t)); });
    return { solid: true, poly, draw: (f, style) => pts.forEach((p, i) => addWall(f, p, pts[(i + 1) % n], { c: bends[i], style })) };
  }
  if (b.length === 3) return { solid: true, round: true, poly: around(...b), draw: (f, style) => addRound(f, b[0], b[1], b[2], b[2], style) };
  const [x0, y0, x1, y1] = b, p = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]; return { poly: p, draw: (f, style) => p.forEach((a, i) => addWall(f, a, p[(i + 1) % 4], { style })) };
}
export const bounds = (face, id) => face.walls.has(id) || (face.holes || []).some((h) => h.walls.has(id)); // is it one of a room's walls? (those of a room in its middle are, too)
const areaOf = (p) => Math.abs(p.reduce((n, a, i) => { const b = p[(i + 1) % p.length]; return n + a[0] * b[1] - b[0] * a[1]; }, 0)) / 2;
const within = (a, b) => a.poly.every((p) => inPoly(p, b.poly) || edgeFar(p, b.poly) < 0.02); // a lies in b

const DOOR = { door: 0.8, double: 1.4, arch: 1.4 };
const wideOf = (kind) => DOOR[kind] || openingKind(kind).width / SQ;
const parseDoors = (text) => (text || '').split(',').map((v) => v.trim()).filter(Boolean).map((v) => { const m = /^([^>|]*)([>|])([^:@]+)(?::(\w+))?(?:@([nsew])?([\d.]+)?)?$/.exec(v); if (!m) throw new Error(`a door that cannot be read: ${v}`); return { from: m[1].trim(), open: m[2] === '|', to: m[3].trim(), kind: m[4], side: m[5], t: m[6] === undefined ? 0.5 : Number(m[6]), said: v }; });
const SIDES = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] };

// → { floor, names: Map(id of a room → its name in the list) }. s: the building · d: this floor of it · off: where on the sheet it is drawn
export function drawShellFloor(s, d, level, name, off = [0, 0]) {
  const f = blankFloor(name, level), usual = s.ground || buildingType(s.type).floor, dock = s.type === 'dock', names = new Map(), move = (b) => (typeof b[0] === 'string' ? [b[0], ...(b[0] === 'poly' ? b.slice(1).map(([x, y]) => [x + off[0], y + off[1]]) : b.slice(1).map((v, i) => v + off[i % 2]))] : b.length === 3 ? [b[0] + off[0], b[1] + off[1], b[2]] : b.map((v, i) => v + off[i % 2]));
  const list = Object.entries(d.rooms).map(([key, b], i) => ({ key, ...bodyOf(move(b), i * 13 + key.length * 7 + level * 31 + 5) }));
  for (const r of list) r.draw(f, { ...DEFAULT_WALL_STYLE }); refreshFloor(f, usual);
  // what a round room or a cave cuts away of the others
  const nodes0 = new Map(f.nodes.map((n) => [n.id, n])), gone = f.walls.filter((w) => { const sm = wallSamples(w, nodes0), m = sm.length > 2 ? sm[Math.floor(sm.length / 2)] : [(sm[0][0] + sm[1][0]) / 2, (sm[0][1] + sm[1][1]) / 2]; return list.some((r, i) => r.solid && inPoly(m, r.poly) && edgeFar(m, r.poly) > 0.06 && !list.some((q, k) => k !== i && edgeFar(m, q.poly) < 0.06 && (within(q, r) || (q.solid && k < i)))); }).map((w) => w.id);
  if (gone.length) { deleteWalls(f, gone); refreshFloor(f, usual); }
  // which room is which
  const yards = d.yards || {}, rooms = new Map();
  for (const r of list) {
    const xs = r.poly.map((p) => p[0]), ys = r.poly.map((p) => p[1]), [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)], spots = [[(x0 + x1) / 2, (y0 + y1) / 2]], mine = areaOf(r.poly);
    for (let i = 1; i < 14; i++) for (let k = 1; k < 14; k++) spots.push([x0 + ((x1 - x0) * i) / 14, y0 + ((y1 - y0) * k) / 14]);
    const others = list.filter((q) => q !== r && (areaOf(q.poly) < mine || q.solid)), fits = (p, far) => inPoly(p, r.poly) && edgeFar(p, r.poly) > far && !others.some((q) => (inPoly(p, q.poly) || edgeFar(p, q.poly) < far) && !within(r, q)), at = spots.find((p) => fits(p, 0.4)) || spots.find((p) => fits(p, 0.1)); if (!at) throw new Error(`${s.key}: no space left for ${r.key}`);
    const face = roomFaceAt(f._faces, at), room = face && f.rooms.find((q) => q.id === face.roomId); if (!room) throw new Error(`${s.key}: ${r.key} is not closed in`); if (names.has(room.id)) throw new Error(`${s.key}: ${r.key} and ${names.get(room.id)} are one room`);
    names.set(room.id, r.key); rooms.set(r.key, { room, face }); room.name = plainName(r.key); room.floor = yards[r.key] || d.floor?.[r.key] || usual; if (d.tint?.[r.key]) room.floor_color = d.tint[r.key]; if (yards[r.key]) room.open = true; else { const look = { ...(s.look || {}), ...(d.looks?.[r.key] || d.looks?.[plainName(r.key)] || {}) }; if (Object.keys(look).length) room.look = look; }
  }
  for (const r of f.rooms) if (!names.has(r.id)) { r.name = 'Alcove'; names.set(r.id, 'Alcove'); if (Object.keys(yards).length === list.length) { r.open = true; r.floor = Object.values(yards)[0]; } }
  // ── its walls ──
  const nodes = new Map(f.nodes.map((n) => [n.id, n])), byId = new Map(f.rooms.map((r) => [r.id, r])), walls = f.walls.map((w) => { const sm = wallSamples(w, nodes), L = wallLength(sm), mid = sm.length > 2 ? sm[Math.floor(sm.length / 2)] : [(sm[0][0] + sm[1][0]) / 2, (sm[0][1] + sm[1][1]) / 2], a = sm[0], b = sm[sm.length - 1]; return { w, L, mid, a, b, outer: f._faces.outer.has(w.id) && !f._faces.rooms.some((q) => q.holes.some((h) => h.walls.has(w.id))), rooms: f._faces.rooms.filter((q) => bounds(q, w.id)).map((q) => byId.get(q.roomId)) }; });
  const fence = [].concat(d.fence ?? s.fence ?? 'rail'), [post, high] = fence;
  for (const q of walls) {
    const yard = q.rooms.length > 0 && q.rooms.every((r) => r.open);
    if (yard && !dock) q.w.style = { ...DEFAULT_WALL_STYLE, ...(post === 'none' ? { dash: 'none' } : { dash: 'fence', fence: post, ...(high ? { fh: high } : {}), ...(s.skin && !post ? { outer: s.skin } : {}) }) };
    else if (s.skin && (q.outer || q.rooms.some((r) => r.open))) q.w.style = { ...DEFAULT_WALL_STYLE, outer: s.skin };
  }
  for (const [names2, whole] of [[d.bare, false], [d.open, true]]) for (const n of names2 || []) { const r = rooms.get(n)?.room; if (!r) throw new Error(`${s.key}: no such room as ${n}`); for (const q of walls) if (q.rooms.includes(r) && (whole || q.outer)) q.w.style = { ...DEFAULT_WALL_STYLE, dash: 'none' }; } // nothing but columns there
  // ── its doors ──
  const put = (q, t, kind, wide) => { const width = Math.min(wide, q.L * 0.86), suit = suitTo(kind, q.L * SQ, 3, 7 + Math.round(q.mid[0] * 13 + q.mid[1] * 7)) || {}; (q.w.openings ||= []).push({ id: newId(), t: Math.round(t * 1000) / 1000, width: Math.round(width * 1000) / 1000, kind, ...suit, ...(suit.width ? { width: Math.round((suit.width / SQ) * 1000) / 1000 } : {}) }); };
  for (const o of parseDoors(d.doors)) {
    const A = o.from && rooms.get(o.from)?.room, B = rooms.get(o.to)?.room; if (!B || (o.from && !A)) throw new Error(`${s.key}: no such room in ${o.said}`);
    let on = walls.filter((q) => q.w.style?.dash !== 'none' && q.rooms.includes(B) && (A ? q.rooms.includes(A) : q.outer)); if (o.open) { for (const q of on) { q.w.style = { ...DEFAULT_WALL_STYLE, dash: 'none' }; q.w.openings = []; } if (!on.length) throw new Error(`${s.key}: nothing between ${o.said}`); continue; }
    if (!A) { const [nx, ny] = SIDES[o.side || 's']; on = on.filter((q) => { const l = Math.hypot(q.b[0] - q.a[0], q.b[1] - q.a[1]) || 1; let n = [-(q.b[1] - q.a[1]) / l, (q.b[0] - q.a[0]) / l]; const face = rooms.get(o.to).face; if (inPoly([q.mid[0] + n[0] * 0.15, q.mid[1] + n[1] * 0.15], face.poly)) n = [-n[0], -n[1]]; return n[0] * nx + n[1] * ny > 0.75; }); }
    const q = on.sort((a, b) => b.L - a.L)[0]; if (!q) throw new Error(`${s.key}: no wall for ${o.said}`);
    const kind = o.kind || (B.open && (!A || A.open) ? 'gate_small' : A && !A.open && !B.open ? s.innerKind || 'door' : s.doorKind || 'door'), wide = wideOf(kind), turned = Math.abs(q.b[0] - q.a[0]) > Math.abs(q.b[1] - q.a[1]) ? q.b[0] < q.a[0] : q.b[1] < q.a[1]; // (along the wall from the west or the north)
    if (q.L < 0.9) throw new Error(`${s.key}: too little wall for ${o.said}`); put(q, Math.max((wide / 2 + 0.1) / q.L, Math.min(1 - (wide / 2 + 0.1) / q.L, turned ? 1 - o.t : o.t)) || 0.5, kind, wide);
  }
  // ── its windows, in what is left of the outside walls ──
  const every = d.win ?? s.win ?? 2.8, glass = d.winKind || s.winKind || 'window', gw = glass === 'window' ? 0.7 : wideOf(glass), blind = new Set(d.blind || []);
  if (every < 90) walls.forEach((q, i) => {
    const inn = q.rooms.filter((r) => !r.open); if (inn.length !== 1 || q.w.style?.dash === 'none' || !(q.outer || q.rooms.length === 2) || blind.has(names.get(inn[0].id)) || blind.has(inn[0].name) || inn[0].look?.finish === 'glass' || q.L < Math.max(1.5, gw + 0.5)) return;
    const n = Math.max(1, Math.floor(q.L / every)); for (let k = 0; k < n; k++) { const t = (k + 0.5) / n; if ((q.w.openings || []).some((o) => Math.abs(o.t - t) * q.L < o.width / 2 + gw / 2 + 0.3) || (q.w.c && n === 1 && i % 2)) continue; put(q, t, glass, gw); }
  });
  // ── stairs, and what always stands there ──
  const has = (kind, x, y, rot = 0, more = {}) => ({ id: newId(), kind, x: x + off[0], y: y + off[1], w: itemDef(kind).w, h: itemDef(kind).h, rot, ...more });
  f.items = [...(d.up || []).map(([x, y, kind = 'stairs', rot = 0]) => has(kind, x, y, rot, { to: 'up' })), ...(d.items || []).map(([kind, x, y, rot, more]) => has(kind, x, y, rot, more))];
  return { floor: f, names };
}
export const doorsOf = (w) => (w.openings || []).filter((o) => openingBase(o.kind) !== 'window' && openingBase(o.kind) !== 'slit');
// columns round the edge of a box, or round a circle, for a colonnade: as items of a floor
export const colonnade = (x0, y0, x1, y1, step = 2.2, kind = 'col_doric') => { const nx = Math.max(1, Math.round((x1 - x0) / step)), ny = Math.max(1, Math.round((y1 - y0) / step)), out = []; for (let i = 0; i <= nx; i++) for (const y of [y0, y1]) out.push([kind, x0 + ((x1 - x0) * i) / nx, y]); for (let i = 1; i < ny; i++) for (const x of [x0, x1]) out.push([kind, x, y0 + ((y1 - y0) * i) / ny]); return out; };
export const colonnadeRound = (cx, cy, r, n = 12, kind = 'col_doric') => Array.from({ length: n }, (_, i) => { const a = ((i + 0.5) / n) * Math.PI * 2; return [kind, cx + Math.cos(a) * r, cy + Math.sin(a) * r]; });
