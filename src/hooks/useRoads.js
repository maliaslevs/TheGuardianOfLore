import { useEffect, useMemo, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { toast } from '@/components/ui/use-toast';

const parseList = (s) => { try { const v = s ? JSON.parse(s) : []; return Array.isArray(v) ? v : []; } catch { return []; } };

// Roads and trade routes drawn on one map. Each has an era range
// (founded_era_id / until_era_id), so networks can grow and collapse over history.
export default function useRoads(worldId, mapId, existsIn, eraId) {
  const [roads, setRoads] = useState([]);
  const [routes, setRoutes] = useState([]);

  useEffect(() => {
    setRoads([]); setRoutes([]);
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
  const eraRoutes = useMemo(() => routes.filter(inEra), [routes, existsIn, eraId]);

  const addRoad = async (data) => {
    const rec = await base44.entities.Road.create({
      world_id: worldId, map_id: mapId, style: 'dirt', width: 1,
      ...(eraId ? { founded_era_id: eraId } : {}),
      ...data, points: JSON.stringify(data.points),
    });
    setRoads((prev) => [...prev, rec]);
    return rec;
  };
  const updateRoad = async (id, patch, trying = false) => { // trying: only shown for now, not saved yet
    const p = patch.points ? { ...patch, points: JSON.stringify(patch.points) } : patch;
    setRoads((prev) => prev.map((r) => (r.id === id ? { ...r, ...p } : r)));
    if (trying) return;
    await base44.entities.Road.update(id, p);
  };
  const deleteRoad = async (id) => {
    setRoads((prev) => prev.filter((r) => r.id !== id));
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

  return { roads, routes, eraRoads, eraRoutes, addRoad, updateRoad, deleteRoad, addRoute, updateRoute, deleteRoute };
}

export { parseList };
