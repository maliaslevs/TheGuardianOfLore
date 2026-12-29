import { HEADS } from './anatomy';
import { loft } from './loft';
import { clamp, dig, lump, melt, mix, rod, soft } from './shapes';

// The head of a creature, measured in lengths of itself from the joint at the nape: +z towards the nose, y up. Its profile is a real animal's.
export function headOf(s) {
  const K = HEADS[s.head.as], q = s.head, stop = K.eye[0] + 0.06, Z = (z) => (z < stop ? z : stop + (z - stop) * q.snout), pr = K.profile, tip = Z(pr.at(-1)[0]), paw = K.nose === 'pad', P = pr.map(([z, t, b, w]) => [0, (t + b) / 2, Z(z), (t - b) / 2, w * q.wide]);
  // seen from the front a head is narrower on top along the muzzle, and narrower below at the jaw
  const main = loft(P, { sub: 4, egg: (u, v) => (v > 0 ? 1 - 0.3 * v * v * soft(0.35, 0.65, u) : 1 - (paw ? 0.3 : 0.42) * v * v) }), at = (z, k) => { for (let i = 1; i < P.length; i++) if (z <= P[i][2]) return mix(P[i - 1][k], P[i][k], (z - P[i - 1][2]) / (P[i][2] - P[i - 1][2])); return P.at(-1)[k]; }, topAt = (z) => at(z, 1) + at(z, 3), lowAt = (z) => at(z, 1) - at(z, 3), wideAt = (z) => at(z, 4);
  const corner = Z(K.mouth[0]), shut = (z) => { if (K.pads) return K.mouth[1] + (K.mouth[2] - K.mouth[1]) * soft(tip - 0.1, tip + 0.045, z) + 0.012 * soft(corner + 0.16, corner, z) * -1; const t = clamp((z - corner) / (tip - 0.02 - corner)); return mix(K.mouth[1], K.mouth[2], t) - 0.012 * Math.sin(Math.PI * t); }; // the line of the lips: it sags a little, and never smiles
  const [ez, ey, e0] = K.eye, er = e0 * s.eyes.size, skull = (x, y, z) => main.away(x, y, z), out = (f, y, z) => { let a = 0, b = 0.7; for (let i = 0; i < 18; i++) { const m = (a + b) / 2; if (f(m, y, z) < 0) a = m; else b = m; } return a; }, ex = out(skull, ey, ez), bz = ez + er * 1.1, by = Math.min(ey + er * (K.pads ? 0.95 : 1.05), topAt(bz) - er * 0.7), bx = out(skull, by, bz) - er * 0.38;
  const pads = K.pads || 0, nz = tip - (K.nose === 'pad' ? 0.02 : 0.055), ny = pads ? -0.012 : K.nose === 'pad' ? topAt(tip - 0.03) - 0.03 : at(tip - 0.05, 1) + at(tip - 0.05, 3) * 0.32, nx = K.nose === 'pad' ? 0.018 : wideAt(tip - 0.06) * 0.62;
  const away = (x, y, z) => {
    let d = skull(x, y, z);
    if (K.nose === 'jaws') return melt(d, lump(x, y, z, ex - er * 0.45, ey, ez, er * 0.95, er * 1.15, er * 1.05), 0.03); if (K.nose !== 'beak') d = melt(d, rod(x, y, z, bx, by, bz, ex * 0.95, ey + er * 1.2, ez - er * 1.9, er * 0.3, er * 0.42), 0.06); else d = melt(d, rod(x, y, z, bx, by, bz, ex * 1.0, ey + er * 1.05, ez - er * 1.5, er * 0.34, er * 0.42), 0.04); // the bone over the eye
    d = melt(d, rod(x, y, z, ex * 0.94, ey - er * 1.75, ez + er * 0.9, ex * 1.02, ey - er * 1.5, ez - er * 2.4, er * 0.4, er * 0.5), 0.06); // and the cheekbone below it
    if (pads) { // a great cat's muzzle: a broad pad each side for the whiskers, a strong chin, and a wide nose that ends the long flat bridge
      d = melt(d, lump(x, y, z, pads * 0.6, -0.115, tip - 0.075, pads * 0.78, pads * 0.78, pads * 1.05), 0.035); d = melt(d, lump(x, y, z, 0, -0.262, tip - 0.075, 0.066, 0.045, 0.075), 0.04);
      d = melt(d, lump(x, y, z, 0, ny + 0.012, tip - 0.015, 0.062, 0.036, 0.055), 0.03); d = melt(d, lump(x, y, z, 0.043, ny - 0.006, tip + 0.0, 0.027, 0.025, 0.04), 0.02);
      if (x < 0.02 && y < ny - 0.03 && y > shut(z)) d += 0.008 * (1 - x / 0.02) ** 2 * soft(tip - 0.1, tip - 0.03, z);
    }
    if (K.nose === 'soft' || K.nose === 'wet') d = melt(d, lump(x, y, z, nx, ny, nz - 0.01, 0.034, 0.04, 0.05), 0.03); if (K.nose === 'holes') d = melt(d, lump(x, y, z, wideAt(tip - 0.1) * 0.5, topAt(tip - 0.11) + 0.004, tip - 0.11, 0.032, 0.026, 0.055), 0.035);
    d = melt(d, lump(x, y, z, ex - er * 0.62, ey, ez, er * 1.0, er * 1.12, er * 1.3), er * 0.8); // the lids, round the ball
    if (z > corner - 0.02 && z < tip + 0.05) { const g = Math.abs(y - shut(z)); if (g < 0.022) d += 0.0085 * soft(corner - 0.02, corner + 0.06, z) * (1 - g / 0.022) ** 2; }
    if (K.nose === 'soft') d = dig(d, lump(x, y, z, nx + 0.026, ny, nz + 0.022, 0.014, 0.026, 0.02), 0.014); if (K.nose === 'wet') d = dig(d, lump(x, y, z, nx + 0.012, ny, nz + 0.034, 0.012, 0.014, 0.02), 0.01); if (K.nose === 'pad') d = dig(d, lump(x, y, z, nx + (pads ? 0.018 : 0.012), ny - (pads ? 0.014 : 0.012), tip + (pads ? 0.034 : 0.012), pads ? 0.014 : 0.01, 0.009, 0.02), 0.008); if (K.nose === 'holes') d = dig(d, lump(x, y, z, wideAt(tip - 0.1) * 0.62, topAt(tip - 0.09) + 0.01, tip - 0.075, 0.016, 0.013, 0.026), 0.012);
    return d;
  };
  const outAt = (y, z) => out(away, y, z), topOf = (x, z) => { let a = at(z, 1), b = a + 0.6; if (away(x, a, z) > 0) return a; for (let i = 0; i < 18; i++) { const m = (a + b) / 2; if (away(x, m, z) < 0) a = m; else b = m; } return a; };
  return { K, away, tip, corner, shut, outAt, topOf, topAt, lowAt, wideAt, eye: { at: [ex, ey, ez], r: er }, nose: [nx, ny, nz], reach: Math.max(1.15, tip + 0.15) };
}
