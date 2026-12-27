import * as THREE from 'three';
import { isPlain } from '@/lib/detailSetting';

// Skin, as in an animated film: smooth, but not plastic. Light goes a little way into it and comes out redder (more where it is thin), it has pores and fine lines,
// it is not one even colour, it has a freckle or a spot here and there, a down of fine hair that catches the light from the
// side, and it shines a little on the forehead and nose.
//   a head has `zone` at each corner: how red · how it shines · lips · how thin (see face/sculpt.js)
const N = 512, M = N - 1;
let tile = null;
// A few centimetres of skin that meets itself at its edges: which way it leans (two), how deep in a pore, how light
function skinTile() {
  if (tile) return tile; let s = 7; const dice = () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const R = Float32Array.from({ length: 65536 }, dice), H = new Float32Array(N * N), P = new Float32Array(N * N), cell = (x, y, q) => R[(x * 157 + y * 7919 + q * 3571) & 65535], ease = (t) => t * t * (3 - 2 * t);
  const noise = (u, v, f, q) => { const x = u * f, y = v * f, i = Math.floor(x), j = Math.floor(y), a = ease(x - i), b = ease(y - j), k = (i + 1) % f, l = (j + 1) % f, t = cell(i, j, q) * (1 - a) + cell(k, j, q) * a; return t + (cell(i, l, q) * (1 - a) + cell(k, l, q) * a - t) * b; };
  const F = 34; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N, v = y / N, X = u * F, Y = v * F, i = Math.floor(X), j = Math.floor(Y); let a = 9, b = 9, r = 1;
    for (let q = -1; q < 2; q++) for (let p = -1; p < 2; p++) { const I = (i + p + F) % F, J = (j + q + F) % F, d = Math.hypot(i + p + 0.1 + cell(I, J, 1) * 0.8 - X, j + q + 0.1 + cell(I, J, 2) * 0.8 - Y); if (d < a) { b = a; a = d; r = cell(I, J, 3); } else if (d < b) b = d; }
    const pore = Math.exp(-((a / (0.13 + r * 0.13)) ** 2)) * (0.3 + 0.7 * r), line = Math.exp(-(((b - a) / 0.09) ** 2)); P[y * N + x] = pore; // pores, and the fine lines between them
    H[y * N + x] = -pore * 1.25 - line * 0.3 + noise(u, v, 90, 4) * 0.35 + noise(u, v, 24, 5) * 0.5;
  }
  const out = new Uint8Array(N * N * 4); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const at = (p, q) => H[((y + q) & M) * N + ((x + p) & M)], i = (y * N + x) * 4, put = (v) => Math.max(0, Math.min(255, Math.round(127.5 + v * 127.5))), u = x / N, v = y / N; out[i] = put((at(1, 0) - at(-1, 0)) * 1.3); out[i + 1] = put((at(0, 1) - at(0, -1)) * 1.3); out[i + 2] = Math.round(P[y * N + x] * 255); out[i + 3] = Math.round((noise(u, v, 5, 6) * 0.5 + noise(u, v, 11, 7) * 0.3 + noise(u, v, 27, 8) * 0.2) * 255); }
  tile = new THREE.DataTexture(out, N, N); Object.assign(tile, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, anisotropy: 8, needsUpdate: true }); return tile;
}

export const SKIN = { freckles: 0.08, blemishes: 0, shine: 0.36, pores: 0.3 }; // what everyone has, unless it is changed
// Light in skin: for one lamp, how much of it is seen at a place, for red, green and blue apart
const LIT = `
	{ vec3 sl = directLight.direction; float a = dot( skinSoft, sl ), b = dot( geometryNormal, sl );
	vec3 k = vec3( mix( b, a, .75 ), mix( b, a, .35 ), mix( b, a, .15 ) ), w = skinDeep; k = clamp( ( k + w ) / ( 1. + w ), 0., 1. ); k *= k * .25 + .75;
	reflectedLight.directDiffuse += k * directLight.color * BRDF_Lambert( material.diffuseColor );
	float through = pow( saturate( dot( geometryViewDir, - normalize( sl + skinSoft * .35 ) ) ), 2.5 ) * skinThin + skinThin * saturate( - a ) * .3; reflectedLight.directDiffuse += through * directLight.color * material.diffuseColor * vec3( .5, .13, .07 );
	float side = pow( 1. - saturate( dot( skinSoft, geometryViewDir ) ), 3.2 ); reflectedLight.directSpecular += side * skinDown * saturate( a * .6 + .4 ) * directLight.color * ( material.diffuseColor * .5 + .06 ); }
`;
const lipOf = (hex) => { const c = new THREE.Color(hex || '#000000'); return new THREE.Vector4(c.r, c.g, c.b, hex ? 0.86 : 0); };
const LAMBERT = 'reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );';

// o.zones: its corners say what each place is like (a head, an ear) · o.look: { freckles, blemishes, shine, pores } from 0 to 1 · o.tints: its corners have a colour of their own
export function skinMaterial(color, { zones = false, tints = zones, look = {}, thin = 0 } = {}) {
  const l = { ...SKIN, ...look }, plain = isPlain(), mat = new THREE.MeshStandardMaterial({ color, roughness: 0.56, metalness: 0, vertexColors: tints });
  const U = { skinTile: { value: plain ? null : skinTile() }, skinLook: { value: new THREE.Vector4(l.freckles, l.blemishes, l.shine, l.pores) }, skinBase: { value: thin }, skinSeed: { value: l.seed || 0 }, skinBlush: { value: (l.blush ?? 0.5) * 1.8 }, skinLip: { value: lipOf(l.lip) }, skinLid: { value: lipOf(l.shade || '#8a4a78').setW((l.makeup || 0) * 0.8) } };
  mat.userData.skin = true; mat.customProgramCacheKey = () => `skin${zones ? 1 : 0}${plain ? 1 : 0}`;
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
${zones ? 'attribute vec4 zone; varying vec4 vZone;' : ''} varying vec3 vSkinP, vSkinN;`).replace('#include <begin_vertex>', `#include <begin_vertex>
vec3 skinSize = vec3( length( modelMatrix[0].xyz ), length( modelMatrix[1].xyz ), length( modelMatrix[2].xyz ) ); vSkinP = position * skinSize; vSkinN = normal / skinSize; ${zones ? 'vZone = zone;' : ''}`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
uniform sampler2D skinTile; uniform vec4 skinLook; uniform float skinBase, skinBlush; uniform vec4 skinLip, skinLid; uniform mat3 normalMatrix; varying vec3 vSkinP, vSkinN; ${zones ? 'varying vec4 vZone;' : ''}
vec3 skinSoft, skinDeep = vec3( .42, .2, .14 ); float skinThin = 0., skinDown = .5, skinPore = 0.;
vec3 skinDice( vec3 p ) { p = fract( p * vec3( .1031, .1030, .0973 ) ); p += dot( p, p.yxz + 33.33 ); return fract( ( p.xxy + p.yxx ) * p.zyx ); }
// a spot in some of the cells of a net: how much of it is here
uniform float skinSeed;
float skinSpots( vec3 p, float size, float many, float big ) { vec3 q = p / size + skinSeed, c = floor( q ), h = skinDice( c + 17. ), g = skinDice( c + 71. ); float r = big * ( .35 + .65 * g.x ); return step( g.y, many ) * smoothstep( r, r * .35, length( q - c - .25 - h * .5 ) ) * ( .4 + .6 * g.z ); }
vec4 skinAt( vec3 p, vec3 w ) { return texture2D( skinTile, p.zy ) * w.x + texture2D( skinTile, p.xz ) * w.y + texture2D( skinTile, p.xy ) * w.z; }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
vec4 sz = ${zones ? 'vZone' : 'vec4( 0. )'}; skinThin = sz.w + skinBase; vec3 sn = normalize( vSkinN ), sw = pow( abs( sn ), vec3( 6. ) ); sw /= sw.x + sw.y + sw.z;
float lip = sz.z; diffuseColor.rgb *= mix( vec3( 1. ), vec3( 1.05, .74, .71 ), saturate( sz.x * skinBlush ) ); diffuseColor.rgb = mix( diffuseColor.rgb, skinLip.rgb, lip * skinLip.a ); diffuseColor.rgb = mix( diffuseColor.rgb, skinLid.rgb, saturate( - sz.x ) * skinLid.a );
${plain ? '' : `float blot = skinAt( vSkinP / .15, sw ).a - .5, fine = skinAt( vSkinP / .043 + .31, sw ).a - .5; // never one even colour
diffuseColor.rgb *= 1. + ( ( blot * vec3( .12, .34, .36 ) + fine * vec3( .16, .24, .25 ) ) * ( .3 + .7 * skinLook.w ) ) * ( 1. - lip * .5 );
diffuseColor.rgb *= mix( vec3( 1. ), vec3( .97, .985, 1.03 ), saturate( - blot * 2.2 ) * skinLook.w );
float freck = max( skinSpots( vSkinP, .0052, skinLook.x * .8, .3 ), skinSpots( vSkinP + 3.1, .0085, skinLook.x * .6, .24 ) ) * ( 1. - lip ) * ( .45 + .55 * sz.x + .3 * step( .001, skinBase ) );
diffuseColor.rgb *= mix( vec3( 1. ), vec3( .74, .58, .48 ), freck );
float mole = skinSpots( vSkinP + 7.7, .034, skinLook.y * .2, .05 ) * ( 1. - lip ), spot = skinSpots( vSkinP + 1.9, .021, skinLook.y * .34, .16 ) * ( 1. - lip );
diffuseColor.rgb *= mix( vec3( 1. ), vec3( .42, .3, .26 ), mole ) * mix( vec3( 1. ), vec3( 1.04, .74, .72 ), spot );
vec4 pore = skinAt( vSkinP / .03, sw ); skinPore = pore.b * skinLook.w * ( 1. - lip * .8 ); diffuseColor.rgb *= 1. - skinPore * vec3( .16, .24, .26 );`}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
roughnessFactor = clamp( roughnessFactor + .06 - sz.y * ( .06 + .34 * skinLook.z ) * ( 1. - lip * .25 ) - skinLook.z * .06 + skinPore * .22 ${plain ? '' : '+ blot * .16'}, .2, 1. ); skinDown = .55 * ( 1. - lip );`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
skinSoft = normal;
${plain ? '' : `{ float near = 1. - smoothstep( .00012, .0009, length( fwidth( vSkinP ) ) ); if ( near > 0. ) { vec2 a = texture2D( skinTile, vSkinP.zy / .03 ).xy - .5, b = texture2D( skinTile, vSkinP.xz / .03 ).xy - .5, c = texture2D( skinTile, vSkinP.xy / .03 ).xy - .5;
vec3 lean = vec3( 0., a.y, a.x ) * sw.x + vec3( b.x, 0., b.y ) * sw.y + vec3( c.xy, 0. ) * sw.z; lean -= sn * dot( lean, sn );
if ( lip > .01 ) { float r = sin( vSkinP.x * 5200. + sin( vSkinP.y * 900. ) * 1.4 + sin( vSkinP.x * 1700. ) * 2. ); lean = mix( lean, vec3( r * .12, 0., 0. ), lip ); }
normal = normalize( normal - normalMatrix * lean * ( .05 + skinLook.w ) * near ); } }`}`)
      .replace('#include <lights_physical_pars_fragment>', THREE.ShaderChunk.lights_physical_pars_fragment.replace(LAMBERT, LIT));
  };
  return mat;
}
