import { ornamentOf } from './settings';

// The drawn decoration of a book: borders, ornaments, the frames of titles and
// first letters, and what paper looks like. All plain lines and shapes in one
// colour, so they stay sharp in print. Nothing here moves text.

const TAU = Math.PI * 2;

function leaf(ctx, x, y, angle, len) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
  ctx.beginPath(); ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(len * 0.5, -len * 0.42, len, 0);
  ctx.quadraticCurveTo(len * 0.5, len * 0.42, 0, 0);
  ctx.fill(); ctx.restore();
}
function star(ctx, x, y, r) {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU - Math.PI / 2, q = i % 2 ? r * 0.38 : r; ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
  ctx.closePath(); ctx.fill();
}
// Runs `draw` at each corner, turned so that +x and +y always point into the page.
function corners(ctx, x, y, w, h, draw) {
  for (const [cx, cy, sx, sy] of [[x, y, 1, 1], [x + w, y, -1, 1], [x + w, y + h, -1, -1], [x, y + h, 1, -1]]) {
    ctx.save(); ctx.translate(cx, cy); ctx.scale(sx, sy); draw(); ctx.restore();
  }
}

export function drawBorder(ctx, kind, W, H, inset, colour, weight = 1) {
  if (!kind) return;
  const x = inset, y = inset, w = W - inset * 2, h = H - inset * 2;
  if (w < 60 || h < 60) return;
  ctx.save();
  ctx.strokeStyle = colour; ctx.fillStyle = colour; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const u = Math.min(w, h) / 100;
  ctx.lineWidth = 1.2 * weight;
  if (kind === 'line') ctx.strokeRect(x, y, w, h);
  if (kind === 'double') { ctx.lineWidth = 2 * weight; ctx.strokeRect(x, y, w, h); ctx.lineWidth = 0.8 * weight; ctx.strokeRect(x + 6, y + 6, w - 12, h - 12); }
  if (kind === 'corners') {
    ctx.lineWidth = 1.6 * weight;
    corners(ctx, x, y, w, h, () => {
      ctx.beginPath(); ctx.moveTo(0, u * 14); ctx.lineTo(0, 0); ctx.lineTo(u * 14, 0); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(u * 1.6, u * 9); ctx.lineTo(u * 1.6, u * 1.6); ctx.lineTo(u * 9, u * 1.6); ctx.stroke();
      ctx.beginPath(); ctx.arc(u * 3.6, u * 3.6, u * 0.6, 0, TAU); ctx.fill();
    });
  }
  if (kind === 'deco') {
    const s = u * 4;
    ctx.lineWidth = 1.4 * weight;
    for (const [d, lw] of [[0, 1.6], [5, 0.8]]) {
      ctx.lineWidth = lw * weight;
      const a = x + d, b = y + d, c = x + w - d, e = y + h - d;
      ctx.beginPath();
      ctx.moveTo(a + s * 2, b); ctx.lineTo(c - s * 2, b); ctx.lineTo(c - s * 2, b + s); ctx.lineTo(c - s, b + s); ctx.lineTo(c - s, b + s * 2); ctx.lineTo(c, b + s * 2);
      ctx.lineTo(c, e - s * 2); ctx.lineTo(c - s, e - s * 2); ctx.lineTo(c - s, e - s); ctx.lineTo(c - s * 2, e - s); ctx.lineTo(c - s * 2, e);
      ctx.lineTo(a + s * 2, e); ctx.lineTo(a + s * 2, e - s); ctx.lineTo(a + s, e - s); ctx.lineTo(a + s, e - s * 2); ctx.lineTo(a, e - s * 2);
      ctx.lineTo(a, b + s * 2); ctx.lineTo(a + s, b + s * 2); ctx.lineTo(a + s, b + s); ctx.lineTo(a + s * 2, b + s); ctx.closePath(); ctx.stroke();
    }
  }
  if (kind === 'scroll') {
    const r = u * 13;
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.moveTo(x + w, y + r); ctx.lineTo(x + w, y + h - r);
    ctx.moveTo(x + w - r, y + h); ctx.lineTo(x + r, y + h); ctx.moveTo(x, y + h - r); ctx.lineTo(x, y + r); ctx.stroke();
    ctx.lineWidth = 1.5 * weight;
    const curl = () => {
      ctx.beginPath(); ctx.moveTo(r, 0);
      ctx.bezierCurveTo(r * 0.5, 0, r * 0.15, r * 0.2, r * 0.3, r * 0.5);
      ctx.bezierCurveTo(r * 0.42, r * 0.7, r * 0.68, r * 0.55, r * 0.58, r * 0.38);
      ctx.bezierCurveTo(r * 0.5, r * 0.27, r * 0.38, r * 0.36, r * 0.44, r * 0.45); ctx.stroke();
      leaf(ctx, r * 0.62, r * 0.05, 0.75, r * 0.28);
    };
    corners(ctx, x, y, w, h, () => {
      curl();
      ctx.save(); ctx.transform(0, 1, 1, 0, 0, 0); curl(); ctx.restore();
      ctx.beginPath(); ctx.arc(r * 0.12, r * 0.12, r * 0.05, 0, TAU); ctx.fill();
    });
  }
  if (kind === 'vine') {
    const amp = Math.min(6, inset * 0.18);
    const side = (x0, y0, len, ang) => {
      const n = Math.max(4, Math.round(len / 44)), seg = len / n;
      ctx.save(); ctx.translate(x0, y0); ctx.rotate(ang);
      ctx.beginPath(); ctx.moveTo(0, 0);
      for (let i = 0; i < n; i++) ctx.quadraticCurveTo((i + 0.5) * seg, (i % 2 ? 2 : -2) * amp, (i + 1) * seg, 0);
      ctx.stroke();
      for (let i = 0; i < n; i++) {
        const d = i % 2 ? 1 : -1;
        leaf(ctx, (i + 0.5) * seg, d * amp, d * 0.7, 11);
        leaf(ctx, (i + 0.42) * seg, d * amp * 0.9, -d * 0.9, 8);
      }
      ctx.restore();
    };
    side(x, y, w, 0); side(x + w, y, h, Math.PI / 2); side(x + w, y + h, w, Math.PI); side(x, y + h, h, -Math.PI / 2);
    corners(ctx, x, y, w, h, () => { for (const a of [0.2, 0.785, 1.37]) leaf(ctx, 0, 0, a, 15); ctx.beginPath(); ctx.arc(0, 0, 3, 0, TAU); ctx.fill(); });
  }
  if (kind === 'stars') {
    const along = (x0, y0, x1, y1) => {
      const len = Math.hypot(x1 - x0, y1 - y0), n = Math.max(2, Math.round(len / 34));
      for (let i = 1; i < n; i++) star(ctx, x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, i % 2 ? 1.7 : 3.4);
    };
    along(x, y, x + w, y); along(x + w, y, x + w, y + h); along(x + w, y + h, x, y + h); along(x, y + h, x, y);
    corners(ctx, x, y, w, h, () => star(ctx, 0, 0, 8));
  }
  // a repeated piece along each side, `len` long; the corners are left to `corner`
  const sides = (seg, draw, off = 0) => {
    for (const [x0, y0, len, ang] of [[x, y, w, 0], [x + w, y, h, Math.PI / 2], [x + w, y + h, w, Math.PI], [x, y + h, h, -Math.PI / 2]]) {
      const run = len - off * 2, n = Math.max(2, Math.round(run / seg)), s = run / n;
      ctx.save(); ctx.translate(x0, y0); ctx.rotate(ang); ctx.translate(off, 0);
      for (let i = 0; i < n; i++) draw(i * s, s, i, n);
      ctx.restore();
    }
  };
  if (kind === 'vintage') {
    const r = Math.min(w, h) * 0.2, bead = (bx, by, q) => { ctx.beginPath(); ctx.arc(bx, by, q, 0, TAU); ctx.fill(); }, line = (x0, y0, x1, y1) => { ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); };
    // top and bottom: twin lines to three beads
    for (const yy of [y, y + h]) {
      ctx.lineWidth = 0.7 * weight;
      for (const d of [-1.3, 1.3]) line(x + r, yy + d, x + w - r, yy + d);
      for (const d of [-1, 0, 1]) bead(x + w / 2 + d * u * 5, yy, u * 1.6);
    }
    // the sides: twin lines to a bead, then a single one through a star
    for (const xx of [x, x + w]) {
      const run = h / 2 - r, stop = r + run * 0.54;
      for (const [y0, d] of [[y, 1], [y + h, -1]]) {
        ctx.lineWidth = 0.7 * weight;
        for (const q of [-1.3, 1.3]) line(xx + q, y0 + d * r, xx + q, y0 + d * stop);
        bead(xx, y0 + d * stop, u * 1.05);
        line(xx, y0 + d * (stop + u * 3), xx, y + h / 2);
      }
      ctx.beginPath();
      for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU - Math.PI / 2, q = u * (i % 2 ? 1.5 : 4.2); ctx.lineTo(xx + Math.cos(a) * q, y + h / 2 + Math.sin(a) * q); }
      ctx.closePath(); ctx.fill();
    }
    corners(ctx, x, y, w, h, () => {
      ctx.scale(r, r);
      // a curl winding in to (cx, cy) from the angle a
      const curl = (cx, cy, q, a, turn) => { for (let i = 0; i <= 26; i++) { const f = i / 26, b = a + turn * f * TAU * 1.2, k = q * (1 - f * 0.86); ctx.lineTo(cx + Math.cos(b) * k, cy + Math.sin(b) * k); } };
      const half = () => {
        ctx.lineWidth = (1.5 * weight) / r;
        ctx.beginPath(); ctx.moveTo(0.66, 0.1); ctx.bezierCurveTo(0.76, 0.24, 0.98, 0.18, 1.0, 0.0); curl(0.92, -0.01, 0.08, 0.1, -1); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0.7, 0.14); ctx.bezierCurveTo(0.62, -0.03, 0.5, -0.07, 0.4, 0.0); ctx.bezierCurveTo(0.33, 0.06, 0.34, 0.2, 0.45, 0.2); curl(0.45, 0.12, 0.08, Math.PI / 2, -1); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0.4, 0.0); ctx.bezierCurveTo(0.3, 0.03, 0.2, 0.06, 0.14, 0.14); ctx.stroke();
        leaf(ctx, 0.66, 0.05, -0.55, 0.15); leaf(ctx, 0.7, 0.1, -0.2, 0.17);
        ctx.beginPath(); ctx.moveTo(0.55, -0.09); ctx.lineTo(0.585, -0.045); ctx.lineTo(0.55, 0); ctx.lineTo(0.515, -0.045); ctx.closePath(); ctx.fill();
        leaf(ctx, 0.3, 0.05, 0.9, 0.13);
      };
      half(); ctx.save(); ctx.transform(0, 1, 1, 0, 0, 0); half(); ctx.restore();
      ctx.save(); ctx.translate(0.2, 0.2); ctx.rotate(Math.PI / 4); ctx.fillRect(-0.03, -0.03, 0.06, 0.06); ctx.restore();
    });
  }
  if (kind === 'filigree') {
    const r = u * 20;
    ctx.lineWidth = 0.9 * weight;
    ctx.strokeRect(x + 5, y + 5, w - 10, h - 10);
    corners(ctx, x, y, w, h, () => {
      const half = () => {
        ctx.lineWidth = 1.5 * weight;
        ctx.beginPath(); ctx.moveTo(r * 0.1, r * 0.1); ctx.bezierCurveTo(r * 0.5, r * 0.02, r * 0.85, r * 0.12, r * 0.98, r * 0.3); ctx.bezierCurveTo(r * 1.02, r * 0.42, r * 0.84, r * 0.44, r * 0.84, r * 0.33); ctx.stroke();
        ctx.lineWidth = 1 * weight;
        ctx.beginPath(); ctx.moveTo(r * 0.34, r * 0.07); ctx.bezierCurveTo(r * 0.5, r * 0.2, r * 0.5, r * 0.38, r * 0.36, r * 0.4); ctx.bezierCurveTo(r * 0.26, r * 0.41, r * 0.27, r * 0.28, r * 0.35, r * 0.3); ctx.stroke();
        leaf(ctx, r * 0.6, r * 0.08, 0.75, r * 0.2); leaf(ctx, r * 0.72, r * 0.12, -0.35, r * 0.16); leaf(ctx, r * 0.98, r * 0.3, -0.5, r * 0.2);
      };
      half(); ctx.save(); ctx.transform(0, 1, 1, 0, 0, 0); half(); ctx.restore();
      star(ctx, r * 0.17, r * 0.17, r * 0.085);
    });
  }
  if (kind === 'rope') {
    const t = 3.6;
    ctx.lineWidth = 0.9 * weight;
    sides(9, (p, s) => { ctx.beginPath(); ctx.moveTo(p, t); ctx.bezierCurveTo(p + s * 0.3, t, p + s * 0.7, -t, p + s, -t); ctx.stroke(); ctx.beginPath(); ctx.moveTo(p, -t); ctx.lineTo(p + s, -t); ctx.moveTo(p, t); ctx.lineTo(p + s, t); ctx.stroke(); });
    ctx.lineWidth = 1.6 * weight;
    corners(ctx, x, y, w, h, () => { for (const q of [9, 5]) { ctx.beginPath(); ctx.arc(0, 0, q, 0, TAU); ctx.stroke(); } });
  }
  if (kind === 'knot') {
    const t = 5;
    ctx.lineWidth = 1.5 * weight;
    sides(22, (p, s) => {
      const wave = (d) => { ctx.beginPath(); ctx.moveTo(p, 0); ctx.bezierCurveTo(p + s * 0.18, d * t * 1.3, p + s * 0.32, d * t * 1.3, p + s * 0.5, 0); ctx.bezierCurveTo(p + s * 0.68, -d * t * 1.3, p + s * 0.82, -d * t * 1.3, p + s, 0); ctx.stroke(); };
      wave(1); wave(-1);
      ctx.beginPath(); ctx.arc(p + s * 0.25, 0, 1.2, 0, TAU); ctx.arc(p + s * 0.75, 0, 1.2, 0, TAU); ctx.fill();
    }, 11);
    corners(ctx, x, y, w, h, () => { ctx.beginPath(); for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2 + Math.PI / 4; ctx.moveTo(0, 0); ctx.bezierCurveTo(Math.cos(a - 0.7) * 17, Math.sin(a - 0.7) * 17, Math.cos(a + 0.7) * 17, Math.sin(a + 0.7) * 17, 0, 0); } ctx.stroke(); });
  }
  if (kind === 'key') {
    const t = 11;
    ctx.lineWidth = 1.4 * weight; ctx.lineCap = 'butt'; ctx.lineJoin = 'miter';
    sides(16, (p, s) => { ctx.beginPath(); ctx.moveTo(p, t); ctx.lineTo(p, 0); ctx.lineTo(p + s * 0.78, 0); ctx.lineTo(p + s * 0.78, t * 0.68); ctx.lineTo(p + s * 0.36, t * 0.68); ctx.lineTo(p + s * 0.36, t * 0.36); ctx.stroke(); ctx.beginPath(); ctx.moveTo(p, t); ctx.lineTo(p + s, t); ctx.stroke(); }, 14);
    corners(ctx, x, y, w, h, () => { ctx.strokeRect(0, 0, 11, 11); ctx.fillRect(3.5, 3.5, 4, 4); });
  }
  if (kind === 'waves') {
    ctx.lineWidth = 1.3 * weight;
    sides(20, (p, s) => { ctx.beginPath(); ctx.moveTo(p, 4); ctx.bezierCurveTo(p + s * 0.35, 4, p + s * 0.4, -5, p + s * 0.75, -4); ctx.bezierCurveTo(p + s * 0.98, -3, p + s * 0.86, 2, p + s * 0.7, 0); ctx.moveTo(p + s * 0.62, -3.6); ctx.bezierCurveTo(p + s * 0.6, 2, p + s * 0.8, 4, p + s, 4); ctx.stroke(); }, 10);
    corners(ctx, x, y, w, h, () => { ctx.beginPath(); ctx.arc(3, 3, 5, 0, TAU); ctx.stroke(); ctx.beginPath(); ctx.arc(3, 3, 1.8, 0, TAU); ctx.fill(); });
  }
  if (kind === 'thorns') {
    ctx.lineWidth = 1.5 * weight;
    sides(30, (p, s, i) => {
      const d = i % 2 ? 1 : -1;
      ctx.beginPath(); ctx.moveTo(p, 0); ctx.quadraticCurveTo(p + s / 2, d * 5, p + s, 0); ctx.stroke();
      for (const [f, k] of [[0.3, d], [0.62, -d]]) { ctx.beginPath(); ctx.moveTo(p + s * f - 2.4, d * 2); ctx.lineTo(p + s * f + 4.5, d * 2 + k * 7.5); ctx.lineTo(p + s * f + 2.6, d * 2); ctx.closePath(); ctx.fill(); }
    });
    corners(ctx, x, y, w, h, () => { for (const [q, lw] of [[7, 1.2], [4.2, 1], [1.8, 1]]) { ctx.lineWidth = lw * weight; ctx.beginPath(); ctx.arc(0, 0, q, 0.4 * q, 0.4 * q + TAU * 0.82); ctx.stroke(); } leaf(ctx, 6, 6, 0.785, 12); });
  }
  if (kind === 'dots') {
    sides(9, (p, s, i) => { ctx.beginPath(); ctx.arc(p + s / 2, 0, (i % 4 === 0 ? 2.3 : 1.1) * Math.sqrt(weight), 0, TAU); ctx.fill(); }, 6);
    corners(ctx, x, y, w, h, () => { ctx.beginPath(); ctx.arc(0, 0, 3.6, 0, TAU); ctx.fill(); });
  }
  ctx.restore();
}


const crescent = (ctx, x, r, d) => { ctx.beginPath(); ctx.arc(x, 0, r, -Math.PI / 2, Math.PI / 2, d < 0); ctx.quadraticCurveTo(x + d * r * 0.55, 0, x, -r); ctx.fill(); };

// A drawn ornament, h tall, with its middle at (cx, cy).
export function drawOrnament(ctx, id, cx, cy, h, colour) {
  const o = ornamentOf(id);
  if (!o?.em) return;
  const w = h * o.wide, half = w / 2;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = colour; ctx.fillStyle = colour; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(0.7, h * 0.05);
  const both = (draw) => { for (const d of [-1, 1]) { ctx.save(); ctx.scale(d, 1); draw(); ctx.restore(); } };
  const diamond = (x, r) => { ctx.beginPath(); ctx.moveTo(x - r, 0); ctx.lineTo(x, -r); ctx.lineTo(x + r, 0); ctx.lineTo(x, r); ctx.closePath(); ctx.fill(); };
  const taper = (x0, x1, t) => { ctx.beginPath(); ctx.moveTo(x0, -t); ctx.lineTo(x1, 0); ctx.lineTo(x0, t); ctx.closePath(); ctx.fill(); };
  if (id === 'rule') { diamond(0, h * 0.36); both(() => { taper(h * 0.8, half, h * 0.07); ctx.beginPath(); ctx.arc(h * 0.62, 0, h * 0.09, 0, TAU); ctx.fill(); }); }
  if (id === 'flourish') {
    diamond(0, h * 0.17);
    both(() => {
      ctx.beginPath(); ctx.moveTo(h * 0.3, 0);
      ctx.bezierCurveTo(h * 0.7, -h * 0.62, h * 1.35, -h * 0.5, h * 1.3, -h * 0.05);
      ctx.bezierCurveTo(h * 1.26, h * 0.26, h * 0.86, h * 0.2, h * 0.93, -h * 0.05); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(h * 0.62, -h * 0.29); ctx.bezierCurveTo(h * 1.2, h * 0.62, h * 1.9, h * 0.45, h * 2.3, h * 0.05); ctx.bezierCurveTo(h * 2.6, -h * 0.2, h * 3, -h * 0.12, half, 0); ctx.stroke();
      leaf(ctx, h * 1.85, h * 0.32, -0.95, h * 0.42); leaf(ctx, h * 2.3, h * 0.05, 0.5, h * 0.36);
    });
  }
  if (id === 'sprig') {
    ctx.beginPath(); ctx.arc(0, 0, h * 0.1, 0, TAU); ctx.fill();
    both(() => { ctx.beginPath(); ctx.moveTo(h * 0.2, 0); ctx.quadraticCurveTo(h * 1.5, -h * 0.28, half * 0.96, h * 0.05); ctx.stroke(); for (let i = 0; i < 6; i++) { const t = 0.12 + i * 0.145, x = h * 0.2 + (half * 0.96 - h * 0.2) * t, y = -h * 0.28 * 2 * t * (1 - t) + h * 0.05 * t * t, l = h * (0.5 - i * 0.04); leaf(ctx, x, y, -0.8, l); leaf(ctx, x + h * 0.1, y, 0.8, l); } leaf(ctx, half * 0.93, h * 0.04, 0.06, h * 0.32); });
  }
  if (id === 'waves') { for (const [y, n, a] of [[-h * 0.28, 5, 1], [h * 0.02, 4, 1], [h * 0.32, 3, 1]]) { const s = w / 6, x0 = (-n * s) / 2; ctx.beginPath(); ctx.moveTo(x0, y); for (let i = 0; i < n; i++) ctx.bezierCurveTo(x0 + (i + 0.33) * s, y - h * 0.26 * a, x0 + (i + 0.66) * s, y + h * 0.26 * a, x0 + (i + 1) * s, y); ctx.stroke(); } }
  if (id === 'moons') {
    const r = h * 0.4;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
    both(() => { crescent(ctx, h * 0.85, r * 0.82, -1); crescent(ctx, h * 1.55, r * 0.62, -1); star(ctx, h * 2.1, 0, r * 0.38); });
  }
  if (id === 'sun') { ctx.beginPath(); ctx.arc(0, 0, h * 0.2, 0, TAU); ctx.fill(); for (let i = 0; i < 16; i++) { ctx.save(); ctx.rotate((i / 16) * TAU); const l = i % 2 ? h * 0.38 : h * 0.5; ctx.beginPath(); ctx.moveTo(h * 0.25, -h * 0.032); ctx.lineTo(l, 0); ctx.lineTo(h * 0.25, h * 0.032); ctx.closePath(); ctx.fill(); ctx.restore(); } }
  if (id === 'compass') {
    for (const r of [0.36, 0.31]) { ctx.lineWidth = Math.max(0.6, h * 0.018); ctx.beginPath(); ctx.arc(0, 0, h * r, 0, TAU); ctx.stroke(); }
    for (let i = 0; i < 8; i++) { ctx.save(); ctx.rotate((i / 8) * TAU); const l = i % 2 ? h * 0.27 : h * 0.5, b = h * (i % 2 ? 0.045 : 0.07); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(b, -b); ctx.lineTo(0, -l); ctx.closePath(); ctx.fill(); ctx.lineWidth = Math.max(0.5, h * 0.014); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-b, -b); ctx.lineTo(0, -l); ctx.stroke(); ctx.restore(); }
  }
  if (id === 'swords') {
    both(() => {
      ctx.save(); ctx.rotate(0.95); // point up and out
      const L = h * 0.95;
      ctx.beginPath(); ctx.moveTo(-h * 0.045, h * 0.42); ctx.lineTo(-h * 0.045, -L * 0.72); ctx.lineTo(0, -L * 0.86); ctx.lineTo(h * 0.045, -L * 0.72); ctx.lineTo(h * 0.045, h * 0.42); ctx.closePath(); ctx.fill();
      ctx.lineWidth = h * 0.075; ctx.beginPath(); ctx.moveTo(-h * 0.19, h * 0.42); ctx.quadraticCurveTo(0, h * 0.47, h * 0.19, h * 0.42); ctx.stroke();
      ctx.lineWidth = h * 0.06; ctx.beginPath(); ctx.moveTo(0, h * 0.42); ctx.lineTo(0, h * 0.68); ctx.stroke(); ctx.beginPath(); ctx.arc(0, h * 0.71, h * 0.06, 0, TAU); ctx.fill();
      ctx.restore();
    });
  }
  if (id === 'crown') {
    const b = h * 0.3, t = h * 0.42, q = h * 0.62;
    ctx.beginPath(); ctx.moveTo(-q * 0.86, b); ctx.lineTo(-q, -t * 0.45); ctx.lineTo(-q * 0.48, t * 0.08); ctx.lineTo(0, -t); ctx.lineTo(q * 0.48, t * 0.08); ctx.lineTo(q, -t * 0.45); ctx.lineTo(q * 0.86, b); ctx.closePath(); ctx.fill();
    ctx.fillRect(-q * 0.86, b + h * 0.05, q * 1.72, h * 0.1);
    for (const [px, py] of [[-q, -t * 0.55], [0, -t * 1.08], [q, -t * 0.55]]) { ctx.beginPath(); ctx.arc(px, py, h * 0.065, 0, TAU); ctx.fill(); }
  }
  if (id === 'feather') {
    ctx.beginPath(); ctx.moveTo(-h * 1.05, h * 0.18); ctx.bezierCurveTo(-h * 0.5, -h * 0.5, h * 0.7, -h * 0.62, h * 1.9, -h * 0.2); ctx.bezierCurveTo(h * 1.1, h * 0.2, h * 0.1, h * 0.46, -h * 1.05, h * 0.18); ctx.closePath(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-half, h * 0.4); ctx.quadraticCurveTo(-h * 0.2, -h * 0.02, h * 1.9, -h * 0.2); ctx.stroke();
    ctx.lineWidth = Math.max(0.5, h * 0.028);
    for (let i = 0; i < 13; i++) { const f = i / 12, x = -h * 0.75 + f * h * 2.3, y = h * (0.13 - 0.29 * f), l = h * 0.34 * Math.sin(Math.PI * (0.18 + f * 0.7)); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + l * 0.75, y - l * 0.72); ctx.moveTo(x, y); ctx.lineTo(x + l * 0.9, y + l * 0.45); ctx.stroke(); }
  }
  ctx.restore();
}

// Around a chapter title whose words fill x, y, w, h. The ribbon is filled, so its words are left in the page's colour.
export function drawTitle(ctx, kind, x, y, w, h, colour, em) {
  ctx.save();
  ctx.strokeStyle = colour; ctx.fillStyle = colour; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const mid = x + w / 2, t = Math.max(0.9, em * 0.045), px = em * 0.9, py = em * 0.28;
  ctx.lineWidth = t;
  const line = (yy) => { const r = em * 0.11; ctx.beginPath(); ctx.moveTo(x - px * 0.4, yy); ctx.lineTo(mid - r * 2, yy); ctx.moveTo(mid + r * 2, yy); ctx.lineTo(x + w + px * 0.4, yy); ctx.stroke(); ctx.beginPath(); ctx.moveTo(mid - r, yy); ctx.lineTo(mid, yy - r); ctx.lineTo(mid + r, yy); ctx.lineTo(mid, yy + r); ctx.closePath(); ctx.fill(); };
  if (kind === 'rule') line(y + h + py);
  if (kind === 'lines') { line(y - py); line(y + h + py); }
  if (kind === 'swash') {
    const yy = y + h + py * 0.7, e = em * 0.34;
    ctx.lineWidth = t * 1.4;
    ctx.beginPath(); ctx.moveTo(x + e, yy - e * 0.2);
    ctx.bezierCurveTo(x + e * 0.4, yy - e * 1.1, x - e * 1.4, yy - e * 0.7, x - e * 0.9, yy + e * 0.15);
    ctx.bezierCurveTo(x - e * 0.4, yy + e * 0.7, x + w * 0.25, yy - e * 0.5, mid, yy + e * 0.1);
    ctx.bezierCurveTo(x + w * 0.75, yy + e * 0.7, x + w + e * 0.4, yy - e * 0.7, x + w + e * 0.9, yy - e * 0.1);
    ctx.bezierCurveTo(x + w + e * 1.4, yy + e * 0.8, x + w - e * 0.4, yy + e * 1.1, x + w - e, yy + e * 0.35); ctx.stroke();
  }
  if (kind === 'plaque') {
    const a = x - px, b = y - py, W = w + px * 2, H = h + py * 2, c = em * 0.28;
    ctx.beginPath(); ctx.moveTo(a + c, b); ctx.lineTo(a + W - c, b); ctx.arc(a + W, b, c, Math.PI, Math.PI / 2, true); ctx.lineTo(a + W, b + H - c); ctx.arc(a + W, b + H, c, -Math.PI / 2, Math.PI, true); ctx.lineTo(a + c, b + H); ctx.arc(a, b + H, c, 0, -Math.PI / 2, true); ctx.lineTo(a, b + c); ctx.arc(a, b, c, Math.PI / 2, 0, true); ctx.closePath(); ctx.stroke();
    ctx.lineWidth = t * 0.55; ctx.strokeRect(a + c * 0.55 + t, b + t * 2.2, W - c * 1.1 - t * 2, H - t * 4.4);
  }
  if (kind === 'banner') {
    const a = x - px * 0.7, b = y - py * 0.8, W = w + px * 1.4, H = h + py * 1.6, f = em * 0.75, d = H * 0.2;
    for (const s of [-1, 1]) { // the folded ends, behind
      const e = s < 0 ? a : a + W;
      ctx.globalAlpha = 0.72; ctx.beginPath(); ctx.moveTo(e - s * f * 0.45, b + d); ctx.lineTo(e + s * f, b + d); ctx.lineTo(e + s * f * 0.6, b + d + H / 2); ctx.lineTo(e + s * f, b + d + H); ctx.lineTo(e - s * f * 0.45, b + d + H); ctx.closePath(); ctx.fill();
      ctx.globalAlpha = 1; 
    }
    ctx.fillRect(a, b, W, H);
  }
  ctx.restore();
}

// A chapter's first letter with a shape of its own, in a box x, y, s × s.
export function drawCap(ctx, { style, x, y, s, text, family }, colour, paper) {
  ctx.save();
  ctx.fillStyle = colour; ctx.strokeStyle = colour; ctx.lineCap = 'round';
  const cx = x + s / 2, cy = y + s / 2, filled = style !== 'frame';
  if (style === 'box' || style === 'vine') ctx.fillRect(x, y, s, s);
  if (style === 'round') { ctx.beginPath(); ctx.arc(cx, cy, s / 2, 0, TAU); ctx.fill(); }
  if (style === 'frame') { ctx.lineWidth = Math.max(1, s * 0.025); ctx.strokeRect(x + 1, y + 1, s - 2, s - 2); ctx.lineWidth = Math.max(0.5, s * 0.01); ctx.strokeRect(x + s * 0.07, y + s * 0.07, s * 0.86, s * 0.86); }
  if (style === 'vine') {
    ctx.fillStyle = paper; ctx.strokeStyle = paper; ctx.globalAlpha = 0.42; ctx.lineWidth = Math.max(0.6, s * 0.016);
    corners(ctx, x, y, s, s, () => {
      const half = () => { ctx.beginPath(); ctx.moveTo(s * 0.06, s * 0.06); ctx.bezierCurveTo(s * 0.2, s * 0.02, s * 0.42, s * 0.06, s * 0.44, s * 0.17); ctx.bezierCurveTo(s * 0.44, s * 0.27, s * 0.31, s * 0.25, s * 0.34, s * 0.17); ctx.stroke(); leaf(ctx, s * 0.2, s * 0.045, 0.8, s * 0.14); };
      half(); ctx.save(); ctx.transform(0, 1, 1, 0, 0, 0); half(); ctx.restore();
    });
    ctx.globalAlpha = 0.8; ctx.strokeRect(x + s * 0.035, y + s * 0.035, s * 0.93, s * 0.93); ctx.globalAlpha = 1;
  }
  ctx.fillStyle = filled ? paper : colour;
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.font = `100px ${family}`;
  const m = ctx.measureText(text), tall = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent, wide = m.actualBoundingBoxLeft + m.actualBoundingBoxRight, room = s * (style === 'round' ? 0.54 : style === 'frame' ? 0.64 : 0.7);
  const size = 100 * Math.min(room / (tall || 70), (s * (style === 'round' ? 0.66 : 0.78)) / (wide || 60)), k = size / 100;
  ctx.font = `${size}px ${family}`;
  ctx.fillText(text, cx - (wide * k) / 2 + m.actualBoundingBoxLeft * k, cy + (tall * k) / 2 - m.actualBoundingBoxDescent * k);
  ctx.restore();
}

const seeded = (n) => { let a = (n + 1) * 0x9e3779b1; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

// What the paper looks like, over its colour. Each page is a little different and always the same.
export function drawPaper(ctx, kind, x, y, w, h, dark, seed) {
  if (!kind) return;
  const rnd = seeded(seed), shade = dark ? '0,0,0' : '112,74,28', shine = dark ? '255,232,190' : '255,255,255', big = Math.max(w, h);
  ctx.save();
  const spot = (cx, cy, r, colour, a) => { const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, `rgba(${colour},${a})`); g.addColorStop(1, `rgba(${colour},0)`); ctx.fillStyle = g; ctx.fillRect(Math.max(x, cx - r), Math.max(y, cy - r), Math.min(x + w, cx + r) - Math.max(x, cx - r), Math.min(y + h, cy + r) - Math.max(y, cy - r)); };
  if (kind === 'parchment' || kind === 'stained') for (let i = 0; i < 34; i++) spot(x + rnd() * w, y + rnd() * h, big * (0.06 + rnd() * 0.2), rnd() < 0.55 ? shade : shine, (dark ? 0.09 : 0.055) * (0.4 + rnd()));
  if (kind === 'stained') { // foxing: rusty flecks, in clusters
    const rust = dark ? '190,120,50' : '158,98,28';
    for (let i = 0; i < 16; i++) { const cx = x + rnd() * w, cy = y + rnd() * h, r = big * (0.02 + rnd() * 0.05); spot(cx, cy, r * 1.6, rust, 0.1); for (let j = 0; j < 14; j++) { const a = rnd() * TAU, d = r * rnd() * 1.5, q = 0.6 + rnd() * rnd() * big * 0.006; spot(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.6, q * 2, rust, 0.16 + rnd() * 0.24); } }
    for (let i = 0; i < 90; i++) { ctx.fillStyle = `rgba(${dark ? '0,0,0' : '70,44,18'},${0.1 + rnd() * 0.3})`; ctx.beginPath(); ctx.arc(x + rnd() * w, y + rnd() * h, 0.3 + rnd() * rnd() * 1.6, 0, TAU); ctx.fill(); }
  }
  if (kind === 'parchment' || kind === 'aged' || kind === 'stained') {
    const k = kind === 'aged' ? 1 : 0.6, deep = Math.min(w, h) * 0.16;
    for (const [x0, y0, x1, y1] of [[x, 0, x + deep, 0], [x + w, 0, x + w - deep, 0], [0, y, 0, y + deep], [0, y + h, 0, y + h - deep]]) { const g = ctx.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, `rgba(${shade},${(dark ? 0.42 : 0.2) * k})`); g.addColorStop(0.35, `rgba(${shade},${(dark ? 0.16 : 0.07) * k})`); g.addColorStop(1, `rgba(${shade},0)`); ctx.fillStyle = g; ctx.fillRect(x, y, w, h); }
    for (let i = 0; i < 26 * k; i++) { const side = Math.floor(rnd() * 4), along = rnd(); spot(side < 2 ? x + along * w : side === 2 ? x : x + w, side < 2 ? (side ? y : y + h) : y + along * h, big * (0.02 + rnd() * 0.06), shade, (dark ? 0.3 : 0.15) * rnd()); }
  }
  if (kind === 'laid' || kind === 'linen') {
    const line = (a, step, vertical) => { ctx.fillStyle = `rgba(${dark ? shine : shade},${a})`; if (vertical) for (let p = x; p < x + w; p += step) ctx.fillRect(p, y, step * 0.4, h); else for (let p = y; p < y + h; p += step) ctx.fillRect(x, p, w, step * 0.4); };
    if (kind === 'laid') { line(0.045, 3, false); ctx.fillStyle = `rgba(${dark ? shine : shade},0.06)`; for (let p = x + 48; p < x + w; p += 96) ctx.fillRect(p, y, 1, h); }
    else { line(0.05, 2.6, false); line(0.05, 2.6, true); }
  }
  ctx.restore();
}
