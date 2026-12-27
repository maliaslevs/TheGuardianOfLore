import { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';

// The universe's languages (from the Languages pages), for lore card fields
// that pick languages.
export default function useUniverseLanguages(universeId) {
  const [languages, setLanguages] = useState([]);
  useEffect(() => {
    if (!universeId) return;
    let alive = true;
    base44.entities.Language.filter({ universe_id: universeId }, 'name')
      .then((l) => { if (alive) setLanguages(l.filter((x) => x.name)); })
      .catch(() => { if (alive) setLanguages([]); });
    return () => { alive = false; };
  }, [universeId]);
  return languages;
}

// This planet's languages first, then the universe-wide ones, then other planets'.
export function languageNames(languages, worldId) {
  const rank = (l) => (l.world_id === worldId ? 0 : !l.world_id ? 1 : 2);
  return [...languages].sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name)).map((l) => l.name);
}
