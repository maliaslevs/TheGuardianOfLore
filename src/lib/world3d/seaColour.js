// The colour of the sea all over a planet, as it was painted on the globe (or in one colour, where it never was).
const TAU = Math.PI * 2, W = 1024, H = 512, NATURAL = '#1a5a8a';
const line = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), curve = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
// What the water's own colour must be to look, in the light of the 3D world, like the paint does on the globe: [red, green, blue], times the paint.
export const GAIN = [0.86, 0.62, 0.58];
const toned = Array.from({ length: 3 }, (_, c) => Uint8ClampedArray.from({ length: 256 }, (_v, i) => Math.round(curve(Math.min(1, line(i / 255) * GAIN[c])) * 255)));
const blue = (hex) => { const n = parseInt(String(hex).slice(1, 7), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255; return b > r && b >= g * 0.8; };

// theme: the colour a sea has in the planet's map style; one that is no sea colour (parchment) would look like sand from the ground
export function createSeaColour(theme) {
  const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H; const ctx = canvas.getContext('2d', { willReadFrequently: true }), base = /^#[0-9a-f]{6}/i.test(theme || '') && blue(theme) ? theme : NATURAL; let data = null;
  const fill = () => { ctx.fillStyle = base; ctx.fillRect(0, 0, W, H); data = ctx.getImageData(0, 0, W, H).data; }; fill();
  return {
    canvas,
    // src: the painted ocean, a file or a picture in text · → whether there is one now
    async load(src) {
      if (!src) { fill(); return false; }
      try { const blob = await (await fetch(src)).blob(), img = await createImageBitmap(blob); ctx.fillStyle = base; ctx.fillRect(0, 0, W, H); ctx.drawImage(img, 0, 0, W, H); data = ctx.getImageData(0, 0, W, H).data; return true; } catch (err) { console.error('The painted ocean is not shown', err); return false; }
    },
    // the sea in the direction P: 0–255 each, as the water itself is coloured
    at(P, to = [0, 0, 0]) {
      const u = (((0.5 - Math.atan2(P[2], P[0]) / TAU) % 1) + 1) % 1, v = 0.5 - Math.asin(Math.max(-1, Math.min(1, P[1]))) / Math.PI, x = u * W - 0.5, y = Math.max(0, Math.min(H - 1, v * H - 0.5)), i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, i0 = (i + W) % W, i1 = (i + 1) % W, j1 = Math.min(H - 1, j + 1);
      for (let c = 0; c < 3; c++) { const p = data[(j * W + i0) * 4 + c], q = data[(j * W + i1) * 4 + c], r = data[(j1 * W + i0) * 4 + c], s = data[(j1 * W + i1) * 4 + c]; to[c] = toned[c][Math.round((p + (q - p) * a) * (1 - b) + (r + (s - r) * a) * b)]; }
      return to;
    },
  };
}
// Shallow water, k: 1 at the shore, 0 where it is deep · deep: the sea's own colour there
// (it is a light tone of that colour, so that a red sea is red up to the beach)
const PALE = [207, 209, 170];
export const shallow = (deep, k, to = [0, 0, 0]) => { const up = Math.max(1, 180 / Math.max(60, deep[0], deep[1], deep[2])); for (let c = 0; c < 3; c++) to[c] = deep[c] + (Math.min(255, deep[c] * up) * 0.6 + PALE[c] * 0.4 - deep[c]) * k; return to; };
