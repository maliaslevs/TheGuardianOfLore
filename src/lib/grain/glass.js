import * as THREE from 'three';

// Window glass: clear when one looks straight through it, a mirror when one looks along it, and faintly green-blue, more so the
// more glass one looks through. It is never quite flat, so what it mirrors ripples a little as one goes by.
// (Not `transmission`: that draws the whole room once more, and hides everything else that can be seen through.)
//   color: its tint · opacity: how much of it there is, looking straight through
//   mirror: how much it mirrors beside other windows: less where what lies behind it is black, or where there is glass all round
//   solid: nothing is to be seen behind it · sky: colours of a sky for it to mirror, where nothing has taken a picture of what is around (see glassSky)
export const GLASS_TINT = '#9ad6c8', GLASS_DARK = '#1f3236';
// How the windows of a room look, for people to choose (each 0 to 2)
export const PANES = [['glass_shine', 'Reflections', 'How much of the room and its lamps the windows mirror. It shows most at night, and when you look along the glass.'], ['glass_tint', 'Green-blue tint', 'The colour of thick window glass. None: perfectly clear.']];
export const paneOf = (d, k) => (Number.isFinite(d?.[k]) ? Math.max(0, Math.min(2, d[k])) : 1);
const room = { glassTint: { value: 1 }, glassShine: { value: 1 } }, usual = { glassTint: { value: 1 }, glassShine: { value: 1 } };
export const setPanes = (d) => { room.glassTint.value = paneOf(d, 'glass_tint'); room.glassShine.value = paneOf(d, 'glass_shine'); };
const WHITE = new THREE.Color('#ffffff'), T = new THREE.Color(GLASS_TINT);
// the colour somebody chose for the glass of a room, as glass would have it
export const glassHue = (c, hex) => c.set(hex || WHITE).lerp(T, 0.45);

// low, top: the sky at the horizon and above · ground: what lies below
export const glassSky = () => ({ skyLow: { value: new THREE.Color('#cfdde8') }, skyTop: { value: new THREE.Color('#5d8fc4') }, skyGround: { value: new THREE.Color('#5a5a4c') } });
export const setGlassSky = (s, low, top, night = 0) => { s.skyLow.value.set(low); s.skyTop.value.set(top); s.skyGround.value.set('#5a5a4c').lerp(new THREE.Color('#0b0e14'), night); };

// the sky over a map, for the windows of everything that stands on it. h: see skyAt in lib/sky, or null for the usual one
export const MAP_SKY = glassSky(); export const setMapSky = (h) => (h ? setGlassSky(MAP_SKY, h.low, h.top, h.night) : setGlassSky(MAP_SKY, '#cfdde8', '#5d8fc4'));

export function windowGlass({ color, opacity = 0.15, mirror = 1, solid = false, sky = null, own = true, ...more } = {}) {
  const m = new THREE.MeshPhysicalMaterial({ color: color || (solid ? GLASS_DARK : GLASS_TINT), roughness: 0.04, metalness: 0, ior: 1.52, specularIntensity: 1, side: THREE.DoubleSide, ...(solid ? {} : { transparent: true, opacity, depthWrite: false }), ...more });
  m.forceSinglePass = true; m.userData.window = true; const u = { ...(own && !sky ? room : usual), ...sky, glassMirror: { value: mirror } }; // (its two faces are the same sheet)
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPane;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPane = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vPane; uniform float glassTint, glassShine, glassMirror;${sky ? ' uniform vec3 skyLow, skyTop, skyGround;' : ''}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ vec3 q = vPane; normal = normalize( normal + mat3( viewMatrix ) * ( vec3( sin( q.y * 3.1 + sin( q.z * 1.7 + q.x ) * 1.4 ), sin( q.x * 2.3 + q.z * 2.9 + sin( q.y * 2.1 ) ), sin( q.y * 2.7 + q.x * 1.3 + 2. ) ) * .006 ) ); }`)
      .replace('#include <opaque_fragment>', `
{
  float at = clamp( abs( dot( normal, normalize( vViewPosition ) ) ), 0., 1. ), one = .043 + .957 * pow( 1. - at, 5. ), both = 2. * one / ( 1. + one ), back = min( .92, both * 1.25 * glassShine * glassMirror ); // (light comes back from the front of it and from the back)
  ${sky ? `vec3 way = inverseTransformDirection( reflect( - normalize( vViewPosition ), normal ), viewMatrix ); float up = way.y;
  vec3 seen = up > 0. ? mix( skyLow, skyTop, pow( up, .55 ) ) : mix( skyLow, skyGround, smoothstep( 0., .16, - up ) ); vec3 shine = seen * back * ${solid ? '1.5' : '1.1'} + min( reflectedLight.directSpecular * 1.6 * glassShine, vec3( 5. ) );`
    : 'vec3 shine = min( totalSpecular * 2.3 * glassShine * glassMirror, vec3( 5. ) );'}
  ${solid ? 'outgoingLight = totalDiffuse * ( 1. - back ) + shine + totalEmissiveRadiance;'
    : `float body = 1. - pow( 1. - min( .95, diffuseColor.a * ( .15 + .85 * glassTint ) ), 1. / max( at, .28 ) ), much = 1. - ( 1. - body ) * ( 1. - back * .85 );
  outgoingLight = ( mix( vec3( dot( totalDiffuse, vec3( .333 ) ) ), totalDiffuse, min( 1.5, glassTint ) ) * body * .8 + shine + totalEmissiveRadiance ) / max( much, .004 ); diffuseColor.a = much;`}
}
#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `pane${solid ? 1 : 0}${sky ? 1 : 0}`; return m;
}
