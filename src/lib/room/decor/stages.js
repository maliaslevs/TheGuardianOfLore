// Raised floors: a stage, a dais or a split level in a room, with steps up to
// it. Its shape is worked out here once, for building it, walking over it, and
// knowing how high the floor is wherever something stands (see planSync.js).
//   an item: hi: how high (metres) · st: the sides with steps, of 'f', 'b', 'l', 'r', or 'n' for none · ra: 1 for a railing
export const STAGES = ['stage', 'stage_round', 'stage_half'], USUAL = 0.45, CLIMB = 0.32; // CLIMB: what you can step up without steps
export const isStage = (it) => !!it && STAGES.includes(it.k === 'plan' ? it.q : it.kind);
export const stepsOf = (it) => it.st || (it.q === 'stage' || it.kind === 'stage' ? 'f' : 'a');

const known = new Map();
// → { H, n: how many steps, deck, flights }, about its middle; z is towards its front
export function stageShape(q, w, d, hi = USUAL, st = '') {
  const key = [q, w, d, hi, st].join(); if (known.has(key)) return known.get(key); if (known.size > 300) known.clear();
  const H = hi, n = Math.max(1, Math.ceil(H / 0.19) - 1), run = n * 0.28; let L;
  if (q === 'stage') {
    const s = st || 'f', on = (k) => s.includes(k), take = (k, other, all) => (on(k) ? Math.min(run, all * (on(other) ? 0.3 : 0.5)) : 0), l = take('l', 'r', w), r = take('r', 'l', w), f = take('f', 'b', d), b = take('b', 'f', d);
    const deck = { x0: -w / 2 + l, x1: w / 2 - r, z0: -d / 2 + b, z1: d / 2 - f }, cx = (deck.x0 + deck.x1) / 2, cz = (deck.z0 + deck.z1) / 2, wide = (all) => (H <= 0.6 ? all : Math.min(all, 1.6)), wx = wide(deck.x1 - deck.x0), wz = wide(deck.z1 - deck.z0);
    // each flight: where it leaves the deck, the way down, its width and its length
    L = { H, n, deck, flights: [f && { k: 'f', x: cx, z: deck.z1, dx: 0, dz: 1, wide: wx, run: f }, b && { k: 'b', x: cx, z: deck.z0, dx: 0, dz: -1, wide: wx, run: b }, l && { k: 'l', x: deck.x0, z: cz, dx: -1, dz: 0, wide: wz, run: l }, r && { k: 'r', x: deck.x1, z: cz, dx: 1, dz: 0, wide: wz, run: r }].filter(Boolean) };
  } else { // round: the steps go all the way round · a, b: its radii, z: where its middle is
    const half = q === 'stage_half', a = w / 2, b = half ? d : d / 2, steps = st !== 'n'; L = { H, n, round: true, half, a, b, z: half ? -d / 2 : 0, in: steps ? 1 - Math.min(0.6, run / Math.min(a, b)) : 1, flights: [] };
  }
  known.set(key, L); return L;
}
const inDeck = (L, u, v) => (L.round ? (!L.half || v >= L.z) && Math.hypot(u / L.a, (v - L.z) / L.b) <= L.in : u >= L.deck.x0 && u <= L.deck.x1 && v >= L.deck.z0 && v <= L.deck.z1);
// How high it is at a point (metres), or null beside it. Steps count as a slope, for walking.
export function stageHeight(L, u, v) {
  if (inDeck(L, u, v)) return L.H;
  if (L.round) { const p = Math.hypot(u / L.a, (v - L.z) / L.b); return p > 1 || (L.half && v < L.z) ? null : L.H * (1 - (p - L.in) / Math.max(0.001, 1 - L.in)); }
  for (const f of L.flights) { const x = u - f.x, z = v - f.z, along = x * f.dx + z * f.dz, across = Math.abs(x * f.dz - z * f.dx); if (along >= 0 && along <= f.run && across <= f.wide / 2) return L.H * (1 - along / f.run); }
  return null;
}
export const onDeck = inDeck;
const OPEN = 0.55; // how much of a round railing is left open at the front, each way (radians)
// Does going from a to b pass through the railing?
export function throughRail(L, a, b) {
  const p = inDeck(L, ...a), q = inDeck(L, ...b); if (p === q) return false; const out = p ? b : a;
  return L.round ? !(L.half && out[1] < L.z) && Math.abs(Math.atan2(out[0] / L.a, (out[1] - L.z) / L.b)) > OPEN : stageHeight(L, ...out) === null;
}
// Where its railing stands: lines of points round the deck, open at the steps
export function railsOf(L) {
  if (L.round) { const far = L.half ? Math.PI / 2 : Math.PI, k = L.in - 0.05 / Math.min(L.a, L.b), line = (a0, a1) => Array.from({ length: 13 }, (_, i) => { const t = a0 + ((a1 - a0) * i) / 12; return [Math.sin(t) * L.a * k, L.z + Math.cos(t) * L.b * k]; }); return [line(OPEN, far), line(-OPEN, -far)]; }
  const { x0, x1, z0, z1 } = L.deck, e = 0.05, out = [], side = (k, p, q) => { const f = L.flights.find((x) => x.k === k), len = Math.hypot(q[0] - p[0], q[1] - p[1]), at = (t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; if (!f) { out.push([p, q]); return; } const gap = f.wide / len / 2; if (0.5 - gap > 0.03) out.push([p, at(0.5 - gap)], [at(0.5 + gap), q]); };
  side('b', [x0 + e, z0 + e], [x1 - e, z0 + e]); side('f', [x0 + e, z1 - e], [x1 - e, z1 - e]); side('l', [x0 + e, z0 + e], [x0 + e, z1 - e]); side('r', [x1 - e, z0 + e], [x1 - e, z1 - e]); return out;
}

// ── on a floorplan ── how high the floor is under an item, in metres: on top of the stages it stands on
const spin = (t, x, y) => { const a = (-(t.rot || 0) * Math.PI) / 180, dx = x - t.x, dy = y - t.y; return [dx * Math.cos(a) - dy * Math.sin(a), dx * Math.sin(a) + dy * Math.cos(a)]; };
export const planShape = (t, M) => { const s = t.d3?.s || 1; return stageShape(t.kind, ((t.w || 1) * M) / s, ((t.h || 1) * M) / s, t.d3?.hi, t.d3?.st); };
export function levelAt(items, M, it) {
  const big = (t) => (t.w || 1) * (t.h || 1), mine = isStage(it); let y = 0;
  for (const t of items) { // a stage can only stand on a bigger one
    if (!isStage(t) || t.id === it.id || (mine && !(big(t) > big(it)))) continue; const s = t.d3?.s || 1, [u, v] = spin(t, it.x, it.y), L = planShape(t, M);
    if (inDeck(L, (u * M) / s, (v * M) / s)) y = Math.max(y, (t.abs ?? levelAt(items, M, t) + (t.d3?.y || 0)) + L.H * s);
  } return y;
}
