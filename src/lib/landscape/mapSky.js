import * as THREE from 'three';
import { mixHex } from '@/lib/sky';

// The sky over the map: a dome about the eye, pale at the horizon and blue above. Walking, it is always there;
// looking from above it comes in as you near the ground, and is gone again once the map is a model on a table.
export const SKY = ['#dfe9ea', '#6d9fcb'];
const BELOW = '#4d7890', ROUND = 24, clamp = (v) => Math.max(0, Math.min(1, v)), ease = (k) => k * k * (3 - 2 * k), fade = (v, none, full) => ease(clamp(Math.log(v / none) / Math.log(full / none)));

// low, top: at the horizon and overhead · below: under the horizon
export function skyDome(more = {}) {
  // (below the horizon it is the colour of the sea, so that a hairline between two squares of water never shows as a pale dash)
  const g = new THREE.SphereGeometry(1, ROUND, 16), p = g.attributes.position, tint = new THREE.BufferAttribute(new Float32Array(p.count * 3), 3); g.setAttribute('color', tint);
  for (let i = 0; i < p.count; i++) if (Math.floor(i / (ROUND + 1)) === 9) { const r = Math.hypot(p.getX(i), p.getZ(i)); p.setXYZ(i, p.getX(i) / r, -0.0015, p.getZ(i) / r); }
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false, ...more })); m.renderOrder = -20; m.frustumCulled = false;
  const heaven = { sunAt: { value: new THREE.Vector3(0, 1, 0) }, sunHue: { value: new THREE.Color(0) }, starry: { value: 0 } }; m.userData.heaven = heaven; // the sun or moon, and the stars, once a clock says what time it is
  m.material.onBeforeCompile = (s) => { Object.assign(s.uniforms, heaven); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSky;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSky = position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSky; uniform vec3 sunAt, sunHue; uniform float starry;').replace('#include <color_fragment>', `#include <color_fragment>
{ vec3 v = normalize(vSky); float up = smoothstep(-.002, .02, v.y), s = max(dot(v, sunAt), 0.); vec3 g = floor(v * 190.); float k = fract(sin(dot(g, vec3(12.98, 78.23, 37.71))) * 43758.5), st = step(.978, k) * smoothstep(.34, .06, length(fract(v * 190.) - .5)) * (.45 + .55 * fract(k * 917.)); diffuseColor.rgb += up * (sunHue * (pow(s, 10.) * .3 + pow(s, 160.) * .5 + smoothstep(.99925, .99965, s) * 2.) + starry * st * smoothstep(.02, .22, v.y) * vec3(.85, .92, 1.)); }`); };
  const low = new THREE.Color(), top = new THREE.Color(), sea = new THREE.Color(), c = new THREE.Color(); m.userData.paint = (a = SKY[0], b = SKY[1], d = BELOW) => { low.set(a); top.set(b); sea.set(d); for (let i = 0; i < p.count; i++) { if (Math.floor(i / (ROUND + 1)) > 8) c.copy(sea); else c.copy(low).lerp(top, clamp(p.getY(i) * 1.7) ** 0.7); tint.setXYZ(i, c.r, c.g, c.b); } tint.needsUpdate = true; }; m.userData.paint(); return m;
}

// far: how far off you look from, in table units; metre: one real metre in them
export const skyShare = (far, metre) => Math.min(fade(far / metre, 250000, 25000), fade(far, 6, 1.5));

export function mapSky(scene) {
  const dome = skyDome({ transparent: true, opacity: 0 }); dome.visible = false; scene.add(dome); // (behind the land, so it is drawn at the far end of what the eye can see)
  return {
    // h: the sky at some time of day (see skyAt), or null for the usual one
    light(h) { const { sunAt, sunHue, starry } = dome.userData.heaven; if (h) { dome.userData.paint(h.low, h.top, mixHex(BELOW, '#050a14', h.night * 0.85)); sunAt.value.set(...h.path).normalize(); sunHue.value.set(h.sun).multiplyScalar((1 - h.night * 0.5) * (1 - (h.cover || 0) * 0.9)); starry.value = h.stars; } else { dome.userData.paint(); sunHue.value.set(0); starry.value = 0; } },
    show(camera, far, metre, on = true) { const k = on ? skyShare(far, metre) : 0; dome.visible = k > 0.004; if (!dome.visible) return; dome.material.opacity = k; dome.position.copy(camera.position); dome.scale.setScalar(camera.far * 0.9); },
    dispose() { scene.remove(dome); dome.geometry.dispose(); dome.material.dispose(); },
  };
}
