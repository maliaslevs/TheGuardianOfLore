import { feel } from '@/lib/grain/feel';
import { hasBold } from '@/lib/fonts';
import { seeded } from './builder';
import { texture } from './officeArt';

// Everything aboard the sea ship that is drawn, painted or carved.
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const face = (f, px, w = 700) => `${hasBold(f) ? w : 400} ${px}px ${f}`;
const TAU = Math.PI * 2;
const rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const mixed = (a, b, t, k = 1) => { const p = rgb(a), q = rgb(b); return `rgba(${p.map((v, i) => Math.round(v + (q[i] - v) * t)).join()},${k})`; };
const fit = (x, s, w) => { let t = String(s || 'Untitled'); if (x.measureText(t).width <= w) return t; while (t.length > 1 && x.measureText(`${t}…`).width > w) t = t.slice(0, -1); return `${t}…`; };
const wrap = (x, s, w, max) => { const out = []; let l = ''; for (const word of String(s || '').split(/\s+/)) { const t = l ? `${l} ${word}` : word; if (l && x.measureText(t).width > w) { out.push(l); l = word; } else l = t; } if (l) out.push(l); if (out.length > max) { out.length = max; out[max - 1] += '…'; } return out.map((q) => fit(x, q, w)); };
// words as large as they fit, up to `px`
const title = (x, s, w, f, px) => { let q = px; do { q -= 2; x.font = face(f, q); } while (x.measureText(s).width > w && q > 14); return q; };

// Ship's planking, pale so the wood's own colour tints it: long boards along x, with
// caulked seams, treenails and butt joints. Repeats.
export function planking(seed = 4, boards = 6, worn = 1) {
  const N = 1024, c = canvas(N, N), x = c.getContext('2d'), r = seeded(seed), h = N / boards;
  for (let j = 0; j < boards; j++) {
    const v = 188 + r() * 52, y = j * h; x.save(); x.beginPath(); x.rect(0, y, N, h); x.clip(); x.fillStyle = `rgb(${v},${v - 2},${v - 6})`; x.fillRect(0, y, N, h);
    for (let i = 0; i < 46; i++) { const gy = y + r() * h, k = 60 + r() * 100, a = r() * 9, n = 1 + Math.floor(r() * 2); x.strokeStyle = `rgba(${k},${k * 0.92},${k * 0.84},${0.07 + r() * 0.2})`; x.lineWidth = 0.7 + r() * 2.8; x.beginPath(); for (let px = 0; px <= N; px += 32) x.lineTo(px, gy + Math.sin((px / N) * TAU * n + a) * (2 + r() * 1.2)); x.stroke(); }
    if (r() < 0.75) { const kx = 60 + r() * (N - 120), ky = y + h * (0.3 + r() * 0.4); for (let q = 5; q > 0; q--) { x.strokeStyle = `rgba(50,36,24,${0.12 + (5 - q) * 0.07})`; x.lineWidth = 2; x.beginPath(); x.ellipse(kx, ky, q * 7, q * 3.4, 0, 0, TAU); x.stroke(); } }
    const joint = r() * N; x.fillStyle = 'rgba(16,10,6,.75)'; x.fillRect(joint, y, 3, h); for (const s of [-16, 16]) for (const f of [0.24, 0.76]) { x.fillStyle = 'rgba(24,16,10,.6)'; x.beginPath(); x.arc(joint + s, y + h * f, 4, 0, TAU); x.fill(); }
    x.fillStyle = 'rgba(255,250,235,.22)'; x.fillRect(0, y + 4, N, 2); x.fillStyle = 'rgba(14,9,5,.85)'; x.fillRect(0, y, N, 4); x.fillStyle = 'rgba(20,12,6,.25)'; x.fillRect(0, y + h - 5, N, 5); x.restore();
  }
  for (let i = 0; i < 9000 * worn; i++) { const v = r() < 0.5 ? 255 : 40; x.fillStyle = `rgba(${v},${v},${v},.05)`; x.fillRect(r() * N, r() * N, 3 + r() * 22, 1 + r() * 2); }
  return feel(texture(c, true), 'wood', 'u');
}
// Laid rope, for a tube: the strands wind round it.
export function ropeTwist() {
  const c = canvas(64, 64), x = c.getContext('2d'); x.fillStyle = '#e9e4da'; x.fillRect(0, 0, 64, 64); x.lineCap = 'round';
  for (let i = -3; i < 5; i++) { x.strokeStyle = 'rgba(70,52,30,.62)'; x.lineWidth = 5; x.beginPath(); x.moveTo(i * 32 - 12, 76); x.lineTo(i * 32 + 44, -12); x.stroke(); x.strokeStyle = 'rgba(255,252,240,.6)'; x.lineWidth = 4; x.beginPath(); x.moveTo(i * 32 + 2, 76); x.lineTo(i * 32 + 58, -12); x.stroke(); }
  return feel(texture(c, true), 'cloth');
}
// Carved scrollwork with shells and leaves; light and shade only. Repeats along its length.
export function carving() {
  const W = 1024, H = 256, c = canvas(W, H), x = c.getContext('2d'); x.fillStyle = '#8b8781'; x.fillRect(0, 0, W, H); x.lineCap = 'round';
  const cut = (f) => { for (const [col, w, dx, dy] of [['rgba(24,14,6,.75)', 20, 4, 6], ['#d8d3ca', 14, 0, 0], ['rgba(255,252,240,.75)', 4, -2, -3]]) { x.save(); x.translate(dx, dy); x.strokeStyle = x.fillStyle = col; x.lineWidth = w; f(col); x.restore(); } };
  for (const y of [14, H - 14]) { x.fillStyle = '#c9c4bb'; x.fillRect(0, y - 14, W, 28); x.fillStyle = 'rgba(20,12,5,.7)'; x.fillRect(0, y < 99 ? y + 14 : y - 18, W, 4); for (let i = 0; i < 64; i++) { x.fillStyle = 'rgba(30,18,8,.55)'; x.beginPath(); x.arc(i * 16 + 9, y + 2, 6, 0, TAU); x.fill(); x.fillStyle = '#e6e1d7'; x.beginPath(); x.arc(i * 16 + 8, y, 5, 0, TAU); x.fill(); } }
  const n = 4, w = W / n; for (let i = 0; i < n; i++) {
    const X = w * (i + 0.5), s = i % 2 ? -1 : 1; x.save(); x.translate(X, H / 2); x.scale(1, s);
    cut(() => { x.beginPath(); x.moveTo(-w / 2, 0); x.bezierCurveTo(-w * 0.3, -72, w * 0.06, -76, w * 0.12, -14); x.bezierCurveTo(w * 0.14, 34, -w * 0.12, 40, -w * 0.1, 2); x.stroke(); x.beginPath(); x.moveTo(w * 0.11, -26); x.bezierCurveTo(w * 0.2, 50, w * 0.36, 44, w / 2, 0); x.stroke(); });
    for (const [px, py, a] of [[-0.34, -0.12, -0.5], [-0.2, -0.27, 0.1], [0.24, 0.2, 0.5], [0.36, 0.08, -0.3], [0.02, 0.17, 1.2]]) cut(() => { x.beginPath(); x.ellipse(w * px, H * py, 21, 8, a, 0, TAU); x.fill(); }); x.restore();
  }
  return feel(texture(c, true), 'wood', 'u');
}

const speckle = (x, W, H, n, r, dark = '80,50,20') => { for (let i = 0; i < n; i++) { const px = r() * W, py = r() * H, s = W * (0.02 + r() * 0.09), g = x.createRadialGradient(px, py, 0, px, py, s); g.addColorStop(0, `rgba(${dark},.12)`); g.addColorStop(1, `rgba(${dark},0)`); x.fillStyle = g; x.fillRect(px - s, py - s, s * 2, s * 2); } };
const aged = (x, W, H, d, r, k = 1) => { x.fillStyle = d.paper; x.fillRect(0, 0, W, H); speckle(x, W, H, 26, r); const g = x.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.hypot(W, H) * 0.56); g.addColorStop(0, 'rgba(96,60,20,0)'); g.addColorStop(1, `rgba(96,60,20,${0.42 * k})`); x.fillStyle = g; x.fillRect(0, 0, W, H); };
// a compass rose, `m` from the middle to a point
export function rose(x, cx, cy, m, d) {
  x.save(); x.translate(cx, cy); x.strokeStyle = d.ink; x.lineWidth = m * 0.02; for (const k of [0.62, 0.68]) { x.beginPath(); x.arc(0, 0, m * k, 0, TAU); x.stroke(); }
  for (const [n, l, w, off] of [[8, 0.6, 0.09, Math.PI / 8], [4, 0.78, 0.13, Math.PI / 4], [4, 1, 0.16, 0]]) for (let i = 0; i < n; i++) { x.save(); x.rotate((i / n) * TAU + off); for (const s of [-1, 1]) { x.beginPath(); x.moveTo(0, -m * l); x.lineTo(s * m * w, -m * w); x.lineTo(0, 0); x.closePath(); x.fillStyle = s < 0 ? d.ink : n === 4 && !off ? d.accent : d.paper; x.fill(); x.lineWidth = m * 0.012; x.stroke(); } x.restore(); }
  x.fillStyle = d.accent; x.beginPath(); x.moveTo(0, -m * 1.24); x.quadraticCurveTo(m * 0.13, -m * 1.1, 0, -m * 1.02); x.quadraticCurveTo(-m * 0.13, -m * 1.1, 0, -m * 1.24); x.fill(); x.restore();
}
// A sea chart of the planet: its own coasts, inked on old paper, with a rose and bearings.
export function drawChart({ c, tex }, planet, name, d) {
  const x = c.getContext('2d'), W = c.width, H = c.height, r = seeded(23), m = W * 0.035; x.save(); aged(x, W, H, d, r);
  const [cx, cy, mw, mh] = [W / 2, H / 2, W - m * 2, H - m * 2];
  if (planet) {
    try { // where the sea is blue it is left as paper, and the shore is drawn along its edge
      const w = 640, h = Math.round((w * mh) / mw), s = canvas(w, h), q = s.getContext('2d', { willReadFrequently: true }); q.drawImage(planet, 0, planet.height * 0.14, planet.width, planet.height * 0.72, 0, 0, w, h); const im = q.getImageData(0, 0, w, h), a = im.data, sea = new Uint8Array(w * h), ink = rgb(d.ink), pap = rgb(d.paper);
      for (let i = 0; i < w * h; i++) { const [R, G, B] = [a[i * 4], a[i * 4 + 1], a[i * 4 + 2]]; sea[i] = B > R * 1.12 && B >= G * 0.98 ? 1 : 0; }
      const at = (i, j) => sea[Math.max(0, Math.min(h - 1, j)) * w + ((i + w) % w)];
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
        const k = j * w + i, v = (a[k * 4] * 0.3 + a[k * 4 + 1] * 0.59 + a[k * 4 + 2] * 0.11) / 255, wet = sea[k]; let edge = 0, near = 0; for (const [p, o] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { if (at(i + p, j + o) !== wet) edge = 1; if (wet && (!at(i + p * 4, j + o * 4) || !at(i + p * 7, j + o * 7))) near = 1; }
        const t = edge ? 0.85 : wet ? (near && j % 3 === 0 ? 0.3 : 0) : 0.16 + (0.6 - v) * 0.5; for (let e = 0; e < 3; e++) a[k * 4 + e] = pap[e] * (wet ? 0.97 : 0.86) + (ink[e] - pap[e]) * Math.max(0, Math.min(1, t)); a[k * 4 + 3] = wet && !edge && !near ? 0 : 235;
      }
      q.putImageData(im, 0, 0); x.drawImage(s, m, m, mw, mh);
    } catch { x.globalAlpha = 0.5; x.globalCompositeOperation = 'multiply'; x.drawImage(planet, m, m, mw, mh); x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1; }
  }
  const [rx, ry] = [W * 0.79, H * 0.72]; x.strokeStyle = mixed(d.ink, d.paper, 0.4, 0.55); x.lineWidth = 1.6; x.save(); x.beginPath(); x.rect(m, m, mw, mh); x.clip(); for (const [px, py] of [[rx, ry], [W * 0.2, H * 0.3]]) for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * W * 1.2, py + Math.sin(a) * W * 1.2); x.stroke(); } x.restore();
  x.strokeStyle = d.accent; x.lineWidth = 5; x.setLineDash([18, 14]); x.beginPath(); x.moveTo(W * 0.12, H * 0.8); x.bezierCurveTo(W * 0.3, H * 0.5, W * 0.44, H * 0.9, W * 0.58, H * 0.46); x.stroke(); x.setLineDash([]); x.lineWidth = 7; for (const s of [-1, 1]) { x.beginPath(); x.moveTo(W * 0.58 - 14, H * 0.46 - 14 * s); x.lineTo(W * 0.58 + 14, H * 0.46 + 14 * s); x.stroke(); }
  rose(x, rx, ry, H * 0.13, d); x.strokeStyle = d.ink; x.lineWidth = 3; x.strokeRect(m, m, mw, mh); x.strokeRect(m - 14, m - 14, mw + 28, mh + 28); x.fillStyle = d.ink; for (let i = 0; i < 24; i += 2) { x.fillRect(m + (mw * i) / 24, m - 14, mw / 24, 14); x.fillRect(m + (mw * i) / 24, m + mh, mw / 24, 14); } for (let i = 0; i < 16; i += 2) { x.fillRect(m - 14, m + (mh * i) / 16, 14, mh / 16); x.fillRect(m + mw, m + (mh * i) / 16, 14, mh / 16); }
  const words = name || 'Uncharted waters', px = title(x, words, W * 0.34, d.font_title, H * 0.105), tw = x.measureText(words).width; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = d.paper; x.globalAlpha = 0.88; x.fillRect(cx - tw / 2 - 26, m + 18, tw + 52, px * 1.3); x.globalAlpha = 1; x.strokeRect(cx - tw / 2 - 26, m + 18, tw + 52, px * 1.3); x.fillStyle = d.ink; x.fillText(words, cx, m + 18 + px * 0.68);
  x.strokeStyle = 'rgba(70,42,14,.28)'; x.lineWidth = 3; for (const f of [1 / 3, 2 / 3]) { x.beginPath(); x.moveTo(W * f, 0); x.lineTo(W * f + 4, H); x.stroke(); } x.beginPath(); x.moveTo(0, cy); x.lineTo(W, cy + 3); x.stroke(); x.restore(); tex.needsUpdate = true;
}
const scrawl = (x, from, to, y, r, s = 1) => { let at = from; x.beginPath(); while (at < to) { const w = Math.min(to - at, (14 + r() * 46) * s); x.moveTo(at, y); for (let q = at; q < at + w; q += 5 * s) x.lineTo(q + 2.5 * s, y + (r() - 0.6) * 11 * s); at += w + 11 * s; } x.stroke(); };
// The captain's log, open at today.
export function drawLog({ c, tex }, s, d) {
  const x = c.getContext('2d'), W = c.width, H = c.height, m = W / 2, r = seeded(5), k = d.font_size || 1; x.save(); aged(x, W, H, d, r, 0.7);
  const g = x.createLinearGradient(0, 0, W, 0); [[0.42, 0], [0.5, 0.6], [0.58, 0]].forEach(([a, v]) => g.addColorStop(a, `rgba(46,28,8,${v})`)); x.fillStyle = g; x.fillRect(0, 0, W, H);
  const name = String(s?.name || s?.title || ''); x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.fillStyle = d.ink; title(x, name, m - 130, d.font_title, 118 * k); x.fillText(name, m * 0.49, H * 0.27); x.fillStyle = d.accent; x.fillRect(m * 0.27, H * 0.315, m * 0.44, 3); rose(x, m * 0.49, H * 0.57, H * 0.17, d); x.fillStyle = d.ink; x.font = `400 ${36 * k}px ${d.font_text}`; x.fillText(fit(x, s?.stat || '', m - 120), m * 0.49, H * 0.87);
  x.textAlign = 'left'; x.fillStyle = d.accent; x.font = face(d.font_title, 62 * k); x.fillText(fit(x, 'Ship’s log', m - 130), m + 76, H * 0.16); x.strokeStyle = d.ink; x.globalAlpha = 0.62; x.lineWidth = 2.6; x.lineJoin = 'round'; for (let i = 0; i < 11; i++) { const y = H * 0.25 + i * H * 0.062; scrawl(x, m + (i === 0 || i === 6 ? 120 : 76), W - 80 - (i === 5 || i === 10 ? 190 : r() * 40), y, r); }
  x.restore(); tex.needsUpdate = true;
}
// a head drawn in a few strokes, for a poster; no two alike
function portrait(x, r, w, d) {
  const h = w * 1.2; x.save(); x.strokeStyle = x.fillStyle = d.ink; x.lineCap = 'round'; x.lineWidth = w * 0.022; const hat = Math.floor(r() * 4), beard = r() < 0.55, patch = r() < 0.4, long = r() < 0.5;
  x.fillStyle = mixed(d.ink, d.paper, 0.62); x.beginPath(); x.moveTo(-w * 0.42, h * 0.5); x.quadraticCurveTo(-w * 0.36, h * 0.24, -w * 0.1, h * 0.22); x.lineTo(w * 0.1, h * 0.22); x.quadraticCurveTo(w * 0.36, h * 0.24, w * 0.42, h * 0.5); x.closePath(); x.fill(); x.stroke();
  if (long) { x.fillStyle = mixed(d.ink, d.paper, 0.25); for (const s of [-1, 1]) { x.beginPath(); x.moveTo(s * w * 0.15, -h * 0.18); x.quadraticCurveTo(s * w * 0.32, h * 0.08, s * w * 0.21, h * 0.26); x.lineTo(s * w * 0.1, h * 0.2); x.closePath(); x.fill(); } }
  x.fillStyle = mixed(d.paper, d.ink, 0.12); x.beginPath(); x.ellipse(0, 0, w * 0.2, h * 0.225, 0, 0, TAU); x.fill(); x.stroke(); x.fillStyle = d.ink;
  for (const s of [-1, 1]) { x.beginPath(); x.ellipse(s * w * 0.08, -h * 0.03, w * 0.024, w * 0.017, 0, 0, TAU); x.fill(); x.beginPath(); x.moveTo(s * w * 0.035, -h * 0.075); x.lineTo(s * w * 0.125, -h * (0.08 + r() * 0.02)); x.stroke(); } if (patch) { x.beginPath(); x.ellipse(w * 0.08, -h * 0.03, w * 0.05, w * 0.045, 0, 0, TAU); x.fill(); x.beginPath(); x.moveTo(-w * 0.17, -h * 0.11); x.lineTo(w * 0.19, h * 0.01); x.stroke(); }
  x.beginPath(); x.moveTo(0, -h * 0.02); x.lineTo(-w * 0.025, h * 0.05); x.lineTo(w * 0.015, h * 0.055); x.stroke(); x.beginPath(); x.moveTo(-w * 0.055, h * 0.11); x.quadraticCurveTo(0, h * (0.1 + r() * 0.03), w * 0.055, h * 0.11); x.stroke(); if (beard) { x.beginPath(); for (let i = 0; i < 26; i++) { const a = 0.35 + (i / 25) * (Math.PI - 0.7), q = w * (0.14 + r() * 0.03); x.moveTo(Math.cos(a) * q, Math.sin(a) * q * 1.15 + h * 0.02); x.lineTo(Math.cos(a) * w * 0.22, Math.sin(a) * w * (0.27 + r() * 0.06)); } x.stroke(); }
  x.beginPath(); if (hat === 0) { x.moveTo(-w * 0.4, -h * 0.12); x.quadraticCurveTo(-w * 0.2, -h * 0.4, 0, -h * 0.36); x.quadraticCurveTo(w * 0.2, -h * 0.4, w * 0.4, -h * 0.12); x.quadraticCurveTo(0, -h * 0.22, -w * 0.4, -h * 0.12); } else if (hat === 1) { x.ellipse(0, -h * 0.14, w * 0.22, h * 0.13, 0, Math.PI, 0); x.lineTo(w * 0.3, -h * 0.02); x.lineTo(w * 0.18, -h * 0.13); } else if (hat === 2) { x.ellipse(0, -h * 0.15, w * 0.37, h * 0.035, 0, 0, TAU); x.moveTo(-w * 0.17, -h * 0.16); x.lineTo(-w * 0.13, -h * 0.36); x.lineTo(w * 0.13, -h * 0.36); x.lineTo(w * 0.17, -h * 0.16); } else for (let i = 0; i < 18; i++) { const a = Math.PI * (1 + i / 17); x.moveTo(Math.cos(a) * w * 0.17, Math.sin(a) * h * 0.17); x.lineTo(Math.cos(a) * w * (0.24 + r() * 0.05), Math.sin(a) * h * (0.25 + r() * 0.05)); }
  x.fillStyle = mixed(d.ink, d.paper, 0.1); x.fill(); x.stroke(); x.restore();
}
// Boards: posters pinned over one another, one for each board. The picture's own ground is clear.
export function drawPosters({ c, tex }, s, d) {
  const x = c.getContext('2d'), W = c.width, H = c.height, r = seeded(31), k = Math.min(1.25, d.font_size || 1), notes = (s?.lines || []).slice(0, 6); x.clearRect(0, 0, W, H); x.save(); x.textAlign = 'center'; x.textBaseline = 'alphabetic';
  const sheet = (cx, cy, w, h, turn, f) => { x.save(); x.translate(cx, cy); x.rotate(turn); const a = w / 2, b = h / 2; x.beginPath(); x.moveTo(-a, -b); const edge = (p, q, n) => { for (let i = 1; i <= n; i++) { const t = i / n; x.lineTo(p[0] + (q[0] - p[0]) * t + (r() - 0.5) * 6, p[1] + (q[1] - p[1]) * t + (r() - 0.5) * 6); } }; edge([-a, -b], [a, -b], 9); edge([a, -b], [a, b], 11); edge([a, b], [-a, b], 9); edge([-a, b], [-a, -b], 11); x.closePath(); x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = 16; x.shadowOffsetY = 7; x.fillStyle = mixed(d.paper, '#b98c4c', 0.08 + r() * 0.24); x.fill(); x.shadowColor = 'transparent'; x.save(); x.clip(); x.translate(-a, -b); speckle(x, w, h, 9, r); x.restore(); x.strokeStyle = 'rgba(84,52,18,.45)'; x.lineWidth = 2; x.stroke(); f(a, b); x.fillStyle = '#2b2622'; x.beginPath(); x.arc((r() - 0.5) * 12, -b + 13, 6.5, 0, TAU); x.fill(); x.fillStyle = 'rgba(255,255,255,.4)'; x.beginPath(); x.arc(-2, -b + 11, 2, 0, TAU); x.fill(); x.restore(); };
  for (let i = 0; i < 9; i++) sheet(W * (0.09 + r() * 0.82), H * (0.12 + r() * 0.76), 130 + r() * 70, 150 + r() * 90, (r() - 0.5) * 0.3, (a, b) => { x.strokeStyle = d.ink; x.globalAlpha = 0.4; x.lineWidth = 2; for (let j = 0; j < 6; j++) scrawl(x, -a + 18, a - 18 - r() * 40, -b + 42 + j * 24, r, 0.8); x.globalAlpha = 1; });
  const spots = []; for (let i = 0; i < 6; i++) spots.push([W * (0.175 + (i % 3) * 0.325) + (r() - 0.5) * 14, H * (i < 3 ? 0.27 : 0.73) + (r() - 0.5) * 14, (r() - 0.5) * 0.09]);
  spots.forEach(([px, py, t], i) => sheet(px, py, W * 0.27, H * 0.44, t, (a, b) => {
    x.fillStyle = d.ink; const head = ['WANTED', 'NOTICE', 'WANTED', 'REWARD', 'WANTED', 'NOTICE'][i]; title(x, head, a * 1.62, d.font_title, b * 0.44); x.fillText(head, 0, -b * 0.62); x.save(); x.translate(0, -b * 0.08); x.fillStyle = mixed(d.paper, d.ink, 0.14); x.fillRect(-a * 0.62, -b * 0.42, a * 1.24, b * 0.84); x.strokeStyle = d.ink; x.lineWidth = 2; x.strokeRect(-a * 0.62, -b * 0.42, a * 1.24, b * 0.84); x.beginPath(); x.rect(-a * 0.62, -b * 0.42, a * 1.24, b * 0.84); x.clip(); portrait(x, r, a * 1.05, d); x.restore();
    if (notes[i]) { const f = 40 * k; x.font = face(d.font_title, f); const ls = wrap(x, notes[i], a * 1.74, 2); x.fillStyle = d.accent; ls.forEach((l, j) => x.fillText(l, 0, b * (ls.length > 1 ? 0.56 : 0.66) + j * f * 0.98)); } else { x.strokeStyle = d.ink; x.globalAlpha = 0.5; x.lineWidth = 2.4; for (let j = 0; j < 3; j++) scrawl(x, -a * 0.66, a * (0.66 - j * 0.12), b * (0.53 + j * 0.14), r, 0.8); x.globalAlpha = 1; }
  }));
  x.restore(); tex.needsUpdate = true;
}
// An oil painting of a ship under full sail. `storm`: a dark one.
export function drawShip({ c, tex }, d, storm = false) {
  const x = c.getContext('2d'), W = c.width, H = c.height, r = seeded(storm ? 14 : 9), sea = H * 0.66; x.save();
  let g = x.createLinearGradient(0, 0, 0, sea); (storm ? [[0, '#1d2734'], [0.6, '#51606a'], [1, '#b9a97e']] : [[0, '#5b7d96'], [0.55, '#c3b48f'], [1, '#f0c887']]).forEach(([a, q]) => g.addColorStop(a, q)); x.fillStyle = g; x.fillRect(0, 0, W, H);
  for (let i = 0; i < 240; i++) { const px = r() * W, py = r() ** 0.8 * sea * 0.9, s = W * (0.03 + r() * 0.1), q = x.createRadialGradient(px, py, 0, px, py, s); const col = storm ? (r() < 0.6 ? '24,30,40' : '150,150,140') : r() < 0.5 ? '255,240,212' : '122,118,124'; q.addColorStop(0, `rgba(${col},.2)`); q.addColorStop(1, `rgba(${col},0)`); x.fillStyle = q; x.save(); x.translate(px, py); x.scale(1.9, 0.7); x.translate(-px, -py); x.fillRect(px - s, py - s, s * 2, s * 2); x.restore(); }
  g = x.createLinearGradient(0, sea, 0, H); (storm ? [[0, '#5c6a66'], [1, '#101d26']] : [[0, '#8fa08c'], [0.3, '#4d7379'], [1, '#17343f']]).forEach(([a, q]) => g.addColorStop(a, q)); x.fillStyle = g; x.fillRect(0, sea, W, H - sea);
  const waves = (y0, y1, n) => { for (let i = 0; i < n; i++) { const t = r(), y = y0 + (y1 - y0) * t, w = W * (0.03 + t * 0.12) * (0.4 + r()), px = r() * W, a = H * (0.004 + t * 0.016) * (storm ? 2 : 1); x.strokeStyle = r() < 0.4 ? `rgba(236,240,226,${0.2 + r() * 0.35})` : `rgba(10,30,38,${0.2 + r() * 0.25})`; x.lineWidth = 1 + t * 5; x.beginPath(); x.moveTo(px - w, y); x.quadraticCurveTo(px - w * 0.4, y - a * 2, px, y); x.quadraticCurveTo(px + w * 0.4, y + a * 1.6, px + w, y - a * 0.4); x.stroke(); } }; waves(sea, H * 0.84, 260);
  x.save(); x.translate(W * 0.5, H * 0.72); x.rotate(storm ? -0.12 : -0.025); const u = H * 0.01; // the ship, about a hundred u long
  const hull = () => { x.beginPath(); x.moveTo(-41 * u, -14 * u); x.lineTo(-37 * u, -1 * u); x.quadraticCurveTo(-34 * u, 6 * u, -20 * u, 6.5 * u); x.lineTo(22 * u, 6.5 * u); x.quadraticCurveTo(33 * u, 5 * u, 40 * u, -8 * u); x.quadraticCurveTo(26 * u, -3 * u, 12 * u, -3.4 * u); x.lineTo(-18 * u, -4 * u); x.lineTo(-20 * u, -9 * u); x.lineTo(-30 * u, -10 * u); x.lineTo(-32 * u, -14.5 * u); x.closePath(); };
  hull(); g = x.createLinearGradient(0, -14 * u, 0, 7 * u); g.addColorStop(0, '#8a5a2c'); g.addColorStop(0.5, '#4f2f17'); g.addColorStop(1, '#1d120b'); x.fillStyle = g; x.fill(); x.save(); hull(); x.clip(); x.strokeStyle = '#d9ab54'; x.lineWidth = u * 0.7; for (const y of [-1.6, 1]) { x.beginPath(); x.moveTo(-40 * u, (y - 2.6) * u); x.quadraticCurveTo(-10 * u, (y + 1) * u, 40 * u, (y - 3.4) * u); x.stroke(); } x.fillStyle = '#160d07'; for (let i = 0; i < 11; i++) x.fillRect((-27 + i * 5) * u, -0.6 * u, 1.7 * u, 1.5 * u); x.fillStyle = '#ffd98a'; for (let i = 0; i < 4; i++) x.fillRect((-38 + i * 2.4) * u, -11.4 * u, 1.3 * u, 2.4 * u); x.restore();
  x.strokeStyle = '#3a2414'; x.lineCap = 'round'; const line = (a, b, e, f, w) => { x.lineWidth = w * u; x.beginPath(); x.moveTo(a * u, b * u); x.lineTo(e * u, f * u); x.stroke(); }; line(38, -8, 55, -17, 1.1); const masts = [[-24, -44], [-3, -58], [19, -50]]; masts.forEach(([a, t]) => line(a, -4, a + 0.6, t, 1.2));
  x.strokeStyle = 'rgba(40,24,12,.6)'; for (const [a, t] of masts) { line(a, t, a - 11, -5, 0.22); line(a, t, a + 11, -5, 0.22); } line(-3, -58, 19, -50, 0.22); line(19, -50, 55, -17, 0.22); line(-24, -44, -3, -58, 0.22);
  const sail = (px, y0, y1, w0, w1, shade) => { const bx = 5.2; x.beginPath(); x.moveTo((px - w0) * u, y0 * u); x.lineTo((px + w0) * u, y0 * u); x.quadraticCurveTo((px + w1 + bx) * u, ((y0 + y1) / 2) * u, (px + w1) * u, y1 * u); x.quadraticCurveTo((px + 2) * u, (y1 - 3) * u, (px - w1) * u, y1 * u); x.quadraticCurveTo((px - w0 + bx * 0.6) * u, ((y0 + y1) / 2) * u, (px - w0) * u, y0 * u); x.closePath(); const q = x.createLinearGradient((px - w1) * u, 0, (px + w1 + 4) * u, 0); const [a, b2] = storm ? ['#6f6a5c', '#c9bf9f'] : ['#b89a6a', '#fff3d6']; q.addColorStop(0, a); q.addColorStop(0.55 + shade, b2); q.addColorStop(1, a); x.fillStyle = q; x.fill(); x.strokeStyle = 'rgba(70,44,18,.5)'; x.lineWidth = u * 0.3; x.stroke(); };
  for (const [px, top, k] of [[-24, -42, 0.72], [-3, -56, 1], [19, -48, 0.86]]) { const span = -10 - top; sail(px, top, top + span * 0.22, 4.4 * k, 6.4 * k, 0); sail(px, top + span * 0.25, top + span * 0.56, 6.8 * k, 9.4 * k, 0.05); sail(px, top + span * 0.6, top + span * 0.96, 9.6 * k, 11 * k, 0.1); }
  x.fillStyle = storm ? '#8d8671' : '#ecd9ae'; for (const [a, b] of [[53, 36], [48, 30]]) { x.beginPath(); x.moveTo(21 * u, (a - 95) * u); x.quadraticCurveTo(38 * u, -32 * u, a * u, -16 * u); x.quadraticCurveTo(34 * u, -15 * u, (b - 6) * u, -11 * u); x.closePath(); x.fill(); x.stroke(); }
  x.fillStyle = d.accent; for (const [a, t] of masts) { x.beginPath(); x.moveTo(a * u, (t - 1) * u); x.quadraticCurveTo((a + 4) * u, (t - 5) * u, (a + 10) * u, (t - 2) * u); x.quadraticCurveTo((a + 4) * u, t * u, a * u, (t + 2) * u); x.fill(); } x.restore();
  waves(H * 0.77, H, 240); for (let i = 0; i < 90; i++) { x.fillStyle = `rgba(250,250,240,${r() * 0.45})`; x.beginPath(); x.ellipse(W * (0.27 + r() * 0.5), H * (0.775 + r() * 0.03), 3 + r() * 16, 2 + r() * 4, 0, 0, TAU); x.fill(); }
  for (let i = 0; i < 7000; i++) { x.fillStyle = `rgba(${r() < 0.5 ? '255,244,214' : '30,18,8'},.05)`; x.fillRect(r() * W, r() * H, 2 + r() * 10, 1 + r() * 3); } g = x.createRadialGradient(W / 2, H / 2, H * 0.4, W / 2, H / 2, W * 0.66); g.addColorStop(0, 'rgba(40,22,6,0)'); g.addColorStop(1, 'rgba(40,22,6,.5)'); x.fillStyle = g; x.fillRect(0, 0, W, H); x.restore(); tex.needsUpdate = true;
}
// Taxonomy: a naturalist's plate of what lives in the deep.
export function drawPlateOfDeep({ c, tex }, s, d) {
  const x = c.getContext('2d'), W = c.width, H = c.height, r = seeded(17); x.save(); aged(x, W, H, d, r); x.strokeStyle = d.ink; x.lineCap = x.lineJoin = 'round'; x.lineWidth = 4; x.strokeRect(W * 0.05, H * 0.035, W * 0.9, H * 0.93); x.lineWidth = 1.5; x.strokeRect(W * 0.065, H * 0.047, W * 0.87, H * 0.906);
  const wash = (k) => mixed([d.accent, d.fabric, d.screens, d.metal][k], d.paper, 0.45), form = (f, k) => { x.beginPath(); f(); x.fillStyle = wash(k); x.fill(); x.lineWidth = 3.4; x.strokeStyle = d.ink; x.stroke(); }, hatch = (px, py, w, h, n, t = 0.5) => { x.lineWidth = 1.4; x.globalAlpha = 0.55; for (let i = 0; i < n; i++) { const a = px + (w * i) / n; x.beginPath(); x.moveTo(a, py); x.lineTo(a + h * t, py + h); x.stroke(); } x.globalAlpha = 1; };
  const at = (px, py, k, f) => { x.save(); x.translate(W * px, H * py); x.scale((W / 700) * k, (W / 700) * k); f(); x.restore(); };
  at(0.5, 0.31, 1, () => { // a great squid
    for (let i = 0; i < 8; i++) { const a = (i - 3.5) * 0.16, l = 150 + (i % 3) * 32; x.beginPath(); x.moveTo(i * 9 - 32, 44); x.bezierCurveTo(a * 240, 100, a * 520 + (i % 2 ? 40 : -40), l * 0.85, a * 430, l + 40); x.lineWidth = 13; x.strokeStyle = d.ink; x.stroke(); x.lineWidth = 7.5; x.strokeStyle = wash(0); x.stroke(); }
    form(() => { x.moveTo(0, -178); x.bezierCurveTo(60, -120, 58, -40, 36, 36); x.quadraticCurveTo(0, 66, -36, 36); x.bezierCurveTo(-58, -40, -60, -120, 0, -178); }, 0); for (const q of [-1, 1]) { form(() => { x.moveTo(q * 26, -138); x.quadraticCurveTo(q * 112, -118, q * 44, -74); x.closePath(); }, 0); x.fillStyle = d.paper; x.beginPath(); x.arc(q * 25, 28, 12, 0, TAU); x.fill(); x.lineWidth = 3; x.stroke(); x.fillStyle = d.ink; x.beginPath(); x.arc(q * 25, 28, 5, 0, TAU); x.fill(); } hatch(-28, -104, 54, 90, 9, 0.12);
  });
  at(0.27, 0.66, 0.66, () => { form(() => { x.moveTo(-150, 0); x.bezierCurveTo(-120, -78, 40, -82, 104, -12); x.quadraticCurveTo(136, -8, 168, -56); x.quadraticCurveTo(164, 0, 186, 38); x.quadraticCurveTo(136, 26, 100, 16); x.bezierCurveTo(30, 66, -120, 62, -150, 0); }, 1); x.beginPath(); x.moveTo(-148, 8); x.quadraticCurveTo(-100, 30, -58, 14); x.stroke(); x.fillStyle = d.ink; x.beginPath(); x.arc(-70, -10, 5, 0, TAU); x.fill(); hatch(-110, 24, 130, 22, 14); });
  at(0.74, 0.66, 0.62, () => { form(() => { x.moveTo(-120, 0); x.quadraticCurveTo(-20, -92, 82, -6); x.lineTo(140, -56); x.lineTo(126, 2); x.lineTo(140, 54); x.lineTo(82, 8); x.quadraticCurveTo(-20, 88, -120, 0); }, 3); form(() => { x.moveTo(-60, -40); x.quadraticCurveTo(-6, -108, 44, -34); x.quadraticCurveTo(-8, -52, -60, -40); }, 0); x.fillStyle = d.ink; x.beginPath(); x.arc(-82, -7, 6, 0, TAU); x.fill(); x.lineWidth = 2; for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) { x.beginPath(); x.arc(-40 + i * 22 + (j % 2) * 11, -24 + j * 15, 9, -1.3, 1.3); x.stroke(); } });
  at(0.24, 0.83, 0.5, () => { for (let i = 0; i < 5; i++) { x.save(); x.rotate((i / 5) * TAU); form(() => { x.moveTo(-20, -14); x.quadraticCurveTo(-13, -72, 0, -94); x.quadraticCurveTo(13, -72, 20, -14); }, 0); x.restore(); } });
  at(0.5, 0.82, 0.56, () => { form(() => { x.moveTo(-60, 40); x.bezierCurveTo(-96, -60, 30, -100, 70, -34); x.bezierCurveTo(96, 24, 26, 62, -6, 26); x.quadraticCurveTo(-22, 46, -60, 40); }, 3); x.beginPath(); for (let i = 0; i < 40; i++) { const a = i * 0.3, q = 2 + i * 1.02; x.lineTo(18 + Math.cos(a) * q, -14 + Math.sin(a) * q * 0.85); } x.stroke(); });
  at(0.76, 0.83, 0.52, () => { form(() => { x.ellipse(0, 0, 66, 44, 0, 0, TAU); }, 0); for (const q of [-1, 1]) { for (let i = 0; i < 3; i++) { x.beginPath(); x.moveTo(q * 52, 8 + i * 12); x.quadraticCurveTo(q * 104, i * 16, q * 98, 40 + i * 14); x.stroke(); } form(() => { x.ellipse(q * 96, -46, 27, 18, q * -0.7, 0, TAU); }, 0); x.beginPath(); x.moveTo(q * 58, -18); x.lineTo(q * 80, -34); x.stroke(); } });
  x.fillStyle = d.ink; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; const words = s?.title || 'Taxonomy'; title(x, words, W * 0.6, d.font_title, H * 0.072); x.fillText(words, W / 2, H * 0.94); x.font = `400 ${H * 0.021}px ${d.font_text}`; for (const [px, py, t] of [[0.5, 0.565, 'I'], [0.27, 0.74, 'II'], [0.74, 0.74, 'III']]) x.fillText(t, W * px, H * py); x.restore(); tex.needsUpdate = true;
}
// A woven kilim with a stepped medallion.
export function paintKilim(c, d) {
  const x = c.getContext('2d'), W = c.width, H = c.height, r = seeded(8), S = W / 64, A = d.rug, B = mixed(d.rug, '#0a0a12', 0.62), C = d.fabric, P = mixed(d.paper, '#b58a4e', 0.25), N = d.accent; x.fillStyle = B; x.fillRect(0, 0, W, H);
  const step = (cx, cy, w, h, col, n = 6) => { x.fillStyle = col; for (let i = 0; i < n; i++) { const k = (i + 1) / n; x.fillRect(cx - (w / 2) * k, cy - (h / 2) * (1 - i / n), w * k, h * (1 - i / n)); } };
  const bands = [[0, B], [1.2, P], [1.7, A], [5.4, P], [5.9, B], [9.4, P], [9.9, A]]; bands.forEach(([k, col]) => { x.fillStyle = col; x.fillRect(k * S, k * S, W - k * S * 2, H - k * S * 2); });
  const run = (off, size, cols) => { const along = (len, f) => { const n = Math.round((len - off * S * 2) / (size * S)), g = (len - off * S * 2) / n; for (let i = 0; i < n; i++) f(off * S + g * (i + 0.5), cols[i % cols.length]); }; along(W, (p, col) => { step(p, (off + 0.15) * S, size * S * 0.82, size * S * 0.82, col, 4); step(p, H - (off + 0.15) * S, size * S * 0.82, size * S * 0.82, col, 4); }); along(H, (p, col) => { step((off + 0.15) * S, p, size * S * 0.82, size * S * 0.82, col, 4); step(W - (off + 0.15) * S, p, size * S * 0.82, size * S * 0.82, col, 4); }); };
  run(3.5, 2.9, [B, P, N, P]); run(7.6, 2.7, [N, P, A, P]);
  const [m, n] = [W / 2, H / 2], iw = W - 22 * S, ih = H - 22 * S; step(m, n, iw * 0.98, ih * 0.98, B, 12); step(m, n, iw * 0.88, ih * 0.9, P, 12); step(m, n, iw * 0.84, ih * 0.87, A, 12); step(m, n, iw * 0.56, ih * 0.6, P, 9); step(m, n, iw * 0.52, ih * 0.57, B, 9);
  step(m, n, iw * 0.38, ih * 0.44, N, 7); step(m, n, iw * 0.25, ih * 0.29, C, 5); step(m, n, iw * 0.1, ih * 0.13, P, 3); for (const a of [-1, 1]) for (const b of [-1, 1]) { step(m + a * iw * 0.43, n + b * ih * 0.43, S * 5, S * 5, N, 5); step(m + a * iw * 0.43, n + b * ih * 0.43, S * 2.4, S * 2.4, P, 3); step(m + a * iw * 0.24, n + b * ih * 0.31, S * 3.4, S * 3.4, B, 4); }
  for (let i = 0; i < 90000; i++) { x.fillStyle = `rgba(${r() < 0.42 ? '255,240,214' : '10,4,0'},.075)`; x.fillRect(r() * W, r() * H, 5, 2); } for (let y = 0; y < H; y += 5) { x.fillStyle = `rgba(0,0,0,${0.03 + r() * 0.07})`; x.fillRect(0, y, W, 2); }
}
