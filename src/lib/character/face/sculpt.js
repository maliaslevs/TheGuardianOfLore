import * as THREE from 'three';
import { atNewDetail, byDetail } from '@/lib/detailSetting';
import { NO_MOOD } from './spec';

// The head, with natural features: eyes a fifth of the face wide under real lids, a nose with a bridge, wings and nostrils, lips
// with a bow, cheekbones and a jaw. One smooth skin, worked out from the shapes below it. In metres, for a head of the usual size (0.25
// high), with its middle at 0 and the face towards +z. F is what the face is like, M what it expresses (see spec.js): a mood only
// moves the skin, so that every mood of one face has the same corners and can be blended.
export const HEAD = { w: 0.22, h: 0.25, d: 0.24 }; // the size of head it is made for (see skeleton.js)
export const ballOf = (F) => mix(0.0224, 0.0369, F.toon); // how big an eyeball is, of which only the front shows
export const eyeAt = (F) => [mix(0.0338, 0.036, F.toon) * F.apart, mix(0.001, -0.0045, F.toon) + F.eHigh]; // the middle of what is open between the lids
// the middle of the ball: in a story face it is large and lies further in, so that the eye follows the face round to its side
export const eyeTurn = (F) => mix(0, 0.31, F.toon), ballAt = (F) => { const [x, y] = eyeAt(F), t = eyeTurn(F), r = ballOf(F), z = mix(0.083, 0.0806, F.toon) - (F.eSize - 1) * mix(0.004, -0.004, F.toon) - F.eDeep; return [x - r * Math.sin(t), y, z - r * Math.cos(t)]; };
const { PI, sin, cos, hypot, max, min, abs, sqrt, exp } = Math, FROM = [0, -0.012, 0.04], MID = [0, -0.006, 0.006]; // (looked at from FROM, nearly all of it is in plain sight; places are given by the angle from MID)
export const clamp = (v, a = 0, b = 1) => min(b, max(a, v)), soft = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t, bump = (v, w) => exp(-(v * v) / (w * w));
const melt = (a, b, k) => { const h = k - abs(a - b); return h <= 0 ? min(a, b) : min(a, b) - (h * h) / k * 0.25; }, dig = (a, b, k) => -melt(-a, b, k);
const lump = (x, y, z, a, b, c, p, q, r) => { const X = (x - a) / p, Y = (y - b) / q, Z = (z - c) / r, k = sqrt(X * X + Y * Y + Z * Z); if (k < 1e-6) return -min(p, q, r); const U = X / p, V = Y / q, W = Z / r; return (k * (k - 1)) / sqrt(U * U + V * V + W * W); };
const rod = (x, y, z, a, b, c, d, e, f, r0, r1) => { const p = d - a, q = e - b, r = f - c, X = x - a, Y = y - b, Z = z - c, t = clamp((X * p + Y * q + Z * r) / (p * p + q * q + r * r)); return sqrt((X - p * t) ** 2 + (Y - q * t) ** 2 + (Z - r * t) ** 2) - r0 - (r1 - r0) * t; };
const tipOf = (F) => mix(0.0985, 0.1065, F.toon) + F.nOut + 0.0015 * F.S, noseW = (F) => F.nWide * mix(0.92, 0.88, F.toon) * mix(0.94, 1.12, F.S);
export const noseY = (F) => mix(-0.0435, -0.0365, F.toon) - F.nLen, chinOf = (F) => mix(-0.1012, -0.0925, F.toon) - F.drop - 0.004 * F.S; // the foot of the nose, and the chin
export const neckOf = (S) => 0.0272 + 0.018 * S;

// how far a point is from the skin (x: to either side)
export function fieldOf(F) {
  const { S, toon: K } = F, BALL = ballOf(F), k2 = (a, b) => mix(a, b, K), E = eyeAt(F), nr = neckOf(S), B0 = ballAt(F), RIM = halfEye(F) + 0.0045, nT = F.nTip * k2(0.94, 0.9) * mix(0.92, 1.16, S), nW = noseW(F), base = noseY(F), my = mouthY(F), tipY = base + k2(0.0068, 0.0084) + F.nUp, tipZ = tipOf(F), chinY = chinOf(F);
  return (x, y0, z) => {
    const y = y0 < 0 ? y0 / (1 + F.long * soft(0, -0.05, y0) * soft(-0.16, -0.12, y0)) : y0; let d = lump(x, y, z, 0, 0.034, -0.013, k2(0.0868, 0.079) * mix(1, F.brow, 0.8), 0.09, k2(0.101, 0.103));
    d = melt(d, lump(x, y, z, 0, k2(-0.02, -0.0235), k2(0.0195, 0.021), k2(0.071, 0.0605) * F.cheek, k2(0.077, 0.07), k2(0.0675, 0.0685)), 0.038); // the face
    d = melt(d, lump(x, y, z, 0, k2(-0.066, -0.0555) - F.drop * 0.95, 0.0245, mix(k2(0.0475, 0.0455), k2(0.0535, 0.0495), S) * F.jaw, mix(k2(0.041, 0.038), k2(0.0445, 0.0415), S), 0.0545), 0.032); // the jaw
    if (S > 0.35 || F.jaw > 1.08 || F.cut > 0) d = melt(d, lump(x, y, z, k2(0.0435, 0.0385) * F.jaw, k2(-0.0615, -0.0585) - F.drop * 0.5, 0.014, 0.0145, 0.02, 0.026) + 0.012 * (1 - clamp((S - 0.35) * 1.6 + (F.jaw - 1.08) * 4 + F.cut * 0.8)), 0.03); // its corners
    d = melt(d, rod(x, y, z, 0, -0.15, k2(-0.0165, -0.016), 0, -0.03, k2(-0.016, 0.004), nr * 0.8, nr * 0.84), 0.024); // the neck
    if (z > 0) {
      d = melt(d, lump(x, y, z, k2(0.0495, 0.0445) * F.cheek, -0.0235 + F.high, 0.0445, 0.0185, 0.0125, 0.0225), 0.03); // the cheekbones
      if (F.full > 0.1) d = melt(d, lump(x, y, z, k2(0.034, 0.031), k2(-0.0465, -0.04), k2(0.0515, 0.052), k2(0.0205, 0.0205), k2(0.021, 0.0225), k2(0.0215, 0.022)) + 0.0055 * (k2(1.35, 0.95) - min(1.9, F.full)), 0.03); // the cheeks
      d = melt(d, lump(x, y, z, 0, chinY + 0.001, k2(0.0668, 0.0655), mix(k2(0.0165, 0.0195), k2(0.0235, 0.021), S) * F.chin * (1 + max(0, F.drop) * 14), k2(0.0125, 0.0135), 0.0172), k2(0.028, 0.03) + 0.02 * max(0, F.jaw - 1) + 0.008 * max(0, F.chin - 1) + max(0, F.drop) * 0.9); // the chin
      d = melt(d, lump(x, y, z, 0, my - 0.001, k2(0.0655, 0.0638), 0.0265, 0.0165, 0.0185), 0.027); // round the mouth
      d = dig(d, lump(x, y, z, E[0] - 0.001, E[1] + 0.004, k2(0.109, 0.1155) - F.eDeep * 1.5, 0.0265, k2(0.0165, 0.02), 0.0262), k2(0.02, 0.025)); // where the eyes lie
      d = melt(d, rod(hypot(x, 0.009), y, z, 0.013, 0.0235, 0.0822, 0.052, 0.0235, 0.0625, mix(k2(0.003, 0.0022), 0.008, S), mix(0.0026, 0.0063, S)), 0.022); // the brow
      d = melt(d, -melt(BALL + 0.0014 - hypot(x - B0[0], y - B0[1], z - B0[2]), RIM - hypot(x - E[0], (y - E[1]) * 1.2), 0.006), 0.0075); // lids over the eyeball
      if (x < 0.045 && y < 0.04 && y > -0.08) {
        const bz = k2(0.0812, 0.0808) + k2(0.0021, 0.002) * F.nBridge; d = melt(d, rod(x, y, z, 0, 0.0125, bz, 0, tipY + 0.0085, tipZ - 0.0035, k2(0.0042, 0.0047) + 0.0014 * S, k2(0.0056, 0.0061) * (0.6 + 0.4 * nT)), k2(0.014, 0.017) + 0.0035 * max(0, F.nBridge - 1.2));
        if (F.nHump) d = melt(d, lump(x, y, z, 0, mix(0.0125, tipY, 0.42), (bz + tipZ) / 2 + F.nHump * 0.62, 0.0062, 0.0125, 0.0066), 0.012);
        d = melt(d, lump(x, y, z, 0, tipY, tipZ, 0.0084 * nT, 0.0076 * nT, 0.0082 * nT), k2(0.0115, 0.0135)); // its end
        d = melt(d, lump(x, y, z, 0.0091 * nW, base + 0.0048, k2(0.0878, 0.0925) + F.nOut * 0.4, k2(0.0046, 0.0052) * mix(1, nW, 0.6), k2(0.0056, 0.0062) * mix(1, nT, 0.6), k2(0.0082, 0.0078)), k2(0.0092, 0.0105)); // the wings
      }
    }
    return d;
  };
}

// The mouth: where the lips meet, and how far they go. s: which side (−1, 1), for a crooked smile
export const mouthY = (F) => mix(-0.0725, -0.0592, F.toon) - F.drop * 0.35 - max(0, F.nLen) * 0.35, mouthHalf = (F) => mix(0.0246, 0.0248, F.toon) * F.mouth * mix(1, 1.12, F.S);
export const lipLine = (F, x) => mouthY(F) + mix(1.1, 1, F.toon) * x * x - 0.00035 * F.bow * bump(x, 0.0045) + 0.0004 * bump(x - 0.009, 0.005);
const UP = 0.007, LOW = 0.0096;
export function lipEdges(F, x) { const t = clamp(x / mouthHalf(F)), k = max(0, 1 - t * t); const h = F.heart * 0.5 * t * t; return [mix(1, 0.86, F.toon) * UP * F.up ** 0.75 * (k ** mix(0.72, 0.95, F.toon)) * (1 - h) * (1 + mix(0.16, 0.13, F.toon) * F.bow * bump(x - 0.006, 0.0048) - mix(0.16, 0.24, F.toon) * F.bow * bump(x, 0.0034)) + 0.0003, mix(1, 0.86, F.toon) * LOW * F.low ** 0.8 * k ** mix(0.52, 0.85, F.toon) * (1 - h) + 0.0002]; }

// How the eye is open: for a place beside its middle, how far the lids are above and below
export const halfEye = (F) => mix(0.017, 0.0236, F.toon) * F.eSize * F.eWide;
export function lids(F, M, ex) {
  const half = halfEye(F), t = clamp(ex / half, -1, 1), tilt = F.eTilt * mix(0.0013, 0.0013, F.toon) * t - 0.0009 * bump(t + 1, 0.22), H = mix(0.0076, 0.0149, F.toon) * F.eSize * F.eTall * (1 - F.eHood) * M.lid, u = tilt + H * max(0, 1 - abs(t + mix(0.12, 0.1, F.toon) * (1 - t * t)) ** mix(2, 2.7, F.toon)) ** mix(0.82, 0.62, F.toon), l = tilt - mix(0.0062, 0.0115, F.toon) * F.eSize * mix(1, F.eTall, 0.6) * (1 - 0.5 * M.squint) * max(0, 1 - abs(t - mix(0.16, 0.06, F.toon) * (1 - t * t)) ** mix(2.1, 2.4, F.toon)) ** mix(0.8, 0.68, F.toon);
  return M.shut ? [mix(u, l + 0.0004, M.shut), l] : [u, l];
}

// No face is the same on both sides: a brow, a corner of the mouth, the nose and the chin of each are a little their own
const own = (F, q) => { const v = sin((F.seed + 1.7) * 12.9898 + q * 78.233) * 43758.5453; return ((v - Math.floor(v)) * 2 - 1) * F.odd; };
function uneven(F, [x, y, z], side) {
  const f = soft(0.02, 0.055, z); if (!F.odd || !f) return [x, y, z]; const my = mouthY(F);
  return [x + side * f * (0.0017 * own(F, 1) * bump(hypot(x, (y - noseY(F) - 0.006) / 1.3), 0.012) + 0.0024 * own(F, 2) * soft(-0.045, -0.09, y)), y + side * f * (0.0021 * own(F, 3) * bump(y - 0.0285, 0.0125) * soft(0, 0.02, x) + 0.0019 * own(F, 4) * bump(y - my, 0.014) * min(1, x / 0.02)), z + side * f * 0.0016 * own(F, 5) * bump(hypot(x - 0.045, y + 0.03), 0.022)];
}
// how a mood moves a place on the skin · side: −1, 1
export function moved(F, M, p, side) {
  let [x, y, z] = p; if (z < 0.02) return p; const my = mouthY(F), mh = mouthHalf(F), one = M.side ? clamp(1 + M.side * side * 0.9, 0.05, 1.7) : 1, s = M.smile * one, front = soft(0.02, 0.05, z);
  const corner = bump(hypot((x - mh) / 1.15, y - my), 0.0155) * front, lipsAll = bump((y - my) / 1.1, 0.013) * soft(mh + 0.012, mh - 0.004, x) * front;
  const across = min(1.25, x / mh), bend = lipsAll * (across ** 2.8 - 0.22) * mix(0.0048, 0.0052, F.toon) * s * (1 - 0.5 * M.open); x += corner * min(1, across) * ((mix(0.0064, 0.0042, F.toon) + 0.004 * M.open) * max(0, s) - 0.0018 * max(0, -s) - 0.0062 * M.round * M.open); y += corner * (s > 0 ? 0.0014 * s : 0.0022 * s) + bend; z -= corner * 0.0022 * abs(s);
  const apple = bump(hypot(x - 0.043, (y + 0.036) * 1.2), 0.0185) * front; x += apple * 0.0012 * max(0, s); y += apple * 0.0034 * max(0, s); z += apple * 0.0034 * max(0, s); // the cheeks go up
  if (M.open) { const jaw = soft(my + 0.0015, my - 0.0075, y) * soft(0.075, 0.03, x) * front * mix(1, mix(1, 1.25, M.round), bump(x, mh)) * mix(1, sqrt(max(0, 1 - (x / (mh * 1.02)) ** 2)), bump((y - my) / 0.01, 1)); y -= jaw * M.open * mix(0.0118, 0.0148, F.toon); z -= jaw * M.open * 0.0022; }
  const lift = (M.lift + (side > 0 ? M.one * soft(0, 0.014, x) : 0)) * 0.0066, brow = bump(y - 0.0285, 0.0125) * front; y += brow * (lift + M.inner * 0.0068 * bump(x - 0.014, 0.016)); z += brow * 0.0018 * max(0, -M.inner) * bump(x - 0.012, 0.012); x -= brow * 0.0022 * max(0, -M.inner) * bump(x - 0.016, 0.012);
  return uneven(F, [x, y, z], side);
}

// points along 0…end, closer together where dense
function spread(n, end, dense) { const M = 1200, sum = [0]; for (let i = 0; i < M; i++) sum.push(sum[i] + dense(((i + 0.5) / M) * end)); const out = []; let j = 0; for (let i = 0; i <= n; i++) { const want = (sum[M] * i) / n; while (j < M - 1 && sum[j + 1] < want) j++; out.push(((j + (want - sum[j]) / (sum[j + 1] - sum[j])) / M) * end); } return out; }

const made = new Map(); const forget = (h) => h.geos.forEach((g) => g.dispose()); atNewDetail(() => { made.forEach(forget); made.clear(); });
// → { F, geo(M, goals), at(turn, tilt): [x, y, z] on the skin, over, facing, key }
export function headShape(F) {
  const key = JSON.stringify(F); if (made.has(key)) { const h = made.get(key); made.delete(key); made.set(key, h); return h; }
  const away = fieldOf(F), A = F.quick ? 84 : byDetail(72, 132, 176), B = F.quick ? 136 : byDetail(118, 214, 290), E = eyeAt(F), my = mouthY(F), mh = mouthHalf(F), half = halfEye(F), S0 = F.S;
  const turns = spread(A, PI, (a) => 0.22 + 1.1 * soft(1.35, 0.95, a) + 0.5 * bump(a - 0.75, 0.3)), tilts = spread(B, PI, (b) => 0.22 + 1.1 * soft(0.85, 1.1, b) * soft(3, 2.75, b) + 0.6 * bump(b - 1.4, 0.24) + 0.9 * bump(b - 2.32, 0.2));
  const R = new Float32Array((A + 1) * (B + 1)), W = 2 * A, idx = [], foot = min(-0.114, (chinOf(F) - 0.017) * (1 + max(0, F.long))), inside = (sb, cb, sa, ca, r) => dig(along(sb, cb, sa, ca, r), FROM[1] + cb * r - foot, 0.004), along = (sb, cb, sa, ca, r) => away(abs(sb * sa * r), FROM[1] + cb * r, FROM[2] + sb * ca * r);
  for (let j = 0; j <= B; j++) for (let i = 0; i <= A; i++) {
    const sb = sin(tilts[j]), cb = cos(tilts[j]), sa = sin(turns[i]), ca = cos(turns[i]); let r = 0.21; // from outside, in to the skin; below the jaw from inside, out to it, so that the neck behind it is never found instead
    if (tilts[j] > 2.25) { r = 0.02; for (let k = 0; k < 90; k++) { const d = inside(sb, cb, sa, ca, r); r -= d * 0.95; if (abs(d) < 0.00003) break; } R[j * (A + 1) + i] = r; continue; } // (it ends inside the body's neck)
    if (j > 1 && i > 1) r = max(R[j * (A + 1) + i - 1], R[(j - 1) * (A + 1) + i]) + 0.012;
    for (let k = 0; k < 160; k++) { const d = along(sb, cb, sa, ca, r); r -= d * 0.55; if (abs(d) < 0.00003) break; } R[j * (A + 1) + i] = r;
  }
  for (let i = 0; i < W; i++) { const k = (i + 1) % W, n = (B - 1) * W; idx.push(n, i, k, n + 1, (B - 2) * W + k, (B - 2) * W + i); for (let j = 0; j < B - 2; j++) { const a = j * W + i, b = j * W + k; idx.push(a, a + W, b, b, a + W, b + W); } }
  // the skin in one mood, and what each place is like: how red · how it shines · lips · how thin it is (light comes through)
  //   like: another mood worked out before; places that are the same in both are taken from it
  const skin = (M, like = null) => {
    const pos = [], zone = [], tint = [], raw = [], ins = [], K = like && Object.keys(M).filter((k) => JSON.stringify(M[k]) !== JSON.stringify(like.M[k])), only = (...ks) => !!K && K.every((k) => ks.includes(k)), moves = only('smile', 'inner', 'lift'), blinks = only('shut'), opens = only('open');
    const finish = (p, m, x, inside) => { p = moved(F, M, p, m);
      if (inside > 0) { // the mouth is open: its skin goes in, behind the teeth
        const down = M.open * sqrt(max(0, 1 - (x / (mh * 0.97)) ** 2)); p[1] -= inside * down * (0.0052 + 0.002 * M.round); p[2] -= inside * 0.021 * clamp(down * 4); } pos.push(p[0] * m, p[1], p[2]); };
    const same = (n) => { // whether this place could be taken over
      const k = n * 4, x = like.raw[k], y = like.raw[k + 1], z = like.raw[k + 2], m = like.raw[k + 3]; let as = z < 0.012; if (!as && blinks) as = abs(x - E[0]) > 0.036 || abs(y - E[1]) > 0.032; else if (!as && opens) as = y > my + 0.06;
      if (as) pos.push(like.pos[n * 3], like.pos[n * 3 + 1], like.pos[n * 3 + 2]); else if (moves) finish([x, y, z], m, like.ins[n * 2 + 1], like.ins[n * 2]); else return false;
      if (!moves) tint.push(like.tint[n * 3], like.tint[n * 3 + 1], like.tint[n * 3 + 2]); return true;
    };
    const add = (i, j) => {
      if (K && same(pos.length / 3)) return;
      const m = i <= A ? 1 : -1, q = i <= A ? i : W - i, a = turns[q], b = tilts[j]; let r = R[j * (A + 1) + q], p = [sin(b) * sin(a) * r, FROM[1] + cos(b) * r, FROM[2] + sin(b) * cos(a) * r], open = 0, red = 0, shine = 0, lip = 0, dark = 0, thin = 0, shadow = 0, smoke = 0, seam = 0, crease = 0, lid = 0, inside = 0; const place = () => { p = [sin(b) * sin(a) * r, FROM[1] + cos(b) * r, FROM[2] + sin(b) * cos(a) * r]; };
      const [x, y, z] = p; if (z > 0.03) {
        const ex = x - E[0], ey = y - E[1]; if (abs(ex) < 0.034 && abs(ey) < 0.03) {
          const [u, l] = lids(F, M, ex), [u0] = lids(F, NO_MOOD, ex), side = soft(half + 0.0004, half - 0.0014, abs(ex)); open = soft(0.0006, -0.0003, ey - u) * soft(-0.0006, 0.0003, ey - l) * side;
          const fold = ey - max(u, u0 * 0.7) - mix(0.0034, 0.006, F.toon) * F.eSize * (1 + 0.5 * F.eHood); r -= open * (0.0075 + F.toon * (0.002 + 0.02 * max(0, F.eSize - 1))) + bump(fold, mix(0.0012, 0.0015, F.toon)) * soft(half + 0.005, half - 0.007, abs(ex)) * mix(0.0011, 0.0022, F.toon) * F.eFold; crease = F.toon * min(1.2, F.eFold) * bump(fold, 0.0011) * soft(half + 0.004, half - 0.006, abs(ex)); r += (F.ePuff * 0.0016 + max(0, F.eHood - 0.12) * 0.009) * bump(ey - u0 - 0.0042, 0.0036) * soft(half + 0.004, half - 0.006, abs(ex)); r += 0.0009 * bump(ey - l + 0.0032, 0.0022) * soft(half, half - 0.006, abs(ex)) * (0.4 + M.squint); // the fold of the upper lid
          lid = soft(0.014, 0.002, ey - u0) * soft(-0.0005, 0.0008, ey - l) * soft(half + 0.008, half - 0.004, abs(ex)); shadow = 0.6 * soft(0.0085, 0.001, ey - u) * soft(-0.001, 0.0005, ey - u) * soft(half + 0.006, half - 0.004, abs(ex));
          smoke = F.toon * (0.35 + 0.65 * F.lashes) * max(soft(0.0045, 0.0005, ey - u) * soft(-0.006, -0.004, ey - u) * mix(0.75, 1, soft(-half, half * 0.8, ex)), 0.22 * soft(-0.0058, -0.0006, ey - l) * soft(0.001, -0.0005, ey - l) * soft(-half * 0.5, half * 0.8, ex)) * soft(half + 0.0095, half - 0.003, abs(ex)); }
        const slim = 1 - 0.42 * M.open, at = y - lipLine(F, x), [up, low] = lipEdges(F, x).map((v) => v * slim), mouth = soft(mh + 0.003, mh - 0.0015, x) * soft(0.05, 0.06, z), gap = M.open * sqrt(max(0, 1 - (x / (mh * 0.97)) ** 2)) * (M.round ? 1 : 0.92), k = max(0, 1 - (x / mh) ** 2);
        // two full lips, with a line between them
        r += mouth * slim * mix(1, 1.05, F.toon) * (0.0033 * F.up * k ** 0.6 * 0.8 * bump((at - up * 0.42) / (up * 0.62 + 0.0004), 1) + 0.0046 * F.low * k ** 0.55 * 0.8 * bump((at + low * 0.5) / (low * 0.56 + 0.0004), 1)); r -= mouth * soft(mh + 0.001, mh - 0.009, x) * 0.0017 * bump(at, 0.0013) + mix(0.0009, 0.0019, F.toon) * bump(hypot((x - mh - 0.0012) / 0.8, at), 0.005) + 0.0011 * bump(at + low + 0.0032, 0.0032) * soft(mh, 0.004, x) * soft(0.05, 0.06, z); r -= 0.0009 * bump(x, 0.0026) * soft(up + 0.0005, up + 0.003, at) * soft(0.018, 0.012, at) * soft(0.05, 0.06, z); // and the dent above
        const melted = 1 + 1.1 * F.toon; lip = soft(up + 0.0009, up - 0.0011 * melted, at) * soft(-low - 0.0012, -low + 0.0016 * melted, at) * soft(mh + 0.0012, mh - 0.001 * melted ** 2, x) * soft(0.05, 0.06, z); seam = bump(at, 0.0032); place();
        if (gap > 0.01) { inside = bump(at / 0.0013, 1) * clamp(gap * 3) * mouth; }
        const cheek = bump(hypot((x - mix(0.0475, 0.0455, F.toon)) / mix(1.25, 1.35, F.toon), y + mix(0.034, 0.0285, F.toon)), mix(0.0185, 0.0165, F.toon)), nose = bump(hypot(x, y - noseY(F) - 0.005), 0.0125); red = cheek * mix(0.85, 0.6, F.toon) + nose * mix(0.55, 0.3, F.toon) + bump(hypot(x, y - chinOf(F)), 0.013) * 0.2; shine = bump(hypot(x / 1.7, y - 0.05), 0.03) * 0.5 + bump(hypot(x, y - noseY(F) - 0.007 - F.nUp), 0.0065) * 0.9 + bump(x, 0.0035) * soft(-0.035, -0.01, y) * soft(0.015, 0, y) * 0.35 + 0.5 * bump(hypot(x - 0.05, y + 0.021), 0.012) + lip * 1.15;
        dark = max(mix(0.5, 0.36, F.toon) * mouth * bump(at, 0.0009) * (0.45 + 0.55 * k), mix(1, 0.6, F.toon) * mix(0.78, 0.4, clamp(F.nUp * 300)) * bump(hypot((x - 0.0058 * mix(1, noseW(F), 0.75)) / (0.5 + 0.5 * noseW(F)), (z - tipOf(F) + 0.0088) / 1.5), 0.0028) * bump(y - noseY(F) + 0.0005 - F.nUp * 0.3, 0.0075) * soft(0.08, 0.087, z)); thin = nose * 0.16;
      }
      if (!K) { raw.push(...p, m); ins.push(inside, x); } finish(p, m, x, inside); if (inside > 0) dark = max(dark, inside * 0.97 * clamp(M.open * sqrt(max(0, 1 - (x / (mh * 0.97)) ** 2)) * 5));
      zone.push(clamp(red) - lid, clamp(shine, 0, 1.2), lip * (1 - inside), thin); const c = (1 - dark * 0.85) * (1 - 0.3 * crease) * (1 - open * 0.55); const pink = lip * (1 - inside) * mix(1, 0.6, S0); const deep = pink * F.toon * seam; tint.push(c * mix(1, 0.93, shadow) * mix(1, 0.72, smoke) * mix(1, 0.9, pink) * mix(1, 0.8, deep), c * mix(1, 0.84, shadow) * mix(1, 0.52, smoke) * (1 - inside * 0.4) * mix(1, 0.63, pink) * mix(1, 0.62, deep), c * mix(1, 0.85, shadow) * mix(1, 0.52, smoke) * (1 - inside * 0.35) * mix(1, 0.7, pink) * mix(1, 0.66, deep));
    };
    for (let j = 1; j < B; j++) for (let i = 0; i < W; i++) add(i, j); add(0, 0); add(0, B); // (the two ends)
    return { M, pos, zone, tint, raw, ins, moves };
  };
  const faces = new THREE.Uint32BufferAttribute(idx, 1), normals = (pos) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(faces); g.computeVertexNormals(); return g.attributes.normal; };
  // a story face is lit softly, as one round shape: the light goes over the nose and round the mouth without hard shades, but keeps to the lips and the chin's edge
  let true0 = null; const nosed = (nor) => { if (F.quick) return nor; if (!true0) { true0 = []; let v = 0; const e = 0.0006, g = (x, y, z) => away(abs(x), y, z); for (let j = 1; j < B; j++) for (let i = 0; i < W; i++, v++) { const m = i <= A ? 1 : -1, q = i <= A ? i : W - i, a = turns[q], b = tilts[j], k = R[j * (A + 1) + q], x = sin(b) * sin(a) * k * m, y = FROM[1] + cos(b) * k, z = FROM[2] + sin(b) * cos(a) * k, w = soft(0.026, 0.02, abs(x)) * soft(-0.05, -0.045, y) * soft(0.022, 0.014, y) * soft(0.06, 0.07, z); if (w <= 0) continue; const n = [g(x + e, y, z) - g(x - e, y, z), g(x, y + e, z) - g(x, y - e, z), g(x, y, z + e) - g(x, y, z - e)], l = hypot(...n) || 1; true0.push([v, w, n[0] / l, n[1] / l, n[2] / l]); } } const n = nor.array; for (const [v, w, x, y, z] of true0) { n[v * 3] = mix(n[v * 3], x, w); n[v * 3 + 1] = mix(n[v * 3 + 1], y, w); n[v * 3 + 2] = mix(n[v * 3 + 2], z, w); } return nor; };
  const eased = (nor, pos) => { nosed(nor); const k0 = 0.3 * F.toon * (1 - 0.35 * S0); if (F.toon < 0.4) return nor; const n = nor.array, low = chinOf(F) + 0.004; for (let i = 0; i < n.length; i += 3) { const x = pos[i], y = pos[i + 1], z = pos[i + 2]; let w = k0 * soft(0.012, 0.052, z) * soft(low, low + 0.022, y) * soft(0.095, 0.05, y); if (w <= 0) continue; w *= 1 - soft(0.03, 0.016, abs(x)) * soft(-0.058, -0.05, y) * soft(0.024, 0.012, y); const a = x / 0.0064, b = (y + 0.03) / 0.021, c = (z + 0.012) / 0.0084, l = hypot(a, b, c); let p = mix(n[i], a / l, w), q = mix(n[i + 1], b / l, w), r = mix(n[i + 2], c / l, w); const m = hypot(p, q, r) || 1; n[i] = p / m; n[i + 1] = q / m; n[i + 2] = r / m; } return nor; };
  // how much of the light from all round reaches each place: less in the hollows beside the nose, under the brow, the lip and the chin
  const lit = (pos, nor) => { const out = new Float32Array(pos.length / 3).fill(1); if (F.quick) return out; for (let i = 0; i < out.length; i++) { const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2]; if (z < -0.02 || y < -0.125) continue; let k = 0; for (const [far, w] of [[0.007, 0.45], [0.021, 0.55]]) k += w * clamp(1 - away(abs(x + nor[i * 3] * far), y + nor[i * 3 + 1] * far, z + nor[i * 3 + 2] * far) / far); out[i] = 1 - k * mix(1, 0.45 + 0.35 * soft(0.026, 0.014, abs(x)) * soft(-0.056, -0.048, y) * soft(0.01, -0.005, y), F.toon); } return out; };
  const DIM = [0.62, 0.47, 0.45], shade = (tint, k) => { const out = new Float32Array(tint.length); for (let i = 0; i < out.length; i++) out[i] = tint[i] * mix(DIM[i % 3], 1, k[(i / 3) | 0]); return out; };
  const geos = new Map();
  // the skin in a mood, able to go to others (see alive.js)
  const geo = (M, more = []) => { const q = JSON.stringify([M, more]); let g = geos.get(q); if (g) return g; const usual = skin(M), { pos, zone, tint: bare } = usual, first = normals(pos), k = lit(pos, first.array), tint = shade(bare, k); eased(first, pos); g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(tint, 3)); g.setAttribute('zone', new THREE.Float32BufferAttribute(zone, 4)); g.setIndex(faces.clone()); g.setAttribute('normal', first); g.userData.kept = true;
    if (more.length) { g.morphTargetsRelative = true; const n0 = g.attributes.normal.array, P = [], N = [], C = []; for (const to of more) { const o = skin(to, usual), n = eased(normals(o.pos), o.pos).array; const less = (l, b) => { const d = new Float32Array(l.length); for (let i = 0; i < d.length; i++) d[i] = l[i] - b[i]; return new THREE.BufferAttribute(d, 3); }; P.push(less(o.pos, pos)); N.push(less(n, n0)); C.push(o.moves ? new THREE.BufferAttribute(new Float32Array(tint.length), 3) : less(shade(o.tint, k), tint)); } g.morphAttributes.position = P; g.morphAttributes.normal = N; g.morphAttributes.color = C; }
    geos.set(q, g); if (geos.size > 4) { const [k0, old] = geos.entries().next().value; geos.delete(k0); old.dispose(); } return g; };
  // the skin in the direction of an angle from the middle: round (0 the front) and down from the top
  const at = (turn, tilt) => { const sb = sin(tilt), v = [sb * sin(turn), cos(tilt), sb * cos(turn)]; let r = 0.17; for (let k = 0; k < 40; k++) { const d = away(abs(v[0] * r), MID[1] + v[1] * r, MID[2] + v[2] * r); r -= d * 0.95; if (abs(d) < 0.0001) break; } return v.map((q, k) => MID[k] + q * r); };
  // how far outside the skin a point is, and the way out: looked up in what was worked out above, as hair asks for it at every step
  const table = (l, end) => { const n = 512, t = new Float32Array(n + 1); let j = 0; for (let i = 0; i <= n; i++) { const v = (i / n) * end; while (j < l.length - 2 && l[j + 1] < v) j++; t[i] = j + clamp((v - l[j]) / (l[j + 1] - l[j] || 1)); } return (v) => { const q = clamp(v / end) * n, i = min(n - 1, q | 0); return t[i] + (t[i + 1] - t[i]) * (q - i); }; }, ofTurn = table(turns, PI), ofTilt = table(tilts, PI);
  const over = (p) => {
    const X = abs(p[0]), Y = p[1] - FROM[1], Z = p[2] - FROM[2], r0 = hypot(X, Y, Z) || 1e-6, i = ofTurn(Math.atan2(X, Z)), j = ofTilt(Math.acos(clamp(Y / r0, -1, 1))), i0 = min(A - 1, i | 0), j0 = min(B - 1, j | 0), u = i - i0, v = j - j0, k = j0 * (A + 1) + i0, skinAt = (R[k] * (1 - u) + R[k + 1] * u) * (1 - v) + (R[k + A + 1] * (1 - u) + R[k + A + 2] * u) * v;
    const x = p[0], y = p[1] - MID[1], z = p[2] - MID[2], r = hypot(x, y, z) || 1e-6; return [(r0 - skinAt) * 0.94, [x / r, y / r, z / r]];
  };
  // the skin straight in front of a place on the face
  const facing = (x, y) => { let z = 0.14; for (let k = 0; k < 40; k++) { const d = away(abs(x), y, z); z -= d * 0.9; if (d < 0.00005) break; } return [x, y, z]; };
  const head = { F, geo, geos, at, over, facing, key }; made.set(key, head); if (made.size > 12) { const [k0, old] = [...made].find(([, h]) => h.F.quick && h !== head) || made.entries().next().value; /* (those for small pictures go first) */ made.delete(k0); forget(old); } return head;
}
