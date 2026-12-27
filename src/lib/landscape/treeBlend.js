import { BARE, MOST_GROVES } from './treeLayer';

// The tree blend brush: where two woods meet (or a wood and open land), the
// trees between them become a mixture that runs from the one into the other:
// kinds, thickness, size and variation alike. A map keeps one wood for each
// spot, so what lies in between becomes a few woods of its own.
//
//   createBlend({ trees, was, natural(i), wet(i), soft, history })
//     was      what grew on each spot before this stroke: only that is looked at, so going over a spot twice in one stroke doesn't wash it out
//     natural  the wood nature has on spot i, like a grove (its mix empty where nothing grows)
//     history  covers whose numbers must stay as they are (what can be undone)
//   .at(i, k)  blends spot i, k 0–1 how strongly (the middle of the brush is 1); true when it changed
const MOST = MOST_GROVES - 50, SLOTS = 10, SPOTS = 40, NEAR = 0.18, FAR = 0.5, NOTHING = { mix: [], thick: 0, size: 1, vary: 0.5 };
const TURN = Math.PI * (3 - Math.sqrt(5)), spots = Array.from({ length: SPOTS }, (_, i) => { const r = Math.sqrt((i + 0.5) / SPOTS); return [r, i * TURN, Math.exp(-2 * r * r)]; });
const step = (v, s) => Math.round(v / s) * s, tidy = (v) => Math.round(v * 100) / 100;

const shares = new WeakMap(); // how much of a wood each kind makes up
const sharesOf = (g) => { let s = shares.get(g); if (!s) { s = new Map(); for (const l of g.mix) { const k = l.join('|'); s.set(k, (s.get(k) || 0) + 1 / g.mix.length); } shares.set(g, s); } return s; };
const apart = (a, b) => { // how different two woods look
  if (a.thick < 0.03 && b.thick < 0.03) return 0; const p = sharesOf(a), q = sharesOf(b); let d = 0; for (const [k, v] of p) d += Math.abs(v - (q.get(k) || 0)); for (const [k, v] of q) if (!p.has(k)) d += v;
  return d / 2 + Math.abs(a.thick - b.thick) + Math.abs(a.size - b.size) * 0.4 + Math.abs(a.vary - b.vary) * 0.2 + (a.rows === b.rows && (a.grown ?? 1) === (b.grown ?? 1) ? 0 : 1);
};

// several woods, each with its weight → the wood in between
export function mixWoods(parts) {
  let all = 0, thick = 0, size = 0, vary = 0; const looks = new Map();
  for (const [g, w] of parts) { all += w; const t = w * g.thick; if (!g.mix.length || !t) continue; thick += t; size += t * g.size; vary += t * g.vary; for (const l of g.mix) { const k = l.join('|'), q = looks.get(k); if (q) q[1] += t / g.mix.length; else looks.set(k, [l, t / g.mix.length]); } }
  if (!thick || thick / all < 0.03) return NOTHING;
  const list = [...looks].sort((a, b) => b[1][1] - a[1][1] || (a[0] < b[0] ? -1 : 1)).slice(0, SLOTS).map(([k, [look, w]]) => ({ k, look, w })), sum = list.reduce((n, q) => n + q.w, 0);
  let left = SLOTS; for (const q of list) { q.x = (q.w / sum) * SLOTS; q.n = Math.floor(q.x); left -= q.n; } [...list].sort((a, b) => b.x - b.n - (a.x - a.n)).slice(0, left).forEach((q) => { q.n++; });
  const kept = list.filter((q) => q.n).sort((a, b) => (a.k < b.k ? -1 : 1)), part = (a, b) => (b ? part(b, a % b) : a), by = kept.reduce((n, q) => part(n, q.n), 0);
  return { mix: kept.flatMap((q) => Array.from({ length: q.n / by }, () => q.look)), thick: tidy(Math.max(0.05, step(thick / all, 0.1))), size: tidy(step(size / thick, 0.1)), vary: tidy(step(vary / thick, 0.1)) };
}

export function createBlend({ trees, was, natural, wet, soft = 0.6, history = () => [] }) {
  const { w, h, cover, groves } = trees, before = was || new Uint8Array(w * h), given = new Map(), blend = { reach: 1, full: false };
  const used = new Uint8Array(256); for (const c of [cover, before, ...history()]) if (c) for (let i = 0; i < c.length; i++) used[c[i]] = 1; // the numbers in use: any other may go to a new wood
  let many = 0; for (let k = BARE + 1; k <= MOST_GROVES; k++) many += used[k];
  const wood = (i) => { const v = before[i]; return v === BARE ? NOTHING : (v && groves[v]) || natural(i); };
  const numberOf = (g) => { // one that is there already when it is near enough; the fewer numbers are left, the less it takes (the last 50 are kept for planting)
    const key = JSON.stringify(g); if (given.has(key)) return given.get(key); let n = 0, d = Infinity, fresh = 0;
    for (let k = BARE + 1; k <= MOST_GROVES; k++) { if (!used[k]) { fresh ||= k; continue; } if (!groves[k]) continue; const e = apart(groves[k], g); if (e < d) { d = e; n = k; } }
    if (d > NEAR + (0.25 * many) / MOST_GROVES) { if (fresh && many < MOST) { groves[fresh] = g; used[fresh] = 1; many++; n = fresh; } else { blend.full = true; if (d > FAR) n = 0; } }
    given.set(key, n); return n;
  };
  blend.at = (i, k) => {
    const x = i % w, y = (i - x) / w, reach = Math.max(1.5, blend.reach * (0.25 + 0.75 * soft) * k), own = wood(i), spin = ((x * 73 + y * 151) % 97) / 97 * 6.283, parts = new Map([[own, 0.5]]); if (wet(i)) return false;
    for (const [r, a, weight] of spots) { const u = Math.floor(x + 0.5 + Math.cos(a + spin) * r * reach), v = Math.floor(y + 0.5 + Math.sin(a + spin) * r * reach); if (u < 0 || v < 0 || u >= w || v >= h) continue; const j = v * w + u; if (wet(j)) continue; const g = wood(j); parts.set(g, (parts.get(g) || 0) + weight); }
    let to = before[i];
    if (parts.size > 1) {
      const g = mixWoods(parts);
      if (apart(g, own) > 0.05) { if (apart(g, natural(i)) <= 0.08 && to !== BARE) to = 0; else if (!g.mix.length) to = BARE; else to = numberOf(g) || to; }
    }
    if (cover[i] === to) return false; cover[i] = to; return true;
  };
  return blend;
}
