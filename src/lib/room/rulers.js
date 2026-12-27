import * as THREE from 'three';
import { planLength } from '@/lib/floorplan';
import { alongRuler, rulerLength } from '@/lib/rulers';

// The floorplan's rulers, on the floor of a room: the parts of them that cross it.
//   ground(x, z): how high the floor is there
export function rulersInRoom(S, rulers, ground = () => 0) {
  const group = new THREE.Group(), own = [], keep = (o) => { own.push(o); return o; }, red = keep(new THREE.MeshBasicMaterial({ color: '#e11d48' })), white = keep(new THREE.MeshBasicMaterial({ color: '#ffffff' })), up = new THREE.Vector3(0, 1, 0); group.name = 'rulers';
  const bar = (a, b, r, m, lift) => { const len = a.distanceTo(b); if (len < 0.002) return; const o = new THREE.Mesh(keep(new THREE.BoxGeometry(r, 0.006, len)), m); o.position.copy(a).lerp(b, 0.5); o.position.y += lift; o.lookAt(b.x, b.y + lift, b.z); group.add(o); };
  for (const r of rulers || []) {
    const line = alongRuler(r.pts, 0.1 / S.M).map(([x, y]) => { const [a, b] = S.at(x, y); return S.area.inside(a, b) ? new THREE.Vector3(a, ground(a, b), b) : null; }), runs = [[]];
    for (const p of line) { if (p) runs[runs.length - 1].push(p); else if (runs[runs.length - 1].length) runs.push([]); }
    const here = runs.filter((q) => q.length > 1); if (!here.length) continue;
    for (const q of here) for (let i = 1; i < q.length; i++) { bar(q[i - 1], q[i], 0.05, white, 0.036); if (i % 3) bar(q[i - 1], q[i], 0.026, red, 0.04); }
    for (const [x, y] of r.pts) { const [a, b] = S.at(x, y); if (!S.area.inside(a, b)) continue; const dot = new THREE.Mesh(keep(new THREE.CylinderGeometry(0.05, 0.05, 0.012, 20)), red); dot.position.set(a, ground(a, b) + 0.042, b); group.add(dot); }
    const long = here.sort((a, b) => b.length - a.length)[0], mid = long[Math.floor(long.length / 2)], c = document.createElement('canvas'), x = c.getContext('2d'), text = planLength(rulerLength(r.pts), S.plan), font = '700 44px system-ui, sans-serif';
    x.font = font; c.width = Math.ceil(x.measureText(text).width) + 44; c.height = 72; x.fillStyle = '#e11d48'; x.beginPath(); x.roundRect(0, 0, c.width, c.height, 14); x.fill(); x.font = font; x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, c.width / 2, 38);
    const map = keep(new THREE.CanvasTexture(c)); map.colorSpace = THREE.SRGBColorSpace; const tag = new THREE.Sprite(keep(new THREE.SpriteMaterial({ map }))); tag.scale.set((0.13 * c.width) / c.height, 0.13, 1); tag.position.copy(mid).addScaledVector(up, 0.16); group.add(tag);
  }
  group.traverse((o) => { o.raycast = () => {}; }); return { group, dispose() { group.removeFromParent(); own.forEach((o) => o.dispose()); } };
}
