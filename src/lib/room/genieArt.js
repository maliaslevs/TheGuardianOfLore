import { feel } from '@/lib/grain/feel';
import { hasBold } from '@/lib/fonts';
import { seeded } from './builder';
import { texture } from './officeArt';
import { mixed } from './roomKit';

// Everything in the genie's room that is woven, tiled or written.
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const face = (f, px, w = 700) => `${hasBold(f) ? w : 400} ${px}px ${f}`, TAU = Math.PI * 2;
const fit = (x, s, w) => { let t = String(s || 'Untitled'); if (x.measureText(t).width <= w) return t; while (t.length > 1 && x.measureText(`${t}…`).width > w) t = t.slice(0, -1); return `${t}…`; };
const css = (a, b, t) => `#${mixed(a, b, t).getHexString()}`;
const star = (x, cx, cy, r, n = 8, k = 0.7654, turn = 0) => { x.beginPath(); for (let i = 0; i < n * 2; i++) { const a = turn + (i / (n * 2)) * TAU, q = i % 2 ? r * k : r; x.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q); } x.closePath(); };

// Star-and-cross tiles, pale so the colour of what they are on shows. Repeats.
export function starTiles(seed = 4, n = 4, deep = 1) {
  const N = 1024, c = canvas(N, N), x = c.getContext('2d'), r = seeded(seed), g = N / n; x.fillStyle = '#b9b4ab'; x.fillRect(0, 0, N, N);
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const X = i * g, Y = j * g, v = 214 + ((i % n) * 31 + (j % n) * 17) % 34; x.fillStyle = `rgb(${v},${v},${v})`; star(x, X, Y, g * 0.53, 8, 0.7654, 0); x.fill(); x.lineWidth = 5 * deep; x.strokeStyle = 'rgba(30,20,10,.5)'; x.stroke(); star(x, X, Y, g * 0.33, 8, 0.7654, TAU / 16); x.lineWidth = 4 * deep; x.stroke(); x.fillStyle = 'rgba(70,50,30,.32)'; x.fill(); star(x, X, Y, g * 0.17, 8, 0.45); x.fillStyle = '#fff'; x.fill(); }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const X = (i + 0.5) * g, Y = (j + 0.5) * g; x.strokeStyle = 'rgba(30,20,10,.4)'; x.lineWidth = 4 * deep; star(x, X, Y, g * 0.17, 4, 0.5); x.stroke(); x.fillStyle = 'rgba(255,255,255,.5)'; x.fill(); }
  for (let i = 0; i < 16000; i++) { const v = r() < 0.5 ? 255 : 50; x.fillStyle = `rgba(${v},${v},${v},.05)`; x.fillRect(r() * N, r() * N, 1 + r() * 4, 1 + r() * 3); } return feel(texture(c, true), 'clay');
}
// Cloth woven with teardrops and small flowers, pale. Repeats.
export function brocade(seed = 6) {
  const N = 512, c = canvas(N, N), x = c.getContext('2d'), r = seeded(seed); x.fillStyle = '#c6c6c6'; x.fillRect(0, 0, N, N); x.lineCap = 'round';
  const drop = (cx, cy, k, s) => { x.save(); x.translate(cx, cy); x.scale(k * s, k); x.fillStyle = 'rgba(255,255,255,.82)'; x.strokeStyle = 'rgba(60,60,60,.45)'; x.lineWidth = 3; x.beginPath(); x.moveTo(20, -78); x.bezierCurveTo(-10, -52, 56, -4, 36, 38); x.bezierCurveTo(18, 74, -40, 62, -42, 18); x.bezierCurveTo(-44, -22, 2, -34, 0, -62); x.quadraticCurveTo(4, -78, 20, -78); x.fill(); x.stroke(); x.fillStyle = 'rgba(80,80,80,.4)'; x.beginPath(); x.ellipse(-2, 18, 20, 25, 0.3, 0, TAU); x.fill(); x.fillStyle = 'rgba(255,255,255,.9)'; for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; x.beginPath(); x.arc(-2 + Math.cos(a) * 10, 18 + Math.sin(a) * 12, 4, 0, TAU); x.fill(); } x.restore(); };
  for (const [a, b, s] of [[0.25, 0.27, 1], [0.75, 0.77, -1]]) drop(a * N, b * N, 1.2, s); for (const [a, b] of [[0.75, 0.25], [0.25, 0.75]]) { x.save(); x.translate(a * N, b * N); for (let i = 0; i < 8; i++) { x.rotate(TAU / 8); x.fillStyle = i % 2 ? 'rgba(255,255,255,.8)' : 'rgba(80,80,80,.35)'; x.beginPath(); x.ellipse(0, -30, 9, 22, 0, 0, TAU); x.fill(); } x.fillStyle = '#fff'; x.beginPath(); x.arc(0, 0, 10, 0, TAU); x.fill(); x.restore(); }
  for (let y = 0; y < N; y += 3) { x.fillStyle = `rgba(0,0,0,${0.04 + r() * 0.07})`; x.fillRect(0, y, N, 1); } for (let i = 0; i < N; i += 3) { x.fillStyle = `rgba(255,255,255,${r() * 0.09})`; x.fillRect(i, 0, 1, N); } return feel(texture(c, true), 'cloth');
}
// The great cloth stretched over the ceiling: a sun of petals within borders.
export function paintCanopy(c, d) {
  const x = c.getContext('2d'), W = c.width, m = W / 2, r = seeded(3), gold = css(d.metal, '#ffe9b0', 0.3), night = css(d.fabric, '#05030c', 0.35), warm = css(d.cloth, '#1a0804', 0.12), pale = css(d.paper, d.metal, 0.25); x.fillStyle = night; x.fillRect(0, 0, W, W); x.save(); x.translate(m, m);
  const ringOf = (n, q, f) => { for (let i = 0; i < n; i++) { x.save(); x.rotate((i / n) * TAU); x.translate(0, -m * q); f(i); x.restore(); } }, circle = (q, w, col) => { x.strokeStyle = col; x.lineWidth = w; x.beginPath(); x.arc(0, 0, m * q, 0, TAU); x.stroke(); }, disc = (q, col) => { x.fillStyle = col; x.beginPath(); x.arc(0, 0, m * q, 0, TAU); x.fill(); };
  const petal = (w, h, col, line = gold) => { x.fillStyle = col; x.strokeStyle = line; x.lineWidth = 3; x.beginPath(); x.moveTo(0, h / 2); x.bezierCurveTo(-w, h * 0.12, -w * 0.5, -h * 0.34, 0, -h / 2); x.bezierCurveTo(w * 0.5, -h * 0.34, w, h * 0.12, 0, h / 2); x.fill(); x.stroke(); };
  disc(0.985, warm); disc(0.9, night); ringOf(56, 0.943, (i) => { x.fillStyle = i % 2 ? gold : pale; x.beginPath(); x.moveTo(-m * 0.036, m * 0.03); x.lineTo(0, -m * 0.03); x.lineTo(m * 0.036, m * 0.03); x.fill(); }); circle(0.9, 8, gold); circle(0.875, 3, gold);
  ringOf(32, 0.795, (i) => petal(m * 0.05, m * 0.14, i % 2 ? css(d.accent, '#ffffff', 0.05) : css(d.seats, '#ffffff', 0.08))); circle(0.71, 7, gold); disc(0.7, warm); ringOf(24, 0.6, (i) => { petal(m * 0.075, m * 0.19, i % 2 ? night : css(d.accent, '#000000', 0.15)); x.fillStyle = pale; x.beginPath(); x.arc(0, m * 0.02, m * 0.012, 0, TAU); x.fill(); }); circle(0.49, 7, gold); disc(0.48, night);
  ringOf(16, 0.375, (i) => petal(m * 0.075, m * 0.2, i % 2 ? css(d.cloth, '#ffffff', 0.12) : css(d.seats, '#ffffff', 0.1))); circle(0.26, 6, gold); disc(0.255, css(d.accent, '#000000', 0.2)); ringOf(12, 0.17, () => petal(m * 0.045, m * 0.14, pale, night)); disc(0.075, gold); x.fillStyle = night; star(x, 0, 0, m * 0.05, 8, 0.5); x.fill();
  for (let i = 0; i < 260; i++) { const a = r() * TAU, q = [0.885, 0.72, 0.5, 0.28][i % 4]; x.fillStyle = gold; x.beginPath(); x.arc(Math.cos(a) * m * q, Math.sin(a) * m * q, 3, 0, TAU); x.fill(); } x.restore();
  for (let i = 0; i < W; i += 4) { x.fillStyle = `rgba(0,0,0,${r() * 0.1})`; x.fillRect(i, 0, 2, W); x.fillStyle = `rgba(255,255,255,${r() * 0.04})`; x.fillRect(0, i, W, 2); }
}
// What a pierced lamp throws on the ceiling: rays of small stars.
export function lampLight() {
  const N = 1024, c = canvas(N, N), x = c.getContext('2d'), m = N / 2, r = seeded(9); x.translate(m, m); for (let j = 1; j < 17; j++) { const q = (j / 17) ** 1.25 * m * 0.96, n = 34; for (let i = 0; i < n; i++) { const a = ((i + (j % 2) / 2) / n) * TAU, s = 3 + j * 1.15; x.save(); x.rotate(a); x.translate(q, 0); x.scale(1.6 + j * 0.09, 1); x.fillStyle = `rgba(255,255,255,${(1 - j / 18) * (0.5 + r() * 0.35)})`; star(x, 0, 0, s, 4, 0.55); x.fill(); x.restore(); } }
  const g = x.createRadialGradient(0, 0, 0, 0, 0, m); g.addColorStop(0, 'rgba(255,255,255,.5)'); g.addColorStop(0.35, 'rgba(255,255,255,.12)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(-m, -m, N, N); return texture(c);
}
// Boards: letters tied with ribbon to an embroidered hanging.
export function drawSilks({ c, tex }, s, d) {
  const x = c.getContext('2d'), W = c.width, H = c.height, r = seeded(17), k = d.font_size || 1, gold = css(d.metal, '#ffe9b0', 0.25), cloth = css(d.fabric, '#08040c', 0.2); x.save(); x.fillStyle = cloth; x.fillRect(0, 0, W, H); x.strokeStyle = x.fillStyle = gold;
  for (const [o, w] of [[12, 8], [56, 3]]) { x.lineWidth = w; x.strokeRect(o, o, W - o * 2, H - o * 2); } const run = (n, f) => { for (let i = 0; i < n; i++) f((i + 0.5) / n); }; run(30, (t) => { for (const y of [35, H - 35]) { star(x, 58 + t * (W - 116), y, 13, 4, 0.5); x.fill(); } }); run(16, (t) => { for (const q of [35, W - 35]) { star(x, q, 58 + t * (H - 116), 13, 4, 0.5); x.fill(); } });
  x.globalAlpha = 0.16; for (let j = 0; j < 5; j++) for (let i = 0; i < 9; i++) { x.lineWidth = 3; star(x, W * (0.1 + i * 0.1), H * (0.2 + j * 0.17), 44, 8, 0.7654); x.stroke(); } x.globalAlpha = 1;
  // its title, on a lamp-shaped cartouche
  x.fillStyle = css(d.accent, '#000000', 0.1); x.strokeStyle = gold; x.lineWidth = 6; const w = W * 0.21, y = H * 0.17; x.beginPath(); x.moveTo(W / 2 - w, y); x.quadraticCurveTo(W / 2 - w * 0.86, y - 52, W / 2 - w * 0.55, y - 50); x.lineTo(W / 2 - 40, y - 50); x.quadraticCurveTo(W / 2 - 14, y - 52, W / 2, y - 76); x.quadraticCurveTo(W / 2 + 14, y - 52, W / 2 + 40, y - 50); x.lineTo(W / 2 + w * 0.55, y - 50); x.quadraticCurveTo(W / 2 + w * 0.86, y - 52, W / 2 + w, y); x.quadraticCurveTo(W / 2 + w * 0.86, y + 52, W / 2 + w * 0.55, y + 50); x.lineTo(W / 2 - w * 0.55, y + 50); x.quadraticCurveTo(W / 2 - w * 0.86, y + 52, W / 2 - w, y); x.fill(); x.stroke();
  x.fillStyle = '#fbeec6'; x.textAlign = 'center'; x.textBaseline = 'middle'; const t = s?.title || 'Boards'; let f = 66 * k; do { f -= 2; x.font = face(d.font_title, f); } while (x.measureText(t).width > w * 1.5 && f > 22); x.fillText(t, W / 2, y + 2);
  const notes = (s?.lines || []).slice(0, 6), many = Math.max(4, notes.length), cols = Math.ceil(many / 2), nw = Math.min(290, (W * 0.86) / cols - 26), nh = H * 0.25;
  for (let i = 0; i < many; i++) { const row = i < cols ? 0 : 1, n = row ? many - cols : cols, cx = W * 0.07 + ((i % cols) + 0.5) * ((W * 0.86) / n), cy = H * (row ? 0.79 : 0.46) + (r() - 0.5) * 10; x.save(); x.translate(cx, cy); x.rotate((r() - 0.5) * 0.09); x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = 16; x.shadowOffsetY = 8; x.fillStyle = css(d.paper, '#c79a55', 0.08 + (i % 3) * 0.08); x.fillRect(-nw / 2, -nh / 2, nw, nh); x.shadowColor = 'transparent'; for (const e of [-1, 1]) { const g = x.createLinearGradient(0, (e * nh) / 2 - e * 20, 0, (e * nh) / 2 + e * 9); g.addColorStop(0, 'rgba(120,80,30,.55)'); g.addColorStop(0.5, 'rgba(255,246,220,.7)'); g.addColorStop(1, 'rgba(90,56,20,.6)'); x.fillStyle = g; x.fillRect(-nw / 2 - 7, (e * nh) / 2 - 13, nw + 14, 26); } // rolled at both ends
    x.strokeStyle = d.accent; x.lineWidth = 7; x.beginPath(); x.moveTo(-nw * 0.22, -nh / 2 - 10); x.lineTo(0, -nh / 2 - 46); x.lineTo(nw * 0.22, -nh / 2 - 10); x.stroke(); x.fillStyle = gold; x.beginPath(); x.arc(0, -nh / 2 - 46, 9, 0, TAU); x.fill();
    if (notes[i]) { const q = 33 * k; x.fillStyle = d.ink; x.font = face(d.font_title, q); const words = String(notes[i]).split(/\s+/), ls = []; let l = ''; for (const a of words) { const z = l ? `${l} ${a}` : a; if (l && x.measureText(z).width > nw - 34) { ls.push(l); l = a; } else l = z; } ls.push(l); ls.slice(0, 3).forEach((z, j, a) => x.fillText(fit(x, z, nw - 30), 0, (j - (a.length - 1) / 2) * q * 1.12)); }
    else { x.strokeStyle = d.ink; x.globalAlpha = 0.45; x.lineWidth = 3; for (let j = 0; j < 4; j++) { let px = nw / 2 - 24; const py = -nh * 0.25 + j * nh * 0.17; while (px > -nw / 2 + 30) { const q = 14 + r() * 24; x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px - q / 2, py + 13, px - q, py); x.stroke(); if (r() < 0.5) { x.beginPath(); x.arc(px - q / 2, py - 7, 2.5, 0, TAU); x.stroke(); } px -= q + 9; } } x.globalAlpha = 1; } x.restore(); }
  for (let i = 0; i < W; i += 4) { x.fillStyle = `rgba(0,0,0,${r() * 0.07})`; x.fillRect(i, 0, 2, H); } x.restore(); tex.needsUpdate = true;
}
