import { ITEMS, ITEM_GROUPS } from '@/lib/floorplanItems';
import { HOME_WORDS } from '@/lib/homeItems';
import { DEEP_WORDS } from '@/lib/deepItems';
import { OPENING_GROUPS, OPENING_KINDS } from '@/lib/floorplan';

// How furniture, stairs, doors and windows are set out to choose from, on the 2D plan and in the 3D rooms alike:
// a few sections, first by what a thing is and then by where it belongs (many things are in one of each), a search
// that knows other words for them, and what was starred and used last (see hooks/usePicks.js).
//   items: what floorplan objects are in a section, by name · groups: whole groups of them · decor: groups of the small decor of 3D rooms (room/decor/pieces.js)
const S = (key, label, icon, team, items = '', groups = [], decor = []) => ({ key, label, icon, team, items: items.split(/\s+/).filter(Boolean), groups, decor });
export const KIND = 'What it is', PLACE = 'Where it belongs';
export const SECTIONS = [
  S('seats', 'Seats and sofas', 'Sofa', KIND, 'chair sofa sofa_leather wing_chair chaise stool bench settle pew throne garden_bench driftwood_bench elf_chair dragon_throne hover_sofa egg_chair command_chair flightseat coachseat camp_seats toadstool_table rocking_horse shell_throne sea_king_throne shell_sofa', [], ['seats']),
  S('tables', 'Tables and desks', 'Table2', KIND, 'table table_round desk coffee_table bureau dressing_table card_table billiards scribe_desk round_council feast_table chess_table counter bar shop_counter elf_table toadstool_table float_table holo_desk galaxy_table maptable book_table fortune_table alchemy_table lab_bench shipwright_bench seed_bench dairy_bench altar coral_table sea_banquet mermaid_dresser'),
  S('beds', 'Beds', 'BedDouble', KIND, 'bed bed_double four_poster elf_bed bunk hammock cradle bedrolls chaise hover_bed capsule_bunks sleeppod cryo_tube clam_bed'),
  S('storage', 'Storage and shelves', 'Archive', KIND, 'wardrobe bookshelf library_wall shelves chest map_chest bureau larder ale_rack barrel crate sack crate_stack barrel_cradle sea_chest_big luggage cargo weapon_rack tool_rack oar_rack broom_rack herb_rack towel_rail potion_cabinet apothecary glass_case shop_shelves grain_bin grain_sacks goods_barrels neon_shelf suit_locker', [], ['storage']),
  S('stairs', 'Stairs, ladders and stages', 'TrendingUp', KIND, 'lift', ['Stairs & levels']),
  S('kitchen', 'Kitchen, food and drink', 'UtensilsCrossed', KIND, 'larder great_hearth ale_rack feast_table food_maker neon_bar vend_machine noodle_stall bakery_shelves cake_counter dairy_bench fruit_press hay', ['Kitchen & hearth', 'Tavern & storage'], ['kitchen', 'feast']),
  S('bath', 'Bathroom', 'Bath', KIND, 'bathtub bath_canopy shell_bath', ['Toilets & washing'], ['wash']),
  S('lights', 'Light and warmth', 'Lamp', KIND, 'lamp torch brazier fireplace great_hearth campfire camp_seats lightpost street_light stone_lantern harbour_lamp charge_post burner forge jelly_lamp coral_tree tide_crystal', [], ['lights']),
  S('books', 'Books, maps and papers', 'BookOpen', KIND, 'bookshelf library_wall map_chest maptable great_globe bureau scribe_desk spell_books spell_lectern book_table galaxy_table', [], ['docs']),
  S('ornaments', 'Ornaments, rugs and screens', 'Frame', KIND, 'rug banner statue plant long_clock folding_screen dressing_table great_globe mannequin fish_column bubble_wall', [], ['ornaments', 'wall', 'rugs', 'figures', 'tools']),
  S('music', 'Music and games', 'Music', KIND, 'chess_table arcade_game ships_bell shell_harp', ['Music & games']),
  S('castle', 'Castle and temple', 'Castle', PLACE, 'bookshelf four_poster', ['Castle & manor', 'Castle & dungeon', 'Temple & hall']),
  S('magic', 'Magic and fairy tales', 'Sparkles', PLACE, 'portal_ring', ['Spell & potion shop', 'Elves, dragons & fairies'], ['spells']),
  S('shops', 'Shops and market', 'Store', PLACE, '', ['Shops & market'], ['shop']),
  S('camp', 'Camp and siege', 'Tent', PLACE, 'cannon arms_display weapon_rack armor_stand yurt tipi campfire', ['Camp, training & siege']),
  S('graves', 'Graveyard and museum', 'Skull', PLACE, 'coffin sarcophagus bones dragon_skull glass_case', ['Graveyard & museum']),
  S('garden', 'Garden and trees', 'Trees', PLACE, 'plant fountain', ['Garden & landscape', 'Trees & bushes'], ['plants']),
  S('farm', 'Farm and animals', 'Tractor', PLACE, 'hay', ['Farm & harvest', 'Farm animals', 'Crops & orchards'], ['farm']),
  S('sea', 'Harbour, boats and ships', 'Anchor', PLACE, '', ['Ship', 'Harbour', 'Boats & ships'], ['sea']),
  S('undersea', 'Mermaids and Atlantis', 'Shell', PLACE, '', ['Mermaids & Atlantis'], ['mermaid']),
  S('caves', 'Caves and rocks', 'Mountain', PLACE, 'crystal_giant', ['Nature & cave']),
  S('world', 'Columns and monuments', 'Landmark', PLACE, 'pillar pillar_square obelisk', ['Columns of the world', 'Monuments of the world', 'Dwellings of the world']),
  S('future', 'Future and space', 'Rocket', PLACE, 'toilet_sci', ['Future home & city', 'Laboratory & machines', 'Spaceship'], ['scifi']),
  S('travel', 'Trains and vehicles', 'TrainFront', PLACE, 'hover_bike flying_car hover_skiff boiler', ['Vehicles']),
];
// what each room of a home is usually given is in groups with no section of their own
const LOOSE = { Furniture: 'seats', 'Living room & library': 'seats' };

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
export const OBJECTS = ITEMS.filter((x) => x.key !== 'decor' && x.group).map((x) => ({ id: x.key, label: x.label, group: x.group, words: `${x.group} ${HOME_WORDS[x.key] || DEEP_WORDS[x.key] || ''}` }));
const byId = new Map(OBJECTS.map((x) => [x.id, x]));
// → [{ ...a section, parts: [[heading or '', objects]…] }]
export const OBJECT_SECTIONS = SECTIONS.map((s) => {
  const own = s.items.map((k) => byId.get(k)).filter(Boolean), parts = s.groups.map((g) => [g, OBJECTS.filter((x) => x.group === g)]), had = new Set(parts.flatMap(([, l]) => l.map((x) => x.id))), rest = own.filter((x) => !had.has(x.id));
  const groups = parts.filter(([, l]) => l.length); return { ...s, parts: rest.length ? (s.team === KIND && rest.length > 3 ? [['', rest], ...groups] : [...groups, ['More', rest]]) : groups };
});
// what no section has yet goes with its group, so nothing can be missing
{ const had = new Set(OBJECT_SECTIONS.flatMap((s) => s.parts.flatMap(([, l]) => l.map((x) => x.id)))), left = OBJECTS.filter((x) => !had.has(x.id)); for (const g of ITEM_GROUPS) { const l = left.filter((x) => x.group === g); if (l.length) OBJECT_SECTIONS.find((s) => s.key === (LOOSE[g] || 'ornaments')).parts.push(['More', l]); } }
for (const s of OBJECT_SECTIONS) for (const [, l] of s.parts) for (const x of l) x.words += ` ${s.label}`;

// ── doors and windows ──
const OPEN_IN = [['doors', 'Doors', 'DoorClosed', ['Doors', 'Medieval doors', 'Doors of the world']], ['arches', 'Archways and gates', 'DoorOpen', ['Archways and gates', 'Doorways of the world']], ['windows', 'Windows', 'AppWindow', ['Windows', 'Windows of the world']]];
export const OPENINGS = OPENING_KINDS.map((k) => ({ id: k.key, label: k.label, group: k.group, words: k.group, width: k.width }));
export const OPENING_SECTIONS = OPEN_IN.map(([key, label, icon, groups], i) => ({ key, label, icon, team: '', parts: [...groups, ...(i ? [] : OPENING_GROUPS.filter((g) => !OPEN_IN.some((o) => o[3].includes(g))))].map((g) => [g, OPENINGS.filter((x) => x.group === g)]) }));
