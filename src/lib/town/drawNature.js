// Top-down nature & feature artwork for town maps (centred on 0,0, light from top-left).
const INK = 'rgba(25,30,15,0.8)';
const GREENS = [
  ['#2f5a24', '#4c7f35', '#78a84c'],
  ['#355f2a', '#56893b', '#8bb659'],
  ['#2c4f2a', '#3f6d3a', '#6b9858'],
  ['#7a4a1c', '#b5702a', '#e0a24a'], // autumn
];

function blob(ctx, rad, r, n = 9, rough = 0.18) {
  ctx.beginPath();
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2, k = 1 - rough + r() * rough * 2;
    const x = Math.cos(a) * rad * k, y = Math.sin(a) * rad * k;
    i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
  }
  ctx.closePath();
}

function oak(ctx, s, r, v) {
  const [dark, mid, light] = GREENS[v % 10 === 9 ? 3 : v % 3];
  const rad = s * 0.42;
  ctx.fillStyle = dark;
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    ctx.beginPath(); ctx.arc(Math.cos(a) * rad * 0.45, Math.sin(a) * rad * 0.45, rad * (0.5 + r() * 0.12), 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = INK; ctx.lineWidth = Math.max(0.8, s * 0.025);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    ctx.beginPath(); ctx.arc(Math.cos(a) * rad * 0.45, Math.sin(a) * rad * 0.45, rad * 0.56, a - 1.3, a + 1.3); ctx.stroke();
  }
  ctx.fillStyle = mid;
  for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.arc(-rad * 0.12 + (r() - 0.5) * rad * 0.6, -rad * 0.12 + (r() - 0.5) * rad * 0.6, rad * (0.32 + r() * 0.1), 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = light;
  for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.arc(-rad * 0.3 + (r() - 0.5) * rad * 0.5, -rad * 0.3 + (r() - 0.5) * rad * 0.5, rad * (0.08 + r() * 0.08), 0, Math.PI * 2); ctx.fill(); }
}

function pine(ctx, s, r) {
  const tiers = [[0.46, '#1f3d2a'], [0.34, '#2c5236'], [0.22, '#3d6a45']];
  for (const [k, col] of tiers) {
    const rad = s * k, n = 9, rot = r() * Math.PI;
    ctx.beginPath();
    for (let i = 0; i < n * 2; i++) {
      const a = rot + (i / (n * 2)) * Math.PI * 2, rr = i % 2 ? rad * 0.62 : rad;
      ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath(); ctx.fillStyle = col; ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = Math.max(0.6, s * 0.02); ctx.stroke();
  }
  ctx.fillStyle = '#6b9a5e'; ctx.beginPath(); ctx.arc(-s * 0.03, -s * 0.03, s * 0.05, 0, Math.PI * 2); ctx.fill();
}

function rock(ctx, s, r) {
  blob(ctx, s * 0.42, r, 7, 0.25);
  ctx.fillStyle = '#7d786f'; ctx.fill(); ctx.strokeStyle = 'rgba(30,28,25,0.85)'; ctx.lineWidth = Math.max(1, s * 0.04); ctx.stroke();
  ctx.save(); ctx.translate(-s * 0.08, -s * 0.08); blob(ctx, s * 0.24, r, 6, 0.2); ctx.fillStyle = '#a6a197'; ctx.fill(); ctx.restore();
  ctx.strokeStyle = 'rgba(40,36,30,0.5)'; ctx.lineWidth = 0.7;
  ctx.beginPath(); ctx.moveTo(-s * 0.1, s * 0.05); ctx.lineTo(s * 0.12, s * 0.15); ctx.stroke();
}

export const NATURE = {
  tree: oak,
  pine,
  bush: (ctx, s, r, v) => { for (let i = 0; i < 3; i++) { ctx.save(); ctx.translate((r() - 0.5) * s * 0.4, (r() - 0.5) * s * 0.3); oak(ctx, s * 0.5, r, v); ctx.restore(); } },
  forest: (ctx, s, r, v) => {
    const pts = [];
    for (let i = 0; i < 9; i++) pts.push([(r() - 0.5) * s * 0.75, (r() - 0.5) * s * 0.75, r()]);
    pts.sort((a, b) => a[1] - b[1]);
    for (const [x, y, k] of pts) { ctx.save(); ctx.translate(x, y); (k < 0.35 ? pine : oak)(ctx, s * 0.38, r, v + Math.floor(k * 3)); ctx.restore(); }
  },
  rock,
  boulders: (ctx, s, r) => { for (let i = 0; i < 4; i++) { ctx.save(); ctx.translate((r() - 0.5) * s * 0.55, (r() - 0.5) * s * 0.45); rock(ctx, s * (0.3 + r() * 0.2), r); ctx.restore(); } },
  mountain: (ctx, s, r) => {
    const layers = [[0.48, '#6f675c'], [0.36, '#8a8274'], [0.24, '#a39b8c'], [0.12, '#e8ecef']];
    layers.forEach(([k, col], i) => {
      ctx.save(); ctx.translate(-s * 0.04 * i, -s * 0.05 * i); blob(ctx, s * k, r, 11, 0.22);
      ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = 'rgba(35,30,25,0.6)'; ctx.lineWidth = i ? 0.8 : 1.5; ctx.stroke(); ctx.restore();
    });
    ctx.strokeStyle = 'rgba(40,35,28,0.45)'; ctx.lineWidth = 0.8;
    for (let i = 0; i < 6; i++) { const a = r() * Math.PI * 2; ctx.beginPath(); ctx.moveTo(-s * 0.15, -s * 0.15); ctx.lineTo(Math.cos(a) * s * 0.42, Math.sin(a) * s * 0.42); ctx.stroke(); }
  },
  flowers: (ctx, s, r, v) => {
    const cols = [['#f4d35e', '#ffffff'], ['#e86a92', '#f7b2c8'], ['#8a6fd1', '#c9b8f0']][v % 3];
    for (let i = 0; i < 26; i++) {
      ctx.fillStyle = i % 4 ? cols[i % 2] : '#4f7a32';
      ctx.beginPath(); ctx.arc((r() - 0.5) * s * 0.8, (r() - 0.5) * s * 0.8, s * (0.02 + r() * 0.03), 0, Math.PI * 2); ctx.fill();
    }
  },
  field: (ctx, s, r, v) => {
    const cols = [['#d6b65a', '#b8943a'], ['#7fa346', '#5f8434'], ['#8a6640', '#6d4e2e']][v % 3];
    const w = s, h = s * 0.7;
    ctx.fillStyle = cols[0]; ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.strokeStyle = cols[1]; ctx.lineWidth = Math.max(1, s * 0.025);
    for (let x = -w / 2 + s * 0.05; x < w / 2; x += s * 0.07) { ctx.beginPath(); ctx.moveTo(x, -h / 2); ctx.lineTo(x, h / 2); ctx.stroke(); }
    ctx.strokeStyle = '#6b4a2c'; ctx.lineWidth = Math.max(1, s * 0.02); ctx.setLineDash([s * 0.04, s * 0.03]);
    ctx.strokeRect(-w / 2, -h / 2, w, h); ctx.setLineDash([]);
  },
  pond: (ctx, s, r) => {
    blob(ctx, s * 0.46, r, 12, 0.15);
    ctx.fillStyle = '#c9b57e'; ctx.fill();
    ctx.save(); ctx.scale(0.86, 0.86); blob(ctx, s * 0.46, r, 12, 0.12);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, s * 0.45);
    g.addColorStop(0, '#1f4f74'); g.addColorStop(1, '#4b8db3');
    ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = 'rgba(230,245,250,0.8)'; ctx.lineWidth = 1.2; ctx.stroke(); ctx.restore();
    ctx.strokeStyle = 'rgba(200,230,245,0.45)'; ctx.lineWidth = 0.8;
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc((r() - 0.5) * s * 0.4, (r() - 0.5) * s * 0.3, s * 0.06, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); }
  },
  bridge: (ctx, s) => {
    const w = s, h = s * 0.32;
    ctx.fillStyle = '#8a6238'; ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.strokeStyle = '#4e3218'; ctx.lineWidth = 0.8;
    for (let x = -w / 2; x < w / 2; x += s * 0.06) { ctx.beginPath(); ctx.moveTo(x, -h / 2); ctx.lineTo(x, h / 2); ctx.stroke(); }
    ctx.fillStyle = '#5e3e20'; ctx.fillRect(-w / 2, -h / 2 - s * 0.03, w, s * 0.05); ctx.fillRect(-w / 2, h / 2 - s * 0.02, w, s * 0.05);
    ctx.strokeStyle = 'rgba(25,15,8,0.9)'; ctx.lineWidth = 1; ctx.strokeRect(-w / 2, -h / 2 - s * 0.03, w, h + s * 0.06);
  },
  boat: (ctx, s) => {
    const l = s * 0.5, b = s * 0.17;
    ctx.beginPath(); ctx.moveTo(-l, 0); ctx.quadraticCurveTo(-l * 0.4, -b * 1.4, l * 0.6, -b); ctx.lineTo(l, 0);
    ctx.lineTo(l * 0.6, b); ctx.quadraticCurveTo(-l * 0.4, b * 1.4, -l, 0); ctx.closePath();
    ctx.fillStyle = '#7a5230'; ctx.fill(); ctx.strokeStyle = '#2e1c0e'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.strokeStyle = '#5a3a1e'; ctx.lineWidth = 0.7;
    for (const k of [-0.35, 0, 0.35]) { ctx.beginPath(); ctx.moveTo(k * l, -b * 0.9); ctx.lineTo(k * l, b * 0.9); ctx.stroke(); }
  },
  campfire: (ctx, s, r) => {
    for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; ctx.fillStyle = '#7d786f'; ctx.beginPath(); ctx.arc(Math.cos(a) * s * 0.32, Math.sin(a) * s * 0.32, s * 0.08, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 0.6; ctx.stroke(); }
    ctx.strokeStyle = '#5a3a1e'; ctx.lineWidth = s * 0.07; ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) { ctx.save(); ctx.rotate(r() * Math.PI); ctx.beginPath(); ctx.moveTo(-s * 0.2, 0); ctx.lineTo(s * 0.2, 0); ctx.stroke(); ctx.restore(); }
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, s * 0.24);
    g.addColorStop(0, '#fff3b0'); g.addColorStop(0.4, '#ffb030'); g.addColorStop(1, 'rgba(230,70,20,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, s * 0.24, 0, Math.PI * 2); ctx.fill();
  },
  crates: (ctx, s, r) => {
    for (let i = 0; i < 4; i++) {
      const x = (r() - 0.5) * s * 0.5, y = (r() - 0.5) * s * 0.5;
      if (i % 2) {
        ctx.fillStyle = '#8b5e34'; ctx.beginPath(); ctx.arc(x, y, s * 0.13, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#3a2412'; ctx.lineWidth = 0.8; ctx.stroke(); ctx.beginPath(); ctx.arc(x, y, s * 0.08, 0, Math.PI * 2); ctx.stroke();
      } else {
        const c = s * 0.22; ctx.fillStyle = '#a07a48'; ctx.fillRect(x - c / 2, y - c / 2, c, c);
        ctx.strokeStyle = '#3a2412'; ctx.lineWidth = 0.8; ctx.strokeRect(x - c / 2, y - c / 2, c, c);
        ctx.beginPath(); ctx.moveTo(x - c / 2, y - c / 2); ctx.lineTo(x + c / 2, y + c / 2); ctx.moveTo(x + c / 2, y - c / 2); ctx.lineTo(x - c / 2, y + c / 2); ctx.stroke();
      }
    }
  },
  fence: (ctx, s) => {
    ctx.strokeStyle = '#6b4a2c'; ctx.lineWidth = Math.max(1, s * 0.03);
    for (const y of [-s * 0.03, s * 0.03]) { ctx.beginPath(); ctx.moveTo(-s / 2, y); ctx.lineTo(s / 2, y); ctx.stroke(); }
    ctx.fillStyle = '#4e3218';
    for (let x = -s / 2; x <= s / 2 + 0.1; x += s / 6) ctx.fillRect(x - s * 0.025, -s * 0.05, s * 0.05, s * 0.1);
  },
};