import { useEffect, useRef } from 'react';
import { base44 } from '@/api/base44Client';
import { parsePlan, readPlan, refreshFloor, serializePlan } from '@/lib/floorplan';

// Keeps a floorplan the same wherever it is open: the 2D plan in Map Studio and
// its rooms in 3D (in this tab, another tab or another device). Saves made here
// are remembered so their echo from the server isn't taken for someone else's.
const sent = new Map(); // map id → { list: plans saved from this tab whose echo hasn't come yet, last: the newest known, past: those it took the place of }
const of = (id) => { if (!sent.has(id)) sent.set(id, { list: [], last: null, past: [] }); return sent.get(id); };
//   before: the plan as it was until now
export const markSent = (id, s, before) => { const q = of(id); for (const p of [before, q.last]) if (p && p !== s && !q.past.includes(p)) q.past.push(p); q.past = q.past.filter((p) => p !== s).slice(-12); q.list.push(s); if (q.list.length > 12) q.list.shift(); q.last = s; };
// (an echo clears itself and those before it, so going back to an earlier plan elsewhere still counts as a change)
const ours = (id, s) => { const q = of(id), i = q.list.indexOf(s); if (i >= 0) { q.list.splice(0, i + 1); return true; } return q.last === s; };
// A plan we have since replaced: news that was slow to arrive (or someone went back to it), so the server has to say which.
const old = (id, s) => of(id).past.includes(s);

// Is this a stored floorplan? (Never let something empty or cut short replace a real one.)
// (a squeezed one has to open too: pieces of two different saves put together don't)
const whole = (s) => { if (typeof s !== 'string' || !s) return false; try { const v = JSON.parse(s); if (v?.kind !== 'floorplan') return false; if (v.z) return !!readPlan(s); return !!v.floors?.length; } catch { return false; } };

// What was chosen on the plan, if it is still on this floor after the plan came in again
export function stillThere(q, fl) {
  if (!q) return null;
  if (q.kind === 'opening') return fl.walls.find((w) => w.id === q.wall)?.openings.some((o) => o.id === q.id) ? q : null;
  const list = { room: fl.rooms, wall: fl.walls, item: fl.items, point: fl.nodes, pool: fl.pools }[q.kind];
  return list?.some((x) => x.id === q.id) ? q : null;
}

// Two people (or two tabs) changed the plan at once: `mine`, with what `theirs` did since `base` put in.
export function mergePlans(base, mine, theirs, type) {
  const [b, m, t] = [base, mine, theirs].map((s) => (typeof s === 'string' ? parsePlan(s, type) : s)), same = (x, y) => JSON.stringify(x) === JSON.stringify(y);
  const pick = (x, y, z) => (same(y, x) ? z : y); // mine, unless I left it alone
  const lists = (x = [], y = [], z = [], join) => { const by = (l) => new Map(l.map((q) => [q.id, q])), B = by(x), Y = by(y), Z = by(z), ids = [...new Set([...y, ...z].map((q) => q.id))]; return ids.map((id) => { const v = [B.get(id), Y.get(id), Z.get(id)]; return join && v.every(Boolean) ? join(...v) : pick(...v); }).filter(Boolean); };
  const bare = ({ walls: _w, at: _a, ...r }) => r; // (which walls close a room in is worked out again)
  const floor = (x, y, z) => { const f = { ...y, name: pick(x.name, y.name, z.name), level: pick(x.level, y.level, z.level), nodes: lists(x.nodes, y.nodes, z.nodes), walls: lists(x.walls, y.walls, z.walls), rooms: lists(x.rooms, y.rooms, z.rooms, (p, q, r) => (same(bare(p), bare(q)) ? { ...q, ...bare(r) } : q)), items: lists(x.items, y.items, z.items), rulers: lists(x.rulers, y.rulers, z.rulers), pools: lists(x.pools, y.pools, z.pools) }, n = new Set(f.nodes.map((q) => q.id)); f.walls = f.walls.filter((w) => n.has(w.a) && n.has(w.b)); return refreshFloor(f, undefined, false); };
  const out = { ...m, floors: lists(b.floors, m.floors, t.floors, floor) }; for (const k of ['cols', 'rows', 'unit', 'unit_label', 'style', 'vehicle', 'outer', 'kit']) out[k] = pick(b[k], m[k], t[k]);
  return out.floors.length ? parsePlan(serializePlan(out), type) : m;
}

// onRemote(canvas_data): the plan was changed somewhere else. Returning false means "not now": it is offered again shortly.
export function usePlanFeed(mapId, onRemote) {
  const cb = useRef(onRemote); cb.current = onRemote;
  useEffect(() => {
    if (!mapId) return undefined; let on = true, timer = 0, asked = 0;
    const offer = (s) => { clearTimeout(timer); if (!on) return; if (cb.current(s) === false) timer = setTimeout(() => offer(s), 400); else of(mapId).last = s; };
    const unsubscribe = base44.entities.WorldMap.subscribe(async (e) => {
      if (e.type !== 'update' || e.id !== mapId) return; const mine = ++asked;
      let s = e.data?.canvas_data, own = whole(s) && ours(mapId, s);
      if (e.data?._oversize || !whole(s) || (!own && old(mapId, s))) { // long fields are left empty in these messages: ask for the plan itself
        const fetch = async () => (await base44.entities.WorldMap.get(mapId).catch(() => null))?.canvas_data;
        s = await fetch(); if (mine !== asked) return;
        // the server may still answer with a plan we have since replaced: ask once more before believing it
        if (whole(s) && !ours(mapId, s) && old(mapId, s)) { await new Promise((go) => setTimeout(go, 1500)); s = await fetch(); if (mine !== asked) return; }
        own = whole(s) && ours(mapId, s); // (a newer message is being looked into)
      }
      if (on && whole(s) && !own) offer(s);
    });
    return () => { on = false; clearTimeout(timer); unsubscribe(); };
  }, [mapId]);
}