import { planDesign } from '@/lib/room/planLook';
import { hasPlan } from './planPieces';
import { pieceOf } from './pieces';
import { huesIn, swatchesOf } from './hues';
import { buildPiece, buildPlan, createPaints, tonesOf } from '.';

// The colours a thing of a floorplan has in its room, read from its shape there. type, look: of the building and the room
//   → [{ key, label, col, at }], as in lib/itemHues.js
let paints = null;
export function roomHues(item, type, look, like = null) { // like: what some stairs are made like (lib/stairTheme.js)
  const small = item.kind === 'decor', k = small ? item.d3?.k : 'plan'; if (small ? !pieceOf(k) || k === 'label' : !hasPlan(item.kind)) return []; paints ||= createPaints();
  const tones = tonesOf(planDesign(type, look), 'plan'), it = small ? { ...item.d3, k } : { k, q: item.kind, w: 1.524 * (item.w || 1), d: 1.524 * (item.h || 1), v: item.d3?.v, hi: item.d3?.hi, st: item.d3?.st, wy: item.d3?.wy, rl: item.d3?.rl };
  const g = small ? buildPiece(k, it, tones, paints) : buildPlan(it, { high: 2.7, open: false, stairTheme: () => like }, tones, paints); return swatchesOf(huesIn({ ...it, like }, g.children, tones)).map((r) => ({ key: r.id === 'c' ? 'main' : r.id, label: r.label, col: r.hex, at: r.parts.map((p) => p.at) }));
}
