import { base44 } from '@/api/base44Client';
import { kmPerMapUnit } from '@/lib/mapScale';
import { ROAD_STYLES, isArea, isWall, onRoad, onlyWays, roadBends } from '@/lib/roadPath';
import { shoreOf } from '@/lib/shoreLines';
import { shoreRuns, slices } from '@/lib/planSpot';
import { wallKind } from '@/lib/wallKinds';
import { loadLand } from '@/lib/landscape/land';
import { TREE, TREE_KM, deepestOf, finestBay, winding } from '@/lib/landscape/closeUp';
import { SPANS, roadWide } from '@/lib/landscape/roads3d';
import { TABLE_WIDTH as TABLE, readPoints } from '@/lib/landscape/tableMap';
import { TOWN_M, SETTLEMENTS } from '@/lib/landscape/settlement';
import { parseLook } from '@/lib/landscape/planBuilding';
import { footprint, readyFor } from '@/lib/landscape/buildingArt';
import { placeKind, standsOn } from '@/lib/landscape/places3d';
import { townEdge } from '@/lib/town/townDoc';
import { isBuilt, outlineFor, townShapes } from '@/lib/room/lineMap';
import { CatmullRomCurve3, Vector3 } from 'three';

// What lies around a building that stands on a map: shores, lakes, rivers, canals, roads, walls and the buildings next to
// it, as shapes to be drawn faintly under its floorplan. They lie where the 3D map draws them, and are as wide as there.
//   Each piece of ground is measured from a spot of its own, or at the scale of a building on a map miles wide its lines would shake.
const breathe = () => new Promise((r) => { setTimeout(r); }), GRID = 300;
const safe = (p) => p.then((l) => l || []).catch((err) => { console.error(err); return []; });
const isTown = (m) => SETTLEMENTS.includes(placeKind(m));

// How many metres one unit of a map is
export const metresPer = (map, maps, world) => (isTown(map) ? TOWN_M : (kmPerMapUnit(map, maps, world?.planet_radius_km) || 1) * 1000);

// ── land ──
// (a map is read once for as long as its building is open)
async function readLand(map, { maps, world }) {
  const e = base44.entities, now = (r) => !r.until_era_id && !r.hidden, [rivers, roads] = await Promise.all([safe(e.River.filter({ continent_id: map.id })), safe(e.Road.filter({ map_id: map.id }))]);
  const per = metresPer(map, maps, world); return { map, per, roads: roads.filter(now), land: await loadLand(map, { rivers: rivers.filter(now), beach: null, kmPerUnit: per / 1000 }) };
}
// The ground within `R` metres of a spot of it (map units), in metres from there
async function landRound({ map, per, land, roads }, [ox, oy], R, alive) {
  const { cols, rows } = land, W = map.width || 800, kmPerTable = (W / TABLE) * (per / 1000), near = deepestOf(TABLE, kmPerTable) + 1, bay = finestBay(W, near - 1), n = GRID, step = (R * 2) / (n - 1), up = new Float32Array(n * n);
  // below 0: under the sea, or under a lake (as closeUp has it)
  const high = (x, y) => { const [gx, gy] = land.cell(x, y), b = land.base(gx, gy, bay), k = land.bumpy(gx, gy, b), v = b + land.finer(gx, gy) + (k > 0 ? land.bumps(gx, gy, near) * k : 0), l = v > 0 && land.lake(gx, gy); return l ? Math.min(v, land.seen(gx, gy, near) - l.at) : v; };
  for (let j = 0; j < n; j++) { if (j % 12 === 11) { await breathe(); if (!alive()) return null; } for (let i = 0; i < n; i++) up[j * n + i] = high(ox + (i * step - R) / per, oy + (j * step - R) / per); }
  const rings = shoreOf((i, j) => up[j * n + i], n, n, 1), at = (v) => v * step - R, water = new Path2D(), shore = new Path2D(); water.rect(-R, -R, R * 2, R * 2);
  for (const l of rings) { l.forEach(([a, b], i) => water[i ? 'lineTo' : 'moveTo'](at(a), at(b))); water.closePath(); }
  for (const run of shoreRuns(rings, n - 1)) run.forEach(([a, b], i) => shore[i ? 'lineTo' : 'moveTo'](at(a), at(b)));
  const local = ([x, y]) => [(x - ox) * per, (y - oy) * per], ways = [], squares = new Path2D(), walls = [], rivers = [];
  // roads and canals, cut finely enough to follow their bends this close
  const lineOf = (r, straight) => { const path = new Path2D(), b = roadBends(readRoad(r.points), straight), pts = b.pts.map(local); let any = false;
    for (let i = 1; i < pts.length; i++) { const long = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); if ([0, 1].some((q) => Math.min(pts[i][q], pts[i - 1][q]) > R + 40 + long * 0.6 || Math.max(pts[i][q], pts[i - 1][q]) < -R - 40 - long * 0.6)) continue; /* (nowhere near) */ const many = b.out ? Math.max(8, Math.min(6000, Math.ceil(long / 2))) : 1, line = [pts[i - 1]]; for (let k = 1; k < many; k++) line.push(local(onRoad(b, i - 1, k / many))); line.push(pts[i]); for (const s of slices(line, R + 40)) { any = true; s.forEach((q, k) => path[k ? 'lineTo' : 'moveTo'](...q)); } } return any ? path : null; };
  const real = Math.min(1, TREE_KM / kmPerTable / TREE), metre = 1 / (kmPerTable * 1000), one = roadWide(real, 0, { held: false, real }) / metre; // (how wide a road of width 1 is, in metres)
  for (const r of onlyWays(roads)) { if (r.style === 'sea') continue; const path = lineOf(r, ROAD_STYLES[r.style]?.straight); if (path) ways.push({ path, wide: one * (SPANS[r.style] || 1) * (Number(r.width) || 1), wet: r.style === 'canal' }); }
  for (const r of roads.filter(isArea)) { readPoints(r.points).map(local).forEach((q, i) => squares[i ? 'lineTo' : 'moveTo'](...q)); squares.closePath(); }
  for (const r of roads.filter(isWall)) { const path = lineOf(r); if (path) walls.push({ path, wide: wallKind(r).thick || 0.5 }); }
  for (const r of land.rivers) {
    const pts = r.points.map((q) => new Vector3((q.x / (cols - 1) - 0.5) * TABLE, 0, (q.y / (rows - 1) - 0.5) * TABLE * (rows / cols))), wide = Math.max(0.06, (r.points[(r.points.length - 1) >> 1]?.w ?? 0.5) * 0.15) * real ** 0.8; if (pts.length < 2) continue;
    const line = (pts.length > 2 ? new CatmullRomCurve3(pts, false, 'centripetal').getPoints(Math.min(1500, pts.length * 24)) : pts).map((q) => [q.x, q.z]), h = map.height || 600, D = TABLE * (rows / cols), cx = (ox / W - 0.5) * TABLE, cz = (oy / h - 0.5) * D, far = R * metre + wide * 2, out = (x, z) => [((x / TABLE + 0.5) * W - ox) * per, ((z / D + 0.5) * h - oy) * per], path = new Path2D(); let on = false, any = false;
    for (let i = 1; i < line.length; i++) { const a = line[i - 1], b = line[i]; if (Math.max(a[0], b[0]) < cx - far || Math.min(a[0], b[0]) > cx + far || Math.max(a[1], b[1]) < cz - far || Math.min(a[1], b[1]) > cz + far) { on = false; continue; } if (!on) path.moveTo(...out(...a)); on = any = true; winding(a, b, wide, cx, cz, far, far, (x, z) => path.lineTo(...out(x, z))); path.lineTo(...out(...b)); }
    if (any) rivers.push({ path, wide: wide / metre });
  }
  return { from: [ox, oy], per, scale: 1, water, shore, ways, squares, walls, rivers };
}
const readRoad = (v) => { let p = v; if (typeof p === 'string') { try { p = JSON.parse(p); } catch { p = []; } } return (Array.isArray(p) ? p : []).filter((q) => Array.isArray(q) && Number.isFinite(q[0]) && Number.isFinite(q[1])); }; // (with how much each point bends)

// ── what else stands there ──
async function nextTo(host, per, [ox, oy], R, { pins, maps, self }) {
  const byId = new Map(maps.map((m) => [m.id, m])), near = pins.filter((p) => p.map_id === host.id && p.id !== self && Math.hypot(p.x - ox, p.y - oy) * per < R).map((p) => ({ p, m: standsOn(p, byId) })).filter(({ m }) => m && placeKind(m) === 'floorplan')
    .sort((a, b) => Math.hypot(a.p.x - ox, a.p.y - oy) - Math.hypot(b.p.x - ox, b.p.y - oy)).slice(0, 40); if (!near.length) return [];
  await readyFor(near.map((q) => q.m)).catch(() => false); const out = [];
  for (const { p, m } of near) { await breathe(); try { const { width, depth } = footprint(m, p.building_look); out.push({ x: p.x, y: p.y, turn: (parseLook(p.building_look).turn * Math.PI) / 180, w: width, d: depth }); } catch (err) { console.error(err); } } return out;
}

// What is known of the map a building stands on, and of the land under it where that is a town with a border of its own.
export async function readGround(host, { maps, pins, world }) {
  if (!isTown(host)) return { host, per: metresPer(host, maps, world), land: await readLand(host, { maps, world }) };
  const edge = townEdge(host), pin = edge && pins.find((p) => p.linked_map_id === host.id && maps.some((m) => m.id === p.map_id && !isTown(m))), under = pin && maps.find((m) => m.id === pin.map_id);
  return { host, per: TOWN_M, town: await townShapes(host), under: under ? { pin, at: edge.at, ...parseLook(pin.building_look), land: await readLand(under, { maps, world }) } : null };
}
// The pieces to draw around a spot of that map, out to `R` metres. self: the pin of the building itself
export async function groundRound(known, spot, R, { pins, maps, self, alive = () => true }) {
  const { host, per, land, town, under } = known, out = { spot, R, per, houses: await nextTo(host, per, spot, R, { pins, maps, self }), land: null, town: null, under: null };
  if (land) out.land = await landRound(land, spot, R, alive);
  if (town) out.town = town;
  if (under) { const a = (under.turn * Math.PI) / 180, k = (TOWN_M * under.size) / under.land.per, u = (spot[0] - under.at[0]) * k, v = (spot[1] - under.at[1]) * k; out.under = { ...under, a, land: await landRound(under.land, [under.pin.x + u * Math.cos(a) - v * Math.sin(a), under.pin.y + u * Math.sin(a) + v * Math.cos(a)], R * under.size, alive) }; }
  return alive() ? out : null;
}

// ── drawing ──
const isDark = (colour) => { const s = String(colour), n = parseInt(s.slice(1), 16), [r, g, b] = s[0] === '#' ? [n >> 16, (n >> 8) & 255, n & 255] : s.match(/[\d.]+/g)?.map(Number) || [255, 255, 255]; return r * 0.3 + g * 0.59 + b * 0.11 < 128; }; // (#rrggbb or rgb(…))
const inkOn = (paper) => (isDark(paper) ? { water: '#6fc0ea', edge: '#d3efff', way: '#e2c894', kerb: '#fff3d6', built: '#f1ece2' } : { water: '#4f9cc4', edge: '#17506f', way: '#b08d56', kerb: '#5e4322', built: '#4a4038' });
let sheet = null;
// Draws it faintly. x: the canvas, with plan squares `c` dots wide from its origin · spot: { at (the spot of the plan), x, y (where
// that is on the map), turn, size } · metre: how long a square is, in metres · much: how plainly
export function drawGround(x, got, spot, { c, metre, paper = '#ffffff', much = 0.5 }) {
  const { width, height } = x.canvas; sheet ||= document.createElement('canvas'); if (sheet.width !== width || sheet.height !== height) { sheet.width = width; sheet.height = height; }
  const g = sheet.getContext('2d'), ink = inkOn(paper), k = c / (metre * spot.size), T = x.getTransform(), line = 1.6 / k; // k: dots to a metre of ground · line: a thin line
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.clearRect(0, 0, width, height); g.setTransform(T);
  g.translate(spot.at[0] * c, spot.at[1] * c); g.rotate((-spot.turn * Math.PI) / 180); g.scale(k, k); g.lineJoin = g.lineCap = 'round'; // from here on: metres of the map, from where the building stands
  const landOn = (l, thin) => {
    g.fillStyle = ink.water; g.fill(l.water, 'evenodd'); g.strokeStyle = ink.edge; g.lineWidth = thin * 1.3; g.stroke(l.shore);
    for (const r of l.rivers) for (const [s, more] of [[ink.edge, thin * 2], [ink.water, 0]]) { g.strokeStyle = s; g.lineWidth = r.wide + more; g.stroke(r.path); }
    g.fillStyle = ink.way; g.fill(l.squares);
    g.lineCap = 'butt'; for (const wet of [true, false]) { const list = l.ways.filter((w) => w.wet === wet); for (const [s, more] of [[wet ? ink.edge : ink.kerb, thin * 2], [wet ? ink.water : ink.way, 0]]) for (const w of list) { g.strokeStyle = s; g.lineWidth = w.wide + more; g.stroke(w.path); } }
    g.strokeStyle = ink.built; for (const w of l.walls) { g.lineWidth = Math.max(w.wide, thin * 2); g.stroke(w.path); } g.lineCap = 'round';
  };
  if (got.land) { g.save(); g.translate((got.land.from[0] - spot.x) * got.per, (got.land.from[1] - spot.y) * got.per); landOn(got.land, line); g.restore(); }
  if (got.under?.land) { const u = got.under, l = u.land; g.save(); g.translate((u.at[0] - spot.x) * TOWN_M, (u.at[1] - spot.y) * TOWN_M); g.rotate(-u.a); g.scale(1 / u.size, 1 / u.size); g.translate((l.from[0] - u.pin.x) * l.per, (l.from[1] - u.pin.y) * l.per); landOn(l, line * u.size); g.restore(); }
  if (got.town) {
    const t = got.town, thin = line / TOWN_M; g.save(); g.scale(TOWN_M, TOWN_M); g.translate(-spot.x, -spot.y);
    g.fillStyle = ink.water; g.fill(t.wet, 'evenodd'); g.strokeStyle = ink.edge; g.lineWidth = thin * 1.3; g.stroke(t.wet); g.fillStyle = ink.way; g.fill(t.ways, 'evenodd'); g.strokeStyle = ink.kerb; g.lineWidth = thin; g.stroke(t.ways);
    g.strokeStyle = ink.built; if (t.ring) { g.lineCap = 'butt'; g.lineWidth = Math.max(2.4, t.wall.thick * 4); g.beginPath(); for (const p of t.ring) { const a = (Math.cos(p.rot) * p.len) / 2, b = (Math.sin(p.rot) * p.len) / 2; g.moveTo(p.x - a, p.y - b); g.lineTo(p.x + a, p.y + b); } g.stroke(); }
    g.lineWidth = thin; const far = (got.R * 1.2) / TOWN_M; for (const s of t.stamps) { if (!isBuilt(s) || Math.hypot(s.x - spot.x, s.y - spot.y) > far) continue; g.save(); g.translate(s.x, s.y); g.rotate(s.rot || 0); g.stroke(outlineFor(s)); g.restore(); } g.restore();
  }
  g.strokeStyle = ink.built; g.lineWidth = line; for (const h of got.houses) { g.save(); g.translate((h.x - spot.x) * got.per, (h.y - spot.y) * got.per); g.rotate(h.turn); g.strokeRect(-h.w / 2, -h.d / 2, h.w, h.d); g.restore(); }
  // it fades away before its own edge is reached
  const mx = (got.spot[0] - spot.x) * got.per, my = (got.spot[1] - spot.y) * got.per, fade = g.createRadialGradient(mx, my, got.R * 0.72, mx, my, got.R * 0.98); fade.addColorStop(0, '#000'); fade.addColorStop(1, 'rgba(0,0,0,0)'); g.globalCompositeOperation = 'destination-in'; g.fillStyle = fade; g.fillRect(mx - got.R * 3, my - got.R * 3, got.R * 6, got.R * 6);
  x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = much; x.drawImage(sheet, 0, 0); x.restore();
}
