import * as THREE from 'three';

// A fork of lightning far off, always turned to the middle of the scene · deep: how far down it goes, metres
export function createBolt({ far = 620, high = 520, low = -6 } = {}) {
  const N = 46, v = new Float32Array(N * 6 * 3), c = new Float32Array(N * 6 * 3), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(v, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); // (it comes out of the clouds, so its top is faint)
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#e6ecff', vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false })); m.visible = false; m.frustumCulled = false; m.userData.turns = true;
  const strand = (x, y, to, thick, from, n) => { let i = from; const h = (y - to) / n; for (let k = 0; k < n; k++) { const x2 = x + (Math.random() - 0.5) * h * 1.5, y2 = y - h, a = thick * (1 - (k / n) * 0.7), b = thick * (1 - ((k + 1) / n) * 0.7); v.set([x - a, y, 0, x + a, y, 0, x2 - b, y2, 0, x + a, y, 0, x2 + b, y2, 0, x2 - b, y2, 0], i * 18); i++; x = x2; y = y2; } return i; };
  return {
    mesh: m,
    // way: which way it is, radians from −z · k: how near, 0 to 1
    strike(way, k = 0.5) { v.fill(0); const n = strand(0, high, low, 1.5 + k * 1.6, 0, 28); const j = 11 + Math.floor(Math.random() * 6), x = v[j * 18], y = v[j * 18 + 1]; let i = strand(x, y, y - high * 0.26, 0.8 + k * 0.7, n, 10); while (i < N) { v.fill(0, i * 18, (i + 1) * 18); i++; } for (let q = 0; q < v.length; q += 3) c[q] = c[q + 1] = c[q + 2] = Math.max(0, Math.min(1, (high - v[q + 1]) / (high * 0.45))) ** 1.5; g.attributes.position.needsUpdate = g.attributes.color.needsUpdate = true; const R = far * (1.35 - k * 0.75); m.position.set(Math.sin(way) * R, 0, -Math.cos(way) * R); m.rotation.y = -way; },
    glow(k) { m.visible = k > 0.04; m.material.opacity = Math.min(1, k * 1.5); },
    dispose() { g.dispose(); m.material.dispose(); },
  };
}
