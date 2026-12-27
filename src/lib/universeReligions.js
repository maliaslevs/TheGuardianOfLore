import { base44 } from '@/api/base44Client';
import { linkCardToWorld } from '@/lib/linkedLore';

// Religions belong to the whole universe: a religion card made on any planet
// is linked into the Lore Library of every planet and moon in its universe
// (one card, kept in step everywhere by the usual linked-card syncing).
export const HOLDS_LORE = (w) => !w.planet_type || w.planet_type === 'habitable_planet' || w.planet_type === 'moon';

export async function spreadReligions(universeId) {
  if (!universeId) return 0;
  const [worlds, religions] = await Promise.all([
    base44.entities.World.filter({ universe_id: universeId }),
    base44.entities.LoreEntry.filter({ universe_id: universeId, category: 'religion' }, 'title', 1000),
  ]);
  const targets = worlds.filter(HOLDS_LORE);
  const roots = religions.filter((r) => !r.source_record_id && r.title?.trim());
  const name = (r) => r.title.trim().toLowerCase();
  let added = 0;
  for (const root of roots) {
    for (const w of targets) {
      // Already there: the card itself, a linked copy, or a same-named religion
      // made separately on that planet (left alone rather than overwritten).
      const there = religions.some((r) => r.world_id === w.id && (r.id === root.id || r.source_record_id === root.id || name(r) === name(root)));
      if (there) continue;
      try { await linkCardToWorld(root, w); added += 1; } catch (err) { console.error(err); }
    }
  }
  return added;
}

// A religion deleted on one planet is deleted everywhere it is linked,
// so it doesn't come back the next time the universe's religions are spread.
export async function withAllReligionCopies(entries) {
  const out = [...entries];
  for (const e of entries) {
    if (e?.category !== 'religion') continue;
    const rootId = e.source_record_id || e.id;
    const [root, copies] = await Promise.all([
      e.source_record_id ? base44.entities.LoreEntry.get(rootId).catch(() => null) : Promise.resolve(null),
      base44.entities.LoreEntry.filter({ source_record_id: rootId }).catch(() => []),
    ]);
    for (const c of [root, ...copies]) if (c && !out.some((x) => x.id === c.id)) out.push(c);
  }
  return out;
}
