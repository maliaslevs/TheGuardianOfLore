// A town's own map is only as large as it had to be. When its border is drawn further out on the 3D map, the map grows
// with it. Growing to the left or upwards moves everything on it along, so that nothing shifts on the land.
const ROOM = 20, STEP = 40, EDGE = 4;

// edge: the border in the units of the town's map; it may reach beyond it → { width, height, dx, dy }: its new size, and how far everything on it moves
// fixed: the map can't grow (its ground was cut out of a landmass)
export function growTown(map, edge, fixed = false) {
  const W = map.width || 800, H = map.height || 600; if (fixed) return { width: W, height: H, dx: 0, dy: 0 };
  const more = (over) => Math.ceil(over / STEP) * STEP, side = (k, size) => { const l = edge.map((p) => p[k]), a = Math.min(...l), b = Math.max(...l), d = a < EDGE ? more(ROOM - a) : 0; return [d, size + d + (b > size - EDGE ? more(b + ROOM - size) : 0)]; };
  const [dx, width] = side(0, W), [dy, height] = side(1, H); return { width, height, dx, dy };
}
// The same map with more room on every side, so that a larger town fits on it → { width, height, by: how far everything moves }, or null once it is as large as can be
export const MOST_WIDE = 13000;
export function roomier(map) {
  const W = map.width || 800, H = map.height || 600, by = Math.min(Math.ceil((Math.max(W, H) * 0.25) / STEP) * STEP, Math.floor((MOST_WIDE - Math.max(W, H)) / 2 / STEP) * STEP); if (map.heightmap_url || by < STEP) return null; return { width: W + by * 2, height: H + by * 2, by };
}
export const onMapOnly = (map, edge) => edge.map(([x, y]) => [Math.max(EDGE, Math.min((map.width || 800) - EDGE, x)), Math.max(EDGE, Math.min((map.height || 600) - EDGE, y))]);

// Everything drawn on a town's map, moved by dx, dy.
export function shiftTown(doc, dx, dy) {
  if (!dx && !dy) return doc; const to = ([x, y, ...more]) => [x + dx, y + dy, ...more];
  return {
    ...doc, strokes: doc.strokes.map((s) => ({ ...s, p: s.p.map((v, i) => v + (i % 2 ? dy : dx)) })), stamps: doc.stamps.map((s) => ({ ...s, x: s.x + dx, y: s.y + dy })),
    ...(Array.isArray(doc.streets) ? { streets: doc.streets.map((s) => (Array.isArray(s?.p) ? { ...s, p: s.p.map(to) } : s)) } : {}), ...(Array.isArray(doc.edge) ? { edge: doc.edge.map(to) } : {}), ...(Array.isArray(doc.at) ? { at: to(doc.at) } : {}), ...(doc.ring ? { ring: { ...doc.ring, x: doc.ring.x + dx, y: doc.ring.y + dy } } : {}),
  };
}

// The life of a town (see lib/life/life.js), which is kept in metres: its people, fields, animals, houses and quay. What people were doing just then they decide anew.
export function shiftLife(life, dx, dy) {
  const at = (q) => { if (q && Number.isFinite(q.x) && Number.isFinite(q.y)) { q.x += dx; q.y += dy; } }, to = (p) => (Array.isArray(p) ? [p[0] + dx, p[1] + dy, ...p.slice(2)] : p), port = life.port;
  for (const l of [life.fields, life.pens, life.works, life.people]) l.forEach(at);
  for (const p of life.people) { p.act = null; p.path = null; if (Array.isArray(p.order?.at)) p.order = { ...p.order, at: to(p.order.at) }; }
  if (port) { const [a, b, c, d] = port.gate, ship = (s) => s && { ...s, x: s.x + dx, y: s.y + dy, by: to(s.by), way: s.way.map(to) }; life.port = { ...port, gate: [a + dx, b + dy, c + dx, d + dy], store: to(port.store), by: to(port.by), stack: to(port.stack), fish: port.fish.map(to), boat: ship(port.boat), ship: ship(port.ship) }; }
  if (life.shore) life.shore = { ...life.shore, spots: life.shore.spots.map(to) };
  return life;
}
