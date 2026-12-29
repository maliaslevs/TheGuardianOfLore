import { earFin } from '../merfolk';
import * as THREE from 'three';
import { skinMaterial } from '../skin';
import { alive, goals } from './alive';
import { ballAt, ballOf, eyeTurn, HEAD, eyeAt, headShape, lipLine, mouthHalf, mouthY, noseY } from './sculpt';
import { horn } from '../buildHead';
import { MARKS, PAINTS, faceOf, moodOf, paintOf } from './spec';
import { browShape, earShape, eyeMaterial, eyeShape, lashShape, rimShape, teethShape } from './parts';
import { SCULPTED, beardShape, hairMaterial, hairShape, scalpShape } from './hair';

// A head with its skin, eyes, ears and hair, for the head joint: its lowest point at 0.
const show = (geo, mat, shadow = true) => { const m = new THREE.Mesh(geo, mat); m.castShadow = shadow; m.receiveShadow = true; m.userData.proc = true; return m; };
// when someone blinks: not all at once
const seedOf = (a) => { let h = 7; for (const c of `${a.eyes}${a.hairColor}`) h = (h * 31 + c.charCodeAt(0)) % 9973; return h / 97; };
export const lookOf = (a) => ({ ...a.skinLook, seed: 40 + ((paintOf(a).seed || 0) * 7.31) % 60, blush: paintOf(a).blush, lip: paintOf(a).lipColor, makeup: paintOf(a).makeup, shade: paintOf(a).shade });
// what is painted on a face, and where its eyes, nose and mouth are
const paintedOn = (a, F, P) => { const E = eyeAt(F), at = (l, id) => Math.max(0, l.findIndex((o) => o.id === id)); return { mark: at(MARKS, P.mark), paint: at(PAINTS, P.paint), color: P.paintColor, at: [E[0], E[1], noseY(F), mouthY(F)] }; };
const mirrored = (m) => { const g = new THREE.Group(); g.scale.x = -1; g.add(m); return g; };

export function buildHead(a, dims, color) {
  const g = new THREE.Group(), F = faceOf(a), M = moodOf(a), P = paintOf(a), head = headShape(F), E = ballAt(F), k = F.eSize * (1 + 0.3 * F.toon), BALL = ballOf(F), size = [dims.width / HEAD.w, dims.len / HEAD.h, dims.depth / HEAD.d];
  // the movements a face can make, each a shape of its own that is mixed with the others (see alive.js)
  const MOVE = a.quick ? { face: [], lids: [], brow: [] } : { face: ['half', 'shut', 'smile', 'inner', 'lift', 'open'], lids: ['half', 'shut'], brow: ['inner', 'lift'] }, lids = goals(M, MOVE.lids);
  g.scale.set(...size); g.position.y = dims.len / 2; const face = show(head.geo(M, goals(M, MOVE.face)), skinMaterial(color, { zones: true, look: { ...lookOf(a), on: paintedOn(a, F, P) } })), lash = show(lashShape(head, M, lids), new THREE.MeshStandardMaterial({ color: new THREE.Color(a.hairColor).multiplyScalar(0.12).lerp(new THREE.Color('#120b10'), 0.6), roughness: 0.55, side: THREE.DoubleSide }), false), rim = show(rimShape(head, M, lids), new THREE.MeshStandardMaterial({ color: new THREE.Color(color).lerp(new THREE.Color('#b8665c'), 0.3), roughness: 0.45, side: THREE.DoubleSide }), false);
  const brow = show(browShape(head, M, goals(M, MOVE.brow)), new THREE.MeshStandardMaterial({ color: new THREE.Color(a.hairColor).multiplyScalar(0.4).lerp(new THREE.Color('#3a221a'), 0.35), roughness: 0.75, side: THREE.DoubleSide }), false); g.add(face, lash, rim); if (F.bThick) g.add(brow);
  const balls = [-1, 1].map((s) => { const m = show(eyeShape(F.toon, F.eSize), eyeMaterial(a.eyes, P.pupil, F.toon, F.iris, F.pupil), false), sock = new THREE.Group(); sock.position.set(s * E[0], E[1], E[2]); sock.rotation.y = s * (eyeTurn(F) - 0.09 * F.toon); sock.rotation.x = -0.035 * F.toon; m.scale.set(1, 1, 1); sock.add(m); g.add(sock);
    // the light of a window in each eye, on the same side
    const spark = (x, y, r) => { const q = show(new THREE.SphereGeometry(1, 14, 9), new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }), false), z = Math.sqrt(BALL ** 2 - x * x - y * y) + 0.0003; q.scale.set(r, r, r * 0.2); q.position.set(x, y, z); q.lookAt(x * 2, y * 2, z * 2); q.userData.spark = true; m.add(q); }; if (P.pupil !== 'none') { spark(0.0032 * k, 0.0033 * k, 0.0013 * (1 + 0.7 * F.toon)); spark(-0.0031 * k, -0.0032 * k, 0.0005 * (1 + F.toon)); } return m; });
  if ((M.open > 0.1 || !a.quick) && !M.round) g.add(show(teethShape(head, M), new THREE.MeshStandardMaterial({ color: '#f4efe8', roughness: 0.35, side: THREE.DoubleSide }), false));
  if (a.tusks && a.tusks !== 'none') for (const s of [-1, 1]) { const x = mouthHalf(F) * 0.66, y = lipLine(F, x) - 0.003, z = head.facing(x, y)[2], l = a.tusks === 'large' ? 0.032 : 0.017; g.add(horn([[s * x, y - 0.004, z - 0.006], [s * (x + l * 0.12), y + l * 0.45, z + 0.0035], [s * (x + l * 0.22), y + l, z + 0.002]], a.tusks === 'large' ? 0.0062 : 0.0042, '#efe6d2', { rings: 2 })); }
  if (!a.quick) alive(face, [[face, MOVE.face], [lash, MOVE.lids], [rim, MOVE.lids], [brow, MOVE.brow]], balls, M, seedOf(a), [0, E[1], E[2]]);
  const out = new THREE.Group(); out.add(g); return out;
}

// Ears, hair and beard: these also go on a head that came from a file (then without what belongs to a face).
export function wearHair(sock, a, dims, { face = true, covered = false, hooded = false } = {}) {
  const g = new THREE.Group(), F = faceOf(a), head = headShape(F), c = new THREE.Color(a.hairColor), tip = a.hairTip || null, ears = a.traits?.ears ?? 1; g.scale.set(dims.width / HEAD.w, dims.len / HEAD.h, dims.depth / HEAD.d); sock.add(g);
  if (a.ears === 'fin') { const ear = () => { const m = earFin(a, 0.082 * ears); m.position.set(0.071, -0.024, -0.012); m.rotation.set(0, -0.95, 1.75); return m; }; g.add(ear(), mirrored(ear())); }
  else if (a.ears !== 'beast') { const ear = () => { const m = show(earShape(a.ears), skinMaterial(a.skin, { zones: true, look: lookOf(a) })); /* out from under long hair */ const out = a.ears !== 'round' && ['long', 'wavy', 'bob', 'locs', 'box'].includes(a.hair) ? 1 : 0; const under = a.ears === 'round' && ['long', 'wavy', 'bob'].includes(a.hair) ? 0.007 : 0; m.position.set(0.0752 - under + out * 0.016, -0.02, -0.008 + out * 0.012); m.rotation.y = -0.24 - out * 0.3; m.scale.setScalar((a.ears === 'round' ? 0.8 : 1.05) * ears * (1 + out * 0.15)); return m; }; g.add(ear(), mirrored(ear())); }
  const style = hooded && a.hair !== 'bald' ? 'tucked' : a.hair; // (the rest of it is under the hood)
  if (!covered && style !== 'bald') { if (style !== 'mohawk') g.add(show(scalpShape(head), new THREE.MeshStandardMaterial({ color: c.clone().multiplyScalar(0.7), roughness: 0.85 }))); if (style !== 'cropped') g.add(show(hairShape(head, style, a.hairLook), hairMaterial(c, { tip, fine: a.hairLook === 'fine' ? 9 : 8, sculpted: a.hairLook !== 'fine' && SCULPTED.has(style) }))); }
  if (face && a.facialHair !== 'none') g.add(show(beardShape(head, a.facialHair, a.hairLook), hairMaterial(c.clone().multiplyScalar(0.92), { fine: 6, sculpted: a.hairLook !== 'fine' })));
  return g;
}
