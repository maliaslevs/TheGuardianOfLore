// What was archived and which category things were given, for the 3D models that come with the app and the
// characters on lore cards. (An uploaded model keeps this on its own record, see useCharacterAssets.) Kept on the account as
//   { off: [ids], put: { decor: { category: [ids] }, characters: {…} }, own: { decor: [names], characters: [names] } }
// Ids: a floorplan object's or small decor's as in lib/catalogue.js · 'open:' doors and windows · 'tree:' · 'house:' · 'sea:' · 'beast:' ·
// 'look:part:kind' and 'race:kind' for the character creator · 'person:' a lore card · 'model:' an upload
export const EMPTY_SHELF = {};
export const AREAS = ['characters', 'decor'];
export const areaOfId = (id) => (/^(look|race|person):/.test(id) ? 'characters' : 'decor');
export const openId = (kind) => `open:${kind}`, treeId = (kind) => `tree:${kind}`, houseId = (key) => `house:${key}`, lookId = (part, kind) => `look:${part}:${kind}`, raceId = (kind) => `race:${kind}`, personId = (id) => `person:${id}`, beastId = (id) => `beast:${id}`, modelId = (id) => `model:${id}`, seaId = (id) => `sea:${id}`;
const list = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []);

// → { off: Set, at: Map(id → category), own: { decor, characters } }
export function readShelf(kept) {
  const at = new Map(), own = {};
  for (const a of AREAS) { own[a] = list(kept?.own?.[a]); for (const [c, ids] of Object.entries(kept?.put?.[a] || {})) list(ids).forEach((id) => at.set(id, c)); }
  return { off: new Set(list(kept?.off)), at, own };
}

// the changes, each making the next `kept` from the last
export const withArchived = (kept, ids, on) => { const off = new Set(list(kept?.off)); ids.forEach((id) => (on ? off.add(id) : off.delete(id))); return { ...kept, off: [...off] }; };
export function withCategory(kept, ids, category) { // category '': back to its usual place
  const put = { ...kept?.put };
  for (const a of AREAS) {
    const mine = new Set(ids.filter((id) => areaOfId(id) === a)); if (!mine.size) continue;
    const next = {}; for (const [c, l] of Object.entries(put[a] || {})) { const left = list(l).filter((id) => !mine.has(id)); if (left.length) next[c] = left; }
    if (category) next[category] = [...(next[category] || []), ...mine]; put[a] = next;
  }
  return { ...kept, put };
}
export const withOwn = (kept, area, name) => (list(kept?.own?.[area]).includes(name) ? kept || {} : { ...kept, own: { ...kept?.own, [area]: [...list(kept?.own?.[area]), name] } });
export function withoutOwn(kept, area, name, to = '') { // to: its new name, or '' when it is taken away
  const names = list(kept?.own?.[area]), own = { ...kept?.own, [area]: [...new Set(to ? names.map((n) => (n === name ? to : n)) : names.filter((n) => n !== name))] };
  const { [name]: ids, ...rest } = kept?.put?.[area] || {}; if (to && ids) rest[to] = [...new Set([...list(rest[to]), ...ids])];
  return { ...kept, own, put: { ...kept?.put, [area]: rest } };
}

// Sections of things to choose from ([{ key, label, parts: [[heading, items]…] }], see lib/catalogue.js) as they are once
// what is archived is left out and what has another category stands there. A category that isn't one of the sections gets its own.
//   idOf: a thing's id on the shelf · more: Map(id → category) for uploads · section.all: lists all of its things, also those with a category
//   empty: names of categories to show even with nothing in them
export function shelve(sections, shelf, { idOf = (x) => x.id, more = null, empty = [] } = {}) {
  const catOf = (x) => more?.get(idOf(x)) || shelf.at.get(idOf(x)) || '', moved = new Map(empty.map((c) => [c, new Map()]));
  if (!shelf.off.size && !shelf.at.size && !more?.size && !empty.length) return sections;
  const out = sections.map((s) => {
    const parts = s.parts.map(([head, l, ...rest]) => [head, l.filter((x) => {
      if (shelf.off.has(idOf(x))) return false; const c = catOf(x); if (!c || c === s.label) return true;
      if (!moved.has(c)) moved.set(c, new Map()); moved.get(c).set(idOf(x), x); return !!s.all;
    }), ...rest]);
    return { ...s, parts, had: s.parts.some(([, l]) => l.length) };
  });
  const own = [];
  for (const [c, m] of moved) {
    const at = out.find((s) => s.label === c && !s.all), have = new Set(at?.parts.flatMap(([, l]) => l.map(idOf)) || []), l = [...m.values()].filter((x) => !have.has(idOf(x)));
    if (at) { if (l.length) at.parts = [['Put here by you', l], ...at.parts]; } else if (l.length || empty.includes(c)) own.push({ key: `own:${c}`, label: c, icon: 'Folder', team: 'Your categories', own: true, parts: [['', l]] });
  }
  return [...own.sort((a, b) => a.label.localeCompare(b.label)), ...out.filter((s) => !s.had || s.all || s.parts.some(([, l]) => l.length))];
}
// the same for plain groups: [[name, things, whether all of its things stay in it]…] · named: a group's name in the library
export function shelveGroups(groups, shelf, idOf, named = (g) => g) {
  const back = new Map(groups.map(([g]) => [named(g), g])), sections = groups.map(([g, l, all]) => ({ key: g, label: named(g), all, parts: [['', l]] })), out = shelve(sections, shelf, { idOf });
  return out === sections ? groups : out.map((s) => [back.get(s.label) || s.label, s.parts.flatMap(([, l]) => l)]).filter(([, l]) => l.length);
}
