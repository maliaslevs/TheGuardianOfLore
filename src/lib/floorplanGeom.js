// The walls of one floorplan floor, and the rooms they enclose.
//
// A floor has nodes (wall ends: { id, x, y } in squares) and walls
// ({ id, a, b, c, style, openings }: from node a to node b, straight, or
// curved when `c` is a control point [x, y]; openings are doors and windows
// set in the wall, each at a point `t` along it). Walls are kept "clean": walls that cross
// or touch are split there so they share a node, and overlapping walls are
// merged. Every area closed in by three or more connected walls is a room;
// rooms are found again after each change and keep their names and looks by
// matching the walls around them.

// finish / paint: the wall's own material and colour in 3D ('' = as its room's look)
// outer: what its outside, or a courtyard's wall, is made of ('' = as the building's)
// fence / fh: the kind of fence and its height in metres, where dash is 'fence' (lib/fences.js)
export const DEFAULT_WALL_STYLE = { color: '#2d2722', dash: 'solid', width: 1, finish: '', paint: '', outer: '', fence: '', fh: 0, auto: '', coat: '' }; // auto: what a dock gave it (see docks.js) · coat: the paint on its outside (see room/outerWalls.js)
const NODE_EPS = 1e-3;   // nodes this close are the same node
const ON_WALL = 0.03;    // a node this close to a wall joins it
const uid = () => Math.random().toString(36).slice(2, 9);
export const newId = uid;

const lerp = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
export const qpt = (p0, c, p1, t) => {
  const u = 1 - t;
  return [u * u * p0[0] + 2 * u * t * c[0] + t * t * p1[0], u * u * p0[1] + 2 * u * t * c[1] + t * t * p1[1]];
};
export const nodeMap = (floor) => new Map(floor.nodes.map((n) => [n.id, n]));

// Points along a wall: [[x, y, t], ...].
export function wallPoints(w, nodes, steps = 16) {
  const a = nodes.get(w.a), b = nodes.get(w.b);
  if (!a || !b) return [];
  const p0 = [a.x, a.y], p1 = [b.x, b.y];
  if (!w.c) return [[p0[0], p0[1], 0], [p1[0], p1[1], 1]];
  const out = [];
  for (let i = 0; i <= steps; i++) { const t = i / steps; const p = qpt(p0, w.c, p1, t); out.push([p[0], p[1], t]); }
  return out;
}

// Closest point on a wall to p: { d, t, x, y }.
export function nearestOnWall(w, nodes, p) {
  const pts = wallPoints(w, nodes, 48);
  let best = { d: Infinity, t: 0, x: 0, y: 0 };
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0, t0] = pts[i], [x1, y1, t1] = pts[i + 1];
    const dx = x1 - x0, dy = y1 - y0, L = dx * dx + dy * dy;
    const s = L ? Math.max(0, Math.min(1, ((p[0] - x0) * dx + (p[1] - y0) * dy) / L)) : 0;
    const x = x0 + dx * s, y = y0 + dy * s;
    const d = Math.hypot(p[0] - x, p[1] - y);
    if (d < best.d) best = { d, t: t0 + (t1 - t0) * s, x, y };
  }
  return best;
}

// Split wall w at t, at node `node` (which should sit on the wall there).
export function splitWall(floor, w, t, node) {
  const nodes = nodeMap(floor);
  const a = nodes.get(w.a), b = nodes.get(w.b);
  const tail = { id: uid(), a: node.id, b: w.b, c: null, style: { ...w.style } };
  if (w.c) {
    const p0 = [a.x, a.y], p1 = [b.x, b.y];
    tail.c = lerp(w.c, p1, t);
    w.c = lerp(p0, w.c, t);
  }
  // Doors and windows go with the part of the wall they are on.
  if (w.openings?.length) {
    tail.openings = w.openings.filter((o) => o.t > t).map((o) => ({ ...o, t: (o.t - t) / (1 - t) }));
    w.openings = w.openings.filter((o) => o.t <= t).map((o) => ({ ...o, t: o.t / t }));
  }
  w.b = node.id;
  floor.walls.push(tail);
  return tail;
}

// Where two walls cross (not at their ends): [{ t1, t2, x, y }].
// Could they meet at all? (a curved wall stays between its ends and the point it bends towards)
const boxOf = (w, nodes) => { const a = nodes.get(w.a), b = nodes.get(w.b), c = w.c || [a.x, a.y]; return [Math.min(a.x, b.x, c[0]), Math.min(a.y, b.y, c[1]), Math.max(a.x, b.x, c[0]), Math.max(a.y, b.y, c[1])]; };
const apart = (p, q, more) => p[0] > q[2] + more || q[0] > p[2] + more || p[1] > q[3] + more || q[1] > p[3] + more;
function crossings(w1, w2, nodes) {
  const A = wallPoints(w1, nodes, 24), B = wallPoints(w2, nodes, 24);
  const out = [];
  for (let i = 0; i < A.length - 1; i++) for (let j = 0; j < B.length - 1; j++) {
    const [x1, y1, ta0] = A[i], [x2, y2, ta1] = A[i + 1], [x3, y3, tb0] = B[j], [x4, y4, tb1] = B[j + 1];
    const den = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4);
    if (Math.abs(den) < 1e-12) continue; // parallel (overlaps are handled by joining)
    const s = ((x1 - x3) * (y3 - y4) - (y1 - y3) * (x3 - x4)) / den;
    const u = -((x1 - x2) * (y1 - y3) - (y1 - y2) * (x1 - x3)) / den;
    if (s < 0 || s > 1 || u < 0 || u > 1) continue;
    const t1 = ta0 + (ta1 - ta0) * s, t2 = tb0 + (tb1 - tb0) * u;
    if (t1 < 0.01 || t1 > 0.99 || t2 < 0.01 || t2 > 0.99) continue;
    out.push({ t1, t2, x: x1 + (x2 - x1) * s, y: y1 + (y2 - y1) * s });
  }
  return out;
}

const sameWall = (u, v) => ((u.a === v.a && u.b === v.b) || (u.a === v.b && u.b === v.a))
  && ((!u.c && !v.c) || (u.c && v.c && Math.hypot(u.c[0] - v.c[0], u.c[1] - v.c[1]) < 0.05));

// Tidy the walls after a change: join nodes in the same place, split walls
// where a wall end touches them or another wall crosses them, merge
// overlapping walls, and drop empty walls and loose nodes.
export function normalize(floor) {
  // 1. nodes in the same place become one
  const keep = [];
  const alias = new Map();
  for (const n of floor.nodes) {
    const m = keep.find((k) => Math.abs(k.x - n.x) < NODE_EPS && Math.abs(k.y - n.y) < NODE_EPS);
    if (m) alias.set(n.id, m.id); else keep.push(n);
  }
  floor.nodes = keep;
  for (const w of floor.walls) { w.a = alias.get(w.a) || w.a; w.b = alias.get(w.b) || w.b; }
  floor.walls = floor.walls.filter((w) => w.a !== w.b);

  for (let pass = 0; pass < 6; pass++) {
    let changed = false;
    // 2. a wall end lying on another wall splits it
    let nodes = nodeMap(floor);
    for (const n of floor.nodes) {
      for (const w of [...floor.walls]) {
        if (w.a === n.id || w.b === n.id) continue;
        if (apart(boxOf(w, nodes), [n.x, n.y, n.x, n.y], ON_WALL)) continue;
        const near = nearestOnWall(w, nodes, [n.x, n.y]);
        if (near.d < ON_WALL && near.t > 0.001 && near.t < 0.999) { splitWall(floor, w, near.t, n); changed = true; nodes = nodeMap(floor); }
      }
    }
    // 3. walls that cross split each other at a new shared node
    for (let i = 0; i < floor.walls.length; i++) {
      for (let j = i + 1; j < floor.walls.length; j++) {
        const w1 = floor.walls[i], w2 = floor.walls[j];
        if (w1.a === w2.a || w1.a === w2.b || w1.b === w2.a || w1.b === w2.b) continue;
        if (apart(boxOf(w1, nodes), boxOf(w2, nodes), 0.01)) continue;
        const hit = crossings(w1, w2, nodes)[0];
        if (!hit) continue;
        const n = { id: uid(), x: hit.x, y: hit.y };
        floor.nodes.push(n);
        splitWall(floor, w1, hit.t1, n);
        nodes = nodeMap(floor);
        splitWall(floor, w2, hit.t2, n);
        nodes = nodeMap(floor);
        changed = true;
      }
    }
    if (!changed) break;
  }
  // 4. overlapping walls (now the same two nodes) merge
  const out = [];
  for (const w of floor.walls) {
    const v = out.find((x) => sameWall(x, w));
    if (!v) { out.push(w); continue; }
    // the wall kept takes over the other's doors and windows
    if (w.openings?.length) v.openings = [...(v.openings || []), ...w.openings.map((o) => ({ ...o, t: v.a === w.a ? o.t : 1 - o.t }))];
  }
  floor.walls = out;
  // 5. loose nodes go
  const used = new Set(floor.walls.flatMap((w) => [w.a, w.b]));
  floor.nodes = floor.nodes.filter((n) => used.has(n.id));
}

// ── rooms ──
const polyArea = (pts) => {
  let s = 0;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) s += (pts[j][0] + pts[i][0]) * (pts[j][1] - pts[i][1]);
  return s / 2;
};
export function inPoly(p, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if ((yi > p[1]) !== (yj > p[1]) && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
const segDist = (p, a, b) => {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy;
  const s = L ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L)) : 0;
  return Math.hypot(p[0] - a[0] - dx * s, p[1] - a[1] - dy * s);
};

// Every face the walls make. Bounded faces (rooms) have `room: true`, with
// their outline `poly`, the `walls` around them, `area` (less any rooms
// inside them that stand apart) and `label` (a point well inside).
export function computeFaces(floor) {
  const nodes = nodeMap(floor);
  const out = new Map();
  const hes = [];
  for (const w of floor.walls) {
    const pts = wallPoints(w, nodes).map((p) => [p[0], p[1]]);
    if (pts.length < 2) continue;
    const f = { wall: w, from: w.a, to: w.b, pts };
    const r = { wall: w, from: w.b, to: w.a, pts: [...pts].reverse() };
    f.twin = r; r.twin = f;
    for (const h of [f, r]) {
      h.angle = Math.atan2(h.pts[1][1] - h.pts[0][1], h.pts[1][0] - h.pts[0][0]);
      hes.push(h);
      if (!out.has(h.from)) out.set(h.from, []);
      out.get(h.from).push(h);
    }
  }
  for (const list of out.values()) list.sort((x, y) => x.angle - y.angle);
  // Which separate group of connected walls each node is in.
  const parent = new Map(floor.nodes.map((n) => [n.id, n.id]));
  const root = (id) => { while (parent.get(id) !== id) { parent.set(id, parent.get(parent.get(id))); id = parent.get(id); } return id; };
  for (const w of floor.walls) if (parent.has(w.a) && parent.has(w.b)) parent.set(root(w.a), root(w.b));
  const faces = [];
  for (const start of hes) {
    if (start.face) continue;
    const face = { hes: [], poly: [], walls: new Set() };
    let h = start, guard = 0;
    while (h && !h.face && guard++ < 10000) {
      h.face = face;
      face.hes.push(h);
      face.walls.add(h.wall.id);
      face.poly.push(...h.pts.slice(0, -1));
      // turn as far as possible at the far end: the next edge round from the way back
      const list = out.get(h.to);
      const i = list.indexOf(h.twin);
      h = list[(i - 1 + list.length) % list.length];
    }
    face.signed = polyArea(face.poly);
    face.group = root(start.from);
    faces.push(face);
  }
  // Rooms run one way round (negative area here, as y points down); the
  // outside of each group of walls runs the other way.
  for (const f of faces) f.room = f.signed < -1e-6;
  const rooms = faces.filter((f) => f.room);
  const outsides = faces.filter((f) => !f.room && Math.abs(f.signed) > 1e-6);
  for (const f of rooms) { f.area = -f.signed; f.holes = []; }
  // A separate group of walls standing inside a room is cut out of its area.
  for (const o of outsides) {
    const p = o.poly[0];
    const host = rooms.filter((f) => f.group !== o.group && inPoly(p, f.poly)).sort((x, y) => x.area - y.area)[0];
    if (host) host.holes.push(o);
  }
  for (const f of rooms) {
    f.area -= f.holes.reduce((s, o) => s + Math.abs(o.signed), 0);
    f.label = labelPoint(f);
  }
  // Walls with the outside on one side are outer walls.
  const outer = new Set();
  for (const f of faces) if (!f.room) for (const h of f.hes) outer.add(h.wall.id);
  return { rooms, outer };
}

const insideFace = (p, f) => inPoly(p, f.poly) && !f.holes.some((o) => inPoly(p, o.poly));

// A point well inside the room for its name: of a grid of points, the one
// furthest from any wall.
function labelPoint(f) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of f.poly) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  const edges = [f.poly, ...f.holes.map((o) => o.poly)];
  let best = [(x0 + x1) / 2, (y0 + y1) / 2], bd = -1;
  const N = 14;
  for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) {
    const p = [x0 + ((x1 - x0) * (i + 0.5)) / (N + 1), y0 + ((y1 - y0) * (j + 0.5)) / (N + 1)];
    if (!insideFace(p, f)) continue;
    let d = Infinity;
    for (const poly of edges) for (let k = 0, m = poly.length - 1; k < poly.length; m = k++) d = Math.min(d, segDist(p, poly[m], poly[k]));
    // prefer the middle a little, so names sit centred in plain rooms
    d -= 0.02 * Math.hypot(p[0] - (x0 + x1) / 2, p[1] - (y0 + y1) / 2);
    if (d > bd) { bd = d; best = p; }
  }
  return best;
}

// The smallest room containing point p.
export function roomFaceAt(faces, p) {
  return faces.rooms.filter((f) => insideFace(p, f)).sort((x, y) => x.area - y.area)[0] || null;
}

// Match the rooms found to the floor's rooms (by the walls around them, or
// else by where they were), so names and looks carry over; areas newly
// closed in become new rooms. Sets floor.rooms and returns the faces, each
// with its room id.
export function syncRooms(floor, defaultFloor = 'stone') {
  const faces = computeFaces(floor);
  const old = floor.rooms;
  const taken = new Map(); // face -> room
  const used = new Set();
  const pairs = [];
  for (const f of faces.rooms) for (const r of old) {
    if (!r.walls?.length) continue;
    const inter = r.walls.filter((id) => f.walls.has(id)).length;
    const j = inter / (r.walls.length + f.walls.size - inter);
    if (j >= 0.25) pairs.push([j, f, r]);
  }
  pairs.sort((x, y) => y[0] - x[0]);
  for (const [, f, r] of pairs) if (!taken.has(f) && !used.has(r)) { taken.set(f, r); used.add(r); }
  for (const r of old) {
    if (used.has(r) || !r.at) continue;
    const f = roomFaceAt({ rooms: faces.rooms.filter((x) => !taken.has(x)) }, r.at);
    if (f) { taken.set(f, r); used.add(r); }
  }
  const names = new Set(old.map((r) => r.name));
  let n = 1;
  const rooms = [];
  for (const f of faces.rooms) {
    let r = taken.get(f);
    if (!r) {
      while (names.has(`Room ${n}`)) n++;
      r = { id: uid(), name: `Room ${n}`, floor: defaultFloor, ...(floor.dock ? { open: true } : {}) }; // (a deck, under the sky)
      names.add(r.name);
    }
    r.walls = [...f.walls];
    r.at = [Math.round(f.label[0] * 1000) / 1000, Math.round(f.label[1] * 1000) / 1000];
    f.roomId = r.id;
    rooms.push(r);
  }
  floor.rooms = rooms;
  return faces;
}

// ── making walls ──
export function addNode(floor, x, y) {
  const n = { id: uid(), x, y };
  floor.nodes.push(n);
  return n;
}
export function addWall(floor, p, q, { c = null, style = DEFAULT_WALL_STYLE } = {}) {
  if (Math.hypot(p[0] - q[0], p[1] - q[1]) < NODE_EPS) return null;
  const a = addNode(floor, p[0], p[1]), b = addNode(floor, q[0], q[1]);
  const w = { id: uid(), a: a.id, b: b.id, c, style: { ...style } };
  floor.walls.push(w);
  return w;
}
export function addRect(floor, x0, y0, x1, y1, style) {
  const [l, r] = [Math.min(x0, x1), Math.max(x0, x1)], [t, b] = [Math.min(y0, y1), Math.max(y0, y1)];
  if (r - l < NODE_EPS || b - t < NODE_EPS) return;
  const pts = [[l, t], [r, t], [r, b], [l, b]];
  for (let i = 0; i < 4; i++) addWall(floor, pts[i], pts[(i + 1) % 4], { style });
}
// A round room in eight curved walls (each a close match to an arc). The
// middle of each wall faces one of the eight compass directions (N, NE, E…),
// so doors snapped to a wall's middle face straight out that way.
export function addRound(floor, cx, cy, rx, ry, style) {
  if (rx < NODE_EPS || ry < NODE_EPS) return;
  const k = 1 / Math.cos(Math.PI / 8);
  const pt = (a, s = 1) => [cx + Math.cos(a) * rx * s, cy + Math.sin(a) * ry * s];
  for (let i = 0; i < 8; i++) {
    const a0 = (i * Math.PI) / 4 - Math.PI / 8, a1 = a0 + Math.PI / 4;
    addWall(floor, pt(a0), pt(a1), { c: pt((a0 + a1) / 2, k), style });
  }
}

// A cave chamber in the box: an irregular ring of gently curved walls
// (a different shape each time).
export function addCave(floor, x0, y0, x1, y1, style) {
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, rx = Math.abs(x1 - x0) / 2, ry = Math.abs(y1 - y0) / 2;
  if (rx < 0.5 || ry < 0.5) return;
  const n = Math.max(8, Math.min(18, Math.round((rx + ry) * 1.2)));
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + (Math.random() - 0.5) * (Math.PI / n) * 0.8;
    const k = 0.72 + Math.random() * 0.28;
    pts.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]);
  }
  for (let i = 0; i < n; i++) {
    const p = pts[i], q = pts[(i + 1) % n];
    const mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2;
    const ox = mx - cx, oy = my - cy, L = Math.hypot(ox, oy) || 1;
    const bulge = (Math.random() * 0.6 - 0.15) * Math.hypot(q[0] - p[0], q[1] - p[1]) * 0.35;
    addWall(floor, p, q, { c: [mx + (ox / L) * bulge, my + (oy / L) * bulge], style });
  }
}

// A ship's hull in the box: a flat stern and two curved sides meeting at the
// bow, pointing along the box's longer side (right, or up).
export function hullSpec(x0, y0, x1, y1) {
  const l = Math.min(x0, x1), r = Math.max(x0, x1), t = Math.min(y0, y1), b = Math.max(y0, y1);
  const w = r - l, h = b - t;
  if (w >= h) {
    const s0 = [l, t + h * 0.15], s1 = [l, b - h * 0.15], bow = [r, (t + b) / 2];
    return { stern: [s0, s1], sides: [[s1, bow, [l + w * 0.62, b + h * 0.18]], [bow, s0, [l + w * 0.62, t - h * 0.18]]] };
  }
  const s0 = [l + w * 0.15, b], s1 = [r - w * 0.15, b], bow = [(l + r) / 2, t];
  return { stern: [s0, s1], sides: [[s1, bow, [r + w * 0.18, t + h * 0.38]], [bow, s0, [l - w * 0.18, t + h * 0.38]]] };
}
export function addHull(floor, x0, y0, x1, y1, style) {
  if (Math.abs(x1 - x0) < 1 || Math.abs(y1 - y0) < 1) return;
  const spec = hullSpec(x0, y0, x1, y1);
  addWall(floor, spec.stern[0], spec.stern[1], { style });
  for (const [p, q, c] of spec.sides) addWall(floor, p, q, { c, style });
}

// The control point that bends a wall through point m at its middle.
export function bendThrough(a, b, m) {
  return [2 * m[0] - (a.x + b.x) / 2, 2 * m[1] - (a.y + b.y) / 2];
}

export function deleteWalls(floor, ids) {
  const gone = new Set(ids);
  floor.walls = floor.walls.filter((w) => !gone.has(w.id));
  const used = new Set(floor.walls.flatMap((w) => [w.a, w.b]));
  floor.nodes = floor.nodes.filter((n) => used.has(n.id));
}

// Delete a room: the walls only it uses (walls shared with another room stay).
export function deleteRoomWalls(floor, room, faces) {
  const others = new Set();
  for (const f of faces.rooms) if (f.roomId !== room.id) for (const id of f.walls) others.add(id);
  deleteWalls(floor, room.walls.filter((id) => !others.has(id)));
}

// Move nodes (and the bends of walls whose both ends move) by dx, dy.
export function moveNodes(floor, ids, dx, dy) {
  const set = new Set(ids);
  for (const n of floor.nodes) if (set.has(n.id)) { n.x += dx; n.y += dy; }
  for (const w of floor.walls) {
    if (!w.c) continue;
    const ma = set.has(w.a), mb = set.has(w.b);
    if (ma && mb) w.c = [w.c[0] + dx, w.c[1] + dy];
    else if (ma || mb) w.c = [w.c[0] + dx / 2, w.c[1] + dy / 2];
  }
}
export const roomNodeIds = (floor, room) => {
  const ws = new Set(room.walls);
  return [...new Set(floor.walls.filter((w) => ws.has(w.id)).flatMap((w) => [w.a, w.b]))];
};