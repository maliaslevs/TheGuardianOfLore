import { fenceHigh } from '@/lib/fences';
import * as THREE from 'three';
import { ARCHED_HOMES, DOOR_PAINT, doorHue, doorParts, openingShape } from '@/lib/doors';
import { Builder } from './builder';
import { bandOf, freeSpot, isWindow, openingBase, openingHeights, openingKind, pinned, clearAt, suitTo, wallSamples, copyOpening, openingLike } from '@/lib/floorplan';

// Putting doors and windows into the walls of a floorplan's room by pointing at
// them, and sliding them along; a window can go up and down its wall as well. It only says what was done: the plan is changed
// by whoever listens, and the room is built again from it.
//   room: the engine's · get() → { kind: what is being put in, copy: or one to put in again (see copyOpening), pick: the chosen one's id }
//   on: { over(state), choose({ wall, id } | null), place({ wall, s, lo, hi }), move({ wall, id, s, lo, hi }), remove(), copy(), full() }   s: squares along the plan's wall · lo, hi: metres, if it isn't at its usual height
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), STEP = 0.05;

// A door, archway or window by itself, as it will be: its middle at x = 0, its foot at y = 0. → the builder with its parts, in the paints of DOOR_PAINT and 'dim'
//   o: the opening · wide, lo, hi: metres · home: the kind of building · rev: seen from the other end of its wall
export function openingShapes(o, { wide, lo, hi, home = '', rev = false }) {
  const b = new Builder(), g = openingShape(o.kind, { u1: wide, lo, hi, arched: ARCHED_HOMES.has(home), home, o, rev }), P = (a, y, z) => [a - wide / 2, y - lo, z], turn = (m, a, e, w, d, z) => { const x = e[0] - a[0], y = e[1] - a[1], l = Math.hypot(x, y); if (l > 0.004) b.add(m, new THREE.BoxGeometry(l, w, d), { p: P((a[0] + e[0]) / 2, (a[1] + e[1]) / 2, z), r: [0, 0, Math.atan2(y, x)] }); };
  const fill = (m, z) => { const s = new THREE.Shape(g.line.map(([a, y]) => new THREE.Vector2(a - wide / 2, y - lo))); b.add(m, new THREE.ShapeGeometry(s), { p: [0, 0, z] }); };
  const base = openingBase(o.kind);
  if (isWindow(o.kind)) { fill('glass', 0); g.line.forEach((p, i) => turn('door', p, g.line[(i + 1) % g.line.length], 0.07, 0.05, 0.02)); const m = wide / 2, c = (lo + hi) / 2, half = g.line.filter(([, y]) => Math.abs(y - c) < (hi - lo) * 0.2), w = half.length ? Math.max(...half.map(([a]) => Math.abs(a - m))) : m; if (base === 'window') { turn('door', [m, g.bot(m)], [m, g.top(m)], 0.035, 0.03, 0.015); turn('door', [m - w, c], [m + w, c], 0.035, 0.03, 0.015); } }
  else if (base === 'arch' || base === 'secret') fill('dim', 0);
  else { if (g.v.see) fill('dim', -0.01); for (const p of doorParts({ ...g, far: false }, { planky: !['manor', 'temple', 'other'].includes(home) })) { if (p.t === 'fill') fill(p.m, 0); else if (p.t === 'pane') b.add(p.m, new THREE.PlaneGeometry(p.u1 - p.u0, p.y1 - p.y0), { p: P((p.u0 + p.u1) / 2, (p.y0 + p.y1) / 2, 0) }); else if (p.t === 'bar') turn(p.m, p.a, p.b, p.w, p.d, p.z + 0.01); else if (p.t === 'box') b.add(p.m, new THREE.BoxGeometry(p.w, p.h, p.d), { p: P(p.u, p.y, p.z + 0.01) }); else b.add(p.m, p.t === 'ball' ? new THREE.SphereGeometry(p.r, 8, 6) : p.t === 'disc' ? new THREE.CircleGeometry(p.r, 24) : new THREE.TorusGeometry(p.r, p.w, 6, 20), { p: P(p.u, p.y, p.z + 0.01) }); } }
  if (base !== 'secret') for (let i = 1; i < g.line.length; i++) turn('door', g.line[i - 1], g.line[i], 0.08, 0.07, 0.01);
  return b;
}

export function createOpeningTool({ room, get, on }) {
  const S = room.ship.measured, { M } = S, walls = S.loops.flatMap((l) => l.walls), tall = S.tall;
  const group = new THREE.Group(), box = new THREE.BoxGeometry(1, 1, 1), edges = new THREE.EdgesGeometry(box), made = [];
  const ghost = (colour, opacity) => {
    const fill = new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity, depthTest: false, toneMapped: false }), line = new THREE.LineBasicMaterial({ color: colour, transparent: true, depthTest: false, toneMapped: false });
    const g = new THREE.Group(), a = new THREE.Mesh(box, fill), b = new THREE.LineSegments(edges, line); a.renderOrder = 8; b.renderOrder = 9; g.add(a, b); g.visible = false; group.add(g); made.push(fill, line); return g;
  };
  const near = ghost('#5cc8ff', 0.28), mine = ghost('#ffd24a', 0.07); room.ship.group.add(group);
  // along the wall: metres as this room sees it ↔ squares as the plan has it
  const flip = (wall, u) => (wall.he.from === wall.w.a ? u : wall.len - u), toS = (wall, u) => flip(wall, u) / M, toU = (wall, s) => flip(wall, s * M);
  const highOf = (wall) => (wall.dash === 'fence' ? fenceHigh(wall.w.style, { home: S.type, up: S.floor.level > 0, inner: !!S.roomOf(wall.he.twin?.face)?.open && S.open, roofed: !S.open || S.roofed(S.roomOf(wall.he.twin?.face)) }) + 0.2 : S.open && !S.roofed(S.roomOf(wall.he.twin?.face)) ? 1.9 : S.H);
  const span = (wall, o) => { const [lo, hi] = openingHeights(o, tall), top = wall.dash === 'fence' ? fenceHigh(wall.w.style, { home: S.type, up: S.floor.level > 0, inner: !!S.roomOf(wall.he.twin?.face)?.open && S.open, roofed: !S.open || S.roofed(S.roomOf(wall.he.twin?.face)) }) + 0.2 : Math.min(hi, highOf(wall) - 0.22); return [Math.min(lo, top - 0.2), top]; };
  const show = (g, wall, u, wide, o) => { const [lo, hi] = span(wall, o), [x, z] = wall.at(u, 0), n = wall.normal(u); g.position.set(x, (lo + hi) / 2, z); g.rotation.y = Math.atan2(n[0], n[1]); g.scale.set(wide, hi - lo, wall.h * 2 + 0.1); g.visible = true; };
  const gapOf = (id) => { for (const wall of walls) { const gap = wall.gaps.find((g) => g.o.id === id); if (gap) return { wall, gap }; } return null; };
  const chosen = () => { const f = gapOf(get().pick); if (f) show(mine, f.wall, (f.gap.u0 + f.gap.u1) / 2, f.gap.u1 - f.gap.u0, f.gap.o); else mine.visible = false; };

  // what is about to be put in, drawn on the wall just as it will be
  const paint = Object.fromEntries(Object.entries(DOOR_PAINT).map(([k, c]) => { const m = new THREE.MeshStandardMaterial({ color: c[1], roughness: k === 'iron' || k === 'brass' ? 0.45 : 0.75, metalness: k === 'iron' || k === 'brass' ? 0.6 : 0, side: THREE.DoubleSide, transparent: true, opacity: k === 'glass' ? 0.6 : 0.94, emissive: c[1], emissiveIntensity: 0.18 }); made.push(m); return [k, m]; }));
  let shown = null, shownAs = ''; const unshow = () => { if (shown) { group.remove(shown); shown.traverse((o) => o.geometry?.dispose()); } shown = null; shownAs = ''; };
  const preview = (wall, u, wide, o) => {
    const [lo, hi] = span(wall, o), key = JSON.stringify([o.kind, wide, lo, hi, o.c, o.mc, o.sd, wall.he.from === wall.w.a]); for (const k of ['door', 'iron', 'brass']) { const h = doorHue(o, k) || DOOR_PAINT[k][1]; paint[k].color.set(h); paint[k].emissive.set(h); }
    if (key !== shownAs) {
      unshow(); shownAs = key; shown = openingShapes(o, { wide, lo, hi, home: S.kind, rev: wall.he.from !== wall.w.a }).build(paint); group.add(shown);
    }
    const [x, z] = wall.at(u, wall.h + 0.03), n = wall.normal(u); shown.position.set(x, lo, z); shown.rotation.y = Math.atan2(n[0], n[1]);
  };

  // the wall being pointed at, or where along `only` it is pointed at
  const hit = ({ ray: { origin: o, direction: d } }, only = null) => {
    let best = null;
    for (const wall of only ? [only] : walls) for (const e of wall.segs) {
      const toward = d.x * e.n[0] + d.z * e.n[1]; if (toward > -1e-3) continue;
      const t = ((e.A[0] - o.x) * e.n[0] + (e.A[1] - o.z) * e.n[1]) / toward; if (t <= 0) continue;
      const along = (o.x + d.x * t - e.p[0]) * e.d[0] + (o.z + d.z * t - e.p[1]) * e.d[1], l = e.u1 - e.u0, y = o.y + d.y * t, off = Math.max(0, -along, along - l), u = e.u0 + clamp(along, 0, l);
      if (only) { if (!best || off < best.off) best = { wall, u, y, off }; continue; }
      if (off > 1e-3 || y < 0 || y > highOf(wall) || (best && t >= best.t)) continue;
      const gap = wall.gaps.find((g) => { const [lo, hi] = span(wall, g.o); return u >= g.u0 && u <= g.u1 && y >= lo - 0.05 && y <= hi + 0.05; }); if (wall.dash === 'none' && !gap) continue; // (a wall you can't see isn't in the way)
      best = { t, wall, u, y, gap };
    }
    return best;
  };
  const fit = (wall, u, o) => get().copy && !o.id && o.width * M > wall.len * 0.95 + 1e-6 ? null /* a copy isn't made narrower to fit */ : freeSpot({ ...wall.w, openings: (wall.w.openings || []).map((x) => pinned(x, tall)) }, wallSamples(wall.w, S.ctx.nodes), Math.round((toS(wall, u) * M) / STEP) * (STEP / M), o.width, o.id, bandOf(pinned(o, tall)));
  // a window with its middle this high; near its usual height it keeps to that
  const atHeight = (wall, o, y) => {
    if (!isWindow(o.kind) || wall.dash === 'fence') return o; const { lo: _, hi: __, ...plain } = o, most = highOf(wall) - 0.22, own = openingHeights(plain, tall), [a, b] = openingHeights(o, tall), size = Math.min(b, most) - Math.min(a, Math.min(b, most) - 0.2);
    const usual = o.lo == null || Math.abs(size - (own[1] - own[0])) < 0.02; if (usual && own[1] <= most && Math.abs(y - (own[0] + own[1]) / 2) < 0.15) return plain;
    const lo = clamp(Math.round((y - size / 2) / STEP) * STEP, 0, Math.max(0, most - size)); return { ...plain, lo: Math.round(lo * 100) / 100, hi: Math.round((lo + size) * 100) / 100 };
  };
  const wideOf = (wall, squares) => Math.min(squares * M, wall.len * 0.95), next = () => 1 + Math.floor(Math.random() * 99990); let seed = next(); // (the one shown is the one put in)
  const fresh = (wall, u) => { const { kind, copy } = get(); if (copy) return openingLike(copy, tall, highOf(wall) - 0.22); const own = suitTo(kind, clearAt(wall.w, wallSamples(wall.w, S.ctx.nodes), toS(wall, u), 0.65 / M) * M, highOf(wall), seed); return own ? { kind, ...own, width: own.width / M } : { kind, width: openingKind(kind).width / M }; };

  // what a click would put in here: a copy near the height of the first is level with it
  const wanted = (h) => { const o = fresh(h.wall, h.u); if (get().copy) { const [a, b] = span(h.wall, o); if (Math.abs(h.y - (a + b) / 2) < 0.25) return o; } return atHeight(h.wall, o, h.y); };

  let drag = null;
  const tool = {
    over(ray) {
      const h = hit(ray); near.visible = false; if (!h || h.gap) unshow(); if (!h) { on.over(null); return ''; }
      if (h.gap) { show(near, h.wall, (h.gap.u0 + h.gap.u1) / 2, h.gap.u1 - h.gap.u0, h.gap.o); on.over(h.gap.o); return 'pointer'; }
      const o = wanted(h), s = fit(h.wall, h.u, o); on.over(s === null ? 'full' : 'free'); if (s === null) unshow(); if (s === null) return 'not-allowed'; show(near, h.wall, toU(h.wall, s), wideOf(h.wall, o.width), o); if (openingBase(o.kind) !== 'secret') near.visible = false; preview(h.wall, toU(h.wall, s), wideOf(h.wall, o.width), o); return 'copy';
    },
    down(ray) { const h = hit(ray); if (!h?.gap) return false; near.visible = false; drag = { wall: h.wall, o: h.gap.o, by: (h.gap.u0 + h.gap.u1) / 2 - h.u, up: span(h.wall, h.gap.o).reduce((a, b) => a + b) / 2 - h.y, from: [h.u, h.y], s: null, was: h.gap.o }; on.choose({ wall: h.wall.w.id, id: h.gap.o.id }); return true; },
    move(ray) {
      if (!drag) return; const h = hit(ray, drag.wall); if (!h || (drag.s === null && Math.hypot(h.u - drag.from[0], h.y - drag.from[1]) < 0.04)) return;
      if (Math.abs(h.y - drag.from[1]) > 0.12) drag.free = true; const o = drag.free ? atHeight(drag.wall, drag.was, h.y + drag.up) : drag.was, s = fit(drag.wall, h.u + drag.by, o); if (s === null) return; drag.s = s; drag.o = o; /* sliding it along leaves it as high as it was */ show(mine, drag.wall, toU(drag.wall, s), wideOf(drag.wall, drag.o.width), drag.o);
    },
    up() { const d = drag; drag = null; if (d && d.s !== null) on.move({ wall: d.wall.w.id, id: d.o.id, s: d.s, lo: d.o.lo, hi: d.o.hi }); },
    click(ray) { const h = hit(ray); if (!h) { if (get().pick) on.choose(null); return false; } const o = wanted(h), s = fit(h.wall, h.u, o); if (s === null) on.full(); else { on.place({ wall: h.wall.w.id, s, lo: o.lo, hi: o.hi, ...(get().copy ? { like: o } : o.sd ? { sd: o.sd, width: o.width } : {}) }); seed = next(); } return true; },
    key(e) { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'd' && get().pick && !e.target?.closest?.('textarea, [role="dialog"]')) { on.copy(); return true; } if ((e.key !== 'Delete' && e.key !== 'Backspace') || !get().pick || e.target?.closest?.('input, textarea, select, [role="dialog"]')) return false; on.remove(); return true; },
  };
  room.setTool(tool); chosen();
  const copy = (id) => { const f = gapOf(id); return f && copyOpening(f.gap.o, { tall, most: highOf(f.wall) - 0.22, long: f.wall.len / M }); };
  return { chosen, copy, stop() { room.setTool(null); unshow(); room.ship.group.remove(group); box.dispose(); edges.dispose(); made.forEach((m) => m.dispose()); } };
}
