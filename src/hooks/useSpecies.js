import { useCallback, useEffect, useMemo, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { fetchAll } from '@/lib/fetchAll';
import { readSpecies, speciesOf } from '@/lib/character/species';

// The species cards of a character's universe, and those it belongs to → { ready, failed, cards, mine: [as readSpecies gives them], reload, add(card) }
export default function useSpecies(entry, wanted = true) {
  const [cards, setCards] = useState(null), [failed, setFailed] = useState(false), universe = entry?.universe_id, world = entry?.world_id;
  const reload = useCallback(async () => { if (!wanted) return; try { setCards(await fetchAll(base44.entities.LoreEntry, { ...(universe ? { universe_id: universe } : { world_id: world }), category: 'species' }, 'title')); setFailed(false); } catch (err) { console.error('The species did not load', err); setFailed(true); } }, [universe, world, wanted]);
  const add = useCallback((card) => setCards((l) => [...(l || []).filter((c) => c.id !== card.id), card]), []);
  useEffect(() => { reload(); }, [reload]);
  const mine = useMemo(() => (cards && wanted ? speciesOf(entry, cards).map(readSpecies) : []), [cards, entry?.structured_fields, wanted]); // eslint-disable-line
  return { ready: !!cards, failed, cards: cards || [], mine, reload, add };
}
