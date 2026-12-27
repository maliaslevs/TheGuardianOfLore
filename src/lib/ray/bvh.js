// Boxes within boxes round every triangle of a room, so that a ray only has to look at a few of them.
//   pos: nine numbers for each triangle → { nodes: four texels for each pair of boxes, order: the triangles as the boxes hold them (some more than once), deep }
//   a texel pair is a box's low and high corner; the fourth numbers say what is in the two boxes: another pair (above 0), −(first × 8 + how many) triangles, or nothing (0)
// It is all in one function, as it is also sent to a worker as text (see `boxes`).
export function buildBoxes(pos) {
  const T = pos.length / 9, BINS = 14, LEAF = 3, ROOM = Math.floor(T * 1.35) + 64; let N = T, whose = new Uint32Array(ROOM); const lo = new Float32Array(ROOM * 3), hi = new Float32Array(ROOM * 3), mid = new Float32Array(ROOM * 3);
  for (let i = 0; i < T; i++) { whose[i] = i; for (let k = 0; k < 3; k++) { const a = pos[i * 9 + k], b = pos[i * 9 + 3 + k], c = pos[i * 9 + 6 + k]; lo[i * 3 + k] = Math.min(a, b, c); hi[i * 3 + k] = Math.max(a, b, c); mid[i * 3 + k] = (Math.min(a, b, c) + Math.max(a, b, c)) / 2; } }
  // A long slanting triangle fills hardly any of its box, and rays would look at it for nothing: it is given several smaller boxes.
  const spare = (i) => { const p = i * 9, ax = pos[p + 3] - pos[p], ay = pos[p + 4] - pos[p + 1], az = pos[p + 5] - pos[p + 2], bx = pos[p + 6] - pos[p], by = pos[p + 7] - pos[p + 1], bz = pos[p + 8] - pos[p + 2], x = hi[i * 3] - lo[i * 3], y = hi[i * 3 + 1] - lo[i * 3 + 1], z = hi[i * 3 + 2] - lo[i * 3 + 2]; return x * y + y * z + z * x - (Math.abs(ay * bz - az * by) + Math.abs(az * bx - ax * bz) + Math.abs(ax * by - ay * bx)) / 2; };
  { const worst = []; let sum = 0; for (let i = 0; i < T; i++) { const v = spare(i); if (v > 0.004) { worst.push([v, i]); sum += Math.sqrt(v); } }
    const budget = ROOM - T; for (const [v, i] of worst) { let more = Math.min(15, Math.floor((budget * Math.sqrt(v)) / sum)); if (!more || N + more > ROOM) continue;
      let list = [[0, 1, 2].map((k) => [pos[i * 9 + k * 3], pos[i * 9 + k * 3 + 1], pos[i * 9 + k * 3 + 2]])]; const wide = (P) => { let k = 0, w = -1, m = 0; for (let q = 0; q < 3; q++) { let a = Infinity, b = -Infinity; for (const v2 of P) { a = Math.min(a, v2[q]); b = Math.max(b, v2[q]); } if (b - a > w) { w = b - a; k = q; m = (a + b) / 2; } } return [w, k, m]; };
      while (more-- > 0) { let at = 0, W = [-1]; list.forEach((P, j) => { const w = wide(P); if (w[0] > W[0]) { W = w; at = j; } }); const [, k, m] = W, P = list[at], A = [], B = []; P.forEach((a, j) => { const b = P[(j + 1) % P.length]; if (a[k] <= m) A.push(a); if (a[k] >= m) B.push(a); if ((a[k] < m && b[k] > m) || (a[k] > m && b[k] < m)) { const t = (m - a[k]) / (b[k] - a[k]), c = [0, 1, 2].map((q) => a[q] + (b[q] - a[q]) * t); c[k] = m; A.push(c); B.push(c); } }); if (A.length < 3 || B.length < 3) break; list.splice(at, 1, A, B); }
      list.forEach((P, j) => { const r = j ? N++ : i; whose[r] = i; for (let k = 0; k < 3; k++) { let a = Infinity, b = -Infinity; for (const v2 of P) { a = Math.min(a, v2[k]); b = Math.max(b, v2[k]); } lo[r * 3 + k] = a - 1e-5; hi[r * 3 + k] = b + 1e-5; mid[r * 3 + k] = (a + b) / 2; } }); } }
  const order = new Uint32Array(N); for (let i = 0; i < N; i++) order[i] = i;
  let nodes = new Float32Array(Math.max(16, N * 8)), used = 1, deep = 0;
  const bin = new Int32Array(BINS), bl = new Float32Array(BINS * 6), right = new Float32Array(BINS), box = new Float32Array(6), cl = [0, 0, 0], ch = [0, 0, 0];
  const area = (b, o = 0) => { const x = b[o + 3] - b[o], y = b[o + 4] - b[o + 1], z = b[o + 5] - b[o + 2]; return x < 0 ? 0 : x * y + y * z + z * x; };
  const wrap = (from, to, out) => { out.fill(Infinity, 0, 3); out.fill(-Infinity, 3, 6); for (let i = from; i < to; i++) { const t = order[i] * 3; for (let k = 0; k < 3; k++) { if (lo[t + k] < out[k]) out[k] = lo[t + k]; if (hi[t + k] > out[k + 3]) out[k + 3] = hi[t + k]; } } };
  // where to part the triangles from … to: puts them in order and says where the second half begins
  const part = (from, to, depth) => {
    cl.fill(Infinity); ch.fill(-Infinity); for (let i = from; i < to; i++) { const t = order[i] * 3; for (let k = 0; k < 3; k++) { const v = mid[t + k]; if (v < cl[k]) cl[k] = v; if (v > ch[k]) ch[k] = v; } }
    let best = Infinity, axis = -1, cut = 0; const half = (from + to) >> 1;
    if (depth < 24) for (let k = 0; k < 3; k++) {
      const w = ch[k] - cl[k]; if (w < 1e-7) continue; bin.fill(0); for (let b = 0; b < BINS; b++) { bl.fill(Infinity, b * 6, b * 6 + 3); bl.fill(-Infinity, b * 6 + 3, b * 6 + 6); }
      const s = (BINS * 0.99999) / w; for (let i = from; i < to; i++) { const t = order[i] * 3, b = Math.floor((mid[t + k] - cl[k]) * s), o = b * 6; bin[b]++; for (let q = 0; q < 3; q++) { if (lo[t + q] < bl[o + q]) bl[o + q] = lo[t + q]; if (hi[t + q] > bl[o + q + 3]) bl[o + q + 3] = hi[t + q]; } }
      const grow = (b) => { for (let q = 0; q < 3; q++) { if (bl[b * 6 + q] < box[q]) box[q] = bl[b * 6 + q]; if (bl[b * 6 + q + 3] > box[q + 3]) box[q + 3] = bl[b * 6 + q + 3]; } };
      box.fill(Infinity, 0, 3); box.fill(-Infinity, 3, 6); let n = 0; for (let b = BINS - 1; b > 0; b--) { if (bin[b]) grow(b); n += bin[b]; right[b] = n * area(box); }
      box.fill(Infinity, 0, 3); box.fill(-Infinity, 3, 6); n = 0; for (let b = 0; b < BINS - 1; b++) { if (bin[b]) grow(b); n += bin[b]; if (!n || n === to - from) continue; const c = n * area(box) + right[b + 1]; if (c < best) { best = c; axis = k; cut = cl[k] + (b + 1) / s; } }
    }
    if (axis < 0) { const k = ch[0] - cl[0] > ch[1] - cl[1] ? (ch[0] - cl[0] > ch[2] - cl[2] ? 0 : 2) : ch[1] - cl[1] > ch[2] - cl[2] ? 1 : 2, some = order.slice(from, to).sort((a, b) => mid[a * 3 + k] - mid[b * 3 + k]); order.set(some, from); return half; }
    let i = from, j = to - 1; while (i <= j) { if (mid[order[i] * 3 + axis] < cut) i++; else { const t = order[i]; order[i] = order[j]; order[j] = t; j--; } } return i === from || i === to ? half : i;
  };
  const child = new Float32Array(6), todo = [[0, 0, N, 1]];
  while (todo.length) {
    const [at, from, to, depth] = todo.pop(); if (depth > deep) deep = depth; const cut = to - from > 1 ? part(from, to, depth) : to;
    for (let c = 0; c < 2; c++) {
      const a = c ? cut : from, b = c ? to : cut, n = b - a, o = at * 16 + c * 8; let what;
      if (n > 0) wrap(a, b, child); else { child.fill(1e9, 0, 3); child.fill(-1e9, 3, 6); }
      if (n <= LEAF) what = -(a * 8 + Math.max(0, n)); else { what = used++; if ((what + 1) * 16 > nodes.length) { const more = new Float32Array(nodes.length * 1.5 + 16); more.set(nodes); nodes = more; } todo.push([what, a, b, depth + 1]); }
      if (n <= 0) what = 0; nodes[o] = child[0]; nodes[o + 1] = child[1]; nodes[o + 2] = child[2]; nodes[o + 3] = what; nodes[o + 4] = child[3]; nodes[o + 5] = child[4]; nodes[o + 6] = child[5]; nodes[o + 7] = 0;
    }
  }
  for (let i = 0; i < N; i++) order[i] = whose[order[i]]; return { nodes: nodes.slice(0, used * 16), order, deep };
}

// How much of the sky is seen from a room, 0 to 1: a greenhouse has far more of it than a study, and eyes get used to that.
//   seen: for each triangle, whether it can be seen (and so hides the sky) · eye: somewhere in the room · (sent to the worker too)
export function skySeen({ nodes, order }, pos, seen, eye) {
  let seed = 7, sky = 0, all = 0; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, st = new Int32Array(64), at = [...eye];
  const far = (o, d) => { let t = Infinity, n = 0; st[n++] = 0; let first = true; while (n) { const w = st[--n]; if (w > 0 || first) { first = false; for (let c = 0; c < 2; c++) { const q = w * 16 + c * 8, in2 = nodes[q + 3]; if (!in2) continue; let a = 0, z = t; for (let k = 0; k < 3; k++) { const x = (nodes[q + k] - o[k]) / d[k], y = (nodes[q + 4 + k] - o[k]) / d[k]; a = Math.max(a, Math.min(x, y)); z = Math.min(z, Math.max(x, y)); } if (a <= z) st[n++] = in2; } continue; }
    const v = -w, f = v >> 3, m = v & 7; for (let i = f; i < f + m; i++) { const T = order[i]; if (!seen[T]) continue; const p = T * 9, ax = pos[p + 3] - pos[p], ay = pos[p + 4] - pos[p + 1], az = pos[p + 5] - pos[p + 2], bx = pos[p + 6] - pos[p], by = pos[p + 7] - pos[p + 1], bz = pos[p + 8] - pos[p + 2], hx = d[1] * bz - d[2] * by, hy = d[2] * bx - d[0] * bz, hz = d[0] * by - d[1] * bx, det = ax * hx + ay * hy + az * hz; if (Math.abs(det) < 1e-14) continue; const sx = o[0] - pos[p], sy = o[1] - pos[p + 1], sz = o[2] - pos[p + 2], u = (sx * hx + sy * hy + sz * hz) / det; if (u < 0 || u > 1) continue; const qx = sy * az - sz * ay, qy = sz * ax - sx * az, qz = sx * ay - sy * ax, r = (d[0] * qx + d[1] * qy + d[2] * qz) / det; if (r < 0 || u + r > 1) continue; const g = (bx * qx + by * qy + bz * qz) / det; if (g > 0.001 && g < t) t = g; } } return t; };
  const any = (low) => { for (;;) { const d = [rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1], l = Math.hypot(...d); if (l > 1 || l < 0.05) continue; const v = d.map((x) => x / l || 1e-6); if (v[1] > low) return v; } };
  for (let i = 0; i < 10; i++) { for (let k = 0; k < 90; k++) { all++; if (far(at, any(-0.15)) === Infinity) sky++; } for (let k = 0; k < 6; k++) { const d = any(-1), t = Math.min(6, far(eye, d)); if (t > 0.8) { for (let q = 0; q < 3; q++) at[q] = eye[q] + d[q] * t * 0.6; break; } } }
  return sky / all;
}

// the same, beside the page so that nothing stutters; where that isn't allowed, on it
let worker = null, broken = typeof Worker === 'undefined', turn = 0; const waiting = new Map();
export function boxes(pos, seen, eye) {
  if (!broken && !worker) {
    try {
      const url = URL.createObjectURL(new Blob([`const build=${buildBoxes.toString()},sky=${skySeen.toString()};onmessage=(e)=>{const r=build(e.data.pos);r.sky=sky(r,e.data.pos,e.data.seen,e.data.eye);postMessage({id:e.data.id,r,pos:e.data.pos},[r.nodes.buffer,r.order.buffer,e.data.pos.buffer]);}`], { type: 'text/javascript' }));
      worker = new Worker(url); worker.onmessage = (e) => { const w = waiting.get(e.data.id); waiting.delete(e.data.id); w?.({ ...e.data.r, pos: e.data.pos }); };
      worker.onerror = (e) => { e.preventDefault?.(); broken = true; worker = null; for (const [, w] of waiting) w(null); waiting.clear(); };
    } catch { broken = true; worker = null; }
  }
  if (broken) { const r = buildBoxes(pos); return Promise.resolve({ ...r, sky: skySeen(r, pos, seen, eye), pos }); }
  const id = ++turn; return new Promise((done) => { waiting.set(id, done); worker.postMessage({ id, pos, seen, eye }, [pos.buffer]); }); // (null: ask again)
}
