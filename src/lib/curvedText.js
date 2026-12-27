// Text that follows a line: helpers shared by the flat maps (SVG textPath) and
// the globe (drawn letter by letter onto a canvas).

// A path should read left to right, or its text comes out upside down.
export function readable(pts) {
  if (!pts || pts.length < 2) return pts || [];
  return pts[0][0] > pts[pts.length - 1][0] ? [...pts].reverse() : pts;
}

// Smooth SVG path through points (corners rounded with quadratic curves).
export function smoothD(p) {
  if (!p || p.length < 2) return '';
  if (p.length === 2) return `M${p[0][0]},${p[0][1]}L${p[1][0]},${p[1][1]}`;
  let d = `M${p[0][0]},${p[0][1]}`;
  for (let i = 1; i < p.length - 1; i++) {
    const mx = (p[i][0] + p[i + 1][0]) / 2, my = (p[i][1] + p[i + 1][1]) / 2;
    d += `Q${p[i][0]},${p[i][1]} ${mx},${my}`;
  }
  const l = p[p.length - 1];
  return `${d}L${l[0]},${l[1]}`;
}

// Points along a gentle arc centred on (x, y): `width` long, bent by `curve`
// (-1..1; positive bows upward like a smile turned over, as on old maps),
// turned by `rotation` degrees.
export function arcPoints(x, y, width, curve = 0, rotation = 0, n = 32) {
  const half = width / 2;
  const sag = curve * width * 0.35;
  const rad = (rotation * Math.PI) / 180, c = Math.cos(rad), s = Math.sin(rad);
  const out = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const lx = -half + width * t;
    const ly = -sag * (1 - (2 * t - 1) ** 2); // parabola through both ends
    out.push([x + lx * c - ly * s, y + lx * s + ly * c]);
  }
  return out;
}

export const pathLength = (pts) => {
  let d = 0;
  for (let i = 1; i < pts.length; i++) d += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  return d;
};

// Rough text width, before the font is measured (used to size arcs).
export const estimateWidth = (text, size, spacing = 0) => (text || '').length * size * (0.58 + spacing);

export const applyCase = (text, mode) => {
  const t = text || '';
  if (mode === 'upper') return t.toUpperCase();
  if (mode === 'title') return t.toLowerCase().replace(/(^|[\s'-])(\p{L})/gu, (m, a, b) => a + b.toUpperCase());
  return t;
};

// Draws text letter by letter along `pts` on a canvas, centred on the path.
// `xScale(y)` widens letters at a given canvas row (the globe stretches
// rows toward the poles, so letters are pre-widened to look right there).
export function drawTextAlongPath(ctx, text, pts, { font, size, color, halo = null, haloWidth = 0, spacing = 0, opacity = 1, xScale = null, italic = false }) {
  if (!text || !pts || pts.length < 2) return;
  ctx.save();
  ctx.font = `${italic ? 'italic ' : ''}${size}px ${font}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.globalAlpha = opacity;
  const chars = [...text];
  const widths = chars.map((ch) => ctx.measureText(ch).width + spacing * size);
  const total = widths.reduce((a, b) => a + b, 0);
  // cumulative distances along the path
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const len = cum[cum.length - 1];
  const at = (d) => {
    const dd = Math.max(0, Math.min(len, d));
    let i = 1;
    while (i < cum.length - 1 && cum[i] < dd) i++;
    const a = pts[i - 1], b = pts[i];
    const seg = cum[i] - cum[i - 1] || 1;
    const t = (dd - cum[i - 1]) / seg;
    return { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, ang: Math.atan2(b[1] - a[1], b[0] - a[0]) };
  };
  let d = (len - total) / 2;
  const place = [];
  chars.forEach((ch, i) => {
    const mid = d + widths[i] / 2;
    place.push({ ch, ...at(mid) });
    d += widths[i];
  });
  const draw = (stroke) => {
    for (const p of place) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.ang);
      if (xScale) ctx.scale(xScale(p.y), 1);
      if (stroke) ctx.strokeText(p.ch, 0, 0); else ctx.fillText(p.ch, 0, 0);
      ctx.restore();
    }
  };
  if (halo && haloWidth > 0) {
    ctx.strokeStyle = halo;
    ctx.lineWidth = haloWidth;
    ctx.lineJoin = 'round';
    draw(true);
  }
  ctx.fillStyle = color;
  draw(false);
  ctx.restore();
}

// ---------- smooth editable lines ----------
// Catmull-Rom spline: a smooth curve that passes through every control point,
// so dragging a point bends the line exactly where you'd expect.

// Dense points along the curve (for canvas drawing and length).
export function splinePoints(pts, segs = 14) {
  if (!pts || pts.length < 3) return pts || [];
  const out = [pts[0]];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
    for (let s = 1; s <= segs; s++) {
      const t = s / segs, t2 = t * t, t3 = t2 * t;
      const f = (a, b, c, d) => 0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  return out;
}

// The same curve as an SVG path (cubic Béziers through every point).
export function splineD(pts) {
  if (!pts || pts.length < 2) return '';
  if (pts.length === 2) return `M${pts[0][0]},${pts[0][1]}L${pts[1][0]},${pts[1][1]}`;
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${c1[0]},${c1[1]} ${c2[0]},${c2[1]} ${p2[0]},${p2[1]}`;
  }
  return d;
}

// Control points for a label that has no line of its own yet: its arc, as 5 points.
export const arcControls = (x, y, width, curve, rotation) => arcPoints(x, y, width, curve, rotation, 4);
