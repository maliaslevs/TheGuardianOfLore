// Top-down building artwork for town maps. Each painter draws centred on 0,0
// within roughly a `s`-wide box; light comes from the top-left.
export const ROOFS = [
  ['#b0533a', '#7f3826', '#5a2418'], // clay
  ['#66788a', '#4a5866', '#323c46'], // slate
  ['#cfae63', '#a5843f', '#76592a'], // thatch
  ['#7f5838', '#5e3f26', '#3f2a18'], // timber shingle
];
const INK = 'rgba(30,20,12,0.85)';

function shingles(ctx, x, y, w, h, color, step, r, thatch) {
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.strokeStyle = color; ctx.lineWidth = Math.max(0.5, step * 0.12);
  for (let yy = y + step; yy < y + h; yy += step) {
    ctx.beginPath(); ctx.moveTo(x, yy); ctx.lineTo(x + w, yy); ctx.stroke();
    if (!thatch) {
      const off = ((yy - y) / step) % 2 ? step * 0.5 : 0;
      for (let xx = x + off; xx < x + w; xx += step) { ctx.beginPath(); ctx.moveTo(xx, yy - step); ctx.lineTo(xx, yy); ctx.stroke(); }
    } else {
      for (let k = 0; k < w / 2; k++) {
        const xx = x + r() * w;
        ctx.beginPath(); ctx.moveTo(xx, yy - step); ctx.lineTo(xx + (r() - 0.5) * 2, yy); ctx.stroke();
      }
    }
  }
  ctx.restore();
}

// A gable roof seen from above: two slopes split by a ridge.
export function gableRoof(ctx, w, h, roof, r, chimney = true) {
  const [light, dark, line] = roof;
  const thatch = roof === ROOFS[2];
  const x = -w / 2, y = -h / 2;
  ctx.fillStyle = light; ctx.fillRect(x, y, w, h / 2);
  ctx.fillStyle = dark; ctx.fillRect(x, 0, w, h / 2);
  const step = Math.max(2, h / 7);
  shingles(ctx, x, y, w, h / 2, line, step, r, thatch);
  ctx.save(); ctx.scale(1, -1); shingles(ctx, x, y, w, h / 2, line, step, r, thatch); ctx.restore();
  ctx.strokeStyle = 'rgba(255,240,210,0.35)'; ctx.lineWidth = Math.max(1, h * 0.05);
  ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + w, 0); ctx.stroke();
  ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1, w * 0.025);
  ctx.strokeRect(x, y, w, h);
  if (chimney) {
    const c = h * 0.22, cx = x + w * (0.2 + r() * 0.55), cy = y + h * 0.12;
    ctx.fillStyle = '#8a8178'; ctx.fillRect(cx, cy, c, c);
    ctx.fillStyle = '#2a2420'; ctx.fillRect(cx + c * 0.25, cy + c * 0.25, c * 0.5, c * 0.5);
    ctx.strokeStyle = INK; ctx.lineWidth = 0.8; ctx.strokeRect(cx, cy, c, c);
  }
}

export function coneRoof(ctx, rad, roof, segs = 12) {
  const [light, dark, line] = roof;
  const g = ctx.createRadialGradient(-rad * 0.35, -rad * 0.35, rad * 0.1, 0, 0, rad);
  g.addColorStop(0, light); g.addColorStop(1, dark);
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, rad, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = line; ctx.lineWidth = Math.max(0.6, rad * 0.04);
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad); ctx.stroke();
  }
  for (const k of [0.4, 0.7]) { ctx.beginPath(); ctx.arc(0, 0, rad * k, 0, Math.PI * 2); ctx.stroke(); }
  ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1, rad * 0.06);
  ctx.beginPath(); ctx.arc(0, 0, rad, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#d9c27a'; ctx.beginPath(); ctx.arc(0, 0, rad * 0.08, 0, Math.PI * 2); ctx.fill();
}

function stoneBlock(ctx, x, y, w, h, r) {
  ctx.fillStyle = '#9b958b'; ctx.fillRect(x, y, w, h);
  const st = Math.max(2, Math.min(w, h) / 5);
  ctx.strokeStyle = 'rgba(50,45,40,0.5)'; ctx.lineWidth = 0.6;
  for (let yy = y; yy < y + h; yy += st) {
    ctx.beginPath(); ctx.moveTo(x, yy); ctx.lineTo(x + w, yy); ctx.stroke();
    const off = ((yy - y) / st) % 2 ? st : 0;
    for (let xx = x + off; xx < x + w; xx += st * 2) { ctx.beginPath(); ctx.moveTo(xx, yy); ctx.lineTo(xx, Math.min(y + h, yy + st)); ctx.stroke(); }
  }
  ctx.fillStyle = `rgba(255,255,255,${0.08 + r() * 0.05})`; ctx.fillRect(x, y, w, h * 0.3);
  ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.strokeRect(x, y, w, h);
}

export const BUILDINGS = {
  house: (ctx, s, r, v) => gableRoof(ctx, s, s * 0.62, ROOFS[v % 4], r),
  longhouse: (ctx, s, r, v) => gableRoof(ctx, s, s * 0.4, ROOFS[v % 4], r),
  tavern: (ctx, s, r, v) => {
    const roof = ROOFS[v % 4];
    ctx.save(); ctx.translate(s * 0.18, s * 0.12); ctx.rotate(Math.PI / 2); gableRoof(ctx, s * 0.55, s * 0.38, roof, r, false); ctx.restore();
    ctx.save(); ctx.translate(-s * 0.08, -s * 0.12); gableRoof(ctx, s * 0.8, s * 0.42, roof, r); ctx.restore();
  },
  manor: (ctx, s, r, v) => {
    const roof = ROOFS[v % 2 ? 1 : 0];
    ctx.save(); ctx.translate(0, -s * 0.12); gableRoof(ctx, s, s * 0.4, roof, r); ctx.restore();
    for (const sx of [-1, 1]) {
      ctx.save(); ctx.translate(sx * s * 0.36, s * 0.18); ctx.rotate(Math.PI / 2); gableRoof(ctx, s * 0.42, s * 0.26, roof, r, false); ctx.restore();
    }
  },
  tower: (ctx, s, r, v) => {
    ctx.fillStyle = '#8e887e'; ctx.beginPath(); ctx.arc(0, 0, s * 0.48, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 1.2; ctx.stroke();
    coneRoof(ctx, s * 0.42, ROOFS[v % 2 ? 1 : 0], 14);
  },
  castle: (ctx, s, r, v) => {
    const h = s * 0.5, wt = s * 0.09;
    ctx.fillStyle = '#9a8461'; ctx.fillRect(-h, -h, s, s);
    for (let i = 0; i < 40; i++) { ctx.fillStyle = 'rgba(80,60,35,0.25)'; ctx.beginPath(); ctx.arc((r() - 0.5) * s * 0.8, (r() - 0.5) * s * 0.8, 1 + r() * 2, 0, Math.PI * 2); ctx.fill(); }
    stoneBlock(ctx, -h, -h, s, wt, r); stoneBlock(ctx, -h, h - wt, s, wt, r);
    stoneBlock(ctx, -h, -h, wt, s, r); stoneBlock(ctx, h - wt, -h, wt, s, r);
    ctx.fillStyle = '#5c544a';
    const cr = wt * 0.45;
    for (let k = -h + cr; k < h - cr; k += cr * 2.2) {
      ctx.fillRect(k, -h - cr * 0.5, cr, cr * 0.6); ctx.fillRect(k, h - cr * 0.1, cr, cr * 0.6);
    }
    ctx.save(); ctx.translate(-s * 0.08, -s * 0.06); stoneBlock(ctx, -s * 0.2, -s * 0.18, s * 0.4, s * 0.36, r);
    ctx.translate(0, 0); gableRoof(ctx, s * 0.34, s * 0.28, ROOFS[1], r, false); ctx.restore();
    for (const [tx, ty] of [[-h, -h], [h, -h], [-h, h], [h, h]]) {
      ctx.save(); ctx.translate(tx, ty);
      ctx.fillStyle = '#8e887e'; ctx.beginPath(); ctx.arc(0, 0, s * 0.13, 0, Math.PI * 2); ctx.fill();
      coneRoof(ctx, s * 0.11, ROOFS[v % 2 ? 0 : 1], 10); ctx.restore();
    }
    ctx.fillStyle = '#4a3020'; ctx.fillRect(-s * 0.07, h - wt, s * 0.14, wt);
  },
  tent: (ctx, s, r, v) => {
    const cols = [['#e8dcc0', '#b8442e'], ['#e8dcc0', '#2f5a8a'], ['#d9c9a0', '#a0803a']][v % 3];
    const rad = s * 0.45, n = 10;
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2;
      ctx.fillStyle = cols[i % 2];
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a0) * rad, Math.sin(a0) * rad); ctx.lineTo(Math.cos(a1) * rad, Math.sin(a1) * rad); ctx.closePath(); ctx.fill();
    }
    const g = ctx.createRadialGradient(-rad * 0.4, -rad * 0.4, 0, 0, 0, rad);
    g.addColorStop(0, 'rgba(255,255,255,0.25)'); g.addColorStop(1, 'rgba(0,0,0,0.25)');
    ctx.fillStyle = g; ctx.beginPath();
    for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2; ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad); }
    ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = '#5a3a20'; ctx.beginPath(); ctx.arc(0, 0, s * 0.04, 0, Math.PI * 2); ctx.fill();
  },
  stall: (ctx, s, r, v) => {
    const cols = [['#c0392b', '#f1e6cf'], ['#2e6da4', '#f1e6cf'], ['#2f7d4a', '#f0d88a']][v % 3];
    const w = s * 0.9, h = s * 0.55, n = 7;
    for (let i = 0; i < n; i++) { ctx.fillStyle = cols[i % 2]; ctx.fillRect(-w / 2 + (i * w) / n, -h / 2, w / n + 0.5, h); }
    ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(-w / 2, 0, w, h / 2);
    ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.strokeRect(-w / 2, -h / 2, w, h);
    for (let i = 0; i < 3; i++) {
      const bx = -w / 2 + r() * w * 0.8, by = h / 2 + 1;
      ctx.fillStyle = '#9b7040'; ctx.fillRect(bx, by, s * 0.14, s * 0.12); ctx.strokeRect(bx, by, s * 0.14, s * 0.12);
    }
  },
  well: (ctx, s) => {
    const rad = s * 0.4;
    ctx.fillStyle = '#8f897f'; ctx.beginPath(); ctx.arc(0, 0, rad, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(40,36,30,0.6)'; ctx.lineWidth = 0.7;
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; ctx.beginPath(); ctx.moveTo(Math.cos(a) * rad * 0.62, Math.sin(a) * rad * 0.62); ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad); ctx.stroke(); }
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rad * 0.62);
    g.addColorStop(0, '#0e2233'); g.addColorStop(1, '#2d5a7a');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, rad * 0.6, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(0, 0, rad, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#6b4a2c'; ctx.fillRect(-rad * 1.1, -s * 0.04, rad * 2.2, s * 0.08); ctx.strokeRect(-rad * 1.1, -s * 0.04, rad * 2.2, s * 0.08);
  },
  windmill: (ctx, s, r) => {
    ctx.fillStyle = '#a49c8f'; ctx.beginPath(); ctx.arc(0, 0, s * 0.22, 0, Math.PI * 2); ctx.fill();
    coneRoof(ctx, s * 0.2, ROOFS[3], 10);
    const a0 = r() * Math.PI;
    for (let i = 0; i < 4; i++) {
      ctx.save(); ctx.rotate(a0 + (i * Math.PI) / 2);
      ctx.fillStyle = '#e8dfc8'; ctx.fillRect(s * 0.06, -s * 0.06, s * 0.42, s * 0.12);
      ctx.strokeStyle = '#5a4028'; ctx.lineWidth = 0.8; ctx.strokeRect(s * 0.06, -s * 0.06, s * 0.42, s * 0.12);
      for (let k = 1; k < 5; k++) { ctx.beginPath(); ctx.moveTo(s * (0.06 + k * 0.084), -s * 0.06); ctx.lineTo(s * (0.06 + k * 0.084), s * 0.06); ctx.stroke(); }
      ctx.restore();
    }
    ctx.fillStyle = '#3a2818'; ctx.beginPath(); ctx.arc(0, 0, s * 0.04, 0, Math.PI * 2); ctx.fill();
  },
};