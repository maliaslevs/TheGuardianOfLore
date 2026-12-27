// Going down from the globe onto a landmass, and back up again. Both views look at
// the same spot of the landmass's own map from the same height, so they can be
// swapped for each other. What is handed over:
//   { id: the landmass, x, y: the spot on its map, share: how much of the map's height fills the view,
//     az: which way the 3D map is turned so north is up, flat: the globe was unrolled, shot: a picture to cover the change }
import { mapPointToLatLng } from '@/lib/globePins';

export const PATCH = 1.2; // a landmass of globe_scale 1 covers this many radians from top to bottom
const wrap = (d) => ((((d % 360) + 540) % 360) - 180);

// Which way the 3D map's camera is turned when north, at this spot, is up.
export function northOn(c, cd, x, y) {
  const at = (px, py) => mapPointToLatLng(c, cd, px, py), step = (c.height || 600) * 0.002, o = at(x, y), a = at(x + step, y), b = at(x, y + step);
  const k = Math.cos((o.lat * Math.PI) / 180), ax = wrap(a.lng - o.lng) * k, ay = a.lat - o.lat, bx = wrap(b.lng - o.lng) * k, by = b.lat - o.lat;
  const det = ax * by - bx * ay; if (!Number.isFinite(det) || Math.abs(det) < 1e-14) return 0;
  return Math.atan2(bx / det, -ax / det); // (the step on the map that leads due north, as a turn)
}

// The same, for a landmass the globe has not drawn yet.
export const northOf = (c, x, y) => northOn(c, { scaleBoost: 1, baseAspect: (c.width || 800) / (c.height || 600) }, x, y);

// What a 3D view shows right now, as a picture that outlives it.
export function takeShot(renderer, scene, camera, ground = '#050810') {
  renderer.render(scene, camera); const from = renderer.domElement, to = document.createElement('canvas'); to.width = from.width; to.height = from.height;
  const g = to.getContext('2d'); if (ground) { g.fillStyle = ground; g.fillRect(0, 0, to.width, to.height); } g.drawImage(from, 0, 0);
  return { canvas: to, height: from.clientHeight, width: from.clientWidth };
}
