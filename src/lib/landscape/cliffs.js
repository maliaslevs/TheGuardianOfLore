// Cliffs carved with the Cliff brush. A square of the land's grid is miles wide, so by itself a drop would be
// smeared into a slope. The line of each cliff is kept as well, and near it the height is read a little further off,
// on whichever side of the line a spot lies: the ground runs level up to the edge and falls sheer, however close by.
//   lines: [[x, y, x, y, …], …] in map units
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const soft = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; };
export const goodCliff = (l) => Array.isArray(l) && l.length >= 4 && l.length % 2 === 0 && l.every(Number.isFinite);

// → (x, y, out) => whether the height there is to be read at `out` instead (out[2]: how far it is from the rock face; out[3], out[4]: the same spot across it). wide: how far from the line it matters
export function cliffWarp(lines, wide) {
  const by = new Map(), B = Math.max(1, wide), put = (key, q) => { if (!by.has(key)) by.set(key, []); by.get(key).push(q); };
  for (const l of lines || []) {
    let all = 0; const n = l.length / 2, at = [0]; for (let i = 1; i < n; i++) at.push((all += Math.hypot(l[i * 2] - l[i * 2 - 2], l[i * 2 + 1] - l[i * 2 - 1]))); if (!all) continue;
    const ring = n > 3 && Math.hypot(l[0] - l[n * 2 - 2], l[1] - l[n * 2 - 1]) < wide * 1.5, ease = ring ? 0 : Math.min(all * 0.3, wide * 3); // a cliff dies away at its ends
    for (let i = 1; i < n; i++) {
      const ax = l[i * 2 - 2], ay = l[i * 2 - 1], bx = l[i * 2], by1 = l[i * 2 + 1], q = { ax, ay, dx: bx - ax, dy: by1 - ay, len: at[i] - at[i - 1], from: at[i - 1], all, ease }; if (!q.len) continue;
      for (let v = Math.floor((Math.min(ay, by1) - wide) / B); v <= Math.floor((Math.max(ay, by1) + wide) / B); v++) for (let u = Math.floor((Math.min(ax, bx) - wide) / B); u <= Math.floor((Math.max(ax, bx) + wide) / B); u++) put(u * 65536 + v, q);
    }
  }
  if (!by.size) return null;
  return (x, y, out, least = 0) => { // least: the smallest bays worth drawing
    const here = by.get(Math.floor(x / B) * 65536 + Math.floor(y / B)); if (!here) return false;
    let best = wide * wide, q = null, t = 0, side = 0;
    for (const s of here) {
      const k = Math.max(0, Math.min(1, ((x - s.ax) * s.dx + (y - s.ay) * s.dy) / (s.len * s.len))), ex = x - s.ax - s.dx * k, ey = y - s.ay - s.dy * k, d = ex * ex + ey * ey, a = (s.dx * (y - s.ay) - s.dy * (x - s.ax)) / s.len;
      if (d < best - 1e-9 || (q && d < best + 1e-9 && Math.abs(a) > Math.abs(side))) { best = d; q = s; t = k; side = a; } // (at a bend two pieces are as near: the one it lies more squarely beside tells its side)
    }
    if (!q) return false;
    const d = Math.sqrt(best), run = q.from + t * q.len, hold = q.ease ? Math.min(1, Math.min(run, q.all - run) / q.ease) : 1; if (hold <= 0) return false;
    const px = q.ax + q.dx * t, py = q.ay + q.dy * t; let nx = -q.dy / q.len, ny = q.dx / q.len, s = side < 0 ? -d : d; if (d > 1e-6) { nx = (x - px) / s; ny = (y - py) / s; }
    let ragged = 0; for (let o = 0, l = wide * 1.1, a = 0.24; o < 6 && l > least; o++, l /= 2.7, a /= 2.2) ragged += (soft(x / l + 17 * o, y / l + 5) - 0.5) * a; // bays and corners, down to the size of a boulder
    const away = d / wide; s = s / wide + ragged * hold * (1 - away) * 2 * (1 - away);
    const foot = Math.max(0.022, Math.min(0.3, (least * 0.12) / wide)), // from afar the face is as thick as the ground's own mesh, or it would show gaps where the two cross
       face = Math.max(-1, Math.min(1, s / foot)), to = wide * (away + (1 - away) * hold), at = (Math.abs(face) < 1 ? face : Math.sign(s)) * to;
    out[0] = px + nx * at; out[1] = py + ny * at; out[2] = Math.max(0, Math.abs(s) - foot) * wide; out[3] = px - nx * (at < 0 ? -to : to); out[4] = py - ny * (at < 0 ? -to : to); return true;
  };
}

const boxes = new WeakMap(), boxOf = (l) => { let b = boxes.get(l); if (!b) { b = [Infinity, Infinity, -Infinity, -Infinity]; for (let i = 0; i < l.length; i += 2) { b[0] = Math.min(b[0], l[i]); b[1] = Math.min(b[1], l[i + 1]); b[2] = Math.max(b[2], l[i]); b[3] = Math.max(b[3], l[i + 1]); } boxes.set(l, b); } return b; };
// Lines without what lies within `r` of the piece of a stroke from (x0, y0) to (x1, y1)
export function cutCliffs(lines, x0, y0, x1, y1, r) {
  const dx = x1 - x0, dy = y1 - y0, l2 = dx * dx + dy * dy, near = (x, y) => { const t = l2 ? Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / l2)) : 0; return (x - x0 - dx * t) ** 2 + (y - y0 - dy * t) ** 2 < r * r; };
  let hit = false; const out = [];
  for (const l of lines) { const b = boxOf(l); if (b[0] > Math.max(x0, x1) + r || b[2] < Math.min(x0, x1) - r || b[1] > Math.max(y0, y1) + r || b[3] < Math.min(y0, y1) - r) { out.push(l); continue; } let part = []; for (let i = 0; i < l.length; i += 2) { if (near(l[i], l[i + 1])) { hit = true; if (part.length >= 4) out.push(part); part = []; } else part.push(l[i], l[i + 1]); } if (part.length >= 4) out.push(part.length === l.length ? l : part); }
  return hit ? out : lines;
}

// Lines with a new one added. It takes the place of older cliffs it runs over (two side by side would fight over the
// ground between them), and where it carries on from the end of one, the two become one cliff.
export function addCliff(lines, line, r) {
  let rest = lines, l = line; for (let i = 2; i < line.length; i += 2) rest = cutCliffs(rest, line[i - 2], line[i - 1], line[i], line[i + 1], r);
  const back = (a) => { const o = []; for (let i = a.length - 2; i >= 0; i -= 2) o.push(a[i], a[i + 1]); return o; };
  for (let end = 0; end < 2; end++) { // its start, then (turned round) its other end
    const [x, y] = l, k = Math.min(l.length - 2, 6), dx = l[k] - x, dy = l[k + 1] - y; let best = r * 1.8, take = null;
    for (const o of rest) for (const p of [o, back(o)]) { const n = p.length, ex = x - p[n - 2], ey = y - p[n - 1], d = Math.hypot(ex, ey); if (d < best && ex * dx + ey * dy >= 0 && (p[n - 2] - p[n - 4]) * dx + (p[n - 1] - p[n - 3]) * dy > 0) { best = d; take = [o, p]; } }
    if (take) { rest = rest.filter((o) => o !== take[0]); l = [...take[1], ...l]; } l = back(l);
  }
  return [...rest, l];
}

// Lines with the edges of new terraces added: these lie side by side, so only the older ones give way.
export const addTerraces = (lines, edges, r) => { let rest = lines; for (const l of edges) for (let i = 2; i < l.length; i += 2) rest = cutCliffs(rest, l[i - 2], l[i - 1], l[i], l[i + 1], r); if (!edges.length) return lines; const had = new Set(lines), long = (l) => { let d = 0; for (let i = 2; i < l.length; i += 2) d += Math.hypot(l[i] - l[i - 2], l[i + 1] - l[i - 1]); return d; }; return [...rest.filter((l) => had.has(l) || long(l) > r * 2), ...edges]; }; // (no crumbs)
