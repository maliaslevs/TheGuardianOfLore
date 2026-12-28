import { CALM, MOVES } from './feelings';

// What goes on in a face from one moment to the next: feelings that come and go gradually, blinks, and eyes that jump
// from one thing to another and stay there. Only numbers, so that any kind of face can be driven by it.
const { sin, max, min, floor, exp, abs, atan2, hypot } = Math, ease = (t) => t * t * (3 - 2 * t), clamp = (v, a, b) => max(a, min(b, v));
export const dice = (n) => { const v = sin(n * 127.1) * 43758.5453; return v - floor(v); };
// a blink every few seconds, sometimes two → 0–1
export function blinkAt(time, seed) { const n = floor(time / 3.7), at = n * 3.7 + 0.4 + dice(n + seed) * 2.4, b = (t) => (t < 0 || t > 0.24 ? 0 : t < 0.09 ? ease(t / 0.09) : 1 - ease((t - 0.09) / 0.15)); return max(b(time - at), dice(n * 3 + seed) > 0.8 ? b(time - at - 0.32) : 0); }
// where eyes wander that look at nothing much → [aside, up]
export function wanderAt(time, seed) { const k = floor(time / 1.9), go = ease(min(1, ((time / 1.9) % 1) * 1.9 / 0.09)), look = (q, s) => (dice(q * 1.7 + seed * 3 + s) - 0.5) * (dice(q + seed + 9) > 0.45 ? 1 : 0.15), at = (s) => look(k - 1, s) + (look(k, s) - look(k - 1, s)) * go; return [at(0) * 0.26, at(5) * 0.13]; }

// the mouth of somebody who talks, 0–1 · w: how much they have the word just now
export const mouthAt = (t, k, w = 1) => max(0, w) * (0.12 + 0.34 * abs(sin(t * 8.3 + k * 9)) * (0.55 + 0.45 * sin(t * 3.1 + k * 5)));

// From a place to another: how far aside (towards +x of whoever faces +z) and up that is · yaw: which way they face → [aside, up], or null when it is behind them
export function aimAt(dx, dy, dz, yaw = 0, most = 1.75) { const a = atan2(dx, dz) - yaw, q = atan2(sin(a), Math.cos(a)); return abs(q) > most || hypot(dx, dz) < 0.05 ? null : [q, atan2(dy, hypot(dx, dz))]; }

const EYE = [0.42, 0.28]; // how far eyes turn by themselves
export function createMind(seed) {
  const now = { ...CALM, shut: 0, look: [0, 0] }; let was = null;
  return {
    now,
    // time: seconds · feel: the five movements · mouth: how open for talking · aim: [aside, up] of what they look at, as seen from the head, or null · still: less movement, so what they feel shows but nothing moves
    step(time, { feel = CALM, mouth = 0, aim = null, asleep = false, still = false } = {}) {
      const dt = was === null ? 9 : clamp(time - was, 0, 9); was = time; const slow = still ? 1 : 1 - exp(-dt * 3.5), quick = still ? 1 : 1 - exp(-dt * 22), rested = asleep ? CALM : feel;
      for (const m of MOVES) if (m !== 'open') now[m] += ((rested[m] || 0) - now[m]) * slow; now.open += ((asleep ? 0 : max(rested.open || 0, still ? 0 : mouth)) - now.open) * (still ? 1 : 1 - exp(-dt * 16));
      now.shut = asleep ? 1 : still ? 0 : blinkAt(time, seed); const w = asleep || still ? [0, 0] : wanderAt(time, seed), to = asleep || still ? [0, 0] : aim ? [clamp(aim[0] + w[0] * 0.2, -EYE[0], EYE[0]), clamp(aim[1] + w[1] * 0.2, -EYE[1], EYE[1])] : w;
      now.look[0] += (to[0] - now.look[0]) * quick; now.look[1] += (to[1] - now.look[1]) * quick; return now;
    },
  };
}
