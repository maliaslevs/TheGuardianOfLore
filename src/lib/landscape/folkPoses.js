import { CARRY, gait } from '@/lib/character/rig/gait';

// How the people of a town hold themselves while they are at something: angles for the joints of a
// character (see character/rig/pose.js), worked out anew for every moment, so that they move.
//   t: seconds · k: 0–1, somebody's own number, so that no two are in step
const { sin, cos, max, PI } = Math;
const both = (id, l, r = l) => ({ [`${id}_L`]: l, [`${id}_R`]: [r[0], -r[1], -r[2]] });
const HOLD = { stomach: [-0.05, 0, 0], ...both('upperArm', [-0.5, 0, 0.06]), ...both('lowerArm', [-1.05, 0, 0]), ...both('hand', [-0.1, 0, 0]), tool: 'crate' }; // (a crate before them)
const WAYS = {
  // u: how far they are through a pair of steps · v: metres a second · leg: how long their legs are (see character/rig/gait.js)
  walk: (t, k, u = 0, v = 1.4, leg) => { const g = gait(u, v, { who: k, leg }); return { ...g.joints, lift: g.lift, side: g.side }; },
  stand: (t, k) => { const b = sin(t * 1.1 + k * 9), l = sin(t * 0.23 + k * 20); return { pelvis: [CARRY.pelvis, 0, l * 0.035], stomach: [CARRY.stomach, 0, -l * 0.04], chest: [CARRY.chest + b * 0.012, l * 0.05, 0], neck: [CARRY.neck, 0, 0], head: [CARRY.head + 0.03, sin(t * 0.31 + k * 30) * 0.3, 0], ...both('upperArm', [0.05, -0.2, 0.1 + b * 0.012]), ...both('lowerArm', [-0.28, 0, 0]), ...both('hand', [0.05, 0, -0.12]), upperLeg_L: [-CARRY.pelvis - max(0, -l) * 0.1, 0.1, 0.05 - l * 0.035], upperLeg_R: [-CARRY.pelvis - max(0, l) * 0.1, -0.1, -0.05 - l * 0.035], lowerLeg_L: [max(0, -l) * 0.16, 0, 0], lowerLeg_R: [max(0, l) * 0.16, 0, 0], foot_L: [-max(0, -l) * 0.06, 0, 0], foot_R: [-max(0, l) * 0.06, 0, 0] }; },
  look: (t, k) => ({ ...WAYS.stand(t, k), head: [0.12 + sin(t * 0.4 + k * 7) * 0.12, sin(t * 0.37 + k * 30) * 0.65, 0], upperArm_R: [-0.25, 0, -0.2], lowerArm_R: [-1.5, 0.6, 0] }),
  talk: (t, k) => { const w = max(0, sin(t * 0.7 + k * 40)), q = sin(t * 3.1 + k * 8); return { ...WAYS.stand(t, k), head: [sin(t * 1.7 + k * 12) * 0.09 * (1 - w) + 0.02, sin(t * 0.5 + k * 9) * 0.12, sin(t * 0.8 + k * 5) * 0.07], upperArm_R: [-0.35 * w, 0, -0.16 - 0.25 * w], lowerArm_R: [-0.3 - w * (1.15 + q * 0.25), 0.3 * w, 0], hand_R: [q * 0.2 * w, 0, 0], upperArm_L: [-0.15 * w, 0, 0.14 + 0.1 * w], lowerArm_L: [-0.3 - w * (0.7 - q * 0.2), 0, 0] }; },
  play: (t, k) => { const s = sin(t * 6 + k * 9), h = max(0, s); return { ...WAYS.walk(t, k, (t * 6 + k * 9) / (PI * 2), 1.7), upperArm_L: [-0.5, 0, 1.3 + s * 0.5], upperArm_R: [-0.5, 0, -1.3 + s * 0.5], head: [-0.12, s * 0.2, 0], lift: h * 0.12, spin: t * 0.9 + k * 6 }; },
  sit: (t, k) => ({ chest: [0.1 + sin(t * 1.1 + k * 9) * 0.012, 0, 0], stomach: [0.12, 0, 0], head: [-0.05, sin(t * 0.27 + k * 30) * 0.35, 0], ...both('upperLeg', [-1.5, 0.1, 0.1]), ...both('lowerLeg', [1.42, 0, 0]), ...both('upperArm', [-0.27, 0, 0.08]), ...both('lowerArm', [-0.85, 0, 0]), seat: 0.44 }),
  // (both hands stay on the handle, which runs through them down to the soil: see `tool` in folkBody.js)
  hoe: (t, k) => { const d = 0.5 + 0.5 * sin(t * 2.6 + k * 9), m = (a, b) => a + (b - a) * d; return { pelvis: [m(0.14, 0.3), 0, 0], stomach: [m(0.06, 0.2), -0.1, 0], chest: [m(0.06, 0.16), -0.16, 0], neck: [0.03, 0.08, 0], head: [0.1, 0.12, 0], upperLeg_L: [m(-0.56, -0.72), 0.05, 0.1], upperLeg_R: [m(0.04, -0.12), -0.05, -0.1], lowerLeg_L: [0.42, 0, 0], lowerLeg_R: [0.24, 0, 0], foot_R: [-0.42, 0, 0], upperArm_L: [m(-0.94, -1.02), m(-1.19, -1.36), m(0.14, 0.02)], lowerArm_L: [m(-0.44, -0.19), 0, 0], upperArm_R: [m(-0.29, -0.07), m(1.07, 0.63), m(-0.09, 0.24)], lowerArm_R: [m(-1.4, -1.55), 0, 0], tool: 'hoe' }; },
  reap: (t, k) => { const s = sin(t * 2.1 + k * 9); return { pelvis: [0.35, 0, 0], stomach: [0.42, s * 0.18, 0], chest: [0.3, s * 0.2, 0], head: [-0.35, 0, 0], ...both('upperLeg', [-0.75, 0.1, 0.12]), ...both('lowerLeg', [0.72, 0, 0]), ...both('foot', [-0.32, 0, 0]), upperArm_L: [-1.1, 0, 0.1], upperArm_R: [-1.0 + s * 0.25, 0, -0.25 + s * 0.35], lowerArm_L: [-0.5 - max(0, -s) * 0.6, 0, 0], lowerArm_R: [-0.45, 0, 0] }; },
  sow: (t, k) => { const s = sin(t * 1.9 + k * 9); return { ...WAYS.stand(t, k), chest: [0.1, s * 0.3, 0], upperArm_R: [-0.8, 0, -0.35 + s * 0.6], lowerArm_R: [-0.7 + s * 0.4, 0, 0], upperArm_L: [-0.2, 0, 0.12], lowerArm_L: [-1.5, 0.7, 0] }; },
  pour: (t, k) => ({ ...WAYS.stand(t, k), stomach: [0.18, 0, 0], chest: [0.15, sin(t * 0.8 + k * 9) * 0.2, 0], head: [0.25, 0, 0], ...both('upperArm', [-0.75, 0, 0.08]), ...both('lowerArm', [-0.7 + sin(t * 1.3 + k * 5) * 0.1, 0, 0]), tool: 'pail' }),
  kneel: (t, k) => { const s = sin(t * 3.4 + k * 9); return { stomach: [0.22, 0, 0], chest: [0.2, 0, 0], head: [0.1, 0.1, 0], upperLeg_L: [-1.45, 0, 0.1], lowerLeg_L: [1.5, 0, 0], upperLeg_R: [-0.1, 0, -0.08], lowerLeg_R: [1.62, 0, 0], foot_R: [0.9, 0, 0], upperArm_L: [-1.05 + s * 0.12, 0, 0.05], upperArm_R: [-1.05 - s * 0.12, 0, -0.05], lowerArm_L: [-0.5, 0, 0], lowerArm_R: [-0.5, 0, 0] }; },
  craft: (t, k) => { const s = max(0, sin(t * 2.8 + k * 9)); return { ...WAYS.stand(t, k), stomach: [0.12, 0, 0], chest: [0.14, 0.05, 0], head: [0.24, 0, 0], upperArm_L: [-0.7, 0, 0.1], lowerArm_L: [-1.0, 0, 0], upperArm_R: [-0.6 - s * 0.4, 0, -0.12], lowerArm_R: [-0.9 - s * 0.7, 0, 0] }; },
  // a rod in both hands, lifted now and then (see `tool` in folkBody.js)
  fish: (t, k) => { const w = max(0, sin(t * 0.33 + k * 17) - 0.86) * 7, b = sin(t * 1.3 + k * 9) * 0.02; return { ...WAYS.stand(t, k), stomach: [0.05 - w * 0.12, 0, 0], chest: [0.08 - w * 0.1, 0, 0], head: [0.16, sin(t * 0.21 + k * 30) * 0.18, 0], upperArm_R: [-0.55 - w * 0.35 + b, 0, 0.02], lowerArm_R: [-1.05 - w * 0.3, 0, 0], upperArm_L: [-0.75 - w * 0.3 + b, 0, -0.12], lowerArm_L: [-0.8 - w * 0.3, 0, 0], tool: 'rod' }; },
  // bent over a crate that is set down or picked up
  lift: (t, k) => { const s = 0.5 + 0.5 * sin(t * 2.2 + k * 9), m = (a, b) => a + (b - a) * s; return { pelvis: [m(0.12, 0.3), 0, 0], stomach: [m(0.15, 0.4), 0, 0], chest: [m(0.12, 0.25), 0, 0], head: [-0.1, 0, 0], ...both('upperLeg', [m(-0.35, -0.85), 0.08, 0.1]), ...both('lowerLeg', [m(0.4, 0.95), 0, 0]), ...both('foot', [m(-0.15, -0.35), 0, 0]), ...both('upperArm', [m(-0.75, -0.95), 0, 0.02]), ...both('lowerArm', [m(-0.7, -0.35), 0, 0]) }; },
  carry: (t, k, u, v, leg) => ({ ...WAYS.walk(t, k, u, v, leg), ...HOLD }), hold: (t, k) => ({ ...WAYS.stand(t, k), ...HOLD }),
  idle: (t, k) => WAYS.stand(t, k),
};
export const folkPose = (name, t, k, u, v, leg) => (WAYS[name] || WAYS.stand)(t, k, u, v, leg);
// part of the way from one to the other: nobody goes from hoeing to walking in an instant
const NO = [0, 0, 0], part = (a, b, w) => a + (b - a) * w;
export function between(from, to, w) {
  if (w >= 1 || !from) return to; const out = { ...to };
  for (const id of new Set([...Object.keys(from), ...Object.keys(to)])) { const a = from[id], b = to[id]; if (Array.isArray(a) || Array.isArray(b)) out[id] = [0, 1, 2].map((i) => part((a || NO)[i], (b || NO)[i], w)); }
  for (const id of ['lift', 'side']) out[id] = part(from[id] || 0, to[id] || 0, w); return out;
}
