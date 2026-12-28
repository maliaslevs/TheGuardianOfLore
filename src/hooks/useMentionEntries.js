import { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';

// Lore cards in a universe, for linking mentions in text that isn't on a card
// page (board notes, timeline cards). Shared between components and refreshed
// at most every 30 seconds.
const cache = new Map(); // universeId -> { at, promise }

export function loadMentionEntries(universeId) {
  const hit = cache.get(universeId);
  if (hit && Date.now() - hit.at < 30000) return hit.promise;
  const promise = base44.entities.LoreEntry.filter({ universe_id: universeId }, 'title', 5000).catch(() => []);
  cache.set(universeId, { at: Date.now(), promise });
  return promise;
}

export default function useMentionEntries(universeId) {
  const [entries, setEntries] = useState([]);
  useEffect(() => {
    if (!universeId) return undefined;
    let live = true;
    loadMentionEntries(universeId).then((list) => { if (live) setEntries(list); });
    return () => { live = false; };
  }, [universeId]);
  return entries;
}
