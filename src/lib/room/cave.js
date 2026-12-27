import { openingGaps, openingHeights, wallSamples } from '@/lib/floorplan';

// The roof of a cave: rock that arches up from the walls, sags and swells, and is
// worn into ledges. It is worked out from where on the floor a point is, so rooms
// that open into each other share one roof, whichever of them you stand in.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, ease = (t) => t * t * (3 - 2 * t);
const hash = (i, j) => { let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const value = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = ease(x - i), v = ease(y - j); return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v); };
const fbm = (x, y, n = 3) => { let s = 0, a = 0.5, all = 0; for (let i = 0; i < n; i++) { s += a * value(x, y); all += a; a *= 0.5; [x, y] = [x * 1.6 + y * 1.2 + 7.3, y * 1.6 - x * 1.2 + 3.1]; } return s / all; };

// Is this room a cave? In a cave, or with walls that are mostly rough rock, whatever the building is.
export function isCaveRoom(floor, room, type) {
  if (type === 'cave') return true; const ids = new Set(room?.walls || []), at = new Map(floor.nodes.map((n) => [n.id, n])); let rough = 0, all = 0;
  for (const w of floor.walls) { if (!ids.has(w.id) || w.style?.dash === 'none') continue; const a = at.get(w.a), b = at.get(w.b); if (!a || !b) continue; const l = Math.hypot(a.x - b.x, a.y - b.y); all += l; if (w.style?.dash === 'rough') rough += l; }
  return all > 0 && rough > all / 2;
}

//   S: a measured room, H: its height in the middle → (x, z) => how high the rock is there, in metres
export function caveRoof(S, H, tall) {
  const { floor, M, ox, oy, at, ctx } = S, lines = [], doors = [];
  for (const w of floor.walls) {
    if (w.style?.dash === 'none' || w.style?.dash === 'fence') continue; const sm = wallSamples(w, ctx.nodes); if (sm.length < 2) continue; const pts = sm.map((q) => at(q[0], q[1])); lines.push(pts);
    for (const { o, s0, s1 } of openingGaps(w, sm)) { const s = (s0 + s1) / 2, i = Math.max(1, sm.findIndex((q) => q[3] >= s)), a = sm[i - 1], b = sm[i], t = (s - a[3]) / (b[3] - a[3] || 1); const [x, z] = at(lerp(a[0], b[0], t), lerp(a[1], b[1], t)); doors.push({ x, z, r: ((s1 - s0) * M) / 2, y: Math.min(openingHeights(o, tall)[1], H - 0.22) + 0.3 }); }
  }
  const reach = H * 0.85, deep = Math.min(0.55, H * 0.14);
  const wallAway = (x, z) => { // to the walls, with no sharp crease halfway between two of them
    let sum = 0; for (const pts of lines) { let best = 1e9; for (let i = 1; i < pts.length; i++) { const [ax, az] = pts[i - 1], dx = pts[i][0] - ax, dz = pts[i][1] - az, l = dx * dx + dz * dz, t = l ? clamp(((x - ax) * dx + (z - az) * dz) / l, 0, 1) : 0; best = Math.min(best, (x - ax - dx * t) ** 2 + (z - az - dz * t) ** 2); } sum += Math.exp(-3 * Math.sqrt(best)); } return sum > 1e-9 ? Math.max(0, -Math.log(sum) / 3 - 0.1) : 7;
  };
  return (x, z) => {
    const X = x + ox * M, Z = z + oy * M, foot = Math.max(H * lerp(0.42, 0.66, fbm(X * 0.3, Z * 0.3, 2)), Math.min(H * 0.8, 1.85)), t = clamp(wallAway(x, z) / reach, 0, 1), up = (1 - (1 - t) ** 2.2) ** 0.62; // steep where it leaves the wall, level in the middle
    let y = foot + (H - foot) * up; y -= deep * 1.5 * up * clamp((fbm(X * 0.33 + 9, Z * 0.33, 2) - 0.32) * 1.7, 0, 1) + deep * 0.55 * fbm(X * 1.05, Z * 1.05 + 4);
    const q = y / 0.24 + fbm(X * 0.5 + 20, Z * 0.5) * 4, f = q - Math.floor(q); y += 0.24 * 0.6 * (ease(ease(f)) - f); // ledges, where softer rock has worn away
    y -= 0.07 * fbm(X * 3.4, Z * 3.4 + 8, 2);
    for (const d of doors) { const k = clamp(1 - (Math.hypot(x - d.x, z - d.z) - d.r) / 1.1, 0, 1); if (k > 0 && y < d.y) y = lerp(y, d.y, ease(k)); } // clear of the ways through
    return Math.min(y, Math.max(H, 2));
  };
}

// Worn, layered rock over a plain material: the picture is laid on from all three
// sides, so it never stretches or breaks on a curve, with bands of harder and
// softer stone that follow the shape of the cave, and moss in the damp places.
export function caveRock(m, tile = 2.4, bands = 1) {
  const moss = { value: 0 }; m.userData.moss = moss;
  m.onBeforeCompile = (s) => {
    s.uniforms.uMoss = moss; s.uniforms.uTile = { value: tile }; s.uniforms.uBands = { value: bands };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRock; varying vec3 vRockN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRock = (modelMatrix * vec4(position, 1.0)).xyz; vRockN = mat3(modelMatrix) * normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vRock; varying vec3 vRockN; uniform float uMoss; uniform float uTile; uniform float uBands; float rockH;
      float rHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float rNoise(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(rHash(i), rHash(i + vec3(1,0,0)), f.x), mix(rHash(i + vec3(0,1,0)), rHash(i + vec3(1,1,0)), f.x), f.y), mix(mix(rHash(i + vec3(0,0,1)), rHash(i + vec3(1,0,1)), f.x), mix(rHash(i + vec3(0,1,1)), rHash(i + vec3(1,1,1)), f.x), f.y), f.z); }`)
      .replace('#include <map_fragment>', `
      vec3 rw = pow(abs(normalize(vRockN)), vec3(4.0)); rw /= rw.x + rw.y + rw.z; vec3 rp = vRock / uTile;
      vec3 rc = texture2D(map, rp.zy).rgb * rw.x + texture2D(map, rp.xz).rgb * rw.y + texture2D(map, rp.xy).rgb * rw.z;
      float rn = rNoise(vRock * 0.55), rf = rNoise(vRock * 2.3 + 5.0), band = (vRock.y + rn * 1.5 + rf * 0.16) * 6.5;
      float soft = smoothstep(0.1, 0.9, rNoise(vec3(band * 0.55, 3.0, 7.0))), line = smoothstep(0.32, 0.5, abs(fract(band * 0.5) - 0.5)) * (0.25 + 0.75 * rf) * uBands; soft = mix(0.55, soft, uBands);
      rockH = dot(rc, vec3(0.333)) * 0.02 + soft * 0.03 - line * 0.02 + rf * 0.02;
      rc *= mix(vec3(0.74, 0.62, 0.52), vec3(1.16, 1.08, 0.97), soft) * (1.0 - 0.24 * line) * (0.84 + 0.3 * rn);
      float damp = smoothstep(0.62 - uMoss * 0.34, 0.86 - uMoss * 0.3, rNoise(vRock * 0.8 + 11.0) * 0.72 + rf * 0.28);
      rc = mix(rc, rc * vec3(0.5, 0.78, 0.36), damp * min(1.0, uMoss * 1.6));
      diffuseColor.rgb *= rc;`)
      .replace('#include <normal_fragment_maps>', `
      { vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition), r1 = cross(py, normal), r2 = cross(normal, px); float det = dot(px, r1) * faceDirection, far = 1.0 / (1.0 + dot(vViewPosition, vViewPosition) * 0.02);
        vec3 g = sign(det) * (dFdx(rockH) * r1 + dFdy(rockH) * r2) * 1.6 * far; normal = normalize(abs(det) * normal - g); }`);
  };
  m.customProgramCacheKey = () => 'cave-rock'; return m;
}
