import * as THREE from 'three';
import { BITE, waitOf } from '@/lib/sea/fishing';
import { lifeReady, loadLife, shapeOf } from '@/lib/sea/life';

// A fishing rod in somebody's hands on the 3D map: the line goes out, the float lies on the water, something bites, and it is pulled in.
//   scene · wake(): draw another picture · still: less movement · pick(spot) → { c: a creature, long } or null: what bites there · tell(q, what)
//   q: 'cast' | 'wait' | 'bite' | 'reel' | 'got' (what: the catch) | 'lost' | 'none' (nothing lives there) | '' it is put away
//   → { on, start(spot), press(), stop(), frame(dt, at), dispose() } · spot: { x, z: on the table, y: the surface, as it is drawn, deep, fresh }
//   at: { x, z, floor: where one stands, yaw, m: a metre, eye: the camera, hand: where the hand is (or null: through one's own eyes) }
const { PI, sin, cos, min, max, hypot, atan2, exp, random } = Math, PARTS = 7, SEG = 2.16 / PARTS, ease = (k) => k * k * (3 - 2 * k), UP = PI / 2;
export function createAngling({ scene, wake, still = false, pick, tell }) {
  let set = null, q = '', t = 0, wait = 0, spot = null, hooked = null, lean = 1.2, bend = 0, ring = 9; const F = new THREE.Vector3(), T = new THREE.Vector3(), B = new THREE.Vector3(), A = new THREE.Vector3();
  const build = () => {
    const g = new THREE.Group(); g.name = 'angling'; const wood = new THREE.MeshStandardMaterial({ color: '#8f6a3d', roughness: 0.6 }), dark = new THREE.MeshStandardMaterial({ color: '#3b2c1e', roughness: 0.8 }), red = new THREE.MeshStandardMaterial({ color: '#d63a2c', roughness: 0.45 }), white = new THREE.MeshStandardMaterial({ color: '#f6f3ea', roughness: 0.5 }), foam = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }), thread = new THREE.LineBasicMaterial({ color: '#eef3f0', transparent: true, opacity: 0.85 });
    const thin = (i) => 0.0145 - (i / PARTS) * 0.011, rod = Array.from({ length: PARTS }, (_, i) => { const o = new THREE.Group(); o.add(new THREE.Mesh(new THREE.CylinderGeometry(thin(i + 1), thin(i), SEG, 10).translate(0, SEG / 2, 0), wood), new THREE.Mesh(new THREE.SphereGeometry(thin(i), 10, 6), wood)); return o; }); rod.forEach((o, i) => { if (i) { rod[i - 1].add(o); o.position.y = SEG; } }); rod[0].rotation.order = 'YXZ'; const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.34, 10), dark); rod[0].add(grip); const reel = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.03, 14).rotateZ(PI / 2).translate(0, 0.2, 0.04), dark); rod[0].add(reel); g.add(rod[0]);
    const float = new THREE.Group(), half = (a, m) => new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 8, 0, PI * 2, a, UP), m), stick = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.12, 6).translate(0, 0.1, 0), red); float.add(half(0, red), half(UP, white), stick); g.add(float);
    const line = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(16 * 3), 3).setUsage(THREE.DynamicDrawUsage)), thread), rings = [0, 0.5].map((off) => { const m = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 40).rotateX(-UP), foam.clone()); m.renderOrder = 6; m.userData.off = off; g.add(m); return m; }), fish = new THREE.Group(); g.add(line, fish);
    g.traverse((o) => { o.frustumCulled = false; }); scene.add(g); return { g, rod, float, line, rings, fish, skin: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, side: THREE.DoubleSide }), mats: [wood, dark, red, white, foam, thread] };
  };
  const say = (next, what) => { q = next; t = 0; tell?.(next, what); };
  // what hangs on the line: the creature itself, head up
  const hang = (c, long) => { set.fish.clear(); if (!c || !(c.made || lifeReady())) return; const m = new THREE.Mesh(c.made ? c.made.geometry : shapeOf(c.shape || c.id, true, c.paint), c.made ? (c.made.materials.length === 1 ? c.made.materials[0] : c.made.materials) : set.skin); if (!m.geometry) return; const thick = c.made ? 1 : c.thick; m.scale.set(long * thick, long * thick, long); m.rotation.x = -UP; m.position.y = -long / 2; m.frustumCulled = false; set.fish.add(m); };
  const away = () => { if (!set) return; set.g.visible = false; set.fish.clear(); hooked = null; };
  const api = {
    get on() { return !!q; }, get q() { return q; }, get spot() { return spot; },
    start(at) { set ||= build(); if (!lifeReady()) loadLife().catch((err) => console.warn('The sea creatures are not here yet', err)); set.g.visible = true; set.fish.clear(); hooked = null; spot = at; ring = 9; bend = 0; lean = still ? 0.62 : 1.35; wait = waitOf(random()); say('cast'); wake(); },
    // the one key: in at the right moment, too early, or done
    press() { if (q === 'bite') { hang(hooked.c, hooked.long); ring = 0; say('reel', hooked); } else if (q === 'wait' || q === 'cast' || q === 'got') api.stop(); wake(); },
    stop() { if (!q) return; away(); spot = null; say(''); wake(); },
    frame(dt, { x, z, floor, yaw, m, eye, hand }) {
      if (!q) return; t += dt; const { g, rod, float, line, rings, fish } = set; g.position.set(x, floor, z); g.scale.setScalar(m); const sx = (spot.x - x) / m, sz = (spot.z - z) / m, sy = (spot.y - floor) / m, to = atan2(-sx, -sz), far = hypot(sx, sz);
      if (q === 'cast' && t > (still ? 0.2 : 0.85)) { ring = 0; say('wait'); }
      else if (q === 'wait' && t > wait) { hooked = pick(spot); if (hooked) { ring = 0; say('bite', hooked); } else { say('none'); away(); q = ''; return; } }
      else if (q === 'bite' && t > BITE) { hooked = null; wait = 2.5 + random() * 6; tell?.('lost'); say('wait'); }
      else if (q === 'reel' && t > (still ? 0.3 : 1.15)) say('got', hooked);
      else if (q === 'got' && t > 6) { api.stop(); return; }
      const up = q === 'cast' ? 1.35 - ease(min(1, t / 0.45)) * 0.8 : q === 'reel' || q === 'got' ? 1.02 : q === 'bite' ? 0.74 : 0.6, crook = q === 'bite' ? 0.2 + (still ? 0 : sin(t * 21) * 0.05) : q === 'reel' ? 0.26 : q === 'got' ? min(0.2, 0.03 + (hooked?.long || 0) * 0.12) : 0.02, k = still ? 1 : 1 - exp(-dt * 9); lean += (up - lean) * k; bend += (crook - bend) * k;
      // the rod: in the hand, or just before one's own eyes
      if (hand) B.copy(hand); else { const c = cos(yaw), s = sin(yaw); B.set(eye.x + (c * 0.24 - s * 0.46) * m, eye.y - 0.34 * m, eye.z + (-s * 0.24 - c * 0.46) * m); } g.updateMatrixWorld(); rod[0].position.copy(g.worldToLocal(A.copy(B))); rod[0].rotation.set(-(UP - lean), to, 0); for (let i = 1; i < PARTS; i++) rod[i].rotation.x = -bend * (0.18 + (i / PARTS) * 0.42); rod[0].updateWorldMatrix(true, true); g.worldToLocal(T.set(0, SEG, 0).applyMatrix4(rod.at(-1).matrixWorld));
      const bob = still ? 0 : sin(t * 2.1) * 0.018, drop = min(1.2, 0.72 + (hooked?.long || 0) * 0.1);
      if (q === 'cast') { const p = ease(min(1, max(0, (t - 0.22) / 0.6))); F.lerpVectors(T, A.set(sx, sy, sz), p); F.y += sin(p * PI) * 1.1; } else if (q === 'reel' || q === 'got') { const p = q === 'got' ? 1 : ease(min(1, t / 1.05)); F.set(sx, sy - 0.1, sz).lerp(A.set(T.x, T.y - drop, T.z), p); F.y += sin(p * PI) * 0.35; } else F.set(sx, sy + 0.02 + bob - (q === 'bite' ? 0.13 + (still ? 0 : max(0, sin(t * 13)) * 0.09) : 0), sz);
      const out = q === 'reel' || q === 'got'; float.visible = !out; float.position.copy(F); float.scale.setScalar(max(1, far / 4.2)); float.rotation.z = still ? 0 : sin(t * 1.7) * 0.12; fish.visible = out; fish.position.copy(F); fish.rotation.set(still ? 0 : sin(t * 9) * 0.12 * exp(-t * 0.5), to + UP + (still ? 0 : sin(t * 1.4) * 0.5), still ? 0 : sin(t * 11) * 0.16 * exp(-t * 0.5));
      const a = line.geometry.attributes.position, sag = q === 'wait' ? 0.32 : q === 'cast' ? 0.12 : 0; for (let i = 0; i < 16; i++) { const p = i / 15; A.lerpVectors(T, F, p); a.setXYZ(i, A.x, A.y - sin(p * PI) * sag, A.z); } a.needsUpdate = true;
      ring += dt; for (const r of rings) { const p = (ring - r.userData.off * 0.7) / 1.3, on = !still && p > 0 && p < 1; r.visible = on; if (on) { r.position.set(sx, sy + 0.03, sz); r.scale.setScalar(0.1 + p * 0.95); r.material.opacity = (1 - p) * 0.6; } } if (q === 'bite' && ring > 0.9) ring = 0; wake();
    },
    dispose() { if (!set) return; scene.remove(set.g); set.fish.clear(); set.g.traverse((o) => { o.geometry?.dispose(); if (o.material && !set.mats.includes(o.material)) o.material.dispose(); }); [...set.mats, set.skin].forEach((o) => o.dispose()); set = null; q = ''; },
  };
  return api;
}
