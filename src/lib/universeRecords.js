import { fetchAll } from '@/lib/fetchAll';

// Every record of an entity that belongs to a universe: marked with it, or on one
// of its planets (older records may only have their planet). Fails if either part
// could not be loaded, so the page can say so.
export async function universeRecords(entity, universeId, worldIds, sort) {
  const [marked, placed] = await Promise.all([
    fetchAll(entity, { universe_id: universeId }, sort),
    worldIds.length ? fetchAll(entity, { world_id: { $in: worldIds } }, sort) : [],
  ]);
  const have = new Set(marked.map((r) => r.id));
  return [...marked, ...placed.filter((r) => !have.has(r.id))];
}
