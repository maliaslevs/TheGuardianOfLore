import * as THREE from 'three';
import { mixHex } from '@/lib/sky';
import { isPlain } from '@/lib/detailSetting';

// The sky over the map: a dome about the eye, pale at the horizon and blue above. Walking, it is always there;
// looking from above it comes in as you near the ground, and is gone again once the map is a model on a table.
export const SKY = ['#dfe9ea', '#6d9fcb'];
const BELOW = '#4d7890', ROUND = 24, clamp = (v) => Math.max(0, Math.min(1, v)), ease = (k) => k * k * (3 - 2 * k), fade = (v, none, full) => ease(clamp(Math.log(v / none) / Math.log(full / none)));

// low, top: at the horizon and overhead · below: under the horizon
export function skyDome(more = {}) {
  // (below the horizon it soon is the colour of the sea, so that a hairline between two squares of water never shows as a pale dash; right under it lies the haze)
  const g = new THREE.SphereGeometry(1, ROUND, 16), p = g.attributes.position, tint = new THREE.BufferAttribute(new Float32Array(p.count * 3), 3); g.setAttribute('color', tint);
  for (let i = 0; i < p.count; i++) if (Math.floor(i / (ROUND + 1)) === 9) { const r = Math.hypot(p.getX(i), p.getZ(i)); p.setXYZ(i, p.getX(i) / r, -0.0015, p.getZ(i) / r); }
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false, ...more })); m.renderOrder = -20; m.frustumCulled = false;
  const heaven = { sunAt: { value: new THREE.Vector3(0, 1, 0) }, sunHue: { value: new THREE.Color(0) }, starry: { value: 0 } }; m.userData.heaven = heaven; // the sun or moon, and the stars, once a clock says what time it is
  m.material.onBeforeCompile = (s) => { Object.assign(s.uniforms, heaven); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSky;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSky = position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSky; uniform vec3 sunAt, sunHue; uniform float starry;').replace('#include <color_fragment>', `#include <color_fragment>
{ vec3 v = normalize(vSky); float up = smoothstep(-.002, .02, v.y), s = max(dot(v, sunAt), 0.); vec3 g = floor(v * 190.); float k = fract(sin(dot(g, vec3(12.98, 78.23, 37.71))) * 43758.5), st = step(.978, k) * smoothstep(.34, .06, length(fract(v * 190.) - .5)) * (.45 + .55 * fract(k * 917.)); diffuseColor.rgb += up * (sunHue * (pow(s, 10.) * .3 + pow(s, 160.) * .5 + smoothstep(.99925, .99965, s) * 2.) + starry * st * smoothstep(.02, .22, v.y) * vec3(.85, .92, 1.)); }`); };
  const low = new THREE.Color(), top = new THREE.Color(), sea = new THREE.Color(), c = new THREE.Color(); m.userData.paint = (a = SKY[0], b = SKY[1], d = BELOW) => { low.set(a); top.set(b); sea.set(d); for (let i = 0; i < p.count; i++) { if (Math.floor(i / (ROUND + 1)) > 9) c.copy(sea); else if (Math.floor(i / (ROUND + 1)) === 9) c.copy(low); else c.copy(low).lerp(top, clamp(p.getY(i) * 1.7) ** 0.7); tint.setXYZ(i, c.r, c.g, c.b); } tint.needsUpdate = true; }; Object.assign(m.userData, { low, top }); m.userData.paint(); return m;
}

// far: how far off you look from, in table units; metre: one real metre in them
export const skyShare = (far, metre) => Math.min(fade(far / metre, 250000, 25000), fade(far, 6, 1.5));

// The light of the whole sky, so that everything is lit and mirrored by it from every side: blue from above, pale from the horizon,
// and what the land throws back from below. Made again when the sky has changed enough to see.
function skyLight(scene, renderer) {
  const u = { low: { value: new THREE.Color() }, top: { value: new THREE.Color() }, land: { value: new THREE.Color() } }, room = new THREE.Scene(), ball = new THREE.Mesh(new THREE.SphereGeometry(5, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, toneMapped: false, uniforms: u, vertexShader: 'varying vec3 vWay; void main() { vWay = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec3 vWay; uniform vec3 low, top, land; void main() { float y = normalize(vWay).y; gl_FragColor = vec4(mix(land, mix(low, top, pow(clamp(y * 1.7, 0., 1.), .7)), smoothstep(-.12, .03, y)), 1.); }' })); room.add(ball);
  let pic = null, was = ''; const ground = new THREE.Color('#7d7552'), pale = new THREE.Color(); // (a clear sky is bluer to look at than what it lights)
  const make = () => { const pm = new THREE.PMREMGenerator(renderer), next = pm.fromScene(room, 0, 0.1, 20); pm.dispose(); pic?.dispose(); pic = next; scene.environment = pic.texture; scene.environmentIntensity = 0.55; };
  return {
    look(low, top, night) { if (isPlain()) { if (pic) { pic.dispose(); pic = null; was = ''; scene.environment = null; } return false; } const key = [low, top].flatMap((c) => c.toArray()).map((v) => Math.round(v * 40)).join() + Math.round(night * 12); if (key === was) return true; was = key; for (const [to, c, k] of [[u.low, low, 0.5], [u.top, top, 0.55]]) { const grey = c.r * 0.3 + c.g * 0.59 + c.b * 0.11; to.value.copy(c).lerp(pale.setRGB(grey * 1.04, grey, grey * 0.95), k); } u.land.value.copy(ground).multiply(low).multiplyScalar(0.8 - night * 0.4); make(); return true; },
    again() { if (pic) { pic = null; make(); } }, dispose() { pic?.dispose(); scene.environment = null; ball.geometry.dispose(); ball.material.dispose(); },
  };
}
const HAZE = 0.011, CLEAR = 1400; // how thick the air is, for a view of so many metres or wider

export function mapSky(scene, renderer) {
  const dome = skyDome({ transparent: true, opacity: 0 }); dome.visible = false; scene.add(dome); const air = scene.fog = new THREE.FogExp2(SKY[0], 0), around = renderer && skyLight(scene, renderer); // (behind the land, so it is drawn at the far end of what the eye can see)
  return {
    hues: dome.userData, // low, top: its colours, for the water to mirror
    // the light of the sky from every side · → whether there is any (not on a device set to Plain)
    around: (night = 0) => !!around?.look(dome.userData.low, dome.userData.top, night), again: () => around?.again(),
    // h: the sky at some time of day (see skyAt), or null for the usual one
    light(h) { const { sunAt, sunHue, starry } = dome.userData.heaven; if (h) { dome.userData.paint(h.low, h.top, mixHex(BELOW, '#050a14', h.night * 0.85)); sunAt.value.set(...h.path).normalize(); sunHue.value.set(h.sun).multiplyScalar((1 - h.night * 0.5) * (1 - (h.cover || 0) * 0.9)); starry.value = h.stars; } else { dome.userData.paint(); sunHue.value.set(0); starry.value = 0; } },
    show(camera, far, metre, on = true) { const k = on ? skyShare(far, metre) : 0; air.color.copy(dome.userData.low); air.density = (on ? fade(far, 24, 5) * HAZE : 0) / Math.max(Math.min(far, 0.5), CLEAR * metre); // the further off, the paler: none over the map as a model on its table
      dome.visible = k > 0.004; if (!dome.visible) return; dome.material.opacity = k; dome.position.copy(camera.position); dome.scale.setScalar(camera.far * 0.9); },
    dispose() { around?.dispose(); scene.fog = null; scene.remove(dome); dome.geometry.dispose(); dome.material.dispose(); },
  };
}
