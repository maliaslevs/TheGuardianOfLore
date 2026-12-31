import { useRef, useState } from 'react';
import { ROUNDED, onRoad, roadBends } from '@/lib/roadPath';
import { boxPool, drawPool, movePool, newPool, poolAt, poolBox, poolPath, ringOf } from '@/lib/pools';

// Drawing pools on a floorplan, and changing the chosen one with the mouse.
//   floor() · change(fn): see FloorplanCanvas · view: its view, c dots to a square · step(p): the nearest spot of the grid · near(sel): the pool chosen · newId()
export function usePoolTool({ floor, change, redraw, sel, setSel, view, step, metres, newId }) {
  const [kind, setKind] = useState('pool'), [shape, setShape] = useState('free'), [curve, setCurve] = useState(ROUNDED), line = useRef(null), grab = useRef(null);
  const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) * view.current.c, chosen = () => (sel?.kind === 'pool' ? (floor().pools || []).find((p) => p.id === sel.id) : null);
  const middles = (p) => { const r = roadBends(ringOf(p)); return p.pts.map((q, i) => (r.out ? onRoad(r, i, 0.5) : [(q[0] + r.pts[i + 1][0]) / 2, (q[1] + r.pts[i + 1][1]) / 2])); };
  const cancel = () => { if (!line.current) return false; line.current = null; redraw(); return true; };
  const add = (pts) => { const p = newPool(newId(), kind, pts); change((pl, f) => { f.pools = [...(f.pools || []), p]; }, { tidy: false }); setSel({ kind: 'pool', id: p.id }); };
  const finish = () => { const l = line.current; if (!l) return false; line.current = null; if (l.pts.length > 2) add(l.pts.map(([x, y]) => [x, y, curve])); else redraw(); return true; };
  // the chosen one's points, and the "+" between them
  const onPoint = (p) => {
    const q = chosen(); if (!q) return false; const i = q.pts.findIndex((a) => far(a, p) < 9); if (i >= 0) { setSel({ ...sel, pt: i }); grab.current = { kind: 'point', id: q.id, i, moved: false }; return true; }
    const m = middles(q).findIndex((a) => far(a, p) < 8); if (m < 0) return false; const at = middles(q)[m]; q.pts = [...q.pts.slice(0, m + 1), [at[0], at[1], q.pts[m][2] ?? ROUNDED], ...q.pts.slice(m + 1)]; setSel({ ...sel, pt: m + 1 }); grab.current = { kind: 'point', id: q.id, i: m + 1, moved: true }; redraw(); return true;
  };
  const hold = (q, p) => { if (sel?.kind !== 'pool' || sel.id !== q.id) setSel({ kind: 'pool', id: q.id }); const [a, b] = poolBox(q); grab.current = { kind: 'move', id: q.id, from: p, at: [a, b], done: [0, 0], moved: false }; };
  return {
    kind, setKind, shape, setShape: (s) => { cancel(); setShape(s); }, curve, setCurve, cancel, finish, drawing: () => !!line.current, busy: () => !!grab.current,
    grabPoint: onPoint, take(p) { const q = poolAt(floor(), p); if (q) hold(q, p); return !!q; }, shift(dx, dy) { if (line.current) line.current.pts = line.current.pts.map(([x, y]) => [x + dx, y + dy]); },
    down(p, e) { // with the tool in hand
      const at = e.altKey ? p : step(p); if (line.current) { const l = line.current; if (l.pts.length > 2 && far(l.pts[0], p) < 11) { finish(); return; } if (far(l.pts[l.pts.length - 1], at) > 2) l.pts.push(at); l.live = at; redraw(); return; }
      if (onPoint(p)) return; const q = poolAt(floor(), p); if (q) { hold(q, p); return; }
      if (shape === 'free') { setSel(null); line.current = { pts: [at], live: at }; redraw(); } else { setSel(null); grab.current = { kind: 'box', a: at, b: at }; }
    },
    move(p, e) {
      const g = grab.current, at = e.altKey ? p : step(p); if (!g) { if (line.current) { line.current.live = at; redraw(); return true; } return false; }
      if (g.kind === 'box') { g.b = at; redraw(); return true; } const q = (floor().pools || []).find((x) => x.id === g.id); if (!q) { grab.current = null; return true; }
      if (g.kind === 'point') { const was = q.pts[g.i]; if (was[0] !== at[0] || was[1] !== at[1]) { g.moved = true; q.pts = q.pts.map((a, i) => (i === g.i ? [at[0], at[1], ...a.slice(2)] : a)); } }
      else { const raw = [p[0] - g.from[0], p[1] - g.from[1]]; if (!g.moved && Math.hypot(...raw) * view.current.c < 4) return true; const to = e.altKey ? raw : step(raw), dx = to[0] - g.done[0], dy = to[1] - g.done[1]; if (dx || dy) { movePool(q, dx, dy); g.done = to; g.moved = true; } }
      redraw(); return true;
    },
    up() { const g = grab.current; grab.current = null; if (!g) return false; if (g.kind === 'box') { if (Math.abs(g.a[0] - g.b[0]) > 0.4 && Math.abs(g.a[1] - g.b[1]) > 0.4) add(boxPool(g.a, g.b, shape === 'oval')); else redraw(); } else if (g.moved) change(() => {}, { tidy: false }); else redraw(); return true; },
    dropPoint() { const q = chosen(); if (!q || sel.pt === undefined || q.pts.length < 4) return false; change((pl, f) => { const x = f.pools.find((y) => y.id === q.id); x.pts = x.pts.filter((_, i) => i !== sel.pt); }, { tidy: false }); setSel({ kind: 'pool', id: q.id }); return true; },
    draw(ctx, c) {
      const dot = (x, y, r, fill, stroke) => { ctx.beginPath(); ctx.arc(x * c, y * c, r, 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = stroke; ctx.lineWidth = 1.6; ctx.stroke(); }, blue = '#3f8fef', q = chosen(); ctx.save();
      if (q) { ctx.strokeStyle = blue; ctx.lineWidth = 2; ctx.setLineDash([6, 4]); ctx.stroke(poolPath(q, c)); ctx.setLineDash([]); for (const [x, y] of middles(q)) { dot(x, y, 5, '#fff', blue); ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(x * c - 2.6, y * c); ctx.lineTo(x * c + 2.6, y * c); ctx.moveTo(x * c, y * c - 2.6); ctx.lineTo(x * c, y * c + 2.6); ctx.stroke(); } q.pts.forEach(([x, y], i) => dot(x, y, 5.5, i === sel.pt ? blue : '#fff', i === sel.pt ? '#fff' : '#2d2722')); }
      const g = grab.current, l = line.current, seen = g?.kind === 'box' && far(g.a, g.b) > 6 ? boxPool(g.a, g.b, shape === 'oval') : l ? [...l.pts, ...(far(l.pts[l.pts.length - 1], l.live) > 2 ? [l.live] : [])].map(([x, y]) => [x, y, curve]) : null;
      if (seen) { if (seen.length > 2) { ctx.globalAlpha = 0.75; drawPool(ctx, newPool('new', kind, seen), c, metres()); ctx.globalAlpha = 1; } else if (seen.length > 1) { ctx.strokeStyle = blue; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(seen[0][0] * c, seen[0][1] * c); ctx.lineTo(seen[1][0] * c, seen[1][1] * c); ctx.stroke(); } if (l) l.pts.forEach(([x, y], i) => dot(x, y, i ? 4 : 6, i ? '#fff' : blue, i ? blue : '#fff')); }
      ctx.restore();
    },
  };
}
