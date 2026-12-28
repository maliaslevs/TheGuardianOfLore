import * as THREE from 'three';
import { openingBase, openingHeights, openingKind } from '@/lib/floorplan';
import { ARC, openingShape, seesThrough } from '@/lib/doors';
import { Builder } from './builder';
import { isOwn, putOf } from './decor';
import { formOf, kitOf } from './controlPlan';
import { themeOf } from './design';
import { boxOf, hits } from './fitOut';
import { woodGrain } from './officeArt';
import { styleFor } from './roomSets';
import { doorGlow } from './portal';
import { Shapes, drawDoorIn } from './planRoom';
import { GLASS_DARK, windowGlass } from '@/lib/grain/glass';

// Doors in a ready-made control room to the rooms that were added to it. The rooms are on a floorplan, where
// one room stands for this one; each door in its walls there becomes a real one here, as near to its place as
// the furniture, windows and columns allow. They are pieces of furniture like the rest, so they can be moved.
//   ways: [{ id, o: the opening on the plan, at: [x, y] on the plan, to: the room behind it }] (see waysFrom in addRoom)
const deg = 180 / Math.PI, ROOM = { side: 0.14, deep: 0.95 }, V = (x, y, z) => new THREE.Vector3(x, y, z);

// where things are here ↔ on the plan. box: the room on the plan [x0, y0, x1, y1]
export function mapper(form, box) {
  const R = form.round || (form.cave && form.cave * 1.12), xs = form.pts ? form.pts.map((p) => p[0]) : [-R, R], zs = form.pts ? form.pts.map((p) => p[1]) : [-R, R], a = [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)], k = [(a[2] - a[0]) / (box[2] - box[0] || 1), (a[3] - a[1]) / (box[3] - box[1] || 1)];
  return { toRoom: ([x, y]) => [a[0] + (x - box[0]) * k[0], a[1] + (y - box[1]) * k[1]], toPlan: ([x, z]) => [box[0] + (x - a[0]) / k[0], box[1] + (z - a[1]) / k[1]] };
}

// Every place along the walls, a little apart: [{ x, z, n: [the way in], wall, s: metres from its middle }]. Not where a door is already.
function along(form, wide) {
  const out = [], half = wide / 2 + ROOM.side, gaps = (w) => form.ways.filter((q) => q[0] === w && !['window', 'slit'].includes(openingBase(q[2]))).map(([, off, kind, more = {}]) => [off, (more.width || openingKind(kind).width) / 2 + 0.05]), clear = (w, s) => !gaps(w).some(([off, r]) => Math.abs(s - off) < r + half);
  if (form.pts) form.pts.forEach((p, i, all) => { const q = all[(i + 1) % all.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]), d = [(q[0] - p[0]) / L, (q[1] - p[1]) / L], n = [-d[1], d[0]]; if (L < half * 2) return; for (let s = -L / 2 + half; s <= L / 2 - half + 1e-6; s += 0.15) if (clear(i, s)) out.push({ x: p[0] + d[0] * (L / 2 + s), z: p[1] + d[1] * (L / 2 + s), n, wall: i, s }); });
  else { const R = form.round || form.cave; for (let i = 0; i < 8; i++) for (let s = -(R * Math.PI) / 8; s <= (R * Math.PI) / 8; s += 0.15) { const a = (i * Math.PI) / 4 + s / R; if (clear(i, s) && [-1, 1].every((k) => clear((i + k + 8) % 8, s - k * ((R * Math.PI) / 4)))) out.push({ x: Math.cos(a) * R, z: Math.sin(a) * R, n: [-Math.cos(a), -Math.sin(a)], wall: i, s }); } }
  return out;
}
const spanOf = (b) => [b.max.x - b.min.x, b.max.z - b.min.z];
const floorBox = (f, p = f.at, face = f.face, k = 1) => { const b = f.box, x = ((b.min.x + b.max.x) / 2) * k, z = ((b.min.z + b.max.z) / 2) * k, c = Math.cos(face), s = Math.sin(face), [w, h] = spanOf(b); return boxOf({ x: p[0] + x * c + z * s, y: p[2] - x * s + z * c, w: w * k, h: h * k, rot: -face * deg }); };
const SPOTS = { ship: [{ x: -2.62, z: 6.5, n: [1, 0], wall: 5, s: 0 }] }; // free walls that are not on the outline: across from the space hatch
const FIXED = /^(way-|stair|steps|landing|ledge|pool|fire|hearth|tub|bed|guide)/;

// The walls as they are built, to look along: feel(x, z, dx, dz, y, far, glass) → how far the first surface is from there, or Infinity.
// Panes of glass only count when asked for, and furniture never does.
const walls = new WeakMap(), CELL = 0.5;
function wallsOf(room) {
  if (walls.has(room.group)) return walls.get(room.group); const cells = new Map(), T = [], m = new THREE.Matrix4(), I = new THREE.Matrix4(), v = [V(0, 0, 0), V(0, 0, 0), V(0, 0, 0)]; room.group.updateMatrixWorld(true);
  const put = (glass) => { const [a, b, c] = v; if (Math.max(a.y, b.y, c.y) < 0.02 || Math.min(a.y, b.y, c.y) > 4.6) return; const n = T.length; T.push([a.x, a.y, a.z, b.x - a.x, b.y - a.y, b.z - a.z, c.x - a.x, c.y - a.y, c.z - a.z, glass]); const x0 = Math.floor(Math.min(a.x, b.x, c.x) / CELL), x1 = Math.floor(Math.max(a.x, b.x, c.x) / CELL), z0 = Math.floor(Math.min(a.z, b.z, c.z) / CELL), z1 = Math.floor(Math.max(a.z, b.z, c.z) / CELL); if ((x1 - x0) * (z1 - z0) > 900) return; for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) { const k = x * 4096 + z; if (!cells.has(k)) cells.set(k, []); cells.get(k).push(n); } };
  const see = (o) => {
    if (!o.visible || o.userData.spare || o.userData.piece || o.userData.station || o.userData.halo) return; for (const c of o.children) see(c); const mat = [].concat(o.material || [])[0], p = o.isMesh && mat?.visible !== false && o.geometry.attributes.position; if (!p) return;
    const glass = !!(mat.transparent || mat.transmission) && !mat.alphaTest, ix = o.geometry.index, many = ix ? ix.count : p.count, copies = o.isInstancedMesh ? o.count : 1; if (many * copies > 1.5e6) return;
    for (let k = 0; k < copies; k++) { m.copy(o.matrixWorld); if (o.isInstancedMesh) { o.getMatrixAt(k, I); m.multiply(I); } for (let i = 0; i + 2 < many; i += 3) { for (let j = 0; j < 3; j++) v[j].fromBufferAttribute(p, ix ? ix.getX(i + j) : i + j).applyMatrix4(m); put(glass); } }
  };
  see(room.group);
  const feel = (x, z, dx, dz, y, far, glass = false) => {
    let best = Infinity, last = null; for (let t = 0; t <= far + CELL; t += CELL * 0.45) { const k = Math.floor((x + dx * t) / CELL) * 4096 + Math.floor((z + dz * t) / CELL); if (k === last) continue; last = k; if (best < t - CELL * 1.5) break;
      for (const n of cells.get(k) || []) { const q = T[n]; if (q[9] && !glass) continue; const [ax, ay, az, ex, ey, ez, fx, fy, fz] = q, px = -dz * fy, py = dz * fx - dx * fz, pz = dx * fy, det = ex * px + ey * py + ez * pz; if (Math.abs(det) < 1e-9) continue; const sx = x - ax, sy = y - ay, sz = z - az, u = (sx * px + sy * py + sz * pz) / det; if (u < -1e-6 || u > 1.000001) continue; const qx = sy * ez - sz * ey, qy = sz * ex - sx * ez, qz = sx * ey - sy * ex, w = (dx * qx + dz * qz) / det; if (w < -1e-6 || u + w > 1.000001) continue; const d = (fx * qx + fy * qy + fz * qz) / det; if (d > 1e-4 && d < best) best = d; } }
    return best <= far ? best : Infinity;
  };
  walls.set(room.group, feel); return feel;
}

// Finds where doors can really stand. Small furniture, and what opens nothing, makes way for one; a bookcase, and whatever was put somewhere by hand, does not.
//   → { every: all places, test(place) → the place against the wall as it is built, or null, cost(place): how much is in its way (Infinity: it can't go there), at(x, z): the place for a door that belongs there }
//   a place that is tested has gap: how uneven the wall is there, and cover: { u0, u1, top } the window it takes the place of
export function finder(room, form, { wide = 1.05, high = 2.1, design = {}, but = '' } = {}) { // but: a thing that is not in the way
  const kit = room.furniture, items = (design.decor?.[design.look]?.items || []).filter(Boolean), hand = new Map(items.filter(isOwn).map((x) => [x.i.slice(4), x])), low = (f) => f.put !== 'flat' && f.at[1] + f.box.min.y < high && !(f.put === 'hang' && f.at[1] + f.box.min.y > 1.9);
  const things = [...kit.all.values()].filter((f) => f.ready && f.id !== but && low(f) && !hand.get(f.id)?.off).map((f) => { const it = hand.get(f.id), put = !!(it?.p || it?.r !== undefined), [w, d] = spanOf(f.box), big = Math.max(w, d) > 1.35 || /^(curtain|drape)/.test(f.id); return { f, box: put ? floorBox(f, it.p || f.at, it.r ?? f.face, it.s || 1) : floorBox(f), light: !put && !FIXED.test(f.id) && Math.max(w, d) < (f.places.length ? 1.35 : 2.7), big, used: f.places.length > 0 }; });
  for (const it of items) if (!isOwn(it) && Array.isArray(it.p) && !['flat', 'hang'].includes(putOf(it)) && it.p[1] < 1.6) things.push({ box: boxOf({ x: it.p[0], y: it.p[2], w: 0.8, h: 0.6, rot: -(it.r || 0) * deg }), light: false });
  room.group.updateMatrixWorld(true); const fixed = (room.blocks || []).filter((c) => !kit.blocks.includes(c)), owned = new Set(things.flatMap((t) => t.f?.places.map((p) => p.at.hit) || [])), uses = [...room.stations.values()].flatMap((s) => (s.places || [s]).filter((p) => p.look && p.hit && !owned.has(p.hit))).map((p) => { p.hit.geometry.computeBoundingBox(); const b = new THREE.Box3().copy(p.hit.geometry.boundingBox).applyMatrix4(p.hit.matrixWorld), m = b.getCenter(V(0, 0, 0)); return { x: m.x, z: m.z, low: b.min.y, r: Math.min(1.6, Math.max(b.max.x - b.min.x, b.max.z - b.min.z) / 2) }; }); // (what is built in: screens, a hatch)
  const feel = wallsOf(room), reach = 1.6, taken = [], front = (q, deep = ROOM.deep) => boxOf({ x: q.x + (q.n[0] * deep) / 2, y: q.z + (q.n[1] * deep) / 2, w: wide + ROOM.side * 2, h: deep, rot: -Math.atan2(q.n[0], q.n[1]) * deg }), every = [...along(form, wide), ...(SPOTS[themeOf(design)] || [])], rough = form.cave ? 1.3 : form.type === 'starship' ? 0.9 : form.round && form.high < 3.1 ? 0.6 : 0.36;
  const panel = (q) => q.cover && boxOf({ x: q.x + q.n[0] * 0.2 + (q.n[1] * (q.cover.u0 + q.cover.u1)) / 2, y: q.z + q.n[1] * 0.2 - (q.n[0] * (q.cover.u0 + q.cover.u1)) / 2, w: q.cover.u1 - q.cover.u0, h: 0.36, rot: -Math.atan2(q.n[0], q.n[1]) * deg }), inWay = (q) => { const b = front(q), c = panel(q); return things.filter((t) => hits(t.box, b) || (c && hits(t.box, c))); };
  const cost = (q) => { if (fixed.some((c) => Math.hypot(c.x - q.x - q.n[0] * 0.6, c.z - q.z - q.n[1] * 0.6) < c.r + 0.35) || uses.some((p) => p.low < high && Math.hypot(p.x - q.x, p.z - q.z) < wide / 2 + p.r + 0.1)) return Infinity; let n = q.cover ? 1.4 : 0; for (const t of inWay(q)) { if (!t.light) return Infinity; n += t.big ? 1.6 : 1; } return n; };
  // how far the wall really is, all over where the door goes: it has to be one wall, without a column or a ledge in the way (or nothing at all, where the room is open)
  const YS = [0.12, 0.4, 0.7, 1, 1.35, 1.7, high, high + 0.25], test = (q, loose = false) => {
    const glass = !!form.glass?.includes(q.wall), at = (u, y, any = glass) => feel(q.x + q.n[0] * reach + q.n[1] * u, q.z + q.n[1] * reach - q.n[0] * u, -q.n[0], -q.n[1], y, reach + 1.6, any), b = front(q); if (taken.some((t) => hits(t, b, 0.1))) return null;
    let lo = Infinity, hi = 0, none = 0, n = 0; const add = (d) => { n += 1; if (d === Infinity) { none += 1; return true; } lo = Math.min(lo, d); hi = Math.max(hi, d); return hi - lo <= rough; }, half = wide / 2 + 0.1;
    for (const y of YS) for (const k of [-1, -0.5, 0, 0.5, 1]) if (!add(at(k * half, y))) return null; for (let y = 0.2; y < high; y += 0.045) for (const k of [-0.9, 0.05, 0.9]) lo = Math.min(lo, at(k * half, y)); if (hi && hi - lo > rough) return null; // (a sill or a rail between them)
    let cover = null; if (none) { // a window, or nothing at all
      if (none === n && YS.every((y) => at(0, y, true) === Infinity)) return { ...q, gap: 0, box: b, open: true }; if (form.cave) return null;
      const whole = (u) => YS.every((y) => at(u, y) < Infinity), edge = (k) => { for (let u = 0.1; u < 1.75; u += 0.1) if (u > half - 0.05 && whole(u * k)) return u * k; return null; }, u0 = edge(-1), u1 = edge(1); if (u0 === null || u1 === null) return null;
      let top = high + 0.3; const holed = (y) => { for (let u = u0; u <= u1; u += 0.15) if (at(u, y) === Infinity) return true; return false; }; while (top < high + 1.5 && holed(top)) top += 0.1; if (top >= high + 1.5) top = high + 0.55;
      for (let y = 0.12; y < top; y += 0.06) for (let u = u0; u <= u1; u += 0.2) { const d = at(u, y); if (d < Infinity) { lo = Math.min(lo, d); hi = Math.max(hi, d); } } if (lo === Infinity || hi - lo > rough + 0.3) return null; cover = { u0: u0 - 0.08, u1: u1 + 0.08, top: top + 0.06 };
    }
    if (lo < reach - 1.1) return null; const off = reach - lo, out = { ...q, x: q.x + q.n[0] * off, z: q.z + q.n[1] * off, gap: hi - lo, box: b, cover }; return cover && !loose && cost(out) === Infinity ? null : out;
  };
  const near = (x, z) => [...every].sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z));
  const F = { every, things, fixed, front, test, cost, inWay, near, take: (q) => taken.push(q.box), at: (x, z) => { // the very place it was given, whatever stands there now; else the nearest that will do
    const list = near(x, z); for (const q of list) { if (Math.hypot(q.x - x, q.z - z) > 0.4) break; const t = test(q, true); if (t) return t; } for (const q of list) { if (cost(q) === Infinity) continue; const t = test(q); if (t && clearing(F, t)) return t; } return null;
  } }; return F;
}

// What stands where a door is to be makes way for it: small things go along the wall, larger ones are put away while the door is there
//   → [[thing, where it goes { p, face }, or null when it is put away]], or null when something can't
function clearing(F, spot) {
  const out = [], boxes = new Map(F.things.map((o) => [o, o.box])); for (const t of F.inWay(spot)) {
    if (!t.light) continue; const { f } = t, d = spanOf(f.box)[1], wall = f.put === 'wall', home = f.at; let to = null, n = 0; boxes.delete(t);
    if (!t.big) for (const q of F.near(home[0], home[2])) { if (Math.hypot(q.x - home[0], q.z - home[2]) > 3.8 || n > 12) break; const face = wall || f.back || t.used ? Math.atan2(q.n[0], q.n[1]) : f.face, off = wall ? 0.004 : d / 2 + 0.08, box = floorBox(f, [q.x + q.n[0] * off, 0, q.z + q.n[1] * off], face); if (hits(box, spot.box, 0.05) || [...boxes.values()].some((o) => hits(o, box))) continue; n += 1; const w = F.test(q); if (!w || w.open) continue; to = { p: [w.x + w.n[0] * off, home[1], w.z + w.n[1] * off], face }; boxes.set(t, floorBox(f, to.p, face)); break; }
    if (!to && t.used) return null; out.push([t, to]);
  } return out;
}
function makeWay(room, F, spot) {
  for (const c of room.group.children) if (c.userData.spare && new THREE.Box3().setFromObject(c).expandByScalar(0.1).containsPoint(V(spot.x, 1, spot.z))) c.visible = false;
  const kit = room.furniture; for (const [t, to] of clearing(F, spot) || []) { const { f } = t; if (to) { f.at = to.p; f.face = to.face; kit.set(f.id, kit.usual(f)); } else { f.blocks.forEach((b) => { b.c.x = 999; b.c.r = 0; }); f.node.removeFromParent(); kit.all.delete(f.id); } }
}

// The door itself, in a frame, facing +z, with its foot in the middle at 0, 0, 0. gap: how uneven the wall behind it is · cover: { u0, u1, top } a window it is in front of, boarded over
function model(o, form, { wide, gap, name, cover, glow }) {
  const v = openingKind(o.kind), base = openingBase(o.kind), [lo, top] = openingHeights({ ...o, lo: 0 }, 1), high = Math.min(o.hi || top, 2.45), g = { ...openingShape(o.kind, { u0: -wide / 2, u1: wide / 2, lo: Math.max(0, lo), hi: high, o }), o, kind: base === 'arch' ? 'door' : base }; g.v = base === 'arch' ? openingKind('door') : v;
  const group = new THREE.Group(), sh = new Shapes(), b = new Builder(), back = 0.06 + gap, mats = {}, arc = (g.form ? g.stops : g.rise ? Array.from({ length: ARC + 1 }, (_, i) => (-Math.cos((i / ARC) * Math.PI) * wide) / 2) : [-wide / 2, wide / 2]).map((u) => [u, g.top(u)]);
  drawDoorIn(b, sh, g, { k: 'w', P: (u, y, z) => [u, y, z + back], N: () => [0, 0, 1], planky: !['manor', 'temple', 'other', 'starship'].includes(form.type), arc, straight: true });
  // the window behind it gives way to panelling
  if (cover) {
    const { u0, u1, top } = cover, W = u1 - u0, mid = (u0 + u1) / 2, z = gap + 0.05, edge = wide / 2 + 0.13, strip = (x, y, w, h) => b.box('w|frame', w, h, z + 0.035, { p: [x, y, (z + 0.035) / 2] }, 0.008), raised = (x0, x1, y0, y1) => { if (x1 - x0 > 0.16 && y1 - y0 > 0.2) b.box('w|board', x1 - x0, y1 - y0, z + 0.022, { p: [(x0 + x1) / 2, (y0 + y1) / 2, (z + 0.022) / 2] }, 0.014); };
    b.box('w|board', W, top, z, { p: [mid, top / 2, z / 2] }, 0.004); strip(mid, top - 0.045, W, 0.09); for (const [x, k] of [[u0, 1], [u1, -1]]) { strip(x + k * 0.045, top / 2, 0.09, top); const [x0, x1] = k > 0 ? [u0, -edge] : [edge, u1]; if (x1 - x0 > 0.1) strip((x0 + x1) / 2, 0.07, x1 - x0, 0.14); const a = x0 + (k > 0 ? 0.15 : 0.07), c = x1 - (k > 0 ? 0.07 : 0.15); raised(a, c, 0.24, 0.95); raised(a, c, 1.05, top - 0.17); }
  }
  // the frame, all along its edge, back to the wall
  const line = g.line.filter(([, y], i, all) => !(i && Math.abs(y - all[i - 1][1]) < 1e-5 && Math.abs(g.line[i][0] - all[i - 1][0]) < 1e-5)), t = 0.11, deep = back + 0.09; for (let i = 0; i < line.length - (g.form ? 0 : 1); i++) { const p = line[i], q = line[(i + 1) % line.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < 1e-3 || (p[1] < 0.02 && q[1] < 0.02)) continue; let n = [-(q[1] - p[1]) / L, (q[0] - p[0]) / L]; const m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; if (n[0] * m[0] + n[1] * (m[1] - high * 0.45) < 0) n = [-n[0], -n[1]]; b.box('w|frame', L + (line.length > 6 ? 0.02 : t * 1.1), t, deep, { p: [m[0] + (n[0] * t) / 2, Math.max(t / 2, m[1] + (n[1] * t) / 2), deep / 2], r: [0, 0, Math.atan2(q[1] - p[1], q[0] - p[0])] }, 0.012); }
  if (g.lo < 0.02) b.box('w|frame', wide + t * 2, 0.025, deep + 0.05, { p: [0, 0.0125, (deep + 0.05) / 2] }, 0.006); if (seesThrough(g.v)) for (let i = 0; i < 16; i++) { const [p, q] = [i, i + 1].map((k) => (k / 16 - 0.5) * wide * 0.995), z = gap + 0.055; sh.quad('w|dim', [p, g.bot(p), z], [q, g.bot(q), z], [q, g.top(q), z], [p, g.top(p), z], [0, 0, 1]); }
  sh.into(b); const grain = woodGrain(6), std = (q) => new THREE.MeshStandardMaterial(q), tiles = {};
  for (const m of Object.keys(b.parts)) { const [part] = m.split('|')[1].split('~'); mats[m] = part === 'glass' ? windowGlass({ opacity: 0.12 }) : part === 'pane' ? windowGlass({ solid: true, emissive: '#ffb765', emissiveIntensity: 0.35 }) : part === 'dim' ? std({ color: '#1a1613', roughness: 1 }) : part === 'iron' ? std({ roughness: 0.45, metalness: 0.7 }) : part === 'brass' || part === 'gold' ? std({ roughness: 0.3, metalness: 0.9 }) : part === 'paper' ? std({ color: '#f3ecda', roughness: 0.95, emissive: '#f3ddb0', emissiveIntensity: 0.3 }) : form.type === 'starship' ? std({ roughness: 0.4, metalness: 0.45 }) : ((tiles[m] = 0.9), std({ map: grain, roughness: 0.6 })); }
  if (form.type === 'starship') for (const [m, mat] of Object.entries(mats)) if (/\|(frame|door|iron|board)/.test(m)) mat.userData.stuff = 'brushed'; // (nothing on a spaceship is hammered)
  // what is behind it, on a small plate above
  const c = document.createElement('canvas'); c.width = 512; c.height = 96; const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; const wide2 = Math.min(0.86, wide * 0.8), plate = new THREE.Mesh(new THREE.PlaneGeometry(wide2, wide2 * 0.1875), std({ map: tex, emissive: '#fff', emissiveMap: tex, emissiveIntensity: 0.25, roughness: 0.6 })); const lean = form.cave ? 0.22 : 0; b.box('w|frame', wide2 + 0.05, wide2 * 0.1875 + 0.05, 0.03 + lean, { p: [0, high + t + 0.13, back + 0.05 + lean / 2] }, 0.008); /* rock leans over it */ mats['w|frame'] ||= std({ roughness: 0.6 }); plate.position.set(0, high + t + 0.13, back + 0.067 + lean);
  const built = b.build(mats, tiles); built.children.forEach((m) => { m.castShadow = m.receiveShadow = true; }); group.add(built, plate); const shine = glow && doorGlow({ top: g.top, bot: g.bot, wide, z: back + 0.1, hue: glow }); if (shine) group.add(shine);
  const paint = (d2, look) => {
    const at = (m, hex, k = 1) => m.color.set(hex).multiplyScalar(k), wood = new THREE.Color(look.trim).lerp(new THREE.Color(look.wood || look.trim), 0.4).getStyle();
    for (const [m, mat] of Object.entries(mats)) { const [part, hue] = m.split('|')[1].split('~'); if (['glass', 'dim', 'paper'].includes(part)) continue; if (hue) { at(mat, hue, 1.1); continue; } if (part === 'iron') at(mat, form.type === 'starship' ? look.wood : '#3a3a3e'); else if (part === 'brass' || part === 'gold') at(mat, look.metal); else if (part === 'pane') at(mat, GLASS_DARK); else if (part === 'board') at(mat, form.type === 'starship' ? look.walls || look.trim : d2.wood || d2.panel || look.trim, 1); else at(mat, part === 'door' ? wood : look.trim, 1.15); }
    const x = c.getContext('2d'), space = form.type === 'starship', bg = space ? '#0b1622' : look.trim, ink = space ? d2.screens || '#7fe3ff' : new THREE.Color(bg).getHSL({}, THREE.SRGBColorSpace).l > 0.5 ? '#221a10' : '#f0dfb6'; x.fillStyle = bg; x.fillRect(0, 0, 512, 96); x.strokeStyle = ink; x.globalAlpha = 0.6; x.lineWidth = 3; x.strokeRect(8, 8, 496, 80); x.globalAlpha = 1; x.fillStyle = ink; x.textAlign = 'center'; x.textBaseline = 'middle'; let size = 46; do { x.font = `600 ${size}px ${d2.font_title || 'Georgia, serif'}`; size -= 3; } while (size > 16 && x.measureText(name).width > 460); x.fillText(name, 256, 50); tex.needsUpdate = true;
  };
  return { group, paint, shine, high: high + 0.35, door: high, deep: deep + 0.05 };
}

// how large a door is here: a little smaller than some are on the plan, so it finds a place
const sizeOf = (o, M) => Math.min(1.5, Math.max(0.8, (o.width || openingKind(o.kind).width / M) * M));
// Adds them. theme: which control room it is · box: this room on the plan · main: the opening that is the door it always had
//   → which of them have a door here: Set of ids
export function addWays(room, ways, { design, box, M, main }) {
  const form = formOf(design, room.bounds), at = mapper(form, box), made = [], here = new Set(), kit = room.furniture, glow = room.stations.get('door')?.halo?.material;
  for (const w of ways) {
    if (w.id === main) { here.add(w.id); continue; } const wide = sizeOf(w.o, M), F = finder(room, form, { wide, high: Math.min(2.2, w.o.hi || 2.2), design }), [x, z] = at.toRoom(w.at); for (const q of made) F.take(q.spot); const spot = F.at(x, z); if (!spot) continue; makeWay(room, F, spot);
    made.push(standDoor(room, form, spot, { id: w.id, o: w.o, wide, name: w.to.name, glow })); here.add(w.id);
  }
  kit.finish(room); paintDoors(room, made);
  return here;
}
function standDoor(room, form, spot, { id: key, o, wide, name, glow, light }) {
    const kit = room.furniture, D = model(o, form, { wide, gap: Math.min(0.7, spot.gap), name: name || 'The next room', cover: spot.cover, glow: light }), id = `way-${key}`, face = Math.atan2(spot.n[0], spot.n[1]), on = (off, y = 0) => V(spot.x + spot.n[0] * off, y, spot.z + spot.n[1] * off); D.group.position.copy(on(-spot.gap)); D.group.rotation.y = face;
    const hit = new THREE.Mesh(new THREE.BoxGeometry(wide + 0.2, D.high, 0.5), new THREE.MeshBasicMaterial({ visible: false })), halo = new THREE.Sprite(glow ? glow.clone() : new THREE.SpriteMaterial({ transparent: true, depthWrite: false })); hit.position.copy(on(0.1, D.high / 2)); hit.rotation.y = face; hit.userData.station = id; halo.position.copy(on(0.2, 1.2)); halo.scale.setScalar(2.2); halo.material.opacity = 0; if (!glow) halo.visible = false;
    kit.start(id, `Door to ${light ? 'the ' : ''}${name || 'the next room'}`, { put: 'stand', face, back: true }); room.group.add(D.group, hit, halo); const s = kit.place(id, { hit, halo, stand: on(1.7), look: on(0, 1.45) }); kit.end(); room.stations.set(id, { ...s, at: s, places: [s] }); return { D, spot, id };
}
const paintDoors = (room, made) => { if (!made.length) return; const { setDesign } = room; room.setDesign = (d) => { setDesign(d); const look = { trim: '#6b4a2c', metal: '#c9a24a', ...formOf(d, room.bounds).look }; for (const q of made) q.D.paint(d, look); }; };

// The door from a universe's control room back to the Akashic Records, the hall with a door for every universe. It is no room
// of the building, so it isn't on the floorplan: it stands where the wall is emptiest, or where it was moved to by hand.
export const RECORDS = 'records';
export function addRecordsDoor(room, { design, name }) {
  const form = formOf(design, room.bounds), [kind, more = {}] = styleFor(kitOf(design), form.type).door, o = { kind, ...more }, high = Math.min(2.2, more.hi || 2.2), home = room.home || { x: 0, z: 0 }; let best = null, F = null, wide = 0;
  const B = room.bounds, within = (q) => { const x = q.x + q.n[0], z = q.z + q.n[1]; return !B || (Math.abs(x) < B.x + 0.3 && z > B.z0 - 0.3 && z < B.z1 + 0.3); }; // (some have a wall further in, which one can't go beyond)
  for (const w of [...new Set([sizeOf(o, 1), 0.95, 0.8])]) {
    wide = w; F = finder(room, form, { design, wide, high }); const before = (q) => { const b = F.front(q, 2.5); return F.things.filter((t) => hits(t.box, b, -0.15)).length + F.fixed.filter((c) => { const dx = c.x - q.x, dz = c.z - q.z, d = dx * q.n[0] + dz * q.n[1]; return d > 0 && d < 2.6 + c.r && Math.abs(dx * q.n[1] - dz * q.n[0]) < wide * 0.4 + c.r; }).length; }; // what one would have to walk round
    const every = F.every.filter((q, i, all) => i % 2 === 0 || i > all.length - 3), list = every.filter(within).map((q) => ({ q, n: F.cost(q) + Math.hypot(q.x - home.x, q.z - home.z) * 0.04 + before(q) * 0.7 })).filter((e) => e.n < Infinity).sort((a, b) => a.n - b.n);
    for (const e of list) { if (best && e.n >= best.n) break; const t = F.test(e.q); if (!t || t.open || !clearing(F, t)) continue; const n = e.n + (t.cover ? 1.4 : 0) + t.gap * 1.5; if (!best || n < best.n) best = { n, t }; } if (best) break;
  }
  if (!best) return false; makeWay(room, F, best.t); const glow = room.stations.get('door')?.halo?.material, made = standDoor(room, form, best.t, { id: RECORDS, o, wide, name, glow, light: '#ffc65a' }); room.furniture.finish(room); paintDoors(room, [made]);
  const { update } = room, time = made.D.shine.material.uniforms.time; room.update = (dt, still) => { update(dt, still); if (!still) time.value += Math.min(dt, 0.1); }; return true;
}
// Coming in by one of them: just inside it, with your back to it
export function comeIn(room, id) {
  const s = room.stations.get(`way-${id}`) || room.stations.get('door'); if (!s?.stand) return; const dx = s.stand.x - s.look.x, dz = s.stand.z - s.look.z; Object.assign(room, { home: { ...room.home, x: s.stand.x, z: s.stand.z, yaw: Math.atan2(-dx, -dz), pitch: 0 } });
}

// The walls of this room on the plan that a room can be added to, now that it is known where a door can stand:
//   sides: from sidesOf (addRoom) → those that will do, each with door: how far along it the door goes (squares from its middle), moves: what makes way for it, window: it takes the place of one
export function sidesWithDoors(room, sides, { design, box, main }) {
  const form = formOf(design, room.bounds), at = mapper(form, box), [kind, more = {}] = styleFor(kitOf(design), form.type).door, full = sizeOf({ kind, width: more.width }, 1), high = Math.min(2.2, more.hi || 2.2), seek = (wide) => { const F = finder(room, form, { design, wide, high, but: `way-${RECORDS}` }); return { F, wide, spots: F.every.map((q) => ({ q, p: at.toPlan([q.x, q.z]), cost: F.cost(q) })).filter((e) => e.cost < Infinity) }; }, tries = [seek(full)]; // (a narrower door, where the usual one is too wide)
  return sides.flatMap((s) => {
    const t = [(s.b[0] - s.a[0]) / s.long, (s.b[1] - s.a[1]) / s.long], u = (p) => (p[0] - s.a[0]) * t[0] + (p[1] - s.a[1]) * t[1], bulge = (s.mid[0] - s.a[0]) * s.n[0] + (s.mid[1] - s.a[1]) * s.n[1], off = (p) => (p[0] - s.a[0]) * s.n[0] + (p[1] - s.a[1]) * s.n[1]; if (main && s.walls.includes(main.wall)) return [{ ...s, door: u(main.at) - s.long / 2 }];
    for (let k = 0; k < (full > 1 ? 2 : 1); k++) { const { F, wide, spots } = (tries[k] ||= seek(0.95)), mine = spots.map((e) => ({ ...e, u: u(e.p), off: off(e.p) })).filter((e) => e.u > 0.3 && e.u < s.long - 0.3 && e.off > -0.75 && e.off < bulge + 0.6).map((e) => ({ ...e, least: e.cost + Math.abs(e.u - s.long / 2) * 0.12 })).sort((a, b) => a.least - b.least); let best = null;
      for (const e of mine) { if (best && e.least >= best.n) break; const t = F.test(e.q), c = t && clearing(F, t), n = c ? F.cost(t) + Math.abs(e.u - s.long / 2) * 0.12 : Infinity; if (n < (best?.n ?? Infinity)) best = { n, e, t, c }; } if (best) return [{ ...s, door: best.e.u - s.long / 2, slim: wide, window: !!best.t.cover, moves: best.c.map(([o, to]) => [o.f.name, !!to]) }]; } return [];
  });
}
