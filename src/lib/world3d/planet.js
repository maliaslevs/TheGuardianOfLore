import * as THREE from 'three';
import { kmPerMapUnit } from '@/lib/mapScale';
import { byDetail } from '@/lib/detailSetting';
import { still } from '@/lib/motion';
import { setMapSky } from '@/lib/grain/glass';
import { takeShot } from '@/lib/globeDive';
import { loadLand } from '@/lib/landscape/land';
import { LIFT } from '@/lib/landscape/landHeight';
import { buildTableMap } from '@/lib/landscape/tableMap';
import { mapSky, skyDome } from '@/lib/landscape/mapSky';
import { createLandforms } from '@/lib/landscape/landforms3d';
import { createAir } from './air';
import { bendAll, standOver, whileBent } from './bend';
import { createFarLand, shored } from './farLand';
import { createSea } from './sea';
import { createSeaColour, shallow } from './seaColour';
import { TABLE, ahead, apart, azOf, bent, dirAt, dirOf, dot, headTo, latLngOf, level, mapOf, meets, norm, onSeat, reliefOf, rightOf, seatOn, seenFrom, steady, tableOf, turnTo, turned } from './place';

// A whole planet in one view, to look at and fly about: every landmass where the globe has it, the sea between them,
// and all of it from space down to the ground. Nothing can be changed here.
//
// Land far away is drawn simply (farLand). The landmass you come down to is built in full, as on the 3D map, and pressed
// onto the ball (bend). What is nearest is always counted from the spot you look at (place).
const SIZE = 50, FOV = 40, TAN = Math.tan((FOV * Math.PI) / 360), FURTHEST = 4.6, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = (k) => k * k * (3 - 2 * k), between = (v, a, b) => ease(clamp((v - a) / (b - a), 0, 1)), byLog = (v, a, b) => ease(clamp(Math.log(v / a) / Math.log(b / a), 0, 1));
const PALE = new THREE.Color('#dcefff'), USUAL = [-22, 26, -14], KEYS = { w: [0, 1], arrowup: [0, 1], s: [0, -1], arrowdown: [0, -1], a: [-1, 0], arrowleft: [-1, 0], d: [1, 0], arrowright: [1, 0] };
const typing = (e) => e.target?.closest?.('input, textarea, select, [contenteditable="true"], [role="dialog"], [role="menu"]') || e.metaKey || e.ctrlKey || e.altKey;

function lamps(scene) {
  const hemi = new THREE.HemisphereLight('#dfeaff', '#8b7c5e', 1.35), sun = new THREE.DirectionalLight('#fff1d6', 3.1); scene.add(hemi, sun, sun.target);
  const usual = [new THREE.Color('#dfeaff'), new THREE.Color('#8b7c5e'), new THREE.Color('#fff1d6')];
  return { hemi, sun, set(h, bright, k = 1) { // (as in Map3D) · k: how much of the hour's light, 0 the usual
    if (h && k > 0) { hemi.color.set(h.low).lerp(new THREE.Color(h.night > 0.5 ? '#93a3cf' : '#e8f0ff'), 0.45); hemi.groundColor.set('#8b7c5e').lerp(new THREE.Color('#2b3348'), h.night); const low = (1 - h.night) * Math.max(0, 1 - h.path[1] / 0.42); hemi.intensity = 1.08 * h.sky + h.night * 0.8; sun.color.set(h.sun); sun.intensity = (0.91 + h.night * 0.9 + low * 0.7) * h.light;
      if (k < 1) { hemi.color.lerp(usual[0], 1 - k); hemi.groundColor.lerp(usual[1], 1 - k); sun.color.lerp(usual[2], 1 - k); hemi.intensity += (1.35 - hemi.intensity) * (1 - k); sun.intensity += (3.1 - sun.intensity) * (1 - k); } }
    else { hemi.color.set('#dfeaff'); hemi.groundColor.set('#8b7c5e'); hemi.intensity = 1.35; sun.color.set('#fff1d6'); sun.intensity = 3.1; }
    if (bright) { hemi.intensity *= 0.62; sun.intensity *= 1.08; }
  } };
}

// el: where it is drawn · radiusKm, peakKm, reliefScale: of the planet · height: how tall its hills are drawn (1: as usual)
// maps: its landmasses · ocean: { theme, src } · paintOf(map): its painted layers in the era shown · linesOf(map): what runs over it → { rivers, roads, trades, borders, pins }
// told: { active(map, view), view({ d, alt, lat, lng, over, az, flying }), loading(done, all), pick(id), tool(id) }
export function createPlanet(el, { radiusKm: R0, peakKm = 8.85, reliefScale = 20, height = 1, maps = [], allMaps = [], ocean = {}, biomeLookup = null, paintOf = () => null, linesOf = async () => ({}), borders = {}, worldPins = [], told = {}, start = null }) {
  const radiusKm = R0 > 0 ? R0 : 6371, km = 1 / radiusKm, metre = km / 1000, relief = reliefOf({ radiusKm, peakKm, reliefScale, height }), LOWEST = Math.min(0.02, 0.03 * km);
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }), sharp = () => Math.min(window.devicePixelRatio || 1, byDetail(1.25, 1.75, 2.5));
  Object.assign(renderer, { autoClear: false, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.12 }); renderer.setPixelRatio(sharp()); Object.assign(renderer.shadowMap, { enabled: true, type: THREE.PCFSoftShadowMap, autoUpdate: false }); renderer.setClearColor('#04060d', 1);
  renderer.domElement.style.cssText = 'display:block;touch-action:none;outline:none'; el.appendChild(renderer.domElement); const face = renderer.domElement;
  const space = new THREE.Scene(), world = new THREE.Scene(), tables = new THREE.Scene(), edge = new THREE.Scene(), camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 300), over = new THREE.PerspectiveCamera(FOV, 1, 0.1, 300);
  const air = createAir(), dome = skyDome({ transparent: true, opacity: 0 }), sky = mapSky(tables, renderer), lit = lamps(world), litT = lamps(tables); space.add(air.stars); edge.add(air.rim); world.add(dome); world.fog = new THREE.FogExp2('#dfe9ea', 0);
  const colour = createSeaColour(ocean.theme), sea = createSea({ size: SIZE, metre: metre * SIZE, colour }); world.add(sea.mesh); const tall = { value: relief.space };
  { const { sun } = litT; sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); }
  let dead = false, dirty = 4, busy = true, h1 = null, path = USUAL; const wake = () => { dirty = Math.max(dirty, 2); };

  // ── the landmasses ──
  const lands = maps.map((map) => { const seat = seatOn(map), floats = map._lift || 0; return { id: map.id, map, seat, floats, lift: { value: floats }, far: null, land: null, used: 0, state: 'waiting' }; });
  const seatNow = (L, land) => { L.seat = seatOn(L.map, land.cols, land.rows); }, kmUnit = (map) => kmPerMapUnit(map, allMaps, radiusKm);
  const lines = new Map(), linesFor = (L) => { if (!lines.has(L.id)) lines.set(L.id, Promise.resolve(linesOf(L.map)).catch((err) => { console.error(err); lines.delete(L.id); return {}; })); return lines.get(L.id); };
  // the full grid of a landmass is large: only those used last are kept
  async function landOf(L) {
    L.used = performance.now(); if (L.land) return L.land; const { rivers = [] } = await linesFor(L); const land = shored(await loadLand(L.map, { eraPaint: paintOf(L.map), biomeLookup, rivers, kmPerUnit: kmUnit(L.map) })); if (dead) return null; seatNow(L, land); L.land = land; L.used = performance.now();
    lands.filter((q) => q.land && q !== L && q !== here?.L && q.far?.fine).sort((a, b) => b.used - a.used).slice(1).forEach((q) => { q.land = null; }); return land;
  }
  const jobs = []; let loading = false, done = 0;
  const near = (L) => apart(F, L.seat.C) - L.seat.reach;
  async function load() { // one after the other, what is nearest first
    if (loading || dead) return; const L = lands.filter((q) => q.state === 'waiting').sort((a, b) => near(a) - near(b))[0]; if (!L) return; loading = true; L.state = 'loading';
    try {
      await ink;       const land = await landOf(L); if (!land) return; const { borders: kingdoms = [] } = await linesFor(L); if (dead) return;
      L.far = createFarLand(land, L.seat, { size: SIZE, space: relief.space, tall, sea: colour, floats: L.floats, raise: L.lift, lines: { borders: kingdoms } }); L.far.show(shown); world.add(L.far.group);
      jobs.push({ at: () => -1, gen: L.far.build(), then: () => { L.state = 'there'; done++; told.loading?.(done, lands.length); if (here?.L === L) L.far.under(true); jobs.push({ at: () => near(L), gen: L.far.refine(), then: () => { L.far.fine = true; } }); } });
    } catch (err) { console.error(`${L.map.name} could not be shown`, err); L.state = 'missing'; done++; told.loading?.(done, lands.length); } finally { loading = false; }
  }
  const work = (ms) => { if (!jobs.length) return false; const end = performance.now() + ms; jobs.sort((a, b) => a.at() - b.at()); while (jobs.length && performance.now() < end) { const j = jobs[0]; let q; do q = j.gen.next(); while (!q.done && performance.now() < end); if (!q.done) break; jobs.shift(); j.then?.(); dirty = 4; } return jobs.length > 0; };

  // ── the landmass one is over, in full ──
  // spare: the one left last, kept until another is needed: going back to it takes no time, and the graphics card need not learn everything anew
  let here = null, coming = null, spare = null; // { L, built, near, forms, b }
  const view = { scene: tables, renderer, camera: over, built: null, editor: null, walk: null, fall: null, dirty: 0, wake, sky: { light: () => {} }, light: () => {} }; // (what the hooks of the 3D map ask for: see useMapYear)
  const deepAt = [0, 0, 0], tone = [0, 0, 0];
  async function build(L) {
    if (spare?.L === L) { const s = spare; spare = null; enter(s); return; }
    const mine = coming = { L }, alive = () => !dead && coming === mine; let built = null;
    try {
      const land = await landOf(L), { roads = [], trades = [], borders: kingdoms = [], pins = [] } = await linesFor(L); if (!alive()) return; const { seat } = L;
      built = await buildTableMap(land, { exaggeration: (relief.space * seat.rho) / LIFT, floatHeight: L.floats * seat.rho, pins, maps: allMaps, worldPins, roads, trades, territories: kingdoms, borders, kmPerUnit: kmUnit(L.map), alive,
        open: { flat: (d) => relief.at((d * (mine.b?.s || 1)) / seat.rho) / relief.space }, hue: (x, z, k) => shallow(colour.at(dirAt(seat, x, z), deepAt), k, tone) });
      if (!alive() || !built) { built?.dispose(); return; }
      Object.assign(mine, { built, near: built.near, land });
      const forms = pins.filter((p) => p.landform && !p.linked_map_id); if (forms.length) { mine.forms = createLandforms({ near: built.near, group: built.group, list: forms.map((p) => ({ id: p.id, type: p.landform, state: p._state, size: clamp(p.size || 1, 0.4, 6), at: built.onMap(p.x, p.y), soil: land.ground(...land.cell(p.x, p.y)).rgb.map((v) => v * 0.94) })) }); mine.forms.group.visible = shown.landforms !== false; built.near.setScenery((grow) => (mine.forms.group.visible ? mine.forms.cover(grow) : [])); }
      built.near.show(shown); bendAll(built.group); await renderer.compileAsync(built.group, over, tables).catch(() => {}); if (!alive()) { mine.forms?.dispose(); built.dispose(); return; } // (so that nothing stands still while they are made ready)
      coming = null; enter(mine);
    } catch (err) { console.error(`${L.map.name} could not be built`, err); L.broken = true; built?.dispose(); if (coming === mine) coming = null; }
  }
  const drop = (t) => { if (!t) return; t.forms?.dispose(); t.built.dispose(); };
  function enter(t) { const old = here || spare; if (here) leave(); spare = null; here = t; const { L, built, land } = t; tables.add(built.group); built.near.show(shown); L.far?.under(true); view.built = built; view.editor = { land }; light(h1); renderer.shadowMap.needsUpdate = true; dirty = 4; told.active?.(L.map, view); if (old) late.push({ t: old, at: performance.now() + 900 }); }
  function leave() { if (!here) return; const t = here; told.active?.(null, view); tables.remove(t.built.group); t.L.far?.under(false); here = null; spare = t; view.built = view.editor = null; }
  const late = []; // those that are gone, once the new one has been drawn
  // which one that should be: the land underfoot, else the one whose shore is nearest
  const wanted = () => {
    let best = null, most = -1; const alt = pose.alt;
    for (const L of lands) { if (L.state !== 'there' || L.broken || d > L.seat.tall * 1.5) continue; const q = onSeat(L.seat, F); if (!q || (L.floats && alt < L.lift.value)) continue; const ox = Math.abs(q.x) - TABLE / 2, oz = Math.abs(q.z) - L.seat.depth / 2, out = Math.max(ox, oz, 0) / L.seat.rho; if (out > Math.max(d * 1.5, L.seat.tall * 0.04)) continue;
      const land = out <= 0 && L.far.grid.at(q.x, q.z) > 0; let v = land ? 3 + (L.floats ? 1 : 0) + (L.map.order_index || 0) * 1e-3 : 1 / (1 + (out + shoreOff(L, q)) / Math.max(d, 1e-5)); if (L === here?.L) v += land ? 0.5 : 0.12; if (v > most) { most = v; best = L; } }
    return best;
  };
  // roughly how far the nearest land of L is from there, in radii
  const shoreOff = (L, q) => { const { grid } = L.far; for (let r = 1; r < 9; r++) for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, s = r * r * 0.25; if (grid.at(q.x + Math.cos(a) * s, q.z + Math.sin(a) * s) > 0) return s / L.seat.rho; } return 20 / L.seat.rho; };
  let askAt = 0, asked = null, since = 0;
  const choose = (now) => { if (now - askAt < 180) return; askAt = now; while (late[0] && now > late[0].at) drop(late.shift().t); const want = wanted(); if (want !== asked) { asked = want; since = now; }
    if (coming && coming.L !== want) coming = null; if (here && here.L !== want && (want ? false : d > here.L.seat.tall * 1.9 || !onSeat(here.L.seat, F) || off(here.L) > 2.2)) { leave(); dirty = 4; }
    if (want && want !== here?.L && !coming && now - since > 220 && !trip) build(want); };
  const off = (L) => { const q = onSeat(L.seat, F); return q ? Math.max(Math.abs(q.x) / (TABLE / 2), Math.abs(q.z) / (L.seat.depth / 2)) : 9; };
  // how high the table is there, as it stands on it (nothing past its edge)
  const rise = (n, seat, x, z) => (Math.abs(x) < TABLE / 2 && Math.abs(z) < seat.depth / 2 ? n.heightHere(x, z) * n.flat : 0);
  // how high the ground is drawn in the direction P, in radii; under an eye `alt` up
  const heightAt = (P, alt = Infinity) => {
    let h = 0; for (const L of lands) { if (!L.far || L.state !== 'there' || dot(P, L.seat.C) < Math.cos(L.seat.reach + 0.02) || (L.floats && alt < L.lift.value * 0.98)) continue; const q = onSeat(L.seat, P); if (!q || Math.abs(q.x) > TABLE / 2 || Math.abs(q.z) > L.seat.depth / 2) continue;
      const v = here?.L === L ? (rise(here.near, L.seat, q.x, q.z) * (here.b?.tall ?? 1)) / L.seat.rho : Math.max(0, L.far.grid.at(q.x, q.z)) * tall.value; if (v > 0) h = Math.max(h, v + L.lift.value); } return h;
  };

  // ── where one looks from ──
  // F, H: the spot looked at and the way ahead (see place) · d: how far the eye is from it, in radii · tilt: 0 straight down · lift: how high the ground is there
  const usualTilt = (v) => 1.14 * byLog(v, 0.32, 0.0016); let F = dirOf(12, 0), H = headTo(F, 0), d = 3.1, tilt = 0, free = false, lift = 0, trip = null, wings = null; const held = new Set(); let fast = false, tool = 'pan', pace = 1;
  { const first = lands.filter((L) => !L.floats).sort((a, b) => b.seat.tall - a.seat.tall)[0]; if (start?.F) ({ F, H, d, tilt, free } = { ...start, F: norm(start.F), H: level(norm(start.F), start.H), d: clamp(start.d, LOWEST, FURTHEST), free: !!start.free }); else if (first) { F = first.seat.C; H = headTo(F, 0); } }
  const pose = { eye: [0, 3, 0], alt: 3, look: 3, ground: 0, over: F };
  const set3 = new THREE.Quaternion(), XX = new THREE.Vector3(1, 0, 0), ZZ = new THREE.Vector3(0, 0, 1);
  const stand = () => { // the eye, about the focus
    if (wings) return; let lean = tilt, high = lift;
    for (let i = 0; ; i++) {
      const y = high + d * Math.cos(lean), z = d * Math.sin(lean), back = Math.atan2(z, 1 + y); pose.eye = [0, y, z]; pose.alt = Math.hypot(1 + y, z) - 1; if (pose.alt < 1e-3) pose.alt = y + (z * z) / 2; pose.over = back > 1e-12 ? ahead(F, H, -back).F : F; pose.ground = d < 0.2 ? heightAt(pose.over, pose.alt) : 0;
      if (pose.alt > pose.ground + Math.max(LOWEST * 0.25, Math.min(d * 0.05, 0.4 * km)) || i > 24) break; if (lean > 0.75) lean -= 0.07; else high = Math.max(high, pose.ground - d * Math.cos(lean)) + d * 0.06; // over the hill in the way, for as long as it is
    }
    pose.look = d; pose.lean = lean; set3.setFromAxisAngle(XX, lean - Math.PI / 2); camera.quaternion.copy(set3);
  };
  // flying: from the eye instead. G: what it is over, alt: how high, down: how far it looks below level, roll: how it leans
  const glide = (dt) => {
    const w = wings, floor = heightAt(w.G, w.alt), over1 = Math.max(w.alt - floor, 15 * metre); let turn = 0, climb = 0; held.forEach((k) => { const v = KEYS[k]; if (v) { turn += v[0]; climb += v[1]; } }); if (steer) { turn += clamp(steer.x / 150, -1.4, 1.4); climb -= clamp(steer.y / 150, -1.4, 1.4); }
    turn = clamp(turn, -1.4, 1.4); climb = clamp(climb, -1.4, 1.4); w.turn += (turn - w.turn) * Math.min(1, dt * 3.2); w.climb += (climb - w.climb) * Math.min(1, dt * 3.2);
    const speed = w.stop ? 0 : over1 * 0.55 * pace * (fast ? 3 : 1); w.go += (speed - w.go) * Math.min(1, dt * 2); const by = w.turn * 0.62 * dt; w.H = turned(w.H, w.G, -by); sea.moved(0, 0, by); const n = ahead(w.G, w.H, w.go * dt); w.G = n.F; w.H = level(n.F, n.H);
    w.alt = clamp(w.alt + w.climb * over1 * 0.75 * dt, floor + LOWEST, 0.7); { const front = heightAt(ahead(w.G, w.H, w.go * 0.9).F, w.alt) + over1 * 0.12; if (w.alt < front) w.alt += (front - w.alt) * Math.min(1, dt * 1.6); }
    const dip = Math.acos(1 / (1 + w.alt)), want = dip + 0.17 - w.climb * 0.1; w.down += (want - w.down) * Math.min(1, dt * 2.2); w.roll += (-w.turn * 0.2 * (still() ? 0 : 1) - w.roll) * Math.min(1, dt * 3); if (w.go > 1e-12 || Math.abs(w.turn) + Math.abs(w.climb) > 1e-3) wake();
    settle();
  };
  const settle = () => { // the focus of one who flies: the ground ahead, not too far off
    const w = wings, r = 1 + w.alt, s = Math.sin(w.down), c = Math.cos(w.down), floor = pose.ground, q = (1 + floor) ** 2 - (r * c) ** 2, over1 = Math.max(w.alt - floor, 1e-9), L = Math.min(q > 0 ? r * s - Math.sqrt(q) : Infinity, over1 * 7), back = Math.atan2(L * c, r - L * s), was = F, wasH = H, n = ahead(w.G, w.H, back); F = n.F; H = level(n.F, n.H);
    slid(was, wasH); const low = -2 * Math.sin(back / 2) ** 2; pose.eye = [0, w.alt * Math.cos(back) + low, r * Math.sin(back)]; pose.alt = w.alt; pose.over = w.G; pose.ground = heightAt(w.G, w.alt); pose.look = L; d = L; lift = pose.ground;
    camera.quaternion.setFromAxisAngle(XX, back - w.down).multiply(set3.setFromAxisAngle(ZZ, w.roll));
  };
  // the sea stays where it is while the focus moves over it
  const slid = (was, wasH) => { const v = seenFrom(was, wasH, F), q = level(F, wasH), turn = Math.atan2(dot(H, rightOf(F, q)), dot(H, q)); sea.moved(v[0], v[2], wings ? 0 : turn); };
  const move = (f, h = null) => { const was = F, wasH = H; F = norm(f(F)); H = h || steady(was, wasH, F, f(wasH)); slid(was, wasH); wake(); };
  const spin = (by) => { H = level(F, turned(H, F, -by)); sea.moved(0, 0, by); wake(); };
  const zoomBy = (k) => { d = clamp(d * k, LOWEST, FURTHEST); if (!free) tilt = usualTilt(d); wake(); };
  // the spot of the planet under a point of the view (-1 to 1 each way), or null for the sky
  const RAY = new THREE.Vector3(), spotAt = (x, y, up = lift) => { const p = camera.projectionMatrix.elements; RAY.set(x / p[0], y / p[5], -1).applyQuaternion(camera.quaternion).normalize(); return meets(F, H, pose.eye, RAY.toArray(), up); };
  const place = (e) => { const r = face.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2]; };
  // the same, on the land itself
  const groundUnder = (x, y) => { let up = lift, P = null; for (let i = 0; i < 12; i++) { const q = spotAt(x, y, up); if (!q) return P; P = q; const h = heightAt(P, pose.alt); if (Math.abs(h - up) < d * 1e-3) break; up += (h - up) * 0.6; } return P; };

  // ── going somewhere: up, over and down again, faster the higher ──
  const go = (to) => {
    wings = null; told.tool?.(tool === 'fly' ? (tool = 'pan') : tool); const F1 = norm(to.F || F), d1 = clamp(to.d ?? d, LOWEST, FURTHEST), az0 = azOf(F, H), az1 = to.az ?? az0, a = apart(F, F1), top = Math.max(d, d1, Math.min(2.4, a * 0.8)), t1 = to.tilt ?? usualTilt(d1); if (to.tilt === undefined) free = false; else free = true;
    if (still()) { const was = F, wasH = H; F = F1; H = headTo(F, az1); d = d1; tilt = t1; slid(was, wasH); lift = d < 0.2 ? heightAt(F) : 0; trip = null; dirty = 4; return; }
    const L0 = Math.log(d), L1 = Math.log(d1), mid = 2 * Math.log(top) - (L0 + L1) / 2, by = top > Math.max(d, d1) * 1.02, D = (t) => Math.exp(by ? (1 - t) ** 2 * L0 + 2 * t * (1 - t) * mid + t * t * L1 : L0 + (L1 - L0) * t), sum = [0]; for (let i = 1; i <= 80; i++) sum.push(sum[i - 1] + D((i - 0.5) / 80));
    const turn = ((((az1 - az0) % (Math.PI * 2)) + Math.PI * 3) % (Math.PI * 2)) - Math.PI; const from = { F, az: az0, tilt };
    trip = { k: 0, time: clamp(0.9 + Math.abs(L1 - L0) * 0.28 + (by ? 1.4 : 0) + a * 0.7, 0.9, 6.5), at(t) { const i = Math.min(79, Math.floor(t * 80)), s = (sum[i] + (sum[i + 1] - sum[i]) * (t * 80 - i)) / sum[80], was = F, wasH = H; F = a < 1e-12 ? from.F : norm(turnTo(from.F, F1, a * s)(from.F)); H = headTo(F, from.az + turn * ease(t)); d = D(t); const k = ease(t); tilt = from.tilt * (1 - k) + t1 * k; if (by) tilt = Math.min(tilt, usualTilt(d) * 0.5 + tilt * 0.5); slid(was, wasH); } };
    wake();
  };

  // ── the hand on it ──
  const fingers = new Map(); let drag = null, steer = null, zoomLeft = 0, zoomAt = [0, 0], pressed = null;
  const down = (e) => {
    if (dead) return; face.focus?.({ preventScroll: true }); try { face.setPointerCapture(e.pointerId); } catch { /* the pointer is already gone */ } trip = null; fingers.set(e.pointerId, e);
    if (wings) { steer = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: 0, y: 0 }; return; }
    if (fingers.size === 2) { drag = null; pressed = null; return; } const turn = (e.button === 2 || e.ctrlKey) !== (tool === 'orbit'); pressed = e.button === 0 ? { x: e.clientX, y: e.clientY, t: performance.now() } : null;
    drag = { id: e.pointerId, turn, x: e.clientX, y: e.clientY, spot: turn ? null : spotAt(...place(e)) };
  };
  const moved = (e) => {
    if (steer?.id === e.pointerId) { steer.x = e.clientX - steer.x0; steer.y = e.clientY - steer.y0; return; } const was = fingers.get(e.pointerId); if (!was) return;
    if (fingers.size === 2) { // two fingers: closer or further, round, and along
      const [a0, b0] = [...fingers.values()]; fingers.set(e.pointerId, e); const [a, b] = [...fingers.values()], w0 = Math.hypot(a0.clientX - b0.clientX, a0.clientY - b0.clientY), w1 = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), r0 = Math.atan2(b0.clientY - a0.clientY, b0.clientX - a0.clientX), r1 = Math.atan2(b.clientY - a.clientY, b.clientX - a.clientX);
      if (w0 > 8 && w1 > 8) zoomBy(w0 / w1); let t = r1 - r0; if (t > Math.PI) t -= Math.PI * 2; if (t < -Math.PI) t += Math.PI * 2; if (Math.abs(t) < 0.5) spin(-t); const my = (a.clientY + b.clientY - a0.clientY - b0.clientY) / 2, mx = (a.clientX + b.clientX - a0.clientX - b0.clientX) / 2; if (Math.abs(my) > Math.abs(mx) * 1.6 && Math.abs(w1 - w0) < 2) { free = true; tilt = clamp(tilt - my * 0.006, 0, 1.5); wake(); } return;
    }
    fingers.set(e.pointerId, e); if (!drag || drag.id !== e.pointerId) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (pressed && Math.hypot(e.clientX - pressed.x, e.clientY - pressed.y) > 5) pressed = null; if (pressed) return; drag.x = e.clientX; drag.y = e.clientY;
    if (drag.turn) { spin(-dx * 0.006); free = true; tilt = clamp(tilt - dy * 0.005, 0, 1.5); wake(); return; }
    const now = drag.spot && spotAt(...place(e)), most = Math.max(Math.hypot(dx, dy), 2) * ((d * 2 * TAN) / el.clientHeight) * 3.5; // (by the horizon a hair's breadth is half a world)
    if (now) { move(turnTo(now, drag.spot, most)); stand(); } else { const k = (d * 2 * TAN) / el.clientHeight, r = rightOf(F, H), to = norm([0, 1, 2].map((i) => F[i] - r[i] * dx * k + H[i] * dy * k)); move(turnTo(F, to, 0.4)); stand(); drag.spot = spotAt(...place(e)) || drag.spot; }
  };
  const up = (e) => {
    fingers.delete(e.pointerId); if (steer?.id === e.pointerId) steer = null; const click = pressed && drag?.id === e.pointerId && e.type === 'pointerup' && Math.hypot(e.clientX - pressed.x, e.clientY - pressed.y) <= 5 && performance.now() - pressed.t < 600; if (drag?.id === e.pointerId) drag = null; pressed = null;
    if (click && tool === 'travel') { const P = groundUnder(...place(e)); if (P) descend(P); }
  };
  // down to a spot: each time a good way closer
  const descend = (P, to = null) => go({ F: P, d: to ?? Math.max(0.25 * km, Math.min(d * 0.16, d > 0.5 ? 0.12 : 1)) });
  const twice = (e) => { if (wings || tool === 'travel') return; const P = groundUnder(...place(e)); if (P) descend(P); };
  const wheel = (e) => { e.preventDefault(); const k = clamp(e.deltaY * (e.deltaMode ? 30 : 1) * (e.ctrlKey ? 0.01 : 0.0018), -0.6, 0.6); if (wings) { wings.alt = clamp(wings.alt + (wings.alt - pose.ground) * k * 0.6, pose.ground + LOWEST, 0.7); wake(); return; } trip = null; zoomLeft = clamp((zoomLeft * k < 0 ? 0 : zoomLeft) + k, -3, 1.4); zoomAt = place(e); wake(); };
  const kd = (e) => { if (typing(e)) return; const k = e.key.toLowerCase(); fast = e.shiftKey; if (KEYS[k] || 'qerf'.includes(k)) { if (e.key.startsWith('Arrow') && document.activeElement !== face && document.activeElement !== document.body) return; held.add(k); trip = null; wake(); if (e.key.startsWith('Arrow')) e.preventDefault(); } else if (wings && k === ' ') { wings.stop = !wings.stop; e.preventDefault(); wake(); } else if (wings && k === 'escape') api.setTool('pan'); };
  const ku = (e) => { held.delete(e.key.toLowerCase()); fast = e.shiftKey; }, blur = () => { held.clear(); steer = null; drag = null; fingers.clear(); }, menu = (e) => e.preventDefault();
  const PTR = [['pointerdown', down], ['pointermove', moved], ['pointerup', up], ['pointercancel', up], ['dblclick', twice], ['contextmenu', menu]]; PTR.forEach(([n, f]) => face.addEventListener(n, f)); face.addEventListener('wheel', wheel, { passive: false }); window.addEventListener('keydown', kd); window.addEventListener('keyup', ku); window.addEventListener('blur', blur); face.tabIndex = 0; face.setAttribute('aria-label', 'The planet in 3D');

  // ── the light ──
  // h: the sky at some time of day (see skyAt in lib/sky), or null for the usual light. The same hour everywhere you look.
  // From high above it gives way to the usual light: a planet seen from space is not dark because it is night where you came from.
  let bright = false, hourly = 0; const light = (h0, k = byLog(pose.alt, 0.7, 0.1)) => {
    h1 = h0; hourly = h0 ? k : 0; const h = hourly > 0.5 ? h0 : null; path = hourly > 0 ? h0.path : USUAL; if (hourly > 0 && hourly < 1) { const a = norm(USUAL), b = norm(path); path = norm([0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * hourly)); } sky.light(h); setMapSky(h); bright = sky.around(h?.night || 0); lit.set(h0, bright, hourly); litT.set(h0, bright, hourly); here?.near.year.night((h0?.night || 0) * hourly); world.environment = tables.environment; world.environmentIntensity = tables.environmentIntensity;
    dome.userData.paint(`#${sky.hues.low.getHexString()}`, `#${sky.hues.top.getHexString()}`, h ? `#${new THREE.Color('#4d7890').lerp(new THREE.Color('#050a14'), h.night * 0.85).getHexString()}` : undefined); const a = dome.userData.heaven, b = sky.hues.heaven; a.sunHue.value.copy(b.sunHue.value); a.starry.value = b.starry.value;     for (const w of [sea.waters, here?.near?.waters]) if (w) { w.waveLow.value.copy(sky.hues.low); w.waveTop.value.copy(sky.hues.top); } air.dim.value = h0 ? 1 - h0.night * 0.6 * hourly : 1; dirty = Math.max(dirty, 2);
  }; light(null);
  const sunT = new THREE.Vector3(), aimed = new THREE.Vector3(0, 1, 0); let lit1 = { half: 26, x: 0, z: 0 }, shadeAt = 0, wasBusy = false;
  // the shadows follow what is being looked at (as in Map3D)
  const shade = (far, x0, y0, z0, force) => {
    if (sunT.angleTo(aimed) > 0.016) { aimed.copy(sunT); force = true; } const half = far > 16 ? 26 : Math.min(26, far * 1.7), x = half === 26 ? 0 : x0, z = half === 26 ? 0 : z0; if (!force && Math.abs(Math.log(half / lit1.half)) < 0.16 && Math.hypot(x - lit1.x, z - lit1.z) < half * 0.2) return; lit1 = { half, x, z }; const k = half / 26, y = half === 26 ? 0 : y0, { sun } = litT;
    sun.target.position.set(x, y, z); sun.position.set(x, y, z).addScaledVector(aimed, 36.8 * k * (k < 1 ? 1.6 : 1)); Object.assign(sun.shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: k * 0.5, far: 110 * k }); sun.shadow.camera.updateProjectionMatrix(); const fine = k < 1 ? 4.2e-7 * Math.max(Math.abs(x), Math.abs(z), 1) : 0; sun.shadow.normalBias = 0.03 * k + fine; sun.shadow.bias = (k < 1 ? -0.00025 : -0.0006) - fine / (110 * k); renderer.shadowMap.needsUpdate = true;
  };

  // ── each moment ──
  const G3 = new THREE.Matrix3(), axes = (seat, to) => { const r = rightOf(F, H), on = (v) => [dot(v, r), dot(v, F), -dot(v, H)], x = on(seat.X), y = on(seat.C), z = on(seat.Z), all = [...x, 0, ...y, 0, ...z, 0, y[0] * SIZE, (y[1] - 1) * SIZE, y[2] * SIZE, 1]; to.fromArray(all); };
  let raf = 0, last = performance.now(), waveAt = 0, saidAt = 0, tookAt = 0; const EYE = new THREE.Vector3();
  const step = (dt, now) => {
    if (trip) { trip.k = Math.min(1, trip.k + dt / trip.time); trip.at(ease(trip.k)); if (trip.k >= 1) trip = null; wake(); }
    if (held.size && !wings) { const by = d * dt * (fast ? 2.6 : 0.95); held.forEach((k) => { const v = KEYS[k]; if (v) { const [x, y] = v, h = x ? rightOf(F, H).map((q) => q * x) : H; const n = ahead(F, h, by * (x ? 1 : y)); const was = F, wasH = H; F = n.F; H = steady(was, wasH, F, level(F, x ? wasH : n.H.map((q) => q))); slid(was, wasH); } else if (k === 'q' || k === 'e') spin((k === 'q' ? -1 : 1) * dt * 1.2); else { free = true; tilt = clamp(tilt + (k === 'r' ? 1 : -1) * dt * 0.8, 0, 1.5); } }); wake(); }
    if (zoomLeft && !wings) { const by = zoomLeft * Math.min(1, dt * 11), was = zoomLeft > 0 && d > 0.9 ? null : spotAt(...zoomAt); zoomLeft -= by; if (Math.abs(zoomLeft) < 0.002) zoomLeft = 0; const d0 = d; zoomBy(Math.exp(by)); stand(); if (was) { const at = spotAt(...zoomAt); if (at) { move(turnTo(at, was, Math.abs(d0 - d) * 1.6)); stand(); } } }
    if (wings) glide(dt); else { const want = d < 0.25 ? heightAt(F, pose.alt + (trip ? 1 : 0)) * between(d, 0.25, 0.12) : 0, gap = want - lift; if (Math.abs(gap) > d * 2e-4) { lift += gap * (Math.abs(gap) > d * 0.6 ? 0.5 : Math.min(1, dt * 7)); wake(); } stand(); }
  };
  const frame = (now) => {
    raf = requestAnimationFrame(frame); const dt = Math.min(0.08, Math.max(0, (now - last) / 1000)); last = now; if (dead) return; step(dt, now);
    const moving = trip || held.size || drag || zoomLeft || (wings && !wings.stop); load(); if (work(moving ? 5 : 12)) wake(); choose(now);
    tall.value = relief.at(pose.look); for (const L of lands) if (L.floats) L.lift.value = (L.floats * tall.value) / relief.space;
    if (here) {
      const L = here.L, q = onSeat(L.seat, F), n = here.near; if (q && Math.abs(q.x) < TABLE * 1.6 && Math.abs(q.z) < TABLE * 1.6) {
        const even = byLog(pose.look, 0.02, 0.002), b = here.b = standOver(over, camera, L.seat, F, H, even, SIZE, L.lift.value), far = (pose.look * L.seat.rho) / b.s, ex = clamp(b.x, -TABLE / 2, TABLE / 2), ez = clamp(b.z, -L.seat.depth / 2, L.seat.depth / 2), more = n.look(ex, ez, Math.max(far, Math.hypot(b.x - ex, b.z - ez) * 1.5)); if (more) { wake(); bendAll(here.built.group); }
        const nn = b.toTable(headTo(F, 0)), [px, py, pz] = path; sunT.set(px * -nn[1] - pz * nn[0], py, px * nn[0] - pz * nn[1]).normalize(); const y = rise(n, L.seat, b.x, b.z); shade(far, b.x, y, b.z, more && now - shadeAt > 260 && !!(shadeAt = now)); if (wasBusy && !more) shade(far, b.x, y, b.z, true);
        if (here.forms?.place((wasBusy && !more) || (more && now - (here.seatedAt || 0) > 600 && (here.seatedAt = now)) ? 'ground' : false)) { renderer.shadowMap.needsUpdate = true; wake(); } wasBusy = more; here.seen = true;
      } else here.seen = false;
    }
    const high = (pose.look * radiusKm) * 1000; if (!still() && high < 4000 && now - waveAt > 30) { waveAt = now; dirty = Math.max(1, dirty); }
    if (here?.forms?.group.visible && !still() && here.seen && now - tookAt > 33) { const on = here.forms.lively(over.position, face.clientHeight / (2 * TAN)); if (on.size) { tookAt = now; dirty = Math.max(1, dirty); here.forms.stir(now / 1000, on); } }
    { const deep = here?.near.buildings.sea; if (deep?.all.size && here.seen) { const m = here.near.metre, far = pose.look * here.b.unit * SIZE; if (!still() && far < 2600 * m && deep.live(here.b.x, here.b.z, far * 1.2 + 200 * m)) dirty = Math.max(1, dirty); if (dirty > 0) deep.run(now / 1000, still(), renderer.domElement.height / (2 * TAN), here.b.x, here.b.z); } }
    if (h1) { const k = byLog(pose.alt, 0.7, 0.1); if (Math.abs(k - hourly) > 0.01 || (k !== hourly && (k === 0 || k === 1))) light(h1, k); }
    if (dirty > 0) { dirty--; draw(now); }
    if (now - saidAt > 200) { saidAt = now; told.view?.(where()); }
  };
  const draw = (now) => {
    // how far there is anything to see: to the horizon, and to the peaks behind it
    const a = Math.max(pose.alt, 1e-8), low = Math.max(a - pose.ground, LOWEST * 0.2), sees = Math.sqrt(2 * a + a * a), far = Math.max(d * 1.2, sees + Math.sqrt(2 * tall.value * 1.3 + 2 * Math.max(0, ...lands.map((L) => L.lift.value)))) * 1.08; camera.near = clamp(Math.min(pose.look * 0.04, low * 0.32), 1e-8, 0.3) * SIZE; camera.far = Math.min(far, a + 2.4) * SIZE; camera.position.fromArray(pose.eye).multiplyScalar(SIZE); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    if (here?.seen) here.b = standOver(over, camera, here.L.seat, F, H, byLog(pose.look, 0.02, 0.002), SIZE, here.L.lift.value);
    const r = rightOf(F, H); G3.set(r[0], F[0], -H[0], r[1], F[1], -H[1], r[2], F[2], -H[2]); sea.own.seaGlobe.value.copy(G3); air.globe.value.copy(G3);
    if (!still()) sea.waters.waveTime.value = (now / 1000) % 7200;
    if (here) { const w = here.near.waters; w.waveTime.value = sea.waters.waveTime.value; w.waveLow.value.copy(sky.hues.low); w.waveTop.value.copy(sky.hues.top); const pools = here.near.pools.value, mine = sea.own.pools.value, u = here.b?.unit || 1; mine.forEach((p, i) => { const q = pools[i]; if (!(q.z > 0) || !here.seen) { p.z = -1; return; } const v = bent(here.b, q.x, 0, q.y); p.set(v[0] * SIZE, v[2] * SIZE, q.z / u); }); } else sea.own.pools.value.forEach((p) => { p.z = -1; });
    // the sun, from where the compass has it
    const az = azOf(F, H), c = Math.cos(az), s = Math.sin(az), [px, py, pz] = path, l = Math.hypot(px, py, pz), sx = (px * c + pz * s) / l, sy = py / l, sz = (pz * c - px * s) / l; lit.sun.position.set(sx, sy, sz).multiplyScalar(SIZE * 4); air.sun.value.set(sx, sy, sz);
    // the air: a rim about the planet from afar, a sky overhead from near the ground; between, the one gives way to the other
    const inAir = byLog(a, 260 * km * Math.min(1, radiusKm / 3000), 22 * km * Math.min(1, radiusKm / 3000)); const out = between(a, 0.22, 0.75); air.air.value = 1 - inAir * 0.92; air.over.value = out; air.rim.children[1].visible = out > 0.01; air.eye.value.set(pose.eye[0], 1 + pose.eye[1], pose.eye[2]); air.high.value = a; air.starry.value = 1; dome.visible = inAir > 0.004;
    if (dome.visible) { const dip = Math.sin(Math.acos(1 / (1 + a))), big = camera.far * 0.92; dome.material.opacity = inAir; dome.scale.setScalar(big); dome.position.copy(camera.position); dome.position.y -= dip * big * 0.98; const h = dome.userData.heaven.sunAt.value.set(sx, sy, sz), k = -h.y * dip + Math.sqrt(Math.max(0, (h.y * dip) ** 2 + 1 - dip * dip)); h.multiplyScalar(k); h.y += dip; h.normalize(); }
    world.fog.density = (Math.max(inAir, 0.95 * (1 - out)) * 0.62) / ((sees * 0.8 + 26 * km) * SIZE); world.fog.color.copy(air.hue.value).lerp(PALE, 0.25).multiplyScalar(air.dim.value).lerp(sky.hues.low, inAir); tables.fog.density = here?.b ? world.fog.density / here.b.unit : 0; tables.fog.color.copy(world.fog.color);
    for (const L of lands) { const f = L.far; if (!f) continue; axes(L.seat, f.group.matrix); f.group.matrixWorldNeedsUpdate = true; f.eye.value.copy(camera.position); f.group.visible = L.state === 'there' && apart(F, L.seat.C) < L.seat.reach + Math.acos(1 / (1 + a)) + Math.sqrt(2 * (tall.value + L.lift.value)) + 0.05 + d; f.under(here?.L === L && here.seen); }
    renderer.clear(); renderer.render(space, camera); renderer.render(world, camera); if (here?.seen) { here.built.group.visible = true; bendAll(here.built.group); whileBent(() => renderer.render(tables, over)); } if (air.air.value > 0.01) renderer.render(edge, camera);
    api.drawn = (api.drawn || 0) + 1; names(camera);
  };

  // ── names ──
  // spots: id → { kind, P: a direction, or L, x, z: a table position of a landmass; h: how high above that, big: how much of the planet it is (radii), rank }
  const tags = new Map(), spots = new Map(), V = new THREE.Vector3();
  const names = () => {
    const w = el.clientWidth, hh = el.clientHeight, taken = [], pixel = hh / (2 * TAN), wide = pose.look * 2 * TAN;
    for (const [id, s] of spots) {
      const tag = tags.get(id); if (!tag) continue; const L = s.L && lands.find((q) => q.id === s.L), full = L && here?.L === L && here.seen; let vis = true, v = null, close = false;
      if (s.kind === 'land') vis = s.big / wide > 0.05 && s.big / wide < 1.5; else if (s.kind === 'sea') vis = s.big / wide > 0.02 && s.big / wide < 1.2; else if (s.kind === 'realm') vis = L && s.big / wide > 0.07 && s.big / wide < 1.5; else vis = full && wide < L.seat.tall * [1.6, 1.3, 0.8, 0.5, 0.35][Math.min(4, s.rank ?? 4)];
      if (vis && L && !full && s.x !== undefined) { const P = dirAt(L.seat, s.x, s.z), g = Math.max(0, L.far?.grid.at(s.x, s.z) || 0) * tall.value + L.lift.value; v = seenFrom(F, H, P, g + pose.look * 0.004); }
      else if (vis && full) { const n = here.near, b = n.buildings.all.get(s.pin); let y = rise(n, L.seat, s.x, s.z) + 0.004 * n.grow, x = s.x, z = s.z, big = 0; if (b) { const roof = n.buildings.top(s.pin); ({ x, y, z } = roof); big = Math.max(b.model.height, b.model.extent * 0.7) * b.s; } else if (here.forms?.group.visible && s.pin) { const f = here.forms.top(s.pin); if (f) { ({ x, y, z, big } = f); } } v = bent(here.b, x, y, z); v[1] += L.lift.value; if (big) { const q = Math.hypot(v[0] - pose.eye[0], v[1] - pose.eye[1], v[2] - pose.eye[2]); close = ((big / (here.b.unit * SIZE)) * pixel) / q > (b ? 62 : 9); } }
      else if (vis && s.P) v = seenFrom(F, H, s.P, pose.look * 0.004); else vis = false;
      if (vis) { EYE.fromArray(pose.eye); V.fromArray(v); const o = [EYE.x, 1 + EYE.y, EYE.z], q = [V.x - EYE.x, V.y - EYE.y, V.z - EYE.z], A = dot(q, q), B = dot(o, q), C = pose.eye[0] ** 2 + pose.eye[2] ** 2 + (pose.eye[1] + 2e-6) * (2 + pose.eye[1]), D = B * B - A * C; if (D > 0 && B < 0 && (-B - Math.sqrt(D)) / A < 0.99) vis = false; V.multiplyScalar(SIZE).project(camera); if (V.z > 1 || Math.abs(V.x) > 1.05 || Math.abs(V.y) > 1.05) vis = false; }
      const x = ((V.x + 1) / 2) * w, y = ((1 - V.y) / 2) * hh; if (vis) { const box = tag.box ||= { w: tag.firstChild?.offsetWidth || 60, h: tag.firstChild?.offsetHeight || 18 }, pin = s.kind === 'pin', r = pin ? [x - box.w / 2 - 3, y - box.h, x + box.w / 2 + 3, y - box.h + 17] : [x - box.w / 2 - 6, y - box.h / 2 - 3, x + box.w / 2 + 6, y + box.h / 2 + 3], hit = taken.some((k) => r[0] < k[2] && r[2] > k[0] && r[1] < k[3] && r[3] > k[1]); if (pin) { const quiet = hit ? '1' : '0', c = close ? '1' : '0'; if (tag.dataset.quiet !== quiet) tag.dataset.quiet = quiet; if (tag.dataset.close !== c) { tag.dataset.close = c; tag.box = null; } if (!hit) taken.push(r); } else if (hit) vis = false; else taken.push(r); }
      const now = vis ? 'visible' : 'hidden'; if (tag.style.visibility !== now) tag.style.visibility = now; if (vis) tag.style.transform = `translate(${x}px, ${y}px)`;
    }
  };

  // ── for the page around it ──
  const shown = { rivers: true, roads: true, trade: true, borders: true, trees: true, places: true, landforms: true };
  // where one is: over which landmass, if any, and the spot on its map
  const where = () => { const ll = latLngOf(F); let on = null; const L = here && off(here.L) <= 1.02 ? here.L : lands.filter((q) => q.state === 'there' && onSeat(q.seat, F) && off(q) <= 1).sort((a, b) => a.seat.tall - b.seat.tall)[0]; if (L && off(L) <= 1.02) { const q = onSeat(L.seat, F), [x, y] = mapOf(L.seat, q.x, q.z), b = here?.L === L && here.b ? here.b.ahead : null; on = { id: L.id, name: L.map.name, x: clamp(x, 0, L.seat.W), y: clamp(y, 0, L.seat.H), land: L.far.grid.at(q.x, q.z) > 0, share: (pose.look * 2 * TAN) / L.seat.tall, az: b ? Math.atan2(-b[0], -b[1]) : 0 }; } return { d: pose.look, km: pose.look * radiusKm, alt: Math.max(0, pose.alt - pose.ground) * radiusKm, kmPx: (pose.look * 2 * TAN * radiusKm) / Math.max(1, el.clientHeight), lat: ll.lat, lng: ll.lng, az: azOf(F, H), over: on, flying: !!wings, stopped: !!wings?.stop, there: here?.L.id || null }; };
  const size = () => { const w = el.clientWidth, h = el.clientHeight; if (!w || !h) return; renderer.setSize(w, h); camera.aspect = w / h; dirty = 4; }, ro = new ResizeObserver(size); ro.observe(el); size();
  const back = () => { sky.again(); light(h1); renderer.shadowMap.needsUpdate = true; dirty = 4; }; face.addEventListener('webglcontextrestored', back);
  // (the shallows of the landmasses carry its colours too)
  let oceanNow = ocean.src || ''; const ink = colour.load(oceanNow).then(() => { if (!dead) { sea.repaint(); dirty = 4; } });
  const api = {
    tags, spots, view, wake: () => { dirty = 4; }, where, go, light,
    toMap(id, x, y, far = null) { const L = lands.find((q) => q.id === id); if (!L) return; const q = tableOf(L.seat, x, y); go({ F: dirAt(L.seat, q.x, q.z), d: far ?? 6 * km }); },
    toLand(id) { const L = lands.find((q) => q.id === id); if (L) go({ F: L.seat.C, d: clamp((Math.max(L.seat.tall, L.seat.wide / Math.max(0.6, camera.aspect)) * 0.62) / TAN, 0.002, 3), tilt: 0.42, az: 0 }); free = false; },
    toSea(lat, lng, far) { go({ F: dirOf(lat, lng), d: far ?? 40 * km }); },
    whole() { go({ F, d: 3.1, az: 0 }); }, north() { go({ az: 0 }); }, zoom(k) { trip = null; zoomAt = [0, 0]; if (wings) { wings.alt = clamp(wings.alt * k, pose.ground + LOWEST, 0.7); wake(); } else { zoomLeft = clamp(Math.log(k), -3, 3); wake(); } },
    setTool(t) {
      tool = t; if (t === 'fly' && !wings) { trip = null; if (d > 0.35) { d = 0.1; tilt = usualTilt(d); } stand(); const [, y, z] = pose.eye, back = Math.atan2(z, 1 + y), n = ahead(F, H, -back); wings = { G: n.F, H: level(n.F, n.H), alt: pose.alt, down: Math.PI / 2 - pose.lean + back, roll: 0, turn: 0, climb: 0, go: 0, stop: false }; settle(); }
      else if (t !== 'fly' && wings) { wings = null; steer = null; const [, y, z] = pose.eye; d = clamp(Math.hypot(y - lift, z), LOWEST, FURTHEST); tilt = clamp(Math.atan2(z, y - lift), 0, 1.5); free = true; }
      told.tool?.(t); face.style.cursor = { pan: 'grab', orbit: 'move', travel: 'crosshair', fly: 'default' }[t]; dirty = 4;
    },
    setPace(v) { pace = v; }, pause(on) { if (wings) wings.stop = on ?? !wings.stop; wake(); },
    show(l) { Object.assign(shown, l); for (const L of lands) L.far?.show(shown); if (here) { here.near.show(shown); if (here.forms) { here.forms.group.visible = shown.landforms !== false; here.near.clearAgain(); } } renderer.shadowMap.needsUpdate = true; dirty = 4; },
    state: () => ({ F, H, d, tilt, free }), shot() { const all = { render() { api.redraw(); } }; return takeShot({ ...all, domElement: face }, null, null, '#04060d'); }, redraw() { draw(performance.now()); },
    async repaint(src) { if ((src || '') === oceanNow) return; oceanNow = src || ''; await ink; await colour.load(oceanNow); if (dead) return; sea.repaint(); dirty = 4; for (const L of lands) if (L.state === 'there') jobs.push({ at: () => near(L), gen: (function* () { yield* L.far.refine(); })(), then: () => {} }); },
    wheelOn: (e) => wheel(e), get ready() { return done >= lands.length; }, get lands() { return lands; }, get here() { return here; }, get pose() { return pose; }, renderer, camera, scenes: { space, world, tables, edge }, sea, over, km,
    // (for tests) stand somewhere at once, one moment later, is there still something to draw
    put(s) { const was = F, wasH = H; ({ F, H, d, tilt, free } = { F, H, d, tilt, free, ...s }); wings = trip = null; slid(was, wasH); tall.value = relief.at(d); lift = d < 0.2 ? heightAt(F) : 0; dirty = 4; }, step(t) { cancelAnimationFrame(raf); frame(t); }, quiet: () => !jobs.length && !loading && !coming && dirty <= 1 && !(here && wasBusy) && (asked === null || here?.L === asked || asked.broken), get busy() { return busy || jobs.length > 0; }, relief, heightAt,
    dispose() {
      dead = true; coming = null; cancelAnimationFrame(raf); ro.disconnect(); PTR.forEach(([n, f]) => face.removeEventListener(n, f)); face.removeEventListener('wheel', wheel); face.removeEventListener('webglcontextrestored', back); window.removeEventListener('keydown', kd); // (textures that the whole app shares remember the canvas: nothing of the planet may hang on it)
      window.removeEventListener('keyup', ku); window.removeEventListener('blur', blur);
      leave(); drop(spare); late.forEach((l) => drop(l.t)); for (const L of lands) L.far?.dispose(); sea.dispose(); air.dispose(); dome.geometry.dispose(); dome.material.dispose(); sky.dispose(); setMapSky(null); litT.sun.shadow.map?.dispose(); renderer.dispose(); face.remove(); renderer.forceContextLoss();
    },
  };
  busy = false; raf = requestAnimationFrame(frame); return api;
}
