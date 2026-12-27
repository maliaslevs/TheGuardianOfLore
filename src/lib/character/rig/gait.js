// How a body walks and runs, for everybody: whom you walk as, the people of the towns and those in the rooms.
// The hip, the knee and the ankle go through a pair of steps as they do on people (measured in gait laboratories),
// so the heel comes down first, the foot rolls over the toes, and the free leg folds as it swings through.
// How far a pair of steps carries them is worked out from the legs themselves, so the foot on the ground stays where it is.
//   u: how far through a pair of steps, 0–1, from where the left heel touches the ground · v: metres a second · leg: from hip to sole, in metres
const { PI, sin, cos, min, max, abs, floor, sqrt } = Math, TAU = PI * 2, DEG = PI / 180, clamp = (v, a, b) => max(a, min(b, v)), mix = (a, b, t) => a + (b - a) * t, wrap = (u) => u - floor(u);
export const LEG = 0.9; // of the usual body
// How people carry themselves, standing or walking: the hips tipped a little forward, the small of the back hollow, the chest up, the head over the shoulders and the eyes level (radians forward; together 0)
export const CARRY = { pelvis: 0.085, stomach: -0.135, chest: 0.01, neck: 0.03, head: 0.01 };

// [through the steps, degrees]: hip and ankle forward and up, knee bent
const WALK = {
  hip: [[0, 30], [0.1, 25], [0.2, 16], [0.3, 6], [0.4, -4], [0.5, -10], [0.6, -4], [0.7, 14], [0.8, 27], [0.88, 32], [0.95, 31]],
  knee: [[0, 5], [0.07, 10], [0.14, 13], [0.22, 10], [0.32, 5], [0.4, 4], [0.5, 11], [0.6, 36], [0.68, 58], [0.74, 61], [0.82, 46], [0.9, 19], [0.96, 5]],
  ankle: [[0, 0], [0.06, -6], [0.12, -4], [0.22, 3], [0.34, 8], [0.46, 11], [0.54, 2], [0.62, -18], [0.7, -10], [0.78, -1], [0.88, 1], [0.95, 1]],
};
const RUN = {
  hip: [[0, 36], [0.1, 29], [0.2, 13], [0.3, -4], [0.38, -11], [0.47, -4], [0.57, 16], [0.68, 38], [0.78, 49], [0.88, 46], [0.95, 39]],
  knee: [[0, 16], [0.08, 32], [0.15, 40], [0.24, 31], [0.34, 17], [0.42, 27], [0.52, 66], [0.62, 96], [0.7, 98], [0.8, 70], [0.9, 28], [0.96, 15]],
  ankle: [[0, 6], [0.08, 14], [0.17, 24], [0.27, 10], [0.36, -20], [0.44, -20], [0.54, -5], [0.66, 3], [0.8, 5], [0.92, 6]],
};
// a smooth line through them, round and round
const N = 128, line = (keys) => { const n = keys.length, out = new Float32Array(N), at = (i) => { const k = ((i % n) + n) % n; return [keys[k][0] + (i - k) / n, keys[k][1] * DEG]; }, slope = (i) => { const [a, p] = at(i - 1), [b, q] = at(i + 1); return (q - p) / (b - a); }; for (let s = 0; s < N; s++) { const u = s / N; let i = n - 1; while (i > 0 && keys[i][0] > u) i--; const [a, p] = at(i), [b, q] = at(i + 1), w = b - a, t = (u - a) / w, t2 = t * t, t3 = t2 * t; out[s] = p * (2 * t3 - 3 * t2 + 1) + slope(i) * w * (t3 - 2 * t2 + t) + q * (3 * t2 - 2 * t3) + slope(i + 1) * w * (t3 - t2); } return out; };
const lines = (g) => Object.fromEntries(Object.entries(g).map(([k, v]) => [k, line(v)])), W = lines(WALK), R = lines(RUN), read = (l, u) => { const s = wrap(u) * N, i = floor(s) % N; return mix(l[i], l[(i + 1) % N], s - floor(s)); };

export const runAt = (v) => { const t = clamp((v - 2.1) / 0.9, 0, 1); return t * t * (3 - 2 * t); }; // 0: walks, 1: runs
const reach = (v) => { const r = runAt(v); return mix(clamp(0.66 + 0.33 * v, 0.7, 1.28), clamp(0.72 + 0.075 * v, 0.8, 1.2), r); }; // how long the steps are
function legAt(u, v) {
  const r = runAt(v), k = reach(v), of = (id) => mix(read(W[id], u), read(R[id], u), r), mid = mix(10, 18, r) * DEG, knee = of('knee');
  return { hip: mid + (of('hip') - mid) * k, knee: max(0.03, knee * mix(1, k, 0.75)), ankle: of('ankle') * mix(1, k, 0.6) };
}

// how far one goes for a pair of steps, moment by moment, in leg lengths: as far as the foot on the ground goes back beneath the body
const SOLE = [[-0.055, -0.078], [0.15, -0.078]], tables = new Map();
const spots = (u, v) => [0, 0.5].flatMap((o) => { const { hip, knee, ankle } = legAt(u + o, v), a = hip - knee, f = a + ankle, x = 0.47 * sin(hip) + 0.45 * sin(a), y = -0.47 * cos(hip) - 0.45 * cos(a); return SOLE.map(([p, q]) => [x + p * cos(f) - q * sin(f), y + p * sin(f) + q * cos(f)]); });
function table(v) {
  const key = Math.round(clamp(v, 0.3, 6.3) * 5); let t = tables.get(key); if (t) return t; const w = key / 5, raw = new Float32Array(N), du = 1 / N; t = new Float32Array(N);
  for (let i = 0; i < N; i++) { const a = spots(i * du, w), b = spots((i + 1) * du, w); let low = 0; for (let j = 1; j < 4; j++) if (a[j][1] + b[j][1] < a[low][1] + b[low][1]) low = j; raw[i] = (a[low][0] - b[low][0]) / du; }
  const mean = raw.reduce((n, q) => n + q, 0) / N, air = runAt(w); for (let i = 0; i < N; i++) { let n = 0; for (let j = -2; j <= 2; j++) n += raw[(i + j + N) % N]; t[i] = mix(clamp(n / 5, mean * 0.42, mean * 1.9), mean * 1.45, air); } // (running, one flies some of the way)
  tables.set(key, t); return t;
}
const own = (v, leg) => v / sqrt(leg / LEG); // short legs run where long ones walk
// so many metres further
export const onward = (u, metres, v, leg = LEG) => { const t = table(own(v, leg)), far = metres / leg, n = Math.ceil(far / 0.12) || 1; for (let i = 0; i < n; i++) u += min(0.13, far / n / t[floor(wrap(u) * N) % N]); return wrap(u); };
export const strideOf = (v, leg = LEG) => { const t = table(own(v, leg)); return (N / t.reduce((n, q) => n + 1 / q, 0)) * leg; }; // metres for a pair of steps

// The angles of every joint at that moment (see skeleton.js for which way they turn).
//   who: 0–1, somebody's own way of walking · → { joints, lift: flying, in metres, side: how far the hips are over the standing foot }
export function gait(u, v, { who = 0.5, leg = LEG } = {}) {
  const w = own(v, leg), r = runAt(w), k = reach(w), L = legAt(u, w), Q = legAt(u + 0.5, w), odd = (n) => (who * n) % 1, arms = 0.75 + odd(7) * 0.45, hips = 0.75 + odd(13) * 0.6, lean = mix(0.02 + odd(5) * 0.025, 0.16, r), C = CARRY, up = 1 - 0.35 * r, a = TAU * u;
  const yaw = -0.085 * k * hips * cos(a - 0.2), list = mix(0.055, 0.075, r) * hips * sin(a + 0.35), turn = 0.19 * k * mix(1, 1.15, r) * cos(a - 0.2) * (0.8 + arms * 0.2); // the left hip goes forward with its leg, the shoulders the other way; the hips drop on the free side
  const swing = mix(0.3, 0.62, r) * k * arms, fL = -cos(a - 0.25), fR = -fL, arm = (f, s) => [-(mix(-0.05, -0.12, r) + swing * f * mix(f > 0 ? 0.7 : 1.1, f > 0 ? 0.92 : 1.2, r)), s * -mix(0.07, 0.1 * max(0, f), r), s * (0.075 + 0.03 * odd(3) + r * 0.06)], elbow = (f) => [-mix(0.24 + odd(11) * 0.14 + 0.26 * k * (f + 1) * 0.5, 1.45 + 0.22 * f, r), 0, 0];
  const legs = (q, s) => ({ up: [-q.hip - lean * 0.35 - C.pelvis * up, -yaw, -list - s * 0.03], low: [q.knee, 0, 0], foot: [-q.ankle, s * 0.09, 0] }), l = legs(L, 1), m = legs(Q, -1), nod = -lean * 0.75 + 0.018 * cos(2 * a);
  return {
    joints: {
      pelvis: [lean * 0.35 + C.pelvis * up, yaw, list], stomach: [lean * 0.3 + C.stomach * up, turn * 0.45, -list * 0.7], chest: [lean * 0.35 + C.chest * up + 0.012 * cos(2 * a), turn * 0.55, -list * 0.55], neck: [nod * 0.5 + C.neck * up, -(turn + yaw) * 0.45, list * 0.15], head: [nod * 0.5 + C.head * up, -(turn + yaw) * 0.5, list * 0.1],
      upperLeg_L: l.up, lowerLeg_L: l.low, foot_L: l.foot, upperLeg_R: m.up, lowerLeg_R: m.low, foot_R: m.foot,
      upperArm_L: arm(fL, 1), lowerArm_L: elbow(fL), hand_L: [0.05, 0, -0.12 - 0.05 * fL], upperArm_R: arm(fR, -1), lowerArm_R: elbow(fR), hand_R: [0.05, 0, 0.12 + 0.05 * fR],
    },
    lift: r * max(0, abs(sin(a - 1.05)) - 0.25) * 0.075 * leg, side: mix(0.022, 0.01, r) * hips * sin(a + 0.1) * (leg / LEG), run: r,
  };
}
