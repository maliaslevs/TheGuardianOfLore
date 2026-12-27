import * as THREE from 'three';
import { feel } from '@/lib/grain/feel';
import { hasBold } from '@/lib/fonts';
import { seeded } from './builder';

// Everything in the office that is drawn or written: wood, stone, papers and pictures.
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
export const texture = (c, repeat = false) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
const wrap = (x, s, w, max) => { const out = []; let line = ''; for (const word of String(s || '').split(/\s+/)) { const t = line ? `${line} ${word}` : word; if (x.measureText(t).width > w && line) { out.push(line); line = word; } else line = t; } if (line) out.push(line); if (out.length > max) { out.length = max; out[max - 1] = `${out[max - 1].slice(0, -1)}…`; } return out; };
const fit = (x, s, w) => { let t = String(s || 'Untitled'); if (x.measureText(t).width <= w) return t; while (t.length > 1 && x.measureText(`${t}…`).width > w) t = t.slice(0, -1); return `${t}…`; };
const weight = (f, w) => (hasBold(f) ? w : 400);

// Pale textures, tinted by the material's own colour.
export function woodGrain(seed = 3, planks = 0) {
  const c = canvas(1024, 1024), x = c.getContext('2d'), r = seeded(seed); x.fillStyle = '#e2e2e2'; x.fillRect(0, 0, 1024, 1024);
  const strips = planks || 1, w = 1024 / strips;
  for (let p = 0; p < strips; p++) {
    x.save(); x.beginPath(); x.rect(p * w, 0, w, 1024); x.clip(); const v = planks ? 196 + r() * 56 : 226; x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(p * w, 0, w, 1024);
    for (let i = 0; i < 70 / Math.sqrt(strips); i++) { const px = p * w + r() * w, k = 90 + r() * 90; x.strokeStyle = `rgba(${k},${k},${k},${0.08 + r() * 0.2})`; x.lineWidth = 0.6 + r() * 3; x.beginPath(); x.moveTo(px, 0); const a = r() * 14; for (let y = 0; y <= 1024; y += 64) x.lineTo(px + Math.sin(y * 0.006 + a) * (4 + r() * 5), y); x.stroke(); }
    if (planks) { x.fillStyle = 'rgba(20,14,10,.75)'; x.fillRect(p * w, 0, 3, 1024); x.fillRect(p * w, Math.floor(r() * 1000), w, 3); }
    x.restore();
  }
  const t = texture(c, true); t.userData.mean = 0.72; return feel(t, 'wood', planks ? 'v' : 'free'); // (see lib/grain: which way it runs, or that each piece may have a grain of its own)
}
export function marbleStone(seed = 9, tiles = false) {
  const c = canvas(1024, 1024), x = c.getContext('2d'), r = seeded(seed); x.fillStyle = '#fbfafa'; x.fillRect(0, 0, 1024, 1024);
  const vein = (px, py, a, len, w, k) => { x.strokeStyle = `rgba(120,98,148,${k})`; x.beginPath(); x.moveTo(px, py); for (let i = 0; i < len; i++) { a += (r() - 0.5) * 0.7; px += Math.cos(a) * 16; py += Math.sin(a) * 16; x.lineTo(px, py); if (r() < 0.06 && w > 1) vein(px, py, a + (r() - 0.5) * 1.8, len * 0.5, w * 0.5, k * 0.8); } x.lineWidth = w; x.stroke(); };
  for (let i = 0; i < 16; i++) { x.shadowColor = 'rgba(130,110,160,.5)'; x.shadowBlur = 22; vein(r() * 1024, r() * 1024, 0.7 + r() * 0.5, 50 + r() * 40, 1 + r() * 4, 0.1 + r() * 0.24); } x.shadowBlur = 0;
  if (tiles) { x.strokeStyle = 'rgba(110,100,120,.35)'; x.lineWidth = 3; x.strokeRect(0, 0, 1024, 1024); }
  return feel(texture(c, true), '');
}
export function weave(seed = 4, shag = false) {
  const c = canvas(512, 512), x = c.getContext('2d'), r = seeded(seed); x.fillStyle = '#e6e6e6'; x.fillRect(0, 0, 512, 512);
  for (let i = 0; i < (shag ? 16000 : 22000); i++) { const v = 170 + r() * 85, a = r() * 6.3, l = shag ? 9 : 3; x.strokeStyle = `rgba(${v},${v},${v},.55)`; x.lineWidth = shag ? 2.2 : 1.2; const px = r() * 512, py = r() * 512; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke(); }
  return feel(texture(c, true), shag ? 'pile' : 'cloth');
}
export function patternedRug() {
  const c = canvas(1024, 740), x = c.getContext('2d'), W = 1024, H = 740; x.fillStyle = '#dcdcdc'; x.fillRect(0, 0, W, H);
  const r = seeded(8); x.strokeStyle = 'rgba(70,70,78,.55)'; x.lineWidth = 5; [18, 44, 58].forEach((k) => x.strokeRect(k, k, W - k * 2, H - k * 2));
  x.save(); x.beginPath(); x.rect(64, 64, W - 128, H - 128); x.clip();
  for (let i = -1; i < 12; i++) for (let j = -1; j < 9; j++) { const px = i * 96 + (j % 2) * 48, py = j * 84 + 30; x.lineWidth = 3; x.strokeStyle = `rgba(80,80,90,${0.3 + r() * 0.35})`; for (const k of [40, 28, 15]) { x.beginPath(); x.moveTo(px, py - k); x.quadraticCurveTo(px + k * 0.4, py - k * 0.4, px + k, py); x.quadraticCurveTo(px + k * 0.4, py + k * 0.4, px, py + k); x.quadraticCurveTo(px - k * 0.4, py + k * 0.4, px - k, py); x.quadraticCurveTo(px - k * 0.4, py - k * 0.4, px, py - k); x.stroke(); } }
  x.restore(); for (let i = 0; i < 30000; i++) { x.fillStyle = `rgba(${r() < 0.5 ? '255,255,255' : '60,60,60'},.06)`; x.fillRect(r() * W, r() * H, 2, 2); }
  return texture(c);
}

export const sheet = (w, h, px = 1024) => { const c = canvas(px, Math.round((px * h) / w)); return { c, tex: texture(c) }; };

// papers on the desk: the newest documents
export function drawPapers({ c, tex }, s, d) {
  const x = c.getContext('2d'), W = c.width, H = c.height, k = d.font_size; x.fillStyle = d.paper; x.fillRect(0, 0, W, H); x.fillStyle = d.ink; x.textBaseline = 'alphabetic'; x.textAlign = 'center';
  x.font = `${weight(d.font_title, 700)} ${84 * k}px ${d.font_title}`; x.fillText(fit(x, s?.title || 'Documents', W * 0.86), W / 2, 130); x.fillRect(W * 0.3, 160, W * 0.4, 3); x.textAlign = 'left';
  x.font = `400 ${44 * k}px ${d.font_text}`; (s?.lines?.length ? s.lines : [s?.stat || '']).slice(0, Math.floor((H - 260) / (72 * k))).forEach((l, i) => { const y = 260 + i * 72 * k; x.globalAlpha = 0.9; x.fillText(fit(x, l, W * 0.82), W * 0.09, y); x.globalAlpha = 0.25; x.fillRect(W * 0.09, y + 16, W * 0.82, 2); }); x.globalAlpha = 1; tex.needsUpdate = true;
}
// the pinboard: a note for each board
export function drawPinboard({ c, tex }, s, d) {
  const x = c.getContext('2d'), W = c.width, H = c.height, r = seeded(6), k = d.font_size; x.fillStyle = '#b98d5c'; x.fillRect(0, 0, W, H); for (let i = 0; i < 9000; i++) { x.fillStyle = `rgba(${r() < 0.5 ? '90,58,30' : '232,196,148'},.35)`; x.fillRect(r() * W, r() * H, 2 + r() * 3, 2 + r() * 2); }
  const notes = (s?.lines || []).slice(0, 7), spots = []; const n = Math.max(4, notes.length);
  for (let i = 0; i < n; i++) { const cols = Math.ceil(n / 2), cx = ((i % cols) + 0.5) * (W / cols), cy = H * (i < cols ? 0.36 : 0.74); spots.push([cx, cy]); }
  x.strokeStyle = d.accent; x.lineWidth = 4; x.beginPath(); spots.forEach(([a, b], i) => (i ? x.lineTo(a, b - 62) : x.moveTo(a, b - 62)));
  spots.forEach(([cx, cy], i) => {
    x.save(); x.translate(cx, cy); x.rotate((r() - 0.5) * 0.14); const w = Math.min(230, W / Math.ceil(n / 2) - 24), h = 170; x.shadowColor = 'rgba(0,0,0,.4)'; x.shadowBlur = 14; x.shadowOffsetY = 6; x.fillStyle = i % 3 === 1 ? '#f6e7a8' : d.paper; x.fillRect(-w / 2, -h / 2, w, h); x.shadowColor = 'transparent'; x.fillStyle = d.ink; x.textAlign = 'center';
    if (notes[i]) { x.font = `${weight(d.font_title, 600)} ${32 * k}px ${d.font_title}`; const ls = wrap(x, notes[i], w - 26, 3); ls.forEach((l, j) => x.fillText(l, 0, (j - (ls.length - 1) / 2) * 36 * k + 12)); } else { x.globalAlpha = 0.35; for (let j = 0; j < 4; j++) x.fillRect(-w / 2 + 20, -h / 2 + 40 + j * 26, w - 40 - (j % 2) * 40, 4); }
    x.restore();
  }); x.stroke();
  spots.forEach(([a, b]) => { x.fillStyle = d.accent; x.beginPath(); x.arc(a, b - 66, 11, 0, 7); x.fill(); x.fillStyle = 'rgba(255,255,255,.6)'; x.beginPath(); x.arc(a - 3, b - 70, 3.5, 0, 7); x.fill(); });
  x.textAlign = 'left'; x.fillStyle = d.paper; x.fillRect(16, 14, 210, 58); x.fillStyle = d.ink; x.font = `${weight(d.font_title, 700)} 42px ${d.font_title}`; x.fillText('Boards', 32, 57); tex.needsUpdate = true;
}
// the laptop
export function drawLaptop({ c, tex }, s, d) {
  const x = c.getContext('2d'), W = c.width, H = c.height; const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#15111c'); g.addColorStop(1, d.screens); x.fillStyle = g; x.fillRect(0, 0, W, H); x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(0, 0, W, H);
  x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = `${weight(d.font_title, 700)} 104px ${d.font_title}`; x.fillText(fit(x, s?.name || s?.title, W * 0.9), W / 2, H * 0.42); x.font = `400 42px ${d.font_text}`; x.globalAlpha = 0.85; x.fillText(fit(x, s?.stat || '', W * 0.8), W / 2, H * 0.55); x.globalAlpha = 1;
  for (let i = 0; i < 7; i++) { x.fillStyle = i % 2 ? d.screens : d.accent; x.beginPath(); x.roundRect(W / 2 - 245 + i * 72, H - 110, 56, 56, 12); x.fill(); } tex.needsUpdate = true;
}
// a naturalist's print of a branching tree of life
export function drawPrint({ c, tex }, s, d) {
  const x = c.getContext('2d'), W = c.width, H = c.height, r = seeded(17); x.fillStyle = d.paper; x.fillRect(0, 0, W, H); x.strokeStyle = d.ink; x.lineCap = 'round'; const tips = [];
  const grow = (px, py, a, l, n) => { const qx = px + Math.cos(a) * l, qy = py + Math.sin(a) * l; x.globalAlpha = 0.85; x.lineWidth = n * 2.4; x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo((px + qx) / 2 + (r() - 0.5) * 24, (py + qy) / 2, qx, qy); x.stroke(); if (n > 1) { grow(qx, qy, a - 0.34 - r() * 0.22, l * 0.76, n - 1); grow(qx, qy, a + 0.34 + r() * 0.22, l * 0.76, n - 1); } else tips.push([qx, qy]); };
  grow(W / 2, H * 0.83, -Math.PI / 2, H * 0.21, 5); tips.forEach(([a, b], i) => { x.fillStyle = [d.accent, '#6f8a4e', d.metal][i % 3]; x.globalAlpha = 0.85; x.beginPath(); x.ellipse(a, b, 11, 17, r() * 3, 0, 7); x.fill(); });
  x.globalAlpha = 1; x.fillStyle = d.ink; x.textAlign = 'center'; x.font = `${weight(d.font_title, 600)} ${62 * Math.min(1.2, d.font_size)}px ${d.font_title}`; x.fillText(s?.title || 'Taxonomy', W / 2, H * 0.94); tex.needsUpdate = true;
}
// the planet's name in gold
export function drawName({ c, tex }, name, d) {
  const x = c.getContext('2d'), W = c.width, H = c.height; x.fillStyle = d.look === 'penthouse' ? '#f7f2ea' : '#17130f'; x.fillRect(0, 0, W, H); const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, d.metal); g.addColorStop(0.45, '#fff0c4'); g.addColorStop(1, d.metal);
  x.strokeStyle = g; x.lineWidth = 3; x.beginPath(); x.ellipse(W / 2, H / 2, W * 0.41, H * 0.38, -0.05, 0.25, 6.05); x.stroke(); x.lineWidth = 1.5; x.beginPath(); x.ellipse(W / 2, H / 2, W * 0.44, H * 0.33, 0.07, 1.2, 7.1); x.stroke();
  x.fillStyle = g; x.textAlign = 'center'; let size = 230; const f = d.font_title; do { size -= 8; x.font = `${weight(f, 600)} ${size}px ${f}`; } while (x.measureText(name).width > W * 0.72 && size > 40); x.fillText(name, W / 2, H / 2 + size * 0.32); tex.needsUpdate = true;
}
export function drawPlate({ c, tex }, a, b, d) { const x = c.getContext('2d'), W = c.width, H = c.height; const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, d.metal); g.addColorStop(0.5, '#f7e4b0'); g.addColorStop(1, d.metal); x.fillStyle = g; x.fillRect(0, 0, W, H); x.strokeStyle = 'rgba(50,34,10,.6)'; x.lineWidth = 5; x.strokeRect(14, 14, W - 28, H - 28); x.fillStyle = '#2f2210'; x.textAlign = 'center'; let s = 92; do { x.font = `${weight(d.font_title, 700)} ${s}px ${d.font_title}`; s -= 3; } while (x.measureText(a).width > W * 0.86 && s > 44); x.fillText(fit(x, a, W * 0.88), W / 2, H * 0.48); x.font = `400 46px ${d.font_text}`; x.fillText(fit(x, b, W * 0.88), W / 2, H * 0.76); tex.needsUpdate = true; }
// a brass plate with one name on it
export function drawSign({ c, tex }, text, d) { const x = c.getContext('2d'), W = c.width, H = c.height, g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, d.metal); g.addColorStop(0.5, '#f7e4b0'); g.addColorStop(1, d.metal); x.fillStyle = g; x.fillRect(0, 0, W, H); x.strokeStyle = 'rgba(50,34,10,.6)'; x.lineWidth = 4; x.strokeRect(10, 10, W - 20, H - 20); x.fillStyle = '#2f2210'; x.textAlign = 'center'; x.textBaseline = 'middle'; let s = H * 0.56; do { s -= 2; x.font = `${weight(d.font_title, 700)} ${s}px ${d.font_title}`; } while (x.measureText(text).width > W * 0.86 && s > 20); x.fillText(text, W / 2, H * 0.53); tex.needsUpdate = true; }
export function drawClock({ c, tex }, d) { const x = c.getContext('2d'), W = c.width, m = W / 2; x.fillStyle = d.paper; x.beginPath(); x.arc(m, m, m, 0, 7); x.fill(); x.fillStyle = d.ink; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `${weight(d.font_title, 600)} ${W * 0.105}px ${d.font_title}`; ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((n, i) => { const a = (i / 12) * Math.PI * 2 - Math.PI / 2; x.fillText(n, m + Math.cos(a) * m * 0.78, m + Math.sin(a) * m * 0.78); }); tex.needsUpdate = true; }
