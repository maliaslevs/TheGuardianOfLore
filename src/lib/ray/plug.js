import * as THREE from 'three';
import '../room/softLight';
import { OCT } from './shaders';

// How a material takes its light from the rays instead of from shadow maps and light that is the same everywhere.
// Nothing changes for a material until it is given USE_RAYS, and then only while `raysOn` says there is something to read,
// and only in the picture the rays were sent for (a mirror looks from somewhere else).
//   raysGain: how much stronger the sun is where it falls into the room than on the land outside
//   raysA: light from round about, the sun's share · raysB: what is mirrored, the lamps' share · raysG: what the eye sees there (see shaders.js)
export const PLUG = { raysA: { value: null }, raysB: { value: null }, raysG: { value: null }, raysOn: { value: new THREE.Vector4() }, raysEye: { value: new THREE.Vector3() }, raysGain: { value: 1 } };
const add = (lib) => { for (const [k, u] of Object.entries(PLUG)) if (!lib.uniforms[k]) lib.uniforms[k] = { value: u.value?.clone ? u.value.clone() : u.value }; };
const C = THREE.ShaderChunk, put = (chunk, old, now) => { if (!C[chunk].includes(old)) { console.warn(`Ray tracing: ${chunk} has changed`); return; } C[chunk] = C[chunk].replace(old, () => now); };
if (!C.lights_pars_begin.includes('USE_RAYS')) {
  add(THREE.ShaderLib.physical); add(THREE.ShaderLib.standard);
  C.lights_pars_begin += `
#ifdef USE_RAYS
uniform highp sampler2D raysA; uniform highp sampler2D raysB; uniform highp sampler2D raysG; uniform vec4 raysOn; uniform vec3 raysEye; uniform float raysGain;
vec3 raysRound, raysShine; float raysSun, raysLamp; bool raysAt = false;
${OCT}
void readRays( vec3 N, float d ) {
  vec2 f = gl_FragCoord.xy / raysOn.zw * raysOn.xy - .5; ivec2 c = ivec2( floor( f ) ), most = ivec2( raysOn.xy ) - 1; vec2 k = f - vec2( c ); vec4 A = vec4( 0. ), B = vec4( 0. ); float sum = 0., room = d * .008 + .004 + fwidth( d ) * raysOn.z / raysOn.x * 1.6;
  for ( int i = 0; i < 4; i ++ ) { ivec2 o = ivec2( i & 1, i >> 1 ), x = clamp( c + o, ivec2( 0 ), most ); vec4 g = texelFetch( raysG, x, 0 ); float w = ( o.x == 1 ? k.x : 1. - k.x ) * ( o.y == 1 ? k.y : 1. - k.y ) + .01;
    if ( g.z <= 0. || g.w > 7. ) w *= 1e-6; else w *= exp( - abs( g.z - d ) / room * 1.5 ) * ( pow( max( dot( N, octOut( g.xy ) ), 0. ), 16. ) + 1e-3 ) + 1e-5;
    A += texelFetch( raysA, x, 0 ) * w; B += texelFetch( raysB, x, 0 ) * w; sum += w; }
  if ( sum < .02 ) for ( int i = 0; i < 16; i ++ ) { ivec2 o = ivec2( i & 3, i >> 2 ) - 1; if ( o.x >= 0 && o.x < 2 && o.y >= 0 && o.y < 2 ) continue; ivec2 x = clamp( c + o, ivec2( 0 ), most ); vec4 g = texelFetch( raysG, x, 0 ); if ( g.z <= 0. || g.w > 7. ) continue;
    vec2 e = vec2( o ) - k; float w = exp( - dot( e, e ) * .6 ) * exp( - abs( g.z - d ) / room * 1.5 ) * pow( max( dot( N, octOut( g.xy ) ), 0. ), 16. ); A += texelFetch( raysA, x, 0 ) * w; B += texelFetch( raysB, x, 0 ) * w; sum += w; }
  A /= sum; B /= sum; raysRound = A.rgb; raysSun = A.a; raysShine = B.rgb; raysLamp = B.a;
}
#endif
`;
  put('lights_fragment_begin', 'IncidentLight directLight;', `IncidentLight directLight;
#ifdef USE_RAYS
	raysAt = raysOn.x > .5 && distance( cameraPosition, raysEye ) < .0005; if ( raysAt ) readRays( inverseTransformDirection( nonPerturbedNormal, viewMatrix ), vViewPosition.z );
#endif`);
  put('lights_fragment_begin', '#if ( NUM_SPOT_LIGHTS > 0 ) && defined( RE_Direct )', `#if defined( USE_RAYS ) && ( NUM_POINT_LIGHTS > 0 )
	if ( raysAt ) { reflectedLight.directDiffuse *= raysLamp; reflectedLight.directSpecular *= raysLamp; }
#endif
#if ( NUM_SPOT_LIGHTS > 0 ) && defined( RE_Direct )`);
  put('lights_fragment_begin', 'directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ]', `#ifdef USE_RAYS
		if ( raysAt ) directLight.color *= raysSun * raysGain; else
		#endif
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ]`);
  C.lights_fragment_maps += `
#if defined( USE_RAYS ) && defined( RE_IndirectDiffuse )
	if ( raysAt ) { irradiance = PI * raysRound; iblIrradiance = vec3( 0. );
	#if defined( RE_IndirectSpecular )
		radiance = mix( raysShine, raysRound, smoothstep( .44, .6, material.roughness ) ); clearcoatRadiance = raysShine;
	#endif
	}
#endif
`;
}
// what lies in full light is far brighter than a screen can show, and no edge against it would look smooth: it is held back, but not what shines itself
if (!C.opaque_fragment.includes('USE_RAYS')) C.opaque_fragment = `
#ifdef USE_RAYS
	if ( raysAt ) { vec3 lit = max( outgoingLight - totalEmissiveRadiance, vec3( 0. ) ); float hot = max( lit.r, max( lit.g, lit.b ) ); if ( hot > .8 ) outgoingLight = totalEmissiveRadiance + lit * ( .8 + .75 * ( 1. - exp( - ( hot - .8 ) / .75 ) ) ) / hot; }
#endif
${C.opaque_fragment}`;
// may this one be lit by rays? (what can be seen through can't: they were sent to what lies behind it)
export const takesRays = (m) => !!m?.isMeshStandardMaterial && !(m.transparent && m.opacity < 0.95) && !(m.transmission > 0) && m.blending !== THREE.AdditiveBlending && m.visible !== false && m.colorWrite !== false && !m.wireframe;
