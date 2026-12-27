import { still } from '@/lib/motion';

// A face that is alive: it blinks, its eyes wander a little, and now and then it brightens. It is worked out as the face
// is drawn, so it needs nothing from whoever shows the figure. Where less movement is asked for, it keeps still.
const { sin, max, min, floor } = Math, dice = (n) => { const v = sin(n * 127.1) * 43758.5453; return v - floor(v); }, ease = (t) => t * t * (3 - 2 * t);
export function faceAt(time, seed) {
  // a blink every few seconds, sometimes two
  const n = floor(time / 3.7), at = n * 3.7 + 0.4 + dice(n + seed) * 2.4, b = (t) => (t < 0 || t > 0.24 ? 0 : t < 0.09 ? ease(t / 0.09) : 1 - ease((t - 0.09) / 0.15)), shut = max(b(time - at), dice(n * 3 + seed) > 0.8 ? b(time - at - 0.32) : 0);
  // the eyes go from one place to another at once, and stay there a while
  const k = floor(time / 1.9), go = min(1, ((time / 1.9) % 1) * 1.9 / 0.09), look = (q, s) => (dice(q * 1.7 + seed * 3 + s) - 0.5) * (dice(q + seed + 9) > 0.45 ? 1 : 0.15), aside = look(k - 1, 0) + (look(k, 0) - look(k - 1, 0)) * ease(go), up = look(k - 1, 5) + (look(k, 5) - look(k - 1, 5)) * ease(go);
  return { shut, bright: 0.5 + 0.5 * sin(time * 0.43 + seed) * sin(time * 0.29 + seed * 2), look: [aside * 0.26, up * 0.13] };
}
export function alive(face, movers, balls, mood, seed) {
  const set = (o, f) => movers.forEach((m) => { if (!m.morphTargetInfluences) m.updateMorphTargets(); if (m.morphTargetInfluences) { m.morphTargetInfluences[0] = o.shut * f; m.morphTargetInfluences[1] = o.bright * (1 - o.shut); } }), turn = (l) => balls.forEach((b) => { b.rotation.set(-(mood.look[1] * 0.24 + l[1]), mood.look[0] * 0.34 + l[0], 0); b.children.forEach((c) => { c.visible = true; }); });
  const calm = { shut: 0, bright: 0, look: [0, 0] }; set(calm, 1); turn(calm.look); let was = 0, quiet = still(), asked = 0, slept = false;
  face.onBeforeRender = () => { const now = performance.now() / 1000; if (now === was) return; was = now; const sleeps = !!face.userData.asleep; if (sleeps || slept) { if (sleeps !== slept) { slept = sleeps; set(sleeps ? { shut: 1, bright: 0 } : calm, 1); turn(calm.look); } if (sleeps) return; } if (now - asked > 1) { asked = now; const q = still(); if (q && !quiet) { set(calm, 1); turn(calm.look); } quiet = q; } if (quiet) return; const o = faceAt(now + seed * 7, seed); set(o, 1); turn(o.look); };
  face.userData.express = (o) => { set(o, 1); turn(o.look || calm.look); }; // (for pictures; face.userData.asleep keeps the eyes shut)
}
