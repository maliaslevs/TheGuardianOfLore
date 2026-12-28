import { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { quietLast } from '@/lib/sea/cards';
import { byShelf } from '@/lib/room/shelf';

const safe = (p) => p.catch(() => []);
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const titles = (list, key = 'title') => list.map((x) => x[key] || x.name || x.title).filter(Boolean).slice(0, 8);

// What a planet's library holds, for its control room. turn, last: count again · on: false: not wanted
export function usePlanetCounts(id, { turn = 0, last = 0, on = true } = {}) {
  const [counts, setCounts] = useState(null);
  useEffect(() => {
    if (!on) return undefined; let live = true; const e = base44.entities, q = { world_id: id };
    Promise.all([safe(e.LoreEntry.filter(q, '-updated_date', 3000)), safe(e.Document.filter(q, '-updated_date', 1000)), safe(e.Board.filter(q, '-updated_date', 500)), safe(e.TimelineEvent.filter(q, '-updated_date', 2000)), safe(e.Taxon.filter(q, 'name', 2000)), safe(e.TradeGood.filter(q, 'name', 2000))])
      .then(([lore, docs, boards, events, taxa, goods]) => { if (live) setCounts({ lore, docs, boards, events, taxa, goods }); });
    return () => { live = false; };
  }, [id, turn, on]);
  useEffect(() => { let live = true; if (last) base44.entities.Document.filter({ world_id: id }, '-updated_date', 1000).then((docs) => { if (live) setCounts((c) => c && { ...c, docs }); }).catch(() => {}); return () => { live = false; }; }, [id, last]);
  return counts;
}

// The planet's library, a section for each part of it: [{ key, title, to, stat, lines, docs }]
//   counts: from usePlanetCounts · can(feature): is it switched on · home: what the planet's own page is called here
export function planetSections({ world, counts: c, maps, can, home = 'The planet' }) {
  const many = (k, one, more) => (c ? plural(c[k].length, one, more) : 'Reading…'), to = (p) => `/world/${world.id}/${p}`;
  return [
    { key: 'home', title: home, name: world.name, to: `/world/${world.id}`, stat: 'Everything about this planet' },
    can('lore') && { key: 'lore', title: 'Lore Library', to: to('lore'), stat: many('lore', 'lore card'), lines: c ? titles(quietLast(c.lore)) : [] },
    can('lore') && { key: 'documents', title: 'Documents', to: to('documents'), stat: c && !c.docs.length ? 'An empty bookcase. Each document you write becomes a book' : many('docs', 'document'), lines: c ? titles(c.docs) : [], docs: [...(c?.docs || [])].sort(byShelf) },
    can('lore') && { key: 'boards', title: 'Boards', to: to('boards'), stat: many('boards', 'board'), lines: c ? titles(c.boards) : [] },
    can('map') && { key: 'map', title: 'Map Studio', to: to('map'), stat: plural(maps.length, 'map') },
    can('timeline') && { key: 'timeline', title: 'Timeline', to: to('timeline'), stat: many('events', 'event') },
    can('taxonomy') && { key: 'taxonomy', title: 'Taxonomy', to: to('taxonomy'), stat: many('taxa', 'classification') },
    can('economy') && { key: 'economy', title: 'Resource Bank', to: to('economy'), stat: many('goods', 'resource') },
    can('economy') && { key: 'careers', title: 'Careers', to: `${to('economy')}?tab=careers`, stat: 'Jobs and job groups' },
    { key: 'images', title: 'Images', to: `/universe/${world.universe_id}/library?view=images`, stat: 'Your picture library, shared by all universes' },
  ].filter(Boolean);
}
