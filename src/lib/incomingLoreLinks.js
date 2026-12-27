import { splitValues } from '@/lib/loreFieldOptions';

// Seen from the named card's side: a card listing you as its parent is your child.
const INVERSE_FIELD = { 'Parent(s)': 'Child', 'Partner(s)': 'Partner' };

const parse = (s, fallback) => { try { return JSON.parse(s) ?? fallback; } catch { return fallback; } };

// Other cards that point at this one: through their own Linked Entries, or by naming it
// in a field (e.g. a character whose Allegiance is this faction).
// Returns [{ entry, label }], one per card family, preferring the copy on `worldId`.
export function findIncomingLinks(target, all, worldId, skipIds = []) {
  if (!target?.title) return [];
  const root = target.source_record_id || target.id;
  const family = new Set(all.filter(c => (c.source_record_id || c.id) === root).map(c => c.id));
  if (target.id) family.add(target.id);
  family.add(root);
  const name = target.title.trim().toLowerCase();
  const skip = new Set(skipIds);
  const byRoot = new Map();

  for (const c of all) {
    if (family.has(c.id) || skip.has(c.id)) continue;
    const labels = [];
    const rels = parse(c.relationships, []);
    if (Array.isArray(rels)) rels.forEach(r => { if (family.has(r.entry_id)) labels.push((r.type || 'linked').replace(/_/g, ' ')); });
    const fields = parse(c.structured_fields, {});
    Object.entries(fields || {}).forEach(([k, v]) => {
      if (typeof v === 'string' && splitValues(v).some(x => x.toLowerCase() === name)) labels.push(INVERSE_FIELD[k] || k);
    });
    if (labels.length === 0) continue;
    const key = c.source_record_id || c.id;
    const prev = byRoot.get(key);
    if (!prev || (c.world_id === worldId && prev.entry.world_id !== worldId)) {
      byRoot.set(key, { entry: c, label: [...new Set(labels)].join(', ') });
    }
  }
  return [...byRoot.values()].sort((a, b) => a.entry.title.localeCompare(b.entry.title));
}