import * as THREE from 'three';
import { atNewDetail, byDetail } from '@/lib/detailSetting';
import { lipLine, lipEdges, mouthHalf } from './sculpt';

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
  // a sheet: strands side by side, joined into one smooth surface that is modelled into locks, each round across and ending in a point
  //   strands: [[points, ways out], …] · locks: how many · thick: how far it stands off · deep: how deep the grooves · point: how far the ends come together
  sheet(strands, { locks = 8, seed = 1, thick = 0.006, deep = 0.006, point = 0.8, ragged = 0.12, tone = 1, tail = 1 } = {}) {
    const r = dice(seed), N = strands.length, cuts = [0]; for (let i = 0; i < locks; i++) cuts.push(cuts[i] + 0.4 + r() * 1.3); const all = cuts[locks], own = Array.from({ length: locks }, () => [r(), r(), r()]), rows = strands[0][0].length, from = this.pos.length / 3, P = [];
    const at = strands.map((_, i) => { const u = (i / (N - 1)) * all; let k = 0; while (k < locks - 1 && u > cuts[k + 1]) k++; return [k, clamp((u - cuts[k]) / (cuts[k + 1] - cuts[k]))]; });
    const middle = Array.from({ length: locks }, (_, k) => { let best = 0, d = 9; at.forEach(([q, v], i) => { if (q === k && abs(v - 0.5) < d) { d = abs(v - 0.5); best = i; } }); return best; });
    const pick = (l, t) => { const x = clamp(t) * (rows - 1), i = min(rows - 2, x | 0), f = x - i; return l[i].map((v, k) => v + (l[i + 1][k] - v) * f); };
    strands.forEach(([pts, outs], i) => { const [k, v] = at[i], c = abs(v * 2 - 1), [a, b, e] = own[k], long = 1 - ragged * a - ragged * 1.1 * tail * c * c, round = Math.sqrt(max(0, 1 - c ** 2.6)), [cp] = strands[middle[k]]; let far = 0;
      for (let j = 0; j < rows; j++) { const t = j / (rows - 1), p = pick(pts, t * long), o = unit(pick(outs, t * long)), q = pick(cp, t * long), end = soft(0.62, 1, t) * point * tail, in1 = soft(0, 0.13, t), thin = 1 - soft(0.7, 1, t) * 0.92 * tail, lift = in1 * thin * (thick * (0.75 + 0.5 * b) + deep * round); const w = p.map((c0, m) => mix(c0, q[m], end) + o[m] * lift);
        P.push(w); if (j) far += hypot(...w.map((c0, m) => c0 - P[P.length - 2][m])); this.long.push(far); this.uv.push(k * 2 + v * 0.999 + 0.0005, t); const g = unit(pick(pts, min(1, t * long + 0.03)).map((c0, m) => c0 - pick(pts, max(0, t * long - 0.03))[m])); this.run.push(...g, tone * (0.85 + 0.27 * e)); } });
    const face = (a, b, c) => cross(P[b].map((v, k) => v - P[a][k]), P[c].map((v, k) => v - P[a][k])), nor = P.map(() => [0, 0, 0]), tris = [];
    for (let i = 0; i < N - 1; i++) for (let j = 0; j < rows - 1; j++) { const a = i * rows + j, b = a + rows; tris.push([a, b, a + 1], [b, b + 1, a + 1]); }
    let way = 0; for (let i = 1; i < N - 1; i += 3) { const j = rows >> 1, a = i * rows + j; way += dot(face(a, a + rows, a + 1), strands[i][1][j]) > 0 ? 1 : -1; }
    for (const t of tris) { if (way < 0) [t[1], t[2]] = [t[2], t[1]]; const n = face(...t); for (const v of t) for (let k = 0; k < 3; k++) nor[v][k] += n[k]; this.idx.push(t[0] + from, t[1] + from, t[2] + from); }
    P.forEach((p, i) => { this.pos.push(...p); this.nor.push(...unit(nor[i])); });
  }
  // a thick lock: full in the middle, flat at its back, and pointed · w: how wide · h: how thick
  lock(pts, outs, w, h, seed, tone = 1, { root = 0.35, tip = 0.02, full = 0.3, n = 12 } = {}) {
    const from = this.pos.length / 3, L = pts.length - 1; let far = 0;
    pts.forEach((p, i) => { const d = unit(pts[min(L, i + 1)].map((v, k) => v - pts[max(0, i - 1)][k])), side = unit(cross(d, outs[i])), o = cross(side, d), t = i / L, s = t < full ? mix(root, 1, soft(0, full, t)) : max(tip, (1 - ((t - full) / (1 - full)) ** 2.1)); if (i) far += hypot(...p.map((v, k) => v - pts[i - 1][k]));
      for (let q = 0; q <= n; q++) { const a = (q / n) * TAU, c = cos(a), e = sin(a), y = e > 0 ? e : e * 0.45, crease = 1 - 0.13 * Math.exp(-(((a - 1.95) / 0.2) ** 2)); this.pos.push(...p.map((v, k) => v + side[k] * c * w * 0.5 * s * crease + o[k] * y * h * s * crease)); this.nor.push(...unit(side.map((v, k) => v * c / w * 2 + (o[k] * e) / h))); this.uv.push(seed * 2 + (e > 0 ? 0.5 - c * 0.42 : c < 0 ? 0.97 : 0.03), t); this.run.push(...d, tone); this.long.push(far); } });
    for (let i = 0; i < L; i++) for (let q = 0; q < n; q++) { const a = from + i * (n + 1) + q, b = a + n + 1; this.idx.push(a, b, a + 1, b, b + 1, a + 1); }
  }
  // ends: how much of an end each place is, for the colour at the tips (short hairs at the edge of long hair have none)
  geo() { const g = new THREE.BufferGeometry(); let most = 0; for (const v of this.long) if (v > most) most = v; g.setAttribute('ends', new THREE.Float32BufferAttribute(this.long.map((v) => min(1, v / (most * 0.82 || 1))), 1)); g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.setAttribute('run', new THREE.Float32BufferAttribute(this.run, 4)); g.setIndex(this.idx); return g; }
}

// fine: how many hairs across a lock · solid: no gaps between them
export function hairMaterial(color, { fine = 9, solid = true, rough = 0.6, tip = null, sculpted = false } = {}) {
  const U = { hairTip: { value: new THREE.Color(tip || color) } }, mat = new THREE.MeshStandardMaterial({ color, roughness: sculpted ? 0.46 : rough, metalness: 0, side: THREE.DoubleSide, envMapIntensity: 0.55 }); mat.customProgramCacheKey = () => `hair${fine}${solid}${sculpted}`;
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 run; attribute float ends; varying float vEnds; varying vec4 vRun; varying vec2 vHair;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRun = vec4( normalize( normalMatrix * run.xyz ), run.w ); vHair = uv; vEnds = ends;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
uniform vec3 hairTip; varying float vEnds; varying vec4 vRun; varying vec2 vHair; float hairOf( float x, float s ) { return fract( sin( x * 91.7 + s * 47.3 ) * 4375.85 ); }`).replace('#include <color_fragment>', `#include <color_fragment>
float lock = floor( vHair.x * .5 ), over = fract( vHair.x * .5 ) * 2., hx = over * ${fine.toFixed(1)} + sin( vHair.y * 5. + lock ) * .35, hi = floor( hx ), one = hairOf( hi, lock ), in1 = abs( fract( hx ) - .5 ) * 2.;
${solid ? '' : 'if ( one * .75 + .3 < vHair.y - ( 1. - in1 ) * .22 || ( in1 > .8 && vHair.y > .3 + one * .3 ) ) discard;'}
${sculpted ? '' : 'if ( vHair.y > .84 + .17 * one - .12 * in1 * in1 ) discard;'} // (a lock ends in hairs, not in an edge)
diffuseColor.rgb = mix( diffuseColor.rgb, hairTip, smoothstep( .3, .95, vEnds ) ); ${sculpted ? `float ax = min( 1., fract( vHair.x * .5 ) * 2. ), edge = pow( abs( ax - .5 ) * 2., 5. ), wisp = sin( ax * 15. + lock * 2.4 + sin( vHair.y * 3.5 + lock ) ) * .5 + sin( ax * 37. + lock * 5.1 + vHair.y * 3. ) * .3; // modelled: one colour, darker in the grooves and where it grows, with a few soft streaks
diffuseColor.rgb *= vRun.w * ( 1. + .055 * wisp ) * ( .8 + .32 * smoothstep( 0., .75, vHair.y ) ) * mix( vec3( 1. ), vec3( .72, .65, .68 ), edge );` : `diffuseColor.rgb *= vRun.w * ( .86 + .26 * one ) * ( 1. - in1 * .2 ) * ( .74 + .26 * smoothstep( 0., .35, vHair.y ) ) * ( 1. + .1 * smoothstep( .3, .9, vHair.y ) ) * ( 1. - .15 * pow( abs( over / 2. - .5 ) * 2., 4. ) );`}`)
      // it shines in a band across the hairs, not in a spot
      .replace('#include <lights_physical_pars_fragment>', THREE.ShaderChunk.lights_physical_pars_fragment.replace('reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );', `
	vec3 ht = normalize( vRun.xyz ), hh = normalize( directLight.direction + geometryViewDir ); float hs = sqrt( max( 0., 1. - pow( dot( ht, hh ), 2. ) ) ), lit = saturate( dot( geometryNormal, directLight.direction ) * .65 + .35 );
	reflectedLight.directDiffuse += lit * directLight.color * BRDF_Lambert( material.diffuseColor ); reflectedLight.directSpecular *= .25;
	reflectedLight.directSpecular += lit * directLight.color * ( pow( hs, 80. ) * ${sculpted ? '.05' : '.07'} + pow( hs, 16. ) * ( material.diffuseColor * .42 + .02 ) );`));
  };
  return mat;
}

// Where hair grows on the scalp: how far down it goes, by the way round (0 the front, PI the back), as an angle from the top
const hairline = (turn) => { const a = abs(turn); return a < 0.95 ? mix(0.96, 1.22, (a / 0.95) ** 2.2) : a < 1.62 ? mix(1.22, 1.56, soft(0.95, 1.3, a)) : a < 1.9 ? mix(1.56, 1.38, soft(1.5, 1.66, a)) : mix(1.38, 2.12, soft(1.86, 2.4, a)); };
const CROWN = [0, 0.112, -0.052];

// The scalp under the hair, so that no skin shows between the locks
export const scalpShape = (head) => once(`scalp:${head.key}`, () => {
  const pos = [], idx = [], A = byDetail(36, 72, 96), B = byDetail(12, 24, 32); for (let j = 0; j <= B; j++) for (let i = 0; i < A; i++) { const turn = (i / A) * TAU - PI, tilt = (hairline(turn) - 0.02) * (j / B), p = head.at(turn, tilt), s = 1 + mix(0.022, 0.007, soft(0.7, 1, j / B)); pos.push(...p.map((v) => v * s)); }
  for (let j = 0; j < B; j++) for (let i = 0; i < A; i++) { const k = (i + 1) % A, a = j * A + i, b = j * A + k; idx.push(a, a + A, b, b, a + A, b + A); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
});

// One lock: from a place on the skin, a way to go and how it is pulled down; it never goes into the head, nor the neck and shoulders
function fall(head, start, go, { len, steps, down = 0.4, lift = 0.004, curl = 0, turnBy = 0, to = null, aside = 0, wave = 0, flick = 0, over: rest = 0, way = 0 }) {
  const pts = [], outs = [], ds = len / steps; let p = [...start], d = [...go];
  for (let i = 0; i <= steps; i++) {
    const [over, out] = head.over(p), t = i / steps, up = lift * soft(0, 0.22, t); if (over < up) p = p.map((v, k) => v + out[k] * (up - over));
    if (p[1] < -0.1) { const r = hypot(p[0], p[2] + 0.015), want = p[1] < -0.19 ? 0.085 + (-0.19 - p[1]) * 0.9 : 0.066; if (r < want && p[1] > -0.33) { p[0] *= want / r; p[2] = (p[2] + 0.015) * (want / r) - 0.015; } }
    if (rest && p[1] < -0.09) { const want = min(0.165, 0.078 + (-0.09 - p[1]) * 0.72) + rest - abs(p[0]) * 0.5; if (p[2] < want) p[2] += min(0.0085, want - p[2]); } // (it lies on the chest)
    if (aside && p[1] < 0.075 && p[2] > -0.01) { const s = way || (p[0] < 0 ? -1 : 1), want = 0.0815 * soft(0.075, 0.03, p[1]) * soft(-0.01, 0.02, p[2]) + aside; if (abs(p[0]) < want) p[0] += s * min(0.007, want - abs(p[0])); if (!way) p[2] -= soft(0.02, 0.09, p[2]) * soft(0.05, 0, p[1]) * 0.006; }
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

// ── modelled hair ── whole shapes of hair with grooves, and a few thick locks, as in an animated film
export const SCULPTED = new Set(['short', 'pixie', 'tucked', 'long', 'wavy', 'bob', 'ponytail', 'swept', 'bun', 'braids', 'curly', 'coily', 'wild']);
const bell2 = (q) => Math.exp(-((q / 0.32) ** 2));
function sculpted(head, style) {
  const B = new Ribbons(), D = byDetail(5, 9, 12), rows = byDetail(12, 24, 34), r = dice(17), MIDDLE = [0, -0.006, 0.006], dirOf = (p) => unit(p.map((v, k) => v - MIDDLE[k]));
  // along the head from one place to another, the shortest way, standing off it by `high(t)`
  const arc = (a, b, high, n = rows, bow = null) => { const u = dirOf(a), v = dirOf(b), w = Math.acos(clamp(dot(u, v), -1, 1)) || 1e-4, pts = [], outs = []; for (let i = 0; i <= n; i++) { const t = i / n; let d = unit(u.map((c, k) => (c * sin((1 - t) * w) + v[k] * sin(t * w)) / sin(w))); if (bow) d = unit(d.map((c, k) => c + bow[k] * sin(t * PI))); const p = head.at(Math.atan2(d[0], d[2]), Math.acos(clamp(d[1], -1, 1))), h = high(t); pts.push(p.map((c, k) => c + d[k] * h)); outs.push(d); } return [pts, outs]; };
  const loose = (turn, tilt, go, o, w, h, i, tone = 1, root = 0.2) => { const [a, b] = fall(head, head.at(turn, tilt), unit(go), { steps: rows, lift: 0.008, ...o }); B.lock(a, b, w, h, i, tone, { root }); };
  const side = (s, t0, t1, n) => Array.from({ length: n }, (_, i) => { const turn = s * mix(t0, t1, i / (n - 1)); return head.at(turn, hairline(turn) - 0.012); });

  // a lock laid in waves: it swings from side to side and in and out as it hangs, the more the further down, and its end curls up
  //   amp: how far it swings · turns: how many waves · from: where they begin (0–1) · curl: how far the end turns out (or in, below 0)
  const waved = ([pts, outs], { amp = 0.01, turns = 2, phase = 0, from = 0.3, curl = 0 }) => { const n = pts.length - 1; return [pts.map((p, i) => { const t = i / n, o = outs[i], d = unit(pts[min(n, i + 1)].map((v, k) => v - pts[max(0, i - 1)][k])), e = unit(cross(d, o)), k = amp * soft(from, from + 0.28, t), a = phase + max(0, t - from) / (1 - from) * turns * TAU, c = max(0, (t - 0.76) / 0.24) ** 2 * curl; return p.map((v, m) => v + e[m] * k * sin(a) + o[m] * (k * (0.5 + 0.5 * cos(a)) + c) + (m === 1 ? abs(c) * 0.55 : 0)); }), outs]; };

  // the part that hangs, from place n1 on, made to bend softly, with as many places again, evenly spread, and what is its outside turning evenly
  const tidy = (p, o, n1) => {
    const n = p.length, w = p.map((_, i) => 0.5 * soft(n1 + rows * 0.1, n1 + rows * 0.45, i)), times = Math.round((rows * rows) / 26), ease = (l) => l.map((v, i) => (w[i] ? v.map((c, m) => c * (1 - w[i]) + (l[max(0, i - 1)][m] + (i < n - 1 ? l[i + 1][m] : v[m])) * 0.5 * w[i]) : v)), end = p[n - 1], way = o.map((v, i) => { const q = p[i], out = unit([q[0], 0, q[2] + 0.015]), t = soft(-0.06, -0.16, q[1]); return unit(v.map((c, m) => mix(c, out[m], t))); }); o = way;
    for (let q = 0; q < times; q++) { p = ease(p); p[n - 1] = end; o = ease(o); }
    const far = [0]; for (let i = 1; i < n; i++) far.push(far[i - 1] + hypot(...p[i].map((v, k) => v - p[i - 1][k]))); const N = Math.round(n * 1.5), P = [], O = []; let i = 0;
    for (let q = 0; q <= N; q++) { const d = (far[n - 1] * q) / N; while (i < n - 2 && far[i + 1] < d) i++; const t = clamp((d - far[i]) / (far[i + 1] - far[i] || 1)); P.push(p[i].map((v, k) => mix(v, p[i + 1][k], t))); O.push(o[i].map((v, k) => mix(v, o[i + 1][k], t))); } return [P, O]; };

  if (style === 'long' || style === 'wavy' || style === 'bob') { // from a parting, a little to one side, down over both sides and the back
    const wavy = style === 'wavy', bob = style === 'bob', L = bob ? 0.232 : wavy ? 0.4 : 0.44, PART = 0.2, n1 = Math.round(rows * 0.8);
    // q: 0 beside the face, 1 down the middle of the back · high: how far it stands off the head · out: and off the cheek
    const way = (s, q, high, out, len, over = 0) => { const f = clamp(q / 0.6), g = clamp((q - 0.6) / 0.4), root = q < 0.6 ? head.at(PART * (1 - f * 0.5) - (s * over) / max(0.14, sin(mix(hairline(0.1), 0.06, f))), mix(hairline(0.1) - 0.02, 0.06, f)) : head.at(PI, mix(0.02, 0.5, g)), turn = mix(0.9, PI, q ** 0.85);
      const [a0, o0] = arc(root, head.at(s * turn, mix(1.16, 1.5, soft(0, 0.35, q))), (t) => high * (soft(0, 0.3, t) + 0.25 * sin(t * PI)) + 0.003, n1), last = a0[n1], d = last.map((v, k) => v - a0[n1 - 2][k]), [a1, o1] = fall(head, last, unit([d[0] * 0.6, d[1], d[2] * soft(0.1, 0.6, q) * 0.7 - 0.002 * (1 - q)]), { len, steps: rows, down: 0.6, lift: high + 0.003, aside: out * soft(0.02, 0.25, q) + 0.003, way: q < 0.8 ? s : 0 });
      // (where one goes over into the other it is evened out)
      let p = [...a0, ...a1.slice(1)], o = [...o0, ...o1.slice(1)]; const even = (l) => l.map((v, i) => { const k = 0.5 * soft(n1 - rows * 0.5, n1 - 2, i) * soft(n1 + rows * 0.75, n1 + rows * 0.4, i); return k && i && i < l.length - 1 ? v.map((c, m) => c * (1 - k) + (l[i - 1][m] + l[i + 1][m]) * 0.5 * k) : v; }); for (let i = 0; i < rows; i++) { p = even(p); o = even(o); } 
      // over the shoulders: before them or behind them, never through
      const fore = q < 0.36; p = p.map((c) => { const t = soft(-0.1, -0.21, c[1]); if (!t) return c; const most = fore ? 0.088 : 0.115 - 0.02 * soft(-0.2, -0.4, c[1]), z = fore ? 0.062 + 0.045 * soft(-0.18, -0.3, c[1]) : -0.088; return [mix(c[0], min(most, max(-most, c[0])), t), c[1], fore ? mix(c[2], max(c[2], z), t) : mix(c[2], min(c[2], z), t)]; });
      [p, o] = tidy(p, o, n1);
      return [p, o.map(unit)]; };
    const on = n1 / (n1 + rows);
    for (const s of [-1, 1]) {
      // what lies underneath, so that nothing shows between the locks
      const n = D * 12; B.sheet(Array.from({ length: n + 1 }, (_, i) => way(s, i / n, 0.007, 0.004, L - 0.13)), { locks: 7, seed: 12 + s, thick: 0.004, deep: 0.004, ragged: 0.12, point: 0.7, tone: 0.9 });
      // and over it the locks themselves, each from the parting to its end
      for (const layer of [0, 1]) { const many = layer ? 7 : 6; for (let i = 0; i < many; i++) { const q = layer ? i / (many - 1) : (i + 0.5) / many, j = r(), len = L - 0.12 + (j - 0.5) * (bob ? 0.015 : 0.05) - (layer ? 0.035 * (1 - q) : 0), g = way(s, q, layer ? 0.0135 : 0.009, layer ? 0.012 : 0.006, len, 0.05);
        B.lock(...waved(g, { amp: wavy ? 0.021 : bob ? 0.003 : 0.006, turns: wavy ? 2.1 : bob ? 0.5 : 1.05, phase: s * (0.9 + q * 1.3) + layer * 0.9 + (j - 0.5) * 0.7, from: on * 0.86, curl: bob ? -0.009 : wavy ? 0.012 : 0.008 }), (wavy ? 0.053 : bob ? 0.056 : 0.047) * (0.88 + 0.26 * r()), wavy ? 0.0155 : 0.0125, 20 + i + layer * 9 + (s > 0 ? 30 : 0), 0.92 + r() * 0.16, { root: 0.55, full: bob ? 0.62 : 0.42, tip: bob ? 0.12 : 0.03 }); } }
      // a thinner one that has come loose beside the face
      if (!bob) B.lock(...waved(way(s, 0.03, 0.015, 0.012, L * 0.5), { amp: 0.011, turns: 1.5, phase: s * 2, from: on * 0.8, curl: 0.016 }), 0.02, 0.008, 90 + s, 1.07, { root: 0.4, full: 0.45 });
    }
    return B.geo();
  }
  if (style === 'curly' || style === 'coily' || style === 'wild') { // thick curls, each from its own place: out from the head, and then down in a spiral
    const K = { curly: { n: 88, len: 0.112, R: 0.0125, turns: 2.7, w: 0.036, h: 0.3, out: 0.02, down: 0.8 }, coily: { n: 190, len: 0.05, R: 0.0085, turns: 1.9, w: 0.024, h: 0.36, out: 0.05, down: 0.02 }, wild: { n: 84, len: 0.088, R: 0.005, turns: 0.75, w: 0.034, out: 0.012, down: 0.34 } }[style], steps = style === 'wild' ? byDetail(9, 18, 26) : style === 'coily' ? byDetail(12, 20, 30) : byDetail(18, 32, 44), under = D * 14;
    B.sheet(Array.from({ length: under + 1 }, (_, i) => { const turn = -PI + (i / under) * TAU; return arc(head.at(PI, 0.3), head.at(turn, hairline(turn) - 0.03), (t) => 0.003 + (style === 'coily' ? 0.018 : 0.008) * sin(min(1, t * 1.1) * PI * 0.8)); }), { locks: 24, seed: 8, thick: 0.004, deep: 0.004, point: 0.2, ragged: 0, tail: 0.2, tone: 0.7 });
    roots(head, K.n, 31, (turn, tilt) => tilt < hairline(turn) - 0.01).forEach(([turn, tilt, r1, r2, r3], i) => { const p0 = head.at(turn, tilt), out = head.over(p0)[1], face = soft(0.03, 0.08, p0[2]), len = K.len * (0.82 + 0.36 * r3) * (1 - (style === 'wild' ? 0.15 : 0.42) * face), a0 = r2 * TAU, hand = r1 < 0.5 ? 1 : -1, pts = [], outs = []; let e = null, p = [...p0]; const c0 = combed(p0, 0.6); let d = unit(style === 'wild' ? c0.map((v, m) => v * 0.75 + out[m] * 0.62 + ([r1, r2, r3][m] - 0.5) * 0.55) : [out[0] + (p0[0] < 0 ? -0.15 : 0.15), out[1] + 0.12 - face * 0.3, out[2]]); const ds = len / steps;
      for (let k = 0; k <= steps; k++) { const t = k / steps, was = e || cross(d, abs(d[1]) > 0.93 ? [0, 0, 1] : [0, 1, 0]), off = dot(was, d); e = unit(was.map((v, m) => v - d[m] * off)); const f = cross(e, d), R = K.R * (0.85 + 0.35 * r1) * soft(0, 0.2, t) * (1 + 0.15 * soft(0.7, 1, t)), a = a0 + hand * t * TAU * K.turns, o = e.map((v, m) => v * cos(a) + f[m] * sin(a)); pts.push(p.map((v, m) => v + o[m] * R)); outs.push(unit(o.map((v, m) => v + out[m] * 0.4))); p = p.map((v, m) => v + d[m] * ds); if (t > K.out / K.len * 0.7) d = unit([d[0], d[1] - K.down * (18 / steps) * 0.42, d[2]]); const [h, o2] = head.over(p); if (h < 0.017) p = p.map((v, m) => v + o2[m] * (0.017 - h)); }
      B.lock(pts, outs, K.w * (0.85 + 0.3 * r3), K.w * (K.h || 0.48), i, 0.84 + r1 * 0.3, { root: 0.4, full: 0.3, tip: style === 'wild' ? 0.03 : 0.12, n: style === 'wild' ? 12 : 9 }); });
    return B.geo();
  }
  if (style === 'braids') {
    for (const s of [-1, 1]) { const to = [s * 0.087, -0.055, -0.026], a = Array.from({ length: D * 5 }, (_, i, q = i / (D * 5 - 1)) => q < 0.72 ? head.at(s * 0.012, mix(hairline(0) - 0.01, -0.35, q / 0.72)) : head.at(s * mix(PI, PI - 0.02, (q - 0.72) / 0.28), mix(0.35, 1.95, (q - 0.72) / 0.28))), high = (t) => 0.004 + 0.008 * sin(min(1, t * 1.15) * PI) ** 0.7;
      B.sheet(a.map((p) => arc(p, to, high)), { locks: 6, seed: 21 + s, thick: 0.003, deep: 0.0055, point: 0, ragged: 0, tail: 0 }); B.sheet(side(s, 0.02, 2.2, D * 4).map((p) => arc(p, to, (t) => 0.002 + 0.004 * sin(t * PI))), { locks: 4, seed: 31 + s, thick: 0.002, deep: 0.004, point: 0, ragged: 0, tail: 0, tone: 0.92 });
      for (let i = 0; i < 7; i++) { const q = (i + 0.3) / 6.6, from = q < 0.6 ? head.at(s * 0.02, mix(hairline(0) - 0.03, -0.2, q / 0.6)) : head.at(s * (PI - 0.03), mix(0.2, 1.5, (q - 0.6) / 0.4)); B.lock(...arc(from, to, (t) => 0.007 + 0.009 * sin(min(1, t * 1.1) * PI) ** 0.7), 0.034 * (0.9 + 0.25 * r()), 0.0085, 40 + i + s * 8, 0.94 + r() * 0.14, { root: 0.6, full: 0.4, tip: 0.3 }); }
      for (let q = 0; q < 3; q++) { const pts = [], outs = [], n = rows * 3; for (let k = 0; k <= n; k++) { const t = k / n, y = -0.05 - t * 0.27, ph = t * TAU * 3.6 + (q / 3) * TAU, thin = mix(1, 0.55, t), x0 = s * (0.087 + 0.012 * soft(0.3, 0.8, t)), z0 = -0.026 + 0.105 * soft(0.05, 0.6, t); pts.push([x0 + sin(ph) * 0.0095 * thin, y, z0 + sin(ph * 2) * 0.0055 * thin]); outs.push(unit([sin(ph) * 0.4 + s * 0.3, 0, 1])); } B.lock(pts, outs, 0.0185, 0.0088, 90 + q + s * 5, 0.94 + q * 0.06, { root: 0.8, tip: 0.25, full: 0.12 }); } }
    return B.geo();
  }
  const tie = { ponytail: [0, 0.045, -0.128], swept: [0, 0.01, -0.124], bun: [0, 0.085, -0.108] }[style];
  if (tie) { // drawn back from all round the face to one knot
    const PART = { ponytail: 0.06, swept: 0.62, bun: 0.34 }[style], puff = { ponytail: 0.007, swept: 0.014, bun: 0.009 }[style], T = dirOf(tie), on = (d, h) => { const p = head.at(Math.atan2(d[0], d[2]), Math.acos(clamp(d[1], -1, 1))); return p.map((c, k) => c + d[k] * h); };
    // from the parting, down over the temple, and back to the knot
    for (const s of [-1, 1]) { const n = D * 12, out = []; for (let i = 0; i <= n; i++) { const q = i / n, front = 1 - soft(0, 0.7, q), root = dirOf(head.at(PART * (1 - q * 0.6), mix(hairline(PART) - 0.03, -0.34, q))), over = dirOf(head.at(s * mix(1.12, 1.8, q ** 0.7), mix(1.5, 0.62, q ** 0.8))), pts = [], outs = [];
        for (let k = 0; k <= rows; k++) { const t = k / rows, d = unit(root.map((c, m) => c * (1 - t) ** 2 + over[m] * 4.5 * t * (1 - t) + T[m] * t * t)), h = 0.004 + (0.005 + puff * front * soft(0, 0.35, q)) * sin(min(1, t * 1.5) * PI) ** 0.7 * soft(1, 0.3, t) + 0.003; pts.push(on(d, h)); outs.push(d); } out.push([pts, outs]); }
      B.sheet(out, { locks: 6, seed: 7 + s, thick: 0.003, deep: 0.0065, point: 0, ragged: 0, tail: 0 }); }
    // and up from the neck and behind the ears
    { const n = D * 10, W = 1.95, out = Array.from({ length: n + 1 }, (_, i) => { const turn = PI + mix(-W, W, i / n), a = PI - abs(turn - PI); return arc(head.at(turn, a < 1.9 ? mix(1.42, 1.62, soft(1.2, 1.9, a)) : mix(1.62, 2.1, soft(1.9, 2.5, a))), tie, (t) => 0.003 + 0.007 * sin(min(1, t * 1.2) * PI * 0.8)); }); B.sheet(out, { locks: 8, seed: 19, thick: 0.002, deep: 0.005, point: 0, ragged: 0, tail: 0, tone: 0.92 }); }
    { const n = D * 9; B.sheet(Array.from({ length: n + 1 }, (_, i) => { const u = (i / n) * 2 - 1; return arc(head.at((u < 0 ? -1 : 1) * 1.75, abs(u) * 0.95), tie, (t) => 0.005 + puff * 0.75 * sin(min(1, t * 1.15) * PI) ** 0.7 * soft(1, 0.5, t)); }), { locks: 8, seed: 51, thick: 0.003, deep: 0.006, point: 0, ragged: 0, tail: 0 }); }
    // thicker locks swept over them, from the parting to the knot
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const q = i / 4.4, j = r(), root = dirOf(head.at(PART * (1 - q * 0.6) + s * 0.03, mix(hairline(PART) - 0.05, 0.05, q))), over = dirOf(head.at(s * mix(1.0, 1.75, q ** 0.7), mix(1.36, 0.72, q))), pts = [], outs = []; for (let k = 0; k <= rows; k++) { const t = k / rows, d = unit(root.map((c, m) => c * (1 - t) ** 2 + over[m] * (4.1 + j * 0.5) * t * (1 - t) + T[m] * t * t)); pts.push(on(d, 0.006 + (puff * 1.05 + 0.005 * j) * sin(min(1, t * 1.25) * PI) ** 0.7 * soft(1, 0.4, t))); outs.push(d); } B.lock(pts, outs, 0.034 * (0.9 + 0.3 * r()), 0.0085, 70 + i + (s > 0 ? 10 : 0), 0.95 + r() * 0.14, { root: 0.45, full: 0.4, tip: 0.3 }); }
    // and what has come loose before the ears
    for (const s of [-1, 1]) { const strand = (turn, tilt, go, len, w, i, turns, ph) => B.lock(...waved(fall(head, head.at(s * turn, tilt), unit(go), { len, steps: rows, down: 0.5, lift: 0.007, aside: 0.004 }), { amp: 0.0085, turns, phase: s * ph, from: 0.18, curl: 0.012 }), w, w * 0.42, i + s, 1.05, { root: 0.3, full: 0.4 });
      strand(1.0, 1.1, [s * 0.5, -0.55, 0.3], style === 'ponytail' ? 0.12 : 0.175, 0.017, 60, 1.35, 0.6); if (style !== 'ponytail') strand(1.08, 1.12, [s * 0.6, -0.5, 0.05], 0.13, 0.012, 64, 1.2, 2.2); }
    if (style === 'bun') { for (let i = 0; i < 9; i++) { const pts = [], outs = [], e0 = mix(-1, 1, i / 8), n2 = rows; for (let k = 0; k <= n2; k++) { const a = i * 2.1 + (k / n2) * 3.6, e = e0 * 0.95 + 0.25 * sin((k / n2) * PI), o = [cos(a) * cos(e), sin(e) * 0.88, sin(a) * cos(e)], u = [o[0], o[1] * 0.9 - o[2] * 0.4, o[2] * 0.9 + o[1] * 0.4]; pts.push([tie[0] + u[0] * 0.034, tie[1] + 0.022 + u[1] * 0.034, tie[2] - 0.008 + u[2] * 0.034]); outs.push(unit(u)); } B.lock(pts, outs, 0.023, 0.0085, 40 + i, 0.92 + r() * 0.16, { root: 0.4, tip: 0.1, full: 0.4 }); } return B.geo(); }
    const LEN = 0.33; for (let i = 0; i < 13; i++) { const a = i * 2.4, q = i ? 0.0125 * Math.sqrt(i / 12) : 0, len = LEN * (0.72 + r() * 0.32), pts = [], outs = [], n2 = rows + 10; for (let k = 0; k <= n2; k++) { const t = k / n2, fat = 1 + 2.1 * sin(min(1, t * 1.12) * PI) ** 0.9, x = cos(a) * q * fat, z = sin(a) * q * fat; pts.push([x, tie[1] + 0.006 + 0.012 * sin(min(1, t * 6) * PI) - len * t ** 1.12, tie[2] - 0.004 - 0.056 * sin(min(1, t * 1.5) * PI * 0.62) + z + 0.02 * t * t]); outs.push(unit([cos(a) + 0.001, 0.15, sin(a) - 0.35])); } B.lock(...waved([pts, outs], { amp: 0.0125, turns: 1.5, phase: 0.5 + (r() - 0.5) * 0.9 + sin(a) * 0.4, from: 0.12, curl: 0.014 }), 0.036, 0.0145, 20 + i, 0.9 + r() * 0.2, { root: 0.35, full: 0.35 }); }
    for (let i = 0; i < 2; i++) { const pts = [], outs = []; for (let k = 0; k <= rows; k++) { const a = (k / rows) * TAU, u = [cos(a), sin(a), 0]; pts.push([u[0] * 0.013, tie[1] + 0.004 + u[1] * 0.013, tie[2] - 0.008 - i * 0.004]); outs.push(u); } B.lock(pts, outs, 0.009, 0.004, 55 + i, 0.8, { root: 1, tip: 1, full: 0.5 }); }
    return B.geo();
  }
  // short: close at the sides and the back, longer on top, brushed over to one side
  const flat = style === 'tucked', long = style === 'pixie' ? 1.25 : 1, whorl = head.at(PI, 0.42), n = D * 15;
  B.sheet(Array.from({ length: n + 1 }, (_, i) => { const turn = -PI + (i / n) * TAU, end = head.at(turn, hairline(turn) + (abs(turn) > 0.9 ? 0.05 : -0.02)), f = soft(-0.02, 0.06, end[2]); return arc(whorl, end, (t) => 0.004 + (0.012 + 0.006 * f) * sin(min(1, t * 1.2) * PI * 0.75) * (flat ? 0.3 : 1)); }), { locks: 19, seed: 3, thick: 0.004, deep: flat ? 0.003 : 0.0065, point: 0.6, ragged: 0.1 });
  for (let i = 0; i < 13; i++) { const u = i / 6 - 1, turn = PI + u * 1.05, j = r(); B.lock(...fall(head, head.at(turn, hairline(turn) - 0.34 - 0.05 * j), unit([-u * 0.25 * (j - 0.2), -1, 0]), { len: 0.05 + 0.034 * j, steps: rows, down: 0.4, lift: flat ? 0.003 : 0.006 }), 0.03 + 0.016 * r(), flat ? 0.004 : 0.0075, 80 + i, 0.86 + 0.16 * r(), { root: 0.5, full: 0.4 }); }
  for (const s of [-1, 1]) for (let i = 0; i < 2; i++) B.lock(...fall(head, head.at(s * (1.2 + i * 0.12), 1.24), unit([0, -1, 0.05 - i * 0.25]), { len: 0.05 - i * 0.008, steps: rows, down: 0.4, lift: 0.0035 }), 0.021, 0.005, 95 + i, 0.9, { root: 0.5, full: 0.35 });
  if (!flat) { // from a parting at one side: thick locks over the top and across to the other, and down on this side
    const PART = -0.62, pixie = style === 'pixie', part = (q) => head.at(mix(PART, -1.9, q ** 1.6), mix(hairline(PART) - 0.02, 0.36, soft(0, 1, q)));
    const sweep = (q, turn, high, over, w, h, i) => { const front = bell2(q), a = abs(turn), end = head.at(turn, hairline(turn) - (a > 2 ? 0.16 : mix(-0.0, 0.1, soft(0.9, 1.3, a))) + over), j = r(); const [p, o] = arc(part(q * 0.92), end, (t) => 0.007 + high * (0.85 + 0.3 * j) * sin(min(1, t * 1.05) * PI * 0.88) ** 0.7, rows, [0, 0.2 * front, 0]); B.lock(...waved([p, o], { amp: 0.0045, turns: 0.8, phase: j * 3, from: 0.25, curl: 0.011 + 0.007 * j }), w * (0.86 + 0.3 * r()), h, i, 0.9 + r() * 0.2, { root: 0.5, full: 0.38, tip: 0.03 }); };
    for (let i = 0; i < 11; i++) { const q = i / 10; sweep(q, mix(-0.2, PI + 0.2, q), 0.011, 0, 0.044, 0.0135, 10 + i); }
    for (let i = 0; i < 8; i++) { const q = (i + 0.4) / 9; sweep(q, mix(-0.12, 2.5, q), 0.021, pixie ? 0.03 : -0.1 - 0.05 * r(), 0.04, 0.0145, 30 + i); }
    for (let i = 0; i < 6; i++) { const q = i / 5; sweep(q, mix(-0.95, -PI, q), 0.007, -0.05, 0.036, 0.0105, 50 + i); }
    if (pixie) for (let i = 0; i < 4; i++) { const q = i / 3, turn = mix(PART + 0.08, 0.2, q); B.lock(...waved(fall(head, head.at(turn, hairline(turn) - 0.2 - 0.05 * r()), unit([0.95, 0.12, 0.3]), { len: 0.082 + 0.012 * r(), steps: rows, down: 0.3, lift: 0.016 }), { amp: 0.004, turns: 0.7, from: 0.2, curl: 0.01 }), 0.03, 0.0115, 60 + i, 0.98 + r() * 0.1, { root: 0.3 }); }
  }
  return B.geo();
}

// → what is worn on the head, but for the parts that hang from a knot (see below)
export const hairShape = (head, style, look) => once(`hair:${style}:${look}:${head.key}`, () => {
  if (look !== 'fine' && SCULPTED.has(style)) return sculpted(head, style);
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
// a modelled beard: one shape from ear to ear with grooves down it, and a moustache of two sweeps
function beard(head, style) {
  const B = new Ribbons(), D = byDetail(5, 8, 10), rows = byDetail(10, 18, 24), { F } = head, goat = style === 'goatee', long = style === 'long_beard', smile = (x) => lipLine(F, abs(x)), C = [0, -0.006, 0.006], tiltOf = (x, y) => { const [, , z] = head.facing(x, y); return [Math.atan2(x, z - C[2]), Math.acos(clamp((y - C[1]) / hypot(x, y - C[1], z - C[2]), -1, 1))]; };
  if (goat || style === 'beard' || long) { const n = D * (goat ? 8 : 20), W = goat ? 0.3 : 1.5, under = tiltOf(0, smile(0) - lipEdges(F, 0)[1] - (goat ? 0.0075 : 0.005))[1], side = tiltOf(mouthHalf(F) + 0.007, smile(mouthHalf(F)) + 0.004), out = []; for (let i = 0; i <= n; i++) { const turn = mix(-W, W, i / n), a = abs(turn), near = side[0];
      const top = goat ? under : a < near ? mix(under, side[1], soft(near * 0.62, near, a)) : mix(side[1], 1.62, soft(near, 1.5, a) ** 0.8), low = goat ? 2.62 : a < 0.5 ? 2.72 : mix(2.72, 1.98, soft(0.5, 1.5, a)), chin = soft(1.25, 0.1, a), thin = soft(W + 0.02, W - (goat ? 0.12 : 0.35), a), hang = (goat ? 0.03 : long ? 0.16 : 0.036) * chin ** 1.2 * (goat ? soft(0.34, 0.05, a) * 0.6 + 0.4 : 1), k = Math.round(rows * 0.55), pts = [], outs = [];
      for (let j = 0; j <= k; j++) { const t = j / k, p = head.at(turn, mix(top, low, t * (hang > 0.004 ? 0.72 : 1))), o = unit(p.map((v, q) => v - C[q])), h = (0.001 + (goat ? 0.007 : 0.0095) * soft(0, 0.55, t)) * thin * (1 - (hang > 0.004 ? 0 : 0.7 * soft(0.6, 1, t))); pts.push(p.map((v, q) => v + o[q] * h)); outs.push(o); }
      const e = pts[k]; for (let j = 1; j <= rows - k; j++) { const t = j / (rows - k), h = max(hang, 0.002) * t; pts.push([e[0] * (1 - 0.35 * t * chin) , e[1] - h, e[2] - (long ? 0.012 * Math.sin(t * PI) - 0.02 * t : 0.006 * t * t)]); outs.push(unit([outs[k][0], outs[k][1] * (1 - t), outs[k][2] + 0.2])); } out.push([pts, outs]); }
    B.sheet(out, { locks: goat ? 5 : 13, seed: 12, thick: 0.0015, deep: 0.0045, point: 0.6, ragged: 0.16, tail: 0.85 }); }
  if (['moustache', 'beard', 'long_beard'].includes(style)) for (const s of [-1, 1]) for (let q = 0; q < 3; q++) { const pts = [], outs = [], w = mouthHalf(F) + (style === 'moustache' ? 0.011 : 0.006) - q * 0.003; for (let j = 0; j <= rows; j++) { const t = j / rows, x = mix(0.0015, w, t), y = smile(min(x, mouthHalf(F))) + lipEdges(F, x)[0] + mix(0.0068 - q * 0.0026, 0.002 - q * 0.002, t) - 0.009 * t ** 2.5 + (style === 'moustache' ? 0.004 * soft(0.75, 1, t) : 0), p = head.facing(s * x, y); pts.push([p[0], p[1], p[2] + 0.0015]); outs.push(unit([s * x * 9, 0.15, 1])); } B.lock(pts, outs, 0.0088, 0.0062, 60 + q + s * 4, 0.94 + q * 0.05, { root: 0.6, full: 0.3 }); }
  return B.geo();
}
export const beardShape = (head, style, look) => once(`beard:${style}:${look}:${head.key}`, () => {
  if (look !== 'fine') return beard(head, style);
  const fine = look === 'fine', B = new Ribbons(fine ? byDetail(2.3, 1.15, 1) : byDetail(2.4, 1.9, 1.7)), r = dice(41), many = fine ? byDetail(0.14, 0.62, 0.85) : byDetail(0.14, 0.3, 0.4), { F } = head, smile = (x) => lipLine(F, abs(x)), S = byDetail(4, 7, 9), lipTop = (x) => smile(x) + 0.0062;
  if (['moustache', 'beard', 'long_beard'].includes(style)) for (let i = 0; i < 420 * many; i++) { const s = r() < 0.5 ? -1 : 1, x = r() ** 1.3 * 0.031, y = lipTop(x) + 0.0012 + r() * 0.011 * (1 - x * 18), p = head.facing(s * x, y), [a, b] = fall(head, p, unit([s * (0.12 + x * 32), -0.75, 0.25]), { len: 0.017 + r() * 0.01 + (style === 'moustache' ? 0.004 : 0), steps: S, down: 0.12, lift: 0.0018 + r() * 0.0025 }); B.add(a, b, 0.0032, i, 0.72 + r() * 0.5); }
  const goat = style === 'goatee', full = style === 'beard' || style === 'long_beard'; if (goat || full) for (let i = 0, n = (goat ? 700 : 3000) * many; i < n; i++) {
    const turn = (r() * 2 - 1) * (goat ? 0.27 : 1.42), at = abs(turn), k = r(), top = goat ? 2.24 : at < 0.36 ? 2.22 : at < 1 ? mix(2.12, 1.78, soft(0.36, 1, at)) : mix(1.78, 1.55, soft(1, 1.4, at)), low = at < 0.5 ? 2.92 : 2.6, tilt = mix(top, low, k), p = head.at(turn, tilt); if (abs(p[0]) < 0.031 && p[1] > smile(p[0]) - 0.0125 && p[2] > 0.05) continue; if (at > 1.25 && p[1] < -0.055) continue;
    const thin = soft(0, 0.12, k), chin = soft(1, 0.1, at), len = style === 'long_beard' ? mix(0.03, 0.17, chin ** 1.3) * (0.75 + r() * 0.35) : (goat ? 0.036 : mix(0.013, 0.031, chin)) * (0.8 + r() * 0.5), out = head.over(p)[1];
    const [a, b] = fall(head, p, unit([out[0] * 0.5 - p[0] * 2.5, -0.75, out[2] * 0.55]), { len: len * (0.45 + 0.55 * thin), steps: style === 'long_beard' ? S + 4 : S, over: style === 'long_beard' ? 0.001 + r() * 0.018 : 0, down: 0.3, lift: 0.002 + r() * mix(0.003, 0.011, chin) * thin }); B.add(a, b, style === 'long_beard' ? 0.0062 : 0.0042, i, 0.7 + r() * 0.5);
  }
  return B.geo();
});
