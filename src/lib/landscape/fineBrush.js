import { STEP, TILE, cellAt, keyOf, putTile, tileFor } from './fineLand';
import { LIFT, unwarpUp, warpUp } from './landHeight';

// Shaping the land finer than its grid (see fineLand). The same brushes do the work: they are handed a small grid laid
// over the ground beneath them, on which heights are stretched so that a hill as wide as a village looks to them
// like one as wide as a county. What they change is then added to the finer layer.
export const SEA = 0.4; const DRY = 1 - SEA, LEAST_M = 1.2, ENOUGH = 5, LEAST_R = 2.5;
const COARSE = 2.5, COARSE_CLIFF = 0.6; // brushes of a radius of this many squares of the land's grid work on that
export const PIECE = 48; // strokes are laid in pieces no longer than this, in squares of the small grid

// how high the ground is drawn from close by: metres for 1 of `up` (see LOW in closeUp)
const metres = (kmPerTable) => Math.min(0.12 * LIFT * kmPerTable, 16) * 1000;

// Which grid a brush needs, and how much its heights are stretched: { L, k, R (in its squares), tall } or null, when the land's own grid will do.
export function fineFor(land, b) {
  const { map, cols, trees } = land; if (trees.fine?.failed) return null; const MW = map.width || 800, km = land.kmPerUnit > 0 ? land.kmPerUnit : 1, cells = (b.size / 2 / MW) * (cols - 1), cliff = b.tool === 'cliff'; if (cells >= (cliff ? COARSE_CLIFF : COARSE)) return null;
  const cellM = (MW / (cols - 1)) * km * 1000, high = metres((MW / 40) * km); let most = 0; while (most < 4 && cellM / STEP ** (most + 1) >= LEAST_M) most++; if (!most) return null;
  let L = 1; if (cliff) while (L < most && cellM / STEP ** L > ((b.drop ?? 0.1) * high) / 3) L++; else while (L < most && cells * STEP ** L < ENOUGH) L++;
  return { L, k: STEP ** L, R: Math.max(LEAST_R, cells * STEP ** L), tall: cliff ? 1.2 * (b.drop ?? 0.1) : Math.min(Math.max(0.06, b.size / 40), (0.4 * b.size * km * 1000) / high) };
}

// The small grid under one stroke. It moves along with the brush, and keeps what it knows of the ground it still covers.
//   low: brushes that let in the sea, on ground too high for it, dig a hollow instead: then this is where their “sea” lies
export function fineWindow(land, { L, k, tall }, reach) {
  const { trees, map, cols, rows } = land, f = trees.fine; f.at ||= cellAt(map, cols, rows); const N = Math.max(224, Math.ceil(reach * 2 + PIECE * 2 + 40)), [ox, oy, ux, uy] = f.at, KX = (cols - 1) / (map.width || 800), KY = (rows - 1) / (map.height || 600);
  const before = new Map(), every = Math.min(16, k / 4), octaves = Math.max(1, Math.round(Math.log(k / 2.2) / Math.log(2.6)));
  const w = { L, k, N, X0: 0, Y0: 0, hm: null, orig: null, crags: null, bed: null, was: null, low: 0, before, full: false };
  const toH = (y) => SEA + ((y - w.low) / tall) * DRY, toY = (h) => ((h - SEA) / DRY) * tall + w.low;
  w.at = (x, y) => [((x - ox) / ux) * k - w.X0, ((y - oy) / uy) * k - w.Y0]; // map units → squares of the small grid
  w.back = (r) => ({ x0: ((r.x0 + w.X0) / k * ux + ox) * KX, y0: ((r.y0 + w.Y0) / k * uy + oy) * KY, x1: ((r.x1 + w.X0) / k * ux + ox) * KX, y1: ((r.y1 + w.Y0) / k * uy + oy) * KY }); // → cells of the land
  const coef = (X, Y) => f.levels[L]?.get(keyOf(Math.floor(X / TILE), Math.floor(Y / TILE)))?.[(((Y % TILE) + TILE) % TILE) * TILE + (((X % TILE) + TILE) % TILE)] || 0;

  // Lay it with its corner at (X0, Y0). The broad shape of the land is only looked up every few squares, unless there are cliffs.
  const lay = (X0, Y0) => {
    const old = w.hm && { ...w }, blank = () => Array.from({ length: N }, () => new Float32Array(N)); Object.assign(w, { X0, Y0, hm: blank(), orig: blank(), crags: blank(), bed: blank(), was: blank() });
    const sx = (X) => (X / k) * ux + ox, sy = (Y) => (Y / k) * uy + oy, within = (x, y, far) => x > sx(X0) - far && x < sx(X0 + N) + far && y > sy(Y0) - far && y < sy(Y0 + N) + far, near = trees.cliffs.some((l) => l.some((v, i) => !(i % 2) && within(v, l[i + 1], land.cliffWide * 2))) || trees.knolls?.some(([x, y, r]) => within(x, y, r)), g = near ? 1 : every, M = Math.ceil((N - 1) / g) + 1, base = new Float32Array(M * M), bumpy = new Float32Array(M * M), crag = new Float32Array(M * M), rough = new Float32Array(M * M), waves = Math.min(8, Math.floor(Math.log(0.9 / (((g * 4) / k) * ux * (40 / (map.width || 800)))) / Math.log(2.7))); // waves: those of the hills' roughness that are wider than a few squares
    for (let j = 0, q = 0; j < M; j++) for (let i = 0; i < M; i++, q++) { const X = i * g, Y = j * g; if (old && [X, X + g].every((x) => x + X0 >= old.X0 + g && x + X0 < old.X0 + N - g) && [Y, Y + g].every((y) => y + Y0 >= old.Y0 + g && y + Y0 < old.Y0 + N - g)) continue; const gx = sx(X + X0) * KX, gy = sy(Y + Y0) * KY; base[q] = land.base(gx, gy); bumpy[q] = land.bumpy(gx, gy, base[q]); crag[q] = land.crag(gx, gy); rough[q] = waves < 0 ? 0 : land.roughAt(gx, gy, waves, base[q], crag[q]); }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      if (old) { const a = i + X0 - old.X0, b = j + Y0 - old.Y0; if (a >= 0 && b >= 0 && a < N && b < N) { for (const key of ['hm', 'orig', 'crags', 'bed', 'was']) w[key][j][i] = old[key][b][a]; continue; } }
      const X = i + X0, Y = j + Y0, x = sx(X), y = sy(Y), gx = x * KX, gy = y * KY, a = Math.floor(i / g), b = Math.floor(j / g), s = i / g - a, t = j / g - b, q = b * M + a, r = s ? q + 1 : q, d = t ? M : 0, mix = (m) => (m[q] * (1 - s) + m[r] * s) * (1 - t) + (m[q + d] * (1 - s) + m[r + d] * s) * t;
      const low = mix(base), much = mix(bumpy), ground = low + (much > 0 ? land.bumps(gx, gy, octaves) * much : 0), rugged = ground > 0 ? land.rugged(ground, gx, gy, mix(crag)) + mix(rough) : 0;
      w.crags[j][i] = rugged; w.bed[j][i] = toH(warpUp(ground, rugged)); w.was[j][i] = coef(X, Y); w.hm[j][i] = w.orig[j][i] = toH(warpUp(ground + land.finer(gx, gy), rugged));
    }
    return old ? [X0 - old.X0, Y0 - old.Y0] : [0, 0];
  };
  // Make sure all within `far` squares of these spots (map units) is on it. → how far it moved, in squares
  w.cover = (spots, far) => {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const p of spots) { const [x, y] = w.at(...p); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    if (w.hm && x0 - far >= 1 && y0 - far >= 1 && x1 + far <= N - 2 && y1 + far <= N - 2) return [0, 0];
    return lay(Math.floor(w.X0 + (x0 + x1) / 2 - N / 2), Math.floor(w.Y0 + (y0 + y1) / 2 - N / 2));
  };
  w.height = (x, y) => { const [a, b] = w.at(x, y), i = Math.max(0, Math.min(N - 2, Math.floor(a))), j = Math.max(0, Math.min(N - 2, Math.floor(b))), s = a - i, t = b - j, h = w.hm; return (h[j][i] * (1 - s) + h[j][i + 1] * s) * (1 - t) + (h[j + 1][i] * (1 - s) + h[j + 1][i + 1] * s) * t; };
  w.first = (x, y) => { const [a, b] = w.at(x, y), i = Math.round(a), j = Math.round(b); return i < 0 || j < 0 || i >= N || j >= N ? toH(land.seen(x * KX, y * KY)) : w.orig[j][i]; }; // (as the stroke found it)
  w.lie = (x, y) => toY(w.height(x, y)); w.sink = (low) => { for (const m of [w.hm, w.orig, w.bed]) for (const row of m) for (let i = 0; i < N; i++) row[i] -= (low / tall) * DRY; w.low = low; }; // (its height as `up`)
  w.risen = (x, y) => { if (!w.hm) return 0; const [a, b] = w.at(x, y), i = Math.round(a), j = Math.round(b); return i < 0 || j < 0 || i >= N || j >= N ? 0 : ((w.hm[j][i] - w.orig[j][i]) / DRY) * tall; };
  // what the brush changed between these squares goes to the finer layer
  w.keep = (r) => {
    const x0 = Math.max(0, Math.floor(r.x0)), y0 = Math.max(0, Math.floor(r.y0)), x1 = Math.min(N - 1, Math.ceil(r.x1)), y1 = Math.min(N - 1, Math.ceil(r.y1)); let key = NaN, t = null;
    for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) {
      const h = w.hm[j][i], o = w.orig[j][i], X = i + w.X0, Y = j + w.Y0, A = Math.floor(X / TILE), B = Math.floor(Y / TILE), k1 = keyOf(A, B); if (k1 !== key) { key = k1; t = f.levels[L]?.get(k1) || null; if (t && !before.has(`${L}|${k1}`)) before.set(`${L}|${k1}`, t.slice()); }
      if (h === o && !t) continue; const q = (Y - B * TILE) * TILE + X - A * TILE, c = w.crags[j][i], v = h === o ? w.was[j][i] : w.was[j][i] + unwarpUp(toY(h), c) - unwarpUp(toY(o), c);
      if (!t) { t = tileFor(f, L, key); if (!t) { w.full = true; continue; } before.set(`${L}|${key}`, null); }
      t[q] = v;
    }
    f.rev++; land.refine();
  };
  return w;
}

// A large brush that evens out the land does the same to what was shaped finer. `much(x, y)`: how much of it goes there (map units)
export function fadeFine(land, r, before, much) {
  const f = land.trees.fine; if (!f.count || f.failed) return; const [ox, oy, ux, uy] = f.at; let any = false;
  f.levels.forEach((m, L) => { const k = STEP ** L; m?.forEach((t, key) => {
    const j = Math.floor(key / 4194304), i = key - j * 4194304 - 2097152, X = i * TILE, Y = (j - 2097152) * TILE, x = (X / k) * ux + ox, y = (Y / k) * uy + oy, w = (TILE / k) * ux, h = (TILE / k) * uy; if (x > r.x1 || y > r.y1 || x + w < r.x0 || y + h < r.y0) return;
    const id = `${L}|${key}`; let copied = before.has(id);
    for (let q = 0; q < t.length; q++) { if (!t[q]) continue; const g = much(x + ((q % TILE) / TILE) * w, y + (Math.floor(q / TILE) / TILE) * h); if (g <= 0) continue; if (!copied) { before.set(id, t.slice()); copied = true; } t[q] *= 1 - Math.min(1, g); any = true; }
  }); });
  if (any) { f.rev++; land.refine(); } return any;
}
export const restoreFine = (land, tiles) => { const f = land.trees.fine; for (const [id, t] of tiles) { const [L, key] = id.split('|').map(Number); putTile(f, L, key, t ? t.slice() : null); } f.rev++; land.refine(); };
export const copyFine = (land, before) => new Map([...before.keys()].map((id) => { const [L, key] = id.split('|').map(Number); return [id, land.trees.fine.levels[L]?.get(key)?.slice() || null]; }));
