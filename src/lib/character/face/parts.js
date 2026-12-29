import * as THREE from 'three';
import { meshOf } from '@/lib/room/use/hands';
import { atNewDetail, byDetail } from '@/lib/detailSetting';
import { ballAt, ballOf, eyeAt, halfEye, lids, lipLine, mouthHalf, mouthY, moved } from './sculpt';

const { PI, sin, cos, hypot, max, min, abs, sqrt, exp } = Math;
const clamp = (v, a = 0, b = 1) => min(b, max(a, v)), soft = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
const melt = (a, b, k) => { const h = k - abs(a - b); return h <= 0 ? min(a, b) : min(a, b) - (h * h) / k * 0.25; };
const rod = (x, y, z, a, b, r0, r1) => { const p = b[0] - a[0], q = b[1] - a[1], r = b[2] - a[2], X = x - a[0], Y = y - a[1], Z = z - a[2], t = clamp((X * p + Y * q + Z * r) / (p * p + q * q + r * r)); return hypot(X - p * t, Y - q * t, Z - r * t) - r0 - (r1 - r0) * t; };
const made = new Map(); atNewDetail(() => { made.forEach((g) => g.dispose()); made.clear(); });
const once = (key, make) => { if (!made.has(key)) { const g = make(); g.userData.kept = true; made.set(key, g); if (made.size > 90) { const [k, old] = made.entries().next().value; made.delete(k); old.dispose(); } } return made.get(key); };
// a shape that can go to others: make(mood) → { pos, idx, more }, always with the same corners
const moving = (key, make, M, more) => once(`${key}:${JSON.stringify([M, more])}`, () => {
  const { pos, idx } = make(M), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  if (more.length) { g.morphTargetsRelative = true; g.morphAttributes.position = more.map((to) => new THREE.Float32BufferAttribute(make(to).pos.map((v, i) => v - pos[i]), 3)); } return g;
});

// ── ears ── the one on +x, its hole at 0: outwards is x, up is y, back is −z
const RIM = [[0.004, 0.003, 0.008], [0.0065, 0.016, 0.0095], [0.0095, 0.0275, 0.003], [0.0125, 0.031, -0.0075], [0.0155, 0.026, -0.0185], [0.0165, 0.012, -0.023], [0.0135, -0.004, -0.0195], [0.0095, -0.017, -0.011]];
const FOLD = [[0.0095, 0.019, -0.0035], [0.0112, 0.013, -0.0125], [0.0112, 0.002, -0.0145], [0.0092, -0.0095, -0.01]];
const earAway = (x, y, z) => {
  let d = 9; for (let i = 0; i < RIM.length - 1; i++) d = melt(d, rod(x, y, z, RIM[i], RIM[i + 1], 0.0027, 0.0027), 0.003);
  for (let i = 0; i < FOLD.length - 1; i++) d = melt(d, rod(x, y, z, FOLD[i], FOLD[i + 1], 0.0024, 0.0026), 0.005);
  // the shell between them: a thin plate, hollow by the hole
  const e = hypot((y - 0.0065) / 0.0265, (z + 0.0065) / 0.0165), deep = 0.0065 * exp(-((hypot(y + 0.001, (z + 0.001) * 1.1) / 0.0095) ** 2)), at = 0.0058 - z * 0.24 - deep; d = melt(d, max(abs(x - at) - 0.0014, (e - 1) * 0.016), 0.0035);
  d = melt(d, max(hypot(y - 0.004, (z + 0.003) * 1.1) - 0.0135, abs(x - 0.0005) - 0.0045), 0.005); // where it joins the head
  d = melt(d, hypot((x - 0.008) / 0.75, (y + 0.0205) / 1.15, z + 0.0045) - 0.0062, 0.007); // the lobe
  return melt(d, hypot((x - 0.0065) / 0.8, y + 0.0015, (z - 0.0085) / 0.8) - 0.0037, 0.005); // the flap before the hole
};
// kind: 'round' | 'pointed' | 'long'
export const earShape = (kind) => once(`ear:${kind}`, () => {
  const g = meshOf(earAway, [-0.0075, -0.0325, -0.0305], [0.0245, 0.0385, 0.0175], byDetail(0.0022, 0.0013, 0.001)), p = g.attributes.position, n = p.count, zone = new Float32Array(n * 4), tint = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const e = hypot(y + 0.001, z + 0.001), hole = exp(-((e / 0.0055) ** 2)) * soft(0.009, 0.004, x), rim = soft(0.6, 1.1, hypot((y - 0.0065) / 0.0265, (z + 0.0065) / 0.0165));
    zone.set([0.3 + rim * 0.25, 0.15, 0, 0.12 + rim * 0.2], i * 4); const k = 1 - hole * 0.75; tint.set([k, k * 0.96, k * 0.96], i * 3);
    if (kind !== 'round') { // drawn out to a point
      const far = kind === 'long' ? 0.046 : 0.026, t = clamp((y - 0.006) / 0.0275), k2 = t * t, thin = mix(1, kind === 'long' ? 0.2 : 0.12, t ** (kind === 'long' ? 2.2 : 1.6)), mid = kind === 'long' ? -0.012 : -0.009; z = mid + (z - mid) * thin - k2 * far * (kind === 'long' ? 0.5 : 0.4); x = 0.0095 + (x - 0.0095) * mix(1, 0.4, k2) + k2 * far * (kind === 'long' ? 0.6 : 0.3); y += k2 * far * (kind === 'long' ? 0.62 : 0.8);
    }
    p.setXYZ(i, x, y, z);
  }
  g.setAttribute('zone', new THREE.BufferAttribute(zone, 4)); g.setAttribute('color', new THREE.BufferAttribute(tint, 3)); if (kind !== 'round') g.computeVertexNormals(); return g;
});

// ── eyes ── a ball looking along z, painted: a big iris, dark at its edge and light below, with a large pupil
const SIZE = 256;
const paints = new Map();
function eyePaint(hex, pupil, toon, wide = 1, open = 1) {
  const key = `${hex}${pupil}${toon}|${wide}|${open}`, big = mix(1, 1.55, toon), REACH = 0.0182 * mix(1, 1.55, toon), PUPIL = mix(0.0036, 0.0067, toon) * wide * open; if (paints.has(key)) return paints.get(key); const out = new Uint8Array(SIZE * SIZE * 4), c = new THREE.Color(hex), dice = (a, b) => { const v = sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); }, wave = (t, f, s) => { const v = t * f, i = Math.floor(v), k = v - i; return mix(dice(i % f, s), dice((i + 1) % f, s), k * k * (3 - 2 * k)); }, IRIS = mix(0.0089, 0.0139, toon) * wide, glow = pupil === 'none';
  for (let j = 0; j < SIZE; j++) for (let i = 0; i < SIZE; i++) {
    const x = ((i + 0.5) / SIZE - 0.5) * 2 * REACH, y = ((j + 0.5) / SIZE - 0.5) * 2 * REACH, r = hypot(x, y), u = Math.atan2(y, x) / (2 * PI) + 0.5, t = r / IRIS, on = soft(1.025, 0.965, t);
    const hole = glow ? 0 : pupil === 'slit' ? soft(1.12, 0.88, hypot(x / 0.0014, y / 0.0066) / big) : pupil === 'goat' ? soft(1.12, 0.88, max(abs(x) / 0.0048, abs(y) / 0.0018) / big) : soft(1 + mix(0.05, 0.22, toon), 1 - mix(0.05, 0.22, toon), r / PUPIL);
    const ray = wave(u, 40, 1) * 0.6 + wave(u, 84, 2) * 0.4, ring = soft(0.74, 0.99, t), low = soft(0.0045 * big, -0.007 * big, y), light = (glow ? 1.5 - t * 0.35 : mix(mix(0.62, 0.34, toon), mix(1.35, 1.95, toon), low) * mix(mix(0.68, 0.84, toon), mix(1.3, 1.16, toon), ray)) * mix(1, 0.3, ring), pool = exp(-((hypot(x, (y + 0.0045 * big) * 1.25) / (0.0036 * big)) ** 2)) * (glow ? 0.1 : mix(0.14, 0.36, toon)), shade = 1 - mix(0.45, 0.58, toon) * soft(0.0015 * big, 0.0085 * big, y);
    const w0 = mix(0.82, 0.92, toon), white = [w0, w0 * 0.98, w0 * mix(0.965, 1, toon)], put = (k, v) => { const e = clamp(v); out[(j * SIZE + i) * 4 + k] = Math.round((e <= 0.0031308 ? e * 12.92 : 1.055 * e ** (1 / 2.4) - 0.055) * 255); };
    [c.r, c.g, c.b].forEach((v, k) => { const iris = (v * light + pool * mix(v, 1, 0.45) + 0.012) * (1 - hole) + 0.004 * hole; put(k, mix(white[k] * mix(1, 0.86, soft(0.009 * big, 0.016 * big, r)), iris, on) * shade); }); out[(j * SIZE + i) * 4 + 3] = 255;
  }
  const tex = new THREE.DataTexture(out, SIZE, SIZE); Object.assign(tex, { colorSpace: THREE.SRGBColorSpace, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, anisotropy: 4, needsUpdate: true }); if (paints.size > 24) { const [k, old] = paints.entries().next().value; paints.delete(k); old.dispose(); } paints.set(key, tex); return tex;
}
export const eyeMaterial = (hex, pupil, toon, wide, open) => { const map = eyePaint(hex, pupil, toon, wide, open), glow = pupil === 'none'; return new THREE.MeshStandardMaterial({ map, roughness: 0.14, envMapIntensity: 0.3, ...(glow ? { emissive: hex, emissiveIntensity: 0.55 } : {}) }); };
export const eyeShape = (toon, size = 1) => once(`eye${toon}|${size}`, () => {
  const BALL = ballOf({ toon }), REACH = 0.0182 * mix(1, 1.55, toon), A = byDetail(28, 56, 72), B = byDetail(8, 16, 20), pos = [], nor = [], uv = [], idx = []; for (let j = 0; j <= B; j++) for (let i = 0; i <= A; i++) { const r = (j / B) * min(BALL * 0.925, mix(0.0208, 0.029, toon) * size), a = (i / A) * PI * 2, x = cos(a) * r, y = sin(a) * r, z = sqrt(max(0, BALL * BALL - r * r)); pos.push(x, y, z); nor.push(x / BALL, y / BALL, z / BALL); uv.push(clamp(x / REACH / 2 + 0.5, 0.002, 0.998), clamp(y / REACH / 2 + 0.5, 0.002, 0.998)); }
  for (let j = 0; j < B; j++) for (let i = 0; i < A; i++) { const a = j * (A + 1) + i, b = a + A + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
});

// ── the lids' edges ── on both sides at once, in the head's own place
const row = (n, f) => Array.from({ length: n }, (_, i) => f(i / (n - 1)));
// strips: each a row of rings of corners
function strips(list) { const pos = [], idx = []; for (const { rings, close, flip } of list) { const n = rings[0].length, from = pos.length / 3; rings.forEach((r) => r.forEach((p) => pos.push(...p))); for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < (close ? n : n - 1); k++) { const a = from + i * n + k, b = from + i * n + ((k + 1) % n), c = a + n, d = b + n; if (flip) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d); } } return { pos, idx }; }
const mirror = (l) => l.flatMap((s) => [s, { ...s, flip: !s.flip, rings: s.rings.map((r) => r.map(([x, y, z]) => [-x, y, z])) }]);
const onBall = (F, x, y, out) => { const E = ballAt(F), ex = x - E[0], ey = y - E[1], r = ballOf(F) + out; return [x, y, E[2] + sqrt(max(0.00001, r * r - ex * ex - ey * ey))]; };
// the dark line of the upper lashes, drawn out at the corner, with a few thick lashes
export const lashShape = (head, M, more) => moving(`lash:${head.key}`, (m) => {
  const { F } = head, E = eyeAt(F), half = halfEye(F), L = F.lashes, N = byDetail(18, 34, 44), k = F.eSize, list = [], lies = (x, y, out, up) => { const p = onBall(F, x, y, out); if (F.toon > 0.35) p[2] = min(p[2] + mix(0.0014, 0.02, soft(-0.8, -0.25, (x - E[0]) / half)), max(p[2], head.facing(x, y)[2] + up)); return p; }, /* (never under the skin of the lid) */ edge = (t) => { const ex = t * half; return [E[0] + ex, E[1] + lids(F, m, ex)[0]]; };
  const wing = mix(0.0016, 0.0092, F.toon) * L * k, line = row(N, (u) => { const t = mix(-0.985, 1, u), [x, y] = edge(t), w = k * mix(0.0006, mix(0.0014, mix(0.0016, 0.0052, F.toon), L), soft(-1, 0.1, t)) * soft(-1.02, -0.7, t); return [x, y, w]; }), tail = row(5, (u) => { const [x, y] = edge(1); return [x + wing * u, y + wing * (0.5 * u + 0.25 * u * u), k * mix(0.0014, mix(0.0016, 0.0043, F.toon), L) * (1 - u) ** 0.9 * (L > 0.1 ? 1 : 0.4)]; }).slice(1);
  list.push({ rings: [...line, ...tail].map(([x, y, w], i) => { const out = i >= N ? 0.0021 : 0.0016; return [onBall(F, x, y - 0.0005, -0.0004), lies(x, y - 0.0003, out + 0.0008, 0.0009), lies(x, y + w * 0.55, out + 0.0016, 0.0013), lies(x, y + w, out + 0.0002, 0.0001)]; }) });
  const lash = (t, len, way, wide) => { const [x, y] = t > 1 ? edge(1) : edge(t), b = lies(x, y + 0.0004, 0.0018, 0.0008); list.push({ rings: row(6, (u) => { const c = [b[0] + way[0] * len * u, b[1] + (way[1] * u + 0.35 * u * u) * len, b[2] + way[2] * len * u * (1 - 0.3 * u)], w = wide * (1 - u) ** 0.8 + 0.00004; return [[c[0] - w, c[1], c[2]], [c[0], c[1] + w * 0.35, c[2] + w * 0.9], [c[0] + w, c[1], c[2]]]; }) }); };
  const thick = F.toon > 0.35, many = thick ? 3 : byDetail(12, 24, 30); for (let i = 0; i < many; i++) { const u = i / (many - 1), t = thick ? mix(0.6, 1, u) : mix(-0.75, 1, u) + 0.02 * sin(i * 7.3); lash(min(1, t), (thick ? 0.0052 : 0.0072) * k * mix(0.5, 1.05, u) * (0.86 + 0.14 * sin(i * 3.1)) * mix(0.42, 1, L) + 0.00001, thick ? [mix(0.15, 0.95, u), mix(0.62, 0.36, u) * (1 - 0.9 * m.shut), 0.4] : [mix(-0.25, 0.8, u), mix(0.62, 0.32, u) * (1 - 0.9 * m.shut), 0.72], (thick ? 0.0013 : 0.00026) * k * mix(0.4, 1, L)); }
  for (let i = 0, n = thick ? 0 : byDetail(6, 13, 16); i < n; i++) { const t = -0.5 + (i / n) * 1.42, ex = t * half, y = E[1] + lids(F, m, ex)[1], b = onBall(F, E[0] + ex, y, 0.0012), len = (thick ? 0.0028 : 0.0021) * k * mix(0.25, 1, L); list.push({ rings: row(4, (u) => { const w = (thick ? 0.0004 : 0.00016) * k * (1 - u) + 0.00002, c = [b[0] + len * 0.6 * u, b[1] - len * 0.8 * u, b[2] + len * 0.5 * u]; return [[c[0] - w, c[1], c[2]], [c[0], c[1], c[2] + w], [c[0] + w, c[1], c[2]]]; }) }); }
  if (thick && L > 0.2) list.push({ rings: row(byDetail(10, 18, 24), (u) => { const t = mix(-0.35, 1, u), ex = t * half, y = E[1] + lids(F, m, ex)[1], w = k * 0.0008 * mix(0.35, 1, L) * soft(-0.4, 0.7, t); return [lies(E[0] + ex, y + w * 0.4, 0.0015, 0.0002), lies(E[0] + ex, y - w * 0.4, 0.0019, 0.0006), lies(E[0] + ex, y - w, 0.0013, 0.0001)]; }) }); // and a finer line below
  return strips(mirror(list));
}, M, more);
// the pale wet edge of the lower lid, and the corner by the nose
export const rimShape = (head, M, more) => moving(`rim:${head.key}`, (m) => {
  const { F } = head, E = eyeAt(F), half = halfEye(F); return strips(mirror([{ rings: row(byDetail(14, 28, 36), (u) => { const t = mix(-0.99, 0.99, u), ex = t * half, y = E[1] + lids(F, m, ex)[1], w = 0.0008 * (1 - t * t * 0.5) + (t < -0.86 ? 0.0011 * (1 - m.shut) : 0), x = E[0] + ex; return [onBall(F, x, y - 0.0008, 0.0012), onBall(F, x, y - 0.0001, 0.0014), onBall(F, x, y + w, 0.0001)]; }) }]));
}, M, more);
// ── brows ── hair by hair, lying outwards, thicker by the nose, with a soft arch
export const browShape = (head, M, more) => moving(`brow:${head.key}`, (m) => {
  const { F } = head, E = eyeAt(F), list = [], drawn = F.toon > 0.5 && F.bThick < 1.35, n = drawn ? 0 : byDetail(40, 110, 150), grown = mix(1, 1.2, F.toon), y0 = E[1] + mix(0.0225, 0.0276, F.toon) - 0.0022 * F.S + F.bHigh - F.eHigh, dice = (q) => { const v = sin(q * 127.1) * 43758.5453; return v - Math.floor(v); };
  const mid = (u) => [F.bApart + mix(E[0] - 0.0195 * grown, E[0] + 0.0225 * grown, u), y0 + 0.0046 * F.bArch * soft(0, F.bOut + 0.02, u) - (0.0024 + 0.0038 * F.bArch) * soft(F.bOut - 0.06, 1, u)], half = (u) => mix(0.0036, 0.0036, F.toon) * (1 + 0.2 * F.toon * F.S) * grown * F.bThick * mix(0.96, 0.86, u) * (1 - soft(0.42, 1.02, u) * min(0.96, 0.8 * F.bTaper)) * soft(-0.1, mix(0.12, 0.17, F.toon), u);
  // a soft solid shape, and hairs over it
  for (const s of [-1, 1]) list.push({ flip: s < 0, rings: row(byDetail(12, 24, 30), (u) => { const [x, y] = mid(u), w = half(u); return row(6, (v) => { const q = v * 2 - 1, p = moved(F, m, head.facing(x + 0.001 * q * (1 - u), y + q * w), s); return [p[0] * s, p[1], p[2] + 0.0002 + mix(0.0005, 0.0013, F.toon) * sqrt(max(0, 1 - q * q)) * min(1, w / 0.0022)]; }); }) });
  for (let i = 0; i < n; i++) { const u = dice(i + 1) * 0.97, v = dice(i * 3.7 + 2) * 2 - 1, w = half(u) * 0.95, [x, y] = mid(u), q = 0.0062 * (0.8 + dice(i * 1.3) * 0.5) * mix(0.85, 1, u), a = mix(0.7, -0.32, soft(0, 0.4, u)) - v * 0.32, end = [x + cos(a) * q, y + v * w + sin(a) * q], p0 = head.facing(x, y + v * w), p1 = head.facing(end[0], end[1]);
    for (const s of [-1, 1]) { const A = moved(F, m, p0, s), B = moved(F, m, p1, s); list.push({ flip: s < 0, rings: row(4, (t) => { const wide = mix(0.00042, 0.00026, F.toon) * (1 - t * 0.85), lift = mix(0.0006, 0.0013, F.toon) + 0.0009 * sin(t * PI * 0.75), c = A.map((e, k) => mix(e, B[k], t)), px = -sin(a) * wide, py = cos(a) * wide; return [[(c[0] - px) * s, c[1] - py, c[2] + lift], [c[0] * s, c[1], c[2] + lift + 0.0003], [(c[0] + px) * s, c[1] + py, c[2] + lift]]; }) }); } }
  return strips(list);
}, M, more);
// ── teeth ── only where the mouth is open: the upper row, and a tongue
export const teethShape = (head, M) => once(`teeth:${head.key}:${JSON.stringify(M)}`, () => {
  const { F } = head, my = mouthY(F), w = mouthHalf(F) * 0.86, z0 = head.facing(0, my)[2] - 0.0072, rings = row(20, (u) => { const x = mix(-w, w, u), y = moved(F, { ...M, open: 0 }, [abs(x), lipLine(F, abs(x)) + 0.001, z0 + 0.007], x < 0 ? -1 : 1)[1] - 0.001, z = z0 - 11 * x * x; return [[x, y + 0.004, z - 0.001], [x, y + 0.0008, z + 0.0003], [x, y - 0.0036, z + 0.0002], [x, y - 0.0046, z - 0.0009]]; }), { pos, idx } = strips([{ rings, flip: true }]), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
});

// ── a bare foot ── from the ankle at 0: forwards is z, and its sole is at the bottom. The big toe is on +x, or −x for the right foot
export const FOOT = { w: 0.095, h: 0.07, l: 0.24 };
const TOES = [[0.024, 0.142, 0.0275, 0.189, 0.0122, 0.0112], [0.0065, 0.146, 0.0085, 0.1865, 0.0088, 0.0078], [-0.0085, 0.143, -0.0085, 0.179, 0.0083, 0.0073], [-0.022, 0.136, -0.0235, 0.1685, 0.0079, 0.007], [-0.034, 0.125, -0.0365, 0.1545, 0.0076, 0.0068]];
const footAway = (x, y, z) => {
  let d = hypot(x / 0.031, (y + 0.046) / 0.0255, (z + 0.012) / 0.033); d = (d - 1) * 0.026; // the heel
  d = melt(d, rod(x, y, z, [0, 0.01, -0.004], [0, -0.03, 0.004], 0.031, 0.031), 0.02);
  d = melt(d, rod(x, y, z, [0.002, -0.024, 0.024], [0.004, -0.0515, 0.125], 0.029, 0.0165), 0.026); // the top of it
  d = melt(d, rod(x, y, z, [-0.02, -0.053, 0.02], [-0.027, -0.0555, 0.122], 0.015, 0.0135), 0.02); d = melt(d, rod(x, y, z, [0.012, -0.05, 0.06], [0.0235, -0.0535, 0.13], 0.014, 0.0165), 0.018);
  for (const s of [-1, 1]) d = melt(d, hypot(x - s * 0.031, (y + 0.008 + s * 0.003), z + 0.002) - 0.0085, 0.016); // the ankle's two knobs
  let toes = 9; for (const [a, b, c, e, r0, r1] of TOES) { const my = -0.07 + r0 + 0.004, t = melt(rod(x, y, z, [a, my + 0.002, b], [(a + c) / 2, my + 0.004, (b + e) / 2 + 0.003], r0, r0 * 0.93), rod(x, y, z, [(a + c) / 2, my + 0.004, (b + e) / 2 + 0.003], [c, -0.07 + r1, e], r0 * 0.93, r1), 0.004); toes = melt(toes, t, 0.0025); }
  return max(melt(d, toes, 0.0085), -0.07 - y);
};
export const footShape = () => once('foot', () => { const g = meshOf(footAway, [-0.052, -0.074, -0.052], [0.052, 0.045, 0.21], byDetail(0.0042, 0.0026, 0.002)); return g; });
