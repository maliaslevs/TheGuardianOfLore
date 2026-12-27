import { buildFamily, relationsOf } from '@/lib/familyTree';
import { splitValues } from '@/lib/loreFieldOptions';

const relsOf = (e) => { try { return JSON.parse(e.relationships || '[]') || []; } catch { return []; } };
const fieldsOf = (e) => { try { return JSON.parse(e.structured_fields || '{}') || {}; } catch { return {}; } };
const partnerTitles = (e) => splitValues(fieldsOf(e)['Partner(s)']).map(t => t.trim().toLowerCase());

// Every planet's copy of a character folds into its root card, merging their family details.
function rootCharacters(allEntries) {
  const chars = allEntries.filter(e => e.category === 'character');
  const byId = Object.fromEntries(chars.map(c => [c.id, c]));
  const rootOf = (id) => { const c = byId[id]; return c?.source_record_id && byId[c.source_record_id] ? c.source_record_id : id; };
  const groups = {};
  chars.forEach(c => { (groups[rootOf(c.id)] ||= []).push(c); });
  const roots = Object.entries(groups).map(([rid, list]) => {
    const root = byId[rid];
    const merged = (key) => [...new Set(list.flatMap(c => splitValues(fieldsOf(c)[key])))].join(', ');
    const rels = list.flatMap(relsOf).map(r => ({ ...r, entry_id: rootOf(r.entry_id) }));
    return { ...root, structured_fields: JSON.stringify({ ...fieldsOf(root), 'Parent(s)': merged('Parent(s)'), 'Partner(s)': merged('Partner(s)') }), relationships: JSON.stringify(rels) };
  });
  return { roots, rootOf };
}

// Parents, partners, siblings and children of one character, across the whole universe.
export function immediateFamily(entry, allEntries) {
  const { roots, rootOf } = rootCharacters(allEntries.some(e => e.id === entry.id) ? allEntries : [...allEntries, entry]);
  const selfId = rootOf(entry.id);
  const byId = Object.fromEntries(roots.map(c => [c.id, c]));
  const self = byId[selfId];
  const r = relationsOf(selfId, buildFamily(roots));

  const linked = (type) => new Set([
    ...relsOf(self).filter(x => x.type === type).map(x => x.entry_id),
    ...roots.filter(c => relsOf(c).some(x => x.type === type && x.entry_id === selfId)).map(c => c.id),
  ]);
  const siblings = new Set([...r.full, ...r.half, ...linked('sibling_of')]);
  siblings.delete(selfId);

  // Partners: the Partner(s) field (either side) plus "Lover of" links.
  const mine = partnerTitles(self);
  const selfTitle = self.title.trim().toLowerCase();
  const partners = linked('lover');
  roots.forEach(c => {
    if (mine.includes(c.title.trim().toLowerCase()) || partnerTitles(c).includes(selfTitle)) partners.add(c.id);
  });
  partners.delete(selfId);

  const pick = (ids) => [...ids].map(id => byId[id]).filter(Boolean);
  return { parents: pick(r.parents), partners: pick(partners), siblings: pick(siblings), children: pick(r.children) };
}