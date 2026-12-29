import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { isSettlement } from './places3d';
import { TOWN_M } from './settlement';
import { realHue, realShape } from './realShapes';
import { craftAt } from './craft';
import { inside, layQuay } from '@/lib/life/quay';
import { boatsNow } from '@/lib/life/harbour';

// The harbour of a town on the 3D map: which dock serves it, what that is like for lib/life/quay.js, and its boats as they come and go.
const DEG = Math.PI / 180, REACH = 450; // how far beyond a town's edge its harbour may be, in metres
const deckArea = (b) => (b.model.walk?.decks || []).reduce((n, { poly, open }) => n + (open ? Math.abs(poly.reduce((q, p, i) => { const o = poly[(i + 1) % poly.length]; return q + p[0] * o[1] - o[0] * p[1]; }, 0)) / 2 : 0), 0) * (b.look.size || 1) ** 2;
const isTown = (b) => !b.ghost && b.model.settlement && !b.sunk && isSettlement(b.map), farFrom = (near, t, q) => Math.max(0, Math.hypot(q.x - t.x, q.z - t.z) / near.metre - t.model.extent * 0.5);
const isWet = (near, x, z) => near.heightHere(x, z) < 0.00005 || !!near.inLake(x, z); // (as when one walks there: see streetWalk.js)
const turnOf = (b) => ((b.look.turn || 0) + (b.owner?.look.turn || 0)) * DEG, spot = (b, x, z) => { const a = turnOf(b), c = Math.cos(a), n = Math.sin(a); return [b.x + (x * c - z * n) * b.s, b.z + (x * n + z * c) * b.s]; };
// the water a dock lies in: 'sea', a lake of its own, or '' on dry land
const waterOf = (near, b) => { for (let i = 0; i < 40; i++) { const a = i * 2.4, r = Math.sqrt((i + 0.5) / 40) * 0.62, [x, z] = spot(b, Math.cos(a) * r * b.model.width, Math.sin(a) * r * b.model.depth); if (!isWet(near, x, z)) continue; const l = near.inLake(x, z); return l ? `lake ${Math.round(l.x * 100)} ${Math.round((l.y ?? l.z) * 100)}` : 'sea'; } return ''; };
// the dock that serves this town: the largest within reach that no other town is nearer to → { dock, sea } or null
export function dockOf(near, town) {
  const all = [...near.buildings.all.values()], towns = all.filter(isTown); let best = null, most = 0;
  for (const q of all) { if (q.ghost || !q.model.walk?.decks?.length) continue; const far = farFrom(near, town, q); if (far > REACH || (q.owner && q.owner !== town && q.owner.model.settlement) || (q.owner !== town && towns.some((t) => t !== town && farFrom(near, t, q) < far))) continue; const v = deckArea(q) * (1 - far / (REACH * 2)); if (v > most && waterOf(near, q)) { most = v; best = q; } } return best && { dock: best, sea: waterOf(near, best) };
}
const known = new Map(); // (measuring takes a moment, and is only done again when the dock or the water round it is another)
// → { dock, port, decks, things, sig } or null · back(X, Z): from metres about the town's middle, as it stands on the map, to its own map
export function measure(near, town, back, name) {
  const got = dockOf(near, town); if (!got) return null; const { dock, sea } = got, m = near.metre, own = (x, z) => { const [u, v] = spot(dock, x, z); return back((u - town.x) / m, (v - town.z) / m); }, k = dock.s / town.s, a = turnOf(dock) - (town.look.turn || 0) * DEG;
  const a0 = (town.look.turn || 0) * DEG, c = Math.cos(a0), n = Math.sin(a0), wet = (x, y) => { const X = (x - town.model.middle[0] * TOWN_M) * town.s, Z = (y - town.model.middle[1] * TOWN_M) * town.s; return isWet(near, town.x + X * c - Z * n, town.z + X * n + Z * c); };
  let round = ''; for (let i = 0; i < 48; i++) { const g = i * 2.4, r = 8 + i * 5, [u, v] = spot(dock, Math.cos(g) * r, Math.sin(g) * r); round += !isWet(near, u, v) ? 0 : 1; } const sig = `${dock.id}|${dock.x}|${dock.z}|${town.x}|${town.z}|${a}|${k}|${dock.model.width}|${dock.model.boats?.length}|${round}`, was = known.get(town.map.id); if (was?.sig === sig) { was.dock = dock; return was; }
  const { decks, edges, gates = [], things = [] } = dock.model.walk, dir = (x, z) => [x * Math.cos(a) - z * Math.sin(a), x * Math.sin(a) + z * Math.cos(a)], flat = { decks: decks.map((d) => ({ poly: d.poly.map((p) => own(...p)), open: d.open })), things: things.map(([x, z, r]) => { const [u, v] = own(x, z); return { x: u, y: v, r: r * k }; }) };
  const port = layQuay({ id: dock.id.split('/').at(-1), name: dock.map.shell ? '' : dock.map.name, sea, ...flat, edges: edges.map(([p, q, u, v]) => [...own(p, q), ...own(u, v)]), gates: gates.map(([x, z, u, v]) => [...own(x, z), ...dir(u, v)]), boats: (dock.model.boats || []).map((b, i) => { const [x, y] = own(b.x, b.z); return { i, kind: b.kind, x, y, h: Math.PI / 2 - (b.turn + a), len: b.len * k, beam: b.beam * k }; }), wet, town: town.model.middle.map((q) => q * TOWN_M) });
  const out = { sig, dock, port, wet, ...flat }; known.set(town.map.id, out); return out;
}

const foam = () => { const c = document.createElement('canvas'); c.width = 64; c.height = 128; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, 'rgba(255,255,255,.75)'); g.addColorStop(0.35, 'rgba(255,255,255,.3)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; for (const s of [-1, 1]) { x.beginPath(); x.moveTo(32 + s * 6, 0); x.lineTo(32 + s * 13, 0); x.lineTo(32 + s * 32, 128); x.lineTo(32 + s * 17, 128); x.fill(); } x.globalAlpha = 0.45; x.fillRect(24, 0, 16, 120); return new THREE.CanvasTexture(c); };
// at, turn, scale: as in townworks.js · level(dock): how high its boards and its water are, in metres
export function createHarbourLife({ near, at, turn, scale }) {
  const group = new THREE.Group(), own = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, side: THREE.DoubleSide }), wake = new THREE.MeshBasicMaterial({ map: foam(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }), sheet = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5); let q = null, floor = 0, water = 0; group.name = 'harbour';
  const craft = { ship: null, boat: null }, drop = (k) => { const o = craft[k]; if (!o) return; group.remove(o.set); o.trail.material.dispose(); o.geos.forEach((g) => g.dispose()); craft[k] = null; };
  // a boat of the dock's own, or one that comes here because none is tied up yet
  const made = (kind, len, beam) => { const real = realShape(kind, len, beam, { wet: true }); if (!real) return null; const list = real.list.map(({ part, geo }) => { const g = geo.clone(), n = g.attributes.position.count, c = new THREE.Color(realHue(part, { kind }, 'dock')), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); if (!g.attributes.normal) g.computeVertexNormals(); return g; }), g = mergeGeometries(list); list.forEach((o) => o.dispose()); return [{ part: '', geo: g }]; };
  // where somebody stands in it: the boards under them, looked for from above
  const boards = (geos, len, high) => { const ray = new THREE.Raycaster(), set = new THREE.Group(); geos.forEach((g) => { g.computeBoundingSphere(); set.add(new THREE.Mesh(g, own)); }); let best = null; for (const u of [-0.28, -0.2, -0.12, -0.34, -0.05, 0.05, 0.15]) for (const v of [0.25, 0, -0.25, 0.5]) { ray.set(new THREE.Vector3(u * len, high, v), new THREE.Vector3(0, -1, 0)); const y = ray.intersectObject(set)[0]?.point.y; if (y > -0.25 && y < high - 0.5 && (!best || y < best[1] - 0.12)) best = [u * len, y, v]; } return best || [-0.2 * len, 0.3, 0]; };
  const fit = (k) => {
    const v = q?.port[k]; if (!v) { drop(k); return; } const b = q.dock, sig = `${b.id}|${v.made ? `${v.kind}|${v.len}` : `${v.i}|${b.boatsAt}`}`; if (craft[k]?.sig === sig) return; const list = v.made ? made(v.kind, v.len, v.beam) : b.boats?.[v.i]; if (!list) return; drop(k); const set = new THREE.Group(), geos = list.map((o) => o.geo);
    for (const o of list) { const m = new THREE.Mesh(o.geo, v.made ? own : b.mats[o.part] || own); m.frustumCulled = false; m.receiveShadow = true; set.add(m); } const trail = new THREE.Mesh(sheet, wake.clone()); trail.renderOrder = 3; trail.frustumCulled = false; trail.visible = false; trail.raycast = () => {}; group.add(set); set.add(trail); const size = v.made ? 1 : b.s / near.metre / scale(); craft[k] = { sig, set, geos: v.made ? geos : [], trail, v, size, stand: boards(geos, v.len / size, k === 'ship' ? 3.4 : 2.2), roll: 0 };
  };
  const api = {
    group, get floor() { return floor; }, get port() { return q?.port || null; },
    // the harbour to show, as it was measured, or null · h0: the height the town's metres are counted from, in table units
    show(next) { if (q && q.dock !== next?.dock) near.buildings.sails(q.dock.id, null); q = next && !next.port.cut ? next : null; if (!q) { drop('ship'); drop('boat'); return; } near.buildings.sails(q.dock.id, [q.port.ship, q.port.boat].filter((v) => v && !v.made).map((v) => v.i)); },
    lay(h0) { if (!q) return; const { dock: b } = q; water = ((b.y - h0) * near.flat) / near.metre; floor = water + ((b.model.walk.decks[0].y - b.model.sink) * b.s) / near.metre; },
    // the boards somebody at this spot of the town's map stands on, or null
    deck: (x, y) => { if (!q) return null; for (const d of q.decks) if (d.open && inside(d.poly, x, y)) return floor; return null; }, get water() { return water; },
    // the boats as they are now → whether one is under way
    draw(life, t, dt) {
      if (!q || !life.port) { group.visible = false; return false; } group.visible = true; const now = boatsNow(life); let moves = false;
      for (const k of ['ship', 'boat']) {
        fit(k); const o = craft[k], p = now[k]; if (!o) continue; o.set.visible = !!p; if (!p) { o.now = null; continue; } const [x, z] = at(p.x, p.y), old = o.now, going = old ? Math.hypot(x - old.x, z - old.z) / Math.max(dt, 1e-3) : 0; o.pace = Math.min(6, (o.pace || 0) + (going - (o.pace || 0)) * Math.min(1, dt * 2)); const swing = old && dt ? ((((p.h - old.h + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) - Math.PI) / dt : 0; o.roll += (Math.max(-0.09, Math.min(0.09, swing * 0.5)) - o.roll) * Math.min(1, dt * 1.5); o.now = { x, z, h: p.h };
        const big = k === 'ship', s = scale() * o.size, wave = Math.min(1, 0.35 + p.s / 120), far = big && p.moves ? Math.max(0.02, Math.min(1, p.left / 70)) : 1; o.set.position.set(x, water + Math.sin(t * (big ? 0.7 : 1.15)) * (big ? 0.06 : 0.05) * wave, z); o.set.rotation.set(Math.sin(t * (big ? 0.55 : 0.9) + 1) * (big ? 0.018 : 0.045) * wave + o.roll, p.h - turn() - Math.PI / 2, Math.sin(t * (big ? 0.63 : 1.05)) * (big ? 0.012 : 0.03) * wave, 'YXZ'); o.set.scale.setScalar(s * far);
        const L = o.v.len / o.size, W = o.v.beam / o.size, w = Math.min(1, o.pace / 2.4); const seen = p.moves && !p.astern ? Math.max(0, Math.min(1, (w - 0.08) * 3)) : 0; o.froth = (o.froth || 0) + (seen - (o.froth || 0)) * Math.min(1, dt * 2); o.trail.visible = o.froth > 0.02; o.trail.material.opacity = o.froth; if (o.trail.visible) { o.trail.rotation.y = -Math.PI / 2; o.trail.position.set(L * 0.2, 0.05, 0); o.trail.scale.set(W * 2.6, 1, L * (0.9 + w * 1.6)); } if (p.moves) moves = true; o.set.updateMatrixWorld();
      } return moves;
    },
    // where somebody aboard stands → { x, y, z (metres), face } or null while it is out of sight
    aboard(k) { const o = craft[k]; if (!o?.set.visible || !o.now) return null; const p = new THREE.Vector3(...o.stand).applyMatrix4(o.set.matrix); return { x: p.x, y: p.y, z: p.z, face: o.now.h - turn(), size: o.set.scale.x }; },
    where: (k) => craft[k]?.now || null,
    // the ones in sight, to go aboard
    boats: () => (q && group.visible ? ['ship', 'boat'] : []).filter((k) => craft[k]?.set.visible && craft[k].now).map((k) => { const o = craft[k], own = o.v.made ? null : (q.dock.model.boats || [])[o.v.i]; return craftAt({ set: o.set, b: q.dock, key: own ? (q.dock.map.shell ? own.name : own.id) : `visiting_${k}`, kind: o.v.kind, len: o.v.len / o.size, beam: o.v.beam / o.size, high: own?.high || (k === 'ship' ? 15 : 5) }); }),
    dispose() { if (q) near.buildings.sails(q.dock.id, null); drop('ship'); drop('boat'); own.dispose(); wake.map.dispose(); wake.dispose(); sheet.dispose(); },
  };
  return api;
}
