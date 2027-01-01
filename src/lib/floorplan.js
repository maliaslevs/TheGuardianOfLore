// Floorplans: building maps for houses, castles, temples, ships, caves and
// dungeons. A floorplan is a WorldMap (map_kind 'floorplan') whose
// canvas_data holds the plan:
//
//   { kind: 'floorplan', v: 2, cols, rows, unit, unit_label, style,       style: the drawing style (PLAN_STYLES)
//     floors: [{ id, name, level,
//       nodes: [[id, x, y]],                       wall ends, in squares
//       walls: [{ id, a, b, c?, s?, o? }],         c: bend point; s: line style;
//                                                  o: doors and windows [{ id, t, width, kind, flip }]
//       rooms: [{ id, name, floor, floor_color?, open?, lore_id?, at, walls }],   floor_color: the floor's own colour; lore_id: a linked lore card
//       items: [{ id, kind, x, y, w, h, rot, color?, label?, to? }] }] }   furniture, stairs (to: 'up' | 'down')
//
// Walls are drawn freely, straight or curved; every area they close in is a
// room (see floorplanGeom.js). cols × rows is the size of the sheet.
// Version 1 plans (rooms painted on squares) are turned into walls on load.
import { copyPools, drawPools, mapPool, movePool, poolBox, poolsIn, readPools, savedPools } from '@/lib/pools';
import { settleDock } from './docks';
import { fenceColour, fenceOf, fenceOwn, isFence } from '@/lib/fences';
import {
  DEFAULT_WALL_STYLE, normalize, syncRooms, wallPoints, nodeMap, nearestOnWall, addWall, newId, roomFaceAt, inPoly, qpt, splitWall,
} from '@/lib/floorplanGeom';
import { drawItem, layered } from '@/lib/floorplanItems';
import { stairTheme, themeHues } from '@/lib/stairTheme';
import { deflateSync, inflateSync, strFromU8, strToU8 } from 'three/examples/jsm/libs/fflate.module.js';

export const BUILDING_TYPES = [
  { key: 'house', label: 'House or cottage', floor: 'wood' },
  { key: 'inn', label: 'Inn, tavern or shop', floor: 'wood' },
  { key: 'temple', label: 'Temple or shrine', floor: 'tile' },
  { key: 'castle', label: 'Castle or keep', floor: 'stone' },
  { key: 'tower', label: 'Tower', floor: 'stone' },
  { key: 'manor', label: 'Manor or palace', floor: 'tile' },
  { key: 'dock', label: 'Dock, pier or harbour', floor: 'wood' },
  { key: 'ship', label: 'Sea ship', floor: 'wood' },
  { key: 'starship', label: 'Spaceship', floor: 'plate' },
  { key: 'vehicle', label: 'Train, carriage or other vehicle', floor: 'wood' },
  { key: 'cave', label: 'Cave', floor: 'rock' },
  { key: 'dungeon', label: 'Dungeon or crypt', floor: 'stone' },
  { key: 'other', label: 'Other building', floor: 'stone' },
];
// Whatever travels (ships of the sea and of space, trains, buses…): their storeys are decks, and those below the first are part of the hull, not cellars.
export const isShip = (type) => type === 'ship' || type === 'starship' || type === 'vehicle';
// What a building's roof is like on the 3D map, where it is not the usual one for its kind (kept with the plan: `top`)
export const ROOF_FORMS = [['', 'As usual'], ['gentle', 'Gently sloped'], ['steep', 'Steep'], ['flat', 'Flat'], ['battlements', 'Flat, with battlements'], ['dome', 'Domed'], ['mill', 'A windmill’s, with sails']];
export const hasRoofForm = (type) => !['ship', 'starship', 'vehicle', 'cave'].includes(type);
export const buildingType = (key) => BUILDING_TYPES.find((b) => b.key === key) || BUILDING_TYPES[BUILDING_TYPES.length - 1];

// Floor surfaces: base colour and the detail drawn on each square.
export const FLOOR_MATERIALS = [
  { key: 'stone', label: 'Stone flags', color: '#cbc4b5', line: '#a39a88' },
  { key: 'wood', label: 'Wooden boards', color: '#c99c66', line: '#a27645' },
  { key: 'tile', label: 'Tiles', color: '#ddd6c6', line: '#b9b09c' },
  { key: 'marble', label: 'Marble', color: '#ece8e1', line: '#cfc8bd' },
  { key: 'carpet', label: 'Carpet', color: '#9a4a42', line: '#7f3932' },
  { key: 'tatami', label: 'Tatami mats (Japan)', color: '#cfc48c', line: '#5a5f3c' },
  { key: 'mosaic', label: 'Roman mosaic', color: '#ddd0b4', line: '#8a6a4c' },
  { key: 'zellige', label: 'Star tiles, zellige (Morocco)', color: '#7fb0b4', line: '#33686f' },
  { key: 'dirt', label: 'Earth', color: '#b29473', line: '#957859' },
  { key: 'hay', label: 'Earth strewn with hay', color: '#d0b083', line: '#ecd48f' },
  { key: 'straw', label: 'Deep straw', color: '#dcc084', line: '#b08f4c' },
  { key: 'barn', label: 'Old barn boards', color: '#a68660', line: '#75593a' },
  { key: 'plate', label: 'Metal deck plates', color: '#8a949d', line: '#626c75' },
  { key: 'cobble', label: 'Stable cobbles', color: '#b5ab9c', line: '#7f7568' },
  { key: 'tilled', label: 'Ploughed field', color: '#8a6848', line: '#6a4d33' },
  { key: 'rock', label: 'Cave rock', color: '#a59c90', line: '#867d72' },
  { key: 'grass', label: 'Grass or garden', color: '#9bb874', line: '#7f9c5b' },
  { key: 'water', label: 'Water', color: '#7fb0cf', line: '#5f93b5' },
];
export const material = (key) => FLOOR_MATERIALS.find((m) => m.key === key) || FLOOR_MATERIALS[0];

// How a wall (or a room's outline) is drawn.
export const LINE_STYLES = [
  { key: 'solid', label: 'Solid' },
  { key: 'dashed', label: 'Dashed' },
  { key: 'dotted', label: 'Dotted' },
  { key: 'dashdot', label: 'Dash-dot' },
  { key: 'double', label: 'Double' },
  { key: 'fence', label: 'Fence' },
  { key: 'rough', label: 'Rough rock' },
  { key: 'glass', label: 'Greenhouse' },
  { key: 'none', label: 'No line' },
];
// Doors and windows set into walls. width: in metres (turned into squares by the plan's scale when placed).
// The others are made like one of the seven first ones (base) at their own size:
// h = a door's height in metres; lo / hi = a window's sill and top (for a room 2.8 m high);
// round = arched top, square = never arched, form = its outline (FORMS), glass = glazed door, planks = a plank door,
// style = how it is made (lib/doors.js), see = you can see through it.
export const OPENING_KINDS = [
  { key: 'door', label: 'Door', width: 1, group: 'Doors' },
  { key: 'double', label: 'Double door', width: 2, group: 'Doors' },
  { key: 'arch', label: 'Archway or opening', width: 1.5, group: 'Archways and gates' },
  { key: 'secret', label: 'Secret door', width: 1, group: 'Doors' },
  { key: 'gate', label: 'Gate or portcullis', width: 2, group: 'Archways and gates' },
  { key: 'window', label: 'Window', width: 1, group: 'Windows' },
  { key: 'slit', label: 'Arrow slit', width: 0.4, group: 'Windows' },
  { key: 'door_narrow', label: 'Narrow door', width: 0.8, base: 'door', h: 2.0, group: 'Doors' },
  { key: 'door_low', label: 'Low round door', width: 0.9, base: 'door', h: 1.6, round: true, group: 'Doors' },
  { key: 'door_round', label: 'Arched door', width: 1.1, base: 'door', h: 2.4, round: true, group: 'Doors' },
  { key: 'door_glass', label: 'Glass door', width: 1.2, base: 'door', h: 2.2, glass: true, square: true, group: 'Doors' },
  { key: 'door_wide', label: 'Wide door', width: 1.4, base: 'door', h: 2.3, group: 'Doors' },
  { key: 'double_glass', label: 'French doors', width: 1.8, base: 'double', h: 2.5, glass: true, square: true, group: 'Doors' },
  { key: 'barn', label: 'Barn door', width: 2.4, base: 'double', h: 2.8, planks: true, square: true, group: 'Doors' },
  { key: 'double_grand', label: 'Grand double door', width: 2.6, base: 'double', h: 3.3, round: true, group: 'Doors' },
  { key: 'door_plank', label: 'Rough plank door', width: 0.95, base: 'door', h: 2.0, square: true, style: 'planks', group: 'Medieval doors' },
  { key: 'door_bound', label: 'Iron-bound oak door', width: 1.1, base: 'door', h: 2.35, round: true, style: 'bound', group: 'Medieval doors' },
  { key: 'door_studded', label: 'Studded castle door', width: 1.2, base: 'door', h: 2.6, form: 'gothic', style: 'studded', group: 'Medieval doors' },
  { key: 'door_chapel', label: 'Chapel door with curled hinges', width: 1.15, base: 'door', h: 2.6, form: 'gothic', style: 'scroll', group: 'Medieval doors' },
  { key: 'door_dungeon', label: 'Dungeon door with a barred hatch', width: 1, base: 'door', h: 2.0, square: true, style: 'dungeon', group: 'Medieval doors' },
  { key: 'door_cell', label: 'Cell door of iron bars', width: 1, base: 'door', h: 2.1, square: true, style: 'cell', see: true, group: 'Medieval doors' },
  { key: 'door_tavern', label: 'Tavern door with a round window', width: 1, base: 'door', h: 2.15, square: true, style: 'tavern', group: 'Medieval doors' },
  { key: 'door_leaded', label: 'Door with leaded glass', width: 1.05, base: 'door', h: 2.3, round: true, style: 'leaded', group: 'Medieval doors' },
  { key: 'door_stable', label: 'Stable door in two halves', width: 1.1, base: 'door', h: 2.15, square: true, style: 'split', group: 'Medieval doors' },
  { key: 'door_carved', label: 'Carved oak door', width: 1.1, base: 'door', h: 2.35, square: true, style: 'carved', group: 'Medieval doors' },
  { key: 'door_circle', label: 'Round burrow door', width: 1.9, base: 'door', h: 1.9, form: 'round', style: 'burrow', group: 'Medieval doors' },
  { key: 'double_bound', label: 'Iron-bound castle doors', width: 2.4, base: 'double', h: 3.1, round: true, style: 'bound', group: 'Medieval doors' },
  { key: 'double_cathedral', label: 'Cathedral doors', width: 2.4, base: 'double', h: 3.5, form: 'gothic', style: 'scroll', group: 'Medieval doors' },
  { key: 'double_studded', label: 'Studded great doors', width: 2.6, base: 'double', h: 3.3, round: true, style: 'studded', group: 'Medieval doors' },
  { key: 'double_carved', label: 'Carved hall doors', width: 2, base: 'double', h: 2.8, square: true, style: 'carved', group: 'Medieval doors' },
  { key: 'double_wicket', label: 'Great doors with a small door in them', width: 3, base: 'double', h: 3.6, round: true, style: 'wicket', group: 'Medieval doors' },
  { key: 'door_iron', label: 'Riveted iron door', width: 1.1, base: 'door', h: 2.15, square: true, style: 'plate', group: 'Doors' },
  { key: 'door_hatch', label: 'Ship’s hatch with a wheel', width: 1, base: 'door', h: 2.0, form: 'octagon', style: 'hatch', group: 'Doors' },
  { key: 'gate_portcullis', label: 'Portcullis', width: 2.4, base: 'gate', h: 3.2, style: 'portcullis', see: true, group: 'Archways and gates' },
  { key: 'gate_wrought', label: 'Wrought-iron gates', width: 2.2, base: 'gate', h: 2.8, round: true, style: 'wrought', see: true, group: 'Archways and gates' },
  { key: 'gate_logs', label: 'Palisade gate of logs', width: 2.4, base: 'gate', h: 2.8, square: true, style: 'logs', group: 'Archways and gates' },
  { key: 'gate_drawbridge', label: 'Raised drawbridge', width: 3, base: 'gate', h: 3.6, square: true, style: 'drawbridge', group: 'Archways and gates' },
  { key: 'arch_pointed', label: 'Pointed archway', width: 1.8, base: 'arch', h: 2.9, form: 'gothic', group: 'Archways and gates' },
  { key: 'arch_horseshoe', label: 'Horseshoe archway', width: 1.9, base: 'arch', h: 2.8, form: 'horseshoe', group: 'Archways and gates' },
  { key: 'arch_moon', label: 'Moon gate, a full circle', width: 2.4, base: 'arch', h: 2.4, form: 'round', group: 'Archways and gates' },
  { key: 'arch_square', label: 'Square opening', width: 1.2, base: 'arch', h: 2.2, square: true, group: 'Archways and gates' },
  { key: 'arch_round', label: 'Round archway', width: 2.2, base: 'arch', h: 3, round: true, group: 'Archways and gates' },
  { key: 'arch_cave', label: 'Cave entrance', width: 2, base: 'arch', h: 2.4, form: 'cave', group: 'Archways and gates' },
  { key: 'gate_small', label: 'Small gate', width: 1.3, base: 'gate', h: 2.3, group: 'Archways and gates' },
  { key: 'window_small', label: 'Small window', width: 0.6, base: 'window', lo: 1.25, hi: 1.8, group: 'Windows' },
  { key: 'window_tall', label: 'Tall narrow window', width: 0.8, base: 'window', lo: 0.45, hi: 2.4, square: true, group: 'Windows' },
  { key: 'window_arched', label: 'Arched window', width: 1.2, base: 'window', lo: 0.85, hi: 2.45, round: true, group: 'Windows' },
  { key: 'window_high', label: 'High strip window', width: 1.8, base: 'window', lo: 1.9, hi: 2.4, square: true, group: 'Windows' },
  { key: 'window_wide', label: 'Wide window', width: 2.2, base: 'window', lo: 0.9, hi: 2.0, square: true, group: 'Windows' },
  { key: 'window_round', label: 'Round window', width: 1, base: 'window', lo: 1.1, hi: 2.1, form: 'round', group: 'Windows' },
  { key: 'window_oval', label: 'Oval window', width: 0.8, base: 'window', lo: 0.9, hi: 2.1, form: 'round', group: 'Windows' },
  { key: 'window_rose', label: 'Rose window', width: 2, base: 'window', lo: 0.6, hi: 2.6, form: 'round', rose: true, group: 'Windows' },
  { key: 'window_gothic', label: 'Gothic pointed window', width: 1.1, base: 'window', lo: 0.6, hi: 2.5, form: 'gothic', group: 'Windows' },
  { key: 'window_lancet', label: 'Lancet window', width: 0.5, base: 'window', lo: 0.6, hi: 2.5, form: 'lancet', group: 'Windows' },
  { key: 'window_fan', label: 'Half-round fan window', width: 1.6, base: 'window', lo: 1.7, hi: 2.5, form: 'half', group: 'Windows' },
  { key: 'window_quatrefoil', label: 'Quatrefoil window', width: 1, base: 'window', lo: 1.2, hi: 2.2, form: 'quatrefoil', group: 'Windows' },
  { key: 'window_hexagon', label: 'Hexagonal window', width: 0.95, base: 'window', lo: 1.05, hi: 2.15, form: 'hexagon', group: 'Windows' },
  { key: 'window_octagon', label: 'Octagonal window', width: 1, base: 'window', lo: 1.1, hi: 2.1, form: 'octagon', group: 'Windows' },
  { key: 'window_diamond', label: 'Diamond window', width: 1, base: 'window', lo: 1.1, hi: 2.1, form: 'diamond', group: 'Windows' },
  { key: 'window_triangle', label: 'Triangular window', width: 1.4, base: 'window', lo: 1.4, hi: 2.4, form: 'triangle', group: 'Windows' },
  { key: 'window_trapezoid', label: 'Tapered window', width: 1.2, base: 'window', lo: 0.9, hi: 2.1, form: 'tapered', group: 'Windows' },
  { key: 'window_keyhole', label: 'Keyhole window', width: 0.9, base: 'window', lo: 0.7, hi: 2.4, form: 'keyhole', group: 'Windows' },
  { key: 'window_floor', label: 'Floor-to-ceiling window', width: 2.6, base: 'window', lo: 0.06, hi: 2.5, square: true, group: 'Windows' },
  { key: 'door_shoji', label: 'Shoji paper screen (Japan)', width: 1.7, base: 'double', h: 2.1, square: true, style: 'shoji', c: '#8a6440', group: 'Doors of the world' },
  { key: 'door_changho', label: 'Lattice paper doors (Korea)', width: 1.6, base: 'double', h: 2.1, square: true, style: 'lattice', c: '#6f4a2c', group: 'Doors of the world' },
  { key: 'door_palace', label: 'Studded palace gates (China)', width: 2.6, base: 'double', h: 3.1, square: true, style: 'palace', c: '#a02a24', mc: '#d9ac45', group: 'Doors of the world' },
  { key: 'door_star', label: 'Star-patterned doors (Morocco)', width: 2, base: 'double', h: 3, form: 'horseshoe', style: 'stars', c: '#2f6f78', mc: '#c9a04a', group: 'Doors of the world' },
  { key: 'door_haveli', label: 'Haveli doors with brass bosses (India)', width: 2, base: 'double', h: 2.9, form: 'cusped', style: 'haveli', c: '#6a3f24', mc: '#d0a23e', group: 'Doors of the world' },
  { key: 'door_swahili', label: 'Carved Swahili doors (Zanzibar)', width: 2, base: 'double', h: 2.8, square: true, style: 'swahili', c: '#5b3a22', mc: '#cda043', group: 'Doors of the world' },
  { key: 'door_granary', label: 'Carved granary door (Dogon, Mali)', width: 0.9, base: 'door', h: 1.7, square: true, style: 'granary', c: '#7a5433', group: 'Doors of the world' },
  { key: 'door_stave', label: 'Stave-church door (Norway)', width: 1.1, base: 'door', h: 2.5, round: true, style: 'stave', c: '#4b3626', group: 'Doors of the world' },
  { key: 'door_bronze', label: 'Bronze temple doors (Rome)', width: 2.4, base: 'double', h: 3.6, square: true, style: 'bronze', c: '#5f7a63', mc: '#b08a48', group: 'Doors of the world' },
  { key: 'door_georgian', label: 'Six-panel door with a fanlight (Georgian)', width: 1.15, base: 'door', h: 2.8, round: true, style: 'georgian', c: '#23483c', mc: '#d2ab54', group: 'Doors of the world' },
  { key: 'door_nouveau', label: 'Art Nouveau door', width: 1.2, base: 'door', h: 2.6, form: 'parabola', style: 'nouveau', c: '#5d6b44', group: 'Doors of the world' },
  { key: 'door_deco', label: 'Art Deco sunburst doors', width: 1.8, base: 'double', h: 2.7, form: 'stepped', style: 'deco', c: '#22262c', mc: '#d3aa55', group: 'Doors of the world' },
  { key: 'door_bamboo', label: 'Bamboo door (South-east Asia)', width: 0.95, base: 'door', h: 2, square: true, style: 'bamboo', c: '#b8a05c', group: 'Doors of the world' },
  { key: 'arch_inca', label: 'Trapezoid doorway (Inca)', width: 1.3, h: 2.4, form: 'trapezoid', base: 'arch', group: 'Doorways of the world' },
  { key: 'arch_maya', label: 'Corbelled arch (Maya)', width: 1.7, h: 3, form: 'corbel', base: 'arch', group: 'Doorways of the world' },
  { key: 'arch_pueblo', label: 'T-shaped doorway (Ancestral Pueblo)', width: 1.3, h: 2.2, form: 'tshape', base: 'arch', group: 'Doorways of the world' },
  { key: 'arch_cusped', label: 'Cusped arch (Mughal India)', width: 1.9, h: 2.9, form: 'cusped', base: 'arch', group: 'Doorways of the world' },
  { key: 'arch_ogee', label: 'Ogee arch (Venice and Persia)', width: 1.7, h: 3, form: 'ogee', base: 'arch', group: 'Doorways of the world' },
  { key: 'arch_trefoil', label: 'Trefoil arch', width: 1.7, h: 2.8, form: 'trefoil', base: 'arch', group: 'Doorways of the world' },
  { key: 'arch_tudor', label: 'Four-centred arch (Tudor and Timurid)', width: 2, h: 2.6, form: 'tudor', base: 'arch', group: 'Doorways of the world' },
  { key: 'arch_earth', label: 'Earthen parabola arch (West Africa)', width: 1.6, h: 2.6, form: 'parabola', base: 'arch', group: 'Doorways of the world' },
  { key: 'arch_plum', label: 'Plum-blossom doorway (China)', width: 2.2, h: 2.2, form: 'plum', base: 'arch', group: 'Doorways of the world' },
  { key: 'arch_stepped', label: 'Stepped doorway (Mesopotamia, Art Deco)', width: 1.8, h: 2.8, form: 'stepped', base: 'arch', group: 'Doorways of the world' },
  { key: 'window_shoji', label: 'Shoji window (Japan)', width: 1.6, base: 'window', lo: 0.7, hi: 2.1, form: 'plain', bars: 'shoji', group: 'Windows of the world' },
  { key: 'window_ice', label: 'Cracked-ice lattice (China)', width: 1.2, base: 'window', lo: 0.9, hi: 2.1, form: 'plain', bars: 'ice', group: 'Windows of the world' },
  { key: 'window_steps', label: 'Garden lattice window (China)', width: 1.2, base: 'window', lo: 0.9, hi: 2.1, form: 'plain', bars: 'steps', group: 'Windows of the world' },
  { key: 'window_fanshape', label: 'Fan-shaped window (China)', width: 1.6, base: 'window', lo: 1.1, hi: 2.1, form: 'fan', bars: 'steps', group: 'Windows of the world' },
  { key: 'window_plum', label: 'Plum-blossom window (China)', width: 1.1, base: 'window', lo: 1, hi: 2.1, form: 'plum', bars: 'ice', group: 'Windows of the world' },
  { key: 'window_mashrabiya', label: 'Mashrabiya screen (Egypt and Arabia)', width: 1.3, base: 'window', lo: 0.7, hi: 2.3, form: 'plain', bars: 'screen', group: 'Windows of the world' },
  { key: 'window_star', label: 'Eight-pointed star window (Islamic)', width: 1.1, base: 'window', lo: 1, hi: 2.1, form: 'star8', bars: 'stars', group: 'Windows of the world' },
  { key: 'window_girih', label: 'Star-tracery window (Persia)', width: 1.3, base: 'window', lo: 0.7, hi: 2.5, form: 'tudor', bars: 'stars', group: 'Windows of the world' },
  { key: 'window_jali', label: 'Pierced stone jali (India)', width: 1.3, base: 'window', lo: 0.7, hi: 2.4, form: 'cusped', bars: 'jali', group: 'Windows of the world' },
  { key: 'window_ogee', label: 'Ogee window (Venice)', width: 1, base: 'window', lo: 0.6, hi: 2.5, form: 'ogee', bars: 'twin', group: 'Windows of the world' },
  { key: 'window_twin', label: 'Twin arched window (Romanesque)', width: 1.3, base: 'window', lo: 0.8, hi: 2.4, form: 'arc', bars: 'twin', group: 'Windows of the world' },
  { key: 'window_trefoil', label: 'Trefoil window', width: 1, base: 'window', lo: 1.1, hi: 2.2, form: 'trefoil', bars: 'diamond', group: 'Windows of the world' },
  { key: 'window_leaded', label: 'Leaded casement (Tudor)', width: 1.4, base: 'window', lo: 0.9, hi: 2, form: 'plain', bars: 'diamond', group: 'Windows of the world' },
  { key: 'window_sash', label: 'Sash window (Georgian)', width: 1.1, base: 'window', lo: 0.7, hi: 2.3, form: 'plain', bars: 'sash', group: 'Windows of the world' },
  { key: 'window_fanlight', label: 'Arched window with a fanlight', width: 1.3, base: 'window', lo: 0.6, hi: 2.5, form: 'arc', bars: 'fan', group: 'Windows of the world' },
  { key: 'window_inca', label: 'Trapezoid window (Inca)', width: 0.7, base: 'window', lo: 1, hi: 1.9, form: 'trapezoid', group: 'Windows of the world' },
  { key: 'window_deco', label: 'Sunburst window (Art Deco)', width: 1.4, base: 'window', lo: 0.8, hi: 2.3, form: 'stepped', bars: 'rays', group: 'Windows of the world' },
  { key: 'window_nouveau', label: 'Vine-traced window (Art Nouveau)', width: 1.2, base: 'window', lo: 0.7, hi: 2.4, form: 'parabola', bars: 'vines', group: 'Windows of the world' },
];
// the kinds whose name or group has all the words looked for: [[group, kinds]…]
export const findOpenings = (words = '') => { const w = words.toLowerCase().split(/\s+/).filter(Boolean); return OPENING_GROUPS.map((g) => [g, OPENING_KINDS.filter((k) => k.group === g && w.every((q) => `${k.label} ${g}`.toLowerCase().includes(q)))]).filter(([, l]) => l.length); };
export const OPENING_GROUPS = ['Doors', 'Medieval doors', 'Doors of the world', 'Archways and gates', 'Doorways of the world', 'Windows', 'Windows of the world'];
export const openingKind = (k) => OPENING_KINDS.find((o) => o.key === k) || OPENING_KINDS[0];
// The outline of a window that isn't square. t: from −1 at one side to 1 at the other · → [its lower edge, its upper edge], from 0 at the bottom to 1 at the top
const arcOf = (a) => Math.sqrt(Math.max(0, 1 - a * a)), pointed = (a) => Math.sqrt(Math.max(0, 4 - (1 + a) ** 2)) / Math.sqrt(3);
const petals = Array.from({ length: 5 }, (_, i) => { const p = Math.PI * (0.5 + i * 0.4); return [Math.cos(p) * 0.52, Math.sin(p) * 0.52]; });
const FORMS = {
  plain: () => [0, 1], arc: (a) => [0, 0.68 + 0.32 * arcOf(a)], trapezoid: (a) => [0, a <= 0.76 ? 1 : (1 - a) / 0.24], tshape: (a) => [a <= 0.56 ? 0 : 0.42, 1], parabola: (a) => [0, 1 - a ** 2.5], stepped: (a) => [0, a <= 0.5 ? 1 : a <= 0.76 ? 0.89 : 0.78],
  corbel: (a) => [0, 1 - 0.09 * Math.min(5, Math.floor(a * 6 + 1e-9))], star8: (a) => { const h = Math.max(a <= 0.707 ? 0.707 : 0, 1 - a) / 2; return [0.5 - h, 0.5 + h]; },
  ogee: (a) => [0, 0.58 + 0.42 * (a >= 0.5 ? 0.5 * arcOf((a - 0.5) * 2) : 1 - 0.5 * arcOf(1 - a * 2))], tudor: (a) => [0, 0.76 + 0.24 * (a >= 0.74 ? 0.5 * arcOf((a - 0.74) / 0.26) : 0.5 + 0.5 * (1 - a / 0.74))],
  trefoil: (a) => [0, Math.max(a <= 0.52 ? 0.74 + 0.26 * arcOf(a / 0.52) : 0, a >= 0.2 ? 0.52 + 0.26 * arcOf((a - 0.6) / 0.4) : 0)], cusped: (a) => { const q = Math.asin(a); return [0, 0.54 + 0.37 * Math.cos(q) + 0.09 * Math.abs(Math.cos(q * 4)) * (1 - 0.5 * a)]; },
  plum: (a) => { let lo = 0, hi = 0; for (const [x, y] of petals) for (const s of [-1, 1]) { const d = 0.48 ** 2 - (s * a - x) ** 2; if (d > 0) { hi = Math.max(hi, y + Math.sqrt(d)); lo = Math.min(lo, y - Math.sqrt(d)); } } return [(lo + 0.9) / 1.9, (hi + 0.9) / 1.9]; },
  fan: (a) => [Math.min(0.72, Math.max(0.3 * (1 - a * a), ((a - 0.66) / 0.34) * 0.72)), 0.74 + 0.26 * (1 - a * a)],
  round: (a) => [0.5 - arcOf(a) / 2, 0.5 + arcOf(a) / 2], half: (a) => [0, arcOf(a)], gothic: (a) => [0, 0.55 + 0.45 * pointed(a)], lancet: (a) => [0, 0.74 + 0.26 * pointed(a)],
  quatrefoil: (a) => { const h = Math.max(a <= 0.5 ? 0.5 + Math.sqrt(0.25 - a * a) : 0, Math.sqrt(Math.max(0, 0.25 - (a - 0.5) ** 2))) / 2; return [0.5 - h, 0.5 + h]; },
  hexagon: (a) => [0.25 * a, 1 - 0.25 * a], octagon: (a) => { const e = Math.max(0, a - 0.414) * 0.5; return [e, 1 - e]; }, diamond: (a) => [a / 2, 1 - a / 2], triangle: (a) => [0, 1 - a],
  horseshoe: (a) => [a <= 0.82 ? 0 : 0.64 - 0.36 * arcOf(a), 0.64 + 0.36 * arcOf(a)],
  tapered: (a) => [0, a <= 0.6 ? 1 : (1 - a) / 0.4], keyhole: (a) => [a <= 0.55 ? 0 : 0.66 - 0.34 * arcOf(a), 0.66 + 0.34 * arcOf(a)],
};
// A cave's mouth: every one different. Its form says which: "cave~<seed>~<sort>[~r]", sort: a lopsided arch,
// s a low wide mouth, c a tall crack; r: seen from the other side of the wall.
const mouths = new Map();
function mouthOf(form) {
  const key = form.replace(/~r$/, ''); let m = mouths.get(key); if (m) return m;
  const [, seed = '7', sort = 'a'] = key.split('~'); let q = (+seed || 7) * 7919 + 13; const rnd = (a = 0, b = 1) => { q = (q * 48271) % 2147483647; return a + ((q % 100003) / 100003) * (b - a); }; rnd(); rnd();
  const peak = rnd(-0.45, 0.45), p = sort === 's' ? rnd(3, 5) : sort === 'c' ? rnd(1, 1.4) : rnd(1.7, 2.7), e = sort === 'c' ? 1 : 1 / rnd(1.7, 2.3), foot = rnd(0.08, 0.2), rough = sort === 's' ? 1.25 : 1, waves = [[rnd(2.2, 4), 0.07], [rnd(5, 8), 0.05], [rnd(10, 14), 0.028], [rnd(19, 25), 0.015]].map(([k, a]) => [k, a * rough, rnd(0, 6.28)]), lip = [rnd(0.02, 0.07), rnd(0.02, 0.07)], reach = [rnd(0.12, 0.3), rnd(0.12, 0.3)];
  const up = (t) => { const x = Math.min(1, t < peak ? (peak - t) / (1 + peak) : (t - peak) / (1 - peak)); return Math.max(0, (1 - x ** p) ** e + waves.reduce((s, [k, a, o]) => s + a * Math.sin(k * t + o), 0) * (1 - x ** 6)); };
  let most = 0; for (let i = 0; i <= 80; i++) most = Math.max(most, up(i / 40 - 1));
  m = (t) => { const s = t < 0 ? 0 : 1, a = Math.abs(t); return [a > 1 - reach[s] ? lip[s] * ((a - 1 + reach[s]) / reach[s]) ** 1.5 : 0, foot + (1 - foot) * Math.min(1, up(t) / most)]; }; // (stones at its feet, never across the middle)
  mouths.set(key, m); if (mouths.size > 300) mouths.delete(mouths.keys().next().value); return m;
}
const isMouth = (form) => form.startsWith('cave');
// The outline an opening has: its kind's, or its own for a cave's mouth. wide, high: in metres · rev: seen along the wall from its other end
const seedOf = (o) => o?.sd || [...(o?.id || '7')].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) % 99991, 7);
export const openingForm = (o, wide = 1, high = 1, rev = false) => { const { form } = openingKind(o.kind); return form !== 'cave' ? form : `cave~${seedOf(o)}~${wide / high > 1.3 ? 's' : wide / high < 0.62 ? 'c' : 'a'}${rev ? '~r' : ''}`; };
export const newSeed = () => 1 + Math.floor(Math.random() * 99990);
// …and what is its own about a new one, to suit the wall it goes in: { sd, width (m), hi (m) }, or nothing for other kinds. long, high: the wall's, in metres
export function suitTo(kind, long, high, sd = newSeed()) {
  if (openingKind(kind).form !== 'cave') return null; const r = (n) => ((sd * n) % 997) / 997, top = Math.max(0.9, high - 0.35), r2 = (v) => Math.round(v * 100) / 100;
  const sort = long < 1.7 || (high > 3.4 && r(17) < 0.5) ? 'c' : long > 4 && r(29) < 0.5 ? 's' : 'a', most = Math.max(0.55, Math.min(long - 0.1, long * 0.75));
  if (sort === 'c') { const hi = Math.min(top, 2.1 + r(41) * 1.9); return { sd, width: r2(Math.min(most, Math.max(0.7, hi * (0.36 + r(53) * 0.2)))), hi: r2(hi) }; }
  if (sort === 's') { const width = Math.min(most, 2.7 + r(41) * 1.6); return { sd, width: r2(width), hi: r2(Math.min(top, Math.max(1.6, width * (0.5 + r(53) * 0.18)))) }; }
  const width = Math.min(most, 1.4 + r(41) * 1.3); return { sd, width: r2(width), hi: r2(Math.min(top, Math.max(1.8, width * (1 + r(53) * 0.35)))) };
}
export const formEdges = (form, t) => (isMouth(form) ? mouthOf(form)(Math.max(-1, Math.min(1, form.endsWith('~r') ? -t : t))) : FORMS[form](Math.min(1, Math.abs(t))));
const MOUTH_STOPS = Array.from({ length: 61 }, (_, i) => Math.round(Math.sin(((i / 60) * 2 - 1) * 1.2) / Math.sin(1.2) * 1e4) / 1e4);
const rounded = Array.from({ length: 25 }, (_, i) => -Math.cos((i / 24) * Math.PI)), TURNS = { trapezoid: [0.76], tshape: [0.559, 0.561], stepped: [0.499, 0.501, 0.759, 0.761], corbel: [1, 2, 3, 4, 5].flatMap((i) => [i / 6 - 0.001, i / 6 + 0.001]), star8: [0.293, 0.706, 0.708], ogee: [0.5, 0.06, 0.15], tudor: [0.74], trefoil: [0.12, 0.35, 0.46, 0.51, 0.55, 0.7, 0.85], cusped: [0.1, 0.19, 0.2923, 0.38, 0.47, 0.56, 0.65, 0.78, 0.8315, 0.86], plum: [0.05, 0.1, 0.31, 0.42, 0.55, 0.65, 0.8, 0.9], fan: [0.66, 0.8], quatrefoil: [0.5], octagon: [0.414], tapered: [0.6], keyhole: [0.549, 0.551], horseshoe: [0.819, 0.821] };
// where to divide it, so that its corners and curves come out right
export const formStops = (form) => isMouth(form) ? MOUTH_STOPS : [...new Set([...(['hexagon', 'octagon', 'diamond', 'triangle', 'tapered', 'plain', 'trapezoid', 'tshape', 'stepped', 'corbel', 'star8'].includes(form) ? [-1, 0, 1] : rounded), 0, ...(TURNS[form] || []).flatMap((v) => [-v, v])])].sort((a, b) => a - b);
// Its outline as points [t, height], going round once
export const formOutline = (form) => { const T = formStops(form), at = (k) => (t) => [t, formEdges(form, t)[k]]; const all = [...T.map(at(1)), ...T.slice().reverse().map(at(0))]; return all.filter((p, i) => { const q = all[(i + all.length - 1) % all.length]; return Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) > 1e-4; }); };
// which of the seven first kinds it is made like
export const openingBase = (k) => { const v = OPENING_KINDS.find((o) => o.key === k); return v ? v.base || v.key : k || 'door'; };
// its own [sill, top] in metres, or null for the first kinds (they keep their usual size)
export const openingSize = (k, tall = 1) => { const v = OPENING_KINDS.find((o) => o.key === k); return !v?.base ? null : v.form && v.lo != null ? ((m, h) => [m - h, m + h])(((v.lo + v.hi) / 2) * tall, (v.hi - v.lo) / 2) /* (a round one stays round) */ : v.lo != null ? [v.lo * tall, v.hi * tall] : [0, v.h]; };
export const isDoor = (k) => ['door', 'double'].includes(openingBase(k));
// How high an opening on the plan is, [bottom, top] in metres: its own (o.lo, o.hi, set by hand) or its kind's.
// tall: how much taller than usual the room is (windows grow with it).
const PASS_H = { door: 2.1, double: 2.3, arch: 2.5, secret: 2.1, gate: 3.1 };
export const isWindow = (k) => ['window', 'slit'].includes(openingBase(k));
export const openingHeights = (o, tall = 1) => {
  const b = openingBase(o.kind), d = openingSize(o.kind, tall) || (b === 'window' ? [0.9 * tall, 2.1 * tall] : b === 'slit' ? [0.8 * tall, 2.2 * tall] : [0, PASS_H[b] || 2.1]);
  return [isWindow(o.kind) ? o.lo ?? d[0] : d[0], o.hi ?? d[1]];
};

// Windows can be over and under each other in a high wall, where neither covers the other.
// → from where to where an opening reaches, up the wall; one that has not been moved by hand depends on the room, so it counts for the most it could be
export const bandOf = (o) => (!isWindow(o.kind) ? [0, o.hi ?? openingHeights(o, 1.7)[1]] : o.lo != null && o.hi != null ? [o.lo, o.hi] : [Math.min(openingHeights(o)[0], openingHeights(o, 1.7)[0]), openingHeights(o, 1.7)[1]]);
const clash = (a, b) => a[0] < b[1] + 0.08 && b[0] < a[1] + 0.08;

export const OUTLINE_COLORS = ['#2d2722', '#6b4a2b', '#5b6470', '#8b1e1e', '#1f4e79', '#2f6b3a', '#6d3f99', '#b7841c', '#f4efe4'];

// Drawing styles for a whole plan: the sheet, floors, walls and names.
// floors 'texture' draws each floor's pattern; 'flat' a plain fill.
// wall: a colour every wall is drawn in (all: even walls given their own colour).
// outside: 'hatch' (lines around the outer walls) or 'rock' (dark rock all around).
export const PLAN_STYLES = [
  { key: 'parchment', label: 'Parchment', paper: '#efe6d2', grid: 'rgba(120, 100, 70, 0.16)', floors: 'texture', label_: '#2d2722', halo: 'rgba(239, 230, 210, 0.9)' },
  { key: 'blueprint', label: 'Blueprint', paper: '#1f4f8f', grid: 'rgba(255, 255, 255, 0.14)', floors: 'flat', flat: 'rgba(255, 255, 255, 0.07)', wall: '#f4f8ff', wallAll: true, label_: '#f4f8ff', halo: 'rgba(31, 79, 143, 0.9)' },
  { key: 'ink', label: 'Ink & hatching', paper: '#ffffff', grid: 'rgba(0, 0, 0, 0.08)', floors: 'flat', flat: '#ffffff', wall: '#111111', outside: 'hatch', hatch: '#2b2b2b', label_: '#111111', halo: 'rgba(255, 255, 255, 0.95)' },
  { key: 'dungeon', label: 'Dungeon (dark rock)', paper: '#46423d', grid: 'rgba(0, 0, 0, 0.12)', floors: 'texture', wall: '#15120f', outside: 'rock', hatch: '#2a2622', label_: '#2d2722', halo: 'rgba(239, 230, 210, 0.9)' },
];
export const planStyle = (key) => PLAN_STYLES.find((p) => p.key === key) || PLAN_STYLES[0];

export const DEFAULT_COLS = 40;
export const DEFAULT_ROWS = 28;
export const MAX_SIDE = 10000; // squares; a sheet takes no space to keep, only what is drawn on it does (see PLAN_FULL)
const r3 = (v) => Math.round(v * 1000) / 1000;

export const blankFloor = (name, level) => ({ id: newId(), name, level, nodes: [], walls: [], rooms: [], items: [] });

// One square is 5 ft (or 1.5 m), as on tabletop battle maps.
export function emptyPlan(type = 'other', metric = false) {
  const first = type === 'cave' || type === 'dungeon' ? 'Level 1' : isShip(type) ? 'Main deck' : type === 'dock' ? 'Dock' : 'Ground floor';
  const style = type === 'cave' || type === 'dungeon' ? 'dungeon' : 'parchment';
  return { kind: 'floorplan', v: 2, cols: DEFAULT_COLS, rows: DEFAULT_ROWS, unit: metric ? 1.5 : 5, unit_label: metric ? 'm' : 'ft', style, floors: [{ ...blankFloor(first, 0), ...(type === 'dock' ? { dock: true } : {}) }] };
}

// Tidy a floor's walls and find its rooms again (after any change).
// The rooms found are kept on the floor as `_faces` for drawing.
export function refreshFloor(floor, defaultFloor = 'stone', tidy = true) {
  if (tidy) normalize(floor);
  floor._faces = syncRooms(floor, defaultFloor); if (floor.dock) settleDock(floor);
  return floor;
}

// ── version 1: rooms painted on squares, turned into walls ──
function decodeCells(str, n) {
  const cells = new Int32Array(n);
  if (!str) return cells;
  let k = 0;
  for (const part of str.split(',')) {
    const [v, c] = part.split('*');
    const val = parseInt(v, 10) || 0;
    const count = c ? parseInt(c, 10) : 1;
    for (let q = 0; q < count && k < n; q++) cells[k++] = val;
  }
  return cells;
}
function floorFromCells(f, cols, rows) {
  const cells = decodeCells(f.cells, cols * rows);
  const at = (x, y) => (x < 0 || y < 0 || x >= cols || y >= rows ? 0 : cells[y * cols + x]);
  const floor = blankFloor(f.name, f.level);
  floor.id = f.id || floor.id;
  // Edges between squares of different rooms, joined into long walls where
  // nothing meets them along the way.
  const deg = new Map();
  const bump = (x, y) => deg.set(`${x},${y}`, (deg.get(`${x},${y}`) || 0) + 1);
  const hEdge = (x, y) => at(x, y - 1) !== at(x, y);
  const vEdge = (x, y) => at(x - 1, y) !== at(x, y);
  for (let y = 0; y <= rows; y++) for (let x = 0; x <= cols; x++) {
    if (x < cols && hEdge(x, y)) { bump(x, y); bump(x + 1, y); }
    if (y < rows && vEdge(x, y)) { bump(x, y); bump(x, y + 1); }
  }
  const pass = (x, y) => deg.get(`${x},${y}`) === 2;
  for (let y = 0; y <= rows; y++) {
    for (let x = 0; x < cols;) {
      if (!hEdge(x, y)) { x++; continue; }
      const pair = `${at(x, y - 1)}|${at(x, y)}`;
      let e = x + 1;
      while (e < cols && hEdge(e, y) && `${at(e, y - 1)}|${at(e, y)}` === pair && pass(e, y)) e++;
      addWall(floor, [x, y], [e, y]);
      x = e;
    }
  }
  for (let x = 0; x <= cols; x++) {
    for (let y = 0; y < rows;) {
      if (!vEdge(x, y)) { y++; continue; }
      const pair = `${at(x - 1, y)}|${at(x, y)}`;
      let e = y + 1;
      while (e < rows && vEdge(x, e) && `${at(x - 1, e)}|${at(x, e)}` === pair && pass(x, e)) e++;
      addWall(floor, [x, y], [x, e]);
      y = e;
    }
  }
  // Each room keeps its name and floor; it is found again from a square inside it.
  floor.rooms = (f.rooms || []).map((r) => {
    let best = null, n = 0, sx = 0, sy = 0;
    for (let k = 0; k < cells.length; k++) if (cells[k] === r.id) { n++; sx += k % cols; sy += Math.floor(k / cols); }
    if (!n) return null;
    const mx = sx / n, my = sy / n;
    let bd = Infinity;
    for (let k = 0; k < cells.length; k++) {
      if (cells[k] !== r.id) continue;
      const d = (k % cols - mx) ** 2 + (Math.floor(k / cols) - my) ** 2;
      if (d < bd) { bd = d; best = [k % cols + 0.5, Math.floor(k / cols) + 0.5]; }
    }
    return { id: String(r.id), name: r.name || '', floor: r.floor || 'stone', at: best };
  }).filter(Boolean);
  return floor;
}

export const isPlanData = (s) => {
  try { return JSON.parse(s || '{}').kind === 'floorplan'; } catch { return false; }
};

// Only so much fits in a record (see PLAN_FULL), so a plan with many rooms and
// a lot of furniture is kept squeezed: { kind, v, z: '<base64>' }.
const PLAIN = 12000;
export const PLAN_FULL = 600000; // letters of a stored plan, at most (one too long for a field is kept in several: see mapStore.js)
const zip = (text) => { const u = deflateSync(strToU8(text), { level: 9 }); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); };
const unzip = (z) => JSON.parse(strFromU8(inflateSync(Uint8Array.from(atob(z), (ch) => ch.charCodeAt(0)))));

// A stored plan as it was written (unsqueezed), or null when it can't be read
export const readPlan = (s) => { try { const raw = JSON.parse(s); const v = raw?.z ? unzip(raw.z) : raw; return v?.kind === 'floorplan' && v.floors?.length ? v : null; } catch { return null; } };

// canvas_data string → working plan.
export function parsePlan(str, type) {
  let raw = null;
  try { raw = str ? JSON.parse(str) : null; if (raw?.z) raw = unzip(raw.z); } catch (err) { console.error('This floorplan could not be read', err); raw = null; }
  const def = buildingType(type).floor;
  if (!raw || raw.kind !== 'floorplan' || !Array.isArray(raw.floors) || !raw.floors.length) {
    const p = emptyPlan(type);
    p.floors.forEach((f) => refreshFloor(f, def));
    return p;
  }
  const cols = Math.max(4, Math.min(MAX_SIDE, raw.cols | 0 || DEFAULT_COLS));
  const rows = Math.max(4, Math.min(MAX_SIDE, raw.rows | 0 || DEFAULT_ROWS));
  const floors = raw.floors.map((f, i) => {
    const level = Number.isFinite(f.level) ? f.level : i;
    if (!raw.v || raw.v < 2) return refreshFloor(floorFromCells({ ...f, level }, cols, rows), def);
    const floor = {
      id: f.id || newId(), name: f.name || `Floor ${i + 1}`, level, ...(type === 'dock' && level <= 0 ? { dock: true } : {}),
      nodes: (f.nodes || []).map(([id, x, y]) => ({ id, x, y })),
      walls: (f.walls || []).map((w) => ({ id: w.id, a: w.a, b: w.b, c: w.c || null, style: { ...DEFAULT_WALL_STYLE, ...(w.s || {}) }, openings: (w.o || []).map((o) => ({ ...o })) })),
      rooms: (f.rooms || []).map((r) => ({ id: r.id, name: r.name || '', floor: r.floor || 'stone', ...(r.floor_color ? { floor_color: r.floor_color } : {}), ...(r.open ? { open: true } : {}), ...(r.void ? { void: true } : {}), ...(r.lore_id ? { lore_id: r.lore_id } : {}), ...(r.look && typeof r.look === 'object' ? { look: r.look } : {}), ...(r.set ? { set: r.set } : {}), at: r.at, walls: r.walls || [] })),
      items: [...new Map((f.items || []).map((it, k) => [it.id || k, { ...it }])).values()], // (never the same one twice)
      rulers: (f.rulers || []).filter((r) => r?.id && r.pts?.length > 1),
      pools: readPools(f.pools),
    };
    return refreshFloor(floor, def, false);
  });
  return { kind: 'floorplan', v: 2, cols, rows, unit: raw.unit || 5, unit_label: raw.unit_label || 'ft', style: raw.style || 'parchment', ...(raw.vehicle ? { vehicle: String(raw.vehicle) } : {}), ...(Array.isArray(raw.hue) && raw.hue.length === 2 && raw.hue.every((c) => /^#[0-9a-f]{6}$/i.test(c)) ? { hue: raw.hue } : {}), ...(raw.coat && typeof raw.coat === 'object' ? { coat: raw.coat } : {}), ...(raw.outer?.k ? { outer: raw.outer } : {}), ...(ROOF_FORMS.some(([k]) => k && k === raw.top) ? { top: raw.top } : {}), ...(raw.kit ? { kit: String(raw.kit) } : {}), floors };
}

const styleDiff = (s) => {
  const out = {};
  for (const k of Object.keys(DEFAULT_WALL_STYLE)) if (s && s[k] !== undefined && s[k] !== DEFAULT_WALL_STYLE[k]) out[k] = s[k];
  return Object.keys(out).length ? out : undefined;
};
export function serializePlan(plan) {
  const own = { ...(plan.vehicle ? { vehicle: plan.vehicle } : {}), ...(plan.hue ? { hue: plan.hue } : {}), ...(plan.coat ? { coat: plan.coat } : {}), ...(plan.top ? { top: plan.top } : {}), ...(plan.outer?.k ? { outer: plan.outer } : {}), ...(plan.kit ? { kit: plan.kit } : {}) }, text = JSON.stringify({ // (which ship or vehicle it is, the usual colours of its walls and roof, the paint on all its outside walls, its kind of roof and its shape outside, near the start: see vehicleIn, hueIn, outerIn; kit: the control room it goes with, see roomSets)
    kind: 'floorplan', v: 2, ...own, cols: plan.cols, rows: plan.rows, unit: plan.unit, unit_label: plan.unit_label, style: plan.style || 'parchment',
    floors: plan.floors.map((f) => ({
      id: f.id, name: f.name, level: f.level,
      nodes: f.nodes.map((n) => [n.id, r3(n.x), r3(n.y)]),
      walls: f.walls.map((w) => ({
        id: w.id, a: w.a, b: w.b, ...(w.c ? { c: [r3(w.c[0]), r3(w.c[1])] } : {}), ...(styleDiff(w.style) ? { s: styleDiff(w.style) } : {}),
        ...(w.openings?.length ? { o: w.openings.map((o) => ({ ...o, t: r3(o.t) })) } : {}),
      })),
      rooms: f.rooms.map((r) => ({ id: r.id, name: r.name, floor: r.floor, ...(r.floor_color ? { floor_color: r.floor_color } : {}), ...(r.open ? { open: true } : {}), ...(r.void ? { void: true } : {}), ...(r.lore_id ? { lore_id: r.lore_id } : {}), ...(r.look && Object.keys(r.look).length ? { look: r.look } : {}), ...(r.set ? { set: r.set } : {}), at: r.at, walls: r.walls })),
      items: (f.items || []).map((it) => ({ ...it, x: r3(it.x), y: r3(it.y) })),
      ...(f.rulers?.length ? { rulers: f.rulers } : {}), ...(f.pools?.length ? { pools: savedPools(f.pools) } : {}),
    })),
  });
  return text.length > PLAIN ? JSON.stringify({ kind: 'floorplan', v: 2, ...own, z: zip(text) }) : text;
}

// How much of what a floorplan can hold is used, 0–1 (or more, when it is too full to be saved)
export function planFill(plan) { const s = serializePlan(plan); return (s.includes('"z":"') ? s.length : zip(s).length + 40) / PLAN_FULL; }

// The box round everything drawn: [x0, y0, x1, y1], or null when there is nothing
export function planBox(plan, floors = plan.floors) {
  const xs = [], ys = []; for (const f of floors) { for (const n of f.nodes) { xs.push(n.x); ys.push(n.y); } for (const w of f.walls) if (w.c) { xs.push(w.c[0]); ys.push(w.c[1]); } for (const it of f.items || []) { xs.push(it.x); ys.push(it.y); } }
  const low = (l) => l.reduce((a, b) => Math.min(a, b), Infinity), high = (l) => l.reduce((a, b) => Math.max(a, b), -Infinity); return xs.length ? [low(xs), low(ys), high(xs), high(ys)] : null;
}
// The part of a sheet worth showing at a glance: all of it, or of a very large one what is drawn there
export function planView(plan, floors) { const s = planSheet(plan), b = Math.max(plan.cols, plan.rows) > 120 && planBox(plan, floors); if (!b) return s; const m = 5; return [Math.max(s[0], b[0] - m), Math.max(s[1], b[1] - m), Math.min(s[2], b[2] + m), Math.min(s[3], b[3] + m)]; }

// A deep copy (for undo). The rooms found are shared: they don't change.
export const clonePlan = (plan) => ({
  ...plan,
  floors: plan.floors.map((f) => ({
    ...f,
    nodes: f.nodes.map((n) => ({ ...n })),
    walls: f.walls.map((w) => ({ ...w, c: w.c ? [...w.c] : null, style: { ...w.style }, openings: (w.openings || []).map((o) => ({ ...o })) })),
    rooms: f.rooms.map((r) => ({ ...r, walls: [...(r.walls || [])], at: r.at ? [...r.at] : r.at })),
    items: (f.items || []).map((it) => ({ ...it })),
    rulers: [...(f.rulers || [])], pools: copyPools(f.pools),
  })),
});

// How long a square is, said in feet or metres: 5 ft ↔ 1.524 m
export const unitIn = (unit, from, to) => (from === to ? unit : to === 'm' ? Math.round(unit * 304.8) / 1000 : Math.round((unit / 0.3048) * 100) / 100);
// A length in squares, in the plan's own units
export const planLength = (sq, plan) => `${+(sq * plan.unit).toFixed(sq * plan.unit < 10 ? 2 : 1)} ${plan.unit_label}`;

// Floors sorted top to bottom (highest level first), for the floor list.
export const floorsTopDown = (plan) => [...plan.floors].sort((a, b) => b.level - a.level);
export const floorLabel = (level) => (level === 0 ? 'Ground' : level > 0 ? `Up ${level}` : `Down ${-level}`);

// Everything drawn, on every floor: [x0, y0, x1, y1], or null
const SHEET_MARGIN = 4;
function drawnExtent(plan) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const take = (x, y) => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); };
  for (const f of plan.floors) {
    for (const n of f.nodes) take(n.x, n.y);
    for (const w of f.walls) if (w.c) take(w.c[0], w.c[1]);
    for (const it of f.items || []) { const r = Math.max(it.w || 1, it.h || 1) / 2; take(it.x - r, it.y - r); take(it.x + r, it.y + r); }
    for (const p of f.pools || []) { const [a, b, c, d] = poolBox(p); take(a, b); take(c, d); }
  }
  return x0 === Infinity ? null : [x0, y0, x1, y1];
}
// The paper as it should be shown: the sheet, and round anything standing past its
// edge (still being dragged, or changed in 3D) until the sheet itself has grown.
export function planSheet(plan, margin = SHEET_MARGIN) {
  const b = drawnExtent(plan); if (!b) return [0, 0, plan.cols, plan.rows];
  return [Math.min(0, Math.floor(b[0] - margin)), Math.min(0, Math.floor(b[1] - margin)), Math.max(plan.cols, Math.ceil(b[2] + margin)), Math.max(plan.rows, Math.ceil(b[3] + margin))];
}
// Grow the sheet so everything drawn (on every floor) stays `margin` squares
// clear of its edges. Growing left or up moves the whole drawing over by
// whole squares; returns that shift [dx, dy] so the view can follow.
export function growToFit(plan, margin = SHEET_MARGIN) {
  const b = drawnExtent(plan); if (!b) return [0, 0];
  const [x0, y0, x1, y1] = b;
  const dx = x0 < margin ? Math.ceil(margin - x0) : 0, dy = y0 < margin ? Math.ceil(margin - y0) : 0;
  const cols = Math.min(MAX_SIDE, Math.max(plan.cols + dx, Math.ceil(x1 + dx + margin)));
  const rows = Math.min(MAX_SIDE, Math.max(plan.rows + dy, Math.ceil(y1 + dy + margin)));
  if (!dx && !dy && cols === plan.cols && rows === plan.rows) return [0, 0];
  if (dx || dy) {
    for (const f of plan.floors) {
      for (const n of f.nodes) { n.x += dx; n.y += dy; }
      for (const w of f.walls) if (w.c) w.c = [w.c[0] + dx, w.c[1] + dy];
      for (const r of f.rooms) if (r.at) r.at = [r.at[0] + dx, r.at[1] + dy];
      for (const it of f.items || []) { it.x += dx; it.y += dy; }
      for (const p of f.pools || []) movePool(p, dx, dy);
      if (f.rulers?.length) f.rulers = f.rulers.map((r) => ({ ...r, pts: r.pts.map(([x, y]) => [r3(x + dx), r3(y + dy)]) }));
      refreshFloor(f, 'stone', false);
    }
  }
  plan.cols = cols; plan.rows = rows;
  return [dx, dy];
}

// Grow or shrink the sheet, keeping the drawing in the middle.
export function resizePlan(plan, cols, rows) {
  cols = Math.max(4, Math.min(MAX_SIDE, Math.round(cols)));
  rows = Math.max(4, Math.min(MAX_SIDE, Math.round(rows)));
  const ox = Math.round((cols - plan.cols) / 2), oy = Math.round((rows - plan.rows) / 2);
  for (const f of plan.floors) {
    for (const n of f.nodes) { n.x += ox; n.y += oy; }
    for (const w of f.walls) if (w.c) w.c = [w.c[0] + ox, w.c[1] + oy];
    for (const r of f.rooms) if (r.at) r.at = [r.at[0] + ox, r.at[1] + oy];
    for (const it of f.items || []) { it.x += ox; it.y += oy; }
    for (const p of f.pools || []) movePool(p, ox, oy);
    refreshFloor(f, 'stone', false);
  }
  plan.cols = cols; plan.rows = rows;
}

// ── drawing ──
export const PAPER = '#efe6d2';
const PAPER_GRID = 'rgba(120, 100, 70, 0.16)';

function hash(x, y, s = 0) {
  let h = (x * 374761393 + y * 668265263 + s * 2246822519) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

// A colour made lighter (amt > 0) or darker (amt < 0).
export function shade(hex, amt) {
  const h = (hex || '#888888').replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((x) => x + x).join('') : h, 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(amt >= 0 ? v + (255 - v) * amt : v * (1 + amt)));
  return `#${ch.map((v) => Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0')).join('')}`;
}

// How light a colour is, 0 to 1.
export function lightness(hex) {
  const n = parseInt((hex || '#888888').replace('#', '').padEnd(6, '0').slice(0, 6), 16);
  return (0.3 * ((n >> 16) & 255) + 0.59 * ((n >> 8) & 255) + 0.11 * (n & 255)) / 255;
}
// Lines on a floor: a shade darker, or lighter on a dark floor.
const lineOn = (hex, amt) => (lightness(hex) < 0.3 ? shade(hex, amt * 1.6) : shade(hex, -amt));

// A room's floor: its pattern, in its own colour if it has one (the
// pattern's lines follow it).
// the colour of the floor something is made to match, or null
export const floorUnder = (floor, it) => { if (!it.d3?.fl) return null; const id = roomFaceAt(floor._faces, [it.x, it.y])?.roomId, r = id && floor.rooms.find((q) => q.id === id); return r ? roomSurface(r).color : null; };
export function roomSurface(room) {
  const base = material(room?.floor);
  return room?.floor_color ? { ...base, color: room.floor_color, line: lineOn(room.floor_color, 0.22) } : base;
}

// Marble: large polished slabs in slightly varying tones, with thin veins
// wandering across them (the same veins every time for the same room).
// The veins and clouding of each room are worked out once; only those in view are drawn.
const marbles = new Map();
function marbleOf(X0, Y0, X1, Y1, seedText) {
  const key = [X0, Y0, X1, Y1, seedText].join('|'), had = marbles.get(key); if (had) return had;
  let seed = 7;
  for (const ch of String(seedText || 'marble')) seed = (seed * 31 + ch.charCodeAt(0)) | 0;
  const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) | 0; return (seed >>> 0) / 4294967296; };
  const W = X1 - X0, H = Y1 - Y0, clouds = [], veins = [], most = 9000; // (huge halls get larger, sparser veins)
  const line = (pts, width, alpha) => { const path = new Path2D(); let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; pts.forEach(([x, y], k) => { if (k) path.lineTo(x, y); else path.moveTo(x, y); x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }); return { path, width, alpha, box: [x0, y0, x1, y1] }; };
  const nc = Math.max(2, (W * H) / 6), kc = Math.max(1, Math.sqrt(nc / most));
  for (let i = 0; i < Math.min(nc, most); i++) { const x = X0 + rnd() * W, y = Y0 + rnd() * H, r = (0.8 + rnd() * 2.2) * kc; clouds.push([x, y, r, rnd() < 0.5]); }
  const n = Math.max(2, Math.round((W * H) / 9)), k = Math.max(1, Math.sqrt(n / most));
  for (let i = 0; i < Math.min(n, most); i++) {
    let px = X0 + rnd() * W, py = Y0 + rnd() * H, a = rnd() * Math.PI * 2;
    const pts = [[px, py]], steps = 18 + Math.floor(rnd() * 30);
    for (let q = 0; q < steps; q++) { a += (rnd() - 0.5) * 0.8; px += Math.cos(a) * 0.32 * k; py += Math.sin(a) * 0.32 * k; pts.push([px, py]); }
    const width = 0.012 + rnd() * 0.035, alpha = 0.3 + rnd() * 0.4; veins.push(line(pts, width, alpha));
    if (rnd() < 0.7) { // a finer branch off the vein
      let [bx, by] = pts[Math.floor(rnd() * pts.length)], b = a + (rnd() - 0.5) * 2.4; const twig = [[bx, by]];
      for (let q = 0; q < 10; q++) { b += (rnd() - 0.5) * 0.9; bx += Math.cos(b) * 0.28 * k; by += Math.sin(b) * 0.28 * k; twig.push([bx, by]); }
      veins.push(line(twig, width * 0.45, alpha));
    }
  }
  const made = { clouds, veins }; marbles.set(key, made); if (marbles.size > 80) marbles.delete(marbles.keys().next().value); return made;
}
function drawMarble(ctx, x0, y0, x1, y1, c, m, seedText, view) {
  const X0 = Math.floor(x0 / 2) * 2, Y0 = Math.floor(y0 / 2) * 2, X1 = Math.ceil(x1), Y1 = Math.ceil(y1), alpha = ctx.globalAlpha, { clouds, veins } = marbleOf(X0, Y0, X1, Y1, seedText);
  const vx0 = Math.max(X0, Math.floor(view[0] / 2) * 2), vy0 = Math.max(Y0, Math.floor(view[1] / 2) * 2), vx1 = Math.min(X1, view[2]), vy1 = Math.min(Y1, view[3]);
  for (let y = vy0; y < vy1; y += 2) for (let x = vx0; x < vx1; x += 2) {
    ctx.fillStyle = shade(m.color, (hash(x, y, 9) - 0.5) * 0.09);
    ctx.fillRect(x * c, y * c, 2 * c + 0.5, 2 * c + 0.5);
  }
  // soft clouding
  const tones = [shade(m.color, 0.12), shade(m.color, -0.12)];
  for (const [x, y, w, dark] of clouds) {
    if (x + w < vx0 || y + w < vy0 || x - w > vx1 || y - w > vy1) continue; const cx = x * c, cy = y * c, r = w * c, g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r), tone = tones[dark ? 1 : 0];
    g.addColorStop(0, `${tone}55`); g.addColorStop(1, `${tone}00`);
    ctx.fillStyle = g; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  }
  // dark veins, or white veins in dark marble
  ctx.save(); ctx.scale(c, c); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = lineOn(m.color, 0.4);
  for (const v of veins) { if (v.box[2] < vx0 || v.box[3] < vy0 || v.box[0] > vx1 || v.box[1] > vy1) continue; ctx.globalAlpha = alpha * v.alpha; ctx.lineWidth = Math.max(0.45 / c, v.width); ctx.stroke(v.path); }
  ctx.restore();
  // faint joins between the slabs
  ctx.globalAlpha = alpha * 0.35;
  ctx.strokeStyle = lineOn(m.color, 0.25);
  ctx.lineWidth = Math.max(0.5, c * 0.02);
  ctx.beginPath();
  for (let x = vx0; x <= vx1; x += 2) { ctx.moveTo(x * c, vy0 * c); ctx.lineTo(x * c, vy1 * c); }
  for (let y = vy0; y <= vy1; y += 2) { ctx.moveTo(vx0 * c, y * c); ctx.lineTo(vx1 * c, y * c); }
  ctx.stroke();
  ctx.globalAlpha = alpha;
}

// The surface detail on one square of floor.
function drawSurface(ctx, key, x, y, c, m) {
  const px = x * c, py = y * c;
  ctx.fillStyle = m.color;
  ctx.fillRect(px, py, c + 0.5, c + 0.5);
  ctx.strokeStyle = m.line;
  ctx.lineWidth = Math.max(0.5, c * 0.03);
  ctx.beginPath();
  if (key === 'wood') {
    for (let i = 1; i < 4; i++) { ctx.moveTo(px, py + (c * i) / 4); ctx.lineTo(px + c, py + (c * i) / 4); }
    const off = hash(x, y) * c;
    ctx.moveTo(px + off, py); ctx.lineTo(px + off, py + c / 4);
    ctx.moveTo(px + ((off + c / 2) % c), py + c / 2); ctx.lineTo(px + ((off + c / 2) % c), py + (3 * c) / 4);
  } else if (key === 'stone') {
    ctx.rect(px + c * 0.04, py + c * 0.04, c * 0.92, c * 0.92);
    if (hash(x, y, 1) > 0.6) { ctx.moveTo(px + c * 0.5, py + c * 0.04); ctx.lineTo(px + c * 0.5, py + c * 0.96); }
  } else if (key === 'tile') {
    ctx.moveTo(px + c / 2, py); ctx.lineTo(px + c / 2, py + c);
    ctx.moveTo(px, py + c / 2); ctx.lineTo(px + c, py + c / 2);
  } else if (key === 'carpet') {
    ctx.rect(px + c * 0.2, py + c * 0.2, c * 0.6, c * 0.6);
  } else if (key === 'barn') {
    ctx.lineWidth = Math.max(0.6, c * 0.045); for (let i = 0; i < 3; i++) { const a = px, w = py + (c * i) / 3; ctx.moveTo(a, w); ctx.lineTo(a + c, w); if (hash(x, y, i + 2) > 0.55) { const j = a + c * hash(x, y, i + 9); ctx.moveTo(j, w); ctx.lineTo(j, w + c / 3); } }
  } else if (key === 'plate') {
    ctx.rect(px + c * 0.04, py + c * 0.04, c * 0.92, c * 0.92); for (const [u, v] of [[0.14, 0.14], [0.86, 0.14], [0.14, 0.86], [0.86, 0.86]]) { ctx.moveTo(px + c * (u + 0.03), py + c * v); ctx.arc(px + c * u, py + c * v, c * 0.03, 0, Math.PI * 2); }
  } else if (key === 'tatami') {
    const w = x >> 1, v = y >> 1, wide = (((w + v) % 2) + 2) % 2; ctx.lineWidth = Math.max(0.8, c * 0.07); if (y % 2 === 0) { ctx.moveTo(px, py); ctx.lineTo(px + c, py); } if (x % 2 === 0) { ctx.moveTo(px, py); ctx.lineTo(px, py + c); } if (wide ? y % 2 : x % 2) { ctx.moveTo(px, py); if (wide) ctx.lineTo(px + c, py); else ctx.lineTo(px, py + c); }
  } else if (key === 'mosaic') {
    ctx.rect(px + c * 0.1, py + c * 0.1, c * 0.8, c * 0.8); ctx.moveTo(px + c * 0.5, py + c * 0.2); ctx.lineTo(px + c * 0.8, py + c * 0.5); ctx.lineTo(px + c * 0.5, py + c * 0.8); ctx.lineTo(px + c * 0.2, py + c * 0.5); ctx.closePath();
  } else if (key === 'zellige') {
    for (let i = 0; i <= 16; i++) { const a = (i / 16) * Math.PI * 2, r = c * (i % 2 ? 0.32 : 0.46), u = px + c / 2 + Math.cos(a) * r, v = py + c / 2 + Math.sin(a) * r; if (i) ctx.lineTo(u, v); else ctx.moveTo(u, v); }
  } else if (key === 'cobble') {
    for (let i = 0; i < 9; i++) { const u = px + c * ((i % 3) + 0.5 + (hash(x, y, i) - 0.5) * 0.2) / 3, v = py + c * (Math.floor(i / 3) + 0.5 + (hash(x, y, i + 11) - 0.5) * 0.2) / 3; ctx.moveTo(u + c * 0.145, v); ctx.ellipse(u, v, c * 0.145, c * 0.125, 0, 0, Math.PI * 2); }
  } else if (key === 'hay' || key === 'straw') {
    const n = key === 'hay' ? 7 : 16; ctx.lineWidth = Math.max(0.6, c * 0.028); for (let i = 0; i < n; i++) { const u = px + c * hash(x, y, i + 4), v = py + c * hash(x, y, i + 27), a = hash(x, y, i + 51) * 6.3, l = c * (0.12 + hash(x, y, i + 70) * 0.13); ctx.moveTo(u, v); ctx.lineTo(u + Math.cos(a) * l, v + Math.sin(a) * l); }
  } else if (key === 'dirt' || key === 'rock' || key === 'grass') {
    for (let i = 0; i < 3; i++) {
      const sx = px + c * hash(x, y, i + 4), sy = py + c * hash(x, y, i + 7);
      ctx.moveTo(sx, sy); ctx.lineTo(sx + c * (key === 'grass' ? 0.05 : 0.12), sy - c * (key === 'grass' ? 0.14 : 0.03));
    }
  } else if (key === 'tilled') {
    ctx.lineWidth = Math.max(0.8, c * 0.07); for (let i = 0; i < 3; i++) { const v = py + (c * (i + 0.5)) / 3; ctx.moveTo(px, v); ctx.bezierCurveTo(px + c * 0.3, v + c * 0.03, px + c * 0.7, v - c * 0.03, px + c, v); }
  } else if (key === 'water') {
    const wy = py + c * (0.3 + 0.4 * hash(x, y, 5));
    ctx.moveTo(px + c * 0.15, wy); ctx.quadraticCurveTo(px + c * 0.35, wy - c * 0.1, px + c * 0.55, wy);
  }
  ctx.stroke();
}

// A room's outline as a path (with any separate rooms inside it cut out).
export function facePath(face, c) {
  const p = new Path2D();
  for (const poly of [face.poly, ...(face.holes || []).map((o) => o.poly)]) {
    poly.forEach(([x, y], i) => (i ? p.lineTo(x * c, y * c) : p.moveTo(x * c, y * c)));
    p.closePath();
  }
  return p;
}

export function wallPath(w, nodes, c) {
  const a = nodes.get(w.a), b = nodes.get(w.b);
  const p = new Path2D();
  if (!a || !b) return p;
  p.moveTo(a.x * c, a.y * c);
  if (w.c) p.quadraticCurveTo(w.c[0] * c, w.c[1] * c, b.x * c, b.y * c);
  else p.lineTo(b.x * c, b.y * c);
  return p;
}

// A rough, natural rock wall: the wall's line wobbling a little either side
// (the same wobble every time for the same wall; its ends stay put so walls
// still meet).
export function roughWallPath(w, nodes, c) {
  const pts0 = wallPoints(w, nodes, 16);
  if (pts0.length < 2) return new Path2D();
  let L = 0;
  for (let i = 1; i < pts0.length; i++) L += Math.hypot(pts0[i][0] - pts0[i - 1][0], pts0[i][1] - pts0[i - 1][1]);
  const pts = wallPoints(w, nodes, Math.max(4, Math.ceil(L * 3)));
  let seed = 0;
  for (const ch of String(w.id)) seed = (seed * 31 + ch.charCodeAt(0)) | 0;
  const n = (i) => hash(i, seed & 0xffff, 11) - 0.5;
  const p = new Path2D();
  for (let i = 0; i < pts.length; i++) {
    let [x, y] = pts[i];
    if (i > 0 && i < pts.length - 1) {
      const [ax, ay] = pts[i - 1], [bx, by] = pts[i + 1];
      const dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy) || 1;
      const amt = (n(i) * 0.7 + n(i * 7 + 3) * 0.3) * 0.32;
      x += (-dy / d) * amt; y += (dx / d) * amt;
    }
    if (i) p.lineTo(x * c, y * c); else p.moveTo(x * c, y * c);
  }
  return p;
}

// The walls of a floor that are made of glass: those drawn so, and those round a room whose walls are.
export function glassWalls(floor) {
  const out = new Set(), byId = new Map(floor.rooms.map((r) => [r.id, r])), by = new Map(); for (const f of floor._faces?.rooms || []) for (const id of f.walls) { const r = byId.get(f.roomId); if (r) by.set(id, [...(by.get(id) || []), r]); }
  for (const w of floor.walls) { const d = w.style?.dash; if (d === 'none' || d === 'fence') continue; const all = by.get(w.id) || [], indoors = all.filter((r) => !r.open); const own = w.style?.finish; if (d === 'glass' || (own ? own === 'glass' : (indoors.length ? indoors : all).some((r) => r.look?.finish === 'glass'))) out.add(w.id); } // a wall's own finish beats its room's
  return out;
}

// Stroke one wall in its style. Outer walls are drawn thicker than walls
// between rooms.
export function strokeWall(ctx, path, style, c, outer, { alpha = 1, paper = PAPER } = {}) {
  const s = { ...DEFAULT_WALL_STYLE, ...style };
  if (s.dash === 'none') return;
  const w = Math.max(1.5, c * (outer ? 0.24 : 0.14)) * (s.width || 1) * (s.dash === 'rough' ? 1.35 : 1);
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.strokeStyle = s.color;
  ctx.lineJoin = 'round';
  ctx.lineCap = s.dash === 'dotted' || s.dash === 'dashdot' ? 'round' : s.dash === 'solid' || s.dash === 'double' ? 'round' : 'butt';
  ctx.setLineDash(s.dash === 'dashed' ? [w * 2.4, w * 1.6]
    : s.dash === 'dotted' ? [0.01, w * 1.9]
    : s.dash === 'dashdot' ? [w * 2.8, w * 1.5, 0.01, w * 1.5] : []);
  if (s.dash === 'fence') {
    const f = fenceOf(s), flat = f.flat, ink = fenceOwn(s) || f.ink || f.col, line = (wide, dash = [], colour = ink) => { ctx.setLineDash(dash); ctx.lineWidth = wide; ctx.strokeStyle = colour; ctx.stroke(path); };
    ctx.lineCap = 'butt';
    if (flat === 'wall') { line(Math.max(3, w * 1.7)); line(Math.max(1.6, w * 1.05), [], fenceColour(s)); line(Math.max(1.6, w * 1.05), [Math.max(1, w * 0.22), Math.max(3, c * (f.key === 'brick' ? 0.3 : 0.42))]); } // low walls, with their stones
    else if (flat === 'hedge') { ctx.lineCap = 'round'; line(Math.max(4, w * 2.3)); line(Math.max(4.6, w * 2.9), [0.01, Math.max(4, w * 2.3)]); }
    else if (flat === 'solid') { line(Math.max(1.4, w * 0.6)); line(Math.max(2.5, w * 1.3), [Math.max(2, w * 0.8), Math.max(4, c * 1.2)]); }
    else if (flat === 'dots') { ctx.lineCap = 'round'; const d = Math.max(2, w * (f.key === 'palisade' ? 1.15 : 0.75)); line(d, [0.01, d * 1.15]); }
    else if (flat === 'ticks') { line(Math.max(0.8, w * 0.3)); line(Math.max(2.6, w * 1.25), [Math.max(0.9, w * 0.26), Math.max(2.2, w * 0.95)]); }
    else if (flat === 'weave') { const d = Math.max(3, w * 1.2); line(Math.max(2.4, w), [d, d * 0.35]); line(Math.max(0.8, w * 0.3)); }
    else if (flat === 'rope') { line(Math.max(0.8, w * 0.24), [Math.max(2, w * 0.7), Math.max(1, w * 0.3)]); ctx.lineCap = 'round'; line(Math.max(3, w * 1.4), [0.01, Math.max(6, c * 1.1)]); }
    else { line(Math.max(1, w * 0.35)); line(Math.max(2.5, w * 1.4), [Math.max(2, w * 1.1), Math.max(4, c * 0.9)]); } // a thin rail with a post about every square
  } else if (s.dash === 'glass') { // panes between bars
    ctx.lineCap = 'butt'; ctx.lineWidth = Math.max(3, w * 1.25); ctx.stroke(path);
    ctx.strokeStyle = '#cfe6ee'; ctx.lineWidth = Math.max(1.4, w * 0.75); ctx.stroke(path);
    ctx.strokeStyle = s.color; ctx.setLineDash([Math.max(1, w * 0.28), Math.max(3, c * 0.45)]); ctx.lineWidth = Math.max(3, w * 1.25); ctx.stroke(path);
  } else if (s.dash === 'double') {
    ctx.lineWidth = w * 1.8;
    ctx.stroke(path);
    ctx.strokeStyle = paper;
    ctx.lineWidth = w * 0.6;
    ctx.stroke(path);
  } else {
    ctx.lineWidth = w;
    ctx.stroke(path);
  }
  ctx.restore();
}

// ── doors and windows ──
// Points along a wall with the distance travelled: [[x, y, t, s]].
export function wallSamples(w, nodes) {
  const pts = wallPoints(w, nodes, w.c ? 32 : 1);
  let s = 0;
  return pts.map((p, i) => { if (i) s += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]); return [p[0], p[1], p[2], s]; });
}
export const wallLength = (sm) => (sm.length ? sm[sm.length - 1][3] : 0);
const interp = (sm, key, v, outKey) => {
  for (let i = 1; i < sm.length; i++) {
    if (v <= sm[i][key] || i === sm.length - 1) {
      const span = sm[i][key] - sm[i - 1][key] || 1;
      const k = Math.max(0, Math.min(1, (v - sm[i - 1][key]) / span));
      return outKey === 'pt'
        ? [sm[i - 1][0] + (sm[i][0] - sm[i - 1][0]) * k, sm[i - 1][1] + (sm[i][1] - sm[i - 1][1]) * k]
        : sm[i - 1][outKey] + (sm[i][outKey] - sm[i - 1][outKey]) * k;
    }
  }
  return outKey === 'pt' ? [sm[0][0], sm[0][1]] : 0;
};
export const sAtT = (sm, t) => interp(sm, 2, t, 3);
export const tAtS = (sm, s) => interp(sm, 3, s, 2);
const ptAtS = (sm, s) => interp(sm, 3, s, 'pt');

// Where an opening sits on its wall (it always fits inside the wall).
export function openingSpan(o, sm) {
  const L = wallLength(sm);
  const width = Math.min(o.width || 1, L * 0.95);
  const sc = Math.max(width / 2, Math.min(L - width / 2, sAtT(sm, o.t)));
  return { s0: sc - width / 2, s1: sc + width / 2, p0: ptAtS(sm, sc - width / 2), p1: ptAtS(sm, sc + width / 2), mid: ptAtS(sm, sc), width };
}

// A wall's openings in order, where none covers another: [{ o, s0, s1 }].
export function openingGaps(w, sm) {
  const kept = [];
  return (w.openings || []).map((o) => { const { s0, s1 } = openingSpan(o, sm); return { o, s0, s1 }; }).sort((a, b) => a.s0 - b.s0).filter((g) => {
    const band = bandOf(g.o), end = Math.max(0, ...kept.filter((k) => k.s1 > g.s0 && clash(k.band, band)).map((k) => k.s1));
    if (g.s0 < end - 1e-6) { g.s0 = end; if (g.s1 - g.s0 < 0.15) return false; } // (one hidden behind another)
    kept.push({ s1: g.s1, band }); return true;
  });
}

// The place nearest to `s` (squares along the wall) where an opening this wide
// fits without covering another, or null. skip: the id of the one being moved · band: how far up the wall it reaches, if others may be over or under it.
export function freeSpot(w, sm, s, width, skip, band = null) {
  const L = wallLength(sm), half = Math.min(width, L * 0.95) / 2;
  const taken = (w.openings || []).filter((o) => o.id !== skip && (!band || clash(bandOf(o), band))).map((o) => openingSpan(o, sm)).map((g) => [g.s0 - half, g.s1 + half]);
  const fits = (v) => v >= half - 1e-6 && v <= L - half + 1e-6 && !taken.some(([a, b]) => v > a + 1e-6 && v < b - 1e-6);
  return [Math.max(half, Math.min(L - half, s)), ...taken.flat()].filter(fits).sort((a, b) => Math.abs(a - s) - Math.abs(b - s))[0] ?? null;
}

// How long the clear stretch of wall at s (or nearest to it) is, between other openings; least: too short to count
export function clearAt(w, sm, s, least = 0) {
  const L = wallLength(sm), taken = (w.openings || []).map((o) => openingSpan(o, sm)).sort((a, b) => a.s0 - b.s0), free = []; let from = 0;
  for (const g of [...taken, { s0: L, s1: L }]) { if (g.s0 - from > least) free.push([from, g.s0]); from = Math.max(from, g.s1); }
  const best = free.map(([a, b]) => ({ d: Math.max(0, a - s, s - b), l: b - a })).sort((a, b) => a.d - b.d)[0]; return best ? best.l : L;
}

// The same opening with its height written down, so that others can go over or under it. tall: as for openingHeights
export const pinned = (o, tall = 1) => { const [lo, hi] = openingHeights(o, tall); return isWindow(o.kind) ? { ...o, lo, hi } : { ...o, hi }; };
// A door or window to put in again, the same but for its place and where it leads. tall: as for openingHeights; most: the highest it can
// reach, in metres; long: its wall's length in squares → { o, tall, most }, for openingLike
export const copyOpening = ({ id: _i, t: _t, tp: _p, ...o }, { tall = 1, most = Infinity, long = Infinity } = {}) => ({ o: { ...JSON.parse(JSON.stringify(o)), width: Math.min(o.width || 1, long * 0.95) }, tall, most });
// …and as it is in a wall somewhere else: just as big, and as high up where there is room for that
export const openingLike = (copy, tall = 1, most = Infinity) => {
  const { o } = copy, win = isWindow(o.kind), seen = (t, m) => { const [a, b] = openingHeights(o, t), hi = Math.min(b, m); return [Math.min(a, hi - 0.2), hi]; }, [lo, hi] = seen(copy.tall, copy.most), now = seen(tall, most);
  if (Math.abs(now[0] - lo) < 0.002 && Math.abs(now[1] - hi) < 0.002) return { ...o }; const top = Math.min(hi, most), r = (v) => Math.round(v * 1000) / 1000;
  return win ? { ...o, lo: r(Math.max(0, Math.min(lo, top - (hi - lo)))), hi: r(top) } : { ...o, hi: r(top) };
};
// Whether an opening can be this size and at this height without covering another; the wall's own one with its id doesn't count
export const roomFor = (w, sm, o, tall = 1) => { const s = sAtT(sm, o.t), p = pinned(o, tall), at = freeSpot({ ...w, openings: (w.openings || []).map((x) => pinned(x, tall)) }, sm, s, o.width || 1, o.id, bandOf(p)), half = Math.min(o.width || 1, wallLength(sm) * 0.95) / 2; return at !== null && Math.abs(at - Math.max(half, Math.min(wallLength(sm) - half, s))) < 0.02; };
// Those it is over or under, with their heights written down; the rest as they were
export const pinBeside = (openings, o, sm, tall = 1) => { const a = openingSpan(o, sm); let any = false; const next = openings.map((x) => { if (x.id === o.id || openingBase(x.kind) === 'secret') return x; const b = openingSpan(x, sm); if (b.s0 >= a.s1 - 1e-6 || b.s1 <= a.s0 + 1e-6) return x; any = true; return pinned(x, tall); }); return any ? next.map((x) => (x.id === o.id ? pinned(x, tall) : x)) : openings; };

// The bend that brings one curve from A to B closest to the points between them (in order), or null for a straight wall.
function bendAlong(A, B, pts) {
  let run = 0; const at = pts.map((p, i) => { if (i) run += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]); return run; });
  let ts = at.map((s) => s / (run || 1)), c = null;
  for (let pass = 0; pass < 12; pass++) {
    let sx = 0, sy = 0, sum = 0;
    pts.forEach(([x, y], i) => { const t = ts[i], u = 1 - t, k = 2 * u * t; sx += k * (x - u * u * A[0] - t * t * B[0]); sy += k * (y - u * u * A[1] - t * t * B[1]); sum += k * k; });
    c = [sx / (sum || 1), sy / (sum || 1)];
    const nodes = new Map([['a', { x: A[0], y: A[1] }], ['b', { x: B[0], y: B[1] }]]); ts = pts.map((p) => nearestOnWall({ a: 'a', b: 'b', c }, nodes, p).t);
  }
  const L = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, off = Math.abs((c[0] - A[0]) * (B[1] - A[1]) - (c[1] - A[1]) * (B[0] - A[0])) / L;
  return off < 0.02 ? null : c;
}
// The walls that end at a point.
export const wallsAt = (floor, id) => floor.walls.filter((w) => w.a === id || w.b === id);
// Take out a point between two walls: they become one, straight if both were, else one smooth curve that keeps as close
// as it can to them. Doors and windows stay where they were. Returns the wall, or null where this can't be done.
export function removePoint(floor, id) {
  const two = wallsAt(floor, id); if (two.length !== 2) return null;
  const nodes = nodeMap(floor), len = (w) => wallLength(wallSamples(w, nodes)), [w, v] = len(two[0]) >= len(two[1]) ? two : [two[1], two[0]]; // the longer one stays
  const first = w.b === id, far = v.a === id ? v.b : v.a, near = first ? w.a : w.b; if (far === near) return null; // the two of them close a loop
  const along = (q, from) => { const p = wallPoints(q, nodes, 24).map(([x, y]) => [x, y]); return q.a === from ? p : p.reverse(); }; // from → its other end
  const spots = [w, v].flatMap((q) => { const sm = wallSamples(q, nodes); return (q.openings || []).map((o) => ({ o, at: openingSpan(o, sm).mid, turned: q === v && (q.b === id) !== !first })); });
  const start = first ? w.a : far, end = first ? far : w.b, [head, tail] = first ? [along(w, start), along(v, id)] : [along(v, start), along(w, id)], A = head[0], B = tail[tail.length - 1];
  const c = w.c || v.c ? bendAlong(A, B, [...evenly(head), ...evenly(tail).slice(1)]) : null;
  Object.assign(w, { a: start, b: end, c, openings: [] });
  floor.walls = floor.walls.filter((q) => q !== v); floor.nodes = floor.nodes.filter((n) => n.id !== id);
  const sm = wallSamples(w, nodes);
  for (const { o, at, turned } of spots) { // (one that was turned round still opens the same way)
    const s = sAtT(sm, nearestOnWall(w, nodes, at).t), free = freeSpot(w, sm, s, o.width || 1, undefined, bandOf(o)); w.openings.push({ ...o, t: tAtS(sm, free ?? s), ...(turned ? { flip: (o.flip || 0) ^ 3 } : {}) });
  }
  return w;
}
// Put a new point in a wall, as near as can be to `s` along it: never inside a door or window, or on top of the wall's
// ends. The wall keeps its shape, curved or not. Returns the point, or null where there is no space for one.
export function addPoint(floor, id, s) {
  const w = floor.walls.find((x) => x.id === id), nodes = nodeMap(floor), sm = w && wallSamples(w, nodes), L = sm ? wallLength(sm) : 0, end = 0.25; if (L < end * 2) return null;
  const shut = (w.openings || []).map((o) => openingSpan(o, sm)).map((g) => [g.s0 - 0.04, g.s1 + 0.04]), fits = (v) => v >= end - 1e-6 && v <= L - end + 1e-6 && !shut.some(([a, b]) => v > a + 1e-6 && v < b - 1e-6);
  const at = [Math.max(end, Math.min(L - end, s)), ...shut.flat()].filter(fits).sort((a, b) => Math.abs(a - s) - Math.abs(b - s))[0]; if (at === undefined) return null;
  const t = tAtS(sm, at), [x, y] = w.c ? qpt([sm[0][0], sm[0][1]], w.c, [sm[sm.length - 1][0], sm[sm.length - 1][1]], t) : ptAtS(sm, at), n = { id: newId(), x, y };
  floor.nodes.push(n); splitWall(floor, w, t, n); return n;
}
// Points at even distances along a line.
const evenly = (pts) => { let s = 0; const sm = pts.map((p, i) => { if (i) s += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]); return [p[0], p[1], 0, s]; }), n = Math.max(2, Math.ceil(s / 0.15)); return Array.from({ length: n + 1 }, (_, i) => ptAtS(sm, (s * i) / n)); };

// How thick a wall is drawn, in pixels.
export const wallWidthPx = (style, c, outer) => Math.max(1.5, c * (outer ? 0.24 : 0.14)) * ({ ...DEFAULT_WALL_STYLE, ...style }.width || 1);

// A wall's path with gaps left for its doors and windows (secret doors leave none).
function wallPathWithGaps(sm, openings, c) {
  const gaps = openings.filter((o) => openingBase(o.kind) !== 'secret').map((o) => openingSpan(o, sm)).map((g) => [g.s0, g.s1]).sort((a, b) => a[0] - b[0]);
  const L = wallLength(sm);
  const p = new Path2D();
  const piece = (a, b) => {
    if (b - a < 1e-3) return;
    const pts = [ptAtS(sm, a), ...sm.filter((q) => q[3] > a && q[3] < b).map((q) => [q[0], q[1]]), ptAtS(sm, b)];
    pts.forEach(([x, y], i) => (i ? p.lineTo(x * c, y * c) : p.moveTo(x * c, y * c)));
  };
  let from = 0;
  for (const [a, b] of gaps) { piece(from, a); from = Math.max(from, b); }
  piece(from, L);
  return p;
}

// The symbol for a door or window, drawn across its gap. flip: 1 = opens to
// the other side, 2 = hinged at the other end.
export function drawOpening(ctx, o, sm, c, wallW, color, paper = PAPER) {
  const mouth = openingKind(o.kind).form === 'cave'; o = { ...o, kind: openingBase(o.kind) };
  const { p0, p1, mid, s0, s1 } = openingSpan(o, sm);
  if (o.tp) { // it leads somewhere far away: a ring of its colour
    ctx.save(); const far = Object.values(o.tp)[0], r = Math.max(7, (Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) * c) / 2 + Math.max(2, wallW / 2)); ctx.strokeStyle = far.g || '#8f7bff'; ctx.lineWidth = Math.max(1.5, wallW * 0.3); ctx.beginPath(); ctx.arc(((p0[0] + p1[0]) / 2) * c, ((p0[1] + p1[1]) / 2) * c, r, 0, Math.PI * 2); ctx.globalAlpha = 0.18; ctx.fillStyle = ctx.strokeStyle; ctx.fill(); ctx.globalAlpha = 0.9; ctx.setLineDash([4, 3]); ctx.stroke(); ctx.restore();
  }
  const ux = p1[0] - p0[0], uy = p1[1] - p0[1];
  const L = Math.hypot(ux, uy) || 1;
  const nx = -uy / L, ny = ux / L;
  const side = (o.flip || 0) & 1 ? -1 : 1;
  const ax = p0[0] * c, ay = p0[1] * c, bx = p1[0] * c, by = p1[1] * c;
  const Lp = L * c, hw = Math.max(2, wallW / 2);
  ctx.save();
  ctx.setLineDash([]);
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineCap = 'butt';
  const jamb = (x, y, len = hw, lw = Math.max(1.5, wallW * 0.45)) => {
    ctx.beginPath(); ctx.moveTo(x - nx * len, y - ny * len); ctx.lineTo(x + nx * len, y + ny * len); ctx.lineWidth = lw; ctx.stroke();
  };
  const leaf = (hx, hy, tx, ty, len) => {
    const ex = hx + nx * side * len, ey = hy + ny * side * len;
    ctx.lineWidth = Math.max(1.2, wallW * (o.c ? 0.45 : 0.3)); if (o.c) ctx.strokeStyle = o.c; // in its own colour
    ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(ex, ey); ctx.stroke(); ctx.strokeStyle = color;
    const a0 = Math.atan2(ey - hy, ex - hx), a1 = Math.atan2(ty - hy, tx - hx);
    let d = a1 - a0;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    ctx.lineWidth = Math.max(0.8, wallW * 0.12);
    ctx.beginPath(); ctx.arc(hx, hy, len, a0, a0 + d, d < 0); ctx.stroke();
  };
  // along the wall from one side to the other, bending as it does
  const line = [p0, ...sm.filter((q) => q[3] > s0 + 0.01 && q[3] < s1 - 0.01), p1].map((q) => [q[0] * c, q[1] * c]);
  const beside = (off) => line.map(([x, y], i) => { const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [x - ((b[1] - a[1]) / l) * off, y + ((b[0] - a[0]) / l) * off]; });
  const trace = (pts) => pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  const band = (off) => { ctx.beginPath(); trace([...beside(off), ...beside(-off).reverse()]); ctx.closePath(); };
  if (o.kind === 'door') {
    jamb(ax, ay); jamb(bx, by);
    const hingeEnd = (o.flip || 0) & 2;
    if (hingeEnd) leaf(bx, by, ax, ay, Lp); else leaf(ax, ay, bx, by, Lp);
  } else if (o.kind === 'double') {
    jamb(ax, ay); jamb(bx, by);
    const mx = (ax + bx) / 2, my = (ay + by) / 2;
    leaf(ax, ay, mx, my, Lp / 2); leaf(bx, by, mx, my, Lp / 2);
  } else if (mouth) { // a cave's: rough stones at either side
    const h = seedOf(o); for (const [x, y, k] of [[ax, ay, 1], [bx, by, 5]]) { ctx.beginPath(); for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2, r = hw * (1.15 + 0.55 * Math.abs(Math.sin(h * k + i * 2.4))); ctx[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * r, y + Math.sin(a) * r); } ctx.closePath(); ctx.fill(); }
  } else if (o.kind === 'arch') {
    jamb(ax, ay, hw * 1.7, Math.max(2, wallW * 0.8)); jamb(bx, by, hw * 1.7, Math.max(2, wallW * 0.8));
  } else if (o.kind === 'gate') {
    jamb(ax, ay, hw * 1.4); jamb(bx, by, hw * 1.4);
    ctx.setLineDash([Math.max(1.5, wallW * 0.35), Math.max(2, wallW * 0.5)]);
    ctx.lineWidth = Math.max(2, wallW * 0.8);
    ctx.beginPath(); trace(line); ctx.stroke();
  } else if (o.kind === 'window' || o.kind === 'slit') {
    const off = o.kind === 'slit' ? hw * 0.9 : hw * 0.7;
    band(off); ctx.fillStyle = paper; ctx.fill();
    ctx.lineWidth = Math.max(0.8, wallW * 0.14); ctx.stroke();
    if (o.kind === 'window') {
      ctx.strokeStyle = '#5f93b5'; ctx.lineWidth = Math.max(1, wallW * 0.22);
      ctx.beginPath(); trace(line); ctx.stroke();
    } else {
      ctx.fillStyle = color; band(off * 0.35); ctx.fill();
    }
  } else if (o.kind === 'secret') {
    const size = Math.max(9, Math.min(18, c * 0.5));
    ctx.font = `700 ${size}px Georgia, serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const tx = mid[0] * c + nx * (hw + size * 0.6), ty = mid[1] * c + ny * (hw + size * 0.6);
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(239, 230, 210, 0.95)'; ctx.strokeText('S', tx, ty);
    ctx.fillStyle = color; ctx.fillText('S', tx, ty);
  }
  ctx.restore();
}

// Draw one floor of a plan at `c` pixels per square into ctx (already
// transformed so that the plan's top-left is at 0, 0).
// opts: { grid, below (a floor drawn faintly underneath), labels, selectedRoom, guides (show hidden walls),
//   arrivals (stairs from other floors that arrive here, drawn faintly) }
// The hatching drawn around outer walls (ink and dungeon styles).
const hatchCache = new Map();
function hatchPattern(ctx, color, c) {
  const size = Math.max(5, Math.round(c * 0.28));
  const key = `${color}|${size}`;
  if (!hatchCache.has(key)) {
    const cv = document.createElement('canvas');
    cv.width = size; cv.height = size;
    const g = cv.getContext('2d');
    g.strokeStyle = color; g.lineWidth = Math.max(0.8, size * 0.12);
    g.beginPath(); g.moveTo(0, size); g.lineTo(size, 0); g.moveTo(-size * 0.5, size * 0.5); g.lineTo(size * 0.5, -size * 0.5); g.moveTo(size * 0.5, size * 1.5); g.lineTo(size * 1.5, size * 0.5); g.stroke();
    hatchCache.set(key, cv);
  }
  return ctx.createPattern(hatchCache.get(key), 'repeat');
}

export function drawPlan(ctx, plan, floor, c, opts = {}) {
  const [left, top, cols, rows] = planSheet(plan);
  const pal = planStyle(plan.style);
  // only what can be seen is painted: a sheet may be thousands of squares wide
  const back = ctx.getTransform().inverse(), corners = [[0, 0], [ctx.canvas.width, 0], [0, ctx.canvas.height], [ctx.canvas.width, ctx.canvas.height]].map(([x, y]) => back.transformPoint(new DOMPoint(x, y))), xs = corners.map((q) => q.x / c), ys = corners.map((q) => q.y / c);
  const view = [Math.max(left, Math.floor(Math.min(...xs)) - 1), Math.max(top, Math.floor(Math.min(...ys)) - 1), Math.min(cols, Math.ceil(Math.max(...xs)) + 1), Math.min(rows, Math.ceil(Math.max(...ys)) + 1)], far = c < 2.5;
  const [vx, vy, vx1, vy1] = view, W = vx1 * c, H = vy1 * c;
  ctx.fillStyle = pal.paper;
  if (vx1 > vx && vy1 > vy) ctx.fillRect(vx * c, vy * c, W - vx * c, H - vy * c);
  // Dark rock all around (dungeon style): a speckle of stones.
  if (pal.outside === 'rock' && !far) {
    for (let y = vy; y < vy1; y++) for (let x = vx; x < vx1; x++) {
      for (let k = 0; k < 2; k++) {
        const h1 = hash(x, y, 20 + k);
        ctx.fillStyle = h1 > 0.5 ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.14)';
        ctx.beginPath(); ctx.arc((x + hash(x, y, 30 + k)) * c, (y + hash(x, y, 40 + k)) * c, c * (0.06 + 0.12 * hash(x, y, 50 + k)), 0, Math.PI * 2); ctx.fill();
      }
    }
  }
  opts.ground?.(pal.paper); // the land it stands on (see planGround)
  const wallColour = (st) => (pal.wall && (pal.wallAll || !st.color || st.color === DEFAULT_WALL_STYLE.color) ? pal.wall : st.color);
  for (const faint of [opts.below, opts.above]) {
    if (!faint) continue;
    const nb = nodeMap(faint);
    for (const w of faint.walls) strokeWall(ctx, wallPath(w, nb, c), { color: '#2d2722', dash: faint === opts.above ? 'dashed' : 'solid', width: 0.6 }, c, true, { alpha: 0.22 });
  }
  const faces = floor._faces || refreshFloor(floor, 'stone', false)._faces;
  const rooms = new Map(floor.rooms.map((r) => [r.id, r]));
  const nodes = nodeMap(floor);
  // Hatching (or rock edging) round the outside of the outer walls; the
  // floors drawn next cover the inner half.
  if (pal.outside) {
    const band = new Path2D();
    for (const w of floor.walls) if (faces.outer.has(w.id) && w.style?.dash !== 'fence') band.addPath(wallPath(w, nodes, c));
    ctx.save();
    ctx.strokeStyle = hatchPattern(ctx, pal.hatch, c);
    ctx.lineWidth = c * (pal.outside === 'rock' ? 1.1 : 1.5);
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.stroke(band);
    ctx.restore();
  }
  // Floors, biggest room first so rooms standing inside others show on top.
  for (const f of [...faces.rooms].sort((a, b) => b.area - a.area)) {
    const room = rooms.get(f.roomId);
    const m = roomSurface(room);
    const path = facePath(f, c);
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const [x, y] of f.poly) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    if (pal.floors !== 'flat' && !room?.open && (x1 < vx || y1 < vy || x0 > vx1 || y0 > vy1)) continue;
    ctx.save();
    ctx.clip(path, 'evenodd');
    if (room?.void) { // open to the floor below: dark, with diagonal lines
      const [X0, Y0, X1, Y1] = [x0 * c, y0 * c, x1 * c, y1 * c], s = Math.max(6, c * 0.45); ctx.fillStyle = 'rgba(28, 24, 20, 0.5)'; ctx.fillRect(X0, Y0, X1 - X0, Y1 - Y0);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)'; ctx.lineWidth = 1; ctx.beginPath(); for (let t = X0 - (Y1 - Y0); t < X1; t += s) { ctx.moveTo(t, Y1); ctx.lineTo(t + (Y1 - Y0), Y0); } ctx.stroke(); ctx.restore(); continue;
    }
    if (pal.floors === 'flat') { ctx.fillStyle = pal.paper; ctx.fillRect(x0 * c, y0 * c, (x1 - x0) * c, (y1 - y0) * c); ctx.fillStyle = pal.flat; ctx.fillRect(x0 * c, y0 * c, (x1 - x0) * c, (y1 - y0) * c); }
    else if (far) { ctx.fillStyle = m.color; ctx.fillRect(x0 * c, y0 * c, (x1 - x0) * c, (y1 - y0) * c); } // too small to see any pattern
    else if (room?.floor === 'marble') drawMarble(ctx, x0, y0, x1, y1, c, m, room.id, view);
    else for (let y = Math.max(vy, Math.floor(y0)); y < Math.min(vy1, Math.ceil(y1)); y++) for (let x = Math.max(vx, Math.floor(x0)); x < Math.min(vx1, Math.ceil(x1)); x++) drawSurface(ctx, room?.floor || 'stone', x, y, c, m);
    ctx.restore();
  }
  drawPools(ctx, floor.pools, c, plan.unit_label === 'm' ? plan.unit : plan.unit * 0.3048, pal);
  if (opts.grid !== false) {
    ctx.strokeStyle = pal.grid || PAPER_GRID;
    ctx.lineWidth = 1;
    ctx.beginPath();
    const every = [1, 5, 10, 50, 100, 500, 1000].find((n) => n * c >= 3.9) || 5000; // from far away, only every fifth, tenth… line
    for (let x = Math.ceil(vx / every) * every; x <= vx1; x += every) { ctx.moveTo(x * c, vy * c); ctx.lineTo(x * c, H); }
    for (let y = Math.ceil(vy / every) * every; y <= vy1; y += every) { ctx.moveTo(vx * c, y * c); ctx.lineTo(W, y * c); }
    ctx.stroke();
  }
  const picked = opts.selectedRooms || (opts.selectedRoom ? new Set([opts.selectedRoom]) : null);
  if (picked) {
    ctx.fillStyle = 'rgba(80, 160, 255, 0.2)';
    for (const f of faces.rooms) if (picked.has(f.roomId)) ctx.fill(facePath(f, c), 'evenodd');
  }
  const samples = new Map(), glazed = glassWalls(floor);
  for (const w of floor.walls) {
    const has = w.openings?.length;
    if (has) samples.set(w.id, wallSamples(w, nodes));
    const path = has ? wallPathWithGaps(samples.get(w.id), w.openings, c)
      : w.style?.dash === 'rough' && !glazed.has(w.id) ? roughWallPath(w, nodes, c) : wallPath(w, nodes, c);
    // Walls with no line still show faintly while editing, to find them.
    if (w.style?.dash === 'none') {
      if (opts.guides) strokeWall(ctx, path, { color: '#6b7280', dash: 'dashed', width: 0.4 }, c, false, { alpha: 0.6 });
    } else strokeWall(ctx, path, { ...w.style, ...(glazed.has(w.id) ? { dash: 'glass' } : {}), color: wallColour({ ...DEFAULT_WALL_STYLE, ...w.style }) }, c, faces.outer.has(w.id), { paper: pal.paper });
  }
  // Doors and windows.
  for (const w of floor.walls) {
    if (!w.openings?.length) continue;
    const st = { ...DEFAULT_WALL_STYLE, ...w.style };
    const ww = wallWidthPx(st, c, faces.outer.has(w.id));
    for (const o of w.openings) drawOpening(ctx, o, samples.get(w.id), c, ww, st.dash === 'none' ? (pal.wall || '#2d2722') : wallColour(st), pal.paper);
  }
  // Furniture, and stairs arriving from the floors above and below.
  const like = (it, far) => (opts.type ? themeHues(stairTheme(plan, floor, it, opts.type, far)) : null); // (stairs are made like the room they lead to)
  for (const it of opts.arrivals || []) drawItem(ctx, it, c, { faded: true, label: it.arrivalLabel, hues: like({ ...it, to: it.dir }, true) });
  for (const it of layered(floor.items || [])) drawItem(ctx, it, c, { label: it.label, linked: !!it.lore_id, floorCol: floorUnder(floor, it), hues: like(it) });
  if (opts.labels !== false) drawLabels(ctx, floor, faces, c, pal, opts.names);
}

// The mark on rooms and objects linked to a lore card: a little book.
export function loreMark(ctx, x, y, r) {
  ctx.save();
  ctx.fillStyle = '#6d3f99'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(1, r * 0.25);
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(0.8, r * 0.18);
  ctx.beginPath(); ctx.moveTo(x, y - r * 0.45); ctx.lineTo(x, y + r * 0.45);
  ctx.moveTo(x - r * 0.5, y - r * 0.35); ctx.lineTo(x, y - r * 0.45); ctx.lineTo(x + r * 0.5, y - r * 0.35);
  ctx.moveTo(x - r * 0.5, y + r * 0.35); ctx.lineTo(x, y + r * 0.45); ctx.lineTo(x + r * 0.5, y + r * 0.35);
  ctx.stroke();
  ctx.restore();
}

function drawLabels(ctx, floor, faces, c, pal = PLAN_STYLES[0], most = 24) {
  const size = Math.max(10, Math.min(most, c * 0.62));
  ctx.font = `600 ${size}px Georgia, "Times New Roman", serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  const rooms = new Map(floor.rooms.map((r) => [r.id, r]));
  for (const f of faces.rooms) {
    const r = rooms.get(f.roomId);
    if (!r?.name || f.area < 1) continue;
    const [x, y] = f.label;
    // open-air rooms (yards, gardens) have their names in italics
    ctx.font = `${r.open ? 'italic ' : ''}600 ${size}px Georgia, "Times New Roman", serif`;
    ctx.lineWidth = Math.max(2, size * 0.28);
    ctx.strokeStyle = pal.halo;
    ctx.strokeText(r.name, x * c, y * c);
    ctx.fillStyle = pal.label_;
    ctx.fillText(r.name, x * c, y * c);
    // a room linked to a lore card has a small book mark after its name
    if (r.lore_id) loreMark(ctx, x * c + ctx.measureText(r.name).width / 2 + size * 0.55, y * c, size * 0.42);
  }
}

// The look of a fence, and turning a room into a fenced open-air yard (or back).
export const FENCE_STYLE = { color: '#6b4a2b', dash: 'fence', width: 1 };
export function setRoomOpen(floor, room, open) {
  const ids = new Set(room.walls || []), byId = new Map(floor.rooms.map((r) => [r.id, r])), house = new Set((floor._faces?.rooms || []).filter((f) => f.roomId !== room.id && byId.has(f.roomId) && !byId.get(f.roomId).open).flatMap((f) => [...f.walls]));
  if (!floor.dock) for (const w of floor.walls) { // a wall it shares with a room indoors stays that room's wall (the edges of a dock follow its rooms)
    if (!ids.has(w.id) || (open ? house.has(w.id) || isFence(w.style) : !isFence(w.style))) continue;
    w.style = open ? { ...w.style, ...FENCE_STYLE } : { ...w.style, color: DEFAULT_WALL_STYLE.color, dash: DEFAULT_WALL_STYLE.dash, width: DEFAULT_WALL_STYLE.width };
  }
  if (open) { room.open = true; delete room.void; } else delete room.open;
}
// An opening in the floor down to the storey below ("open to below"). Where it meets the other rooms of
// this floor a railing goes (rail: the kind of fence it is), unless a wall there has a door or glass in it.
export function setRoomVoid(floor, room, on, rail = 'rail') {
  if (!on) { delete room.void; return; }
  const ids = new Set(room.walls || []), byId = new Map(floor.rooms.map((r) => [r.id, r])), beside = new Set((floor._faces?.rooms || []).filter((f) => f.roomId !== room.id && byId.has(f.roomId) && !byId.get(f.roomId).void).flatMap((f) => [...f.walls, ...(f.holes || []).flatMap((h) => h.hes.map((e) => e.wall.id))])); // (round it too, where it is in the middle of a room)
  for (const w of floor.walls) if (ids.has(w.id) && beside.has(w.id) && !w.openings?.length && w.style?.dash !== 'glass' && !isFence(w.style)) w.style = { ...w.style, ...FENCE_STYLE, fence: rail, fh: 1 };
  room.void = true; delete room.open;
}

// The walls of a room (to restyle its outline together).
// Turn a group of walls (a room or a building) with its furniture by `deg`
// degrees about the middle of `box` [x0, y0, x1, y1].
export function rotateGroup(floor, group, deg) {
  const [x0, y0, x1, y1] = group.box;
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const a = (deg * Math.PI) / 180, cos = Math.cos(a), sin = Math.sin(a);
  const turn = ([x, y]) => [cx + (x - cx) * cos - (y - cy) * sin, cy + (x - cx) * sin + (y - cy) * cos];
  for (const p of poolsIn(floor, group.roomIds)) mapPool(p, turn);
  for (const n of floor.nodes) if (group.nodeIds.has(n.id)) [n.x, n.y] = turn([n.x, n.y]);
  for (const w of floor.walls) if (group.wallIds.has(w.id) && w.c) w.c = turn(w.c);
  for (const it of floor.items || []) if (group.itemIds.has(it.id)) { [it.x, it.y] = turn([it.x, it.y]); it.rot = (((it.rot || 0) + deg) % 360 + 360) % 360; }
  for (const r of floor.rooms) if (group.roomIds.has(r.id) && r.at) r.at = turn(r.at);
}

// One room as a group (its own walls, the furniture in it).
export function roomGroup(floor, room) {
  const face = floor._faces?.rooms.find((f) => f.roomId === room.id);
  if (!face) return null;
  const wallIds = new Set(room.walls || []);
  const xs = face.poly.map((q) => q[0]), ys = face.poly.map((q) => q[1]);
  return {
    wallIds,
    nodeIds: new Set(floor.walls.filter((w) => wallIds.has(w.id)).flatMap((w) => [w.a, w.b])),
    roomIds: new Set([room.id]),
    itemIds: new Set(roomItems(floor, room).map((it) => it.id)),
    box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)],
  };
}

export function rotateRoom(floor, room, deg) {
  const g = roomGroup(floor, room);
  if (g) rotateGroup(floor, g, deg);
}

// The building a room belongs to: every wall joined to it (directly or
// through other walls), the rooms they make, any separate rooms standing
// inside those rooms, and the furniture in all of them.
export function buildingOf(floor, roomId) {
  const room = floor.rooms.find((r) => r.id === roomId);
  const faces = floor._faces?.rooms || [];
  if (!room || !faces.length) return null;
  const parent = new Map(floor.nodes.map((n) => [n.id, n.id]));
  const root = (id) => { while (parent.get(id) !== id) { parent.set(id, parent.get(parent.get(id))); id = parent.get(id); } return id; };
  for (const w of floor.walls) if (parent.has(w.a) && parent.has(w.b)) parent.set(root(w.a), root(w.b));
  const wallById = new Map(floor.walls.map((w) => [w.id, w]));
  const first = floor.walls.find((w) => room.walls?.includes(w.id));
  if (!first) return null;
  const groups = new Set([root(first.a)]);
  const byGroup = new Map();
  for (const n of floor.nodes) { const g = root(n.id); if (!byGroup.has(g)) byGroup.set(g, []); byGroup.get(g).push(n); }
  const inGroups = (f) => [...f.walls].some((id) => { const w = wallById.get(id); return w && groups.has(root(w.a)); });
  for (let added = true; added;) {
    added = false;
    const rooms = faces.filter(inGroups);
    for (const [g, ns] of byGroup) {
      if (groups.has(g)) continue;
      if (ns.every((n) => rooms.some((f) => inPoly([n.x, n.y], f.poly)))) { groups.add(g); added = true; }
    }
  }
  const nodeIds = new Set(floor.nodes.filter((n) => groups.has(root(n.id))).map((n) => n.id));
  const wallIds = new Set(floor.walls.filter((w) => nodeIds.has(w.a)).map((w) => w.id));
  const roomFaces = faces.filter((f) => [...f.walls].some((id) => wallIds.has(id)));
  const roomIds = new Set(roomFaces.map((f) => f.roomId));
  const itemIds = new Set((floor.items || []).filter((it) => roomIds.has((roomFaceAt(floor._faces, [it.x, it.y]) || inWall(floor._faces, it))?.roomId)).map((it) => it.id));
  const pts = roomFaces.flatMap((f) => f.poly);
  const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]);
  return { nodeIds, wallIds, roomIds, itemIds, box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] };
}

// The furniture standing in a room (its middle inside the room).
export const roomItems = (floor, room) => {
  const faces = floor._faces;
  if (!faces || !room) return [];
  return (floor.items || []).filter((it) => (roomFaceAt(faces, [it.x, it.y]) || inWall(faces, it))?.roomId === room.id);
};
// Decor set back in an outside wall (a note on a window) can have its middle just outside: it belongs to the nearest room.
const inWall = (faces, it) => {
  if (!(it.d3?.z < 0)) return null;
  let best = null, far = 0.75;
  for (const f of faces.rooms) f.poly.forEach(([x, y], i) => {
    const [x2, y2] = f.poly[(i + 1) % f.poly.length], dx = x2 - x, dy = y2 - y, t = Math.max(0, Math.min(1, ((it.x - x) * dx + (it.y - y) * dy) / (dx * dx + dy * dy || 1))), d = Math.hypot(it.x - x - dx * t, it.y - y - dy * t);
    if (d < far) { far = d; best = f; }
  });
  return best;
};
const deep = (o) => JSON.parse(JSON.stringify(o));
// A room's look for its copy: paint on a piece of furniture is kept under the piece's id, so it moves to the new one.
const lookFor = (look, ids) => {
  const out = deep(look);
  for (const [k, skin] of Object.entries(out.skin || {})) out.skin[k] = Object.fromEntries(Object.entries(skin).map(([key, v]) => { const at = key.indexOf('/'), id = ids.get(key.slice(0, at)); return [id ? id + key.slice(at) : key, v]; }));
  return out;
};

// Copy a group of walls (a room or a building) with their looks, doors and
// windows, its furniture and its rooms' names and floors, onto floor `to`,
// moved by dx, dy. rename(name) names the copies. Returns the new room ids.
export function copyGroup(from, group, to, dx, dy, { rename = (n) => n, defaultFloor = 'stone' } = {}) {
  const fromNodes = nodeMap(from);
  const made = new Map();
  const node = (id) => {
    if (!made.has(id)) {
      const n = fromNodes.get(id);
      const copy = { id: newId(), x: n.x + dx, y: n.y + dy };
      to.nodes.push(copy);
      made.set(id, copy.id);
    }
    return made.get(id);
  };
  for (const w of from.walls) {
    if (!group.wallIds.has(w.id)) continue;
    to.walls.push({
      id: newId(), a: node(w.a), b: node(w.b), c: w.c ? [w.c[0] + dx, w.c[1] + dy] : null, style: { ...w.style },
      openings: (w.openings || []).map((o) => { const { tp: _far, ...own } = deep(o); return { ...own, id: newId() }; }), // (a copy of a linked door is an ordinary one)
    });
  }
  // copies keep the lore card links of the rooms and things they are copies of
  const itemIds = new Map();
  const items = (from.items || []).filter((it) => group.itemIds.has(it.id)).map((it) => { const id = newId(); itemIds.set(it.id, id); return { ...deep(it), id, x: it.x + dx, y: it.y + dy }; });
  for (const it of items) if (it.d3?.on) { const i = itemIds.get(it.d3.on.i); if (i) Object.assign(it.d3.on, { i, x: it.d3.on.x + dx, y: it.d3.on.y + dy }); else delete it.d3.on; } // what hung on something hangs on its copy
  to.items = [...(to.items || []), ...items];
  const pools = copyPools(poolsIn(from, group.roomIds)); for (const p of pools) { p.id = newId(); movePool(p, dx, dy); } if (pools.length) to.pools = [...(to.pools || []), ...pools];
  refreshFloor(to, defaultFloor);
  const ids = [];
  for (const room of from.rooms) {
    if (!group.roomIds.has(room.id) || !room.at) continue;
    const face = roomFaceAt(to._faces, [room.at[0] + dx, room.at[1] + dy]);
    const copy = face && to.rooms.find((r) => r.id === face.roomId);
    if (!copy) continue;
    copy.name = rename(room.name); copy.floor = room.floor; if (room.open) copy.open = true;
    if (room.floor_color) copy.floor_color = room.floor_color;
    if (room.lore_id) copy.lore_id = room.lore_id;
    if (room.look) copy.look = lookFor(room.look, itemIds);
    ids.push(copy.id);
  }
  return ids;
}

export function duplicateRoom(from, room, to, dx, dy, { name, defaultFloor = 'stone' } = {}) {
  const g = roomGroup(from, room);
  if (!g) return null;
  return copyGroup(from, g, to, dx, dy, { rename: (n) => name ?? n, defaultFloor })[0] || null;
}

export const roomWalls = (floor, room) => {
  const ids = new Set(room?.walls || []);
  return floor.walls.filter((w) => ids.has(w.id));
};

// A small picture of the plan's ground floor (for previews).
export function renderPlanPreview(plan, maxSide = 320) {
  const floor = plan.floors.find((f) => f.level === 0) || plan.floors[0];
  const [x0, y0, x1, y1] = planView(plan, [floor]), w = Math.max(1, x1 - x0), h = Math.max(1, y1 - y0), fit = maxSide / Math.max(w, h), c = fit >= 2 ? Math.floor(fit) : fit;
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(w * c)); canvas.height = Math.max(1, Math.round(h * c));
  const ctx = canvas.getContext('2d'); ctx.translate(-x0 * c, -y0 * c);
  drawPlan(ctx, plan, floor, c, { grid: false, labels: false });
  return canvas;
}

// One floor as a picture `dots` along its longer side, with the names of its rooms
export function renderFloor(plan, floor, dots) {
  const [x0, y0, x1, y1] = drawnExtent(plan)?.map((v, i) => (i < 2 ? Math.floor(v - 2) : Math.ceil(v + 2))) || planSheet(plan), w = Math.max(1, x1 - x0), h = Math.max(1, y1 - y0), c = Math.min(dots / Math.max(w, h), 160), canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(w * c)); canvas.height = Math.max(1, Math.round(h * c)); const ctx = canvas.getContext('2d'); ctx.translate(-x0 * c, -y0 * c); drawPlan(ctx, plan, floor, c, { grid: false, names: 400 }); return canvas;
}

export { wallPoints };