import { addCliff, addTerraces, cutCliffs } from './cliffs';
import { terraceDab, terraceLines } from '@/lib/terraces';
import { USUAL_STEP } from '@/lib/cliffHeight';
import { cliffReach, sculptShape, mesaTop, SHAPE_BIOME, SHAPE_BRUSHES, SHAPE_COVER } from '@/lib/shapeBrushes';
import { stampTerrain } from '@/lib/terrainBrush';
import { adjustRanges, sculptMountainRange } from '@/lib/mountainBrush';
import { bilinearSample } from '@/lib/noise';
import { blendPaint, layData } from '@/lib/paintSoft';
import { MOST_CAVES } from './caveList';
import { soft, usualLook } from './land';
import { hexToRgb } from '@/lib/biomes';
import { BARE, MOST_GROVES, MOST_SINGLE, hasTrees, settleTree } from './treeLayer';
import { createBlend } from './treeBlend';
import { TREES, WILD } from './trees';

// Shaping, painting and planting the land from the 3D map; the first two with
// the same brushes as the 2D map. Positions are map units; changed areas come back in grid cells.
//
//   begin(brush, x, y) → move(x, y) … → end()      brush: { tool, size (across, map units), strength, hardness, … }
// Trees: { tool: 'trees', mode: 'paint' | 'blend' | 'one' | 'erase', wood (see treeLayer), next() (the tree to place), all, soft (how far blending reaches) }

const MOST_KNOLLS = 6000;
const MOST = 40, MARGIN = 0.06; // strokes to undo; sea kept round the edge (more land there would make the 2D map grow)
export const HELD = new Set(['raise', 'lower', 'smooth', 'level', 'ranges', 'weather', 'terrace', 'rugged', 'blend']); // these go on working while the brush is held still
const rgbOf = (c) => (String(c).startsWith('rgb') ? c.match(/\d+/g).slice(0, 3).map(Number) : hexToRgb(c));
const grow = (a, b) => (!a ? { ...b } : !b ? a : { x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1) });
export { grow as joinAreas };

// A small brush makes small hills: height goes with width, so slopes stay believable however close you are.
const BLUNT = new Set(['smooth', 'level', 'beach']); // these take the edge off a cliff
const STEADY = new Set(['smooth', 'level', 'terrace', 'add', 'remove', 'archipelago', 'lagoon', 'lake', 'fjord']), gentle = (b) => Math.max(0.06, Math.min(1, b.size / 40));

export function createEditor(land, { biomes = [] } = {}) {
  const { cols, rows, sea, terrain } = land, hm = terrain.heightmap, seed = terrain.seed || 'map', MW = land.map.width || 800, MH = land.map.height || 600;
  const KX = (cols - 1) / MW, KY = (rows - 1) / MH, room = Math.round(Math.max(4, cols * MARGIN)) + 1;
  const past = [], next = []; let s = null;
  const inside = (r) => ({ x0: Math.max(0, Math.floor(r.x0)), y0: Math.max(0, Math.floor(r.y0)), x1: Math.min(cols - 1, Math.ceil(r.x1)), y1: Math.min(rows - 1, Math.ceil(r.y1)) });

  // Land fades out towards the edge of the map.
  const keepSea = (r) => {
    if (r.x0 > room * 1.6 && r.y0 > room * 1.6 && r.x1 < cols - 1 - room * 1.6 && r.y1 < rows - 1 - room * 1.6) return;
    const strip = Math.ceil(room * 1.6);
    for (let y = r.y0; y <= r.y1; y++) for (let x = r.x0; x <= r.x1; x++) {
      if (x === strip && y >= strip && y < rows - strip && x < cols - strip) { x = cols - strip - 1; continue; } // (the middle of the map is far from any edge)
      const k = (Math.min(x, y, cols - 1 - x, rows - 1 - y) - room) / (room * 0.6); if (k >= 1) continue;
      const o = s.heights[y][x], n = hm[y][x]; if (n <= o || n <= sea || (o > sea && s.brush.tool === 'cliff')) continue; hm[y][x] = Math.max(o, Math.min(n, sea - 0.02 + (n - sea + 0.02) * Math.max(0, k))); s.edged = s.brush.tool !== 'cliff';
    }
  };

  // Where a biome is painted, the trees planted there make way for those that grow on it (not in an era: see turned in land)
  const makeWay = (r, colour, hit) => {
    const { trees: t } = land; if (s.brush.follow === false || land.era || (!t.cover && !t.single.length)) return; const { data } = land.own;
    const now = (i) => data[i * 4 + 3] > 90 && data[i * 4] === colour[0] && data[i * 4 + 1] === colour[1] && data[i * 4 + 2] === colour[2] && hit(i); let any = false;
    if (t.cover) for (let y = r.y0; y <= r.y1; y++) for (let x = r.x0, i = y * MW + x; x <= r.x1; x++, i++) if (t.cover[i] && now(i)) { s.cover ||= t.cover.slice(); t.cover[i] = 0; any = true; }
    const left = t.single.filter((q) => { const x = Math.min(MW - 1, Math.floor(q.x)), y = Math.min(MH - 1, Math.floor(q.y)); return x < r.x0 || x > r.x1 || y < r.y0 || y > r.y1 || !now(y * MW + x); });
    if (left.length < t.single.length) { s.single ||= t.single; t.single = left; any = true; }
    if (any) { s.wooded = grow(s.wooded, r); s.gaveWay = editor.treesDirty = true; }
  };
  const paint = (x0, y0, x1, y1, radius, colour, mode, still) => {
    if (mode === 'blend') {
      const own = land.own ||= { data: new Uint8ClampedArray(MW * MH * 4), w: MW, h: MH }; s.done ||= new Float32Array(MW * MH); s.held = still ? (s.held || 0) + 1 : 0;
      const hit = blendPaint(own, { was: s.paint, done: s.done, x0, y0, x1, y1, radius, colour, amount: s.brush.amount ?? 0.8, held: s.held, dry: (x, y) => bilinearSample(hm, cols, rows, (x + 0.5) * KX, (y + 0.5) * KY) > sea }); if (!hit) return null;
      s.painted = grow(s.painted, hit); land.repainted(hit); makeWay(hit, colour, (i) => s.done[i] > 0.4 || (s.done[i] > 0 && !(s.paint && s.paint[i * 4 + 3] > 90 && s.paint[i * 4] === colour[0] && s.paint[i * 4 + 1] === colour[1] && s.paint[i * 4 + 2] === colour[2]))); editor.paintDirty = true; return inside({ x0: hit.x0 * KX - 9, y0: hit.y0 * KY - 9, x1: hit.x1 * KX + 9, y1: hit.y1 * KY + 9 });
    }
    const under = mode !== 'erase' && !land.era && (land.trees.cover || land.trees.single.length) ? new Set() : null, own = land.own ||= { data: new Uint8ClampedArray(MW * MH * 4), w: MW, h: MH }, { data, w, h } = own, dx = x1 - x0, dy = y1 - y0, len2 = dx * dx + dy * dy;
    const ax = Math.max(0, Math.floor(Math.min(x0, x1) - radius)), bx = Math.min(w - 1, Math.ceil(Math.max(x0, x1) + radius)), ay = Math.max(0, Math.floor(Math.min(y0, y1) - radius)), by = Math.min(h - 1, Math.ceil(Math.max(y0, y1) + radius));
    for (let y = ay; y <= by; y++) for (let x = ax; x <= bx; x++) {
      const t = len2 ? Math.max(0, Math.min(1, ((x + 0.5 - x0) * dx + (y + 0.5 - y0) * dy) / len2)) : 0, u = Math.hypot(x + 0.5 - x0 - dx * t, y + 0.5 - y0 - dy * t) / radius; if (u > 1) continue;
      const i = (y * w + x) * 4; if (mode === 'erase') { data[i] = data[i + 1] = data[i + 2] = data[i + 3] = 0; continue; }
      if (bilinearSample(hm, cols, rows, (x + 0.5) * KX, (y + 0.5) * KY) <= sea) continue; // never on the sea
      under?.add(y * w + x); data[i] = colour[0]; data[i + 1] = colour[1]; data[i + 2] = colour[2]; data[i + 3] = 255;
    }
    const r = { x0: ax, y0: ay, x1: bx, y1: by }; if (under) makeWay(r, colour, (i) => under.has(i)); s.painted = grow(s.painted, r); land.repainted(r); editor.paintDirty = true;
    return inside({ x0: ax * KX - 9, y0: ay * KY - 9, x1: bx * KX + 9, y1: by * KY + 9 });
  };

  // ── trees ──
  const { trees } = land, wet = (x, y) => bilinearSample(hm, cols, rows, x * KX, y * KY) - sea;
  const around = (r) => inside({ x0: r.x0 * KX - 3, y0: r.y0 * KY - 3, x1: r.x1 * KX + 3, y1: r.y1 * KY + 3 });
  const groveOf = (g) => { // the number a wood goes by on the map; an unused one is given out again once they run low
    const same = JSON.stringify(g), at = trees.groves.findIndex((q) => q && JSON.stringify(q) === same); if (at > BARE) return at;
    let n = Math.max(BARE + 1, trees.groves.length); if (n > MOST_GROVES) { const used = new Set(trees.cover); n = BARE + 1; while (n <= MOST_GROVES && used.has(n)) n++; if (n > MOST_GROVES) return 0; past.length = next.length = 0; }
    trees.groves[n] = g; return n;
  };
  const wood = (x0, y0, x1, y1, radius, erase) => { // (its edge is a little ragged, as that of a real wood is)
    const { w, h } = trees, cover = trees.cover ||= new Uint8Array(w * h), dx = x1 - x0, dy = y1 - y0, len2 = dx * dx + dy * dy, r = { x0: Math.max(0, Math.floor(Math.min(x0, x1) - radius)), y0: Math.max(0, Math.floor(Math.min(y0, y1) - radius)), x1: Math.min(w - 1, Math.ceil(Math.max(x0, x1) + radius)), y1: Math.min(h - 1, Math.ceil(Math.max(y0, y1) + radius)) };
    const far = (x, y) => { const t = len2 ? Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / len2)) : 0; return Math.hypot(x - x0 - dx * t, y - y0 - dy * t) / radius; };
    for (let y = r.y0; y <= r.y1; y++) for (let x = r.x0; x <= r.x1; x++) { if (far(x + 0.5, y + 0.5) > (erase ? 1 : 0.86 + soft(x * 0.31, y * 0.31) * 0.16)) continue; if (!erase && wet(x + 0.5, y + 0.5) < -0.04) continue; cover[y * w + x] = s.grove; }
    if (erase && trees.single.length) { const left = trees.single.filter((q) => far(q.x, q.y) > 1); if (left.length < trees.single.length) trees.single = left; }
    s.wooded = grow(s.wooded, r); editor.treesDirty = true; return around(r);
  };
  // what grows by itself on a spot, as if it had been planted (see treeBlend); as thick as it comes out when it is drawn
  const OPEN = { mix: [], thick: 0, size: 1, vary: 0.5 }, kinds = new Map();
  const wildOn = (i) => {
    const x = (i % trees.w) + 0.5, y = Math.floor(i / trees.w) + 0.5, gx = x * KX, gy = y * KY, up = land.up(gx, gy); if ((up > 0.66 && !land.painted(gx, gy)) || land.sand(gx, gy)?.[3] > 0.4) return OPEN; const own = land.sown(gx, gy); if (own) return own;
    const g = land.ground(gx, gy); let { tree, thick } = g; if (!tree) return OPEN; if (tree === 'oak' && up > 0.36 && !g.painted) tree = 'pine'; // eslint-disable-line prefer-const
    const key = `${tree}|${thick}|${g.id}`, near = WILD[tree]?.[1]; if (!near) return OPEN; if (!kinds.has(key)) kinds.set(key, { mix: Array.from({ length: g.among?.length ? 10 : 1 }, (_, n) => (tree === g.tree ? usualLook(g, trees.wild, (n + 0.5) / 10) : trees.wild[tree]) || [near, TREES[near].bark, TREES[near].leaf]), thick: thick >= 0.5 ? thick * 0.8 : thick, size: 1, vary: 0.5 }); return kinds.get(key);
  };
  const startBlend = (b) => {
    const n = trees.w * trees.h, seen = new Array(n), sea01 = new Uint8Array(n); trees.cover ||= new Uint8Array(n); kinds.clear(); s.done = new Float32Array(n);
    s.blend = createBlend({ trees, was: s.cover, soft: b.soft, natural: (i) => (seen[i] ||= wildOn(i)), wet: (i) => (sea01[i] ||= wet((i % trees.w) + 0.5, Math.floor(i / trees.w) + 0.5) < -0.04 ? 2 : 1) === 2, history: () => [...past, ...next].flatMap((p) => [p.before?.cover, p.after?.cover]) });
  };
  const blendWood = (x0, y0, x1, y1, radius) => { // the edges of the brush blend less, so it leaves no edge of its own
    const { w, h } = trees, R = Math.max(1, radius), dx = x1 - x0, dy = y1 - y0, len2 = dx * dx + dy * dy, r = { x0: Math.max(0, Math.floor(Math.min(x0, x1) - R)), y0: Math.max(0, Math.floor(Math.min(y0, y1) - R)), x1: Math.min(w - 1, Math.ceil(Math.max(x0, x1) + R)), y1: Math.min(h - 1, Math.ceil(Math.max(y0, y1) + R)) }; let hit = null; s.blend.reach = R;
    for (let y = r.y0; y <= r.y1; y++) for (let x = r.x0; x <= r.x1; x++) {
      const t = len2 ? Math.max(0, Math.min(1, ((x + 0.5 - x0) * dx + (y + 0.5 - y0) * dy) / len2)) : 0, u = Math.hypot(x + 0.5 - x0 - dx * t, y + 0.5 - y0 - dy * t) / R; if (u >= 1) continue;
      const i = y * w + x, k = 1 - u * u; if (k < s.done[i] + (R > 40 ? 0.15 : 0.06)) continue; s.done[i] = k; if (s.blend.at(i, k)) hit = grow(hit, { x0: x, y0: y, x1: x, y1: y });
    }
    if (s.blend.full) editor.said = 'mixes'; if (!hit) return null; s.wooded = grow(s.wooded, hit); editor.treesDirty = true; return around(hit);
  };
  const cutWood = (d, r) => { const w = r.x1 - r.x0 + 1, out = new Uint8Array(w * (r.y1 - r.y0 + 1)); if (d) for (let y = r.y0; y <= r.y1; y++) out.set(d.subarray(y * trees.w + r.x0, y * trees.w + r.x1 + 1), (y - r.y0) * w); return out; };
  const everywhere = { x0: 0, y0: 0, x1: cols - 1, y1: rows - 1 }, remember = (p) => { past.push(p); if (past.length > MOST) past.shift(); next.length = 0; };

  // ── little hills (knolls, barrows, hobbit hills): smaller than a square of the land's grid, kept with the trees as [x, y, radius, height] ──
  const knoll = (x0, y0, x1, y1, r, b, still) => {
    if (trees.knolls === s.knolls) trees.knolls = (s.knolls || []).map((q) => [...q]); // (the stroke's own copy, so it can be undone)
    const list = trees.knolls, dh = b.strength * (b.size / 40) * (still ? 0.3 : 1) * (b.tool === 'lower' ? -1 : 1), len = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.ceil(len / (r * 0.6)));
    for (let i = len ? 1 : n; i <= n; i++) {
      const x = x0 + ((x1 - x0) * i) / n, y = y0 + ((y1 - y0) * i) / n, q = list.find((k) => Math.hypot(k[0] - x, k[1] - y) < r * 0.3 && Math.abs(k[2] - r) < r * 0.3);
      if (q) q[3] += dh; else if (list.length < MOST_KNOLLS) list.push([x, y, r, dh]);
    }
    land.reknoll(); editor.treesDirty = true; s.knolled = true;
    const area = inside({ x0: (Math.min(x0, x1) - r) * KX - 3, y0: (Math.min(y0, y1) - r) * KY - 3, x1: (Math.max(x0, x1) + r) * KX + 3, y1: (Math.max(y0, y1) + r) * KY + 3 }); s.area = grow(s.area, area); return { area, shape: true };
  };

  // One piece of a stroke, from where the brush was to where it is now. The brush is laid down at even
  // distances, however fast the hand moves; what is left over counts towards the next piece.
  const dab = (x1, y1, { still = false } = {}) => {
    const { brush: b, x: x0, y: y0 } = s, radius = b.size / 2; s.x = x1; s.y = y1;
    if (s.blend) { const r = blendWood(x0, y0, x1, y1, radius); if (r) s.area = grow(s.area, r); return { area: r, shape: false, trees: true }; }
    if (b.tool === 'trees') { if (b.mode === 'one' || s.grove === undefined) return { area: null, shape: false }; const r = wood(x0, y0, x1, y1, radius, b.mode === 'erase'); s.area = grow(s.area, r); return { area: r, shape: false, trees: true }; }
    if (b.tool === 'paint') { const r = paint(x0, y0, x1, y1, radius, s.colour, b.mode, still); if (r) s.area = grow(s.area, r); return { area: r, shape: false }; }
    if ((b.tool === 'raise' || b.tool === 'lower') && radius * KX < 1.5) return knoll(x0, y0, x1, y1, radius, b, still); // finer than the land's grid: a little hill of its own
    const cliff = b.tool === 'cliff', seg = { x0: x0 * KX, y0: y0 * KY, x1: x1 * KX, y1: y1 * KY }, R = cliff ? radius * KX : Math.max(1.5, radius * KX), strength = b.strength * editor.press * (STEADY.has(b.tool) ? 1 : gentle(b)) * (still ? 0.3 : 1); let reach = (cliff ? cliffReach(b.drop ?? 0.1, R) : R) + 2, also = null;
    if (cliff) { // its line is kept too, so that it falls sheer (a small brush keeps finer turns)
      const l = s.line ||= [x0, y0], n = l.length, far = Math.hypot(x1 - l[n - 2], y1 - l[n - 1]); if (far > Math.min(land.cliffWide * 0.3, Math.max(b.size * 0.3, (s.run || 0) * 0.01))) { s.run = (s.run || 0) + far; l.push(x1, y1); trees.cliffs = addCliff(s.cliffs, l, land.cliffWide * 0.9); land.recliff(); s.cliffed = editor.treesDirty = true; }
    } else if (BLUNT.has(b.tool) && trees.cliffs.length) { const cut = cutCliffs(trees.cliffs, x0, y0, x1, y1, radius * 0.7); if (cut !== trees.cliffs) { trees.cliffs = cut; land.recliff(); s.cliffed = editor.treesDirty = true; reach += land.cliffWide * KX * 3; } }
    if (SHAPE_BRUSHES.includes(b.tool)) {
      sculptShape(hm, cols, rows, { tool: b.tool, seg, radius: R, strength, seaLevel: sea, orig: s.heights, stroke: s.keep, hardness: b.hardness, drop: b.drop, seed });
      const biome = b.cover && SHAPE_BIOME[b.tool] && biomes.find((q) => q.id === SHAPE_BIOME[b.tool]); if (biome) also = paint(x0, y0, x1, y1, radius * SHAPE_COVER[b.tool].width, rgbOf(biome.color), 'brush');
    } else if (b.tool === 'mountain') { // (in lengths of a third of the brush, so a slow hand doesn't pile it up)
      if (s.begun && !still && Math.hypot(seg.x1 - seg.x0, seg.y1 - seg.y0) < R * 0.3) { s.x = x0; s.y = y0; return { area: null, shape: false }; }
      sculptMountainRange(hm, cols, rows, { ...seg, radius: R * 0.6, strength, hardness: b.hardness, seed: `${seed}-range`, seaLevel: sea }); reach = R * 1.5 + 3; } else {
      const len = Math.hypot(seg.x1 - seg.x0, seg.y1 - seg.y0), part = R < 40 ? 0.12 : Math.max(0.06, 4.8 / R), gap = Math.max(0.3, R * part), once = !len, share = once ? (still ? 1 : 0.6) : Math.min(1, (gap / R / 0.3) * 1.1);
      if (!once && s.left + len < gap) { s.left += len; return { area: null, shape: false }; }
      const from = gap - s.left; if (!once) s.left = (s.left + len) % gap;
      for (let at = once ? 0 : from; at <= len; at += gap) {
        const k = len ? at / len : 0, gx = seg.x0 + (seg.x1 - seg.x0) * k, gy = seg.y0 + (seg.y1 - seg.y0) * k;
        if (b.tool === 'ranges') adjustRanges(hm, cols, rows, { gx, gy, radius: R, strength: strength * share, hardness: b.hardness, height: b.peaks, density: b.density, seed, seaLevel: sea });
        else if (b.tool === 'terrace') terraceDab(hm, cols, rows, { gx, gy, radius: R, strength, hardness: b.hardness, seaLevel: sea, orig: s.heights, stroke: s.keep, step: b.step ?? USUAL_STEP, share });
        else stampTerrain(hm, cols, rows, { tool: b.tool, gx, gy, radius: R, strength, hardness: b.hardness, seaLevel: sea, levelTarget: s.level, share });
      }
    }
    const again = s.keep?.redone; if (again) s.keep.redone = null; // (the start of a cliff, turned round)
    const r = grow(inside({ x0: Math.min(seg.x0, seg.x1) - reach, y0: Math.min(seg.y0, seg.y1) - reach, x1: Math.max(seg.x0, seg.x1) + reach, y1: Math.max(seg.y0, seg.y1) + reach }), again);
    keepSea(r); land.touch(r); s.shaped = grow(s.shaped, r); editor.shapeDirty = true;
    const area = grow(also, inside({ x0: r.x0 - 14, y0: r.y0 - 14, x1: r.x1 + 14, y1: r.y1 + 14 })); s.area = grow(s.area, area); return { area, shape: true };
  };

  // The brush follows a curve through where the pointer was, not the corners between those spots.
  const both = (a, b) => (!a?.area ? b : !b?.area ? a : { area: grow({ ...a.area }, b.area), shape: a.shape || b.shape, trees: a.trees || b.trees });
  const follow = (x, y) => {
    const ax = s.x, ay = s.y, [cx, cy] = s.last || [ax, ay], mx = (cx + x) / 2, my = (cy + y) / 2, bend = Math.hypot(ax - 2 * cx + mx, ay - 2 * cy + my), n = Math.max(1, Math.min(6, Math.ceil(Math.sqrt(bend / Math.max(0.01, s.brush.size * 0.04))))); s.last = [x, y]; let done = null;
    for (let i = 1; i <= n; i++) { const t = i / n, v = 1 - t; done = both(done, dab(v * v * ax + 2 * v * t * cx + t * t * mx, v * v * ay + 2 * v * t * cy + t * t * my)); } return done;
  };
  const catchUp = () => { const l = s.last; s.last = null; return l && (l[0] !== s.x || l[1] !== s.y) ? dab(...l) : null; }; // up to the pointer itself

  // Keep only the part of the map a stroke changed.
  const cutHeights = (g, r) => { const out = []; for (let y = r.y0; y <= r.y1; y++) out.push(Float32Array.from(g[y].slice(r.x0, r.x1 + 1))); return out; };
  const cutPaint = (d, r) => { const w = (r.x1 - r.x0 + 1) * 4, out = new Uint8ClampedArray(w * (r.y1 - r.y0 + 1)); if (d) for (let y = r.y0; y <= r.y1; y++) { const at = (y * MW + r.x0) * 4; out.set(d.subarray(at, at + w), (y - r.y0) * w); } return out; };
  const put = (p, side) => {
    if (p.shaped) { const r = p.shaped; p[side].heights.forEach((row, j) => { for (let i = 0; i < row.length; i++) hm[r.y0 + j][r.x0 + i] = row[i]; }); land.touch(r); editor.shapeDirty = true; }
    if (p.painted) { const r = p.painted, w = (r.x1 - r.x0 + 1) * 4, from = p[side].paint; land.own ||= { data: new Uint8ClampedArray(MW * MH * 4), w: MW, h: MH }; for (let y = r.y0; y <= r.y1; y++) land.own.data.set(from.subarray((y - r.y0) * w, (y - r.y0 + 1) * w), (y * MW + r.x0) * 4); land.repainted(r); editor.paintDirty = true; }
    if (p.trees) { const { cover, single, wild } = p[side], r = p.wooded; if (r) { const w = r.x1 - r.x0 + 1; trees.cover ||= new Uint8Array(trees.w * trees.h); for (let y = r.y0; y <= r.y1; y++) trees.cover.set(cover.subarray((y - r.y0) * w, (y - r.y0 + 1) * w), y * trees.w + r.x0); } trees.single = single; trees.wild = wild; editor.treesDirty = true; }
    if (p.cliffed) { trees.cliffs = p[side].cliffs; land.recliff(); editor.treesDirty = true; }
    if (p.caved) { trees.caves = p[side].caves; editor.treesDirty = true; }
    if (p.knolled) { trees.knolls = p[side].knolls; land.reknoll(); editor.treesDirty = true; }
    return { area: p.area, shape: !!p.shaped || !!p.knolled, trees: !!p.trees && !p.painted, caved: !!p.caved };
  };

  const editor = {
    land, press: 1, shapeDirty: false, paintDirty: false, treesDirty: false, said: null, // said: why the last stroke did nothing ('water', 'full', 'mixes', 'same')
    get busy() { return !!s; }, get canUndo() { return past.length > 0; }, get canRedo() { return next.length > 0; }, set biomes(v) { biomes = v; },
    begin(brush, x, y) {
      s = { brush, x, y, heights: null, paint: null, keep: {}, area: null, shaped: null, painted: null, knolls: trees.knolls, cliffs: trees.cliffs, last: null, left: 0, begun: false };
      if (brush.tool === 'trees') {
        editor.said = null; s.cover = trees.cover?.slice() || null; s.single = trees.single; if (brush.mode === 'blend') { startBlend(brush); return dab(x, y); } const g = brush.mode === 'erase' ? (brush.all ? BARE : 0) : brush.mode === 'paint' ? groveOf(brush.wood) : 0;
        if (brush.mode === 'paint' && !g) editor.said = 'mixes'; else s.grove = g; return dab(x, y);
      }
      if (brush.tool === 'paint') { s.colour = rgbOf(brush.colour); s.paint = land.own?.data.slice() || null; return dab(x, y); }
      s.heights = hm.map((row) => Float32Array.from(row)); if (brush.cover && SHAPE_BIOME[brush.tool]) s.paint = land.own?.data.slice() || null;
      if (brush.tool === 'mesa') s.keep.top = mesaTop(s.heights, cols, rows, x * KX, y * KY, brush.strength * gentle(brush), sea);
      if (brush.tool === 'level') s.level = bilinearSample(hm, cols, rows, x * KX, y * KY);
      const done = dab(x, y); s.begun = true; return done;
    },
    // Digging a cave: these hollows are added to it (see caves), or, filling it in, taken away where `gone(cave)` says so.
    dig(more, gone = null) {
      if (!s) { s = { digging: true, caves: trees.caves || [], area: null }; editor.said = null; } const was = trees.caves || [], left = gone ? was.filter((q) => !gone(q)) : was, room1 = Math.max(0, MOST_CAVES - left.length), add = more.slice(0, room1); if (add.length < more.length) editor.said = 'caves'; if (!add.length && left.length === was.length) return null;
      trees.caves = [...left, ...add]; editor.treesDirty = true; const all = gone ? was.filter((q) => gone(q)) : add; let area = null; for (const [x, y, r] of all) area = grow(area, { x0: (x - r * 2) * KX, y0: (y - r * 2) * KY, x1: (x + r * 2) * KX, y1: (y + r * 2) * KY });
      s.area = grow(s.area, area); return { area, caved: true };
    },
    move: (x, y) => (s ? follow(x, y) : null),
    hold: () => (s && HELD.has(s.brush.tool === 'paint' ? s.brush.mode : s.brush.tool) ? both(catchUp(), dab(s.x, s.y, { still: true })) : s && catchUp()),
    // the stroke is done: what it changed in all
    end() {
      if (s?.digging) { const { area, caves } = s; s = null; if (!area || trees.caves === caves) return null; remember({ caved: true, area, before: { caves }, after: { caves: trees.caves } }); return { area, caved: true }; }
      if (!s) return null; catchUp();
      if (s.brush.tool === 'trees') {
        const { brush: b, x, y, wooded, single } = s, p = { trees: true, wooded, area: s.area, before: { single, wild: trees.wild }, after: {} }; let { area } = s; if (wooded) p.before.cover = cutWood(s.cover, wooded); s = null;
        if (b.mode === 'one') {
          const tree = b.next(), deep = wet(x, y); if (trees.single.length >= MOST_SINGLE) editor.said = 'full'; else if (deep <= (TREES[tree.look[0]]?.wet ? -0.03 : 0)) editor.said = 'water';
          else { trees.single = [...trees.single, settleTree({ ...tree, x, y }, trees.w, trees.h)]; area = p.area = around({ x0: x, y0: y, x1: x, y1: y }); editor.treesDirty = true; }
        }
        if (!area) { if (b.mode === 'blend' && !editor.said) editor.said = 'same'; return null; } Object.assign(p.after, { single: trees.single, wild: trees.wild }); if (wooded) p.after.cover = cutWood(trees.cover, wooded); remember(p); return { area, shape: false, trees: true };
      }
      if (s.brush.tool === 'terrace' && s.shaped) { const edges = terraceLines(s.keep, cols, rows, MW, MH, sea); if (edges.length) { trees.cliffs = addTerraces(trees.cliffs, edges, land.cliffWide * 0.9); land.recliff(); s.cliffed = editor.treesDirty = true; } }
      const { shaped, painted, area, edged, knolled, cliffed, gaveWay } = s, p = { shaped, painted, knolled, cliffed, area, before: {}, after: {} };
      if (gaveWay) { const { wooded } = s; Object.assign(p, { trees: true, wooded: s.cover ? wooded : null }); Object.assign(p.before, { single: s.single || trees.single, wild: trees.wild, ...(s.cover && { cover: cutWood(s.cover, wooded) }) }); Object.assign(p.after, { single: trees.single, wild: trees.wild, ...(s.cover && { cover: cutWood(trees.cover, wooded) }) }); }
      if (cliffed) { p.before.cliffs = s.cliffs; p.after.cliffs = trees.cliffs; }
      if (knolled) { p.before.knolls = s.knolls || []; p.after.knolls = trees.knolls; }
      if (shaped) { p.before.heights = cutHeights(s.heights, shaped); p.after.heights = cutHeights(hm, shaped); }
      if (painted) { p.before.paint = cutPaint(s.paint, painted); p.after.paint = cutPaint(land.own.data, painted); }
      s = null; if (!area) return null; remember(p); return { area, shape: !!shaped || !!knolled, edged };
    },
    // how much this stroke has raised the land here so far (share of the highest possible peak)
    risen: (x, y) => { if (!s?.heights) return 0; const gx = x * KX, gy = y * KY; return (Math.max(sea, bilinearSample(hm, cols, rows, gx, gy)) - Math.max(sea, bilinearSample(s.heights, cols, rows, gx, gy))) / Math.max(0.05, 1 - sea); },
    cancel() { const done = editor.end(); if (!done) return null; const p = past.pop(); return put(p, 'before'); },
    undo() { if (s || !past.length) return null; const p = past.pop(); next.push(p); return put(p, 'before'); },
    redo() { if (s || !next.length) return null; const p = next.pop(); past.push(p); return put(p, 'after'); },
    // how the trees that grow by themselves are shown: { natural kind: look or null }
    setWild(patch) { const wild = { ...trees.wild, ...patch }; for (const k of Object.keys(wild)) if (!wild[k]) delete wild[k]; const p = { trees: true, area: everywhere, before: { single: trees.single, wild: trees.wild }, after: { single: trees.single, wild } }, was = past[past.length - 1]; if (was?.wildAt && Date.now() - was.wildAt < 1200) { was.after = p.after; was.wildAt = Date.now(); next.length = 0; } else { p.wildAt = Date.now(); remember(p); } return put(p, 'after'); },
    // every planted or cleared spot goes back to what nature puts there
    clearTrees() { if (!hasTrees(trees)) return null; const wooded = { x0: 0, y0: 0, x1: trees.w - 1, y1: trees.h - 1 }, p = { trees: true, wooded, area: everywhere, before: { single: trees.single, wild: trees.wild, cover: cutWood(trees.cover, wooded) }, after: { single: [], wild: {}, cover: new Uint8Array(trees.w * trees.h) } }; remember(p); return put(p, 'after'); },
    // Erasing in an era also takes away what earlier eras painted: this era first gets a copy of the whole painting.
    flatten() {
      const { under } = land; if (!under) return false; const own = land.own ||= { data: new Uint8ClampedArray(MW * MH * 4), w: MW, h: MH };
      const all = new Uint8ClampedArray(MW * MH * 4); for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) { const i = (y * MW + x) * 4, j = (Math.floor(((y + 0.5) / MH) * under.h) * under.w + Math.floor(((x + 0.5) / MW) * under.w)) * 4; for (let k = 0; k < 4; k++) all[i + k] = under.data[j + k]; }
      layData(all, own.data); own.data.set(all); own.smooth = null;
      land.under = null; past.length = next.length = 0; editor.paintDirty = true; return true;
    },
    // the painting as a picture, for saving
    picture() { const c = document.createElement('canvas'); c.width = MW; c.height = MH; if (land.own) c.getContext('2d').putImageData(new ImageData(land.own.data.slice(), MW, MH), 0, 0); return c; },
  };
  return editor;
}