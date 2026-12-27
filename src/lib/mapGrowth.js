import { bilinearSample, clamp, valueNoise } from '@/lib/noise';

// Terrain grids are kept at least this many cells wide (finer = sharper maps).
export const TARGET_COLS = 640;
// Working resolution cap; larger maps are resampled down to this width.
const MAX_COLS = 1600;
const EDGE_MARGIN = 4; // land this close to the border triggers more ocean

export function resampleGrid(grid, cols, rows, nc, nr) {
  const out = [];
  const kx = (cols - 1) / (nc - 1), ky = (rows - 1) / (nr - 1);
  for (let y = 0; y < nr; y++) {
    const row = new Float32Array(nc);
    for (let x = 0; x < nc; x++) row[x] = bilinearSample(grid, cols, rows, x * kx, y * ky);
    out.push(row);
  }
  return out;
}

// Surround the grid with open ocean. Land touching the old border tapers off
// over a few cells, so it ends in a natural shore instead of a straight cut.
export function padGrid(grid, cols, rows, px, py, seaLevel) {
  // New ocean matches the depth of the existing open sea along the border
  const sea = [];
  for (let x = 0; x < cols; x++) for (const y of [0, rows - 1]) if (grid[y][x] < seaLevel) sea.push(grid[y][x]);
  for (let y = 0; y < rows; y++) for (const x of [0, cols - 1]) if (grid[y][x] < seaLevel) sea.push(grid[y][x]);
  sea.sort((a, b) => a - b);
  const fill = sea.length ? sea[Math.floor(sea.length / 2)] : seaLevel * 0.55;
  const nc = cols + px * 2, nr = rows + py * 2;
  const out = [];
  for (let y = 0; y < nr; y++) {
    const row = new Float32Array(nc);
    const oy = y - py, cy = clamp(oy, 0, rows - 1);
    for (let x = 0; x < nc; x++) {
      const ox = x - px, cx = clamp(ox, 0, cols - 1);
      const d = Math.hypot(ox - cx, oy - cy);
      const edge = grid[cy][cx];
      // Land cut by the old border carries on outward for an uneven distance and
      // then slopes into the sea, so it ends in a natural shore, not a ruler line.
      if (d === 0) { row[x] = edge; continue; }
      const n = 0.6 * valueNoise(cx * 0.05, cy * 0.05, 77) + 0.4 * valueNoise(cx * 0.15, cy * 0.15, 91);
      // Open sea along the border settles quickly, so it can't streak outward
      const reach = edge < seaLevel ? 6 : Math.max(px, py) * (0.25 + 0.9 * n);
      const f = Math.min(1, d / reach);
      row[x] = edge > fill ? edge - (edge - fill) * f * f : fill;
    }
    out.push(row);
  }
  return out;
}

// The buffer scales with the grid so a full brush stroke always fits before the edge.
export function landNearEdge(grid, cols, rows, seaLevel, margin = Math.max(EDGE_MARGIN, Math.round(cols * 0.06))) {
  for (let y = 0; y < rows; y++) {
    const edgeRow = y < margin || y >= rows - margin;
    for (let x = 0; x < cols; x++) {
      if (!edgeRow && x >= margin && x < cols - margin) { x = cols - margin - 1; continue; }
      if (grid[y][x] > seaLevel) return true;
    }
  }
  return false;
}

// Upgrade a grid to the target resolution and add ocean when land reaches the
// border. Returns null when nothing changed; otherwise the new grid plus the
// mapping old grid coords → new: x' = x * kx + px, y' = y * ky + py.
export function growTerrain(grid, cols, rows, seaLevel) {
  let g = grid, c = cols, r = rows, kx = 1, ky = 1, px = 0, py = 0;
  const ops = []; // the exact steps taken, so older snapshots can be grown the same way
  if (cols < TARGET_COLS) {
    c = TARGET_COLS;
    r = Math.round(TARGET_COLS * rows / cols);
    g = resampleGrid(grid, cols, rows, c, r);
    ops.push({ type: 'resample', nc: c, nr: r });
    kx = (c - 1) / (cols - 1); ky = (r - 1) / (rows - 1);
  }
  if (landNearEdge(g, c, r, seaLevel)) {
    px = Math.round(c * 0.15);
    py = Math.round(px * r / c);
    g = padGrid(g, c, r, px, py, seaLevel);
    ops.push({ type: 'pad', px, py });
    c += px * 2; r += py * 2;
    // No limit on how far the ocean grows: past the working resolution the
    // grid is resampled back down, so the map keeps expanding while staying fast.
    if (c > MAX_COLS) {
      const nc = MAX_COLS, nr = Math.round(MAX_COLS * r / c);
      const s = (nc - 1) / (c - 1), sy = (nr - 1) / (r - 1);
      g = resampleGrid(g, c, r, nc, nr);
      ops.push({ type: 'resample', nc, nr });
      kx *= s; ky *= sy; px *= s; py *= sy;
      c = nc; r = nr;
    }
  }
  if (g === grid) return null;
  return { grid: g, cols: c, rows: r, kx, ky, px, py, ops };
}

// Apply a recorded growth to another grid of the same original size (undo
// snapshots), so history survives the map expanding.
export function replayGrowth(grid, cols, rows, ops, seaLevel) {
  let g = grid, c = cols, r = rows;
  for (const op of ops) {
    if (op.type === 'resample') { g = resampleGrid(g, c, r, op.nc, op.nr); c = op.nc; r = op.nr; }
    else { g = padGrid(g, c, r, op.px, op.py, seaLevel); c += op.px * 2; r += op.py * 2; }
  }
  return g;
}