import { useCallback, useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';

// Every planet's calendar and eras in one universe, so a lore date can carry the
// planet it was written on and still read correctly on any other world's page.
export default function useLoreDateContext(universeId, worldId) {
  const [state, setState] = useState({ planets: [], calendars: {}, eras: [], star: null });

  useEffect(() => {
    if (!universeId) return;
    let active = true;
    const load = async () => {
      const [worlds, calendars, eras] = await Promise.all([
        base44.entities.World.filter({ universe_id: universeId }, 'name'),
        base44.entities.Calendar.filter({ universe_id: universeId }, '-updated_date'),
        base44.entities.Era.filter({ universe_id: universeId }, 'order_index'),
      ]);
      if (!active) return;
      const byWorld = {};
      let star = null;
      (calendars || []).forEach((c) => {
        if (c.world_id) { if (!byWorld[c.world_id]) byWorld[c.world_id] = c; }
        else if (!star) star = c;
      });
      // A pocket universe following a planet's timeline uses that planet's calendar.
      (worlds || []).forEach((w) => {
        if (w.is_pocket_universe && w.pocket_timeline_world_id && byWorld[w.pocket_timeline_world_id]) byWorld[w.id] = byWorld[w.pocket_timeline_world_id];
      });
      setState({
        planets: (worlds || []).map((w) => ({ id: w.id, name: w.name })),
        calendars: byWorld,
        eras: eras || [],
        star,
      });
    };
    load();
    return () => { active = false; };
  }, [universeId]);

  const resolve = useCallback((planetId) => {
    const id = planetId || worldId;
    return {
      planet: state.planets.find((p) => p.id === id) || null,
      calendar: state.calendars[id] || state.star || null,
      eras: state.eras.filter((e) => !e.world_id || e.world_id === id),
    };
  }, [state, worldId]);

  return { planets: state.planets, resolve };
}