import { TREES, partsOf, treeShape } from '@/lib/landscape/trees';

// Every tree and bush of the 3D map's tree brushes, to plant one at a time on a
// floorplan or in a 3D room, indoors or out. Each is a plan item `t_<kind>`; its
// leaves are its main colour and its trunk the part `t_<kind>_bark`.
export const TREE_GROUP = 'Trees & bushes';
const SQ = 1.524, METRES = 9; // a tree of the brushes, about 1 high, stands about 9 m
export const TREE_KINDS = Object.keys(TREES);
export const treeKey = (kind) => `t_${kind}`;
export const barkKey = (kind) => `t_${kind}_bark`;

// its shape's size, in the brushes' units: { wide, high, cx, cz }
const sizes = new Map();
export function treeSize(kind) {
  if (!sizes.has(kind)) { const b = treeShape(kind, true).boundingBox; sizes.set(kind, { wide: Math.max(0.05, b.max.x - b.min.x, b.max.z - b.min.z), high: b.max.y, cx: (b.max.x + b.min.x) / 2, cz: (b.max.z + b.min.z) / 2 }); }
  return sizes.get(kind);
}

export const TREE_HUES = Object.fromEntries(TREE_KINDS.flatMap((k) => [[treeKey(k), TREES[k].leaf], [barkKey(k), TREES[k].bark]]));
export const TREE_LABELS = Object.fromEntries(TREE_KINDS.map((k) => [barkKey(k), partsOf(k)[0]]));
export const TREE_TONES = Object.fromEntries(TREE_KINDS.flatMap((k) => [[treeKey(k), 'treeleaf'], [barkKey(k), TREES[k].group === 5 ? 'sleekbark' : 'treebark']]));

// a crop stands as tall as it does in a field, and is listed with the things of a farm
const metresFor = (kind) => (TREES[kind].high ? TREES[kind].high / treeSize(kind).high : METRES);
export const CROP_GROUP = 'Crops & orchards';

// The items, drawn from above. helpers: the plan's own drawing helpers
export const treeItems = ({ circ, star }) => TREE_KINDS.map((kind) => {
  const T = TREES[kind], wide = Math.max(0.5, Math.min(6, Math.round(((treeSize(kind).wide * metresFor(kind)) / SQ) * 2) / 2));
  return {
    key: treeKey(kind), label: T.name, group: T.group === 6 ? CROP_GROUP : TREE_GROUP, w: wide, h: wide, col: T.leaf,
    draw(ctx, w, h, col, lw, k) {
      const bark = k(barkKey(kind), T.bark), r = Math.min(w, h) / 2;
      if (T.group === 6 && T.low) { // a little bed of it, in rows
        for (const y of [-0.62, 0, 0.62]) { ctx.beginPath(); ctx.moveTo(-r * 0.92, y * r); ctx.lineTo(r * 0.92, y * r); ctx.strokeStyle = bark; ctx.lineWidth = lw * 1.4; ctx.stroke(); for (const x of [-0.68, -0.22, 0.24, 0.7]) circ(ctx, x * r, y * r, r * 0.21, col, lw * 0.7); }
        return;
      }
      if (T.group === 3) { circ(ctx, -r * 0.3, -r * 0.2, r * 0.55, col, lw); circ(ctx, r * 0.32, -r * 0.1, r * 0.5, col, lw); circ(ctx, 0, r * 0.3, r * 0.5, col, lw); return; }
      if (T.group === 1) star(ctx, 0, 0, r, 14, col, lw);
      else if (T.group === 2) star(ctx, 0, 0, r, 7, col, lw);
      else if (T.group === 4 || T.group === 5) { circ(ctx, 0, 0, r, col, lw); circ(ctx, 0, 0, r * 0.55, col, lw * 0.6); }
      else star(ctx, 0, 0, r, 9, col, lw);
      circ(ctx, 0, 0, Math.max(r * 0.12, lw), bark, lw * 0.5);
    },
  };
});