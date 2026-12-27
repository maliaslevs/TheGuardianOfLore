// The same resource on several planets of one universe, as one item: `good` is
// the record shown, `ids` all of its records, `worldIds` the planets it is on.
export function mergeGoods(goods) {
  const byName = new Map();
  for (const g of goods) {
    const key = `${g.universe_id || ''}:${(g.name || '').trim().toLowerCase()}`;
    if (!byName.has(key)) byName.set(key, { key, good: g, ids: [], worldIds: [] });
    const item = byName.get(key);
    item.ids.push(g.id);
    if (g.world_id && !item.worldIds.includes(g.world_id)) item.worldIds.push(g.world_id);
  }
  return [...byName.values()];
}
