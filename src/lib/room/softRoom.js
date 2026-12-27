import * as THREE from 'three';

// What shiny things reflect in a room: light above, darker below, and slow
// changes on the way round, with no lamps or bright panels of its own. The
// light you can see on a wall or a ceiling then always comes from something.
export function softRoom() {
  const g = new THREE.SphereGeometry(10, 48, 32), p = g.attributes.position, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) / 10, a = Math.atan2(p.getX(i), p.getZ(i)), side = 1 - y * y, k = 0.95 + y * 0.4 + side * 0.22 * Math.cos(a * 2 + 0.7);
    c.set([k * 1.01, k, k * 0.985], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  const m = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide }), scene = new THREE.Scene(); scene.add(new THREE.Mesh(g, m));
  scene.dispose = () => { g.dispose(); m.dispose(); };
  return scene;
}
// Light with no place of its own, for what bounces about between the walls. k: as a lamp's, at about the same brightness
export function bounced(group, k, more = {}) {
  const l = new THREE.HemisphereLight('#fff', '#8d867c', 0); l.userData = { k: k * 0.05, ...more }; group.add(l); return l;
}
