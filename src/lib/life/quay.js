import { createWays } from './way';

// What a dock is good for in the life of a town: where one steps onto it, where the cargo stands, where to fish from, which of its boats
// sail, and the ways those take out over the water. Everything is in metres on the town's own map, as in sites.js; headings are as people's.
//   given: { id, name, sea: which water it lies on, decks: [{ poly, open }], edges: [[ax, ay, bx, by]…] of the boards, gates: [[x, y, nx, ny]…] outwards,
//            things: [{ x, y, r }] that stand on it, boats: [{ i, kind, x, y, h, len, beam }], wet(x, y), town: [x, y] its middle }
//   → a port (kept with the town's life, so it is small), or { cut: true } when nobody can get onto it from the land
const { hypot, sin, cos, atan2, abs, min, max, round, PI } = Math, r1 = (v) => round(v * 10) / 10, turnTo = (a, b) => ((((b - a + PI) % (PI * 2)) + PI * 2) % (PI * 2)) - PI;
export const inside = (poly, x, y) => { let on = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [ax, ay] = poly[i], [bx, by] = poly[j]; if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) on = !on; } return on; };
const SHIPS = { merchant_cog: 6, galleon_moored: 5, longship_moored: 4, steam_tug: 3 }, BOATS = { fishing_boat: 6, sail_dinghy: 5, rowboat: 4, canoe: 3, log_raft: 2, coracle: 1 };
const MADE = { ship: ['merchant_cog', 11.5, 3.9], boat: ['fishing_boat', 5.8, 2.1] }; // where none is tied up yet, one of these comes
const onBoat = (b, x, y, more = 0) => { const c = sin(b.h), n = cos(b.h), dx = x - b.x, dy = y - b.y; return abs(dx * c + dy * n) < b.len / 2 + more && abs(dx * n - dy * c) < b.beam / 2 + more; };

export function layQuay({ id, name, sea, decks, edges, gates = [], things = [], boats = [], wet, town }) {
  const open = decks.filter((d) => d.open).map((d) => d.poly), onDeck = (x, y) => open.some((p) => inside(p, x, y)), built = (x, y) => decks.some((d) => inside(d.poly, x, y)), clear = (x, y, more = 0.3) => !things.some((t) => hypot(t.x - x, t.y - y) < t.r + more);
  // ── ashore ── the gate it was drawn with, or wherever its edge meets the land
  const outward = ([ax, ay, bx, by]) => { const l = hypot(bx - ax, by - ay) || 1, n = [-(by - ay) / l, (bx - ax) / l], x = (ax + bx) / 2, y = (ay + by) / 2; return built(x + n[0] * 0.25, y + n[1] * 0.25) ? [-n[0], -n[1]] : n; };
  const ways = gates.map((g) => [...g, 0]); for (const e of edges) { const n = outward(e), l = hypot(e[2] - e[0], e[3] - e[1]), k = max(1, round(l / 1.6)); for (let i = 0; i < k; i++) { const t = (i + 0.5) / k; ways.push([e[0] + (e[2] - e[0]) * t, e[1] + (e[3] - e[1]) * t, ...n, 9]); } }
  let gate = null, least = Infinity; for (const [x, y, nx, ny, more] of ways) { const a = [x - nx * 0.7, y - ny * 0.7]; if (!onDeck(...a) || !clear(...a)) continue; for (let d = 0.9; d < 7; d += 0.7) { const u = x + nx * d, v = y + ny * d; if (built(u, v)) break; if (wet(u, v)) continue; const cost = more + d * 3 + hypot(u - town[0], v - town[1]) * 0.05; if (cost < least) { least = cost; gate = [u, v, ...a]; } break; } }
  if (!gate) return { id, cut: true };
  // ── on the boards ── every spot one can walk to from there
  const S = 0.6, key = (i, j) => i * 4096 + j, spots = [], seen = new Set([key(0, 0)]), list = [[0, 0]], firm = (x, y) => onDeck(x, y) && onDeck(x + 0.3, y) && onDeck(x - 0.3, y) && onDeck(x, y + 0.3) && onDeck(x, y - 0.3);
  for (const [i, j] of list) { const x = gate[2] + i * S, y = gate[3] + j * S; if ((i || j) && !(firm(x, y) && clear(x, y))) continue; spots.push([x, y]); if (list.length > 6000) break; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!seen.has(key(i + a, j + b))) { seen.add(key(i + a, j + b)); list.push([i + a, j + b]); } }
  const best = (f) => spots.reduce((a, q) => { const v = f(q); return v < a[1] ? [q, v] : a; }, [spots[0], Infinity])[0].map(r1);
  // ── the boats ──
  const pickOf = (rank, not) => boats.filter((b) => rank[b.kind] && b !== not).sort((a, b) => rank[b.kind] - rank[a.kind])[0] || null, afloat = (b) => { const u = sin(b.h), v = cos(b.h); for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) { const x = b.x + (u * i * b.len) / 2 + (v * j * b.beam) / 2, y = b.y + (v * i * b.len) / 2 - (u * j * b.beam) / 2; if (!wet(x, y) || built(x, y)) return false; } return true; };
  const moor = ([kind, len, beam], others) => { // alongside an edge, else at anchor off the end
    let at = null, most = -Infinity; for (const e of edges) { const n = outward(e), l = hypot(e[2] - e[0], e[3] - e[1]), h = atan2(e[2] - e[0], e[3] - e[1]); if (l < len * 0.35) continue; for (const t of [0.5, 0.25, 0.75]) { const b = { kind, len, beam, h, x: e[0] + (e[2] - e[0]) * t + n[0] * (beam / 2 + 0.55), y: e[1] + (e[3] - e[1]) * t + n[1] * (beam / 2 + 0.55) }; if (!afloat(b) || others.some((o) => onBoat(o, b.x, b.y, max(len, beam) * 0.5 + 0.4))) continue; const v = min(l, len) + hypot(b.x - gate[0], b.y - gate[1]) * 0.1 - abs(t - 0.5); if (v > most) { most = v; at = b; } } }
    for (let r = 6; r < 70 && !at; r += 4) for (let i = 0; i < 24; i++) { const a = (i / 24) * PI * 2, far = spots.reduce((q, s) => max(q, s[0] * sin(a) + s[1] * cos(a)), -Infinity), mid = spots.reduce((q, s) => [q[0] + s[0] / spots.length, q[1] + s[1] / spots.length], [0, 0]), out = far - (mid[0] * sin(a) + mid[1] * cos(a)) + r, b = { kind, len, beam, h: a, x: mid[0] + sin(a) * out, y: mid[1] + cos(a) * out }; if (afloat(b) && !others.some((o) => onBoat(o, b.x, b.y, len))) { at = b; break; } }
    return at && { ...at, made: true };
  };
  const ship0 = pickOf(SHIPS) || moor(MADE.ship, boats), boat0 = pickOf(BOATS, ship0) || moor(MADE.boat, ship0 ? [...boats, ship0] : boats), all = [...new Set([...boats, ship0, boat0].filter(Boolean))];
  // straight out of the berth, the way that stays clear for longest · then over open water
  const leave = (b) => { let way = null, most = -Infinity; for (let i = 0; i < 72; i++) { const a = b.h + (i / 72) * PI * 2, u = sin(a), v = cos(a), hw = b.beam / 2 + 0.15; let d = 0; for (; d < 64; d += 1.6) if ([-hw, 0, hw].some((q) => { const x = b.x + u * d + v * q, y = b.y + v * d - u * q; return built(x, y) || !wet(x, y) || all.some((o) => o !== b && onBoat(o, x, y, 0.1)); })) break; const s = min(d, 50) + abs(cos(a - b.h)) * 12; if (s > most) { most = s; way = [a, d]; } } const d = max(2, min(way[1] - 1.6, max(b.len * 1.7, 22))); return [b.x + sin(way[0]) * d, b.y + cos(way[0]) * d]; };
  const C = 20, N = 81, H = (N - 1) / 2, ox = gate[2], oy = gate[3], lake = new Int8Array(N * N).fill(-1), at = (i, j) => [ox + (i - H) * C, oy + (j - H) * C], water = (i, j) => { if (i < 0 || j < 0 || i >= N || j >= N) return false; const k = j * N + i; if (lake[k] < 0) lake[k] = wet(...at(i, j)) && !built(...at(i, j)) ? 1 : 0; return lake[k] > 0; };
  const deep = (i, j, wide) => water(i, j) && (!wide || (water(i + 1, j) && water(i - 1, j) && water(i, j + 1) && water(i, j - 1))), sight = (p, q) => { const n = Math.ceil(hypot(q[0] - p[0], q[1] - p[1]) / 7); for (let k = 0; k <= n; k++) { const x = p[0] + ((q[0] - p[0]) * k) / n, y = p[1] + ((q[1] - p[1]) * k) / n; if (!wet(x, y) || built(x, y)) return false; } return true; };
  const sail = (from, far) => { // the furthest one can go, up to `far` metres away, as the crow flies
    for (const wide of [true, false]) {
      const i0 = round((from[0] - ox) / C) + H, j0 = round((from[1] - oy) / C) + H, dist = new Map(), back = new Map(), todo = []; for (let r = 0; r < 4 && !todo.length; r++) for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) if (max(abs(a), abs(b)) === r && deep(i0 + a, j0 + b, wide) && sight(from, at(i0 + a, j0 + b))) { const k = (j0 + b) * N + i0 + a; dist.set(k, hypot(a, b)); todo.push(k); } if (!todo.length) continue;
      let goal = todo[0], top = -Infinity; for (let n = 0; n < todo.length; n++) { const k = todo[n], i = k % N, j = (k / N) | 0, [x, y] = at(i, j), d = hypot(x - from[0], y - from[1]); if (d <= far) { const v = d - dist.get(k) * C * 0.12 + hypot(x - town[0], y - town[1]) * 0.15; if (v > top) { top = v; goal = k; } } for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const q = (j + b) * N + i + a; if (dist.has(q) || !deep(i + a, j + b, wide)) continue; const [u, w] = at(i + a, j + b); if (hypot(u - from[0], w - from[1]) > far + C) continue; dist.set(q, dist.get(k) + hypot(a, b)); back.set(q, k); todo.push(q); } }
      let line = []; for (let k = goal; k !== undefined; k = back.get(k)) line.push(at(k % N, (k / N) | 0)); line.push(from); line.reverse(); const out = [line[0]]; for (let i = 0; i < line.length - 1;) { let k = line.length - 1; while (k > i + 1 && !sight(line[i], line[k])) k--; out.push(line[k]); i = k; } line = out;
      if (line.length > 2) line = [line[0], ...line.slice(1, -1).flatMap((q, i) => { const p = line[i], n = line[i + 2], cut = (o) => { const l = hypot(o[0] - q[0], o[1] - q[1]) || 1, t = min(0.4, 30 / l); return [q[0] + (o[0] - q[0]) * t, q[1] + (o[1] - q[1]) * t]; }; return [cut(p), cut(n)]; }), line.at(-1)]; return line; // (corners are cut)
    } return [from];
  };
  const vessel = (b, far) => { if (!b) return null; const out = leave(b), way = [[b.x, b.y], ...sail(out, far)].map((p) => p.map(r1)), by = best((q) => { const c = sin(b.h), n = cos(b.h), dx = q[0] - b.x, dy = q[1] - b.y; return hypot(max(0, abs(dx * c + dy * n) - b.len * 0.3), max(0, abs(dx * n - dy * c) - b.beam / 2)); }); return { kind: b.kind, ...(b.made ? { made: true } : { i: b.i }), x: r1(b.x), y: r1(b.y), h: round(b.h * 100) / 100, len: r1(b.len), beam: r1(b.beam), by, way }; };
  const boat = vessel(boat0, 170), ship = vessel(ship0, 780), able = ship && wayLength(ship.way) > 140 ? ship : null, by = able?.by || boat?.by || best((q) => -hypot(q[0] - gate[2], q[1] - gate[3]));
  // where to fish from: at the edge over open water, away from the boats and from one another
  const fish = []; for (const { x, y, n } of edges.flatMap((e) => { const n = outward(e), k = max(1, round(hypot(e[2] - e[0], e[3] - e[1]) / 1.8)); return Array.from({ length: k }, (_, i) => ({ x: e[0] + ((e[2] - e[0]) * (i + 0.5)) / k, y: e[1] + ((e[3] - e[1]) * (i + 0.5)) / k, n })); }).sort((p, q) => hypot(q.x - gate[2], q.y - gate[3]) - hypot(p.x - gate[2], p.y - gate[3]))) {
    const a = [x - n[0] * 0.45, y - n[1] * 0.45], w = [x + n[0] * 2, y + n[1] * 2]; if (fish.length > 7) break; if (!onDeck(...a) || !clear(...a, 0.35) || built(...w) || !wet(...w) || all.some((b) => onBoat(b, ...w, 0.8)) || hypot(a[0] - by[0], a[1] - by[1]) < 2.5 || fish.some((f) => hypot(f[0] - a[0], f[1] - a[1]) < 2.4) || !spots.some((q) => hypot(q[0] - a[0], q[1] - a[1]) < 0.75)) continue; fish.push([...a.map(r1), round(atan2(...n) * 100) / 100]); }
  const stack = best((q) => abs(hypot(q[0] - by[0], q[1] - by[1]) - 5) + hypot(q[0] - gate[2], q[1] - gate[3]) * 0.1), ux = gate[0] - gate[2], uy = gate[1] - gate[3], l = hypot(ux, uy) || 1, shed = [gate[0] + (ux / l) * 2.2, gate[1] + (uy / l) * 2.2];
  return { id, name, sea, gate: gate.map(r1), store: (wet(...shed) ? gate.slice(0, 2) : shed).map(r1), by, stack, fish, boat, ship: able };
}

// ── under way ──
export const wayLength = (way) => way.reduce((n, p, i) => (i ? n + hypot(p[0] - way[i - 1][0], p[1] - way[i - 1][1]) : 0), 0);
const along = (way, s) => { for (let i = 1; i < way.length; i++) { const [ax, ay] = way[i - 1], [bx, by] = way[i], l = hypot(bx - ax, by - ay); if (s <= l || i === way.length - 1) { const t = l ? max(0, min(1, s / l)) : 0; return [ax + (bx - ax) * t, ay + (by - ay) * t]; } s -= l; } return way[0]; };
const smooth = (t) => { t = max(0, min(1, t)); return t * t * (3 - 2 * t); };
// which way it lies once it is home: bow first, as it came
export const liesAs = (v, flip) => v.h + (flip ? PI : 0);
export const comesHome = (v) => { const p = along(v.way, min(wayLength(v.way), v.len)); return cos(atan2(v.way[0][0] - p[0], v.way[0][1] - p[1]) - v.h) < 0; };
// where a boat is `s` metres from its berth, on its way out or home: { x, y, h }. It backs out if its bow points at the quay, and turns once it is clear.
export function sailing(v, s, home = false, flip = false) {
  const L = wayLength(v.way), leg = hypot(v.way[1]?.[0] - v.x, v.way[1]?.[1] - v.y) || 1, [x, y] = along(v.way, s), r = max(6, v.len * 0.9), a = along(v.way, max(0, s - r)), b = along(v.way, min(L, s + r)), out = atan2(b[0] - a[0], b[1] - a[1]), rest = liesAs(v, home ? comesHome(v) : flip), first = atan2(v.way[1]?.[0] - v.x, v.way[1]?.[1] - v.y);
  if (home) { const h = out + PI, k = smooth((leg * 1.1 - s) / max(1, leg * 0.8)); return { x, y, h: h + turnTo(h, rest) * k }; }
  const astern = cos(first - rest) < -0.25, k = astern ? smooth((s - leg * 0.75) / max(12, v.len * 2.2)) : smooth(s / max(6, leg)); return { x, y, h: rest + turnTo(rest, out) * k, astern: astern && k < 0.5 };
}
export const speedAt = (v, s) => min(1, 0.22 + s / (v.len * 4)); // (slowly near the quay)

// ── getting about ── on the boards there is a finer net of ways than in the town, joined to it at the gate
//   ways: the town's own · decks, things: as above; without them (the town isn't on show) one walks straight across the boards
export function withQuay(ways, port, decks = null, things = []) {
  const [gx, gy, ix, iy] = port.gate, spots = [port.by, port.stack, port.boat?.by, port.ship?.by, ...port.fish].filter(Boolean); let fine = null, on;
  if (decks) { const open = decks.filter((d) => d.open).map((d) => d.poly), xs = open.flatMap((p) => p.map((q) => q[0])), ys = open.flatMap((p) => p.map((q) => q[1])), deck = (x, y) => open.some((p) => inside(p, x, y)); on = deck; fine = createWays({ solid: things.map((t) => ({ x: t.x, y: t.y, r: max(0.1, t.r - 0.15) })), streets: [], box: [min(...xs), min(...ys), max(...xs), max(...ys)] }, { wet: (x, y) => !(deck(x - 0.2, y) && deck(x + 0.2, y) && deck(x, y - 0.2) && deck(x, y + 0.2)), least: 0.45 }); } else on = (x, y) => spots.some((q) => hypot(q[0] - x, q[1] - y) < 2) || hypot(ix - x, iy - y) < 0.6;
  const over = (ax, ay, bx, by) => (fine ? fine.find(ax, ay, bx, by) : [[bx, by]]);
  return { ...ways, on, find(ax, ay, bx, by) { const a = on(ax, ay), b = on(bx, by); if (a && b) return over(ax, ay, bx, by); if (a) return [...over(ax, ay, ix, iy), [gx, gy], ...ways.find(gx, gy, bx, by)]; if (b) return [...ways.find(ax, ay, gx, gy), [gx, gy], [ix, iy], ...over(ix, iy, bx, by)]; return ways.find(ax, ay, bx, by); }, stand: (x, y) => (on(x, y) ? (fine ? fine.stand(x, y) : [x, y]) : ways.stand(x, y)), open: (x, y) => on(x, y) || ways.open(x, y) };
}
