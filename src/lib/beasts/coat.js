import * as THREE from 'three';

// What the skin of a creature is like up close: fur, scales, feathers or plain skin, worked out on the graphics card from
// where each spot was on the creature at rest, so that it moves with it and never stretches.
const KIND = { fur: 0, scales: 1, smooth: 2, feather: 3, short: 4, shell: 2 };
const HEAD = `varying vec3 vRest; varying float vCoat; uniform float uKind; uniform float uFine;
float bh(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float bn(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(bh(i), bh(i + vec3(1,0,0)), f.x), mix(bh(i + vec3(0,1,0)), bh(i + vec3(1,1,0)), f.x), f.y), mix(mix(bh(i + vec3(0,0,1)), bh(i + vec3(1,0,1)), f.x), mix(bh(i + vec3(0,1,1)), bh(i + vec3(1,1,1)), f.x), f.y), f.z); }
float bc(vec3 x) { vec3 i = floor(x), f = fract(x); float a = 9., b = 9.; for (int k = -1; k < 2; k++) for (int j = -1; j < 2; j++) for (int l = -1; l < 2; l++) { vec3 g = vec3(float(l), float(j), float(k)), o = vec3(bh(i + g), bh(i + g + 31.7), bh(i + g + 67.3)) * .75; float d = length(g + o - f); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return b - a; }
float coatAt(vec3 p) {
  if (uKind < .5) { vec3 q = p * vec3(1., .55, .32) * uFine; return bn(q * 46.) * .5 + bn(q * 105. + 7.) * .32 + bn(q * 210.) * .18; }
  if (uKind < 1.5) return smoothstep(.0, .32, bc(p * uFine * vec3(1., 1., .8) * 44.));
  if (uKind < 2.5) return bn(p * uFine * 60.) * .35 + bn(p * uFine * 19.) * .3;
  if (uKind < 3.5) { vec3 q = p * uFine * 38.; return smoothstep(0., .55, bc(q * vec3(1., .8, .55))) * .4 + bn(p * uFine * vec3(150., 150., 40.)) * .35 + .12; }
  vec3 q = p * vec3(1., .5, .3) * uFine; return bn(q * 130.) * .55 + bn(q * 260.) * .45;
}`;
//   shell: { at: 0–1, long }: one of the layers that stand off the skin and together make fur one can see the depth of
export function coated(mat, cover, fine = 1, shell = null) {
  mat.onBeforeCompile = (s) => {
    s.uniforms.uKind = { value: KIND[cover] ?? 0 }; s.uniforms.uFine = { value: fine }; s.uniforms.uShell = { value: new THREE.Vector2(shell?.at || 0, shell?.long || 0) };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float coat; uniform vec2 uShell; varying vec3 vRest; varying float vCoat;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position; vCoat = coat; if (uShell.x > 0.) { float up = uShell.x * uShell.y * coat; vec3 lie = vec3(0., -.55, -.9); transformed += normal * up + (lie - normal * dot(lie, normal)) * up * uShell.x * .8; }');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${HEAD}\nuniform vec2 uShell;`).replace('#include <color_fragment>', `#include <color_fragment>
      float near = 1. - smoothstep(.012, .05, length(fwidth(vRest)) * uFine * (uKind < .5 || uKind > 2.5 ? 1.6 : 1.)), hgt = coatAt(vRest), amt = vCoat * near;
      if (uShell.y > 0.) { float str = bn(vRest * uFine * vec3(520., 430., 380.)) * .72 + bn(vRest * uFine * 60.) * .28; if (uShell.x > 0. && (vCoat < .1 || str < .3 + uShell.x * .42)) discard; diffuseColor.rgb *= mix(.62, 1.1, uShell.x) + (str - .5) * .16; }
      else diffuseColor.rgb *= 1. + amt * (hgt - (uKind > .5 && uKind < 1.5 ? .72 : .5)) * (uKind < .5 ? .62 : uKind < 1.5 ? .34 : uKind < 2.5 ? .16 : uKind < 3.5 ? .4 : .14);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { float bump = uKind < .5 ? .0045 : uKind < 1.5 ? .0045 : uKind < 2.5 ? .0014 : uKind < 3.5 ? .004 : .0007; vec3 dx = dFdx(vViewPosition), dy = dFdy(vViewPosition); float s0 = hgt * bump * amt / uFine, hx = dFdx(s0) , hy = dFdy(s0); vec3 r1 = cross(-dy, normal), r2 = cross(normal, -dx); float det = dot(-dx, r1); vec3 gr = sign(det) * (hx * r1 + hy * r2) * uSize; normal = normalize(abs(det) * normal - gr); }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nif (vCoat < .05) roughnessFactor = min(roughnessFactor, .42);')
      .replace('#include <opaque_fragment>', `{ float rim = pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 3.); outgoingLight += diffuseColor.rgb * rim * vCoat * (uKind < .5 || uKind > 2.5 && uKind < 3.5 ? .42 : .12); }\n#include <opaque_fragment>`).replace('uniform float uFine;', 'uniform float uFine; uniform float uSize;');
    s.uniforms.uSize = mat.userData.size ||= { value: 1 };
  };
  mat.customProgramCacheKey = () => 'beast'; return mat;
}

// Locks of hair (see lock in extras.js): whole at the root, parted into strands of their own length and shade towards the end.
export function hairy(mat) {
  mat.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 strand; varying vec2 vStrand;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvStrand = strand;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vStrand; float hh(float a, float b) { return fract(sin(a * 127.1 + b * 311.7) * 43758.5453); }').replace('#include <color_fragment>', `#include <color_fragment>
      { float seed = floor(vStrand.x), u = fract(vStrand.x) * 11., v = vStrand.y, id = floor(u), r = hh(id, seed), far = v / (.66 + .34 * r - .16 * pow(abs(u / 5.5 - 1.), 2.));
      float half_ = mix(.62, .04, smoothstep(.45, 1., far)), fw = fwidth(u), hair = mix(smoothstep(half_ + min(fw, .5) * .5, half_ - min(fw, .5) * .5, abs(fract(u) - .5)), min(1., half_ * 2.), smoothstep(.5, 1.6, fw)) * smoothstep(1., .93, far) * smoothstep(0., .03 + .07 * r, v);
      if (hair < .06) discard; diffuseColor.a *= hair;
      diffuseColor.rgb *= mix(.58, 1.08, smoothstep(0., .4, v)) * (.78 + .44 * r) * (1. - .22 * smoothstep(.2, .5, abs(fract(u) - .5))); }`);
  }; mat.customProgramCacheKey = () => 'lock'; return mat;
}
