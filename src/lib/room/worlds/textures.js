import * as THREE from 'three';
import { feel } from '@/lib/grain/feel';
import { seeded } from '../builder';

// Surfaces for the rooms in this folder. All are pale and grey, for the room's
// own colours to tint, and meet themselves at their edges.
const TAU = Math.PI * 2;
function sheet(seed, base, draw, N = 1024) {
  const c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'), r = seeded(seed); x.fillStyle = base; x.fillRect(0, 0, N, N);
  const wrap = (px, py, s, f) => { for (const ox of [0, N, -N]) for (const oy of [0, N, -N]) { if (px + ox + s < 0 || px + ox - s > N || py + oy + s < 0 || py + oy - s > N) continue; x.save(); x.translate(px + ox, py + oy); f(x); x.restore(); } };
  const blot = (rgb, a, s) => wrap(r() * N, r() * N, s, (q) => { const g = q.createRadialGradient(0, 0, 0, 0, 0, s); g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`); q.fillStyle = g; q.fillRect(-s, -s, s * 2, s * 2); }), grit = (n, a = 0.07) => { for (let i = 0; i < n; i++) { const v = r() < 0.5 ? 255 : 50; x.fillStyle = `rgba(${v},${v},${v},${a})`; x.fillRect(r() * N, r() * N, 1 + r() * 3, 1 + r() * 3); } };
  draw(x, r, { N, wrap, blot, grit }); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
// long ridges running up it
export const bark = (seed = 3) => feel(sheet(seed, '#a39a90', (x, r, { N, grit, blot, wrap }) => {
  for (let i = 0; i < 30; i++) blot(i % 2 ? '40,30,22' : '235,228,215', 0.22, 60 + r() * 130);
  for (let i = 0; i < 74; i++) { const X = (i / 74) * N + r() * 9, a = 5 + r() * 13, k = 1 + Math.floor(r() * 3), f = r() * TAU, dark = i % 2 === 0; for (const ox of [0, N, -N]) { x.beginPath(); for (let y = 0; y <= N; y += 16) x.lineTo(X + ox + Math.sin((y / N) * TAU * k + f) * a + Math.sin((y / N) * TAU * 5 + f * 3) * 3, y); x.strokeStyle = dark ? `rgba(30,22,16,${0.35 + r() * 0.35})` : 'rgba(255,248,235,.28)'; x.lineWidth = dark ? 2 + r() * 7 : 2 + r() * 4; x.setLineDash(dark ? [90 + r() * 260, 10 + r() * 50] : [40 + r() * 160, 30 + r() * 80]); x.stroke(); } } x.setLineDash([]);
  for (let i = 0; i < 5; i++) { const s = 16 + r() * 20; wrap(r() * N, r() * N, s * 3, (q) => { for (let j = 4; j > 0; j--) { q.beginPath(); q.ellipse(0, 0, s * j * 0.36, s * j * 0.62, 0, 0, TAU); q.strokeStyle = `rgba(34,24,16,${0.22 + (4 - j) * 0.12})`; q.lineWidth = 4; q.stroke(); } }); } grit(15000);
}), 'wood', 'v');
export const thatch = (seed = 5) => feel(sheet(seed, '#b9b0a0', (x, r, { N }) => { for (let j = 0; j < 9; j++) { const y0 = (j / 8) * N; for (let i = 0; i < 1500; i++) { const X = r() * N, L = 60 + r() * 100, v = 120 + r() * 130; x.strokeStyle = `rgba(${v},${v * 0.96},${v * 0.88},.75)`; x.lineWidth = 1 + r() * 2.2; x.beginPath(); x.moveTo(X, y0 - r() * 40); x.lineTo(X + (r() - 0.5) * 26, y0 - L - 30); x.stroke(); } const g = x.createLinearGradient(0, y0 - 6, 0, y0 + 34); g.addColorStop(0, 'rgba(20,14,8,.5)'); g.addColorStop(1, 'rgba(20,14,8,0)'); x.fillStyle = g; x.fillRect(0, y0 - 6, N, 40); } }), '');
// blocks of ice, with cracks and frost
export const iceBlocks = (seed = 4, rows = 5) => feel(sheet(seed, '#dfe6ea', (x, r, { N, blot, grit }) => {
  const h = N / rows; for (let j = 0; rows && j < rows; j++) { const n = 3 + (j % 2), off = r() * N; for (let i = 0; i < n; i++) for (const w of [0, -N]) { const W = N / n, X = ((i * W + off) % N) + w, g = x.createLinearGradient(X, j * h, X + W * 0.6, (j + 1) * h); g.addColorStop(0, 'rgba(255,255,255,.75)'); g.addColorStop(0.5, 'rgba(190,206,218,.5)'); g.addColorStop(1, 'rgba(240,246,250,.6)'); x.fillStyle = g; x.fillRect(X + 3, j * h + 3, W - 6, h - 6); x.strokeStyle = 'rgba(110,140,165,.55)'; x.lineWidth = 4; x.strokeRect(X + 2, j * h + 2, W - 4, h - 4); } }
  for (let i = 0; i < 34; i++) blot(i % 3 ? '255,255,255' : '130,165,195', 0.3, 40 + r() * 140);
  for (let i = 0; i < 46; i++) { let X = r() * N, Y = r() * N, a = r() * TAU; x.strokeStyle = `rgba(255,255,255,${0.35 + r() * 0.5})`; x.lineWidth = 0.8 + r() * 1.8; x.beginPath(); x.moveTo(X, Y); for (let k = 0; k < 6; k++) { a += (r() - 0.5) * 1.1; X += Math.cos(a) * 34; Y += Math.sin(a) * 34; x.lineTo(X, Y); } x.stroke(); } grit(5000, 0.09);
}), '');
export const rockface = (seed = 6) => feel(sheet(seed, '#a8a39c', (x, r, { N, blot, grit, wrap }) => {
  for (let i = 0; i < 120; i++) blot(i % 2 ? '45,40,36' : '240,234,224', 0.16 + r() * 0.14, 30 + r() * 170); for (let i = 0; i < 70; i++) { const s = 60 + r() * 120, a = r() * TAU, n = 5; wrap(r() * N, r() * N, s * 1.3, (q) => { q.rotate(a); q.beginPath(); for (let k = 0; k <= n; k++) q.lineTo(-s + (k / n) * s * 2, Math.sin(k * 2.3 + a) * s * 0.14); q.strokeStyle = 'rgba(28,24,20,.42)'; q.lineWidth = 2 + (i % 4); q.stroke(); q.translate(2, 5); q.strokeStyle = 'rgba(255,250,240,.26)'; q.stroke(); }); } grit(26000);
}), 'stone');
export const mossy = (seed = 7) => feel(sheet(seed, '#8d9080', (x, r, { N, blot }) => { for (let i = 0; i < 90; i++) blot(i % 2 ? '40,44,26' : '235,240,205', 0.2, 30 + r() * 110); for (let i = 0; i < 26000; i++) { const v = 90 + r() * 165, X = r() * N, Y = r() * N, a = r() * TAU, l = 3 + r() * 7; x.strokeStyle = `rgba(${v * 0.95},${v},${v * 0.8},.5)`; x.lineWidth = 1 + r() * 1.6; x.beginPath(); x.moveTo(X, Y); x.lineTo(X + Math.cos(a) * l, Y + Math.sin(a) * l); x.stroke(); } }), '');
// a six-sided comb
export const comb = (seed = 8, n = 6) => feel(sheet(seed, '#7c7468', (x, r, { N, wrap }) => { const W = N / n, m = Math.round(N / (W * 0.866) / 2) * 2, H = N / m; for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const v = 190 + r() * 60; wrap((i + (j % 2) / 2) * W + W / 2, (j + 0.5) * H, W, (q) => { q.beginPath(); for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU + Math.PI / 6; q.lineTo(Math.cos(a) * W * 0.54, Math.sin(a) * H * 0.62); } q.closePath(); q.fillStyle = `rgb(${v},${v * 0.97},${v * 0.9})`; q.fill(); q.strokeStyle = 'rgba(255,255,255,.4)'; q.lineWidth = 3; q.stroke(); }); } }), '');
