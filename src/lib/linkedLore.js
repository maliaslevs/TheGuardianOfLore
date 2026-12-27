import { base44 } from '@/api/base44Client';

// The parts of a lore card that stay identical on every planet it is linked to.
const CARD_FIELDS = [
  'title', 'category', 'species_subtype', 'custom_category', 'cover_image', 'cover_crop', 'gallery',
  'structured_fields', 'body', 'relationships', 'linked_recipe_ids', 'appearance',
  'citation', 'auto_link', 'link_exclusions', 'order', 'ingredients',
];

const cardContent = (entry) => {
  const out = {};
  CARD_FIELDS.forEach((field) => {
    if (entry[field] !== undefined && entry[field] !== null) out[field] = entry[field];
  });
  return out;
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
  // A same-named card made separately on this world is adopted as the link instead of duplicated.
  const existing = [...linked, ...sameName.filter((e) => !e.source_record_id)]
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

// Push an edited card's content to every planet it is linked to. Cards of the same name
// that were made separately before linking are adopted into the same card on the way.
export const propagateCardUpdate = async (entry) => {
  if (!entry?.id) return 0;
  const rootId = entry.source_record_id || entry.id;
  const [linked, sameName] = await Promise.all([
    base44.entities.LoreEntry.filter({ source_record_id: rootId }),
    entry.universe_id
      ? base44.entities.LoreEntry.filter({ universe_id: entry.universe_id, title: entry.title, category: entry.category })
      : Promise.resolve([]),
  ]);
  const adoptable = sameName.filter((e) => e.id !== rootId && !e.source_record_id && !e.is_multiversal_copy);
  const targets = [...linked, ...adoptable].filter((e, i, arr) => e.id !== entry.id && arr.findIndex((x) => x.id === e.id) === i);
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