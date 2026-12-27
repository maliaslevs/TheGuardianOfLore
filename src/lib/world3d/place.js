import { PATCH } from '@/lib/globeDive';

// Where everything on a planet is, for exploring it in 3D (see planet.js).
//
// The planet: its centre is 0, its radius 1, y points to the north pole and longitude runs as on the globe
// (see mapPointToLatLng). A landmass is a flat map laid against the ball at one point and pressed onto it,
// exactly as the globe does, so both show it in the same place.
//
// What is near is counted from the spot being looked at (the focus), or it would tremble: seen from the
// ground, a planet is so large that whole metres are lost in its numbers.
//   F: the focus, a direction · H: ahead, along the ground there
// and from there: x to the right, y up, z back.
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const mix3 = (a, ka, b, kb) => [a[0] * ka + b[0] * kb, a[1] * ka + b[1] * kb, a[2] * ka + b[2] * kb];
const RAD = Math.PI / 180, clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export const dirOf = (lat, lng) => { const a = lat * RAD, b = lng * RAD; return [Math.cos(a) * Math.cos(b), Math.sin(a), Math.cos(a) * Math.sin(b)]; };
export const latLngOf = (p) => ({ lat: Math.asin(clamp(p[1] / Math.hypot(...p), -1, 1)) / RAD, lng: Math.atan2(p[2], p[0]) / RAD });
// how far apart two directions are, exact for tiny angles too
export const apart = (a, b) => Math.atan2(Math.hypot(...cross(a, b)), dot(a, b));

// north, and what lies to the right of it, at a spot (at a pole any way will do)
export function northAt(F) { const c = Math.hypot(F[0], F[2]); return c < 1e-9 ? [1, 0, 0] : [(-F[1] * F[0]) / c, c, (-F[1] * F[2]) / c]; }
export const rightOf = (F, H) => cross(H, F);
// which way H points: 0 north, a quarter turn to the right of it east on the screen
export const azOf = (F, H) => { const n = northAt(F); return Math.atan2(dot(H, rightOf(F, n)), dot(H, n)); };
export const headTo = (F, az) => { const n = northAt(F); return mix3(n, Math.cos(az), rightOf(F, n), Math.sin(az)); };
// H made level again at F
export const level = (F, H) => { const k = dot(F, H), v = [H[0] - F[0] * k, H[1] - F[1] * k, H[2] - F[2] * k]; return Math.hypot(...v) < 1e-9 ? northAt(F) : norm(v); };

// v turned about an axis (a unit vector)
export function turned(v, axis, angle) { const c = Math.cos(angle), s = Math.sin(angle), k = dot(v, axis) * (2 * Math.sin(angle / 2) ** 2), x = cross(axis, v); return [v[0] * c + x[0] * s + axis[0] * k, v[1] * c + x[1] * s + axis[1] * k, v[2] * c + x[2] * s + axis[2] * k]; }
// the shortest turn that brings `from` to `to`, no further than `most`: v => v turned so
export function turnTo(from, to, most = Infinity) { const x = cross(from, to), s = Math.hypot(...x); if (s < 1e-15) return (v) => v; const axis = [x[0] / s, x[1] / s, x[2] / s], a = Math.min(most, Math.atan2(s, dot(from, to))); return (v) => turned(v, axis, a); }
// a step ahead along the ground (radians): the new F and H
export const ahead = (F, H, by) => { const c = Math.cos(by), s = Math.sin(by); return { F: norm(mix3(F, c, H, s)), H: norm(mix3(H, c, F, -s)) }; };
// after a turn of the ball, the same way is ahead by the compass; by a pole, where the compass spins, it stays as it was turned
export const steady = (F0, H0, F, H) => (Math.abs(F[1]) > 0.985 || Math.abs(F0[1]) > 0.985 ? level(F, H) : headTo(F, azOf(F0, H0)));

export const TABLE = 40; // how wide a landmass is on its own table (see landscape/tableMap)

// Where a landmass lies. cols, rows: of its grid
//   X, C, Z: along its map to the right, up out of the ground at its middle, and down its map · rho: the planet's radius in the units of its table
export function seatOn(map, cols = map.width || 800, rows = map.height || 600) {
  const C = dirOf(map.globe_lat || 0, map.globe_lng || 0), n = northAt(C), r = rightOf(C, n), a = (map.globe_rotation || 0) * RAD, c = Math.cos(a), s = Math.sin(a);
  const X = mix3(r, c, n, s), Z = mix3(r, s, n, -c), tall = PATCH * (map.globe_scale || 0.5), wide = (tall * cols) / rows, rho = TABLE / wide;
  return { X, C, Z, tall, wide, rho, depth: TABLE * (rows / cols), W: map.width || 800, H: map.height || 600, reach: Math.atan(Math.hypot(tall, wide) / 2) };
}
// table position → direction, and back (null on the far side)
export const dirAt = (seat, x, z) => { const a = x / seat.rho, b = z / seat.rho, { X, C, Z } = seat; return norm([C[0] + X[0] * a + Z[0] * b, C[1] + X[1] * a + Z[1] * b, C[2] + X[2] * a + Z[2] * b]); };
export function onSeat(seat, P) { const p = dot(P, seat.C); return p < 0.08 ? null : { x: (dot(P, seat.X) / p) * seat.rho, z: (dot(P, seat.Z) / p) * seat.rho }; }
export const mapOf = (seat, x, z) => [(x / TABLE + 0.5) * seat.W, (z / seat.depth + 0.5) * seat.H];
export const tableOf = (seat, px, py) => ({ x: (px / seat.W - 0.5) * TABLE, z: (py / seat.H - 0.5) * seat.depth });

// All it takes to press a landmass's table onto the planet about the focus (see bend.js, which does the same on the graphics card).
//   even: 0 as on the globe, where a map is squeezed towards its edges; 1 nothing is squeezed about the focus, as suits what is seen from close by
export function bendAt(seat, F, H, even = 0) {
  const p = dot(F, seat.C), qx = dot(F, seat.X) / p, qz = dot(F, seat.Z) / p, n = Math.hypot(1, qx, qz), q = Math.hypot(qx, qz), ux = q > 1e-9 ? qx / q : 1, uz = q > 1e-9 ? qz / q : 0, s = n ** -1.5, k = even / Math.sqrt(n), m = 1 - even;
  const fix = [m + k * (1 + (n - 1) * ux * ux), k * (n - 1) * ux * uz, m + k * (1 + (n - 1) * uz * uz)]; // (it is even about its diagonal)
  // the same ways on the table and on the ball: out from the middle of the map, and across that
  const { X, Z } = seat, out = level(F, [X[0] * ux + Z[0] * uz, X[1] * ux + Z[1] * uz, X[2] * ux + Z[2] * uz]), side = [-X[0] * uz + Z[0] * ux, -X[1] * uz + Z[1] * ux, -X[2] * uz + Z[2] * ux];
  const toTable = (v) => { const a = dot(v, out), b = dot(v, side); return [a * ux - b * uz, a * uz + b * ux]; };
  return { seat, F, H, x: qx * seat.rho, z: qz * seat.rho, qx, qz, n, s, fix, tall: 1 + (s - 1) * even, toTable, ahead: toTable(H) };
}
// A table position as it lies about the focus: [right, up, back], in radii of the planet
export function bent(b, x, y, z) {
  const { seat, qx, qz, n: n0, fix } = b, { rho } = seat, ax = (x - b.x) / rho, az = (z - b.z) / rho, a = fix[0] * ax + fix[1] * az, c = fix[1] * ax + fix[2] * az;
  const n = Math.hypot(1, qx + a, qz + c), d = -(2 * (qx * a + qz * c) + a * a + c * c) / (n * n0 * (n + n0)), h = (y * b.tall) / rho, u = a / n + qx * d + ((qx + a) / n) * h, v = d + h / n, w = c / n + qz * d + ((qz + c) / n) * h;
  const { X, C, Z } = seat; return about(b, [X[0] * u + C[0] * v + Z[0] * w, X[1] * u + C[1] * v + Z[1] * w, X[2] * u + C[2] * v + Z[2] * w]);
}
const about = ({ F, H }, v) => [dot(v, rightOf(F, H)), dot(v, F), -dot(v, H)];
// a direction, `h` above the sea, as it lies about the focus
export const seenFrom = (F, H, P, h = 0) => about({ F, H }, [P[0] * (1 + h) - F[0], P[1] * (1 + h) - F[1], P[2] * (1 + h) - F[2]]);

// Where a ray from `eye` (about the focus) meets the ball `lift` above the sea: a direction, or null
export function meets(F, H, eye, way, lift = 0) {
  const oy = eye[1] - lift, B = eye[0] * way[0] + (1 + eye[1]) * way[1] + eye[2] * way[2], C = eye[0] ** 2 + eye[2] ** 2 + oy * (2 + lift + eye[1]), q = B * B - C; if (q < 0) return null;
  const t = -B - Math.sqrt(q); if (t < 0) return null; const x = eye[0] + way[0] * t, y = 1 + eye[1] + way[1] * t, z = eye[2] + way[2] * t, r = rightOf(F, H);
  return norm([r[0] * x + F[0] * y - H[0] * z, r[1] * x + F[1] * y - H[1] * z, r[2] * x + F[2] * y - H[2] * z]);
}

// How high the land is drawn, in radii of the planet, for its highest peak: from space as high as on the globe, or it would look
// smooth as an egg; on the ground as high as beside the true-size buildings of a map (see flatAt in landscape/closeUp).
export function reliefOf({ radiusKm, peakKm = 8.85, reliefScale = 20, height = 1 }) {
  const near = (16 * (peakKm / 8.85) * height) / radiusKm, space = Math.max(near, Math.min(0.06, (peakKm / radiusKm) * reliefScale * height)), far = 0.35, low = Math.min(far / 2, 1.6 / radiusKm), p = Math.log(near / space) / Math.log(low / far);
  return { space, near, at: (d) => space * clamp(d / far, low / far, 1) ** p };
}
