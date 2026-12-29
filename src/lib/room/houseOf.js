import { roomFaceAt } from '@/lib/floorplanGeom';
import { isLink, linkDirs } from '@/lib/floorplanItems';
import { footOf } from '@/lib/stairs';
import { measureRoom, waysOf } from './planRoom';
import { purposeOf } from './use/uses';

// A whole floorplan as lib/life/indoors.js wants it: its rooms, what one does with the furniture in each, and how they join.
// Places are in metres from the middle of their own room, as in the 3D room. way: { via: the door's or the stairs' id, x, z, nx, nz: into the room }
const NEXT = (plan, floor, to) => plan.floors.filter((f) => (to === 'down' ? f.level < floor.level : f.level > floor.level)).sort((a, b) => (to === 'down' ? b.level - a.level : a.level - b.level))[0] || null;
const purposeOfItem = (it) => { const e = it.d3 || {}, dec = it.kind === 'decor'; if (dec && (!e.k || ['person', 'creature', 'picture', 'label', 'own', 'model'].includes(e.k))) return null; return purposeOf(dec ? { k: e.k } : { k: 'plan', q: it.kind }, {}, it.label || '', [1, 1, 1], false); };
export function houseOf(plan, type) {
  const rooms = [], byId = new Map(), roomAt = (f, x, y) => { const q = f?._faces && roomFaceAt(f._faces, [x, y]); return (q?.roomId && byId.get(q.roomId)) || null; };
  for (const f of plan.floors) for (const r of f.rooms) { if (r.void) continue; const S = measureRoom(plan, f, r.id, type); if (!S) continue; const R = { id: r.id, f: f.id, name: r.name || '', open: !!r.open, size: S.face.area * S.M * S.M, to: [], out: null, pieces: [], S }; rooms.push(R); byId.set(r.id, R); }
  for (const R of rooms) for (const w of waysOf(R.S)) { const [x, z] = w.wall.at(w.u), [nx, nz] = w.wall.normal(w.u), way = { via: w.id, x, z, nx, nz }; if (w.to) { if (byId.has(w.to.id)) R.to.push({ id: w.to.id, ...way }); } else if (!R.out || (w.kind !== 'none' && w.kind !== 'secret' && w.wide > R.wide)) { R.out = way; R.wide = w.wide; } }
  for (const f of plan.floors) for (const it of f.items || []) {
    if (isLink(it)) { const foot = footOf(it), here = roomAt(f, ...foot); if (here) for (const dir of linkDirs(it)) { const there = roomAt(NEXT(plan, f, dir), ...foot); if (!there || there === here) continue; for (const [A, B] of [[here, there], [there, here]]) if (!A.to.some((e) => e.id === B.id)) { const [x, z] = A.S.at(...foot); A.to.push({ id: B.id, via: it.id, x, z, nx: 0, nz: 0 }); } } continue; }
    const R = roomAt(f, it.x, it.y), u = R && purposeOfItem(it); if (!u) continue; const [x, z] = R.S.at(it.x, it.y); R.pieces.push({ id: it.id, q: it.kind === 'decor' ? it.d3.k : it.kind, do: u.do, how: u.how || '', x, z, w: (it.w || 1) * R.S.M, d: (it.h || 1) * R.S.M });
  }
  // a building whose rooms all lie behind another: one goes out by any way there is, or by none
  return { rooms: rooms.map(({ S: _s, wide: _w, ...r }) => r) };
}
