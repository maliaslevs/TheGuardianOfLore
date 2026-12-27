import { feel } from '@/lib/grain/feel';
import { hasBold } from '@/lib/fonts';
import { seeded } from './builder';
import { drawPrint, texture } from './officeArt';
import { drawBeast, paintField } from './heraldry';

// Everything in the medieval tower that is painted, carved or written.
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const face = (f, px, w = 700) => `${hasBold(f) ? w : 400} ${px}px ${f}`;
const fit = (x, s, w) => { let t = String(s || 'Untitled'); if (x.measureText(t).width <= w) return t; while (t.length > 1 && x.measureText(`${t}…`).width > w) t = t.slice(0, -1); return `${t}…`; };
const gild = (x, W, H, metal) => { const g = x.createLinearGradient(0, 0, W, H); [[0, metal], [0.3, '#ffe9b0'], [0.55, metal], [0.8, '#fff0c4'], [1, metal]].forEach(([a, c]) => g.addColorStop(a, c)); return g; };
export const repaint = (t) => { t.needsUpdate = true; };

// Cut stone in courses, pale so the wall's own colour tints it. Repeats every 2.4 m.
export function ashlar(seed = 5, rough = 1) {
  const N = 1024, c = canvas(N, N), x = c.getContext('2d'), r = seeded(seed), rows = 7, h = N / rows; x.fillStyle = '#8d8a85'; x.fillRect(0, 0, N, N);
  for (let j = 0; j < rows; j++) {
    const n = 4 + (j % 2), off = (j % 2 ? 0.37 : 0.1) * (N / n);
    for (let i = -1; i <= n; i++) {
      const w = N / n, v = 205 + r() * 44, px = i * w + off, py = j * h;
      for (const wrap of [0, N, -N]) { x.fillStyle = `rgb(${v},${v - 3},${v - 8})`; x.beginPath(); x.roundRect(px + wrap + 3, py + 3, w - 6, h - 6, 7); x.fill(); x.fillStyle = 'rgba(255,255,255,.3)'; x.fillRect(px + wrap + 6, py + 4, w - 12, 3); x.fillStyle = 'rgba(40,34,26,.22)'; x.fillRect(px + wrap + 6, py + h - 9, w - 12, 5); }
    }
  }
  for (let i = 0; i < 26000 * rough; i++) { const v = r() < 0.5 ? 255 : 70; x.fillStyle = `rgba(${v},${v},${v},.07)`; x.fillRect(r() * N, r() * N, 1 + r() * 4, 1 + r() * 3); }
  for (let i = 0; i < 40; i++) { const px = r() * N, py = r() * N, s = 30 + r() * 90, g = x.createRadialGradient(px, py, 0, px, py, s); g.addColorStop(0, 'rgba(90,78,58,.12)'); g.addColorStop(1, 'rgba(90,78,58,0)'); x.fillStyle = g; x.fillRect(px - s, py - s, s * 2, s * 2); }
  return feel(texture(c, true), 'stone');
}
export function flagstones(seed = 3) {
  const N = 1024, c = canvas(N, N), x = c.getContext('2d'), r = seeded(seed); x.fillStyle = '#77736c'; x.fillRect(0, 0, N, N);
  for (let j = 0; j < 4; j++) { const cuts = [0, 0.22 + r() * 0.1, 0.5 + r() * 0.08, 0.78, 1], y = (j * N) / 4; for (let i = 0; i < 4; i++) { const px = cuts[i] * N, w = (cuts[i + 1] - cuts[i]) * N, v = 178 + r() * 62; x.fillStyle = `rgb(${v},${v - 2},${v - 6})`; x.beginPath(); x.roundRect(px + 3, y + 3, w - 6, N / 4 - 6, 9); x.fill(); } }
  for (let i = 0; i < 30000; i++) { const v = r() < 0.5 ? 255 : 60; x.fillStyle = `rgba(${v},${v},${v},.06)`; x.fillRect(r() * N, r() * N, 1 + r() * 5, 1 + r() * 3); }
  return feel(texture(c, true), 'stone');
}

const spark = (x, px, py, s, n = 8) => { x.beginPath(); for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * Math.PI * 2 - Math.PI / 2, k = i % 2 ? s * 0.2 : i % 4 ? s * 0.55 : s; x.lineTo(px + Math.cos(a) * k, py + Math.sin(a) * k); } x.closePath(); x.fill(); };
// The painted dome: u runs round it, v from the wall (bottom) to the crown.
export function paintDome(c, d, sky, flat = 0.5) { // flat: how high the dome is for its width
  const x = c.getContext('2d'), W = c.width, H = c.height, r = seeded(sky ? 77 : 41), at = (y) => ((y / H) * Math.PI) / 2, wide = (y) => 1 / Math.max(0.18, Math.sin(at(y))), tall = (y) => 1 / Math.hypot(Math.cos(at(y)), flat * Math.sin(at(y))); // so stars stay round on the curve
  x.fillStyle = d.dome; x.fillRect(0, 0, W, H);
  const put = (px, py, f) => { for (const w of [0, W, -W]) { x.save(); x.translate(px + w, py); x.scale(wide(py), tall(py)); f(); x.restore(); } };
  if (sky) {
    const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(0,0,10,.45)'); g.addColorStop(1, 'rgba(0,0,10,.12)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    for (let i = 0; i < 90; i++) { const px = r() * W, py = H * (0.42 + Math.sin(px * 0.009) * 0.17) + (r() - 0.5) * H * 0.34, s = 40 + r() * 120; put(px, py, () => { const q = x.createRadialGradient(0, 0, 0, 0, 0, s); q.addColorStop(0, i % 3 ? 'rgba(120,150,255,.10)' : 'rgba(255,226,170,.10)'); q.addColorStop(1, 'rgba(120,150,255,0)'); x.fillStyle = q; x.fillRect(-s, -s, s * 2, s * 2); }); }
    for (let i = 0; i < 5200; i++) { const band = r() < 0.66, px = r() * W, py = band ? H * (0.42 + Math.sin(px * 0.009) * 0.17) + (r() + r() + r() - 1.5) * H * 0.2 : r() * H, s = 0.5 + r() ** 5 * 3.4; put(px, py, () => { x.fillStyle = `rgba(${i % 4 ? '236,240,255' : '255,226,176'},${0.35 + r() * 0.65})`; x.beginPath(); x.arc(0, 0, s, 0, 7); x.fill(); }); }
    x.fillStyle = '#fff6df'; for (let i = 0; i < 34; i++) { const px = r() * W, py = H * (0.12 + r() * 0.8), s = 8 + r() * 15; put(px, py, () => { const q = x.createRadialGradient(0, 0, 0, 0, 0, s * 1.6); q.addColorStop(0, 'rgba(255,240,205,.6)'); q.addColorStop(1, 'rgba(255,240,205,0)'); x.fillStyle = q; x.fillRect(-s * 2, -s * 2, s * 4, s * 4); x.fillStyle = '#fffaf0'; spark(x, 0, 0, s, 4); }); }
  } else {
    for (let i = 0; i < 9000; i++) { x.fillStyle = `rgba(${r() < 0.5 ? '255,255,255' : '0,0,20'},.045)`; x.fillRect(r() * W, r() * H, 3 + r() * 9, 2 + r() * 4); }
    const n = 12; for (let i = 0; i < n; i++) [[0.5, 0.86, 21], [0.24, 0.66, 14], [0.74, 0.63, 17], [0.48, 0.47, 15], [0.3, 0.93, 9], [0.8, 0.9, 11]].forEach(([a, b, s]) => put(((i + a + (r() - 0.5) * 0.1) / n) * W, b * H, () => { x.fillStyle = d.metal; spark(x, 0, 0, s * 1.45); x.fillStyle = 'rgba(255,240,190,.75)'; spark(x, 0, 0, s * 0.8); }));
    const g = x.createLinearGradient(0, H, 0, H * 0.8); g.addColorStop(0, 'rgba(0,0,0,.35)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, H * 0.8, W, H * 0.2);
  }
}
// The great boss at the crown: a gilded flower on the dome's own blue.
export function paintCrown(c, d) {
  const x = c.getContext('2d'), W = c.width, m = W / 2; x.fillStyle = d.dome; x.fillRect(0, 0, W, W); x.save(); x.translate(m, m); x.strokeStyle = gild(x, m, m, d.metal); x.lineCap = 'round';
  for (let i = 0; i < 12; i++) { x.save(); x.rotate((i / 12) * Math.PI * 2); x.lineWidth = 7; x.beginPath(); x.moveTo(0, -m * 0.14); x.bezierCurveTo(m * 0.24, -m * 0.36, m * 0.18, -m * 0.7, 0, -m * 0.84); x.bezierCurveTo(-m * 0.18, -m * 0.7, -m * 0.24, -m * 0.36, 0, -m * 0.14); x.stroke(); x.lineWidth = 4; x.beginPath(); x.moveTo(0, -m * 0.2); x.lineTo(0, -m * 0.62); x.stroke(); x.beginPath(); x.arc(m * 0.13, -m * 0.76, m * 0.07, 0.6, 5.2); x.stroke(); x.beginPath(); x.arc(-m * 0.13, -m * 0.76, m * 0.07, -2.1, 2.5); x.stroke(); x.restore(); }
  x.lineWidth = 9; for (const k of [0.14, 0.9]) { x.beginPath(); x.arc(0, 0, m * k, 0, 7); x.stroke(); } x.restore();
}
// Carved scrollwork for the band under the dome. Repeats along its length.
export function paintFrieze(c, d) {
  const x = c.getContext('2d'), W = c.width, H = c.height; x.fillStyle = d.columns; x.fillRect(0, 0, W, H); x.fillStyle = 'rgba(0,0,0,.28)'; x.fillRect(0, H * 0.14, W, H * 0.72); x.strokeStyle = gild(x, W, H, d.metal); x.lineCap = 'round';
  x.lineWidth = 7; for (const y of [0.09, 0.91]) { x.beginPath(); x.moveTo(0, H * y); x.lineTo(W, H * y); x.stroke(); }
  const n = 4, w = W / n; for (let i = 0; i < n; i++) { x.save(); x.translate(w * (i + 0.5), H / 2); x.scale(1, i % 2 ? -1 : 1); x.lineWidth = 8; x.beginPath(); x.moveTo(-w / 2, 0); x.bezierCurveTo(-w * 0.2, -H * 0.4, w * 0.2, -H * 0.4, w * 0.2, 0); x.bezierCurveTo(w * 0.2, H * 0.24, -w * 0.12, H * 0.24, -w * 0.08, 0); x.stroke(); x.beginPath(); x.moveTo(w * 0.18, -H * 0.06); x.quadraticCurveTo(w * 0.34, H * 0.24, w / 2, 0); x.stroke(); x.lineWidth = 5; for (const [a, b, q] of [[-0.3, -0.2, -0.8], [0.06, -0.33, 0.3], [0.33, 0.16, 0.9]]) { x.beginPath(); x.ellipse(w * a, H * b, w * 0.075, H * 0.06, q, 0, 7); x.stroke(); } x.restore(); }
}
// A round carpet; `grand` is the sky-coloured mandala that fills the floor.
export function paintRug(c, d, grand) {
  const x = c.getContext('2d'), W = c.width, m = W / 2, r = seeded(9), gold = grand ? 'rgba(206,224,255,.72)' : d.metal; x.fillStyle = d.fabric; x.fillRect(0, 0, W, W); x.save(); x.translate(m, m); x.strokeStyle = gold; x.fillStyle = gold; x.lineCap = 'round';
  const ring = (k, w) => { x.lineWidth = w; x.beginPath(); x.arc(0, 0, m * k, 0, 7); x.stroke(); }, round = (n, f) => { for (let i = 0; i < n; i++) { x.save(); x.rotate((i / n) * Math.PI * 2); f(i); x.restore(); } };
  if (!grand) { x.save(); x.beginPath(); x.arc(0, 0, m * 0.97, 0, 7); x.arc(0, 0, m * 0.7, 0, 7, true); x.fillStyle = d.accent; x.globalAlpha = 0.55; x.fill(); x.restore(); }
  [[0.975, 7], [0.94, 3], [0.71, 6], [0.68, 3], [0.3, 4], [0.1, 4]].forEach(([k, w]) => ring(k, w)); x.lineWidth = 4;
  round(24, (i) => { x.beginPath(); x.moveTo(-m * 0.1, -m * 0.825); x.bezierCurveTo(-m * 0.06, -m * 0.92, m * 0.05, -m * 0.92, m * 0.03, -m * 0.825); x.bezierCurveTo(m * 0.02, -m * 0.77, -m * 0.03, -m * 0.79, -m * 0.01, -m * 0.83); x.stroke(); x.beginPath(); x.ellipse(m * 0.075, -m * (i % 2 ? 0.86 : 0.79), m * 0.03, m * 0.014, i % 2 ? 0.7 : -0.7, 0, 7); x.fill(); });
  round(16, () => { x.beginPath(); x.moveTo(0, -m * 0.1); x.bezierCurveTo(m * 0.07, -m * 0.17, m * 0.05, -m * 0.25, 0, -m * 0.295); x.bezierCurveTo(-m * 0.05, -m * 0.25, -m * 0.07, -m * 0.17, 0, -m * 0.1); grand ? x.fill() : x.stroke(); });
  round(12, (i) => { x.beginPath(); x.moveTo(0, -m * 0.33); x.bezierCurveTo(m * 0.16, -m * 0.42, m * 0.12, -m * 0.58, 0, -m * 0.65); x.bezierCurveTo(-m * 0.12, -m * 0.58, -m * 0.16, -m * 0.42, 0, -m * 0.33); x.stroke(); x.beginPath(); x.moveTo(0, -m * 0.4); x.quadraticCurveTo(m * 0.06, -m * 0.5, 0, -m * 0.58); x.quadraticCurveTo(-m * 0.06, -m * 0.5, 0, -m * 0.4); x.fill(); x.save(); x.rotate(Math.PI / 12); if (i % 2) spark(x, 0, -m * 0.47, m * 0.05); else { x.beginPath(); x.arc(0, -m * 0.55, m * 0.022, 0, 7); x.fill(); } x.restore(); });
  spark(x, 0, 0, m * 0.085); x.restore();
  if (grand) { // the field between the rings, and years of wear
    x.lineCap = 'round'; for (let i = 0; i < 1500; i++) { const a = r() * 6.283, q = m * (0.12 + Math.sqrt(r()) * 0.86), s = 8 + r() * 22; x.save(); x.translate(m + Math.cos(a) * q, m + Math.sin(a) * q); x.rotate(r() * 6.3); x.strokeStyle = `rgba(150,184,240,${0.12 + r() * 0.3})`; x.lineWidth = 2 + r() * 3; x.beginPath(); x.arc(0, 0, s, 0, 2.2 + r() * 2); x.stroke(); x.beginPath(); x.ellipse(s, 0, s * 0.5, s * 0.2, 0.8, 0, 7); x.stroke(); x.restore(); }
    for (let i = 0; i < 700; i++) { const px = r() * W, py = r() * W, s = 20 + r() * 80, g = x.createRadialGradient(px, py, 0, px, py, s); g.addColorStop(0, `rgba(6,10,40,${0.1 + r() * 0.24})`); g.addColorStop(1, 'rgba(6,10,40,0)'); x.fillStyle = g; x.fillRect(px - s, py - s, s * 2, s * 2); }
  }
  for (let i = 0; i < (grand ? 140000 : 60000); i++) { x.fillStyle = `rgba(${r() < 0.4 ? '255,255,255' : '0,0,20'},.085)`; x.fillRect(r() * W, r() * W, 2, 3); } // the pile, a little worn
}

// The planet's own book, open on its stand.
export function drawTome({ c, tex }, s, d) {
  const x = c.getContext('2d'), W = c.width, H = c.height, k = d.font_size, m = W / 2; x.fillStyle = d.paper; x.fillRect(0, 0, W, H);
  const g = x.createLinearGradient(0, 0, W, 0); [[0, 'rgba(90,60,20,.3)'], [0.06, 'rgba(90,60,20,0)'], [0.44, 'rgba(60,40,10,0)'], [0.5, 'rgba(50,30,8,.55)'], [0.56, 'rgba(60,40,10,0)'], [0.94, 'rgba(90,60,20,0)'], [1, 'rgba(90,60,20,.3)']].forEach(([a, q]) => g.addColorStop(a, q)); x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.strokeStyle = d.metal; x.lineWidth = 6; x.strokeRect(46, 46, m - 100, H - 92); x.lineWidth = 2; x.strokeRect(60, 60, m - 128, H - 120);
  const name = String(s?.name || s?.title || ''), cx = m * 0.49; x.fillStyle = d.fabric; x.beginPath(); x.roundRect(cx - 74, 100, 148, 148, 8); x.fill(); x.strokeStyle = d.metal; x.lineWidth = 6; x.stroke(); x.fillStyle = '#f7e3a6'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = face(d.font_title, 122); x.fillText(name.slice(0, 1).toUpperCase(), cx, 180);
  x.textBaseline = 'alphabetic'; x.fillStyle = d.ink; let f = 92 * k; do { f -= 3; x.font = face(d.font_title, f); } while (x.measureText(name).width > m - 170 && f > 28); x.fillText(name, cx, H * 0.62); x.font = `400 ${34 * k}px ${d.font_text}`; x.fillText(fit(x, s?.stat || '', m - 170), cx, H * 0.74); x.fillStyle = d.accent; spark(x, cx, H * 0.85, 22);
  const r = seeded(4); x.fillStyle = d.accent; x.font = face(d.font_title, 78); x.textAlign = 'left'; x.fillText('I', m + 78, 128); x.fillStyle = d.ink; x.globalAlpha = 0.5; for (let i = 0; i < 13; i++) { const y = 88 + i * ((H - 170) / 12), from = m + (i < 2 ? 130 : 76); let at = from; while (at < W - 90) { const w = 14 + r() * 46; x.fillRect(at, y, Math.min(w, W - 80 - at), 5); at += w + 11; } } x.globalAlpha = 1; tex.needsUpdate = true;
}
// An astronomical clock: hours round the rim, the planet's moons and signs within.
export function drawSkyClock({ c, tex }, d) {
  const x = c.getContext('2d'), W = c.width, m = W / 2; x.fillStyle = d.dome; x.fillRect(0, 0, W, W); x.save(); x.translate(m, m); const gold = gild(x, m, m, d.metal); x.strokeStyle = gold; x.fillStyle = gold;
  const ring = (k, w) => { x.lineWidth = w; x.beginPath(); x.arc(0, 0, m * k, 0, 7); x.stroke(); }; [[0.97, 10], [0.74, 6], [0.7, 3], [0.43, 5], [0.2, 4]].forEach(([k, w]) => ring(k, w)); x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = face(d.font_title, W * 0.088, 600);
  ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((n, i) => { const a = (i / 12) * Math.PI * 2; x.save(); x.rotate(a); x.fillText(n, 0, -m * 0.855); x.lineWidth = 3; x.rotate(Math.PI / 12); x.beginPath(); x.moveTo(0, -m * 0.2); x.lineTo(0, -m * 0.7); x.stroke(); x.restore(); const q = a + 0.02; x.save(); x.translate(Math.cos(q) * m * 0.57, Math.sin(q) * m * 0.57); if (i % 3 === 0) spark(x, 0, 0, m * 0.075); else if (i % 3 === 1) { x.beginPath(); x.arc(0, 0, m * 0.05, 0.9, 5.4); x.arc(m * 0.03, 0, m * 0.04, 5.1, 1.2, true); x.fill(); } else { x.lineWidth = 4; x.beginPath(); x.arc(0, 0, m * 0.035, 0, 7); x.stroke(); } x.restore(); });
  for (let i = 0; i < 8; i++) { x.save(); x.rotate((i / 8) * Math.PI * 2); x.beginPath(); x.moveTo(-m * 0.025, -m * 0.22); x.lineTo(0, -m * 0.4); x.lineTo(m * 0.025, -m * 0.22); x.fill(); x.restore(); } x.restore(); tex.needsUpdate = true;
}
// Three guild shields, for the crafts and careers of the planet.
export function drawShield({ c, tex }, i, d) {
  const x = c.getContext('2d'), W = c.width, H = c.height, m = W / 2; x.clearRect(0, 0, W, H); const shape = (g) => { x.beginPath(); x.moveTo(g, g); x.lineTo(W - g, g); x.lineTo(W - g, H * 0.5); x.quadraticCurveTo(W - g, H * 0.82, m, H - g); x.quadraticCurveTo(g, H * 0.82, g, H * 0.5); x.closePath(); };
  shape(4); x.fillStyle = gild(x, W, H, d.metal); x.fill(); shape(26); x.fillStyle = [d.fabric, d.accent, d.wood][i]; x.fill(); x.save(); x.clip(); x.fillStyle = 'rgba(255,255,255,.1)'; x.fillRect(0, 0, m, H); x.restore(); x.save(); x.translate(m, H * 0.42); x.strokeStyle = x.fillStyle = '#f6e0a4'; x.lineCap = 'round'; x.lineJoin = 'round';
  if (i === 0) { x.save(); x.rotate(0.7); x.fillRect(-12, -120, 24, 240); x.fillRect(-62, -130, 124, 56); x.restore(); x.save(); x.rotate(-0.7); x.lineWidth = 12; x.beginPath(); x.moveTo(0, 125); x.lineTo(0, -40); x.stroke(); x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(54, -70, 0, -140); x.quadraticCurveTo(-54, -70, 0, 0); x.fill(); x.restore(); }
  else if (i === 1) { x.lineWidth = 12; x.beginPath(); x.moveTo(0, 110); x.lineTo(0, -120); x.moveTo(-100, -70); x.lineTo(100, -70); x.stroke(); for (const s of [-1, 1]) { x.lineWidth = 5; x.beginPath(); x.moveTo(s * 100, -70); x.lineTo(s * 140, 30); x.lineTo(s * 60, 30); x.closePath(); x.stroke(); x.beginPath(); x.arc(s * 100, 30, 42, 0, Math.PI); x.fill(); } }
  else { x.lineWidth = 14; for (let k = 0; k < 5; k++) { const y = 100 - k * 48; x.beginPath(); x.moveTo(0, y); x.quadraticCurveTo(46, y - 16, 52, y - 58); x.moveTo(0, y); x.quadraticCurveTo(-46, y - 16, -52, y - 58); x.stroke(); } x.beginPath(); x.moveTo(0, 130); x.lineTo(0, -140); x.stroke(); }
  x.restore(); tex.needsUpdate = true;
}

const mixed = (a, b, t) => { const n = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)), p = n(a), q = n(b); return `rgb(${p.map((v, i) => Math.round(v + (q[i] - v) * t)).join()})`; };
const lines = (x, s, w, max) => { const out = []; let l = ''; for (const word of String(s || '').split(/\s+/)) { const t = l ? `${l} ${word}` : word; if (l && x.measureText(t).width > w) { out.push(l); l = word; } else l = t; } if (l) out.push(l); if (out.length > max) { out.length = max; out[max - 1] += '…'; } return out.map((q) => fit(x, q, w)); };
// A length of parchment with folded ends, and words on it.
function scroll(x, cx, cy, w, h, words, d, px) {
  const a = w / 2, b = h / 2; x.save(); x.translate(cx, cy); x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = 16; x.shadowOffsetY = 7;
  for (const s of [-1, 1]) { x.fillStyle = mixed(d.paper, '#4a3318', 0.42); x.beginPath(); x.moveTo(s * (a - h * 0.5), -b * 0.45); x.lineTo(s * (a + h * 0.62), -b * 0.35); x.lineTo(s * (a + h * 0.3), b * 0.52); x.lineTo(s * (a + h * 0.62), b * 1.42); x.lineTo(s * (a - h * 0.5), b * 1.32); x.closePath(); x.fill(); }
  x.fillStyle = d.paper; x.beginPath(); x.moveTo(-a, -b); x.quadraticCurveTo(0, -b - h * 0.14, a, -b); x.lineTo(a, b); x.quadraticCurveTo(0, b - h * 0.14, -a, b); x.closePath(); x.fill(); x.shadowColor = 'transparent'; const g = x.createLinearGradient(-a, 0, a, 0); [[0, 0.34], [0.1, 0], [0.9, 0], [1, 0.34]].forEach(([k, v]) => g.addColorStop(k, `rgba(84,56,22,${v})`)); x.fillStyle = g; x.fill(); x.strokeStyle = mixed(d.ink, d.paper, 0.35); x.lineWidth = 3; x.stroke();
  x.fillStyle = d.ink; x.textAlign = 'center'; x.textBaseline = 'middle'; let f = px; do { f -= 2; x.font = face(d.font_title, f); } while (x.measureText(words).width > w * 0.88 && f > 16); x.fillText(words, 0, -h * 0.02); x.restore();
}
// Boards: proclamations nailed to an oak notice board with iron straps, tied together with cord.
export function drawNotices({ c, tex }, s, d) {
  const x = c.getContext('2d'), W = c.width, H = c.height, r = seeded(12), k = d.font_size, oak = mixed(d.wood, '#74502e', 0.62); x.save(); x.textBaseline = 'alphabetic'; x.fillStyle = '#120c07'; x.fillRect(0, 0, W, H);
  const n = 6; for (let i = 0; i < n; i++) { const y = (i * H) / n, h = H / n - 5; x.save(); x.beginPath(); x.rect(0, y + 2, W, h); x.clip(); x.fillStyle = oak; x.fillRect(0, y, W, h + 4); x.fillStyle = r() < 0.5 ? `rgba(0,0,0,${r() * 0.24})` : `rgba(255,220,170,${r() * 0.12})`; x.fillRect(0, y, W, h + 4);
    const kx = W * (0.1 + r() * 0.8), ky = y + h * (0.3 + r() * 0.4); for (let q = 0; q < 26; q++) { const gy = y + r() * h, a = r() * 9; x.strokeStyle = `rgba(${q % 4 ? '24,13,5' : '255,220,170'},${0.1 + r() * 0.22})`; x.lineWidth = 0.8 + r() * 2.4; x.beginPath(); for (let px = 0; px <= W; px += 18) { const near = Math.exp(-(((px - kx) / 52) ** 2)); const py = gy + Math.sin(px * 0.008 + a) * 5 + Math.sign(gy - ky || 1) * near * 13; px ? x.lineTo(px, py) : x.moveTo(px, py); } x.stroke(); }
    for (let q = 4; q > 0; q--) { x.fillStyle = q % 2 ? 'rgba(20,10,4,.6)' : 'rgba(96,60,30,.6)'; x.beginPath(); x.ellipse(kx, ky, q * 4.4, q * 3, 0.2, 0, 7); x.fill(); } x.fillStyle = 'rgba(255,226,180,.2)'; x.fillRect(0, y + 2, W, 3); x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(0, y + h - 5, W, 8); x.restore(); }
  const iron = (px, py, q) => { const g = x.createRadialGradient(px - q * 0.35, py - q * 0.4, 0, px, py, q); g.addColorStop(0, '#a9a6a2'); g.addColorStop(0.5, '#4d4a48'); g.addColorStop(1, '#1b1918'); x.fillStyle = 'rgba(0,0,0,.45)'; x.beginPath(); x.arc(px + 2, py + 4, q, 0, 7); x.fill(); x.fillStyle = g; x.beginPath(); x.arc(px, py, q, 0, 7); x.fill(); };
  for (const px of [0.045, 0.955]) { const a = W * px, w = 46; x.fillStyle = 'rgba(0,0,0,.4)'; x.fillRect(a - w / 2 + 5, 0, w, H); const g = x.createLinearGradient(a - w / 2, 0, a + w / 2, 0); g.addColorStop(0, '#262423'); g.addColorStop(0.35, '#5a5653'); g.addColorStop(1, '#242221'); x.fillStyle = g; x.fillRect(a - w / 2, 0, w, H); for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(${r() < 0.5 ? '255,255,255' : '0,0,0'},.09)`; x.fillRect(a - w / 2 + r() * w, r() * H, 2 + r() * 4, 2 + r() * 3); } for (let i = 0; i < n; i++) iron(a, ((i + 0.5) * H) / n, 10); }
  const notes = (s?.lines || []).slice(0, 6), many = Math.max(4, notes.length), cols = Math.ceil(many / 2), x0 = W * 0.085, wide = W - x0 * 2, spots = [];
  for (let i = 0; i < many; i++) { const row = i < cols ? 0 : 1, count = row ? many - cols : cols; spots.push([x0 + ((i % cols) + 0.5) * (wide / count), H * (row ? 0.77 : 0.42) + (r() - 0.5) * 12, (r() - 0.5) * 0.11]); }
  const w = Math.min(285, wide / cols - 26), h = H * 0.305;
  spots.forEach(([cx, cy, turn], i) => { // each a torn sheet, its foot curling
    x.save(); x.translate(cx, cy); x.rotate(turn); const a = w / 2, b = h / 2, tear = (n2, p, q) => { for (let j = 1; j <= n2; j++) { const t = j / n2; x.lineTo(p[0] + (q[0] - p[0]) * t + (r() - 0.5) * 7, p[1] + (q[1] - p[1]) * t + (r() - 0.5) * 7); } };
    x.beginPath(); x.moveTo(-a, -b); tear(9, [-a, -b], [a, -b]); tear(7, [a, -b], [a - 3, b]); tear(12, [a - 3, b], [-a + 3, b]); tear(7, [-a + 3, b], [-a, -b]); x.closePath(); x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = 18; x.shadowOffsetY = 9; x.fillStyle = mixed(d.paper, '#c79a55', 0.1 + (i % 3) * 0.1); x.fill(); x.shadowColor = 'transparent'; x.save(); x.clip();
    for (let q = 0; q < 9; q++) { const px = (r() - 0.5) * w, py = (r() - 0.5) * h, z = 20 + r() * 60, g = x.createRadialGradient(px, py, 0, px, py, z); g.addColorStop(0, 'rgba(120,78,28,.17)'); g.addColorStop(1, 'rgba(120,78,28,0)'); x.fillStyle = g; x.fillRect(-a, -b, w, h); }
    const g = x.createLinearGradient(0, -b, 0, b); [[0, 0.3], [0.12, 0], [0.8, 0], [0.9, 0.2], [0.94, -1], [1, 0.42]].forEach(([t, v]) => g.addColorStop(t, v < 0 ? 'rgba(255,248,224,.4)' : `rgba(92,58,20,${v})`)); x.fillStyle = g; x.fillRect(-a - 6, -b - 6, w + 12, h + 12); x.restore(); x.lineWidth = 2.5; x.strokeStyle = 'rgba(82,50,18,.5)'; x.stroke(); x.fillStyle = d.ink; x.textAlign = 'center';
    if (notes[i]) { const f = 31 * k; x.font = face(d.font_title, f); const ls = lines(x, notes[i], w - 40, 3); ls.forEach((l, j) => x.fillText(l, 0, (j - (ls.length - 1) / 2) * f * 1.12 + 4)); x.fillStyle = d.accent; x.fillRect(-w * 0.16, b - 48, w * 0.32, 2.5); spark(x, 0, b - 47, 8, 4); }
    else { x.fillStyle = d.accent; x.font = face(d.font_title, 50); x.textAlign = 'left'; x.fillText('H', -a + 22, -b + 74); x.strokeStyle = d.ink; x.globalAlpha = 0.45; x.lineWidth = 3; for (let j = 0; j < 5; j++) { let px = j < 2 ? -a + 72 : -a + 24; const py = -b + 50 + j * 25; while (px < a - 46) { const q = 10 + r() * 24; x.beginPath(); x.moveTo(px, py); for (let z = 1; z <= 4; z++) x.lineTo(px + (q * z) / 4, py + (z % 2 ? -5 : 1)); x.stroke(); px += q + 9; } } x.globalAlpha = 1; }
    if (i % 2 === 0) { const px = a - 34, py = b - 30; x.fillStyle = d.accent; for (const e of [-1, 1]) { x.save(); x.translate(px, py); x.rotate(e * 0.22); x.globalAlpha = 0.85; x.fillRect(-7, 8, 14, 44); x.restore(); } x.globalAlpha = 1; x.beginPath(); for (let q = 0; q < 14; q++) { const t = (q / 14) * 6.283, z = 24 + r() * 5; x.lineTo(px + Math.cos(t) * z, py + Math.sin(t) * z); } x.closePath(); x.fill(); x.fillStyle = 'rgba(0,0,0,.24)'; x.beginPath(); x.arc(px, py, 17, 0, 7); x.fill(); x.fillStyle = d.accent; x.beginPath(); x.arc(px + 1, py + 1.5, 15.5, 0, 7); x.fill(); x.fillStyle = 'rgba(255,255,255,.4)'; spark(x, px, py, 10, 4); }
    x.restore();
  });
  const nails = spots.map(([cx, cy, t]) => [cx + Math.sin(t) * h * 0.42, cy - Math.cos(t) * h * 0.42]); x.lineCap = 'round';
  for (const [col, wd] of [['rgba(0,0,0,.4)', 8], ['#6d5130', 6.5], ['#b99663', 3.5]]) { x.strokeStyle = col; x.lineWidth = wd; x.setLineDash(wd === 3.5 ? [7, 7] : []); x.beginPath(); nails.forEach(([a, b], i) => { if (!i) { x.moveTo(a, b); return; } const [p, q] = nails[i - 1]; x.quadraticCurveTo((a + p) / 2, (b + q) / 2 + 26, a, b); }); x.save(); if (wd === 8) x.translate(3, 6); x.stroke(); x.restore(); } x.setLineDash([]);
  nails.forEach(([a, b]) => iron(a, b, 11)); scroll(x, W / 2, H * 0.105, W * 0.36, H * 0.125, s?.title || 'Boards', d, 58); x.restore(); tex.needsUpdate = true;
}
// The banner: a beast (or the planet's own picture) on a painted field.
export function drawBanner(sheet, s, d, picture) {
  if (d.banner === 'tree') { drawPrint(sheet, s, d); return; }
  const { c, tex } = sheet, x = c.getContext('2d'), W = c.width, H = c.height, r = seeded(21), gold = d.banner_beast || d.metal, one = d.banner_one || d.fabric, two = d.banner_two || d.accent; x.save(); paintField(x, W, H, d.banner_field, one, two, gold);
  const box = [W / 2, H * 0.435, W * 0.84, H * 0.7];
  if (d.banner === 'own' && picture) { const k = Math.min(box[2] / picture.width, box[3] / picture.height), w = picture.width * k, h = picture.height * k; x.drawImage(picture, box[0] - w / 2, box[1] - h / 2, w, h); }
  else drawBeast(x, d.banner === 'own' ? 'lion' : d.banner, ...box, { g: gold, l: mixed(gold, '#fff6da', 0.68), k: mixed(d.ink, '#120a06', 0.5), a: d.banner_claws || (d.banner_two ? d.banner_two : '#a8382a') });
  x.strokeStyle = gold; x.lineWidth = 7; x.strokeRect(20, 20, W - 40, H - 40); x.lineWidth = 2.5; x.strokeRect(34, 34, W - 68, H - 68); scroll(x, W / 2, H * 0.885, W * 0.66, H * 0.075, s?.title || 'Taxonomy', d, 62 * Math.min(1.25, d.font_size));
  x.globalAlpha = 1; for (let i = 0; i < W; i += 4) { x.fillStyle = `rgba(0,0,0,${0.03 + r() * 0.06})`; x.fillRect(i, 0, 2, H); } for (let i = 0; i < H; i += 4) { x.fillStyle = `rgba(255,255,255,${r() * 0.05})`; x.fillRect(0, i, W, 2); } // the weave
  for (const f of [0.18, 0.5, 0.83]) { const g = x.createLinearGradient(W * (f - 0.13), 0, W * (f + 0.13), 0); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.4, 'rgba(0,0,0,.16)'); g.addColorStop(0.6, 'rgba(255,255,255,.08)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, W, H); } x.restore(); tex.needsUpdate = true;
}
