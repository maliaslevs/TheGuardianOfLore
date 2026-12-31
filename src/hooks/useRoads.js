import { useEffect, useMemo, useRef, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { toast } from '@/components/ui/use-toast';
import { followed, joinedBy, roundabout } from '@/lib/roadLinks';
import { isArea, onlyWays } from '@/lib/roadPath';

const parseList = (s) => { try { const v = s ? JSON.parse(s) : []; return Array.isArray(v) ? v : []; } catch { return []; } };

// Roads and trade routes drawn on one map. Each has an era range
// (founded_era_id / until_era_id), so networks can grow and collapse over history.
export default function useRoads(worldId, mapId, existsIn, eraId) {
  const [roads, setRoads] = useState([]);
  const [routes, setRoutes] = useState([]);
  // What the roads are now, without waiting for the next drawing · before: as they were when something began to be moved
  const now = useRef(roads), before = useRef(null); now.current = roads;

  useEffect(() => {
    setRoads([]); setRoutes([]); before.current = null;
    if (!worldId || !mapId) return;
    // each for itself, and until it is there: a map without its roads looks as if they were lost
    let cancelled = false, told = false; const waits = new Set();
    const read = (entity, put) => entity.filter({ world_id: worldId, map_id: mapId }).then((l) => { if (!cancelled) put((made) => [...l, ...made.filter((m) => !l.some((r) => r.id === m.id))]); }, (err) => { // (made: drawn meanwhile)
      console.error(err); if (cancelled) return; const t = setTimeout(() => { waits.delete(t); read(entity, put); }, 12000); waits.add(t);
      if (!told) { told = true; toast({ title: 'The roads of this map have not loaded yet', description: 'The server did not answer. They are safe, and it is tried again by itself.' }); }
    });
    read(base44.entities.Road, setRoads); read(base44.entities.TradeRoute, setRoutes);
    return () => { cancelled = true; waits.forEach(clearTimeout); };
  }, [worldId, mapId]);

  const inEra = (x) => !existsIn || existsIn(x.founded_era_id, x.until_era_id, eraId);
  const eraRoads = useMemo(() => roads.filter(inEra), [roads, existsIn, eraId]);
  const eraWays = useMemo(() => onlyWays(eraRoads), [eraRoads]); // (without the squares between them)
  const eraRoutes = useMemo(() => routes.filter(inEra), [routes, existsIn, eraId]);

  const put = (f) => { now.current = f(now.current); setRoads(now.current); };
  const sameEra = (list) => list.filter(inEra);
  const addRoad = async (data) => {
    const rec = await base44.entities.Road.create({
      world_id: worldId, map_id: mapId, style: 'dirt', width: 1,
      ...(eraId ? { founded_era_id: eraId } : {}),
      ...data, points: JSON.stringify(data.points),
    });
    put((prev) => [...prev, rec]);
    if (!isArea(rec)) await moveRoads(joinedBy(sameEra(now.current), data.points, rec.id)); // (the roads it was drawn onto get a point there)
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
    const r = points && now.current.find((q) => q.id === id), joins = r && !trying && !isArea(r) ? joinedBy(sameEra(now.current).filter((q) => !others.some((o) => o.id === q.id)), points, id) : [];
    const saves = []; if (any && !trying) saves.push(base44.entities.Road.update(id, rest)); if (points) saves.push(moveRoads([{ id, points }, ...others, ...joins], trying)); await Promise.all(saves);
  };
  // A roundabout, `r` map units from its middle to its road: the roads that met there now end on it → its road
  const addRoundabout = async (c, r, look = {}) => {
    const all = sameEra(now.current), { ring, changed, made } = roundabout(all, c, r), old = new Map(all.map((q) => [q.id, q])), cut = new Set([...changed, ...made].map((q) => q.id || q.from));
    const widest = Math.max(1, ...[...cut].map((k) => old.get(k)?.width || 1)), road = await base44.entities.Road.create({ world_id: worldId, map_id: mapId, style: 'paved', width: widest, ...(eraId ? { founded_era_id: eraId } : {}), ...look, points: JSON.stringify(ring) });
    const pieces = []; for (const m of made) { const { id: _i, created_date: _c, updated_date: _u, created_by: _b, ...own } = old.get(m.from); pieces.push([m.from, await base44.entities.Road.create({ ...own, points: JSON.stringify(m.points) })]); }
    before.current = null; put((prev) => [...prev, road, ...pieces.map(([, q]) => q)]); await moveRoads(changed);
    for (const t of routes) { const ids = parseList(t.road_ids); if (!ids.some((k) => cut.has(k))) continue; const next = [...new Set([...ids.flatMap((k) => [k, ...pieces.filter(([f]) => f === k).map(([, q]) => q.id)]), road.id])]; await updateRoute(t.id, { road_ids: next }); } // (goods still find their way through)
    const undo = async () => {
      const gone = [road.id, ...pieces.map(([, q]) => q.id)]; await moveRoads(changed.map((q) => ({ id: q.id, points: parseList(old.get(q.id).points) }))); put((prev) => prev.filter((q) => !gone.includes(q.id))); await Promise.all(gone.map((k) => base44.entities.Road.delete(k)));
      for (const t of routes) if (parseList(t.road_ids).some((k) => cut.has(k))) await updateRoute(t.id, { road_ids: parseList(t.road_ids) });
    };
    return { road, joined: cut.size, undo };
  };
  const deleteRoad = async (id) => {
    put((prev) => prev.filter((r) => r.id !== id));
    await base44.entities.Road.delete(id);
    // routes that used it no longer do
    for (const t of routes) {
      const ids = parseList(t.road_ids);
      if (ids.includes(id)) await updateRoute(t.id, { road_ids: ids.filter((x) => x !== id) });
    }
  };

  const addRoute = async (data) => {
    const rec = await base44.entities.TradeRoute.create({
      world_id: worldId, map_id: mapId, color: '#f59e0b',
      ...(eraId ? { founded_era_id: eraId } : {}),
      ...data,
      road_ids: JSON.stringify(data.road_ids || []), goods: JSON.stringify(data.goods || []),
    });
    setRoutes((prev) => [...prev, rec]);
    return rec;
  };
  const updateRoute = async (id, patch) => {
    const p = { ...patch };
    if (Array.isArray(p.road_ids)) p.road_ids = JSON.stringify(p.road_ids);
    if (Array.isArray(p.goods)) p.goods = JSON.stringify(p.goods);
    setRoutes((prev) => prev.map((r) => (r.id === id ? { ...r, ...p } : r)));
    await base44.entities.TradeRoute.update(id, p);
  };
  const deleteRoute = async (id) => {
    setRoutes((prev) => prev.filter((r) => r.id !== id));
    await base44.entities.TradeRoute.delete(id);
  };

  return { roads, routes, eraRoads, eraWays, eraRoutes, addRoad, updateRoad, deleteRoad, addRoundabout, addRoute, updateRoute, deleteRoute };
}

export { parseList };
