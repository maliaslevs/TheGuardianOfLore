import { feel } from '@/lib/grain/feel';
import { seeded } from './builder';
import { texture } from './officeArt';

// Floors for barns and stables. Pale, because the floor's own colour is laid over them.
const N = 1024, TAU = Math.PI * 2, sheet = () => { const c = document.createElement('canvas'); c.width = c.height = N; return [c, c.getContext('2d')]; };
const over = (px, py, s, f) => { for (const a of [0, N, -N]) for (const b of [0, N, -N]) if (px + a > -s && px + a < N + s && py + b > -s && py + b < N + s) f(px + a, py + b); };

function stalks(x, r, n, [lo, hi], shade = 0.35, pale = false) {
  x.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const px = r() * N, py = r() * N, a = r() * TAU, l = lo + r() * (hi - lo), bend = (r() - 0.5) * l * 0.35, w = 1.6 + r() * 2.6, v = r(), dx = Math.cos(a) * l, dy = Math.sin(a) * l;
    over(px, py, l + 6, (p, q) => { for (const [o, c, k] of [[2.4, `rgba(50,32,14,${shade})`, w + 1], [0, pale ? `rgb(${196 + v * 59},${190 + v * 60},${172 + v * 66})` : `rgb(${222 + v * 33},${188 + v * 50},${112 + v * 70})`, w]]) { x.strokeStyle = c; x.lineWidth = k; x.beginPath(); x.moveTo(p + o, q + o); x.quadraticCurveTo(p + dx / 2 - (dy / l) * bend + o, q + dy / 2 + (dx / l) * bend + o, p + dx + o, q + dy + o); x.stroke(); } });
  }
}
// A ploughed field: four furrows to the sheet, clods turned up along them
export function furrows(seed = 6) {
  const [c, x] = sheet(), r = seeded(seed), n = 4, h = N / n; x.fillStyle = '#b9a48c'; x.fillRect(0, 0, N, N);
  const wave = (px, j) => Math.sin((px / N) * TAU * 2 + j * 1.7) * 7 + Math.sin((px / N) * TAU * 5 + j) * 3;
  for (let j = 0; j < n; j++) for (let px = 0; px < N; px += 4) { const y = j * h + wave(px, j), g = x.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, 'rgba(24,13,6,.78)'); g.addColorStop(0.16, 'rgba(38,22,11,.46)'); g.addColorStop(0.42, 'rgba(255,232,200,.2)'); g.addColorStop(0.58, 'rgba(255,238,210,.3)'); g.addColorStop(0.8, 'rgba(60,36,20,.3)'); g.addColorStop(1, 'rgba(24,13,6,.78)'); x.fillStyle = g; for (const w of [0, -N, N]) x.fillRect(px, y + w, 4, h); }
  for (let i = 0; i < 2600; i++) { // clods, bigger on the ridges
    const j = Math.floor(r() * n), px = r() * N, t = 0.5 + (r() + r() - 1) * 0.42, py = j * h + t * h + wave(px, j), s = (4 + r() * 13) * (1.15 - Math.abs(t - 0.5) * 1.3), v = 120 + r() * 90, a = r() * 3; over(px, py, s * 2, (p, q) => { x.fillStyle = 'rgba(26,14,7,.5)'; x.beginPath(); x.ellipse(p + 2, q + s * 0.45, s, s * 0.7, a, 0, TAU); x.fill(); x.fillStyle = `rgb(${v},${v * 0.86},${v * 0.72})`; x.beginPath(); x.ellipse(p, q, s, s * 0.68, a, 0, TAU); x.fill(); x.fillStyle = 'rgba(255,240,215,.22)'; x.beginPath(); x.ellipse(p - s * 0.2, q - s * 0.22, s * 0.55, s * 0.3, a, 0, TAU); x.fill(); });
  }
  for (let i = 0; i < 30000; i++) { x.fillStyle = r() < 0.6 ? 'rgba(40,24,12,.2)' : 'rgba(255,232,200,.16)'; x.fillRect(r() * N, r() * N, 1 + r() * 4, 1 + r() * 3); }
  stalks(x, r, 60, [16, 44], 0.3); return feel(texture(c, true), '');
}
// Trodden earth with hay strewn over it, thick in some places and thin in others
export function hayEarth(seed = 5) {
  const [c, x] = sheet(), r = seeded(seed); x.fillStyle = '#a98564'; x.fillRect(0, 0, N, N);
  for (let i = 0; i < 260; i++) { const px = r() * N, py = r() * N, s = 30 + r() * 130, dark = r() < 0.6; over(px, py, s, (p, q) => { const g = x.createRadialGradient(p, q, 0, p, q, s); g.addColorStop(0, dark ? 'rgba(74,46,26,.2)' : 'rgba(226,186,140,.16)'); g.addColorStop(1, 'rgba(120,90,60,0)'); x.fillStyle = g; x.fillRect(p - s, q - s, s * 2, s * 2); }); }
  for (let i = 0; i < 22000; i++) { x.fillStyle = r() < 0.6 ? 'rgba(52,32,18,.16)' : 'rgba(255,225,185,.13)'; x.fillRect(r() * N, r() * N, 1 + r() * 4, 1 + r() * 3); }
  stalks(x, r, 1500, [26, 84]);
  for (let k = 0; k < 9; k++) { // and drifts of it
    const cx = r(), cy = r(), wide = 0.08 + r() * 0.1, around = (v) => (((v + (r() + r() + r() - 1.5) * wide) % 1) + 1) % 1;
    for (let i = 0; i < 90; i++) { let n = 0; stalks(x, () => { n++; return n === 1 ? around(cx) : n === 2 ? around(cy) : r(); }, 1, [30, 80]); }
  }
  return feel(texture(c, true), '');
}
// Deep straw bedding
export function strawBed(seed = 8) { const [c, x] = sheet(), r = seeded(seed); x.fillStyle = '#8d6b3d'; x.fillRect(0, 0, N, N); stalks(x, r, 7000, [40, 120], 0.3); return feel(texture(c, true), ''); }
// Rounded cobbles, set in rows that wander
// loose hay, pale, to be given its colour by what it is on
export function hayPile(seed = 4) { const [c, x] = sheet(), r = seeded(seed); x.fillStyle = '#6f6552'; x.fillRect(0, 0, N, N); stalks(x, r, 4200, [50, 150], 0.4, true); return feel(texture(c, true), ''); }

export function cobbles(seed = 6) {
  const [c, x] = sheet(), r = seeded(seed), rows = 11, h = N / rows; x.fillStyle = '#6d6459'; x.fillRect(0, 0, N, N);
  for (let i = 0; i < 15000; i++) { x.fillStyle = r() < 0.5 ? 'rgba(30,24,18,.25)' : 'rgba(220,205,185,.14)'; x.fillRect(r() * N, r() * N, 2 + r() * 3, 2); }
  for (let j = 0; j < rows; j++) { const n = 9 + Math.floor(r() * 3), w = N / n, off = r() * w; for (let i = 0; i < n; i++) { const px = i * w + off + (r() - 0.5) * w * 0.12, py = (j + 0.5) * h + (r() - 0.5) * h * 0.14, a = w * (0.43 + r() * 0.06), b = h * (0.42 + r() * 0.06), v = 172 + r() * 66, t = (r() - 0.5) * 0.3, warm = r() * 14; over(px, py, w, (p, q) => {
    x.save(); x.translate(p, q); x.rotate(t); x.fillStyle = 'rgba(24,18,12,.5)'; x.beginPath(); x.ellipse(3, 5, a + 2, b + 2, 0, 0, TAU); x.fill(); const g = x.createRadialGradient(-a * 0.3, -b * 0.35, 2, 0, 0, a * 1.1); g.addColorStop(0, `rgb(${v + 17},${v + 14 - warm * 0.3},${v + 8 - warm})`); g.addColorStop(0.7, `rgb(${v},${v - 3 - warm * 0.3},${v - 8 - warm})`); g.addColorStop(1, `rgb(${v * 0.68},${v * 0.66},${v * 0.62})`); x.fillStyle = g; x.beginPath(); x.ellipse(0, 0, a, b, 0, 0, TAU); x.fill(); x.restore(); }); } }
  return feel(texture(c, true), 'stone');
}
