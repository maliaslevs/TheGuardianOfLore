import * as THREE from 'three';
import { seeded } from '@/lib/room/builder';
import { strokesOf } from './inlayLines';
import { glow } from './visions';

// What is drawn, rather than built, in the hall of doors: its inlaid floor, the writing on the frieze, the night above, the name plates.
const TAU = Math.PI * 2, { cos, sin, min } = Math;
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const as = (c, more = {}) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return Object.assign(t, more); };
const star = (x, X, Y, r, q, n, a = 0) => { x.beginPath(); for (let i = 0; i < n * 2; i++) { const k = i % 2 ? q : r, u = a + (i / (n * 2)) * TAU; x.lineTo(X + cos(u) * k, Y + sin(u) * k); } x.closePath(); };

// The floor: polished stone with a great wheel of gold let into it. Red: how golden · green: the stone's own light and dark · blue: its joints
// (seen from near, its gold is worked out again and sharper: inlayLines.js, which must hold the same pattern)
export function inlay(px, S) {
  const [c, x] = canvas(px, px), r = seeded(17), m = px / 2, R = m * 0.985; x.fillStyle = 'rgb(0,120,0)'; x.fillRect(0, 0, px, px); x.translate(m, m);
  x.globalCompositeOperation = 'lighter'; for (let i = 0; i < 420; i++) { x.strokeStyle = `rgba(0,${30 + r() * 80},0,${0.05 + r() * 0.16})`; x.lineWidth = (0.4 + r() * 3) * (px / 2048); let u = (r() - 0.5) * px, v = (r() - 0.5) * px, a = r() * TAU; x.beginPath(); x.moveTo(u, v); for (let j = 0; j < 16; j++) { a += (r() - 0.5) * 0.9; u += cos(a) * px * 0.02; v += sin(a) * px * 0.02; x.lineTo(u, v); } x.stroke(); }
  x.globalCompositeOperation = 'source-over'; const w = px / 2048, ring = (k, t) => { x.lineWidth = t * w; x.beginPath(); x.arc(0, 0, R * k, 0, TAU); x.stroke(); };
  x.globalCompositeOperation = 'lighter'; x.strokeStyle = 'rgba(0,0,204,1)'; for (const k of [0.42, 0.6, 0.8]) ring(k, 3); for (let i = 0; i < S * 2; i++) { const a = ((i + 0.5) / (S * 2)) * TAU; x.lineWidth = 3 * w; x.beginPath(); x.moveTo(cos(a) * R * 0.42, sin(a) * R * 0.42); x.lineTo(cos(a) * R, sin(a) * R); x.stroke(); } x.globalCompositeOperation = 'source-over';
  x.strokeStyle = x.fillStyle = 'rgb(255,120,0)'; for (const [k, t] of [[0.965, 9], [0.945, 3], [0.72, 6], [0.7, 2.5], [0.53, 2.5], [0.4, 9], [0.385, 3], [0.265, 3], [0.25, 8]]) ring(k, t);
  for (let i = 0; i < S; i++) { const a = -TAU / 4 + (i / S) * TAU; x.save(); x.rotate(a); x.lineWidth = 3 * w; x.beginPath(); x.moveTo(R * 0.73, 0); x.lineTo(R * 0.935, 0); x.stroke(); x.save(); x.translate(R * 0.835, 0); star(x, 0, 0, 34 * w, 11 * w, 4, 0); x.fill(); x.beginPath(); x.arc(0, 0, 46 * w, 0, TAU); x.stroke(); x.restore(); x.rotate(TAU / S / 2); x.beginPath(); x.arc(R * 0.835, 0, 9 * w, 0, TAU); x.fill(); x.beginPath(); x.arc(R * 0.72, 0, R * 0.075, -TAU / 4, TAU / 4); x.stroke(); x.restore(); }
  for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU; x.save(); x.rotate(a); x.translate(R * 0.62, 0); x.rotate(TAU / 4); sign(x, i, 34 * w); x.restore(); x.save(); x.rotate(a + TAU / 48); star(x, R * 0.62, 0, 8 * w, 3 * w, 4); x.fill(); x.restore(); }
  for (const [n, long, thin, a, k] of [[8, 0.5, 0.06, TAU / 16, 0.38], [8, 0.68, 0.085, 0, 0.52]]) for (let i = 0; i < n; i++) { x.save(); x.rotate(a + (i / n) * TAU); for (const s of [-1, 1]) { x.beginPath(); x.moveTo(R * 0.09, 0); x.lineTo(R * 0.14, s * R * thin * 0.55); x.lineTo(R * k * (i % 2 || n === 8 && a ? 0.94 : 1) * (long > 0.6 ? 1 : 0.98), 0); x.closePath(); if (s > 0) x.fill(); else { x.lineWidth = 3 * w; x.stroke(); } } x.restore(); }
  for (let i = 0; i < 72; i++) { x.save(); x.rotate((i / 72) * TAU); x.fillRect(R * 0.365, -1.5 * w, R * (i % 6 ? 0.018 : 0.03), 3 * w); x.restore(); } x.fillStyle = 'rgb(0,90,0)'; x.beginPath(); x.arc(0, 0, R * 0.09, 0, TAU); x.fill(); x.fillStyle = 'rgb(255,120,0)'; ring(0.09, 7); star(x, 0, 0, R * 0.075, R * 0.03, 8); x.fill();
  const t = as(c); t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t;
}
// small signs, like letters nobody can read any more
function sign(x, i, k) { x.lineWidth = k * 0.1; x.lineCap = 'round'; x.beginPath(); x.moveTo(0, -k * 0.5); x.lineTo(0, k * 0.5); strokesOf(i).forEach(([s, round, slope], j) => { const y = (j - 1) * k * 0.32; if (round) { x.moveTo(s * k * 0.17, y); x.arc(0, y, k * 0.17, s < 0 ? TAU / 2 : 0, s < 0 ? TAU : TAU / 2); } else { x.moveTo(0, y); x.lineTo(s * k * 0.32, y + slope * k * 0.4); } }); x.stroke(); }

// Handwriting in gold, for the band that runs round the hall
// (named only where the words are known to be that author's)
const LINES = ['There is no greater agony than bearing an untold story inside you. — Maya Angelou', 'You have to write the book that wants to be written. — Madeleine L’Engle', 'There is nothing to writing. All you do is sit down at a typewriter and bleed.', 'A good story is a dream shared by the author and the reader.', 'Write the missing book you wish existed.', 'Real storytelling starts when you stay open rather than guarded.', 'Holding an untold story inside hurts more than sharing it.'];
/** Words into bays, none across two of them · wide: of each word · rooms: how much each bay holds · → a list of words per bay, or null when they do not fit */
export function intoBays(wide, rooms, space) { const out = rooms.map(() => []); let b = 0, at = 0; for (const [i, w] of wide.entries()) { while (b < rooms.length && (at ? at + space : 0) + w > rooms[b]) { b += 1; at = 0; } if (b === rooms.length) return null; out[b].push(i); at += (at ? space : 0) + w; } return out; }
export function script(ink = '#ffce73', ribs = [0, 0.5], round = 50, w = 8192, h = 176) { // ink: the colour it is written in · ribs: where they stand round the hall (0 to 1, in order), for they would hide the letters · round: how long the band is, and it is 0.56 m high
  const deep = `#${new THREE.Color(ink).lerp(new THREE.Color('#ff6a00'), 0.18).multiplyScalar(0.8).getHexString()}`;
  const [c, x] = canvas(w, h); x.fillStyle = '#17131f'; x.fillRect(0, 0, w, h); const r = seeded(3); for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(255,214,140,${0.1 + r() * 0.35})`; x.fillRect(r() * w, r() * h, 1.6, 1.6); }
  x.textBaseline = 'middle'; x.fillStyle = ink; x.shadowColor = deep; x.shadowBlur = 10; const font = '"Snell Roundhand", "Apple Chancery", "Segoe Script", "Lucida Handwriting", "URW Chancery L", Georgia, serif'; x.font = `italic 74px ${font}`;
  // as large as fits, and more than once round a large hall; a name stays in one piece, and the star with the last word
  const one = LINES.flatMap((t) => t.replace(/— .*/, (q) => q.replaceAll(' ', '\u00a0')).split(' ').map((q, i, l) => [q, i === l.length - 1])), sizes = one.map(([t, last]) => x.measureText(t).width + (last ? 74 : 0)), long = (round / 0.56) * h, bays = ribs.map((q, i) => [q, (ribs[i + 1] ?? ribs[0] + 1) - q]).map(([q, l]) => [((q + l / 2) % 1) * long, l * long - h * 0.62]), space = x.measureText(' ').width * 1.15;
  const lay = (n) => { const all = Array.from({ length: n }, () => sizes).flat(); let best = null; for (let k = 1.3; k > 0.2 && !best; k -= 0.02) { const rows = intoBays(all, bays.map((q) => q[1] / k), space); if (rows) best = { k, rows }; } return best; }; let set = lay(1); for (let n = 2; n < 9; n++) { const more = lay(n); if (!more || more.k < 0.72) break; set = more; }
  x.save(); x.scale(w / long, 1); set?.rows.forEach((row, i) => { const [mid, room] = bays[i], full = row.reduce((q, j) => q + sizes[j % one.length], 0), gap = row.length > 1 ? min(space * 1.9, (room / set.k - full) / (row.length - 1)) : 0; for (const turn of [0, -long, long]) { let at = -(full + gap * (row.length - 1)) / 2; x.save(); x.translate(mid + turn, h * 0.52); x.scale(set.k, set.k); for (const j of row) { const [t, last] = one[j % one.length], l = sizes[j % one.length]; x.fillText(t, at, 0); if (last) { star(x, at + l - 22, 0, 17, 6, 4); x.fill(); } at += l + gap; } x.restore(); } /* (again at both ends, where a bay runs over them) */ }); x.restore();
  x.shadowBlur = 0; x.fillStyle = deep; x.fillRect(0, 5, w, 4); x.fillRect(0, h - 9, w, 4); return as(c, { wrapS: THREE.RepeatWrapping });
}

// The night over the dome, seen from inside: across (u) all round, up (v) to the top
export function night(px = 2048, hue = '') { // hue: its colour, if not midnight blue
  const tone = (k, turn = 0) => { const c = new THREE.Color(hue), o = c.getHSL({}); return `#${c.setHSL((o.h + turn + 1) % 1, o.s, Math.min(0.62, o.l * k)).getHexString()}`; }, [low, main, top] = hue ? [tone(1.55, 0.04), hue, tone(0.45)] : ['#2a2458', '#141a4a', '#070a24'], mist = hue ? [tone(2.4, 0.06), tone(2.3, -0.04), tone(2.6, 0.14), tone(2.4, -0.1)] : ['#4a3a9c', '#2a4a9c', '#8a4a8c', '#2a7a9c'];
  const [c, x] = canvas(px, px / 2), h = px / 2, r = seeded(41), g = x.createLinearGradient(0, h, 0, 0); g.addColorStop(0, low); g.addColorStop(0.4, main); g.addColorStop(1, top); x.fillStyle = g; x.fillRect(0, 0, px, h);
  x.globalCompositeOperation = 'lighter'; for (let i = 0; i < 70; i++) { const u = r() * px, v = h * (0.35 + 0.25 * sin((u / px) * TAU) + (r() - 0.5) * 0.34); for (const d of [-px, 0, px]) glow(x, u + d, v, 60 + r() * 130, mist[i % 4], 0.13); }
  for (let i = 0; i < 1900; i++) { x.fillStyle = `rgba(${225 + r() * 30},${225 + r() * 30},255,${0.2 + 0.8 * r() ** 3})`; x.beginPath(); x.ellipse(r() * px, r() * h, 0.5 + r() ** 3 * 1.6, 0.5 + r() ** 3 * 1.5, 0, 0, TAU); x.fill(); } for (let i = 0; i < 34; i++) glow(x, r() * px, r() * h, 8 + r() * 9, '#e8ecff', 0.7);
  return as(c, { wrapS: THREE.RepeatWrapping });
}

// A name plate: enamel in the colour of what is behind the door, gold letters. small: a second line
export function plate(name, small, hue, gilt = '#d9a94e') {
  const pale = `#${new THREE.Color(gilt).lerp(new THREE.Color('#fff6e0'), 0.62).getHexString()}`, soft = `#${new THREE.Color(gilt).lerp(new THREE.Color('#e8dcc8'), 0.4).getHexString()}`;
  const w = 768, h = 150, [c, x] = canvas(w, h), g = x.createLinearGradient(0, 0, 0, h), deep = new THREE.Color(hue).lerp(new THREE.Color('#0d0b18'), 0.84); g.addColorStop(0, `#${deep.clone().multiplyScalar(1.5).getHexString()}`); g.addColorStop(1, `#${deep.getHexString()}`); x.fillStyle = g; x.fillRect(0, 0, w, h);
  x.strokeStyle = gilt; x.lineWidth = 5; x.strokeRect(9, 9, w - 18, h - 18); x.lineWidth = 1.5; x.strokeRect(17, 17, w - 34, h - 34); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = pale; x.shadowColor = '#000'; x.shadowBlur = 6;
  const fit = (t, px, most, y, style = '') => { let k = px; x.font = `${style} ${k}px Georgia, "Times New Roman", serif`; while (x.measureText(t).width > most && k > px * 0.55) x.font = `${style} ${(k -= 2)}px Georgia, "Times New Roman", serif`; let s = t; while (x.measureText(s).width > most && s.length > 3) s = `${s.slice(0, -2).trimEnd()}…`; x.fillText(s, w / 2, y); };
  fit(name || 'Unnamed universe', small ? 66 : 76, w - 80, small ? h * 0.42 : h * 0.53, 'bold'); if (small) { x.fillStyle = soft; fit(small, 31, w - 90, h * 0.77, 'italic'); } return as(c);
}
// what a point of light looks like
export function spark() { const [c, x] = canvas(64, 64); glow(x, 32, 32, 32, '#ffffff', 1); return as(c); }
