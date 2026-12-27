import * as THREE from 'three';
import { wearOf } from './wear';

// Dirt where it gathers on a wall, and the shade there: along its foot, under the eaves, in corners, and below window sills,
// where rain runs off and leaves streaks. It is a thin sheet over the wall that only darkens what is behind it, so it lies on
// brick, paint and plaster alike, in any light. The sheet is as coarse as the wall itself: every corner of it says how far it
// is from each of these places, and the rest is worked out dot by dot.
//   soil: metres above the floor, metres below the ceiling, metres from the corner at either end
//   sill: metres below a window sill, metres from either end of that · AWAY: there is none · foul: 1 out of doors, 0 inside
export const AWAY = 60, dirt = { value: 1 }; // dirt: how much of it a room has (0 to 2)
export const setGrime = (d) => { dirt.value = wearOf(d, 'grime'); };

// packed: for buildings on a map: `color` says it all: below a sill and from its ends, or (less than nothing) below the eaves and from the corners
export function grimeMaterial(much = dirt, packed = false) {
  const m = new THREE.ShaderMaterial({
    uniforms: { much }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.MultiplyBlending, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: packed ? -40 : -2, toneMapped: false,
    vertexShader: `${packed ? 'attribute vec3 color;' : 'attribute vec4 soil; attribute vec3 sill; attribute float foul;'} varying vec4 vSoil; varying vec3 vSill, vAt; varying float vFoul;
#include <common>
#include <logdepthbuf_pars_vertex>
void main() { vAt = position; ${packed ? `bool low = color.r >= 0.; vSoil = low ? vec4( ${AWAY}. ) : vec4( ${AWAY}., - color.r, color.g, color.b ); vSill = low ? color : vec3( ${AWAY}. ); vFoul = 1.;` : 'vSoil = soil; vSill = sill; vFoul = foul;'}
gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1. );
#include <logdepthbuf_vertex>
}`,
    fragmentShader: `uniform float much; varying vec4 vSoil; varying vec3 vSill, vAt; varying float vFoul;
#include <common>
#include <logdepthbuf_pars_fragment>
float dice( vec3 p ) { p = fract( p * .3183099 + .1 ); p *= 17.; return fract( p.x * p.y * p.z * ( p.x + p.y + p.z ) ); }
float lump( vec3 x ) { vec3 i = floor( x ), f = fract( x ); f = f * f * ( 3. - 2. * f ); return mix( mix( mix( dice( i ), dice( i + vec3( 1., 0., 0. ) ), f.x ), mix( dice( i + vec3( 0., 1., 0. ) ), dice( i + vec3( 1., 1., 0. ) ), f.x ), f.y ), mix( mix( dice( i + vec3( 0., 0., 1. ) ), dice( i + vec3( 1., 0., 1. ) ), f.x ), mix( dice( i + vec3( 0., 1., 1. ) ), dice( i + vec3( 1., 1., 1. ) ), f.x ), f.y ), f.z ); }
void main() {
  #include <logdepthbuf_fragment>
  float side = min( vSoil.z, vSoil.w ); // (past the corner the sheet of the next wall takes over)
  if ( much <= 0. || side < ${packed ? '.012' : '0.'} || ( vSoil.x > 1.4 && vSoil.y > .9 && side > .8 && vSill.x > 1.9 ) ) discard;
  vec3 p = vAt + 40.; float big = lump( p * 1.9 ), mid = lump( p * 6.3 ), fine = lump( p * 27. ), ragged = big * .55 + mid * .3 + fine * .15;
  // the shade: soft, and the same everywhere · then the dirt: uneven, and thickest where the two sides meet
  float shade = .46 * exp( - vSoil.x / .16 ) + mix( .3, .5, vFoul ) * exp( - vSoil.y / mix( .2, .36, vFoul ) ) + .4 * exp( - side / mix( .15, .26, vFoul ) );
  float foot = ( 1. - smoothstep( 0., mix( .5, 1., vFoul ) * ( .15 + ragged * 1.35 ), vSoil.x ) ) * mix( .42, .72, vFoul ) * ( .45 + fine * .8 );
  float nook = ( 1. - smoothstep( 0., .1 + .28 * ragged, side ) ) * .4 * ( .5 + mid * .8 ), top = ( 1. - smoothstep( 0., .08 + .3 * ragged, vSoil.y ) ) * mix( .15, .4, vFoul );
  float run = 0.; if ( vSill.x < 2. ) {
    float in_ = min( vSill.y, vSill.z ), streak = lump( vec3( p.x * 17., p.y * .8, p.z * 17. ) ) * .65 + lump( vec3( p.x * 43., p.y * 1.7, p.z * 43. ) ) * .35, far = mix( .45, 1.15, vFoul ) * ( .25 + streak * 1.2 );
    run = ( smoothstep( .38, .78, streak ) * .75 + exp( - in_ / .06 ) * .4 ) * ( 1. - smoothstep( 0., far, vSill.x ) ) * smoothstep( -.01, .03, in_ ) * mix( .5, 1., vFoul ); shade += .5 * exp( - vSill.x / .07 );
  }
  float dirty = 1. - ( 1. - foot ) * ( 1. - nook ) * ( 1. - top ) * ( 1. - run ), k = min( much, 1.5 );
  vec3 c = ( 1. - min( .8, shade * min( much, 1.3 ) ) ) * mix( vec3( 1. ), mix( vec3( .3, .25, .18 ), vec3( .24, .25, .2 ), vFoul * big ), min( .85, dirty * k ) );
  gl_FragColor = vec4( c, 1. );
  #include <colorspace_fragment>
}` });
  m.userData.grime = true; return m;
}

// Gathers the sheets of a room. a, b: the two ends of a stretch of wall, [x, z], each with how far it is from the corners [from, to]
//   low0, low1, up0, up1: how high it reaches at each end · tall: up to the ceiling · below: { y, u0, u1 } the sill over it, and at: where the ends are along the wall
export class Grime {
  constructor() { this.p = []; this.soil = []; this.sill = []; this.foul = []; }
  sheet(a, b, { low, high, tall, below = null, at = [0, 0], out = false, lift = 0 }) {
    const put = (e, y, i) => { this.p.push(e.p[0], y, e.p[1]); this.soil.push(Math.max(0, y - lift), tall === null ? AWAY : Math.max(0, tall - y), e.from, e.to); if (below) this.sill.push(Math.max(0, below.y - y), at[i] - below.u0, below.u1 - at[i]); else this.sill.push(AWAY, AWAY, AWAY); this.foul.push(out ? 1 : 0); };
    for (const [e, y, i] of [[a, low[0], 0], [b, low[1], 1], [b, high[1], 1], [a, low[0], 0], [b, high[1], 1], [a, high[0], 0]]) put(e, y, i);
  }
  build() {
    if (!this.p.length) return null; const g = new THREE.BufferGeometry(); for (const [k, v, n] of [['position', this.p, 3], ['soil', this.soil, 4], ['sill', this.sill, 3], ['foul', this.foul, 1]]) g.setAttribute(k, new THREE.Float32BufferAttribute(v, n));
    const m = new THREE.Mesh(g, grimeMaterial()); m.name = 'grime'; m.userData.overlay = true; m.renderOrder = -1; m.raycast = () => {}; return m; // (it is not something to click on)
  }
}
