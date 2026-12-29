import * as THREE from 'three';
import { anglesOf, handFor } from './pose';
import { make } from './poseLibrary';
import { tailWave } from '../merfolk';

// How a body swims, for everybody: it treads water, does the breaststroke, and in a hurry the front crawl (or, below the
// surface, kicks along with its arms stretched out ahead). Strokes are made of a few moments in the words of the pose
// library, with a smooth way through them round and round, and a stroke carries one a fixed way, so nobody slides along.
//   swimming({ way, u, tilt, roll, idle }) → a pose · way: 'tread' | 'breast' | 'crawl' | 'kick' · u: how far through the stroke, 0–1
//   tilt: how far the body is tipped forward from upright, in radians (a quarter turn: flat on its front, more: head down)
const { PI, sin, cos, max } = Math, TAU = PI * 2, D = PI / 180, wrap = (u) => u - Math.floor(u);
// [through the stroke, …the numbers of the pose library]
const BREAST = {
  arms: [[0, 172, 6, 0, 4, -40, 0], [0.12, 160, 26, 0, 8, -20, 4], [0.24, 122, 54, -8, 34, -10, 10], [0.36, 78, 34, -34, 92, -40, 8], [0.46, 66, 8, -26, 122, -60, 0], [0.58, 108, 5, -8, 76, -60, 0], [0.7, 158, 5, 0, 18, -50, 0], [0.82, 172, 5, 0, 4, -40, 0]],
  legs: [[0, 0, 3, 4, 4, 56, 0], [0.2, 2, 3, 4, 6, 54, 0], [0.34, 14, 8, 10, 44, 40, 4], [0.48, 46, 24, 22, 112, -10, 26], [0.58, 44, 34, 30, 104, -24, 40], [0.68, 24, 38, 22, 40, -10, 30], [0.78, 4, 18, 8, 8, 30, 8], [0.88, -2, 4, 4, 2, 56, 0]],
  body: [[0, 0, -6, -20], [0.24, -6, -10, -26], [0.4, -17, -14, -22], [0.56, -10, -8, -14], [0.72, 0, -4, -6], [0.86, 2, -4, -12]], // tips the body, bends the waist, lifts the head
};
const CRAWL = [[0, 172, 6, 0, 4, -60, 0], [0.16, 146, 8, -10, 22, -60, 6], [0.3, 96, 14, -26, 72, -50, 4], [0.44, 38, 12, -16, 58, -50, 0], [0.54, -14, 10, 0, 18, -60, 0], [0.66, -16, 58, 14, 82, -40, 0], [0.78, 52, 92, 24, 96, -40, 0], [0.89, 128, 46, 4, 56, -50, 0]];
const TREAD = { arms: [[0, 34, 38, -10, 42, -70, 0], [0.25, 44, 62, 0, 30, -50, 6], [0.5, 34, 74, 10, 26, -80, 0], [0.75, 24, 52, 0, 40, -96, -6]], legs: [[0, 38, 10, 10, 68, 20, 6], [0.25, 54, 16, 14, 84, 10, 12], [0.5, 26, 14, 10, 30, 30, 4], [0.75, 8, 6, 6, 26, 46, 0]] };
// a smooth way through them
const along = (keys, u) => { const n = keys.length, at = (i) => { const k = ((i % n) + n) % n; return [keys[k], keys[k][0] + (i - k) / n]; }; u = wrap(u); let i = n - 1; while (i > 0 && keys[i][0] > u) i--; const [p, a] = at(i), [q, b] = at(i + 1), [o, z] = at(i - 1), [r, c] = at(i + 2), w = b - a, t = (u - a) / w, t2 = t * t, t3 = t2 * t; return p.slice(1).map((v, k) => v * (2 * t3 - 3 * t2 + 1) + ((q[k + 1] - o[k + 1]) / (b - z)) * w * (t3 - 2 * t2 + t) + q[k + 1] * (3 * t2 - 2 * t3) + ((r[k + 1] - v) / (c - a)) * w * (t3 - t2)); };

export const STROKE = { breast: 2.1, crawl: 2.5, kick: 2 }; // metres one goes for a stroke
export const strokeFor = (v, dived) => (v < 0.3 ? 'tread' : v < 2.4 ? 'breast' : dived ? 'kick' : 'crawl');
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Q = new THREE.Quaternion(), P = new THREE.Quaternion(); let last = [0, 0, 0];
const FLAT = { R: handFor({ hands: { R: 'flat' } }, 'R'), L: handFor({ hands: { L: 'flat' } }, 'L') };
const HIP = 0.62; // from the hips up to the eyes, in metres of the usual body: it turns about the eyes, which are where one looks from

export function swimming({ way, u, tilt = 0, idle, tall = 1, low = 0, fish = false }) { // low: how much deeper it lies, in metres: at the surface only the head and the back are out of the water
  let o, tip = 0, roll = 0; const wave = fish && tailWave(way, u);
  if (fish) { // with a tail: a wave down the whole body, the arms beside it, or out ahead when it goes fast
    const q = sin(TAU * u), l = along(TREAD.arms, u), r = along(TREAD.arms, u + 0.3); tip = wave.pelvis + (way === 'tread' ? 3 : 0); roll = way === 'tread' ? 0 : sin(TAU * u * 0.5 + 0.6) * 0;
    o = { waist: [wave.waist], chest: [wave.chest], neck: [-tilt * 14 - wave.chest * 0.6], head: [-tilt * 18 - wave.waist * 0.5], ...(way === 'tread' ? { L: l, R: r } : way === 'breast' ? { arms: [-14 - 5 * q, 15 + 4 * q, 0, 12, -70, 0] } : { arms: [172 + 3 * q, 4, 0, 5, -50, 0] }), legs: [0, 0, 0, 0, 0, 0] };
  } else if (way === 'breast') { const [t, waist, head] = along(BREAST.body, u); tip = t; o = { waist: [waist * 0.5], chest: [waist * 0.5], neck: [head * 0.5 - tilt * 14], head: [head * 0.5 - tilt * 16], arms: along(BREAST.arms, u), legs: along(BREAST.legs, u) }; }
  else if (way === 'crawl' || way === 'kick') {
    const f = way === 'crawl' ? 3 : 1, a = TAU * f * u, k = way === 'crawl' ? 9 : 13, kick = (s) => [k * s * cos(a) + 5, 3, 4, max(2, 12 - 12 * s * sin(a)), 58, 0]; roll = way === 'crawl' ? -sin(TAU * (u + 0.02)) * 30 : sin(a) * 4; const face = way === 'crawl' ? -8 : -22;
    o = { waist: [-3, -roll * 0.25], chest: [-3], neck: [face - tilt * 8, -roll * 0.4], head: [face - tilt * 10, -roll * 0.4], ...(way === 'crawl' ? { L: along(CRAWL, u), R: along(CRAWL, u + 0.5) } : { arms: [174, 3, 0, 3, -50, 0] }), rr: kick(1), ll: kick(-1) };
  } else { tip = 9 + 2 * sin(TAU * u); const l = along(TREAD.arms, u), r = along(TREAD.arms, u + 0.12); o = { waist: [-5], neck: [-2], head: [-3], L: l, R: r, ll: along(TREAD.legs, u), rr: along(TREAD.legs, u + 0.5) }; }
  const p = make(o), full = tilt + tip * D; Q.setFromAxisAngle(X, full).multiply(P.setFromAxisAngle(Y, roll * D)); last = anglesOf('pelvis', Q, last, true); p.joints.pelvis = last; if (fish) for (const s of ['L', 'R']) { p.joints[`upperLeg_${s}`] = [-wave.up * D, 0, 0]; p.joints[`lowerLeg_${s}`] = [wave.low * D, 0, 0]; p.joints[`foot_${s}`] = [wave.end * D, 0, 0]; }
  const h = HIP * tall; return { ...idle, joints: p.joints, hands: FLAT, stand: { ground: false, lift: h * (1 - cos(full)) - low, x: 0, z: -h * sin(full) } };
}
