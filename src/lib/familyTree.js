import { base44 } from '@/api/base44Client';
import { splitValues, joinValues } from '@/lib/loreFieldOptions';
import { templateFieldsJson } from '@/lib/loreTemplates';

export const NODE_W = 170, NODE_H = 64, GAP_X = 28, GAP_Y = 110, PAD = 40;

const fieldsOf = (e) => { try { return JSON.parse(e.structured_fields || '{}') || {}; } catch { return {}; } };
const relsOf = (e) => { try { return JSON.parse(e.relationships || '[]') || []; } catch { return []; } };

// A parent listed as "Name (adoptive)" / "(step)" / "(foster)" is a non-biological tie.
const PARENT_KIND = /\s*\((adoptive|adopted|step|foster|biological|bio)\)\s*$/i;

export function parseParentLabel(raw) {
  const text = String(raw || '').trim();
  const m = text.match(PARENT_KIND);
  if (!m) return { title: text, kind: 'biological' };
  const k = m[1].toLowerCase();
  return { title: text.slice(0, m.index).trim(), kind: k.startsWith('bio') ? 'biological' : (k === 'adopted' ? 'adoptive' : k) };
}

// Parent / child / sibling structure from the "Parent(s)" field and parent_of / child_of relationships.
export function buildFamily(characters) {
  const byTitle = new Map(characters.map(c => [c.title.trim().toLowerCase(), c.id]));
  const ids = new Set(characters.map(c => c.id));
  const parents = new Map(characters.map(c => [c.id, new Set()]));
  const kinds = new Map();

  const add = (childId, parentId, kind) => {
    if (!childId || !parentId || childId === parentId || !parents.has(childId)) return;
    parents.get(childId).add(parentId);
    const key = `${parentId}|${childId}`;
    if (kind !== 'biological' || !kinds.has(key)) kinds.set(key, kind);
  };

  characters.forEach(c => {
    splitValues(fieldsOf(c)['Parent(s)']).forEach(raw => {
      const { title, kind } = parseParentLabel(raw);
      const pid = byTitle.get(title.toLowerCase());
      if (pid && pid !== c.id) add(c.id, pid, kind);
    });
    relsOf(c).forEach(r => {
      if (!ids.has(r.entry_id) || r.entry_id === c.id) return;
      if (r.type === 'child_of') add(c.id, r.entry_id, 'biological');
      if (r.type === 'parent_of') add(r.entry_id, c.id, 'biological');
    });
  });

  const children = new Map(characters.map(c => [c.id, new Set()]));
  parents.forEach((set, cid) => set.forEach(pid => { if (children.has(pid)) children.get(pid).add(cid); }));

  const kindOf = (pid, cid) => kinds.get(`${pid}|${cid}`) || 'biological';
  return { parents, children, kindOf };
}

export function buildParentMap(characters) {
  return buildFamily(characters).parents;
}

// Parents, children, full siblings (identical parent sets) and half siblings (one shared parent).
export function relationsOf(id, family) {
  const mine = family.parents.get(id);
  const parents = mine ? [...mine] : [];
  const set = new Set(parents);
  const full = [], half = [];
  family.parents.forEach((theirs, cid) => {
    if (cid === id || !theirs.size || !set.size) return;
    const shared = [...theirs].filter(p => set.has(p)).length;
    if (!shared) return;
    if (shared === set.size && theirs.size === set.size) full.push(cid);
    else half.push(cid);
  });
  return { parents, children: family.children.get(id) ? [...family.children.get(id)] : [], full, half };
}

// Generation = 1 + the deepest parent's generation (founders are generation 0).
function generations(characters, parents) {
  const gen = new Map();
  const visit = (id, stack) => {
    if (gen.has(id)) return gen.get(id);
    if (stack.has(id)) return 0;
    stack.add(id);
    let g = 0;
    parents.get(id).forEach(p => { g = Math.max(g, visit(p, stack) + 1); });
    stack.delete(id);
    gen.set(id, g);
    return g;
  };
  characters.forEach(c => visit(c.id, new Set()));
  return gen;
}

export function layoutFamily(characters, orderOf) {
  const family = buildFamily(characters);
  const parents = family.parents;
  const gen = generations(characters, parents);
  const rows = [];
  characters.forEach(c => { const g = gen.get(c.id); (rows[g] = rows[g] || []).push(c); });
  rows.forEach(r => r.sort((a, b) => (orderOf(a) - orderOf(b)) || a.title.localeCompare(b.title)));
  const widest = Math.max(1, ...rows.map(r => r?.length || 0));
  const width = widest * (NODE_W + GAP_X) - GAP_X + PAD * 2;
  const pos = {};
  const rowStart = rows.map(r => PAD + ((widest - (r?.length || 0)) * (NODE_W + GAP_X)) / 2);
  rows.forEach((r, g) => r?.forEach((c, i) => { pos[c.id] = { x: rowStart[g] + i * (NODE_W + GAP_X), y: PAD + 28 + g * (NODE_H + GAP_Y), gen: g }; }));
  const height = PAD * 2 + 28 + rows.length * (NODE_H + GAP_Y) - GAP_Y;
  return { rows, pos, parents, family, rowStart, width, height };
}


export function createCharacter(world, name, parentTitles = []) {
  return base44.entities.LoreEntry.create({
    world_id: world.id, universe_id: world.universe_id, title: name, category: 'character',
    structured_fields: templateFieldsJson('character', { 'Parent(s)': joinValues(parentTitles) }),
  });
}

export function addParentTitle(entry, parentTitle) {
  const f = fieldsOf(entry);
  const list = splitValues(f['Parent(s)']);
  if (!list.includes(parentTitle)) list.push(parentTitle);
  return base44.entities.LoreEntry.update(entry.id, { structured_fields: JSON.stringify({ ...f, 'Parent(s)': joinValues(list) }) });
}