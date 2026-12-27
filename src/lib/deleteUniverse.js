import { base44 } from '@/api/base44Client';
import { fetchAll } from '@/lib/fetchAll';
import { purge, purgeOf } from '@/lib/purge';
import { ownerOf } from '@/lib/room/officeRef';
import { UNIVERSE_PARTS } from '@/lib/universeParts';

// One batched request per entity (run one after another) to stay under the server's rate limit.
// What belongs to something goes before it, and the planets and the universe go
// last, so if this stops halfway it can simply be run again.
export async function deleteUniverse(id) {
  const E = base44.entities, worldIds = [ownerOf(id), ...(await fetchAll(E.World, { universe_id: id })).map((w) => w.id)]; // (and the rooms of its control room)
  const idsOf = async (entity) => {
    const lists = [await fetchAll(E[entity], { universe_id: id })];
    for (let i = 0; i < worldIds.length; i += 100) lists.push(await fetchAll(E[entity], { world_id: { $in: worldIds.slice(i, i + 100) } }));
    return [...new Set(lists.flat().map((r) => r.id))];
  };
  await purgeOf('DocumentPart', 'document_id', await idsOf('Document'));
  for (const [entity, by] of UNIVERSE_PARTS) if (typeof by === 'object') await purgeOf(entity, by.key, await idsOf(by.parent));
  for (const [entity, by] of [...UNIVERSE_PARTS].reverse()) {
    if (typeof by === 'object' || entity === 'World') continue;
    if (by.includes('w')) await purgeOf(entity, 'world_id', worldIds);
    if (by.includes('u')) await purge(entity, { universe_id: id });
  }
  await purge('World', { universe_id: id });
  await E.Universe.delete(id);
}
