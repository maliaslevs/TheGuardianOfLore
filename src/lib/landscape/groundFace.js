import * as THREE from 'three';
import { isPlain } from '@/lib/detailSetting';

// The skin of the 3D map: turf, bare earth, and sand or snow, each with its own small relief and its own dullness, so that
// light plays over the ground instead of falling on a flat colour. Bark and leaves have theirs too. All of it is worked out
// here; there are no pictures to fetch. As with bare rock (see rockFace), it comes in the sizes that suit how far off the eye is.

// One picture a kind, seamless: which way it leans (r across, g down), how high it stands (b), and how light it is (a)
const N = 256, KINDS = 4; // turf, earth, drifts, bark
let made = null;
const wrap = (v) => ((v % N) + N) % N, dice = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
const cloud = (nx, ny, k) => { const g = Float32Array.from({ length: nx * ny }, (_, i) => dice(i, k)); return (x, y) => { const u = (x / N) * nx, v = (y / N) * ny, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, p = a * a * (3 - 2 * a), q = b * b * (3 - 2 * b), i1 = (i + 1) % nx, j0 = (j % ny) * nx, j1 = ((j + 1) % ny) * nx, i0 = i % nx; return (g[j0 + i0] * (1 - p) + g[j0 + i1] * p) * (1 - q) + (g[j1 + i0] * (1 - p) + g[j1 + i1] * p) * q; }; };
const layered = (list) => (x, y) => list.reduce((s, [f, w]) => s + (f(x, y) - 0.5) * w, 0);
function turf() { // blades lying every way, in tussocks
  const h = new Float32Array(N * N), lie = cloud(6, 6, 1), lump = layered([[cloud(5, 5, 2), 1.1], [cloud(13, 12, 3), 0.7], [cloud(31, 33, 4), 0.35]]);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) h[y * N + x] = lump(x, y) * 0.75;
  const base = h.slice();
  for (let i = 0; i < 8200; i++) { let x = dice(i, 11) * N, y = dice(i, 12) * N; const a = lie(x, y) * 9 + (dice(i, 13) - 0.5) * 2.2, long = 6 + dice(i, 14) * 11, top = 0.18 + dice(i, 15) * 0.3, dx = Math.cos(a), dy = Math.sin(a); for (let k = 0; k < long; k++) { const o = wrap(Math.round(y)) * N + wrap(Math.round(x)); h[o] = Math.max(h[o], base[o] + top * Math.sin(((k + 1) / (long + 1)) * Math.PI)); x += dx; y += dy; } }
  return h;
}
function earth() { // crumbs, with stones lying in it
  const h = new Float32Array(N * N), f = layered([[cloud(6, 6, 21), 0.8], [cloud(17, 16, 22), 0.55], [cloud(41, 43, 23), 0.4], [cloud(97, 101, 24), 0.3]]);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) h[y * N + x] = f(x, y);
  for (let i = 0; i < 420; i++) { const cx = dice(i, 31) * N, cy = dice(i, 32) * N, r = 1.4 + dice(i, 33) ** 4 * 8, s = 0.65 + dice(i, 34) * 0.35, a = dice(i, 35) * 3.2, R = Math.ceil(r), c = Math.cos(a), n = Math.sin(a); for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) { const u = (x * c + y * n) / r, v = (y * c - x * n) / r / s, d = u * u + v * v; if (d < 1) { const o = wrap(Math.round(cy + y)) * N + wrap(Math.round(cx + x)); h[o] = Math.max(h[o], h[o] * 0.4 + Math.sqrt(1 - d) * (0.25 + r * 0.045)); } } }
  return h;
}
function drifts() { // sand or snow the wind has been over
  const h = new Float32Array(N * N), bend = cloud(4, 4, 41), soft = layered([[cloud(4, 5, 42), 1], [cloud(11, 9, 43), 0.45], [cloud(120, 118, 44), 0.14]]);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const w = Math.sin(((y * 9) / N + (bend(x, y) - 0.5) * 2.4) * Math.PI * 2); h[y * N + x] = soft(x, y) * 0.8 + (0.5 + w / 2) ** 1.5 * (0.1 + bend(y, x) * 0.14); }
  return h;
}
function bark() { // long furrows, up and down
  const h = new Float32Array(N * N), bend = cloud(5, 7, 51), f = layered([[cloud(23, 5, 52), 1], [cloud(47, 11, 53), 0.7], [cloud(90, 60, 54), 0.25]]);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const v = f(wrap(x + (bend(x, y) - 0.5) * 14), y); h[y * N + x] = 0.5 - Math.abs(v) * 1.5; }
  return h;
}
export function groundTiles() {
  if (made) return made; const d = new Uint8Array(N * N * 4 * KINDS), put = (v) => Math.max(0, Math.min(255, Math.round(v)));
  [turf, earth, drifts, bark].forEach((make, k) => {
    const h = make(), at = (x, y) => h[wrap(y) * N + wrap(x)]; let mid = 0; for (const v of h) mid += v; mid /= h.length; let far = 0, steep = 0; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { far += (at(x, y) - mid) ** 2; steep += (at(x + 1, y) - at(x - 1, y)) ** 2 + (at(x, y + 1) - at(x, y - 1)) ** 2; }
    const tall = 38 / Math.sqrt(far / h.length), lean = 34 / Math.sqrt(steep / h.length / 2); // every kind is as strong as the next
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const o = (k * N * N + y * N + x) * 4, v = at(x, y), near = (at(x - 2, y) + at(x + 2, y) + at(x, y - 2) + at(x, y + 2)) / 4; d[o] = put(127.5 + (at(x + 1, y) - at(x - 1, y)) * lean); d[o + 1] = put(127.5 + (at(x, y + 1) - at(x, y - 1)) * lean); d[o + 2] = put(127.5 + (v - mid) * tall); d[o + 3] = put(127.5 + (v - mid) * tall * 0.6 + (v - near) * tall * 1.4); }
  });
  made = new THREE.DataArrayTexture(d, N, N, KINDS); made.format = THREE.RGBAFormat; made.wrapS = made.wrapT = THREE.RepeatWrapping; made.magFilter = THREE.LinearFilter; made.minFilter = THREE.LinearMipmapLinearFilter; made.generateMipmaps = true; made.anisotropy = 8; made.needsUpdate = true; return made;
}
// skinOn: 0 on a device set to Plain · metre: one real metre, in table units
export const skinUniforms = (metre) => ({ skins: { value: groundTiles() }, skinOn: { value: isPlain() ? 0 : 1 }, skinMetre: { value: metre } });

// needs: seatWide, seatFine (see rockFace)
export const SKIN_PARS = `uniform mediump sampler2DArray skins; uniform float skinOn, skinMetre;
vec2 skinLean = vec2(0.); float skinBy = 0., skinDull = 0.;
vec4 skinSize(float size, float kind, vec2 at, vec2 dx, vec2 dy) { float f = exp2(size); return textureGrad(skins, vec3((at + (size > 3.5 ? seatFine.xz : seatWide.xz)) * f + size * vec2(.37, .23), kind), dx * f, dy * f) - .5; }
vec4 skinOf(float kind, vec2 at, vec2 dx, vec2 dy, float eye) { // the sizes that suit an eye this far away: one fades in as another fades out
  float size = log2(4.5 / eye), first = floor(size), k = size - first; return skinSize(first + 1., kind, at, dx, dy) * k + skinSize(first, kind, at, dx, dy) + skinSize(first - 1., kind, at, dx, dy) * (1. - k * .4) + skinSize(first - 3., kind, at, dx, dy) * .7;
}
// c: the colour of the ground, which says what it is · by: how much of it is bare of water and rock · snowy: how much snow lies on it
vec3 groundSkin(vec3 c, vec2 at, vec2 dx, vec2 dy, float eye, float by, float snowy) {
  if (skinOn < .5 || by < .02) return c;
  float hi = max(c.r, max(c.g, c.b)), lo = min(c.r, min(c.g, c.b)), pale = smoothstep(.45, .3, (hi - lo) / max(.004, hi)) * smoothstep(.32, .55, lo);
  float drift = max(max(pale, snowy), smoothstep(.3, .5, c.r) * smoothstep(1.02, 1.2, c.r / max(.004, c.g)) * .85), green = smoothstep(.98, 1.12, c.g / max(.004, c.r)) * (1. - drift), soil = (1. - green) * (1. - drift);
  vec4 s = vec4(0.); if (green > .03) s += skinOf(0., at, dx, dy, eye) * green; if (soil > .03) s += skinOf(1., at, dx, dy, eye) * soil; if (drift > .03) s += skinOf(2., at, dx, dy, eye) * drift * .6;
  float close = 1. - .35 * smoothstep(1., 4., log2(eye / skinMetre) / 4.); // (from high up only a hint of it is left)
  skinBy = by * close; skinLean = s.xy; skinDull = -green * .1 - soil * .08 - drift * .24 + s.z * .22;
  return c * max(.3, 1. + s.a * (green * .75 + soil * .7 + drift * .3) * skinBy);
}`;
export const SKIN_NORMAL = 'if (skinBy > .01) { vec3 grain = (viewMatrix * vec4(skinLean.x, 0., skinLean.y, 0.)).xyz; normal = normalize(normal - (grain - dot(grain, normal) * normal) * skinBy * 1.5); }';

// Trees and bushes drawn by the thousand: furrows on the wood, and leaves that don't all catch the light alike.
// u: see skinUniforms. For a material that has vertexColors; the grain is fixed to the plant itself.
export const plantSkin = (u) => (s) => {
  Object.assign(s.uniforms, { skins: u.skins, skinOn: u.skinOn });
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOwn, vOwnSide;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOwn = position + (instanceMatrix[3].xyz - floor(instanceMatrix[3].xyz * 64.) / 64.) * 40.; vOwnSide = normal;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform mediump sampler2DArray skins; uniform float skinOn; varying vec3 vOwn, vOwnSide; vec4 skin = vec4(0.); float woody = 0.;')
    .replace('#include <color_fragment>', `#include <color_fragment>
{ vec3 side = abs(vOwnSide); vec2 at = side.y > max(side.x, side.z) ? vOwn.xz : side.x > side.z ? vOwn.zy : vOwn.xy, gx = dFdx(vOwn.xz + vOwn.y), gy = dFdy(vOwn.xz + vOwn.y);
  if (skinOn > .5) { woody = smoothstep(1.02, 1.2, vColor.r / max(.004, vColor.g)) * smoothstep(.3, .12, vColor.r); vec2 f = woody > .5 ? vec2(5., 2.2) : vec2(3.6); skin = textureGrad(skins, vec3(at * f, woody > .5 ? 3. : 0.), gx * f, gy * f) - .5; diffuseColor.rgb *= max(.35, 1. + skin.a * (woody > .5 ? 1.3 : .8)); } }`)
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nif (skinOn > .5) roughnessFactor = clamp(mix(.74, .93, woody) + skin.b * .4, .4, 1.);')
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
if (skinOn > .5) { vec3 across = normalize(cross(normal, vec3(0., 1., .001))), upward = cross(across, normal); normal = normalize(normal - (across * skin.r + upward * skin.g) * (woody > .5 ? 1.5 : .9)); }`);
};
