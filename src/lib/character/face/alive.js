import * as THREE from 'three';
import { still } from '@/lib/motion';
import { aimAt, createMind, dice } from '@/lib/expression/mind';
import { CALM } from '@/lib/expression/feelings';

// A face that is alive: it blinks, its eyes wander, now and then it brightens, and it notices whoever looks at it from
// close by. It is worked out as the face is drawn, so it needs nothing from whoever shows the figure. Those who know
// more about somebody say so in face.userData.mind, at any time:
//   { feel: the five movements of a feeling (see expression/feelings.js), mouth: 0–1 while they talk, look: a THREE.Vector3 in the world, or null, notice: false when they are not to look at the camera }
// face.userData.asleep keeps the eyes shut, face.userData.express({ shut, bright, look, feel }) is for pictures.
const { sin, max, min, floor, abs } = Math, clamp = (v, a, b) => max(a, min(b, v)), inv = new THREE.Matrix4(), at = new THREE.Vector3(), CLOSE = 4.2;
export const allFaces = (group) => { const out = []; group.traverse((o) => { if (o.userData.express) out.push(o); }); return out; };

// mesh: what is drawn and so keeps the time · space(): where the head is in the world, if not where the mesh is · eye: where the eyes are in that · fixed: they look aside in their usual expression · set(state): shows it on the face
export function enliven(mesh, { eye, space = () => mesh.matrixWorld, fixed = false, seed, set }) {
  const mind = createMind(seed), said = mesh.userData.mind = { feel: CALM, mouth: 0, look: null, notice: true }; let was = 0, asked = 0, quiet = still(), rested = false;
  const show = (o) => set({ ...o, smile: o.smile + (o.bright || 0) * 0.22, lift: o.lift + (o.bright || 0) * 0.22 });
  const calm = (o = {}) => show({ ...CALM, ...(o.feel || {}), shut: 0, look: [0, 0], ...o }); calm();
  const place = (p) => { at.copy(p).applyMatrix4(inv); return aimAt(at.x - eye[0], at.y - eye[1], at.z - eye[2], 0, 1.3); };
  mesh.onBeforeRender = (_r, _s, camera) => {
    const now = performance.now() / 1000; if (now - was < 0.004) return; was = now; if (now - asked > 1) { asked = now; quiet = still(); }
    const asleep = !!mesh.userData.asleep, held = asleep || quiet, sig = held && `${asleep}|${said.feel.smile}|${said.feel.inner}|${said.feel.lift}|${said.feel.open}|${said.feel.lid}`; if (held && rested === sig) return; rested = sig;
    let aim = null; if (!held) {
      if (said.look || (said.notice && !fixed && camera?.isPerspectiveCamera)) inv.copy(space()).invert();
      if (said.look) aim = place(said.look); else if (said.notice && !fixed && camera?.isPerspectiveCamera && dice(floor(now / 2.9 + seed) + seed * 3) > 0.5) { const a = place(at.setFromMatrixPosition(camera.matrixWorld)), far = at.length(); if (far < CLOSE && far > 0.2 && a && abs(a[0]) < 0.75) aim = a; }
    }
    const o = mind.step(now + seed * 7, { ...said, aim, asleep, still: quiet }), glad = said.feel.smile < -0.1 || held ? 0 : 0.5 + 0.5 * sin(now * 0.43 + seed) * sin(now * 0.29 + seed * 2); show({ ...o, bright: glad * (1 - o.shut) });
  };
  mesh.userData.express = calm; return mesh;
}

// How far each movement goes in the shapes the face can take (see `goals`), over how the face usually is: M (see moodOf)
const HALF = 0.36, STEP = { smile: 0.7, inner: 0.7, lift: 0.7, open: 0.45 };
export const goals = (M, axes) => axes.map((k) => (k === 'shut' ? { ...M, shut: 1 } : k === 'half' ? { ...M, shut: HALF } : { ...M, [k]: M[k] + STEP[k] }));
// (half: lids on their way down, as a lid halfway between open and shut would let the eye through)
const weights = (M, o, c = clamp(o.shut + (1 - o.shut) * -o.lid, -0.14, 1)) => ({
  half: c < HALF ? c / HALF : (1 - c) / (1 - HALF), shut: c < HALF ? 0 : (c - HALF) / (1 - HALF), smile: (clamp(M.smile + o.smile, -0.75, 1.1) - M.smile) / STEP.smile, inner: (clamp(M.inner + o.inner, -1, 1) - M.inner) / STEP.inner, lift: (clamp(M.lift + o.lift, -0.3, 1) - M.lift) / STEP.lift, open: (clamp(M.open + o.open, 0, 0.9) - M.open) / STEP.open,
});
// movers: [[mesh, its movements in order], …]
export function alive(face, movers, balls, M, seed, eye) {
  const turn = (l) => balls.forEach((b) => { b.rotation.set(-(M.look[1] * 0.24 + l[1]), M.look[0] * 0.34 + l[0], 0); });
  enliven(face, { eye, fixed: abs(M.look[0]) + abs(M.look[1]) > 0.1, seed, set(o) { const w = weights(M, o); for (const [m, axes] of movers) { if (!m.morphTargetInfluences) m.updateMorphTargets(); if (m.morphTargetInfluences) axes.forEach((k, i) => { m.morphTargetInfluences[i] = w[k]; }); } turn(o.look); const t = w.shut, back = -0.0034 * 4 * t * (1 - t); balls.forEach((b) => { b.position.z = back; }); /* (lids between half and shut go straight, not round the ball: it makes way) */ } });
}
