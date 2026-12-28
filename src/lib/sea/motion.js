import { MOVES } from './creatures';

// How the sea creatures move their bodies, on the graphics card: tails beat, eels wind, rays flap their wings, crabs step,
// octopuses feel their way, turtles fly, whales go up and down, jellyfish close and open. Every one of a shoal has its own moment of it.
//   beat (one for each that is drawn): x how far it is through its stroke (it goes on by the distance swum, so nobody glides),
//   y how hard it swims, z how sharply it turns, w something of its own, 0–1
const WAYS = Object.keys(MOVES); // (their order is what `way` says in the shader)
const HEAD = `attribute vec2 limb; attribute float shine; attribute vec4 beat; uniform float way; varying vec3 vOwn; varying vec4 vLimb;
void swims(inout vec3 p) {
  float b = .5 - p.z, far = limb.y, part = limb.x, t = beat.x, k = beat.y, side = p.x < 0. ? -1. : 1.;
  if (way < 3.5) { // fish, tuna, shark, eel: a wave runs down the body, widest at the tail
    float wide = way < .5 ? .014 + .105 * b * b : way < 1.5 ? .008 + .1 * b * b * b * b : way < 2.5 ? .018 + .1 * b * b : .03 + .085 * b, waves = way < .5 ? 4.4 : way < 1.5 ? 3.2 : way < 2.5 ? 4.4 : 7.;
    p.x += sin(t - b * waves) * wide * k; if (part > 12.5 && part < 14.5) p.y += sin(t * .5 + .8) * far * (way < .5 ? .05 : .025);
  } else if (way < 5.5) { // puffers and anglerfish: the tail and the little fins do it all
    p.x += sin(t - b * 3.) * b * b * b * b * .13 * k; if (part > 12.5 && part < 14.5) { p.z += sin(t * 1.7 + side) * far * .05; p.y += cos(t * 1.7 + side) * far * .04; }
    if (way > 4.5 && shine > 1.5 && p.z > .35) { p.y += sin(t * .35 + beat.w * 9.) * .025; p.x += sin(t * .23) * .03; }
  } else if (way < 6.5) { // rays
    float a = part > 19.5 ? far : abs(p.x) / .42, w = t - a * 1.5 + p.z * .9; p.y += (sin(w) * .24 + .03) * pow(a, 1.7) * k; p.x *= 1. - .1 * a * k * (.5 + .5 * sin(w * 2.)); if (b > .62) p.x += sin(t * .5 - b * 4.) * (b - .62) * .22;
  } else if (way < 7.5) { // squid
    if (part == 8.) { p.x += sin(t * .6 - far * 3.2 + p.y * 9.) * far * .035; p.y += cos(t * .5 - far * 2.6 + p.x * 9.) * far * .03; p.xy *= 1. - .25 * far * k * (.5 + .5 * sin(t)); }
    else if (part != 11.) { p.xy *= 1. + .06 * sin(t) * k; if (part < 11.5 || part > 12.5) { float f = max(0., abs(p.x) - .09); p.y += sin(t * 1.3 + p.z * 16.) * f * .4; } } // (a shell keeps its shape)
  } else if (way < 9.5) { // crabs step sideways, hermit crabs ahead
    if (part == 6. || part == 7.) { float w = t + (side > 0. ? 3.14159 : 0.) + floor(p.z * 7. + 9.) * 3.14159, go = cos(w) * far * .085 * k; if (way < 8.5) p.x += go; else p.z += go; p.y += max(0., sin(w)) * far * .07 * k; }
    else if (part == 4. || part == 5.) { p.y += sin(t * .21 + side * 1.3) * far * .035; p.x += cos(t * .17 + side) * far * .02; } else p.y += abs(sin(t)) * .008 * k;
  } else if (way < 10.5) { // snails
    if (part < .5) p.z += sin(t - p.z * 14.) * .012 * k; if (part < .5 && p.y > .1 && p.z > .2) p.x += sin(t * .4 + p.z * 5.) * (p.y - .1) * .14;
  } else if (way < 11.5) { // crayfish, prawns and shrimp
    float leg = clamp((-p.y - .045) * 11., 0., 1.); if (part < .5 && p.z < .3) { float w = t + p.z * 34. + side * 1.57; p.z += cos(w) * leg * .035 * k; p.y += max(0., sin(w)) * leg * .03 * k; } if (part == 1.) p.y += sin(t * .35) * far * .02; if (p.z > .42) p.x += sin(t * .27 + p.y * 6.) * (p.z - .42) * .4;
  } else if (way < 12.5) { // octopus
    float a = atan(p.x, p.z), w = t - far * 2.2 + floor(a / .7854 + 4.5) * 2.4; if (part > 8.5) { p.y += max(-.02, sin(w)) * far * .1; p.xz *= 1. + cos(w) * far * .12; p.xz += vec2(p.z, -p.x) * sin(w * .7) * far * .22; } else { float up = max(0., p.y); p.xz *= 1. + .035 * sin(t * .8) * min(1., up * 5.); p.x += sin(t * .4) * up * .06; p.z -= up * up * .28; }
  } else if (way < 13.5) { // turtles: the front flippers beat like wings, the hind ones steer
    if (part > 12.5 && part < 14.5) { float a = pow(far, 1.25), w = sin(t - far * .7); p.y += w * a * .3 * k; p.z += cos(t) * a * .09 * k; p.x *= 1. - .16 * a * w * w * k; } else if (part == 4. || part == 5.) { p.y += sin(t * .5 + side) * far * .035; p.x += cos(t * .5 + side) * far * .02; }
    else { p.y -= sin(t) * .012 * k; if (part < .5 && p.z > .22) { p.x += sin(t * .23 + beat.w * 6.) * (p.z - .22) * .22; p.y += sin(t * .31 + beat.w * 9.) * (p.z - .22) * .12; } }
  } else if (way < 14.5) { // whales, dolphins and seals: the tail goes up and down
    p.y += sin(t - b * 2.7) * (.006 + .115 * b * b * b) * k; if (part > 12.5 && part < 14.5) { p.y += sin(t * .45 + .8) * far * .035; p.z += cos(t * .45) * far * .015; } p.x += beat.z * (b - .4) * (b - .4) * .8;
  } else if (way < 15.5) { // jellyfish: the bell closes and opens, and all that hangs from it follows
    float q = .5 + .5 * sin(t), shut = q * q * k, edge = part < .5 ? far * far : part == 8. ? 1. - far * .75 : 0.; p.xz *= 1. - .27 * shut * edge; if (part < .5) p.y += (.05 * far - .015) * shut; else p.y += .035 * shut * (1. - far);
    if (part == 8. || part == 12.) { float f = far * far; p.x += (sin(t * .55 - far * 5. + p.z * 7. + beat.w * 6.) * .085 + sin(t * .21) * .05) * f; p.z += (cos(t * .47 - far * 4.4 + p.x * 7.) * .085 + cos(t * .17) * .05) * f; p.y += shut * f * .05; }
    if (part > 12.5 && part < 14.5) { p.y += sin(t - far * .9) * far * .13; p.x *= 1. - .1 * far * (.5 + .5 * sin(t)); }
  } else if (way < 16.5) { // sea horses: only the little fins whirr
    if (part > 14.5) p.x += sin(t * 5. + p.y * 60.) * far * .016; else if (part > 12.5) { p.x += sin(t * .9 + p.z * 13.) * far * .03; p.y += sin(t * .7 + p.z * 9.) * far * .02; p.z += cos(t * .8 + p.z * 11.) * far * .03; }
    p.x += sin(t * .35 + p.y * 3.) * .012; p.z += sin(t * .27 + p.y * 2.) * .01;
  } else if (way < 17.5) { // stars creep, urchins feel about with their spines
    if (part == 9.) { float a = atan(p.x, p.z); p.y += max(0., sin(t + a * 3.)) * far * far * .035 * k; } else if (part == 10.) { p.x += sin(t * 1.7 + p.z * 19. + p.y * 11.) * far * .018; p.z += cos(t * 1.4 + p.x * 17.) * far * .018; }
  } else { // sea serpents: in coils that rise and sink
    float a = smoothstep(.06, .4, b); p.y += (sin(t - b * 13.) * .042 - sin(t) * .006) * a * (.7 + .3 * k); p.x += sin(t * .5 - b * 6.) * .05 * b + beat.z * (b - .4) * (b - .4) * 1.5; if (part > 12.5 && part < 14.5) p.y += sin(t * .8 + side) * far * .008; if (part > 14.5) p.x += sin(t * 1.6 - p.z * 40.) * far * .004;
  }
  if (way < 5.5) p.x += beat.z * (b - .4) * (b - .4);
}`;
const SKIN = `varying vec3 vOwn; varying vec4 vLimb;`;
// scales on the skin, rays in the fins, wet eyes, and what gives light of its own; only as near as they can be made out
const MARKS = `#include <color_fragment>
{ float fin = step(12.5, vLimb.x) * step(vLimb.x, 19.) * step(vLimb.w, 12.5), fishy = step(vLimb.w, 5.5), fine = 1. - smoothstep(.004, .016, fwidth(vOwn.z) + fwidth(vOwn.y));
  if (fine > 0. && vLimb.z < .4) { if (fin > .5) diffuseColor.rgb *= 1. - fine * .2 * smoothstep(.35, 1., abs(sin(vOwn.z * 120. + vOwn.y * 95. * sign(vOwn.y)))); else if (fishy > .5 && vLimb.x < 1.5) { vec2 q = vec2(vOwn.z * 46., vOwn.y * 58.); q.x += .5 * mod(floor(q.y), 2.); vec2 f = fract(q) - vec2(.1, .5); float r = length(f * vec2(1., 1.15)); diffuseColor.rgb *= 1. + fine * (.07 - .2 * smoothstep(.55, .75, r)); } }
  if (fin > .5) diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.18 + .03, vLimb.y); }`;

// a material that wears it; `mat` may have been changed before, and may be again
export function swimming(mat, move) {
  const first = mat.onBeforeCompile, key = mat.customProgramCacheKey?.() || '', way = { value: Math.max(0, WAYS.indexOf(move)) }, shiny = !!mat.isMeshStandardMaterial;
  mat.onBeforeCompile = (s, r) => {
    first?.call(mat, s, r); s.uniforms.way = way;
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${HEAD}`).replace('#include <begin_vertex>', '#include <begin_vertex>\nswims(transformed); vOwn = position; vLimb = vec4(limb, shine, way);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${SKIN}`).replace('#include <color_fragment>', MARKS).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif (vLimb.z > 1.5) totalEmissiveRadiance += diffuseColor.rgb * 1.6;');
    if (shiny) s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nif (vLimb.z > .6) roughnessFactor = .12;');
  };
  mat.customProgramCacheKey = () => `swims${key}`; mat.needsUpdate = true; return mat;
}
