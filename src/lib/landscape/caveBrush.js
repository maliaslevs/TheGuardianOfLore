import * as THREE from 'three';

// Digging caves into the rock with the pointer. It starts where the pointer meets the rock, and while it is held the
// hollow goes on inwards; moving the pointer steers it up, down and sideways. On a slope or cliff it goes straight
// in, on even ground down at a slant like a mine, and inside a cave whichever way one is looking.
//   s: the map's scene · all places here are as they are seen (table units, the hills already flattened)
const APART = 0.42, MOST = 40, clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function createCaveBrush(s) {
  const eye = new THREE.Vector3(), way = new THREE.Vector3(), front = new THREE.Vector3(), near = () => s.built.near;
  const solid = (x, y, z) => { const n = near(); return n.caves.solid(x, y / n.flat, z); };
  // Where a line of sight meets rock, be it the ground or the wall of a cave: { x, y, z, inside } or null
  const meets = (ray) => {
    const n = near(), W = 20, D = s.built.depth / 2; eye.copy(ray.origin); way.copy(ray.direction); let a = 0; const top = 16 * n.flat; if (eye.y > top) { if (way.y >= 0) return null; a = (top - eye.y) / way.y; }
    const at = (t) => [eye.x + way.x * t, eye.y + way.y * t, eye.z + way.z * t]; let into = false; if (solid(...at(a))) return null;
    for (let b = a; ;) {
      b = a + Math.max(b * 0.008, n.closest * 0.01); const [x, y, z] = at(b); if (b > 200 || y < -8 || y > top + 1 || Math.abs(x) > W || Math.abs(z) > D) return null;
      into = y / n.flat < n.heightHere(x, z) && !solid(x, y, z); // (under the ground, in a hollow)
      if (solid(x, y, z)) { let lo = a, hi = b; for (let i = 0; i < 14; i++) { const m = (lo + hi) / 2; if (solid(...at(m))) hi = m; else lo = m; } const p = at(hi), h = n.heightHere(p[0], p[2]); if (h <= 0.0003) return null; /* the sea */ return { x: p[0], y: p[1], z: p[2], inside: into }; }
      a = b;
    }
  };
  const ahead = () => { s.camera.getWorldDirection(front).setY(0); if (front.lengthSq() < 1e-9) front.set(-s.camera.matrixWorld.elements[8], 0, -s.camera.matrixWorld.elements[10]); if (front.lengthSq() < 1e-9) front.set(0, 0, -1); return front.normalize(); };
  // where the pointer is on an upright sheet through p, facing the eye
  const onSheet = (ray, p) => { const f = ahead(), dot = ray.direction.dot(f); if (dot < 0.12) return null; const t = f.dot(way.copy(p).sub(ray.origin)) / dot; return t > 0 ? new THREE.Vector3().copy(ray.origin).addScaledVector(ray.direction, t) : null; };
  let k = null;
  const drop = (out, first = false) => { // a hollow where the head is now, if there is rock to dig
    const n = near(), { head: h, r } = k; if (!first && h.y / n.flat > n.heightHere(h.x, h.z) + (r / n.flat) * 0.7) return; out.push(n.caves.toMap({ x: h.x, y: h.y / n.flat, z: h.z, r, v: r / n.flat })); k.last = h.clone();
  };
  const go = (to, out) => { const d = to.clone().sub(k.head), len = d.length(); if (!len) return; d.divideScalar(len); let left = Math.min(len, k.r * 8); while (left > 0) { const one = Math.min(left, k.r * APART); k.head.addScaledVector(d, one); left -= one; k.head.y = Math.max(k.head.y, k.least); if (k.head.distanceTo(k.last) >= k.r * APART * 0.98 && out.length < MOST) drop(out); } };
  return {
    meets,
    // r: how wide, in table units · quick: how fast it goes inwards (0–1) · → the hollows to add
    begin(ray, r, quick, now) {
      const hit = meets(ray); if (!hit) return null; const n = near(), dir = new THREE.Vector3(), e = r * 0.35, h = (x, z) => n.heightHere(x, z) * n.flat;
      if (hit.inside) { dir.copy(ray.direction); dir.y *= 0.6; } else { dir.set(h(hit.x + e, hit.z) - h(hit.x - e, hit.z), 0, h(hit.x, hit.z + e) - h(hit.x, hit.z - e)).divideScalar(2 * e); if (dir.length() > 0.3) { dir.normalize(); dir.y = -0.03; } else { dir.copy(ahead()); dir.y = -0.45; } } dir.normalize();
      // beside the sea it is an arch that stands in the water's edge (its floor is level there, see closeUp)
      let wet = false; for (let i = 0; i < 12; i++) if (n.heightHere(hit.x + Math.cos(i * 0.5236) * r * 2.5, hit.z + Math.sin(i * 0.5236) * r * 2.5) <= 0.0003 || n.inLake(hit.x + Math.cos(i * 0.5236) * r * 2.5, hit.z + Math.sin(i * 0.5236) * r * 2.5)) wet = true;
      const head = new THREE.Vector3(hit.x, hit.y, hit.z), out = []; k = { head, dir, r, speed: r * (0.7 + 4.3 * clamp(quick, 0, 1)), at: now, last: head.clone(), least: wet ? r * 0.3 : -Infinity, moved: now - 1e3 }; head.addScaledVector(dir, r * (hit.inside ? 0.1 : 0.25)); head.y = Math.max(head.y, k.least); k.ray = ray.clone(); drop(out, true); return out;
    },
    // the pointer has moved, or was held still, until now
    step(ray, now) {
      if (!k) return []; const out = [], a = onSheet(k.ray, k.head), b = onSheet(ray, k.head), dt = clamp((now - k.at) / 1000, 0, 0.12); k.at = Math.max(k.at, now);
      const by = a && b ? b.sub(a) : null; if (by && by.length() > k.r * 0.12) { k.ray = ray.clone(); k.moved = now; go(k.head.clone().add(by), out); } else if (now - k.moved > 140) go(k.head.clone().addScaledVector(k.dir, k.speed * dt), out);
      return out;
    },
    end() { k = null; }, get head() { return k?.head || null; },
    // filling in: which hollows (as kept with the map) lie within r of a spot
    around(p, r) { const n = near(), W = 40, w = s.built.fromTable(p.x, p.z), unit = W / (s.built.fromTable(20, 0)[0] || 800); return (q) => { const b = n.caves.seen(q); return Math.hypot((q[0] - w[0]) * unit, (q[1] - w[1]) * unit, b.y * n.flat - p.y) < r + b.r * 0.75; }; },
  };
}
