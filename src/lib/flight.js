import * as THREE from 'three';

const KEYS = { w: [1, 0, 0, 0], arrowup: [1, 0, 0, 0], s: [-1, 0, 0, 0], arrowdown: [-1, 0, 0, 0], a: [0, -1, 0, 0], d: [0, 1, 0, 0], e: [0, 0, 1, 0], q: [0, 0, -1, 0], arrowleft: [0, 0, 0, 1], arrowright: [0, 0, 0, -1] };
const NEAR = 0.01;        // pivot distance while flying
const LOOK_SPEED = -0.43; // same turn per pixel, and the same direction, as aboard the ship
const typing = (e) => e.target?.closest?.('input, textarea, select, [contenteditable="true"], [role="dialog"], [role="menu"]') || e.metaKey || e.ctrlKey || e.altKey;

// Flight through the universe on top of OrbitControls, with the spaceship's keys.
// Speed follows the distance to the nearest body: quick between systems, gentle
// beside a planet. `edge()` is how far out you can go.
export function createFlight({ camera, controls, bodies, edge, onStart }) {
  const held = new Set(), vel = new THREE.Vector3(), want = new THREE.Vector3(), dir = new THREE.Vector3(), side = new THREE.Vector3(), at = new THREE.Vector3(), scale = new THREE.Vector3();
  const smooth = !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const was = new THREE.Vector3(); let riding = null;
  let active = false, fast = false, last = performance.now();

  const ahead = (dist) => { camera.getWorldDirection(dir); controls.target.copy(camera.position).addScaledVector(dir, dist); };
  const nearest = () => {
    let best = null, gap = Infinity, radius = 1;
    for (const m of bodies()) {
      if (!m.userData.world || !m.geometry) continue;
      if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
      m.getWorldPosition(at); m.getWorldScale(scale);
      const r = m.geometry.boundingSphere.radius * scale.x, g = at.distanceTo(camera.position) - r;
      if (g < gap) { gap = g; best = m; radius = r; }
    }
    return { best, gap: best ? gap : 40, radius };
  };
  // Solar systems travel through space: go along with the one you are in.
  const ride = () => {
    const { best, gap } = nearest(), system = best && gap < 150 ? best.parent : null;
    if (system) system.getWorldPosition(at);
    if (system && system === riding) { want.copy(at).sub(was); camera.position.add(want); controls.target.add(want); }
    riding = system; if (system) was.copy(at);
  };
  // stay outside planets and inside the sky
  const keepClear = () => {
    const n = nearest();
    if (n.best && n.best.userData.world.planet_type !== 'nebula' && n.gap < n.radius * 0.2) {
      n.best.getWorldPosition(at); want.copy(camera.position).sub(at); if (want.lengthSq() < 1e-12) want.copy(dir).negate();
      camera.position.copy(at).addScaledVector(want.normalize(), n.radius * 1.2);
    }
    const far = edge(); if (camera.position.length() > far) camera.position.setLength(far);
  };
  const tighten = () => ahead(NEAR);
  const loosen = () => ahead(Math.max(0.5, nearest().gap));
  const begin = () => { if (active) return; controls.update(); active = true; controls.rotateSpeed = LOOK_SPEED; tighten(); };
  const end = () => { if (!active) return; active = false; controls.rotateSpeed = 1; vel.set(0, 0, 0); loosen(); };
  const press = (k, down) => { if (!down) { held.delete(k); return; } if (!KEYS[k]) return; held.add(k); begin(); onStart?.(); };

  const keydown = (e) => { fast = e.shiftKey; const k = e.key.toLowerCase(); if (typing(e) || !KEYS[k]) return; e.preventDefault(); if (!held.has(k)) press(k, true); };
  const keyup = (e) => { fast = e.shiftKey; held.delete(e.key.toLowerCase()); };
  const letGo = () => { held.clear(); fast = false; };

  return {
    active: () => active, begin, end, tighten, loosen, press,
    listen() { window.addEventListener('keydown', keydown); window.addEventListener('keyup', keyup); window.addEventListener('blur', letGo); },
    stop() { window.removeEventListener('keydown', keydown); window.removeEventListener('keyup', keyup); window.removeEventListener('blur', letGo); letGo(); },
    update() {
      const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000); last = now;
      if (!active) { riding = null; return; }
      ride();
      if (!held.size && vel.lengthSq() < 1e-8) return;
      camera.getWorldDirection(dir); side.crossVectors(dir, camera.up).normalize();
      let f = 0, s = 0, u = 0, turn = 0;
      held.forEach((k) => { const m = KEYS[k]; f += m[0]; s += m[1]; u += m[2]; turn += m[3]; });
      const { gap, radius } = nearest(), speed = Math.min(2500, Math.max(gap * 0.6, radius * 0.5, 0.3)) * (fast ? 3 : 1);
      want.set(0, 0, 0).addScaledVector(dir, f).addScaledVector(side, s).addScaledVector(camera.up, u);
      if (want.lengthSq() > 0) want.normalize().multiplyScalar(speed);
      if (smooth) vel.lerp(want, 1 - Math.exp(-dt * 7)); else vel.copy(want);
      if (!held.size && vel.length() < speed * 0.01) { vel.set(0, 0, 0); return; } // come to a full stop
      // never step further than the nearest body allows, or a slow computer would jump straight through it
      camera.position.addScaledVector(vel, Math.min(dt, (Math.max(gap, 0) * 0.5 + radius * 0.1) / Math.max(vel.length(), 1e-9)));
      keepClear();
      if (turn) dir.applyAxisAngle(camera.up, turn * dt * 1.5);
      controls.target.copy(camera.position).addScaledVector(dir, NEAR);
    },
  };
}
