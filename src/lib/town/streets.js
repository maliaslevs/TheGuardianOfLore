// Streets of a town map. Each keeps its corners, so it can be reshaped at any time:
//   { id, p: [[x, y] …], w: width in map units, t: texture, c: 1 when curved, n: how many brush strokes lie beneath it, name }
export const STREET_KINDS = [
  { key: 'path', label: 'Footpath', w: 6, t: 'dirt' },
  { key: 'lane', label: 'Lane', w: 12, t: 'dirt' },
  { key: 'street', label: 'Street', w: 20, t: 'cobble' },
  { key: 'main', label: 'High street', w: 32, t: 'cobble' },
];
export const STREET_WIDTHS = [4, 60];
const ok = (s) => s && Array.isArray(s.p) && s.p.length > 1 && s.p.every((q) => Array.isArray(q) && q.length === 2 && q.every(Number.isFinite)) && s.w > 0;
export const streetsOf = (doc) => (Array.isArray(doc?.streets) ? doc.streets.filter(ok) : []);

// its middle line, bends rounded off (it still runs through every corner)
export function streetLine({ p, c }) {
  if (!c || p.length < 3) return p.map((q) => [...q]); const out = [[...p[0]]];
  for (let i = 0; i + 1 < p.length; i++) {
    const b = p[i], d = p[i + 1], a = p[i - 1] || [2 * b[0] - d[0], 2 * b[1] - d[1]], e = p[i + 2] || [2 * d[0] - b[0], 2 * d[1] - b[1]], l = Math.hypot(d[0] - b[0], d[1] - b[1]), n = Math.max(1, Math.min(40, Math.ceil(l / 8)));
    // (a long neighbour must not throw a short stretch into a loop)
    const pull = (u, v, w) => { const len = Math.hypot(w[0] - u[0], w[1] - u[1]) || 1, k = Math.min(0.5, l / len); return [(w[0] - u[0]) * k, (w[1] - u[1]) * k]; }, m0 = pull(a, b, d), m1 = pull(b, d, e);
    for (let k = 1; k <= n; k++) { const t = k / n, t2 = t * t, t3 = t2 * t; out.push([0, 1].map((j) => (2 * t3 - 3 * t2 + 1) * b[j] + (t3 - 2 * t2 + t) * m0[j] + (3 * t2 - 2 * t3) * d[j] + (t3 - t2) * m1[j])); }
  }
  return out;
}
// the nearest spot on a line: { d, x, y }
export function nearestOn(line, x, y) {
  let best = { d: Infinity, x, y };
  for (let i = 1; i < line.length; i++) { const [ax, ay] = line[i - 1], dx = line[i][0] - ax, dy = line[i][1] - ay, k = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))), u = ax + dx * k, v = ay + dy * k, d = Math.hypot(x - u, y - v); if (d < best.d) best = { d, x: u, y: v }; }
  return best;
}
export const streetAt = (doc, x, y, more = 4) => { let hit = null, least = Infinity; for (const s of streetsOf(doc)) { const { d } = nearestOn(streetLine(s), x, y); if (d < s.w / 2 + more && d < least) { least = d; hit = s; } } return hit; };

// Everything painted on the ground, in the order it was laid: brush strokes and streets.
export function groundStrokes(doc) {
  const list = streetsOf(doc); if (!list.length) return doc.strokes; const out = [], lay = (i) => list.forEach((s) => { if (Math.min(s.n ?? 0, doc.strokes.length) === i) out.push({ t: s.t, s: s.w, h: s.h ?? 0.82, p: streetLine(s).flat() }); });
  for (let i = 0; i <= doc.strokes.length; i++) { lay(i); if (i < doc.strokes.length) out.push(doc.strokes[i]); } return out;
}

// Their names, written along them on the flat map.
export function drawStreetNames(ctx, doc, { ink = '#3a2a1a', halo = 'rgba(255,246,226,0.85)' } = {}) {
  for (const s of streetsOf(doc)) {
    if (!s.name) continue; const line = streetLine(s), lens = line.map((q, i) => (i ? Math.hypot(q[0] - line[i - 1][0], q[1] - line[i - 1][1]) : 0)), half = lens.reduce((a, b) => a + b, 0) / 2; let at = 0, i = 1; while (i < line.length - 1 && at + lens[i] < half) at += lens[i++];
    const a = line[i - 1], b = line[i], k = lens[i] ? (half - at) / lens[i] : 0; let turn = Math.atan2(b[1] - a[1], b[0] - a[0]); if (Math.abs(turn) > Math.PI / 2) turn += Math.PI;
    ctx.save(); ctx.translate(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k); ctx.rotate(turn); ctx.font = `italic 600 ${Math.max(9, Math.min(16, s.w * 0.62))}px Georgia, serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineWidth = 3; ctx.lineJoin = 'round'; ctx.strokeStyle = halo; ctx.strokeText(s.name, 0, 0); ctx.fillStyle = ink; ctx.fillText(s.name, 0, 0); ctx.restore();
  }
}
