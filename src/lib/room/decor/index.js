import { clothOf, isBanner, printPaint, shapeOf, sheetIn, wear } from './bannerCloth';
import { createSwitches, isOut, lampIn, lampPatch } from '../lampSwitch';
import * as THREE from 'three';
import { SHOP_HUES } from '@/lib/shopItems';
import { FARM_HUES } from '@/lib/farmItems';
import { AFLOAT, HARBOUR_HUES } from '@/lib/harbourItems';
import { HOME_HUES } from '@/lib/homeItems';
import { DEEP_HUES } from '@/lib/deepItems';
import { SEA_HUES } from './seaGoods';
import { REALM_HUES } from '@/lib/realmItems';
import { SCI_HUES } from '@/lib/sciItems';
import { clone as cloneModel } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { WINDING, canFlip, flipPiece, isPathed, stairBlocks } from '@/lib/stairs';
import { inWalls, putClear, turned } from '@/lib/clearOfWalls';
import { mayCross, outlineOf } from '@/lib/solidWalls';
import { hasBold } from '@/lib/fonts';
import { loadCharacterMesh } from '@/lib/character/loadCharacterMesh';
import { Builder } from '../builder';
import { FURNITURE, finely } from '../finer';
import { atNewDetail } from '@/lib/detailSetting';
import { purposeOf } from '../use/uses';
import { createDonors } from '../donors';
import { glowMaterial } from '../furniture';
import { buildLabel, fitWords } from './labels';
import { CLIMB, isStage, onDeck, stageHeight, stageShape, throughRail } from './stages';
import { hayPile } from '../barnArt';
import { sheet, weave, woodGrain } from '../officeArt';
import { roleHere } from '../slots';
import { drawDoc } from './docPieces';
import { pieceOf } from './pieces';
import { lentPiece } from './lent';
import { createTree } from './tree';
import { buildCords, hangingBy } from './cords';
import { buildCase, caseName } from './bookcase';
import { MAP_TABLE, buildMapTable, sheetsOf, tableAbout } from './mapTable';
import { PERSON, SPACE, appearanceOf, cardOf, createPerson, farPerson, isResting, personLook, personName, risen, seated as seatedAt, trimPose } from './person';
import { CREATURE, CREATURE_SPACE, createBeast, creatureLook, creatureName, farBeast, speciesOf } from './creature';
import { createPoser } from '@/lib/character/poser';
import { changesOf } from '@/lib/character/rig/pose';
import { huesIn } from './hues';
import { fenceHue } from '@/lib/fences';
import { themedPart, usualRail } from '@/lib/stairTheme';
import { finishOf, patternOf } from '../finishes';
import { stuffOf } from '@/lib/grain/wear';
import { leaflit } from '@/lib/landscape/plantKit';
import { WHAT, growsAs, sheds } from '@/lib/landscape/yearLook';
import { shedding } from '@/lib/landscape/leafFall';
import { COLUMN, HEARTHS, PLAN, hasPlan, hearthTop, isLow, makePlan, planHue, planPart, planPiece, planTone, planTones, PLAN_LOOKS } from './planPieces';
import { ashlar } from '../towerArt';
import { ground } from '../ancientArt';

// The decor a person puts in a room. Kept in the room's settings as
//   decor: { [look]: { size: 'w×d', items: [item] } }
//   item: { i: id, k: piece | 'picture' | 'model', p: [x, y, z], r: turn, s: size,
//           h: raised off (or lowered from) what holds it, c, d: own colours, cs: the colours of its other parts (see hues.js), src, ar, f: a picture
//           and its frame (a banner has src too, and bf: how it lies on the cloth), on: the piece it hangs on, if not a wall, m, src, fmt: a model from the model library, t, ft: words and their font, n: name,
//           o: what it opens (a section of the library, 'd:' and a document's id, 'm:' and a map's id, or 'none'), if not the usual }
// One of your characters is { k: 'person', who, ps, sat, … }: see person.js.
// Furniture lent by another kind of room is { k: 'room', from: 'theme/look', q: its name there, … }.
// Furniture from the floorplan maker is { k: 'plan', q: its name there, w, d: the space it takes up, cs: its parts' own colours,
// to: 'up' | 'down' (stairs), v: 1 when something for a wall stands free, lo: its lore card, go: 1 when it leads somewhere, … }.
// The room's own furniture is only listed once it has been changed: { i: 'own:desk', k: 'own', p, r, s, h, o }
// for what is different about it, or off: true when it has been taken out.
export const MOST = 120, LIGHTS = 8;
export const FRAMES = [['wood', 'Wooden frame'], ['gold', 'Gilded frame'], ['thin', 'Thin metal frame'], ['plain', 'No frame'], ['pinned', 'Pinned paper'], ['glow', 'Lit from behind']];
const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), mix = (a, b, t) => `#${new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString()}`;
const r3 = (n) => Math.round(n * 1000) / 1000;
export const isOwn = (it) => it.k === 'own';
export const about = (it) => (it.k === MAP_TABLE ? tableAbout(it) : it.k === 'room' ? lentPiece(it.from, it.q) : it.k === 'plan' ? planPiece(it) : pieceOf(it.k)) || {};
export const putOf = (it) => (isOwn(it) ? it.put || 'stand' : it.k === 'picture' ? 'wall' : it.k === 'case' ? (it.st === 'wall' ? 'wall' : 'stand') : it.k === 'model' ? 'stand' : about(it).put || 'stand');
export const nameOf = (it) => (it.k === PERSON ? personName(it) : it.k === CREATURE ? creatureName(it) : it.n) || (it.k === 'case' ? caseName(it) : it.k === 'picture' ? 'Picture' : it.k === 'model' ? '3D model' : about(it).name || 'Piece');
// What it opens if nothing else has been chosen: a section's name, 'doc' (one of your documents), or nothing.
export const usualLink = (it, scope) => (isOwn(it) ? '' : roleHere(scope, about(it).opens || ''));
const same = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))) < 0.002;

// The colours a piece takes from its room.
export function tonesOf(d, theme) {
  const all = { leaf: '#557a3c', dark: '#26231f', gold: '#d9ab4c', bone: '#d8cbb0', rope: '#b99a66', wax: '#efe3c4', marble: '#d6cfc0', glass: '#93aab3', mirror: '#e6edf0', hide: '#94704c', hullwhite: '#e9edf0', sea: '#3a7ca8', flame: mix(d.lights, '#ff8a1e', 0.55), ruby: '#c02545', sapphire: '#2f62d9', amber: '#f0a030', emerald: '#1f9e6a', amethyst: '#8a4bd0', spirit: '#3f8be0', iron: '#4a4a4e', linen: '#e4dac4', block: '#a59d90', rock: '#8f887d', steel: '#b9bfc4', copper: '#c0703f', pewter: '#9a9c9b', soot: '#14100d', ember: '#ff5a1e', broth: '#8a5628', bread: '#b06f32', dough: '#ead2a4', cheese: '#ecc258', rind: '#c98a35', meat: '#8e3f33', fat: '#e6cdb4', roast: '#a5592a', carrot: '#dd7429', onion: '#c98f4e', garlic: '#eee6d8', beet: '#7d2946', apple: '#b52f27', sage: '#8a9d6a', straw: '#d0ac5f', saffron: '#dd9a22', paprika: '#a83c1f', milk: '#f4eddc', froth: '#f6ecd2', bloom: d.bloom || '#3fe6dc', petal: '#eadff2', patina: '#4f7f76', ...SHOP_HUES, ...SCI_HUES, ...REALM_HUES, ...FARM_HUES, ...HARBOUR_HUES, ...HOME_HUES, ...SEA_HUES, ...DEEP_HUES, rust: '#7d4a2c', soil: '#38281c', terracotta: '#b0603c', bark: '#6b5138', accent: d.accent, screen: d.screens, light: d.lights };
  if (d.leaf) all.leaf = d.leaf; if (theme === 'garden') Object.assign(all, { patina: d.frame });
  if (theme === 'ship') return { ...all, shell: mix(d.hull, '#ffffff', 0.25), panel: mix(d.trim, '#8b98a6', 0.22), lumen: d.holo, holo: d.holo, holoedge: d.holo, mist: d.holo, wood: mix(d.hull, d.trim, 0.72), metal: mix(d.hull, '#7d8894', 0.45), fabric: d.seats, stone: mix(d.hull, d.trim, 0.25), clay: d.hull, paper: '#eef3f7', ink: '#0e1a26', glow: d.holo, gold: '#c9a253' };
  if (theme === 'ancient') return { ...all, wood: d.wood, metal: '#8a6a3e', fabric: d.weave, stone: d.walls, clay: d.clay, paper: d.paper, ink: d.ink, glow: d.lights, hide: d.hides, rope: mix(d.weave, '#e8d9b4', 0.2), marble: mix(d.walls, '#ffffff', 0.35), gold: '#b98a3c' };
  return { ...all, wood: d.wood, metal: d.metal, fabric: d.fabric, stone: theme === 'tower' ? d.columns : mix(d.walls, '#ffffff', 0.45), clay: mix(d.paper, d.metal, 0.15), paper: d.paper, ink: d.ink, glow: mix(d.screens, d.lights, 0.35), hide: '#94704c' };
}
const LOOKS = {
  metal: { roughness: 0.3, metalness: 0.9 }, gold: { roughness: 0.28, metalness: 0.92 }, mirror: { roughness: 0.03, metalness: 1 }, glass: { roughness: 0.08, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide }, leaf: { roughness: 0.75, side: THREE.DoubleSide }, dark: { roughness: 0.5, metalness: 0.45 },
  ...PLAN_LOOKS,
  steel: { roughness: 0.28, metalness: 0.9, side: THREE.DoubleSide }, copper: { roughness: 0.3, metalness: 0.85, side: THREE.DoubleSide }, pewter: { roughness: 0.42, metalness: 0.7, side: THREE.DoubleSide }, soot: { roughness: 1 }, broth: { roughness: 0.3 }, roast: { roughness: 0.42 }, apple: { roughness: 0.35 }, cheese: { roughness: 0.6, side: THREE.DoubleSide }, sage: { roughness: 0.8, side: THREE.DoubleSide }, straw: { roughness: 1, side: THREE.DoubleSide },
  quartz: { roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.62, emissive: '#8f8bb8', emissiveIntensity: 0.22 }, golddust: { roughness: 0.45, metalness: 0.6 }, brass: { roughness: 0.46, metalness: 0.72 }, tomegreen: { roughness: 0.55 }, tomeplum: { roughness: 0.55, side: THREE.DoubleSide }, oldleather: { roughness: 0.75 }, rosepetal: { roughness: 0.7, side: THREE.DoubleSide }, lavender: { roughness: 0.8, side: THREE.DoubleSide }, slate: { roughness: 0.85 },
  shell: { roughness: 0.26, metalness: 0.04, side: THREE.DoubleSide }, panel: { roughness: 0.46, metalness: 0.3, side: THREE.DoubleSide }, carbon: { roughness: 0.5, metalness: 0.2, side: THREE.DoubleSide }, chrome: { roughness: 0.14, metalness: 0.96, side: THREE.DoubleSide }, gunmetal: { roughness: 0.36, metalness: 0.72, side: THREE.DoubleSide }, visor: { roughness: 0.06, metalness: 0.45 }, hazard: { roughness: 0.42, side: THREE.DoubleSide }, rubber: { roughness: 0.9 }, skin: { roughness: 0.32 }, suitcloth: { roughness: 0.7 }, sleeper: { roughness: 0.7 }, bubble: { roughness: 0.1, transparent: true, opacity: 0.5, depthWrite: false, emissive: '#9fd8ff', emissiveIntensity: 0.25 },
  silver: { roughness: 0.26, metalness: 0.92 }, scale: { roughness: 0.42, metalness: 0.2 }, wingskin: { roughness: 0.7 }, pearl: { roughness: 0.22, metalness: 0.15 }, wool: { roughness: 1 }, tapestry: { roughness: 1 }, ebony: { roughness: 0.3 }, eggshell: { roughness: 0.6 }, cushion: { roughness: 0.9 },
  honey: { roughness: 0.12 }, honeycomb: { roughness: 0.4 }, jam: { roughness: 0.14 }, wine: { roughness: 0.08 }, ale: { roughness: 0.1 }, choc: { roughness: 0.22 }, crackling: { roughness: 0.34 }, lobster: { roughness: 0.32 }, strawberry: { roughness: 0.35 }, berry: { roughness: 0.3 }, blueberry: { roughness: 0.5 }, lemon: { roughness: 0.45 }, pumpkin: { roughness: 0.45 }, icing: { roughness: 0.5 }, cream: { roughness: 0.45 }, sweetred: { roughness: 0.25 }, sweetpink: { roughness: 0.4 }, chilli: { roughness: 0.25 }, fruitgreen: { roughness: 0.35 }, peach: { roughness: 0.65 }, leafsoup: { roughness: 0.3 },
  tilth: { roughness: 1 }, manure: { roughness: 1 }, haygold: { roughness: 0.95 }, burlap: { roughness: 1, side: THREE.DoubleSide }, fleece: { roughness: 1 }, horsecoat: { roughness: 0.5 }, unicoat: { roughness: 0.5 }, cowcoat: { roughness: 0.7 }, patch: { roughness: 0.6 }, pigskin: { roughness: 0.62 }, snoutpink: { roughness: 0.55 }, mane: { roughness: 0.6 }, unimane: { roughness: 0.55 }, horngold: { roughness: 0.3, metalness: 0.5 }, hoof: { roughness: 0.5 }, comb: { roughness: 0.5, side: THREE.DoubleSide }, cocktail: { roughness: 0.35, metalness: 0.3, side: THREE.DoubleSide }, hentail: { roughness: 0.6, side: THREE.DoubleSide },
  seedgreen: { roughness: 0.65, side: THREE.DoubleSide }, lettuce: { roughness: 0.6, side: THREE.DoubleSide }, cornhusk: { roughness: 0.8, side: THREE.DoubleSide }, cornyellow: { roughness: 0.3 }, tomatored: { roughness: 0.22 }, galvan: { roughness: 0.42, metalness: 0.75, side: THREE.DoubleSide }, potclay: { roughness: 0.85, side: THREE.DoubleSide }, barnred: { roughness: 0.6 }, barnwhite: { roughness: 0.55 },
  velvet: { roughness: 0.9 }, hideleather: { roughness: 0.45 }, walnut: { roughness: 0.42 }, mahogany: { roughness: 0.32 }, ivorykey: { roughness: 0.25 }, ebonykey: { roughness: 0.16 }, baize: { roughness: 1 }, drumskin: { roughness: 0.7 }, gongbronze: { roughness: 0.34, metalness: 0.85, side: THREE.DoubleSide }, canvas: { roughness: 1, side: THREE.DoubleSide }, tentred: { roughness: 1, side: THREE.DoubleSide }, ashwood: { roughness: 0.8 }, gravestone: { roughness: 0.95, side: THREE.DoubleSide }, mossgreen: { roughness: 1 }, fossil: { roughness: 0.7 }, turf: { roughness: 1 }, toyred: { roughness: 0.35 }, toyblue: { roughness: 0.35 }, toycream: { roughness: 0.4 }, targetred: { roughness: 0.5 }, targetblue: { roughness: 0.5 }, targetgold: { roughness: 0.45 },
  hullwood: { roughness: 0.5 }, tarred: { roughness: 0.6 }, sailcloth: { roughness: 1, side: THREE.DoubleSide }, tarrope: { roughness: 1 }, cord: { roughness: 1 }, netting: { roughness: 1 }, seairon: { roughness: 0.5, metalness: 0.6, side: THREE.DoubleSide }, wetwood: { roughness: 0.75 }, weathered: { roughness: 0.9 }, boatred: { roughness: 0.45, side: THREE.DoubleSide }, boatblue: { roughness: 0.45, side: THREE.DoubleSide }, boatwhite: { roughness: 0.42, side: THREE.DoubleSide }, boatgreen: { roughness: 0.42, side: THREE.DoubleSide }, brassy: { roughness: 0.26, metalness: 0.92, side: THREE.DoubleSide }, buoyred: { roughness: 0.36, side: THREE.DoubleSide }, slick: { roughness: 0.22, metalness: 0.15, side: THREE.DoubleSide },
  nacre: { roughness: 0.2, metalness: 0.12, side: THREE.DoubleSide }, shellrose: { roughness: 0.38, side: THREE.DoubleSide }, coralpink: { roughness: 0.78, side: THREE.DoubleSide }, coralred: { roughness: 0.62, side: THREE.DoubleSide }, coralviolet: { roughness: 0.78, side: THREE.DoubleSide }, coralyellow: { roughness: 0.62, side: THREE.DoubleSide }, seamarble: { roughness: 0.34, side: THREE.DoubleSide }, drowned: { roughness: 0.86, side: THREE.DoubleSide }, orichalc: { roughness: 0.28, metalness: 0.88, side: THREE.DoubleSide }, aquatile: { roughness: 0.18, metalness: 0.08, side: THREE.DoubleSide }, deeptile: { roughness: 0.2, metalness: 0.08, side: THREE.DoubleSide }, sandstone: { roughness: 0.8, side: THREE.DoubleSide }, seasilk: { roughness: 0.62, side: THREE.DoubleSide }, kelpgreen: { roughness: 0.42, side: THREE.DoubleSide }, kelpbrown: { roughness: 0.42, side: THREE.DoubleSide }, kelpgold: { roughness: 0.5, side: THREE.DoubleSide },
  pebble: { roughness: 0.92 }, turtleskin: { roughness: 0.6, side: THREE.DoubleSide }, scaleteal: { roughness: 0.3, metalness: 0.35, side: THREE.DoubleSide }, rayblue: { roughness: 0.45, side: THREE.DoubleSide }, urchin: { roughness: 0.4, side: THREE.DoubleSide }, oysterflesh: { roughness: 0.24, side: THREE.DoubleSide }, seagrape: { roughness: 0.16 }, octopusred: { roughness: 0.42, side: THREE.DoubleSide }, seawater: { roughness: 0.34, side: THREE.DoubleSide }, whalebone: { roughness: 0.82, side: THREE.DoubleSide },
  wreckwood: { roughness: 0.92 }, wreckdark: { roughness: 0.94 }, tornsail: { roughness: 1, side: THREE.DoubleSide }, rusted: { roughness: 0.86, metalness: 0.25, side: THREE.DoubleSide }, verdigris: { roughness: 0.7, metalness: 0.25, side: THREE.DoubleSide }, oldgilt: { roughness: 0.55, metalness: 0.55, side: THREE.DoubleSide }, oldpaint: { roughness: 0.78, side: THREE.DoubleSide }, clayware: { roughness: 0.88, side: THREE.DoubleSide }, barnacle: { roughness: 0.9, side: THREE.DoubleSide }, hollow: { roughness: 1, side: THREE.DoubleSide }, reefrock: { roughness: 0.95 }, ashrock: { roughness: 0.92 }, basaltstone: { roughness: 0.8 }, coralsand: { roughness: 0.8, side: THREE.DoubleSide }, coraltip: { roughness: 0.75, side: THREE.DoubleSide }, spongedeep: { roughness: 1 }, spongered: { roughness: 0.95, side: THREE.DoubleSide }, anemonepink: { roughness: 0.5, side: THREE.DoubleSide }, seapen: { roughness: 0.7, side: THREE.DoubleSide }, redweed: { roughness: 0.55, side: THREE.DoubleSide }, oystergrey: { roughness: 0.85, side: THREE.DoubleSide },
  fishsilver: { roughness: 0.24, metalness: 0.65 }, fishblue: { roughness: 0.3, metalness: 0.45, side: THREE.DoubleSide }, crabshell: { roughness: 0.4 }, ice: { roughness: 0.12, metalness: 0.05 }, gullwhite: { roughness: 0.8, side: THREE.DoubleSide }, gullwing: { roughness: 0.8, side: THREE.DoubleSide }, shellpink: { roughness: 0.32, side: THREE.DoubleSide }, swanwhite: { roughness: 0.5, side: THREE.DoubleSide }, portglass: { roughness: 0.06, metalness: 0.5 }, seaglass: { roughness: 0.08, metalness: 0.15 }, seaglassgreen: { roughness: 0.08, metalness: 0.15 }, amberglass: { roughness: 0.08, metalness: 0.15 }, beakgold: { roughness: 0.4 }, starorange: { roughness: 0.85, side: THREE.DoubleSide }, beachsand: { roughness: 1 }, seagreen: { roughness: 0.4, metalness: 0.2 },
  patina: { roughness: 0.6, metalness: 0.35 }, rust: { roughness: 0.75, metalness: 0.45 }, soil: { roughness: 1 }, terracotta: { roughness: 0.85, side: THREE.DoubleSide }, bark: { roughness: 0.95 },
  wood: { roughness: 0.5 }, fabric: { roughness: 0.95, side: THREE.DoubleSide }, wax: { roughness: 0.6, emissive: '#5a3a12', emissiveIntensity: 0.5 }, marble: { roughness: 0.45 }, clay: { roughness: 0.55, side: THREE.DoubleSide }, hullwhite: { roughness: 0.35, metalness: 0.15 }, accent: { roughness: 0.5 }, screen: { roughness: 0.5 }, sea: { roughness: 0.25 }, paper: { roughness: 0.9, side: THREE.DoubleSide },
};
const JEWELS = new Set(['aqua', 'rosy', 'ruby', 'sapphire', 'amber', 'emerald', 'amethyst', 'spirit', 'petal', 'glowspot', 'tidecrystal']);
// What to draw a light with, for it to be seen as the colour that was picked: the way the camera turns brightness into colour
// (ACES, see engine.js) makes bright colours pale, so this goes through that backwards.
const SEEN = [[1.60475, -0.53108, -0.07367, -0.10208, 1.10813, -0.00605, -0.00327, -0.07276, 1.07602], [0.59719, 0.35458, 0.04823, 0.076, 0.90834, 0.01566, 0.0284, 0.13383, 0.83777]].map((m) => new THREE.Matrix3().set(...m).invert());
const asSeen = (c) => { const v = new THREE.Vector3(c.r, c.g, c.b).multiplyScalar(0.93).applyMatrix3(SEEN[0]), back = (y) => { const q = Math.min(0.97, Math.max(0, y)), a = 1 - 0.983729 * q, k = 0.0245786 - 0.432951 * q; return (Math.sqrt(k * k + 4 * a * (0.000090537 + 0.238081 * q)) - k) / (2 * a); }; v.set(back(v.x), back(v.y), back(v.z)).applyMatrix3(SEEN[1]).multiplyScalar(0.6); return c.setRGB(Math.max(0, v.x), Math.max(0, v.y), Math.max(0, v.z)); };
const NEON = new Set(['lampglow', 'hoverglow', 'growlight', 'rune', 'lumen', 'pulse', 'spark', 'toxic', 'alarm', 'ultra', 'lumenblue']), HOLO = new Set(['holo', 'holoedge', 'mist', 'steam']), GELS = new Set(['gel', 'coolant', 'lune', 'jelly', 'jellypink']); // lights, holograms, and liquid that glows
const GONE = new Set(['flame', 'haze', ...HOLO]), PALE = new Set(['flame', 'light', 'glow', 'glass', 'water', 'bubble', ...NEON, ...HOLO, ...GELS]); // not there at all when put out · too light to cast a shadow
const UNLIT = new Set([...NEON, ...HOLO, ...GELS, 'flame', 'haze', 'glow', 'light', 'bloom', 'ember', 'beam', 'shade', 'wax', 'spirit']);
const TILE = { walnut: 0.8, mahogany: 0.8, ashwood: 0.8, canvas: 0.5, velvet: 0.35, haygold: 0.85, hullwood: 0.9, wetwood: 0.9, weathered: 0.9, wreckwood: 0.9, wreckdark: 0.9, sailcloth: 0.6, reefrock: 1.4, ashrock: 1.4, wood: 0.8, fabric: 0.35, darkwood: 0.8, palewood: 0.8, block: 1.6, rock: 1.4, linen: 0.35, rough: 1.4, treebark: 1.4 };

// Paint shared by all pieces of a colour.
export function createPaints() {
  const pool = new Map(), maps = {}, map = (k, f) => (maps[k] ||= f());
  return {
    // out: a lamp that has been put out
    get(tone, hex, out = false, deep = false, grows) { // deep: jewels in richer colours, as in a shop of potions · grows: leaves out of doors, which follow the seasons (see WHAT in yearLook)
      const key = `${tone}:${hex}${out && UNLIT.has(tone) ? ' out' : ''}${deep && JEWELS.has(tone) ? ' deep' : ''}${grows === undefined ? '' : ` grows${grows}`}`; if (pool.has(key)) return pool.get(key);
      const colour = new THREE.Color(hex); let m;
      if (tone.startsWith('as:')) { const [, , , deep2] = finishOf(tone.slice(3)), t = patternOf(tone.slice(3)); m = new THREE.MeshStandardMaterial({ color: colour, map: t, roughness: tone === 'as:plating' ? 0.42 : tone === 'as:marble' ? 0.25 : tone === 'as:grain' ? 0.5 : 0.9, metalness: tone === 'as:plating' ? 0.35 : 0, ...(deep2 && t ? { bumpMap: t, bumpScale: deep2 } : {}) }); }
      else if (tone === 'lune') m = new THREE.MeshStandardMaterial({ color: colour, emissive: colour, emissiveIntensity: out ? 0 : 0.5, roughness: 0.95 });
      else if (GELS.has(tone)) m = new THREE.MeshStandardMaterial({ color: colour, emissive: colour, emissiveIntensity: out ? 0.04 : 0.4, roughness: 0.12, transparent: true, opacity: 0.4, depthWrite: false, side: THREE.DoubleSide });
      else if (out && UNLIT.has(tone)) m = GONE.has(tone) ? new THREE.MeshBasicMaterial({ visible: false }) : new THREE.MeshStandardMaterial({ color: tone === 'ember' ? '#2a211d' : tone === 'wax' || tone === 'shade' ? colour : colour.multiplyScalar(0.5), roughness: tone === 'shade' ? 0.9 : 0.45, side: THREE.DoubleSide });
      else if (tone === 'flame') m = new THREE.MeshBasicMaterial({ color: colour.lerp(new THREE.Color('#fff'), 0.1).multiplyScalar(2.8) }); // (well over white: a flame glows)
      else if (JEWELS.has(tone)) m = new THREE.MeshStandardMaterial({ color: deep ? colour.clone().multiplyScalar(0.5) : colour, emissive: colour, emissiveIntensity: tone === 'petal' ? 0.2 : deep ? 0.3 : 0.42, roughness: tone === 'petal' ? 0.7 : 0.16, side: THREE.DoubleSide });
      else if (tone === 'glow' || tone === 'light' || tone === 'bloom' || tone === 'ember') m = new THREE.MeshBasicMaterial({ color: colour.lerp(new THREE.Color('#fff'), 0.12).multiplyScalar(1.5) });
      else if (NEON.has(tone) || tone === 'holoedge') m = new THREE.MeshBasicMaterial({ color: asSeen(colour), side: THREE.DoubleSide });
      else if (HOLO.has(tone)) m = new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity: { holo: 0.26, mist: 0.07, steam: 0.05 }[tone], depthWrite: false, side: THREE.DoubleSide, blending: tone === 'holo' ? THREE.NormalBlending : THREE.AdditiveBlending });
      else if (tone === 'beam') m = new THREE.MeshBasicMaterial({ color: colour.multiplyScalar(0.92) }); // screens and light tubes, in their own colour
      else if (tone === 'shade') m = new THREE.MeshStandardMaterial({ color: colour, emissive: colour.clone().multiply(new THREE.Color('#ffc98a')), emissiveIntensity: 0.8, roughness: 0.9, side: THREE.DoubleSide }); // a lampshade, lit from inside
      else if (tone === 'haze') m = new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
      else { m = new THREE.MeshStandardMaterial({ roughness: 0.8, ...LOOKS[tone], color: colour }); if (tone === 'treeleaf') leaflit(m); if (/wood$/.test(tone) || tone === 'wreckdark') { m.map = map('grain', () => woodGrain(6)); m.color.multiplyScalar(1.2); } if (tone === 'fabric' || tone === 'linen') m.map = map('cloth', () => weave(4)); if (tone === 'haygold') { m.map = map('hay', () => hayPile(4)); m.color.multiplyScalar(1.25); } if (tone === 'block') m.map = map('block', () => ashlar(5, 0.6)); if (tone === 'rock' || tone === 'rough' || tone === 'treebark' || tone === 'reefrock' || tone === 'ashrock') m.map = map('rock', () => ground(7)); }
      if (m.side === THREE.FrontSide && !m.transparent) { m.side = THREE.DoubleSide; m.shadowSide = THREE.BackSide; } // (seen from behind too: petals, bells, the inside of a bowl)
      if (tone.startsWith('as:')) m.userData.stuff = stuffOf(tone.slice(3)); else m.userData.tone = tone; // (what it is made of: see lib/grain)
      if (grows !== undefined) m.userData.grows = grows; pool.set(key, m); return m;
    },
    dispose() { pool.forEach((m) => m.dispose()); pool.clear(); Object.values(maps).forEach((t) => t.dispose()); },
  };
}

// Parts that go slowly round, like holograms: 'turn:…' about the piece's own middle, 'spin:…' like a wheel facing +z, about theirs.
//   turns, spins of the piece: how fast, in radians a second
const turning = (m, part, P) => { if (part.startsWith('turn:')) m.userData.turn = P.turns || 0.3; else if (part.startsWith('spin:')) m.userData.spin = P.spins || 0.3; };
const goRound = (m, dt) => {
  if (m.userData.turn) { m.rotation.y = (m.rotation.y + m.userData.turn * dt) % (Math.PI * 2); return; }
  const a = (m.rotation.z = (m.rotation.z + m.userData.spin * dt) % (Math.PI * 2)); m.geometry.boundingBox || m.geometry.computeBoundingBox(); const { min, max } = m.geometry.boundingBox, x = (min.x + max.x) / 2, y = (min.y + max.y) / 2, c = Math.cos(a), n = Math.sin(a); m.position.set(x - x * c + y * n, y - x * n - y * c, 0);
};

// A piece is drawn a hair off what it stands on, hangs on or hangs from: surfaces in the very same place flicker.
const HAIR = { stand: [0, 0.0012, 0], flat: [0, 0, 0], wall: [0, 0, 0.0015], hang: [0, -0.0015, 0] };
export const seated = (body, put = 'stand') => { body.position.set(...(HAIR[put] || HAIR.stand)); return body; };

// A ready-made piece's shapes, made once: [{ part, geo }]
const shapes = new Map();
function partsOf(k) {
  if (!shapes.has(k)) { const P = pieceOf(k), b = finely(Builder, (x) => P.make(x)); const tone = (n) => (n === 'main' ? P.main : n === 'second' ? P.second : n), tiles = {}; for (const n of Object.keys(b.parts)) if (TILE[tone(n)]) tiles[n] = TILE[tone(n)]; shapes.set(k, b.build({}, tiles).children.map((m) => { m.material.dispose(); return { part: m.name, geo: m.geometry }; })); }
  return shapes.get(k);
}
// The same for furniture of the floorplan maker, made to measure: `room` is { high, open }
const measured = new Map(); atNewDetail(() => { shapes.clear(); measured.clear(); });
const madeKey = (it, room) => [it.q, it.w, it.d, it.to || '', isLow(it) ? 1 : 0, it.v ? 1 : 0, Math.round(((room.high || 2.7) / (it.s || 1)) * 50), room.open ? 1 : 0, room.wet ? 1 : 0, COLUMN.test(it.q) ? room.hung || 0 : 0, it.hi || '', it.st || '', it.ra ? 1 : 0, it.tw || '', it.wy || it.cw || '', it.mi ? 1 : 0, it.rl ? JSON.stringify(it.rl) : '', it.src ? 1 : 0, ...(HEARTHS[it.q] ? [it.sy || '', it.tp || ''] : [])].join();
// Which pieces can be made higher or lower without the rest of them changing, and by how much this one is.
// (Stairs meet the floor above, and stages, cases and map tables have a height of their own.)
export const canStretch = (it) => !!it && !['case', 'label', 'picture', PERSON, CREATURE, MAP_TABLE].includes(it.k) && !isStage(it) && putOf(it) !== 'flat' && !(it.k === 'plan' && (!PLAN[it.q] || it.q === WINDING || about(it).link)) && !(it.k === 'room' && it.q === 'documents') && it.i !== 'own:documents';
export const stretchOf = (it) => (it.sy && canStretch(it) && !(it.k === 'plan' && HEARTHS[it.q]) ? it.sy : 1);
// The room's own floor, for stairs made of the same: { mat, size: of its pattern, in metres }
const floorLook = (ship) => { const f = ship?.floor, own = f && [].concat(f.material)[0], mat = own && (own.visible ? own : [].concat(f.userData.base || own)[0]); return mat?.isMaterial ? { mat, size: /true|pic/.test(f.userData.measured || '') ? 1 : f.userData.tile || 2 } : null; };
// in a cave, rock that grew there is the same rock as its walls, unless it has a colour of its own
// how a stair railing chosen like a fence looks, by what each part of it is made of
const FX_TONE = { iron: 'iron', stone: 'smooth', cap: 'smooth', outside: 'smooth', brick: 'smooth', rubble: 'rough', fitted: 'rough', chevron: 'rough', adobe: 'rough', glazed: 'smooth', plinthstone: 'smooth', leaf: 'foliage', rope: 'straw', bark: 'wood', cane: 'wood', gate: 'wood', wood: 'wood', steel: 'gunmetal', lumen: 'lumen', alarm: 'alarm', field: 'holo', pane: 'glass', hazard: 'hazard', dark: 'carbon' };
// a wall as a railing has the stones or bricks of that wall; one like the building's own is as the walls of the room they lead to
const FX_WALL = { rubble: 'blocks', brick: 'bricks', fitted: 'fitted', chevron: 'chevron', adobe: 'adobe' }, FX_OUTER = { ...FX_WALL, stone: 'blocks', concrete: 'concrete', stucco: 'stucco', plaster: 'plaster', planks: 'boards', logs: 'boards', rock: 'rock', painted: 'banded', starred: 'zellige' };
const wallOf = (part, it) => { const m = part.startsWith('fx~') && part.slice(3); return !m ? null : m !== 'outside' ? (FX_WALL[m] ? { f: FX_WALL[m] } : null) : it.rl?.outer ? (FX_OUTER[it.rl.outer] ? { f: FX_OUTER[it.rl.outer] } : null) : it.like?.lining ? { f: it.like.lining.f, c: it.rl?.color ? undefined : it.like.lining.c } : null; };
const caveOf = (it, room) => (PLAN[it.q]?.grown && !it.c && room?.rockMat) || null;
const ofFloor = (part, it) => part !== 'string' && planPart(part, it) === 'main' || part === 'pitstone' || part === 'pitlight'; // what is made of it: the steps, not the railings
// What reaches the ceiling (a chimney, a pillar, rock) is as high as the ceiling is there: a floorplan's room knows
// (top, or high where it is flat), in any other it is found by looking up (over)
const REACHES = new Set(['pillar', 'pillar_square', 'mast', 'funnel', 'grabpole', 'periscope']), reaches = (it) => !!HEARTHS[it.q] || !!PLAN[it.q]?.rises || REACHES.has(it.q) || /^col_/.test(it.q);
const roomAt = (it, room) => {
  if (it.k !== 'plan' || room.open || !it.p || !reaches(it)) return room; const [x, y, z] = it.p;
  if (PLAN[it.q].rises && room.top) return { high: Math.max(1, Math.ceil((room.top(x, z) - y) * 5) / 5), open: false };
  const s = it.s || 1, c = Math.cos(it.r || 0), n = Math.sin(it.r || 0), w = it.w * s * 0.3, d = it.d * s * 0.25, at = [[0, 0], [-w, 0], [w, 0], [0, d], [-w, d], [w, d]].map(([a, b]) => [x + a * c + b * n, z + b * c - a * n]);
  const top = room.top ? Math.max(...at.map(([a, b]) => room.top(a, b))) : room.high || room.over?.(at, y, it.w * s); if (!top) return room;
  return { high: Math.max(1, room.top || !room.high ? Math.ceil((top - y) * 20) / 20 : top - y), open: false };
};
// the trees that are bare in winter
const PLAIN_TREE = /^(tree|fruit_tree|willow)$/, losesLeaves = (q) => PLAIN_TREE.test(q) || (q.startsWith('t_') && sheds(q.slice(2))), barkOf = (q) => (PLAIN_TREE.test(q) ? 'bark' : `${q}_bark`);
function planParts(it, room, F) {
  const like = it.like, key = madeKey(it, room) + (F ? `|${F.size}` : '') + (like ? `|${like.own ? 'own' : like.tread.f} ${like.lining.f} ${like.frame.f || ''} ${like.side.f || ''} ${like.carving.f || ''} ${like.rail.f || ''}` : '');
  if (!measured.has(key)) { if (measured.size > 260) measured.clear(); const b = finely(Builder, (x) => makePlan(x, it, room), FURNITURE), falls = room.open && losesLeaves(it.q) && shedding(b, { bark: barkOf(it.q), also: ['fruit'] }); const tiles = {}; for (const n of Object.keys(b.parts)) { const as = wallOf(n, it) || themedPart(like, n), size = n === 'fx~rubble' ? 0.9 : F && ofFloor(n, it) ? F.size : as ? (as.f ? finishOf(as.f)[2] : TILE[as.tone]) : TILE[planTone(n, it)]; if (size) tiles[n] = size; } measured.set(key, b.build({}, tiles).children.map((m) => { m.material.dispose(); if (falls) falls(m.name, m.geometry); return { part: m.name, geo: m.geometry }; })); }
  return measured.get(key);
}
const leafy = (tone, q, part) => (tone === 'treeleaf' ? growsAs(q.slice(2)) : tone === 'foliage' || tone === 'leaf' ? (PLAIN_TREE.test(q) ? WHAT.SHED : WHAT.EVER) : losesLeaves(q) && part === barkOf(q) ? WHAT.WOOD : undefined); // what kind of leaves they are, for the seasons, or the wood of a tree that will be bare
export function buildPlan(it, room, tones, paints) {
  const like = room.stairTheme?.(it) || null; if (like) it = { ...it, like, rl: it.rl || usualRail(it.q, like) };
  const g = new THREE.Group(), all = planTones(tones), F = it.fl ? floorLook(room) : null, cave = caveOf(it, room), hung = !room.open && COLUMN.test(it.q) && room.hung; room = roomAt(it, room); if (hung) room = { ...room, hung };
  for (const { part, geo } of planParts(it, room, F)) {
    const as = themedPart(like, part), tone = planTone(part, it), whose = planPart(part, it), own = whose === 'main' ? it.c : it.cs?.[whose], pit = part.startsWith('pit') || part === 'mask', fx = part.startsWith('fx~') && part.slice(3), wall = fx && wallOf(part, it);
    const m = new THREE.Mesh(geo, fx ? paints.get(wall ? `as:${wall.f}` : FX_TONE[fx] || 'wood', wall?.c || fenceHue(it.rl, fx, { up: true })) : F && ofFloor(part, it) ? F.mat : cave && part === 'main' ? cave : as ? paints.get(as.f ? `as:${as.f}` : as.tone, own || as.c, !!it.ul) : paints.get(tone, own || all[planHue(part, it)] || '#b8aa98', !!it.ul, PLAN[it.q].deep, room.open ? leafy(tone, it.q, part) : undefined)); m.name = part; if (pit) { m.renderOrder = part === 'mask' ? -2 : -3; m.userData.loose = true; }
    m.castShadow = !pit && !PALE.has(tone); m.receiveShadow = !pit && tone !== 'flame'; turning(m, part, PLAN[it.q]); if (tone === 'glass') m.position.y = 0.0012; g.add(m);
  }
  return g;
}
// Let go of a drawing's own copy; the shapes stay ready for the next one.
export const freeShapes = () => [...shapes.values(), ...measured.values()].forEach((l) => l.forEach((x) => x.geo.dispose()));
export function buildPiece(k, it, tones, paints) {
  if (k === 'banner' && it.src) k = 'banner_bare'; const P = pieceOf(k), g = new THREE.Group();
  for (const { part, geo } of partsOf(k)) {
    const n = part.replace(/^(turn|spin):/, ''), whose = P.also?.[n] || n, tone = n === 'main' ? P.main : n === 'second' ? P.second : n, own = whose === 'main' ? it.c : whose === 'second' ? it.d : it.cs?.[n]; // (also: what shares a paintable part's colour)
    const m = new THREE.Mesh(geo, paints.get(P.shade && n === 'second' ? 'shade' : tone, own || tones[whose !== n ? P[whose] : tone === 'haze' ? 'glow' : tone] || '#b8aa98', !!it.ul, P.deep)); m.name = part; m.castShadow = !PALE.has(tone) && tone !== 'bloom' && tone !== 'haze'; m.receiveShadow = m.castShadow; turning(m, part, P); if (tone === 'glass') m.position.y = 0.0012; g.add(m);
  }
  return g;
}

// what has fields for its colours in the panel already
const ALL = [], TOLD = { picture: ALL, label: ALL, case: ALL, [PERSON]: ALL, [CREATURE]: ALL, [MAP_TABLE]: ['wood', 'metal', 'glow'] };

export function createDecor({ room, theme, look = theme, scope = 'world' }) {
  const { ship } = room, kit = ship.furniture, switches = createSwitches(), donors = createDonors({ ship, home: `${theme}/${look}`, scope, switches }), root = new THREE.Group(), paints = createPaints(), nodes = new Map(), extra = new Set(); root.name = 'decor'; ship.group.add(root);
  const edge = new THREE.LineBasicMaterial({ color: '#ffd24a', depthTest: false, transparent: true }), unseen = new THREE.MeshBasicMaterial({ visible: false }), cube = new THREE.BoxGeometry(1, 1, 1), cubeEdges = new THREE.EdgesGeometry(cube);
  let items = [], away = [], stray = [], design = null, tones = {}, lamps = null, chosen = null, over = null, solid = null, dead = false, listener = {}, roles = new Set(), papers = new Map(), linked = [], halo = null, pane = null;

  // ── the room's own furniture ──
  const mine = (it) => kit?.all.get(it.i.slice(4)), good = (it) => it && Array.isArray(it.p) && (it.k === 'picture' || it.k === 'model' || it.k === 'case' || it.k === MAP_TABLE || (it.k === PERSON || it.k === CREATURE ? !!it.who : it.k === 'plan' ? hasPlan(it.q) && it.w > 0 && it.d > 0 : it.k === 'room' ? !!lentPiece(it.from, it.q) : !!pieceOf(it.k)));
  // everything in the room: what was put in, then what it came with, as it is now
  const whole = (list) => { const all = Array.isArray(list) ? list.filter(Boolean) : [], changed = new Map(all.filter(isOwn).map((x) => [x.i, x])); return [...all.filter((x) => !isOwn(x) && good(x)), ...[...(kit?.all.values() || [])].filter((f) => f.ready).map((f) => { const u = kit.usual(f), c = changed.get(u.i); return c ? { ...u, ...c } : u; })]; };
  // only what is different about a piece the room came with; null when nothing is
  const change = (it) => { const u = kit.usual(mine(it)), out = { i: it.i, k: 'own' }; if (it.off) out.off = true; if (it.p.some((n, j) => Math.abs(n - u.p[j]) > 0.002)) out.p = it.p; if (!same(it.r || 0, u.r)) out.r = it.r; if ((it.s || 1) !== 1) out.s = it.s; if ((it.sy || 1) !== 1) out.sy = it.sy; if (it.h) out.h = it.h; if (it.o !== undefined) out.o = it.o; if (it.ul !== undefined) out.ul = it.ul; return Object.keys(out).length > 2 ? out : null; };
  const toSaveWith = (to) => { const was = items; items = items.map((x) => (x.i === to.i ? to : x)); const list = toSave().map((x) => { if (x.ul !== undefined) return x; const { ul: _, ...rest } = x; return rest; }); items = was; return list; };
  const toSave = () => [...items.filter((x) => !isOwn(x)), ...[...items.filter(isOwn), ...away].map(change).filter(Boolean), ...stray];

  // ── building ──
  const own = (o) => { extra.add(o); return o; }, free = (o) => { if (extra.delete(o)) o.dispose(); };
  const picture = (it, g) => {
    const ar = it.ar || 1, w = ar >= 1 ? 0.8 : 0.8 * ar, h = ar >= 1 ? 0.8 / ar : 0.8, f = it.f || 'wood', b = new Builder(), deep = f === 'plain' ? 0.02 : f === 'pinned' ? 0.004 : 0.03;
    const rim = (t, d, z, bevel) => { for (const s of [-1, 1]) { b.box('rim', w + t * 2, t, d, { p: [0, s * (h / 2 + t / 2), z] }, bevel); b.box('rim', t, h + 0.002, d, { p: [s * (w / 2 + t / 2), 0, z] }, bevel); } };
    b.box('back', w, h, deep - 0.002, { p: [0, 0, (deep - 0.002) / 2] }, 0);
    if (f === 'wood') rim(0.06, 0.045, 0.0225, 0.01); if (f === 'thin') rim(0.014, 0.036, 0.018, 0.002); if (f === 'gold') { rim(0.05, 0.04, 0.02, 0.012); for (const s of [-1, 1]) { b.box('rim', w + 0.17, 0.045, 0.055, { p: [0, s * (h / 2 + 0.065), 0.0275] }, 0.016); b.box('rim', 0.045, h + 0.17, 0.055, { p: [s * (w / 2 + 0.065), 0, 0.0275] }, 0.016); for (const e of [-1, 1]) b.add('rim', new THREE.SphereGeometry(0.042, 14, 10), { p: [s * (w / 2 + 0.065), e * (h / 2 + 0.065), 0.05], s: [1, 1, 0.5] }); } }
    if (f === 'pinned') for (const s of [-1, 1]) b.add('pin', new THREE.SphereGeometry(0.012, 12, 8), { p: [s * (w / 2 - 0.03), h / 2 - 0.03, 0.01] }); if (f === 'glow') b.box('halo', w + 0.05, h + 0.05, 0.012, { p: [0, 0, 0.007] }, 0);
    const paint = { rim: f === 'gold' ? paints.get('gold', it.c || tones.gold) : f === 'thin' ? paints.get('metal', it.c || tones.metal) : paints.get('wood', it.c || tones.wood), back: paints.get('paper', tones.paper), pin: paints.get('accent', it.c || tones.accent), halo: paints.get('glow', it.c || tones.glow) };
    const made = b.build(paint); made.children.forEach((m) => { own(m.geometry); m.castShadow = m.name !== 'halo'; m.receiveShadow = m.castShadow; }); g.add(...[...made.children]);
    const face = own(new THREE.MeshStandardMaterial({ color: '#fff', roughness: 0.7 })), plane = new THREE.Mesh(own(new THREE.PlaneGeometry(w, h)), face); plane.position.z = deep; plane.receiveShadow = true; g.add(plane); face.visible = false;
    const show = (t) => { face.map = t; face.visible = true; face.needsUpdate = true; };
    const had = faces.get(it.src); if (had?.tex) show(had.tex); else faceOf(it.src).then(({ tex }) => { if (dead || !g.parent) return; if (tex) show(tex); else { g.userData.failed = 'This picture could not be loaded. It may have been deleted.'; listener.status?.(); } });
    const pad = { wood: 0.12, gold: 0.18, thin: 0.03, glow: 0.05 }[f] || 0; return new THREE.Box3(V(-w / 2 - pad / 2, -h / 2 - pad / 2, 0), V(w / 2 + pad / 2, h / 2 + pad / 2, 0.06));
  };
  const faces = new Map();
  const faceOf = (src) => {
    if (!faces.has(src)) { const e = {}; faces.set(src, e); e.p = new Promise((done) => { const img = new Image(); img.crossOrigin = 'anonymous'; img.onerror = () => { faces.delete(src); done({ bad: true }); };
      img.onload = () => { const k = Math.min(1, 1024 / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k)); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); e.tex = new THREE.CanvasTexture(c); e.tex.colorSpace = THREE.SRGBColorSpace; e.tex.anisotropy = 8; done(e); }; img.src = src; }); }
    return faces.get(src).p;
  };
  // the person's own picture on a banner; over: the hanging of another room it goes on top of
  const print = (it, g, over, { tones, own } = now()) => {
    if (!it.src || !isBanner(it)) return; let m = null; const mat = own(printPaint()), at = over && sheetIn(over);
    if (over) { if (!at) return; m = new THREE.Mesh(at.geo, mat); m.applyMatrix4(at.matrix.multiply(new THREE.Matrix4().makeTranslation(0, 0, 0.004))); m.receiveShadow = true; g.add(m); } else g.traverse((o) => { if (o.name === 'print') m = o; }); if (!m) return;
    m.material = mat; m.castShadow = false; faceOf(it.src).then(({ tex }) => { if (dead || !g.parent) return; if (!tex) { g.userData.failed = 'This picture could not be loaded. It may have been deleted.'; listener.status?.(); return; } wear(mat, own(clothOf(tex.image, shapeOf(m.geometry), it.bf, over ? it.c || tones.fabric : null))); });
  };
  // words written with tubes of light: bright in the middle, with a glow about them; grey when it is put out
  const now = () => ({ design, tones, own }); // (as this room has them)
  const inLight = (it, g, P, { design, tones, own } = now()) => {
    const [w, h] = P.size, s = sheet(w, h, 1024), x = s.c.getContext('2d'), W = s.c.width, H = s.c.height, c = new THREE.Color(it.d || tones[P.second]), css = `#${c.getHexString()}`, core = `#${c.clone().lerp(new THREE.Color('#fff'), 0.72).getHexString()}`;
    x.clearRect(0, 0, W, H); x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; const { fs, lines } = fitWords(x, (it.t || P.say || 'Your words').trim(), W * 0.86, H * 0.74, it.ft || design.font_title), each = (draw) => lines.forEach((l, i) => draw(l, W / 2, H * 0.53 + (i - (lines.length - 1) / 2) * fs * 1.2));
    if (it.ul) { x.fillStyle = '#7b838c'; each((l, X, Y) => x.fillText(l, X, Y, W * 0.9)); } else { x.fillStyle = x.strokeStyle = css; x.shadowColor = css; x.lineWidth = fs * 0.035; for (const k of [0.34, 0.12]) { x.shadowBlur = fs * k; each((l, X, Y) => x.fillText(l, X, Y, W * 0.9)); } x.shadowBlur = 0; each((l, X, Y) => x.strokeText(l, X, Y, W * 0.9)); x.fillStyle = core; each((l, X, Y) => x.fillText(l, X, Y, W * 0.9)); }
    s.tex.needsUpdate = true; const mat = own(new THREE.MeshBasicMaterial({ map: own(s.tex), transparent: true, depthWrite: false })); if (!it.ul) mat.color.setScalar(1.5);
    for (const f of P.faces || [{ p: [0, 0, P.z || 0.037], r: [0, 0, 0] }]) { const m = new THREE.Mesh(own(new THREE.PlaneGeometry(w, h).applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...f.r)).setPosition(...f.p))), mat); m.renderOrder = 2; g.add(m); }
  };
  const words = (it, g, P, { design, tones, own } = now()) => {
    if (P.neon) { inLight(it, g, P, { design, tones, own }); return; } const [w, h] = P.size, s = sheet(w, h, 1024), x = s.c.getContext('2d'), W = s.c.width, H = s.c.height, text = (it.t || P.say || 'Your words').trim(), base = new THREE.Color(P.on === 'second' ? it.d || tones[P.second] : it.c || tones[P.main]), pale = 0.2126 * base.r + 0.7152 * base.g + 0.0722 * base.b < 0.25, f = it.ft || design.font_title;
    x.clearRect(0, 0, W, H); x.fillStyle = pale ? tones.paper : tones.ink;
    if (P.words === 'lines') { // written across as many lines as it takes
      x.textAlign = 'center'; x.textBaseline = 'middle'; const { fs, lines } = fitWords(x, text, W * 0.86, H * 0.76, f);
      lines.forEach((l, i) => x.fillText(l, W / 2, H * 0.53 + (i - (lines.length - 1) / 2) * fs * 1.2, W * 0.9)); s.tex.needsUpdate = true;
    } else { x.strokeStyle = x.fillStyle; x.globalAlpha = 0.6; x.lineWidth = 5; x.strokeRect(24, 24, W - 48, H - 48); x.globalAlpha = 1; x.textAlign = 'center'; x.textBaseline = 'middle'; let fs = H * 0.5; do { fs -= 4; x.font = `${hasBold(f) ? 700 : 400} ${fs}px ${f}`; } while (x.measureText(text).width > W * 0.86 && fs > 24); x.fillText(text, W / 2, H * 0.52); s.tex.needsUpdate = true; }
    const m = new THREE.Mesh(own(new THREE.PlaneGeometry(w, h)), own(new THREE.MeshStandardMaterial({ map: own(s.tex), transparent: true, roughness: 0.7 }))); m.position.z = P.z || 0.037; m.receiveShadow = true;
    if (P.faces) P.faces.forEach((f) => { const o = new THREE.Mesh(own(new THREE.PlaneGeometry(w, h).applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...f.r)).setPosition(...f.p))), m.material); o.receiveShadow = true; g.add(o); }); else g.add(m);
  };
  const sized = ({ object, maxDim }, it, own) => { // a model of their own, one metre across, standing on the floor
    const o = cloneModel(object), k = 1 / maxDim; o.scale.setScalar(k); o.updateMatrixWorld(true); const box = new THREE.Box3().setFromObject(o); o.position.y -= box.min.y; box.translate(V(0, -box.min.y, 0));
    o.traverse((m) => { if (!m.isMesh) return; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; if (it.c) { m.material = [].concat(m.material).map((q) => { const c = own(q.clone()); c.color?.set(it.c); return c; }); if (m.material.length === 1) [m.material] = m.material; } }); return { o, box };
  };
  const model = (it, g, done) => {
    loadCharacterMesh({ id: it.m, file_uri: it.src, format: it.fmt || 'glb' }).then((made) => {
      if (dead || !g.parent) return; const { o, box } = sized(made, it, own); g.add(o); done(box); room.shadows(); room.surfaces?.fresh(); listener.status?.();
    }).catch((err) => { console.warn('decor model not loaded', err); g.userData.failed = /draco|meshopt/i.test(err?.message || '') ? 'This model was saved with compression the app can’t read. Export it again with compression turned off.' : 'This model could not be loaded. A single .glb file works best.'; if (!dead && g.parent) done(new THREE.Box3(V(-0.2, 0, -0.2), V(0.2, 0.4, 0.2))); listener.status?.(); });
    return new THREE.Box3(V(-0.3, 0, -0.3), V(0.3, 0.6, 0.3));
  };
  // a document's title on its pages
  const docOf = (it) => (it.o?.startsWith?.('d:') ? papers.get(it.o.slice(2)) : null);
  const pages = (it, g, P, { design, tones, own } = now()) => { const doc = docOf(it); if (doc) for (const f of P.faces) { const cover = it.c || doc.color || tones[P.main], m = new THREE.Mesh(own(f.geo()), own(new THREE.MeshStandardMaterial({ map: own(drawDoc(f, doc, design, tones, cover).tex), transparent: true, roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }))); m.receiveShadow = true; g.add(m); } };
  // furniture from another room
  const lent = (it, g, n, done) => {
    const L = lentPiece(it.from, it.q), [w, h, d] = L.size;
    donors.get(it.from).then((e) => { if (dead || n.dropped) return; const t = e && donors.twin(e, it.q); if (!t) { g.userData.failed = 'This piece could not be made. Take it out and add it again.'; listener.status?.(); return; } n.twin = t; t.out = !!lampIn(t.group) && outNow(it); t.books.forEach((m) => { m.userData.decor = it.i; }); g.add(t.group); print(it, g, t.group); done(t.box.clone()); link(); shine(); room.shadows(); room.surfaces?.fresh(); listener.status?.(); }); // (its paint goes on, and its colours can be listed)
    return new THREE.Box3(V(-w / 2, L.put === 'hang' ? -h : L.put === 'wall' ? -h / 2 : 0, L.put === 'wall' ? 0 : -d / 2), V(w / 2, L.put === 'hang' ? 0 : L.put === 'wall' ? h / 2 : h, L.put === 'wall' ? d : d / 2));
  };
  const caseLook = (it) => JSON.stringify(['case', it.st, it.w, it.ht, it.n, it.c, it.d, it.bc, it.fin, it.be, it.lb, (it.bk || []).map((l) => (l || []).map((id) => { const d = papers.get(id); return d ? [id, d.title, d.color, d.title_color, d.kind, d.page_count, (d.body || '').length] : 0; })), tones, design.font_title, document.fonts?.check?.(`20px ${design.font_title}`)]);
  const tableLook = (it) => JSON.stringify([it.k, it.sh, it.st, it.w, it.dp, it.ht, it.c, it.d, it.pp, it.cn, it.lt, it.lc, it.or, sheetsOf(it), it.ft || design.font_title, document.fonts?.check?.(`20px ${it.ft || design.font_title}`), tones]), charts = new Map(); // the pictures of the maps on it
  const floorKey = () => { const F = floorLook(ship); return F ? `${F.mat.uuid} ${F.size}` : ''; }; let floorWas = floorKey();
  const outNow = (it) => isOut(it, design), lookOf = (it) => (isOwn(it) || it.k === 'room' ? lookIs(it) : `${lookIs(it)}${about(it).light && outNow(it) ? ' out' : ''}`), lookIs = (it) => (isOwn(it) ? 'own' : it.k === PERSON ? personLook(it) : it.k === CREATURE ? creatureLook(it) : it.k === 'case' ? caseLook(it) : it.k === MAP_TABLE ? tableLook(it) : it.k === 'room' ? `${it.from} ${it.q}${it.src && isBanner(it) ? ` ${it.src} ${it.bf || ''} ${it.c || tones.fabric}` : ''}` : it.k === 'plan' ? JSON.stringify([madeKey(it, roomAt(it, ship)), it.src, it.bf, it.c, it.cs, tones, it.fl ? floorKey() : 0, ship.stairTheme?.(it) || 0]) : JSON.stringify([it.k, it.c, it.d, it.cs, it.k === 'label' ? [it.mt, it.sh, it.w, it.ht, it.ls, it.nb] : 0, it.src, it.bf, it.f, it.m, it.t, it.ar, it.k === 'model' ? '' : [tones, it.t !== undefined || pieceOf(it.k)?.words ? [it.ft || design.font_title, document.fonts?.check?.(`20px ${it.ft || design.font_title}`)] : 0], pieceOf(it.k)?.doc ? [it.o, docOf(it)?.title, docOf(it)?.color, document.fonts?.check?.(`20px ${design.font_title}`)] : 0]));
  const make = (as) => {
    const it = about(as).light && !isOwn(as) && as.k !== 'room' ? { ...as, ul: outNow(as) ? 1 : 0 } : as;
    const f = isOwn(it) ? mine(it) : null, node = f ? f.node : new THREE.Group(), body = f ? f.inner : new THREE.Group(), hit = new THREE.Mesh(cube, unseen), lines = new THREE.LineSegments(cubeEdges, edge); node.add(...(f ? [] : [body]), hit, lines); lines.visible = false; lines.renderOrder = 9; if (!f) node.userData.item = it.i; hit.userData.decor = it.i; if (!f) root.add(node);
    const n = { node, body, hit, lines, box: null, look: lookOf(it), own: f, sy: stretchOf(it) }, fit = (raw) => { n.raw = raw; const box = raw.clone(); box.min.y *= n.sy; box.max.y *= n.sy; n.box = box; n.tree = null; const s = box.getSize(V(0, 0, 0)), c = box.getCenter(V(0, 0, 0)); for (const o of [hit, lines]) { o.position.copy(c); o.scale.set(Math.max(s.x, 0.05) + 0.01, Math.max(s.y, 0.02) + 0.01, Math.max(s.z, 0.02) + 0.01); } blocks(); if (nodes.get(it.i) === n) tether(n, itemOf(it.i)); };
    n.fit = fit; if (!f) { body.scale.y = n.sy; seated(body, putOf(it)); }
    if (f) fit(f.box.clone()); else if (it.k === 'room') fit(lent(it, body, n, fit)); else if (it.k === 'picture') fit(picture(it, body)); else if (it.k === 'model') fit(model(it, body, fit));
    else if (it.k === PERSON) {
      n.man = createPerson({ it, body, alive: () => !dead && !n.dropped, onFail: (why) => { body.userData.failed = why; listener.status?.(); }, onReady: (box) => { fit(box); if (nodes.get(it.i) !== n) return; room.shadows(); listener.status?.(); } }); fit(SPACE());
    }
    else if (it.k === CREATURE) {
      n.man = createBeast({ it, body, room, ways: { ground: (x, z) => ground(x, z), canStep, blocks: () => ship.decorBlocks || [] }, alive: () => !dead && !n.dropped, onFail: (why) => { body.userData.failed = why; listener.status?.(); }, onReady: (box) => { fit(box); if (nodes.get(it.i) !== n) return; room.shadows(); listener.status?.(); } }); fit(CREATURE_SPACE(it));
    }
    else if (it.k === 'case') { const c = buildCase(it, { tones, design, theme, paints, own, papers }); body.add(c.group); n.shelf = c.shelf; c.shelf.target.userData.decor = it.i; fit(c.box); }
    else if (it.k === MAP_TABLE) {
      const T = buildMapTable(it, { tones, paints, own, font: it.ft || design.font_title, textures: charts, alive: () => !dead && !n.dropped, onMaps: (sheets, lost) => { n.sheets = sheets; if (lost.length) body.userData.failed = lost.length === 1 ? 'One of its maps no longer exists. Take it off the table.' : 'Some of its maps no longer exist. Take them off the table.'; listener.status?.(); link(); if (charts.size > 12) { const used = new Set(); root.traverse((o) => { if (o.name === 'sheet') used.add(o.material.map); }); charts.forEach((t, k) => { if (!used.has(t)) { t.dispose(); charts.delete(k); } }); } room.shadows(); } });
      body.add(T.group); fit(T.box);
    }
    else if (it.k === 'label') { const l = buildLabel(it, { tones, own, font: it.ft || design.font_title }); body.add(...[...l.group.children]); fit(l.box); }
    else if (it.k === 'plan') { body.add(...buildPlan(it, ship, tones, paints).children); print(it, body); const box = new THREE.Box3(); body.children.forEach((m) => { if (m.userData.loose) return; m.geometry.boundingBox || m.geometry.computeBoundingBox(); box.union(m.geometry.boundingBox); }); const put = about(it).put; if (put === 'hang') box.max.y = Math.min(0.02, box.max.y); else if (put !== 'wall') box.min.y = Math.max(0, box.min.y); fit(box); ship.dress?.(body); }
    else { const P = pieceOf(it.k); for (const m of [...buildPiece(it.k, P.doc && !it.c && P.main === 'accent' ? { ...it, c: docOf(it)?.color } : it, tones, paints).children]) body.add(m); print(it, body); if (P.words) words(it, body, P); if (P.doc) pages(it, body, P); const box = new THREE.Box3(); body.children.forEach((m) => { m.geometry.boundingBox || m.geometry.computeBoundingBox(); box.union(m.geometry.boundingBox); }); fit(box); }
    n.round = f ? [] : body.children.filter((m) => m.userData.turn || m.userData.spin); return n;
  };
  // ── the rooms seen from here ── beyond.js draws them, but for what is fetched (borrowed furniture, models) and what needs the library (books, pages, words)
  const far = { root: new THREE.Group(), bits: new Set(), twins: [], kin: new Map(), fed: {}, key: '', go: 0 };
  const feed = (name, value) => { far.fed[name] = value; donors.feed(name, value); far.kin.forEach((d) => d.feed(name, value)); };
  const lenderFor = (d, t) => { // furniture is borrowed in the colours of the room it stands in; past a few kinds of those, in the colours of this one
    const k = JSON.stringify(t); if (k === JSON.stringify(tones)) return donors; if (far.kin.has(k)) return far.kin.get(k); if (far.kin.size > 1) return donors;
    const D = createDonors({ ship, home: `${theme}/${look}`, scope, switches }); D.setDesign(d, t); for (const [name, value] of Object.entries(far.fed)) D.feed(name, value); far.kin.set(k, D); return D;
  };
  const clearFar = () => { far.go++; far.twins.forEach((t) => t.free()); far.twins = []; far.root.clear(); far.bits.forEach((o) => o.dispose()); far.bits.clear(); };
  const fillFar = () => {
    const rest = ship.beyond?.rest; if (!rest?.length || !design || dead) return;
    const key = JSON.stringify([tones, [...papers.values()].map((p) => [p.id, p.title, p.color, p.title_color, p.kind, p.page_count]), rest.filter((x) => x.it.k === PERSON || x.it.k === CREATURE).map((x) => (x.it.k === PERSON ? personLook : creatureLook)(x.it))]); if (key === far.key) return; far.key = key; clearFar(); ship.beyond.group.add(far.root);
    const go = far.go, own = (o) => { far.bits.add(o); return o; }, mark = (g) => g.traverse((o) => { o.userData.world = true; }), fresh = () => { room.shadows(); };
    let folk = 0; for (const { it, m4, put, design: d, tones: t, out } of rest.slice(0, 160)) {
      const g = new THREE.Group(), body = seated(new THREE.Group(), put), L = { design: d, tones: t, own }, P = pieceOf(it.k); g.add(body); g.applyMatrix4(m4); far.root.add(g);
      try {
        if (it.k === 'room') { const D = lenderFor(d, t); D.get(it.from).then((e) => { if (dead || go !== far.go) return; const w = e && D.twin(e, it.q, true); if (!w) return; w.out = out && !!lampIn(w.group); far.twins.push(w); body.add(w.group); print(it, body, w.group, L); mark(body); fresh(); }); }
        else if (it.k === 'model') loadCharacterMesh({ id: it.m, file_uri: it.src, format: it.fmt || 'glb' }).then((made) => { if (dead || go !== far.go) return; body.add(sized(made, it, own).o); mark(body); fresh(); }).catch(() => {});
        else if (it.k === PERSON) { if (folk++ < 6) far.twins.push(farPerson(it, body, () => !dead && go === far.go, () => { mark(body); fresh(); })); }
        else if (it.k === CREATURE) { if (folk++ < 6) far.twins.push(farBeast(it, body, () => !dead && go === far.go, () => { mark(body); fresh(); })); }
        else if (it.k === 'case') { const c = buildCase(it, { tones: t, design: d, theme, paints, own, papers }); body.add(c.group); own(c.shelf); }
        else { if (P?.words) words(it, body, P, L); if (P?.doc) pages(it, body, P, L); }
      } catch (err) { console.error('A piece in another room could not be finished', it.k, it.q, err); }
      mark(g);
    }
    fresh();
  };
  const drop1 = (id) => { const n = nodes.get(id); if (!n) return; nodes.delete(id); n.dropped = true; untie(n); if (n.own) { n.node.remove(n.hit, n.lines); return; } n.twin?.free(); n.shelf?.dispose(); n.man?.drop(); root.remove(n.node); n.body.traverse((o) => { if (o.geometry) free(o.geometry); [].concat(o.material || []).forEach((m) => { if (m.map) free(m.map); free(m); }); }); };
  const stand = (n, it) => { const sy = stretchOf(it); if (sy !== n.sy) { n.sy = sy; if (!n.own) n.body.scale.y = sy; n.fit(n.raw); } if (n.own) kit.set(n.own.id, it); else { n.node.position.set(...it.p); n.node.rotation.y = it.r || 0; n.node.scale.setScalar(it.s || 1); n.node.updateMatrixWorld(true); n.man?.pose(it.ps, stilled, it); } tether(n, it); };
  let stilled = false, poser = null; // less movement
  // what is clicked, and what one walks up to, goes along with a creature that has left its place
  const follow = (n) => { const { x, y, z } = n.man.inner.position, key = `${x.toFixed(2)} ${y.toFixed(2)} ${z.toFixed(2)} ${n.man.inner.rotation.y.toFixed(1)}`; if (n.at === key) return; n.at = key; n.box = n.man.box(); n.tree = null; const s = n.box.getSize(V(0, 0, 0)); n.box.getCenter(n.hit.position); n.lines.position.copy(n.hit.position); n.hit.scale.copy(s); n.lines.scale.copy(s); };
  // on what they sit or lie, if it is still here
  const satOn = (it) => (it.k === PERSON && it.sat && itemOf(it.sat) ? it.sat : ''), rise = (it) => { const seat = itemOf(it.sat), up = risen(it); if (!seat) return up; const d = sizeOf(seat).z / 2 + 0.45, a = it.r || 0, p = V(it.p[0] + Math.sin(a) * d, it.p[1] + 0.3, it.p[2] + Math.cos(a) * d), g = below(p.x, p.y, p.z, solids(up)); return { ...up, p: [r3(p.x), r3(g ? g.y : it.p[1]), r3(p.z)] }; };
  // what a lowered piece hangs by, up to the ceiling above each place it is held at (which may slope)
  const untie = (n) => { if (!n.cords) return; n.node.remove(n.cords); n.cords.children.forEach((m) => m.geometry.dispose()); n.cords = null; n.tied = ''; };
  const tether = (n, it) => {
    if (!((it.h || 0) > 0.01) || putOf(it) !== 'hang' || !n.box) { untie(n); return; }
    const P = about(it), k = it.s || 1, by = hangingBy(it, P, isOwn(it) ? it.n || n.own?.name || '' : P.name || '', n.box), list = solids(it);
    const tops = by.at.map(([x, z]) => { const o = V(x, 0, z).applyMatrix4(n.node.matrixWorld), h = first(o, UP, it.h + 3, list); return Math.round(((h && h.d > 0.02 ? h.d : it.h) / k) * 100) / 100; }), key = JSON.stringify([tops, it.c, it.d, it.cs, tones]); if (n.tied === key) return;
    untie(n); n.tied = key; n.cords = new THREE.Group(); const hues = it.k === 'plan' ? planTones(tones) : tones; for (const { part, geo } of buildCords(by, tops)) { const tone = part === 'main' ? P.main || 'dark' : part === 'second' ? P.second || 'accent' : part, m = new THREE.Mesh(geo, (it.k === 'plan' && part === 'main' && caveOf(it, ship)) || paints.get(tone, (part === 'main' && it.c) || (part === 'second' && it.d) || (it.k !== 'plan' && it.cs?.[part]) || hues[tone] || '#b8aa98')); m.castShadow = m.receiveShadow = !['glow', 'light', 'flame'].includes(tone); n.cords.add(m); } n.node.add(n.cords); n.cords.updateMatrixWorld(true);
  };
  // ── raised floors ──
  const stages = () => items.filter(isStage), deckOf = (t) => stageShape(t.q, t.w, t.d, t.hi, t.st), under = (t, x, z) => { const a = t.r || 0, s = t.s || 1, dx = (x - t.p[0]) / s, dz = (z - t.p[2]) / s; return [dx * Math.cos(a) - dz * Math.sin(a), dx * Math.sin(a) + dz * Math.cos(a)]; };
  // how high the floor is at a point; but: something standing there, which is not to count itself or what is on it
  const ground = (x, z, but) => { let y = ship.floorAt?.(x, z) ?? 0; for (const t of stages()) { if (but && (t.i === but.i || t.p[1] > but.p[1] + 0.01)) continue; const h = stageHeight(deckOf(t), ...under(t, x, z)); if (h !== null) y = Math.max(y, t.p[1] + h * (t.s || 1)); } return y; };
  // can you walk from one point to the next? Not up a ledge, nor through a railing
  const canStep = (a, b) => { const all = stages(); if (!all.length) return true; if (ground(b.x, b.z) - ground(a.x, a.z) > CLIMB) return false; return !all.some((t) => t.ra && throughRail(deckOf(t), under(t, a.x, a.z), under(t, b.x, b.z))); };
  // furniture where a stage has been put stands on it
  const lifted = (id) => { const t = itemOf(id); if (!isStage(t)) return; const L = deckOf(t), top = t.p[1] + L.H * (t.s || 1), its = new Set([id, ...riders(t).map((x) => x.i)]); for (const { i } of [...items]) { const x = itemOf(i), put = putOf(x); if (its.has(i) || (put !== 'stand' && put !== 'flat') || Math.abs(x.p[1] - lift(x) - t.p[1]) > 0.06 || !onDeck(L, ...under(t, x.p[0], x.p[2])) || (isStage(x) && x.w * x.d * (x.s || 1) ** 2 >= t.w * t.d * (t.s || 1) ** 2)) continue; const up = riders(x), to = { ...x, p: [x.p[0], r3(top + lift(x) + (put === 'flat' ? 0.004 : 0)), x.p[2]] }; its.add(i); up.forEach((q) => its.add(q.i)); live(to); carry(x, to, up); } };
  const blocks = () => { ship.decorBlocks = items.flatMap((it) => {
    const n = nodes.get(it.i), solid = it.k === 'plan' ? about(it).solid : undefined; if (it.k === CREATURE) return n?.man?.there ? [n.man.block] : []; if (it.k === PERSON) return !n?.box || satOn(it) || (n.box.max.y - n.box.min.y) * (it.s || 1) < 0.35 ? [] : [{ x: it.p[0], z: it.p[2], r: 0.36 * (it.s || 1) }]; if (it.k === 'plan' && isPathed(it.q)) { const k = it.s || 1, c = Math.cos(it.r || 0), s = Math.sin(it.r || 0); return stairBlocks(it, (ship.high || 2.7) / k).map((q) => ({ x: it.p[0] + (q.x * c + q.z * s) * k, z: it.p[2] + (q.z * c - q.x * s) * k, r: q.r * k })); } if (!n?.box || solid === 0 || putOf(it) !== 'stand' || it.p[1] - (ship.floorAt || stages().length ? ground(it.p[0], it.p[2], it) : 0) > 0.5 || (n.own && (n.own.blocks.length || !change(it)?.p))) return [];
    const k = it.s || 1, s = n.box.getSize(V(0, 0, 0)).multiplyScalar(k); if (solid > 0) return [{ x: it.p[0], z: it.p[2], r: solid * k + 0.2 }]; if (solid !== true && (s.y < 0.35 || Math.max(s.x, s.z) < 0.25)) return [];
    const long = Math.max(s.x, s.z) / Math.max(0.1, Math.min(s.x, s.z)); if ((it.k === 'plan' || it.k === MAP_TABLE) && (long > 1.3 || Math.max(s.x, s.z) > 1.5)) { const c = n.box.getCenter(V(0, 0, 0)).setY(0).multiplyScalar(k).applyAxisAngle(UP, it.r || 0); return [{ x: it.p[0] + c.x, z: it.p[2] + c.z, w: s.x / 2 + 0.2, d: s.z / 2 + 0.2, a: it.r || 0 }]; }
    return [{ x: it.p[0], z: it.p[2], r: Math.min(0.9, Math.max(s.x, s.z) / 2 + 0.12) }]; }); };
  // the colour of the light of a piece that glows (crystals, potions), as it is painted
  const tintOf = (it, P) => (P.tint === 'main' ? it.c : it.k === 'plan' ? it.cs?.[P.tint] : it.d) || (it.k === 'plan' ? planTones(tones) : tones)[P[P.tint] || P.tint];
  const shine = () => { // every lamp gives light, from where it is; with very many, those side by side do so together
    const real = !!ship.lampsAre, white = new THREE.Color('#fff'), k0 = Number(design?.bright) || 1; // real: a room with no light but what its lamps give
    let lit = items.filter((it) => about(it).light && nodes.has(it.i) && !outNow(it)).map((it) => { const P = about(it), [x, y, z, k] = P.light; return { p: V(x, y * (it.sy || 1), z).applyMatrix4(nodes.get(it.i).node.matrixWorld), k: k * Math.min(2.5, it.s || 1), c: new THREE.Color(P.tint ? tintOf(it, P) : P.main === 'glow' ? it.c || tones.glow : (it.k !== 'plan' && (it.cs?.flame || it.cs?.light || it.cs?.glow)) || tones.light).lerp(white, 0.2) }; });
    const glows = [...nodes.values()].flatMap((n) => n.twin?.lights || []).sort((a, b) => b.distance - a.distance); if (room.dim) { glows.forEach((l) => { l.userData.on = l.visible = false; }); return; } /* (out on the map lamps glow, but light nothing else: there are far too many things to light) */ glows.forEach((l, i) => { l.userData.on = i < 3; l.visible = i < 3; });
    const dark = new Set([...nodes.values()].filter((n) => n.twin?.out).flatMap((n) => n.twin.lights)), warm = glows.slice(0, 3).filter((l) => !dark.has(l)).length;
    if (real) { const all = lit.reduce((n, l) => n + l.k, 0) + warm * 2.4, c = new THREE.Color(0, 0, 0); lit.forEach((l) => c.add(l.c.clone().multiplyScalar(l.k / (all || 1)))); if (warm) c.add(new THREE.Color(tones.light).multiplyScalar((warm * 2.4) / all)); ship.lampsAre(all, c); }
    if (ship.lampsBeyond) lit.push(...ship.lampsBeyond.map((l) => ({ p: V(...l.p), k: l.k, c: new THREE.Color(l.c).lerp(white, 0.2) })));
    while (lit.length > LIGHTS) { let best = [0, 1, Infinity]; for (let i = 0; i < lit.length; i++) for (let j = 0; j < i; j++) { const d = lit[i].p.distanceToSquared(lit[j].p) * Math.min(lit[i].k, lit[j].k); if (d < best[2]) best = [j, i, d]; } const [a, b] = [lit[best[0]], lit[best[1]]], t = b.k / (a.k + b.k); lit = lit.filter((l) => l !== a && l !== b); lit.push({ p: a.p.clone().lerp(b.p, t), k: a.k + b.k, c: a.c.clone().lerp(b.c, t) }); }
    if (!lamps && lit.length) { lamps = Array.from({ length: LIGHTS }, () => { const l = new THREE.PointLight('#fff', 0, 6, real ? 1.5 : 1.7); root.add(l); return l; }); }
    lamps?.forEach((l, i) => { const s = lit[i]; if (!s) { l.intensity = 0; return; } l.position.copy(s.p); l.color.copy(s.c); l.intensity = s.k * (real ? 2.9 : 1.1) * k0; if (real) l.distance = Math.min(18, 6 + s.k * 2.2); });
  };
  // ── putting lamps out ── see lampSwitch.js
  const lampOf = (it) => { // → null, or { on, click: pointing at it is enough to turn it on or off, as it opens nothing }
    if (!it) return null; const n = nodes.get(it.i), f = isOwn(it) ? mine(it) : null; if (!f && it.k !== 'room') return about(it).light ? { on: !outNow(it), click: !linkOf(it) } : null;
    if (n && n.lamp === undefined && (f || n.twin)) n.lamp = lampIn(f ? f.inner : n.twin.group); return n?.lamp ? { on: !outNow(it), click: n.lamp.point && !linkOf(it) && !f?.places.length && !(n.twin?.books.length) } : null;
  };
  const switchAll = () => {
    let all = 0, on = 0; for (const it of items) { const n = nodes.get(it.i), out = outNow(it); if (!(n?.twin || n?.own) || !lampOf(it)) continue; if (n.twin) { n.twin.out = out; switches.piece(n.twin.group, out); } else { switches.piece(n.own.inner, out); all++; if (!out) on++; } }
    if (kit) switches.room(ship.group, root, !!design?.lamps_off, all ? on / all : 1);
  };
  const mark = () => nodes.forEach((n, id) => { n.lines.visible = id === chosen || id === over; }), itemOf = (id) => items.find((x) => x.i === id);

  // ── what it opens ──
  // → { role } a section of the library, { doc } a document ('' when none has been chosen yet), or null
  let sails = false; const isBoat = (q) => AFLOAT.has(q) && q !== 'sea_buoy'; // sails: the boats here can be gone aboard
  const linkOf = (it) => {
    if (it.k === MAP_TABLE) return { table: sheetsOf(it) }; if (it.k === PERSON && it.o === undefined) return cardOf(it)?.world_id ? { person: cardOf(it) } : null; if (it.k === CREATURE && it.o === undefined) return speciesOf(it)?.world_id ? { person: speciesOf(it) } : null;
    if (it.o === undefined && (it.lo || it.go || (sails && it.k === 'plan' && isBoat(it.q)))) return { special: true }; // its lore card, or where the stairs go
    const o = it.o ?? usualLink(it, scope); if (!o || o === 'none' || (isOwn(it) && it.o === undefined)) return null;
    if (o === 'doc') return roles.has('documents') ? { doc: '' } : null; if (o.startsWith('m:')) return { map: o.slice(2) }; if (o.startsWith('d:')) return roles.has('documents') ? { doc: o.slice(2), lost: !papers.has(o.slice(2)) } : null; return roles.has(o) ? { role: o } : null;
  };
  // what can be pointed at, kept up to date with the furniture
  const link = () => { linked = items.filter((it) => nodes.has(it.i) && (it.k === 'case' || linkOf(it) || lampOf(it)?.click)).flatMap((it) => { const n = nodes.get(it.i); return it.k === 'case' ? (n.shelf ? [n.shelf.target] : []) : it.q === WINDING ? n.body.children.filter((m) => !m.userData.loose).map((m) => { m.userData.decor = it.i; return m; }) : [n.hit, ...(n.twin?.books || []), ...(n.sheets || [])]; }); }; // a bookcase of your own: its books open
  // a piece of the room's that opens something else says so
  const write = () => { if (!kit) return; let changed = false; for (const it of [...items, ...away]) { if (!isOwn(it)) continue; const f = mine(it), l = it.o === undefined ? undefined : linkOf(it), s = l && (l.doc !== undefined ? papers.get(l.doc) : sections.get(l.role)), c = l === undefined ? undefined : s ? (l.doc !== undefined ? { id: s.id, title: s.title || 'Untitled', name: s.title || 'Untitled', stat: ' ', lines: [] } : s) : null; if (f.content !== c && JSON.stringify(f.content) !== JSON.stringify(c)) { f.content = c; changed = true; } } if (changed && content) ship.setContent(content); };
  let sections = new Map(), content = null;

  // ── finding a place ──
  const holds = (id) => { const it = itemOf(id), n = nodes.get(id); if (!it) return false; if (isOwn(it) || it.k === 'room') { const b = n?.box; return !!b && (putOf(it) === 'flat' || (putOf(it) === 'stand' && Math.max(b.max.x - b.min.x, b.max.z - b.min.z) > 0.35)); } return it.k === 'model' || it.k === 'case' || !!about(it).top; }; // pieces others can stand on
  // what a piece can be put on or against: the room's own shapes, and the pieces that hold others
  const solids = (it, ...but) => {
    if (!solid && ship.bodies) solid = createTree(ship.bodies); if (!solid) { const list = []; ship.group.traverse((o) => { for (let q = o; q; q = q.parent) if (q === root || !q.visible || (q.userData.piece && kit)) return; if (!o.isMesh || o === ship.floor || o.userData.station || o.userData.toggle || o.userData.world || o.userData.straw || (o.isInstancedMesh && o.count > 4000)) return; const m = [].concat(o.material)[0]; if (!m || !m.visible || m.isShaderMaterial || m.colorWrite === false || m.depthWrite === false || (m.transparent && m.opacity < 0.5)) return; list.push(o); }); if (ship.floor) list.push(ship.floor); solid = createTree(list); }
    return putOf(it) === 'wall' ? onGlass([]) : [...nodes].filter(([id]) => id !== it.i && !but.includes(id) && holds(id)).map(([, n]) => n);
  };
  // Panes of glass: other things pass them by, but what hangs on a wall can be stuck to them.
  const GLASS = /(^|\|)(glass|pane\d*|tint\d*|art|rose)$/, onGlass = (list) => { list.glass = true; return list; }; let panes = null;
  const paneAt = (o, dir, far) => {
    if (!panes) { const list = []; ship.group.traverse((m) => { if (!m.isMesh || m.isInstancedMesh || !GLASS.test(m.name) || [].concat(m.material)[0]?.isShaderMaterial) return; for (let q = m; q; q = q.parent) if (q === root || !q.visible) return; list.push(m); }); panes = createTree(list); }
    const h = panes.cast(o, dir, far); if (!h || Math.abs(h.n.y) > 0.72) return h && null;
    const side = V(h.n.z, 0, -h.n.x).normalize(), back = h.n.clone().negate(), flat = [[0.07, 0], [-0.07, 0], [0, 0.07], [0, -0.07]].filter(([a, b]) => { const q = panes.cast(h.p.clone().addScaledVector(h.n, 0.1).addScaledVector(side, a).add(V(0, b, 0)), back, 0.2); return q && Math.abs(q.d - 0.1) < 0.012; }).length;
    return flat >= 2 ? { ...h, pane: true } : null; // (a vase or a lamp is no window)
  };
  const treeOf = (n) => { if (!n.tree && n.man) { n.man.stick.updateWorldMatrix(true, false); n.tree = createTree(n.man.stick.geometry.attributes.position ? [n.man.stick] : [], n.node); } if (!n.tree) { const list = []; n.body.traverse((o) => { if (o.isMesh && !o.userData.loose && !(o.isInstancedMesh && o.count > 4000) && [].concat(o.material)[0]?.depthWrite !== false && o.material.visible !== false) { for (let q = o; q && q !== n.body; q = q.parent) if (!q.visible) return; list.push(o); } }); n.tree = createTree(list, n.node); } return n.tree; };
  const inv = new THREE.Matrix4(), O = V(0, 0, 0), D = V(0, 0, 0), aim = new THREE.Ray(), roomy = new THREE.Box3(), meet = V(0, 0, 0);
  // where a line meets a piece
  const touch = (n, o, dir, far) => { const k = n.node.scale.x; inv.copy(n.node.matrixWorld).invert(); aim.set(O.copy(o).applyMatrix4(inv), D.copy(dir).transformDirection(inv)); roomy.copy(n.box).expandByScalar(0.03); if (!roomy.containsPoint(O) && (!aim.intersectBox(roomy, meet) || meet.distanceTo(O) > far / k)) return null; const h = treeOf(n).cast(O, D, far / k); return h && { d: h.d * k, p: h.p.applyMatrix4(n.node.matrixWorld), n: h.n.transformDirection(n.node.matrixWorld) }; };
  const first = (o, dir, far, list) => { let h = solid.cast(o, dir, far); for (const n of list) { const q = touch(n, o, dir, h ? h.d : far); if (q) { h = q; h.by = n; } } return (list.glass && paneAt(o, dir, h ? h.d : far)) || h; };
  const below = (x, y, z, list) => { let from = y; for (let i = 0; i < 6; i++) { const h = first(V(x, from, z), V(0, -1, 0), 8, list); if (!h) return null; if (h.n.y > 0.55) return h.p; from = h.p.y - 0.01; } return null; };
  const sizeOf = (it) => { const n = nodes.get(it.i), b = n?.box; return b ? b.getSize(V(0, 0, 0)).multiplyScalar(it.s || 1) : V(0.4, 0.4, 0.4); };
  // How high the ceiling is over some places, in a room that doesn't say: past beams and mouldings, but not through a gap in it
  const heights = new Map(); let lids = null; // and glass counts
  const over1 = (at, y, wide) => {
    const key = [...at[0], ...at[5], y].map((n) => Math.round(n * 50)).join(); if (heights.has(key)) return heights.get(key); if (!solid) { ship.group.updateMatrixWorld(true); solids({ i: '', k: 'plan', q: 'pillar' }); }
    if (!lids) { const list = []; ship.group.traverse((m) => { if (!m.isMesh || m.isInstancedMesh || !/(^|\|)(glass|pane|tint|art|rose|dome)\d*$/.test(m.name) || [].concat(m.material)[0]?.isShaderMaterial) return; for (let q = m; q; q = q.parent) if (q === root || !q.visible) return; list.push(m); }); lids = createTree(list); }
    const all = at.map(([x, z]) => { const o = V(x, y + 1.2, z), h = solid.cast(o, UP, 40); return lids.cast(o, UP, h ? h.d : 40) || h; }).filter((h) => h && h.d > 0.3).map((h) => h.p.y).sort((a, b) => a - b), h = all.length > 2 ? Math.min(all[all.length - 1], all[all.length >> 1] + Math.max(0.6, wide * 0.8)) : 0;
    if (heights.size > 400) heights.clear(); heights.set(key, h); return h;
  };
  if (!ship.high && !ship.open) ship.over = over1;
  // against a wall: flat to it, clear of its bumps
  const onWall = (p, n, it, list) => {
    const s = sizeOf(it), face = V(n.x, 0, n.z).normalize(), side = V(0, 1, 0).cross(face), probe = (u, v) => { const o = p.clone().addScaledVector(face, 0.5).addScaledVector(side, u).add(V(0, v, 0)), h = first(o, face.clone().negate(), 1.3, list); return h ? 0.5 - h.d : null; };
    const u = Math.max(0.06, s.x * 0.4), v = Math.max(0.06, s.y * 0.4), L = probe(-u, 0), R = probe(u, 0); if (L !== null && R !== null && Math.abs(L - R) < u * 1.2) { const a = Math.atan2(R - L, 2 * u); face.applyAxisAngle(UP, -a); side.applyAxisAngle(UP, -a); }
    // checked all over its back (thin mouldings and rails slip between a few points), so it hangs in front of them; closer still on a window, whose bars are thin
    const fine = list.glass && first(p.clone().addScaledVector(face, 0.1), face.clone().negate(), 0.2, list)?.pane, gaps = (l, usual, most) => Math.max(4, Math.min(most, Math.ceil(l / (fine ? 0.025 : usual))));
    let out = 0; const nu = gaps(s.x, 0.08, 40), nv = gaps(s.y, 0.04, 40); for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const h = probe((i / nu - 0.5) * s.x * 0.96, (j / nv - 0.5) * s.y * 0.96); if (h !== null && h < 0.3) out = Math.max(out, h); }
    return { p: p.clone().addScaledVector(face, out + 0.003), r: Math.atan2(face.x, face.z) };
  };
  const clear = (p, it, list) => { // pushed out of walls
    const s = sizeOf(it), r = Math.min(s.x, s.z) / 2, y = p.y + Math.min(1.2, Math.max(0.06, s.y * 0.4)); for (let pass = 0; pass < 2; pass++) for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, d = V(Math.cos(a), 0, Math.sin(a)), h = first(V(p.x, y, p.z), d, r, list); if (h && Math.abs(h.n.y) < 0.5) p.addScaledVector(d, h.d - r - 0.004); } return p;
  };
  // ── out of the walls ──
  // A piece from above, about its middle, as it is turned; none for what hangs on walls or may be in them
  const outline = (it) => {
    if (it.k === PERSON) { if (satOn(it)) return null; const e = 0.2 * (it.s || 1); return [turned([[-e, -e * 0.7], [e, -e * 0.7], [e, e * 0.7], [-e, e * 0.7]], -(it.r || 0))]; } // (arms and all may touch a wall: someone can lean on it)
    const b = nodes.get(it.i)?.box; if (!b || putOf(it) === 'wall' || it.q === WINDING || (it.k === 'plan' && mayCross(it.q))) return null; const s = it.s || 1, r = -(it.r || 0); if (it.k === 'plan' && isPathed(it.q)) return outlineOf(it.q, it.w * s, it.d * s, it).map((q) => turned(q, r));
    const now = it.k === 'plan' && itemOf(it.i), sx = now ? (s * it.w) / now.w : s, sz = now ? (s * it.d) / now.d : s; // (not made at its new size yet)
    const cx = ((b.min.x + b.max.x) / 2) * sx, cz = ((b.min.z + b.max.z) / 2) * sz; return outlineOf(it.k === 'plan' ? it.q : '', (b.max.x - b.min.x) * sx, (b.max.z - b.min.z) * sz).map((q) => turned(q.map(([x, z]) => [x + cx, z + cz]), r));
  };
  const faces3 = () => ship.wallFaces?.() || null, clearNow = (it) => { const parts = outline(it), F = parts && faces3(); return !F || inWalls(it.p[0], it.p[2], parts, F, { bare: true }) < 0.04; };
  // The piece moved out of the walls, all of it and not just its middle. from: where it was, on the right side of them
  //   → { it, fits }: fits is false when there is no room for it there
  const fit = (it, from = it, list = null) => {
    const parts = outline(it), F = parts && faces3(); if (!parts || shelved(it)) return { it, fits: true }; let [x, y, z] = it.p, fits = true; const inn = ship.measured?.area;
    if (F) { const q = putClear(x, z, parts, F, { from: !inn || inn.inside(x, z) ? [x, z] : [from.p[0], from.p[2]] }); x = q.x; z = q.y; fits = q.fits; }
    if (fits && parts.length === 1 && putOf(it) !== 'flat') { // and past what stands out from them (mouldings, rock), or, in a room that isn't on a plan, the walls themselves: feeling for them from its middle
      if (!solid) { ship.group.updateMatrixWorld(true); solids(it); } const b = nodes.get(it.i).box;
      const feeler = (of, ring) => { // how far it is in a wall, and which way is out → (x, z, over: no less than this) => { deep, n } or null
        const k = (of.s || 1) * stretchOf(of), y0 = of.p[1] + b.min.y * k, h = Math.min(2.4, (b.max.y - b.min.y) * k), mx = ring.reduce((a, p) => a + p[0], 0) / ring.length, mz = ring.reduce((a, p) => a + p[1], 0) / ring.length, rim = [];
        ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length], n = Math.min(12, Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.2))); for (let j = 0; j < n; j++) rim.push([p[0] + ((q[0] - p[0]) * j) / n - mx, p[1] + ((q[1] - p[1]) * j) / n - mz]); });
        return (px, pz, over) => { let deep = over, n = null; for (const f of [0.2, 0.55, 0.9]) for (const [u, v] of rim) { const l = Math.hypot(u, v), d = V(u / l, 0, v / l), hit = solid.cast(V(px + mx, y0 + h * f, pz + mz), d, l); if (!hit || Math.abs(hit.n.y) > 0.5) continue; const w = V(hit.n.x, 0, hit.n.z).normalize(); if (w.dot(d) > 0) w.negate(); const in1 = -(w.x * d.x + w.z * d.z) * (l - hit.d); if (in1 > deep) { deep = in1; n = w; } } return n && { deep, n }; };
      }, feel = feeler(it, parts[0]);
      const old = !F && from !== it && outline(from), had = old ? 0.004 + (feeler(from, old[0])(from.p[0], from.p[2], 0)?.deep || 0) : 0.004; let left = 0; // (what was made to touch the wall, like a curtain, may go on doing so)
      for (let pass = 0; pass < (F ? 3 : 10); pass++) { const q = feel(x, z, had); left = q ? q.deep - had : 0; if (!q || (F && q.deep > 0.6)) break; x += q.n.x * (q.deep - had + 0.007); z += q.n.z * (q.deep - had + 0.007); } if (!F && left > 0.05) fits = false;
    }
    if (ship.floorAt && solid) { const o = V(it.p[0], y + 0.4, it.p[2]), d = V(x - o.x, 0, z - o.z), l = d.length(); if (l > 0.01 && solid.cast(o, d.normalize(), l)) return { it, fits: false }; } // (the walls of a house are thin from out here: not through one)
    if (Math.hypot(x - it.p[0], z - it.p[2]) < 0.0015) return { it, fits }; if (list && putOf(it) === 'stand') { const g = below(x, y - lift(it) + 0.12, z, list); if (g) y = g.y + lift({ ...it, p: [x, g.y + (it.h || 0), z] }); } return { it: { ...it, p: [r3(x), r3(y), r3(z)] }, fits };
  };
  // After a change (turned, bigger): out of the walls, or as much of the change as there is room for
  const within = (was, to, how) => {
    if (!Object.keys(to).some((k) => ['p', 'r', 's', 'w', 'd', 'mi'].includes(k) && JSON.stringify(to[k]) !== JSON.stringify(was[k]))) return to; const only = to.r !== was.r && ['s', 'w', 'd'].every((k) => to[k] === was[k]); let at = to;
    if (only && JSON.stringify(to.p) === JSON.stringify(was.p)) { if (spun?.id !== to.i || spun.how !== how || spun.last !== JSON.stringify(was.p)) spun = { id: to.i, how, p: was.p }; at = { ...to, p: spun.p }; } else spun = null; // turned a bit at a time: from where it was at first, so it doesn't creep away from the wall
    const f = fit(at, was); if (spun) spun.last = JSON.stringify(f.it.p); if (f.fits || !clearNow(was)) return f.it; if (only || to.r !== was.r || !['s', 'w', 'd'].some((k) => (to[k] || 1) > (was[k] || 1))) { listener.stopped?.('There isn’t room for that here: it would go through a wall.'); spun = null; return was; }
    let lo = 0, hi = 1, best = was; for (let i = 0; i < 7; i++) { const t = (lo + hi) / 2, one = { ...to }; for (const k of ['s', 'w', 'd']) if (to[k] !== was[k]) one[k] = r3((was[k] || 1) + ((to[k] || 1) - (was[k] || 1)) * t); const q = fit(one, was); if (q.fits) { lo = t; best = q.it; } else hi = t; } listener.stopped?.('That is as big as it can be here: any bigger and it would go through a wall.'); return best;
  };
  let spun = null;
  // furniture that belongs against a wall turns its back to the one it is near
  const backed = (it) => (isOwn(it) ? it.back : about(it).back);
  const snug = (p, it) => {
    if (!backed(it)) return null; const s = sizeOf(it), y = p.y + Math.min(1.5, Math.max(0.3, s.y * 0.5)); let best = null; for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2, h = solid.cast(V(p.x, y, p.z), V(Math.sin(a), 0, Math.cos(a)), s.z / 2 + 0.6); if (h && Math.abs(h.n.y) < 0.6 && (!best || h.d < best.d)) best = h; } if (!best) return null;
    const w = onWall(best.p, best.n, it, []), n = nodes.get(it.i), deep = -(n?.box.min.z ?? -s.z / 2) * (it.s || 1) + 0.01; return { p: V(w.p.x + Math.sin(w.r) * deep, p.y, w.p.z + Math.cos(w.r) * deep), r: w.r };
  };
  // ── on the documents bookcase, where the books make room ──
  const caseOf = () => { const it = items.find((x) => isOwn(x) && mine(x).shelf); return it ? { it, n: nodes.get(it.i), S: mine(it).shelf } : null; };
  const RI = new THREE.Matrix4(), RM = new THREE.Matrix4();
  const onRow = (c, i, x, it) => { const r = c.S.rows[i], s = sizeOf(it), k = c.n.node.scale.x, w = s.x / k, d = s.z / k; if (!r || s.y / k > r.h + 0.03 || w > r.w) return null; const m = RM.copy(c.n.body.matrixWorld).multiply(r.m), z = Math.max(-r.d + d / 2, -d / 2 - 0.012), p = V(Math.max(w / 2, Math.min(r.w - w / 2, x)), 0.001, Math.min(0.02, z)).applyMatrix4(m), f = V(0, 0, 1).transformDirection(m); return pack({ p, r: Math.atan2(f.x, f.z) }, it); };
  // which shelf a point is on → { i, x, y, z } (metres along it, above it and out from the spines)
  const rowAt = (c, p, slack = 0.03) => { for (let i = 0; i < c.S.rows.length; i++) { const r = c.S.rows[i], q = V(p.x, p.y, p.z).applyMatrix4(RI.copy(c.n.body.matrixWorld).multiply(r.m).invert()); if (q.x > -slack && q.x < r.w + slack && q.y > -slack && q.y < r.h + slack && q.z > -r.d - 0.06 && q.z < 0.14) return { i, x: q.x, y: q.y, z: q.z }; } return null; };
  const shelved = (it, c = caseOf()) => { if (!c || putOf(it) !== 'stand' || it.i === c.it.i || it.h > 0.05) return null; const q = rowAt(c, V(it.p[0], it.p[1], it.p[2])); return q && q.y < 0.05 && sizeOf(it).y / c.n.node.scale.x < c.S.rows[q.i].h + 0.05 ? q : null; };
  const makeRoom = () => { const c = caseOf(); if (!c) return; const taken = c.S.rows.map(() => []); for (const it of items) { const q = nodes.get(it.i)?.box && shelved(it, c); if (!q) continue; const s = sizeOf(it), k = c.n.node.scale.x, a = (it.r || 0) - (c.it.r || 0), turn = Math.atan2(c.S.rows[q.i].m.elements[8], c.S.rows[q.i].m.elements[10]) - mine(c.it).face, w = (Math.abs(Math.cos(a - turn)) * s.x + Math.abs(Math.sin(a - turn)) * s.z) / 2 / k + 0.008; taken[q.i].push([r3(q.x - w), r3(q.x + w)]); } if (c.S.leave(taken)) c.n.tree = null; };
  const room4 = (it) => { const c = caseOf(); if (!c || putOf(it) !== 'stand' || it.i === c.it.i) return null; const s = sizeOf(it), w = s.x / c.n.node.scale.x, busy = c.S.rows.map(() => []); for (const x of items) { if (x.i === it.i) continue; const q = nodes.get(x.i)?.box && shelved(x, c); if (q) busy[q.i].push([q.x, sizeOf(x).x / 2 / c.n.node.scale.x]); } const order = c.S.rows.map((r, i) => i).sort((a, b) => c.S.rows[a].rank - c.S.rows[b].rank); for (const i of order) for (let x = c.S.rows[i].w - w / 2 - 0.02; x > w / 2; x -= 0.04) { if (busy[i].some(([o, h]) => Math.abs(o - x) < h + w / 2 + 0.01)) continue; const to = onRow(c, i, x, it); if (to) return to; } return null; };

  // stairs that follow the walls, started near a point; null where the room has none to follow
  const winding = (it, near) => { const F = ship.fitStairs?.({ near, tw: it.tw, far: it.fr, cw: it.cw }); return F && { ...it, w: F.w, d: F.d, wy: F.wy, s: 1, r: 0, p: [F.x, 0, F.z] }; };
  const startOf = (it) => (it.wy ? [it.p[0] + ((it.wy[0] + it.wy[2]) / 2) * it.w, it.p[2] + ((it.wy[1] + it.wy[3]) / 2) * it.d] : [it.p[0], it.p[2]]);
  // ── hanging on a piece and not on a wall: the chimney over a fireplace, the side of a cupboard, a column ──
  // it.on: the piece it hangs on. but: pieces that are on it themselves
  const idOf = (n) => [...nodes].find(([, q]) => q === n)?.[0], unhung = ({ on: _, ...it }) => it;
  const mounts = (it, but = []) => [...nodes].filter(([id, n]) => id !== it.i && !but.includes(id) && itemOf(id) && !n.man && putOf(itemOf(id)) === 'stand' && n.box && (n.box.max.y - n.box.min.y) * n.node.scale.y > 0.35).map(([, n]) => n);
  // against that piece, where it is flat enough behind all of it; `keep`: even if it isn't
  const mountAt = (h, it, keep) => {
    if (!h?.by || Math.abs(h.n.y) > 0.4) return null; const by = [h.by], q = onWall(h.p, h.n, it, by), s = sizeOf(it), n = V(Math.sin(q.r), 0, Math.cos(q.r)), side = V(0, 1, 0).cross(n), back = n.clone().negate();
    if (!keep) { let on = 0; for (const u of [-1, 0, 1]) for (const v of [-1, 0, 1]) { const t = touch(h.by, q.p.clone().addScaledVector(side, u * s.x * 0.44).addScaledVector(n, 0.05).add(V(0, v * s.y * 0.44, 0)), back, 0.17); if (t && Math.abs(t.n.y) < 0.6) on++; } if (on < 8) return null; }
    return { ...pack(q, it), on: idOf(h.by) };
  };
  // back onto what it hangs on, after that has changed; onto the wall behind where that is no longer there
  const reseat = (it, dx = 0, dy = 0) => {
    const N = nodes.get(it.on), n = V(Math.sin(it.r || 0), 0, Math.cos(it.r || 0)), side = V(0, 1, 0).cross(n), p = V(...it.p).addScaledVector(side, dx).add(V(0, dy, 0)), o = p.clone().addScaledVector(n, 1), back = n.clone().negate();
    const h = N?.box && touch(N, o, back, 2.5), to = h && mountAt({ ...h, by: N }, it, !dx && !dy); if (to) return to;
    solids(it); const w = first(p.clone().addScaledVector(n, 0.05), back, 4, onGlass([])); const q = w && Math.abs(w.n.y) < 0.72 && pack(onWall(w.p, w.n, it, onGlass([])), unhung(it)); if (q && (dx || dy || held(q, sizeOf(it), []))) return q; return dx || dy ? it : settle(unhung(it));
  };
  const reseatOn = (id) => { for (const x of items.filter((q) => q.on === id && putOf(q) === 'wall')) { const on = riders(x), to = reseat(x); live(to); carry(x, to, on); } };
  // Where a piece lands when you point along a ray. → { p, r } or null
  const land = (from, it, list = solids(it)) => {
    const put = putOf(it), o = from.origin.clone(), d = from.direction.clone(); if (it.q === WINDING) { const w = solid.cast(o, d, 40), to = w && winding(it, [w.p.x, w.p.z]); if (to) return to; }
    if (put === 'wall') { const h = first(o, d, 40, Object.assign(mounts(it, list.but).filter((n) => !list.hearths || HEARTHS[itemOf(idOf(n))?.q]), { glass: list.glass })), to = mountAt(h, it); if (to) return to; it = unhung(it); }
    const h = first(o, d, 40, put === 'wall' ? Object.assign(tall(it), { glass: list.glass }) : list); if (!h) return null;
    if (put === 'stand' && h.by?.own?.shelf) { const c = caseOf(), q = c && rowAt(c, h.p), to = q && onRow(c, q.i, q.x, it); if (to) return to; }
    if (put === 'wall') return Math.abs(h.n.y) > 0.72 || h.by ? null : pack(onWall(h.p, h.n, it, list), it);
    if (put === 'hang') { const c = h.n.y < -0.4 ? h : first(h.p.clone().addScaledVector(h.n, 0.05), V(0, 1, 0), 24, list); return c ? pack({ p: c.p }, it) : null; }
    let p = h.n.y > 0.55 ? h.p : null; if (!p) { const s = sizeOf(it), n = V(h.n.x, 0, h.n.z).normalize(), q = h.p.clone().addScaledVector(n, Math.min(s.x, s.z) / 2 + 0.03); p = below(q.x, q.y, q.z, list); } if (!p) return null;
    if (put === 'flat') return pack({ p: p.add(V(0, 0.004, 0)) }, it); const near = p.y < 0.4 && snug(p, it); if (near) return pack(near, it); const q = clear(p.clone(), it, list), y = below(q.x, p.y + 0.12, q.z, list); if (y) q.y = y.y; return pack({ p: q }, it);
  };
  const tall = (it) => [...nodes].filter(([id, n]) => id !== it.i && itemOf(id) && putOf(itemOf(id)) === 'stand' && n.box && (n.box.max.y - n.box.min.y) * n.node.scale.y > 1).map(([, n]) => n); // too big to hang things on
  // out of doors: how far it goes into the slope it stands on, so that no side of it hangs in the air
  const sag = (it) => { if (!ship.floorAt) return 0; const [x, y, z] = it.p, f = ship.floorAt(x, z); if (y - (it.h || 0) > f + 0.03) return 0; const b = sizeOf(it), w = Math.min(1.5, b.x * 0.42), d = Math.min(1.5, b.z * 0.42), c = Math.cos(it.r || 0), n = Math.sin(it.r || 0); let low = f; for (const [i, j] of [[w, d], [w, -d], [-w, d], [-w, -d]]) low = Math.min(low, ship.floorAt(x + i * c + j * n, z + j * c - i * n)); return Math.min(0.5, f - low); };
  const lift = (it) => (putOf(it) === 'stand' ? (it.h || 0) - sag(it) : putOf(it) === 'hang' ? -(it.h || 0) : 0);
  const pack = ({ p, r }, it) => ({ ...it, p: [r3(p.x), r3(p.y + lift({ ...it, ...(r === undefined ? {} : { r }), p: [p.x, p.y + (putOf(it) === 'stand' ? it.h || 0 : 0), p.z] })), r3(p.z)], ...(r === undefined ? {} : { r: r3(r) }) });
  // Is there wall behind all of a piece? (not a window, a corner or a gap)
  const held = (q, sz, list) => { const n = V(Math.sin(q.r), 0, Math.cos(q.r)), side = V(0, 1, 0).cross(n); return [[0, 0], [1, 1], [-1, 1], [1, -1], [-1, -1]].every(([u, v]) => { const h = first(V(...q.p).addScaledVector(side, u * sz.x * 0.46).addScaledVector(n, 0.3).add(V(0, v * sz.y * 0.46, 0)), n.clone().negate(), 0.55, list); return h && h.d > 0.22 && Math.abs(h.n.y) < 0.8; }); };
  // Put a piece back where it can stand after the room has changed shape.
  const settle = (it) => {
    if (ship.floorAt) { const g = putOf(it) !== 'wall' && putOf(it) !== 'hang' && below(it.p[0], it.p[1] - lift(it) + 1, it.p[2], solids(it)); return g ? pack({ p: g }, it) : it; } // (out of doors there are no walls to look for)
    const list = [...solids(it)], put = putOf(it), [x, y, z] = it.p, flat = V(x, 0, z), far = flat.length(), d = far > 0.01 ? flat.clone().normalize() : V(0, 0, -1);
    if (put === 'wall') { it = unhung(it); // the nearest bit of wall that way round, or of window if it was on one
      const n = V(Math.sin(it.r || 0), 0, Math.cos(it.r || 0)); if (paneAt(V(x, y, z).addScaledVector(n, 0.1), n.clone().negate(), 0.2)) return it;
      const s = sizeOf(it); let some = null; for (const high of [Math.min(2.6, Math.max(0.4, y)), 1.6]) for (let i = 0; i < 64; i++) { const a = Math.ceil(i / 2) * (i % 2 ? 0.1 : -0.1), h = first(V(0, high, 0), d.clone().applyAxisAngle(UP, a), 20, list); if (!h || Math.abs(h.n.y) > 0.72) continue; const q = pack(onWall(h.p, h.n, it, list), it); if (held(q, s, list)) return q; some ||= q; }
      return some || it;
    }
    const h = first(V(0, 1.5, 0), d, 20, list), s = sizeOf(it), room2 = h ? Math.max(0, h.d - Math.min(s.x, s.z) / 2 - 0.05) : far, k = far > room2 ? room2 / far : 1, X = x * k, Z = z * k;
    if (put === 'hang') { const c = first(V(X, 1.5, Z), V(0, 1, 0), 24, list); return c ? pack({ p: c.p }, it) : it; }
    const g = below(X, k < 1 || put === 'flat' ? 1.4 : y - lift(it) + 0.3, Z, list); if (!g) return it; return fit(pack({ p: put === 'flat' ? g.add(V(0, 0.004, 0)) : clear(g, it, list) }, it), it, list).it;
  };

  // ── moving with the mouse, a finger or the keys ──
  let grip = null, next = null;
  const pick = (rc) => { solids({ k: 'model' }); const wall = solid.cast(rc.ray.origin, rc.ray.direction, 60); let best = wall ? wall.d + 0.02 : 60, id = null; nodes.forEach((n, i) => { const h = touch(n, rc.ray.origin, rc.ray.direction, best); if (h) { best = h.d; id = i; } }); return id || rc.intersectObjects([...nodes.values()].filter((n) => !n.own && itemOf(n.hit.userData.decor)?.q !== WINDING).map((n) => n.hit), false)[0]?.object.userData.decor || null; };
  // what stands on a piece goes where it goes
  const riders = (it, seen = [it.i], from = null) => {
    const n = nodes.get(it.i), hung = []; for (const x of items) if (x.on === it.i && !seen.includes(x.i) && putOf(x) === 'wall') { seen.push(x.i); hung.push(x, ...riders(x, seen)); }
    for (const x of items) if (x.k === PERSON && x.sat === it.i && !seen.includes(x.i)) { seen.push(x.i); hung.push(x); } // who sits on it
    if (!n?.box || !holds(it.i) || putOf(it) === 'flat') return hung; const inv = (from || n.node.matrixWorld).clone().invert(), b = n.box, k = 1 / (it.s || 1), v = V(0, 0, 0), out = hung;
    for (const x of items) { if (seen.includes(x.i) || (putOf(x) !== 'stand' && !(isStage(it) && putOf(x) === 'flat'))) continue; v.set(...x.p).applyMatrix4(inv); if (v.x > b.min.x && v.x < b.max.x && v.z > b.min.z && v.z < b.max.z && v.y > b.min.y + 0.1 * k && v.y < b.max.y + 0.06 * k) { seen.push(x.i); out.push(x, ...riders(x, seen)); } }
    return out;
  };
  const mat = (it) => new THREE.Matrix4().compose(V(...it.p), new THREE.Quaternion().setFromAxisAngle(UP, it.r || 0), V(1, it.sy || 1, 1).multiplyScalar(it.s || 1));
  const carry = (was, to, on) => { if (!on.length) return; const m = mat(to).multiply(mat(was).invert()), turn = (to.r || 0) - (was.r || 0); for (const x of on) live({ ...x, p: V(...x.p).applyMatrix4(m).toArray().map(r3), r: r3((x.r || 0) + turn) }); };
  const live = (it) => { items = items.map((x) => (x.i === it.i ? it : x)); const n = nodes.get(it.i); if (n) stand(n, it); shine(); };
  const choose = (id) => { chosen = id; mark(); listener.choose?.(id); };
  const tool = {
    over(rc) { const id = pick(rc); if (id !== over) { over = id; mark(); listener.over?.(id && itemOf(id)); } return !id ? '' : (isOwn(itemOf(id)) || isStage(itemOf(id))) && id !== chosen ? 'pointer' : 'move'; },
    down(rc, at) { const id = pick(rc); if (!id || (id !== chosen && (isOwn(itemOf(id)) || isStage(itemOf(id))))) return false; choose(id); // the room's own furniture, and a floor, is chosen with a click first, so looking around doesn't move it
      const it = itemOf(id), a = room.project(V(...it.p)); const on = riders(it); grip = { id, was: it, on, list: Object.assign(solids(it, ...on.map((x) => x.i)), { but: on.map((x) => x.i) }), dx: it.q === WINDING ? 0 : Math.abs(a.x) < 1.6 && Math.abs(a.y) < 2.5 && a.z < 1 ? a.x - at.x : 0, dy: it.q === WINDING ? 0 : Math.abs(a.y) < 2.5 && a.z < 1 ? a.y - at.y : 0, moved: 0, x: at.x, y: at.y }; return true; },
    move(rc, at) { if (!grip) return; grip.moved = Math.max(grip.moved, Math.abs(at.x - grip.x) + Math.abs(at.y - grip.y)); if (grip.moved > 0.012) next = { x: at.x + grip.dx, y: at.y + grip.dy }; },
    // the wheel turns what you hold, and what stands on it (what hangs on a wall faces the way the wall does)
    turn(by) { if (!grip) { const it = itemOf(chosen); if (it) api.edit(chosen, { r: r3((it.r || 0) - (by * Math.PI) / 180) }, `turn:${chosen}`); return; } if (next) step(); const it = itemOf(grip.id); if (!it || putOf(it) === 'wall' || it.q === WINDING) return; const was = clearNow(it), f = fit({ ...it, r: r3((it.r || 0) - (by * Math.PI) / 180) }, it, grip.list); if (!f.fits && was) { listener.stopped?.('There isn’t room to turn it there.'); return; } grip.moved = 1; spun = null; live(f.it); carry(grip.was, f.it, grip.on); room.shadows(); },
    // can the wheel turn the chosen piece, with the pointer here?
    turns(rc) { const it = chosen && itemOf(chosen); return !!it && putOf(it) !== 'wall' && it.q !== WINDING && pick(rc) === chosen; },
    up() { if (next) step(); const g = grip; grip = null; if (g && g.moved > 0.012) { const it = itemOf(g.id); if (it && it !== g.was) { if (isStage(it)) { lifted(it.i); api.set(toSave(), design); } commit('move'); } } },
    click(rc) { const id = pick(rc); if (!id && !chosen) return false; choose(id); return true; },
    key(e) {
      if (!chosen || e.metaKey || e.ctrlKey || e.altKey || e.target?.closest?.('input, textarea, select, [contenteditable="true"], [role="dialog"], [role="listbox"]')) return false;
      const k = e.key.toLowerCase(), it = itemOf(chosen); if (!it) return false; if (k === 'escape') { choose(null); return true; } if (k === 'delete' || k === 'backspace') { api.remove(chosen); return true; }
      const far = e.shiftKey ? 0.25 : 0.05, dir = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, 1], arrowdown: [0, -1] }[k]; let to = null;
      if (dir) to = nudge(it, dir[0] * far, dir[1] * far); else if (k === 'q' || k === '[' || k === '{') to = { ...it, r: r3((it.r || 0) + (e.shiftKey ? 0.5236 : 0.0873)) }; else if (k === 'e' || k === ']' || k === '}') to = { ...it, r: r3((it.r || 0) - (e.shiftKey ? 0.5236 : 0.0873)) }; else if (k === 'f' && it.k === 'plan' && canFlip(it.q)) to = flipPiece(it, e.shiftKey ? 'z' : 'x') || flipPiece(it, 'z'); else if (k === '+' || k === '=') to = { ...it, s: r3(Math.min(6, (it.s || 1) * 1.05)) }; else if (k === '-' || k === '_') to = { ...it, s: r3(Math.max(0.1, (it.s || 1) / 1.05)) };
      if (!to) return false; api.edit(chosen, to, `key:${chosen}:${k}`); return true;
    },
  };
  const step = () => { const at = next; next = null; let it = grip && itemOf(grip.id); if (!it) return; if (it.sat) { it = risen(it); live(it); } const put = land(room.cast(at.x, at.y).ray, it, grip.list); if (!put) return; if (grip.clear === undefined) grip.clear = clearNow(it); const f = fit(put, it, grip.list); if (!f.fits && grip.clear) return; /* too big to go there: it stays where it last fitted */ if (f.fits) grip.clear = true; const to = f.it; spun = null; live(to); carry(grip.was, to, grip.on); const now = performance.now(); if (now - shaded > 120) { shaded = now; room.shadows(); } };
  let shaded = 0; const commit = (how) => { blocks(); makeRoom(); link(); room.shadows(); listener.change?.(toSave(), how); };
  const nudge = (it, dx, dy) => {
    const list = solids(it, ...riders(it).map((x) => x.i)), put = putOf(it), c = caseOf(), at = shelved(it, c); if (satOn(it)) { const yaw = room.state().yaw; return { ...it, p: [r3(it.p[0] + Math.cos(yaw) * dx - Math.sin(yaw) * dy), it.p[1], r3(it.p[2] - Math.sin(yaw) * dx - Math.cos(yaw) * dy)] }; } // (shifted on their seat)
    if (at) { const S = c.S.rows, here = S[at.i]; if (dy) { const y = here.m.elements[13], next = S.map((r, i) => ({ r, i, d: (r.m.elements[13] - y) * Math.sign(dy) })).filter((q) => (q.r.bay || 0) === (here.bay || 0) && q.d > 0.05).sort((a, b) => a.d - b.d)[0]; return (next && onRow(c, next.i, at.x, it)) || it; } const x = at.x + dx, w = sizeOf(it).x / 2 / c.n.node.scale.x; if (x > w - 0.01 && x < here.w - w + 0.01) return onRow(c, at.i, x, it); const beside = S.map((r, i) => ({ r, i })).filter((q) => q.i !== at.i && Math.abs(q.r.m.elements[13] - here.m.elements[13]) < 0.05).map((q) => ({ ...q, d: Math.hypot(q.r.m.elements[12] - here.m.elements[12], q.r.m.elements[14] - here.m.elements[14]), way: (q.r.m.elements[12] - here.m.elements[12]) * here.m.elements[0] + (q.r.m.elements[14] - here.m.elements[14]) * here.m.elements[2] })).filter((q) => (x > at.x ? q.way > 0.1 : q.way < -0.1)).sort((a, b) => a.d - b.d)[0]; return beside ? onRow(c, beside.i, x > at.x ? 0 : beside.r.w, it) || it : it; }
    if (put === 'wall' && it.on && nodes.has(it.on)) return reseat(it, dx, dy);
    if (put === 'wall') { it = unhung(it); const n = V(Math.sin(it.r || 0), 0, Math.cos(it.r || 0)), side = V(0, 1, 0).cross(n), p = V(...it.p).addScaledVector(side, dx).add(V(0, dy, 0)), h = first(p.clone().addScaledVector(n, 0.4), n.clone().negate(), 1.2, onGlass([])); return h && Math.abs(h.n.y) < 0.72 ? pack(onWall(h.p, h.n, it, list), it) : it; }
    const yaw = room.state().yaw, p = V(...it.p).add(V(Math.cos(yaw) * dx - Math.sin(yaw) * dy, 0, -Math.sin(yaw) * dx - Math.cos(yaw) * dy)); if (put === 'hang') { const c = first(p.clone().add(V(0, -lift(it) - 0.6, 0)), V(0, 1, 0), 24, list); return c ? pack({ p: c.p }, it) : it; }
    const g = below(p.x, it.p[1] - lift(it) + 0.3, p.z, list); return g ? pack({ p: put === 'flat' ? g.add(V(0, 0.004, 0)) : clear(g, it, list) }, it) : it;
  };

  const api = {
    root,
    set(list, d = design) {
      design = d; tones = tonesOf(d, theme); donors.setDesign(d, tones); const all = whole(list); items = all.filter((x) => !x.off); away = all.filter((x) => x.off); stray = (Array.isArray(list) ? list : []).filter((x) => x && isOwn(x) && !mine(x));
      const keep = new Set(items.map((x) => x.i)); let changed = false; [...nodes.keys()].forEach((id) => { if (!keep.has(id)) { drop1(id); changed = true; } }); for (const it of away) { const f = mine(it); if (!f.off) { kit.set(f.id, it); changed = true; } }
      for (const it of items) { let n = nodes.get(it.i); if (n && n.look !== lookOf(it)) { drop1(it.i); n = null; } if (!n) { n = make(it); nodes.set(it.i, n); changed = true; } const at = JSON.stringify([it.p, it.r, it.s, n.own ? it.o : 0, it.ps]); if (n.at !== at || n.own?.off) { n.at = at; stand(n, it); changed = true; } }
      if (chosen && !keep.has(chosen)) { chosen = null; } blocks(); for (const it of items) { const n = nodes.get(it.i); if (n?.twin) n.twin.out = !!lampOf(it) && outNow(it); } shine(); switchAll(); mark(); link(); write(); makeRoom(); fillFar(); if (changed) room.shadows();
    },
    // begin and end decorating; `on`: { choose(id), change(item, how), remove(id), over(item), status() }
    start(on) { listener = on; solid = panes = null; nodes.forEach((n) => { if (n.own) n.tree = null; }); room.ship.group.updateMatrixWorld(true); room.setTool(tool); }, stop() { listener = {}; grip = next = null; over = chosen = null; mark(); room.setTool(null); },
    lamp: (id) => lampOf(itemOf(id)), switchAll, // is it lit? · do it again, after the room was painted
    // everything in the room, with this lamp turned on or off
    flick: (id) => { const it = itemOf(id), L = lampOf(it); return L && toSaveWith({ ...it, ...lampPatch(!L.on, design) }); },
    has: (id) => !!itemOf(id), item: itemOf, chosen: () => chosen, whole, scope,
    // what a piece of the room's own opens if nothing else is chosen: the names of its places
    usual: (it) => (isOwn(it) ? [...new Set((mine(it)?.places || []).map((p) => p.id))] : []), changed: (it) => isOwn(it) && !!change(it), choose, nudge(id, dx, dy) { const it = itemOf(id); if (it) api.edit(id, nudge(it, dx, dy), `nudge:${id}`); },
    // the pieces, put back where they can stand after the room has changed shape
    // base: where the room's furniture was before (see base())
    settle(list, d = design, base = {}) {
      room.ship.group.updateMatrixWorld(true); solid = panes = null; api.set(list, d); nodes.forEach((n) => { if (n.own) n.tree = null; }); solids({ k: 'model' });
      for (const it of [...items]) { const b = isOwn(it) && !change(it)?.p && base[it.i.slice(4)]; if (b) { const was = { ...it, p: b.slice(0, 3), r: b[3] }; carry(was, it, riders(it, [it.i], mat(was))); } } // what stands on the desk goes where the desk is now
      const carried = new Set(items.flatMap((it) => riders(it).map((x) => x.i)));
      for (const it of [...items]) if (!carried.has(it.i) && !(isOwn(it) && !change(it)?.p)) { const on = riders(it), to = settle(it); live(to); carry(it, to, on); } solid = null; return toSave();
    },
    // where the room's own furniture that holds something stands, in case the room changes size
    size: (id) => { const it = itemOf(id); return it && nodes.get(id)?.box ? sizeOf(it).toArray().map(r3) : null; }, // [across, up, deep], metres
    base: () => Object.fromEntries(items.filter((it) => isOwn(it) && !change(it)?.p && riders(it).some((x) => !isOwn(x))).map((it) => [it.i.slice(4), [...it.p, it.r].map(r3)])),
    toShelf(id) { const it = itemOf(id), to = it && room4(it); if (!to) return false; const on = riders(it); live(to); carry(it, to, on); commit(`shelf:${id}`); return true; }, canShelve: (id) => { const it = itemOf(id), c = caseOf(), s = it && nodes.get(id)?.box && sizeOf(it); return !!(s && c && id !== c.it.i && putOf(it) === 'stand' && !shelved(it, c) && c.S.rows.some((r) => s.y / c.n.node.scale.x < r.h + 0.03 && s.x / c.n.node.scale.x < r.w * 0.8)); },
    // the room's own furniture: put one piece, or all of it, back as it was
    back(id) { const it = [...items, ...away].find((x) => x.i === id); if (!it) return; const u = kit.usual(mine(it)); away = away.filter((x) => x.i !== id); if (itemOf(id)) { const on = riders(it); live(u); carry(it, u, on); } else items = [...items, u]; api.set(toSave(), design); commit(`back:${id}`); }, backAll() { items = [...items.filter((x) => !isOwn(x)), ...[...items.filter(isOwn), ...away].map((x) => kit.usual(mine(x)))]; away = []; api.set(toSave(), design); commit('backall'); },
    edit(id, patch, how) { const it = itemOf(id); if (!it) return; let to = { ...it, ...patch }; if (patch.i && !patch.on) delete to.on; if (it.q === WINDING && !patch.p) to = winding(to, startOf(it)) || to; for (const k of Object.keys(to)) if (to[k] === undefined || to[k] === '') delete to[k]; const remade = nodes.get(id)?.look !== lookOf(to); if (!remade || to.k === 'plan') to = within(it, to, how); const on = riders(it); if (putOf(it) === 'wall' && ((patch.s && patch.s !== it.s) || (to.on && patch.p && !patch.on))) { items = items.map((x) => (x.i === id ? to : x)); to = nudge(to, 0, 0); } live(to); carry(it, to, on); if (isStage(to)) { const up = deckOf(to).H * (to.s || 1) - deckOf(it).H * (it.s || 1), as = on.map((x) => x.i); if ((it.s || 1) === (to.s || 1) && up) for (const i of as) { const x = itemOf(i); live({ ...x, p: [x.p[0], r3(x.p[1] + up), x.p[2]] }); } api.set(toSave(), design); for (const i of as) { const x = itemOf(i); if (onDeck(deckOf(to), ...under(to, x.p[0], x.p[2])) || x.p[1] - lift(x) > to.p[1] + deckOf(to).H * (to.s || 1) + 0.1) continue; const g = below(x.p[0], x.p[1] - lift(x) + 0.05, x.p[2], solids(x)); if (g) live(pack({ p: putOf(x) === 'flat' ? g.add(V(0, 0.004, 0)) : g }, x)); } /* where steps have been put, it stands on those */ lifted(id); } api.set(toSave(), design); if (remade && to.k !== 'plan') { const me = itemOf(id), up = riders(me), f = fit(me, it).it; if (f !== me) { live(f); carry(me, f, up); api.set(toSave(), design); } } if (items.some((x) => x.on === id) && Object.keys(patch).some((k) => !['p', 'r', 'c', 'd', 'n', 'o', 'cs', 'lo', 'ul'].includes(k))) { reseatOn(id); api.set(toSave(), design); } commit(how); },
    remove(id) { const it = itemOf(id); if (!it) return; const on = riders(it); items = items.filter((x) => x.i !== id); if (chosen === id) choose(null); drop1(id); if (isOwn(it)) { away = [...away, { ...it, off: true }]; kit.set(mine(it).id, { ...it, off: true }); } for (const x of on) { if (x.sat === id) { live(risen(x)); continue; } if (putOf(x) === 'wall') { if (x.on === id) { const up = riders(x), to = reseat(x); live(to); carry(x, to, up); } continue; } if (on.some((q) => q.on === id && riders(q).includes(x))) continue; const g = below(x.p[0], x.p[1] - lift(x) + 0.05, x.p[2], solids(x)); if (g) live(pack({ p: putOf(x) === 'flat' ? g.add(V(0, 0.004, 0)) : g }, x)); } commit(`remove:${id}`); },
    add(it) { api.set([...toSave(), it], design); if (isStage(it)) { lifted(it.i); api.set(toSave(), design); } choose(it.i); commit(`add:${it.i}`); },
    // several pieces pasted together, p: where they are from the middle of them. The largest goes in front of you, the others round it as they were.
    addAll(list) {
      const big = (it) => (putOf(it) === 'stand' && !it.on && !it.sat ? 100 : 1) * (it.w || 0.5) * (it.d || 0.5) * (it.s || 1), lead = list.reduce((a, b) => (big(b) > big(a) ? b : a)), { on: _on, ...free } = lead, at = api.place(free); if (!at) return [];
      const turn = putOf(lead) === 'wall' ? 0 : Math.round(((at.r || 0) - (lead.r || 0)) / (Math.PI / 2)) * (Math.PI / 2), c = Math.cos(turn), s = Math.sin(turn), floor = putOf(lead) === 'stand' && !lead.h ? at.p[1] - (lead.p[1] || 0) : 0, first1 = putOf(lead) === 'wall' ? at : { ...at, r: r3((lead.r || 0) + turn) };
      const put = [first1, ...list.filter((x) => x !== lead).map((x) => { const dx = x.p[0] - lead.p[0], dz = x.p[2] - lead.p[2]; return { ...x, p: [r3(at.p[0] + dx * c + dz * s), r3(x.p[1] + floor), r3(at.p[2] - dx * s + dz * c)], r: r3((x.r || 0) + turn) }; })];
      api.set([...toSave(), ...put], design); room.ship.group.updateMatrixWorld(true);
      for (const { i } of put) {
        let it = itemOf(i); if (!it || i === lead.i || it.sat || it.on) continue; const kind = putOf(it), rest = solids(it);
        if (kind === 'wall') { live(settle(it)); continue; }
        const from = V(at.p[0], at.p[1] + 0.3, at.p[2]), way = V(it.p[0] - from.x, 0, it.p[2] - from.z), far = way.length(), hit = far > 0.01 && solid.cast(from, way.clone().normalize(), far), k = hit ? Math.max(0, hit.d - 0.3) / far : 1, x = from.x + way.x * k, z = from.z + way.z * k; // (not on the other side of a wall)
        if (kind === 'hang') { const up = first(V(x, at.p[1] + 1.2, z), V(0, 1, 0), 24, rest); if (up) live(pack({ p: up.p }, it)); continue; }
        const g = below(x, Math.max(0.3, it.p[1] - lift(it) + 0.3), z, rest); if (g) live(fit(pack({ p: kind === 'flat' ? g.add(V(0, 0.004, 0)) : g }, it), it, rest).it);
      }
      for (const { i } of put) { const it = itemOf(i); if (it && isStage(it)) lifted(i); } api.set(toSave(), design); choose(lead.i); commit(`add:${lead.i}`); return put.map((x) => x.i);
    },
    // how high it is as it is made, in metres, and how high it can be: { base, most, hearth: only the part below its chimney, top: where that ends }
    tallness(id) { const it = itemOf(id), n = nodes.get(id); if (!n?.raw || !canStretch(it)) return null; const s = it.s || 1, high = ship.high || ship.over?.(Array(6).fill([it.p[0], it.p[2]]), Math.max(0, it.p[1]), 0) || 2.7; if (it.k === 'plan' && HEARTHS[it.q]) { const H = hearthTop(it, roomAt(it, ship)) * s, base = HEARTHS[it.q].cut * s; return { base, most: Math.max(base, H - 0.15), hearth: true, top: H }; } const base = (n.raw.max.y - n.raw.min.y) * s; return base < 0.02 ? null : { base, most: Math.max(base * 1.5, putOf(it) === 'stand' && !ship.open ? Math.max(0.3, high - Math.max(0, it.p[1])) : base * 3) }; },
    raised: (x, z) => { let y = null; for (const t of stages()) { const h = stageHeight(deckOf(t), ...under(t, x, z)); if (h !== null) y = Math.max(y ?? -1e9, t.p[1] + h * (t.s || 1)); } return y; }, // how high the raised floor there is, if there is one
    afresh() { solid = panes = null; }, // what surrounds the pieces has changed
    ground, canStep, deckAt(ray) { let best = null; for (const t of stages()) { const n = nodes.get(t.i), h = n?.box && touch(n, ray.origin, ray.direction, best ? best.d : 60); if (h && h.n.y > 0.55) best = h; } return best; }, // where a line meets a raised floor
    // the parts of a piece that have a colour, for swatchesOf in hues.js; what has no parts of its own is asked of the room's paint
    hues(it) {
      const n = it && nodes.get(it.i), told = TOLD[it?.k]; if (it?.k === CREATURE) return n?.man?.hues || []; if (!n?.box || told === ALL) return []; if (told || (it.k !== 'plan' && !pieceOf(it.k))) return (room.surfaces?.of(it.i, n.body) || []).filter((p) => !told?.includes(p.name)); const doc = pieceOf(it.k)?.doc && pieceOf(it.k).main === 'accent' && docOf(it)?.color;
      return huesIn({ ...it, like: it.k === 'plan' ? ship.stairTheme?.(it) : null }, n.body.children, tones, { doc, set: it.k === 'plan' && caveOf(it, ship) ? 'c' : '' });
    },
    failed: () => Object.fromEntries([...nodes].filter(([, n]) => n.body.userData.failed).map(([id, n]) => [id, n.body.userData.failed])),
    // a spot for a new piece, in front of where you are looking
    place(it) {
      if (it.sat) it = risen(it); // (a copy of someone who sits stands beside them)
      if (it.q === WINDING) { const me = room.state(), a = winding(it, [me.x - Math.sin(me.yaw) * 2.5, me.z - Math.cos(me.yaw) * 2.5]); if (a) return a; }
      const n = make(it); nodes.set(it.i, n); stand(n, it); const put = putOf(it), me = room.state(), up = me.y || 0, eye = V(me.x, up + (me.eye || 1.5) + (me.over || 0), me.z), sz = sizeOf(it), wide = Math.max(sz.x, sz.z) / 2, list = Object.assign([...solids(it)], { hearths: true }); let best = null;
      const boxes = items.filter((x) => putOf(x) === put && nodes.has(x.i)).map((x) => { const q = sizeOf(x); return { p: V(...x.p), r: Math.max(q.x, q.z) / 2, h: q.y, t: x.r || 0, w: q.x / 2, d: q.z / 2 }; }), apart = (o, q) => { const x = q.x - o.p.x, z = q.z - o.p.z, c = Math.cos(o.t), s = Math.sin(o.t); return Math.hypot(Math.max(0, Math.abs(x * c - z * s) - o.w), Math.max(0, Math.abs(x * s + z * c) - o.d)); };
      const free = (q) => !boxes.some((o) => (put === 'wall' ? Math.hypot(o.p.x - q.x, o.p.z - q.z) < o.r + wide + 0.05 && Math.abs(o.p.y - q.y) < (o.h + sz.y) / 2 + 0.05 
        : apart(o, q) < wide && (put !== 'stand' || Math.abs(o.p.y - q.y) < 0.2)));
      const seen = (q) => { const d = q.clone().sub(eye), l = d.length(), h = first(eye, d.normalize(), l - 0.05, list); return !h; };
      const view = (xs, ys, ok, on = list) => { for (const y of ys) for (const x of xs) { if (best) return; const q = land(room.cast(x, y).ray, it, on), p = q && V(...q.p); if (q && p.distanceTo(eye) > 1.1 && p.distanceTo(eye) < 12 && free(p) && ok(p, q)) best = q; } }, across = [-0.2, -0.4, 0, -0.6, 0.2, -0.8];
      if (put === 'wall') { // on wall all the way across, at a height for looking at
        const ys = [0.2, 0.12, 0.3, 0.04, 0.42, -0.05, 0.55];
        view(across, ys, (p, q) => p.y - sz.y / 2 > 0.5 && p.y < 2.3 && (q.on || held(q, sz, list))); view(across, ys, (p, q) => p.y - sz.y / 2 > 0.3 && (q.on || held(q, sz, list))); const glass = Object.assign(solids(it), { hearths: true }); view(across, ys, (p, q) => p.y - sz.y / 2 > 0.3 && (q.on || held(q, sz, glass)), glass); /* only a window in view: on that */ view(across, ys, (p) => p.y - sz.y / 2 > 0.3);
      }
      else if (put === 'stand' && Math.max(sz.x, sz.y, sz.z) < 0.62) { // small things go on a flat, empty bit of table
        const top = (x, z) => { const h = first(V(x, up + 1.6, z), V(0, -1, 0), 1.3, list); return h && h.n.y > 0.9 ? h.p : null }, e = wide * 0.85 + 0.02, spots = [];
        for (let far = 1.2; far < 5; far += 0.12) for (let a = -0.6; a < 0.75; a += 0.06) spots.push([far, a, far * 0.3 + Math.abs(a - 0.1) * 1.6]); spots.sort((a, b) => a[2] - b[2]);
        for (const [far, a] of spots) { const q = top(me.x - Math.sin(me.yaw + a) * far, me.z - Math.cos(me.yaw + a) * far); if (!q || q.y < up + 0.58 || q.y > up + 1.25 || !free(q) || ![[e, 0], [-e, 0], [0, e], [0, -e]].every(([x, z]) => { const o = top(q.x + x, q.z + z); return o && Math.abs(o.y - q.y) < 0.02; }) || !seen(V(q.x, q.y + 0.06, q.z))) continue; best = pack({ p: q }, it); break; }
      }
      let against = false; if (!best && put === 'stand' && about(it).back && ship.wallSpots) { // things with a back go against a free bit of wall, as near to where you look as can be
        const list2 = ship.wallSpots(sz.x, sz.y, sz.z).map((q) => { const a = Math.atan2(me.x - q.x, me.z - q.z) - me.yaw; return [q, Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) * 2 + Math.abs(Math.hypot(q.x - me.x, q.z - me.z) - 2.6) * 0.5]; }).sort((a, b) => a[1] - b[1]);
        const taken = items.filter((x) => nodes.has(x.i) && !['hang', 'flat'].includes(putOf(x)) && x.p[1] < sz.y).map((x) => { const q = sizeOf(x), w = putOf(x) === 'wall'; return { x: x.p[0], z: x.p[2], r: x.r || 0, w: q.x / 2, d: q.z / (w ? 1 : 2) }; }), corners = (o) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => { const c = Math.cos(o.r), n = Math.sin(o.r); return [o.x + i * o.w * c + j * o.d * n, o.z - i * o.w * n + j * o.d * c]; });
        const meets = (p, q) => { const P = corners(p), Q = corners(q); return ![p.r, p.r + Math.PI / 2, q.r, q.r + Math.PI / 2].some((r) => { const f = ([x, z]) => x * Math.cos(r) - z * Math.sin(r), u = P.map(f), v = Q.map(f); return Math.max(...u) < Math.min(...v) + 0.03 || Math.max(...v) < Math.min(...u) + 0.03; }); };
        for (const [q] of list2) { const o = { x: q.x, z: q.z, r: q.r, w: sz.x / 2, d: sz.z / 2 }; if (taken.some((t) => meets(o, t)) || meets(o, { x: me.x, z: me.z, r: 0, w: 0.4, d: 0.4 })) continue; best = { ...it, p: [r3(q.x), 0, r3(q.z)], r: r3(q.r) }; against = true; break; }
      }
      if (!best && put !== 'wall') for (const far of sz.y > 1.4 && put === 'stand' ? [3.1, 3.7, 2.6, 4.4, 2.1] : [2.2, 2.8, 1.7, 3.5, 4.4]) for (const a of [0.12, 0.35, -0.1, 0.58, -0.3, 0.85, 1.3, -0.6]) { // on the floor in front of you
        if (best) break; const d = far + Math.min(0.8, wide * 0.7) + Math.min(18, (me.over || 0) * 2) /* (swimming high over the bed: further on, where it is in view) */, x = me.x - Math.sin(me.yaw + a) * d, z = me.z - Math.cos(me.yaw + a) * d, g = below(x, up + 1.5, z, list); if (!g || g.y > up + (ship.floorAt ? 1.3 : 0.2) || !free(g) || !seen(V(x, g.y + 0.5, z)) || (put === 'stand' && ship.blocks.some((c) => Math.hypot(c.x - x, c.z - z) < c.r - 0.25 + wide))) continue;
        if (put === 'hang') { const c = first(V(x, 1.6, z), V(0, 1, 0), 24, list); if (c) best = pack({ p: c.p }, it); } else best = pack({ p: put === 'flat' ? g.add(V(0, 0.004, 0)) : clear(g, it, list) }, it);
      }
      if (!best && ship.floorAt && (put === 'wall' || put === 'hang')) { drop1(it.i); return null; } // (nothing to hang it on)
      if (!best) best = settle({ ...it, p: [me.x - Math.sin(me.yaw) * 1.6, put === 'wall' ? 1.6 : up + 0.2, me.z - Math.cos(me.yaw) * 1.6].map(r3) });
      if (best.on) { const H = itemOf(best.on), dx = (H.p[0] - best.p[0]) * Math.cos(best.r) - (H.p[2] - best.p[2]) * Math.sin(best.r), mid = reseat(best, dx, 0); if (mid.on && free(V(...mid.p))) best = mid; } // in the middle of the chimney
      if (put !== 'wall' && !against) best = { ...best, r: r3(Math.atan2(me.x - best.p[0], me.z - best.p[2])) }; best = fit(best, best, list).it; drop1(it.i); return best; // facing you
    },
    thinned() { nodes.forEach((n) => { if (n.tree && n.body.children.some((m) => m.geometry?.userData.sheds)) n.tree = null; }); }, // trees have lost leaves: what the pointer meets of them is looked at anew
    update(dt = 0, still = false) { stilled = still; if (next) step(); const eye = [...nodes.values()].some((n) => n.man?.roams) ? { x: room.me.x, z: room.me.z, y: room.state().y } : null, home = !!listener.change; for (const n of nodes.values()) { const q = n.man?.step(dt, { still, home, eye }); if (n.man?.roams && n.man.there) follow(n); if (q === 'there') room.shadows(); else if (q) room.stirred(); } poser?.update(); let anew = false; far.kin.forEach((d) => { anew = d.update(dt, still) || anew; }); if (anew) room.shadows(); if (!still) for (const n of nodes.values()) for (const m of n.round) goRound(m, dt); const fl = floorKey(); if (fl !== floorWas) { floorWas = fl; if (items.some((it) => it.fl)) { api.set(items, design); room.surfaces?.fresh(); } } /* the floor was painted: so are the stairs that match it */ if (donors.update(dt, still)) { nodes.forEach((n) => { if (n.twin) { n.tree = null; n.twin.books.forEach((m) => { m.userData.decor = n.hit.userData.decor; }); } }); link(); shine(); room.shadows(); room.surfaces?.fresh(); } },
    // ── using it ──
    // what it is for, if it opens nothing (see use/uses.js); the piece itself; where a line meets it; the nearest that can be used along a line
    purpose: (id) => { const it = itemOf(id), n = it && nodes.get(id); if (!n?.box || it.k === 'case' || linkOf(it) || n.own?.places?.length || n.twin?.books.length) return null; const L = lampOf(it), look = `${n.look}${!!L}${it.s || 1}`; if (n.useFor !== look) { n.useFor = look; n.use = purposeOf(it, about(it), nameOf(it), sizeOf(it).toArray(), !!L); } return n.use; },
    part: (id) => { const it = itemOf(id), n = it && nodes.get(id); return n?.box ? { it, node: n.node, body: n.body, box: n.box, size: sizeOf(it), put: putOf(it), about: about(it), seats: it.k === 'plan' ? PLAN[it.q]?.seats : null, acts: it.k === 'plan' ? PLAN[it.q]?.acts : null } : null; },
    // ── the characters ── what one is made with (to pose them by); the seats and beds of the room, nearest first; onto one of them, and up again
    man: (id) => nodes.get(id)?.man || null,
    canSeat: (id) => { const it = itemOf(id), n = it && nodes.get(id); if (!n?.box || it.k === PERSON || it.k === CREATURE) return null; const u = purposeOf(it, about(it), nameOf(it), sizeOf(it).toArray(), false); return u && (u.do === 'sit' || u.do === 'lie') ? u : null; },
    seats: (id) => { const me = itemOf(id); return !me ? [] : items.map((it) => ({ it, use: api.canSeat(it.i) })).filter((x) => x.use).map((x) => ({ ...x, d: Math.hypot(x.it.p[0] - me.p[0], x.it.p[2] - me.p[2]) })).sort((a, b) => a.d - b.d); },
    sit(id, on, ps) { // → false when they can't
      const it = itemOf(id), n = nodes.get(id), seat = itemOf(on), rig = n?.man?.rig(); if (!seat || !rig) return false; const taken = items.filter((x) => x.i !== id && x.sat === on).map((x) => V(...x.p)), size = sizeOf(seat), all = []; if (ps && !ps.own && !isResting(ps)) { api.edit(id, { ...rise(it), sat: undefined, ps }, `stand:${id}`); return true; }
      const wide = Math.max(0, size.x / 2 - 0.28), here = V(...it.p); for (const u of [0, 0.5, -0.5, 1, -1]) { const s = room.using.seatFor(on, V(seat.p[0] + Math.cos(seat.r || 0) * wide * u, seat.p[1] + 0.5, seat.p[2] - Math.sin(seat.r || 0) * wide * u)); if (s) all.push(s); } if (it.sat === on) { const s = room.using.seatFor(on, here.clone().add(V(0, 0.5, 0))); if (s) all.unshift(s); } if (!all.length) return false;
      const low = Math.min(...all.map((s) => s.p.y)); for (let q = all.length; q--;) if (all[q].p.y > low + 0.1) all.splice(q, 1); // (not on its arms or cushions)
      const free = all.filter((s) => !taken.some((t) => Math.hypot(t.x - s.p.x, t.z - s.p.z) < 0.42)), s = it.sat === on && free.includes(all[0]) ? all[0] : (free.length ? free : all).sort((a, b) => a.p.distanceTo(here) - b.p.distanceTo(here))[0]; const to = seatedAt(it, rig, s, Math.max(ground(s.p.x, s.p.z, seat) || 0, s.rest ?? -99), ps || (it.sat === on ? it.ps : undefined)); if (!to) return false; api.edit(id, { ...to, h: undefined, sat: on }, `sit:${id}`); return true;
    },
    stand(id) { const it = itemOf(id); if (it?.sat) api.edit(id, { ps: undefined, h: undefined, ...rise(it), sat: undefined }, `stand:${id}`); },
    // dots and rings to pose one of them by, until what this returns is called · on: see createPoser · posed: the pose they were given
    posing(id, on) { poser?.dispose(); const mine = (poser = createPoser({ scene: room.camera.parent, camera: room.camera, el: room.canvas, orbit: {}, rig: () => nodes.get(id)?.man?.rig(), onDrag: () => {}, ...on, onPose: (pose, done) => { room.stirred(); if (done) on.onPose(pose); } })); return () => { mine.dispose(); if (poser === mine) poser = null; }; },
    posed(id, pose) { const it = itemOf(id), a = it && appearanceOf(it); if (a) api.edit(id, { ps: trimPose({ ...a, ...changesOf(a, pose) }) }, `pose:${id}`); },
    taken(id, on) { for (const it of items) if (satOn(it) === id) { const n = nodes.get(it.i); if (n) n.node.visible = !on; } room.stirred(); }, // you sit where one of your characters does
    folk() { if (design) api.set(toSave(), design); }, // (who there is has changed)
    feel: (id, from, dir, far = 60) => { const n = nodes.get(id); return n?.box ? touch(n, from, dir, far) : null; },
    clearWay(from, dir, far) { if (!solid) solids({ i: '', k: 'plan', q: 'pillar' }); const h = first(from, dir, far, onGlass([])), t = api.touched({ ray: { origin: from, direction: dir } }); return Math.min(far, h ? h.d : far, t ? t.d : far); }, // how far one can look that way before a wall or a piece
    touched(rc) { let best = null; for (const it of items) { if (!api.purpose(it.i)) continue; const h = touch(nodes.get(it.i), rc.ray.origin, rc.ray.direction, best ? best.d : 40); if (h && (!best || h.d < best.d)) best = { id: it.i, ...h }; } return best; },
    nodeOf: (id) => nodes.get(id)?.node, all: () => items, carries: (id) => riders(itemOf(id)).length > 0, // (something stands on it)
    ready: (k, own = {}) => { const g = buildPiece(k, own, tones, paints); g.children.forEach((m) => { m.castShadow = false; }); return g; }, tone: (k) => tones[k] || null,
    // list: the sections of the library as this room has them · docs: every document
    tell(list, docs) { sections = new Map(list.map((x) => [x.role, x])); content = Object.fromEntries(list.map((x) => [x.id, x])); roles = new Set(sections.keys()); papers = new Map(docs.map((d) => [d.id, d])); feed('sections', list); if (design) api.set(toSave(), design); },
    boats: (on) => { if (sails === on) return; sails = on; link(); }, // whether the boats here can be gone aboard
    feed, lenders: donors, hits: () => linked, meets: (id, rc) => { const n = nodes.get(id); return !n || !!touch(n, rc.ray.origin, rc.ray.direction, 60); }, linkOf: (id) => { const it = itemOf(id); return it ? linkOf(it) : null; }, opener: (role) => items.find((it) => linkOf(it)?.role === role)?.i || null,
    glow(id) {
      const n = id && nodes.get(id); if (!halo) { if (!n) return; halo = new THREE.Sprite(glowMaterial()); halo.renderOrder = 8; root.add(halo); } halo.visible = !!n; if (!n) return;
      const s = sizeOf(itemOf(id)); n.box.getCenter(halo.position).applyMatrix4(n.node.matrixWorld); halo.scale.setScalar(Math.min(2.4, Math.max(s.x, s.y, s.z, 0.22) * 1.6)); halo.material.color.set(tones.light); halo.material.opacity = lampOf(itemOf(id))?.click ? 0.1 : 0.4; // (a lamp that is out must not look lit)
    },
    // where to stand to use a piece, and where its page opens
    use(id) {
      const it = itemOf(id), n = it && nodes.get(id); if (!n?.box) return null; solids({ k: 'model' });
      const wall = putOf(it) === 'wall', s = sizeOf(it), c = n.box.getCenter(V(0, 0, 0)).applyMatrix4(n.node.matrixWorld), me = room.state(), to = V(me.x - c.x, 0, me.z - c.z), front = V(Math.sin(it.r || 0), 0, Math.cos(it.r || 0)), far = wall ? Math.max(1.15, s.x * 0.8) : Math.max(s.x, s.z) / 2 + 0.8; let d = wall || backed(it) || about(it).doc || to.length() < 0.3 ? front : to.normalize();
      if (!wall) { const h = solid.cast(V(c.x, Math.max(0.7, c.y), c.z), d, far); if (h && h.d < far - 0.2 && to.length() > 0.3) d = to.normalize(); }
      const low = !wall && c.y < 1.15, out = wall ? s.z / 2 + 0.08 : Math.min(s.x, s.z) / 2 + 0.04; if (!pane) { pane = new THREE.Object3D(); root.add(pane); }
      pane.position.set(c.x + d.x * out, Math.max(0.95, Math.min(1.9, c.y + (low ? s.y / 2 + 0.24 : 0))), c.z + d.z * out); pane.rotation.set(low ? -0.3 : 0, Math.atan2(d.x, d.z), 0, 'YXZ'); return (api.station = { stand: V(c.x + d.x * far, 0, c.z + d.z * far), look: c, holder: pane, w: 0.9, h: 0.9 / 1.68, moved: true });
    },
    dispose() { dead = true; poser?.dispose(); api.stop(); ship.group.remove(root); [...nodes.keys()].forEach(drop1); clearFar(); far.root.removeFromParent(); far.kin.forEach((d) => d.dispose()); donors.dispose(); switches.dispose(); halo?.material.map.dispose(); halo?.material.dispose(); extra.forEach((o) => o.dispose()); extra.clear(); paints.dispose(); edge.dispose(); unseen.dispose(); cube.dispose(); cubeEdges.dispose(); lamps?.forEach((l) => l.dispose()); faces.forEach((f) => f.tex?.dispose()); charts.forEach((t) => t.dispose()); freeShapes(); },
  };
  return api;
}