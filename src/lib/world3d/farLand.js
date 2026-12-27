import * as THREE from 'three';
import { groundColour } from '@/lib/landscape/land';
import { LIFT, warpUp } from '@/lib/landscape/landHeight';
import { readPoints } from '@/lib/landscape/tableMap';
import { byDetail } from '@/lib/detailSetting';
import { dirAt, TABLE } from './place';
import { shallow } from './seaColour';

// A landmass drawn simply, for seeing it from far away: one sheet with its hills, and one picture with its colours, its
// rivers and its borders. Up close its table takes its place (see planet.js), which has the same shape and colours.

// Past the edge of a map lies the open sea: land that runs off the paper gets a shore there, as on the globe.
export function shored(land) {
  const { cols, rows, base } = land, wide = Math.max(3, cols * 0.012), wave = (v) => Math.sin(v * 0.31) * 0.5 + Math.sin(v * 0.83 + 2) * 0.3 + Math.sin(v * 0.127 + 5) * 0.8;
  land.base = (gx, gy, least) => { const e = Math.min(gx, gy, cols - 1 - gx, rows - 1 - gy); if (e > wide * 3) return base(gx, gy, least); if (e < 0) return -0.3; const up = base(gx, gy, least), at = e - wide * (0.75 + 0.35 * wave(gx + gy * 1.7)); return Math.min(up, at < wide ? (at / wide) * (at > 0 ? 0.35 : 0.12) : up); };
  return land;
}

// how high the land is, counted in its highest peak (below 0: under the sea)
export const heightOf = (land, gx, gy, space, rho) => { const up = land.up(gx, gy); if (up <= 0) return up; const crag = land.crag(gx, gy), k = Math.min(1, up / 0.03); return warpUp(up, crag && land.rugged(up, gx, gy, crag)) + (0.02 / (space * rho)) * k * k * (3 - 2 * k); };

// size: the planet's radius in the scene · space: the height of the highest peak from space, in radii · tall: that now ({ value }) · sea: its colours · lines: { rivers, borders: [{ points, color }] }
export function createFarLand(land, seat, { size, space, tall, sea, floats = 0, raise = null, lines = {} }) {
  const { cols, rows } = land, N = byDetail(110, 170, 240), M = Math.round((N * rows) / cols), count = (N + 1) * (M + 1), high = new Float32Array(count), pos = new Float32Array(count * 3), way = new Float32Array(count * 3), lean = new Float32Array(count * 3), uv = new Float32Array(count * 2), idx = new Uint32Array(N * M * 6);
  const group = new THREE.Group(), { X, C, Z } = seat, own = (v) => [v[0] * X[0] + v[1] * X[1] + v[2] * X[2], v[0] * C[0] + v[1] * C[1] + v[2] * C[2], v[0] * Z[0] + v[1] * Z[1] + v[2] * Z[2]];
  const grid = { N, M, high, at: (x, z) => { const u = Math.max(0, Math.min(N - 1e-6, (x / TABLE + 0.5) * N)), v = Math.max(0, Math.min(M - 1e-6, (z / seat.depth + 0.5) * M)), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, q = j * (N + 1) + i; return (high[q] * (1 - a) + high[q + 1] * a) * (1 - b) + (high[q + N + 1] * (1 - a) + high[q + N + 2] * a) * b; } };
  let quick = null, tex = null, dead = false, layers = { rivers: true, borders: true }, plain = null; const geo = new THREE.BufferGeometry(), hidden = { value: 0 };
  function* shape() {
    for (let j = 0; j <= M; j++) { for (let i = 0; i <= N; i++) { const q = j * (N + 1) + i, h = heightOf(land, (i / N) * (cols - 1), (j / M) * (rows - 1), space, seat.rho), P = own(dirAt(seat, (i / N - 0.5) * TABLE, (j / M - 0.5) * seat.depth)); high[q] = h; way.set(P, q * 3); pos.set([P[0] * size, (P[1] - 1) * size, P[2] * size], q * 3); uv.set([i / N, j / M], q * 2); if (i && j) idx.set([q - N - 2, q - 1, q - N - 1, q - N - 1, q - 1, q], ((j - 1) * N + i - 1) * 6); } if (j % 4 === 3) yield; }
    // which way its slopes lean, for the light: the climb along the ground, for a peak as high as the planet is wide
    const v = (q) => [way[q * 3], way[q * 3 + 1], way[q * 3 + 2]], over = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], times = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    for (let j = 0; j <= M; j++) { for (let i = 0; i <= N; i++) { const q = j * (N + 1) + i, l = i ? q - 1 : q, r = i < N ? q + 1 : q, t = j ? q - N - 1 : q, b = j < M ? q + N + 1 : q, e = over(v(r), v(l)), f = over(v(b), v(t)), he = Math.max(0, high[r]) - Math.max(0, high[l]), hf = Math.max(0, high[b]) - Math.max(0, high[t]), ee = times(e, e), ff = times(f, f), ef = times(e, f), det = ee * ff - ef * ef || 1, a = (he * ff - hf * ef) / det, c = (hf * ee - he * ef) / det; lean.set([e[0] * a + f[0] * c, e[1] * a + f[1] * c, e[2] * a + f[2] * c], q * 3); } if (j % 16 === 15) yield; }
    if (dead) return; const put = (k, arr, n) => geo.setAttribute(k, new THREE.BufferAttribute(arr, n)); put('position', pos, 3); put('normal', way, 3); put('lean', lean, 3); put('high', high, 1); put('uv', uv, 2); geo.setIndex(new THREE.BufferAttribute(idx, 1)); geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), size * (Math.sin(Math.min(1.5, seat.reach)) * 1.05 + space * 1.2 + 0.05));
  }
  // its picture, w dots wide: the land solid; in the sea, how shallow it is
  function* paint(w) {
    const h = Math.round((w * rows) / cols), land1 = new Uint8ClampedArray(w * h * 4), wet = new Uint8ClampedArray(w * h * 4), step = (cols - 1) / w, steep = LIFT * (w / (TABLE * 2)) * 0.9 * ((space * seat.rho) / LIFT), deep = [0, 0, 0], tone = [0, 0, 0];
    for (let y = 0; y < h; y++) { for (let x = 0; x < w; x++) {
      const gx = (x / (w - 1)) * (cols - 1), gy = (y / (h - 1)) * (rows - 1), i = (y * w + x) * 4, up = land.up(gx, gy), lake = up > 0 && land.lake(gx, gy), wetHere = lake && land.seen(gx, gy, 2) < lake.at;
      if (up > 0 && !wetHere) { const slope = Math.hypot(land.up(gx + step * 2, gy) - up, land.up(gx, gy + step * 2) - up) * steep, c = groundColour(land, gx, gy, slope, 0, up, step); land1[i] = c[0]; land1[i + 1] = c[1]; land1[i + 2] = c[2]; land1[i + 3] = 255; continue; }
      const k = wetHere ? 0.35 : Math.exp(Math.min(0, up) * 26); sea.at(dirAt(seat, ((x + 0.5) / w - 0.5) * TABLE, ((y + 0.5) / h - 0.5) * seat.depth), deep); shallow(deep, k, tone); const to = wetHere ? land1 : wet; to[i] = tone[0]; to[i + 1] = tone[1]; to[i + 2] = tone[2]; to[i + 3] = wetHere ? 255 : floats ? 0 : k * 127;
    } yield; if (dead) return; }
    plain = { w, h, land1, wet }; draw();
  }
  const draw = () => {
    if (!plain) return; const { w, h, land1, wet } = plain, c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), k = w / seat.W, m = h / seat.H; g.putImageData(new ImageData(land1, w, h), 0, 0); g.globalCompositeOperation = 'source-atop'; g.lineCap = g.lineJoin = 'round';
    const trace = (pts, close) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x * k, y * m) : g.moveTo(x * k, y * m))); if (close) g.closePath(); g.stroke(); };
    if (layers.rivers) for (const r of land.rivers || []) { g.strokeStyle = '#4f86a3'; g.lineWidth = Math.max(0.7, w / 900); trace(r.points.map((q) => [(q.x / (cols - 1)) * seat.W, (q.y / (rows - 1)) * seat.H])); }
    if (layers.borders) for (const t of lines.borders || []) { const pts = readPoints(t.points); if (pts.length < 3) continue; g.strokeStyle = t.color || '#c9756a'; g.globalAlpha = 0.85; g.lineWidth = Math.max(1.2, w / 420); trace(pts, true); g.globalAlpha = 1; }
    const top = g.getImageData(0, 0, w, h).data, all = new Uint8Array(w * h * 4); for (let i = 0; i < all.length; i += 4) { const from = land1[i + 3] ? top : wet; all[i] = from[i]; all[i + 1] = from[i + 1]; all[i + 2] = from[i + 2]; all[i + 3] = land1[i + 3] ? 255 : wet[i + 3]; }
    const next = new THREE.DataTexture(all, w, h, THREE.RGBAFormat); next.colorSpace = THREE.SRGBColorSpace; next.magFilter = THREE.LinearFilter; next.minFilter = THREE.LinearMipmapLinearFilter; next.generateMipmaps = true; next.anisotropy = 8; next.needsUpdate = true;
    tex?.dispose(); tex = next; for (const o of meshes) o.material.map = tex; if (!group.visible) group.visible = true;
  };
  // Twice: the ground itself, and the shallows about it, which let the sea show through.
  const eye = { value: new THREE.Vector3() }, sunk = { value: 1 }, up = raise || { value: 0 }, sag = ((seat.tall / M) ** 2 + (seat.wide / N) ** 2) / 7, make = (wet) => { // (sag: between two of its corners a sheet lies lower than the round sea)
    const m = new THREE.MeshStandardMaterial({ roughness: wet ? 0.6 : 1, transparent: wet, depthWrite: !wet, map: new THREE.Texture(), polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: wet ? -20 : -40, side: floats ? THREE.DoubleSide : THREE.FrontSide });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { tall, sunk, eyeAt: eye, afloat: up });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float high; attribute vec3 lean; uniform float tall, sunk, afloat; varying vec3 vPlace;').replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normalize(normal - lean * tall);').replace('#include <begin_vertex>', `vec3 transformed = position + normal * (${wet ? sag.toFixed(9) : 'max(0., high) * tall * sunk'} + afloat) * ${size}.;`).replace('#include <project_vertex>', '#include <project_vertex>\nvPlace = (modelMatrix * vec4(transformed, 1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vPlace; uniform vec3 eyeAt;').replace('#include <map_fragment>', `#include <map_fragment>
${wet ? 'diffuseColor.a = min(1., diffuseColor.a * 2.); if (diffuseColor.a < .01) discard;' : 'if (diffuseColor.a < .75) discard; diffuseColor.a = 1.;'}
{ vec3 v = vPlace - eyeAt, o = eyeAt + vec3(0., ${size}., 0.);${wet ? ` diffuseColor.a *= smoothstep(.002, .035, -dot(normalize(v), normalize(vPlace + vec3(0., ${size}., 0.)))); // (seen along the water there is only the sky in it)\n` : ''} float A = dot(v, v), B = dot(o, v), q = B * B - A * (dot(o, o) - ${(size * size * 0.9994).toFixed(4)}); if (q > 0. && B < 0. && (-B - sqrt(q)) / A < .998) discard; } // (beyond the horizon)`);
    };
    m.customProgramCacheKey = () => `farland${wet ? sag.toFixed(9) : 0}|${size}`; return m;
  };
  const meshes = (floats ? [false] : [true, false]).map((wet) => { const o = new THREE.Mesh(geo, make(wet)); o.renderOrder = wet ? -8 : -6; o.userData.wet = wet; group.add(o); return o; }); group.visible = false; group.matrixAutoUpdate = false;
  return {
    group, grid, seat, hidden, eye,
    // quickly first, then properly
    *build() { yield* shape(); if (dead) return; yield* paint(150); }, *refine() { yield* paint(byDetail(420, 760, 1100)); },
    // its table is there: this one lies a little lower and in nobody's way, so that only a hairline between two pieces of ground ever shows it
    under(on) { if (hidden.value === +on) return; hidden.value = +on; sunk.value = on ? 0.93 : 1; for (const o of meshes) if (!o.userData.wet) o.material.depthWrite = !on; },
    show(l) { const n = { ...layers, ...l }; if (n.rivers === layers.rivers && n.borders === layers.borders) return; layers = n; draw(); },
    dispose() { dead = true; geo.dispose(); tex?.dispose(); meshes.forEach((o) => o.material.dispose()); },
  };
}
