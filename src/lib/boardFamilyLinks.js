// "Auto-link family" on boards: arrows between the character cards on a
// board, labelled with how they are related. Family comes from the Parent(s)
// and Partner(s) fields and parent/child relationships; any other
// relationship recorded between two of the characters (mentor, ally, enemy,
// lover…) is drawn too. Siblings come from shared parents (even a parent
// who isn't on the board) as well as sibling links. One arrow per pair of characters, and
// none where the board already has one.
import { buildFamily, parseParentLabel } from '@/lib/familyTree';
import { RELATIONSHIP_TYPES } from '@/lib/relationshipTypes';
import { splitValues } from '@/lib/loreFieldOptions';

const fieldsOf = (e) => { try { return JSON.parse(e.structured_fields || '{}') || {}; } catch { return {}; } };
const relsOf = (e) => { try { return JSON.parse(e.relationships || '[]') || []; } catch { return []; } };
const FAMILY = '#f59e0b', PARTNER = '#ec4899';
const PARENT_LABEL = { biological: 'Parent of', adoptive: 'Adoptive parent of', step: 'Step-parent of', foster: 'Foster parent of' };

// cards: the board's cards; lore: { id: entry }; existing: the board's links.
// Returns [{ from_card_id, to_card_id, label, color }].
export function familyLinksFor(cards, lore, existing = []) {
  // one card per character (the first, if a character is on the board twice)
  const cardOf = new Map();
  for (const c of cards) {
    const e = c.kind === 'lore' && lore[c.lore_entry_id];
    if (e?.category === 'character' && !cardOf.has(e.id)) cardOf.set(e.id, c.id);
  }
  const chars = [...cardOf.keys()].map((id) => lore[id]);
  if (chars.length < 2) return [];
  const pair = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);
  const taken = new Set(existing.map((l) => pair(l.from_card_id, l.to_card_id)));
  const out = [];
  // twoWay: a tie that runs both ways (partners, siblings, allies…): a plain line, no arrowhead
  const add = (fromChar, toChar, label, color, twoWay = false) => {
    const a = cardOf.get(fromChar), b = cardOf.get(toChar);
    if (!a || !b || a === b) return;
    const k = pair(a, b);
    if (taken.has(k)) return;
    taken.add(k);
    out.push({ from_card_id: a, to_card_id: b, label, color, ...(twoWay ? { no_arrow: true } : {}) });
  };

  // Parents to children (family first, so it wins where two ties overlap).
  const family = buildFamily(chars);
  family.parents.forEach((ps, childId) => ps.forEach((pid) => add(pid, childId, PARENT_LABEL[family.kindOf(pid, childId)] || 'Parent of', FAMILY)));

  // Partners named in the Partner(s) field.
  const byTitle = new Map(chars.map((c) => [c.title.trim().toLowerCase(), c.id]));
  for (const c of chars) {
    for (const name of splitValues(fieldsOf(c)['Partner(s)'])) {
      const other = byTitle.get(name.replace(/\s*\(.*\)\s*$/, '').trim().toLowerCase());
      if (other) add(c.id, other, 'Partner of', PARTNER, true);
    }
  }

  // Siblings: two characters sharing a parent, whether or not that parent is
  // on the board (from Parent(s), child-of and parent-of links, and those
  // found above). All parents shared: siblings; only some: half-siblings.
  const titleOf = new Map(chars.map((c) => [c.id, c.title.trim().toLowerCase()]));
  const parentKeys = new Map(chars.map((c) => [c.id, new Set()]));
  for (const c of chars) {
    const keys = parentKeys.get(c.id);
    for (const raw of splitValues(fieldsOf(c)['Parent(s)'])) {
      const t = parseParentLabel(raw).title.trim().toLowerCase();
      if (t) keys.add(t);
    }
    for (const r of relsOf(c)) if (r.type === 'child_of' && r.entry_id) keys.add(titleOf.get(r.entry_id) || `id:${r.entry_id}`);
    for (const pid of family.parents.get(c.id) || []) keys.add(titleOf.get(pid) || `id:${pid}`);
  }
  // a parent on the board who lists a child with parent-of
  for (const c of chars) {
    for (const r of relsOf(c)) if (r.type === 'parent_of' && parentKeys.has(r.entry_id)) parentKeys.get(r.entry_id).add(titleOf.get(c.id));
  }
  const ids = [...cardOf.keys()];
  for (let i = 0; i < ids.length; i++) {
    for (let j = i + 1; j < ids.length; j++) {
      const a = parentKeys.get(ids[i]), b = parentKeys.get(ids[j]);
      if (!a.size || !b.size) continue;
      const shared = [...a].filter((k) => b.has(k)).length;
      if (!shared) continue;
      const full = shared === a.size && shared === b.size;
      add(ids[i], ids[j], full ? 'Sibling of' : 'Half-sibling of', FAMILY, true);
    }
  }
  // Explicit sibling links count too (also when no parents are known).
  for (const c of chars) for (const r of relsOf(c)) if (r.type === 'sibling_of' && cardOf.has(r.entry_id)) add(c.id, r.entry_id, 'Sibling of', FAMILY, true);

  // Every other relationship between two of these characters.
  const types = RELATIONSHIP_TYPES.character;
  for (const c of chars) {
    for (const r of relsOf(c)) {
      if (!cardOf.has(r.entry_id) || r.type === 'parent_of' || r.type === 'child_of') continue;
      const t = types.find((x) => x.type === r.type);
      const label = r.label || t?.label || r.type?.replace(/_/g, ' ') || 'Related to';
      add(c.id, r.entry_id, label, t?.color || '#6b7280', !!t?.bidirectional);
    }
  }
  return out;
}
