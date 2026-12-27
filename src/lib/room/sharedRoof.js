import { computeFaces, roomFaceAt } from '@/lib/floorplanGeom';
import { isCaveRoom } from './cave';
import { highOf, planDesign } from './planLook';

// Rooms that are one space under one roof: a balcony or gallery and the hall it looks into, an opening in the floor and what is
// round it, a part of a room fenced off by a railing. A railing doesn't reach the ceiling, so there is one ceiling over all of
// them: that of the room round the others. A room keeps a ceiling of its own where that is asked for (look.lone).
export const ROOF_KEYS = ['ceil', 'shape', 'high', 'arc', 'turned', 'stain', 'roof'];
const roofed = (r) => !!r && !r.open && !r.look?.lone, clear = (w) => w.style?.dash === 'none' || w.style?.dash === 'fence';
const chosen = (r) => { const l = r.look; return !!l && (!!l.ceil || !!l.shape || l.high > 0 || l.arc > 0 || !!l.turned); };
const outline = (f) => f.area + (f.holes || []).reduce((n, h) => n + Math.abs(h.signed), 0);
const sides = (f) => [...f.hes, ...(f.holes || []).flatMap((h) => h.hes)];

// What it depends on besides the walls' places (those have new faces when they change)
function marks(floor) {
  let n = floor.walls.length; const add = (v) => { n = (Math.imul(n, 31) + v) | 0; };
  for (const w of floor.walls) { const d = w.style?.dash; add(d === 'fence' ? 2 : d === 'none' ? 1 : 0); }
  for (const r of floor.rooms) { const l = r.look; add((r.open ? 1 : 0) + (r.void ? 2 : 0) + (l ? (l.lone ? 4 : 0) + (chosen(r) ? 8 : 0) : 0)); } return n;
}

function groupsOf(floor) {
  const faces = floor._faces.rooms, byId = new Map(floor.rooms.map((r) => [r.id, r])), round = new Map(faces.flatMap((f) => (f.holes || []).map((h) => [h, f]))), out = new Map();
  const roomOf = (f) => byId.get((f?.roomId ? f : round.get(f))?.roomId) || null, up = new Map(), top = (id) => { let q = id; while (up.has(q)) q = up.get(q); return q; }, join = (a, b) => { const p = top(a), q = top(b); if (p !== q) up.set(p, q); };
  const long = (e) => e.pts.reduce((n, p, i, all) => (i ? n + Math.hypot(p[0] - all[i - 1][0], p[1] - all[i - 1][1]) : 0), 0);
  for (const f of faces) {
    const a = byId.get(f.roomId); if (!roofed(a)) continue;
    // one that stands in the middle of another room, open to it most of the way round
    const about = roomOf(f.hes[0].twin?.face), within = about && about !== a && roofed(about) && f.hes.every((e) => roomOf(e.twin?.face) === about) && f.hes.reduce((n, e) => n + (clear(e.wall) ? 1 : -1) * long(e), 0) >= 0;
    for (const e of sides(f)) { if (!clear(e.wall)) continue; const b = roomOf(e.twin?.face); if (b === a || !roofed(b)) continue; if (e.wall.style.dash === 'fence' || a.void || b.void || within) join(a.id, b.id); }
  }
  const all = new Map(); for (const f of faces) if (f.roomId && roofed(byId.get(f.roomId))) { const k = top(f.roomId); (all.get(k) || all.set(k, []).get(k)).push(f); }
  for (const list of all.values()) {
    if (list.length < 2) continue; const largest = (of) => of.reduce((m, f) => (!m || outline(f) > outline(m) ? f : m), null), most = largest(list), room = (f) => byId.get(f.roomId);
    const face = chosen(room(most)) ? most : largest(list.filter((f) => room(f).void && chosen(room(f)))) || most; // (an opening is nothing but the space up there, so a ceiling chosen for it was meant for all of this)
    const ids = new Set(list.map((f) => f.roomId)); let whole = null;
    const G = { host: room(face), hostFace: face, rooms: [...ids], has: (id) => ids.has(id), get whole() { return (whole ||= joined(floor, ids, face, roomOf)); } }; for (const id of ids) out.set(id, G);
  }
  return out;
}

// The floor as its ceiling sees it, without the railings and open sides between those rooms: → { walls, faces, face: all of them as one }
function joined(floor, ids, face, roomOf) {
  const between = new Set(); for (const f of floor._faces.rooms) if (ids.has(f.roomId)) for (const e of sides(f)) if (clear(e.wall) && ids.has(roomOf(e.twin?.face)?.id)) between.add(e.wall.id);
  const whole = { nodes: floor.nodes, walls: floor.walls.filter((w) => !between.has(w.id)) }; whole._faces = computeFaces(whole);
  for (const f of floor._faces.rooms) if (f.roomId && !ids.has(f.roomId)) { const q = roomFaceAt(whole._faces, f.label); if (q) q.roomId = f.roomId; }
  const one = roomFaceAt(whole._faces, face.label); if (one) one.roomId = face.roomId; return { walls: whole.walls, faces: whole._faces, face: one || face };
}

// The rooms that share a roof with this one → { host: the room whose ceiling it is, hostFace, rooms: [id…], has(id), whole } or null when it has its own
const known = new WeakMap();
export function roofOver(floor, id) {
  const F = floor?._faces; if (!F?.rooms) return null; const m = marks(floor); let k = known.get(F);
  if (!k || k.m !== m || k.walls !== floor.walls || k.rooms !== floor.rooms) { k = { m, walls: floor.walls, rooms: floor.rooms, groups: groupsOf(floor) }; known.set(F, k); } // (a copy of a floor has the same faces, but its own walls and rooms)
  return k.groups.get(id) || null;
}

// How high a room is, up to the ceiling it is under
export const highOver = (floor, room, type) => highOf(type, (room && !room.open && roofOver(floor, room.id)?.host) || room);

const kindIn = (floor, room, type) => (isCaveRoom(floor, room, type) ? 'cave' : type);
// How a room looks, with the ceiling it is under
export function lookOver(floor, room, type) {
  const own = planDesign(kindIn(floor, room, type), room.look), G = room.open ? null : roofOver(floor, room.id); if (!G || G.host === room) return own;
  const over = planDesign(kindIn(floor, G.host, type), G.host.look); for (const k of ROOF_KEYS) own[k] = over[k]; return own;
}
