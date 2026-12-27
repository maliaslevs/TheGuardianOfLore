import * as THREE from 'three';

// Every triangle a ray may meet in a room, where it stands, with its colour and the light it gives.
export const SUN = 1, SEEN = 2, LAMP = 4, GLOW = 8; // blocks the sun · is met by other rays · is part of a lamp, so it lets that lamp's own light out · shines itself
const N = 32, LIN = new Float32Array(256).map((_, i) => { const c = i / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }), WHITE = { data: null, mean: [1, 1, 1] };

// a small copy of a picture, to know its colour here and there
const tints = new WeakMap(); let pen = null;
export function tintOf(map) {
  const img = map?.image; if (!img || !(img.width || img.videoWidth)) return WHITE; const was = tints.get(map); if (was && was.v === map.version) return was;
  const out = { v: map.version, data: null, mean: [1, 1, 1] };
  try {
    if (!pen) { pen = document.createElement('canvas'); pen.width = pen.height = N; } const x = pen.getContext('2d', { willReadFrequently: true }); x.clearRect(0, 0, N, N); x.drawImage(img, 0, 0, N, N); const d = x.getImageData(0, 0, N, N).data, l = new Float32Array(N * N * 3), sum = [0, 0, 0]; let w = 0;
    for (let i = 0; i < N * N; i++) { const a = d[i * 4 + 3] / 255; for (let k = 0; k < 3; k++) { const v = map.colorSpace === THREE.SRGBColorSpace ? LIN[d[i * 4 + k]] : d[i * 4 + k] / 255; l[i * 3 + k] = v; sum[k] += v * a; } w += a; }
    out.data = l; out.mean = sum.map((v) => v / Math.max(1, w));
  } catch { /* a picture from elsewhere may not be read */ }
  tints.set(map, out); return out;
}
// three numbers from 0 to 1 in one, finer among the dark ones
const pack = (r, g, b) => { const q = (v) => Math.round(Math.sqrt(Math.max(0, Math.min(1, v))) * 255); return q(r) + q(g) * 256 + q(b) * 65536; };
export const BRIGHT = 6; // the most light a surface can give, as it is kept

// what rays make of a material: null for what they go through
const kindOf = (m, o) => {
  if (!m || m.visible === false || m.isShaderMaterial || m.isSpriteMaterial) return null; if (m.blending === THREE.AdditiveBlending || (m.transparent && m.opacity < 0.95) || m.transmission > 0.1) return null;
  if (m.colorWrite === false) return o.castShadow ? { flags: SUN, albedo: [0, 0, 0], glow: null } : null; // (not seen, but it keeps the sun out)
  if (m.alphaTest > 0 && m.map) return null;
  const c = m.color || { r: 1, g: 1, b: 1 }, cast = o.castShadow ? SUN : 0;
  if (m.isMeshBasicMaterial) return { flags: SEEN | cast | (Math.max(c.r, c.g, c.b) > 0.9 && !m.map ? GLOW : 0), albedo: [0, 0, 0], glow: [c.r, c.g, c.b], map: m.map };
  const e = m.emissive, k = m.emissiveIntensity ?? 1, lit = e && (e.r + e.g + e.b) * k > 0.03; return { flags: SEEN | cast | (lit && k > 0.8 ? GLOW : 0), albedo: [c.r, c.g, c.b], metal: m.metalness || 0, map: m.map, glow: lit ? [e.r * k, e.g * k, e.b * k] : null, glowMap: m.emissiveMap };
};

// A piece at a time, so the page never waits: run it until it is done. → { pos, more (colour, light given, flags of each triangle), parts: [{ o, m: where it stood }] }
//   leave: things that never stand still, which cast nothing · most: triangles
export function* gather(root, { leave = null, most = 1400000 } = {}) {
  let room = 1 << 16, n = 0, pos = new Float32Array(room * 9), more = new Float32Array(room * 3); const parts = [], list = [], folk = [], lamps = new Set(), size = new THREE.Vector3();
  const need = (k) => { if (n + k <= room) return; while (n + k > room) room *= 2; const p = new Float32Array(room * 9), q = new Float32Array(room * 3); p.set(pos); q.set(more); pos = p; more = q; };
  // a lamp's own shade and stand: whatever belongs to the same piece as a point of light
  root.traverse((o) => { if (!o.isPointLight) return; for (let q = o.parent; q && q !== root; q = q.parent) if (q.userData.piece || q.userData.item) { lamps.add(q); return; } });
  const walk = (o, lamp) => { if (!o.visible) return; const l = lamp || lamps.has(o); if (o.isMesh && o.layers.isEnabled(0) && !o.isSkinnedMesh && !leave?.has(o) && !o.userData.station && !o.userData.halo && !o.userData.overlay && !o.userData.turns && o.geometry?.attributes.position) (o.userData.person ? folk : list).push([o, l]); o.children.forEach((c) => walk(c, l)); }; walk(root, false); for (const x of folk) list.push(x); // (your characters last: they are made of so many triangles that the furniture must not go short)
  const M = new THREE.Matrix4(), own = new THREE.Matrix4(), hue = new THREE.Color(), v = new Float32Array(9); let since = 0;
  for (const [o, lamp] of list) {
    const g = o.geometry, p = g.attributes.position, uv = g.attributes.uv, vc = g.attributes.color, ix = g.index, all = ix ? ix.count : p.count, mats = Array.isArray(o.material) ? o.material : null, runs = mats ? g.groups.map((q) => [q.start, Math.min(all, q.start + q.count), mats[q.materialIndex]]) : [[0, all, o.material]], times = o.isInstancedMesh ? o.count : 1; if (!times || !all) continue;
    if (!g.boundingSphere) g.computeBoundingSphere(); const each = all / 3; if (o.userData.person && n + each * times > most * 0.75) continue; // (a crowd would take too long to prepare: some of it casts only the usual shadows)
    if (o.isInstancedMesh && n + each * times > most) continue; if (n + each * times > most * 1.3) continue; // (too much to look through: what is made of the most little parts is left out)
    parts.push({ o, m: o.matrixWorld.clone() });
    for (const [from, to, m] of runs) {
      const K = kindOf(m, o); if (!K) continue; const T = K.map ? tintOf(K.map) : WHITE, E = K.glowMap ? tintOf(K.glowMap) : WHITE, U = K.map?.matrix.elements || K.glowMap?.matrix.elements, coloured = vc && m.vertexColors, flags = K.flags | (lamp ? LAMP : 0); if (K.map?.matrixAutoUpdate) K.map.updateMatrix(); if (K.glowMap?.matrixAutoUpdate) K.glowMap.updateMatrix();
      for (let t = 0; t < times; t++) {
        if (o.isInstancedMesh) { o.getMatrixAt(t, own); M.multiplyMatrices(o.matrixWorld, own); if (o.instanceColor) o.getColorAt(t, hue); else hue.setRGB(1, 1, 1); } else { M.copy(o.matrixWorld); hue.setRGB(1, 1, 1); }
        const e = M.elements; if (Math.abs(M.determinant()) < 1e-12) continue; need((to - from) / 3); size.setFromMatrixScale(M);
        for (let i = from; i + 2 < to; i += 3) {
          let u = 0, w = 0, cr = 1, cg = 1, cb = 1; if (coloured) cr = cg = cb = 0; let wide = 0, u0 = 0, w0 = 0;
          for (let k = 0; k < 3; k++) {
            const j = ix ? ix.getX(i + k) : i + k, x = p.getX(j), y = p.getY(j), z = p.getZ(j); v[k * 3] = e[0] * x + e[4] * y + e[8] * z + e[12]; v[k * 3 + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; v[k * 3 + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
            if (uv && U) { const a = uv.getX(j), b = uv.getY(j); u += a / 3; w += b / 3; if (k) wide = Math.max(wide, Math.abs(a - u0), Math.abs(b - w0)); else { u0 = a; w0 = b; } } if (coloured) { cr += vc.getX(j) / 3; cg += vc.getY(j) / 3; cb += vc.getZ(j) / 3; }
          }
          // (slivers with no surface to them would only slow the rays down)
          const ax = v[3] - v[0], ay = v[4] - v[1], az = v[5] - v[2], bx = v[6] - v[0], by = v[7] - v[1], bz = v[8] - v[2], nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx; if (!(nx * nx + ny * ny + nz * nz > 1e-16)) continue;
          let at = -1; if (U && wide * Math.abs(U[0]) < 0.6) { const a = U[0] * u + U[3] * w + U[6], b = U[1] * u + U[4] * w + U[7], X = Math.min(N - 1, Math.floor((a - Math.floor(a)) * N)), Y = Math.min(N - 1, Math.floor((1 - (b - Math.floor(b))) * N)); at = (Y * N + X) * 3; }
          const c = at >= 0 && T.data ? [T.data[at], T.data[at + 1], T.data[at + 2]] : T.mean, s = K.glow && (at >= 0 && E.data ? [E.data[at], E.data[at + 1], E.data[at + 2]] : E.mean), basic = !!K.glow && !K.metal && K.albedo[0] + K.albedo[1] + K.albedo[2] === 0, o3 = n * 3; pos.set(v, n * 9);
          cr *= hue.r; cg *= hue.g; cb *= hue.b; more[o3] = pack(K.albedo[0] * c[0] * cr, K.albedo[1] * c[1] * cg, K.albedo[2] * c[2] * cb);
          more[o3 + 1] = K.glow ? pack((K.glow[0] * s[0] * (basic ? c[0] * cr : 1)) / BRIGHT, (K.glow[1] * s[1] * (basic ? c[1] * cg : 1)) / BRIGHT, (K.glow[2] * s[2] * (basic ? c[2] * cb : 1)) / BRIGHT) : 0; more[o3 + 2] = flags; n++;
        }
        since += to - from; if (since > 24000) { since = 0; yield n; }
      }
    }
  }
  return { pos: pos.slice(0, n * 9), more: more.slice(0, n * 3), n, parts };
}
