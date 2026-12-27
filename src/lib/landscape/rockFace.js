import * as THREE from 'three';

// Bare rock on the 3D map: chiselled faces, cracks and gullies that catch the light. It is laid on from
// three sides, so nothing is stretched however steep the ground is, and in several sizes at once: the ones
// that suit how far away the eye is fade in as the others fade out, so it looks like rock from anywhere.

// A tile of rock, seamless: how high it stands (r), which way it leans (g across, b up), and how light it is (a: faces are pale, the creases between them dark)
let made = null;
export function rockTile() {
  if (made) return made;
  const N = 256, H = new Float32Array(N * N), C = new Float32Array(N * N), rnd = (x, y, k) => { const s = Math.sin(x * 127.1 + y * 311.7 + k * 74.7) * 43758.5453; return s - Math.floor(s); }, wrap = (v, n) => ((v % n) + n) % n;
  const grid = (nx, ny, k) => { const g = new Float32Array(nx * ny); for (let i = 0; i < g.length; i++) g[i] = rnd(i % nx, (i / nx) | 0, k); return (u, v) => { const x = u * nx, y = v * ny, i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, p = a * a * (3 - 2 * a), q = b * b * (3 - 2 * b), i0 = wrap(i, nx), i1 = wrap(i + 1, nx), j0 = wrap(j, ny) * nx, j1 = wrap(j + 1, ny) * nx; return (g[j0 + i0] * (1 - p) + g[j0 + i1] * p) * (1 - q) + (g[j1 + i0] * (1 - p) + g[j1 + i1] * p) * q; }; };
  const ridges = [[7, 4], [15, 11], [32, 27], [64, 58]].map(([x, y], k) => grid(x, y, k + 1)), bendX = grid(4, 4, 9), bendY = grid(5, 5, 10);
  // broken blocks: flat faces, each leaning its own way, that meet in creases; a little taller than wide
  const blocks = (nx, ny, k) => { const at = Array.from({ length: nx * ny }, (_, q) => { const i = q % nx, j = (q / nx) | 0; return [i + 0.1 + rnd(i, j, k) * 0.8, j + 0.1 + rnd(i, j, k + 1) * 0.8, rnd(i, j, k + 2) * 0.5, rnd(i, j, k + 3) - 0.5, rnd(i, j, k + 4) - 0.5]; });
    return (u, v) => { const x = u * nx, y = v * ny, i = Math.floor(x), j = Math.floor(y); let h = -9; for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { const ci = wrap(i + a, nx), cj = wrap(j + b, ny), c = at[cj * nx + ci], dx = x - (c[0] + i + a - ci), dy = y - (c[1] + j + b - cj); h = Math.max(h, c[2] + dx * c[3] * 1.3 + dy * c[4] * 1.3 - (dx * dx + dy * dy) * 0.42); } return h; }; };
  const large = blocks(6, 4, 20), small = blocks(17, 11, 30), tones = [[4, 4], [9, 8], [21, 19], [52, 47]].map(([x, y], k) => grid(x, y, k + 40));
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u0 = x / N, v0 = y / N, u = u0 + (bendX(u0, v0) - 0.5) * 0.16, v = v0 + (bendY(u0, v0) - 0.5) * 0.16; let r = 0, w = 0.5, t = 0; for (const f of ridges) { r += Math.sqrt(Math.abs(f(u, v) * 2 - 1) + 0.02) * w; w *= 0.55; } w = 0.5; for (const f of tones) { t += (f(u, v) - 0.5) * w; w *= 0.6; }
    C[y * N + x] = 0.5 + t * 0.75; H[y * N + x] = r * 0.26 + large(u, v) * 0.62 + small(u, v) * 0.27;
  }
  const evened = (from, dx, dy, R) => { const out = new Float32Array(N * N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let q = 0; for (let k = -R; k <= R; k++) q += from[wrap(y + k * dy, N) * N + wrap(x + k * dx, N)]; out[y * N + x] = q / (2 * R + 1); } return out; };
  for (const [R, k] of [[2, 2.6], [9, 1.2]]) { const low = evened(evened(H, 1, 0, R), 0, 1, R); for (let i = 0; i < N * N; i++) C[i] += (H[i] - low[i]) * k; }
  let lo = 9, hi = -9; for (const h of H) { lo = Math.min(lo, h); hi = Math.max(hi, h); }
  const d = new Uint8Array(N * N * 4), at = (x, y) => H[wrap(y, N) * N + wrap(x, N)], put = (v) => Math.max(0, Math.min(255, Math.round(v)));
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const o = (y * N + x) * 4; d[o] = put(((H[o / 4] - lo) / (hi - lo)) * 255); d[o + 1] = put(127.5 + (at(x + 1, y) - at(x - 1, y)) * 620); d[o + 2] = put(127.5 + (at(x, y + 1) - at(x, y - 1)) * 620); d[o + 3] = put(C[o / 4] * 255); }
  made = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); made.wrapS = made.wrapT = THREE.RepeatWrapping; made.magFilter = THREE.LinearFilter; made.minFilter = THREE.LinearMipmapLinearFilter; made.generateMipmaps = true; made.anisotropy = 8; made.needsUpdate = true; return made;
}

// Where a square of ground lies, for the shader: as it is, and within a sixteenth of a unit. The pattern of the
// small sizes repeats that often, and so tiny a number keeps them sharp right down to the size of a pebble.
const PART = 1 / 16;
export function seatOf(x, y, z, seat) { seat.wide.value.set(x, y, z); seat.fine.value.set(x - Math.floor(x / PART) * PART, y - Math.floor(y / PART) * PART, z - Math.floor(z / PART) * PART); }
export const newSeat = () => ({ wide: { value: new THREE.Vector3() }, fine: { value: new THREE.Vector3() } });

// needs: vLie (the normal of the ground, before it is flattened) and lying (how flat it is drawn)
export const ROCK_PARS = `uniform sampler2D crags; uniform vec3 seatWide, seatFine; varying vec3 vLie;
vec3 rockLean = vec3(0.); float rockBy = 0.;
vec4 rockSize(float size, vec3 at, vec3 dx, vec3 dy, vec3 side, out float light) { // one size of it: which way it leans, and how high it stands
  float f = exp2(size); vec3 q = (at + (size > 3.5 ? seatFine : seatWide)) * f + size * vec3(.37, .61, .23); dx *= f; dy *= f;
  vec4 a = vec4(.5), b = a, c = a; // (a side that hardly shows is not looked up)
  if (side.x > .02) a = textureGrad(crags, q.zy, dx.zy, dy.zy); if (side.z > .02) b = textureGrad(crags, q.xy + .43, dx.xy, dy.xy); if (side.y > .02) c = textureGrad(crags, q.xz + .71, dx.xz, dy.xz);
  light = a.a * side.x + b.a * side.z + c.a * side.y - .5; vec2 l = a.gb - .5, m = b.gb - .5, n = c.gb - .5;
  return vec4(m.x * side.z + n.x * side.y, l.y * side.x + m.y * side.z, l.x * side.x + n.y * side.y, a.r * side.x + b.r * side.z + c.r * side.y - .5);
}
// the sizes that suit an eye this far away; light: how pale it is · broad: the same over whole mountains
vec4 rockFace(vec3 at, vec3 dx, vec3 dy, vec3 flank, float eye, out float light, out float broad) {
  vec3 side = pow(abs(flank), vec3(4.)); side /= side.x + side.y + side.z;
  float size = log2(5.5 / eye), first = floor(size), k = size - first, l1, l2, l3, l4;
  vec4 r = rockSize(first + 1., at, dx, dy, side, l1) * k + rockSize(first, at, dx, dy, side, l2) + rockSize(first - 1., at, dx, dy, side, l3) * 1.2 + rockSize(first - 2., at, dx, dy, side, l4) * (1. - k) * 1.2;
  light = (l1 * k + l2 + l3 + l4 * (1. - k)) * .8; rockSize(-2., at, dx, dy, side, broad); return r;
}
vec3 stoneOf(float high, float light, float broad, float dry) { // browner here and there, and in dry country
  return mix(vec3(.092, .083, .074), vec3(.41, .38, .335), clamp(.44 + high * .3 + light * 1.05 + broad * .9, 0., 1.)) * mix(vec3(1.), vec3(1.16, .95, .74), clamp(broad * 5. + .2 + dry, 0., 1.));
}
vec3 soilOf(float high, float light) { return vec3(.185, .135, .088) * (1. + high * .5 + light); }`;
export const ROCK_NORMAL = 'vec3 tilt = (viewMatrix * vec4(rockLean, 0.)).xyz; normal = normalize(normal - (tilt - dot(tilt, normal) * normal) * rockBy);';

// The rock that hangs beneath a floating island, with a layer of soil under its edge
export function hangRock(mat, lying) {
  const seat = newSeat();
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { crags: { value: rockTile() }, seatWide: seat.wide, seatFine: seat.fine, lying });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float below; varying float vBelow; varying vec3 vAt, vLie;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvAt = position; vLie = normal; vBelow = below;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vAt; varying float vBelow; uniform float lying;\n${ROCK_PARS}`)
      .replace('#include <map_fragment>', `vec3 rockAt = vAt * vec3(1., lying, 1.); float light, broad;
vec4 r = rockFace(rockAt, dFdx(rockAt), dFdy(rockAt), normalize(vec3(vLie.x, vLie.y / lying, vLie.z)), length(vViewPosition), light, broad);
float deep = vBelow + (r.w + light + broad) * .22, soil = 1. - smoothstep(.05, .22, deep);
diffuseColor.rgb = mix(stoneOf(r.w, light, broad, 0.) * 1.25, soilOf(r.w, light) * .85, soil); // (little light reaches it) rockBy = 1.; rockLean = r.xyz * 2.1;
if (!gl_FrontFacing) { diffuseColor.rgb = vec3(.075, .088, .032) * (1. + light); rockBy = 0.; } // its upper side lies under the ground: a hair of it can show along the edge, and passes for turf`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${ROCK_NORMAL}`);
  };
  mat.customProgramCacheKey = () => 'hangrock';
}
