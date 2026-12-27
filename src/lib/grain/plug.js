import * as THREE from 'three';
import { OVER } from './stuff';

// What things are made of, seen from close by: the grain of wood, the threads of cloth, pits in stone, scratches in metal.
// It is laid over whatever colour or pattern a material has, in metres, from three sides, so nothing needs texture coordinates.
// Nothing changes for a material until it is given USE_GRAIN (see wear.js).
//   grainMap: a picture for each kind of stuff (see stuff.js): which way it leans, how rough it is, how light
//   grainSet: which picture, how strong, metres one covers, how worn its edges are · grainFree: a drawn-on wood grain gives way to this one: how light it was, or 0
//   grainUse: what lies over it: fingerprints, dust, hairline scratches, and how it takes the light (1: as it is) · GRAIN_BRUSHED: light is drawn out across the way it was brushed
//   the corners of a shape may say how far each is from the edges of the face it is on: `rim` (see rimOf() in wear.js)
//   the corners of a shape may say which way its grain runs, and where in the picture it begins: `grain` (see along() in wear.js)
//   grainFoot: for the walls of a room that is not built from a floorplan: dirt and shade along their foot (the others have a sheet over them, see grime.js)
//   grainAir: for what reflects the room itself (see reflect.js): how strong the even light of softRoom() is, which it still has besides
export const GRAIN = { grainMap: { value: null } };
const C = THREE.ShaderChunk;
if (!C.uv_pars_vertex.includes('USE_GRAIN')) {
  for (const lib of [THREE.ShaderLib.physical, THREE.ShaderLib.standard]) Object.assign(lib.uniforms, { grainMap: { value: null }, grainSet: { value: new THREE.Vector4(0, 0, 1, 0) }, grainFree: { value: 0 }, grainUse: { value: new THREE.Vector4(0, 0, 0, 1) }, grainAir: { value: 0 }, grainFoot: { value: 0 } });
  C.uv_pars_vertex += `
#ifdef USE_GRAIN
attribute vec4 grain; attribute vec4 rim; varying vec4 vRim;
varying vec3 vGrainP; flat varying vec3 vGrainD; flat varying vec3 vGrainE; flat varying float vGrainS;
#endif
`;
  C.project_vertex += `
#ifdef USE_GRAIN
{ mat3 gm = mat3( modelMatrix );
#ifdef USE_INSTANCING
  gm = gm * mat3( instanceMatrix );
#endif
  vec3 gs = max( vec3( length( gm[0] ), length( gm[1] ), length( gm[2] ) ), vec3( 1e-6 ) ), gd = dot( grain.xyz, grain.xyz ) > .1 ? normalize( grain.xyz ) : vec3( 0., 1., 0. ), ge = normalize( cross( gd, abs( gd.y ) < .9 ? vec3( 0., 1., 0. ) : vec3( 1., 0., 0. ) ) ), gp = position * gs; vGrainS = grain.w;
#ifdef USE_INSTANCING
  vGrainS = fract( dot( instanceMatrix[3].xyz, vec3( 7.13, 3.71, 5.37 ) ) );
#endif
  vGrainP = vec3( dot( gp, gd ), dot( gp, ge ), dot( gp, cross( gd, ge ) ) ) + vGrainS * vec3( 3.7, 5.3, 2.9 );
  vRim = rim * ( min( min( rim.x, rim.y ), min( rim.z, rim.w ) ) > .5 ? ( gs.x + gs.y + gs.z ) / 3. : 0. );
  vGrainD = mat3( viewMatrix ) * ( gm * ( gd / gs ) ); vGrainE = mat3( viewMatrix ) * ( gm * ( ge / gs ) ); }
#endif
`;
  C.uv_pars_fragment += `
#ifdef USE_GRAIN
uniform mediump sampler2DArray grainMap; uniform vec4 grainSet; uniform float grainFree; uniform float grainAir; uniform float grainFoot; uniform vec4 grainUse; varying vec4 vRim; float grainLean = 0.; vec3 grainDrawn = vec3( 0. ), grainAlong = vec3( 0., 1., 0. ); float grainComb = 0.;
float grainDice( vec2 p ) { return fract( sin( dot( p, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ); }
varying vec3 vGrainP; flat varying vec3 vGrainD; flat varying vec3 vGrainE; flat varying float vGrainS;
#endif
`;
  // (some materials draw their picture in a way of their own, and never come by here)
  C.map_fragment += `
#if defined( USE_GRAIN ) && defined( USE_MAP )
  grainDrawn = sampledDiffuseColor.rgb;
#endif
`;
  C.normal_fragment_maps += `
#ifdef USE_GRAIN
{
  vec3 gd = normalize( vGrainD ), ge = normalize( vGrainE - gd * dot( vGrainE, gd ) ), gf = cross( gd, ge ), gn = vec3( dot( nonPerturbedNormal, gd ), dot( nonPerturbedNormal, ge ), dot( nonPerturbedNormal, gf ) ), w = gn * gn; w *= w; w *= w; w /= w.x + w.y + w.z;
  vec3 px3 = dFdx( vGrainP ), py3 = dFdy( vGrainP ), lean = vec3( 0. ); vec2 on = vec2( 0. ); vec4 s; float px = length( abs( px3 ) + abs( py3 ) ), broad = 0., edge = 0., hard = ( grainSet.x > 5.5 && grainSet.x < 7.5 ) || ( grainSet.x > 9.5 && grainSet.x < 10.5 ) ? 1. : 0.;
  // the face it is on: across it and up it, in metres
  vec2 at, ax, ay; vec3 across, along; float side; if ( w.y >= w.z && w.y >= w.x ) { at = vGrainP.zx; ax = px3.zx; ay = py3.zx; across = gf; along = gd; side = 1.; } else if ( w.z >= w.x ) { at = vGrainP.yx; ax = px3.yx; ay = py3.yx; across = ge; along = gd; side = 2.; } else { at = vGrainP.yz; ax = px3.yz; ay = py3.yz; across = ge; along = gf; side = 3.; }
  grainAlong = along;
  roughnessFactor = grainUse.w > 1. ? roughnessFactor * ( 1.55 - .55 * grainUse.w ) : mix( 1., roughnessFactor, grainUse.w );
  float gloss = 1. - smoothstep( .3, .66, roughnessFactor );
  if ( grainSet.y > 0. ) {
    vec3 q = vGrainP / grainSet.z, qx = px3 / grainSet.z, qy = py3 / grainSet.z; float amt = grainSet.y;
    if ( w.y > .04 ) { s = textureGrad( grainMap, vec3( q.zx, grainSet.x ), qx.zx, qy.zx ) - .5; lean += w.y * ( s.x * gf + s.y * gd ); on += w.y * s.zw; }
    if ( w.z > .04 ) { s = textureGrad( grainMap, vec3( q.yx, grainSet.x ), qx.yx, qy.yx ) - .5; lean += w.z * ( s.x * ge + s.y * gd ); on += w.z * s.zw; }
    if ( w.x > .04 ) { s = textureGrad( grainMap, vec3( q.yz, grainSet.x < .5 ? 1. : grainSet.x ), qx.yz, qy.yz ) - .5; lean += w.x * ( s.x * ge + s.y * gf ); on += w.x * s.zw; }
    // the same again, much larger: no two places are quite alike
    broad = textureGrad( grainMap, vec3( at / grainSet.z * .173 + .37, grainSet.x ), ax / grainSet.z * .173, ay / grainSet.z * .173 ).a - .5;
    if ( grainFree > 0. && grainDrawn.g > 0. ) diffuseColor.rgb *= grainFree / max( dot( grainDrawn, vec3( .333 ) ), .05 );
    float tone = 1. + amt * ( on.y * 1.15 + broad * .55 + ( grainSet.x < .5 ? ( vGrainS - .5 ) * .16 : 0. ) );
    diffuseColor.rgb *= max( tone, .2 );
    roughnessFactor = clamp( roughnessFactor + amt * ( on.x * .55 + broad * .14 ) * ( .35 + roughnessFactor ), .03, 1. );
    lean *= amt * 1.5 * ( hard > 0. ? 1. : 1. - gloss * .6 ); // (varnish fills the grain, and is smooth itself)
  }
  // edges are rubbed bare first, unevenly: where it bends sharply, and in from the edges of a flat face
  if ( grainSet.w > 0. ) {
    float bend = length( fwidth( nonPerturbedNormal ) ) / max( px, 1e-6 ), rd = min( min( vRim.x, vRim.y ), min( vRim.z, vRim.w ) ), flat_ = rd > .5 ? ( rd - 1. ) * .00025 : 1.; bend = rd > .5 ? 0. : smoothstep( 45., 150., bend );
    if ( px < .009 && ( bend > 0. || flat_ < .03 ) ) {
      float hit = textureGrad( grainMap, vec3( at / .23 + vGrainS, ${OVER.dust}. ), ax / .23, ay / .23 ).z * 1.7 + broad * .5 + on.y * .35, much = min( grainSet.w * 1.7, 2.2 ); // (some places are knocked more than others)
      edge = bend * smoothstep( .1, .6, hit ); float reach = ( .0005 + .012 * smoothstep( .3, 1., hit ) ) * much; edge = max( edge, ( 1. - smoothstep( reach * .45, reach, flat_ ) ) * smoothstep( .16, .42, hit * ( .5 + .5 * much ) ) );
      edge *= min( grainSet.w * 1.5, 1. ) * ( 1. - smoothstep( .003, .009, px ) );
    }
    vec3 under = hard > 0. ? diffuseColor.rgb * 1.2 + .1 : grainSet.x > 7.5 && grainSet.x < 8.5 ? mix( vec3( .4, .35, .29 ), diffuseColor.rgb, .4 ) : mix( vec3( dot( diffuseColor.rgb, vec3( .3, .6, .1 ) ) ), diffuseColor.rgb, .72 ) * 1.55 + .055; // (bare metal · what was under the paint · the pale inside of wood and stone)
    diffuseColor.rgb = mix( diffuseColor.rgb, under, edge * .8 );
    roughnessFactor = mix( roughnessFactor, hard > 0. ? roughnessFactor * .72 : min( 1., roughnessFactor + .22 ), edge ); gloss *= 1. - edge * .7;
  }
  #ifdef GRAIN_BRUSHED
  grainComb = .66 * min( grainSet.y, 1. );
  #endif
  // ── over it all ── hairlines, that catch the light as one goes by
  float film = 0., high = cameraPosition.y - dot( vViewPosition, viewMatrix[1].xyz );
  if ( grainUse.z > 0. && gloss > 0. && px < .0045 ) {
    float k = grainUse.z * gloss * ( 1. - smoothstep( .001, .0045, px ) ) * .55; s = textureGrad( grainMap, vec3( at / .125, ${OVER.fine}. ), ax / .125, ay / .125 );
    lean += ( ( s.x - .5 ) * across + ( s.y - .5 ) * along ) * k * 1.7; roughnessFactor += ( s.z * .34 + s.w * .05 ) * k; diffuseColor.rgb += s.z * .05 * k * ( 1. - metalnessFactor );
  }
  // where fingers have been: at the height of hands, here and there, and never twice the same way up
  if ( grainUse.x > 0. && gloss > 0. && px < .0036 ) {
    vec2 t = at / .12, c = floor( t ) + side * 31. + vGrainS * 57.; float d1 = grainDice( c ), d2 = grainDice( c + 7.7 ); vec2 turn = vec2( d1 < .5 ? 1. : -1., fract( d1 * 8. ) < .5 ? 1. : -1. );
    s = textureGrad( grainMap, vec3( t * turn, ${OVER.prints}. ), ax / .12 * turn, ay / .12 * turn );
    float many = .27 * min( grainUse.x, 2. ) * smoothstep( .2, .6, high ) * ( 1. - .6 * smoothstep( 1.7, 2.4, high ) ), there = smoothstep( 1. - many, 1.04 - many, fract( d2 + s.w * 2. ) );
    film = s.z * 2. * there * gloss * min( 1.5, .5 + grainUse.x * .5 ) * ( 1. - smoothstep( .0014, .0036, px ) );
    lean += ( ( s.x - .5 ) * turn.x * across + ( s.y - .5 ) * turn.y * along ) * film; roughnessFactor += film * .24; diffuseColor.rgb = mix( diffuseColor.rgb, vec3( .5, .49, .47 ), film * .055 * ( 1. - metalnessFactor * .6 ) );
  }
  if ( grainFoot > 0. && high < 1.2 && high > -.05 ) {
    float rag = textureGrad( grainMap, vec3( at / 1.9, ${OVER.dust}. ), ax / 1.9, ay / 1.9 ).z * 1.6 + broad, stands = smoothstep( .75, .4, abs( dot( nonPerturbedNormal, viewMatrix[1].xyz ) ) );
    float foot = ( 1. - smoothstep( 0., .12 + max( 0., rag ) * .55, high ) ) * .5 * stands, shade = .46 * exp( - max( high, 0. ) / .16 ) * stands;
    diffuseColor.rgb *= ( 1. - min( .8, shade * min( grainFoot, 1.3 ) ) ) * mix( vec3( 1. ), vec3( .3, .25, .18 ), min( .85, foot * min( grainFoot, 1.5 ) ) ); roughnessFactor += foot * .2 * grainFoot;
  }
  // dust lies on what faces up, thicker where no one reaches, and shows most when one looks along it
  float up = grainUse.y > 0. ? smoothstep( .5, .92, dot( nonPerturbedNormal, viewMatrix[1].xyz ) ) * grainUse.y * mix( .6, 1.35, smoothstep( .3, 2.1, high ) ) : 0.;
  if ( up > 0. ) {
    s = textureGrad( grainMap, vec3( at / .33, ${OVER.dust}. ), ax / .33, ay / .33 ); float drift = textureGrad( grainMap, vec3( at / 2.3 + .21, ${OVER.dust}. ), ax / 2.3, ay / 2.3 ).z * 2.;
    float lies = up * ( .01 + s.z * 2. * .022 + drift * .014 ) * ( 1. - film * .75 ) * ( 1. - edge * .7 ), d = 1. - exp( - lies / max( dot( nonPerturbedNormal, normalize( vViewPosition ) ), .22 ) ); d = min( .85, d + s.w * 2. * min( up, 1.2 ) * .22 * ( 1. - smoothstep( .001, .003, px ) ) );
    diffuseColor.rgb = mix( diffuseColor.rgb, vec3( .47, .44, .4 ), d ); roughnessFactor = mix( roughnessFactor, .95, min( 1., d * 2. ) ); metalnessFactor *= 1. - d; grainComb *= 1. - d; film += d * 2.;
  }
  roughnessFactor = clamp( roughnessFactor, .03, 1. ); if ( opacity < .95 ) diffuseColor.a = min( 1., diffuseColor.a + film * .16 );
  lean -= nonPerturbedNormal * dot( lean, nonPerturbedNormal ); normal = normalize( normal - lean );
  grainLean = dot( - lean, normalize( viewMatrix[1].xyz * .8 + normalize( vViewPosition ) * .35 ) );
}
#endif
`;
  // light on brushed metal is drawn out across the lines: the library can do that by itself, but only along a picture's own edges
  const swap = (chunk, a, b) => { if (!C[chunk].includes(a)) { console.warn(`Materials: ${chunk} has changed`); return; } C[chunk] = C[chunk].replace(a, () => b); };
  C.uv_pars_fragment += `
#ifdef GRAIN_BRUSHED
#define USE_ANISOTROPY
#endif
`;
  swap('envmap_physical_pars_fragment', 'vec3 worldNormal = inverseTransformDirection( normal, viewMatrix );', `vec3 worldNormal = inverseTransformDirection( normal, viewMatrix );
			#ifdef USE_GRAIN
			if ( grainAir > 0. ) return PI * grainAir * vec3( .96, .95, .936 ) * ( 1. + .28 * worldNormal.y );
			#endif`);
  swap('normal_fragment_begin', '|| defined( USE_ANISOTROPY )', '|| ( defined( USE_ANISOTROPY ) && ! defined( GRAIN_BRUSHED ) )');
  swap('lights_physical_fragment', '#ifdef USE_ANISOTROPY', '#if defined( USE_ANISOTROPY ) && ! defined( GRAIN_BRUSHED )');
  C.lights_physical_fragment += `
#ifdef GRAIN_BRUSHED
	material.anisotropy = grainComb; material.anisotropyB = normalize( grainAlong - normal * dot( grainAlong, normal ) ); material.anisotropyT = cross( material.anisotropyB, normal );
	material.alphaT = mix( pow2( material.roughness ), 1.0, pow2( material.anisotropy ) );
#endif
`;
  // (light that comes from everywhere shows it a little too: what leans up is lighter)
  C.lights_fragment_maps += `
#if defined( USE_GRAIN ) && defined( RE_IndirectDiffuse )
	irradiance *= clamp( 1. + grainLean * .9, .5, 1.5 );
#endif
`;
}
