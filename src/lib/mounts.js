// Things that hang on a piece of furniture (a chimney, a cupboard, a column) and not on a wall. On a floorplan they
// remember it as
//   d3.on: { i: its id, q: [u, v] where they touch it, from its middle and as it is turned, z: how far their own
//            middle is from there, a: which way they face from it, w, h: its size then, x, y: where they were then, l: how high its floor was }
// in squares and degrees, so they go with it when it is moved, turned or made bigger on the plan.
const r3 = (n) => Math.round(n * 1000) / 1000, DEG = Math.PI / 180, turn = (n) => ((Math.round(n * 10) / 10) % 360 + 360) % 360, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const into = (H, x, y) => { const a = (H.rot || 0) * DEG, dx = x - H.x, dy = y - H.y; return [dx * Math.cos(a) + dy * Math.sin(a), -dx * Math.sin(a) + dy * Math.cos(a)]; };
const outOf = (H, u, v) => { const a = (H.rot || 0) * DEG; return [H.x + u * Math.cos(a) - v * Math.sin(a), H.y + u * Math.sin(a) + v * Math.cos(a)]; };

// how a thing at `it` hangs on H; touch: the place on the plan where they meet
export const mountOn = (it, H, touch, level = 0) => ({ i: H.id, q: into(H, ...touch).map(r3), z: r3(Math.hypot(it.x - touch[0], it.y - touch[1])), a: turn((it.rot || 0) - (H.rot || 0)), w: H.w || 1, h: H.h || 1, x: it.x, y: it.y, ...(level ? { l: r3(level) } : {}) });

// Where it hangs now: { H, x, y, rot, touch }, or null when what it hung on has gone, or it was moved away from it on the plan
export function mountedAt(it, items) {
  const on = it.d3?.on, H = on && items.find((q) => q.id === on.i && q !== it); if (!H || !Array.isArray(on.q)) return null;
  const w = H.w || 1, h = H.h || 1, a = on.a * DEG, face = [-Math.sin(a), Math.cos(a)], side = [Math.cos(a), Math.sin(a)]; let [u, v] = [(on.q[0] * w) / on.w, (on.q[1] * h) / on.h];
  const mine = into(H, it.x, it.y), near = (p, q, e) => Math.abs(p[0] - q[0]) < e && Math.abs(p[1] - q[1]) < e, stayed = near([it.x, it.y], [on.x, on.y], 0.003), along = near(mine, [u + face[0] * on.z, v + face[1] * on.z], 0.01);
  if (!stayed && !along) { // it was moved itself: along what it hangs on, or off it
    if (Math.abs(mine[0]) > w / 2 + on.z + 0.3 || Math.abs(mine[1]) > h / 2 + on.z + 0.3) return null;
    const d = (mine[0] - u) * side[0] + (mine[1] - v) * side[1]; u = clamp(u + side[0] * d, -w / 2, w / 2); v = clamp(v + side[1] * d, -h / 2, h / 2);
  }
  const touch = outOf(H, u, v), [x, y] = outOf(H, u + face[0] * on.z, v + face[1] * on.z); return { H, x: r3(x), y: r3(y), rot: turn((H.rot || 0) + on.a), touch };
}
// After things have been moved on the plan: what hangs on them goes along. Changes the items themselves.
export function followMounts(items) {
  for (const it of items || []) { if (!it.d3?.on) continue; const m = mountedAt(it, items); if (!m) { if (!items.some((q) => q.id === it.d3.on.i)) { const { on: _, ...d3 } = it.d3; it.d3 = d3; } continue; } if (Math.abs(m.x - it.x) + Math.abs(m.y - it.y) + Math.abs(m.rot - turn(it.rot || 0)) < 0.004) continue; it.x = m.x; it.y = m.y; it.rot = m.rot; it.d3 = { ...it.d3, on: { ...mountOn(it, m.H, m.touch, it.d3.on.l) } }; }
}
