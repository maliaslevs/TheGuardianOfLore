import { valueNoise } from '@/lib/noise';

// Shaping brushes (Phase 1D): drag along the map to cut a canyon, valley or
// glacier valley, carve a cliff, raise a mesa, or ripple sand into dunes.
//
// Each stroke shapes the land relative to how it was when the stroke began
// (`orig`), so going back over the same spot in one stroke doesn't dig twice;
// a new stroke over it digs deeper.

export const SHAPE_BRUSHES = ['canyon', 'valley', 'glacier', 'cliff', 'mesa', 'dunes', 'beach', 'fjord', 'lagoon', 'archipelago', 'lake', 'tarn'];
export const tarnDepth = (strength) => clamp(strength * 0.3, 0.01, 0.12), TARN_BANK = 5; // how deep it is dug, and how many times that high the bank may be
export const TARN_REACH = 1.75; // how far the bank round a high lake runs, in brush radii
// Water and coast (Phase 1E): Fjord, Lagoon, Archipelago and Lake.
// Brushes that also paint a biome over what they make.
export const SHAPE_BIOME = { glacier: 'glacier', dunes: 'dunes', beach: 'beach' }; // dunes: the Sand dunes biome (sand with ridges)

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

// The 3D map draws a cliff from the ground 3 squares to either side of its line (see landscape/cliffs), so the cut has
// to be at least that wide at full depth, however small the brush. In squares of the grid: how far a cliff changes the land.
const CLIFF_WIDE = 5.6, CLIFF_SPREAD = 40, CLIFF_REACH = 1.35, CLIFF_END = 3; // END: how far it runs on past the ends of the stroke
// A cliff nearer to the sea than this stands in the water: what lies between is cleared. Never more than a share of the
// land there, so that a small island keeps its shape. (Seen from afar a hand is less exact; once in the water, a stroke stays in it a little further off.)
const seaside = (radius) => clamp(radius * 2.4, 3, 14), SHARE = 0.3, STAY = 1.3, FAR = 40;
export const cliffReach = (drop, radius) => Math.max(CLIFF_WIDE + drop * CLIFF_SPREAD, seaside(radius) * STAY + 2) * CLIFF_REACH;

// How much of the brush's width is painted, and what the tick box for it says.
export const SHAPE_COVER = {
  glacier: { width: 0.6, label: 'Paint ice', title: 'Paint the glacier biome along the valley floor' },
  dunes: { width: 0.9, label: 'Paint sand', title: 'Paint sand dunes (sand with wind-blown ridges) under the stroke' },
  beach: { width: 0.82, label: 'Paint sand', title: 'Paint the beach biome over the land under the stroke' },
};

// A copy of the heightmap, taken when a stroke starts.
export const snapshotHeights = (heightmap) => heightmap.map((row) => Float32Array.from(row));

// Depth or height a stroke works to, from the Strength slider (0 … 0.3).
const amount = (strength, k) => clamp(strength * k, 0.015, 0.45);

// Cross-sections: how deep the cut is (1 = full depth) at u = distance from
// the stroke line / brush radius.
// A canyon: a narrow flat floor and stepped walls with ledges.
function canyonDepth(u) {
  if (u < 0.22) return 1;
  if (u > 0.88) return 0;
  const w = (u - 0.22) / 0.66; // 0 at the floor's edge, 1 at the rim
  const k = w * 3, i = Math.floor(k), f = k - i;
  return 1 - (i + smooth((f - 0.6) / 0.4)) / 3; // flat ledges, steep risers
}
// A river valley: V-shaped, softened at the bottom and the top.
const valleyDepth = (u) => Math.pow(smooth(1 - u), 1.3);
// A glacial valley: U-shaped, a broad flat floor with steep sides.
const glacierDepth = (u) => (u > 1 ? 0 : 1 - Math.pow(u, 5));

// Visit every grid cell near the segment (x0,y0)→(x1,y1) in grid units.
// fn(x, y, u, s): u = distance / radius (0…1); s = signed distance across the
// stroke / radius (negative on the left of the direction drawn, 0 for a dot).
function eachNear(cols, rows, { x0, y0, x1, y1 }, radius, fn) {
  const dx = x1 - x0, dy = y1 - y0, len2 = dx * dx + dy * dy, len = Math.sqrt(len2);
  const minX = Math.max(0, Math.floor(Math.min(x0, x1) - radius)), maxX = Math.min(cols - 1, Math.ceil(Math.max(x0, x1) + radius));
  const minY = Math.max(0, Math.floor(Math.min(y0, y1) - radius)), maxY = Math.min(rows - 1, Math.ceil(Math.max(y0, y1) + radius));
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const t = len2 ? clamp(((x - x0) * dx + (y - y0) * dy) / len2, 0, 1) : 0;
      const d = Math.hypot(x - (x0 + dx * t), y - (y0 + dy * t));
      if (d > radius) continue;
      const s = len ? (dx * (y - y0) - dy * (x - x0)) / len / radius : 0;
      fn(x, y, d / radius, s);
    }
  }
}

// How far each cell is from the waterline, in cells: land counts up, sea counts down.
function shoreDistance(h, cols, rows, seaLevel) {
  const far = 1e6, land = new Float32Array(cols * rows), sea = new Float32Array(cols * rows);
  for (let y = 0, i = 0; y < rows; y++) for (let x = 0; x < cols; x++, i++) { const dry = h[y][x] > seaLevel; land[i] = dry ? far : 0; sea[i] = dry ? 0 : far; }
  for (const d of [land, sea]) {
    const near = (i, x, y, dx, dy, c) => { const X = x + dx, Y = y + dy; if (X >= 0 && X < cols && Y >= 0 && Y < rows) { const v = d[Y * cols + X] + c; if (v < d[i]) d[i] = v; } };
    for (let y = 0, i = 0; y < rows; y++) for (let x = 0; x < cols; x++, i++) if (d[i]) { near(i, x, y, -1, 0, 1); near(i, x, y, 0, -1, 1); near(i, x, y, -1, -1, 1.414); near(i, x, y, 1, -1, 1.414); }
    for (let y = rows - 1, i = d.length - 1; y >= 0; y--) for (let x = cols - 1; x >= 0; x--, i--) if (d[i]) { near(i, x, y, 1, 0, 1); near(i, x, y, 0, 1, 1); near(i, x, y, 1, 1, 1.414); near(i, x, y, -1, 1, 1.414); }
  }
  for (let i = 0; i < land.length; i++) land[i] = land[i] ? land[i] - 0.5 : 0.5 - sea[i];
  return land;
}

// One piece of a cliff. It carves: the ground on the lower side of the stroke is cut away, and the high side stays as
// it was. Beside the sea it is cut down into the water, so the cliff stands in it. Where the land is too low for a
// cliff, its high side is lifted by what is missing, sloping down inland. Each cell goes by the nearest piece of the
// stroke, however the stroke bends, and nothing is cut past its ends.
function cutCliff(heightmap, cols, rows, { seg, radius, seaLevel, orig, stroke, drop, dryFloor, wobble }) {
  const from = stroke.from ||= [seg.x0, seg.y0], line = { x0: from[0], y0: from[1], x1: seg.x1, y1: seg.y1 }, len = Math.hypot(line.x1 - line.x0, line.y1 - line.y0);
  if (len < clamp(radius * 0.4, 0.02, 0.75)) return; // needs a direction
  const depth = Math.max(0.002, drop * (1 - seaLevel)), bed = seaLevel - 0.03, zone = seaside(radius);
  const near = stroke.near ||= new Float32Array(cols * rows).fill(1e6), off = stroke.off ||= new Float32Array(cols * rows), over = stroke.over ||= new Float32Array(cols * rows), shore = stroke.shore ||= shoreDistance(orig, cols, rows, seaLevel);
  const col = (x) => clamp(Math.round(x), 0, cols - 1), row = (y) => clamp(Math.round(y), 0, rows - 1), at = (x, y) => orig[row(y)][col(x)], shoreAt = (x, y) => shore[row(y) * cols + col(x)];
  stroke.from = [seg.x1, seg.y1]; const pieces = stroke.pieces ||= [];

  const cut = (l, first) => {
    const dx = l.x1 - l.x0, dy = l.y1 - l.y0, n = Math.hypot(dx, dy), nx = -dy / n, ny = dx / n, mx = (l.x0 + l.x1) / 2, my = (l.y0 + l.y1) / 2, side = stroke.low;
    const water = (s) => { let d = 0; while (d < FAR && at(mx + nx * s * d, my + ny * s * d) > seaLevel) d += 0.5; return d; }; // how far it is to the sea on that side
    const dLow = water(side), room = Math.min(zone, Math.max(2.5, (dLow + water(-side)) * SHARE)) * (stroke.wet ? STAY : 1);
    const beside = shoreAt(mx - nx * side * 3, my - ny * side * 3) - shoreAt(mx + nx * side * 3, my + ny * side * 3) > 2.4, wet = dLow <= room && beside; // (a stroke that comes straight in from the sea doesn't run beside it)
    const plunge = stroke.plunge = stroke.plunge === undefined ? +wet : clamp(stroke.plunge + (wet ? 1 : -1) * Math.min(1, n / 2), 0, 1); stroke.wet = wet;
    const foot = dryFloor + (seaLevel - dryFloor) * plunge, wide = CLIFF_WIDE + depth * CLIFF_SPREAD, clear = Math.min(dLow, room) + 2; // a taller cliff runs out further
    const reach = Math.max(wide, plunge > 0 ? clear * CLIFF_REACH : 0);
    eachNear(cols, rows, l, reach, (x, y, far, across) => {
      const d = far * reach, i = y * cols + x, t = ((x - l.x0) * dx + (y - l.y0) * dy) / n, past = t > n ? t - n : first && t < 0 ? -t : 0; // past: how far beyond the end of the stroke
      let s = across * reach; const tie = Math.abs(d - near[i]) <= 1e-3;
      if (d > near[i] + 1e-3 || (tie && Math.abs(s) <= Math.abs(off[i]) && past >= over[i])) return;
      if (tie) { if (Math.abs(s) < Math.abs(off[i])) s = off[i]; over[i] = Math.min(over[i], past); } else over[i] = past; // (at a bend two pieces are as near)
      near[i] = d; off[i] = s; const inland = d / wide, ends = over[i] < 0.5 ? 1 : 1 - smooth((over[i] - 0.5) / CLIFF_END);
      const o = orig[y][x], land = o > seaLevel ? 1 : smooth((shore[i] + 4) / 2); // (the shallows along the shore count as land on the high side)
      const face = smooth((s * side + wobble(x, y, 0.2, 0.8)) / 1.2 + 0.3), fade = inland < 0.6 ? 1 : smooth((1 - inland) / 0.4); // a sharp drop at the line, blending into the land beyond
      const bench = o <= seaLevel ? o : o - (o - Math.max(o - depth, Math.min(o, dryFloor))) * fade;
      const sunk = o + (bed - o) * (1 - smooth((d / clear - 1.2) / 0.15)) * (1 - smooth((shore[i] - room - 1) / 2)); // (beside the sea nothing is left standing; ground further from it is spared)
      const lift = Math.max(0, foot + depth - o) * land * (inland < 0.45 ? 1 : smooth((1 - inland) / 0.55)), down = o <= bed ? 0 : bench + (sunk - bench) * plunge - o;
      heightmap[y][x] = o + (down * face + lift * (1 - face)) * ends;
    });
  };

  // Which side is the low one: the side towards the sea, or down the slope; on level ground, the right. A hand's first
  // movement says little, so until it is clear the start of the stroke may still turn round and is cut again.
  if (!stroke.sure) {
    const nx = -(line.y1 - line.y0) / len, ny = (line.x1 - line.x0) / len, mx = (line.x0 + line.x1) / 2, my = (line.y0 + line.y1) / 2, coast = Math.abs(shoreAt(mx, my));
    if (shoreAt(mx, my) > -6) {
      let tilt = 0; for (let q = 1; q <= 6; q++) tilt += (at(mx - nx * q, my - ny * q) - at(mx + nx * q, my + ny * q)) / 6 + (coast < 10 ? (shoreAt(mx - nx * q, my - ny * q) - shoreAt(mx + nx * q, my + ny * q)) * 0.0007 : 0);
      stroke.tilt = (stroke.tilt || 0) + tilt * len; stroke.felt = (stroke.felt || 0) + len;
    }
    const mean = stroke.felt ? stroke.tilt / stroke.felt : 0, low = mean < -0.001 ? -1 : 1; stroke.sure = stroke.felt > 8 && Math.abs(mean) > 0.004;
    if (stroke.low && low !== stroke.low) {
      let x0 = cols, y0 = rows, x1 = 0, y1 = 0; for (let y = 0, i = 0; y < rows; y++) for (let x = 0; x < cols; x++, i++) if (near[i] < 1e6) { heightmap[y][x] = orig[y][x]; near[i] = 1e6; off[i] = over[i] = 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      if (x1 >= x0) stroke.redone = { x0, y0, x1, y1 }; stroke.low = low; stroke.plunge = undefined; stroke.wet = false; pieces.forEach((p, i) => cut(p, !i));
    }
    stroke.low = low;
  }
  pieces.push(line); cut(line, pieces.length === 1);
}

// One stroke segment of a shaping brush.
//   seg       {x0,y0,x1,y1} in grid units
//   orig      the heightmap as the stroke began (snapshotHeights)
//   drop      how tall a cliff is, as a share of the highest peak (its `radius` only says how fine a turn counts)
//   stroke    per-stroke state the brush keeps: { wind, top }
export function sculptShape(heightmap, cols, rows, { tool, seg, radius, strength, seaLevel, orig, stroke, hardness = 0.35, drop = 0.1, seed = 'map', top: most = 1, from: [ax, ay] = [0, 0] }) {
  const wobble = (x, y, scale, amp) => (valueNoise((x + ax) * scale, (y + ay) * scale, `${seed}-${tool}`) - 0.5) * amp;
  const dryFloor = seaLevel + 0.012; // cuts stay above the sea (draw a river along them)

  if (tool === 'canyon' || tool === 'valley' || tool === 'glacier') {
    const depth = amount(strength, tool === 'canyon' ? 2.6 : tool === 'valley' ? 1.6 : 2.0);
    const profile = tool === 'canyon' ? canyonDepth : tool === 'valley' ? valleyDepth : glacierDepth;
    eachNear(cols, rows, seg, radius, (x, y, u) => {
      const o = orig[y][x];
      if (o <= seaLevel) return;
      const uu = clamp(u + wobble(x, y, 0.18, tool === 'canyon' ? 0.14 : 0.08), 0, 1);
      const target = Math.max(o - depth * profile(uu), Math.min(o, dryFloor));
      if (target < heightmap[y][x]) heightmap[y][x] = target;
    });
    return;
  }

  if (tool === 'cliff') { cutCliff(heightmap, cols, rows, { seg, radius, seaLevel, orig, stroke, drop, dryFloor, wobble }); return; }

  if (tool === 'mesa') {
    // A flat top at one height for the whole stroke, with steep sides and a
    // little scree at their feet.
    const top = stroke.top;
    if (top == null) return;
    eachNear(cols, rows, seg, radius, (x, y, u) => {
      const o = orig[y][x];
      if (o >= top) return;
      const uu = clamp(u + wobble(x, y, 0.22, 0.16), 0, 1.2);
      let target;
      if (uu < 0.66) target = top;
      else if (uu < 0.78) target = top + (o - top) * smooth((uu - 0.66) / 0.12);
      else target = o + (top - o) * 0.12 * Math.max(0, 1 - (uu - 0.78) / 0.22);
      if (target > heightmap[y][x]) heightmap[y][x] = Math.min(most, target);
    });
    return;
  }

  if (tool === 'beach') {
    // Land under the brush comes down to a low sandy shore that slopes gently
    // into the sea, and the sea bed beside it is brought up to shallows. The
    // coastline itself stays where it is. Away from the sea it is a sand flat.
    // (Edge: how soon it climbs back to the land behind.)
    const shore = stroke.shore ||= shoreDistance(orig, cols, rows, seaLevel), rim = 0.6 - 0.45 * clamp(hardness, 0, 1);
    const top = 0.024 * (1 - seaLevel), run = clamp(radius * 0.9, 5, 18), lip = top * 0.16;
    eachNear(cols, rows, seg, radius, (x, y, u) => {
      const o = orig[y][x], d = shore[y * cols + x], pull = smooth((1 - u) / rim);
      let flat;
      if (o > seaLevel) flat = seaLevel + lip + (top - lip) * Math.sin((Math.min(1, d / run) * Math.PI) / 2) + wobble(x, y, 0.16, top * 0.15) * Math.min(1, d / run);
      else { flat = seaLevel - lip + (d * top * 0.8) / run; if (o >= flat) return; } // already shallow
      const target = o + (flat - o) * pull, now = heightmap[y][x];
      if (Math.abs(target - flat) < Math.abs(now - flat)) heightmap[y][x] = target; // each pass only brings it nearer
    });
    return;
  }

  if (tool === 'fjord') {
    // A long, narrow, steep-walled trough cut below the sea, so the sea floods in.
    const floor = seaLevel - amount(strength, 0.6);
    eachNear(cols, rows, seg, radius, (x, y, u) => {
      const o = orig[y][x];
      if (o <= floor) return;
      const uu = clamp(u + wobble(x, y, 0.2, 0.12), 0, 1);
      const target = o + (floor - o) * (1 - Math.pow(uu, 4));
      if (target < heightmap[y][x]) heightmap[y][x] = target;
    });
    return;
  }

  if (tool === 'lagoon') {
    // A thin sand bar along the stroke (with a few tidal inlets), the water
    // around it made shallow.
    const shallow = seaLevel - 0.022;
    const bar = seaLevel + 0.009;
    eachNear(cols, rows, seg, radius, (x, y, u) => {
      const o = orig[y][x];
      if (o >= seaLevel) return;
      let target = Math.max(o, shallow);
      const inlet = valueNoise((x + ax) * 0.09, (y + ay) * 0.09, `${seed}-inlet`) > 0.78;
      if (u < 0.16 && !inlet) target = bar - 0.004 * (u / 0.16);
      if (target > heightmap[y][x]) heightmap[y][x] = target;
    });
    return;
  }

  if (tool === 'archipelago') {
    // Small islands of mixed sizes scattered over the sea. The same spot always
    // grows the same islands, so going over it again doesn't change them.
    const scale = 1 / Math.max(2.5, radius * 0.28);
    const threshold = clamp(0.74 - strength * 1.1, 0.5, 0.78);
    eachNear(cols, rows, seg, radius, (x, y, u) => {
      const o = orig[y][x];
      if (o >= seaLevel) return;
      const n = 0.65 * valueNoise((x + ax) * scale, (y + ay) * scale, `${seed}-isles`) + 0.35 * valueNoise((x + ax) * scale * 2.3, (y + ay) * scale * 2.3, `${seed}-isles2`);
      const t = threshold + u * u * 0.18; // fewer, smaller islands toward the edge
      if (n <= t) return;
      const target = seaLevel + 0.004 + (n - t) * 0.5;
      if (target > heightmap[y][x]) heightmap[y][x] = Math.min(most, target);
    });
    return;
  }

  if (tool === 'tarn') {
    // A lake where the ground is, high above the sea (`seaLevel` is how high its water stands): a basin is hollowed out,
    // and on the low side a bank is thrown up round it, like the moraine a glacier leaves.
    const deep = tarnDepth(strength), floor = seaLevel - deep, over = deep * (most > 1 ? 0.3 : 0.45), // (the land's own grid is smoothed, which wears the bank down)
      near = stroke.near ||= new Float32Array(cols * rows).fill(1e6);
    eachNear(cols, rows, seg, radius * TARN_REACH, (x, y, far) => {
      const i = y * cols + x, d = far * TARN_REACH; if (d >= near[i]) return; near[i] = d;
      const o = orig[y][x], u = d + wobble(x, y, 0.13, 0.2) * smooth(d / 0.5), bank = o + clamp(seaLevel + over - o, 0, deep * TARN_BANK) * (u < 1.2 ? 1 : smooth((TARN_REACH - d) / (TARN_REACH - 1.2)));
      if (u >= 1) { heightmap[y][x] = stroke.open?.(x, y) ? o : bank; return; } // (none is thrown up in a lake that is there already)
      const dug = bank + (floor - bank) * (u < 0.45 ? 1 : smooth((1 - u) / 0.55)); heightmap[y][x] = o < floor || (o < dug && stroke.open?.(x, y)) ? o : dug;
    });
    return;
  }

  if (tool === 'lake') {
    // A flat-bottomed basin dug below the sea, so it fills as a lake.
    const floor = seaLevel - amount(strength, 0.3);
    eachNear(cols, rows, seg, radius, (x, y, u) => {
      const o = orig[y][x];
      if (o <= floor) return;
      const uu = clamp(u + wobble(x, y, 0.16, 0.18), 0, 1);
      const p = uu < 0.62 ? 1 : smooth((1 - uu) / 0.38);
      const target = o + (floor - o) * p;
      if (target < heightmap[y][x]) heightmap[y][x] = target;
    });
    return;
  }

  if (tool === 'dunes') {
    // Ridges across the direction of the stroke (the wind): a long gentle
    // slope up, a short steep face down.
    const dx = seg.x1 - seg.x0, dy = seg.y1 - seg.y0, len = Math.hypot(dx, dy);
    if (!stroke.wind && len > 0.5) stroke.wind = [dx / len, dy / len];
    const wind = stroke.wind;
    if (!wind) return;
    // The map is drawn from a smoothed copy of the terrain, which flattens
    // ridges only a few cells apart; at 10+ cells apart most of their height
    // survives, so the dunes still show once the stroke ends.
    const height = amount(strength, 1.0);
    const wave = Math.max(10, radius * 0.8);
    eachNear(cols, rows, seg, radius, (x, y, u) => {
      const o = orig[y][x];
      if (o <= seaLevel + 0.004) return;
      const phase = ((x + ax) * wind[0] + (y + ay) * wind[1]) / wave + wobble(x, y, 0.07, 1.4);
      const f = phase - Math.floor(phase);
      const ridge = f < 0.75 ? f / 0.75 : (1 - f) / 0.25;
      const target = o + height * ridge * Math.pow(smooth(1 - u), 0.6);
      if (target > heightmap[y][x]) heightmap[y][x] = Math.min(most, target);
    });
  }
}

// The flat-top height of a mesa stroke started at grid point (gx, gy).
export function mesaTop(orig, cols, rows, gx, gy, strength, seaLevel, most = 1) {
  const x = clamp(Math.round(gx), 0, cols - 1), y = clamp(Math.round(gy), 0, rows - 1);
  return Math.min(most * 0.98, Math.max(orig[y][x], seaLevel + 0.01) + amount(strength, 2.0));
}

