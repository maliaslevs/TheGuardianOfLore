import { base44 } from '@/api/base44Client';

// The parts of a lore card that stay identical on every planet it is linked to.
const CARD_FIELDS = [
  'title', 'category', 'species_subtype', 'custom_category', 'cover_image', 'cover_crop', 'gallery',
  'structured_fields', 'field_types', 'removed_fields', 'is_sentient', 'body', 'relationships', 'linked_recipe_ids', 'appearance',
  'citation', 'auto_link', 'link_exclusions', 'order', 'ingredients',
];

const cardContent = (entry) => {
  const out = {};
  CARD_FIELDS.forEach((field) => {
    if (entry[field] !== undefined && entry[field] !== null) out[field] = entry[field];
  });
  return out;
};

// Whether a same-named card has anything written on it that the original
// doesn't: then it is a card of its own, and must not be written over.
const START = /^(\s*|\[\]|\{\}|\{"sections":\[\{"title":"","text":""\}\]\}|Alive)$/;
const parsed = (raw) => { try { return JSON.parse(raw || '{}') || {}; } catch { return {}; } };
const hasOwnWriting = (card, root) => {
  const mine = parsed(card.structured_fields), its = parsed(root.structured_fields);
  if (Object.entries(mine).some(([k, v]) => !START.test(String(v ?? '')) && String(v) !== String(its[k] ?? ''))) return true;
  return ['cover_image', 'gallery', 'body', 'relationships', 'linked_recipe_ids', 'appearance', 'citation', 'ingredients']
    .some((k) => !START.test(String(card[k] ?? '')) && String(card[k]) !== String(root[k] ?? ''));
};

// A linked card always follows its original, wherever it sits.
const rootOf = async (entry) => {
  if (!entry?.source_record_id) return entry;
  const root = await base44.entities.LoreEntry.get(entry.source_record_id).catch(() => null);
  return root || entry;
};

// Link a card into another world. A copy already there is refreshed, never duplicated.
export const linkCardToWorld = async (entry, world) => {
  const root = await rootOf(entry);
  if (root.world_id === world.id) return { status: 'refreshed', id: root.id, duplicates: 0 };
  const [linked, sameName] = await Promise.all([
    base44.entities.LoreEntry.filter({ source_record_id: root.id, world_id: world.id }),
    base44.entities.LoreEntry.filter({ world_id: world.id, title: root.title, category: root.category }),
  ]);
  // An empty card of the same name (made from a field, say) becomes the link instead of
  // a second card. One with its own writing is a different card and is left alone.
  const existing = [...linked, ...sameName.filter((e) => !e.source_record_id && !hasOwnWriting(e, root))]
    .filter((e, i, arr) => arr.findIndex((x) => x.id === e.id) === i);
  const content = { ...cardContent(root), is_multiversal_copy: true, source_record_id: root.id };
  if (existing.length > 0) {
    const [keep, ...extras] = existing;
    await base44.entities.LoreEntry.update(keep.id, content);
    await Promise.all(extras.map((copy) => base44.entities.LoreEntry.delete(copy.id)));
    return { status: 'refreshed', id: keep.id, duplicates: extras.length };
  }
  const created = await base44.entities.LoreEntry.create({
    ...content,
    world_id: world.id,
    universe_id: world.universe_id || root.universe_id,
    is_multiversal_copy: true,
    source_record_id: root.id,
  });
  return { status: 'created', id: created.id, duplicates: 0 };
};

// Move a card to another world as it is: same card, same id, so its pictures,
// recipes, pins, events and links all stay. A card already there is left alone.
export const moveCardToWorld = async (entry, world) => {
  if (entry.world_id === world.id) return 'there';
  const rootId = entry.source_record_id || entry.id;
  const [root, copies] = await Promise.all([
    entry.source_record_id ? base44.entities.LoreEntry.get(rootId).catch(() => null) : null,
    base44.entities.LoreEntry.filter({ source_record_id: rootId, world_id: world.id }),
  ]);
  if (root?.world_id === world.id || copies.length > 0) return 'there';
  await base44.entities.LoreEntry.update(entry.id, { world_id: world.id, universe_id: world.universe_id || entry.universe_id });
  return 'moved';
};

// Push an edited card's content to every planet it is linked to. Only linked
// cards: another card that happens to have the same name is a card of its own.
export const propagateCardUpdate = async (entry) => {
  if (!entry?.id) return 0;
  const rootId = entry.source_record_id || entry.id;
  const targets = (await base44.entities.LoreEntry.filter({ source_record_id: rootId })).filter((e) => e.id !== entry.id);
  const content = cardContent(entry);
  // Edited on a linked copy: the original takes the change too.
  const root = entry.source_record_id ? base44.entities.LoreEntry.update(rootId, content).catch(() => null) : null;
  await Promise.all([root, ...targets.map((copy) => base44.entities.LoreEntry.update(copy.id, {
    ...content,
    is_multiversal_copy: true,
    source_record_id: rootId,
  }))]);
  return targets.length + (root ? 1 : 0);
};
