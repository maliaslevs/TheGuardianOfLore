// The places of a town that people have a use for, from what stands there: { id, kind, name, x, y (where one stands to go in, or its middle), r (how far round it one stands), door: it can be gone into, turn }
// Lengths are metres on the town's own map, x to the right and y down it; 0, 0 is the map's corner, so nothing shifts when the town grows.
const DRAWN = {
  home: 'house longhouse manor tower tent minka courtyard yurt tipi pueblo rondavel riad villa roundhouse chalet igloo stilt burrow shellhouse scallophouse coralhouse pearldome atlantishouse atlantistower seaspire',
  tavern: 'tavern', market: 'stall', square: 'well campfire', temple: 'temple mosque pagoda onion pyramid atlantistemple', castle: 'castle coralpalace atlantispalace atlantisdome', workshop: 'windmill',
};
const KIND = Object.fromEntries(Object.entries(DRAWN).flatMap(([k, l]) => l.split(' ').map((id) => [id, k])));
const WORDS = [['tavern', /inn\b|tavern|pub\b|alehouse|bar\b/i], ['temple', /temple|church|chapel|shrine|abbey|cathedral|mosque/i], ['castle', /castle|palace|keep\b|citadel/i], ['workshop', /smith|forge|mill\b|workshop|barn|stable/i], ['shop', /shop|store\b|bakery|apothecary|market/i]];
const TITLE = { home: 'House', tavern: 'Tavern', market: 'Market stall', square: 'Square', temple: 'Temple', castle: 'Castle', workshop: 'Mill', shop: 'Shop', barn: 'Barn', harbour: 'Harbour' };
const NAMED = { longhouse: 'Longhouse', manor: 'Manor', tower: 'Tower', tent: 'Tent', well: 'Well', campfire: 'Campfire', windmill: 'Windmill' };
// what is no obstacle, and what is only as thick as a trunk
const FLAT = new Set(['flowers', 'field', 'bridge', 'fence', 'seagrass', 'bubblespring']), TRUNK = new Set(['tree', 'pine', 'bush', 'kelp', 'coralfan', 'seawhips', 'redweed']);

// how wide and deep the oblong ones are, as a share of their size
const LONG = { house: [1, 0.62], longhouse: [1, 0.4] };

// stamps: [{ x, y, r (metres), id, kind, rot }] of the town's drawing · houses: [{ id, name, type, x, y, w, d, turn (radians), doors: [[x, y, nx, ny]…] about its middle }] that stand there by themselves
// → { sites, solid: [{ x, y, r } | { x, y, w, d, turn }], box: [x0, y0, x1, y1] }
export function sitesOf({ stamps = [], houses = [], streets = [], port = null }) {
  const sites = [], solid = [], count = {}, box = [Infinity, Infinity, -Infinity, -Infinity], reach = (x, y, r) => { box[0] = Math.min(box[0], x - r); box[1] = Math.min(box[1], y - r); box[2] = Math.max(box[2], x + r); box[3] = Math.max(box[3], y + r); };
  const title = (kind, what) => { const t = NAMED[what] || TITLE[kind]; count[t] = (count[t] || 0) + 1; return ['Square', 'Castle', 'Well', 'Mill', 'Windmill'].includes(t) && count[t] === 1 ? t : `${t} ${count[t]}`; };
  for (const h of houses) {
    const c = Math.cos(h.turn), n = Math.sin(h.turn), out = (x, y) => [h.x + x * c - y * n, h.y + x * n + y * c], d = h.doors?.[0] || [0, h.d / 2, 0, 1], [x, y] = out(d[0] + d[2] * 1.1, d[1] + d[3] * 1.1);
    const text = `${h.name || ''} ${h.type || ''}`, kind = h.kind || WORDS.find(([, re]) => re.test(text))?.[0] || (/ship|dock|cave|dungeon|starship/.test(h.type || '') ? null : 'home'); reach(h.x, h.y, Math.hypot(h.w, h.d) / 2); solid.push({ x: h.x, y: h.y, w: h.w, d: h.d, turn: h.turn });
    if (kind) sites.push({ id: `h${h.id}`, kind, name: h.plain ? title(kind) : h.name || title(kind), x, y, r: 1, door: true, turn: Math.atan2(out(d[0], d[1])[0] - x, out(d[0], d[1])[1] - y) });
  }
  for (const s of stamps) {
    const kind = KIND[s.kind], small = TRUNK.has(s.kind); if (FLAT.has(s.kind)) continue; const S = s.r / 0.4; reach(s.x, s.y, s.r); if (s.kind === 'forest') { solid.push({ x: s.x, y: s.y, r: s.r * 0.6 }); continue; }
    const long = LONG[s.kind]; solid.push(long ? { x: s.x, y: s.y, w: S * long[0], d: S * long[1], turn: s.rot || 0 } : { x: s.x, y: s.y, r: small ? Math.min(0.6, s.r * 0.2) : s.r * 0.85 }); if (!kind) continue; const door = !['market', 'square'].includes(kind), f = door ? s.r * 0.95 + 0.9 : 0, c = Math.cos(s.rot || 0), n = Math.sin(s.rot || 0);
    sites.push({ id: `s${s.id}`, kind, name: title(kind, s.kind), x: s.x - n * f, y: s.y + c * f, r: door ? 1 : S * 0.42 + 0.9, door, turn: door ? Math.atan2(n, -c) : 0 });
  }
  streets.forEach((l) => l.p.forEach(([x, y]) => reach(x, y, 2))); if (!Number.isFinite(box[0])) { box[0] = box[1] = 0; box[2] = 60; box[3] = 45; }
  if (port) sites.push({ id: 'port', kind: 'harbour', name: port.name || 'Harbour', x: port.stack[0], y: port.stack[1], r: 0.8, door: false, turn: 0 }); // (see quay.js)
  // everywhere has somewhere to meet: without a well or a fire, that is some open ground near the middle
  if (!sites.some((s) => s.kind === 'square')) { const mx = (box[0] + box[2]) / 2, my = (box[1] + box[3]) / 2, clear = (x, y) => Math.min(6, ...solid.map((q) => Math.hypot(q.x - x, q.y - y) - (q.r || Math.hypot(q.w, q.d) / 2))), tries = streets.flatMap((l) => l.p.flatMap(([x, y], i) => { const [u, v] = l.p[i + 1] || [x, y], n = Math.max(1, Math.min(40, Math.ceil(Math.hypot(u - x, v - y) / 4))); return Array.from({ length: n }, (_, k) => [x + ((u - x) * k) / n, y + ((v - y) * k) / n]); })); for (let i = 0; i < 90; i++) { const a = i * 2.4, r = Math.sqrt(i) * 3; tries.push([mx + Math.cos(a) * r, my + Math.sin(a) * r]); }
    const good = ([x, y], i) => clear(x, y) * 6 - Math.hypot(x - mx, y - my) + (i < tries.length - 90 ? 6 : 0), [x, y] = tries.map((q, i) => [q, good(q, i)]).reduce((a, b) => (b[1] > a[1] ? b : a))[0]; // (open ground, on a street if there is one, near the middle)
    sites.push({ id: 'middle', kind: 'square', name: 'Town centre', x, y, r: 2, door: false, turn: 0 }); }
  return { sites, solid, box, streets };
}

// Whether somebody at `a` could see `b`, with the walls of the town between them (low things such as trunks and wells do not hide anyone)
export function sees(solid, [ax, ay], [bx, by]) {
  const dx = bx - ax, dy = by - ay, far = Math.hypot(dx, dy) || 1;
  return !solid.some((q) => {
    if (q.r) { if (q.r < 2) return false; const t = Math.max(0, Math.min(1, ((q.x - ax) * dx + (q.y - ay) * dy) / (far * far))); return Math.hypot(ax + dx * t - q.x, ay + dy * t - q.y) < q.r * 0.75; }
    // a slab test in the house's own directions
    const c = Math.cos(q.turn), n = Math.sin(q.turn), X = ax - q.x, Y = ay - q.y, p = [X * c + Y * n, Y * c - X * n], d = [dx * c + dy * n, dy * c - dx * n], half = [q.w / 2 - 0.2, q.d / 2 - 0.2]; let lo = 0, hi = 1;
    for (let i = 0; i < 2; i++) { if (Math.abs(d[i]) < 1e-6) { if (Math.abs(p[i]) > half[i]) return false; continue; } const u = (-half[i] - p[i]) / d[i], v = (half[i] - p[i]) / d[i]; lo = Math.max(lo, Math.min(u, v)); hi = Math.min(hi, Math.max(u, v)); } return lo < hi;
  });
}
