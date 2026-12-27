import { OPENING_SECTIONS } from '@/lib/catalogue';
import { DECOR_SECTIONS } from '@/lib/room/decor/sections';
import { TREES, TREE_GROUPS } from '@/lib/landscape/trees';
import { HOUSE_SHELLS, SHELL_GROUPS } from '@/lib/landscape/houseShells';
import { houseId, openId, treeId } from './shelf';
import { CHARACTER_SECTIONS } from './characterLooks';

export { CHARACTER_SECTIONS };
// Every 3D model the app comes with that isn't part of a character, in sections: what furnishes rooms, then plants, buildings, doors and windows.
//   items: { id (see shelf.js), label, words, kind: what builds it (see bench.js), … }
const KINDS = { plan: (x) => ({ q: x.id }), small: (x) => ({ k: x.k }), case: (x) => ({ st: x.st }), map: (x) => ({ how: x.how }), room: (x) => ({ from: x.x.from, q: x.x.q, put: x.x.put }) };
export const APP_SECTIONS = [
  ...DECOR_SECTIONS.map((s) => ({ ...s, parts: s.parts.map(([head, l]) => [head, l.map((x) => ({ id: x.id, label: x.label, words: x.words, kind: x.act, ...KINDS[x.act](x) }))]) })),
  ...TREE_GROUPS.map((g, i) => ({ key: `trees:${i}`, label: g, icon: 'Trees', team: 'Trees and plants', parts: [['', Object.keys(TREES).filter((k) => TREES[k].group === i).map((k) => ({ id: treeId(k), label: TREES[k].name, words: `tree plant ${TREES[k].also || ''} ${g}`, kind: 'tree', tree: k }))]] })),
  ...SHELL_GROUPS.map((g) => ({ key: `houses:${g}`, label: `${g} (buildings)`, group: g, icon: 'Castle', team: 'Buildings', parts: [['', HOUSE_SHELLS.filter((s) => s.group === g).map((s) => ({ id: houseId(s.key), label: s.label, words: `building house ${g} ${s.about || ''}`, about: s.about, kind: 'house', house: s.key }))]] })),
  ...OPENING_SECTIONS.map((s) => ({ key: `open:${s.key}`, label: s.label, icon: s.icon, team: 'Doors and windows', parts: s.parts.map(([head, l]) => [head, l.map((x) => ({ id: openId(x.id), label: x.label, words: x.words, kind: 'open', open: x.id }))]) })),
];
