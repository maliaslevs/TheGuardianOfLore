import * as THREE from 'three';

// Wings with something in them: feathers that overlap in rows, or skin stretched between long fingers.
// Each is one wing, going out to +x from where it joins the back, about a metre across.
const along = (pts) => { const c = new THREE.CatmullRomCurve3(pts.map(([x, y, z = 0]) => new THREE.Vector3(x, y, z)), false, 'catmullrom', 0.5); return (t) => c.getPoint(Math.min(1, Math.max(0, t))); };
const built = (pos) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g; };

export function featherWing() {
  const arm = along([[0, 0], [0.14, 0.2], [0.32, 0.37], [0.52, 0.49], [0.72, 0.55], [0.88, 0.52]]), low = along([[0.05, -0.12], [0.16, -0.25], [0.31, -0.33], [0.5, -0.23], [0.7, 0], [0.85, 0.22], [0.96, 0.44]]), pos = [], N = 9;
  // rows: how many, how far down the wing they reach, how wide, how far in front of the row behind it
  for (const [count, reach, wide, lift] of [[19, 1, 0.036, 0], [17, 0.66, 0.034, 0.008], [16, 0.42, 0.031, 0.016], [15, 0.22, 0.028, 0.024]]) for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count, a = arm(t), b = a.clone().lerp(low(t), reach * (1 + (i % 2) * 0.03)), way = b.clone().sub(a), l = way.length() || 1, side = new THREE.Vector3(-way.y / l, way.x / l, 0), row = [];
    for (let k = 0; k <= N; k++) { const u = k / N, w = wide * Math.min(1, 0.45 + u * 2.2) * (u > 0.72 ? Math.sqrt(Math.max(0, 1 - ((u - 0.72) / 0.28) ** 2)) : 1), bend = Math.sin(u * Math.PI * 0.8) * 0.02 * reach, m = a.clone().addScaledVector(way, u).addScaledVector(side, Math.sin(u * Math.PI) * l * 0.05); row.push([-1, -0.5, 0, 0.5, 1].map((q) => [m.x + side.x * w * q, m.y + side.y * w * q, lift + (i % 2) * 0.003 + bend + (1 - q * q) * 0.007])); }
    for (let k = 0; k < N; k++) for (let q = 0; q < 4; q++) { const [A, B, C, D] = [row[k][q], row[k][q + 1], row[k + 1][q + 1], row[k + 1][q]]; pos.push(...A, ...B, ...C, ...A, ...C, ...D); }
  }
  const bone = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 9 }, (_, i) => arm(i / 8).setZ(0.012))), 36, 0.024, 12).toNonIndexed().attributes.position.array; return [built([...pos, ...bone])];
}

export function batWing() {
  const wrist = [0.25, 0.3], tips = [[0.85, 0.42], [0.62, -0.05], [0.38, -0.12], [0.12, -0.15], [0, 0]], dips = [[0.78, 0.12], [0.5, 0.12], [0.26, 0.05], [0.05, -0.05]], edge = [], S = 14, R = 8, pos = [];
  for (let i = 0; i <= S; i++) { const t = i / S; edge.push([0.25 + t * 0.35, 0.3 + t * 0.2, 0]); } for (let i = 1; i <= S; i++) { const t = i / S; edge.push([0.6 + t * 0.25, 0.5 - t * 0.08 + Math.sin(t * Math.PI) * 0.015, 0]); }
  tips.slice(1).forEach((b, k) => { const a = tips[k], m = dips[k], c = [2 * m[0] - (a[0] + b[0]) / 2, 2 * m[1] - (a[1] + b[1]) / 2]; for (let i = 1; i <= S; i++) { const t = i / S, o = 1 - t; edge.push([o * o * a[0] + 2 * o * t * c[0] + t * t * b[0], o * o * a[1] + 2 * o * t * c[1] + t * t * b[1], Math.sin(t * Math.PI)]); } });
  // the skin falls back between the fingers, more so towards its edge
  const at = (e, r) => [wrist[0] + (e[0] - wrist[0]) * r, wrist[1] + (e[1] - wrist[1]) * r, -e[2] * 0.045 * r * r]; for (let i = 0; i + 1 < edge.length; i++) for (let j = 0; j < R; j++) { const A = at(edge[i], j / R), B = at(edge[i], (j + 1) / R), C = at(edge[i + 1], (j + 1) / R), D = at(edge[i + 1], j / R); pos.push(...A, ...B, ...C); if (j) pos.push(...A, ...C, ...D); }
  const bones = [], rod = (pts, r) => { const c = new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, 0.004))), n = 22, g = new THREE.TubeGeometry(c, n, r, 10), p = g.attributes.position; for (let i = 0; i <= n; i++) { const m = c.getPointAt(i / n), k = 1 - 0.62 * (i / n); for (let j = 0; j <= 10; j++) { const o = i * 11 + j; p.setXYZ(o, m.x + (p.getX(o) - m.x) * k, m.y + (p.getY(o) - m.y) * k, m.z + (p.getZ(o) - m.z) * k); } } bones.push(...g.toNonIndexed().attributes.position.array); };
  rod([[0, 0], [0.09, 0.17], wrist], 0.024); rod([wrist, [0.6, 0.5], tips[0]], 0.017); for (const t of tips.slice(1, 4)) rod([wrist, [(wrist[0] + t[0]) / 2 + 0.02, (wrist[1] + t[1]) / 2 + 0.012], t], 0.013); rod([wrist, [0.235, 0.35], [0.26, 0.4]], 0.012);
  return [built(pos), built(bones)];
}

// Four thin wings, as of a butterfly: see-through, brighter to their edges, with fine veins
export function fairyWings(inner, outer, size) {
  const g = new THREE.Group(), a = new THREE.Color(inner).lerp(new THREE.Color('#ffffff'), 0.45), b = new THREE.Color(outer).lerp(new THREE.Color('#ffd9f5'), 0.55), N = 48, M = 14;
  // how long it is in each direction (0 up, along its outer edge, to down)
  const wing = (from, to, len, tip) => { const pos = [], col = [], idx = []; for (let i = 0; i <= N; i++) { const u = i / N, t = from + (to - from) * u, L = len * Math.sin(u * Math.PI) ** 0.42 * (0.72 + 0.4 * Math.exp(-(((u - tip) / 0.2) ** 2)) + 0.018 * Math.cos(u * 40)); for (let j = 0; j <= M; j++) { const v = j / M, vein = Math.max(Math.abs(Math.sin(u * Math.PI * 6)) < 0.13 ? 1 : 0, v > 0.95 ? 1 : 0, Math.abs(v - 0.62 - 0.05 * Math.cos(u * 38)) < 0.03 ? 0.6 : 0), c = a.clone().lerp(b, v ** 1.4).multiplyScalar(1 - vein * 0.35); pos.push(Math.cos(t) * L * v, Math.sin(t) * L * v, -0.05 * L * Math.sin(v * Math.PI) - 0.16 * L * v * v); col.push(c.r, c.g, c.b, 0.34 + 0.22 * v + vein * 0.4); } }
    for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const q = i * (M + 1) + j, w = q + M + 1; idx.push(q, w, q + 1, q + 1, w, w + 1); } const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); geo.setIndex(idx); geo.computeVertexNormals(); return geo; };
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, side: THREE.DoubleSide, depthWrite: false, roughness: 0.25, emissive: a, emissiveIntensity: 0.22 });
  for (const s of [-1, 1]) for (const geo of [wing(1.45, 0.02, 0.62, 0.42), wing(-0.12, -1.35, 0.44, 0.5)]) { const m = new THREE.Mesh(geo, mat); m.scale.set(s * size, size, size); m.rotation.y = s * 0.3; m.position.set(s * 0.025, 0, -0.03); m.userData.ownMat = true; g.add(m); }
  return g;
}
