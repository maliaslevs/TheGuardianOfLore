import * as THREE from 'three';
import { mesh, place, sphere, cone, box, METAL } from './mesh';
import { drape } from './drape';

const GOLD = '#e5b93a';
const hem = (rTop, rBot, h, color, o) => mesh(new THREE.CylinderGeometry(rTop, rBot, h, 24, 1, true), color, { double: true, ...o });

const putBuckle = (rig, b, hipY) => { const S = rig.shape, y = hipY + 0.056; let z = 0.3; for (let k = 0; k < 40; k++) { S.away(0, y, z); z -= S.info.trunk * 0.9; if (S.info.trunk < 0.0004) break; } b.position.set(0, 0.056, z + 0.0265); };
// How far thighs from a model reach, in a direction: cloth hangs round them too, however thick they are
function legsOf(rig, hipY) {
  const ids = ['upperLeg_L', 'upperLeg_R'].filter((id) => rig.fromFile[id]); if (!ids.length) return () => 0;
  const N = 48, far = new Float32Array(N), p = new THREE.Vector3(), into = new THREE.Matrix4(); rig.group.updateMatrixWorld(true); const back = rig.group.matrixWorld.clone().invert();
  for (const id of ids) rig.joints[id].traverse((m) => { if (!m.isMesh || m.isSkinnedMesh) return; const a = m.geometry.attributes.position; into.multiplyMatrices(back, m.matrixWorld); for (let i = 0; i < a.count; i++) { p.fromBufferAttribute(a, i).applyMatrix4(into); if (p.y < hipY - 0.32) continue; const t = Math.atan2(p.x, p.z), b = Math.round(((t < 0 ? t + Math.PI * 2 : t) / (Math.PI * 2)) * N) % N; far[b] = Math.max(far[b], Math.hypot(p.x, p.z)); } });
  return (t) => { const b = Math.round((t / (Math.PI * 2)) * N); return Math.min(0.42, Math.max(far[(b + N - 1) % N], far[b % N], far[(b + 1) % N])); };
}

// Belts, hems, pauldrons, robes and skirts layered over the base body. Each goes
// with the joint it is worn on, and cloth hangs and follows the legs (drape.js).
export function buildOutfit(rig, a, d) {
  const { rt, hipY, legLen } = d, { joints, partDims: p, fromFile } = rig, own = fromFile.pelvis; // own: hips from a model wear what they came with
  const wide = Math.max(rt * 0.95, p.pelvis.width * 0.51), deep = p.pelvis.depth * (0.53 + 0.16 * Math.max(0, p.pelvis.fat - 0.25));
  // a buckle on the belt
  if (rig.shape && !own && (a.torso !== 'none' || a.legs === 'pants' || a.legs === 'armored')) { const b = new THREE.Group(), gold = a.torso === 'robe' ? '#e5b93a' : a.metal; for (const [w, h, x, y] of [[0.052, 0.009, 0, 0.021], [0.052, 0.009, 0, -0.021], [0.009, 0.05, -0.0225, 0], [0.009, 0.05, 0.0225, 0], [0.026, 0.006, 0.006, 0]]) b.add(place(box(w, h, 0.008, gold, METAL), x, y)); joints.pelvis.add(b); putBuckle(rig, b, hipY); }
  // how far the body reaches at some height, in a direction (0: the front)
  const S = rig.shape, girth = (y, t) => { if (!S) { const k = Math.hypot(Math.sin(t) / wide, Math.cos(t) / deep); return 1 / k; } let r = 0.04; const x = Math.sin(t), z = Math.cos(t); for (let k = 0; k < 24; k++) { S.away(x * r, y, z * r); const v = Math.min(S.info.trunk, S.info.leg); r -= v * 0.9; if (Math.abs(v) < 0.0005) break; } return Math.max(0.04, r); };
  // cloth from the belt down: how far it falls, how much wider it is at the end, and how deep its folds are
  const wideAt = legsOf(rig, hipY);
  const from = hipY + 0.044, cloth = (len, flare, pleats, color, look, rows, cols = 72, pad = 0.012, from = hipY + 0.044) => { const lines = Array.from({ length: cols }, (_, c) => { const t = (c / cols) * Math.PI * 2; let most = 0; return Array.from({ length: rows }, (_, r) => { const k = r / (rows - 1), y = from - len * k; if (y > hipY - 0.1) most = Math.max(most, girth(y, t)); most = Math.max(most, wideAt(t)); return most + pad + (r ? 0.004 : 0) + flare * k ** 1.15 + pleats * Math.min(1, k * 2.2) * (0.35 + 0.65 * k) * (Math.sin(t * 13 + 0.7 * Math.sin(t * 3)) * 0.7 + 0.3 * Math.sin(t * 23)); }); }); return drape(rig, { rows, cols, from: 'pelvis', legs: true, pad, color, look, at: (r, c) => { const t = c * Math.PI * 2, y = from - len * r, q = lines[Math.round(c * cols) % cols][Math.round(r * (rows - 1))]; return [Math.sin(t) * q, y, Math.cos(t) * q]; } }); };
  const over = a.legs === 'skirt' || a.customs?.some((x) => x.slot === 'bottom') ? 0.028 : a.legs === 'none' ? 0.02 : 0.0145; // (uploaded trousers are thick)
  if (a.torso === 'tunic' && !own) cloth(0.27 * d.H, 0.036, 0.011, a.primary, {}, 11, 78, over);
  if ((a.torso === 'chainmail' || a.torso === 'plate') && !own) cloth(0.27 * d.H, 0.03, 0.004, a.metal, METAL, 11, 60, over);
  if (a.torso === 'plate') [-1, 1].forEach((s) => {
    // a shoulder plate goes about half the way with the arm
    const id = s > 0 ? 'upperArm_L' : 'upperArm_R'; if (fromFile[id] || fromFile.chest) return; const w = p[id].width, m = sphere(w * 0.86, a.metal, METAL), g = new THREE.Group(), still = new THREE.Quaternion(); m.scale.y = 0.7; m.position.set(s * w * 0.06, w * 0.12, 0);
    g.position.copy(joints[id].position); g.add(m); joints.chest.add(g); rig.follow.push(() => { g.quaternion.slerpQuaternions(still, joints[id].quaternion, 0.55); });
  });
  if (a.torso === 'robe' && !own) cloth(from - 0.03, 0.17, 0.02, a.primary, {}, 28, 78, 0.0145);
  if (a.legs === 'skirt' && !own && a.torso !== 'robe') cloth(legLen * 0.66, 0.15, 0.021, a.secondary, {}, 20, 78, 0.0135, a.torso === 'none' && S ? S.y.waist - 0.05 : from);
}

export function buildHeadgear(sock, a, R, dims) {
  const hg = a.headgear, g = new THREE.Group(), helm = hg === 'helmet' || hg === 'horned_helm'; if (hg === 'none') return;
  // a head is deeper than it is wide, and hair takes some room
  const hair = helm || a.hair === 'bald' ? 0 : hg === 'hood' ? 0.13 : { long: 0.07, wild: 0.12, braids: 0.03 }[a.hair] ?? 0.03; g.scale.set((dims.width / (R * 2)) * (1 + hair), 1, (dims.depth / (R * 2)) * (1 + hair)); if (helm) g.position.set(0, R * 0.24, -R * 0.06); sock.add(g);
  if (helm) {
    g.add(place(mesh(new THREE.SphereGeometry(R * 1.12, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.55), a.metal, METAL), 0, R * 0.02));
    g.add(place(mesh(new THREE.TorusGeometry(R * 1.1, R * 0.06, 8, 32), a.metal, METAL), 0, -R * 0.15, 0, Math.PI / 2));
    g.add(place(box(R * 0.12, R * 0.62, R * 0.07, a.metal, METAL), 0, -R * 0.27, R * 1.1));
    if (hg === 'horned_helm') [-1, 1].forEach((s) => g.add(place(cone(R * 0.16, R * 0.9, '#efe6d2'), s * R * 1.15, R * 0.6, 0, 0, 0, -s * 0.9)));
  }
  if (hg === 'hood') {
    const h = mesh(new THREE.SphereGeometry(R * 1.2, 28, 18, Math.PI / 2 + 0.7, Math.PI * 2 - 1.4, 0, Math.PI * 0.75), a.primary, { double: true });
    g.add(place(h, 0, 0, -R * 0.05));
  }
  if (hg === 'wizard_hat') {
    g.add(place(mesh(new THREE.CylinderGeometry(R * 1.7, R * 1.7, R * 0.06, 32), a.primary), 0, R * 0.55, 0, -0.08));
    g.add(place(cone(R * 1.1, R * 2.4, a.primary, {}, 24), 0, R * 1.75, -R * 0.15, -0.2));
    g.add(place(mesh(new THREE.TorusGeometry(R * 1.05, R * 0.07, 8, 28), a.secondary), 0, R * 0.65, 0, Math.PI / 2 - 0.08));
  }
  if (hg === 'crown') {
    g.add(place(hem(R * 0.82, R * 0.82, R * 0.28, GOLD, METAL), 0, R * 0.62));
    for (let i = 0; i < 7; i++) {
      const ang = (i / 7) * Math.PI * 2;
      g.add(place(cone(R * 0.08, R * 0.28, GOLD, METAL, 6), Math.sin(ang) * R * 0.82, R * 0.9, Math.cos(ang) * R * 0.82));
    }
    g.add(place(sphere(R * 0.09, a.primary, { glow: true }), 0, R * 0.62, R * 0.84));
  }
  if (hg === 'circlet') {
    g.add(place(mesh(new THREE.TorusGeometry(R * 0.97, R * 0.035, 8, 32), GOLD, METAL), 0, R * 0.3, 0, Math.PI / 2 - 0.15));
    g.add(place(sphere(R * 0.1, a.primary, { glow: true }), 0, R * 0.42, R * 0.97));
  }
}