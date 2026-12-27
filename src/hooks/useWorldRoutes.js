import { useEffect, useMemo, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { routeLines } from '@/lib/landscape/mapLines';

const NONE = [];

// The trade routes drawn on every map of a planet, for the globe. Read afresh each time the globe is opened (`on`).
export default function useWorldRoutes(worldId, on, existsIn, eraId) {
  const [all, setAll] = useState(null);
  useEffect(() => {
    if (!worldId || !on) return undefined;
    let live = true;
    Promise.all([base44.entities.Road.filter({ world_id: worldId }, 'name', 5000), base44.entities.TradeRoute.filter({ world_id: worldId }, 'name', 5000)])
      .then(([roads, routes]) => { if (live) setAll({ roads, routes }); }).catch((err) => console.error(err));
    return () => { live = false; };
  }, [worldId, on]);
  return useMemo(() => {
    if (!all) return NONE;
    const now = (x) => !existsIn || existsIn(x.founded_era_id, x.until_era_id, eraId), lines = routeLines(all.routes.filter(now), all.roads.filter(now));
    return lines.length ? lines : NONE;
  }, [all, existsIn, eraId]);
}
