import { feel } from '@/lib/grain/feel';
import { hasBold } from '@/lib/fonts';
import { seeded } from './builder';
import { texture } from './officeArt';

// Everything in the prehistoric home that is woven, carved or painted. The
// plain stuffs are pale, so the colours chosen for the room tint them.
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const face = (f, px, w = 700) => `${hasBold(f) ? w : 400} ${px}px ${f}`;
const fit = (x, s, w) => { let t = String(s || 'Untitled'); if (x.measureText(t).width <= w) return t; while (t.length > 1 && x.measureText(`${t}…`).width > w) t = t.slice(0, -1); return `${t}…`; };
const TAU = Math.PI * 2;
// draw something so that it carries on across the edges of a repeating picture
const wrapped = (N, px, py, s, f) => { for (const a of [0, N, -N]) for (const b of [0, N, -N]) if (px + a > -s && px + a < N + s && py + b > -s && py + b < N + s) f(px + a, py + b); };

// Straw laid in courses, the cut ends of each hanging over the next.
export function straw(seed = 3) {
  const N = 1024, c = canvas(N, N), x = c.getContext('2d'), r = seeded(seed), rows = 4, h = N / rows; x.fillStyle = '#4c4438'; x.fillRect(0, 0, N, N); x.lineCap = 'round';
  for (let j = rows; j >= 0; j--) {
    for (let i = 0; i < 1500; i++) { const px = r() * N, top = j * h - h * 0.5 + r() * h * 0.35, l = h * (0.55 + r() * 0.62), lean = (r() - 0.5) * 34, v = 120 + r() * 125; x.strokeStyle = `rgb(${v},${v * 0.95},${v * 0.84})`; x.lineWidth = 1.5 + r() * 3; for (const w of [0, N, -N]) { x.beginPath(); x.moveTo(px + w, top); x.quadraticCurveTo(px + w + lean * 0.2, top + l * 0.5, px + w + lean, top + l); x.stroke(); } }
    const y = j * h + h * 0.52, g = x.createLinearGradient(0, y - 10, 0, y + 60); g.addColorStop(0, 'rgba(20,14,8,0)'); g.addColorStop(0.35, 'rgba(20,14,8,.42)'); g.addColorStop(1, 'rgba(20,14,8,0)'); x.fillStyle = g; x.fillRect(0, y - 10, N, 70);
  }
  return feel(texture(c, true), '');
}
export function bark(seed = 5) {
  const N = 512, c = canvas(N, N), x = c.getContext('2d'), r = seeded(seed); x.fillStyle = '#b9b2a6'; x.fillRect(0, 0, N, N); x.lineCap = 'round';
  for (let i = 0; i < 620; i++) { const px = r() * N, py = r() * N, l = 40 + r() * 150, v = r() < 0.55 ? 50 + r() * 50 : 205 + r() * 50; x.strokeStyle = `rgba(${v},${v * 0.95},${v * 0.88},${0.25 + r() * 0.4})`; x.lineWidth = 1 + r() * 5; wrapped(N, px, py, l, (a, b) => { x.beginPath(); x.moveTo(a, b); x.bezierCurveTo(a + (r() - 0.5) * 12, b + l * 0.3, a + 4, b + l * 0.6, a, b + l); x.stroke(); }); }
  for (let i = 0; i < 5; i++) { const px = r() * N, py = r() * N; for (let k = 4; k; k--) { x.strokeStyle = `rgba(60,48,36,${0.5 - k * 0.06})`; x.lineWidth = 3; x.beginPath(); x.ellipse(px, py, k * 4, k * 8, 0, 0, TAU); x.stroke(); } }
  return feel(texture(c, true), 'wood', 'v');
}
// Rock, clay or trodden earth: blotches, grit and `cracks`.
export function ground(seed = 7, { cracks = 0, grit = 1, blotch = 1 } = {}) {
  const N = 1024, c = canvas(N, N), x = c.getContext('2d'), r = seeded(seed); x.fillStyle = '#cfcac2'; x.fillRect(0, 0, N, N);
  for (let i = 0; i < 260 * blotch; i++) { const px = r() * N, py = r() * N, s = 30 + r() * 150, d = r() < 0.55, a = 0.05 + r() * 0.13; wrapped(N, px, py, s, (p, q) => { const g = x.createRadialGradient(p, q, 0, p, q, s); g.addColorStop(0, d ? `rgba(60,48,38,${a})` : `rgba(255,248,236,${a})`); g.addColorStop(1, 'rgba(120,110,100,0)'); x.fillStyle = g; x.fillRect(p - s, q - s, s * 2, s * 2); }); }
  for (let i = 0; i < 52000 * grit; i++) { const v = r() < 0.5 ? 255 : 40; x.fillStyle = `rgba(${v},${v},${v},${0.05 + r() * 0.1})`; x.fillRect(r() * N, r() * N, 1 + r() * 4, 1 + r() * 3); }
  for (let i = 0; i < 260 * grit; i++) { const s = 2 + r() * 6, px = r() * N, py = r() * N; x.fillStyle = 'rgba(40,30,22,.35)'; x.beginPath(); x.ellipse(px + 1, py + 2, s, s * 0.7, r() * 3, 0, TAU); x.fill(); x.fillStyle = `rgba(${190 + r() * 50},${185 + r() * 45},${175 + r() * 40},.8)`; x.beginPath(); x.ellipse(px, py, s * 0.9, s * 0.6, r() * 3, 0, TAU); x.fill(); }
  const crack = (px, py, a, l, w) => { const pts = [[px, py]]; for (let i = 0; i < l; i++) { a += (r() - 0.5) * 0.9; px += Math.cos(a) * 17; py += Math.sin(a) * 17; pts.push([px, py]); if (w > 1.4 && r() < 0.16) crack(px, py, a + (r() < 0.5 ? 1 : -1) * (0.7 + r() * 0.6), l * 0.5, w * 0.6); } for (const [o, k] of [[1.6, 'rgba(255,248,235,.35)'], [0, 'rgba(38,28,20,.6)']]) { x.strokeStyle = k; x.lineWidth = w; for (const p of [0, N, -N]) for (const q of [0, N, -N]) { x.beginPath(); pts.forEach(([u, v], i) => (i ? x.lineTo(u + p + o, v + q + o) : x.moveTo(u + p + o, v + q + o))); x.stroke(); } } };
  for (let i = 0; i < cracks; i++) crack(r() * N, r() * N, r() * 7, 9 + r() * 16, 1.4 + r() * 2.2);
  return feel(texture(c, true), 'stone');
}
// Basketry: rushes over and under; `coil` for mats sewn from a rope of grass.
export function wicker(seed = 2, coil = false) {
  const N = 512, c = canvas(N, N), x = c.getContext('2d'), r = seeded(seed), n = coil ? 14 : 10, s = N / n; x.fillStyle = '#4d4232'; x.fillRect(0, 0, N, N);
  for (let j = 0; j < n; j++) {
    if (coil) { for (let i = -1; i < n * 3; i++) { const v = 165 + r() * 80; x.fillStyle = `rgb(${v},${v * 0.95},${v * 0.86})`; x.save(); x.translate(i * (s / 3) + (j % 2) * 5, (j + 0.5) * s); x.rotate(0.5); x.beginPath(); x.ellipse(0, 0, s * 0.2, s * 0.56, 0, 0, TAU); x.fill(); x.restore(); } continue; }
    for (let i = 0; i < n; i++) { const over = (i + j) % 2, v = (over ? 205 : 158) + r() * 42, g = x.createLinearGradient(0, j * s, 0, (j + 1) * s); g.addColorStop(0, `rgb(${v * 0.62},${v * 0.58},${v * 0.5})`); g.addColorStop(0.45, `rgb(${v},${v * 0.96},${v * 0.87})`); g.addColorStop(1, `rgb(${v * 0.55},${v * 0.5},${v * 0.44})`); x.fillStyle = g; x.beginPath(); if (over) x.roundRect(i * s - 3, j * s + 3, s + 6, s - 6, 9); else x.roundRect(i * s + s * 0.3, j * s, s * 0.4, s, 4); x.fill(); x.strokeStyle = 'rgba(50,38,24,.28)'; x.lineWidth = 1.5; if (over) for (let k = 1; k < 4; k++) { x.beginPath(); x.moveTo(i * s, j * s + (k * s) / 4); x.lineTo((i + 1) * s, j * s + (k * s) / 4); x.stroke(); } }
  }
  return feel(texture(c, true), 'wood', 'v');
}
export function fur(seed = 8) {
  const N = 1024, c = canvas(N, N), x = c.getContext('2d'), r = seeded(seed); x.fillStyle = '#c9c0b3'; x.fillRect(0, 0, N, N);
  for (let i = 0; i < 90; i++) { const px = r() * N, py = r() * N, s = 50 + r() * 150, d = r() < 0.6; wrapped(N, px, py, s, (p, q) => { const g = x.createRadialGradient(p, q, 0, p, q, s); g.addColorStop(0, d ? 'rgba(74,52,34,.3)' : 'rgba(255,250,238,.3)'); g.addColorStop(1, 'rgba(120,100,80,0)'); x.fillStyle = g; x.fillRect(p - s, q - s, s * 2, s * 2); }); }
  for (let i = 0; i < 26000; i++) { const px = r() * N, py = r() * N, l = 8 + r() * 20, a = 1.2 + Math.sin(px * 0.0123) * 0.5 + (r() - 0.5) * 0.7, v = r() < 0.5 ? 60 + r() * 40 : 225 + r() * 30; x.strokeStyle = `rgba(${v},${v * 0.92},${v * 0.82},.16)`; x.lineWidth = 1 + r(); x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke(); }
  return feel(texture(c, true), '');
}

// ── the painters' animals ── each about 200 long, feet near y = 60, facing left
const line = (x, pts, w) => { x.lineWidth = w; x.beginPath(); pts.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.stroke(); };
const BEASTS = {
  bison(x) { x.beginPath(); x.moveTo(-104, 6); x.bezierCurveTo(-112, -24, -92, -44, -72, -48); x.bezierCurveTo(-52, -92, -10, -86, 18, -56); x.bezierCurveTo(48, -46, 82, -50, 96, -28); x.bezierCurveTo(102, -4, 92, 14, 76, 20); x.bezierCurveTo(30, 30, -20, 34, -52, 24); x.bezierCurveTo(-70, 40, -92, 36, -104, 6); x.fill(); x.lineCap = 'round'; line(x, [[-54, 18], [-60, 44], [-56, 62]], 9); line(x, [[-34, 22], [-30, 46], [-36, 62]], 8); line(x, [[62, 14], [70, 40], [62, 62]], 9); line(x, [[82, 6], [88, 38], [84, 62]], 8); x.lineWidth = 6; x.beginPath(); x.arc(-88, -58, 17, 0.5, 3.4, true); x.stroke(); x.lineWidth = 4; x.beginPath(); x.moveTo(95, -28); x.quadraticCurveTo(116, -20, 110, 12); x.stroke(); },
  deer(x) { x.beginPath(); x.moveTo(-46, -20); x.bezierCurveTo(-20, -34, 40, -34, 62, -22); x.bezierCurveTo(78, -8, 72, 10, 58, 14); x.bezierCurveTo(20, 16, -16, 20, -42, 10); x.bezierCurveTo(-52, -8, -60, -28, -76, -50); x.lineTo(-100, -40); x.lineTo(-104, -49); x.lineTo(-82, -68); x.bezierCurveTo(-64, -66, -58, -38, -46, -20); x.fill(); x.lineCap = 'round'; line(x, [[-38, 8], [-46, 36], [-40, 64]], 5); line(x, [[-26, 10], [-20, 38], [-28, 64]], 5); line(x, [[48, 8], [60, 34], [50, 64]], 5); line(x, [[62, 4], [74, 36], [68, 64]], 5); for (const s of [0, 12]) { x.lineWidth = 4; x.beginPath(); x.moveTo(-78 + s, -66); x.bezierCurveTo(-70 + s, -92, -52 + s, -100, -56 + s, -126); x.stroke(); line(x, [[-70 + s, -88], [-88 + s, -104]], 3.5); line(x, [[-60 + s, -100], [-42 + s, -116]], 3.5); line(x, [[-56 + s, -112], [-72 + s, -126]], 3); } },
  horse(x) { x.beginPath(); x.moveTo(-50, -14); x.bezierCurveTo(-18, -30, 32, -32, 64, -22); x.bezierCurveTo(82, -8, 78, 12, 60, 16); x.bezierCurveTo(20, 26, -16, 26, -44, 14); x.bezierCurveTo(-58, -4, -64, -22, -76, -34); x.bezierCurveTo(-92, -26, -106, -20, -110, -28); x.bezierCurveTo(-106, -46, -90, -60, -76, -66); x.bezierCurveTo(-58, -60, -54, -36, -50, -14); x.fill(); x.lineCap = 'round'; line(x, [[-40, 10], [-54, 36], [-44, 60]], 7); line(x, [[-26, 14], [-20, 40], [-28, 62]], 7); line(x, [[52, 10], [66, 34], [56, 60]], 7); line(x, [[64, 4], [82, 34], [78, 60]], 7); for (let i = 0; i < 9; i++) line(x, [[-78 + i * 4, -64 + i * 5.4], [-70 + i * 4.4, -76 + i * 5.6]], 3.5); x.lineWidth = 6; x.beginPath(); x.moveTo(70, -20); x.bezierCurveTo(96, -20, 94, 10, 88, 30); x.stroke(); },
  hunter(x) { x.lineCap = 'round'; x.beginPath(); x.arc(0, -52, 10, 0, TAU); x.fill(); line(x, [[0, -42], [3, 4]], 10); line(x, [[3, 4], [-15, 32], [-22, 62]], 6); line(x, [[3, 4], [21, 30], [16, 62]], 6); line(x, [[0, -34], [-24, -22], [-42, -40]], 5); line(x, [[0, -34], [24, -44]], 5); line(x, [[-74, -30], [34, -52]], 3.5); },
};
const beast = (x, kind, px, py, s, colour, flip = false) => { x.save(); x.translate(px, py); x.scale(flip ? -s : s, s); x.fillStyle = x.strokeStyle = colour; BEASTS[kind](x); x.restore(); };
function hand(x, px, py, s, turn, r, colour) { // paint blown round a hand held to the wall
  x.save(); x.translate(px, py); x.rotate(turn); const o = canvas(300, 300), q = o.getContext('2d'); q.translate(150, 160); for (let i = 0; i < 2400; i++) { const a = r() * TAU, d = 30 + (r() + r()) * 55; q.globalAlpha = Math.max(0, 0.5 - d / 330); q.fillStyle = colour; q.beginPath(); q.arc(Math.cos(a) * d, Math.sin(a) * d - 8, 1.5 + r() * 4, 0, TAU); q.fill(); }
  q.globalAlpha = 1; q.globalCompositeOperation = 'destination-out'; q.strokeStyle = q.fillStyle = '#000'; q.lineCap = 'round'; q.beginPath(); q.ellipse(0, 10, 24, 28, 0, 0, TAU); q.fill(); [[-19, -52, 11], [-6, -66, 11], [8, -64, 11], [21, -48, 10]].forEach(([a, b, w], i) => { q.lineWidth = w; q.beginPath(); q.moveTo(-15 + i * 10, 0); q.lineTo(a, b); q.stroke(); }); q.lineWidth = 12; q.beginPath(); q.moveTo(-14, 18); q.lineTo(-46, -8); q.stroke(); q.lineWidth = 30; q.beginPath(); q.moveTo(0, 30); q.lineTo(3, 74); q.stroke(); x.scale(s, s); x.drawImage(o, -150, -160); x.restore();
}
// rub away flecks of paint so the rock shows through
const wear = (x, W, H, r, n, k = 0.5) => { x.save(); x.globalCompositeOperation = 'destination-out'; for (let i = 0; i < n; i++) { x.globalAlpha = r() * k; const s = 1 + r() ** 3 * 9; x.beginPath(); x.ellipse(r() * W, r() * H, s, s * 0.6, r() * 3, 0, TAU); x.fill(); } x.restore(); };
const stoneBack = (x, W, H, colour, r) => { x.fillStyle = colour; x.fillRect(0, 0, W, H); for (let i = 0; i < 70; i++) { const px = r() * W, py = r() * H, s = 40 + r() * W * 0.2, g = x.createRadialGradient(px, py, 0, px, py, s); g.addColorStop(0, r() < 0.5 ? 'rgba(40,28,18,.16)' : 'rgba(255,246,228,.16)'); g.addColorStop(1, 'rgba(100,90,80,0)'); x.fillStyle = g; x.fillRect(px - s, py - s, s * 2, s * 2); } for (let i = 0; i < 9000; i++) { const v = r() < 0.5 ? 255 : 30; x.fillStyle = `rgba(${v},${v},${v},.08)`; x.fillRect(r() * W, r() * H, 1 + r() * 4, 1 + r() * 3); } };

// The painted wall: a hunt, and the hands of those who painted it.
export function drawHunt({ c, tex }, s, d) {
  const x = c.getContext('2d'), W = c.width, H = c.height, r = seeded(12), k = W / 1600; x.save(); stoneBack(x, W, H, d.walls, r);
  const o = canvas(W, H), q = o.getContext('2d'); q.scale(k, k); const w = 1600, h = H / k;
  beast(q, 'bison', w * 0.3, h * 0.4, 2.1, d.accent); beast(q, 'bison', w * 0.3 + 6, h * 0.4 + 26, 1.72, 'rgba(30,18,10,.32)'); beast(q, 'horse', w * 0.62, h * 0.31, 1.45, d.ink); beast(q, 'horse', w * 0.78, h * 0.4, 1.15, d.accent); beast(q, 'deer', w * 0.55, h * 0.66, 1.3, d.accent); beast(q, 'deer', w * 0.36, h * 0.76, 0.95, d.ink); beast(q, 'deer', w * 0.2, h * 0.74, 0.85, d.accent);
  [[0.72, 0.7, 0.95], [0.8, 0.66, 1.05], [0.87, 0.73, 0.9]].forEach(([a, b, z]) => beast(q, 'hunter', w * a, h * b, z, d.ink)); hand(q, w * 0.09, h * 0.27, 1.05, -0.2, r, d.accent); hand(q, w * 0.93, h * 0.24, 0.95, 0.25, r, d.ink); hand(q, w * 0.07, h * 0.6, 0.85, 0.15, r, d.ink);
  q.fillStyle = d.accent; for (let i = 0; i < 9; i++) { q.beginPath(); q.arc(w * 0.44 + i * 26, h * 0.13 + Math.sin(i) * 6, 8, 0, TAU); q.fill(); }
  q.globalAlpha = 0.88; q.fillStyle = d.ink; q.textAlign = 'center'; q.font = face(d.font_title, 74 * Math.min(1.25, d.font_size)); q.fillText(s?.title || 'Lore Library', w / 2, h * 0.94); wear(q, w, h, r, 5200); x.globalAlpha = 0.9; x.drawImage(o, 0, 0); x.restore(); tex.needsUpdate = true;
}
// The great stone: the planet's name, cut deep, under a ring of signs.
export function drawGreatStone({ c, tex }, s, d) {
  const x = c.getContext('2d'), W = c.width, H = c.height, r = seeded(5); stoneBack(x, W, H, d.walls, r); const cut = (f) => { x.save(); x.translate(3, 4); x.strokeStyle = x.fillStyle = 'rgba(255,246,226,.5)'; f(); x.restore(); x.strokeStyle = x.fillStyle = d.ink; f(); };
  x.lineCap = x.lineJoin = 'round'; const m = W / 2, cy = H * 0.31;
  cut(() => { x.lineWidth = 9; x.beginPath(); for (let a = 0; a < 26; a += 0.1) { const q = 8 + a * 4.4; x.lineTo(m + Math.cos(a) * q, cy + Math.sin(a) * q); } x.stroke(); x.beginPath(); x.arc(m, cy, 146, 0, TAU); x.stroke(); for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU; line(x, [[m + Math.cos(a) * 162, cy + Math.sin(a) * 162], [m + Math.cos(a) * (i % 2 ? 188 : 208), cy + Math.sin(a) * (i % 2 ? 188 : 208)]], 9); } });
  x.textAlign = 'center'; const name = String(s?.name || s?.title || ''); let f = 150 * d.font_size; do { f -= 4; x.font = face(d.font_title, f); } while (x.measureText(name).width > W * 0.8 && f > 34); cut(() => x.fillText(name, m, H * 0.66)); x.font = `400 ${46 * d.font_size}px ${d.font_text}`; cut(() => x.fillText(fit(x, s?.stat || '', W * 0.78), m, H * 0.74));
  cut(() => { x.lineWidth = 7; for (let i = 0; i < 9; i++) { const px = W * 0.14 + (i * W * 0.72) / 8, py = H * 0.86; x.beginPath(); if (i % 3 === 0) { x.moveTo(px - 24, py + 20); x.lineTo(px, py - 22); x.lineTo(px + 24, py + 20); } else if (i % 3 === 1) { x.arc(px, py, 19, 0, TAU); } else { for (const o of [-14, 0, 14]) { x.moveTo(px - 24, py + o); x.quadraticCurveTo(px - 12, py + o - 12, px, py + o); x.quadraticCurveTo(px + 12, py + o + 12, px + 24, py + o); } } x.stroke(); } }); tex.needsUpdate = true;
}
// Clay tablets: the newest documents.
export function drawTablet({ c, tex }, s, d, from = 0) {
  const x = c.getContext('2d'), W = c.width, H = c.height, k = d.font_size, r = seeded(21 + from); stoneBack(x, W, H, d.clay, r); x.globalAlpha = 0.42; x.fillStyle = d.paper; x.fillRect(0, 0, W, H); x.globalAlpha = 1; x.fillStyle = d.ink; x.textAlign = 'center'; x.font = face(d.font_title, 84 * k); const head = from === 0; if (head) { x.fillText(fit(x, s?.title || 'Documents', W * 0.84), W / 2, 132); x.fillRect(W * 0.2, 162, W * 0.6, 6); }
  x.textAlign = 'left'; x.font = `400 ${52 * k}px ${d.font_text}`; const top = head ? 262 : 130, step = 84 * k, all = s?.lines?.length ? s.lines : head ? [s?.stat || ''] : [], list = all.slice(from, from + Math.max(1, Math.floor((H - top) / step)));
  list.forEach((l, i) => x.fillText(fit(x, l, W * 0.8), W * 0.1, top + i * step));
  for (let y = top + list.length * step; y < H - 60; y += step) for (let px = W * 0.1; px < W * 0.88; px += 30 + r() * 26) { x.save(); x.translate(px, y - 16); x.rotate(r() < 0.5 ? 0 : 1.57); x.globalAlpha = 0.62; x.beginPath(); x.moveTo(-9, -14); x.lineTo(9, -14); x.lineTo(0, 18); x.fill(); x.restore(); } // wedge marks where there is nothing to list
  tex.needsUpdate = true;
}
const hideBack = (x, W, H, d, seed) => { const r = seeded(seed); x.fillStyle = d.paper; x.fillRect(0, 0, W, H); for (let i = 0; i < 60; i++) { const px = r() * W, py = r() * H, s = 60 + r() * W * 0.25, g = x.createRadialGradient(px, py, 0, px, py, s); g.addColorStop(0, r() < 0.6 ? 'rgba(120,78,40,.16)' : 'rgba(255,248,230,.2)'); g.addColorStop(1, 'rgba(120,90,60,0)'); x.fillStyle = g; x.fillRect(px - s, py - s, s * 2, s * 2); } const g = x.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.62); g.addColorStop(0, 'rgba(90,54,24,0)'); g.addColorStop(1, 'rgba(90,54,24,.5)'); x.fillStyle = g; x.fillRect(0, 0, W, H); return r; };
// Boards: a sign on the hide for each, joined by a trail.
export function drawTrail({ c, tex }, s, d) {
  const x = c.getContext('2d'), W = c.width, H = c.height, r = hideBack(x, W, H, d, 9), notes = (s?.lines || []).slice(0, 6), n = Math.max(4, notes.length), cols = Math.ceil(n / 2), at = Array.from({ length: n }, (_, i) => { const row = i < cols ? 0 : 1, col = row ? n - 1 - i : i; return [((col + 0.5) * W) / cols, H * (row ? 0.72 : 0.34) + (r() - 0.5) * 30]; });
  x.strokeStyle = d.accent; x.lineWidth = 7; x.setLineDash([3, 18]); x.lineCap = 'round'; x.beginPath(); at.forEach(([a, b], i) => (i ? x.lineTo(a, b - 40) : x.moveTo(a, b - 40))); x.stroke(); x.setLineDash([]); const kinds = ['deer', 'hunter', 'bison', 'horse'];
  at.forEach(([a, b], i) => { x.fillStyle = d.paper; x.beginPath(); x.arc(a, b - 44, 74, 0, TAU); x.fill(); x.strokeStyle = d.ink; x.lineWidth = 5; x.stroke(); beast(x, kinds[i % 4], a, b - 40, i % 4 === 1 ? 0.8 : 0.52, i % 2 ? d.ink : d.accent); if (notes[i]) { x.fillStyle = d.ink; x.textAlign = 'center'; x.font = face(d.font_text, 34 * d.font_size, 600); x.fillText(fit(x, notes[i], W / cols - 30), a, b + 72); } });
  x.fillStyle = d.ink; x.textAlign = 'center'; x.font = face(d.font_title, 54 * Math.min(1.2, d.font_size)); x.fillText(s?.title || 'Boards', W / 2, H * 0.1); tex.needsUpdate = true;
}
// The year stone: sun, moons and seasons.
export function drawYearStone({ c, tex }, d) {
  const x = c.getContext('2d'), W = c.width, m = W / 2, r = seeded(3); stoneBack(x, W, W, d.walls, r); x.save(); x.translate(m, m); x.lineCap = 'round';
  const cut = (f) => { x.save(); x.translate(3, 4); x.strokeStyle = x.fillStyle = 'rgba(255,246,226,.45)'; f(); x.restore(); x.strokeStyle = x.fillStyle = d.ink; f(); }; x.fillStyle = d.accent; x.globalAlpha = 0.75; x.beginPath(); x.arc(0, 0, m * 0.17, 0, TAU); x.fill(); x.globalAlpha = 1;
  cut(() => { for (const [k, w] of [[0.94, 9], [0.7, 6], [0.42, 6], [0.19, 7]]) { x.lineWidth = w; x.beginPath(); x.arc(0, 0, m * k, 0, TAU); x.stroke(); }
    for (let i = 0; i < 16; i++) { x.save(); x.rotate((i / 16) * TAU); x.beginPath(); x.moveTo(-m * 0.035, -m * 0.22); x.lineTo(0, -m * (i % 2 ? 0.32 : 0.39)); x.lineTo(m * 0.035, -m * 0.22); x.fill(); x.restore(); }
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, px = Math.cos(a) * m * 0.56, py = Math.sin(a) * m * 0.56, k = i / 12; x.lineWidth = 5; x.beginPath(); x.arc(px, py, m * 0.075, 0, TAU); x.stroke(); x.beginPath(); x.arc(px, py, m * 0.075, -Math.PI / 2, Math.PI / 2, k > 0.5); x.ellipse(px, py, Math.abs(Math.cos(k * TAU)) * m * 0.075, m * 0.075, 0, Math.PI / 2, -Math.PI / 2, k < 0.25 || k > 0.75); x.fill(); }
    for (let i = 0; i < 48; i++) { x.save(); x.rotate((i / 48) * TAU); x.lineWidth = i % 4 ? 5 : 10; x.beginPath(); x.moveTo(0, -m * (i % 4 ? 0.78 : 0.75)); x.lineTo(0, -m * 0.88); x.stroke(); x.restore(); } }); x.restore(); tex.needsUpdate = true;
}
// The tree of kin: every kind of creature, painted on a hide.
export function drawKin({ c, tex }, s, d) {
  const x = c.getContext('2d'), W = c.width, H = c.height; hideBack(x, W, H, d, 14); x.strokeStyle = d.ink; x.lineCap = 'round'; const m = W / 2; x.lineWidth = 12; x.beginPath(); x.moveTo(m, H * 0.84); x.bezierCurveTo(m - 20, H * 0.6, m + 20, H * 0.4, m, H * 0.2); x.stroke();
  const spots = [['deer', -1, 0.62], ['horse', 1, 0.56], ['bison', -1, 0.36], ['deer', 1, 0.3]]; spots.forEach(([k, sd, y], i) => { x.lineWidth = 8; x.beginPath(); x.moveTo(m, H * (y + 0.13)); x.quadraticCurveTo(m + sd * W * 0.1, H * (y + 0.1), m + sd * W * 0.24, H * (y + 0.06)); x.stroke(); beast(x, k, m + sd * W * 0.27, H * (y - 0.02), W / 820, i % 2 ? d.ink : d.accent, sd > 0); }); x.lineWidth = 6; x.fillStyle = d.accent; for (let i = 0; i < 9; i++) { const a = -Math.PI * (0.12 + i * 0.095); line(x, [[m, H * 0.2], [m + Math.cos(a) * W * 0.15, H * 0.2 + Math.sin(a) * W * 0.15]], 5); x.beginPath(); x.arc(m + Math.cos(a) * W * 0.17, H * 0.2 + Math.sin(a) * W * 0.17, 9, 0, TAU); x.fill(); }
  x.fillStyle = d.ink; x.textAlign = 'center'; x.font = face(d.font_title, 66 * Math.min(1.2, d.font_size)); x.fillText(s?.title || 'Taxonomy', m, H * 0.94); tex.needsUpdate = true;
}
// The planet, inked on a round hide.
export function drawWorldHide({ c, tex }, planet, d) {
  const x = c.getContext('2d'), W = c.width, m = W / 2; x.globalCompositeOperation = 'source-over'; hideBack(x, W, W, d, 6); if (planet) { x.save(); x.beginPath(); x.arc(m, m, m * 0.8, 0, TAU); x.clip(); x.filter = 'sepia(.55) brightness(1.35) contrast(1.1)'; x.globalAlpha = 0.8; x.globalCompositeOperation = 'multiply'; const pw = planet.width, ph = planet.height; x.drawImage(planet, pw * 0.3, ph * 0.12, ph * 0.76, ph * 0.76, m * 0.2, m * 0.2, m * 1.6, m * 1.6); x.restore(); }
  x.strokeStyle = d.ink; x.lineWidth = 8; x.beginPath(); x.arc(m, m, m * 0.8, 0, TAU); x.stroke(); x.fillStyle = d.accent; for (let i = 0; i < 40; i++) { const a = (i / 40) * TAU; x.beginPath(); x.arc(m + Math.cos(a) * m * 0.87, m + Math.sin(a) * m * 0.87, i % 10 ? 7 : 15, 0, TAU); x.fill(); } tex.needsUpdate = true;
}
// Two words burnt into a plank beside the door.
export function drawPlank({ c, tex }, a, b, d) { const x = c.getContext('2d'), W = c.width, H = c.height, r = seeded(4); x.fillStyle = d.wood; x.fillRect(0, 0, W, H); for (let i = 0; i < 160; i++) { x.fillStyle = r() < 0.5 ? 'rgba(255,230,190,.07)' : 'rgba(20,10,4,.14)'; x.fillRect(0, r() * H, W, 1 + r() * 4); } x.fillStyle = '#f0dcb4'; x.textAlign = 'center'; x.font = face(d.font_title, 92); x.fillText(fit(x, a, W * 0.86), W / 2, H * 0.48); x.font = `400 50px ${d.font_text}`; x.fillText(fit(x, b, W * 0.84), W / 2, H * 0.76); tex.needsUpdate = true; }
