import { dice } from './mind';

// Whom somebody looks at, and how their head follows. The eyes go first (see mind.js) and take back what the head does.
const { max, min, exp, floor, abs } = Math, clamp = (v, a, b) => max(a, min(b, v));

// t: seconds · seed: their own number · chat: the id of whom they talk with · near: ids of those before them, the nearest first → an id, or null: at nothing in particular
export function heeded(t, seed, chat, near) {
  const q = t / 2.8 + seed * 13, n = floor(q), d = dice(n * 2.3 + seed * 50); if (chat) return d < 0.8 ? chat : null;
  return near.length && d > 0.42 ? near[floor(dice(n + seed * 31) * min(3, near.length))] : null;
}

// how far a head has turned from where the body faces: [aside, up]
const MOST = [1.05, 0.45];
export const createTurn = () => [0, 0];
export function followWith(turn, aim, dt, still = false) { const k = still ? 1 : 1 - exp(-max(0, dt) * 4.2), to = aim && !still ? [clamp(aim[0] * 0.82, -MOST[0], MOST[0]), clamp(aim[1] * 0.7, -MOST[1], MOST[1])] : [0, 0]; for (const i of [0, 1]) { turn[i] += (to[i] - turn[i]) * k; if (abs(turn[i]) < 1e-4) turn[i] = 0; } return turn; }
// that turn, over a pose: the neck does a part of it. How the pose itself turns the head gives way, as somebody who looks at something doesn't look about as well
export function turned(joints, [a, u]) {
  if (!a && !u) return joints; const n = joints.neck || [0, 0, 0], h = joints.head || [0, 0, 0], own = 1 - min(1, (abs(a) + abs(u)) * 2.5) * 0.8;
  return { ...joints, neck: [n[0] - u * 0.35, n[1] + a * 0.38, n[2]], head: [h[0] - u * 0.65, h[1] * own + a * 0.62, h[2]] };
}
