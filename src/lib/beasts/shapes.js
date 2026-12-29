// Distances to simple shapes, and noise, for the skins of creatures. (Below 0: inside.)
const { sqrt, min, max, abs, floor } = Math;
export const clamp = (v, a = 0, b = 1) => min(b, max(a, v)), mix = (a, b, t) => a + (b - a) * t, soft = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const melt = (a, b, k) => { const h = k - abs(a - b); return h <= 0 ? min(a, b) : min(a, b) - ((h * h) / k) * 0.25; }, dig = (a, b, k) => -melt(-a, b, k);
export const lump = (x, y, z, a, b, c, p, q, r) => { const X = (x - a) / p, Y = (y - b) / q, Z = (z - c) / r, k = sqrt(X * X + Y * Y + Z * Z); if (k < 1e-6) return -min(p, q, r); const U = X / p, V = Y / q, W = Z / r; return (k * (k - 1)) / sqrt(U * U + V * V + W * W); };
// a rod from one ball to another; flat: how wide it is against how tall
export const rod = (x, y, z, a, b, c, d, e, f, r0, r1, flat = 1) => { const p = d - a, q = e - b, r = f - c, X = x - a, Y = y - b, Z = z - c, t = clamp((X * p + Y * q + Z * r) / (p * p + q * q + r * r || 1)), u = (X - p * t) / flat; return (sqrt(u * u + (Y - q * t) ** 2 + (Z - r * t) ** 2) - r0 - (r1 - r0) * t) * (flat < 1 ? flat : 1); };
const hash = (x, y, z) => { let h = (x * 374761393 + y * 668265263 + z * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
export function noise(x, y, z) { const i = floor(x), j = floor(y), k = floor(z), f = (v) => v * v * (3 - 2 * v), u = f(x - i), v = f(y - j), w = f(z - k), L = (c) => mix(mix(hash(i, j, c), hash(i + 1, j, c), u), mix(hash(i, j + 1, c), hash(i + 1, j + 1, c), u), v); return mix(L(k), L(k + 1), w); }
// the nearest of scattered points: [how far, how far the second is]
export function cells(x, y, z) { const i = floor(x), j = floor(y), k = floor(z); let a = 9, b = 9; for (let c = -1; c < 2; c++) for (let d = -1; d < 2; d++) for (let e = -1; e < 2; e++) { const I = i + c, J = j + d, K = k + e, q = sqrt((I + hash(I, J, K) - x) ** 2 + (J + hash(I + 57, J, K) - y) ** 2 + (K + hash(I, J + 91, K) - z) ** 2); if (q < a) { b = a; a = q; } else if (q < b) b = q; } return [a, b]; }
