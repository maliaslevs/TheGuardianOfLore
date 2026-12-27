import * as THREE from 'three';

// What makes the water of the 3D map look like water: waves in several sizes at once (the ones that suit how far
// away the eye is), the sky mirrored in it, sunlight glittering on it, clear shallows, and foam along the shore.
// How far a spot is from the shore is kept in the alpha of a square's picture: 128 at the shore, 64 at OUT dots or more;
// RUNNING is a river, which may run downhill.
export const OUT = 48, RUNNING = 34;
export const outOf = (dots) => 128 - 64 * Math.max(0, Math.min(1, dots / OUT)) ** 0.7;

// A tile of waves, seamless: how high they stand (r) and which way they lean (g, b)
let made = null;
export function waveTile() {
  if (made) return made;
  const N = 256, TAU = Math.PI * 2, H = new Float32Array(N * N), rnd = (k) => { const s = Math.sin(k * 127.1 + 3.7) * 43758.5453; return s - Math.floor(s); }, waves = [];
  for (let i = 0; i < 34; i++) { const k = 3 + (i / 34) ** 1.6 * 25, a = (rnd(i) - 0.5) * 2.3 + 0.4; waves.push([Math.round(Math.cos(a) * k), Math.round(Math.sin(a) * k), rnd(i + 50) * TAU, 1 / k ** 1.15]); }
  const row = new Float32Array(N); for (const [kx, ky, p, h] of waves) { for (let y = 0; y < N; y++) { for (let x = 0; x < N; x++) row[x] = Math.sin((TAU * (kx * x + ky * y)) / N + p); for (let x = 0; x < N; x++) H[y * N + x] += (1 - Math.abs(row[x]) * 1.25 + row[x] * 0.35) * h; } } // (sharp crests, wide troughs)
  let lo = 9, hi = -9; for (const h of H) { lo = Math.min(lo, h); hi = Math.max(hi, h); }
  const d = new Uint8Array(N * N * 4), at = (x, y) => H[((y + N) % N) * N + ((x + N) % N)], put = (v) => Math.max(0, Math.min(255, Math.round(v))), k = 1500 / (hi - lo);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const o = (y * N + x) * 4; d[o] = put(((H[o / 4] - lo) / (hi - lo)) * 255); d[o + 1] = put(127.5 + (at(x + 1, y) - at(x - 1, y)) * k); d[o + 2] = put(127.5 + (at(x, y + 1) - at(x, y - 1)) * k); d[o + 3] = 255; }
  made = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); made.wrapS = made.wrapT = THREE.RepeatWrapping; made.magFilter = THREE.LinearFilter; made.minFilter = THREE.LinearMipmapLinearFilter; made.generateMipmaps = true; made.anisotropy = 8; made.needsUpdate = true; return made;
}

// what all the water of a map shares · metre: a real metre in table units
export const newWaters = (metre) => ({ waveTile: { value: waveTile() }, waveTime: { value: 0 }, waveMetre: { value: metre }, waveLow: { value: new THREE.Color('#dfe9ea') }, waveTop: { value: new THREE.Color('#6d9fcb') } });

// seat, fine: where the square lies (see seatOf) · waveDot: how many metres a dot of its picture is wide
// Over a whole planet (see lib/world3d) the sea is seen from much higher up: there it lies smooth.
// (and seen along the water, the sides of the waves turned away are hidden by those before them) up: which way is up, as the camera sees it
export const waveCalm = (up) => `waveLean *= smoothstep(5e5, 4e4, length(vViewPosition) / waveMetre) * mix(.4, 1., smoothstep(7e4, 6e3, length(vViewPosition) / waveMetre)); { vec3 v = normalize(vViewPosition); float g = abs(dot(v, normalize(${up}))); waveLean *= mix(.3, 1., smoothstep(.02, .6, g)); g *= .55; waveLean *= g / (g + max(0., dot((viewMatrix * vec4(waveLean, 0.)).xyz, v)) + 1e-5); }`;
export const WAVE_PARS = `uniform sampler2D waveTile; uniform float waveTime, waveMetre, waveDot; uniform vec3 waveLow, waveTop, waveWide, waveFine;
vec3 waveLean = vec3(0.); float waveFoam = 0.;
vec3 waveSize(float size, vec2 at, vec2 dx, vec2 dy) { // one size of waves: how they lean, and how high the water stands
  float f = exp2(size), t = waveTime * .3 * sqrt(f * waveMetre); vec2 q = (at + (size > 3.5 ? waveFine.xz : waveWide.xz)) * f, u = (at + (size > 5.5 ? waveFine.xz : waveWide.xz)) * f * .75; dx *= f; dy *= f; // (the two layers are of different sizes, so that their pattern does not come round so soon)
  vec3 a = textureGrad(waveTile, q + t * vec2(-.92, -.36), dx, dy).rgb, b = textureGrad(waveTile, vec2(u.x, -u.y) + .37 + t * vec2(-.7, .55), vec2(dx.x, -dx.y) * .75, vec2(dy.x, -dy.y) * .75).rgb;
  return vec3((a.gb - .5) + vec2(b.g - .5, .5 - b.b) * .8, a.r * .6 + b.r * .4 - .5) * mix(1., .1, smoothstep(40., 2500., 1. / (f * waveMetre))); // (seen from high up the sea is smooth)
}
vec3 waves(vec2 at, float eye) {
  vec2 dx = dFdx(at), dy = dFdy(at); float most = floor(log2(1. / (7. * waveMetre))), size = min(log2(5. / eye), most), first = floor(size), k = size - first;
  return (first < most ? waveSize(first + 1., at, dx, dy) * k : vec3(0.)) + waveSize(first, at, dx, dy) + waveSize(first - 1., at, dx, dy) * .9 + waveSize(first - 2., at, dx, dy) * .8 + waveSize(first - 3., at, dx, dy) * .6 * (1. - k);
}
// the colour of the water itself. out_: how far from the shore, in metres · river: 1 on running water
vec3 waterHue(vec3 hue, vec2 at, float eye, float out_, float river) {
  float g1 = exp2(floor(log2(1. / (700. * waveMetre)))), gust = texture2D(waveTile, (at + waveWide.xz) * g1 + waveTime * .002).r * .6 + texture2D(waveTile, (at.yx + waveWide.zx) * g1 * .21 + .3).r * .8;
  vec3 w = waves(at, eye) * mix(1., clamp(gust * 2.4 - .1, .45, 1.5), 1. - river); // (the wind is not the same all over)
  waveLean = vec3(w.x, 0., w.y) * mix(.42, .28, river);
  float close = smoothstep(7., 1.2, waveDot) * (1. - river), shoal = smoothstep(.023, .119, min(hue.r, min(hue.g, hue.b))) * close; // (over a steep drop the water is deep right away)
  float most = max(.001, max(hue.r, max(hue.g, hue.b))); vec3 clear = pow(hue / most, vec3(1.6)) * vec3(.575, 1.105, 1.); clear *= .34 * min(1., most / .3) / max(clear.r, max(clear.g, clear.b)); // clear water, richer in the sea's own colour: teal, where that is the usual blue
  hue *= mix(vec3(.62, .86, .92), vec3(.9), river); hue += vec3(.0, .035, .035) * max(0., w.z) * (1. - river);
  vec3 bed = vec3(.46, .39, .25) * (.8 + .9 * pow(1. - min(1., abs(w.z) * 3.2), 5.) * smoothstep(.3, 3., out_));
  hue = mix(hue, mix(bed, clear, 1. - exp(-out_ / 5.)), shoal * exp(-out_ / 16.) * .9);
  float froth = clamp(texture2D(waveTile, (at + waveFine.xz) * exp2(floor(log2(1. / (3. * waveMetre)))) + waveTime * .01).r * 1.5 - .3 + w.z, 0., 1.);
  float lap = 1.3 + sin(waveTime * .8 + w.z * 5. + froth * 2.) * .7, edge = smoothstep(lap + .8, lap - .8, out_);
  float roll = fract(out_ / 8. + waveTime * .09 + w.z * .35), line = smoothstep(.0, .12, roll) * smoothstep(.42, .12, roll) * exp(-out_ / 7.) * shoal;
  float caps = smoothstep(.5, .8, w.z) * .5 * smoothstep(2500., 500., eye / waveMetre);
  waveFoam = clamp(edge * (.45 + froth * .6) * close + line * smoothstep(.25, .75, froth) * .9 + caps * froth * (1. - river), 0., .92);
  return mix(hue, vec3(.8, .86, .87), waveFoam);
}
vec3 waterShine(vec3 light, vec3 n, vec3 v, vec3 sunWay, vec3 sunHue) { // the sky in it, and the sun
  float up = max(dot(n, v), 0.), f = .02 + .9 * pow(1. - up, 5.); vec3 r = (vec4(reflect(-v, n), 0.) * viewMatrix).xyz;
  vec3 sky = mix(waveLow, waveTop, pow(clamp(abs(r.y) * 1.7, 0., 1.), .7) * .6); sky = mix(vec3(dot(sky, vec3(.3, .5, .2))), sky, .8); float s = max(dot(n, normalize(sunWay + v)), 0.);
  float far = smoothstep(400., 6000., length(vViewPosition) / waveMetre);
  return mix(light, sky * .85, f * (1. - waveFoam)) + sunHue * (pow(s, 420.) * .7 * (1. - far * .85) + pow(s, 60.) * .035) * (1. - waveFoam);
}`;
