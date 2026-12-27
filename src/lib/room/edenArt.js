import { seeded } from './builder';
import { texture } from './officeArt';

// Painted surfaces of the future garden. Greyscale, so a room's own colours show through.
const N = 512, sheet = (w = N, h = N) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };

// Poured marble: slow bands that fold round one another. It repeats without a seam.
// bands: how many · deep: how dark they get
export function swirl(seed = 3, bands = 5, deep = 0.45) {
  const [c, x] = sheet(), img = x.createImageData(N, N), r = seeded(seed), T = Math.PI * 2, f = Array.from({ length: 4 }, () => r() * T);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const u = i / N, v = j / N, a = u + 0.13 * Math.sin(T * (v + 0.2 * Math.sin(T * u + f[0])) + f[1]) + 0.05 * Math.sin(T * 2 * (v - u) + f[2]), b = v + 0.16 * Math.sin(T * a + f[3]), w = Math.sin(T * (bands * b + 0.6 * Math.sin(T * a))), fine = Math.sin(T * (bands * 3 * b + Math.sin(T * a * 2))) * 0.12, k = 1 - deep * Math.pow(0.5 - 0.5 * w, 1.6) - Math.max(0, fine) * 0.35, o = (j * N + i) * 4;
    img.data[o] = 255 * k; img.data[o + 1] = 255 * (k * 0.985); img.data[o + 2] = 255 * (k * 0.96); img.data[o + 3] = 255;
  }
  x.putImageData(img, 0, 0); return texture(c, true);
}

// Long flat bricks, a few of them standing proud
export function bricks(seed = 5) {
  const [c, x] = sheet(1024, 1024), r = seeded(seed), rows = 20, h = 1024 / rows, w = 1024 / 8; x.fillStyle = '#8d8a90'; x.fillRect(0, 0, 1024, 1024);
  for (let j = 0; j < rows; j++) for (let i = -1; i < 8; i++) { const px = i * w + (j % 2 ? w / 2 : 0), v = 205 + r() * 40, proud = r() < 0.06; for (const at of px + w > 1024 ? [px, px - 1024] : [px]) { x.fillStyle = proud ? '#ffffff' : `rgb(${v},${v},${v})`; x.fillRect(at + 2, j * h + 2, w - 4, h - 4); x.fillStyle = 'rgba(255,255,255,.35)'; x.fillRect(at + 2, j * h + 2, w - 4, 4); x.fillStyle = 'rgba(30,20,40,.25)'; x.fillRect(at + 2, (j + 1) * h - 7, w - 4, 5); } }
  return texture(c, true);
}
