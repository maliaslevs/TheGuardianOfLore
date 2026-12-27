import { addRect, addRound, nodeMap } from '@/lib/floorplanGeom';
import { emptyPlan, refreshFloor, serializePlan } from '@/lib/floorplan';
import { planBuilding } from './planBuilding';

// "Bigger on the inside": a building whose floorplan stands on the map as something
// small (a booth, a little tent, a shed). Its door leads into the whole floorplan,
// and coming out of the floorplan's front door brings you back out of the small one.
//   key · label · outline (squares of 1.5 m) · usual colours
export const SHELLS = [
  { key: 'booth', label: 'A tall blue booth', make: (f) => addRect(f, 9, 9, 10, 10), door: 0.65, wall: '#1f3f7a', roof: '#1a3366' },
  { key: 'tent', label: 'A small round tent', make: (f) => addRound(f, 10, 10, 1, 1), door: 0.8, wall: '#c9b48a', roof: '#a8925f' },
  { key: 'shed', label: 'A little garden shed', make: (f) => addRect(f, 9, 9, 11, 10.5), door: 0.7, wall: '#8a6a45', roof: '#5b4a3a' },
  { key: 'hut', label: 'A tiny hut', make: (f) => addRect(f, 9, 9, 10.5, 10.5), door: 0.65, wall: '#d8cbb0', roof: '#8a5a3a' },
];
export const shellOf = (key) => SHELLS.find((s) => s.key === key) || null;

const made = new Map();
// The model of the small outside, whose doors lead to the floorplan's own front door. real: the floorplan's own model
export function shellModel(key, real) {
  const s = shellOf(key); let base = made.get(key);
  if (!base) {
    const p = emptyPlan('house', true), f = p.floors[0]; s.make(f); refreshFloor(f);
    const nodes = nodeMap(f), y = (w) => (nodes.get(w.a).y + nodes.get(w.b).y) / 2, front = [...f.walls].sort((a, b) => y(b) - y(a))[0]; // the south side
    if (front) front.openings = [{ id: 'shell', t: 0.5, width: s.door, kind: 'door' }];
    base = planBuilding(serializePlan(p), 'house'); made.set(key, base);
  }
  const to = real?.walk?.doors?.[0];
  return { ...base, colours: { wall: s.wall, roof: s.roof }, walk: { ...base.walk, doors: base.walk.doors.map((d) => (to ? { ...d, id: to.id, room: to.room, floor: to.floor } : d)) } };
}