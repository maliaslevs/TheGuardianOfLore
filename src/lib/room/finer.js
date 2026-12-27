import * as THREE from 'three';

// Things one looks at from close by are drawn finer than furniture: rounder where they bend, and with their edges taken off, as made things have.
// A shape is only ever drawn again if it is still just as it was made; anything bent or pulled into another form is left alone.
//   sag: how far a flat side may lie from the true curve, in metres · most: nothing that is wider than this changes
//   room: a room itself, or something large in it. What is seen from further off may be further from its curve, and only edges that show are taken off.
export const detail = { fine: null }; // what is being made now, for the few shapes that are bent as they are made
const FINE = [{ sag: 0.00025, most: 9 }, { sag: 0.0008, most: 9 }, null], MOST = 60000;
export const FURNITURE = [{ sag: 0.001, most: 9, room: true }, { sag: 0.003, most: 9, room: true }, null]; // (what is made of hundreds of little parts, like a string of beads, stays coarser)
const ROOM = { sag: 0.0015, most: 30, room: true };
export const MAP = { sag: 0.01, most: 60, room: true, map: true }; // a building on the 3D map, with the eye near it (its edges stay as they are)

// Phones, small tablets, computers with little to spare, and any that had trouble drawing a room before, are given the plainer shapes.
const SLOW = 'gol-plain-shapes', WEEK = 7 * 864e5; let plain = null;
export const isPlain = () => { if (plain === null) { try { const n = navigator, few = (v, k) => v > 0 && v <= k; plain = few(n.deviceMemory, 3) || few(n.hardwareConcurrency, 3) || (!!window.matchMedia?.('(pointer: coarse)').matches && Math.min(window.screen.width, window.screen.height) < 820) || Date.now() - (Number(localStorage.getItem(SLOW)) || 0) < WEEK; } catch { plain = false; } } return plain; };
// → from the next room on, for a week (see RoomFrame.jsx)
export const drawPlainer = () => { try { localStorage.setItem(SLOW, String(Date.now())); } catch { /* it is only for this visit then */ } plain = true; };
export const roomLevel = () => (isPlain() ? null : ROOM);
export const more = (n, k = 1.7) => (detail.fine ? Math.round(n * k) : n);

const { PI } = Math, TAU = PI * 2, kept = new Map(), clamp = (n, a, b) => Math.min(b, Math.max(a, n));
const sides = (r, sag, most = 60) => (r <= sag * 2 ? 6 : Math.min(most, Math.ceil(PI / Math.acos(1 - sag / r))));
const FAR = 0.0008; // a room's shapes: how far from its curve a side may be, for each metre it is wide
const col = (e, i) => Math.hypot(e[i], e[i + 1], e[i + 2]);
const keep = (key, make) => { if (!kept.has(key)) { if (kept.size > 700) kept.clear(); kept.set(key, make()); } return kept.get(key); };
const same = (g, h) => { const a = g.attributes.position.array, b = h.attributes.position.array; if (a.length !== b.length) return false; for (let i = 0; i < a.length; i++) if (Math.abs(a[i] - b[i]) > 1e-6) return false; return true; };

// the outline of a turned shape, its corners rounded by about a millimetre · [x, y, how far along the outline it was (1 is the second point)] in metres
function eased(pts, dev = 0.001) {
  const out = [], n = pts.length;
  for (let i = 0; i < n; i++) {
    const p = [...pts[i], i]; if (!i || i === n - 1 || p[0] < 0.002) { out.push(p); continue; }
    const a = pts[i - 1], b = pts[i + 1], u = [p[0] - a[0], p[1] - a[1]], v = [b[0] - p[0], b[1] - p[1]], lu = Math.hypot(...u), lv = Math.hypot(...v); if (lu < 0.0008 || lv < 0.0008) { out.push(p); continue; }
    const turn = Math.acos(clamp((u[0] * v[0] + u[1] * v[1]) / (lu * lv), -1, 1)); if (turn < 0.16) { out.push(p); continue; }
    const hard = turn > 0.6, t = Math.min((2 * dev) / Math.sin(turn / 2), Math.min(lu, lv) * (hard ? 0.3 : 0.4)), on = (k, l, d, s) => [p[0] + (d[0] / l) * k * s, p[1] + (d[1] / l) * k * s, i + (s * k) / l], A = on(t, lu, u, -1), B = on(t, lv, v, 1);
    if (hard && lu > t * 6) out.push(on(t * 2, lu, u, -1)); // (so that a flat side stays flat right up to its edge)
    out.push(A, [p[0] / 2 + (A[0] + B[0]) / 4, p[1] / 2 + (A[1] + B[1]) / 4, i], B);
    if (hard && lv > t * 6) out.push(on(t * 2, lv, v, 1));
  }
  return out;
}
// (its texture stays where it was: the new points are only extra ones on the same outline)
const turned = (pts, n, a, l, sr, sy) => {
  const line = eased(pts.map((p) => [p.x * sr, p.y * sy])), g = new THREE.LatheGeometry(line.map(([x, y]) => new THREE.Vector2(x / sr, y / sy)), n, a, l), uv = g.attributes.uv, k = line.length;
  if (k > pts.length) for (let i = 0; i < uv.count; i++) uv.setY(i, line[i % k][2] / (pts.length - 1)); return g;
};
// a drum with its edges taken off, and its texture as it is on a plain one: round the side, and flat over each end
const drum = (r0, r1, h, n, a, l, sr, sy) => {
  const pts = [[0, -h / 2], [r1, -h / 2], [r0, h / 2], [0, h / 2]].filter(([x], i) => i !== 2 || x > 0).map(([x, y]) => new THREE.Vector2(x, y)), g = turned(pts, n, a, l, sr, sy).toNonIndexed(), p = g.attributes.position, uv = g.attributes.uv, e = h * 1e-4;
  for (let i = 0; i < p.count; i += 3) { const y = p.getY(i), end = Math.abs(Math.abs(y) - h / 2) < e && Math.abs(p.getY(i + 1) - y) < e && Math.abs(p.getY(i + 2) - y) < e, r = (y > 0 ? r0 : r1) || 1; for (let j = i; j < i + 3; j++) if (end) uv.setXY(j, p.getZ(j) / r / 2 + 0.5, (Math.sign(y) * p.getX(j)) / r / 2 + 0.5); else uv.setY(j, clamp(p.getY(j) / h + 0.5, 0, 1)); }
  return g;
};

// light falls evenly over a cut-out shape's curves, and still breaks at its corners
export function creased(g, angle = 0.5) {
  const p = g.attributes.position, N = p.count, at = new Map(), face = new Float32Array(N), A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), out = new Float32Array(N * 3), lim = Math.cos(angle);
  for (let i = 0; i < N; i += 3) { A.fromBufferAttribute(p, i); B.fromBufferAttribute(p, i + 1).sub(A); C.fromBufferAttribute(p, i + 2).sub(A); B.cross(C); /* (as long as it is large) */ face[i] = B.x; face[i + 1] = B.y; face[i + 2] = B.z; }
  const low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity]; for (let i = 0; i < N * 3; i++) { const v = p.array[i], k = i % 3; if (v < low[k]) low[k] = v; if (v > high[k]) high[k] = v; } const size = Math.max(high[0] - low[0], high[1] - low[1], high[2] - low[2]) || 1, q = 100000 / size;
  for (let i = 0; i < N; i++) { const key = (Math.round((p.getX(i) - low[0]) * q) * 100003 + Math.round((p.getY(i) - low[1]) * q)) * 100003 + Math.round((p.getZ(i) - low[2]) * q); let l = at.get(key); if (!l) at.set(key, (l = [])); l.push((i / 3) | 0); (l.of ||= []).push(i); }
  for (const l of at.values()) for (let a = 0; a < l.length; a++) { const f = l[a] * 3, fx = face[f], fy = face[f + 1], fz = face[f + 2], fl = Math.hypot(fx, fy, fz) || 1; let x = 0, y = 0, z = 0; for (let b = 0; b < l.length; b++) { const h = l[b] * 3, hx = face[h], hy = face[h + 1], hz = face[h + 2], hl = Math.hypot(hx, hy, hz); if (hl && (fx * hx + fy * hy + fz * hz) / (fl * hl) > lim) { x += hx; y += hy; z += hz; } } const k = Math.hypot(x, y, z) || 1, o = l.of[a] * 3; out[o] = x / k; out[o + 1] = y / k; out[o + 2] = z / k; }
  g.setAttribute('normal', new THREE.BufferAttribute(out, 3)); return g;
}
const wave = (x, y, z) => Math.sin(x * 3.1 + y * 5.3 + 1.7) * 0.5 + Math.sin(y * 7.9 - z * 4.7 + 0.6) * 0.3 + Math.sin(z * 9.7 + x * 11.3) * 0.2;
// a lump of rock, or a hill of it: pushed in and out, the same wherever two pieces meet
export const rocky = (g, much, size = 1, sharp = 0.45) => { const q = g.index ? g.toNonIndexed() : g, p = q.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + much * wave(x / size, y / size, z / size) + much * 0.45 * wave((x * 2.7) / size, (y * 2.7) / size, (z * 2.7) / size); p.setXYZ(i, x * k, y, z * k); } return creased(q, sharp); };
// how many pieces each curve of an outline is to be cut in: more, where one can see that they are straight
function finerCurve(list, was, k, sagOf) {
  let most = 1; for (const s of list) for (const c of [s, ...(s.holes || [])]) for (const q of c.curves) {
    if (q.type === 'LineCurve') continue; const n = q.type === 'EllipseCurve' ? was * 2 : q.type === 'SplineCurve' ? was * q.points.length : was; let off = 0, low = [Infinity, Infinity], high = [-Infinity, -Infinity];
    for (let i = 0; i < n; i += Math.max(1, n >> 3)) { const a = q.getPoint(i / n), b = q.getPoint((i + 1) / n), m = q.getPoint((i + 0.5) / n), l = a.distanceTo(b); if (l > 1e-6) off = Math.max(off, Math.abs((b.x - a.x) * (a.y - m.y) - (a.x - m.x) * (b.y - a.y)) / l); for (const p of [a, m]) { low = [Math.min(low[0], p.x), Math.min(low[1], p.y)]; high = [Math.max(high[0], p.x), Math.max(high[1], p.y)]; } }
    most = Math.max(most, Math.sqrt((off * k) / sagOf((Math.max(high[0] - low[0], high[1] - low[1]) * k) / 2)));
  }
  return Math.min(Math.ceil(was * 2.4), Math.ceil(was * most));
}
const bends = (s) => [s, ...(s.holes || [])].some((c) => c.curves.length > 9 || c.curves.some((x) => x.type !== 'LineCurve'));

export function finer(g, m, { sag: near, most, room = false, map = false }) {
  const P = g.parameters, pos = g.attributes.position; if (!P || pos.version > 0 || g.attributes.normal?.version > 0) return g;
  const e = m.elements, sx = col(e, 0), sy = col(e, 4), sz = col(e, 8), sr = Math.max(sx, sz), all = Math.max(sr, sy), sagOf = (r) => (room ? Math.max(near, r * FAR) : near), up = (was, r, k = 2.4, part = 1) => Math.max(was, Math.min(Math.ceil(was * k), Math.ceil(sides(r, sagOf(r), room ? 90 : 60) * part)));
  const own = (n, r) => room && !map && r > 0.5 && n <= 16; // (a large thing with few sides, like a tower's floor, is as its maker meant it)
  switch (g.type) {
    case 'SphereGeometry': {
      const { radius: r, widthSegments: w, heightSegments: h, phiStart: a, phiLength: al, thetaStart: t, thetaLength: tl } = P; if (w < 5 || r * all > most || (tl < 3 && own(w * (TAU / al), r * all))) return g; // (a dome sits on walls with as many sides)
      const w2 = up(w, r * all, 2.4, al / TAU), h2 = Math.max(h, Math.min(Math.ceil(h * 2.4), Math.ceil(sides(r * all, sagOf(r * all)) * 0.55 * (tl / PI)))); if (w2 === w && h2 === h) return g;
      const make = (i, j) => () => new THREE.SphereGeometry(r, i, j, a, al, t, tl), key = `s${r},${a},${al},${t},${tl},`; return same(g, keep(key + w + ',' + h, make(w, h))) ? keep(key + w2 + ',' + h2, make(w2, h2)) : g;
    }
    case 'ConeGeometry': case 'CylinderGeometry': {
      const cone = g.type[1] === 'o', r0 = cone ? 0 : P.radiusTop, r1 = cone ? P.radius : P.radiusBottom, { height: h, radialSegments: n, heightSegments: k, openEnded: open, thetaStart: a, thetaLength: l } = P, r = Math.max(r0, r1) * sr, round = n * (TAU / l);
      if (round < 5 || (round < 9 && (cone || r > 0.012)) || r > most || own(round, r)) return g; // (few sides: it is meant to have them)
      const n2 = up(n, r, 2.4, l / TAU), key = `c${r0},${r1},${h},${k},${open},${a},${l},`; if (!same(g, keep(key + n, () => new THREE.CylinderGeometry(r0, r1, h, n, k, open, a, l)))) return g;
      const edge = !map && !open && k === 1 && l === TAU && r > (room ? 0.05 : 0.018) && h * sy > (room ? 0.012 : 0.005); if (n2 === n && !edge) return g;
      if (!edge) return keep(key + n2, () => new THREE.CylinderGeometry(r0, r1, h, n2, k, open, a, l));
      return keep(`${key}${n2},${sr.toFixed(3)},${sy.toFixed(3)}`, () => drum(r0, r1, h, n2, a, l, sr, sy));
    }
    case 'LatheGeometry': {
      const { points, segments: n, phiStart: a, phiLength: l } = P; if (n * (TAU / l) < 7) return g; let r = 0; for (const p of points) r = Math.max(r, p.x); if (r * sr > most || own(n * (TAU / l), r * sr)) return g;
      const pts = points.map((p) => `${p.x.toFixed(5)} ${p.y.toFixed(5)}`).join(), key = `l${pts},${a},${l},`; if (!same(g, keep(key + n, () => new THREE.LatheGeometry(points, n, a, l)))) return g;
      const n2 = up(n, r * sr, 2.4, l / TAU); if (map) return n2 === n ? g : keep(key + n2, () => new THREE.LatheGeometry(points, n2, a, l)); return keep(`${key}${n2},${sr.toFixed(3)},${sy.toFixed(3)}`, () => turned(points, n2, a, l, sr, sy));
    }
    case 'TorusGeometry': {
      const { radius: R, tube: t, radialSegments: s, tubularSegments: n, arc } = P, wide = Math.max(sx, sy); if (n * (TAU / arc) < 9 || s < 4 || R * wide > most || own(n * (TAU / arc), R * wide)) return g;
      const n2 = up(n, (R + t) * wide, 2, arc / TAU), s2 = up(s, t * wide, 2); if (n2 === n && s2 === s) return g;
      const make = (i, j) => () => new THREE.TorusGeometry(R, t, i, j, arc), key = `t${R},${t},${arc},`; return same(g, keep(key + s + ',' + n, make(s, n))) ? keep(key + s2 + ',' + n2, make(s2, n2)) : g;
    }
    case 'TubeGeometry': {
      const { path, tubularSegments: n, radius: r, radialSegments: s, closed } = P; if (s < 4 || r * all > most) return g;
      for (let i = 0; i <= n; i += room ? 1 : Math.max(1, Math.floor(n / 2))) { let x = 0, y = 0, z = 0; const o = i * (s + 1); for (let j = 0; j < s; j++) { x += pos.getX(o + j) / s; y += pos.getY(o + j) / s; z += pos.getZ(o + j) / s; } if (Math.abs(Math.hypot(pos.getX(o) - x, pos.getY(o) - y, pos.getZ(o) - z) - r) > r * 0.02) return g; /* (it gets thinner somewhere) */ if (room && i % 4 === 0) { const q = path.getPointAt(i / n); if (Math.hypot(q.x - x, q.y - y, (q.z || 0) - z) > r * 0.1 + 1e-4) return g; } }
      const s2 = up(s, r * all, 1.8); return new THREE.TubeGeometry(path, Math.max(n, Math.min(160, Math.ceil(n * (room ? 1.4 : 1.6)))), r, s2, closed);
    }
    case 'ExtrudeGeometry': {
      const list = [P.shapes].flat(), was = P.options.curveSegments || 12; if (P.options.extrudePath || pos.count > (room ? 24000 : 9000) || !list.some(bends)) return g;
      if (!room) return creased(new THREE.ExtrudeGeometry(P.shapes, { ...P.options, curveSegments: Math.max(was, 18) }));
      const k = finerCurve(list, was, Math.max(sx, sy), sagOf); return creased(k === was ? g.clone() : new THREE.ExtrudeGeometry(P.shapes, { ...P.options, curveSegments: k }));
    }
    case 'CircleGeometry': {
      const { radius: r, segments: n, thetaStart: a, thetaLength: l } = P, R = r * Math.max(sx, sy, sz); if (!room || n * (TAU / l) < 9 || R > most || own(n * (TAU / l), R)) return g; const n2 = up(n, R, 2.4, l / TAU), key = `o${r},${a},${l},`, make = (i) => () => new THREE.CircleGeometry(r, i, a, l);
      return n2 !== n && same(g, keep(key + n, make(n))) ? keep(key + n2, make(n2)) : g;
    }
    case 'RingGeometry': {
      const { innerRadius: q, outerRadius: r, thetaSegments: n, phiSegments: k, thetaStart: a, thetaLength: l } = P, R = r * Math.max(sx, sy, sz); if (!room || n * (TAU / l) < 9 || R > most || own(n * (TAU / l), R)) return g; const n2 = up(n, R, 2.4, l / TAU), key = `r${q},${r},${k},${a},${l},`, make = (i) => () => new THREE.RingGeometry(q, r, i, k, a, l);
      return n2 !== n && same(g, keep(key + n, make(n))) ? keep(key + n2, make(n2)) : g;
    }
    case 'ShapeGeometry': {
      const list = [P.shapes].flat(), was = P.curveSegments || 12; if (!room || !list.some(bends)) return g; const k = finerCurve(list, was, Math.max(sx, sy), sagOf); return k === was || !same(g, new THREE.ShapeGeometry(P.shapes, was)) ? g : new THREE.ShapeGeometry(P.shapes, k);
    }
    case 'CapsuleGeometry': {
      const { radius: r, length: h, capSegments: c, radialSegments: n } = P; if (!room || n < 7 || r * all > most) return g; const n2 = up(n, r * all), c2 = Math.max(c, Math.min(Math.ceil(c * 2.4), Math.ceil(n2 / 4))), make = (i, j) => () => new THREE.CapsuleGeometry(r, h, i, j), key = `k${r},${h},`;
      return (n2 !== n || c2 !== c) && same(g, keep(key + c + ',' + n, make(c, n))) ? keep(key + c2 + ',' + n2, make(c2, n2)) : g;
    }
    default: return g;
  }
}

// The same for a shape that has been moved, turned or stretched since it was made: how is worked out from its corners.
const AS_MADE = {
  SphereGeometry: (P) => new THREE.SphereGeometry(P.radius, P.widthSegments, P.heightSegments, P.phiStart, P.phiLength, P.thetaStart, P.thetaLength), LatheGeometry: (P) => new THREE.LatheGeometry(P.points, P.segments, P.phiStart, P.phiLength), TorusGeometry: (P) => new THREE.TorusGeometry(P.radius, P.tube, P.radialSegments, P.tubularSegments, P.arc),
  CylinderGeometry: (P) => new THREE.CylinderGeometry(P.radiusTop, P.radiusBottom, P.height, P.radialSegments, P.heightSegments, P.openEnded, P.thetaStart, P.thetaLength), ConeGeometry: (P) => new THREE.ConeGeometry(P.radius, P.height, P.radialSegments, P.heightSegments, P.openEnded, P.thetaStart, P.thetaLength), CapsuleGeometry: (P) => new THREE.CapsuleGeometry(P.radius, P.length, P.capSegments, P.radialSegments),
};
export function finerMoved(g, level, scale = 1) {
  const make = g.parameters && AS_MADE[g.type]; if (!make) return g; const was = make(g.parameters), p = was.attributes.position, q = g.attributes.position, N = p.count; if (q.count !== N) return g;
  const at = (a, i) => new THREE.Vector3().fromBufferAttribute(a, i), o = at(p, 0), pick = (far) => { let best = 0, d = -1; for (let i = 0; i < N; i++) { const e = far(at(p, i).sub(o)); if (e > d) { d = e; best = i; } } return best; };
  const a = pick((v) => v.lengthSq()), A = at(p, a).sub(o), b = pick((v) => v.cross(A).lengthSq()), B = at(p, b).sub(o), n = A.clone().cross(B), c = pick((v) => Math.abs(v.dot(n))), C = at(p, c).sub(o), from = new THREE.Matrix4().makeBasis(A, B, C); if (Math.abs(from.determinant()) < 1e-12) return g;
  const O = at(q, 0), m = new THREE.Matrix4().makeBasis(at(q, a).sub(O), at(q, b).sub(O), at(q, c).sub(O)).multiply(from.invert()), off = O.clone().sub(o.clone().applyMatrix4(m)); m.setPosition(off); const near = Math.max(1e-4, A.length() * 1e-3); for (let i = 0; i < N; i++) if (at(p, i).applyMatrix4(m).distanceTo(at(q, i)) > near) return g; /* (it has been bent) */
  const out = finer(was, new THREE.Matrix4().makeScale(scale, scale, scale).multiply(m), level); if (out === was) return g; const h = out.clone().applyMatrix4(m); g.dispose(); return h;
}

// The other way round, for what is only seen from far away: with as few sides as will still show what it is.
export function coarser(g) {
  const P = g.parameters; if (!P) return g; const n = (v, most) => Math.min(v, most), as = (h) => (h.attributes.position.count >= g.attributes.position.count ? g : h);
  switch (g.type) {
    case 'CylinderGeometry': case 'ConeGeometry': { const a = P.radiusTop ?? 0, b = P.radiusBottom ?? P.radius, R = Math.max(a, b), s = P.radialSegments; if (s < 7 || !same(g, new THREE.CylinderGeometry(a, b, P.height, s, P.heightSegments, P.openEnded, P.thetaStart, P.thetaLength))) return g; return as(new THREE.CylinderGeometry(a, b, P.height, n(s, R < 0.06 ? 5 : R < 0.3 ? 8 : 14), 1, P.openEnded || R < 0.03, P.thetaStart, P.thetaLength)); }
    case 'SphereGeometry': { const { radius: r, widthSegments: w, heightSegments: h, phiStart: a, phiLength: b, thetaStart: c, thetaLength: d } = P; if (w < 9 || !same(g, new THREE.SphereGeometry(r, w, h, a, b, c, d))) return g; return as(new THREE.SphereGeometry(r, n(w, r < 0.12 ? 7 : 10), n(h, r < 0.12 ? 5 : 7), a, b, c, d)); }
    case 'LatheGeometry': { const { points, segments: s, phiStart: a, phiLength: l } = P; if (s < 9 || !same(g, new THREE.LatheGeometry(points, s, a, l))) return g; return as(new THREE.LatheGeometry(points.length > 8 ? points.filter((_, i) => i % 2 === 0 || i === points.length - 1) : points, n(s, 10), a, l)); }
    case 'TorusGeometry': { const { radius: R, tube: t, radialSegments: s, tubularSegments: k, arc } = P; if (!same(g, new THREE.TorusGeometry(R, t, s, k, arc))) return g; return as(new THREE.TorusGeometry(R, t, n(s, 4), n(k, R < 0.15 ? 9 : 16), arc)); }
    case 'TubeGeometry': { const { path, tubularSegments: k, radius: r, radialSegments: s, closed } = P; if (!same(g, new THREE.TubeGeometry(path, k, r, s, closed))) return g; return as(new THREE.TubeGeometry(path, Math.max(4, Math.round(k * 0.4)), r, n(s, r < 0.05 ? 4 : 8), closed)); }
    default: return g;
  }
}

// → a Builder that holds something, made with make(b) as finely as it can be without being too much to draw
export function finely(Builder, make, levels = FINE) {
  if (isPlain()) levels = levels.slice(1); for (const f of levels) { const b = new Builder(f), was = detail.fine; detail.fine = f; try { make(b); } finally { detail.fine = was; } let n = 0; for (const l of Object.values(b.parts)) for (const g of l) n += g.attributes.position.count / 3; if (!f || n <= MOST) return b; for (const l of Object.values(b.parts)) for (const g of l) g.dispose(); }
}
