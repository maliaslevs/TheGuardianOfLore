import { isHousePin } from '@/lib/housePins';
import { base44 } from '@/api/base44Client';
import { allBiomes, makeBiomeLookup } from '@/lib/biomes';
import { drawPlan, floorsTopDown, parsePlan } from '@/lib/floorplan';
import { inPoly } from '@/lib/floorplanGeom';
import { hasBold } from '@/lib/fonts';
import { beachOf } from '@/lib/beach';
import { ROAD_STYLES, isArea, isWall, onlyWays, roadLine } from '@/lib/roadPath';
import { kmPerMapUnit } from '@/lib/mapScale';
import { groundColour, hash, loadLand, soft } from '@/lib/landscape/land';
import { readPoints } from '@/lib/landscape/tableMap';
import { KIND_INFO, mapKind } from '@/lib/mapKinds';
import { renderTownSnapshot } from '@/lib/town/townScene';
import { shoreOf } from '@/lib/shoreLines';
import { landInk, planInk, townInk } from '@/lib/room/lineMap';

// Any map drawn as a sheet that can lie on a table: a landmass or a kingdom in
// ink on parchment, a town as it was painted, a building's floorplan. It knows
// what is where on it, so a spot someone points at can be travelled to.
export const PAPERS = [['old', 'Old parchment'], ['line', 'Line drawing'], ['colour', 'Hand-coloured'], ['blue', 'Blueprint'], ['light', 'Glowing display']];
const PALETTE = {
  line: { paper: '#efe5cd', edge: '#94764a', ink: '#2f2418', sea: '#e0dcc8', land: '#f3ebd6', far: 1, accent: '#96351f' },
  old: { paper: '#dcc291', edge: '#7a5326', ink: '#3a2412', sea: '#cdb283', land: '#e2ca9a', far: 0.8, accent: '#8c2f1c' },
  colour: { paper: '#e9dcbc', edge: '#94764a', ink: '#33261a', sea: '#b9cbc4', land: '#dfd3a8', far: 0.22, accent: '#a2371f' },
  blue: { paper: '#1d3f6b', edge: '#122a4a', ink: '#e4eefb', sea: '#1a3861', land: '#28527f', far: 1, accent: '#ffd27a' },
  light: { paper: '#06131f', edge: '#0b2a3c', ink: '#8fe9ff', sea: '#071a2a', land: '#0e3a4d', far: 1, accent: '#ffc45e' },
};
export const paperOf = (k) => PALETTE[k] || PALETTE.old;
const safe = (p) => p.catch(() => []), rgb = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const sheetOf = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(2, Math.round(w)); c.height = Math.max(2, Math.round(h)); return c; };
const breathe = () => new Promise((r) => { setTimeout(r); });
const outlineOf = (v) => { try { const p = JSON.parse(v || 'null'); return Array.isArray(p) && p.length > 2 ? p : null; } catch { return null; } };


// ── the sheet ──
function paper(x, W, H, pal, seed) {
  x.fillStyle = pal.paper; x.fillRect(0, 0, W, H); const k = Math.max(W, H) / 1024, worn = pal === PALETTE.old || pal === PALETTE.colour;
  if (worn) {
    for (let i = 0; i < 90; i++) { const a = hash(i, seed), b = hash(i + 0.5, seed + 3), r = (30 + hash(i, seed + 7) * 130) * k, g = x.createRadialGradient(a * W, b * H, 0, a * W, b * H, r), dark = hash(i, seed + 9) < 0.55; g.addColorStop(0, dark ? 'rgba(110,70,25,.07)' : 'rgba(255,240,205,.09)'); g.addColorStop(1, 'rgba(120,80,30,0)'); x.fillStyle = g; x.fillRect(0, 0, W, H); }
    x.lineWidth = 0.7 * k; for (let i = 0; i < 520; i++) { x.strokeStyle = i % 2 ? 'rgba(80,50,15,.09)' : 'rgba(255,245,215,.11)'; const a = hash(i, seed + 11) * W, b = hash(i, seed + 13) * H, l = 14 * k, t = hash(i, seed + 17) * 7; x.beginPath(); x.moveTo(a, b); x.lineTo(a + Math.cos(t) * l, b + Math.sin(t) * l); x.stroke(); }
  }
  for (const [ax, ay, bx, by] of [[0, 0, 0.09, 0], [1, 0, 0.91, 0], [0, 0, 0, 0.09], [0, 1, 0, 0.91]]) { const g = x.createLinearGradient(ax * W, ay * H, bx * W, by * H); g.addColorStop(0, `${pal.edge}${worn ? 'aa' : '88'}`); g.addColorStop(1, `${pal.edge}00`); x.fillStyle = g; x.fillRect(0, 0, W, H); }
}
// folds, and an edge that has frayed
function wear(x, W, H, seed) {
  const k = Math.max(W, H) / 1024;
  for (const [a, b, c, d] of [[W / 3, 0, W / 3, H], [(W * 2) / 3, 0, (W * 2) / 3, H], [0, H / 2, W, H / 2]]) for (const [o, s] of [[0, 'rgba(60,35,10,.13)'], [1.6 * k, 'rgba(255,245,215,.2)']]) { x.strokeStyle = s; x.lineWidth = 1.5 * k; x.beginPath(); x.moveTo(a + o, b + o); x.lineTo(c + o, d + o); x.stroke(); }
  x.save(); x.globalCompositeOperation = 'destination-out'; const bite = (len, at) => { x.beginPath(); x.moveTo(...at(-20, -20)); for (let i = 0; i <= len; i += 5 * k) x.lineTo(...at(i, (1.2 + soft(i / (26 * k) + seed, 3) * 5 + (soft(i / (150 * k), seed) > 0.72 ? 6 : 0)) * k)); x.lineTo(...at(len + 20, -20)); x.closePath(); x.fill(); };
  bite(W, (u, v) => [u, v]); seed += 5; bite(W, (u, v) => [u, H - v]); seed += 5; bite(H, (u, v) => [v, u]); seed += 5; bite(H, (u, v) => [W - v, u]); x.restore();
}
function frame(x, W, H, box, pal, name, font, k) {
  const { x: a, y: b, w, h } = box, band = 15 * k; x.save(); x.strokeStyle = x.fillStyle = pal.ink; x.globalAlpha = 0.85; x.lineWidth = 2.4 * k; x.strokeRect(a, b, w, h); x.lineWidth = 1.2 * k; x.strokeRect(a - band, b - band, w + band * 2, h + band * 2); x.lineWidth = 2.8 * k; x.strokeRect(a - band - 5 * k, b - band - 5 * k, w + band * 2 + 10 * k, h + band * 2 + 10 * k);
  // a running scroll between the lines
  x.lineWidth = 1.3 * k; x.globalAlpha = 0.7; const run = (len, at) => { const n = Math.max(4, Math.round(len / (30 * k))), s = len / n; for (let i = 0; i < n; i++) { const m = i % 2 ? 1 : -1, u = (i + 0.5) * s; x.beginPath(); for (let j = 0; j <= 22; j++) { const t = j / 22, q = t * Math.PI * 2.6, r = (1 - t) * band * 0.36; const [p, o] = at(u + s * 0.1 + Math.cos(q) * r, band / 2 + Math.sin(q) * r * m); if (j) x.lineTo(p, o); else x.moveTo(p, o); } x.stroke(); x.beginPath(); x.moveTo(...at(u - s / 2, band / 2)); x.quadraticCurveTo(...at(u - s * 0.1, band / 2 + m * band * 0.42), ...at(u + s * 0.1 + band * 0.36, band / 2)); x.stroke(); } };
  run(w, (u, v) => [a + u, b - band + v]); run(w, (u, v) => [a + u, b + h + v]); run(h, (u, v) => [a - band + v, b + u]); run(h, (u, v) => [a + w + v, b + u]);
  x.globalAlpha = 1; for (const p of [a - band / 2, a + w + band / 2]) for (const q of [b - band / 2, b + h + band / 2]) { x.fillStyle = pal.paper; x.beginPath(); x.arc(p, q, band * 0.95, 0, 7); x.fill(); x.fillStyle = pal.ink; x.lineWidth = 2 * k; x.stroke(); x.beginPath(); for (let i = 0; i < 16; i++) { const r = (i % 2 ? 0.26 : 0.75) * band, t = (i / 16) * Math.PI * 2; x.lineTo(p + Math.cos(t) * r, q + Math.sin(t) * r); } x.closePath(); x.fill(); }
  let px = 44 * k; x.fillStyle = pal.ink; x.textAlign = 'center'; x.textBaseline = 'middle'; do { x.font = `${hasBold(font) ? 700 : 400} ${px}px ${font}`; px -= 2; } while (x.measureText(name).width > w * 0.8 && px > 10 * k); const mid = (b - band - 5 * k) * 0.56, half = x.measureText(name).width / 2 + 22 * k; x.fillText(name, W / 2, mid);
  x.lineWidth = 1.6 * k; for (const s of [-1, 1]) { x.beginPath(); x.moveTo(W / 2 + s * half, mid); x.lineTo(W / 2 + s * (half + 70 * k), mid); x.stroke(); x.beginPath(); x.arc(W / 2 + s * half, mid, 3.4 * k, 0, 7); x.fill(); } x.restore();
}
function compass(x, cx, cy, R, pal, font) {
  x.save(); x.translate(cx, cy); x.strokeStyle = x.fillStyle = pal.ink; x.globalAlpha = 0.8; x.lineWidth = R * 0.03; for (const r of [0.62, 0.7]) { x.beginPath(); x.arc(0, 0, R * r, 0, 7); x.stroke(); }
  for (let i = 0; i < 8; i++) { x.save(); x.rotate((i * Math.PI) / 4); const L = R * (i % 2 ? 0.55 : 0.92), w = R * 0.13; x.beginPath(); x.moveTo(0, -L); x.lineTo(w, -w); x.lineTo(0, 0); x.closePath(); x.fill(); x.beginPath(); x.moveTo(0, -L); x.lineTo(-w, -w); x.lineTo(0, 0); x.closePath(); x.fillStyle = pal.paper; x.fill(); x.stroke(); x.fillStyle = pal.ink; x.restore(); }
  x.font = `700 ${R * 0.34}px ${font}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('N', 0, -R * 1.12); x.restore();
}
// brings a painted picture into the colours of the sheet: dark becomes ink, light becomes paper
function dye(x, r, pal, much) {
  const img = x.getImageData(r.x, r.y, r.w, r.h), d = img.data, a = rgb(pal.ink), b = rgb(pal.paper); for (let i = 0; i < d.length; i += 4) { const l = Math.min(1, ((d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) / 255) * 1.12); for (let q = 0; q < 3; q++) d[i + q] += (a[q] + (b[q] - a[q]) * l - d[i + q]) * much; } x.putImageData(img, r.x, r.y);
}

// ── what is written on it ──
function writer(x, box, pal, font, k) {
  const taken = [], free = (r) => r.x > box.x && r.y > box.y && r.x + r.w < box.x + box.w && r.y + r.h < box.y + box.h && !taken.some((t) => r.x < t.x + t.w && r.x + r.w > t.x && r.y < t.y + t.h && r.y + r.h > t.y);
  const put = (text, p, q, px, { italic = false, colour = pal.ink, wide = 0, spots = [[0, 0]] } = {}) => {
    x.font = `${italic ? 'italic ' : ''}${hasBold(font) ? 600 : 400} ${px}px ${font}`; x.letterSpacing = `${wide * px}px`; const w = x.measureText(text).width, h = px * 1.1; let done = false;
    for (const [i, j] of spots) { const r = { x: p + i * (w / 2 + 9 * k) - w / 2, y: q + j * px * 1.15 - h / 2, w, h }; if (!free(r)) continue; taken.push(r); x.lineJoin = 'round'; x.textAlign = 'left'; x.textBaseline = 'middle'; x.globalAlpha = 0.75; x.strokeStyle = pal.land; x.lineWidth = px * 0.26; x.strokeText(text, r.x, r.y + h / 2); x.globalAlpha = 1; x.fillStyle = colour; x.fillText(text, r.x, r.y + h / 2); done = true; break; }
    x.letterSpacing = '0px'; return done;
  };
  return { put, block: (r) => taken.push(r) };
}
const AROUND = [[1, 0], [-1, 0], [0, -1.05], [0, 1.05], [1, -0.9], [-1, 0.9]];
// the roofs of the buildings that stand on a town's map
// → [{ m: the building's map, p: its pin }]
async function housesOf(pins) {
  const [{ readyFor }, { standsOn, placeKind }] = await Promise.all([import('@/lib/landscape/buildingArt'), import('@/lib/landscape/places3d')]), ids = [...new Set(pins.map((p) => p.linked_map_id).filter(Boolean))];
  const byId = new Map((ids.length ? await safe(base44.entities.WorldMap.filter({ id: { $in: ids } })) : []).map((m) => [m.id, m]));
  await readyFor(pins.map((p) => standsOn(p, byId)));
  return pins.map((p) => ({ p, m: standsOn(p, byId) })).filter(({ m }) => m && placeKind(m) === 'floorplan');
}
async function drawHouses(x, pins, to, k) {
  const [{ drawBuilding }, { TOWN_M }, list] = await Promise.all([import('@/lib/landscape/buildingArt'), import('@/lib/landscape/settlement'), housesOf(pins)]); for (const { p, m } of list) drawBuilding(x, m, p.building_look, ...to(p.x, p.y), k / TOWN_M);
}
// how much of the ground each covers, for a line drawing
async function roofsOf(pins) {
  const [{ footprint }, { parseLook }, { TOWN_M }, list] = await Promise.all([import('@/lib/landscape/buildingArt'), import('@/lib/landscape/planBuilding'), import('@/lib/landscape/settlement'), housesOf(pins)]);
  return list.map(({ p, m }) => { const { width, depth } = footprint(m, p.building_look); return { x: p.x, y: p.y, turn: (parseLook(p.building_look).turn * Math.PI) / 180, w: width / TOWN_M, d: depth / TOWN_M }; });
}
function pinsOn(x, w, places, to, pal, k) {
  const pts = places.map((p) => ({ p, at: to(p.x, p.y) })); pts.forEach(({ at: [a, b] }) => w.block({ x: a - 7 * k, y: b - 7 * k, w: 14 * k, h: 14 * k }));
  for (const { p, at: [a, b] } of pts) {
    x.fillStyle = x.strokeStyle = pal.ink; x.lineWidth = 1.7 * k; const big = p.kind === 'city' || p.kind === 'kingdom';
    if (p.kind === 'floorplan') { x.fillStyle = pal.accent; x.beginPath(); x.moveTo(a - 6 * k, b + 5 * k); x.lineTo(a - 6 * k, b - 2 * k); x.lineTo(a, b - 8 * k); x.lineTo(a + 6 * k, b - 2 * k); x.lineTo(a + 6 * k, b + 5 * k); x.closePath(); x.fill(); x.stroke(); }
    else { x.fillStyle = pal.paper; x.beginPath(); x.arc(a, b, (big ? 8 : 5.5) * k, 0, 7); x.fill(); x.stroke(); x.fillStyle = p.kind ? pal.accent : pal.ink; x.beginPath(); x.arc(a, b, (big ? 4 : 2.6) * k, 0, 7); x.fill(); }
  }
  for (const { p, at: [a, b] } of pts.sort((q, r) => !!r.p.kind - !!q.p.kind)) if (p.name) w.put(p.name, a, b, (p.kind === 'city' ? 21 : p.kind ? 18 : 16) * k, { spots: AROUND });
}

// ── the kinds of map ──
const dryOn = (land) => (a, b) => land.up(...land.cell(a, b)) > 0 && !land.lakeDepth(...land.cell(a, b));
// what a map of land shows, as it is now
async function readLand(map) {
  const e = base44.entities, [rivers, roads, terr, labels, world] = await Promise.all([safe(e.River.filter({ continent_id: map.id })), safe(e.Road.filter({ map_id: map.id })), safe(e.Territory.filter({ map_id: map.id })), safe(e.MapLabel.filter({ map_id: map.id })), e.World.get(map.world_id).catch(() => null)]);
  const customs = world?.universe_id ? await safe(e.Biome.filter({ universe_id: world.universe_id })) : [];
  const now = (r) => !r.until_era_id && !r.hidden, over = [map]; for (let m = map; m?.parent_map_id && over.length < 9;) { m = await e.WorldMap.get(m.parent_map_id).catch(() => null); if (m) over.push(m); } // (the landmass it lies on decides its beaches)
  const land = await loadLand(map, { biomeLookup: makeBiomeLookup(allBiomes(customs)), rivers: rivers.filter(now), beach: beachOf(map, over), kmPerUnit: kmPerMapUnit(map, over, world?.planet_radius_km) }); await breathe();
  return { land, roads: roads.filter(now), realms: terr.filter((t) => !t.era_id), labels: labels.filter(now) };
}
async function drawLand(x, map, box, pal, k, { pins, places, w, look }) {
  const { land, roads, realms: terr, labels } = await readLand(map), { cols, rows } = land;
  const W = map.width || 800, H = map.height || 600, gx = (c) => box.x + (c / (cols - 1)) * box.w, gy = (c) => box.y + (c / (rows - 1)) * box.h, to = (a, b) => [box.x + (a / W) * box.w, box.y + (b / H) * box.h];
  x.save(); x.beginPath(); x.rect(box.x, box.y, box.w, box.h); x.clip(); x.fillStyle = pal.sea; x.globalAlpha = 0.75; x.fillRect(box.x, box.y, box.w, box.h); x.globalAlpha = 1;
  const shore = new Path2D(); for (const line of shoreOf(land.up, cols, rows, Math.max(1, cols / 420))) { line.forEach(([a, b], i) => (i ? shore.lineTo(gx(a), gy(b)) : shore.moveTo(gx(a), gy(b)))); shore.closePath(); } x.lineJoin = 'round';
  for (const [r, a] of [[30, 0.16], [20, 0.26], [11, 0.4]]) { x.strokeStyle = pal.ink; x.globalAlpha = a; x.lineWidth = (r * 2 + 1.8) * k; x.stroke(shore); x.globalAlpha = 1; x.strokeStyle = pal.sea; x.lineWidth = r * 2 * k; x.stroke(shore); } // ripples along the coast
  x.fillStyle = pal.land; x.fill(shore, 'evenodd'); await breathe();
  const ponds = new Path2D(); for (const { line } of land.trees.lakes) { for (let i = 0; i < line.length; i += 2) ponds[i ? 'lineTo' : 'moveTo'](...to(line[i], line[i + 1])); ponds.closePath(); } // (lakes above the sea)
  // hill shade and the colours of the ground
  const tw = 420, th = Math.round((tw * rows) / cols), c = sheetOf(tw, th), cx = c.getContext('2d'), img = cx.createImageData(tw, th), base = rgb(pal.land), ink = rgb(pal.ink), dark = look === 'blue' || look === 'light', d = 1.4 * (cols / tw);
  for (let j = 0; j < th; j++) { if (j % 90 === 89) await breathe(); for (let i = 0; i < tw; i++) { const a = (i / (tw - 1)) * (cols - 1), b = (j / (th - 1)) * (rows - 1), up = land.up(a, b), o = (j * tw + i) * 4; if (up <= -0.03) continue; const s = Math.max(-1, Math.min(1, (land.up(a + d, b + d) - land.up(a - d, b - d)) * 9)), g = groundColour(land, a, b, 0, 0, up, cols / tw), l = (g[0] * 0.3 + g[1] * 0.59 + g[2] * 0.11) / 255; for (let q = 0; q < 3; q++) { const flat = dark ? base[q] + (ink[q] - base[q]) * Math.min(0.4, up * 0.5) : base[q] * (0.86 + l * 0.24); img.data[o + q] = (flat + (g[q] * 1.12 - flat) * (1 - pal.far)) * (1 - s * (dark ? -0.25 : 0.24)); } img.data[o + 3] = 255; } }
  cx.putImageData(img, 0, 0); x.save(); x.clip(shore, 'evenodd'); x.imageSmoothingQuality = 'high'; x.drawImage(c, box.x, box.y, box.w, box.h); x.restore(); await breathe();
  // woods and mountains, drawn as little pictures
  const step = 15 * k; x.lineWidth = 1.25 * k; x.lineCap = 'round'; x.strokeStyle = pal.ink; const cell = (p, q) => [((p - box.x) / box.w) * (cols - 1), ((q - box.y) / box.h) * (rows - 1)];
  for (let j = 0, q = box.y + step; q < box.y + box.h; q += step * 0.8, j++) for (let i = 0, p = box.x + (j % 2) * step * 0.5; p < box.x + box.w; p += step, i++) {
    const a = p + (hash(i, j) - 0.5) * step * 0.7, b = q + (hash(j, i + 9) - 0.5) * step * 0.6, [ca, cb] = cell(a, b), up = land.up(ca, cb); if (up < 0.02) continue;
    if (up > 0.3 && hash(i + 3, j) < 0.42 + up * 0.4) { const s = (9 + up * 17) * k; x.globalAlpha = 0.85; x.fillStyle = pal.land; x.beginPath(); x.moveTo(a - s * 0.75, b + s * 0.4); x.lineTo(a - s * 0.1, b - s * 0.7); x.lineTo(a + s * 0.12, b - s * 0.5); x.lineTo(a + s * 0.75, b + s * 0.4); x.fill(); x.stroke(); x.globalAlpha = 0.55; x.beginPath(); for (let n = 0; n < 4; n++) { x.moveTo(a + s * (0.05 + n * 0.14), b + s * (-0.5 + n * 0.2)); x.lineTo(a + s * (0.0 + n * 0.14), b + s * 0.3); } x.stroke(); continue; }
    if (up > 0.3) continue; const g = land.cover(ca, cb); if (!g.tree || hash(i, j + 5) > g.thick * 0.75) continue; const s = 4.6 * k; x.globalAlpha = 0.6; x.fillStyle = pal.land; x.beginPath(); if (/pine/.test(g.tree)) { x.moveTo(a - s * 0.7, b + s * 0.6); x.lineTo(a, b - s * 1.3); x.lineTo(a + s * 0.7, b + s * 0.6); x.closePath(); } else x.arc(a, b - s * 0.3, s * 0.8, 0, 7); x.fill(); x.stroke(); x.beginPath(); x.moveTo(a, b + s * 0.5); x.lineTo(a, b + s * 1.2); x.stroke(); }
  x.globalAlpha = 1; x.fillStyle = pal.sea; x.fill(ponds); x.strokeStyle = pal.ink; x.lineWidth = 1.6 * k; x.stroke(ponds); x.lineWidth = 2.5 * k; x.stroke(shore);
  const path = (pts) => { x.beginPath(); pts.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); };
  x.globalAlpha = 0.75; x.lineWidth = 2 * k; for (const r of land.rivers) { path(r.points.map((q) => [gx(q.x), gy(q.y)])); x.stroke(); }
  for (const r of roads.filter(isArea)) { path(readPoints(r.points).map((q) => to(...q))); x.closePath(); x.globalAlpha = 0.3; x.fillStyle = pal.ink; x.fill(); x.globalAlpha = 0.75; } // (squares)
  for (const r of roads.filter(isWall)) { const l = roadLine(readPoints(r.points)).map((q) => to(...q)); path(l); x.lineWidth = 2.2 * k; x.stroke(); path(l); x.setLineDash([2.4 * k, 6 * k]); x.lineWidth = 6.5 * k; x.stroke(); x.setLineDash([]); } // (great walls)
  for (const r of onlyWays(roads)) { path(roadLine(readPoints(r.points), ROAD_STYLES[r.style]?.straight).map((q) => to(...q))); x.setLineDash([9 * k, 6 * k]); x.lineWidth = 2.2 * k * Math.min(2, r.width || 1); x.stroke(); x.setLineDash([]); }
  const realms = terr.map((t) => ({ t, pts: readPoints(t.points).map((q) => to(...q)) })).filter((q) => q.pts.length > 2);
  for (const { t, pts } of realms) { path(pts); x.closePath(); x.globalAlpha = 0.9; x.strokeStyle = look === 'colour' ? t.color || pal.accent : pal.accent; x.setLineDash([12 * k, 5 * k, 2 * k, 5 * k]); x.lineWidth = 2.6 * k; x.stroke(); x.setLineDash([]); }
  const edge = outlineOf(map.focus_outline); if (edge) { x.beginPath(); x.rect(box.x, box.y, box.w, box.h); edge.forEach((q, i) => (i ? x.lineTo(...to(...q)) : x.moveTo(...to(...q)))); x.closePath(); x.globalAlpha = 0.5; x.fillStyle = pal.paper; x.fill('evenodd'); path(edge.map((q) => to(...q))); x.closePath(); x.globalAlpha = 0.9; x.strokeStyle = pal.accent; x.lineWidth = 3 * k; x.stroke(); }
  x.globalAlpha = 0.16; x.strokeStyle = pal.ink; x.lineWidth = 1.2 * k; const n = 6; for (let i = 1; i < n; i++) { path([[box.x + (box.w * i) / n, box.y], [box.x + (box.w * i) / n, box.y + box.h]]); x.stroke(); } const m = Math.max(2, Math.round((n * box.h) / box.w)); for (let i = 1; i < m; i++) { path([[box.x, box.y + (box.h * i) / m], [box.x + box.w, box.y + (box.h * i) / m]]); x.stroke(); } x.globalAlpha = 1; x.restore();
  pinsOn(x, w, places, to, pal, k);
  for (const { t, pts } of realms) if (t.name) { const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]); w.put(t.name.toUpperCase(), (Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2, 25 * k, { wide: 0.18, colour: pal.accent, spots: [[0, 0], [0, -1.6], [0, 1.6], [0, 3], [0, -3]] }); }
  for (const l of labels) if (l.text) w.put(l.text, ...to(l.x, l.y), 21 * k, { italic: true, wide: 0.06, spots: [[0, 0], [0, 1.4], [0, -1.4]] });
  return { dry: dryOn(land), region: { x: 0, y: 0, w: W, h: H }, pins };
}

const drawnMaps = new Map(); let line = Promise.resolve();
// → { canvas, ar, box (the map itself on the sheet, 0–1), map, kind, floor, floors, places: [{ id, x, y, name, kind, map }], rooms, dry(x, y), at(u, v) → [x, y], on(x, y) → [u, v] }
//   lines: as a line drawing, whatever the paper; then also paint(canvas, { scale, left, top, zoom }): any part of it, at any size, always sharp (zoom: how much closer than usual; lines and names grow more slowly than that)
//   x, y are in the map's own units (squares, for a floorplan); null when there is no such map any more
export function chartOf(id, { look = 'old', size = 1024, floor = '', font = 'Georgia, serif', lines = look === 'line', fresh = false, keep = true } = {}) { // keep: false for a picture too big to hold on to
  const key = [id, look, size, floor, font, lines ? 1 : 0].join('|'), had = drawnMaps.get(key); if (had && !fresh && performance.now() - had.at < 20000) return had.job;
  const job = (line = line.catch(() => {}).then(async () => { // one at a time, so the room keeps moving
    let map = null; try { map = await base44.entities.WorldMap.get(id); } catch { return null; } if (!map) return null; const sig = `${map.updated_date}|${(map.canvas_data || '').length}|${map.name}|${map.heightmap_url || ''}`;
    if (had?.sig === sig) { const was = await had.job; if (was) return was; } const kind = mapKind(map), plan = kind === 'floorplan' ? parsePlan(map.canvas_data, map.building_type) : null, pal = paperOf(look); let region = { x: 0, y: 0, w: map.width || 800, h: map.height || 600 }, fl = null;
    if (plan) { const list = plan.floors.filter((f) => f.walls.length || f.rooms.length); fl = list.find((f) => f.id === floor) || list.find((f) => f.level === 0) || list[0] || plan.floors[0]; const pts = [...(fl._faces?.rooms || []).flatMap((q) => q.poly), ...fl.nodes.map((n) => [n.x, n.y])], xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]); region = pts.length ? { x: Math.max(0, Math.min(...xs) - 1.5), y: Math.max(0, Math.min(...ys) - 1.5) } : { x: 0, y: 0 }; region.w = pts.length ? Math.min(plan.cols, Math.max(...xs) + 1.5) - region.x : plan.cols; region.h = pts.length ? Math.min(plan.rows, Math.max(...ys) + 1.5) - region.y : plan.rows; }
    // the map keeps its shape; very long ones get a wider sheet round them
    const m = 0.062, top = 0.115, shape = Math.max(0.5, Math.min(2, region.w / region.h)), iw = shape >= 1 ? 1 : shape, ih = shape >= 1 ? 1 / shape : 1, full = Math.max(iw + m * 2, ih + m + top), W = Math.round((size * (iw + m * 2)) / full), H = Math.round((size * (ih + m + top)) / full), k = size / 1024, hole = { x: (size * m) / full, y: (size * top) / full, w: (size * iw) / full, h: (size * ih) / full };
    const fit = Math.min(hole.w / region.w, hole.h / region.h), box = { w: region.w * fit, h: region.h * fit }; box.x = hole.x + (hole.w - box.w) / 2; box.y = hole.y + (hole.h - box.h) / 2;
    const canvas = sheetOf(W, H), x = canvas.getContext('2d', { willReadFrequently: !lines }), seed = [...String(id)].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, 7); if (!lines) paper(x, W, H, pal, seed);
    const e = base44.entities, pins = plan ? [] : (await safe(e.MapPin.filter({ map_id: map.id }))).filter((p) => !p.until_era_id), links = [...new Set(pins.map((p) => p.linked_map_id).filter(Boolean))], near = new Map((links.length ? await safe(e.WorldMap.filter({ world_id: map.world_id }, 'name', 2000, 0, ['id', 'name', 'map_kind', 'scale_type'])) : []).map((q) => [q.id, q]));
    const places = pins.filter((p) => !isHousePin(p)).map((p) => { const to = near.get(p.linked_map_id); return { id: p.id, x: p.x, y: p.y, name: p.label || to?.name || '', kind: to ? mapKind(to) : '', map: to?.id || '' }; }), w = writer(x, box, pal, font, k); let dry = () => true, paint = null; const title = plan && plan.floors.length > 1 ? `${map.name || 'Untitled'}: ${fl.name}` : map.name || 'Untitled';
    if (lines) {
      const to = (a, b) => [box.x + ((a - region.x) / region.w) * box.w, box.y + ((b - region.y) / region.h) * box.h], town = kind === 'city' || kind === 'town' || kind === 'hamlet'; let ink;
      if (plan) ink = planInk(plan, fl, region, box, pal); else if (town) ink = await townInk(map, await roofsOf(pins), box, pal);
      else { const d = await readLand(map), { land } = d; dry = dryOn(land); ink = await landInk({ ...d, edge: outlineOf(map.focus_outline), realms: d.realms.map((t) => ({ t, pts: readPoints(t.points).map((q) => to(...q)) })).filter((q) => q.pts.length > 2) }, box, to, pal, look === 'colour'); }
      paint = (c, { scale = 1, left = 0, top: above = 0, zoom = 1 } = {}) => {
        const p = c.getContext('2d'), f = k / Math.max(1, zoom) ** 0.62, R = 44 * k, spot = [box.x + box.w - R * 1.7, box.y + box.h - R * 1.6], wr = writer(p, box, pal, font, f); p.setTransform(1, 0, 0, 1, 0, 0); p.fillStyle = pal.paper; p.fillRect(0, 0, c.width, c.height); p.setTransform(scale, 0, 0, scale, -left * scale, -above * scale);
        p.save(); p.beginPath(); p.rect(box.x, box.y, box.w, box.h); p.clip(); if (!plan) { p.fillStyle = pal.sea; p.fillRect(box.x, box.y, box.w, box.h); } const names = ink(p, wr, f, scale); p.restore();
        if (!plan) { if (!town) wr.block({ x: spot[0] - R * 1.1, y: spot[1] - R * 1.4, w: R * 2.2, h: R * 2.6 }); pinsOn(p, wr, places, to, pal, f); names?.(); if (!town) compass(p, ...spot, R, pal, font); } frame(p, W, H, hole, pal, title, font, k); p.setTransform(1, 0, 0, 1, 0, 0);
      };
      paint(canvas);
    } else if (plan) {
      const c = Math.max(Math.min(4, 6000 / Math.max(region.w, region.h)), Math.min(90, fit)), pic = sheetOf(region.w * c, region.h * c), px = pic.getContext('2d'); plan.style = 'parchment'; px.translate(-region.x * c, -region.y * c); drawPlan(px, plan, fl, c, { grid: true }); x.drawImage(pic, box.x, box.y, box.w, box.h); if (look !== 'colour') dye(x, { x: Math.round(box.x), y: Math.round(box.y), w: Math.round(box.w), h: Math.round(box.h) }, pal, look === 'old' ? 0.6 : 1);
    } else if (kind === 'city' || kind === 'town' || kind === 'hamlet') {
      const pic = await renderTownSnapshot(map, 2); x.drawImage(pic, box.x, box.y, box.w, box.h); await drawHouses(x, pins, (a, b) => [box.x + (a / region.w) * box.w, box.y + (b / region.h) * box.h], box.w / region.w); if (look !== 'colour') dye(x, { x: Math.round(box.x), y: Math.round(box.y), w: Math.round(box.w), h: Math.round(box.h) }, pal, look === 'old' ? 0.72 : 1); pinsOn(x, w, places, (a, b) => [box.x + (a / region.w) * box.w, box.y + (b / region.h) * box.h], pal, k);
    } else { const R = 44 * k, spot = [box.x + box.w - R * 1.7, box.y + box.h - R * 1.6]; w.block({ x: spot[0] - R * 1.1, y: spot[1] - R * 1.4, w: R * 2.2, h: R * 2.6 }); ({ dry } = await drawLand(x, map, box, pal, k, { pins, places, w, look })); compass(x, ...spot, R, pal, font); }
    if (!lines) frame(x, W, H, hole, pal, title, font, k); if (!lines && (look === 'old' || look === 'colour')) wear(x, W, H, seed);
    const rooms = plan ? (fl._faces?.rooms || []).filter((q) => q.roomId).map((q) => ({ id: q.roomId, name: fl.rooms.find((r) => r.id === q.roomId)?.name || 'Room', poly: q.poly, holes: q.holes || [], label: q.label })) : [];
    drawnMaps.get(key).sig = sig; return { canvas, paint, ar: W / H, map, kind, label: KIND_INFO[kind]?.label || 'Map', places, rooms, dry, floor: fl && { id: fl.id, name: fl.name }, floors: plan ? floorsTopDown(plan).filter((f) => f.rooms.length).map((f) => ({ id: f.id, name: f.name })) : [], box: { x: box.x / W, y: box.y / H, w: box.w / W, h: box.h / H },
      at: (u, v) => [region.x + ((u * W - box.x) / box.w) * region.w, region.y + ((v * H - box.y) / box.h) * region.h], on: (a, b) => [(box.x + ((a - region.x) / region.w) * box.w) / W, (box.y + ((b - region.y) / region.h) * box.h) / H] };
  }));
  drawnMaps.set(key, { job, at: performance.now(), sig: had?.sig }); while (drawnMaps.size > 24) drawnMaps.delete(drawnMaps.keys().next().value); job.then(() => keep || drawnMaps.delete(key), () => drawnMaps.delete(key)); return job;
}
export const roomAt = (chart, x, y) => chart.rooms.find((r) => inPoly([x, y], r.poly) && !r.holes.some((h) => inPoly([x, y], h.poly))) || null;

// What someone means who points at a spot of the sheet (u, v: 0–1 across and down it):
// { room }, { place }, { x, y, dry } bare ground, or null off the map
export function spotAt(chart, u, v, reach = 0.022) {
  const { box } = chart; if (u < box.x || v < box.y || u > box.x + box.w || v > box.y + box.h) return null; const [x, y] = chart.at(u, v); if (chart.kind === 'floorplan') { const room = roomAt(chart, x, y); return room ? { room } : null; }
  let place = null, near = reach; for (const p of chart.places) { const [a, b] = chart.on(p.x, p.y), d = Math.hypot(a - u, (b - v) / chart.ar); if (d < near) { near = d; place = p; } } return place ? { place } : { x, y, dry: chart.dry(x, y) };
}

// ── travelling ──
const rectOf = (m) => { try { const r = JSON.parse(m.parent_rect || 'null'); return r && Number.isFinite(r.x) && r.w > 0 ? r : null; } catch { return null; } };
// How to get to a spot on a map: → { to: an address, how } or { sorry: why not }
//   spot: { x, y } in the map's units, or { room }, or { place } one of the chart's
export async function wayTo(chart, spot) {
  const { map, kind } = chart, go = (q, id = map.world_id) => `/world/${id}/map?${new URLSearchParams(q)}`, inside = (id, q) => `/world/${map.world_id}/room/${id}${q ? `?${new URLSearchParams(q)}` : ''}`;
  if (kind === 'floorplan') return spot.room ? { to: inside(map.id, { floor: chart.floor.id, room: spot.room.id }) } : { sorry: 'Choose a room to step into.' };
  const { place } = spot; if (kind !== 'city' && kind !== 'town' && kind !== 'hamlet') { if (place?.map && place.kind !== 'kingdom') return { to: go({ map: map.id, walk: place.map, pin: place.id, by: 1 }) }; const { x, y } = place || spot; return chart.dry(x, y) ? { to: go({ map: map.id, walk: 'spot', at: `${x.toFixed(2)},${y.toFixed(2)}` }) } : { sorry: 'That is open water. Choose a spot on land.' }; }
  // a town stands on the land it is pinned to; or lies in an area of the map it was cut from
  const { x, y } = place || spot, pins = (await safe(base44.entities.MapPin.filter({ linked_map_id: map.id }))).filter((p) => p.map_id !== map.id && !p.until_era_id), pin = pins.find((p) => p.map_id === map.parent_map_id) || pins[0], at = `${x.toFixed(2)},${y.toFixed(2)}`;
  if (pin) return { to: go({ map: pin.map_id, walk: map.id, pin: pin.id, at }) }; const r = rectOf(map); if (r && map.parent_map_id) return { to: go({ map: map.parent_map_id, walk: 'spot', at: `${(r.x + (x / (map.width || 800)) * r.w).toFixed(2)},${(r.y + (y / (map.height || 600)) * r.h).toFixed(2)}` }) };
  return { sorry: `${map.name || 'This place'} isn’t on a larger map yet. Place it on a landmass in the Map Studio, and you can walk there.` };
}

// The way back to the table, kept for a while when you travel off
//   id: the room the table is in (as RoomFrame's spot has it)
const HOME = 'gol-table-home', LASTS = 2 * 3600 * 1000;
export const setOff = (id, name) => { try { const { pathname, search } = window.location; sessionStorage.setItem(HOME, JSON.stringify({ to: pathname + search, id, name, when: Date.now() })); } catch { /* storage unavailable */ } };
export const wayBack = (id = '') => { try { const h = JSON.parse(sessionStorage.getItem(HOME) || 'null'); if (h && h.id !== id && Date.now() - h.when < LASTS) return h; if (h) sessionStorage.removeItem(HOME); } catch { /* storage unavailable */ } return null; };
