import * as THREE from 'three';

// What is around a planet seen from high above: the stars behind it, and its air, a thin bright rim along the edge.
// From near the ground the sky dome and the haze of the 3D map take over (see landscape/mapSky).
const ball = () => new THREE.SphereGeometry(1, 32, 20), VERT = 'varying vec3 vWay; void main() { vWay = position; gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position * 10., 1.); gl_Position.z = gl_Position.w * .9999999; }';

export function createAir() {
  const globe = { value: new THREE.Matrix3() }, starry = { value: 1 }, air = { value: 1 }, over = { value: 1 }, eye = { value: new THREE.Vector3() }, high = { value: 0 }, sun = { value: new THREE.Vector3(0, 1, 0) }, hue = { value: new THREE.Color('#5aa2e6') }, dim = { value: 1 };
  const flat = { depthTest: false, depthWrite: false, side: THREE.BackSide, toneMapped: false, fog: false };
  const stars = new THREE.Mesh(ball(), new THREE.ShaderMaterial({ ...flat, uniforms: { globe, starry }, vertexShader: VERT, fragmentShader: `varying vec3 vWay; uniform mat3 globe; uniform float starry;
float spark(vec3 v, float size, float few) { vec3 g = floor(v * size); float k = fract(sin(dot(g, vec3(12.98, 78.23, 37.71))) * 43758.5); return step(few, k) * smoothstep(.36, .05, length(fract(v * size) - .5)) * (.35 + .65 * fract(k * 917.)); }
void main() { vec3 v = globe * normalize(vWay); float s = spark(v, 160., .982) + spark(v.zxy, 74., .991) * 1.3; gl_FragColor = vec4(vec3(.012, .016, .035) + vec3(.86, .92, 1.) * s, starry); }`, transparent: true }));
  // How much air a line of sight goes through, by how near it passes to the middle of the planet
  // sky: where there is nothing but the sky behind it; else over land and sea, seen from far out only (closer by, haze does that: a mountain is not further off for standing against the sky)
  const rimOf = (sky) => new THREE.Mesh(ball(), new THREE.ShaderMaterial({ ...flat, transparent: true, depthTest: true, depthFunc: sky ? THREE.LessEqualDepth : THREE.GreaterDepth, uniforms: { eye, high, sun, hue, air: sky ? air : over, dim }, vertexShader: VERT, fragmentShader: `varying vec3 vWay; uniform vec3 eye, sun, hue; uniform float high, air, dim; // eye: from the middle of the planet · high: over its sea, in radii
void main() { vec3 v = normalize(vWay); float t = -dot(eye, v); vec3 near = eye + v * max(t, 0.); float b = length(near), thick = 0., A = .016;
  if (b < 1. && t > 0.) { float c = sqrt(max(0., 1. - b * b)); near = normalize(near - v * c); thick = .07 / (c + .06); } else thick = 1.2 * exp(-max(0., b - 1.) / A);
  float day = smoothstep(-.3, .35, dot(normalize(near), sun)), much = (1. - exp(-thick)) * air * mix(.12, 1., day); gl_FragColor = vec4(mix(hue, vec3(.86, .94, 1.), smoothstep(.5, 1.3, thick) * .55) * mix(.25, 1., day) * dim, much); }` })), rim = new THREE.Group(), rims = [rimOf(true), rimOf(false)]; rim.add(...rims);
  stars.renderOrder = -40; for (const m of [stars, ...rims]) m.frustumCulled = false;
  return { stars, rim, globe, starry, air, over, eye, high, sun, hue, dim, dispose() { for (const m of [stars, ...rims]) { m.geometry.dispose(); m.material.dispose(); } } };
}
