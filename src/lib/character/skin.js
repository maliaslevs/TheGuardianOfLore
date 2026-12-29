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

export const SKIN = { freckles: 0.08, blemishes: 0, shine: 0.26, pores: 0.38 }; // what everyone has, unless it is changed
// Light in skin: for one lamp, how much of it is seen at a place, for red, green and blue apart
const LIT = `
	{ vec3 sl = directLight.direction; float a = dot( skinSoft, sl ), b = dot( geometryNormal, sl );
	vec3 k = vec3( mix( b, a, .75 ), mix( b, a, .35 ), mix( b, a, .15 ) ), w = skinDeep; k = clamp( ( k + w ) / ( 1. + w ), 0., 1. ); k *= k * .25 + .75;
	reflectedLight.directDiffuse += k * directLight.color * BRDF_Lambert( material.diffuseColor );
	float through = pow( saturate( dot( geometryViewDir, - normalize( sl + skinSoft * .35 ) ) ), 2.5 ) * skinThin + skinThin * saturate( - a ) * .3; reflectedLight.directDiffuse += through * directLight.color * material.diffuseColor * vec3( .5, .13, .07 );
	float side = pow( 1. - saturate( dot( skinSoft, geometryViewDir ) ), 3.2 ); reflectedLight.directSpecular += side * skinDown * saturate( a * .6 + .4 ) * directLight.color * ( material.diffuseColor * .5 + .06 ); }
`;
// Marks and paint on a face, by the place on it. faceAt: beside and up to the eye, the foot of the nose, the mouth
const FACE_PAINT = `
float faceBlot( vec3 p ) { vec3 i = floor( p ), f = fract( p ); f *= f * ( 3. - 2. * f ); vec4 a = vec4( skinDice( i ).x, skinDice( i + vec3( 1., 0., 0. ) ).x, skinDice( i + vec3( 0., 1., 0. ) ).x, skinDice( i + vec3( 1., 1., 0. ) ).x ), b = vec4( skinDice( i + vec3( 0., 0., 1. ) ).x, skinDice( i + vec3( 1., 0., 1. ) ).x, skinDice( i + vec3( 0., 1., 1. ) ).x, skinDice( i + 1. ).x ), c = mix( a, b, f.z ); vec2 d = mix( c.xy, c.zw, f.y ); return mix( d.x, d.y, f.x ); }
float faceIn( float d, float r ) { return 1. - smoothstep( r - .0005, r + .0005, d ); }
vec3 faceMarks( vec3 skin, vec3 p ) {
	float front = smoothstep( .015, .035, p.z ), n = faceBlot( p / .011 + 4. ) * .65 + faceBlot( p / .0045 ) * .35; vec2 q = vec2( abs( p.x ), p.y );
	if ( faceMark > .5 && faceMark < 1.5 ) { vec2 e = ( q - faceAt.xy ) / vec2( .034, .026 ), m = ( q - vec2( .008, faceAt.w ) ) / vec2( .034, .02 ); float v = .62 * faceBlot( vec3( q, p.z ) / .024 + 9. ) + .2 * n + .34 * max( exp( - dot( e, e ) ), exp( - dot( m, m ) ) ); skin = mix( skin, mix( skin, vec3( .88, .6, .47 ), .72 ), smoothstep( .57, .6, v ) ); }
	else if ( faceMark > 1.5 && faceMark < 2.5 ) { float d = length( ( p.xy - vec2( - faceAt.x - .008, faceAt.z + .004 ) ) / vec2( 1.25, .9 ) ) + ( n - .5 ) * .013; skin *= mix( vec3( 1. ), vec3( .66, .4, .38 ), front * ( 1. - smoothstep( .0095, .0112, d ) ) ); }
	else if ( faceMark > 2.5 ) skin = mix( skin, skin * vec3( .16, .1, .09 ), front * faceIn( length( p.xy - vec2( .0215, faceAt.w + .0125 ) ), .0013 ) );
	float k = faceOn.w, on = 0.; if ( k > .5 ) {
		vec2 c = q - vec2( faceAt.x + .006, faceAt.z + .008 ); float worn = .93 - .16 * n;
		if ( k < 1.5 ) { float y = c.y - c.x * .32; on = faceIn( abs( abs( y ) - .0042 ), .0021 * ( 1. - .35 * abs( c.x ) / .015 ) ) * faceIn( abs( c.x ), .0155 ); }
		else if ( k < 2.5 ) on = faceIn( abs( p.y - faceAt.y + .001 + ( n - .5 ) * .0018 ), .0125 ) * smoothstep( .0, .012, p.z );
		else if ( k < 3.5 ) { for ( int i = 0; i < 4; i ++ ) { float t = float( i ) / 3. - .35; on = max( on, faceIn( length( q - vec2( faceAt.x + t * .024, faceAt.y - .0205 + t * t * .008 ) ), .0021 - .0006 * abs( t ) ) ); } for ( int i = 0; i < 3; i ++ ) on = max( on, faceIn( length( p.xy - vec2( 0., faceAt.y + .031 + float( i ) * .0068 ) ), .0019 ) ); }
		else if ( k < 4.5 ) on = faceIn( abs( p.x ), .0024 ) * ( 1. - smoothstep( faceAt.y + .055, faceAt.y + .058, p.y ) );
		else if ( k < 5.5 ) { vec2 f = p.xy - vec2( faceAt.x + .007, faceAt.z + .005 ); float r = length( f ), w = atan( f.y, f.x ); on = faceIn( r, .0108 * ( .42 + .58 * sqrt( abs( cos( w * 2.5 ) ) ) ) ) * smoothstep( .0021, .0027, r ); }
		else { float d = faceAt.y - .013 - p.y; on = faceIn( abs( q.x - faceAt.x ), .0019 * ( 1. - .5 * saturate( d / .045 ) ) ) * smoothstep( 0., .002, d ) * ( 1. - smoothstep( .042, .044, d ) ); }
		skin = mix( skin, faceOn.rgb, on * front * worn );
	} return skin; }`;
const lipOf = (hex) => { const c = new THREE.Color(hex || '#000000'); return new THREE.Vector4(c.r, c.g, c.b, hex ? 0.86 : 0); };
const LAMBERT = 'reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );';

// o.placed: its marks are laid out as on the body it belongs to (userData.place: a matrix to there) · o.thins: its corners say how thin it is
// o.zones: its corners say what each place is like (a head, an ear) · o.look: { freckles, blemishes, shine, pores } from 0 to 1 · o.tints: its corners have a colour of their own
export function skinMaterial(color, { zones = false, tints = zones, look = {}, thin = 0, placed = false, thins = false } = {}) {
  const l = { ...SKIN, ...look }, plain = isPlain(), mat = new THREE.MeshStandardMaterial({ color, roughness: 0.62, metalness: 0, vertexColors: tints });
  const U = { skinTile: { value: plain ? null : skinTile() }, skinLook: { value: new THREE.Vector4(Math.max(0, l.freckles - 0.1) / 0.9, l.blemishes, l.shine, Math.max(0, l.pores - 0.3) / 0.7) }, skinBase: { value: thin }, skinSeed: { value: l.seed || 0 }, skinBlush: { value: (l.blush ?? 0.5) * 1.8 }, skinLip: { value: lipOf(l.lip) }, skinLid: { value: lipOf(l.shade || '#8a4a78').setW((l.makeup || 0) * 0.8) },
    faceOn: { value: new THREE.Vector4(...new THREE.Color(l.on?.color || '#ffffff').toArray(), l.on?.paint || 0) }, faceMark: { value: l.on?.mark || 0 }, faceAt: { value: new THREE.Vector4(...(l.on?.at || [0, 0, 0, 0])) } };
  if (placed) { U.skinTo = { value: new THREE.Matrix4() }; mat.userData.place = U.skinTo.value; }
  mat.userData.skin = true; mat.customProgramCacheKey = () => `skin${zones ? 1 : 0}${plain ? 1 : 0}${placed ? 'p' : ''}${thins ? 't' : ''}`;
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
${zones ? 'attribute vec4 zone; varying vec4 vZone; varying vec3 vFaceP;' : ''} varying vec3 vSkinP, vSkinN; ${placed ? 'uniform mat4 skinTo;' : ''} ${thins ? 'attribute float thin; varying float vThin;' : ''}`).replace('#include <begin_vertex>', `#include <begin_vertex>
vec3 skinSize = vec3( length( modelMatrix[0].xyz ), length( modelMatrix[1].xyz ), length( modelMatrix[2].xyz ) ); vSkinP = position * skinSize; vSkinN = normal / skinSize; ${zones ? 'vZone = zone; vFaceP = position;' : ''} ${thins ? 'vThin = thin;' : ''}
${placed ? 'vSkinP = ( skinTo * vec4( position, 1. ) ).xyz * skinSize.x / length( skinTo[0].xyz ); vSkinN = vec3( dot( skinTo[0].xyz, skinTo[0].xyz ), dot( skinTo[1].xyz, skinTo[1].xyz ), dot( skinTo[2].xyz, skinTo[2].xyz ) ); vSkinN = mat3( skinTo ) * ( normal / vSkinN );' : ''}`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
uniform sampler2D skinTile; uniform vec4 skinLook; uniform float skinBase, skinBlush; uniform vec4 skinLip, skinLid; uniform mat3 normalMatrix; varying vec3 vSkinP, vSkinN; ${thins ? 'varying float vThin;' : ''} ${zones ? 'varying vec4 vZone; varying vec3 vFaceP; uniform vec4 faceOn, faceAt; uniform float faceMark;' : ''}
vec3 skinSoft, skinDeep = vec3( .5, .34, .28 ); float skinRich = 0.; float skinThin = 0., skinDown = .5, skinPore = 0.;
vec3 skinDice( vec3 p ) { p = fract( p * vec3( .1031, .1030, .0973 ) ); p += dot( p, p.yxz + 33.33 ); return fract( ( p.xxy + p.yxx ) * p.zyx ); }
// a spot in some of the cells of a net: how much of it is here
uniform float skinSeed;
float skinSpots( vec3 p, float size, float many, float big ) { vec3 q = p / size + skinSeed, c = floor( q ), h = skinDice( c + 17. ), g = skinDice( c + 71. ); float r = big * ( .35 + .65 * g.x ); return step( g.y, many ) * smoothstep( r, r * .35, length( q - c - .25 - h * .5 ) ) * ( .4 + .6 * g.z ); }
${zones ? FACE_PAINT : ''}
vec4 skinAt( vec3 p, vec3 w ) { return texture2D( skinTile, p.zy ) * w.x + texture2D( skinTile, p.xz ) * w.y + texture2D( skinTile, p.xy ) * w.z; }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
skinRich = 1. - smoothstep( .035, .3, dot( diffuseColor.rgb, vec3( .3, .59, .11 ) ) ); skinDeep = mix( skinDeep, vec3( .42, .37, .35 ), skinRich );
vec4 sz = ${zones ? 'vZone' : 'vec4( 0. )'}; skinThin = sz.w + ${thins ? 'vThin' : 'skinBase'}; vec3 sn = normalize( vSkinN ), sw = pow( abs( sn ), vec3( 6. ) ); sw /= sw.x + sw.y + sw.z;
float lip = sz.z; ${zones ? 'diffuseColor.rgb = mix( faceMarks( diffuseColor.rgb, vFaceP ), diffuseColor.rgb, lip * .85 );' : ''} ${zones ? `{ float front = smoothstep( .02, .05, vFaceP.z ) * ( 1. - lip ), side = abs( vFaceP.x ); // the forehead a little more golden, the jaw cooler, thin skin below the eyes, warmth on nose and cheeks
	float brow = smoothstep( .025, .05, vFaceP.y ), jaw = smoothstep( faceAt.w + .004, faceAt.w - .02, vFaceP.y ); vec2 u = ( vec2( side, vFaceP.y ) - faceAt.xy + vec2( .003, .0165 ) ) / vec2( .017, .0062 );
	diffuseColor.rgb *= mix( vec3( 1. ), vec3( 1.012, 1.004, .94 ), front * brow ) * mix( vec3( 1. ), vec3( .99, .985, .99 ), front * jaw ) * mix( vec3( 1. ), vec3( .93, .885, .92 ), front * exp( - dot( u, u ) ) * .8 ) * mix( vec3( 1. ), vec3( 1.02, .93, .915 ), saturate( sz.x ) ); }` : ''}
diffuseColor.rgb *= mix( vec3( 1. ), mix( vec3( 1.04, .76, .78 ), vec3( 1.2, .72, .78 ), skinRich ), saturate( sz.x * skinBlush ) ); diffuseColor.rgb = mix( diffuseColor.rgb, skinLip.rgb, lip * skinLip.a ); diffuseColor.rgb = mix( diffuseColor.rgb, skinLid.rgb, saturate( - sz.x ) * skinLid.a );
${plain ? '' : `float blot = skinAt( vSkinP / .15, sw ).a - .5, fine = skinAt( vSkinP / .043 + .31, sw ).a - .5; // never one even colour
diffuseColor.rgb *= 1. + ( ( blot * vec3( .09, .22, .23 ) + fine * vec3( .08, .13, .14 ) ) * ( .12 + .88 * skinLook.w ) ) * ( 1. - lip * .5 );
diffuseColor.rgb *= mix( vec3( 1. ), vec3( .97, .985, 1.03 ), saturate( - blot * 2.2 ) * skinLook.w );
float freck = max( skinSpots( vSkinP, .0052, skinLook.x * .8, .3 ), skinSpots( vSkinP + 3.1, .0085, skinLook.x * .6, .24 ) ) * ( 1. - lip ) * ( .45 + .55 * sz.x + .3 * step( .001, skinBase ) );
diffuseColor.rgb *= mix( vec3( 1. ), mix( vec3( .74, .58, .48 ), vec3( .6, .52, .5 ), skinRich ), freck );
float mole = skinSpots( vSkinP + 7.7, .034, skinLook.y * .2, .05 ) * ( 1. - lip ), spot = skinSpots( vSkinP + 1.9, .021, skinLook.y * .34, .16 ) * ( 1. - lip );
diffuseColor.rgb *= mix( vec3( 1. ), vec3( .42, .3, .26 ), mole ) * mix( vec3( 1. ), vec3( 1.04, .74, .72 ), spot );
vec4 pore = skinAt( vSkinP / .03, sw ); skinPore = pore.b * skinLook.w * ( 1. - lip * .8 ); diffuseColor.rgb *= 1. - skinPore * vec3( .08, .12, .13 );`}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
roughnessFactor = clamp( roughnessFactor + .06 - sz.y * ( .06 + .34 * skinLook.z ) * ( 1. - lip * .25 ) - skinLook.z * .06 + skinPore * .22 ${plain ? '' : '+ blot * .05'}, .2, 1. ); skinDown = mix( .5, .85, skinRich ) * ( 1. - lip ); roughnessFactor = max( .2, roughnessFactor - skinRich * .07 );`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
skinSoft = normal;
${plain ? '' : `{ float near = 1. - smoothstep( .00012, .0009, length( fwidth( vSkinP ) ) ); if ( near > 0. ) { vec2 a = texture2D( skinTile, vSkinP.zy / .03 ).xy - .5, b = texture2D( skinTile, vSkinP.xz / .03 ).xy - .5, c = texture2D( skinTile, vSkinP.xy / .03 ).xy - .5;
vec3 lean = vec3( 0., a.y, a.x ) * sw.x + vec3( b.x, 0., b.y ) * sw.y + vec3( c.xy, 0. ) * sw.z; lean -= sn * dot( lean, sn );
if ( lip > .01 ) { float r = sin( vSkinP.x * 5200. + sin( vSkinP.y * 900. ) * 1.4 + sin( vSkinP.x * 1700. ) * 2. ); lean = mix( lean, vec3( r * .12, 0., 0. ), lip ); }
normal = normalize( normal - normalMatrix * lean * ( .02 + skinLook.w ) * near ); } }`}`)
      .replace('#include <lights_physical_pars_fragment>', THREE.ShaderChunk.lights_physical_pars_fragment.replace(LAMBERT, LIT));
  };
  return mat;
}
