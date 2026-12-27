import * as THREE from 'three';

// Teleportation crystals standing on the 3D map: each floats over a small stone
// foot beside the place it belongs to, or alone where its pin is. They are drawn
// at their true size, in metres; from further off the map shows a marker instead.
const HIGH = 2.9, SIGHT = 5000; // how tall one is with its foot, and from how far it is worth drawing
export const CRYSTAL = '#8b5cf6';
const REACH = 3.4; // near enough to touch

const gem = (() => { let g; return () => { // six-sided, pointed at both ends
  if (g) return g; const ring = (r, y, turn) => Array.from({ length: 6 }, (_, i) => { const a = ((i + turn) / 6) * Math.PI * 2; return [Math.cos(a) * r, y, Math.sin(a) * r]; });
  const lo = ring(0.4, -0.35, 0), hi = ring(0.46, 0.4, 0), top = [0.03, 1.05, 0.02], foot = [0, -0.95, 0], v = [];
  for (let i = 0; i < 6; i++) { const j = (i + 1) % 6; v.push(...foot, ...lo[i], ...lo[j], ...lo[i], ...hi[i], ...hi[j], ...lo[i], ...hi[j], ...lo[j], ...hi[i], ...top, ...hi[j]); }
  g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); return g;
}; })();
const haze = () => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,0.75)'); g.addColorStop(0.4, 'rgba(255,255,255,0.22)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); };

// near: the map seen close up (see closeUp) · layer: where to draw · list: [{ id, color, at: {x, z}, on: the building it stands by, if any }]
export function createCrystals({ near, layer, list }) {
  const m = near.metre, all = new Map(), glow = haze(), stone = new THREE.MeshStandardMaterial({ color: '#8d877c', roughness: 0.9, flatShading: true }), geos = [new THREE.CylinderGeometry(0.62, 0.85, 0.3, 8).translate(0, 0.15, 0), new THREE.CylinderGeometry(0.4, 0.55, 0.22, 8).translate(0, 0.41, 0)], group = new THREE.Group(); group.name = 'crystals'; layer.add(group);
  // beside the front door of what it belongs to, clear of its walls and on dry land
  const beside = (b) => {
    const a = ((b.look.turn + (b.owner?.look.turn || 0)) * Math.PI) / 180, c = Math.cos(a), n = Math.sin(a), k = m / b.s, { model } = b, out = (x, z) => [b.x + (x * c - z * n) * b.s, b.z + (x * n + z * c) * b.s];
    const doors = (model.walk?.doors || []).slice().sort((p, q) => Math.hypot(p.x, p.z - model.extent) - Math.hypot(q.x, q.z - model.extent)), R = Math.max(model.width, model.depth) * 0.56 + 3 * k, tries = [];
    if (!model.settlement) for (const d of doors.slice(0, 3)) for (const [f, s] of [[4.5, 3.6], [4.5, -3.6], [7, 0], [9, 5], [9, -5]]) tries.push([d.x + (d.nx * f + d.nz * s) * k, d.z + (d.nz * f - d.nx * s) * k]);
    for (let i = 0; i < 16; i++) { const q = Math.PI / 2 + (i % 2 ? -1 : 1) * Math.ceil(i / 2) * (Math.PI / 8); tries.push([Math.cos(q) * R, Math.sin(q) * R]); }
    const clear = ([x, z]) => !(model.walk?.walls || []).some(([ax, az, bx, bz, h]) => { const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - ax - dx * t, z - az - dz * t) < h + 1.3 * k; }) && !(model.spots || []).some(([hx, hz, r]) => Math.hypot(x - hx, z - hz) < r + 1.2 * k), dry = (q) => near.heightHere(...out(...q)) > 0.00005;
    const best = tries.find((q) => clear(q) && dry(q)) || tries.find(clear) || tries[tries.length - 16]; return out(...best);
  };
  for (const { id, color, at, on } of list) {
    const g = new THREE.Group(), hue = new THREE.Color(color || CRYSTAL), mat = new THREE.MeshStandardMaterial({ color: hue, emissive: hue, emissiveIntensity: 0.55, roughness: 0.12, metalness: 0.05, transparent: true, opacity: 0.9, flatShading: true }), shine = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: hue, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    for (const q of geos) { const f = new THREE.Mesh(q, stone); f.castShadow = f.receiveShadow = true; g.add(f); }
    const big = new THREE.Mesh(gem(), mat); big.position.y = 1.8; big.castShadow = true; const bits = [0, 1, 2].map((i) => { const s = new THREE.Mesh(gem(), mat); s.scale.setScalar(0.17); s.userData.i = i; g.add(s); return s; }); shine.position.y = 1.8; shine.scale.setScalar(4.6); g.add(big, shine);
    const touch = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, HIGH + 0.3, 8).translate(0, (HIGH + 0.3) / 2, 0), new THREE.MeshBasicMaterial({ visible: false })); touch.userData.crystal = id; g.add(touch);
    g.traverse((o) => { o.frustumCulled = false; }); group.add(g); all.set(id, { id, g, big, bits, mat, shine, touch, at, on, x: at.x, z: at.z });
  }
  const api = {
    all,
    // where each stands now, on the ground as it is drawn · dist: how far away the eye is
    place(dist) { group.visible = dist < SIGHT * m; if (!group.visible) return; for (const c of all.values()) { const b = c.on && near.buildings.all.get(c.on); if (b) { const key = `${b.x}|${b.z}|${b.s}|${b.look.turn}|${b.owner?.look.turn || 0}|${b.model.width}`; if (c.key !== key) { c.key = key; [c.x, c.z] = beside(b); } } c.g.position.set(c.x, near.heightHere(c.x, c.z), c.z); c.g.scale.set(m, m / near.flat, m); } },
    turn(t) { for (const c of all.values()) { c.big.rotation.y = t * 0.5; c.big.position.y = 1.8 + Math.sin(t * 1.3) * 0.07; for (const s of c.bits) { const a = t * 0.8 + (s.userData.i * Math.PI * 2) / 3; s.position.set(Math.cos(a) * 0.8, 1.7 + Math.sin(t * 1.1 + s.userData.i * 2) * 0.3, Math.sin(a) * 0.8); s.rotation.y = -t; } c.mat.emissiveIntensity = 0.55 + Math.sin(t * 2) * 0.12; } },
    // the crystal nearest to a spot, and how many metres off it is
    nearest(x, z) { let best = null; for (const c of all.values()) { const far = Math.hypot(c.x - x, c.z - z) / m; if (!best || far < best.far) best = { id: c.id, x: c.x, z: c.z, far }; } return best; },
    touching(x, z) { const q = api.nearest(x, z); return q && q.far < REACH ? q.id : null; },
    // a clear spot before it, looking at it
    before(id, from = null) { const c = all.get(id); if (!c) return null; if (c.on && c.key === undefined) api.place(0); const b = c.on && near.buildings.all.get(c.on), dx = b ? c.x - b.x : from ? from.x - c.x : 0, dz = b ? c.z - b.z : from ? from.z - c.z : 1, l = Math.hypot(dx, dz) || 1, x = c.x + (dx / l) * 2.6 * m, z = c.z + (dz / l) * 2.6 * m; return { x, z, yaw: Math.atan2(x - c.x, z - c.z) }; },
    // out of the way of someone walking: { x, z } moved clear of its foot, or null
    pushed(x, z) { for (const c of all.values()) { const d = Math.hypot(x - c.x, z - c.z), r = 1.05 * m; if (d < r && d > 1e-9) return { x: c.x + ((x - c.x) / d) * r, z: c.z + ((z - c.z) / d) * r }; } return null; },
    hit(ray) { if (!group.visible) return null; const h = ray.intersectObjects([...all.values()].map((c) => c.touch), false)[0]; return h && { id: h.object.userData.crystal, distance: h.distance }; },
    dispose() { layer.remove(group); geos.forEach((q) => q.dispose()); stone.dispose(); glow.dispose(); all.forEach((c) => { c.mat.dispose(); c.shine.material.dispose(); c.touch.geometry.dispose(); c.touch.material.dispose(); }); },
  };
  api.turn(0); return api;
}
