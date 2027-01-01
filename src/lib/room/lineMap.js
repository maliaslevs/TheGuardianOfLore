import { ROAD_STYLES, isArea, isWall, onlyWays, roadLine } from '@/lib/roadPath';
import { shoreOf } from '@/lib/shoreLines';
import { readPoints } from '@/lib/landscape/tableMap';
import { smoothGrid } from '@/lib/noise';
import { drawPlan } from '@/lib/floorplan';
import { layerOf, parseTownDoc } from '@/lib/town/townDoc';
import { findAsset, spriteOf } from '@/lib/town/assets';
import { groundStrokes, drawStreetNames } from '@/lib/town/streets';
import { loadTownGround } from '@/lib/town/townScene';
import { wallOf, wallParts } from '@/lib/town/townWall';

// Maps as line drawings: the coast, the contours of the land, its waters, roads and borders; a town's streets, walls and
// roofs; a building's plan. Each is made ready once and gives ink(x, w, f, scale), which draws it at any size, so that it
// is as sharp close up as from afar.
//   x: what to draw on, in the measures of the sheet · w: writes names (see writer in chart.js) · f: one thin line at this size · scale: dots of the canvas to one of the sheet
//   box: where the map is on the sheet · to(x, y): from the map's own units to the sheet
const breathe = () => new Promise((r) => { setTimeout(r); });
const sheetOf = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
const isDark = (hex) => { const n = parseInt(hex.slice(1), 16); return ((n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) < 110; };
// closed rings as one path, their corners rounded off
function ringsOf(lines, px, py) {
  const path = new Path2D(); for (const l of lines) { const n = l.length, at = (i) => [px(l[i % n][0]), py(l[i % n][1])], mid = (i) => { const [a, b] = at(i), [c, d] = at(i + 1); return [(a + c) / 2, (b + d) / 2]; }; path.moveTo(...mid(0)); for (let i = 1; i <= n; i++) path.quadraticCurveTo(...at(i), ...mid(i)); path.closePath(); } return path;
}
const run = (x, pts) => { x.beginPath(); pts.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); };

// ── land ──
// data: { land, roads, realms: [{ t, pts }], labels, edge } (see readLand in chart.js)
export async function landInk({ land, roads, realms, labels, edge }, box, to, pal, own) {
  const { cols, rows } = land, step = Math.max(1, (cols - 1) / 640), nx = Math.floor((cols - 1) / step) + 1, ny = Math.floor((rows - 1) / step) + 1, up = new Float32Array(nx * ny); let top = 0;
  for (let j = 0; j < ny; j++) { if (j % 40 === 39) await breathe(); for (let i = 0; i < nx; i++) { const v = land.up(i * step, j * step); up[j * nx + i] = v; if (v > top) top = v; } }
  const px = (i) => box.x + ((i * step) / (cols - 1)) * box.w, py = (j) => box.y + ((j * step) / (rows - 1)) * box.h, at = (level) => ringsOf(shoreOf((i, j) => up[j * nx + i] - level, nx, ny, 1), px, py), shore = at(0), lines = [];
  // as high as the Map Studio's own contour lines; closer together where the whole map is low
  const sea = Math.max(0, Math.min(0.9, land.sea || 0)), gap = [0.1, 0.05, 0.025].find((g) => (top * (1 - sea)) / g >= 4) || 0.0125;
  for (let n = Math.floor(sea / gap) + 1; n * gap < 1 && lines.length < 24; n++) { const level = (n * gap - sea) / (1 - sea); if (level < 0.012) continue; if (level >= top) break; await breathe(); lines.push([at(level), n % 2 === 0]); }
  const lakes = new Path2D(); for (const { line } of land.trees.lakes) { for (let i = 0; i < line.length; i += 2) lakes[i ? 'lineTo' : 'moveTo'](...to(line[i], line[i + 1])); lakes.closePath(); }
  const gx = (c) => box.x + (c / (cols - 1)) * box.w, gy = (c) => box.y + (c / (rows - 1)) * box.h, rivers = land.rivers.map((r) => r.points.map((q) => [gx(q.x), gy(q.y)])), squares = roads.filter(isArea).map((r) => readPoints(r.points).map((q) => to(...q))), ways = onlyWays(roads).map((r) => ({ w: Math.min(2, r.width || 1), pts: roadLine(readPoints(r.points), ROAD_STYLES[r.style]?.straight).map((q) => to(...q)) })), walls = roads.filter(isWall).map((r) => roadLine(readPoints(r.points)).map((q) => to(...q)));
  return (x, w, f) => {
    x.lineJoin = x.lineCap = 'round'; for (const [r, a] of [[15, 0.22], [8, 0.4]]) { x.strokeStyle = pal.ink; x.globalAlpha = a; x.lineWidth = (r * 2 + 1.6) * f; x.stroke(shore); x.globalAlpha = 1; x.strokeStyle = pal.sea; x.lineWidth = r * 2 * f; x.stroke(shore); } // ripples along the coast
    x.fillStyle = pal.land; x.fill(shore, 'evenodd'); x.strokeStyle = pal.ink; x.save(); x.clip(shore, 'evenodd'); for (const [path, main] of lines) { x.globalAlpha = main ? 0.6 : 0.34; x.lineWidth = (main ? 1.5 : 1) * f; x.stroke(path); } x.restore();
    x.globalAlpha = 0.85; x.lineWidth = 1.7 * f; for (const r of rivers) { run(x, r); x.stroke(); } x.globalAlpha = 1; x.fillStyle = pal.sea; x.fill(lakes); x.lineWidth = 1.5 * f; x.stroke(lakes); x.lineWidth = 2.6 * f; x.stroke(shore);
    x.globalAlpha = 0.22; x.fillStyle = pal.ink; for (const q of squares) { run(x, q); x.closePath(); x.fill(); }
    x.globalAlpha = 0.85; x.lineCap = 'butt'; x.setLineDash([9 * f, 6 * f]); for (const r of ways) { run(x, r.pts); x.lineWidth = 2 * f * r.w; x.stroke(); }
    x.setLineDash([]); x.globalAlpha = 0.9; for (const l of walls) { run(x, l); x.lineWidth = 2.2 * f; x.stroke(); x.setLineDash([2.4 * f, 6 * f]); x.lineWidth = 6.5 * f; x.stroke(); x.setLineDash([]); }
    x.globalAlpha = 0.9; x.setLineDash([12 * f, 5 * f, 2 * f, 5 * f]); x.lineWidth = 2.4 * f; for (const { t, pts } of realms) { run(x, pts); x.closePath(); x.strokeStyle = own ? t.color || pal.accent : pal.accent; x.stroke(); } x.setLineDash([]);
    if (edge) { const q = edge.map((p) => to(...p)); x.beginPath(); x.rect(box.x, box.y, box.w, box.h); q.forEach((p, i) => (i ? x.lineTo(...p) : x.moveTo(...p))); x.closePath(); x.globalAlpha = 0.6; x.fillStyle = pal.paper; x.fill('evenodd'); run(x, q); x.closePath(); x.globalAlpha = 0.9; x.strokeStyle = pal.accent; x.lineWidth = 2.6 * f; x.stroke(); }
    x.globalAlpha = 1; return () => { // the names, once the places have been marked
      for (const { t, pts } of realms) if (t.name) { const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]); w.put(t.name.toUpperCase(), (Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2, 25 * f, { wide: 0.18, colour: pal.accent, spots: [[0, 0], [0, -1.6], [0, 1.6], [0, 3], [0, -3]] }); }
      for (const l of labels) if (l.text) w.put(l.text, ...to(l.x, l.y), 21 * f, { italic: true, wide: 0.06, spots: [[0, 0], [0, 1.4], [0, -1.4]] });
    };
  };
}

// ── a town ──
const PAVED = /cobble|dirt|stone|brick|pav|plank|wood|gravel|road|tile/, traced = new Map();
// the outline of something seen from above, round its own middle
function outlineOf(stamp) {
  const { canvas, box, key } = spriteOf(stamp), had = traced.get(key); if (had) return had; const n = Math.max(16, Math.min(72, Math.round(box * 0.9))), c = sheetOf(n, n), x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(canvas, 0, 0, n, n);
  const d = x.getImageData(0, 0, n, n).data, p = (i) => ((i + 0.5) / n - 0.5) * box, path = ringsOf(shoreOf((i, j) => d[(j * n + i) * 4 + 3] / 255 - 0.45, n, n, 1), p, p); if (traced.size > 900) traced.clear(); traced.set(key, path); return path;
}
// its water (wet), its streets and squares (ways), what stands on it and its wall, as shapes in the town's own units
export async function townShapes(map) {
  const W = map.width || 800, H = map.height || 600, doc = parseTownDoc(map.canvas_data, map.seed || map.id), { terrain, strokes } = await loadTownGround(map), q = Math.min(1.25, 1100 / Math.max(W, H)), cw = Math.round(W * q), ch = Math.round(H * q);
  const mask = () => { const c = sheetOf(cw, ch), x = c.getContext('2d', { willReadFrequently: true }); x.scale(q, q); x.lineCap = x.lineJoin = 'round'; return x; }, water = mask(), paved = mask();
  if (terrain) { const { cols, rows, seaLevel } = terrain, hm = smoothGrid(terrain.heightmap, cols, rows, 2), c = sheetOf(cols, rows), x = c.getContext('2d'), img = x.createImageData(cols, rows); for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) img.data[(j * cols + i) * 4 + 3] = hm[j][i] < seaLevel ? 255 : 0; x.putImageData(img, 0, 0); water.imageSmoothingQuality = 'high'; water.drawImage(c, 0, 0, W, H); }
  for (const s of [...strokes, ...groundStrokes(doc)]) for (const [x, mine] of [[water, s.t === 'water'], [paved, PAVED.test(s.t)]]) { // what is laid later covers what was there
    x.globalCompositeOperation = mine ? 'source-over' : 'destination-out'; x.lineWidth = s.s * 0.92; x.beginPath(); x.moveTo(s.p[0], s.p[1]); if (s.p.length < 4) x.lineTo(s.p[0] + 0.01, s.p[1]); for (let i = 2; i < s.p.length; i += 2) x.lineTo(s.p[i], s.p[i + 1]); x.stroke();
  }
  await breathe(); const [wet, ways] = [water, paved].map((x) => { const d = x.getImageData(0, 0, cw, ch).data; return ringsOf(shoreOf((i, j) => d[(j * cw + i) * 4 + 3] / 255 - 0.5, cw, ch, 1), (i) => (i + 0.5) / q, (j) => (j + 0.5) / q); });
  const stamps = [...doc.stamps].filter((s) => s.stampId !== 'label' && findAsset(s.stampId)).sort((a, b) => layerOf(a) - layerOf(b)), signs = doc.stamps.filter((s) => s.stampId === 'label' && s.text), wall = wallOf(doc), ring = wall && wallParts(doc).pieces; stamps.forEach(outlineOf);
  return { W, H, doc, wet, ways, stamps, signs, wall, ring };
}
export const outlineFor = (stamp) => outlineOf(stamp), isBuilt = (stamp) => layerOf(stamp) === 1;
// houses: [{ x, y, turn, w, d }] the buildings pinned on it, in map units
export async function townInk(map, houses, box, pal) {
  const { W, H, doc, wet, ways, stamps, signs, wall, ring } = await townShapes(map), k = box.w / W;
  return (x, w, f) => {
    const t = f / k; x.save(); x.translate(box.x, box.y); x.scale(k, k); x.lineJoin = x.lineCap = 'round'; x.strokeStyle = pal.ink; x.fillStyle = pal.land; x.fillRect(0, 0, W, H);
    x.fillStyle = pal.sea; x.fill(wet, 'evenodd'); x.lineWidth = 2 * t; x.stroke(wet); x.fillStyle = pal.paper; x.fill(ways, 'evenodd'); x.globalAlpha = 0.6; x.lineWidth = 1.2 * t; x.stroke(ways); x.globalAlpha = 1;
    if (ring) for (const [c, more] of [[pal.ink, 1.6 * t], [pal.land, -1.2 * t]]) { x.strokeStyle = c; x.lineCap = 'butt'; x.lineWidth = Math.max(0.4 * t, Math.max(2.4, wall.thick * 4) + more); x.beginPath(); for (const p of ring) { const a = (Math.cos(p.rot) * (p.len + 0.4)) / 2, b = (Math.sin(p.rot) * (p.len + 0.4)) / 2; x.moveTo(p.x - a, p.y - b); x.lineTo(p.x + a, p.y + b); } x.stroke(); }
    x.strokeStyle = pal.ink; x.fillStyle = pal.land; for (const s of stamps) { const built = layerOf(s) === 1; x.save(); x.translate(s.x, s.y); x.rotate(s.rot || 0); const path = outlineOf(s); x.globalAlpha = 1; x.fill(path, 'evenodd'); x.globalAlpha = built ? 0.95 : 0.55; x.lineWidth = (built ? 1.5 : 0.9) * t; x.stroke(path); x.restore(); }
    for (const h of houses) { x.save(); x.translate(h.x, h.y); x.rotate(h.turn); x.lineWidth = 1.7 * t; x.beginPath(); x.rect(-h.w / 2, -h.d / 2, h.w, h.d); x.fill(); x.stroke(); x.lineWidth = 0.9 * t; x.beginPath(); if (h.w > h.d) { x.moveTo(-h.w / 2, 0); x.lineTo(h.w / 2, 0); } else { x.moveTo(0, -h.d / 2); x.lineTo(0, h.d / 2); } x.stroke(); x.restore(); }
    x.globalAlpha = 1; drawStreetNames(x, doc, { ink: pal.ink, halo: pal.paper }); x.restore();
    return () => { for (const s of signs) w.put(s.text, box.x + s.x * k, box.y + s.y * k, 20 * f, { italic: true, spots: [[0, 0], [0, 1.3], [0, -1.3]] }); };
  };
}

// ── a building ──
export function planInk(plan, floor, region, box, pal) {
  const drawn = { ...plan, style: 'ink' }, dark = isDark(pal.paper);
  return (x, w, f, scale) => {
    // drawn in black on white at the very size it is seen, then brought into the colours of the sheet
    const { width, height } = x.canvas, T = x.getTransform(), c = (box.w / region.w) * scale, o = T.transformPoint(new DOMPoint(box.x, box.y)), own = sheetOf(width, height), p = own.getContext('2d'); p.fillStyle = '#fff'; p.fillRect(0, 0, width, height); p.translate(o.x - region.x * c, o.y - region.y * c); drawPlan(p, drawn, floor, c, { grid: true }); p.setTransform(1, 0, 0, 1, 0, 0);
    const lay = (how, colour) => { p.globalCompositeOperation = how; p.fillStyle = colour; p.fillRect(0, 0, width, height); }; lay('saturation', '#808080'); if (dark) { lay('difference', '#fff'); lay('multiply', pal.ink); } else lay('lighten', pal.ink);
    x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = dark ? 'screen' : 'multiply'; x.drawImage(own, 0, 0); x.restore(); return null;
  };
}
