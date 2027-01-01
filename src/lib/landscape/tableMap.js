import * as THREE from 'three';
import { SHORE, openLines } from '@/lib/openCoast';
import { groundColour, repaint, rockOf, soft } from './land';
import { LIFT, warpUp } from './landHeight';
import { lakeTone } from './lakes';
import { isWall, ROAD_STYLES, movedPoint, roadLine } from '@/lib/roadPath';
import { TREE, TREE_KM, closeUp } from './closeUp';
import { parseLook } from './planBuilding';
import { loadShapes } from './realShapes';
import { holdings, padFor } from './buildings';
import { placeKind, standsOn } from './places3d';
import { TOWN_M } from './settlement';
import { townEdge } from '@/lib/town/townDoc';
import { hangSteps, hangingRock, skySteps } from './underside';
import { islandShadowTexture } from '@/lib/relief3d';

export const TABLE_WIDTH = 40;
const DEEP = 0.9;
const pause = () => new Promise((r) => setTimeout(r, 0));
export const readPoints = (v) => { let p = v; if (typeof p === 'string') { try { p = JSON.parse(p); } catch { p = []; } } return (Array.isArray(p) ? p : []).map((q) => (Array.isArray(q) ? q : [q.x, q.y])).filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y)); };

// A map as a model on a table: relief, sea, trees, settlements, roads and borders.
// open: for a planet that is explored as a whole (see world3d/planet): the sea past the land is drawn there, nothing is cut off at the edge of the map,
//   and it is built a little at a time, so that one can fly on meanwhile. { flat(d): how flat it lies (see closeUp) }
// hue(x, z, k): the colour the sea is painted there, 0–255 each, k: how shallow, from 0 to 1 at the shore (see world3d/landSea); null: the usual blue
export async function buildTableMap(land, { exaggeration = 1, floatHeight = 0, pins = [], maps = [], roads = [], trades = [], walls = [], territories = [], borders = {}, kmPerUnit = 1, worldPins = [], alive = () => true, open = null, hue = null }) {
  await loadShapes(); if (!alive()) return null; // (what stands in the open is drawn as it is)
  const { cols, rows } = land, W = TABLE_WIDTH, D = W * (rows / cols), floating = floatHeight > 0, own = floating ? null : hue; // (what water a floating island has is no sea)
  const group = new THREE.Group(), layers = { trees: new THREE.Group(), rivers: new THREE.Group(), trade: new THREE.Group(), roads: new THREE.Group(), borders: new THREE.Group(), walls: new THREE.Group(), places: new THREE.Group() };
  Object.values(layers).forEach((g) => group.add(g));
  const toCell = (x, z) => [(x / W + 0.5) * (cols - 1), (z / D + 0.5) * (rows - 1)];
  // (heights in table units)
  const shore = (v) => { const k = Math.min(1, v / 0.03); return k * k * (3 - 2 * k); };
  const crags = (ground, gx, gy, crag) => (ground > 0 ? land.rugged(ground, gx, gy, crag) : 0); // (what was shaped finer than the land's grid leaves its crags where they are)
  const lift = (up, gx, gy, crag = up > 0 ? land.crag(gx, gy) : 0) => (up <= 0 ? Math.max(-0.5, up * 0.9 - 0.04 * shore(-up)) : warpUp(up, crag && crags(up - land.finer(gx, gy), gx, gy, crag)) * LIFT * exaggeration + 0.02 * shore(up));
  const bare = (x, z) => { const [gx, gy] = toCell(x, z); return lift(land.up(gx, gy), gx, gy); };
  const onTable = (px, py) => { const [gx, gy] = land.cell(px, py); return { x: (gx / (cols - 1) - 0.5) * W, z: (gy / (rows - 1) - 0.5) * D }; };
  // places stand on levelled ground
  const unit = W / (land.map.width || 800), byId = new Map(maps.map((m) => [m.id, m]));
  const standing = new Map(pins.map((pin) => { const sub = standsOn(pin, byId), kind = placeKind(sub); return [pin.id, kind && { sub, kind, inside: holdings(sub, pin, { pins: worldPins, maps, here: pins, territories }) }]; }).filter(([, v]) => v));
  const kmPerTable = ((land.map.width || 800) / W) * (kmPerUnit > 0 ? kmPerUnit : 1), perMetre = Math.max(TREE / (TREE_KM * 1000), 1 / (kmPerTable * 1000));
  const pads = pins.flatMap((q) => {
    const v = standing.get(q.id); if (!v) return []; const { x, z } = onTable(q.x, q.y), pad = (sub, look, px, pz, inside) => (sub.shell || bare(px, pz) <= 0 || (['ship', 'dock'].includes(sub.building_type) && placeKind(sub) === 'floorplan') ? [] : [{ x: px, z: pz, y: Math.max(0.0012, bare(px, pz)), r: padFor(sub, look, 1 / (kmPerTable * 1000), inside) }]);
    const { turn, size } = parseLook(q.building_look), a = (turn * Math.PI) / 180; // (a kingdom's own places stand about it)
    const t = townEdge(v.sub), k0 = (TOWN_M * size) / (kmPerTable * 1000); if (t) return v.inside.kids.flatMap((k) => { const dx = (k.x - t.at[0]) * k0, dz = (k.y - t.at[1]) * k0; return pad(k.map, k.look, x + dx * Math.cos(a) - dz * Math.sin(a), z + dx * Math.sin(a) + dz * Math.cos(a), k.inside); }); // (inside a border the land keeps its shape; only the buildings are levelled)
    return [...pad(v.sub, q.building_look, x, z, v.inside), ...(v.kind === 'kingdom' ? v.inside.kids.flatMap((k) => { const dx = k.d[0] * unit * size, dz = k.d[1] * unit * size; return pad(k.map, k.look, x + dx * Math.cos(a) - dz * Math.sin(a), z + dx * Math.sin(a) + dz * Math.cos(a), k.inside); }) : [])];
  });
  const lakeOver = (gx, gy) => { const l = land.lake(gx, gy); return l && lift(land.up(gx, gy), gx, gy) + land.roughAt(gx, gy, 2) * LIFT * exaggeration < l.at * LIFT * exaggeration + 0.02 ? l : null; }; // the lake whose water covers this
  const heightAt = (x, z) => { const y = dry(x, z), l = y > 0 && land.lake(...toCell(x, z)); return l ? Math.max(y, l.at * LIFT * exaggeration + 0.02) : y; };
  const dry = (x, z) => { let y = bare(x, z); if (y > 0) for (const q of pads) { const d = Math.hypot(x - q.x, z - q.z) / q.r; if (d < 2) { const k = d < 1 ? 1 : 1 - (d - 1) * (d - 1) * (3 - 2 * (d - 1)); y += (q.y - y) * k; } } return y; };
  const onMap = (mx, my) => { const [gx, gy] = land.cell(mx, my), x = (gx / (cols - 1) - 0.5) * W, z = (gy / (rows - 1) - 0.5) * D; return new THREE.Vector3(x, Math.abs(x) > W / 2 || Math.abs(z) > D / 2 ? 0 : Math.max(0, heightAt(x, z)), z); }; // (past the edge lies the open sea: see world3d/around)

  let round = null; if (floating) { const steps = skySteps(land); let q = steps.next(); while (!q.done) q = steps.next(); round = q.value; }
  const sky = floating ? (gx, gy) => round.at(gx, gy) : null, groundAt = floating ? (x, z) => Math.max(0, heightAt(x, z)) : heightAt; // (a floating island's lakes lie level)

  // the land
  const SX = 460, SY = Math.round(SX * (rows / cols)), geo = new THREE.PlaneGeometry(W, D, SX, SY); geo.rotateX(-Math.PI / 2);
  let since = performance.now(); const rest = async () => { if (open && performance.now() - since > 7) { await pause(); since = performance.now(); } return alive(); };
  const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { p.setY(i, groundAt(p.getX(i), p.getZ(i))); if (open && i % 400 === 399 && !(await rest())) return null; }
  geo.computeVertexNormals(); geo.computeBoundingSphere(); geo.boundingSphere.radius += 8; await pause(); if (!alive()) return null;
  const TW = 1280, TH = Math.round(TW * (rows / cols)), c = document.createElement('canvas'), sc = document.createElement('canvas'); c.width = sc.width = TW; c.height = sc.height = TH;
  const ctx = c.getContext('2d'), img = ctx.createImageData(TW, TH), sctx = sc.getContext('2d'), sea = sctx.createImageData(TW, TH), step = (cols - 1) / TW;
  const landDot = (x, y, d, i) => {
    const gx = (x / (TW - 1)) * (cols - 1), gy = (y / (TH - 1)) * (rows - 1), up = land.up(gx, gy); d[i + 3] = 255; if (floating && up <= 0) { if (sky(gx, gy)) d[i + 3] = 0; else seaDot(x, y, d, i); return; } if (up <= -0.08) { d[i] = 112; d[i + 1] = 104; d[i + 2] = 94; return; } // rock, for cliffs that plunge into deep water
    const lake = up > 0 && lakeOver(gx, gy); if (lake) { const k = lakeTone(lake, land.seen(gx, gy, 2) - lake.at); d[i] = 34 + k * 88; d[i + 1] = 72 + k * 86; d[i + 2] = 108 + k * 56; return; }
    const [r, g, b] = groundColour(land, gx, gy, 0, 0, up, step); d[i] = r; d[i + 1] = g; d[i + 2] = b; // (bare rock is added as it is drawn, by how steep the ground looks from there: see closeUp)
  };
  const rockDot = (x, y, d, i) => { // steepness, how steep it must be for rock, how much then
    const gx = (x / (TW - 1)) * (cols - 1), gy = (y / (TH - 1)) * (rows - 1), up = land.up(gx, gy); d[i + 3] = 255; if (up <= -0.08 || (up > 0 && lakeOver(gx, gy))) { d[i] = d[i + 1] = d[i + 2] = 0; return; }
    const slope = Math.hypot(land.up(gx + step * 2, gy) - up, land.up(gx, gy + step * 2) - up) * LIFT * (TW / (W * 2)) * 0.9, [from, much] = rockOf(land, gx, gy, up); d[i] = Math.min(1, slope / 6) ** 0.5 * 255; d[i + 1] = from * 160; d[i + 2] = much * 255;
  };
  const rc = document.createElement('canvas'); rc.width = TW; rc.height = TH; const rctx = rc.getContext('2d'), rock = rctx.createImageData(TW, TH);
  const seaDot = (x, y, d, i) => {
    const gx = (x / (TW - 1)) * (cols - 1), gy = (y / (TH - 1)) * (rows - 1), up = land.up(gx, gy);
    const k = Math.exp(Math.min(0, up) * 26), foam = Math.max(0, 1 - Math.abs(up + 0.006) / 0.008) * 0.35, cloud = (soft(gx * 0.05, gy * 0.05) - 0.5) * 16 + (soft(gx * 0.17 + gy * 0.05, gy * 0.21) - 0.5) * 9;
    const c = own?.((gx / (cols - 1) - 0.5) * W, (gy / (rows - 1) - 0.5) * D, k); d[i] = (c ? c[0] : 34 + k * 92) + cloud + foam * 90; d[i + 1] = (c ? c[1] : 72 + k * 88) + cloud + foam * 70; d[i + 2] = (c ? c[2] : 108 + k * 56) + cloud + foam * 50; d[i + 3] = 255;
  };
  for (let y = 0; y < TH; y++) {
    if (open ? !(await rest()) : y % 80 === 79) { if (open) return null; await pause(); if (!alive()) return null; }
    for (let x = 0; x < TW; x++) { const i = (y * TW + x) * 4; landDot(x, y, img.data, i); rockDot(x, y, rock.data, i); if (!open || floating) seaDot(x, y, sea.data, i); }
  }
  rctx.putImageData(rock, 0, 0); const rockMap = new THREE.CanvasTexture(rc); ctx.putImageData(img, 0, 0); sctx.putImageData(sea, 0, 0);
  const tex = (cv) => { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const ground = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex(c), roughness: 1, ...(floating ? { alphaTest: 0.5, side: THREE.DoubleSide } : {}) }));
  ground.receiveShadow = true; ground.castShadow = !floating; group.add(ground);

  let water = null, under = null, shade = null;
  if (floating) {
    under = hangingRock(land, { W, D, lift, sky, most: floatHeight * 0.85 }); group.add(under);
    shade = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshBasicMaterial({ map: islandShadowTexture(land.terrain), color: 0, transparent: true, opacity: 0.5, depthWrite: false })); shade.rotation.x = -Math.PI / 2; shade.position.y = -floatHeight + 0.02; if (!open) group.add(shade);
  } else if (!open) {
    water = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshStandardMaterial({ map: tex(sc), roughness: 0.55, metalness: 0.05 })); water.rotation.x = -Math.PI / 2; water.receiveShadow = true; group.add(water);
    // the cut edge of the model
    const v = [], idx = [], edge = [];
    for (let i = 0; i <= SX; i++) edge.push([i, SY]); for (let j = SY - 1; j >= 0; j--) edge.push([SX, j]); for (let i = SX - 1; i >= 0; i--) edge.push([i, 0]); for (let j = 1; j <= SY; j++) edge.push([0, j]);
    edge.forEach(([i, j], n) => { const q = j * (SX + 1) + i, x = p.getX(q), z = p.getZ(q); v.push(x, p.getY(q) > 0 ? p.getY(q) : -0.02, z, x, -DEEP, z); /* (a little under the water, or it would show as a line where the open sea goes on: see world3d/around) */ if (n) { const a = n * 2; idx.push(a - 2, a - 1, a, a, a - 1, a + 1); } });
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); sg.setIndex(idx); sg.computeVertexNormals();
    const cut = new THREE.Mesh(sg, new THREE.MeshStandardMaterial({ color: '#8d7c5a', roughness: 1, side: THREE.DoubleSide })); cut.name = 'cut'; group.add(cut);
  }

  // ribbons laid over the ground; close up the same lines are painted on it instead
  const ribbons = [], lines = [], keepLine = (pts, layer, wide, colours, { close = false, smooth = true, alpha = 1 } = {}) => { if (pts.length < 2) return; const flat = pts.map((q) => new THREE.Vector3(q.x, 0, q.z)); lines.push({ layer, wide, colours, alpha, pts: (smooth && flat.length > 2 ? new THREE.CatmullRomCurve3(flat, close, 'centripetal').getPoints(Math.min(1500, flat.length * 24)) : flat).map((q) => [q.x, q.z]) }); };
  const drape = (pts, half, colour, to, { over = 0.035, smooth = true, close = false, opacity = 1, order = 0 } = {}) => { // order: which lies on top where several follow one road
    if (pts.length < 2) return;
    const flat = pts.map((q) => new THREE.Vector3(q.x, 0, q.z)), len = flat.reduce((s, q, i) => s + (i ? q.distanceTo(flat[i - 1]) : 0), 0);
    const curve = smooth && flat.length > 2 ? new THREE.CatmullRomCurve3(flat, close, 'centripetal') : null, n = Math.min(900, Math.max(2, Math.ceil(len / 0.12)));
    const line = curve ? curve.getPoints(n) : flat.flatMap((q, i) => (i ? Array.from({ length: Math.max(1, Math.ceil(q.distanceTo(flat[i - 1]) / 0.15)) }, (_, k, m = Math.max(1, Math.ceil(q.distanceTo(flat[i - 1]) / 0.15))) => flat[i - 1].clone().lerp(q, (k + 1) / m)) : [q]));
    const vs = [], ix = [];
    line.forEach((q, i) => { const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1, h = typeof half === 'function' ? half(i / (line.length - 1)) : half; for (const s of [-1, 1]) { const x = q.x - (dz / l) * h * s, z = q.z + (dx / l) * h * s; vs.push(x, Math.max(0, heightAt(x, z), heightAt(q.x, q.z)) + over, z); } if (i) { const k = i * 2; ix.push(k - 2, k, k - 1, k, k + 1, k - 1); } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(vs, 3)); g.setIndex(ix); g.computeVertexNormals();
    const strip = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: colour, roughness: 0.8, side: THREE.DoubleSide, transparent: opacity < 1 || order > 0, opacity, depthWrite: !order, polygonOffset: true, polygonOffsetFactor: -2 })); strip.renderOrder = order; ribbons.push({ g, over }); to.add(strip);
  };
  for (const r of land.rivers) {
    const pts = r.points.map((q) => ({ x: (q.x / (cols - 1) - 0.5) * W, z: (q.y / (rows - 1) - 0.5) * D })), last = r.points.length - 1;
    keepLine(pts, 'rivers', Math.max(0.06, (r.points[last >> 1]?.w ?? 0.5) * 0.15), ['#4f86a3']);
    drape(pts, (t) => Math.max(0.028, (r.points[Math.round(t * last)]?.w ?? 0.5) * 0.075), '#4f86a3', layers.rivers);
  }
  for (const r of trades) { // a trade route glows beside the road it follows
    const pts = roadLine(readPoints(r.points), ROAD_STYLES[r.style]?.straight).map(([x, y]) => onMap(x, y)); if (pts.length < 2) continue;
    const wide = 0.05 * (r.width || 1) * (3.6 + r.nth * 2.4); keepLine(pts, 'trade', wide * 2, [r.color], { smooth: false }); drape(pts, wide, r.color, layers.trade, { smooth: false, opacity: 0.95, order: Math.max(1, 8 - r.nth) });
  }
  const laid = (list) => list.map((r) => ({ style: r.style, width: r.width || 1, surface: r.surface, color: r.color, points: readPoints(r.points).map((p) => { const [gx, gy] = land.cell(p[0], p[1]); return movedPoint(p, [(gx / (cols - 1) - 0.5) * W, (gy / (rows - 1) - 0.5) * D]); }) })); // (roads, on the table: see roads3d)
  const meshUp = (x, z) => { // the ground of the whole map as it is drawn; where its two triangles differ, the higher
    const u = Math.max(0, Math.min(SX - 1e-6, (x / W + 0.5) * SX)), v = Math.max(0, Math.min(SY - 1e-6, (z / D + 0.5) * SY)), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, q = j * (SX + 1) + i, y00 = p.getY(q), y10 = p.getY(q + 1), y01 = p.getY(q + SX + 1), y11 = p.getY(q + SX + 2);
    return Math.max(a + b < 1 ? y00 + (y10 - y00) * a + (y01 - y00) * b : y11 + (y01 - y11) * (1 - a) + (y10 - y11) * (1 - b), a > b ? y00 + (y10 - y00) * a + (y11 - y10) * b : y00 + (y01 - y00) * b + (y11 - y01) * a);
  };
  const nearSea = SHORE * Math.abs(onMap(1, 0).x - onMap(0, 0).x), wet = (x, z) => heightAt(x, z) <= 0.0002; // (borders stay open to the sea)
  for (const t of territories) {
    const w = borders.lineWidth ?? 1, a = Math.min(1, borders.lineOpacity ?? 0.85), ring = readPoints(t.points).map(([x, y]) => { const q = onMap(x, y); return [q.x, q.z]; }); if (ring.length < 3) continue;
    for (const l of openLines(ring, wet, nearSea)) { const pts = l.map(([x, z]) => ({ x, z })); keepLine(pts, 'borders', 0.11 * w, [t.color || '#c9756a'], { smooth: false, alpha: a }); drape(pts, 0.055 * w, t.color || '#c9756a', layers.borders, { over: 0.06, smooth: false, opacity: a }); }
  }

  function* repaintBase(plain, r, live) { // the whole map's picture, redrawn between these table positions
    const a = { x0: Math.max(0, Math.floor((r.x0 / W + 0.5) * TW) - 3), x1: Math.min(TW, Math.ceil((r.x1 / W + 0.5) * TW) + 3), y0: Math.max(0, Math.floor((r.z0 / D + 0.5) * TH) - 3), y1: Math.min(TH, Math.ceil((r.z1 / D + 0.5) * TH) + 3) };
    if (a.x1 <= a.x0 || a.y1 <= a.y0) return; const big = live ? Math.max(1, Math.ceil(Math.sqrt(((a.x1 - a.x0) * (a.y1 - a.y0)) / 9000))) : 1;
    yield* repaint(plain.getContext('2d'), a, big, landDot); yield* repaint(rctx, a, big, rockDot); rockMap.needsUpdate = true;
    if (water) { yield* repaint(water.material.map.image.getContext('2d'), a, big, seaDot); water.material.map.needsUpdate = true; }
  }

  // Settlements, trees and everything seen from close by.
  const towns = pins.map((pin) => { const at = onMap(pin.x, pin.y), v = standing.get(pin.id); return { at, id: pin.id, plan: v?.sub || null, inside: v?.inside, look: pin.building_look, clear: 0.16 }; });
  // The whole map's ground between these table positions, and the lines laid over it, in their new shape; → what shows it.
  function* bend(r) {
    const M = SX + 1, i0 = Math.max(0, Math.floor((r.x0 / W + 0.5) * SX)), i1 = Math.min(SX, Math.ceil((r.x1 / W + 0.5) * SX)), j0 = Math.max(0, Math.floor((r.z0 / D + 0.5) * SY)), j1 = Math.min(SY, Math.ceil((r.z1 / D + 0.5) * SY)), nor = geo.attributes.normal, n = new THREE.Vector3(), a0 = Math.max(0, j0 - 1), a1 = Math.min(SY, j1 + 1), moved = [];
    for (let j = j0; j <= j1; j++) { for (let i = i0; i <= i1; i++) { const q = j * M + i; p.setY(q, groundAt(p.getX(q), p.getZ(q))); } if (j % 2) yield; }
    for (let j = a0; j <= a1; j++) { for (let i = Math.max(0, i0 - 1); i <= Math.min(SX, i1 + 1); i++) { const a = Math.max(0, i - 1), b = Math.min(SX, i + 1), c1 = Math.max(0, j - 1), c2 = Math.min(SY, j + 1); n.set((p.getY(j * M + a) - p.getY(j * M + b)) / ((b - a) * (W / SX)), 1, (p.getY(c1 * M + i) - p.getY(c2 * M + i)) / ((c2 - c1) * (D / SY))).normalize(); nor.setXYZ(j * M + i, n.x, n.y, n.z); } if (j % 16 === 0) yield; }
    if (a1 >= a0) for (const at of [p, nor]) at.addUpdateRange(a0 * M * 3, (a1 - a0 + 1) * M * 3);
    for (const { g, over } of ribbons) { const q = g.attributes.position; let any = false; for (let i = 0; i < q.count; i++) { const x = q.getX(i), z = q.getZ(i); if (x < r.x0 || x > r.x1 || z < r.z0 || z > r.z1) continue; q.setY(i, Math.max(0, heightAt(x, z)) + over); any = true; } if (any) { moved.push(q); yield; } }
    return () => { for (const q of [p, nor, ...moved]) q.needsUpdate = true; };
  }

  const near = closeUp({ land, W, D, group, layers, ground, water, floating, lift, pads, towns, lines, toCell, exaggeration, kmPerTable, perMetre, unit, repaintBase, rockMap, bend, sky, under, open, hue: own, roads: laid(roads.filter((r) => !isWall(r))), walls: laid([...roads.filter(isWall), ...walls]), meshUp, round: floating && {
    // the outline may have changed: where the sky is now; what turned from lake to sky, or back, is drawn again too
    *sky(r) {
      const was = round.wide, next = yield* skySteps(land); let x0 = cols, x1 = -1, y0 = rows, y1 = -1;
      for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) if (next.wide[y * cols + x] !== was[y * cols + x]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      round = next; return x1 < 0 ? r : { x0: (x0 / (cols - 1) - 0.5) * W, z0: (y0 / (rows - 1) - 0.5) * D, x1: (x1 / (cols - 1) - 0.5) * W, z1: (y1 / (rows - 1) - 0.5) * D };
    },
    // the rock beneath, and the island's shadow
    *rock() {
      const g = yield* hangSteps(land, { W, D, lift, sky, most: floatHeight * 0.85 }); under.geometry.dispose(); under.geometry = g; yield;
      const old = shade.material.map; shade.material.map = islandShadowTexture(land.terrain); old.dispose();
    },
  } });

  // The land was shaped or painted between these grid cells: bring what is drawn there up to date.
  // `live`: a brush is still at work, so sketch it; the rest is drawn once it is lifted.
  const touch = ({ x0, y0, x1, y1 }, { shape = false, live = false, trees = false, caved = false, fine = false } = {}) => { // fine: only what is finer than the land's grid
    const r = { x0: (x0 / (cols - 1) - 0.5) * W, z0: (y0 / (rows - 1) - 0.5) * D, x1: (x1 / (cols - 1) - 0.5) * W, z1: (y1 / (rows - 1) - 0.5) * D };
    if (caved) { near.carve(r, live); return; }
    if (shape && !live && !fine) { land.reshore(); const far = ((land.beachWide + 2) / (cols - 1)) * W; r.x0 -= far; r.z0 -= far; r.x1 += far; r.z1 += far; } // the beach moves with the shore
    if (shape) {
      for (const q of pads) { if (q.x < r.x0 - q.r * 2 || q.x > r.x1 + q.r * 2 || q.z < r.z0 - q.r * 2 || q.z > r.z1 + q.r * 2) continue; q.y = Math.max(0.0012, bare(q.x, q.z)); q.ys = null; r.x0 = Math.min(r.x0, q.x - q.r * 2); r.x1 = Math.max(r.x1, q.x + q.r * 2); r.z0 = Math.min(r.z0, q.z - q.r * 2); r.z1 = Math.max(r.z1, q.z + q.r * 2); }
    }
    near.touch(r, { shape, live, trees });
  };

  const fromTable = (x, z) => [(x / W + 0.5) * (land.map.width || 800), (z / D + 0.5) * (land.map.height || 600)];
  return { group, layers, ground, touch, setRoads: (list, trying) => near.setRoads(laid(list), trying), setWalls: (list, trying) => near.setWalls(laid(list), trying), depth: D, heightAt, onMap, fromTable, near, counts: near.counts,
    dispose() { near.dispose(); group.traverse((o) => { o.geometry?.dispose(); o.dispose?.(); if (o.material) { o.material.map?.dispose(); o.material.alphaMap?.dispose(); o.material.dispose(); } }); } };
}
