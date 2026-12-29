import { Armchair, Library, Map as MapIcon } from 'lucide-react';
import { OBJECTS } from '@/lib/catalogue';
import { ITEMS } from '@/lib/floorplanItems';
import { byType, kindOfLent, kindOfObject, kindOfPiece, lost } from '@/lib/kinds';
import { CASE_STYLES } from '@/lib/room/decor/bookcase';
import { lentBy } from '@/lib/room/decor/lent';
import { GROUPS, PIECES } from '@/lib/room/decor/pieces';
import { WORLD_FROM, WORLD_KEYS } from '@/lib/room/worlds/designs';

// Everything there is to add to a room, by what it is for (lib/kinds.js): the shelves you fill yourself, the furniture
// of the floorplan maker, the small decor, and what other rooms lend.
//   act: what adding it does (see `take` in DecorPanel) · pic: its picture (see thumbs.js) · like: those that share it are one thing in several looks
const ROOMS = [['office', 'From an office'], ['tower', 'From a medieval tower'], ['ancient', 'From a prehistoric home'], ['sea', 'From a sea ship'], ['genie', 'From a genie’s room'], ['garden', 'From a greenhouse'], ['eden', 'From a future garden'], ['ship', 'From a spaceship'], ...WORLD_KEYS.map((k) => [k, WORLD_FROM[k]])];
const MAP_TABLES = [['Map table', {}, 'home medieval sea'], ['Round map table', { sh: 'round', st: 'pedestal', w: 1.7, dp: 1.7 }, 'home medieval sea'], ['Glowing map table', { st: 'solid', pp: 'light', cn: 0, or: 0, lc: '#7fe3ff', c: '#39434d', d: '#8fa3b0' }, 'scifi']];
const HEADS = Object.fromEntries(GROUPS), small = new Set(ITEMS.filter((x) => x.decor).map((x) => x.key));

// what a piece opens, in the words somebody may look for it by
const OPENS = { home: 'planet registry book', lore: 'lore cards library bookcase', documents: 'documents papers bookcase', boards: 'boards noticeboard', map: 'map globe planets', timeline: 'timeline clock', taxonomy: 'taxonomy species banner', economy: 'resources trade coins', careers: 'careers jobs badges', images: 'images pictures easel', languages: 'languages lectern', librarian: 'librarian', hatch: 'space stars telescope' };
const SAME = { registry: 'home', table: 'map' }; // the names rooms have for them

export const DECOR_SECTIONS = byType([
  ...CASE_STYLES.map(([st, l]) => ({ id: `case:${st}`, label: l, sub: 'fill it yourself', words: 'bookshelf bookcase books', act: 'case', st, icon: Library, ...kindOfObject('bookshelf', 'Furniture'), styles: [] })),
  ...MAP_TABLES.map(([l, how, styles], i) => ({ id: `maptable:${i}`, label: l, words: 'maps', act: 'map', how, icon: MapIcon, ...kindOfObject('maptable', 'Furniture'), styles: styles.split(' ') })),
  ...OBJECTS.filter((x) => !small.has(x.id)).map((x) => ({ ...x, act: 'plan', pic: `plan:${x.id}` })),
  ...Object.entries(PIECES).filter(([, p]) => p.group).map(([k, p]) => ({ id: `d:${k}`, label: p.name, words: `${HEADS[p.group]} ${OPENS[p.opens] || ''}`, act: 'small', k, pic: k, ...kindOfPiece(k, p.group) })),
  ...ROOMS.flatMap(([k, label]) => lentBy(k).map((x) => ({ id: `${x.from} ${x.q}`, label: x.name, sub: label.replace(/^From (an?|the) /, ''), words: `${label} ${OPENS[SAME[x.opens] || x.opens] || ''}`, act: 'room', x, icon: Armchair, like: x.name.toLowerCase(), ...kindOfLent(x.from, x.name) }))),
]);
if (lost().length) console.warn('furniture without a place of its own in lib/kinds.js', lost());
