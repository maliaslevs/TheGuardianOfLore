import { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { quietLast } from '@/lib/sea/cards';
import { ROOM_NOUN } from '@/lib/room/design';
import { byShelf } from '@/lib/room/shelf';

const safe = (p) => p.catch(() => []);
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const titles = (list, key = 'title') => list.map((x) => x[key] || x.name || x.title).filter(Boolean).slice(0, 8);

// What a universe's library holds, for the screens. turn: count again · on: false: not wanted
export function useUniverseCounts(id, { turn = 0, on = true } = {}) {
  const [counts, setCounts] = useState(null);
  useEffect(() => {
    if (!on) return undefined; let live = true;
    (async () => {
      const everything = await safe(base44.entities.World.filter({ universe_id: id }, 'name', 500)); // pocket universes too
      const ids = everything.map((w) => w.id), inWorlds = { world_id: { $in: ids.length ? ids : ['__none'] } }, e = base44.entities;
      const [lore, events, docs, boards, langs, goods, taxa, images] = await Promise.all([
        safe(e.LoreEntry.filter({ universe_id: id }, '-updated_date', 5000)), safe(e.TimelineEvent.filter({ universe_id: id }, '-updated_date', 5000)),
        safe(e.Document.filter(inWorlds, '-updated_date', 3000)), safe(e.Board.filter(inWorlds, '-updated_date', 1000)),
        safe(e.Language.filter({ universe_id: id }, 'name', 500)), safe(e.TradeGood.filter({ universe_id: id }, 'name', 3000)),
        safe(e.Taxon.filter({ universe_id: id }, 'name', 3000)), safe(e.MediaAsset.list('-created_date', 1000)),
      ]);
      if (live) setCounts({ lore, events, docs, boards, langs, goods, taxa: taxa.filter((t) => !t.world_id), images });
    })();
    return () => { live = false; };
  }, [id, turn, on]);
  return counts;
}

// The parts of a universe's library, and what else its control room does: [{ key, title, to or act, stat, lines, docs }]
//   counts: from useUniverseCounts · worlds: its planets · ship: the room is a spaceship
export function universeSections({ universe, worlds, counts: c, ship, aiEnabled }) {
  const { id } = universe, lib = (view) => `/universe/${id}/library${view ? `?view=${view}` : ''}`, many = (k, one, more) => (c ? `${plural(c[k].length, one, more)}${c[k].length >= 5000 ? ' or more' : ''}` : 'Reading the library…');
  return [
    { key: 'registry', title: 'Planetary Registry', name: universe.name, to: `/universe/${id}/registry`, stat: plural(worlds.length, 'body', 'bodies'), lines: titles(worlds, 'name') },
    { key: 'lore', title: 'Lore Library', to: lib(''), stat: many('lore', 'lore card'), lines: c ? titles(quietLast(c.lore)) : [] },
    { key: 'timeline', title: 'Timeline', to: `/universe/${id}/timeline`, stat: many('events', 'event'), lines: c ? titles(c.events) : [] },
    { key: 'documents', title: 'Documents', to: lib('documents'), stat: many('docs', 'document'), lines: c ? titles(c.docs) : [], docs: [...(c?.docs || [])].sort(byShelf), docUrl: (doc) => { const d = c?.docs.find((x) => x.id === doc); return d?.world_id ? `/world/${d.world_id}/documents/${doc}` : null; } },
    { key: 'boards', title: 'Boards', to: lib('boards'), stat: many('boards', 'board'), lines: c ? titles(c.boards) : [] },
    { key: 'languages', title: 'Languages', to: lib('languages'), stat: many('langs', 'language'), lines: c ? titles(c.langs, 'name') : [] },
    { key: 'economy', title: 'Resource Bank', to: lib('economy'), stat: many('goods', 'resource'), lines: c ? titles(c.goods, 'name') : [] },
    ...(ship ? [] : [{ key: 'careers', title: 'Careers', to: `${lib('economy')}&section=careers`, stat: 'Jobs and job groups' }]),
    { key: 'taxonomy', title: 'Taxonomy', to: `/universe/${id}/taxonomy`, stat: many('taxa', 'classification'), lines: c ? titles(c.taxa, 'name') : [] },
    { key: 'images', title: 'Images', to: lib('images'), stat: many('images', 'picture'), lines: c ? titles(c.images, 'name') : [], picture: c?.images.find((x) => x.url)?.url },
    { key: 'table', title: ship ? 'Hologram Table' : 'Planets', act: 'table', stat: 'Your planets, a system at a time' },
    ...(aiEnabled ? [{ key: 'librarian', title: 'Lore Librarian', act: 'librarian', stat: 'Ask about anything in this universe' }] : []),
    { key: 'hatch', title: ship ? 'Space Hatch' : 'Telescope', act: 'hatch', stat: 'Step outside and fly through your universe' },
    ...(ship ? [] : [{ key: 'settings', title: 'Control room settings', act: 'settings', stat: 'The type of room, its colours and what is outside', plate: ['Control Room', universe.name] }]),
    { key: 'door', title: `Leave the ${ship ? 'ship' : ROOM_NOUN}`, act: 'door', stat: 'Back to Universe Home' },
  ];
}

// The planets outside its windows, the one chosen first
export function bodiesOutside(worlds, first) {
  const rank = (w) => (w.id === first ? 0 : (w.planet_type || 'habitable_planet') === 'habitable_planet' ? 1 : ['gas_giant', 'dead_planet'].includes(w.planet_type) ? 2 : w.planet_type === 'moon' ? 3 : 9);
  return [...worlds].filter((w) => rank(w) < 9).sort((a, b) => rank(a) - rank(b)).slice(0, 3);
}
// Its planets a system at a time, for the table: [{ id, name, worlds }] · and the one that is shown
export function systemGroups(systems, worlds) {
  const list = systems.map((s) => ({ id: s.id, name: s.name || 'Unnamed system', worlds: worlds.filter((w) => w.system_id === s.id) }));
  const loose = worlds.filter((w) => !w.system_id || !systems.some((s) => s.id === w.system_id));
  if (loose.length || !list.length) list.push({ id: '', name: 'Bodies with no system', worlds: loose });
  return list;
}
export const groupShown = (groups, id) => groups.find((g) => g.id === id) || [...groups].sort((a, b) => b.worlds.length - a.worlds.length)[0];
