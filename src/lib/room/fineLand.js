import * as THREE from 'three';
import { soft } from '@/lib/landscape/land';
import { ROCK_NORMAL, ROCK_PARS, rockTile } from '@/lib/landscape/rockFace';
import { leaflit } from '@/lib/landscape/plantKit';
import { byDetail, isPlain } from '@/lib/detailSetting';
import { creased } from './finer';

// What makes the land beyond a window look like land and not like clay: mountains with ridges and
// gullies, bare rock on whatever is steep, turf that is not the same all over, and grass close by.
const clamp = (n, a, b) => Math.min(b, Math.max(a, n)), ridge = (x, y) => 1 - Math.abs(soft(x, y) * 2 - 1);

// How much higher (or lower) a mountain stands here for its ridges. y: how high the ground is, in metres · wide: how far apart the largest are
export function crags(x, z, y, { from = 14, wide = 170, most = 44 } = {}) {
  const k = clamp((y - from) / 70, 0, 1); if (!k) return 0;
  const u = x + (soft(x * 0.011 + 5, z * 0.011) - 0.5) * 70, v = z + (soft(x * 0.011, z * 0.011 + 31) - 0.5) * 70; let h = 0, a = 1, f = 1 / wide, was = 1;
  for (let i = 0; i < 5; i++) { const c = Math.cos(i * 1.3 + 0.5), s = Math.sin(i * 1.3 + 0.5), n = ridge((u * c - v * s) * f + i * 7, (u * s + v * c) * f) ** 2 * was; h += n * a; was = 0.35 + n * 0.65; a *= 0.5; f *= 2.07; }
  return (h - 0.62) * k * Math.min(most, y * 0.32);
}

// How far out each ring of the ground lies: closer together near the eye, but never so far apart that a mountain loses its shape
export const ringsOut = (first, last, n) => { const p = 0.4, a = first ** p, b = last ** p; return Array.from({ length: n + 1 }, (_, i) => (a + (b - a) * (i / n)) ** (1 / p)); };

// ── the surface itself ──
const NONE = { value: new THREE.Vector3() }, SIZE = 1 / 200; // (the rock of `rockFace` is meant for the map, where a unit is some hundred metres)
const FACE = `vec3 flAt = vFineAt * ${SIZE}, flank = normalize(vLie); float light, broad; vec4 r = rockFace(flAt, dFdx(flAt), dFdy(flAt), flank, length(vViewPosition) * ${SIZE}, light, broad);`;
const LOOK = {
  // painted ground: rock comes through where it is steep, or was painted as rock
  land: `{ vec3 c = diffuseColor.rgb; float hi = max(c.r, max(c.g, c.b)), lo = min(c.r, min(c.g, c.b)), grey = 1. - smoothstep(.16, .42, (hi - lo) / max(.001, hi)), pale = smoothstep(.34, .6, lo), up = normalize(vLie).y;
  float stony = grey * (1. - pale) * 1.2 + (.72 - up) * 2.6 - .35, turf = (texture2D(crags, vFineAt.xz / 37.).a - .5) * .55 + (texture2D(crags, vFineAt.zx / 143. + .3).a - .5) * .75;
  diffuseColor.rgb *= mix(vec3(1.), (1. + turf * .8) * mix(vec3(1.), vec3(1.14, 1., .78), clamp(turf * 2.5, 0., 1.)), 1. - pale);
  if (stony > -.8) { ${FACE}
    vec3 lean = r.xyz * 2., face = normalize(flank - (lean - dot(lean, flank) * flank)); float ledge = smoothstep(.55, .88, face.y) * smoothstep(-.1, .25, r.w), cover = stony - (face.y - flank.y) * .9 + r.w * .4 + light * .7, bare = smoothstep(0., .25, cover) * (1. - ledge * .7), soil = smoothstep(-.4, -.05, cover) * (1. - pale) * (1. - grey);
    vec3 stone = mix(stoneOf(r.w, light, broad, (c.r - c.g) * 4.), c * clamp(1. + light * 1.8 + broad * .8 + r.w * .35, .3, 1.8), grey * (1. - pale) * .55);
    diffuseColor.rgb = mix(mix(diffuseColor.rgb, soilOf(r.w, light), soil * .6), stone, bare); rockBy = max(bare, soil * .45); rockLean = lean; } }`,
  // rock all over, in the colour it was given
  rock: `{ ${FACE} diffuseColor.rgb *= clamp(1. + light * 1.7 + broad * .7 + r.w * .4, .25, 1.9); rockBy = 1.; rockLean = r.xyz * 1.9; }`,
  // sand at the bottom of the sea, in ripples
  sand: `{ vec2 q = vFineAt.xz; float bend = texture2D(crags, q / 19.).a * 7. + texture2D(crags, q.yx / 5.3).a * 1.6, w = (q.x + q.y * .4) * 6.5 + bend * 2.2, near = exp(-length(vViewPosition) * .07) * smoothstep(.6, .95, normalize(vLie).y); diffuseColor.rgb *= 1. + (sin(w) * .1 + (texture2D(crags, q * 1.9).a - .5) * .5) * near; rockBy = near; rockLean = vec3(.93, 0., .37) * cos(w) * .3; }`,
};
export function crisp(mat, how = 'land') {
  if (isPlain()) return mat; const first = mat.onBeforeCompile, was = mat.customProgramCacheKey;
  mat.onBeforeCompile = (s, r) => {
    first?.call(mat, s, r); Object.assign(s.uniforms, { crags: { value: rockTile() }, seatWide: NONE, seatFine: NONE });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFineAt, vLie;').replace('#include <project_vertex>', `#include <project_vertex>
#ifdef USE_INSTANCING
vFineAt = (instanceMatrix * vec4(position, 1.)).xyz; vLie = normalize(mat3(instanceMatrix) * normal);
#else
vFineAt = position; vLie = normal;
#endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vFineAt;\n${ROCK_PARS}`).replace('#include <color_fragment>', `#include <color_fragment>\n${LOOK[how]}`).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${ROCK_NORMAL}`);
  };
  mat.customProgramCacheKey = () => `${was ? was.call(mat) : ''}|crisp${how}`; return mat;
}

// A boulder about 1 across, with a few broad faces broken off it
export function boulder(seed = 1, fine = 11) {
  const at = (i) => soft(seed * 3.7 + i * 1.9, i * 5.3 + 0.5), cuts = Array.from({ length: 11 }, (_, i) => [new THREE.Vector3(at(i) - 0.5, (at(i + 20) - 0.4) * 0.9, at(i + 40) - 0.5).normalize(), 0.66 + at(i + 60) * 0.26]), g = new THREE.IcosahedronGeometry(1, isPlain() ? 4 : fine), p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); for (const [n, d] of cuts) { const over = v.dot(n) - d; if (over > 0) v.addScaledVector(n, -over * 0.93); } v.multiplyScalar(0.9 + soft(v.x * 2.3 + seed, v.y * 2.3 + v.z * 1.7) * 0.2 + soft(v.x * 7 + v.y * 3, v.z * 7 + seed) * 0.05); p.setXYZ(i, v.x, v.y * 0.75, v.z); }
  return creased(g, 0.5);
}

// Trees by how far off they are: [[how finely they are drawn, those trees], …]. far: how far off each is · mid: up to where they are drawn half as finely
export function byDistance(list, far, { close = byDetail(70, 70, 115), mid = 260, most = byDetail([150, 0], [150, 620], [320, 1500]) } = {}) {
  const l = list.map((p) => [far(p), p]).sort((a, b) => a[0] - b[0]), out = [[true, []], ['mid', []], [false, []]], plain = isPlain();
  for (const [d, p] of l) { if (d < close && out[0][1].length < most[0]) out[0][1].push(p); else if (!plain && d < mid && out[1][1].length < most[1]) out[1][1].push(p); else out[2][1].push(p); }
  return out.filter(([, q]) => q.length);
}

export const grassMaterial = () => leaflit(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }));
// Tufts of grass, one mesh for them all. places: [{ x, y, z, s, turn, hue }]
export function grassTufts(places, mat) {
  const v = [], n = []; for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.1 + (i % 3) * 0.13, c = Math.cos(a), s = Math.sin(a), w = 0.045, h = 0.65 + ((i * 7) % 5) * 0.09, o = 0.16 + (i % 4) * 0.07, at = (t, e) => [c * (r + o * t * t) - s * w * e * (1 - t), h * t, s * (r + o * t * t) + c * w * e * (1 - t)]; for (const q of [[at(0, -1), at(0, 1), at(0.5, 1)], [at(0, -1), at(0.5, 1), at(0.5, -1)], [at(0.5, -1), at(0.5, 1), at(1, 0)]]) for (const k of q) { v.push(...k); n.push(c * 0.25, 1, s * 0.25); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); const m = new THREE.InstancedMesh(g, mat, places.length), M = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), S = new THREE.Vector3();
  places.forEach((p, i) => { m.setMatrixAt(i, M.compose(P.set(p.x, p.y, p.z), q.setFromAxisAngle(Y, p.turn), S.set(p.s * 1.25, p.s, p.s * 1.25))); m.setColorAt(i, p.hue); }); m.frustumCulled = false; return m;
}
