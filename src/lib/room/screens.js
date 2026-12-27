import * as THREE from 'three';
import { hasBold } from '@/lib/fonts';

// The glass screens: each is a drawing of what's really in the library.
const rgba = (hex, a) => { const c = new THREE.Color(hex); const [r, g, b] = c.getHexString().match(/../g).map((x) => parseInt(x, 16)); return `rgba(${r},${g},${b},${a})`; };
const fit = (ctx, s, w) => { let t = String(s || 'Untitled'); if (ctx.measureText(t).width <= w) return t; while (t.length > 1 && ctx.measureText(`${t}…`).width > w) t = t.slice(0, -1); return `${t}…`; };

export function makeScreen(w, h) {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = Math.round((1024 * h) / w);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return { c, tex };
}

export function drawScreen({ c, tex }, { title, stat, lines = [], kind }, d, seed = 1) {
  const ctx = c.getContext('2d'), W = c.width, H = c.height, main = d.screens, acc = d.accent;
  const rnd = (i) => { const x = Math.sin(i * 91.7 + seed * 37.3) * 43758.5; return x - Math.floor(x); };
  const FONT = d.font_title, TEXT = d.font_text, size = d.font_size || 1, bold = hasBold(FONT) ? 700 : 400, semi = hasBold(TEXT) ? 600 : 400, row = 58 * size, first = 166 + 8 * (size - 1) + 66 * size;
  ctx.clearRect(0, 0, W, H);
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, 'rgba(3,10,20,0.90)'); g.addColorStop(1, 'rgba(5,18,34,0.82)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = rgba(main, 0.09); ctx.lineWidth = 1;
  for (let x = 0; x < W; x += 32) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
  for (let y = 0; y < H; y += 32) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  // frame with cut corners
  ctx.strokeStyle = main; ctx.lineWidth = 5;
  const k = 34, m = 12;
  ctx.beginPath(); ctx.moveTo(m + k, m); ctx.lineTo(W - m, m); ctx.lineTo(W - m, H - m - k); ctx.lineTo(W - m - k, H - m); ctx.lineTo(m, H - m); ctx.lineTo(m, m + k); ctx.closePath(); ctx.stroke();
  ctx.fillStyle = rgba(main, 0.16); ctx.fillRect(m + 4, m + 4, W - m * 2 - 8, 104);
  ctx.fillStyle = acc; ctx.fillRect(m + 40, 42, 12, 56);
  ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff'; let fs = Math.min(84, 58 * size); ctx.font = `${bold} ${fs}px ${FONT}`;
  while (ctx.measureText(title).width > W * 0.82 && fs > 30) { fs -= 2; ctx.font = `${bold} ${fs}px ${FONT}`; }
  ctx.fillText(title, m + 74, 72);
  // left: what's in it
  ctx.fillStyle = main; ctx.font = `${semi} ${38 * size}px ${TEXT}`; ctx.fillText(fit(ctx, stat || '', W * 0.56), 56, 166 + 8 * (size - 1));
  const room = Math.floor((H - first - 4) / row);
  lines.slice(0, room).forEach((l, i) => {
    const y = first + i * row, half = 26 * size;
    ctx.fillStyle = i % 2 ? rgba(main, 0.05) : rgba(main, 0.12); ctx.fillRect(52, y - half, W * 0.56, half * 2 - 2);
    ctx.fillStyle = i ? main : acc; ctx.fillRect(52, y - half, 6, half * 2 - 2);
    ctx.fillStyle = '#e9f7ff'; ctx.font = `400 ${32 * size}px ${TEXT}`; ctx.fillText(fit(ctx, l, W * 0.56 - 40), 74, y);
  });
  if (!lines.length) { ctx.fillStyle = rgba(main, 0.75); ctx.font = `400 ${32 * size}px ${TEXT}`; ctx.fillText(fit(ctx, 'Nothing here yet. Open to begin.', W * 0.58), 56, first + 4); }
  // right: an instrument to suit
  const cx = W * 0.81, cy = H * 0.52, R = Math.min(W * 0.14, H * 0.27);
  ctx.strokeStyle = main; ctx.fillStyle = main;
  const ring = (r, w, a0 = 0, a1 = Math.PI * 2, a = 1) => { ctx.globalAlpha = a; ctx.lineWidth = w; ctx.beginPath(); ctx.arc(cx, cy, r, a0, a1); ctx.stroke(); ctx.globalAlpha = 1; };
  if (kind === 'bars') {
    for (let i = 0; i < 9; i++) { const v = 0.25 + rnd(i) * 0.75; ctx.globalAlpha = i === 5 ? 1 : 0.65; ctx.fillStyle = i === 5 ? acc : main; ctx.fillRect(cx - R + i * (R * 0.23), cy + R - v * R * 1.9, R * 0.15, v * R * 1.9); } ctx.globalAlpha = 1;
  } else if (kind === 'wave') {
    for (let j = 0; j < 3; j++) { ctx.globalAlpha = 1 - j * 0.3; ctx.lineWidth = 5 - j; ctx.strokeStyle = j === 1 ? acc : main; ctx.beginPath(); for (let i = 0; i <= 60; i++) { const x = cx - R * 1.15 + (i / 60) * R * 2.3, y = cy + Math.sin(i * (0.28 + j * 0.13) + seed) * R * 0.55 * Math.sin((i / 60) * Math.PI); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); } ctx.stroke(); } ctx.globalAlpha = 1;
  } else if (kind === 'tree') {
    const node = (x, y, n) => { ctx.beginPath(); ctx.arc(x, y, 6 + n * 3, 0, 7); ctx.fillStyle = n === 3 ? acc : main; ctx.fill(); if (!n) return; for (const s of [-1, 1]) { const nx = x + s * R * 0.24 * 2 ** (n - 2) * 1.05, ny = y + R * 0.6; ctx.lineWidth = 4; ctx.strokeStyle = rgba(main, 0.7); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(nx, ny); ctx.stroke(); node(nx, ny, n - 1); } };
    node(cx, cy - R * 0.95, 3);
  } else if (kind === 'grid') {
    for (let i = 0; i < 9; i++) { const x = cx - R + (i % 3) * R * 0.72, y = cy - R + Math.floor(i / 3) * R * 0.72; ctx.globalAlpha = 0.3 + rnd(i) * 0.6; ctx.fillStyle = i === 4 ? acc : main; ctx.fillRect(x, y, R * 0.6, R * 0.6); } ctx.globalAlpha = 1;
  } else if (kind === 'line') {
    ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(cx - R * 1.1, cy); ctx.lineTo(cx + R * 1.1, cy); ctx.stroke();
    for (let i = 0; i < 7; i++) { const x = cx - R + (i * R) / 3, up = i % 2 ? 1 : -1, l = R * (0.35 + rnd(i) * 0.5); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, cy); ctx.lineTo(x, cy + up * l); ctx.stroke(); ctx.fillStyle = i === 3 ? acc : main; ctx.beginPath(); ctx.arc(x, cy + up * l, 11, 0, 7); ctx.fill(); }
  } else {
    ring(R, 4); ring(R * 0.8, 14, 0.4, 2.6, 0.7); ring(R * 0.8, 14, 3.5, 5.4, 0.35); ring(R * 0.5, 3, 0, 7, 0.8); ring(R * 0.28, 8, 1, 5);
    for (let i = 0; i < 36; i++) { const a = (i / 36) * Math.PI * 2; ctx.lineWidth = 2; ctx.globalAlpha = 0.7; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * R * 1.06, cy + Math.sin(a) * R * 1.06); ctx.lineTo(cx + Math.cos(a) * R * (i % 3 ? 1.11 : 1.18), cy + Math.sin(a) * R * (i % 3 ? 1.11 : 1.18)); ctx.stroke(); }
    ctx.globalAlpha = 1; ctx.fillStyle = acc; ctx.beginPath(); ctx.arc(cx + R * 0.62, cy - R * 0.5, 12, 0, 7); ctx.fill();
  }
  ctx.fillStyle = rgba(main, 0.6); for (let i = 0; i < 26; i++) ctx.fillRect(W - 330 + i * 10, H - 46, 5, 6 + rnd(i + 40) * 18);
  tex.needsUpdate = true;
}

// a lit name plate, for things that aren't screens
// The console button that opens and closes a screen: the screen's name, and what pressing it does.
export function drawButton({ c, tex }, text, open, hot, d) {
  const x = c.getContext('2d'), W = c.width, H = c.height, ink = open ? '#ffffff' : '#07121c', fill = open ? 'rgba(4,14,26,1)' : d.screens;
  x.fillStyle = fill; x.fillRect(0, 0, W, H);
  if (hot) { x.fillStyle = 'rgba(255,255,255,.22)'; x.fillRect(0, 0, W, H); }
  x.strokeStyle = open ? d.screens : 'rgba(255,255,255,.85)'; x.lineWidth = hot ? 34 : 20; x.strokeRect(24, 24, W - 48, H - 48);
  x.strokeStyle = ink; x.lineWidth = 26; x.lineJoin = x.lineCap = 'round'; // a screen, with an arrow for the way it will go
  const m = W / 2, y = H * 0.27; x.strokeRect(m - 170, y - 105, 340, 210);
  x.beginPath(); if (open) { x.moveTo(m - 60, y - 24); x.lineTo(m, y + 36); x.lineTo(m + 60, y - 24); } else { x.moveTo(m - 60, y + 28); x.lineTo(m, y - 32); x.lineTo(m + 60, y + 28); } x.stroke();
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = ink;
  const write = (t, at, size, font) => { let fs = size; const face = () => { x.font = `${hasBold(font) ? 700 : 400} ${fs}px ${font}`; }; face(); while (x.measureText(t).width > W * 0.86 && fs > 40) { fs -= 4; face(); } x.fillText(t, m, at); };
  write(text, H * 0.6, 150, d.font_title); write(open ? 'Close screen' : 'Open screen', H * 0.8, 112, d.font_text);
  tex.needsUpdate = true;
}

export function drawSign({ c, tex }, text, d) {
  const ctx = c.getContext('2d'), W = c.width, H = c.height;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(4,14,26,0.92)'; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = d.screens; ctx.lineWidth = 6; ctx.strokeRect(5, 5, W - 10, H - 10);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#ffffff';
  let fs = 92; const face = () => { ctx.font = `${hasBold(d.font_title) ? 700 : 400} ${fs}px ${d.font_title}`; }; face();
  while (ctx.measureText(text).width > W * 0.88 && fs > 30) { fs -= 4; face(); }
  ctx.fillText(text, W / 2, H / 2 + 4);
  tex.needsUpdate = true;
}
