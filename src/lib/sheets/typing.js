import { editText, parseInput } from '@/lib/sheets/format';
import * as W from '@/lib/sheets/workbook';

// Text typed into the cell at `at` ({ r, c }) of sheet si, where `old` was before → the new workbook
export function typed(wb, si, at, old, text) {
  if (text === editText(old)) return wb;
  const p = parseInput(text, old?.s?.nf || '');
  const s = p.nf && !old?.s?.nf ? W.style({ ...old?.s, nf: p.nf }) : old?.s;
  if (p.f) {
    const bare = p.f.replace(/"(?:[^"]|"")*"/g, ''), open = (bare.match(/\(/g) || []).length - (bare.match(/\)/g) || []).length;
    return W.putCells(wb, si, [{ ...at, cell: { f: p.f + ')'.repeat(Math.max(0, open)), s } }]);
  }
  return W.putCells(wb, si, [{ ...at, cell: { v: p.v, s, ...(old?.l && p.v !== null ? { l: old.l } : {}) } }]);
}
