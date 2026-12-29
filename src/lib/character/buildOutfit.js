import * as THREE from 'three';
import { mesh, place, sphere, METAL } from './mesh';
import { drape } from './drape';
import { beltAt, belts } from './body/clothes';

const GOLD = '#e5b93a', BRASS = '#d9ab45', FINE = { metal: 0.75, rough: 0.26 };
// a rounded frame, as of a buckle: how wide, how high, and how thick its bar is
export function frame(w, h, t, deep) {
  const round = (o, x, y, r) => { o.moveTo(-x + r, -y); o.lineTo(x - r, -y); o.quadraticCurveTo(x, -y, x, -y + r); o.lineTo(x, y - r); o.quadraticCurveTo(x, y, x - r, y); o.lineTo(-x + r, y); o.quadraticCurveTo(-x, y, -x, y - r); o.lineTo(-x, -y + r); o.quadraticCurveTo(-x, -y, -x + r, -y); return o; };
  const s = round(new THREE.Shape(), w / 2, h / 2, Math.min(w, h) * 0.32); s.holes.push(round(new THREE.Path(), w / 2 - t, h / 2 - t, Math.min(w, h) * 0.18)); const g = new THREE.ExtrudeGeometry(s, { depth: deep, bevelEnabled: true, bevelThickness: t * 0.3, bevelSize: t * 0.3, bevelSegments: 3, curveSegments: 8 }); g.translate(0, 0, -deep / 2); return g;
}
// Something small on the front of what is worn: at x and a height, so far off the skin; it goes with the joint it is nearest to
const at = new THREE.Vector3();
export function pin(rig, id, o, x, y, off) {
  const S = rig.shape, away = (u, v, w) => { S.away(u, v, w); return S.info.trunk; }; let z = 0.32; for (let k = 0; k < 50; k++) { const d = away(x, y, z); z -= d * 0.85; if (d < 0.0004) break; }
  const e = 0.012, n = at.set(away(x + e, y, z) - away(x - e, y, z), away(x, y + e, z) - away(x, y - e, z), away(x, y, z + e) - away(x, y, z - e)).normalize(); const r = rig.rest[id]; o.position.set(x + n.x * off - r[0], y + n.y * off - r[1], z + n.z * off - r[2]); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n); rig.joints[id].add(o); return o;
}
const button = (r, color, o = FINE) => { const g = new THREE.LatheGeometry([[0, 0.0032], [r * 0.55, 0.003], [r * 0.72, 0.0042], [r * 0.95, 0.0034], [r, 0.001], [r * 0.9, -0.002]].map(([a, b]) => new THREE.Vector2(a, b)), 20); g.rotateX(Math.PI / 2); return mesh(g, color, { ...o, double: true, asIs: true }); };

// The cord a cape hangs by, from shoulder to shoulder over what is worn, with a clasp at each end
export function capeCord(rig, a) {
  const S = rig.shape; if (!S || rig.fromFile.chest) return; const Y = S.y.neck, r = rig.rest.chest, w = rig.partDims.chest.width * 0.36, off = a.torso === 'none' ? 0.012 : ['plate', 'jacket'].includes(a.torso) ? 0.034 : 0.022, pts = [];
  for (let i = 0; i <= 16; i++) { const k = i / 8 - 1, x = k * w, y = Y - 0.062 - 0.03 * (1 - k * k); let z = 0.3; for (let n = 0; n < 40; n++) { S.away(x, y, z); z -= S.info.trunk * 0.85; } pts.push(new THREE.Vector3(x - r[0], y - r[1], z + off - r[2])); }
  rig.joints.chest.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.0045, 10), BRASS, { ...FINE, asIs: true })); for (const s of [-1, 1]) { const b = button(0.021, BRASS); b.scale.z = 2; pin(rig, 'chest', b, s * w, Y - 0.06, off + 0.002); const gem = sphere(0.0095, a.secondary, { rough: 0.15 }); gem.scale.z = 0.6; pin(rig, 'chest', gem, s * w, Y - 0.06, off + 0.011); }
}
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
  const worn = rig.shape, Y = worn?.y;
  // a buckle on the belt, with the end of the belt through it
  if (worn && !own && belts(a)) { const b = new THREE.Group(), robe = a.torso === 'robe', gold = robe ? GOLD : a.metal, leather = robe ? a.secondary : '#6b4630'; b.add(mesh(frame(0.06, 0.054, 0.0085, 0.006), gold, { ...FINE, asIs: true })); b.add(place(mesh(new THREE.CapsuleGeometry(0.003, 0.03, 4, 10), gold, FINE), 0.002, 0, 0.004, 0, 0, Math.PI / 2)); b.add(place(mesh(frame(0.013, 0.05, 0.006, 0.003), leather, { rough: 0.55, asIs: true }), 0.047, 0, -0.006, 0, 0.3)); pin(rig, 'pelvis', b, 0, beltAt(a, Y), ['shirt', 'jacket'].includes(a.torso) ? 0.022 : 0.0275); }
  // buttons
  if (worn && !fromFile.chest) {
    const row = (from, to, n, off, make) => { for (let k = 0; k < n; k++) { const y = from + ((to - from) * k) / Math.max(1, n - 1); pin(rig, y > Y.ribs ? 'chest' : 'stomach', make(), 0, y, off); } };
    if (a.torso === 'tunic') row(Y.neck - 0.15, Y.waist + 0.075, 4, 0.0125, () => button(0.0085, BRASS));
    if (a.torso === 'shirt') row(Y.neck - 0.105, Y.waist + 0.03, 5, 0.0125, () => button(0.0065, '#f3ead8', { rough: 0.4 }));
    if (a.torso === 'leather') row(Y.ribs + 0.075, Y.waist + 0.062, 4, 0.024, () => { const g = new THREE.Group(); g.add(place(mesh(new THREE.CapsuleGeometry(0.0042, 0.034, 4, 10), '#8a5f3a', { rough: 0.55 }), 0, 0, 0, 0, 0, Math.PI / 2)); for (const s of [-1, 1]) g.add(place(button(0.0075, a.metal), s * 0.022, 0, 0.001)); return g; });
  }
  // how far the body reaches at some height, in a direction (0: the front)
  const S = rig.shape, girth = (y, t) => { if (!S) { const k = Math.hypot(Math.sin(t) / wide, Math.cos(t) / deep); return 1 / k; } let r = 0.04; const x = Math.sin(t), z = Math.cos(t); for (let k = 0; k < 24; k++) { S.away(x * r, y, z * r); const v = Math.min(S.info.trunk, S.info.leg); r -= v * 0.9; if (Math.abs(v) < 0.0005) break; } return Math.max(0.04, r); };
  // cloth from the belt down: how far it falls, how much wider it is at the end, and how deep its folds are
  const wideAt = legsOf(rig, hipY), folds = (t) => 1.7 * Math.sqrt(Math.abs(Math.sin(t * 4.5 + 0.35 * Math.sin(t * 2 + 0.6))) + 0.015) - 1.15; // (nine soft folds, with a crease between each two)
  const from = S ? beltAt(a, S.y) - 0.012 : hipY + 0.044, more = from - hipY - 0.044, cloth = (len, flare, pleats, color, trim, look, rows, cols = 72, pad = 0.012, from = hipY + 0.044, bell = 1.15) => { const lines = Array.from({ length: cols }, (_, c) => { const t = (c / cols) * Math.PI * 2; let most = 0; return Array.from({ length: rows }, (_, r) => { const k = r / (rows - 1), y = from - len * k; if (y > hipY - 0.1) most = Math.max(most, girth(y, t)); most = Math.max(most, wideAt(t)); return most + pad + (r ? 0.004 : 0) + flare * k ** bell + pleats * Math.min(1, k * 2.2) * (0.35 + 0.65 * k) * folds(t); }); }); (rig.cloth ||= []).push((y, t) => { const k = (from - y) / len, c = Math.round(((t / (Math.PI * 2) + 1) % 1) * cols) % cols; return k < 0 ? 0 : lines[c][Math.round(Math.min(1, k) * (rows - 1))]; }); /* (how far out it stands, for a cape over it) */ return drape(rig, { rows, cols, from: 'pelvis', legs: true, pad, color, look, trim, at: (r, c) => { const t = c * Math.PI * 2, y = from - len * r, q = lines[Math.round(c * cols) % cols][Math.round(r * (rows - 1))]; return [Math.sin(t) * q, y, Math.cos(t) * q]; } }); };
  const over = a.legs === 'skirt' || a.customs?.some((x) => x.slot === 'bottom') ? 0.028 : a.legs === 'none' ? 0.02 : 0.0145; // (uploaded trousers are thick)
  const tail = 0.25 * d.H + more, long = legLen * 0.66 + (a.torso === 'none' ? 0 : more); // (over a skirt it stands out as far as the skirt does)
  const skirted = a.legs === 'skirt', beside = 0.15 * (tail / long) ** 1.9 + 0.014;
  const paler = (c, k = 0.16) => `#${new THREE.Color(c).lerp(new THREE.Color('#fff2dc'), k).getHexString()}`;
  if (a.torso === 'tunic' && !own) cloth(tail, skirted ? beside : 0.045, skirted ? 0.021 : 0.017, a.primary, { color: a.secondary, hem: 0.026 }, {}, 16, 90, over, from, skirted ? 1.9 : 1.15);
  if ((a.torso === 'chainmail' || a.torso === 'plate') && !own) cloth(tail, skirted ? beside : 0.035, skirted ? 0.018 : 0.008, a.metal, { color: '#6b4630', hem: 0.016 }, { ...METAL, mail: true }, 16, 90, over, from, skirted ? 1.9 : 1.15);
  if (a.torso === 'plate') [-1, 1].forEach((s) => {
    // plates over the shoulder, one beneath the other, each with a brass rim; they go about half the way with the arm
    const id = s > 0 ? 'upperArm_L' : 'upperArm_R'; if (fromFile[id] || fromFile.chest) return; const w = p[id].width, g = new THREE.Group(), still = new THREE.Quaternion();
    for (const [r, x, y, tilt] of [[0.8, 0.34, -0.42, 0.95], [0.86, 0.22, -0.16, 0.7], [0.98, 0.02, 0.1, 0.36]]) { const l = new THREE.Group(), R0 = w * r; const dome = mesh(new THREE.SphereGeometry(R0, 36, 14, 0, Math.PI * 2, 0, Math.PI * 0.46), a.metal, { ...FINE, double: true, asIs: true }); dome.scale.set(1, 0.66, 1); l.add(dome, place(mesh(new THREE.TorusGeometry(R0 * 0.992, w * 0.045, 10, 44), BRASS, { ...FINE, asIs: true }), 0, R0 * 0.085, 0, Math.PI / 2)); place(l, s * w * x, w * y, 0, 0, 0, -s * tilt); g.add(l); }
    g.position.copy(joints[id].position); joints.chest.add(g); rig.follow.push(() => { g.quaternion.slerpQuaternions(still, joints[id].quaternion, 0.55); });
  });
  if (a.torso === 'robe' && !own) cloth(from - 0.03, 0.17, 0.027, a.primary, { color: a.secondary, hem: 0.045, front: 0.026 }, {}, 34, 90, 0.0145, from, 1.5);
  if (a.legs === 'skirt' && !own && a.torso !== 'robe') cloth(long, 0.15, 0.029, a.secondary, { color: paler(a.secondary), hem: 0.03 }, {}, 22, 90, ['shirt', 'jacket'].includes(a.torso) ? 0.02 : 0.0135, ['none', 'shirt', 'jacket'].includes(a.torso) && S ? S.y.waist - 0.05 : from, 1.9);
}
