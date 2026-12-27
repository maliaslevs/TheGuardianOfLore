import * as THREE from 'three';
import { hasBold } from '@/lib/fonts';
import { sheet } from '../officeArt';

// Scrolls, books, a pinned page and a lectern that each hold one of your
// documents: its title is written on them, and they open it. Until a document
// has been chosen they are blank.
//   faces: [{ kind: 'page' | 'lines' | 'cover', w, h, geo() }] where the writing goes
const PI = Math.PI, at = (x, y, z, rx = 0, ry = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, 0, 'YXZ')), new THREE.Vector3(1, 1, 1));
const cyl = (a, b, h, n = 20) => new THREE.CylinderGeometry(a, b, h, n), lathe = (pts, n = 28) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), n);

// a page of an open book, lying flat and swelling towards the fold: side −1 is the left one
const leaf = (side, w, h, up = 0, m = null) => { const g = new THREE.PlaneGeometry(w, h, 14, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = side * p.getX(i) / w + 0.5, y = p.getY(i); p.setXYZ(i, side * t * w, 0.016 + Math.sin(Math.min(1, t * 1.15 + 0.12) * PI) * 0.017 * (w / 0.185) + up, -y); } g.computeVertexNormals(); if (m) g.applyMatrix4(m); return g; };
const openBook = (b, w, h, m) => { b.box('main', w * 2 + 0.03, 0.008, h + 0.02, m.clone().multiply(at(0, 0.004, 0)), 0.003); for (const s of [-1, 1]) { b.box('paper', w - 0.004, 0.0075, h, m.clone().multiply(at(s * w / 2, 0.0116, 0)), 0.002); b.add('paper', leaf(s, w, h), m); } };
const curl = (w, h, up = 0) => { const g = new THREE.PlaneGeometry(w, h, 1, 30), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), t = Math.abs(y) / (h / 2); p.setXYZ(i, p.getX(i), 0.004 + 0.02 * t ** 6 + Math.sin(y * 21) * 0.0012 + up, -y); } g.computeVertexNormals(); return g; };
const DESK = at(0, 1.115, 0.01, 0.52);

export const DOC_PIECES = {
  docscroll: { name: 'Scroll', group: 'docs', main: 'wood', second: 'paper', doc: true, opens: 'doc', faces: [{ kind: 'page', w: 0.28, h: 0.36, geo: () => curl(0.28, 0.36, 0.0012) }], make(b) {
    b.add('second', curl(0.3, 0.42), {}); for (const s of [-1, 1]) { b.add('second', cyl(0.021, 0.021, 0.3), { p: [0, 0.022, s * 0.222], r: [0, 0, PI / 2] }); b.add('main', cyl(0.009, 0.009, 0.39, 14), { p: [0, 0.022, s * 0.222], r: [0, 0, PI / 2] }); for (const e of [-1, 1]) b.add('main', new THREE.SphereGeometry(0.017, 14, 10), { p: [e * 0.2, 0.022, s * 0.222] }); }
  } },
  docbook: { name: 'Book', group: 'docs', main: 'accent', second: 'gold', top: true, doc: true, opens: 'doc', faces: [{ kind: 'cover', w: 0.186, h: 0.264, geo: () => { const g = new THREE.PlaneGeometry(0.186, 0.264); g.rotateX(-PI / 2); g.translate(0.002, 0.0528, 0); return g; } }], make(b) {
    for (const y of [0.004, 0.048]) b.box('main', 0.2, 0.008, 0.28, { p: [0, y, 0] }, 0.003); b.box('main', 0.01, 0.05, 0.28, { p: [-0.098, 0.026, 0] }, 0.004); b.box('paper', 0.186, 0.037, 0.268, { p: [0.002, 0.026, 0] }, 0.002);
    for (const x of [-1, 1]) for (const z of [-1, 1]) b.box('second', 0.024, 0.0095, 0.024, { p: [x * 0.0885, 0.048, z * 0.1285] }, 0.002);
  } },
  docopen: { name: 'Open book', group: 'docs', main: 'accent', doc: true, opens: 'doc', faces: [{ kind: 'lines', w: 0.17, h: 0.24, geo: () => leaf(-1, 0.185, 0.25, 0.0012) }, { kind: 'page', w: 0.17, h: 0.24, geo: () => leaf(1, 0.185, 0.25, 0.0012) }], make(b) { openBook(b, 0.185, 0.25, at(0, 0, 0)); } },
  doclectern: { name: 'Lectern', group: 'docs', main: 'wood', second: 'accent', doc: true, opens: 'doc', faces: [{ kind: 'lines', w: 0.23, h: 0.31, geo: () => leaf(-1, 0.235, 0.32, 0.0014, DESK) }, { kind: 'page', w: 0.23, h: 0.31, geo: () => leaf(1, 0.235, 0.32, 0.0014, DESK) }], make(b) {
    b.add('main', lathe([[0.001, 0], [0.22, 0], [0.225, 0.03], [0.2, 0.055], [0.13, 0.075], [0.06, 0.15], [0.045, 0.3], [0.05, 0.5], [0.075, 0.55], [0.05, 0.6], [0.042, 0.9], [0.06, 0.99], [0.1, 1.05], [0.001, 1.05]], 32), {});
    b.box('main', 0.62, 0.028, 0.46, DESK.clone().multiply(at(0, -0.018, 0)), 0.01).box('main', 0.62, 0.05, 0.026, DESK.clone().multiply(at(0, 0.008, 0.222)), 0.007); b.box('gold', 0.624, 0.007, 0.03, DESK.clone().multiply(at(0, -0.018, -0.222)), 0.002);
    const m = DESK.clone(), book = b.parts; openBook({ box: (part, ...a) => b.box(part === 'main' ? 'second' : part, ...a), add: (part, ...a) => b.add(part, ...a), parts: book }, 0.235, 0.32, m);
  } },
  docpage: { name: 'Pinned page', group: 'docs', put: 'wall', main: 'accent', second: 'paper', doc: true, opens: 'doc', faces: [{ kind: 'page', w: 0.3, h: 0.42, geo: () => { const g = new THREE.PlaneGeometry(0.3, 0.42); g.translate(0, 0, 0.0075); return g; } }], make(b) { b.box('second', 0.32, 0.44, 0.004, { p: [0, 0, 0.004] }, 0.001); b.add('main', new THREE.SphereGeometry(0.012, 14, 10), { p: [0, 0.2, 0.012] }); } },
};

const lum = (c) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
const split = (x, text, w, most) => { const out = []; let line = ''; for (const word of text.split(/\s+/)) { const t = line ? `${line} ${word}` : word; if (x.measureText(t).width <= w || !line) line = t; else { out.push(line); line = word; } } out.push(line); if (out.length > most) { out.length = most; out[most - 1] = `${out[most - 1]}…`; } return out; };

// One face with the document's title on it. → { tex }
export function drawDoc({ kind, w, h }, doc, { font_title: f, font_size: k = 1 }, tones, cover) {
  const s = sheet(w, h, 512), x = s.c.getContext('2d'), W = s.c.width, H = s.c.height, seed = [...String(doc.id)].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7), r = (i) => ((seed ^ (i * 2654435761)) >>> 8) % 1000 / 1000; x.clearRect(0, 0, W, H);
  const title = String(doc.title || 'Untitled').trim() || 'Untitled', face = (px) => { x.font = `${hasBold(f) ? 700 : 400} ${px}px ${f}`; }, ink = kind === 'cover' ? (lum(new THREE.Color(cover)) < 0.3 ? `#${new THREE.Color(tones.gold).lerp(new THREE.Color('#fff2c8'), 0.45).getHexString()}` : '#241a12') : tones.ink; x.fillStyle = x.strokeStyle = ink; x.textAlign = 'center'; x.textBaseline = 'middle';
  const write = (px, wide, most, mid) => { let lines; do { face(px); lines = split(x, title, wide, most); px -= 3; } while (px > 22 && lines.some((l) => x.measureText(l).width > wide)); const gap = (px + 3) * 1.12; lines.forEach((l, i) => x.fillText(l, W / 2, mid + (i - (lines.length - 1) / 2) * gap, wide)); return (lines.length * gap) / 2; };
  if (kind === 'cover') { x.lineWidth = 5; x.strokeRect(30, 30, W - 60, H - 60); x.lineWidth = 2; x.strokeRect(42, 42, W - 84, H - 84); write(74 * Math.min(1.2, k), W * 0.7, 5, H * 0.42); const m = W * 0.05; x.save(); x.translate(W / 2, H * 0.8); x.rotate(PI / 4); x.fillRect(-m / 2, -m / 2, m, m); x.restore(); s.tex.needsUpdate = true; return s; }
  let y = H * 0.1; if (kind === 'page') { const mid = H * 0.17; y = mid + write(58 * Math.min(1.25, k), W * 0.82, 3, mid) + 18; x.globalAlpha = 0.7; x.fillRect(W * 0.32, y, W * 0.36, 3); y += H * 0.07; }
  x.globalAlpha = 0.34; x.lineCap = 'round'; x.lineWidth = 3.2; // writing, seen from a distance
  if (doc.kind === 'sheet') { x.lineWidth = 2; const rows = Math.floor((H * 0.92 - y) / 34); for (let i = 0; i <= rows; i++) { x.beginPath(); x.moveTo(W * 0.1, y + i * 34); x.lineTo(W * 0.9, y + i * 34); x.stroke(); } for (let i = 0; i <= 4; i++) { x.beginPath(); x.moveTo(W * (0.1 + i * 0.2), y); x.lineTo(W * (0.1 + i * 0.2), y + rows * 34); x.stroke(); } }
  else for (let i = 0; y < H * 0.93; i++, y += 27) { const end = (i + 2) % 6 === 0 ? 0.35 + r(i) * 0.3 : 0.9; for (let q = 0.1 + (i % 6 === 5 ? 0.05 : 0); q < end - 0.02;) { const len = 0.03 + r(i * 40 + Math.round(q * 90)) * 0.1; x.beginPath(); x.moveTo(W * q, y); x.quadraticCurveTo(W * (q + len / 2), y - 4 + r(i + q * 50) * 7, W * Math.min(end, q + len), y); x.stroke(); q += len + 0.022; } }
  x.globalAlpha = 1; s.tex.needsUpdate = true; return s;
}
