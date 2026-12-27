import { itemDef, itemParts, partLabel } from '@/lib/floorplanItems';

// The colours of what stands on a floorplan, one by one: those its drawing uses, and (more, from usePieceHues)
// those only its room shows. Furniture keeps them as color and colors; small decor as color, and d and cs in its d3.
//   → [{ key: 'main' or its first part's name, label, col: as it comes, at: [the names it is kept under] }]
export function huesOf(item, more = []) {
  if (item.kind === 'decor') { const main = more.find((r) => r.at.includes('c')); return [{ key: 'main', label: 'Main', col: main?.col || itemDef('decor').col, at: ['c'] }, ...more.filter((r) => r !== main)]; }
  const drawn = itemParts(item.kind).map((x) => ({ key: x.key, label: partLabel(x.key), col: x.col, at: [x.key] })), had = new Set(drawn.flatMap((x) => x.at)), names = new Set(drawn.map((x) => x.label));
  return [...drawn, ...more.flatMap((r) => { const at = r.at.filter((k) => k !== 'c' && !had.has(k)); if (!at.length) return []; let label = r.label; for (let n = 2; names.has(label); n++) label = `${r.label} ${n}`; names.add(label); return [{ ...r, key: at[0], label, at }]; })];
}
// the colour chosen for it, if one was
export const hueOf = (item, r) => { for (const k of r.at) { const c = k === 'main' || k === 'c' ? item.color : item.kind !== 'decor' ? item.colors?.[k] : k === 'd' ? item.d3?.d : item.d3?.cs?.[k]; if (c) return c; } return undefined; };
// what changes when it is given another (undefined: the usual one)
export function huePatch(item, r, col) {
  if (r.at.includes('main') || r.at.includes('c')) return { color: col };
  const put = (was) => { const c = { ...was }; for (const k of r.at) if (k !== 'd') { if (col) c[k] = col; else delete c[k]; } return Object.keys(c).length ? c : undefined; };
  if (item.kind !== 'decor') return { colors: put(item.colors) };
  const d3 = { ...item.d3, cs: put(item.d3?.cs), ...(r.at.includes('d') ? { d: col } : {}) }; for (const k of ['cs', 'd']) if (d3[k] === undefined) delete d3[k]; return { d3 };
}
export const plainHues = (item) => { if (item.kind !== 'decor') return { color: undefined, colors: undefined }; const { cs: _cs, d: _d, ...d3 } = item.d3 || {}; return { color: undefined, d3 }; };
