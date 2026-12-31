// Great walls and fences drawn anywhere on a map. Each is kept as a road of the style 'wall' (see isWall in roadPath): its points are
// the line it follows, `surface` its kind, `color` its colour, and `width` how high it is compared with what is usual for that kind.
//   high, thick: metres · skin: the pattern it is built of (see room/finishes) · far: whether it still shows from very far off
//   towers: one every so many metres · gate: what stands over a road that leads through it
export const WALL_KINDS = [
  { key: 'great', label: 'Great wall', high: 7.5, thick: 5.5, hue: '#b3a78f', skin: 'blocks', towers: 130, gate: 'arch', far: true, note: 'A walk along the top, battlements and square watchtowers' },
  { key: 'stone', label: 'City wall', high: 5, thick: 1.7, hue: '#a8a195', skin: 'blocks', towers: 60, gate: 'arch', far: true, note: 'Battlements and round towers' },
  { key: 'ice', label: 'Wall of ice', high: 70, thick: 22, hue: '#c4e0ee', skin: 'rock', far: true, note: 'A cliff of ice at the edge of the world' },
  { key: 'brick', label: 'Brick wall', high: 2.4, thick: 0.45, hue: '#a9634a', skin: 'bricks', note: 'With a coping and piers' },
  { key: 'dry', label: 'Dry stone wall', high: 1.3, thick: 0.65, hue: '#a7a194', skin: 'fitted', note: 'Low, for fields and moors' },
  { key: 'hedge', label: 'Hedge', high: 1.8, thick: 1.2, hue: '#527a3a', skin: 'shag', note: 'Clipped and green' },
  { key: 'palisade', label: 'Palisade', high: 3.4, thick: 0.45, hue: '#83613f', skin: 'bark', gate: 'beam', note: 'Pointed logs, side by side' },
  { key: 'fence', label: 'Wooden fence', high: 1.2, thick: 0.14, hue: '#94724b', skin: 'grain', note: 'Posts and rails' },
  { key: 'picket', label: 'Picket fence', high: 1.1, thick: 0.1, hue: '#eeeae0', skin: 'grain', note: 'Pointed boards' },
  { key: 'iron', label: 'Iron railing', high: 1.9, thick: 0.07, hue: '#2e3236', skin: 'plain', note: 'Spiked bars' },
];
const BY = new Map(WALL_KINDS.map((w) => [w.key, w])), HEX = /^#[0-9a-f]{6}$/i;
export const TALL = [0.4, 4]; // how low and how high it can be made
export const wallKind = (r) => {
  const k = BY.get(r?.surface) || WALL_KINDS[0], by = Math.max(TALL[0], Math.min(TALL[1], Number(r?.width) || 1)), c = HEX.test(r?.color || '') ? r.color.toLowerCase() : k.hue;
  return { ...k, by, high: k.high * by, c }; // (its colour: c)
};
export const wallName = (r) => r?.name || wallKind(r).label;
