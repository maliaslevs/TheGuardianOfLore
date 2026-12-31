import { ITEMS } from '@/lib/floorplanItems';
import { byType, kindOfObject } from '@/lib/kinds';
import { HOME_WORDS } from '@/lib/homeItems';
import { DEEP_WORDS } from '@/lib/deepItems';
import { TOWN_WORDS } from '@/lib/townItems';
import { OPENING_GROUPS, OPENING_KINDS } from '@/lib/floorplan';

// How furniture, stairs, doors and windows are set out to choose from, on the 2D plan and in the 3D rooms alike:
// by what a thing is for (see kinds.js), with its style as a filter, a search that knows other words for them,
// and what was starred and used last (see hooks/usePicks.js).

const ALIKE = ['sofa couch settee chesterfield divan daybed', 'armchair chair seat', 'stairs steps staircase stairway stairwell', 'ladder climb', 'stage platform dais podium raised floor loft', 'wardrobe closet armoire', 'shelves shelf bookshelf bookcase shelving', 'cupboard cabinet dresser', 'toilet loo lavatory privy wc', 'bath bathtub tub', 'basin sink', 'lamp light lantern candle chandelier sconce torch', 'rug carpet mat', 'plant pot flower', 'tree trees', 'fire fireplace hearth firepit campfire brazier', 'oven stove cooker range', 'barrel cask keg', 'crate box', 'chest trunk', 'table desk', 'boat ship', 'picture painting frame', 'statue sculpture', 'pillar column post', 'computer console terminal screen', 'potion bottle flask', 'sword weapon', 'armor armour', 'mirror looking', 'telescope spyglass', 'grave tomb tombstone gravestone', 'door doorway', 'arch archway', 'gate gateway portcullis', 'window glazing', 'curtain drape', 'counter bar', 'animal creature pet', 'piano keyboard', 'robot droid', 'elevator lift', 'hatch trapdoor', 'well water', 'bed bunk'].map((l) => l.split(' '));
const plain = (t) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f’']/g, ''), wordsOf = (t) => plain(t).split(/[^a-z0-9]+/).filter(Boolean);

// How well something matches what is looked for (0 is best), or −1 when it doesn't: every word has to be in it, or a word like it.
//   more: other words it can be found by, such as the groups it is in
export function matches(looked, label, more = '') {
  const L = wordsOf(label), all = plain(label), M = wordsOf(more); let sum = 0;
  for (const t of wordsOf(looked)) {
    const like = ALIKE.filter((l) => l.some((x) => x === t || x === t.replace(/s$/, '') || (t.length > 3 && x.startsWith(t)))).flat(), first = L.findIndex((x) => x.startsWith(t));
    const s = L.includes(t) || L.includes(`${t}s`) || L.includes(t.replace(/s$/, '')) ? 0 : first >= 0 ? 1  : M.some((x) => x.startsWith(t)) ? 3 : like.some((x) => L.includes(x) || L.includes(`${x}s`)) ? 4 : t.length > 2 && all.includes(t) ? 5 : like.some((x) => M.includes(x)) ? 6 : -1;
    if (s < 0) return -1; sum += s + (first > 0 ? 0.3 : 0);
  }
  return sum + L.length * 0.02;
}
// the items that match, the best first · items: { label, words }
export const findIn = (items, looked) => items.map((x, i) => [matches(looked, x.label, x.words), i, x]).filter((q) => q[0] >= 0).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map((q) => q[2]);

// ── the objects of a floorplan ──
export const OBJECTS = ITEMS.filter((x) => x.key !== 'decor' && x.group).map((x) => ({ id: x.key, label: x.label, group: x.group, words: `${x.group} ${HOME_WORDS[x.key] || DEEP_WORDS[x.key] || TOWN_WORDS[x.key] || ''}`, ...kindOfObject(x.key, x.group) }));
export const OBJECT_SECTIONS = byType(OBJECTS);

// ── doors and windows ──
const OPEN_IN = [['doors', 'Doors', 'DoorClosed', ['Doors', 'Medieval doors', 'Doors of the world']], ['arches', 'Archways and gates', 'DoorOpen', ['Archways and gates', 'Doorways of the world']], ['windows', 'Windows', 'AppWindow', ['Windows', 'Windows of the world']]];
export const OPENINGS = OPENING_KINDS.map((k) => ({ id: k.key, label: k.label, group: k.group, words: k.group, width: k.width }));
export const OPENING_SECTIONS = OPEN_IN.map(([key, label, icon, groups], i) => ({ key, label, icon, team: '', parts: [...groups, ...(i ? [] : OPENING_GROUPS.filter((g) => !OPEN_IN.some((o) => o[3].includes(g))))].map((g) => [g, OPENINGS.filter((x) => x.group === g)]) }));
