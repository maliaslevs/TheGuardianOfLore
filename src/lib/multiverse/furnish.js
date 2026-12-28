import * as THREE from 'three';
import { TOWER_DESIGN } from '@/lib/room/design';
import { packShelf, unpackShelf } from '@/lib/models/shelfPack';
import { lookOf } from './looks';

// Furnishing the Akashic Records with the decorating tools of the rooms (see room/decor).
export const HALL_KEY = 'hall'; // under which its paint is kept, as the look of a room is
/** The hall's colours as a room's design, which furniture takes its own from */
export function designOf(look, skin) {
  const L = lookOf(look); return { ...TOWER_DESIGN, walls: L.walls, columns: L.walls, wood: L.wood, floor: L.floor, metal: L.metal, seats: L.carpet, fabric: L.carpet, lights: L.light, accent: L.carpet, dome: L.sky, time: 'night', bright: L.bright, skin: skin && Object.keys(skin).length ? { [HALL_KEY]: skin } : undefined };
}
/** Kept on the account, zipped when there is much of it → { items, skin } · null when it is more than can be kept */
export function openFurniture(kept) { let v = null; try { v = unpackShelf(kept); } catch { /* damaged */ } return { items: Array.isArray(v?.items) ? v.items : [], skin: v?.skin && typeof v.skin === 'object' ? v.skin : {} }; }
export const packFurniture = (items, skin) => packShelf({ items, ...(skin && Object.keys(skin).length ? { skin } : {}) });

/** The hall as plain shapes, for finding where a thing can stand, lie or hang: floors, walls, bookcases, columns, stairs. They are never drawn. */
export function bodiesOf({ S, R, DP, DC, WP, WC, LOW, UP, TOP, high, base, edge, doorAt, caseAt, wall, corners, stairs, G }) {
  const out = [], mat = new THREE.MeshBasicMaterial(), both = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), T = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z), flat = (y) => new THREE.Matrix4().makeRotationX(-Math.PI / 2).setPosition(0, y, 0), add = (g, m, way = mat) => { const o = new THREE.Mesh(g, way); o.applyMatrix4(m); o.updateMatrixWorld(true); out.push(o); return o; };
  add(new THREE.CircleGeometry(R + 0.1, 64), flat(0));
  for (let s = 0; s <= high; s++) {
    const tall = s ? UP : LOW, y = base(s); if (s) { add(new THREE.RingGeometry(edge(s), R + 0.2, 96), flat(y)); add(new THREE.RingGeometry(edge(s), R + 0.2, 96), flat(y - 0.42), both); }
    for (let k = 0; k < S; k++) {
      const d = doorAt(k, s), c = caseAt(k, s); add(new THREE.PlaneGeometry(WP, tall - 3.2), d.clone().multiply(T(0, (tall + 3.2) / 2, 0))); for (const x of [-1, 1]) add(new THREE.BoxGeometry((WP - 1.72) / 2, 3.2, 0.24), d.clone().multiply(T((x * (WP + 1.72)) / 4, 1.6, -0.04)));
      add(new THREE.PlaneGeometry(WC, tall), c.clone().multiply(T(0, tall / 2, 0))); if (s || k !== G) add(new THREE.BoxGeometry(1.8, 3.14, 0.44), c.clone().multiply(T(0, 1.57, 0.22))); else add(new THREE.BoxGeometry(1.75, 3.4, 0.14), c.clone().multiply(T(0, 1.7, 0.07)));
    }
    corners.forEach((a) => add(new THREE.CylinderGeometry(0.24, 0.24, tall, 14), wall(a, R - 0.13, y).multiply(T(0, tall / 2, 0))));
  }
  for (const c of stairs) add(new THREE.CylinderGeometry(1.2, 1.2, c.rise + 0.9, 20), wall(c.a, c.r, c.y).multiply(T(0, (c.rise + 0.9) / 2, 0)));
  add(new THREE.CylinderGeometry(0.4, 0.44, 1.45, 18), T(0, 0.725, 0)); add(new THREE.CylinderGeometry(R, R, 0.1, 48), T(0, TOP + 1.5, 0));
  return out;
}
