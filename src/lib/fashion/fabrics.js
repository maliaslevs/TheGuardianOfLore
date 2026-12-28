import * as THREE from 'three';

// What clothes are cut from. Every cloth is a small square that repeats, worked out here (no picture files): how high its
// threads stand gives the light something to catch. Places on a garment are in metres, so a thread is as thick on every size.
const { sin, cos, abs, floor, PI, hypot, min, max, sqrt } = Math, TAU = PI * 2;
const rand = (n) => { let s = (n * 48271 + 11) % 2147483647; return () => { s = (s * 48271) % 2147483647; return s / 2147483647; }; };
// smooth noise that repeats after n cells
const noise = (n, seed) => { const r = rand(seed), g = Float32Array.from({ length: n * n }, r), f = (t) => t * t * (3 - 2 * t); return (u, v) => { const x = (u - floor(u)) * n, y = (v - floor(v)) * n, i = floor(x) % n, j = floor(y) % n, a = f(x - floor(x)), b = f(y - floor(y)), I = (i + 1) % n, J = (j + 1) % n; return (g[j * n + i] * (1 - a) + g[j * n + I] * a) * (1 - b) + (g[J * n + i] * (1 - a) + g[J * n + I] * a) * b; }; };

// size: how wide the square is (m) · bump: how strongly it catches the light · high(u, v): 0 to 1
const cloth = {
  linen: () => { const N = 40, k = noise(20, 3), r = rand(5), wa = Array.from({ length: N }, () => 0.62 + 0.5 * r()), we = Array.from({ length: N }, () => 0.62 + 0.5 * r()); return (u, v) => { const x = u * N, y = v * N, i = floor(x) % N, j = floor(y) % N, a = sin((x % 1) * PI) ** 0.7 * wa[i], b = sin((y % 1) * PI) ** 0.7 * we[j]; return ((i + j) % 2 ? a * 0.95 + b * 0.25 : b * 0.95 + a * 0.25) * (0.82 + 0.3 * k(u, v)); }; },
  wool: () => { const N = 32, k = noise(64, 7), q = noise(16, 8); return (u, v) => { const t = (u * N + v * N) % 1, s = (v * N * 2) % 1; return 0.55 * sin(t * PI) + 0.12 * sin(s * PI) + 0.5 * k(u, v) + 0.2 * q(u, v); }; },
  cotton: () => { const N = 64, k = noise(64, 41); return (u, v) => 0.5 + 0.22 * sin(u * N * TAU) * sin(v * N * TAU) + 0.12 * k(u, v); },
  denim: () => { const N = 40, k = noise(80, 42); return (u, v) => 0.5 + 0.4 * sin((u * N + v * N) * TAU) * (0.75 + 0.5 * k(u, v)); }, // (twill: its ribs run aslant)
  knit: () => { const N = 14; return (u, v) => { const x = (u * N) % 1, s = abs(x - 0.5) * 2, y = (v * N * 1.4 + s * 0.55) % 1; return (1 - s * s * 0.75) * (0.45 + 0.55 * sin(y * PI) ** 0.7); }; }, // (columns of little v's)
  velvet: () => { const k = noise(128, 9), q = noise(12, 10); return (u, v) => 0.6 * k(u, v) + 0.4 * q(u, v); },
  silk: () => { const k = noise(8, 12), N = 96; return (u, v) => 0.12 * sin(v * N * TAU) + 0.5 * k(u, v * 3); },
  leather: () => { const N = 26, r = rand(21), c = Array.from({ length: N * N }, () => [r(), r()]), q = noise(10, 22); return (u, v) => { const x = u * N, y = v * N; let a = 9, b = 9; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const X = floor(x) + i, Y = floor(y) + j, p = c[((Y + N) % N) * N + ((X + N) % N)], d = hypot(X + p[0] - x, Y + p[1] - y); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return min(1, (b - a) * 2.4) * 0.8 + 0.3 * q(u, v); }; },
};
export const FABRICS = {
  cotton: { label: 'Cotton', size: 0.05, bump: 0.1, rough: 0.92, sheen: 0.2, soft: 0.85, mottle: 0.01, spec: 0.2, thread: 0.004, creased: 0.03 },
  denim: { label: 'Denim', size: 0.05, bump: 0.38, rough: 0.9, sheen: 0.1, soft: 0.9, mottle: 0.05, spec: 0.18, thread: 0.03, creased: 0.05 },
  knit: { label: 'Knit', size: 0.1, bump: 0.6, rough: 1, sheen: 0.4, soft: 0.85, mottle: 0.02, spec: 0.1, thread: 0, creased: 0 },
  linen: { label: 'Linen', size: 0.062, bump: 0.22, rough: 0.9, sheen: 0.3, soft: 0.8, mottle: 0.015, spec: 0.22, thread: 0.012, creased: 0.05 },
  wool: { label: 'Wool', size: 0.06, bump: 0.4, rough: 0.95, sheen: 0.45, soft: 0.8, mottle: 0.03, spec: 0.14, thread: 0.02, creased: 0.04 },
  velvet: { label: 'Velvet', size: 0.09, bump: 0.15, rough: 0.95, sheen: 0.8, soft: 0.42, glow: 1.0, mottle: 0.04, spec: 0.12, thread: 0, creased: 0.03, nap: 0.08 },
  silk: { label: 'Silk', size: 0.12, bump: 0.05, rough: 0.4, sheen: 0.4, soft: 0.35, mottle: 0.01, spec: 0.55, thread: 0.005, creased: 0.03 },
  leather: { label: 'Leather', size: 0.075, bump: 0.28, rough: 0.55, mottle: 0.07, thread: 0, creased: 0.1 },
};

const texture = (n, paint, srgb) => { const c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'); paint(x, n); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.userData = { kept: true }; return t; };
// heights → which way the surface leans; the height itself goes along in the last channel's place (blue is always near full)
function leaning(n, high, k) {
  const H = new Float32Array(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) H[j * n + i] = high(i / n, j / n); const at = (i, j) => H[((j + n) % n) * n + ((i + n) % n)];
  return texture(n, (x) => { const d = x.createImageData(n, n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = (at(i - 1, j) - at(i + 1, j)) * k, b = (at(i, j + 1) - at(i, j - 1)) * k, l = 1 / sqrt(a * a + b * b + 1), q = (j * n + i) * 4; d.data[q] = (a * l * 0.5 + 0.5) * 255; d.data[q + 1] = (b * l * 0.5 + 0.5) * 255; d.data[q + 2] = (l * 0.5 + 0.5) * 255; d.data[q + 3] = 255; } x.putImageData(d, 0, 0); });
}
// how cloth lies that has been worn: soft ridges that run into each other, with a sharp fold here and there. The height alone, for the light to be worked out from
const creases = () => once('creases', () => texture(512, (x, n) => { const a = noise(4, 31), b = noise(7, 32), c = noise(5, 33), e = noise(13, 34), d = x.createImageData(n, n), ridge = (v) => 1 - abs(2 * v - 1); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const u = i / n, v = j / n, p = (a(u, v) - 0.5) * 0.34, q = (c(u, v) - 0.5) * 0.34, h = 0.62 * ridge(b(u + p, v + q)) ** 1.5 + 0.3 * ridge(c(u + q * 0.7 + 0.3, v - p)) ** 2 + 0.08 * ridge(e(u - q, v + p)) ** 1.5; d.data.fill(max(0, min(1, h)) * 255, (j * n + i) * 4, (j * n + i) * 4 + 3); d.data[(j * n + i) * 4 + 3] = 255; } x.putImageData(d, 0, 0); }));
const made = new Map(), once = (k, f) => { if (!made.has(k)) made.set(k, f()); return made.get(k); };
export const weaveOf = (id) => once(`w${id}`, () => { const t = leaning(id === 'leather' ? 256 : 512, cloth[id](), 2.2); t.repeat.setScalar(1 / FABRICS[id].size); return t; });

// ── patterns, in a second colour: white where it is ──
const draw = (n, f) => texture(n, (x) => { x.fillStyle = '#000'; x.fillRect(0, 0, n, n); x.fillStyle = x.strokeStyle = '#fff'; x.lineCap = x.lineJoin = 'round'; f(x, n); });
const around = (x, n, f) => { for (const a of [-n, 0, n]) for (const b of [-n, 0, n]) { x.save(); x.translate(a, b); f(); x.restore(); } }; // (what goes over an edge comes back at the other)
const leaf = (x, X, Y, a, l, w) => { x.save(); x.translate(X, Y); x.rotate(a); x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(w, -l * 0.45, 0, -l); x.quadraticCurveTo(-w, -l * 0.45, 0, 0); x.fill(); x.restore(); };
function flower(x, X, Y, s) { // a palmette, as on old damask
  x.save(); x.translate(X, Y); x.scale(s, s); for (const a of [-1.75, -1.2, -0.62, 0, 0.62, 1.2, 1.75]) leaf(x, 0, 6, a, 46 - abs(a) * 9, 13); x.beginPath(); x.arc(0, 12, 7, 0, 7); x.fill(); x.lineWidth = 4.5;
  for (const k of [-1, 1]) { x.beginPath(); x.moveTo(k * 5, 18); x.bezierCurveTo(k * 34, 16, k * 52, 34, k * 40, 52); x.bezierCurveTo(k * 32, 62, k * 18, 54, k * 24, 44); x.stroke(); leaf(x, k * 41, 28, k * 1.5, 22, 8); leaf(x, k * 44, 44, k * 2.2, 18, 7); } leaf(x, 0, 24, PI, 30, 9); x.restore();
}
export const PATTERNS = {
  damask: { label: 'Damask', size: 0.15, art: (x, n) => around(x, n, () => { const s = n / 256; flower(x, n / 2, n * 0.42, s * 1.32); flower(x, 0, n * 0.92, s * 1.32); }) },
  stars: { label: 'Stars', size: 0.17, art: (x, n) => { const r = rand(77); around(x, n, () => {}); const star = (X, Y, R, k) => around(x, n, () => { x.beginPath(); for (let i = 0; i < k * 2; i++) { const a = (i / k) * PI, q = i % 2 ? R * 0.26 : R; x.lineTo(X + sin(a) * q, Y - cos(a) * q); } x.fill(); }); star(n * 0.25, n * 0.3, n * 0.085, 4); star(n * 0.75, n * 0.8, n * 0.085, 4); star(n * 0.72, n * 0.24, n * 0.05, 4); star(n * 0.22, n * 0.76, n * 0.05, 4); for (let i = 0; i < 16; i++) star(r() * n, r() * n, n * 0.012, 6); } },
  sprigs: { label: 'Sprigs', size: 0.1, art: (x, n) => around(x, n, () => { for (const [X, Y, a] of [[0.27, 0.32, 0.3], [0.75, 0.82, -0.3]]) { x.save(); x.translate(X * n, Y * n); x.rotate(a); x.lineWidth = n * 0.012; x.beginPath(); x.moveTo(0, n * 0.13); x.quadraticCurveTo(n * 0.02, 0, 0, -n * 0.05); x.stroke(); for (let i = 0; i < 5; i++) leaf(x, 0, -n * 0.06, (i / 5) * TAU, n * 0.055, n * 0.03); leaf(x, 0, n * 0.08, 1, n * 0.07, n * 0.025); leaf(x, 0, n * 0.05, -1, n * 0.07, n * 0.025); x.restore(); } }) },
  plaid: { label: 'Plaid', size: 0.12, art: (x, n) => { x.globalAlpha = 0.3; x.fillRect(0, n * 0.1, n, n * 0.26); x.fillRect(n * 0.1, 0, n * 0.26, n); x.globalAlpha = 0.85; for (const k of [0.6, 0.68, 0.225]) { x.fillRect(0, n * k, n, n * 0.018); x.fillRect(n * k, 0, n * 0.018, n); } x.globalAlpha = 1; } },
  dots: { label: 'Dots', size: 0.06, art: (x, n) => around(x, n, () => { for (const [X, Y] of [[0.25, 0.25], [0.75, 0.75]]) { x.beginPath(); x.arc(X * n, Y * n, n * 0.09, 0, 7); x.fill(); } }) },
  sailor: { label: 'Wide stripes', size: 0.06, art: (x, n) => { x.fillRect(0, n * 0.3, n, n * 0.34); } },
  stripes: { label: 'Stripes', size: 0.05, art: (x, n) => { x.fillRect(n * 0.2, 0, n * 0.12, n); x.fillRect(n * 0.4, 0, n * 0.03, n); } },
};
export const patternOf = (id) => PATTERNS[id] && once(`p${id}`, () => draw(512, PATTERNS[id].art));

// ── trims: bands along the edges. Red: where the thread is · green: how high it stands. They run along u, from the edge (v 0) inwards ──
const strip = (paint) => { const c = document.createElement('canvas'); c.width = 512; c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 512, 128); x.strokeStyle = x.fillStyle = '#fff'; x.lineCap = x.lineJoin = 'round'; paint(x);
  // stitches: fine lines across whatever was drawn
  const d = x.getImageData(0, 0, 512, 128), q = d.data; for (let j = 0; j < 128; j++) for (let i = 0; i < 512; i++) { const k = (j * 512 + i) * 4, m = q[k] / 255; q[k + 1] = 255 * m * (0.62 + 0.38 * sin((i * 0.8 + j) * 0.9)); q[k + 2] = 0; } x.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; t.userData = { kept: true }; return t; };
const rails = (x) => { for (const [y, w] of [[6, 7], [121, 7], [18, 2.5], [109, 2.5]]) { x.lineWidth = w; x.beginPath(); x.moveTo(-9, y); x.lineTo(530, y); x.stroke(); } };
export const TRIMS = {
  vine: { label: 'Vine', long: 0.15, art: (x) => { rails(x); for (let o = -256; o < 768; o += 256) { x.lineWidth = 5; x.beginPath(); for (let i = 0; i <= 64; i++) x.lineTo(o + i * 4, 64 + 24 * sin((i / 64) * TAU)); x.stroke(); for (const [u, s] of [[64, 1], [192, -1]]) { x.save(); x.translate(o + u, 64 - s * 10); for (let i = 0; i < 6; i++) leaf(x, 0, 0, (i / 6) * TAU, 19, 9); x.restore(); } for (const [u, s] of [[20, 1], [108, -1], [148, -1], [236, 1]]) leaf(x, o + u, 64 + 24 * sin((u / 256) * TAU), s * 0.6 + (s > 0 ? 0 : PI), 27, 9); } } },
  knot: { label: 'Knotwork', long: 0.12, art: (x) => { rails(x); for (let p = 0; p < 2; p++) for (const [w, c] of [[17, '#000'], [10, '#fff'], [2.5, '#000']]) { x.strokeStyle = c; x.lineWidth = w; for (let s = 0; s < 2; s++) for (let q = p; q < 9; q += 2) { x.beginPath(); for (let i = 0; i <= 16; i++) { const u = (q - 0.5 + i / 16) * 64; x.lineTo(u, 64 + (s ? -1 : 1) * (p ? 1 : -1) * 0 + (s ? 1 : -1) * 28 * sin((u / 128) * TAU)); } if ((s + p) % 2 === 0 || w === 17) x.stroke(); else x.stroke(); } } x.strokeStyle = '#fff'; } },
  stars: { label: 'Moons and stars', long: 0.16, art: (x) => { rails(x); for (let o = 0; o < 512; o += 256) { x.save(); x.translate(o + 64, 64); x.beginPath(); x.arc(0, 0, 27, 0.75, TAU - 0.75); x.arc(13, 0, 21, TAU - 1.05, 1.05, true); x.fill(); x.restore(); x.beginPath(); for (let i = 0; i < 16; i++) { const a = (i / 8) * PI, q = i % 2 ? 8 : i % 4 ? 17 : 32; x.lineTo(o + 192 + sin(a) * q, 64 - cos(a) * q); } x.fill(); for (const u of [128, 0, 256]) { x.beginPath(); x.arc(o + u, 64, 5, 0, 7); x.fill(); } } } },
  braid: { label: 'Braid', long: 0.05, art: (x) => { for (let i = -1; i < 9; i++) for (const s of [-1, 1]) { x.save(); x.translate(i * 64 + (s > 0 ? 32 : 0), 64 + s * 26); x.rotate(s * 0.75); x.beginPath(); x.ellipse(0, 0, 44, 17, 0, 0, 7); x.fill(); x.lineWidth = 5; x.strokeStyle = '#000'; x.stroke(); x.restore(); } } },
};
export const trimOf = (id) => TRIMS[id] && once(`t${id}`, () => strip(TRIMS[id].art));

// The cloth itself. o: { fabric, color, pattern, second, trim, trimColor, gold, wide, ground, lining }
//   attributes of what is drawn: uv (metres) · color (how much light reaches it) · hem (how far from the edge that is trimmed, how far along it)
export function clothMaterial(o) {
  const f = FABRICS[o.fabric] || FABRICS.linen, c = new THREE.Color(o.color), pat = patternOf(o.pattern), trim = trimOf(o.trim), P = PATTERNS[o.pattern], T = TRIMS[o.trim];
  const m = new THREE.MeshPhysicalMaterial({ color: c, vertexColors: true, roughness: f.rough, metalness: 0, side: THREE.DoubleSide, normalMap: weaveOf(o.fabric in FABRICS ? o.fabric : 'linen'), specularIntensity: f.spec ?? 0.5 }); m.normalScale.setScalar(f.bump);
  if (f.sheen) { m.sheen = f.sheen; m.sheenRoughness = f.soft; const s = c.clone().lerp(new THREE.Color('#ffffff'), 0.22).multiplyScalar(f.glow || 1); m.sheenColor = s; }
  const u = { cMain: { value: c }, cTwo: { value: new THREE.Color(o.second || o.color) }, cTrim: { value: new THREE.Color(o.trimColor || '#d8a93f') }, cGround: { value: new THREE.Color(o.ground || o.color) }, cIn: { value: new THREE.Color(o.lining || o.color) }, tPat: { value: pat || null }, tTrim: { value: trim || null }, uPat: { value: P ? 1 / P.size : 1 }, uTrim: { value: new THREE.Vector2(T ? 1 / T.long : 1, o.wide || 0.03) }, uGold: { value: o.gold === false ? 0 : 1 }, uMot: { value: f.mottle || 0 }, tCrease: { value: creases() }, uFeel: { value: new THREE.Vector3(f.thread || 0, (f.creased || 0) * (o.creased ?? 1), f.nap || 0) } };
  m.customProgramCacheKey = () => `cloth${pat ? 1 : 0}${trim ? 1 : 0}`;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 hem; varying vec2 vHem, vCut;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvHem = hem; vCut = uv;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec2 vHem, vCut; uniform vec3 cMain, cTwo, cTrim, cGround, cIn; uniform sampler2D tPat, tTrim; uniform float uPat, uGold, uMot; uniform vec2 uTrim; uniform sampler2D tCrease; uniform vec3 uFeel; float gThread, gRise;
float lie( vec2 p ) { return texture2D( tCrease, p * vec2( 2.6, 1.5 ) ).r * .0056 + texture2D( tCrease, p.yx * 5.3 + .37 ).r * .0006; }
float hash2( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
float cloud( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3. - 2. * f ); return mix( mix( hash2( i ), hash2( i + vec2( 1, 0 ) ), f.x ), mix( hash2( i + vec2( 0, 1 ) ), hash2( i + vec2( 1, 1 ) ), f.x ), f.y ); }`)
      .replace('#include <color_fragment>', `gThread = 0.; gRise = 0.; { vec3 c = cMain;
${pat ? 'float p = texture2D( tPat, vCut * uPat ).r; c = mix( c, cTwo, p ); gRise = p * .25;' : ''}
{ // threads, some thicker than others, and the shade between them
vec2 q = vCut * 900.; float far = smoothstep( 1.4, .35, length( fwidth( vCut ) ) * 900. ), slub = cloud( vCut * vec2( 34., 420. ) ) + cloud( vCut * vec2( 420., 34. ) + 7. ) - 1.; c *= 1. + uFeel.x * ( slub * 1.15 );
c *= mix( 1., .74 + .3 * texture2D( normalMap, vNormalMapUv ).b, min( 1., uFeel.x * 9. ) );
c *= 1. + uFeel.y * .3 * ( texture2D( tCrease, vCut * vec2( 2.6, 1.5 ) ).r - .5 ); // (light in the ridges, shade beside them)
c *= 1. + uFeel.z * ( cloud( vCut * vec2( 26., 11. ) ) - .5 ); } // (nap brushed this way and that)
c *= 1. + uMot * ( cloud( vCut * 38. ) + .5 * cloud( vCut * 140. ) - .75 );
if ( ! gl_FrontFacing ) c = cIn * .8;
${trim ? `float w = max( fwidth( vHem.x ), .0002 ), v = vHem.x / uTrim.y, on = smoothstep( uTrim.y + w, uTrim.y - w, vHem.x ) * step( 0., vHem.y + 50. ); if ( gl_FrontFacing && on > 0. ) { vec4 t = texture2D( tTrim, vec2( vHem.y * uTrim.x, clamp( v, .01, .99 ) ) ); gThread = t.r * on; gRise = mix( gRise, t.g, on ); c = mix( c, mix( cGround, cTrim * ( .72 + .5 * t.g ), t.r ), on ); }
c *= 1. - .3 * smoothstep( .0022, 0., abs( vHem.x - uTrim.y ) );` : ''}
diffuseColor.rgb = c * vColor.rgb; }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix( roughnessFactor, .38, gThread * uGold );')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix( metalnessFactor, .72, gThread * uGold );')
      // threads of a trim stand out
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ vec3 sx = dFdx( - vViewPosition ), sy = dFdy( - vViewPosition ), r1 = cross( sy, normal ), r2 = cross( normal, sx ); float dt = dot( sx, r1 ), h = .0011; { vec2 ux = dFdx( vCut ), uy = dFdy( vCut ); float h0 = lie( vCut ), k = uFeel.y * ( 1. - .7 * gThread ), cap = smoothstep( .012, .003, length( fwidth( vCut ) ) ); vec3 b = sign( dt ) * ( clamp( lie( vCut + ux ) - h0, -.002, .002 ) * r1 + clamp( lie( vCut + uy ) - h0, -.002, .002 ) * r2 ) * k * cap; normal = normalize( max( abs( dt ), 1e-9 ) * normal - b * faceDirection ); }
vec3 g = sign( dt ) * ( dFdx( gRise ) * r1 + dFdy( gRise ) * r2 ) * h; float far = smoothstep( .0018, .0004, length( fwidth( vCut ) ) ); normal = normalize( max( abs( dt ), 1e-9 ) * normal - g * far * faceDirection ); }`)
      .replace('#include <sheen_fragment>', '#include <sheen_fragment>');
  };
  return m;
}
