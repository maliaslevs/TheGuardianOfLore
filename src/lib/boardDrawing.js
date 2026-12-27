// Drawings on boards: freehand pen and highlighter strokes and shapes (line,
// arrow, box, circle). Each one is a board card of kind 'drawing' whose
// drawing_data is JSON: { tool, points: [[x, y], …], color, width }.
// Points are relative to the card's x/y (its top-left), in board units.
// color 'auto' follows the board's text colour, so drawings suit its theme.

export const DRAW_TOOLS = ['pen', 'highlighter', 'line', 'arrow', 'rect', 'ellipse'];
export const DRAW_COLORS = ['auto', '#ef4444', '#f97316', '#eab308', '#22c55e', '#06b6d4', '#3b82f6', '#8b5cf6', '#ec4899', '#ffffff', '#111827'];
export const DRAW_WIDTHS = [['Thin', 2], ['Medium', 4], ['Thick', 8]];

export const parseDrawing = (s) => {
  try {
    const d = typeof s === 'string' ? JSON.parse(s) : s;
    return d && Array.isArray(d.points) ? d : null;
  } catch { return null; }
};
export const strokeColor = (c) => (!c || c === 'auto' ? 'hsl(var(--foreground))' : c);
export const strokeWidth = (d) => (d.tool === 'highlighter' ? d.width * 4 : d.width);

// Drops points that add nothing (Ramer–Douglas–Peucker), so strokes stay light.
export function simplify(points, tolerance = 0.8) {
  if (points.length < 3) return points;
  const sq = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2;
  const segDist = (p, a, b) => {
    const l = sq(a, b);
    if (!l) return sq(p, a);
    let t = ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / l;
    t = Math.max(0, Math.min(1, t));
    return sq(p, [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]);
  };
  const keep = new Array(points.length).fill(false);
  keep[0] = keep[points.length - 1] = true;
  const stack = [[0, points.length - 1]];
  const tol = tolerance * tolerance;
  while (stack.length) {
    const [s, e] = stack.pop();
    let best = 0, at = -1;
    for (let i = s + 1; i < e; i++) { const d = segDist(points[i], points[s], points[e]); if (d > best) { best = d; at = i; } }
    if (at >= 0 && best > tol) { keep[at] = true; stack.push([s, at], [at, e]); }
  }
  return points.filter((_, i) => keep[i]);
}

// Smooth SVG path through freehand points.
export function smoothPath(pts) {
  if (!pts.length) return '';
  if (pts.length === 1) return `M ${pts[0][0]} ${pts[0][1]} l 0.01 0`;
  let d = `M ${pts[0][0]} ${pts[0][1]}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2;
    d += ` Q ${pts[i][0]} ${pts[i][1]} ${mx} ${my}`;
  }
  const last = pts[pts.length - 1];
  return `${d} L ${last[0]} ${last[1]}`;
}

// SVG path for any drawing (shapes use their first and last point).
export function drawingPath(d) {
  const pts = d.points;
  if (d.tool === 'pen' || d.tool === 'highlighter') return smoothPath(pts);
  const [a, b] = [pts[0], pts[pts.length - 1]];
  if (!a || !b) return '';
  if (d.tool === 'line') return `M ${a[0]} ${a[1]} L ${b[0]} ${b[1]}`;
  if (d.tool === 'arrow') {
    const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
    const head = Math.max(10, d.width * 3.5);
    const l = [b[0] - head * Math.cos(ang - 0.45), b[1] - head * Math.sin(ang - 0.45)];
    const r = [b[0] - head * Math.cos(ang + 0.45), b[1] - head * Math.sin(ang + 0.45)];
    return `M ${a[0]} ${a[1]} L ${b[0]} ${b[1]} M ${l[0]} ${l[1]} L ${b[0]} ${b[1]} L ${r[0]} ${r[1]}`;
  }
  const x = Math.min(a[0], b[0]), y = Math.min(a[1], b[1]), w = Math.abs(b[0] - a[0]), h = Math.abs(b[1] - a[1]);
  if (d.tool === 'rect') return `M ${x} ${y} h ${w} v ${h} h ${-w} Z`;
  const rx = w / 2, ry = h / 2, cx = x + rx, cy = y + ry;
  return `M ${cx - rx} ${cy} a ${rx} ${ry} 0 1 0 ${2 * rx} 0 a ${rx} ${ry} 0 1 0 ${-2 * rx} 0 Z`;
}

export function bounds(points) {
  const xs = points.map((p) => p[0]), ys = points.map((p) => p[1]);
  return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
}

// The points a drawing's outline passes through (for hit-testing).
function outline(d) {
  const pts = d.points;
  if (d.tool === 'pen' || d.tool === 'highlighter' || d.tool === 'line' || d.tool === 'arrow') return d.tool === 'line' || d.tool === 'arrow' ? [pts[0], pts[pts.length - 1]] : pts;
  const [a, b] = [pts[0], pts[pts.length - 1]];
  const x0 = Math.min(a[0], b[0]), y0 = Math.min(a[1], b[1]), x1 = Math.max(a[0], b[0]), y1 = Math.max(a[1], b[1]);
  if (d.tool === 'rect') return [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]];
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, rx = (x1 - x0) / 2, ry = (y1 - y0) / 2;
  return Array.from({ length: 49 }, (_, i) => [cx + rx * Math.cos((i / 48) * Math.PI * 2), cy + ry * Math.sin((i / 48) * Math.PI * 2)]);
}

// Is a board point (x, y) within `tol` of the drawing card's line?
export function hitsDrawing(card, x, y, tol) {
  const d = parseDrawing(card.drawing_data);
  if (!d) return false;
  const lx = x - (card.x || 0), ly = y - (card.y || 0);
  const pts = outline(d);
  const t = tol + strokeWidth(d) / 2;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[i + 1] || a;
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const l = dx * dx + dy * dy;
    let u = l ? ((lx - a[0]) * dx + (ly - a[1]) * dy) / l : 0;
    u = Math.max(0, Math.min(1, u));
    if (Math.hypot(lx - (a[0] + u * dx), ly - (a[1] + u * dy)) <= t) return true;
  }
  return false;
}
