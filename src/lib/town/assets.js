import { BUILDINGS } from '@/lib/town/drawBuildings';
import { NATURE } from '@/lib/town/drawNature';
import { CULTURES } from '@/lib/town/drawCultures';
import { SEA } from '@/lib/town/drawSea';
import { SEA_BED } from '@/lib/town/drawSeaBed';
import { rng } from '@/lib/town/textures';

// layer: 0 = on the ground, 1 = structures, 2 = canopies (drawn over roofs)
// spin: 'full' random rotation, 'slight' a small tilt, 'none' as placed
export const ASSETS = {
  Buildings: [
    { id: 'house', label: 'Cottage', layer: 1, spin: 'slight' },
    { id: 'longhouse', label: 'Longhouse', layer: 1, spin: 'slight' },
    { id: 'tavern', label: 'Tavern', layer: 1, spin: 'slight' },
    { id: 'manor', label: 'Manor', layer: 1, spin: 'slight' },
    { id: 'tower', label: 'Tower', layer: 1, spin: 'full' },
    { id: 'castle', label: 'Castle', layer: 1, spin: 'none' },
    { id: 'windmill', label: 'Windmill', layer: 1, spin: 'full' },
    { id: 'stall', label: 'Market Stall', layer: 1, spin: 'slight' },
    { id: 'well', label: 'Well', layer: 1, spin: 'full' },
    { id: 'tent', label: 'Tent', layer: 1, spin: 'full' },
  ],
  Nature: [
    { id: 'tree', label: 'Oak', layer: 2, spin: 'full' },
    { id: 'pine', label: 'Pine', layer: 2, spin: 'full' },
    { id: 'bush', label: 'Bushes', layer: 1, spin: 'full' },
    { id: 'forest', label: 'Grove', layer: 2, spin: 'full' },
    { id: 'flowers', label: 'Flowers', layer: 0, spin: 'full' },
    { id: 'rock', label: 'Rock', layer: 1, spin: 'full' },
    { id: 'boulders', label: 'Boulders', layer: 1, spin: 'full' },
    { id: 'mountain', label: 'Crag', layer: 1, spin: 'full' },
  ],
  Features: [
    { id: 'field', label: 'Crop Field', layer: 0, spin: 'slight' },
    { id: 'pond', label: 'Pond', layer: 0, spin: 'full' },
    { id: 'water', label: 'Pool', layer: 0, spin: 'full', draw: 'pond' },
    { id: 'bridge', label: 'Bridge', layer: 1, spin: 'none' },
    { id: 'boat', label: 'Boat', layer: 1, spin: 'full' },
    { id: 'fence', label: 'Fence', layer: 1, spin: 'none' },
    { id: 'crates', label: 'Crates', layer: 1, spin: 'full' },
    { id: 'campfire', label: 'Campfire', layer: 1, spin: 'full' },
  ],
  Undersea: [
    { id: 'coral', label: 'Coral', layer: 1, spin: 'full' },
    { id: 'coralfan', label: 'Fan Coral', layer: 1, spin: 'full' },
    { id: 'kelp', label: 'Kelp', layer: 2, spin: 'full' },
    { id: 'seagrass', label: 'Seagrass', layer: 1, spin: 'full' },
    { id: 'anemone', label: 'Anemones', layer: 1, spin: 'full' },
    { id: 'searocks', label: 'Sea Rocks', layer: 1, spin: 'full' },
    { id: 'giantclam', label: 'Giant Clam', layer: 1, spin: 'full' },
    { id: 'bubblespring', label: 'Bubble Spring', layer: 1, spin: 'full' },
    { id: 'pearllamp', label: 'Pearl Lamp', layer: 1, spin: 'full' },
    { id: 'coralarch', label: 'Coral Arch', layer: 1, spin: 'none' },
    { id: 'tridentstatue', label: 'Trident', layer: 1, spin: 'none' },
    { id: 'seahorsestatue', label: 'Seahorse', layer: 1, spin: 'none' },
    { id: 'seacolumns', label: 'Fallen Columns', layer: 1, spin: 'full' },
    { id: 'sunkenship', label: 'Sunken Ship', layer: 1, spin: 'full' },
    { id: 'seatreasure', label: 'Treasure', layer: 1, spin: 'full' },
    { id: 'wreckbow', label: 'Broken Bow', layer: 1, spin: 'full' },
    { id: 'wreckribs', label: 'Ship Ribs', layer: 1, spin: 'full' },
    { id: 'seaanchor', label: 'Lost Anchor', layer: 1, spin: 'full' },
    { id: 'seacannons', label: 'Cannons', layer: 1, spin: 'full' },
    { id: 'amphorae', label: 'Amphorae', layer: 1, spin: 'full' },
    { id: 'divingbell', label: 'Diving Bell', layer: 1, spin: 'full' },
    { id: 'rockarch', label: 'Rock Arch', layer: 1, spin: 'full' },
    { id: 'seapinnacle', label: 'Rock Spires', layer: 1, spin: 'full' },
    { id: 'rockledge', label: 'Rock Ledge', layer: 1, spin: 'full' },
    { id: 'seabasalt', label: 'Basalt Columns', layer: 1, spin: 'full' },
    { id: 'seavents', label: 'Hot Vents', layer: 1, spin: 'full' },
    { id: 'tablecoral', label: 'Table Coral', layer: 1, spin: 'full' },
    { id: 'barrelsponge', label: 'Barrel Sponge', layer: 1, spin: 'full' },
    { id: 'seawhips', label: 'Sea Whips', layer: 1, spin: 'full' },
    { id: 'sealettuce', label: 'Sea Lettuce', layer: 1, spin: 'full' },
    { id: 'redweed', label: 'Red Weed', layer: 1, spin: 'full' },
  ],
};

// Buildings from cultures around the world, picked from a dropdown on the
// Buildings tab.
export const CULTURE_BUILDINGS = [
  { id: 'minka', label: 'Minka', title: 'Japanese farmhouse', culture: 'East Asian', layer: 1, spin: 'slight' },
  { id: 'pagoda', label: 'Pagoda', title: 'East Asian tiered tower', culture: 'East Asian', layer: 1, spin: 'none' },
  { id: 'courtyard', label: 'Siheyuan', title: 'Chinese courtyard house', culture: 'East Asian', layer: 1, spin: 'none' },
  { id: 'yurt', label: 'Yurt', title: 'Steppe felt tent', culture: 'Steppe Nomad', layer: 1, spin: 'full' },
  { id: 'tipi', label: 'Tipi', title: 'Plains hide lodge', culture: 'Americas', layer: 1, spin: 'full' },
  { id: 'pueblo', label: 'Pueblo', title: 'Adobe pueblo', culture: 'Americas', layer: 1, spin: 'slight' },
  { id: 'pyramid', label: 'Pyramid', title: 'Mesoamerican step pyramid', culture: 'Americas', layer: 1, spin: 'none' },
  { id: 'rondavel', label: 'Rondavel', title: 'Southern African round hut', culture: 'Sub-Saharan African', layer: 1, spin: 'full' },
  { id: 'riad', label: 'Riad', title: 'North African courtyard house', culture: 'Middle Eastern & North African', layer: 1, spin: 'none' },
  { id: 'mosque', label: 'Mosque', title: 'Domed mosque with minaret', culture: 'Middle Eastern & North African', layer: 1, spin: 'none' },
  { id: 'villa', label: 'Villa', title: 'Mediterranean villa', culture: 'Mediterranean', layer: 1, spin: 'slight' },
  { id: 'temple', label: 'Temple', title: 'Classical columned temple', culture: 'Mediterranean', layer: 1, spin: 'slight' },
  { id: 'roundhouse', label: 'Roundhouse', title: 'Celtic roundhouse', culture: 'Northern European', layer: 1, spin: 'full' },
  { id: 'chalet', label: 'Chalet', title: 'Alpine chalet', culture: 'Northern European', layer: 1, spin: 'slight' },
  { id: 'onion', label: 'Onion Dome', title: 'Slavic onion-domed church', culture: 'Northern European', layer: 1, spin: 'none' },
  { id: 'igloo', label: 'Igloo', title: 'Arctic snow house', culture: 'Arctic', layer: 1, spin: 'full' },
  { id: 'stilt', label: 'Stilt House', title: 'Southeast Asian / Pacific stilt house', culture: 'Tropical', layer: 1, spin: 'slight' },
  { id: 'burrow', label: 'Burrow', title: 'Halfling hill burrow', culture: 'Fantasy', layer: 1, spin: 'slight' },
  { id: 'shellhouse', label: 'Snail-shell House', title: 'A mermaid’s house in a winding shell', culture: 'Merfolk', layer: 1, spin: 'full' },
  { id: 'scallophouse', label: 'Scallop House', title: 'A house under a scallop shell', culture: 'Merfolk', layer: 1, spin: 'slight' },
  { id: 'coralhouse', label: 'Coral House', title: 'A round house overgrown with coral', culture: 'Merfolk', layer: 1, spin: 'full' },
  { id: 'pearldome', label: 'Pearl Dome', title: 'A garden under a dome of glass', culture: 'Merfolk', layer: 1, spin: 'full' },
  { id: 'seaspire', label: 'Shell Spire', title: 'A tall tower of shell', culture: 'Merfolk', layer: 1, spin: 'full' },
  { id: 'coralpalace', label: 'Coral Palace', title: 'The palace of the sea queen', culture: 'Merfolk', layer: 1, spin: 'none' },
  { id: 'atlantishouse', label: 'Marble House', title: 'A house of Atlantis', culture: 'Atlantis', layer: 1, spin: 'slight' },
  { id: 'atlantistower', label: 'Light Tower', title: 'A tower with a glowing pearl', culture: 'Atlantis', layer: 1, spin: 'full' },
  { id: 'atlantistemple', label: 'Sea Temple', title: 'The temple of the trident', culture: 'Atlantis', layer: 1, spin: 'none' },
  { id: 'atlantisdome', label: 'Crystal Dome', title: 'A hall under a crystal dome', culture: 'Atlantis', layer: 1, spin: 'full' },
  { id: 'atlantispalace', label: 'Sea King’s Palace', title: 'Terraces of columns under a green dome', culture: 'Atlantis', layer: 1, spin: 'none' },
];
export const CULTURE_NAMES = [...new Set(CULTURE_BUILDINGS.map((a) => a.culture))];

export const ALL_ASSETS = [...Object.values(ASSETS).flat(), ...CULTURE_BUILDINGS];
const PAINT = { ...BUILDINGS, ...NATURE, ...CULTURES, ...SEA, ...SEA_BED };
export const findAsset = (id) => ALL_ASSETS.find((a) => a.id === id);

export function initialRotation(asset, r = Math.random) {
  if (asset.spin === 'full') return r() * Math.PI * 2;
  if (asset.spin === 'slight') return (r() - 0.5) * 0.3;
  return 0;
}

// Each stamp is rendered once into a crisp sprite and reused.
const SPRITE_SCALE = 2;
const cache = new Map();
export const spriteOf = (stamp) => sprite(stamp); // → { canvas, box: how wide it is in map units, key }
function sprite(stamp) {
  const key = `${stamp.stampId}|${stamp.seed}|${Math.round(stamp.size)}|${stamp.variant}|${stamp.tint || ''}|${stamp.tintAmt ?? ''}`;
  if (cache.has(key)) return cache.get(key);
  const asset = findAsset(stamp.stampId);
  const box = Math.ceil(stamp.size * 1.6);
  const c = document.createElement('canvas');
  c.width = c.height = box * SPRITE_SCALE;
  const ctx = c.getContext('2d');
  ctx.scale(SPRITE_SCALE, SPRITE_SCALE);
  ctx.translate(box / 2, box / 2);
  PAINT[asset.draw || asset.id]?.(ctx, stamp.size, rng(stamp.seed), stamp.variant || 0);
  if (stamp.tint) tintCanvas(c, stamp.tint, stamp.tintAmt ?? 0.8);
  if (cache.size > 600) cache.clear();
  const out = { canvas: c, box, key };
  cache.set(key, out);
  return out;
}

// Recolour an element while keeping its shading: take the hue and saturation of
// `color`, keep the artwork's own light and dark, then restore its outline.
function tintCanvas(c, color, amt) {
  const mask = document.createElement('canvas');
  mask.width = c.width; mask.height = c.height;
  mask.getContext('2d').drawImage(c, 0, 0);
  const ctx = c.getContext('2d');
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = amt;
  ctx.globalCompositeOperation = 'color';
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'destination-in';
  ctx.drawImage(mask, 0, 0);
  ctx.restore();
}

export function drawStampOnMap(ctx, stamp) {
  if (stamp.stampId === 'label') return drawLabel(ctx, stamp);
  const asset = findAsset(stamp.stampId);
  if (!asset) return;
  const { canvas, box } = sprite(stamp);
  ctx.save();
  ctx.translate(stamp.x, stamp.y);
  // Shadow falls down-right regardless of the stamp's rotation
  ctx.shadowColor = asset.layer === 0 ? 'rgba(0,0,0,0.18)' : 'rgba(0,0,0,0.45)';
  // Shadow values are in device pixels; the map canvas renders at 2×.
  ctx.shadowBlur = stamp.size * 0.24;
  ctx.shadowOffsetX = stamp.size * 0.14;
  ctx.shadowOffsetY = stamp.size * 0.18;
  ctx.rotate(stamp.rot || 0);
  ctx.drawImage(canvas, -box / 2, -box / 2, box, box);
  ctx.restore();
}

function drawLabel(ctx, stamp) {
  ctx.save();
  ctx.translate(stamp.x, stamp.y);
  ctx.rotate(stamp.rot || 0);
  ctx.font = `600 ${Math.round(stamp.size * 0.6)}px Georgia, 'Times New Roman', serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(2, stamp.size * 0.12);
  ctx.strokeStyle = 'rgba(245,235,210,0.9)';
  ctx.strokeText(stamp.text || '', 0, 0);
  ctx.fillStyle = stamp.tint || '#2a1c10';
  ctx.fillText(stamp.text || '', 0, 0);
  ctx.restore();
}