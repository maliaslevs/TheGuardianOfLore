import { fenceHigh, fenceParts, isFence } from './fences';

// Where a fence or railing meets a wall it stops at the wall's face. Run on to the middle of the wall, its last post
// would come out on the other side, in somebody else's room.
const IN = 0.05; // how far its end goes into the wall, so that nothing shows between them

// how far the end of a fence reaches past where it is measured from: half a post, or half its depth (see `reach` in room/fenceMesh.js)
const over = (style, at) => Math.max(0, ...fenceParts(style, 3, fenceHigh(style, at), { coarse: true, at }).map((p) => (p.t === 'box' ? p.w / 2 - p.u : p.t === 'post' ? Math.max(p.r, p.r1) - p.u : p.t === 'ball' ? p.r - p.u : (p.t === 'run' || p.t === 'hedge') && p.u0 < 1e-3 ? p.d / 2 : 0)));

//   w: the fence · sm: points along it from w.a to w.b, [[x, y]…] · walls: those of its floor
//   half(o, left): metres from the middle of wall o to its face, on the left of the way it runs from its corner here, or on the right · way(o, node): which way it sets off from there, [x, y]
// → [metres to leave out at w.a, and at w.b]
export function fenceEnds(w, sm, walls, { at, half, way, len }) {
  let own = null; const end = (node, p, q) => {
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, d = [(q[0] - p[0]) / l, (q[1] - p[1]) / l]; let far = -1;
    for (const o of walls) {
      if (o === w || (o.a !== node && o.b !== node) || isFence(o.style) || o.style?.dash === 'none') continue; const e = way(o, node); if (!e) continue;
      const cos = d[0] * e[0] + d[1] * e[1], sin = e[0] * d[1] - e[1] * d[0], h = half(o, sin > 0); if (cos > 0.97) continue; // (nearly on top of each other)
      far = Math.max(far, cos > 0 ? Math.min(h * 3, h / Math.max(0.05, Math.abs(sin))) : h * Math.abs(sin));
    }
    return far < 0 ? 0 : far + Math.max(0, (own ??= over(w.style, at)) - IN);
  };
  const n = sm.length - 1, a = end(w.a, sm[0], sm[1]), b = end(w.b, sm[n], sm[n - 1]), k = a + b ? Math.max(0, Math.min(1, (len - Math.min(0.3, len / 2)) / (a + b))) : 0; return [a * k, b * k]; // (a very short one keeps some of its length)
}
// its gates, counted from where it now begins
export const gapsFrom = (gaps, a, len) => gaps.map((g) => ({ ...g, u0: Math.max(0, g.u0 - a), u1: Math.min(len, g.u1 - a) })).filter((g) => g.u1 - g.u0 > 0.05);
