import { fineReader, finestAt } from './fineLand';
import { fill, fits, lakeFinder } from './lakes';
import { LIFT, warpUp } from './landHeight';
import { loadMapTerrain } from '@/lib/loadMapTerrain';
import { bilinearSample, curvedSample, getBiome, heightZones, smoothFlat, smoothGrid } from '@/lib/noise';
import { cliffWarp } from './cliffs';
import { BEACH_KM, beachDot, beachOf, fieldAt, seaShore } from '@/lib/beach';
import { kmPerMapUnit } from '@/lib/mapScale';
import { PEAK_KM } from '@/lib/climb';
import { parsePolylines } from '@/lib/rivers';
import { clearLegacyJpegBlack } from '@/lib/paintMask';
import { layPaint, smoothPaint, softAt } from '@/lib/paintSoft';
import { BARE, readTrees } from './treeLayer';
import { TREES, plantName } from './trees';

// The land of a map as three-dimensional views need it: how high it is, what
// covers it and what colour that is. Used by the 3D map and by the view from
// a room's windows, so both show the same place.

// Natural ground colours, and what grows there: [kind of tree, how thickly 0–1].
const COVER = {
  beach: ['#cdbd8f'], lowland: ['#8fa563', 'oak', 0.05], grassland: ['#7f9a55', 'oak', 0.07], plains: ['#9aa763', 'oak', 0.03], savanna: ['#b3a263', 'acacia', 0.06],
  desert: ['#d2bd86', 'cactus', 0.012], forest: ['#5f7d43', 'oak', 0.7], denseForest: ['#48683a', 'oak', 1], taiga: ['#5e7758', 'pine', 0.75], tundra: ['#98a08d', 'pine', 0.03],
  wetland: ['#6f8762', 'willow', 0.22], mountain: ['#807a6c', 'pine', 0.08], highMountain: ['#77716a'], snow: ['#e8edf2', 'snowpine', 0.05], peak: ['#eff3f7'],
  jungle: ['#2f6b3b', 'palm', 1], bamboo: ['#7ca544', 'bamboo', 1], autumn: ['#a9803f', 'autumn', 0.85], swamp: ['#575a35', 'willow', 0.5], mangrove: ['#3f6d5d', 'willow', 0.7],
  prairie: ['#b9b867', 'bush', 0.34], farmland: ['#c4ab56', 'oak', 0.03], steppe: ['#b5a077', 'bush', 0.18], scrubland: ['#97905a', 'bush', 0.25], badlands: ['#a7643f', 'bush', 0.03], saltFlat: ['#eee7cd'], heath: ['#8c7079', 'bush', 0.24],
  glacier: ['#cfe3ee'], alpine: ['#84aa78', 'pine', 0.1], volcanic: ['#39333a', 'dead', 0.02], lava: ['#a3431f'], ashWaste: ['#7e8490', 'dead', 0.05], fungal: ['#8a5f8c', 'mushroom', 0.6],
  blossom: ['#93a86b', 'blossom', 0.6], blight: ['#594361', 'dead', 0.35], dunes: ['#e0bb7d'],
};
// Which other trees and plants grow among those: [kind (see trees), its share of them all, its own leaf colour]. The rest is the usual tree.
const AMONG = {
  lowland: [['poplar', 0.2], ['bush', 0.25]], grassland: [['birch', 0.15], ['bush', 0.25]], plains: [['poplar', 0.15], ['bush', 0.3]], savanna: [['baobab', 0.12], ['grass', 0.35]], desert: [['joshua', 0.15], ['pricklypear', 0.2]],
  forest: [['beech', 0.18], ['birch', 0.14]], denseForest: [['beech', 0.22], ['fir', 0.14]], taiga: [['larch', 0.12, '#8c9f55'], ['birch', 0.08]], tundra: [['juniper', 0.45]], wetland: [['reeds', 0.35], ['birch', 0.1]], mountain: [['juniper', 0.3]],
  jungle: [['banana', 0.22], ['treefern', 0.2], ['mangrove', 0.16, '#2f7038']], autumn: [['birch', 0.22, '#d9a63a'], ['beech', 0.18, '#b5622c']], swamp: [['dead', 0.2], ['mangrove', 0.2], ['reeds', 0.25]], mangrove: [['mangrove', 0.85], ['reeds', 0.15]],
  prairie: [['grass', 0.75], ['wildflowers', 0.25]], farmland: [['poplar', 0.35], ['hedge', 0.25]], steppe: [['grass', 0.75]], scrubland: [['olive', 0.2], ['juniper', 0.15]], badlands: [['juniper', 0.35], ['joshua', 0.3], ['dead', 0.2]], heath: [['heather', 0.6]],
  alpine: [['larch', 0.2, '#8c9f55'], ['wildflowers', 0.35]], fungal: [['toadstools', 0.2], ['fern', 0.12]], blossom: [['flowers', 0.15]], blight: [['nightfern', 0.15, '#5d4a6e']],
};
const rgb = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const TABLE = Object.fromEntries(Object.entries(COVER).map(([id, [c, tree = null, thick = 0]]) => [id, { id, rgb: rgb(c), tree, thick, among: (AMONG[id] || []).filter(([k]) => TREES[k]).map(([k, share, leaf]) => [[k, TREES[k].bark, leaf || TREES[k].leaf], share]) }]));
// What a tree that grows by itself on ground `g` looks like (h: 0–1, its own): as someone chose for its kind (wild, see treeLayer), one of those among the usual ones, or null for the usual
export function usualLook(g, wild, h) { if (wild[g.tree]) return wild[g.tree]; for (const [look, share] of g.among || []) { if (h < share) return look; h -= share; } return null; }
const PAINTED = Object.fromEntries(Object.entries(TABLE).map(([id, g]) => [id, { ...g, painted: true }])); // the same where somebody painted it: it grows that, however high up
const NOTHING = { mix: [], thick: 0 };
export const coverById = (id) => TABLE[id] || TABLE.grassland;
const nameToId = {};
const keyOf = (b) => nameToId[b.name] || (nameToId[b.name] = { Beach: 'beach', Lowland: 'lowland', Grassland: 'grassland', Plains: 'plains', Savanna: 'savanna', Desert: 'desert', Forest: 'forest', 'Dense Forest': 'denseForest', Taiga: 'taiga', Tundra: 'tundra', Wetland: 'wetland', Mountain: 'mountain', 'High Mountain': 'highMountain', Snow: 'snow', Peak: 'peak' }[b.name] || 'grassland');

export const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
export const soft = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; };

async function paintPixels(sources, W, H) {
  const list = sources.filter(Boolean);
  if (!list.length) return null;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d', { willReadFrequently: true }); ctx.imageSmoothingEnabled = false;
  for (const src of list) {
    try {
      const blob = await (await fetch(src)).blob(), img = await createImageBitmap(blob);
      const one = document.createElement('canvas'); one.width = W; one.height = H;
      const o = one.getContext('2d'); o.imageSmoothingEnabled = false; o.drawImage(img, 0, 0, W, H);
      if (src.startsWith('data:image/jpeg')) clearLegacyJpegBlack(one);
      layPaint(ctx, one);
    } catch (err) { console.warn('painted biomes not shown', err); }
  }
  return { data: ctx.getImageData(0, 0, W, H).data, w: W, h: H };
}

// Smooths again only the part of a grid that a change to the cells of `r` can reach.
let roomA = new Float64Array(0), roomB = roomA;
export function smoothPart(from, to, cols, rows, passes, r) {
  const X0 = Math.max(0, r.x0 - passes * 2), Y0 = Math.max(0, r.y0 - passes * 2), X1 = Math.min(cols - 1, r.x1 + passes * 2), Y1 = Math.min(rows - 1, r.y1 + passes * 2), w = X1 - X0 + 1, h = Y1 - Y0 + 1; if (w < 1 || h < 1) return;
  if (roomA.length < w * h) { roomA = new Float64Array(w * h); roomB = new Float64Array(w * h); }
  for (let y = 0; y < h; y++) { const row = from[Y0 + y]; for (let x = 0; x < w; x++) roomA[y * w + x] = row[X0 + x]; }
  smoothFlat(roomA, w, h, passes, roomB);
  for (let y = Math.max(0, r.y0 - passes); y <= Math.min(rows - 1, r.y1 + passes); y++) { const row = to[y], o = (y - Y0) * w - X0; for (let x = Math.max(0, r.x0 - passes); x <= Math.min(cols - 1, r.x1 + passes); x++) row[x] = roomA[o + x]; }
}
export const riverLines = (rivers) => rivers.flatMap((r) => parsePolylines(r.points).map((points) => ({ color: r.color, points })));

// A piece of a picture drawn again: `dot(px, py, data, at)` gives each colour. With step > 1 it is
// only sketched, which is quick enough to follow a brush.
export function* repaint(ctx, r, step, dot) {
  const w = Math.max(1, Math.ceil((r.x1 - r.x0) / step)), h = Math.max(1, Math.ceil((r.y1 - r.y0) / step)), img = new ImageData(w, h);
  for (let j = 0; j < h; j++) { for (let i = 0; i < w; i++) dot(r.x0 + (i + 0.5) * step - 0.5, r.y0 + (j + 0.5) * step - 0.5, img.data, (j * w + i) * 4); if (j % 6 === 5) yield; }
  if (step === 1) { ctx.putImageData(img, r.x0, r.y0); return; }
  const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').putImageData(img, 0, 0); ctx.clearRect(r.x0, r.y0, w * step, h * step); ctx.drawImage(c, r.x0, r.y0, w * step, h * step);
}

// eraPaint: the painted layers of the era shown (see useEraMap); biomeLookup: colour → biome.
export async function loadLand(map, { eraPaint = null, biomeLookup = null, rivers = [], beach = beachOf(map), kmPerUnit = kmPerMapUnit(map) } = {}) {
  const t = await loadMapTerrain(map), { cols, rows, seaLevel: sea } = t;
  let inline = null; try { inline = JSON.parse(map.canvas_data || 'null'); } catch { /* no drawing yet */ }
  const base = !eraPaint || eraPaint.includeBase ? inline?.paintData : null;
  const PW = Math.min(1024, map.width || 800), PH = Math.round(PW * ((map.height || 600) / (map.width || 800)));
  // two layers: the one that can be painted on now (this era's, or the base map's), and all that lies under it
  const [under, own, trees] = await Promise.all([paintPixels(eraPaint ? [base, ...(eraPaint.underlayUrls || [])] : [], PW, PH), paintPixels([eraPaint ? eraPaint.ownUrl : base], map.width || 800, map.height || 600), readTrees(inline?.trees, map.width || 800, map.height || 600)]);
  // In an era, planted trees stand only where its ground is still that of the Base map, which they were planted on
  const planted = !!eraPaint && (!!trees.cover || trees.single.length > 0), first = planted ? await paintPixels([inline?.paintData], PW, PH) : null;
  const paintId = (p, x, y) => { if (!p) return null; const { data, w, h } = p, i = (Math.max(0, Math.min(h - 1, Math.floor((y / (map.height || 600)) * h))) * w + Math.max(0, Math.min(w - 1, Math.floor((x / (map.width || 800)) * w)))) * 4; return data[i + 3] > 90 ? land.biomes?.(data[i], data[i + 1], data[i + 2])?.id || 'custom' : null; };
  const hm = smoothGrid(t.heightmap, cols, rows, 2), calm = smoothGrid(t.heightmap, cols, rows, 9);
  // how craggy the land is: how far it strays from its own broad shape, round about
  const stray = (y) => Float32Array.from(hm[y], (v, x) => Math.abs(v - calm[y][x])), strays = hm.map((_, y) => stray(y)), crags = smoothGrid(strays, cols, rows, 3);
  const clampX = (x) => Math.max(0, Math.min(cols - 1, x)), clampY = (y) => Math.max(0, Math.min(rows - 1, y));
  // the broad shape of the land, from its grid
  const broad = (gx, gy) => {
    const h = curvedSample(hm, cols, rows, clampX(gx), clampY(gy)); if (h < sea) return (h - sea) / Math.max(0.05, sea);
    const u = (h - sea) / Math.max(0.05, 1 - sea), s = Math.max(0.015, (bilinearSample(calm, cols, rows, clampX(gx), clampY(gy)) - sea) / Math.max(0.05, 1 - sea));
    const k = Math.max(0, Math.min(1, (s - 0.22) / 0.25)), e = Math.max(0, Math.min(1, (Math.abs(u - s) - 0.05) / 0.08));
    const rough = Math.max(k * k * (3 - 2 * k), e * e * (3 - 2 * e)), inland = Math.min(1, u / 0.05);
    return u + (s + (u - s) * rough - u) * inland;
  };
  // little hills too small for the grid, rounded like a barrow (map units, looked up by square of KB)
  const MW = map.width || 800, MH = map.height || 600, KB = 2; let knollsBy = null;
  const knolls = (gx, gy) => {
    if (!knollsBy) return 0; const x = (gx / (cols - 1)) * MW, y = (gy / (rows - 1)) * MH, here = knollsBy.get(`${Math.floor(x / KB)},${Math.floor(y / KB)}`); if (!here) return 0;
    let v = 0; for (const [kx, ky, r, h] of here) { const d = ((x - kx) ** 2 + (y - ky) ** 2) / (r * r); if (d < 1) v += h * (1 - d) * (1 - d); } return v;
  };
  // sheer cliffs (see cliffs): near one, the ground is read at `w1` instead
  const CLIFF = (3 * MW) / (cols - 1), xy = [0, 0, 0, 0, 0], w1 = [0, 0]; let cliffAt = null;
  const warped = (gx, gy, least = 0) => { if (cliffAt && cliffAt((gx / (cols - 1)) * MW, (gy / (rows - 1)) * MH, xy, least)) { w1[0] = (xy[0] / MW) * (cols - 1); w1[1] = (xy[1] / MH) * (rows - 1); return true; } w1[0] = gx; w1[1] = gy; return false; };
  // what was shaped finer than the grid, and where that is too steep for anything to grow
  const fine = fineReader(trees.fine), upM = LIFT * Math.min(0.12, 16 / (LIFT * (MW / TABLE_W) * (kmPerUnit > 0 ? kmPerUnit : 1))) * (MW / TABLE_W) * (kmPerUnit > 0 ? kmPerUnit : 1);
  const steep = (gx, gy) => {
    if (!trees.fine.count) return false; const x = (gx / (cols - 1)) * MW, y = (gy / (rows - 1)) * MH, d = finestAt(trees.fine, x, y); if (!d) return false;
    return (Math.hypot(fine(x + d, y) - fine(x - d, y), fine(x, y + d) - fine(x, y - d)) * upM) / (2 * d * (kmPerUnit > 0 ? kmPerUnit : 1)) > 1.1;
  };
  let lakeOn = null, wetNow = null; // the lakes above the sea (see lakes) · wetNow: the one a brush is digging
  let shoreline = null, sowing = null, sowingOf = null;
  // paint as it looks: the colour each biome has here, crisp between spots or, where it was blended, running from one into the next
  let tones = new Map(), tonesOf = null; const five = [0, 0, 0, 0, 0], ks = [0, 0, 0, 0], fs = [0, 0, 0, 0];
  const tone = (r, g, b) => { const key = (r << 16) | (g << 8) | b; let v = tones.get(key); if (!v) { const id = land.biomes?.(r, g, b)?.id; v = (id && TABLE[id]?.rgb) || [r * 0.82, g * 0.82, b * 0.82]; tones.set(key, v); } return v; };
  const tintOf = (p, gx, gy, to) => {
    const { data, w, h } = p, x = (gx / (cols - 1)) * (w - 1), y = (gy / (rows - 1)) * (h - 1), x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0, x2 = Math.min(w - 1, x0 + 1), y2 = Math.min(h - 1, y0 + 1); let n = 0, sum = 0;
    for (let k = 0; k < 4; k++) { const i = ((k & 2 ? y2 : y0) * w + (k & 1 ? x2 : x0)) * 4, key = data[i + 3] > 90 ? (data[i] << 16) | (data[i + 1] << 8) | data[i + 2] : -1, f = (k & 1 ? fx : 1 - fx) * (k & 2 ? fy : 1 - fy); let q = 0; while (q < n && ks[q] !== key) q++; if (q === n) { ks[n] = key; fs[n++] = f; } else fs[q] += f; }
    to[0] = to[1] = to[2] = to[3] = 0; for (let q = 0; q < n; q++) { fs[q] **= 6; sum += fs[q]; }
    for (let q = 0; q < n; q++) { if (ks[q] < 0) continue; const f = fs[q] / sum, c = tone((ks[q] >> 16) & 255, (ks[q] >> 8) & 255, ks[q] & 255); to[0] += c[0] * f; to[1] += c[1] * f; to[2] += c[2] * f; to[3] += f; }
    if (!p.smooth || p.smoothBy !== land.biomes) { p.smooth = smoothPaint(p, { tone }); p.smoothBy = land.biomes; }
    if (softAt(p.smooth, w, h, x, y, five)) for (let c = 0; c < 4; c++) to[c] += (five[c] - to[c]) * five[4];
    return to;
  };
  const t1 = [0, 0, 0, 0], t2 = [0, 0, 0, 0];
  const land = {
    beach, kmPerUnit,
    // how far from the sea, in cells (below 0: out in it); how wide a beach is, in cells
    shore: (gx, gy) => fieldAt(shoreline ||= seaShore(hm, cols, rows, sea), clampX(gx), clampY(gy)),
    reshore() { shoreline = null; },
    get beachWide() { return BEACH_KM / ((MW * (land.kmPerUnit > 0 ? land.kmPerUnit : 1)) / (cols - 1)); },
    // the beach on a spot `d` from the shore, seen in dots of `grain` cells
    sand: (gx, gy, grain = 0, d = land.beach ? land.shore(gx, gy) : 9) => (land.beach ? beachDot(land.beach, d, land.beachWide, grain, (gx / (cols - 1)) * MW, (gy / (rows - 1)) * MH) : null),
    map, cols, rows, sea, terrain: t, under, own, trees, biomes: biomeLookup, rivers: riverLines(rivers),
    // height above the sea: 0 at the shore, 1 at the highest possible peak; negative under water
    // (plains roll gently; mountains, and anything that clearly stands out or cuts in, keep their detail)
    up: (gx, gy, least = 0) => land.base(gx, gy, least) + land.finer(gx, gy),
    // that without what was shaped finer than the grid (see fineLand), and that alone
    base: (gx, gy, least = 0) => (cliffAt && warped(gx, gy, least) ? broad(w1[0], w1[1]) : broad(gx, gy)) + knolls(gx, gy),
    finer: (gx, gy) => (trees.fine.count ? fine((gx / (cols - 1)) * MW, (gy / (rows - 1)) * MH) : 0), refine() { fine.forget(); },
    // the small bumps that break up a shore, and how much of them a spot has: the gentler the shore, the smaller they are, or it would be all puddles
    bumps: (gx, gy, near) => { let v = 0; for (let q = 0, f = 1.1; q < near; q++, f *= 2.6) v += (soft(gx * f + 11, gy * f) - 0.5) * (0.02 / f); return v; },
    bumpy: (gx, gy, up = land.base(gx, gy)) => (up > 0.09 || up < -0.09 ? 0 : (1 - Math.abs(up) / 0.09) * Math.min(1, Math.hypot(land.base(gx + 1, gy) - up, land.base(gx, gy + 1) - up) / 0.016)),
    // the small roughness of hills, as much as `near` shows of it; it is drawn on top of the rest (x, z: on the table, TABLE_W wide)
    rough(x, z, near, up, crag) { let v = 0; for (let q = 0, l = 0.9; q < near + 1; q++, l /= 2.7) v += (soft(x / l + 31, z / l) - 0.5) * l * 0.34 * Math.min(4, (3 / l) ** 0.17); return (v * (0.09 * (0.3 + 0.7 * crag) + Math.max(0, Math.min(0.36, (up - 0.12) * 1.2)) * crag) * Math.min(1, up / 0.04)) / LIFT; },
    roughAt: (gx, gy, near, up = land.up(gx, gy), crag = land.crag(gx, gy)) => (up > 0 ? land.rough((gx / (cols - 1) - 0.5) * TABLE_W, (gy / (rows - 1) - 0.5) * TABLE_W * (rows / cols), near, up, crag) : 0),
    // the height as it is drawn, all told: what water goes by
    seen(gx, gy, near = 5) { const b = land.base(gx, gy), k = land.bumpy(gx, gy, b), g = b + (k > 0 ? land.bumps(gx, gy, near) * k : 0), up = g + land.finer(gx, gy); if (up <= 0) return up; const crag = land.crag(gx, gy); return warpUp(up, g > 0 ? land.rugged(g, gx, gy, crag) : 0) + land.roughAt(gx, gy, near, up, crag); },
    // the lake that may cover a spot; it does where the ground lies lower than its water, lake.at (see lakes)
    lake: (gx, gy) => { if (!lakeOn && !wetNow) return null; const x = (gx / (cols - 1)) * MW, y = (gy / (rows - 1)) * MH; return (wetNow?.hit(x, y) && wetNow) || lakeOn?.(x, y) || null; },
    lakeDepth(gx, gy, near = 5) { const l = land.lake(gx, gy); return l ? Math.max(0, l.at - land.seen(gx, gy, near)) : 0; },
    // the lakes changed
    relake(now = null) { lakeOn = lakeFinder(trees.lakes); wetNow = now; },
    perUnit: (kmPerUnit > 0 ? kmPerUnit : 1) * 1000, metre: (m) => m / (upM * 1000), // (metres in a map unit; what a metre of height is)
    // how much its crags add to the height it is drawn with (see landHeight)
    rugged: (up, gx, gy, crag = land.crag(gx, gy)) => (Math.max(0, up - 0.16) * (soft(gx * 0.55, gy * 0.55) - 0.42) * 0.5 + up * (soft(gx * 1.6, gy * 1.6) - 0.5) * 0.035) * crag,
    // how much the ground rises over `look` cells here, not counting the face of a cliff close by
    rise(gx, gy, look) { warped(gx, gy); const [x, y] = w1, b = broad(x, y), own = (u, v) => knolls(u, v) + land.finer(u, v), k = own(gx, gy); return Math.hypot(broad(x + look, y) + own(gx + look, gy) - b - k, broad(x, y + look) + own(gx, gy + look) - b - k); },
    // on the face of a cliff or within `r` map units of it, where nothing grows
    sheer: (gx, gy, r = 0, least = 0) => (!!cliffAt && warped(gx, gy, least) && xy[2] <= r) || steep(gx, gy),
    // how far the ground falls at a cliff within `r` map units (0: none there)
    drop(gx, gy, r = 0, least = 0) { if (!cliffAt || !warped(gx, gy, least) || xy[2] > r) return 0; const [ax, ay] = xy, [, , , bx, by] = xy, h = (x, y) => Math.max(0, broad((x / MW) * (cols - 1), (y / MH) * (rows - 1))); return Math.abs(h(ax, ay) - h(bx, by)); },
    // the cliffs changed (see landEditor)
    recliff() { cliffAt = cliffWarp(trees.cliffs, CLIFF); }, cliffWide: CLIFF,
    // 0 where the land is smooth, as someone may have made it, to 1 among crags: how much of the small bumps to draw
    crag(gx, gy) { const k = Math.min(1, Math.max(0, bilinearSample(crags, cols, rows, clampX(gx), clampY(gy)) - 0.0015) / 0.0085); return k * k * (3 - 2 * k); },
    // the little hills changed (see landEditor): find them again quickly
    reknoll() {
      const by = new Map(); for (const k of trees.knolls || []) { const [x, y, r] = k; for (let j = Math.floor((y - r) / KB); j <= Math.floor((y + r) / KB); j++) for (let i = Math.floor((x - r) / KB); i <= Math.floor((x + r) / KB); i++) { const key = `${i},${j}`; if (!by.has(key)) by.set(key, []); by.get(key).push(k); } }
      knollsBy = by.size ? by : null;
    },
    // the paint on a spot: its colour (× how much of it there is), and how much, 0–1 (used up at once: the same list every time)
    tint(gx, gy) {
      gx = clampX(gx); gy = clampY(gy); if (tonesOf !== land.biomes) { tones = new Map(); tonesOf = land.biomes; }
      if (!land.own) return land.under ? tintOf(land.under, gx, gy, t1) : null; tintOf(land.own, gx, gy, t1); if (!land.under || t1[3] > 0.995) return t1;
      tintOf(land.under, gx, gy, t2); const k = 1 - t1[3]; for (let c = 0; c < 4; c++) t1[c] += t2[c] * k; return t1;
    },
    // the paint changed in this part (map units)
    repainted(r) { const p = land.own; if (p?.smooth) { if (p.smoothBy === land.biomes) smoothPaint(p, { tone, r, into: p.smooth }); else p.smooth = null; } },
    painted(gx, gy) {
      gx = clampX(gx); gy = clampY(gy);
      for (const p of [land.own, land.under]) {
        if (!p) continue; const { data, w, h } = p, i = (Math.min(h - 1, Math.round((gy / (rows - 1)) * (h - 1))) * w + Math.min(w - 1, Math.round((gx / (cols - 1)) * (w - 1)))) * 4;
        if (data[i + 3] > 90) {
          const c = [data[i], data[i + 1], data[i + 2]], bio = land.biomes?.(...c);
          if (bio?.id && PAINTED[bio.id]) return PAINTED[bio.id];
          return { id: bio?.id || 'custom', rgb: c.map((v) => v * 0.82), tree: null, thick: 0 }; // the user's own biome: its own colour
        }
      }
      return null;
    },
    // what grows by itself, from how high the land lies and how warm and damp it is there
    // (high ground that lies gently is an alpine meadow: only steep slopes are bare mountain)
    nature(gx, gy) {
      if (cliffAt && warped(gx, gy)) [gx, gy] = w1; gx = clampX(gx); gy = clampY(gy); const warm = bilinearSample(t.temperature, cols, rows, gx, gy), id = keyOf(getBiome(Math.max(sea + 0.021 * (1 - sea), bilinearSample(hm, cols, rows, gx, gy)), bilinearSample(t.moisture, cols, rows, gx, gy), warm, sea));
      if ((id === 'mountain' || id === 'highMountain' || (id === 'tundra' && warm >= 0.32)) && land.grade(gx, gy) + (soft(gx * 0.8 + 2, gy * 0.8) - 0.5) * 0.12 < 0.4) return TABLE.alpine;
      return TABLE[id];
    },
    // how steep the land is here: rise over run, on the broad shape of the land
    grade(gx, gy) {
      const h = (x, y) => bilinearSample(hm, cols, rows, clampX(x), clampY(y)), dx = h(gx + 1.5, gy) - h(gx - 1.5, gy), dy = h(gx, gy + 1.5) - h(gx, gy - 1.5);
      const cellKm = (MW * (land.kmPerUnit > 0 ? land.kmPerUnit : 1)) / (cols - 1); return (Math.hypot(dx, dy) / Math.max(0.05, 1 - sea)) * PEAK_KM / (3 * cellKm);
    },
    ground: (gx, gy) => land.painted(gx, gy) || land.nature(gx, gy),
    // how warm it is there, 0 to 1
    warmth: (gx, gy) => bilinearSample(t.temperature, cols, rows, clampX(gx), clampY(gy)),
    // the height at which snow begins
    snowline: (gx, gy) => heightZones(bilinearSample(t.temperature, cols, rows, clampX(gx), clampY(gy))).snow,
    era: !!eraPaint,
    // whether this era painted another biome over a spot than the Base map has there (map units)
    turned: (x, y) => planted && (paintId(land.own, x, y) || paintId(land.under, x, y)) !== paintId(first, x, y),
    // the wood someone planted on a spot (see treeLayer): null where nature has its way, { mix: [] } where nothing may grow
    wood(gx, gy) {
      const { cover, groves, w, h } = land.trees; if (!cover) return null; // (its edge wanders a little, or it would follow the squares it is kept in)
      const x = (gx / (cols - 1)) * w + (soft(gx * 1.3 + 5, gy * 1.3) - 0.5) * 1.6 + (soft(gx * 6.1, gy * 6.1 + 3) - 0.5) * 0.7, y = (gy / (rows - 1)) * h + (soft(gx * 1.3, gy * 1.3 + 8) - 0.5) * 1.6 + (soft(gx * 6.1 + 4, gy * 6.1) - 0.5) * 0.7;
      const v = cover[Math.max(0, Math.min(h - 1, Math.floor(y))) * w + Math.max(0, Math.min(w - 1, Math.floor(x)))]; return !v || land.turned(x, y) ? null : v === BARE ? NOTHING : groves[v] || null;
    },
    // what a biome was told to grow by itself (see biomes: plants), or null for what is usual there
    sown(gx, gy) {
      if (!land.biomes?.plants?.size) return null; const id = land.ground(gx, gy).id;
      if (sowingOf !== land.biomes) { sowing = new Map([...land.biomes.plants].map(([k, p]) => { const mix = p.mix.filter((l) => TREES[l[0]]); return [k, mix.length || !p.mix.length ? { ...p, mix } : null]; })); sowingOf = land.biomes; }
      return sowing.get(id) || null;
    },
    // whether small plants grow by themselves between these cells: they stand closer together than trees
    sowsLow(r = { x0: 0, y0: 0, x1: cols - 1, y1: rows - 1 }) {
      if (!land.biomes?.plants?.size || ![...land.biomes.plants.values()].some((p) => p.mix.some((l) => TREES[l[0]]?.low))) return false;
      const nx = Math.min(160, Math.ceil(r.x1 - r.x0) + 2), ny = Math.min(120, Math.ceil(r.y1 - r.y0) + 2); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) if (land.sown(r.x0 + ((r.x1 - r.x0) * i) / (nx - 1), r.y0 + ((r.y1 - r.y0) * j) / (ny - 1))?.mix.some((l) => TREES[l[0]]?.low)) return true; return false;
    },
    // what covers a spot, and the kind of tree on it: the ground's own, or one that was planted
    cover(gx, gy) {
      let wood = land.wood(gx, gy); if (!wood && land.sand(gx, gy)?.[3] > 0.4) return TABLE.beach; wood ||= land.sown(gx, gy); const g = land.ground(gx, gy), look = wood ? wood.mix[Math.floor(hash(gx * 13.1, gy * 7.7) * wood.mix.length)] : usualLook(g, land.trees.wild, hash(gx * 13.1, gy * 7.7));
      return wood || look ? { ...g, tree: look ? plantName(look, wood?.size) : null, thick: wood ? wood.thick || 0 : g.thick } : g;
    },
    // the heights were changed between these cells
    touch(r) { smoothPart(t.heightmap, hm, cols, rows, 2, r); smoothPart(t.heightmap, calm, cols, rows, 9, r);
      const q = { x0: Math.max(0, r.x0 - 9), y0: Math.max(0, r.y0 - 9), x1: Math.min(cols - 1, r.x1 + 9), y1: Math.min(rows - 1, r.y1 + 9) }; for (let y = q.y0; y <= q.y1; y++) for (let x = q.x0; x <= q.x1; x++) strays[y][x] = Math.abs(hm[y][x] - calm[y][x]); smoothPart(strays, crags, cols, rows, 3, q); },
    // map units (where pins, roads and labels live) ↔ grid cells
    cell: (x, y) => [(x / (map.width || 800)) * (cols - 1), (y / (map.height || 600)) * (rows - 1)],
  };
  land.reknoll(); land.recliff(); if (trees.lakes.length) { trees.lakes = trees.lakes.map((l) => (fits(land, l) ? l : fill(land, l, l.deep * 0.02))).filter(Boolean); land.relake(); }
  return land;
}

// Where bare rock shows, for ground whose steepness on screen changes (see closeUp): [how steep it must be, how much then].
export function rockOf(land, gx, gy, up = land.up(gx, gy)) {
  const line = land.snowline ? land.snowline(gx, gy) : 0.62, high = Math.max(0, Math.min(1, up / line)), sand = land.sand?.(gx, gy)?.[3] || 0, snow = Math.max(0, Math.min(1, (up - line) * 7));
  return [1.25 - high * 0.6, 0.85 * (1 - sand * 0.6) * (1 - snow * 0.55)];
}

// Uneven, −0.5 to 0.5, without the squares that soft noise shows once it is cut off sharply: two of them, turned different ways.
const drift = (x, y, q) => { const c = Math.cos(q * 1.9 + 0.6), s = Math.sin(q * 1.9 + 0.6); return soft(x * c - y * s + 3, x * s + y * c) * 0.6 + soft((x * s - y * c) * 1.37, (x * c + y * s) * 1.37 + 9) * 0.4 - 0.5; };

// The earth of a field planted in rows, with a little of what grows on it in its colour (an orchard keeps its grass).
const soils = new WeakMap(), TABLE_W = 40; // (TABLE_WIDTH of tableMap)
const ROW = 0.13; // how far apart the rows of a field are on the table, seen from far; half as far each time the eye comes twice as near (see gather in closeUp)
// how far a planted crop stands: as it was planted, or as the season has it (land.season: kind → 0 to 1, or null)
export const grownOf = (land, wood, kind) => land.season?.(kind) ?? wood.grown ?? 1;
const soilOf = (land, wood) => {
  if (!Number.isFinite(wood?.rows)) return null; const low = wood.mix.filter((l) => TREES[l[0]]?.low), grown = low.length ? low.reduce((n, l) => n + grownOf(land, wood, l[0]), 0) / low.length : wood.grown ?? 1, was = soils.get(wood); if (was?.grown === grown) return was.s; let s;
  if (!low.length && grown) s = null; else { s = low.some((l) => TREES[l[0]].wet) ? [98, 108, 92] : [120 - 14 * (1 - grown), 94 - 14 * (1 - grown), 64 - 10 * (1 - grown)]; low.forEach((l) => [rgb(l[1]), rgb(l[2])].forEach((c) => c.forEach((v, i) => { s[i] += ((v * 0.8 - s[i]) * 0.4 * grown * Math.min(1, wood.thick * 1.2)) / (low.length * 2); }))); }
  soils.set(wood, { grown, s }); return s;
};
// its furrows, -1 to 1: as fine as a dot of the picture (`grain` cells across) can show
const furrow = (land, wood, gx, gy, grain) => { const per = (land.cols - 1) / TABLE_W, t = wood.rows * (Math.PI / 180), x = (gx / (land.cols - 1) - 0.5) * TABLE_W, z = (gy / (land.rows - 1) - 0.5) * TABLE_W * (land.rows / land.cols), v = z * Math.cos(t) - x * Math.sin(t); let gap = ROW * 4; while (gap > ROW / 512 && (gap / 2) * per > grain * 5) gap /= 2; return Math.cos((v / gap) * Math.PI * 2) * Math.min(1, ROW / gap); };

// The colour of the ground: its cover, broken up, rockier on steep slopes, with a beach along the sea.
// `near`: how many times closer (×3 each) it is being looked at, for finer edges and mottling.
// `grain`: how many cells a dot of the picture is across · `d`: how far it is from the shore, in cells
export function groundColour(land, gx, gy, slope = 0, near = 0, up = land.up(gx, gy), grain = 0, d) {
  const n = soft(gx * 0.9, gy * 0.9), fine = soft(gx * 3.7 + 9, gy * 3.7), wob = (soft(gx * 0.35, gy * 0.35) - 0.5) * 2.4;
  let wx = wob, wy = wob * 0.7, k = 0.84 + n * 0.2 + fine * 0.14;
  for (let q = 1, f = 3; q <= near; q++, f *= 3) { wx += (soft(gx * 0.6 * f + 3, gy * 0.6 * f) - 0.5) * (2.2 / f); wy += (soft(gx * 0.6 * f, gy * 0.6 * f + 7) - 0.5) * (2.2 / f); k += (soft(gx * 3.7 * f, gy * 3.7 * f + 5) - 0.5) * 0.13; }
  const own = land.nature && land.tint(gx + wx, gy + wy), bare = own ? 1 - own[3] : 1, c = bare > 0.004 ? (land.nature || land.cover)(gx + wx, gy + wy).rgb.slice() : [0, 0, 0];
  if (land.nature && bare > 0.004) { // what nature paints runs from one kind of ground into the next
    const a = land.nature(gx + wx + 2.1, gy + wy + 0.8).rgb, b = land.nature(gx + wx - 1.7, gy + wy + 1.6).rgb, d = land.nature(gx + wx - 0.4, gy + wy - 2.2).rgb; for (let i = 0; i < 3; i++) c[i] = c[i] * 0.34 + (a[i] + b[i] + d[i]) * 0.22;
  }
  if (own?.[3]) for (let i = 0; i < 3; i++) c[i] = c[i] * bare + own[i];
  for (let i = 0; i < 3; i++) c[i] *= k;
  const blend = (to, a) => { for (let i = 0; i < 3; i++) c[i] += (to[i] - c[i]) * a; };
  const sand = land.sand?.(gx, gy, grain, d); if (sand) blend(sand, sand[3]);
  const field = land.wood?.(gx, gy), till = field && soilOf(land, field); if (till) { blend(till, 0.62 + n * 0.16 + (fine - 0.5) * 0.3); if (grain) { const f = 1 + furrow(land, field, gx, gy, grain) * 0.13; for (let i = 0; i < 3; i++) c[i] *= f; } } // a ploughed field
  // bare rock where it is too steep for soil: only cliffs in the lowlands, gentler slopes the higher it is
  const line = land.snowline ? land.snowline(gx, gy) : 0.62, high = Math.max(0, Math.min(1, up / line)), rock = Math.max(0, Math.min(1, (slope - (land.nature ? 1.25 - high * 0.6 : 0.55) + (fine - 0.5) * 0.3) * (land.nature ? 1.1 : 1.8))) * (sand ? 1 - sand[3] * 0.6 : 1);
  if (rock) blend([112 + n * 24 - high * 10, 104 + n * 22 - high * 6, 94 + n * 20 + high * 4], rock * 0.85);
  // snow begins in patches: ground is either under it or not, never a pale mixture of the two
  const lies = (up - line + (n - 0.5) * 0.12) * 7; if (lies > -0.8) { let edge = (fine - 0.5) * 0.7; if (lies < 1.6) for (let q = 1, f = 2.3, a = 0.5; q <= near + 1; q++, f *= 2.7, a *= 0.72) edge += drift(gx * f, gy * f, q) * a; const k = Math.max(0, Math.min(1, (lies + edge - 0.3) * 3.5 * 1.9 ** near)), snow = k * k * (3 - 2 * k) * (1 - rock * 0.45); if (snow) blend([242, 246, 250], snow); }
  return c;
}