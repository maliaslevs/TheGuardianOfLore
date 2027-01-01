import * as THREE from 'three';
import { DECK } from '@/lib/docks';
import { shapesReady } from './realShapes';
import { mapColours, parseLook, planBuilding, usualColours } from './planBuilding';
import { TOWN_COLOURS, TOWN_M, settlementModel } from './settlement';
import { as, bare, chosenParts, createMarks, glassOver, partsIn, partsNamed, recoloured } from './parts';
import { clothOf } from '@/lib/room/decor/bannerCloth';
import { insideOf, isSettlement, placeKind } from './places3d';
import { shellModel } from './biggerInside';
import { outerMats, outerModel, outerOn } from './outerShape';
import { facadeMats, facadeModel, facadeOf, isFacade, isSkin, onFacade } from './facade';
import { ORDER, createSea, mixed } from './seaBasins';
import { PLAIN_YEAR } from './yearLook';
import { groundwork, standing } from './doorSteps';
import { createOutside, madeAt, madeFor } from '@/lib/grain/outside';
import { creased } from '@/lib/room/finer';
import { byDetail, isPlain } from '@/lib/detailSetting';
import { SHORE, openPoints, tidyOpen } from '@/lib/openCoast';
import { MAP_SKY, windowGlass } from '@/lib/grain/glass';
import { grimeMaterial } from '@/lib/grain/grime';

// Floorplans, hamlets, towns, cities and kingdoms standing on the 3D map, always at
// their true size beside the land: they only look bigger as you come nearer. From
// afar the map's pins show where they are.
const models = new Map(); // the same map is worked out once
const FLAG = '#a83240';
// A kingdom's seat: a castle flying its banner, or the banner alone where its own towns already stand.
function kingdomModel(castle, fine = false) {
  const m = castle ? planBuilding(null, 'castle', null, fine) : { geo: {}, width: 7, depth: 7, extent: 7, height: 0, colours: usualColours('castle') };
  const high = castle ? 17 : 11, part = (list) => { const pos = [], col = [], marks = createMarks(); for (const [g, c] of list) { const q = g.index ? g.toNonIndexed() : g, k = new THREE.Color(bare(c)), first = pos.length / 3; pos.push(...q.attributes.position.array); if (c.part) marks.note('it', c, pos, first); for (let i = 0; i < q.attributes.position.count; i++) col.push(k.r, k.g, k.b); } const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); if (marks.of('it')) o.userData.parts = marks.of('it'); if (fine) creased(o); else o.computeVertexNormals(); return o; };
  const cloth = new THREE.PlaneGeometry(6.2, 3.6, fine ? 40 : 10, 1), round = (n) => (fine ? n * 3 : n), p = cloth.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) + 3.1; p.setXYZ(i, x + 0.12, p.getY(i) * (1 - x * 0.03) + high - 2.1 - x * 0.05, Math.sin(x * 1.5) * 0.28 * Math.min(1, x)); }
  const geo = { ...m.geo, flag: part([[cloth, '#ffffff']]), pole: part([[new THREE.CylinderGeometry(0.13, 0.17, high, round(7)).translate(0, high / 2, 0), '#6d4d31'], [new THREE.SphereGeometry(0.32, round(8), round(6)).translate(0, high + 0.2, 0), '#d9b24a'], ...(castle ? [] : [[new THREE.CylinderGeometry(1.7, 2.2, 0.9, round(9)).translate(0, 0.1, 0), as('stone', '#98907f')], [new THREE.CylinderGeometry(1, 1.3, 0.8, round(9)).translate(0, 0.9, 0), as('stone', '#a8a091')]])]) };
  geo.flag.setAttribute('uv', cloth.toNonIndexed().attributes.uv);
  return { ...m, near: fine ? null : () => kingdomModel(castle, true), geo, storeys: [], height: high, sink: 0, colours: { ...m.colours, flag: FLAG }, drawn: true, kingdom: true };
}
const withCastle = (look, kids) => (look.seat ? look.seat === 'castle' : !kids.length);
const wrapped = new Map(); // …and with another shape outside
// a ready-made house: only its outside (and what shows through glass walls), and its door stays shut
const houses = new Map(), houseOf = (map) => { let m = houses.get(map.id); if (m && m.real !== shapesReady()) m = null; if (!m) { m = planBuilding(map.canvas_data, map.building_type); const only = (all) => { const { inside: _in, ...geo } = all; return all.clear || map.airy ? all : geo; }, { near } = m; m = { ...m, front: m.walk?.doors, real: shapesReady(), geo: only(m.geo), near: near && (() => { const q = near(); return { geo: only(q.geo), boats: q.boats }; }), storeys: [], walk: { ...m.walk, doors: [] } }; houses.set(map.id, m); for (const k of houses.keys()) if (k !== map.id && k.startsWith(`shell:${map.shell}:`)) houses.delete(k); } return m; };
const modelOf = (map, look = {}, inside = { kids: [] }, wet = false) => { // wet: a town that lies under the sea
  const outer = placeKind(map) === 'floorplan' && look.outer !== null ? outerOn(look, map.canvas_data) : null; if (outer) { const rest = { ...look, outer: null }, base = modelOf(map, rest, inside), own = isFacade(outer) ? facadeOf(outer) : null; if (isFacade(outer) && !own) return base; /* (as drawn, until it is here) */ const key = `${map.id}|${JSON.stringify(outer)}${own && isPlain() ? '|plain' : ''}`, was = wrapped.get(key), fresh = rest.inner ? map.canvas_data : base; if (was?.of === fresh) return was.m; const m = own ? facadeModel(base, outer, own) : outerModel(base, outer); wrapped.delete(key); wrapped.set(key, { of: fresh, m }); while (wrapped.size > 24) wrapped.delete(wrapped.keys().next().value); return m; }
  const kind = placeKind(map), town = isSettlement(map), spots = town ? inside.kids.map((k) => [k.x, k.y, k.r]) : null, castle = kind === 'kingdom' && withCastle(look, inside.kids);
  const key = kind === 'kingdom' ? `kingdom|${castle}` : town ? `${kind}|${map.id}|${wet ? look.sea || 'auto' : ''}|${map.width}|${map.height}|${map.canvas_data || ''}|${JSON.stringify(spots)}` : `${map.building_type}|${shapesReady()}|${map.canvas_data || ''}`;
  if (map.shell) return houseOf(map);
  if (kind === 'floorplan' && look.inner) return shellModel(look.inner, modelOf(map)); // bigger on the inside: something small stands here
  let m = models.get(key); if (m) { models.delete(key); models.set(key, m); return m; } // (kept in order of use)
  m = kind === 'kingdom' ? kingdomModel(castle) : town ? settlementModel(map, kind, inside.kids, wet ? look.sea || 'auto' : null) : planBuilding(map.canvas_data, map.building_type); models.set(key, m); while (models.size > 60) models.delete(models.keys().next().value); return m;
};
export const plainModel = (map, look = {}) => modelOf(map, { ...look, outer: null }); // a building as drawn, without a shape of its own outside
plainModel.town = (map, inside) => modelOf(map, {}, inside); // a town by itself, with what stands in it (see insideOf)
export const seenModel = (map, look = {}) => (map?.shell && outerOn(look, map.canvas_data) ? modelOf(map, look) : plainModel(map, look)); // …but a ready-made one just as it stands there
// what of a building has a colour to choose: { walls, roof: whether it has any, parts: the usual colours of its woodwork, windows … } (see parts.js)
const hasParts = (map, m) => ({ walls: !!m.geo.walls, roof: !!m.geo.roof, parts: { ...partsIn(m.geo, glassOver(map.building_type, m.sea)) } });
export const partsOf = (map, look = {}) => { const q = hasParts(map, seenModel(map, look)); for (const [k, v] of Object.entries(partsNamed(map.hues))) if (q.parts[k]) q.parts[k] = v; return q; };
export const coloursOf = (map) => (isSettlement(map) ? TOWN_COLOURS : placeKind(map) === 'kingdom' ? { ...usualColours('castle'), flag: FLAG } : map?.shell ? { ...mapColours(map), ...map.hues } : mapColours(map));

// `metre`: table units in a metre; `unit`: table units in one of the map's
//   seaHue(x, z): the colour of the sea there, as it is painted · pools: where the hollows are, for the sea of the whole map
export function createBuildings({ layer, metre, heightHere, waterAt = () => null, sea = 0, unit = 0.03, seaHue = null, waters = null, pools = null, floating = false, year = PLAIN_YEAR }) { // year: the seasons of its scene (see yearLook)
  const deep = floating ? null : createSea({ layer, sea, heightHere, hue: seaHue, pools, waters });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.98, 1.015, 96).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffd166', transparent: true, opacity: 0.95, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, side: THREE.DoubleSide })); ring.visible = false; const rings = []; let marked = [];
  // a ring around each chosen building
  const circle = () => {
    while (rings.length < marked.length) { const c = ring.clone(); c.geometry = ring.geometry.clone(); c.renderOrder = 9; c.frustumCulled = false; layer.add(c); rings.push(c); }
    rings.forEach((c, i) => { const b = all.get(marked[i]); c.visible = !!b && !(b.edge && b.model.settlement); if (!c.visible) return; const r = Math.hypot(b.model.width, b.model.depth) * 0.56 * b.s; c.position.set(b.x, 0, b.z); c.scale.set(r, 1, r); const p = c.geometry.attributes.position, up = (0.4 * b.s) / flat; for (let k = 0; k < p.count; k++) p.setY(k, Math.max(sea, heightHere(b.x + p.getX(k) * r, b.z + p.getZ(k) * r)) + up); p.needsUpdate = true; });
  };
  const all = new Map(); let grow = 1, flat = 1; const tone = (b) => b.band.forEach((m) => { const on = marked.includes(b.id); m.material.color.set(on ? '#ffc53d' : '#fff1c9'); m.visible = on || !(b.model.wallHue || b.model.bare); }); // a town's border, brighter while it is chosen; a wall shows it well enough otherwise, and one without any keeps it to itself
  const scaleOf = (b) => (b.owner?.model.settlement ? scaleOf(b.owner) * b.look.size : metre * (b.model.kingdom ? 1 : b.look.size));
  const turned = (b, x, z) => { const a = (b.look.turn * Math.PI) / 180, c = Math.cos(a), n = Math.sin(a); return [x * c - z * n, x * n + z * c]; };
  // ── under the sea ── a town or the seat of a kingdom whose middle and most of its ground lie in open water stands on the sea bed there; so does a building told to
  const roots = (b) => !b.owner || b.owner.model.kingdom, canSink = (map, look) => !!deep && (isSettlement(map) || placeKind(map) === 'kingdom' || (placeKind(map) === 'floorplan' && look.deep && !map.shell?.startsWith?.('ship') && !['ship', 'dock'].includes(map.building_type)));
  const wetAt = (map, look, x, z, r) => { if (!canSink(map, look) || heightHere(x, z) > sea + 0.00001) return false; let wet = 0; for (let i = 0; i < 12; i++) { const a = i * 0.5236, k = i % 2 ? r : r * 0.5; if (heightHere(x + Math.cos(a) * k, z + Math.sin(a) * k) <= sea + 0.00001) wet++; } return wet > 8; };
  const spread = (b) => (b.model.reach || Math.hypot(b.model.width, b.model.depth) * 0.5) + 6, sunk = (b) => b.sunk || (b.owner && !b.owner.model.kingdom && b.owner.sunk); // (the places of a kingdom each lie as deep as the water is where they are)
  const sink = (b, fresh) => { // its hollow, and how far below the surface it stands
    const flatR = Math.max(24, spread(b), ...b.kids.map((k) => (b.model.settlement ? Math.hypot(k.kid.x - b.model.middle[0], k.kid.y - b.model.middle[1]) * TOWN_M : 0) + k.model.extent * 0.6 + 4)), high = Math.max(b.model.height, ...b.kids.map((k) => k.model.height)); const pads = b.model.settlement ? b.kids.map((k) => [...turned(b, (k.kid.x - b.model.middle[0]) * TOWN_M, (k.kid.y - b.model.middle[1]) * TOWN_M), k.model.extent * 0.62]) : [[0, 0, b.model.extent * 0.62]];
    for (const id of deep.set(b.id, { x: b.x, z: b.z, s: b.s, flatR, depth: Math.max(16, high + 9), vents: b.model.vents, pads }, fresh)) anew(all.get(id));
  };
  const anew = (b) => { if (!b) return; if (b.model.settlement) settle(b); b.kids.forEach((k) => place(k)); if (!b.model.settlement) place(b); }; // the bed under it has changed
  const bedY = (b, dx = 0, dz = 0) => { const q = deep.bed(b.x + dx, b.z + dz); return q ? -(q.deep * q.s) / b.s : 0; }; // in its own metres
  const place = (b, again = false) => {
    if (b.owner) { const o = b.owner, k = b.kid, [dx, dz] = o.model.settlement ? turned(o, (k.x - o.model.middle[0]) * TOWN_M * o.s, (k.y - o.model.middle[1]) * TOWN_M * o.s) : turned(o, k.d[0] * unit * o.look.size, k.d[1] * unit * o.look.size); b.x = o.x + dx; b.z = o.z + dz; }
    const s = scaleOf(b), r = b.model.extent * 0.3 * s; let y = -9, least = 9; for (const [i, j] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) { const h = heightHere(b.x + i * r, b.z + j * r); y = Math.max(y, h); least = Math.min(least, h); if (b.model.settlement) { y = h; break; } }
    if (b.model.walk?.steps && !b.model.outer) for (const d of b.model.front || b.model.walk.doors) for (const [far, under] of [[0.6, 0], [1.6, d.sill || 0]]) { const [dx, dz] = turned(b, (d.x + d.nx * (d.wall + far)) * s, (d.z + d.nz * (d.wall + far)) * s); y = Math.max(y, heightHere(b.x + dx, b.z + dz) - (under * s) / flat); } // (on a slope: no door is in the ground)
    if (b.model.outer?.own) y = Math.max(least, y - (b.model.height * 0.2 * s) / flat) - (0.06 * s) / flat; // (a model of one's own has no footings to reach down a slope: it stands in the ground a little instead)
    if (b.model.walk?.decks) { // a dock: at the water's edge its boards lie at one height over the sea; inland, just clear of the ground
      let wet = null; for (let i = 0; i < 24 && wet === null; i++) { const a = i * 2.4, q = Math.sqrt((i + 0.5) / 24) * 0.5, [dx, dz] = turned(b, Math.cos(a) * q * b.model.width * s, Math.sin(a) * q * b.model.depth * s); wet = heightHere(b.x + dx, b.z + dz) <= sea + 0.0002 ? sea : waterAt(b.x + dx, b.z + dz); } y = wet !== null ? wet : y - ((DECK - 0.4) * s) / flat;
    }
    b.s = s; b.y = Math.max(sea, y); if (b.sunk && (again || !b.dug || b.dug[0] !== b.x || b.dug[1] !== b.z || b.dug[2] !== s)) { b.dug = [b.x, b.z, s]; sink(b, again); }
    if (!b.model.settlement && sunk(b)) { const h = Math.min(...[[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].map(([i, j]) => bedY(b, i * r * 0.8, j * r * 0.8))); b.y = sea + (h * s) / flat; b.base.value = h; }
    b.group.position.set(b.x, b.y - (b.model.sink * s) / flat, b.z); b.group.scale.set(s, s / flat, s); const turn = b.look.turn + (b.owner?.look.turn || 0); b.group.rotation.y = (-turn * Math.PI) / 180; if (b.steps) unlaid(b, turn, again);
    if ((b.model.settlement || b.edge) && stale(b, again)) { if (b.model.settlement) settle(b); if (b.edge) border(b); } b.kids.forEach((k) => place(k, again));
  };
  // ── its steps, and footings on a slope (see doorSteps.js) ── laid once one is near, and again when it or the ground under it has moved
  const STEPS_FROM = 2.4, due = new Set();
  const unlaid = (b, turn, again) => { const was = b.steps.at, now = [b.x, b.z, turn, b.y, b.s / flat]; if (again || !was || now.some((v, i) => (i === 4 ? Math.abs(Math.log(v / was[4])) > 0.01 : v !== was[i]))) { b.steps.turn = turn; b.steps.now = now; due.add(b); } };
  const laySteps = (b) => {
    due.delete(b); const { steps: q } = b, a = (q.turn * Math.PI) / 180, c = Math.cos(a), n = Math.sin(a), up = b.s / flat; q.at = q.now; q.hue = chosenParts(b.look, b.map.hues)?.stone;
    q.work = groundwork(b.model, (x, z) => (Math.max(sea, heightHere(b.x + (x * c - z * n) * b.s, b.z + (x * n + z * c) * b.s)) - b.y) / up + b.model.sink, metre / b.s, q.hue);
    q.mesh.geometry.dispose(); q.mesh.geometry = q.work?.geo || new THREE.BufferGeometry(); q.mesh.visible = !!q.work; if (b.clad && q.work) q.work.geo.setAttribute('made', madeAt(q.work.geo, b.model.walk.steps));
  };
  // has it moved, or been drawn at another size, since it was last laid on the ground?
  const stale = (b, again) => { const was = b.laid, now = [b.x, b.z, b.look.turn, b.s, b.s / flat, b.look.size, b.y]; if (!again && was && now.every((v, i) => (i === 3 || i === 4 ? Math.abs(Math.log(v / was[i])) < 0.03 : i === 6 ? true : v === was[i]))) return false; b.laid = now; return true; };
  // each house of a settlement on its own bit of ground; none in the water
  // A town's wall stays open to the sea, as its border does
  const openWall = (b, dry) => {
    const { spots } = b.model, all2 = (b.model.wallSpots ||= spots.flatMap((q, i) => (q[7] ? [i] : []))); if (!all2.length) return; const run = all2.filter((i) => !spots[i][7].post), open = new Uint8Array(run.length);
    const faces = (i) => { const [x, z] = spots[i], [ox, oz] = spots[i][7]; return [8, 18, 30, 42].some((m) => { const [dx, dz] = turned(b, (x + ox * m) * b.s, (z + oz * m) * b.s); return heightHere(b.x + dx, b.z + dz) <= sea + 0.0002; }); };
    run.forEach((i, k) => { if (!dry[i] || faces(i)) open[k] = 1; }); tidyOpen(open, run.map((i) => spots[i][7].len), 24); run.forEach((i, k) => { if (open[k]) dry[i] = 0; });
    for (const i of all2) { if (!spots[i][7].post || !dry[i]) continue; let best = 9, near = -1; for (const k of run) { const d = Math.hypot(spots[k][0] - spots[i][0], spots[k][1] - spots[i][1]); if (d < best) { best = d; near = k; } } if (near >= 0 ? !dry[near] : faces(i)) dry[i] = 0; }
  };
  const settle = (b) => {
    const { spots } = b.model, up = b.s / flat, lift = new Float32Array(spots.length), dry = new Uint8Array(spots.length);
    const under = (dx, dz) => { const q = deep.bed(b.x + dx, b.z + dz); return q && q.k < 0.93 ? -(q.deep * q.s) / b.s : null; };
    if (b.sunk) spots.forEach(([x, z, r], i) => { let low = 0, any = true; for (const [p, q] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]]) { const h = under(...turned(b, (x + p * 0.7) * b.s, (z + q * 0.7) * b.s)); if (h === null) any = false; else low = Math.min(low, h); } dry[i] = any && low < -4 ? 1 : 0; lift[i] = low - 0.16; });
    else spots.forEach(([x, z, r], i) => { const [dx, dz] = turned(b, x * b.s, z * b.s), h = heightHere(b.x + dx, b.z + dz); let low = h; const e = r * 0.7 * b.s; for (const [p, q] of [[e, 0], [-e, 0], [0, e], [0, -e]]) low = Math.min(low, heightHere(b.x + dx + p, b.z + dz + q)); dry[i] = h > sea + 0.0004 && low > sea - 0.0001 && waterAt(b.x + dx, b.z + dz) === null ? 1 : 0; lift[i] = (h - b.y) / up; });
    if (!b.sunk) openWall(b, dry); b.dry = dry;
    for (const m of b.group.children) { if (!m.userData.own) continue; const { own, from } = m.userData, p = m.geometry.attributes.position, a = p.array; for (let i = 0; i < own.length; i++) { const k = own[i], o = i * 3; if (dry[k]) { a[o] = from[o]; a[o + 1] = from[o + 1] + lift[k]; a[o + 2] = from[o + 2]; } else { a[o] = spots[k][0]; a[o + 1] = -40; a[o + 2] = spots[k][1]; } } p.needsUpdate = true; m.geometry.boundingSphere = null; }
    if (b.ground) { const g = b.ground.geometry, p = g.attributes.position, c = g.attributes.color; for (let i = 0; i < p.count; i++) { const [dx, dz] = turned(b, p.getX(i) * b.s, p.getZ(i) * b.s), h = b.sunk ? under(dx, dz) : heightHere(b.x + dx, b.z + dz); p.setY(i, b.sunk ? (h ?? 0) + 0.12 : (h - b.y) / up + 0.1); c.setW(i, (b.sunk ? h !== null && h < -4 : h > sea + 0.0004 && waterAt(b.x + dx, b.z + dz) === null) ? 1 : 0); } p.needsUpdate = c.needsUpdate = true; g.boundingSphere = null; }
  };
  // a kingdom's border, laid over hill and dale
  const spanOf = (b) => (b.model.settlement ? b.s : unit * b.look.size); // what its border is measured in
  const border = (b) => {
    const town = b.model.settlement, span = spanOf(b), pts = [], line = b.edge.map(([x, y]) => { const [dx, dz] = turned(b, x * span, y * span); return [b.x + dx, b.z + dz]; }), len = line.reduce((n, q, i) => { const f = line[(i + 1) % line.length]; return n + Math.hypot(f[0] - q[0], f[1] - q[1]); }, 0), step = Math.max(town ? 3 * b.s : 0.1, len / 1400);
    line.forEach((q, i) => { const f = line[(i + 1) % line.length], n = Math.max(1, Math.ceil(Math.hypot(f[0] - q[0], f[1] - q[1]) / step)); for (let k = 0; k < n; k++) pts.push([q[0] + ((f[0] - q[0]) * k) / n, q[1] + ((f[1] - q[1]) * k) / n]); });
    let area = 0; pts.forEach((q, i) => { const f = pts[(i + 1) % pts.length]; area += q[0] * f[1] - f[0] * q[1]; }); const inn = area > 0 ? 1 : -1, k = town ? b.s * 9 : Math.max(0.06, grow), over = town ? (0.35 * b.s) / flat : 0.03 * k;
    const open = marked.includes(b.id) || b.sunk ? null : openPoints(pts, (x, z) => heightHere(x, z) <= sea + 0.0002, town ? 40 * b.s : SHORE * unit); // (all of it shows while the place is chosen)
    b.band.forEach((m, w) => { // the line itself, and a soft band inside it
      const N = pts.length, v = new Float32Array((N + 1) * 6), c = new Float32Array((N + 1) * 8), ix = [], [a0, a1] = w ? [0, 0.42 * k] : [-0.05 * k, 0.05 * k];
      for (let i = 0; i <= N; i++) { const q = pts[i % N], p = pts[(i - 1 + N) % N], f = pts[(i + 1) % N], l = Math.hypot(f[0] - p[0], f[1] - p[1]) || 1, nx = (-(f[1] - p[1]) / l) * inn, nz = ((f[0] - p[0]) / l) * inn; [a0, a1].forEach((d, e) => { const x = q[0] + nx * d, z = q[1] + nz * d, o = i * 6 + e * 3, h = heightHere(x, z), wet = h <= sea + 0.0002; v[o] = x; v[o + 1] = Math.max(sea, h) + over; v[o + 2] = z; c.set([1, 1, 1, (w ? (e ? 0 : 0.4) : 0.95) * (open?.[i % N] ? 0 : wet ? 0.35 : 1)], i * 8 + e * 4); }); if (i) { const t = i * 2; ix.push(t - 2, t - 1, t, t, t - 1, t + 1); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(v, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 4)); g.setIndex(ix); m.geometry.dispose(); m.geometry = g;
    });
  };
  // a picture of the person's own on a kingdom's banner, on cloth of the banner's colour
  const arms = (b, hue) => {
    const f = b.mats.flag, src = b.look.arms || '', key = src && `${src} ${hue}`; if (key === (b.arms || '')) { if (f.map) { f.color.set('#ffffff'); f.emissive.set('#ffffff'); } return; } b.arms = key;
    const wearIt = (t) => { f.map?.dispose(); f.map = f.emissiveMap = t; f.color.set(t ? '#ffffff' : hue); f.emissive.set(t ? '#ffffff' : hue); f.emissiveIntensity = t ? 0.22 : 1; if (!t) f.emissive.multiplyScalar(0.22); f.needsUpdate = true; }; if (f.map) wearIt(null); if (!src) return;
    const img = new Image(); img.crossOrigin = 'anonymous'; img.onload = () => { if (b.arms === key && all.get(b.id) === b) wearIt(clothOf(img, 6.2 / 3.6, 'middle', hue)); }; img.onerror = () => console.warn('banner picture not loaded'); img.src = src;
  };
  // ── what it is made of, once one is near enough to see it ──
  const outside = createOutside(), GO_BY_HUE = new Set(['trim', 'inside', 'pole', 'frames']);
  const clad = (b, on = true) => {
    b.clad = on; b.foul.value = b.sunk ? 0 : (b.look.gr ?? 1) * 0.85; if (b.mats.soil) b.mats.soil.visible = on && !b.sunk && !b.ghost && b.foul.value > 0; if (on) outside.start(); const m = b.model, of = on && madeFor(m.kingdom ? 'castle' : b.map.building_type, m.settlement ? null : b.map.shell ? coloursOf(b.map) : m.colours, b.look), town = m.settlement;
    for (const q of b.group.children) {
      const k = q.name, g = b.worn[k]; if (!g) continue; if (!on) { q.geometry.deleteAttribute('made'); continue; }
      const what = k === 'walls' ? (town ? b.look.wm || (b.sunk ? 'sea' : 'town') : of.walls) : k === 'roof' ? (town ? b.look.rm || (b.sunk ? 'sea' : 'town') : of.roof) : k === 'flag' ? 'cloth' : k === 'panes' ? { metal: 'metal', stone: 'stone' }[m.outer?.made] : GO_BY_HUE.has(k) ? (town && b.sunk ? 'sea' : null) : undefined; if (what !== undefined) q.geometry.setAttribute('made', madeAt(g, what, k === 'roof'));
    }
    if (b.steps?.work) { const { geo } = b.steps.work; if (on) geo.setAttribute('made', madeAt(geo, b.model.walk.steps)); else geo.deleteAttribute('made'); }
    if (on && !town) for (const [k, usual] of [['walls', 0.9], ['roof', 0.8]]) { const metal = of[k] === 'metal'; b.mats[k].roughness = metal ? 0.5 : usual; b.mats[k].metalness = metal ? 0.3 : 0; }
  };
  // its woodwork, trim, windows and sails in the colours chosen for them (see parts.js)
  const paintParts = (b) => {
    const { mats, model: m, map: { building_type: type } } = b, want = chosenParts(b.look, b.map.hues), sea = !!(b.sunk && m.sea), over = glassOver(type, sea), usual = want && partsIn(m.geo, over);
    for (const q of b.group.children) { const g = q.name && b.worn[q.name]; if (g?.userData?.parts) q.geometry.setAttribute('color', recoloured(g, want, usual, { over: over[q.name], dim: q.name === 'glass' && type !== 'ship' && !sea ? 0.7 : 1, told: m.settlement })); }
    if (type !== 'ship' && !sea) mats.glass.emissive.set(want?.glass || (type === 'starship' ? '#2f8fd0' : '#ffab4e')); // (what shines out of them at night)
  };
  const paint = (b) => {
    const c = b.map.shell ? coloursOf(b.map) : b.model.colours, { mats } = b; if (b.clad) clad(b); paintParts(b);
    if (b.steps?.work && b.steps.hue !== chosenParts(b.look, b.map.hues)?.stone) due.add(b);
    if (b.model.settlement) { for (const k of ['walls', 'roof']) { const hue = k === 'walls' ? b.look.wall : b.look.roof, m = b.group.children.find((q) => q.name === k); mats[k].color.set(hue || '#ffffff'); if (m) m.geometry.setAttribute('color', hue ? b.worn[k].userData.plain : b.worn[k].attributes.color); } mats.walls.emissive.set(b.look.wall || c.wall).multiplyScalar(0.1); mats.roof.emissive.set(b.look.roof || c.roof).multiplyScalar(0.05); if (b.model.wallHue) mats.trim.emissive.set(b.model.wallHue).multiplyScalar(0.3); /* (its wall, also where the sun is behind it) */ tone(b); return; }
    mats.walls.color.set(b.look.wall || c.wall); mats.roof.color.set(b.look.roof || c.roof); for (const [k, v] of [['walls', 0.13], ['roof', 0.06]]) mats[k].emissive.copy(mats[k].color).multiplyScalar(v); // (walls in the shade keep their colour)
    if (b.model.kingdom) { const hue = b.look.flag || c.flag; mats.flag.color.set(hue); mats.flag.emissive.set(hue).multiplyScalar(0.22); b.band.forEach((m) => m.material.color.set(hue)); arms(b, hue); }
  };
  const lift = (b) => { // look inside: take off everything above a storey
    const ends = b.ends || b.model.storeys, at = b.storey === null || b.storey === undefined ? null : ends[Math.min(b.storey, ends.length - 1)];
    for (const m of b.group.children) if (m.name) m.geometry.setDrawRange(0, at ? at.before[m.name] : Infinity);
    if (b.model.outer) for (const m of b.group.children) if (m.name) { const skin = isSkin(m.name); m.visible = skin ? !at : !!at; if (skin) m.geometry.setDrawRange(0, Infinity); }
    const rooms = b.group.children.find((m) => m.name === 'inside'); if (rooms && b.map.building_type === 'cave' && !b.model.outer) rooms.visible = !!at; // a cave's rooms are under the rock
  };
  const shapeOf = (g) => { const geo = new THREE.BufferGeometry(), a = g.attributes; geo.setAttribute('position', g.userData.own ? a.position.clone() : a.position); for (const k of ['color', 'normal', 'uv', 'yearly']) if (a[k]) geo.setAttribute(k, a[k]); return geo; }, facesOf = (geo) => Object.values(geo).reduce((n, g) => n + g.attributes.position.count / 3, 0);
  // ── near and far ── while the eye is close to a place it wears finer shapes, made when it comes near and dropped again when it leaves
  const NEAR = 170, NEAR_TOWN = 260, MOST_NEAR = 1.4e6, lately = new Map(); // (metres of its own · triangles in all of them) lately: the last few made, in case one turns round
  const finely = (m) => { let q = lately.get(m); if (!q) { q = m.near(); if (facesOf(q.geo) === facesOf(m.geo)) { m.near = null; return null; } /* (nothing in it bends) */ } lately.delete(m); lately.set(m, q); while (lately.size > 6) lately.delete(lately.keys().next().value); return q; };
  const wear = (b, q) => {
    b.worn = q ? q.geo : b.model.geo; b.moored = q?.boats || null; b.ends = q?.storeys || null; b.finely = q ? facesOf(q.geo) : 0;
    for (const m of b.group.children) { const g = m.name && b.worn[m.name]; if (!g) continue; m.geometry.dispose(); m.geometry = shapeOf(g); if (g.attributes.yearly && !b.sunk) m.customDepthMaterial = year.solidShade; if (g.userData.own) Object.assign(m.userData, { own: g.userData.own, from: g.attributes.position.array }); }
    if (b.model.settlement) settle(b); b.clad = !!q; paint(b); lift(b); if (b.away) moor(b);
  };
  // boats of a dock that sail (see harbourLife.js): taken out of its shape, each a shape of its own with its bow along x and the water at 0
  const moor = (b) => {
    const list = b.moored || b.model.boats || []; b.boats = {}; b.boatsAt = (b.boatsAt || 0) + 1;
    for (const m of b.group.children) {
      const g = m.name && b.worn[m.name]; if (!g || !list.some((o) => o.to[m.name] > o.from[m.name])) continue; const src = g.attributes, all = src.position.array.slice();
      for (const i of b.away) { const o = list[i], a = o?.from[m.name], z = o?.to[m.name]; if (!(z > a)) continue; const part = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'color']) part.setAttribute(k, new THREE.BufferAttribute((k === 'color' ? m.geometry.attributes.color : src[k]).array.slice(a * 3, z * 3), 3)); part.applyMatrix4(new THREE.Matrix4().makeRotationY(o.turn).multiply(new THREE.Matrix4().makeTranslation(-o.x, b.model.sink * -1, -o.z))); if (b.clad) part.setAttribute('made', madeAt(part, null, false)); (b.boats[i] ||= []).push({ part: m.name, geo: part }); all.fill(0, a * 3, z * 3); for (let q = a * 3 + 1; q < z * 3; q += 3) all[q] = -40; }
      m.geometry.setAttribute('position', new THREE.BufferAttribute(all, 3)); m.geometry.boundingSphere = null;
    }
  };
  const farOff = (b, x, z, d) => Math.hypot(Math.max(0, Math.hypot(b.x - x, b.z - z) - b.model.extent * 0.5 * b.s), d) / b.s / (b.model.settlement ? NEAR_TOWN : NEAR) / byDetail(1, 1, 1.8); // below 1: near
  // outsides of the person's own that have come in since: whatever wears one is built again
  const come = new Set(), deaf = onFacade((src) => come.add(src)), wears = (b) => come.has(outerOn(b.look, b.map.canvas_data)?.src) || b.kids.some(wears);
  const arrived = () => { const l = [...all.values()].filter((b) => !b.owner && wears(b)); come.clear(); for (const b of l) { api.add(b.id, b.map, b.x, b.z, b.look, { ghost: b.ghost, inside: b.inside }); if (b.storey !== null) { const now = all.get(b.id); now.storey = b.storey; lift(now); } } return l.length > 0; };
  const api = {
    all,
    // which of a dock's boats are drawn by themselves, or null: all lie in it again
    sails(id, away) { const b = all.get(id); if (!b || String(b.away || '') === String(away || '')) return; b.away = away?.length ? away : null; if (b.away) { moor(b); return; } b.boats = null; for (const m of b.group.children) { const g = m.name && b.worn[m.name]; if (g && !g.userData.own) m.geometry.setAttribute('position', g.attributes.position); } },
    // the steps of what is near the eye, a few at a time → whether any were laid
    stepsOf(b) { if (due.has(b)) laySteps(b); }, // at once, for somebody about to stand on them
    steps(x, z, d) { let n = 0; for (const b of due) { if (farOff(b, x, z, d) > STEPS_FROM) continue; laySteps(b); if (++n > 3) break; } return n > 0; },
    // how high one stands there on a building's steps or in its yard, before the hills are flattened, or null on the ground beside them
    standAt(x, z) { let y = null; for (const b of all.values()) { if (!b.steps || b.ghost || Math.hypot(b.x - x, b.z - z) > (b.model.extent + 16) * b.s + 16 * metre) continue; const a = (b.steps.turn * Math.PI) / 180, c = Math.cos(a), n = Math.sin(a), dx = (x - b.x) / b.s, dz = (z - b.z) / b.s, h = standing(b.model, b.steps.work, dx * c + dz * n, -dx * n + dz * c); if (h !== null) y = Math.max(y ?? -9, b.y + ((h - b.model.sink) * b.s) / flat); } return y; },
    // the eye is d from a spot: → whether anything is drawn another way now (at most one place is made finer at a time, as each takes a moment)
    nearer(x, z, d) {
      if (come.size && arrived()) return true; if (isPlain()) return false; let any = outside.ready(), sum = 0; const may = []; for (const b of all.values()) { if (b.ghost) continue; const far = farOff(b, x, z, d); if (b.clad && !b.finely && far > 1.35) clad(b, false); if (!b.model.near) { if (far < 1 && !b.clad) { clad(b); return true; } continue; } if (b.finely && far > 1.35) { wear(b, null); any = true; } else if (b.finely) sum += b.finely; else if (far < 1) may.push([far, b]); }
      if (!may.length) return any; may.sort((p, q) => p[0] - q[0]); for (const [, b] of may) { if (sum + facesOf(b.model.geo) * 2 > MOST_NEAR * byDetail(1, 1, 2.5)) { if (b.clad) continue; clad(b); return true; } const q = finely(b.model); if (q) wear(b, q); else clad(b); return true; } return any;
    },
    // `inside`: what it holds (see insideOf)
    add(id, map, x, z, look, { ghost = false, inside = { kids: [], edge: null }, owner = null, kid = null } = {}) {
      this.remove(id); look = parseLook(look); const [ax, az] = owner?.model.kingdom ? turned(owner, kid.d[0] * unit * owner.look.size, kid.d[1] * unit * owner.look.size) : [0, 0], wet = (!owner || owner.model.kingdom) && wetAt(map, owner?.sunk ? { ...look, deep: true } : look, x + ax, z + az, (isSettlement(map) ? 45 : 14) * metre * look.size), model = modelOf(map, look, inside, wet), group = new THREE.Group(), std = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide, ...(ghost ? { transparent: true, opacity: 0.72 } : {}), ...o }), pick = owner ? owner.id : id;
      const mats = { walls: std(), trim: std(), roof: std({ roughness: 0.8 }), inside: std(), clear: windowGlass({ vertexColors: true, opacity: ghost ? 0.15 : 0.22, sky: MAP_SKY }), glass: map.building_type === 'ship' ? std({ color: '#efe6d2' }) /* (its sails) */ : windowGlass({ solid: true, sky: MAP_SKY, vertexColors: true, ...(map.building_type === 'starship' ? { color: '#5fa3c4', emissive: '#2f8fd0', emissiveIntensity: 0.45 } : { emissive: '#ffab4e', emissiveIntensity: 0.42 }), ...(ghost ? { transparent: true, opacity: 0.72 } : {}) }), ...(model.kingdom ? { flag: std(), pole: std() } : {}), ...(model.outer ? (model.outer.own ? facadeMats : outerMats)(model.outer, ghost ? { transparent: true, opacity: 0.72 } : {}) : {}) };
      if (!wet && !(owner && sunk(owner))) { Object.keys(mats).forEach((k) => { if (['walls', 'trim', 'roof', 'frames'].includes(k) || k.startsWith('own')) year.solid(mats[k]); }); year.glass(mats.glass, map.building_type !== 'starship'); }
      const foul = { value: 0 }; if (model.geo.soil) { mats.soil = grimeMaterial(foul, true); mats.soil.visible = false; }
      const b = { foul, id, map, model, group, mats, look, x, z, storey: null, ghost, owner, kid, kids: [], inside, band: [], worn: model.geo, sunk: wet, base: { value: 0 }, edge: (model.kingdom && !inside.bordered) || model.settlement ? inside.edge : null };
      for (const [k, g] of Object.entries(model.geo)) {
        const own = g.userData.own, m = new THREE.Mesh(shapeOf(g), mats[k]); m.name = k; if (k === 'soil') { m.raycast = () => {}; m.renderOrder = -1; } m.castShadow = !ghost && !['glass', 'clear', 'soil'].includes(k); m.receiveShadow = !ghost; m.frustumCulled = false; m.userData.building = pick; if (g.attributes.yearly && !wet) m.customDepthMaterial = year.solidShade; if (own) Object.assign(m.userData, { own, from: g.attributes.position.array }); group.add(m);
      }
      if (model.settlement) { // the lanes and ponds on its ground, and a sheet to click on between the houses
        const nx = Math.max(28, Math.min(90, Math.round(model.width / 9))), nz = Math.max(4, Math.round((nx * model.depth) / model.width)), g = new THREE.PlaneGeometry(model.width, model.depth, nx, nz).rotateX(-Math.PI / 2); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 4).fill(1), 4));
        const tex = model.ground && new THREE.CanvasTexture(model.ground); if (tex) { tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; } mats.ground = new THREE.MeshStandardMaterial({ map: tex || null, vertexColors: true, transparent: true, opacity: ghost ? 0.7 : 1, visible: !!tex, roughness: 1, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -200 }); if (!wet) year.solid(mats.ground);
        const m = new THREE.Mesh(g, mats.ground); m.receiveShadow = !ghost; m.frustumCulled = false; m.renderOrder = 1; m.userData.building = pick; b.ground = m; group.add(m);
      }
      if (sunk(b)) for (const m of group.children) { const k = m.name || 'lanes', clear = k === 'clear' || !m.name; m.renderOrder = k === 'lanes' ? ORDER.lanes : clear ? ORDER.clear : ORDER.solid; m.castShadow = m.receiveShadow = false; if (clear) Object.assign(m.material, mixed); else m.material.transparent = false; if (k === 'glass' && b.model.sea) { m.material.color.set('#ffffff'); m.material.emissive.set('#000000'); } deep.soak(m.material, b.base, k === 'glass' ? 0.85 : 0); }
      if (!ghost) for (const [k, m] of Object.entries(mats)) if (k.startsWith('own')) continue; else if (!['glass', 'clear', 'ground', 'core', 'shine', 'soil', 'pole', 'flag'].includes(k)) outside.wear(m, foul); else if (k === 'pole' || k === 'flag') outside.wear(m);
      if (b.edge) b.band = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -200, toneMapped: false })); m.frustumCulled = false; m.renderOrder = 2; layer.add(m); return m; });
      if (model.walk?.steps && !model.outer?.own && !sunk(b)) { const m = new THREE.Mesh(new THREE.BufferGeometry(), mats.trim); m.visible = false; m.castShadow = m.receiveShadow = !ghost; m.frustumCulled = false; m.userData.building = pick; group.add(m); b.steps = { mesh: m, work: null }; }
      all.set(id, b); layer.add(group); b.kids = inside.kids.map((k) => this.add(`${id}/${k.id}`, k.map, x, z, k.look, { ghost, owner: b, kid: k, inside: k.inside })); if (model.settlement && !owner) b.kids.forEach((k) => k.group.children.forEach((m) => { m.userData.kid = k.kid.id; })); // (a house of a town can be picked by itself)
      paint(b); if (!owner) { place(b, true); circle(); } lift(b); return b;
    },
    remove(id) { const b = all.get(id); if (!b) return; due.delete(b); b.kids.forEach((k) => this.remove(k.id)); layer.remove(b.group); b.group.children.forEach((m) => m.geometry.dispose()); b.band.forEach((m) => { layer.remove(m); m.geometry.dispose(); m.material.dispose(); }); mats(b); all.delete(id); if (b.sunk) for (const o of deep.remove(id)) anew(all.get(o)); circle(); },
    set(id, { x, z, look, storey }) {
      const b = all.get(id); if (!b) return; if (x !== undefined) { b.x = x; b.z = z; } if (!b.owner && again(b, look ? parseLook(look) : b.look, storey)) return; if (look) { const next = parseLook(look); if ((b.model.kingdom && withCastle(next, b.inside.kids) !== withCastle(b.look, b.inside.kids)) || next.inner !== b.look.inner || (next.sea !== b.look.sea && b.sunk) || JSON.stringify(next.outer) !== JSON.stringify(b.look.outer)) { this.add(id, b.map, b.x, b.z, next, { ghost: b.ghost, inside: b.inside }); const now = all.get(id); now.storey = storey === undefined ? b.storey : storey; lift(now); circle(); return; } b.look = next; paint(b); if (b.away) moor(b); } if (storey !== undefined) { b.storey = storey; lift(b); } place(b); circle();
    },
    mark(ids) { const was = marked; marked = (Array.isArray(ids) ? ids : [ids]).filter(Boolean); circle(); all.forEach((b) => { if (!b.edge) return; if (was.includes(b.id) !== marked.includes(b.id)) border(b); if (b.model.settlement) tone(b); }); },
    // `again`: the ground itself has changed
    // the ground changed between these table positions: whatever stands there is laid on it again, one place at a time
    *settle(r) {
      for (const b of [...all.values()]) {
        if (b.owner) continue; const wide = Math.max(b.model.extent * b.s, ...(b.edge || []).map(([x, y]) => Math.hypot(x, y) * spanOf(b)), ...b.kids.map((k) => Math.hypot(k.x - b.x, k.z - b.z) + k.model.extent * k.s));
        if (b.x + wide < r.x0 || b.x - wide > r.x1 || b.z + wide < r.z0 || b.z - wide > r.z1) continue; place(b, true); yield;
      }
      circle();
    },
    fit(g, f, fresh = false) { grow = g; flat = f; deep?.fit(f); if (fresh) for (const b of [...all.values()]) if (!b.owner) again(b, b.look); all.forEach((b) => { if (!b.owner) place(b, fresh); }); circle(); },
    // room to leave clear of trees, when those are drawn at size g (from afar they are far larger than life)
    room: (b, g) => (b.model.room || Math.hypot(b.model.width, b.model.depth) * (b.model.settlement ? 0.4 : 0.5)) * scaleOf(b) * 1.12 + 0.07 * g,
    top(id) { const b = all.get(id); return b && { x: b.x, y: b.sunk ? sea * flat + 3 * b.s : b.y * flat + (b.model.height + 1.2 - b.model.sink) * b.s, z: b.z }; },
    height(id) { const b = all.get(id); return b ? Math.max(b.model.height, b.model.extent) * b.s : 0; },
    // how near to stand for it to fill a good part of the view
    standOff(id, closest, from) { const b = all.get(id); if (!b) return closest; let d = from; for (; d > closest; d *= 0.94) if ((Math.max(b.model.height, b.model.extent * (b.model.settlement ? 0.7 : 1)) * scaleOf(b)) / d > 0.34) break; return Math.max(closest, d); },
    trueSize(id) { const b = all.get(id); if (!b) return b; const { model: m, look: { size } } = b; const under = !!sunk(b), wetHere = !b.owner && canSink(b.map, { ...b.look, deep: true }) && wetAt(b.map, { ...b.look, deep: true }, b.x, b.z, 14 * metre * size); if (m.kingdom) { const e = b.inside.edge || [], k = (i) => (Math.max(...e.map((q) => q[i])) - Math.min(...e.map((q) => q[i]))) * size; return { across: [k(0), k(1)], storeys: [], drawn: true, castle: withCastle(b.look, b.inside.kids), kids: b.kids.length, seen: hasParts(b.map, m) }; } return { width: m.width * size, depth: m.depth * size, height: m.height * size, storeys: m.storeys, drawn: m.drawn, under, wet: wetHere, bare: !!m.settlement && !m.geo.walls && !m.geo.roof, seen: hasParts(b.map, m), kids: b.kids.length }; },
    sea: deep, sunkAt: (id) => { const b = all.get(id); return !!b && !!sunk(b); }, canSink, // (what lies in open water where nothing may stand)
    meshes: () => [...all.values()].filter((b) => !b.ghost).flatMap((b) => b.group.children),
    dispose() { deaf(); rings.forEach((c) => { layer.remove(c); c.geometry.dispose(); }); ring.geometry.dispose(); ring.material.dispose(); [...all.values()].filter((b) => !b.owner).forEach((b) => this.remove(b.id)); deep?.dispose(); outside.dispose(); },
  };
  // moved from the land into the sea, or back: it is built the other way
  const again = (b, look, storey) => { const wet = wetAt(b.map, look, b.x, b.z, (isSettlement(b.map) ? 45 : 14) * metre * look.size); if (wet === !!b.sunk) return false; api.add(b.id, b.map, b.x, b.z, look, { ghost: b.ghost, inside: b.inside }); if (storey !== undefined || b.storey !== null) { const now = all.get(b.id); now.storey = storey === undefined ? b.storey : storey; lift(now); } return true; };
  const mats = (b) => Object.values(b.mats).forEach((m) => { if (!m.userData.lent) m.map?.dispose(); m.dispose(); });
  return api;
}
// How much ground to level beneath a place, in table units: a little more than it covers.
export const padFor = (map, look, metre, inside) => { const l = parseLook(look), m = modelOf(map, l, inside); return (Math.hypot(m.width, m.depth) * 0.5 * (m.kingdom ? 1 : l.size) + 14) * metre; };
// Everything a pin's place holds, and what those places hold in turn.
export const holdings = (map, pin, o) => { const v = insideOf(map, pin, o); v.kids = v.kids.map((k) => ({ ...k, inside: insideOf(k.map, null, { ...o, here: [], territories: [], depth: 1 }) })); return v; };