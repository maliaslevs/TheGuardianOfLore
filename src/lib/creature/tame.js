import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Builder } from '@/lib/room/builder';
import { ANIMAL_PIECES, chick, goose, hen } from '@/lib/room/decor/animalPieces';
import { MORE_BEASTS } from '@/lib/landscape/farmBeasts';
import { FARM_HUES, FARM_LABELS } from '@/lib/farmItems';
import { MAT_HUES } from '@/lib/landscape/farmHues';
import { atNewDetail, getDetail } from '@/lib/detailSetting';

// The app's own animals as creatures that can live somewhere (see living.js), for those who have uploaded none of their own.
//   its piece among the furniture, how long that is as it is made, how long it is in life, metres, and what its coat is called; or, for one no room has as furniture, which of the town's animals it is (see farmBeasts.js) and which look of it
export const TAME = {
  horse: ['Horse', 'horse', 2.46, 2.4, 'Coat'], unicorn: ['Unicorn', 'unicorn', 2.46, 2.4, 'Coat'], cow: ['Cow', 'cow', 2.34, 2.3, 'Coat'], sheep: ['Sheep', 'sheep', 1.25, 1.25, 'Fleece'], goat: ['Goat', 'goat', 1.24, 1.2, 'Coat'],
  donkey: ['Donkey', '', 0, 1.75, 'Coat', 'donkey', ''], pig: ['Pig', 'pig', 1.4, 1.35, 'Skin'], hen: ['Hen', '', 0, 0.42, 'Feathers'], cockerel: ['Cockerel', 'cockerel', 0.62, 0.55, 'Feathers'], goose: ['Goose', '', 0, 0.7, 'Feathers'],
  duck: ['Duck', '', 0, 0.55, 'Feathers', 'duck', ''], drake: ['Drake', '', 0, 0.58, 'Feathers', 'duck', 'm'], chick: ['Chick', '', 0, 0.11, 'Down'],
};
const MORE_NAMES = { bill: 'Beak', legs: 'Legs', breast: 'Breast', blue: 'Wing bars', green: 'Head', collar: 'Neck ring', grey: 'Wings', mane: 'Mane', pale: 'Nose' };
const made = new Map(); atNewDetail(() => { made.forEach((g) => g.traverse((m) => { m.geometry?.dispose(); m.material?.dispose(); })); made.clear(); });
function make(k) {
  if (made.has(k)) return made.get(k); const [, piece, wide, , coat, more, look] = TAME[k], dyes = more ? { ...MORE_BEASTS[more].hues, ...MORE_BEASTS[more].looks[look] } : {}, b = new Builder(null), m = new THREE.Matrix4(); let main = 'goosewhite'; if (piece) { ({ main } = ANIMAL_PIECES[piece]); ANIMAL_PIECES[piece].make(b, wide, 1); } else if (more) MORE_BEASTS[more].make(b, look); else if (k === 'chick') { main = 'chick'; chick(b, m); } else if (k === 'hen') { main = 'henplume'; hen(b, m); } else goose(b, m, 1);
  const root = new THREE.Group(); for (const [mat, geos] of Object.entries(b.parts)) { // one mesh for each colour it has
    const id = mat === 'main' ? main : mat, plain = geos.map((g) => { const q = g.index ? g.toNonIndexed() : g; for (const a of Object.keys(q.attributes)) if (!['position', 'normal'].includes(a)) q.deleteAttribute(a); return q; }), stuff = new THREE.MeshStandardMaterial({ color: dyes[mat] || FARM_HUES[id] || MAT_HUES[id] || '#8a7a66', roughness: mat === 'soot' ? 0.35 : 0.92 }); stuff.name = mat === 'main' || mat === main ? coat : MORE_NAMES[mat] || FARM_LABELS[id] || { soot: 'Eyes and nostrils', leather: 'Collar', gold: 'Bell', bone: 'Horns', hoof: 'Hooves' }[id] || 'Other parts'; root.add(new THREE.Mesh(mergeGeometries(plain), stuff));
  } made.set(k, root); return root;
}
// one of them, as living.js takes it: like an upload, but made here
export const tameAsset = (k) => (TAME[k] ? { id: `tame:${k}:${getDetail()}`, name: TAME[k][0], make: () => make(k), long: TAME[k][3] } : null);
