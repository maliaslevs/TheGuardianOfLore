import { base44 } from '@/api/base44Client';
import { linkCardToWorld } from '@/lib/linkedLore';

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const mentions = (text, title) => new RegExp(`(^|[^\\p{L}\\p{N}])${escapeRe(title)}($|[^\\p{L}\\p{N}])`, 'iu').test(text);
const parseIds = (s) => { try { const a = JSON.parse(s || '[]'); return Array.isArray(a) ? a : []; } catch { return []; } };

// Lore cards named in (or linked to) a planet's timeline events are pulled into that
// planet's Lore Library as linked cards, and recorded on the event.
// Universal events (no planet) are skipped. Returns how many cards were pulled in.
export async function pullTimelineLore({ universeId, worldId, events }) {
  const planetEvents = (events || []).filter((ev) => ev.id && ev.world_id === worldId);
  if (!universeId || !worldId || planetEvents.length === 0) return 0;
  const [world, cards] = await Promise.all([
    base44.entities.World.get(worldId),
    base44.entities.LoreEntry.filter({ universe_id: universeId }),
  ]);
  const byId = new Map(cards.map((c) => [c.id, c]));
  const rootOf = (c) => c.source_record_id || c.id;
  // Cards already on this planet, keyed by the original card they follow
  const localByRoot = new Map(cards.filter((c) => c.world_id === worldId).map((c) => [rootOf(c), c]));
  let pulled = 0;

  for (const ev of planetEvents) {
    const text = `${ev.title || ''} ${ev.description || ''}`;
    const current = parseIds(ev.linked_entry_ids);
    const hits = cards.filter((c) => (c.title || '').trim().length >= 3 && mentions(text, c.title.trim()));
    current.forEach((id) => { if (byId.has(id)) hits.push(byId.get(id)); });
    const ids = new Set(current);
    const seen = new Set();
    for (const card of hits) {
      const root = rootOf(card);
      if (seen.has(root)) continue;
      seen.add(root);
      let local = localByRoot.get(root);
      if (!local) {
        const res = await linkCardToWorld(card, world);
        local = { id: res.id };
        localByRoot.set(root, local);
        if (res.status === 'created') pulled++;
      }
      ids.add(local.id);
    }
    const next = [...ids];
    if (next.length !== current.length || next.some((id, i) => id !== current[i])) {
      await base44.entities.TimelineEvent.update(ev.id, { linked_entry_ids: JSON.stringify(next) });
    }
  }
  return pulled;
}