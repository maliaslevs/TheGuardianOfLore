import * as THREE from 'three';
import { steady } from '@/lib/character/steady';
import { buildBeast } from './build';
import { slimBeast } from './spec';
import { cutOf } from './workshop';

// A creature from the creature maker, alive: it has the same workings as an uploaded one (see lib/creature/living.js), so that
// rooms, the hall of the Akashic Records and the 3D map need not know which of the two they have.
//   spec: see spec.js · long: how long it is, metres, as its card says (without: as it was made) · metre: how long it really is where it stands enlarged, for its pace · fine, shells: how finely it is made
const { min, max, sin, sqrt, PI } = Math, cuts = new Map(), KEEP = 10, NECK = ['neck1', 'neck2', 'neck3', 'head'], ease = (now, to, by) => now + (to - now) * min(1, by);
// the numbers of a body are worked out once for all that share it
const cutFor = (spec, fine) => { const key = `${fine}|${JSON.stringify(slimBeast(spec))}`; let p = cuts.get(key); if (p) cuts.delete(key); else { p = cutOf(spec, { fine }); p.catch(() => cuts.delete(key)); } cuts.set(key, p); if (cuts.size > KEEP) cuts.delete(cuts.keys().next().value); return p; };

// how far the tail rises at its root for all of it, long hair too, to lie on the ground and not in it when the hips have come down
function tailUp(b) {
  const at = b.mesh.skeleton.bones.findIndex((q) => q.name === 'tail0'); if (at < 0 || !b.mesh.skeleton.bones.some((q) => q.name === 'tail1')) return 0;
  const root = new THREE.Vector3().setFromMatrixPosition(b.mesh.skeleton.boneInverses[at].clone().invert()), pts = [], from = root.y - b.down;
  b.object.traverse((o) => { if (!o.isSkinnedMesh) return; const { position: P, skinIndex: I, skinWeight: W } = o.geometry.attributes, tail = o.skeleton.bones.map((q) => /^tail/.test(q.name)); for (let i = 0; i < P.count; i += 2) if (W.getX(i) > 0.5 ? tail[I.getX(i)] : W.getY(i) > 0.5 && tail[I.getY(i)]) pts.push(P.getY(i) - root.y, P.getZ(i) - root.z); });
  let long = 0; for (let i = 0; i < pts.length; i += 2) long = max(long, Math.hypot(pts[i], pts[i + 1])); let best = 0, high = -9; // (its thick root stays where the hips are: only what is free counts)
  for (let a = 0; a < 1.5; a += 0.05) { let low = 9; for (let i = 0; i < pts.length; i += 2) if (Math.hypot(pts[i], pts[i + 1]) > long * 0.75) low = min(low, pts[i] * Math.cos(a) - pts[i + 1] * sin(a)); if (from + low > 0.01) return a; if (low > high + 0.004) { high = low; best = a; } } return best;
}

// What a body can do, and how far it bends for that, tried out once: bow and nod for the mouth to come to the ground, and tail, how far that rises when it lies down.
//   root: what it is in · unit: how long one length of its back is there
export function mannersOf(b, root, unit) {
  const S = b.spec, bone = Object.fromEntries(b.mesh.skeleton.bones.map((q) => [q.name, q])), head = b.rider || !['horse', 'deer', 'wolf', 'cat', 'drake', 'runner'].includes(S.frame) || !NECK.some((id) => bone[id]) ? null : bone.head, low = S.frame === 'snake' || S.frame === 'bug', flies = S.wings.as !== 'none' && S.frame !== 'snake'; let nod = 0, bow = 0;
  if (head) {
    const face = unit * 0.42 * S.head.size * S.head.snout, q = new THREE.Quaternion(), tip = new THREE.Vector3(), v = new THREE.Vector3(), mouth = (a) => { b.move(1, { bow, nod: a }); root.updateWorldMatrix(true, true); return head.getWorldPosition(v).y + tip.set(0, -0.25, 1).multiplyScalar(face).applyQuaternion(head.getWorldQuaternion(q)).y; }, goal = unit * 0.05;
    for (bow = 0.14; bow < 0.5; bow += 0.06) { let a = 0, c = 1; if (mouth(c) > goal) continue; for (let i = 0; i < 9; i++) { const h = (a + c) / 2; if (mouth(h) > goal) a = h; else c = h; } nod = c; break; } b.move(1);
  }
  return { nod, bow, tail: low ? 0 : tailUp(b), acts: ['stand', 'walk', 'run', ...(flies ? ['fly'] : []), ...(nod ? ['graze'] : []), ...(low ? [] : ['rest'])] };
}
/** How it is held at a moment. low, down: 0–1 it eats, it lies down */
export const heldAs = ({ nod, bow, tail }, t, low, down) => ({ bow: bow * low, nod: nod * low * (0.96 + 0.04 * sin(t * 2.3 * PI) * max(0, sin(t * 0.7))), lie: down * down * (3 - 2 * down), tail });

export async function livingBeast(spec, { long = 0, metre = 0, fine = 0.6, shells = 5, seed = 0 } = {}) {
  const b = buildBeast(spec, { shells, cut: await cutFor(spec, fine) }), S = b.spec, n = S.size, object = new THREE.Group(), box = b.box.clone(); object.add(b.object); steady(object);
  b.mesh.traverse((o) => { if (o.isSkinnedMesh) o.onBeforeRender = function measured(_r, _s, _c, _g, mat) { if (mat.userData.size) mat.userData.size.value = this.matrixWorld.getMaxScaleOnAxis(); }; }); // (how deep the grain of its coat is, in the units of the place it is in: on the map a metre is very small)
  box.min.multiplyScalar(n); box.max.multiplyScalar(n);
  if (b.rider) { b.object.updateMatrixWorld(true); box.union(new THREE.Box3().setFromObject(b.rider.group)); } const own = box.getSize(new THREE.Vector3()), k = long ? long / own.z : 1; b.object.scale.setScalar(k); box.min.multiplyScalar(k); box.max.multiplyScalar(k);
  let big = metre && long ? metre / long : 1, t = 1 + (seed % 50) * 1.7, speed = 0, fly = 0, low = 0, down = 0; const gaze = [0, 0, 0];
  const held = mannersOf(b, object, n * k), { acts } = held, pace = () => sqrt(n * k * big); // (a large one goes faster, but its legs go slower)
  const usual = (act) => ({ walk: 0.95, run: 2.4, fly: 4.4 })[act] * pace() || 0;
  b.move(t);
  return {
    object, J: {}, acts, usual, box, long: own.z * k, hues: [], heavy: Math.round(b.heavy * (S.skin.cover === 'fur' ? 1 + shells * 0.7 : 1)), size: box.getSize(new THREE.Vector3()), up: () => fly, dye() {}, tune() {},
    grow(m) { big = m / (own.z * k); },
    // → how far it has gone, as it is drawn
    step(dt, { act = 'stand', speed: to = usual(act), look = null } = {}) {
      const air = act === 'fly', goes = air || act === 'stand' || act === 'graze' || act === 'rest' ? 0 : to; t += dt; speed = ease(speed, goes, dt * 6); if (speed < 0.002) speed = 0; fly = ease(fly, air ? 1 : 0, dt * 2.5); if (fly < 0.002) fly = 0; low = ease(low, act === 'graze' ? 1 : 0, dt * 2.2); if (low < 0.002) low = 0; down = ease(down, act === 'rest' ? 1 : 0, dt * 1.6); if (down < 0.002) down = 0;
      if (look) { gaze[0] = ease(gaze[0], look[0], dt * 3); gaze[1] = ease(gaze[1], look[1], dt * 3); } gaze[2] = ease(gaze[2], look ? 1 - max(low, down * 0.5) : 0, dt * 2.6); if (gaze[2] < 0.002) gaze[2] = 0;
      b.move(t, { speed: speed / (k * big), dt, fly, gaze, ...heldAs(held, t, low, down) }); return ((air ? to : speed) * dt) / big;
    },
    still() { speed = 0; fly = 0; low = 0; down = 0; gaze[2] = 0; b.move(1); }, free() { b.free(); object.removeFromParent(); },
  };
}
