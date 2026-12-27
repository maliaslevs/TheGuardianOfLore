import { base44 } from '@/api/base44Client';
import { createCharacter, addParentTitle, buildFamily } from '@/lib/familyTree';

const relsOf = (e) => { try { return JSON.parse(e.relationships || '[]') || []; } catch { return []; } };
const list = (set) => (set ? [...set] : []);

export function anchorParentsOf(anchorId, family, byId) {
  return list(family.parents.get(anchorId)).map((id) => byId[id]).filter(Boolean);
}

// Characters who could stand in as a cousin's parent: siblings of the anchor's own parents.
export function auntOptionsOf(anchorId, family, byId) {
  const parents = list(family.parents.get(anchorId));
  const out = new Set();
  parents.forEach((pid) => {
    const grandparents = family.parents.get(pid) || new Set();
    family.parents.forEach((theirs, cid) => {
      if (cid === pid || parents.includes(cid)) return;
      if ([...theirs].some((g) => grandparents.has(g))) out.add(cid);
    });
  });
  return [...out].map((id) => byId[id]).filter(Boolean);
}

// Records a kinship on both lore entries, so it survives even when no parents are known.
async function linkBothWays(a, b, aType, bType) {
  await Promise.all([
    base44.entities.LoreEntry.update(a.id, { relationships: JSON.stringify([...relsOf(a), { type: aType, entry_id: b.id }]) }),
    base44.entities.LoreEntry.update(b.id, { relationships: JSON.stringify([...relsOf(b), { type: bType, entry_id: a.id }]) }),
  ]);
}

// Creates a relative of `anchor` and keeps the lore entries' kinship fields in step.
export async function addRelative({ world, anchor, characters, relation, name, auntUncle, newAuntUncleName }) {
  const family = buildFamily(characters);
  const byId = Object.fromEntries(characters.map((c) => [c.id, c]));
  const parents = anchorParentsOf(anchor.id, family, byId);
  const parentTitles = parents.map((p) => p.title);

  if (relation === 'parent') {
    const created = await createCharacter(world, name);
    await addParentTitle(anchor, name);
    return { relative: created };
  }

  if (relation === 'sibling') {
    const created = await createCharacter(world, name, parentTitles);
    if (!parentTitles.length) await linkBothWays(created, anchor, 'sibling_of', 'sibling_of');
    return { relative: created };
  }

  // A cousin hangs off a sibling of one of the anchor's parents (an aunt or uncle).
  const side = parents.find((p) => (family.parents.get(p.id) || new Set()).size) || parents[0];
  let aunt = auntUncle;
  if (!aunt) {
    const grandparentTitles = list(family.parents.get(side.id)).map((id) => byId[id]?.title).filter(Boolean);
    aunt = await createCharacter(world, newAuntUncleName, grandparentTitles);
    if (!grandparentTitles.length) await linkBothWays(aunt, side, 'sibling_of', 'sibling_of');
  }
  const cousin = await createCharacter(world, name, [aunt.title]);
  return { relative: cousin, extra: auntUncle ? null : aunt };
}