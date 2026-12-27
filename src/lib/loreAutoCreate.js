import { base44 } from '@/api/base44Client';
import { getFieldConfig, splitValues } from '@/lib/loreFieldOptions';
import { templateFieldsJson } from '@/lib/loreTemplates';
import { parseSections } from '@/lib/longTextFields';
import { linkCardToWorld } from '@/lib/linkedLore';

// For every linking field (one whose options come from lore entries), create a new
// lore entry for any typed value that doesn't match an existing entry title.
// A name that already exists on another planet is linked in, never copied as an empty card.
// `configFor(field)` gives a field's dropdown settings as the editor shows them
// (the card's own field types and the planet's templates included).
export async function createMissingLinkedEntries({ category, fields, existingEntries, universeEntries = [], ownTitle, worldId, universeId, configFor = null, planetNames = [] }) {
  const planets = new Set(planetNames.filter(Boolean).map(n => n.trim().toLowerCase()));
  const known = new Set([...existingEntries.map(e => e.title.trim().toLowerCase()), (ownTitle || '').trim().toLowerCase()]);
  const toCreate = [];
  const toLink = [];
  Object.entries(fields).forEach(([key, val]) => {
    const cfg = configFor ? configFor(key) : getFieldConfig(category, key);
    // planets, languages, trade products and currencies aren't lore cards: a field drawing only from them makes none
    const from = (cfg?.from || []).filter((k) => !['planet', 'language', 'trade', 'currency', 'career'].includes(k));
    if (!from.length || parseSections(val)) return;
    splitValues(val).forEach(name => {
      const k = name.toLowerCase();
      if (known.has(k) || planets.has(k)) return;
      known.add(k);
      const source = universeEntries.find(e =>
        e.world_id !== worldId &&
        !e.source_record_id &&
        from.some((k) => k === e.category || (k.startsWith('custom:') && e.category === 'custom' && (e.custom_category || '').trim() === k.slice(7))) &&
        e.title?.trim().toLowerCase() === k
      );
      if (source) toLink.push(source);
      else {
        // A field drawing from one of your own categories makes a card of that category.
        const own = from[0].startsWith('custom:') ? from[0].slice(7) : '';
        const cat = own ? 'custom' : from[0];
        toCreate.push({ world_id: worldId, universe_id: universeId, title: name, category: cat, ...(own ? { custom_category: own } : {}), structured_fields: templateFieldsJson(cat, cfg.type ? { Type: cfg.type } : {}) });
      }
    });
  });
  for (const source of toLink) await linkCardToWorld(source, { id: worldId, universe_id: universeId });
  if (toCreate.length) await base44.entities.LoreEntry.bulkCreate(toCreate);
  return toCreate.length + toLink.length;
}