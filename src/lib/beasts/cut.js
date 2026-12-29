import { bonesOf } from './bones';
import { extrasOf } from './extras';
import { skinOf } from './skin';
import { readBeast } from './spec';

const ORDER = ['skin', 'coat', 'coat2', 'hair', 'plume', 'horn', 'eye', 'spark', 'web'];
// All the numbers of its body, which is the slow part: it needs no page, so it may be done in the background (see workshop.js)
//   → { at: { position, normal … }, idx, groups: [[from, how many, material]], low: its lowest point }
export function cutBeast(spec, fine = 1) {
  const s = readBeast(spec), S = bonesOf(s), skin = skinOf(s, S, fine), all = [{ ...skin, mat: 'skin' }, ...extrasOf(s, S, skin)];
  const pos = [], nor = [], col = [], coat = [], strand = [], si = [], sw = [], idx = [], groups = [];
  const add = (a, b) => { for (let i = 0; i < b.length; i++) a.push(b[i]); };
  for (const m of ORDER) { const l = all.filter((g) => g.mat === m); if (!l.length) continue; const start = idx.length; for (const g of l) { const from = pos.length / 3, n = g.pos.length / 3; add(pos, g.pos); add(nor, g.nor); add(col, g.col); for (let i = 0; i < n * 2; i++) strand.push(g.strand ? g.strand[i] : 0); if (m === 'skin') { add(coat, g.coat); add(si, g.si); add(sw, g.sw); } else for (let i = 0; i < n; i++) { coat.push(m === 'coat2' ? 0.7 : m === 'coat' ? 0.35 : 0); si.push(g.bones[i], 0, 0, 0); sw.push(1, 0, 0, 0); } for (let i = 0; i < g.idx.length; i++) idx.push(g.idx[i] + from); } groups.push([start, idx.length - start, m]); }
  let low = 9; for (let i = 1; i < skin.pos.length; i += 3) if (skin.pos[i] < low) low = skin.pos[i];
  return { at: { position: new Float32Array(pos), normal: new Float32Array(nor), color: new Float32Array(col), coat: new Float32Array(coat), strand: new Float32Array(strand), skinWeight: new Float32Array(sw), skinIndex: new Uint16Array(si) }, idx: new Uint32Array(idx), groups, low };
}
