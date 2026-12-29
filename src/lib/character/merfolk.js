import * as THREE from 'three';
import { byDetail } from '@/lib/detailSetting';

// Merfolk: people with the tail of a fish instead of legs (a.tail === 'fish'). The tail is part of the body (see body/shape.js) and
// hangs on the bones of both legs at once, so whatever bends legs bends it; its fins are made here, and so is how it is held.
export const TAIL_COLOR = '#1f9e97', FIN_COLOR = '#7fd6e8';
export const hasTail = (a) => a?.tail === 'fish';
// nothing is worn on legs that are not there
export const legless = (a) => (hasTail(a) ? { ...a, legs: 'none', feet: 'bare' } : a);
export const wearable = (a) => (hasTail(a) ? a.customs.filter((c) => c.slot !== 'bottom' && c.slot !== 'shoes') : a.customs); // (what they own for legs and feet waits until they have some)

// ---- legs for a while ------------------------------------------------------------
// What gives somebody with a tail legs on dry land. It is part of how they look (a.charm), so a species can have one for all of its kind.
//   kind, name, glow: what it is, what it is called, the colour of its light · water: the tail comes back in deep water
//   hours: how long it lasts on land, by the planet's clock (0: as long as they like) · price: what it costs them, in your own words
export const CHARM = { on: false, kind: 'potion', name: '', glow: '#7fd6e8', water: true, hours: 0, price: '' };
export const CHARM_KINDS = [['potion', 'Potion', 'Potion of legs'], ['spell', 'Spell', 'Spell of walking'], ['amulet', 'Amulet', 'Amulet of the shore'], ['gift', 'Born with it', 'Gift of two lives'], ['curse', 'Curse', 'Curse of the shore']].map(([id, label, usual]) => ({ id, label, usual }));
export const CHARM_HOURS = [[0, 'As long as they like'], [1, 'One hour'], [3, 'Three hours'], [6, 'Six hours'], [12, 'Half a day'], [24, 'A day and a night'], [72, 'Three days']];
export const charmName = (c) => c?.name?.trim() || CHARM_KINDS.find((k) => k.id === c?.kind)?.usual || 'Potion of legs';
// whether they can leave the water, whether they are bound to it, and how they look with legs
export const canLand = (a) => hasTail(a) && !!a.charm?.on, seaBound = (a) => hasTail(a) && !a.charm?.on, landForm = (a) => ({ ...a, tail: 'none' });
// when each of those you walk as came out of the water, by the planet's clock: kept while the app is open, also while they are indoors
const shores = new Map(); export const shoreOf = (who) => { if (!shores.has(who)) shores.set(who, { since: null }); return shores.get(who); };
export const onLand = (a) => (canLand(a) ? landForm(a) : a);

const { PI, sin, cos, abs, max, min } = Math, D = PI / 180, clamp = (v, a = 0, b = 1) => min(b, max(a, v)), soft = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); }, ZERO = [0, 0, 0];

// Any pose, as someone with a tail does it: both legs as one, and where others stand they sit, with the tail curled round to one side
const seated = (pose) => { const joints = { ...pose.joints }, add = (id, x, y, z) => { const o = joints[id] || ZERO; joints[id] = [o[0] + x * D, o[1] + y * D, o[2] + z * D]; }, idle = ['L', 'R'].every((s) => abs((joints[`upperArm_${s}`] || ZERO)[0]) < 0.5 && abs((joints[`lowerArm_${s}`] || ZERO)[0]) < 0.7 && abs((joints[`upperArm_${s}`] || ZERO)[2]) < 0.6);
  for (const s of ['L', 'R']) { joints[`upperLeg_${s}`] = [-104 * D, 34 * D, 0]; joints[`lowerLeg_${s}`] = [27 * D, 0, 22 * D]; joints[`foot_${s}`] = [-8 * D, 0, 16 * D]; }
  if (idle) { add('pelvis', -10, 0, 0); add('chest', 6, 0, 0); for (const [s, k] of [['L', 1], ['R', -1]]) { add(`upperArm_${s}`, 26, 0, k * 17); joints[`lowerArm_${s}`] = [-9 * D, 0, 0]; joints[`hand_${s}`] = [58 * D, 0, 0]; } } // (they lean back on their hands)
  return { ...pose, joints }; };
const LEGS = ['upperLeg', 'lowerLeg', 'foot'];
export function finned(pose) {
  const j = pose.joints, x = LEGS.map((k) => ((j[`${k}_L`] || ZERO)[0] + (j[`${k}_R`] || ZERO)[0]) / 2), upright = abs((j.pelvis || ZERO)[0]) < 40 * D && abs((j.pelvis || ZERO)[2]) < 40 * D;
  let [up, low, end] = x; const stands = pose.stand.ground && upright && up > -50 * D && low < 75 * D; if (stands) return seated(pose); else if (pose.stand.ground) end = clamp(end, -0.2, 0.6);
  const joints = { ...j }; for (const s of ['L', 'R']) { joints[`upperLeg_${s}`] = [up, 0, 0]; joints[`lowerLeg_${s}`] = [low, 0, 0]; joints[`foot_${s}`] = [end, 0, 0]; }
  return { ...pose, joints };
}

// ---- fins ----------------------------------------------------------------------

// how long the fin is, by the way from its middle (0) to its outer edge (1), and how far round it goes
const KIND = {
  crescent: { round: 82, len: (u) => 0.42 + 0.72 * soft(0.05, 0.75, u) - 0.16 * soft(0.8, 1, u), wave: 0.02 },
  veil: { round: 66, len: (u) => 1.02 + 0.42 * sin(u * PI * 0.9) + 0.06 * sin(u * 21), wave: 0.07 },
  fork: { round: 60, len: (u) => 0.3 + 1.02 * soft(0.25, 0.9, u) - 0.1 * soft(0.93, 1, u), wave: 0.012 },
  fan: { round: 70, len: (u) => 0.86 + 0.05 * cos(u * 34), wave: 0.03 },
};
// a web between rays: from its root outwards, thin, and in soft waves · size: how long · wide: how thick its root is
function web({ round, len, wave }, size, wide, { half = false, rays = 9 } = {}) {
  const A = byDetail(28, 56, 80), B = byDetail(8, 14, 20), pos = [], uv = [], idx = [], R = round * D;
  for (let i = 0; i <= A; i++) { const q = half ? i / A : (i / A) * 2 - 1, u = abs(q), a = q * R, L = len(u) * size; for (let k = 0; k <= B; k++) { const t = k / B, r = L * t, bend = a * (0.72 + 0.28 * t); pos.push(q * wide * (1 - t) + sin(bend) * r, -cos(bend) * r, (sin(q * rays * PI) * wave * 0.6 + cos(q * 3.1) * wave * 0.5) * size * t * t - 0.05 * size * t * t * u); uv.push(u * rays, t); } }
  for (let i = 0; i < A; i++) for (let k = 0; k < B; k++) { const a = i * (B + 1) + k, b = a + B + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// thin between its rays, and light shines through towards its edge
export function finMaterial(root, edge) {
  const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.38, metalness: 0.05, side: THREE.DoubleSide, transparent: true }), U = { finRoot: { value: new THREE.Color(root) }, finEdge: { value: new THREE.Color(edge) } }; m.customProgramCacheKey = () => 'fin';
  m.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, U); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vFin;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFin = uv;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vFin; uniform vec3 finRoot, finEdge;').replace('#include <color_fragment>', `float ray = abs( fract( vFin.x * 2. ) - .5 ) * 2., line = smoothstep( .72, 1., ray ); vec3 fin = mix( finRoot, finEdge, smoothstep( .05, .8, vFin.y ) ); fin *= mix( 1.04, .74, line * ( 1. - .5 * vFin.y ) ); fin = mix( fin, vec3( 1. ), .3 * smoothstep( .86, 1., vFin.y ) ); diffuseColor.rgb *= fin; diffuseColor.a *= mix( 1., .74, smoothstep( .25, 1., vFin.y ) * ( 1. - line * .6 ) );`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * .14 * vFin.y;'); };
  return m;
}
const piece = (g, m) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; o.userData.proc = true; return o; };

export function buildFins(rig, a) {
  const { partDims: d, joints } = rig, P = d.pelvis.width / 2, size = d.lowerLeg_L.len * 0.72 * (a.traits?.tail ?? 1), mat = finMaterial(a.tailColor || TAIL_COLOR, a.finColor || FIN_COLOR), kind = KIND[a.fluke] || KIND.crescent;
  const mid = new THREE.Group(); mid.position.set(-rig.rest.foot_L[0], 0.022, -d.pelvis.depth * 0.03 - rig.rest.foot_L[2]); joints.foot_L.add(mid); const end = piece(web(kind, size, P * 0.17), mat); mid.add(end); mid.name = 'fluke';
  // a small one at each hip
  for (const s of [1, -1]) { const g = piece(web({ round: 46, len: (u) => 0.9 - 0.5 * u, wave: 0.05 }, size * 0.44, P * 0.1, { rays: 5 }), mat); g.position.set(s * P * 0.6, -d.upperLeg_L.len * 0.2, -0.012); g.rotation.set(-0.35, 0, s * 0.72); joints[s > 0 ? 'upperLeg_L' : 'upperLeg_R'].add(g); }
}
// fins instead of ears: a little fan at each side of the head
export const earFin = (a, size) => piece(web({ round: 52, len: (u) => 0.72 + 0.28 * cos(u * PI * 3) * (1 - 0.4 * u), wave: 0.03 }, size, size * 0.12, { rays: 5 }), finMaterial(a.skin, a.finColor || FIN_COLOR));

// ---- swimming with it --------------------------------------------------------------

// One wave after another goes down the body and the tail. u: how far through one, 0–1 · way: as in rig/swim.js
export const WAVE = { breast: 1.5, crawl: 2.3, kick: 2.3 }; // metres one goes for a wave
// how much deeper than the eyes' own height they lie at the surface: upright their shoulders are out of the water · lean: how far they are tipped forward
export const afloat = (lean) => -0.13 + 0.23 * min(1, lean);
export function tailWave(way, u) {
  const w = u * PI * 2, k = way === 'tread' ? 0.42 : way === 'breast' ? 0.85 : 1.15, at = (late) => sin(w - late);
  return { pelvis: 7 * k * at(0), waist: 6 * k * at(-0.9), chest: 4 * k * at(-1.5), up: -4 + 15 * k * at(0.9), low: 8 + 24 * k * at(1.9), end: 10 + 34 * k * at(2.9) };
}
