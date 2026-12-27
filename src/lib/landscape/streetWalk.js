import { SKY, skyDome } from './mapSky';
import { skyColours, skyDome as realSky } from '@/lib/skyDome';
import { eyeNow } from '@/lib/room/eye';
import * as THREE from 'three';
import { TOWN_M } from './settlement';
import { TABLE_WIDTH } from './tableMap';
import { DEEP_BLUE } from './seaBasins';

// Walking about on the 3D map at a person's height: between the buildings that
// stand there, round their walls and up to their doors. The map draws the
// ground; this only moves the eye over it.
//   s: the map's scene (camera, scene, built, wake) · on: { door(what | null), enter(what), moved() }
//       crystal(id | null): a teleportation crystal within reach · use(id): it was touched (they stand in s.crystals, see crystals.js)
//   what: { id: the building's on the map, map: its floorplan, name, door: { id, room, floor } or null }
const REACH = 0.34, STRIDE = 2.7, RUN = 3, NEAR = 2.6, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = (k) => k * k * (3 - 2 * k);
const KEYS = { w: [1, 0, 0], arrowup: [1, 0, 0], s: [-1, 0, 0], arrowdown: [-1, 0, 0], a: [0, -1, 0], d: [0, 1, 0], arrowleft: [0, 0, 1], arrowright: [0, 0, -1], ' ': [0, 0, 0, 1], c: [0, 0, 0, -1] }; // (the last ones: up and down, under water)

export function createWalk(s, on, still = false) {
  const { camera, scene } = s, was = { near: camera.near, far: camera.far, fov: camera.fov, order: camera.rotation.order, fog: scene.fog };
  const metre = () => s.built.near.metre, me = { x: 0, z: 0, yaw: 0, pitch: 0 }; let high = null, up = 0, under = false, trip = null, drag = null, fast = false, at = null, gem = null, going = false; const held = new Set();

  // ── the sky, and haze that hides where the land stops ──
  const sky = skyDome({ depthTest: false }); scene.add(sky);
  // …with the sun or moon, clouds and stars in it, once a clock says what time it is (h: see skyAt; null: the usual sky)
  let heaven = null, haze = SKY[0], timed = false; const show = () => { if (heaven) heaven.m.visible = timed && !under; sky.visible = !under && !timed; }, lit = (h) => {
    timed = !!h;
    if (h && !heaven) { const u = skyColours(), m = realSky(u, 1); Object.assign(m.material, { depthTest: false, toneMapped: false }); m.renderOrder = -20; m.frustumCulled = false; m.scale.copy(sky.scale); scene.add(m); heaven = { u, m }; }
    if (h) { const { u } = heaven; u.top.value.set(h.top); u.low.value.set(h.low); u.sun.value.set(h.sun).multiplyScalar(1 - h.night * 0.55); u.dir.value.set(...h.path); u.stars.value = h.stars; u.cover.value = h.cover || 0; }
    show(); haze = h ? h.low : SKY[0]; if (scene.fog?.walk && !under) scene.fog.color.set(haze); s.wake();
  };

  // ── places: metres about a building's middle ↔ the map ──
  const turnOf = (b) => ((b.look.turn + (b.owner?.look.turn || 0)) * Math.PI) / 180;
  const out = (b, x, z) => { const a = turnOf(b), k = Math.cos(a), n = Math.sin(a); return [b.x + (x * k - z * n) * b.s, b.z + (x * n + z * k) * b.s]; };
  const into = (b, x, z) => { const a = turnOf(b), k = Math.cos(a), n = Math.sin(a), dx = (x - b.x) / b.s, dz = (z - b.z) / b.s; return [dx * k + dz * n, -dx * n + dz * k]; };
  const built = () => [...s.built.near.buildings.all.values()].filter((b) => !b.ghost), away = (b) => Math.hypot(b.x - me.x, b.z - me.z) / metre();
  const nameOf = (b) => on.name?.(b) || b.map.name || 'the building', what = (b, door) => ({ id: b.id, map: b.map, name: nameOf(b), door: door || null });
  // where to stand before a door, looking at it (or, having come out, away from it)
  const before = (b, door, far = 2.2) => { const d = door || { x: 0, z: b.model.depth / 2, nx: 0, nz: 1 }, k = metre() / b.s, w = (door?.wall || 0.2) + far * k, [x, z] = out(b, d.x + d.nx * w, d.z + d.nz * w), [tx, tz] = out(b, d.x, d.z); return { x, z, yaw: Math.atan2(-(tx - x), -(tz - z)), pitch: 0 }; };
  const doorsOf = (b) => b.model.walk?.doors || [], nearest = (b, x = me.x, z = me.z) => { const [px, pz] = into(b, x, z); return doorsOf(b).slice().sort((q, r) => Math.hypot(q.x - px, q.z - pz) - Math.hypot(r.x - px, r.z - pz))[0] || null; };

  // ── under the sea: a town down there has a bed to walk on, and water above it to swim in ──
  const deeps = () => s.built.near.buildings.sea, bedAt = (x, z) => { const q = deeps()?.bed(x, z); return q && q.deep * q.s > 0.05 * metre() ? q : null; }; // → { deep (metres), s (table units in one of them) }
  // ── docks: their boards carry you, and end where the water or a drop begins ──
  const inside = (poly, x, y) => poly.reduce((on, [ax, ay], i) => { const [bx, by] = poly[(i + 1) % poly.length]; return (ay > y) !== (by > y) && x < ((bx - ax) * (y - ay)) / (by - ay) + ax ? !on : on; }, false);
  const deckY = (b) => b.y * s.built.near.flat + (b.model.walk.decks[0].y - b.model.sink) * b.s; // how high its boards lie, in table units as they are drawn
  const deckAt = (wx, wz) => { let y = null; for (const b of built()) { if (!b.model.walk?.decks?.length || Math.hypot(b.x - wx, b.z - wz) > b.model.extent * b.s) continue; const [x, z] = into(b, wx, wz); if (b.model.walk.decks.some((d) => inside(d.poly, x, z))) y = Math.max(y ?? -9, deckY(b)); } const way = s.built.near.bridge?.(wx, wz) ?? null; return way === null ? y : Math.max(y ?? -9, way * s.built.near.flat); }; // (a road crosses water on a bridge)
  // an edge can be stepped over where the ground beyond it is about as high as the boards
  const shut = (b, [ax, az, bx, bz]) => { const { near } = s.built, mx = (ax + bx) / 2, mz = (az + bz) / 2, l = Math.hypot(bx - ax, bz - az) || 1, nx = -(bz - az) / l, nz = (bx - ax) / l, k = metre() / b.s, on = b.model.walk.decks.some((d) => inside(d.poly, mx + nx * 0.2, mz + nz * 0.2)) ? -1 : 1, [wx, wz] = out(b, mx + nx * on * 0.7 * k, mz + nz * on * 0.7 * k); return (deckY(b) - near.heightHere(wx, wz) * near.flat) / metre() > 0.95; };
  // walls and houses are solid
  const pushed = () => {
    for (const b of built()) {
      if (away(b) * metre() > b.model.extent * b.s + 40 * metre()) continue; const k = metre() / b.s; let [x, z] = into(b, me.x, me.z), moved = false;
      if (b.model.settlement) { for (const [hx, hz, r, tall] of b.built?.length ? [...b.model.spots, ...b.built] : b.model.spots) { if (up > (tall || 0) * b.s / metre() + 0.3) continue; const d = Math.hypot(x - hx, z - hz), R = r * 0.85 + REACH * k; if (d < R && d > 1e-6) { x = hx + ((x - hx) / d) * R; z = hz + ((z - hz) / d) * R; moved = true; } } } else for (let pass = 0; pass < 2; pass++) for (const [ax, az, bx, bz, h] of b.model.walk?.walls || []) {
        const dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1), px = ax + dx * t, pz = az + dz * t, d = Math.hypot(x - px, z - pz), R = h + REACH * k; if (d < R && d > 1e-6) { x = px + ((x - px) / d) * R; z = pz + ((z - pz) / d) * R; moved = true; }
      }
      if (b.model.walk?.decks?.length) for (let pass = 0; pass < 2; pass++) for (const e of b.model.walk.edges) { const [ax, az, bx, bz] = e, dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1), px = ax + dx * t, pz = az + dz * t, d = Math.hypot(x - px, z - pz), R = 0.1 + REACH * k; if (d < R && d > 1e-6 && shut(b, e)) { x = px + ((x - px) / d) * R; z = pz + ((z - pz) / d) * R; moved = true; } }
      if (moved) [me.x, me.z] = out(b, x, z);
    }
    const clear = s.crystals?.pushed(me.x, me.z); if (clear) Object.assign(me, clear); const round = s.landforms?.group.visible && s.landforms.pushed(me.x, me.z); if (round) Object.assign(me, round);
  };
  const wading = () => (s.built.near.heightHere(me.x, me.z) < 0.00005 || !!s.built.near.inLake(me.x, me.z)) && deckAt(me.x, me.z) === null && !under; // in the sea: dry land is always drawn higher than this
  // ── caves: the ground is not always the top of the hill ── foot: how high one stands (before the hills are flattened), null for on top
  let foot = null, roof = Infinity; const CLIMB = 1.1, TALL = 1.3, per = () => metre() / s.built.near.flat, holes = () => s.built.near.caves; // (metres one can step up, and stoop to)
  const roofed = () => foot !== null && Number.isFinite(roof) && holes().any;
  // → can one stand at x, z, coming from here?
  const footing = (x, z) => { if (!holes().any) { foot = null; roof = Infinity; return true; } const c = holes(), was = foot ?? s.built.near.heightHere(me.x, me.z), at = c.stand(x, z, was, CLIMB * per(), TALL * per()); if (at) { [foot, roof] = at; return true; } if (roofed()) return false; foot = null; roof = Infinity; return true; }; // (out in the open any slope can be climbed)
  const moveTo = (x, z) => { const ox = me.x, oz = me.z; for (const [a, b] of [[x, z], [x, oz], [ox, z]]) if (footing(a, b)) { me.x = a; me.z = b; return a === x && b === z; } return false; };
  const step = (f, r) => { const m = metre() * (wading() ? 0.6 : under ? 0.85 : 1), n = Math.max(1, Math.ceil(Math.hypot(f, r) / 0.2)); for (let i = 0; i < n; i++) { moveTo(me.x + ((-Math.sin(me.yaw) * f + Math.cos(me.yaw) * r) / n) * m, me.z + ((-Math.cos(me.yaw) * f - Math.sin(me.yaw) * r) / n) * m); if (!roofed()) pushed(); } const W = TABLE_WIDTH / 2 - metre() * 5, D = s.built.depth / 2 - metre() * 5; me.x = clamp(me.x, -W, W); me.z = clamp(me.z, -D, D); s.wake(); };

  // how far the camera can go back from you: up to the walls of a building, the ground, or the rock of a cave
  const A3 = new THREE.Vector3(); let follower = null, behind = true;
  const clear = (from, dir, far) => {
    const m = metre(), { near } = s.built; let best = far; const ex = from.x + dir.x * far, ez = from.z + dir.z * far, cross = (ax, az, bx, bz, R) => { // where the way there comes within R of a wall, if it does
      const ux = ex - from.x, uz = ez - from.z, vx = bx - ax, vz = bz - az, l = Math.hypot(vx, vz) || 1e-9, D = (ux * vz - uz * vx) / l, d0 = ((from.x - ax) * vz - (from.z - az) * vx) / l; if (Math.abs(D) < 1e-9) return; const side = Math.sign(d0) || 1, t = (side * R - d0) / D; if (t < 0 || t > 1 || Math.abs(d0) < R) return; const px = from.x + ux * t - ax, pz = from.z + uz * t - az, k = (px * vx + pz * vz) / (l * l); if (k > -0.02 && k < 1.02) best = Math.min(best, t * far); };
    if (!roofed()) for (const b of built()) { if (away(b) * m > b.model.extent * b.s + 6 * m) continue; const top = b.y * near.flat + ((b.model.height || 9) - (b.model.sink || 0)) * b.s; if (from.y + dir.y * far > top && from.y > top) continue; if (b.model.settlement) { for (const [hx, hz, r, tall] of b.built?.length ? [...b.model.spots, ...b.built] : b.model.spots) { const [x, z] = out(b, hx, hz), R = r * b.s, cx = x - from.x, cz = z - from.z, l = Math.hypot(dir.x, dir.z) || 1, along = (cx * dir.x + cz * dir.z) / l, off = Math.abs(cx * dir.z - cz * dir.x) / l; if (tall && from.y > b.y * near.flat + tall * b.s) continue; if (off < R && along > 0) best = Math.min(best, Math.max(0, along - Math.sqrt(R * R - off * off)) / l); } } else for (const [ax, az, bx, bz, h] of b.model.walk?.walls || []) cross(...out(b, ax, az), ...out(b, bx, bz), h * b.s); }
    const c = near.caves; for (let i = 1; i <= 8; i++) { const d = (best * i) / 8; A3.copy(from).addScaledVector(dir, d); const at = roofed() ? c.stand(A3.x, A3.z, foot, CLIMB * per(), 0.4 * per()) : null, sunk = !at && from.y < 0 ? bedAt(A3.x, A3.z) : null, low = (sunk ? -sunk.deep * sunk.s : (roofed() ? at?.[0] ?? Infinity : near.heightHere(A3.x, A3.z)) * near.flat) + 0.2 * m; if (A3.y < low || (at && A3.y > at[1] * near.flat - 0.2 * m)) { best = (best * (i - 1)) / 8; break; } }
    return best;
  };

  // on a dock with water all round one stands on its boards
  const aboard = (b) => { const d = b.model.walk.decks.slice().sort((p, q) => q.poly.length - p.poly.length)[0].poly, [x, z] = d.reduce((p, q) => [p[0] + q[0] / d.length, p[1] + q[1] / d.length], [0, 0]); [me.x, me.z] = out(b, x, z); };
  const enter = (w) => { if (going || !w) return; going = true; held.clear(); on.enter(w); };
  // the door in front of you
  const look = (pushing) => {
    let best = null; for (const b of built()) { if (b.model.settlement || b.model.kingdom || away(b) * metre() > b.model.extent * b.s + 6 * metre()) continue; const k = metre() / b.s, [x, z] = into(b, me.x, me.z), a = turnOf(b); for (const d of doorsOf(b)) { const t = ((x - d.x) * d.nx + (z - d.z) * d.nz - d.wall) / k, off = Math.abs((x - d.x) * d.nz - (z - d.z) * d.nx) / k - d.wide / k / 2, wx = d.nx * Math.cos(a) - d.nz * Math.sin(a), wz = d.nx * Math.sin(a) + d.nz * Math.cos(a), facing = wx * Math.sin(me.yaw) + wz * Math.cos(me.yaw); if (t > -0.6 && t < NEAR && off < 0.7 && facing > 0.2 && (!best || t < best.t)) best = { t, off, facing, b, d }; } }
    const key = best ? `${best.b.id}|${best.d.id}` : ''; if (key !== (at?.key || '')) { at = best && { key, ...what(best.b, best.d) }; on.door(at); }
    const near = (!best && s.crystals?.touching(me.x, me.z)) || null; if (near !== gem) { gem = near; on.crystal?.(gem); }
    if (best && pushing && best.t < 0.75 && best.off < 0.1 && best.facing > 0.45) enter(at);
  };

  const go = (to, ms, then) => { let turn = (to.yaw - me.yaw) % (Math.PI * 2); if (turn > Math.PI) turn -= Math.PI * 2; if (turn < -Math.PI) turn += Math.PI * 2; if (still) { Object.assign(me, to); s.wake(); then?.(); return; } trip = { a: { ...me }, b: { ...to, yaw: me.yaw + turn }, t: 0, ms, then }; s.wake(); };
  const api = {
    me, state: () => ({ ...me, at: at?.key || null, metre: metre(), trip: !!trip }), get at() { return at; },
    // stand in the open somewhere, before a building's door, or outside the one just left
    stand(x, z, yaw = 0, y = null) { Object.assign(me, { x, z, yaw, pitch: 0 }); high = null; up = 0; foot = null; roof = Infinity; if (y !== null && holes().any) [foot, roof] = holes().stand(x, z, y, CLIMB * per(), TALL * per()) || [null, Infinity]; if (!roofed()) pushed(); s.wake(); },
    // just arrived somewhere: once the trees there stand, step clear of them and turn to the most open view. → is it done?
    settle(from) {
      if (Math.hypot(me.x - from.x, me.z - from.z) > 1e-9 || me.yaw !== from.yaw || me.pitch || trip || held.size) return true; const m = metre(), N = s.built.near;
      if (bedAt(me.x, me.z)) return true; if (!from.ashore && N.waterAt(me.x, me.z) !== null) { from.ashore = true; for (let r = 15; r < 6000; r *= 1.12) for (let i = 0; i < 24; i++) { const x = from.x + Math.cos(i * 0.2618) * r * m, z = from.z + Math.sin(i * 0.2618) * r * m; if (N.heightHere(x, z) > 0.0006 && !N.inLake(x, z)) { me.x = from.x = x; me.z = from.z = z; high = null; pushed(); from.x = me.x; from.z = me.z; s.wake(); return false; } } } // in the sea: the nearest shore
      const trees = N.treesNear(from.x, from.z, 160 * m); if (!trees) return false;
      const free = (x, z) => Math.min(30 * m, ...trees.map((t) => Math.hypot(t.x - x, t.z - z) - t.r)), dry = (x, z) => N.waterAt(x, z) === null; let best = { x: me.x, z: me.z, f: free(me.x, me.z) };
      for (let i = 1; i < 140 && best.f < 3 * m; i++) { const a = i * 2.4, r = Math.sqrt(i) * 3.4 * m; me.x = from.x + Math.cos(a) * r; me.z = from.z + Math.sin(a) * r; pushed(); const f = free(me.x, me.z); if (f > best.f && dry(me.x, me.z)) best = { x: me.x, z: me.z, f }; }
      me.x = best.x; me.z = best.z; const here = N.heightHere(me.x, me.z); let view = null;
      for (let i = 0; i < 24; i++) { const yaw = (i / 24) * Math.PI * 2, dx = -Math.sin(yaw), dz = -Math.cos(yaw); let open = 150, climb = 0, fall = 0; for (const t of trees) { const ux = t.x - me.x, uz = t.z - me.z, along = ux * dx + uz * dz; if (along > 0 && Math.abs(ux * dz - uz * dx) < t.r + along * 0.12) open = Math.min(open, along / m); } for (const d of [15, 40, 100, 300, 900]) { const up = ((N.heightHere(me.x + dx * d * m, me.z + dz * d * m) - here) * N.flat) / (d * m); climb = Math.max(climb, up); fall -= up / 5; } const score = open / 150 - climb * 1.2 + Math.min(1, fall); /* rather down over the land than up a slope */ if (!view || score > view.score) view = { yaw, score }; }
      me.yaw = view.yaw; high = null; s.wake(); return true;
    },
    // somewhere in a settlement: x, y on its own map; a building of its own there is come to by its door. → in the open?
    standIn(id, x, y) { const b = s.built.near.buildings.all.get(id), mid = b?.model.middle; if (!mid) { api.standBy(id); return false; } const kid = built().find((q) => q.owner === b && Math.hypot(q.kid.x - x, q.kid.y - y) < 0.5); if (kid) { api.standBy(kid.id); return false; } const [wx, wz] = out(b, (x - mid[0]) * TOWN_M, (y - mid[1]) * TOWN_M); api.stand(wx, wz, 0); return true; },
    standBy(id, doorId = null, leaving = false) { const b = s.built.near.buildings.all.get(id); if (!b) return false; const d = doorsOf(b).find((q) => q.id === doorId) || nearest(b, b.x, b.z + b.s * b.model.extent) || null, q = before(b, d, leaving ? 1.7 : 5); Object.assign(me, q); up = 0; foot = null; roof = Infinity; if (b.model.walk?.decks?.length && deckAt(q.x, q.z) === null && s.built.near.waterAt(q.x, q.z) !== null) aboard(b); if (leaving) me.yaw += Math.PI; high = null; if (!leaving) pushed(); s.wake(); return true; },
    toCrystal(id) { const q = s.crystals?.before(id, me); if (!q) return; const m = metre(), dist = Math.hypot(q.x - me.x, q.z - me.z) / m; if (dist > 160) { foot = null; roof = Infinity; const k = 70 / dist; me.x = q.x + (me.x - q.x) * k; me.z = q.z + (me.z - q.z) * k; high = null; } go({ x: q.x, z: q.z, yaw: q.yaw, pitch: 0 }, clamp(Math.min(dist, 160) * 60, 400, 4200)); },
    // walk to a building; from far away, most of the way is skipped
    walkTo(id, then) {
      const b = s.built.near.buildings.all.get(id); if (!b) return; const d = nearest(b), to = before(b, d), m = metre(), dist = Math.hypot(to.x - me.x, to.z - me.z) / m;
      if (dist > 160) { foot = null; roof = Infinity; const k = 70 / dist; me.x = to.x + (me.x - to.x) * k; me.z = to.z + (me.z - to.z) * k; high = null; }
      go(to, clamp(Math.min(dist, 160) * 60, 500, 4200), then);
    },
    list: () => built().filter((b) => !b.map.shell && !(b.model.kingdom && !b.model.storeys?.length && b.kids.length)).map((b) => ({ id: b.id, name: nameOf(b), far: away(b), kind: b.model.settlement ? 'town' : b.model.kingdom ? 'kingdom' : 'building' })).sort((q, r) => q.far - r.far),
    down(e) { if (e.button) return; drag = { id: e.pointerId, x: e.clientX, y: e.clientY, far: 0 }; s.renderer.domElement.setPointerCapture?.(e.pointerId); },
    move(e) { if (!drag || drag.id !== e.pointerId) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.far += Math.abs(dx) + Math.abs(dy); drag.x = e.clientX; drag.y = e.clientY; if (drag.far < 7) return; trip = null; me.yaw += dx * 0.0032; me.pitch = clamp(me.pitch + dy * 0.0028, -1.1, 1.2); s.wake(); },
    // a click: into the door you are at, over to a building, or across the ground
    up(e) {
      const d = drag; drag = null; if (!d || d.far >= 7 || e.type === 'pointercancel') return; if (s.folk?.click(e)) return; const touched = s.gemHit?.(e); if (touched) { if (touched === gem) on.use?.(gem); else api.toCrystal(touched); return; } const id = s.hit(e), all = s.built.near.buildings.all;
      if (id) { let b = all.get(id); if (at && (at.id === id || at.id.startsWith(`${id}/`))) { enter(at); return; } if (b.kids.length) { const hit = s.lastHit; b = b.kids.slice().sort((q, r) => Math.hypot(q.x - hit.x, q.z - hit.z) - Math.hypot(r.x - hit.x, r.z - hit.z))[0]; } if (b.model.walk) { api.walkTo(b.id); return; } }
      const g = s.ground(e); if (!g) return; const far = Math.hypot(g.point.x - me.x, g.point.z - me.z) / metre(), k = Math.min(1, 60 / far); go({ x: me.x + (g.point.x - me.x) * k, z: me.z + (g.point.z - me.z) * k, yaw: Math.atan2(-(g.point.x - me.x), -(g.point.z - me.z)), pitch: 0 }, clamp(far * k * 170, 400, 4500));
    },
    wheel(e) { e.preventDefault(); trip = null; step((e.shiftKey ? RUN : 1) * clamp(-(e.deltaY || e.deltaX) * 0.006, -1, 1), 0); },
    key(e) { fast = e.shiftKey; const k = e.key.toLowerCase(); if ((k === 'e' || k === 'enter') && at && !e.repeat) { if (k === 'enter' && e.target?.closest?.('button, a')) return false; enter(at); return true; } if (k === 'e' && gem && !e.repeat) { on.use?.(gem); return true; } if (!KEYS[k]) return false; held.add(k); trip = null; s.wake(); return true; },
    keyup(e) { fast = e.shiftKey; held.delete(e.key.toLowerCase()); }, letGo() { held.clear(); fast = false; },
    free() { going = false; },
    north() { go({ ...me, yaw: 0 }, 500); },
    // → how far the ground should be drawn for: like looking from this many table units away
    update(dt) {
      const m = metre(); let pushing = false;
      if (trip) { const t = trip; t.t += dt * 1000; const k = ease(Math.min(1, t.t / t.ms)); for (const q of ['yaw', 'pitch']) me[q] = t.a[q] + (t.b[q] - t.a[q]) * k; const tx = t.a.x + (t.b.x - t.a.x) * k, tz = t.a.z + (t.b.z - t.a.z) * k; let free = true; if (holes().any) { const n = Math.min(60, Math.max(1, Math.ceil(Math.hypot(tx - me.x, tz - me.z) / m / 0.25))), dx = (tx - me.x) / n, dz = (tz - me.z) / n; for (let i = 0; i < n && free; i++) free = moveTo(me.x + dx, me.z + dz); } else { me.x = tx; me.z = tz; } if (!roofed()) pushed(); if (!free) trip = null; /* (a wall of rock) */ else if (t.t >= t.ms) { trip = null; t.then?.(); } s.wake(); }
      if (!going) held.forEach((k) => { const [f, r, t, l] = KEYS[k]; if (l) { up = clamp(up + l * dt * 3.2 * (fast ? RUN : 1), 0, 200); s.wake(); } if (t) { me.yaw += t * dt * 1.7; s.wake(); } if (f || r) { if (f > 0) pushing = true; const v = STRIDE * dt * (fast ? RUN : 1); step(f * v, r * v * 0.85); } });
      const { near } = s.built, below1 = roofed(), deck = below1 ? null : deckAt(me.x, me.z), bed = deck === null && !below1 ? bedAt(me.x, me.z) : null, ground = () => (foot !== null && near.caves.any ? near.caves.stand(me.x, me.z, foot, CLIMB * per(), 0)?.[0] ?? near.heightHere(me.x, me.z) : near.heightHere(me.x, me.z)) * near.flat; near.caves.lamp.value = below1 ? 14 * m : 0; if (!bed) up = 0; else up = Math.min(up, Math.max(0, (bed.deep * bed.s) / m - eyeNow() - 0.25)); let y = (deck === null ? ground() : Math.max(deck, ground())) + (!below1 && wading() ? eyeNow() * 0.45 : eyeNow()) * m; if (bed) y = Math.min(eyeNow() * 0.45 * m, -bed.deep * bed.s + (eyeNow() + up) * m); if (high === null || still) high = y; else if (Math.abs(y - high) > m * 0.002) { high += (y - high) * (1 - Math.exp(-dt * 9)); s.wake(); } if (bed) high = Math.max(high, eyeNow() * 0.5 * m - bed.deep * bed.s);
      if (below1) { high = Math.min(high, roof * near.flat - 0.22 * m); } // (stooping where the roof is low)
      camera.position.set(me.x, high, me.z); camera.rotation.order = 'YXZ'; camera.rotation.set(me.pitch, me.yaw, 0);
      if (follower?.frame(dt, camera, { x: me.x, z: me.z, floor: (below1 ? y : high) - eyeNow() * m, wet: !below1 && (!!bed || wading()), yaw: me.yaw, pitch: me.pitch, scale: m, on: behind, swim: !!bed && up > 0.3, still, clear })) s.wake(); // (who you walk as, from behind)
      const n = 0.12 * m, f = 14000 * m; if (camera.near !== n || camera.far !== f || camera.fov !== 60) { camera.near = n; camera.far = f; camera.fov = 60; camera.updateProjectionMatrix(); if (!scene.fog?.walk) { scene.fog = new THREE.Fog(haze, 250 * m, 6000 * m); scene.fog.walk = true; } sky.scale.setScalar(f * 0.5); heaven?.m.scale.setScalar(f * 0.5); }
      const below = !!bed && high < 0; if (below !== under) { under = below; on.under?.(below); Object.assign(scene.fog, below ? { near: 3 * m, far: 150 * m } : { near: 250 * m, far: 6000 * m }); scene.fog.color.set(below ? DEEP_BLUE : haze); show(); } deeps()?.dive(below, me.x, high, me.z);
      sky.position.copy(camera.position); if (heaven) { heaven.m.position.copy(camera.position); if (!still) heaven.u.t.value += dt; } camera.updateMatrixWorld(); look(pushing); return Math.max(near.closest, 40 * m);
    },
    // who you walk as: made with createWalker's settings, or null for your own eyes · seen: from behind
    walkAs(make) { follower?.drop(); follower = make ? make(scene) : null; s.wake(); }, follow(seen) { behind = seen; s.wake(); }, get walker() { return follower; },
    get under() { return under; }, get foot() { return foot; }, get inCave() { return roofed(); }, light: lit,
    stop() { follower?.drop(); follower = null; holes().lamp.value = 0; deeps()?.dive(false); on.under?.(false); for (const m of [sky, heaven?.m]) if (m) { scene.remove(m); m.geometry.dispose(); m.material.dispose(); } scene.fog = was.fog; Object.assign(camera, { near: was.near, far: was.far, fov: was.fov }); camera.rotation.order = was.order; camera.updateProjectionMatrix(); on.door(null); s.wake(); },
  };
  return api;
}
