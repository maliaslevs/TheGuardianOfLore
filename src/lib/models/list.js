import { OPENING_SECTIONS } from '@/lib/catalogue';
import { DECOR_SECTIONS } from '@/lib/room/decor/sections';
import { TREES, TREE_GROUPS } from '@/lib/landscape/trees';
import { HOUSE_SHELLS, SHELL_GROUPS } from '@/lib/landscape/houseShells';
import { CREATURES, HOMES } from '@/lib/sea/creatures';
import { creaturePicture } from '@/lib/sea/cards';
import { READY } from '@/lib/beasts/ready';
import { beastPicture } from '@/lib/beasts/pictures';
import { beastId, houseId, openId, seaId, treeId } from './shelf';
import { CHARACTER_SECTIONS } from './characterLooks';

export { CHARACTER_SECTIONS };
// Every 3D model the app comes with that isn't part of a character, in sections: what furnishes rooms, then plants, buildings, doors and windows.
//   items: { id (see shelf.js), label, words, kind: what builds it (see bench.js), … }
const KINDS = { plan: (x) => ({ q: x.id }), small: (x) => ({ k: x.k }), case: (x) => ({ st: x.st }), map: (x) => ({ how: x.how }), room: (x) => ({ from: x.x.from, q: x.x.q, put: x.x.put }) };
const OLD_FISH = 'After “Fish (130)” by MATICS 0456 (CC BY 4.0), made smoother and given new movement.';
export const APP_SECTIONS = [
  ...DECOR_SECTIONS.map((s) => ({ ...s, parts: s.parts.map(([head, l]) => [head, l.map((x) => ({ id: x.id, label: x.label, words: x.words, kind: x.act, ...KINDS[x.act](x) }))]) })),
  ...TREE_GROUPS.map((g, i) => ({ key: `trees:${i}`, label: g, icon: 'Trees', team: 'Trees and plants', parts: [['', Object.keys(TREES).filter((k) => TREES[k].group === i).map((k) => ({ id: treeId(k), label: TREES[k].name, words: `tree plant ${TREES[k].also || ''} ${g}`, kind: 'tree', tree: k }))]] })),
  { key: 'sea', label: 'Sea creatures', icon: 'Fish', team: 'Sea creatures', parts: HOMES.map(([k, head]) => [head, CREATURES.filter((c) => c.homes[0] === k).map((c) => ({ id: seaId(c.id), label: c.name, words: `fish sea creature animal ocean underwater ${head} ${c.move}`, about: c.wave > 1 ? c.tale ? 'Out of the old stories. Let it into a planet’s waters in its Sea life window.' : '' : OLD_FISH, kind: 'sea', sea: c.id, picture: creaturePicture(c.id) }))]) },
  { key: 'beasts', label: 'Creatures', icon: 'PawPrint', team: 'Creatures', parts: [['Animal', 'Animals'], ['Fantasy', 'Out of stories'], ['Alien', 'From other worlds']].map(([sort, head]) => [head, READY.filter((r) => r.sort === sort).map((r) => ({ id: beastId(r.id), label: r.name, words: `creature beast monster animal ${sort} ${head}`, about: 'Make your own from it on a species card: 3D look, then Make a creature.', kind: 'beast', beast: r.id, picture: beastPicture(`start-${r.id}`) }))]) },
  ...SHELL_GROUPS.map((g) => ({ key: `houses:${g}`, label: `${g} (buildings)`, group: g, icon: 'Castle', team: 'Buildings', parts: [['', HOUSE_SHELLS.filter((s) => s.group === g).map((s) => ({ id: houseId(s.key), label: s.label, words: `building house ${g} ${s.about || ''}`, about: s.about, kind: 'house', house: s.key }))]] })),
  ...OPENING_SECTIONS.map((s) => ({ key: `open:${s.key}`, label: s.label, icon: s.icon, team: 'Doors and windows', parts: s.parts.map(([head, l]) => [head, l.map((x) => ({ id: openId(x.id), label: x.label, words: x.words, kind: 'open', open: x.id }))]) })),
];
