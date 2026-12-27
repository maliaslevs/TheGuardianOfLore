import * as THREE from 'three';
import { atNewDetail, byDetail } from '@/lib/detailSetting';
import { lipLine } from './sculpt';

// Hair, as it grows: locks and single hairs that start in the skin and lie the way they fall. All of it is made for a head of
// the usual size (see sculpt.js), and kept, as it is the same for every colour.
const { PI, sin, cos, hypot, max, min, abs } = Math, TAU = PI * 2;
const clamp = (v, a = 0, b = 1) => min(b, max(a, v)), soft = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
const dice = (s) => () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const made = new Map(); atNewDetail(() => { made.forEach((g) => g.dispose()); made.clear(); });
const once = (key, make) => { if (!made.has(key)) { const g = make(); g.userData.kept = true; if (made.size > 30) { const [old, was] = made.entries().next().value; was.dispose(); made.delete(old); } made.set(key, g); } return made.get(key); };
const unit = (v) => { const l = hypot(...v) || 1; return v.map((k) => k / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// Ribbons: each a line of points with the way out of the skin at each, as wide as it says. uv: across (with which one it is), and along
class Ribbons {
  constructor(fat = 1) { this.fat = fat; this.pos = []; this.nor = []; this.uv = []; this.run = []; this.idx = []; this.long = []; }
  add(pts, outs, w0, seed, tone = 1, tip = 0.15) {
    const wide = w0 * this.fat, from = this.pos.length / 3, L = pts.length - 1; let far = 0; for (let i = 0; i < L; i++) far += hypot(...pts[i + 1].map((v, k) => v - pts[i][k])); for (let i = 0; i <= L; i++) for (let s = 0; s < 5; s++) this.long.push((i / L) * far);
    const root = min(0.2, 0.016 / (far || 1)); // (thin only where it comes out of the skin)
    pts.forEach((p, i) => {
      const d = unit(pts[min(L, i + 1)].map((v, k) => v - pts[max(0, i - 1)][k])), side = unit(cross(d, outs[i])), o = cross(side, d), t = i / L, w = wide * (t < root ? 0.12 + (t / root) * 0.88 : 1) * mix(1, tip, max(0, (t - 0.45) / 0.55) ** 1.5);
      for (const s of [-1, -0.5, 0, 0.5, 1]) { const lift = w * 0.32 * (1 - s * s); this.pos.push(...p.map((v, k) => v + side[k] * s * w * 0.5 + o[k] * lift)); this.nor.push(...unit(o.map((v, k) => v + side[k] * s * 1.1))); this.uv.push((s + 1) / 2 + seed * 2, t); this.run.push(...d, tone); }
    });
    for (let i = 0; i < L; i++) for (let s = 0; s < 4; s++) { const a = from + i * 5 + s, b = a + 5; this.idx.push(a, a + 1, b, b, a + 1, b + 1); }
  }
  // a rope: round, and knotted (a loc) or plaited (a braid) along its length
  rope(pts, outs, r0, seed, tone, plait) {
    const from = this.pos.length / 3, L = pts.length - 1, n = 8; let far = 0; const at = [0]; for (let i = 0; i < L; i++) at.push(far += hypot(...pts[i + 1].map((v, k) => v - pts[i][k])));
    pts.forEach((p, i) => { const d = unit(pts[min(L, i + 1)].map((v, k) => v - pts[max(0, i - 1)][k])), side = unit(cross(d, outs[i])), o = cross(side, d), t = i / L, y = at[i], ph = (y / r0) * 0.62 + seed, end = mix(1, plait ? 0.55 : 0.7, t) * (i === L ? 0.35 : 1), r = r0 * end * (plait ? 0.74 + 0.36 * abs(sin(ph)) : 1 + 0.16 * sin(y * 420 + seed * 3) + 0.09 * sin(y * 910 + seed)), off = plait ? sin(ph) * r0 * 0.3 * end : 0;
      for (let s = 0; s <= n; s++) { const a = (s / n) * TAU, c = cos(a), e = sin(a); this.pos.push(...p.map((v, k) => v + side[k] * (c * r + off) + o[k] * e * r * 0.92)); this.nor.push(...unit(side.map((v, k) => v * c + o[k] * e))); this.uv.push(0.15 + 0.7 * abs((s / n) * 2 - 1) + seed * 2, 0.35 + 0.3 * t); this.run.push(...unit(d.map((v, k) => v + side[k] * (plait ? 0.75 * cos(ph) : 0.35))), tone * (plait ? 0.6 + 0.62 * abs(sin(ph)) : 0.86 + 0.24 * sin(y * 420 + seed * 3))); this.long.push(t * far); } });
    for (let i = 0; i < L; i++) for (let s = 0; s < n; s++) { const a = from + i * (n + 1) + s, b = a + n + 1; this.idx.push(a, a + 1, b, b, a + 1, b + 1); }
  }
  // ends: how much of an end each place is, for the colour at the tips (short hairs at the edge of long hair have none)
  geo() { const g = new THREE.BufferGeometry(); let most = 0; for (const v of this.long) if (v > most) most = v; g.setAttribute('ends', new THREE.Float32BufferAttribute(this.long.map((v) => min(1, v / (most * 0.82 || 1))), 1)); g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.setAttribute('run', new THREE.Float32BufferAttribute(this.run, 4)); g.setIndex(this.idx); return g; }
}

// fine: how many hairs across a lock · solid: no gaps between them
export function hairMaterial(color, { fine = 9, solid = true, rough = 0.6, tip = null } = {}) {
  const U = { hairTip: { value: new THREE.Color(tip || color) } }, mat = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0, side: THREE.DoubleSide, envMapIntensity: 0.55 }); mat.customProgramCacheKey = () => `hair${fine}${solid}`;
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 run; attribute float ends; varying float vEnds; varying vec4 vRun; varying vec2 vHair;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRun = vec4( normalize( normalMatrix * run.xyz ), run.w ); vHair = uv; vEnds = ends;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
uniform vec3 hairTip; varying float vEnds; varying vec4 vRun; varying vec2 vHair; float hairOf( float x, float s ) { return fract( sin( x * 91.7 + s * 47.3 ) * 4375.85 ); }`).replace('#include <color_fragment>', `#include <color_fragment>
float lock = floor( vHair.x * .5 ), over = fract( vHair.x * .5 ) * 2., hx = over * ${fine.toFixed(1)} + sin( vHair.y * 5. + lock ) * .35, hi = floor( hx ), one = hairOf( hi, lock ), in1 = abs( fract( hx ) - .5 ) * 2.;
${solid ? '' : 'if ( one * .75 + .3 < vHair.y - ( 1. - in1 ) * .22 || ( in1 > .8 && vHair.y > .3 + one * .3 ) ) discard;'}
if ( vHair.y > .84 + .17 * one - .12 * in1 * in1 ) discard; // (a lock ends in hairs, not in an edge)
diffuseColor.rgb = mix( diffuseColor.rgb, hairTip, smoothstep( .3, .95, vEnds ) ); diffuseColor.rgb *= vRun.w * ( .86 + .26 * one ) * ( 1. - in1 * .2 ) * ( .74 + .26 * smoothstep( 0., .35, vHair.y ) ) * ( 1. + .1 * smoothstep( .3, .9, vHair.y ) ) * ( 1. - .15 * pow( abs( over / 2. - .5 ) * 2., 4. ) );`)
      // it shines in a band across the hairs, not in a spot
      .replace('#include <lights_physical_pars_fragment>', THREE.ShaderChunk.lights_physical_pars_fragment.replace('reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );', `
	vec3 ht = normalize( vRun.xyz ), hh = normalize( directLight.direction + geometryViewDir ); float hs = sqrt( max( 0., 1. - pow( dot( ht, hh ), 2. ) ) ), lit = saturate( dot( geometryNormal, directLight.direction ) * .65 + .35 );
	reflectedLight.directDiffuse += lit * directLight.color * BRDF_Lambert( material.diffuseColor ); reflectedLight.directSpecular *= .25;
	reflectedLight.directSpecular += lit * directLight.color * ( pow( hs, 80. ) * .07 + pow( hs, 16. ) * ( material.diffuseColor * .42 + .02 ) );`));
  };
  return mat;
}

// Where hair grows on the scalp: how far down it goes, by the way round (0 the front, PI the back), as an angle from the top
const hairline = (turn) => { const a = abs(turn); return a < 0.95 ? mix(0.89, 1.2, (a / 0.95) ** 2.4) : a < 1.62 ? mix(1.2, 1.56, soft(0.95, 1.25, a)) : a < 2.12 ? 1.24 : mix(1.5, 2.12, soft(2.12, 2.5, a)); };
const CROWN = [0, 0.112, -0.052];

// The scalp under the hair, so that no skin shows between the locks
export const scalpShape = (head) => once(`scalp:${head.key}`, () => {
  const pos = [], idx = [], A = byDetail(36, 72, 96), B = byDetail(12, 24, 32); for (let j = 0; j <= B; j++) for (let i = 0; i < A; i++) { const turn = (i / A) * TAU - PI, tilt = (hairline(turn) - mix(0.015, 0.085, soft(0.06, 0.25, abs(turn)))) * (j / B), p = head.at(turn, tilt), s = 1 + mix(0.022, 0.001, soft(0.7, 1, j / B)); pos.push(...p.map((v) => v * s)); }
  for (let j = 0; j < B; j++) for (let i = 0; i < A; i++) { const k = (i + 1) % A, a = j * A + i, b = j * A + k; idx.push(a, a + A, b, b, a + A, b + A); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
});

// One lock: from a place on the skin, a way to go and how it is pulled down; it never goes into the head, nor the neck and shoulders
function fall(head, start, go, { len, steps, down = 0.4, lift = 0.004, curl = 0, turnBy = 0, to = null, aside = 0, wave = 0, flick = 0, over: rest = 0 }) {
  const pts = [], outs = [], ds = len / steps; let p = [...start], d = [...go];
  for (let i = 0; i <= steps; i++) {
    const [over, out] = head.over(p), t = i / steps, up = lift * soft(0, 0.22, t); if (over < up) p = p.map((v, k) => v + out[k] * (up - over));
    if (p[1] < -0.1) { const r = hypot(p[0], p[2] + 0.015), want = p[1] < -0.19 ? 0.085 + (-0.19 - p[1]) * 0.9 : 0.066; if (r < want && p[1] > -0.33) { p[0] *= want / r; p[2] = (p[2] + 0.015) * (want / r) - 0.015; } }
    if (rest && p[1] < -0.09) { const want = min(0.165, 0.078 + (-0.09 - p[1]) * 0.72) + rest - abs(p[0]) * 0.5; if (p[2] < want) p[2] += min(0.0085, want - p[2]); } // (it lies on the chest)
    if (aside && p[1] < 0.075 && p[2] > -0.01) { const s = p[0] < 0 ? -1 : 1, want = 0.0815 * soft(0.075, 0.03, p[1]) * soft(-0.01, 0.02, p[2]) + aside; if (abs(p[0]) < want) p[0] += s * min(0.007, want - abs(p[0])); p[2] -= soft(0.02, 0.09, p[2]) * soft(0.05, 0, p[1]) * 0.006; }
    pts.push([...p]); outs.push(out); if (to) { const w = to.map((v, k) => v - p[k]), l = hypot(...w); if (l > 0.012) d = unit(d.map((v, k) => v * 0.55 + (w[k] / l) * 0.6)); } else d = unit([d[0], d[1] - down * (0.4 + t), d[2]]);
    if (over < lift * 3 + 0.004) { const k = dot(d, out); if (k < 0 || !curl) d = unit(d.map((v, q) => v - out[q] * k * (k < 0 ? 1 : soft(-0.05, -0.01, p[1])))); } if (curl) { const side = cross(d, out), a = t * curl * TAU + turnBy; d = unit(d.map((v, q) => v + side[q] * cos(a) * 0.55 + out[q] * sin(a) * 0.55)); }
    if (wave && t > 0.12) { const side = cross(d, out), a = p[1] * 62 + start[0] * 14; d = unit(d.map((v, q) => v + side[q] * cos(a) * 0.42 * wave * soft(0.12, 0.4, t) + out[q] * sin(a) * 0.2 * wave * soft(0.12, 0.4, t))); }
    if (flick && t > 0.55) d = unit(d.map((v, q) => v + (out[q] * 0.4 + (q === 1 ? 0.12 : 0)) * flick * (t - 0.55) * 1.6));
    p = p.map((v, k) => v + d[k] * ds);
  }
  return [pts, outs];
}
const golden = PI * (3 - Math.sqrt(5));
// places spread evenly over the scalp, the lowest first so that those above lie over them
function roots(head, n, seed, keep = () => true) { const r = dice(seed), out = []; for (let i = 0; i < n * 3; i++) { const tilt = Math.acos(1 - (i + 0.5) / (n * 3) * 1.55), turn = ((i * golden + r() * 0.25) % TAU) - PI; if (tilt < hairline(turn) - 0.075 * r() ** 2 && keep(turn, tilt)) out.push([turn, tilt, r(), r(), r()]); } return out.reverse(); }
// combed: from the crown outwards along the skin, and to one side in front
function combed(p, side = 0.9) { const v = [p[0] - CROWN[0] + 0.012, p[1] - CROWN[1], p[2] - CROWN[2]]; const front = soft(0.0, 0.07, p[2]) * soft(0.02, 0.07, p[1]); v[0] += side * front * 0.09; return unit(v); }

// → what is worn on the head, but for the parts that hang from a knot (see below)
export const hairShape = (head, style, look) => once(`hair:${style}:${look}:${head.key}`, () => {
  const fine = look === 'fine', B = new Ribbons(fine ? byDetail(2.4, 1.55, 1.3) : byDetail(3, 2, 1.85)), many = fine ? byDetail(0.16, 0.5, 0.72) : byDetail(0.14, 0.4, 0.5), S = byDetail(6, 11, 14), grow = (n, seed, f, keep) => roots(head, Math.round(n * many), seed, keep).forEach((q, i) => f(q, i, head.at(q[0], q[1]))), wide = (w) => w * byDetail(1.15, 1, 0.9);
  const put = (p, go, o, w, i, tone, tip) => { const [a, b] = fall(head, p, go, { steps: S, ...o }); B.add(a, b, wide(w), i % 997, tone, tip); if (i % 2) return; const j = (q) => dicey(i * 3 + q) - 0.5, [c, e] = fall(head, p.map((v, k) => v + (k ? j(k) * w * 0.8 : 0)), unit(go.map((v, k) => v + (k ? j(k + 3) * 0.12 : 0))), { steps: S, ...o, lift: (o.lift || 0.004) * 1.12 + 0.0014, len: o.len * (0.96 + j(7) * 0.14) }); B.add(c, e, wide(w) * 0.3, (i + 500) % 997, tone * (1.04 + j(8) * 0.3), 0.05); }, dicey = (q) => { const v = sin(q * 91.17 + 3.1) * 43758.5453; return v - Math.floor(v); };
  const tie = { ponytail: [0, 0.035, -0.128], swept: [0, 0.005, -0.122], bun: [0, 0.085, -0.108] }[style];
  const LONG = { long: [0.36, 0, 0], wavy: [0.36, 1, 0], bob: [0.185, 0, -0.5] }[style], CROP = { short: 1, pixie: 1.5, tucked: 0.7 }[style];
  if (CROP) grow(1500, 3, ([turn, tilt, r1, r2, r3], i, p) => { const top = soft(1.15, 0.5, tilt), f = soft(0.01, 0.055, p[2]) * soft(0.03, 0.055, p[1]), q = combed(p, 0.4), up = [0.95, 0.12 - p[0] * 3, 0.3 - p[0] * 2]; put(p, q.map((v, k) => v * (1 - f * 0.8) + up[k] * f * 0.8).map((v, k) => v + (k ? 0 : (r1 - 0.5) * 0.22) + (r2 - 0.5) * 0.08), { len: mix(0.03, 0.09, top) * CROP * (0.85 + r3 * 0.3) * (1 - f * 0.22), down: 0.26, lift: mix(0.004, 0.015, top) * (0.6 + r2 * 0.6) * (1 + f * 0.6), steps: S + 4 }, 0.0108, i, 0.88 + r1 * 0.22, 0.1); });
  if (LONG) grow(1700, 5, ([turn, tilt, r1, r2, r3], i, p) => { const part = p[0] < 0 ? -1 : 1, front = soft(0.02, 0.06, p[2]), away = [mix(p[0] * 5, part * 0.75, soft(-0.09, -0.03, p[2])), mix(-0.3, 0.12, front), mix(-0.5, -0.62, front)]; put(p, unit(away), { len: (LONG[0] + r3 * 0.06) * (p[2] > 0.05 ? 0.95 : 1), wave: LONG[1], flick: LONG[2], steps: S * 2, down: 0.42, lift: 0.006 + r2 * 0.014, aside: 0.001 + r2 * 0.013 }, 0.011, i, 0.8 + r1 * 0.32, 0.3); });
  // locks that go out from the parting, close to one another, so that no scalp shows along it
  if (LONG || style === 'braids') { const r = dice(61), n = Math.round(520 * many); for (let i = 0; i < n; i++) { const s = i % 2 ? 1 : -1, tilt = mix(0.02, hairline(0) - 0.002, i / n), p = head.at(s * (0.02 + r() * 0.03), tilt); if (!LONG) { const to = [s * 0.083, -0.052, -0.025], l = hypot(...p.map((v, k) => v - to[k])); put(p, unit([s * 0.8, 0.05, -0.2]), { len: l * 1.3 + 0.01, to, lift: 0.004 + r() * 0.007, steps: S + 5 }, 0.0115, i, 0.8 + r() * 0.34, 0.6); continue; } put(p, unit([s * 0.85, 0.1, -0.32]), { len: (LONG[0] + r() * 0.05) * 0.96, wave: LONG[1], flick: LONG[2], steps: S * 2 + 4, down: 0.42, lift: 0.008 + r() * 0.012, aside: 0.004 + r() * 0.011 }, 0.0125, i, 0.8 + r() * 0.34, 0.3); } }
  // finer hairs along the edge, so that it doesn't end in a line
  if (style !== 'mohawk' && !CROP && !['curly', 'coily', 'fade'].includes(style)) { const r = dice(33); for (let i = 0; i < 1900 * many; i++) { const turn = (r() * 2 - 1) * PI, p = head.at(turn, hairline(turn) + 0.02 - r() * 0.1), c = combed(p), back = p[2] > 0.02; put(p, unit(tie ? tie.map((v, k) => v - p[k]) : back ? [(p[0] < 0 ? -1 : 1) * 0.8, 0.16, -0.5] : c), { len: (tie || LONG ? 0.085 : 0.034) * (0.6 + r() * 0.7), down: 0.05, lift: 0.0012 + r() * 0.002 }, 0.0034, i, 0.76 + r() * 0.34); } }
  if (tie) { grow(3400, 7, ([turn, tilt, r1, r2], i, p) => { const l = hypot(...p.map((v, k) => v - tie[k])); put(p, unit(tie.map((v, k) => v - p[k])), { len: l * 1.28 + 0.01, to: tie, lift: 0.003 + r2 * 0.0085, steps: S + 6 }, 0.0115, i, 0.84 + r1 * 0.26, 0.6); }, (turn, tilt) => tilt > hairline(turn) - 0.2); }
  if (style === 'swept') { // from a parting at one side, over the forehead and behind the ear, with a loose lock before each
    const r = dice(71), n = Math.round(300 * many); for (let i = 0; i < n; i++) { const s = i % 4 ? 1 : -1, tilt = mix(0.12, 0.84, i / n), p = head.at((-0.03 + s * r() * 0.012) / max(0.05, 0.12 * sin(tilt)), tilt), to = [s * (0.012 + r() * 0.02), 0.012 - r() * 0.02, -0.116], l = hypot(...p.map((v, k) => v - to[k])); put(p, unit(s > 0 ? [0.75, 0.25, 0.75] : [-0.8, 0, 0.2]), { len: l * 1.42 + 0.01, to, lift: s > 0 ? 0.008 + r() * 0.01 : 0.005 + r() * 0.006, steps: S + 8 }, 0.0165, i, 0.9 + r() * 0.16, 0.45); }
    for (const s of [-1, 1]) for (let i = 0; i < 26 * many; i++) { const p = head.at(s * (1.02 + r() * 0.12), 0.98 + r() * 0.12); put(p, unit([s * 0.7, -0.4, 0.45]), { len: 0.125 + r() * 0.035, steps: S + 8, down: 0.5, lift: 0.006 + r() * 0.006, flick: 0.5, wave: 0.35 }, 0.009, i, 0.9 + r() * 0.16, 0.12); }
  }
  if (style === 'ponytail' || style === 'swept') { const r = dice(9); for (let i = 0; i < 170 * many; i++) { const a = r() * TAU, q = Math.sqrt(r()) * 0.013; const pts = [], outs = [], n = S * 2, L = 0.27 + r() * 0.07; for (let k = 0; k <= n; k++) { const t = k / n, fat = (1 + 1.5 * sin(min(1, t * 1.25) * PI) * 0.8) * mix(1, 0.7, t), x = cos(a + t * 0.7) * q * fat, z = sin(a + t * 0.7) * q * fat; pts.push([x, tie[1] + 0.008 + x * 0.05 - L * t ** 1.15, tie[2] - 0.006 - 0.034 * sin(min(1, t * 1.7) * PI * 0.62) + z]); outs.push(unit([cos(a + t * 0.7), 0.15, sin(a + t * 0.7)])); } B.add(pts, outs, wide(0.0115), i, 0.8 + r() * 0.32, 0.25); } }
  if (style === 'bun') { const r = dice(12); for (let i = 0; i < 230 * many; i++) { const tilt = (r() - 0.5) * 2.4, from = r() * TAU, rad = 0.036 * (0.94 + r() * 0.1), pts = [], outs = [], n = S + 5; for (let k = 0; k <= n; k++) { const a = from + (k / n) * 2.3, e = tilt * cos((k / n) * 1.6), o = [cos(a) * cos(e), sin(e) * 0.86, sin(a) * cos(e)], u = [o[0], o[1] * 0.9 - o[2] * 0.4, o[2] * 0.9 + o[1] * 0.4]; pts.push([tie[0] + u[0] * rad, tie[1] + 0.022 + u[1] * rad, tie[2] - 0.008 + u[2] * rad]); outs.push(unit(u)); } B.add(pts, outs, wide(0.011), i, 0.8 + r() * 0.32, 0.4); } }
  if (style === 'mohawk') { grow(1500, 15, ([turn, tilt, r1, r2, r3], i, p) => { const out = head.over(p)[1]; put(p, unit([out[0] * 0.35 + (r1 - 0.5) * 0.2, out[1] + 0.25, out[2] * 0.6 - 0.35]), { len: 0.1 * (0.8 + r3 * 0.35) * soft(2.1, 1.2, p[2] < 0 ? tilt : 0), down: 0.05, curl: 0.0001, lift: 0.002 }, 0.0105, i, 0.8 + r1 * 0.32); }, (turn, tilt) => abs(sin(turn) * sin(tilt)) < 0.15); }
  if (style === 'wild') grow(900, 19, ([turn, tilt, r1, r2, r3], i, p) => { const out = head.over(p)[1], c = combed(p, 0); put(p, unit(c.map((v, k) => v * 0.7 + out[k] * 0.75 + (([r1, r2, r3][k] - 0.5) * 0.5))), { len: 0.095 * (0.75 + r3 * 0.6), steps: S + 3, down: 0.1, lift: 0.009 + r2 * 0.014, curl: 0.9 + r1 * 0.9, turnBy: r2 * TAU }, 0.0085, i, 0.8 + r1 * 0.32); });
  if (style === 'coily' || style === 'fade') { // tight small coils, close together: a round cloud of them, or short on top and shorter at the sides
    const short = style === 'fade'; grow(short ? 2300 : 2100, 31, ([turn, tilt, r1, r2, r3], i, p) => { const out = head.over(p)[1], up = unit([out[0], out[1] + 0.1, out[2]]), side = unit(cross(up, [0.1, 1, 0.2])), fwd = cross(side, up), pts = [], outs = [], n = S + (short ? 5 : 11), top = soft(1.3, 0.75, tilt), high = short ? mix(0.0035, 0.021, top) * (0.85 + r3 * 0.3) : 0.043 + r3 * 0.013 - 0.012 * soft(0.5, 1.2, tilt) * soft(0, 0.05, p[2]), R0 = short ? mix(0.0022, 0.0042, top) : 0.0046 + r1 * 0.0016, a0 = r2 * TAU, dir = r1 < 0.5 ? 1 : -1; for (let k = 0; k <= n; k++) { const t = k / n, a = a0 + dir * t * TAU * (short ? 1.6 : 3.1), q = R0 * mix(0.7, 1, t); pts.push(p.map((c, j) => c + up[j] * high * t + (side[j] * cos(a) + fwd[j] * sin(a)) * q)); outs.push(unit(side.map((c, j) => c * cos(a) + fwd[j] * sin(a) + up[j] * 0.5))); } B.add(pts, outs, wide(short ? 0.0034 : 0.0044), i, 0.74 + r1 * 0.4, 0.6); });
  }
  if (style === 'locs' || style === 'box') { // ropes of hair, each from its own small square of scalp
    const plait = style === 'box'; roots(head, plait ? 84 : 66, 37).forEach(([turn, tilt, r1, r2, r3], i) => { const p = head.at(turn, tilt), part = p[0] < 0 ? -1 : 1, front = soft(0.02, 0.06, p[2]), away = [mix(p[0] * 6, part * 0.85, soft(-0.09, -0.03, p[2])), mix(-0.3, 0.12, front), mix(-0.5, -0.62, front)], [a, b] = fall(head, p, unit(away), { len: (plait ? 0.4 : 0.3) * (0.92 + r3 * 0.16), steps: S * 3 + 8, down: 0.42, lift: 0.006 + r2 * 0.013, aside: 0.003 + r2 * 0.013, wave: plait ? 0 : 0.12 }); B.rope(a, b, (plait ? 0.0058 : 0.0076) * (0.9 + r1 * 0.25), i, 0.74 + r1 * 0.5, plait); });
  }
  if (style === 'curly') grow(1000, 27, ([turn, tilt, r1, r2, r3], i, p) => { const out = head.over(p)[1], up = unit([out[0], out[1] + 0.12, out[2]]), side = unit(cross(up, [0.1, 1, 0.2])), fwd = cross(side, up), pts = [], outs = [], n = S + 8, R0 = 0.0085 + r1 * 0.003, a0 = r2 * TAU, high = 0.034 + r3 * 0.02, dir = r1 < 0.5 ? 1 : -1; for (let k = 0; k <= n; k++) { const t = k / n, a = a0 + dir * t * TAU * 1.9, q = R0 * mix(0.6, 1, t); pts.push(p.map((c, j) => c + up[j] * high * t + (side[j] * cos(a) + fwd[j] * sin(a)) * q)); outs.push(unit(side.map((c, j) => c * cos(a) + fwd[j] * sin(a) + up[j] * 0.4))); } B.add(pts, outs, wide(0.0062), i, 0.78 + r1 * 0.36, 0.5); });
  if (style === 'braids') {
    grow(1000, 23, ([turn, tilt, r1, r2], i, p) => { const s = p[0] < 0 ? -1 : 1, to = [s * 0.083, -0.052, -0.025], l = hypot(...p.map((v, k) => v - to[k])); put(p, unit([s * 0.8, -0.3, -0.2]), { len: l * 1.25 + 0.01, to, lift: 0.003 + r2 * 0.0065 }, 0.0095, i, 0.8 + r1 * 0.32, 0.6); });
    // three strands, over and under one another
    const r = dice(29); for (const s of [-1, 1]) for (let q = 0; q < 3; q++) for (let i = 0; i < 40 * many; i++) { const a = r() * TAU, w = Math.sqrt(r()) * 0.0078, tone = 0.8 + r() * 0.32, pts = [], outs = [], n = S * 4; for (let k = 0; k <= n; k++) { const t = k / n, y = -0.052 - t * 0.27, ph = t * TAU * 4.4 + (q / 3) * TAU, thin = mix(1, 0.45, t), cx = sin(ph) * 0.0085 * thin, cz = sin(ph * 2) * 0.0048 * thin, x0 = s * (0.085 + 0.012 * soft(0.3, 0.8, t)), z0 = -0.025 + 0.105 * soft(0.05, 0.6, t); pts.push([x0 + cx + cos(a) * w * thin, y, z0 + cz + sin(a) * w * thin]); outs.push(unit([cos(a) + cx * 40, 0, sin(a) + cz * 40])); } B.add(pts, outs, wide(0.0036), i, tone, 0.5); }
  }
  return B.geo();
});

// ── beards ── which places of the face have one, and how long
export const beardShape = (head, style, look) => once(`beard:${style}:${look}:${head.key}`, () => {
  const fine = look === 'fine', B = new Ribbons(fine ? byDetail(2.3, 1.15, 1) : byDetail(2.4, 1.9, 1.7)), r = dice(41), many = fine ? byDetail(0.14, 0.62, 0.85) : byDetail(0.14, 0.3, 0.4), { F } = head, smile = (x) => lipLine(F, abs(x)), S = byDetail(4, 7, 9), lipTop = (x) => smile(x) + 0.0062;
  if (['moustache', 'beard', 'long_beard'].includes(style)) for (let i = 0; i < 420 * many; i++) { const s = r() < 0.5 ? -1 : 1, x = r() ** 1.3 * 0.031, y = lipTop(x) + 0.0012 + r() * 0.011 * (1 - x * 18), p = head.facing(s * x, y), [a, b] = fall(head, p, unit([s * (0.12 + x * 32), -0.75, 0.25]), { len: 0.017 + r() * 0.01 + (style === 'moustache' ? 0.004 : 0), steps: S, down: 0.12, lift: 0.0018 + r() * 0.0025 }); B.add(a, b, 0.0032, i, 0.72 + r() * 0.5); }
  const goat = style === 'goatee', full = style === 'beard' || style === 'long_beard'; if (goat || full) for (let i = 0, n = (goat ? 700 : 3000) * many; i < n; i++) {
    const turn = (r() * 2 - 1) * (goat ? 0.27 : 1.42), at = abs(turn), k = r(), top = goat ? 2.24 : at < 0.36 ? 2.22 : at < 1 ? mix(2.12, 1.78, soft(0.36, 1, at)) : mix(1.78, 1.55, soft(1, 1.4, at)), low = at < 0.5 ? 2.92 : 2.6, tilt = mix(top, low, k), p = head.at(turn, tilt); if (abs(p[0]) < 0.031 && p[1] > smile(p[0]) - 0.0125 && p[2] > 0.05) continue; if (at > 1.25 && p[1] < -0.055) continue;
    const thin = soft(0, 0.12, k), chin = soft(1, 0.1, at), len = style === 'long_beard' ? mix(0.03, 0.17, chin ** 1.3) * (0.75 + r() * 0.35) : (goat ? 0.036 : mix(0.013, 0.031, chin)) * (0.8 + r() * 0.5), out = head.over(p)[1];
    const [a, b] = fall(head, p, unit([out[0] * 0.5 - p[0] * 2.5, -0.75, out[2] * 0.55]), { len: len * (0.45 + 0.55 * thin), steps: style === 'long_beard' ? S + 4 : S, over: style === 'long_beard' ? 0.001 + r() * 0.018 : 0, down: 0.3, lift: 0.002 + r() * mix(0.003, 0.011, chin) * thin }); B.add(a, b, style === 'long_beard' ? 0.0062 : 0.0042, i, 0.7 + r() * 0.5);
  }
  return B.geo();
});
