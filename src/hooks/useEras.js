import { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';

// Ages/eras available to a planet: universe-wide eras plus the planet's own, in order.
export default function useEras(universeId, worldId) {
  const [eras, setEras] = useState([]);
  useEffect(() => {
    if (!universeId) return;
    base44.entities.Era.filter({ universe_id: universeId }, 'order_index').then(list =>
      setEras(list.filter(e => !e.world_id || e.world_id === worldId)));
  }, [universeId, worldId]);
  return eras;
}