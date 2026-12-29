import * as THREE from 'three';
import { blinkAt, dice } from '@/lib/expression/mind';

// What the animals of a town do with their heads: they graze, look about, watch whoever comes near, blink, flick their
// ears, sleep at night, and hang their heads when they are badly kept. One shape is drawn many times over, so all of it
// happens in the shader; what each animal does at a moment is four numbers of its own (gaze).
const { sin, cos, max, min, exp, atan2, hypot, abs, PI, floor } = Math, clamp = (v, a, b) => max(a, min(b, v)), smooth = (t) => t * t * (3 - 2 * t);
//   neck: from the eyes back to where the neck leaves the body · graze: how far the head tips to eat (radians) · drop: how much further the neck reaches down then, in metres · ear: how they flick
const HEAD = {
  cow: { neck: [-0.5, -0.27], graze: 0.75, drop: 0.58, ear: 0.7 }, horse: { neck: [-0.52, -0.5], graze: 0.95, drop: 0.62, ear: 0.4 }, sheep: { neck: [-0.25, -0.17], graze: 0.7, drop: 0.4, ear: 0.6 },
  goat: { neck: [-0.25, -0.3], graze: 0.8, drop: 0.47, ear: 0.6 }, pig: { neck: [-0.2, -0.03], graze: 0.45, drop: 0.22, ear: 0.35 }, hen: { neck: [-0.08, -0.13], graze: 1.15, drop: 0.17, ear: 0 }, chick: { neck: [-0.035, -0.03], graze: 0.9, drop: 0.035, ear: 0 },
  donkey: { neck: [-0.37, -0.36], graze: 0.95, drop: 0.44, ear: 0.55 }, unicorn: { neck: [-0.52, -0.5], graze: 0.95, drop: 0.62, ear: 0.4 }, duck: { neck: [-0.09, -0.13], graze: 1.1, drop: 0.11, ear: 0 }, goose: { neck: [-0.09, -0.36], graze: 1.25, drop: 0.3, ear: 0 }, bees: { neck: [-0.1, -0.1], graze: 0, drop: 0, ear: 0 },
  duckling: { neck: [-0.03, -0.04], graze: 0.9, drop: 0.04, ear: 0 }, gosling: { neck: [-0.04, -0.055], graze: 0.9, drop: 0.055, ear: 0 },
};
// those that peck at what lies on the ground, and what their young count as
export const PECKS = new Set(['hen', 'chick', 'duck', 'goose', 'duckling', 'gosling']), LITTLE = { hen: 'chick', duck: 'duckling', goose: 'gosling' };
// ── the shape ── parts: for each corner, what it belongs to: [x, y, z of what it moves about, 1 an eye | 2 an ear on +z | 3 on −z | 0]
export const partOf = (g, n) => { const a = new Float32Array(n * 4), p = g.userData.part; if (p) for (let i = 0; i < n; i++) a.set([p.at.x, p.at.y, p.at.z, p.k === 'eye' ? 1 : p.at.z > 0 ? 2 : 3], i * 4); return new THREE.BufferAttribute(a, 4); };
// how much each corner goes with the head · eye: [x, y] of the eyes, looked for when it isn't given · size: against the sizes above
export function withHead(geo, kind, { eye = null, size = 1 } = {}) {
  const { neck, drop } = HEAD[kind], n = geo.attributes.position.count, p = geo.attributes.position, s = geo.attributes.spot; if (!eye) { const sum = [0, 0, 0]; for (let i = 0; i < n; i++) if (s.getW(i) === 1) { sum[0] += s.getX(i); sum[1] += s.getY(i); sum[2]++; } eye = sum[2] ? [sum[0] / sum[2], sum[1] / sum[2]] : [0, 0]; }
  const bx = eye[0] + neck[0] * size, by = eye[1] + neck[1] * size, long = hypot(...neck) * size, dx = -neck[0] * size / long, dy = -neck[1] * size / long, a = new Float32Array(n * 4); for (let i = 0; i < n; i++) a.set([smooth(clamp(((p.getX(i) - bx) * dx + (p.getY(i) - by) * dy) / (long * 0.8), 0, 1)), bx, by, drop * size], i * 4); geo.setAttribute('nape', new THREE.BufferAttribute(a, 4)); return geo;
}
// ── the shader ── gaze: how far the head is turned · tipped (below 0: down) · how far the eyes are shut · how far the ears are laid back
export const HEAD_SHADER = {
  pars: `attribute vec4 spot, nape, gaze;
vec3 headTurn( vec3 v ) { float t = gaze.y * nape.x, c = cos( t ), s = sin( t ); v.xy = vec2( v.x * c - v.y * s, v.x * s + v.y * c ); t = gaze.x * nape.x; c = cos( t ); s = sin( t ); v.xz = vec2( v.x * c + v.z * s, v.z * c - v.x * s ); return v; }
vec3 earTurn( vec3 v ) { float t = gaze.w * ( spot.w > 2.5 ? - 1. : 1. ), c = cos( t ), s = sin( t ); v.yz = vec2( v.y * c - v.z * s, v.y * s + v.z * c ); t = abs( gaze.w ) * .6; c = cos( t ); s = sin( t ); v.xy = vec2( v.x * c - v.y * s, v.x * s + v.y * c ); return v; }
`,
  normal: `#include <beginnormal_vertex>
  if ( spot.w > 1.5 ) objectNormal = earTurn( objectNormal ); objectNormal = headTurn( objectNormal );`,
  place: `if ( spot.w > 1.5 ) transformed = spot.xyz + earTurn( transformed - spot.xyz ); else if ( spot.w > .5 ) { transformed.y = mix( transformed.y, spot.y, gaze.z * .9 ); }
  { vec3 base = vec3( nape.yz, 0. ); transformed = base + headTurn( transformed - base ); transformed.y -= nape.x * nape.w * smoothstep( .25, 1., - gaze.y / .9 ); }`,
};

// ── what they do ── b: the animal · going: it walks · t: seconds, 0: nothing moves by itself · to: [aside, up, how far] of the nearest one worth watching, or null · hour: of the day · feed: whether there is something to eat
export function heedOf(b, { t, going, to, hour, feed, grown }) {
  const kind = (!grown && LITTLE[b.k]) || b.k, H = HEAD[kind], pecks = PECKS.has(kind), seed = (b.num || 1) * 0.37, low = b.well !== undefined && b.well < 0.35, night = Number.isFinite(hour) && (hour < 5 || hour > 21.5); if (!t) return [0, low ? -0.35 : 0, night && !going ? 1 : 0, low ? 0.5 : 0];
  const T = pecks ? 2.6 : 7, q = t / T + seed * 7, n = floor(q), f = q - n, d = dice(n * 1.3 + seed), ear = (dice(floor(t / 0.9) + seed * 5) > 0.82 ? abs(sin((t % 0.9) / 0.9 * PI * 3)) : 0) * H.ear + (low ? 0.5 : 0);
  if (night && !going) return [0, -0.3, 1, low ? 0.5 : 0]; const shut = blinkAt(t * 0.8, seed);
  if (to && to[2] < (pecks ? 2.5 : 7) && abs(to[0]) < 2.2 && dice(n * 3.1 + seed) < 0.7) return [clamp(to[0], -1.05, 1.05), clamp(to[1], -0.4, 0.35), shut, low ? ear : ear * 0.4];
  if (going) return [sin(t * 0.7 + seed * 9) * 0.12, low ? -0.35 : -0.06, shut, ear];
  if (feed && d < 0.62) { const peck = pecks; return [sin(t * 0.9 + seed) * 0.12, -H.graze * (peck ? max(0, sin(f * PI * 6)) ** 0.5 : 0.95 + 0.05 * sin(t * 5)), peck ? 0 : max(shut, 0.15), ear]; } // (it eats)
  return [(dice(n * 2.7 + seed * 3) - 0.5) * 1.5, low ? -0.35 : (dice(n + seed * 11) - 0.6) * 0.3, shut, ear];
}
// went: what is kept of this animal between two pictures; heads take their time, eyes and ears don't
export function gazeOf(went, want, t, peck) { const g = went.gaze ||= [0, 0, 0, 0], dt = went.at === undefined ? 9 : clamp(t - went.at, 0, 1); went.at = t; const k = t ? 1 - exp(-dt * (peck ? 14 : 2.6)) : 1; g[0] += (want[0] - g[0]) * k; g[1] += (want[1] - g[1]) * k; g[2] = want[2]; g[3] += (want[3] - g[3]) * (t ? 1 - exp(-dt * 18) : 1); return g; }
// who is nearest: [aside, up, how far] from an animal whose head is at x, y, z and that faces a (0: +x, turning as the drawing does)
export function nearestTo(x, y, z, a, list) { let best = null; for (const p of list) { const dx = p[0] - x, dz = p[2] - z, far = hypot(dx, dz); if (far < 0.3 || p[1] - y > 5 || (best && far >= best[2])) continue; const q = atan2(-dz, dx) - a; best = [atan2(sin(q), cos(q)), atan2(p[1] - y, far), far]; } return best; }
