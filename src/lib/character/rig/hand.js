import * as THREE from 'three';
import { handShape } from '@/lib/room/use/hands';
import { skinMaterial } from '../skin';
import { hold } from '../steady';
import { palmOf } from '../body/wrist';

// A hand with fingers that bend: the same one you see as your own in a room,
// turned to hang from a wrist (palm to the thigh, thumb forward).
const REACH = 0.1935, BROAD = 0.085, THICK = 0.035; // how large it was made, in metres
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = new THREE.Quaternion(), E = new THREE.Euler(), UP = V(0, 1, 0), BACK = V(0, 0, 1);
export const TURN = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(0, 0, -1), V(-1, 0, 0), V(0, 1, 0)));
const UNTURN = TURN.clone().invert();

// In a hand joint's own frame. plain: only its shape, without bones. joined: without its bit of wrist, which the body makes (see body/wrist.js).
export function buildHand(side, dims, color, { plain = false, skin = null, joined = false } = {}) {
  const { geo, parts } = handShape(), g = new THREE.Group(), turned = new THREE.Group(), mat = skin && !plain ? skinMaterial(color, { tints: true, look: skin, thin: 0.12, placed: joined }) : new THREE.MeshStandardMaterial({ color, vertexColors: true, roughness: 0.56 });
  g.scale.x = side === 'L' ? -1 : 1; turned.quaternion.copy(TURN); turned.scale.set(dims.width / BROAD, dims.depth / THICK, dims.len / REACH); g.add(turned);
  const show = (m) => { m.castShadow = true; m.receiveShadow = true; m.userData.ownMat = true; turned.add(m); return m; };
  if (plain) { const s = new THREE.BufferGeometry(); s.setAttribute('position', geo.attributes.position); s.setAttribute('normal', geo.attributes.normal); s.setIndex(geo.index); mat.vertexColors = false; show(new THREE.Mesh(s, mat)); return g; }
  const m = show(new THREE.SkinnedMesh(joined ? palmOf() : geo, mat)), wrist = new THREE.Bone(), arm = new THREE.Bone(), bones = [wrist, arm], rest = [], line = V(); m.frustumCulled = false; wrist.add(arm);
  parts.forEach((b, i) => { const B = new THREE.Bone(), up = i % 3 ? parts[i - 1] : null; if (up) { B.position.set(0, 0, -up.len); bones[1 + i].add(B); } else { B.position.copy(b.from); B.quaternion.copy(b.q); wrist.add(B); } bones.push(B); rest.push(up ? new THREE.Quaternion() : b.q.clone()); });
  m.add(wrist); m.updateMatrixWorld(true); m.bind(new THREE.Skeleton(bones)); hold(m.skeleton, [m]);
  // fingers: see pose.js · bent: how the hand is turned at the wrist, so that the wrist stays in line with the arm
  g.userData.hold = (fingers, bent) => {
    fingers.forEach((f, i) => { for (let j = 0; j < 3; j++) bones[2 + i * 3 + j].quaternion.copy(rest[i * 3 + j]).multiply(Q.setFromEuler(E.set(-f[j], j ? 0 : -(f[3] || 0), 0, 'XYZ'))); });
    line.copy(UP).applyQuaternion(Q.copy(bent).invert()); if (side === 'L') line.x *= -1; line.applyQuaternion(UNTURN); arm.quaternion.setFromUnitVectors(BACK, line);
  };
  if (joined) { g.updateMatrix(); turned.updateMatrix(); g.userData.joined = { mat, color, look: skin, made: g.matrix.clone().multiply(turned.matrix) }; }
  return g;
}
