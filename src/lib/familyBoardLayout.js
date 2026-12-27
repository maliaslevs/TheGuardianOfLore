import { buildFamily, layoutFamily } from '@/lib/familyTree';

export const BOARD_CARD_W = 200;
export const BOARD_CARD_H = 68;
export const BOARD_GAP_X = 34;
export const BOARD_GAP_Y = 108;
export const BOARD_CLUSTER_GAP = 64;
export const BOARD_PAD = 60;

const parentKey = (family, id) => [...(family.parents.get(id) || [])].sort().join('|');

// Founders that share a child belong to the same couple, so they stay side by side.
function coupleCluster(row, family) {
  const ids = new Set(row.map((c) => c.id));
  const root = new Map(row.map((c) => [c.id, c.id]));
  const find = (id) => {
    const p = root.get(id);
    if (p === id || !p) return id;
    const top = find(p);
    root.set(id, top);
    return top;
  };
  family.parents.forEach((set) => {
    const pair = [...set].filter((p) => ids.has(p));
    pair.slice(1).forEach((p) => { const a = find(pair[0]), b = find(p); if (a !== b) root.set(a, b); });
  });
  return (id) => find(id);
}

function groupCouples(row, family) {
  const clusterOf = coupleCluster(row, family);
  const groups = new Map();
  [...row].sort((a, b) => a.title.localeCompare(b.title)).forEach((c) => {
    const k = clusterOf(c.id);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(c);
  });
  return [...groups.values()].flat();
}

// Children sit under their parents: siblings share a parent set, so each family
// line lands in its own patch of the row, next to the other families.
function orderByParents(row, family, xOf) {
  const anchor = (c) => {
    const xs = [...(family.parents.get(c.id) || [])].map((p) => xOf.get(p)).filter((v) => v !== undefined);
    return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : Number.MAX_SAFE_INTEGER;
  };
  return [...row].sort((a, b) => (anchor(a) - anchor(b))
    || parentKey(family, a.id).localeCompare(parentKey(family, b.id))
    || a.title.localeCompare(b.title));
}

// One position per character for the board: generations stacked, couples together,
// and each family group separated from the next.
export function arrangeCharacters(characters) {
  if (!characters || !characters.length) return {};
  const family = buildFamily(characters);
  const { pos } = layoutFamily(characters, (c) => c.order ?? 0);
  const rows = [];
  characters.forEach((c) => {
    const g = pos[c.id]?.gen ?? 0;
    (rows[g] = rows[g] || []).push(c);
  });

  const xOf = new Map();
  const out = {};
  rows.forEach((row, g) => {
    if (!row) return;
    const ordered = g === 0 ? groupCouples(row, family) : orderByParents(row, family, xOf);
    const clusterOf = g === 0 ? coupleCluster(row, family) : (c) => parentKey(family, c.id);
    let x = BOARD_PAD;
    let prev = null;
    ordered.forEach((c) => {
      const cluster = clusterOf(c.id);
      if (prev !== null && cluster !== prev) x += BOARD_CLUSTER_GAP;
      out[c.id] = { x, y: BOARD_PAD + g * (BOARD_CARD_H + BOARD_GAP_Y) };
      xOf.set(c.id, x);
      prev = cluster;
      x += BOARD_CARD_W + BOARD_GAP_X;
    });
  });
  return out;
}