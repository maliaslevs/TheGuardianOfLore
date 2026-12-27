import * as THREE from 'three';
import { cachedSurface, hexToRgb } from '@/lib/planetStyle';

const noRaycast = () => {};
const rgb = (hex) => new THREE.Vector3(...hexToRgb(hex).map((v) => v / 255));

const VERT = `
  varying vec3 vN; varying vec3 vV;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vN = normalize(normalMatrix * normal);
    vV = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }`;

// Limb darkening + a soft day/night side + a thin coloured atmosphere rim,
// laid over the (unlit) planet texture.
const SHADE_FRAG = `
  uniform float shading; uniform float glow; uniform vec3 glowColor;
  varying vec3 vN; varying vec3 vV;
  void main() {
    vec3 n = normalize(vN);
    float facing = max(dot(n, normalize(vV)), 0.0);
    float rim = 1.0 - facing;
    vec3 L = normalize(vec3(-0.55, 0.35, 0.75));
    float night = 1.0 - smoothstep(-0.25, 0.65, dot(n, L));
    float dark = clamp(max(night * 0.85, pow(rim, 2.2)) * shading, 0.0, 0.92);
    float atm = pow(rim, 3.0) * glow * 1.4 * (1.0 - night * 0.6);
    float a = clamp(dark + atm, 0.0, 1.0);
    vec3 col = glowColor * (atm / max(a, 0.001));
    gl_FragColor = vec4(col, a);
  }`;

// Halo just outside the planet: back faces of a slightly bigger sphere.
const HALO_FRAG = `
  uniform float glow; uniform vec3 glowColor;
  varying vec3 vN; varying vec3 vV;
  void main() {
    float d = dot(normalize(vN), normalize(vV));
    float k = smoothstep(0.0, 0.6, -d);
    gl_FragColor = vec4(glowColor, pow(k, 1.6) * glow);
  }`;

// Clouds, shading and atmosphere glow for a styled planet (children of its mesh).
export function addStyleLayers(mesh, size, style, texFromCanvas) {
  const glowColor = rgb(style.glow_color || '#9fdcff');
  if (style.clouds > 0) {
    const clouds = new THREE.Mesh(
      new THREE.SphereGeometry(size * 1.018, 72, 48),
      new THREE.MeshBasicMaterial({ map: texFromCanvas(cachedSurface(style, 512, 'clouds')), transparent: true, depthWrite: false })
    );
    clouds.raycast = noRaycast;
    clouds.onBeforeRender = () => { clouds.rotation.y += 0.0007; };
    mesh.add(clouds);
  }
  if (style.shading > 0 || style.glow > 0) {
    const shade = new THREE.Mesh(
      new THREE.SphereGeometry(size * 1.022, 72, 48),
      new THREE.ShaderMaterial({
        vertexShader: VERT, fragmentShader: SHADE_FRAG, transparent: true, depthWrite: false,
        uniforms: { shading: { value: style.shading }, glow: { value: style.glow }, glowColor: { value: glowColor } },
      })
    );
    shade.raycast = noRaycast; // light is in view space, so it stays put as the planet spins
    mesh.add(shade);
  }
  if (style.glow > 0) {
    const halo = new THREE.Mesh(
      new THREE.SphereGeometry(size * 1.22, 72, 48),
      new THREE.ShaderMaterial({
        vertexShader: VERT, fragmentShader: HALO_FRAG, transparent: true, depthWrite: false,
        side: THREE.BackSide, blending: THREE.AdditiveBlending,
        uniforms: { glow: { value: style.glow }, glowColor: { value: glowColor } },
      })
    );
    halo.raycast = noRaycast;
    mesh.add(halo);
  }
}
