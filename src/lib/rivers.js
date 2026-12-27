// River geometry: auto-trace from terrain, compact serialization, and
// cartographic rendering (screen-space ribbons in 2D, ribbon meshes in 3D).
import * as THREE from 'three';
import { generateRivers } from '@/lib/noise';

const clamp01 = (v) => Math.max(0, Math.min(1, v));

const MAX_PTS = 240;

// Polyline length in terrain-grid cells.
export function pathLength(points) {
  let len = 0;
  for (let i = 1; i < points.length; i++) {
    len += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
  }
  return len;
}

// Traced paths worth keeping: long enough to read as a river instead of a stray
// dash, with a width that grows from source to mouth.
export function riversFromPaths(paths, cols, rows, minLen) {
  const min = minLen ?? Math.max(6, Math.round(Math.max(cols, rows) * 0.04));
  const out = [];
  for (const p of paths || []) {
    const pts = p.points || [];
    if (pts.length < 2) continue;
    let lo = Infinity, hi = 0;
    for (const q of pts) {
      const f = Math.log(Math.max(q.flux || 1, 1));
      if (f < lo) lo = f;
      if (f > hi) hi = f;
    }
    const span = Math.max(0.0001, hi - lo);
    const points = pts.map((q) => {
      const t = clamp01((Math.log(Math.max(q.flux || 1, 1)) - lo) / span);
      return {
        x: +(+q.x).toFixed(2),
        y: +(+q.y).toFixed(2),
        w: +(0.3 + t * 0.7).toFixed(3),
      };
    });
    const len = pathLength(points);
    if (len < min) continue;
    out.push({ kind: 'auto', points, len });
  }
  return out;
}

// Trace rivers from a continent terrain bundle.
// Returns [{ kind: 'auto', points: [{ x, y, w }] }] in continent grid coordinates,
// where w is a normalized width (0..1) derived from accumulated flow.
export function traceRivers(terrain, seaLevel) {
  if (!terrain || !terrain.heightmap) return [];
  const { heightmap, cols, rows, seed } = terrain;
  let paths = [];
  try {
    paths = generateRivers(heightmap, cols, rows, seaLevel, seed || 'rivers').paths || [];
  } catch (e) {
    return [];
  }

  const out = [];
  for (const r of riversFromPaths(paths, cols, rows)) {
    let points = r.points;
    // Decimate dense traces so each stored polyline stays small
    if (points.length > MAX_PTS) {
      const stride = Math.ceil(points.length / MAX_PTS);
      const dec = [];
      for (let i = 0; i < points.length; i += stride) dec.push(points[i]);
      if (dec[dec.length - 1] !== points[points.length - 1]) dec.push(points[points.length - 1]);
      points = dec;
    }
    out.push({ kind: 'auto', points });
  }
  return out;
}

// Whether a traced river runs along one of these rivers for most of its way
// (points and rivers in the same grid coordinates; near: how many cells apart).
export function followsRiver(points, rivers, near = 3) {
  if (!points?.length) return false;
  const apart = (p, a, b) => {
    const dx = b.x - a.x, dy = b.y - a.y, len = dx * dx + dy * dy;
    const t = len ? clamp01(((p.x - a.x) * dx + (p.y - a.y) * dy) / len) : 0;
    return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
  };
  return rivers.some((line) => {
    let on = 0;
    for (const p of points) if (line.some((b, i) => i > 0 && apart(p, line[i - 1], b) <= near)) on++;
    return on / points.length >= 0.6;
  });
}

// Cheap terrain signature — lets auto-river generation skip work when the
// heightmap hasn't changed since the last trace.
export function heightSignature(terrain, seaLevel) {
  if (!terrain || !terrain.heightmap) return '';
  const { heightmap, cols, rows } = terrain;
  let acc = 0;
  for (let y = 0; y < rows; y += 4) {
    for (let x = 0; x < cols; x += 4) {
      acc = (Math.imul(acc, 31) + Math.round((heightmap[y][x] || 0) * 255)) | 0;
    }
  }
  return `${cols}x${rows}:${seaLevel}:${acc}`;
}

// Compact storage for one or many polylines: [[[x, y, w], ...], ...]
export function serializePolylines(polylines) {
  return JSON.stringify((polylines || []).map((pl) =>
    (pl || []).map((p) => [+(+p.x).toFixed(2), +(+p.y).toFixed(2), +(p.w ?? 0.5).toFixed(3)])
  ));
}

// Accepts either a list of polylines or a single polyline (legacy).
export function parsePolylines(str) {
  if (!str) return [];
  let arr;
  try {
    arr = typeof str === 'string' ? JSON.parse(str) : str;
  } catch (e) {
    return [];
  }
  if (!Array.isArray(arr) || arr.length === 0) return [];
  const isSingle = Array.isArray(arr[0]) && typeof arr[0][0] === 'number';
  const groups = isSingle ? [arr] : arr;
  return groups
    .map((pl) => (pl || []).map((p) => (Array.isArray(p) ? { x: p[0], y: p[1], w: p[2] ?? 0.5 } : { x: p.x, y: p.y, w: p.w ?? 0.5 })))
    .filter((pl) => pl.length >= 2);
}

// Screen-space tapered ribbon — renders a river as a continuous map line.
export function drawRiverRibbon(ctx, pts, widths, style = {}) {
  const { color = '#8fe0ff', outline = null, minHalf = 0.35, caps = true } = style;
  if (!pts || pts.length < 2) return;
  const left = [];
  const right = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(pts.length - 1, i + 1)];
    let dx = b.x - a.x, dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    dx /= len; dy /= len;
    const hw = Math.max(minHalf, (widths[i] || 1) / 2);
    left.push([p.x - dy * hw, p.y + dx * hw]);
    right.push([p.x + dy * hw, p.y - dx * hw]);
  }
  ctx.beginPath();
  ctx.moveTo(left[0][0], left[0][1]);
  for (let i = 1; i < left.length; i++) ctx.lineTo(left[i][0], left[i][1]);
  for (let i = right.length - 1; i >= 0; i--) ctx.lineTo(right[i][0], right[i][1]);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  if (caps) {
    // Round ends — a channel merging into a bigger one must not show a gap
    for (const i of [0, pts.length - 1]) {
      const hw = Math.max(minHalf, (widths[i] || 1) / 2);
      ctx.beginPath();
      ctx.arc(pts[i].x, pts[i].y, hw, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (outline) {
    ctx.strokeStyle = outline;
    ctx.lineWidth = 0.75;
    ctx.stroke();
  }
}

// Flat ribbon mesh from world-space points + surface normals + half-widths.
export function buildRibbonGeometry(points, normals, halfWidths, lift = 0.002) {
  const n = points.length;
  if (n < 2) return null;
  const pos = new Float32Array(n * 2 * 3);
  const indices = [];
  const t = new THREE.Vector3();
  const s = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const prev = points[Math.max(0, i - 1)];
    const next = points[Math.min(n - 1, i + 1)];
    t.copy(next).sub(prev);
    if (t.lengthSq() < 1e-12) t.set(1, 0, 0);
    t.normalize();
    s.copy(normals[i]).cross(t);
    if (s.lengthSq() < 1e-12) s.set(0, 0, 1);
    s.normalize();
    const hw = halfWidths[i] || 0.005;
    const nx = normals[i].x, ny = normals[i].y, nz = normals[i].z;
    const b = i * 6;
    pos[b] = points[i].x + s.x * hw + nx * lift;
    pos[b + 1] = points[i].y + s.y * hw + ny * lift;
    pos[b + 2] = points[i].z + s.z * hw + nz * lift;
    pos[b + 3] = points[i].x - s.x * hw + nx * lift;
    pos[b + 4] = points[i].y - s.y * hw + ny * lift;
    pos[b + 5] = points[i].z - s.z * hw + nz * lift;
    if (i < n - 1) {
      const a = i * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}