import { useEffect, useMemo, useRef, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { toast } from '@/components/ui/use-toast';
import { followed, joinedBy, roundabout } from '@/lib/roadLinks';
import { isArea, isWall, onlyWays } from '@/lib/roadPath';
import { bare, changes, createHistory, unlike } from '@/lib/roadHistory';

const parseList = (s) => { try { const v = s ? JSON.parse(s) : []; return Array.isArray(v) ? v : []; } catch { return []; } };

// Roads and trade routes drawn on one map. Each has an era range
// (founded_era_id / until_era_id), so networks can grow and collapse over history.
export default function useRoads(worldId, mapId, existsIn, eraId) {
  const [roads, setRoads] = useState([]);
  const [routes, setRoutes] = useState([]);
  // What the roads are now, without waiting for the next drawing · before: as they were when something began to be moved
  const now = useRef(roads), before = useRef(null); now.current = roads;
  const nowRoutes = useRef(routes); nowRoutes.current = routes;
  // Every change can be taken back · saved: what the roads and routes were after the last change
  const past = useRef(null), saved = useRef({ roads: [], routes: [] }), coming = useRef(false), [, tell] = useState(0); past.current ||= createHistory();

  const put = (f) => { now.current = f(now.current); setRoads(now.current); };
  const putRoutes = (f) => { nowRoutes.current = f(nowRoutes.current); setRoutes(nowRoutes.current); };
  // what has just changed becomes a step that can be taken back
  const mark = () => { const was = saved.current; saved.current = { roads: now.current, routes: nowRoutes.current }; const step = past.current.add(changes(was.roads, now.current), changes(was.routes, nowRoutes.current)); tell((n) => n + 1); return step; };

  useEffect(() => {
    setRoads([]); setRoutes([]); before.current = null; now.current = []; nowRoutes.current = []; saved.current = { roads: [], routes: [] }; past.current.clear();
    if (!worldId || !mapId) return undefined;
    // each for itself, and until it is there: a map without its roads looks as if they were lost
    let cancelled = false, told = false; const waits = new Set();
    const read = (entity, kind, put) => entity.filter({ world_id: worldId, map_id: mapId }).then((l) => { if (cancelled) return; const more = (made) => [...l, ...made.filter((m) => !l.some((r) => r.id === m.id))]; put(more); saved.current = { ...saved.current, [kind]: more(saved.current[kind]) }; }, (err) => { // (made: drawn meanwhile)
      console.error(err); if (cancelled) return; const t = setTimeout(() => { waits.delete(t); read(entity, kind, put); }, 12000); waits.add(t);
      if (!told) { told = true; toast({ title: 'The roads of this map have not loaded yet', description: 'The server did not answer. They are safe, and it is tried again by itself.' }); }
    });
    read(base44.entities.Road, 'roads', put); read(base44.entities.TradeRoute, 'routes', putRoutes);
    return () => { cancelled = true; waits.forEach(clearTimeout); };
  }, [worldId, mapId]);

  const inEra = (x) => !existsIn || existsIn(x.founded_era_id, x.until_era_id, eraId);
  const eraRoads = useMemo(() => roads.filter((r) => !isWall(r) && inEra(r)), [roads, existsIn, eraId]), eraWalls = useMemo(() => roads.filter((r) => isWall(r) && inEra(r)), [roads, existsIn, eraId]); // (great walls and fences are kept with the roads, but are none)
  const eraWays = useMemo(() => onlyWays(eraRoads), [eraRoads]); // (without the squares between them)
  const eraRoutes = useMemo(() => routes.filter(inEra), [routes, existsIn, eraId]);

  const sameEra = (list) => list.filter(inEra), kin = (r, list) => sameEra(list).filter((q) => isWall(q) === isWall(r));
  const addRoad = async (data) => {
    const rec = await base44.entities.Road.create({
      world_id: worldId, map_id: mapId, style: 'dirt', width: 1,
      ...(eraId ? { founded_era_id: eraId } : {}),
      ...data, points: JSON.stringify(data.points),
    });
    put((prev) => [...prev, rec]);
    const joins = isArea(rec) ? null : moveRoads(joinedBy(kin(rec, now.current), data.points, rec.id)); mark(); await joins; // (the roads it was drawn onto get a point there)
    return rec;
  };
  // Several roads take new points at once, and squares keep to them · changes: [{ id, points }] · trying: only shown for now, not saved yet
  const moveRoads = async (changes, trying = false) => {
    if (!changes.length) return; const was = before.current || now.current, shaped = (list, all) => { const by = new Map(all.map((c) => [c.id, JSON.stringify(c.points)])); return list.map((r) => (by.has(r.id) ? { ...r, points: by.get(r.id) } : r)); };
    const all = [...changes, ...followed(sameEra(was), sameEra(shaped(was, changes))).filter((f) => !changes.some((c) => c.id === f.id))];
    if (trying) before.current = was; else before.current = null; put((prev) => shaped(prev, all)); if (trying) return;
    await Promise.all(all.map((c) => base44.entities.Road.update(c.id, { points: JSON.stringify(c.points) })));
  };
  const updateRoad = async (id, patch, trying = false, others = []) => { // others: the roads joined to it that move along, [{ id, points }]
    const { points, ...rest } = patch, any = Object.keys(rest).length > 0; if (any) put((prev) => prev.map((r) => (r.id === id ? { ...r, ...rest } : r)));
    const r = points && now.current.find((q) => q.id === id), joins = r && !trying && !isArea(r) ? joinedBy(kin(r, now.current).filter((q) => !others.some((o) => o.id === q.id)), points, id) : [];
    const saves = []; if (any && !trying) saves.push(base44.entities.Road.update(id, rest)); if (points) saves.push(moveRoads([{ id, points }, ...others, ...joins], trying)); if (!trying) mark(); await Promise.all(saves);
  };
  // A roundabout, `r` map units from its middle to its road: the roads that met there now end on it → its road
  const addRoundabout = async (c, r, look = {}) => {
    const all = sameEra(now.current), { ring, changed, made } = roundabout(all, c, r), old = new Map(all.map((q) => [q.id, q])), cut = new Set([...changed, ...made].map((q) => q.id || q.from));
    const widest = Math.max(1, ...[...cut].map((k) => old.get(k)?.width || 1)), road = await base44.entities.Road.create({ world_id: worldId, map_id: mapId, style: 'paved', width: widest, ...(eraId ? { founded_era_id: eraId } : {}), ...look, points: JSON.stringify(ring) });
    const pieces = []; for (const m of made) { const { id: _i, created_date: _c, updated_date: _u, created_by: _b, ...own } = old.get(m.from); pieces.push([m.from, await base44.entities.Road.create({ ...own, points: JSON.stringify(m.points) })]); }
    before.current = null; put((prev) => [...prev, road, ...pieces.map(([, q]) => q)]); const saves = [moveRoads(changed)];
    for (const t of nowRoutes.current) { const ids = parseList(t.road_ids); if (!ids.some((k) => cut.has(k))) continue; const next = [...new Set([...ids.flatMap((k) => [k, ...pieces.filter(([f]) => f === k).map(([, q]) => q.id)]), road.id])]; saves.push(sendRoute(t.id, { road_ids: next })); } // (goods still find their way through)
    const step = mark(); await Promise.all(saves);
    const undo = async () => { if (!coming.current && past.current.drop(step)) walk(-1, step); };
    return { road, joined: cut.size, undo };
  };
  const deleteRoad = async (id) => {
    put((prev) => prev.filter((r) => r.id !== id));
    const saves = [base44.entities.Road.delete(id)];
    // routes that used it no longer do
    for (const t of nowRoutes.current) {
      const ids = parseList(t.road_ids);
      if (ids.includes(id)) saves.push(sendRoute(t.id, { road_ids: ids.filter((x) => x !== id) }));
    }
    mark(); await Promise.all(saves);
  };

  const addRoute = async (data) => {
    const rec = await base44.entities.TradeRoute.create({
      world_id: worldId, map_id: mapId, color: '#f59e0b',
      ...(eraId ? { founded_era_id: eraId } : {}),
      ...data,
      road_ids: JSON.stringify(data.road_ids || []), goods: JSON.stringify(data.goods || []),
    });
    putRoutes((prev) => [...prev, rec]); mark();
    return rec;
  };
  const updateRoute = async (id, patch) => { const save = sendRoute(id, patch); mark(); await save; };
  const sendRoute = (id, patch) => {
    const p = { ...patch };
    if (Array.isArray(p.road_ids)) p.road_ids = JSON.stringify(p.road_ids);
    if (Array.isArray(p.goods)) p.goods = JSON.stringify(p.goods);
    putRoutes((prev) => prev.map((r) => (r.id === id ? { ...r, ...p } : r)));
    return base44.entities.TradeRoute.update(id, p);
  };
  const deleteRoute = async (id) => {
    putRoutes((prev) => prev.filter((r) => r.id !== id)); mark();
    await base44.entities.TradeRoute.delete(id);
  };

  // Goes one step back (-1) or forth (1): what changed then is as it was before, or after, and nothing else is touched.
  // → the roads as they are now at once, or null when there is no such step. (A deleted road that comes back follows in a moment.)
  const walk = (way, one = null) => {
    if (coming.current) return null; before.current = null; const h = past.current, step = one || (way < 0 ? h.back() : h.forth()); if (!step) return null; const saves = [], lost = [];
    const go = (kind, put2, entity) => step[kind].forEach((c) => {
      const from = way < 0 ? c.is : c.was, to = way < 0 ? c.was : c.is; if (from && to) { const patch = unlike(from, to); put2((l) => l.map((r) => (r.id === c.id ? { ...r, ...patch } : r))); saves.push(entity.update(c.id, patch)); } else if (from) { put2((l) => l.filter((r) => r.id !== c.id)); saves.push(entity.delete(c.id)); } else lost.push([c.id, to, put2, entity]);
    });
    const settle = () => { saved.current = { roads: now.current, routes: nowRoutes.current }; tell((n) => n + 1); }, { Road, TradeRoute } = base44.entities;
    go('roads', put, Road); if (!lost.length) go('routes', putRoutes, TradeRoute); settle(); coming.current = lost.length > 0; tell((n) => n + 1); // (coming: a deleted road is on its way back, under a new id; the next step waits for it)
    const here = () => at.current === mapId, bring = async () => { for (const [old, rec, put2, entity] of lost.splice(0)) { const back = await entity.create(bare(rec)); if (!here()) continue; h.renamed(old, back.id); put2((l) => [...l, back]); } };
    (async () => {
      try {
        if (lost.length) { await bring(); if (here()) { go('routes', putRoutes, TradeRoute); await bring(); if (here()) settle(); } }
        await Promise.all(saves);
      } catch (err) {
        console.error(err); if (!here()) return; h.clear(); toast({ title: way < 0 ? 'Not everything was undone' : 'Not everything was done again', description: 'The roads are shown as they are saved now.', variant: 'destructive' });
        const l = await Promise.all([Road, TradeRoute].map((e) => e.filter({ world_id: worldId, map_id: mapId }))).catch(() => null); if (l && here()) { put(() => l[0]); putRoutes(() => l[1]); settle(); }
      } finally { coming.current = false; tell((n) => n + 1); }
    })();
    return now.current;
  };
  const at = useRef(mapId); at.current = mapId;
  const history = { undo: () => walk(-1), redo: () => walk(1), canUndo: past.current.canUndo && !coming.current, canRedo: past.current.canRedo && !coming.current };

  return { history, roads, routes, eraRoads, eraWays, eraWalls, eraRoutes, addRoad, updateRoad, deleteRoad, addRoundabout, addRoute, updateRoute, deleteRoute };
}

export { parseList };
