// What a paved road or square is laid with: the same patterns the rooms are painted with (see room/finishes.js),
// each with the colour it usually has. Dirt tracks have a look of their own and no surface.
export const SURFACES = [
  ['cobbles', 'Cobblestones', '#b3aa9b'], ['flags', 'Flagstones', '#cbc4b5'], ['paving', 'Mossy paving', '#b9bda6'], ['blocks', 'Stone blocks', '#bdb5a5'], ['fitted', 'Fitted stone', '#b8b1a4'],
  ['bricks', 'Bricks', '#b0664a'], ['herring', 'Herringbone', '#b57a56'], ['chevron', 'Chevron stone', '#bba98c'], ['tiles', 'Tiles', '#d3cdc0'], ['hex', 'Hexagons', '#c3bdb0'], ['chequer', 'Chequered', '#e2dccd'],
  ['marble', 'Marble', '#ece8df'], ['mosaic', 'Mosaic', '#d9c9a8'], ['zellige', 'Star tiles', '#7fa9a6'], ['meander', 'Greek key', '#d8cbb0'], ['boards', 'Boardwalk', '#a5815a'],
  ['concrete', 'Concrete', '#b9b8b3'], ['adobe', 'Packed earth', '#c49a6c'], ['rock', 'Bare rock', '#a39c90'], ['plating', 'Metal plating', '#9aa4ad'],
];
const BY = new Map(SURFACES.map((s) => [s[0], s])), HEX = /^#[0-9a-f]{6}$/i;
export const canPave = (style) => style === 'paved' || style === 'area';
export const usualHue = (k) => (BY.get(k) || SURFACES[0])[2];
export const surfaceName = (k) => (BY.get(k) || SURFACES[0])[1];
// → { k, c }: the pattern of a road and its colour, or null for one that has none (a track, a canal, a sea lane)
export const surfaceOf = (r) => { if (!canPave(r?.style)) return null; const k = BY.has(r.surface) ? r.surface : SURFACES[0][0]; return { k, c: HEX.test(r.color || '') ? r.color.toLowerCase() : usualHue(k) }; };
export const darker = (hex, by = 0.6) => `#${[1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * by).toString(16).padStart(2, '0')).join('')}`;
