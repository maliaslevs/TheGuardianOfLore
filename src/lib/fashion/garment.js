import * as THREE from 'three';
import { bodyShape, mix, soft } from '@/lib/character/body/shape';
import { BONES } from '@/lib/character/rig/skeleton';
import { belt, buckle, corset, lacing, neckline, tape, trousers } from './cut';
import { bodice, calm, cloth as drawn, fall, lie, sewSkirt, sleeve } from './sew';

// Sews a garment for a body: from what it is cut like (see `cutOf` in design.js) to what is drawn. Nothing here needs a page,
// so that it can be done in the background (sewWorker.js).
//   measures: { dims, rest, curve, neckTop, stand: { bone: where it is while they stand [16] }, rods, floor }
//   → { meshes: [{ mat, at: { position, … }, index }], small: [[at, index, kind]], skirts: [{ mat, … }] }
const { abs, max, min } = Math;
const pack = (g) => ({ at: Object.fromEntries(Object.entries(g.attributes).map(([k, a]) => [k, [a.array, a.itemSize]])), index: Uint32Array.from(g.index.array) });

const cloth = (N, o) => { const n = N.pos.length / 3, how = { pins: N.pins, still: N.still, rounds: 18, melt: N.melt || 0 }; calm(N.pos, N.tri, n, how); if (N.x) calm(N.x, N.tri, n, how); return drawn(N, { deep: 0.006, dark: 0.5, ...o }); };

// the lines a garment ends at, which whoever puts it on needs as well
export function linesOf(cut, S) {
  const Y = S.y, { kind } = cut, n = cut.neck && { style: cut.neck.style, deep: 0.05 + 0.15 * cut.neck.deep, wide: mix(0.064, 0.118, cut.neck.wide) }; if (n) n.back = n.style === 'v' ? 0.02 : 0.02 + 0.5 * (n.deep - 0.03);
  const sl = cut.sleeve, L = sl?.long ?? 0, to = !sl || sl.style === 'none' ? 0 : { fitted: 0.42 + 1.5 * L, loose: 0.42 + 1.45 * L, puff: 0.62 + 1.25 * L, bell: 0.9 + 1.02 * L, bishop: 1.3 + 0.64 * L }[sl.style];
  const legs = cut.leg ? mix(0.6, 1.93, cut.leg.long) : 0, beltY = kind === 'top' ? Y.hips + 0.065 : Y.waist - 0.012, floor = Y.waist - 0.022, long = !cut.skirt ? 0 : kind === 'top' ? mix(0.2, 0.52, cut.skirt.long) : mix(0.4, floor, cut.skirt.long);
  return { neck: n, to, beltY, long, skirtTop: kind === 'top' ? beltY - 0.002 : Y.waist - (cut.corset ? 0.02 : 0.009), leg: !cut.leg ? 0 : cut.tuck && legs > cut.tuck - 0.1 ? cut.tuck : legs };
}
// Where it surely lies over the skin → (x, y, z, info, layer): is this hidden?
export function coverOf(cut, S) {
  const Y = S.y, L = linesOf(cut, S), T = L.neck && tape(S), inner = cut.shirt ? { ...L.neck, deep: L.neck.deep * 0.78, wide: L.neck.wide * 0.9, back: L.neck.back * 0.8 } : L.neck, cn = T && neckline(T, inner), bell = cut.sleeve?.style === 'bell', sleeveTo = cut.shirt && L.to < 1.5 ? 1.8 : L.to - (bell ? 0.4 : 0.15), low = cut.kind === 'top' ? { waist: Y.waist - 0.03, hips: Y.hips, thigh: L.beltY - 0.04 }[cut.hem] : Y.waist - 0.05, edge = S.sides.L.S0.x * 0.86, skirtLow = L.skirtTop - L.long + 0.14;
  return (x, y, z, i, layer) => {
    if (layer === 'boots') return cut.kind !== 'top' && !!L.long && y > skirtLow && y < L.skirtTop && i.arm > 0.02; if (!['skin', 'shorts', 'band'].includes(layer)) return false;
    if (cn && layer === 'band') return true;
    if (cn) { if (i.arm < i.trunk) { if (L.to && i.armAt < sleeveTo && (i.armAt > 0.25 || cn(x, y, z) > 0.012)) return true; } else if (y > low && cn(x, y, z) > 0.012 && (L.to || abs(x) < edge)) return true; }
    if (L.long && cut.kind !== 'top' && y < L.skirtTop - 0.02 && y > skirtLow && i.arm > 0.02) return true;
    return !!L.leg && y < Y.waist - 0.05 && i.arm > 0.02 && (y > Y.crotch - 0.02 || i.legAt < L.leg - 0.12);
  };
}

export function sew(cut, measures) {
  const S = bodyShape(measures.dims, measures.rest, measures.curve, measures.neckTop), one = new THREE.Matrix4(), Y = S.y, { kind, stiff } = cut, L = linesOf(cut, S), meshes = [], small = [], skirts = [];
  const rig = { group: { matrixWorld: one }, joints: Object.fromEntries(BONES.map((b) => [b.id, { matrixWorld: new THREE.Matrix4().fromArray(measures.stand[b.id]) }])), rods: () => measures.rods, floor: measures.floor };
  const add = (g, mat) => meshes.push({ mat, ...pack(g) }), bits = (l) => { for (const [g, k] of l) small.push([...Object.values(pack(g)), k]); };
  const upper = kind === 'top' || kind === 'dress', tunic = kind === 'top' && cut.hem === 'thigh', loose = kind === 'top' && cut.hem !== 'waist', point = cut.waist === 'point';

  if (upper) {
    const { neck } = L, base = (cut.hem === 'hips' && loose ? 0.0135 : loose ? 0.0105 : kind === 'dress' && !cut.corset ? 0.006 : cut.corset ? 0.002 : 0.006) + (cut.shirt ? 0.0035 : 0), F = cut.fit, cor = cut.corset ? corset(S, { off: 0.0185 + base }) : null;
    const hem = cor ? (t) => Y.waist - 0.045 - 0.07 * soft(0.55, 0.15, abs(t)) : kind === 'dress' ? (point ? (t) => Y.waist - 0.018 - 0.062 * soft(1.2, 0.1, abs(t)) ** 2.2 : () => Y.waist - 0.02) : tunic ? () => L.beltY : cut.hem === 'hips' ? () => Y.hips - 0.015 : () => Y.waist - 0.045;
    const N = bodice(S, { off: base + 0.0085, ease: 1.03 + 0.3 * F, tall: 1.012 + (kind === 'dress' ? (cut.belt ? 0 : 0.02) : 0.05) * F * (cor ? 2 : 1), draw: F > 0.6 ? 0.95 : 1, hold: !(kind === 'top' && cut.hem === 'hips'), neck, hem, fast: cor?.over });
    const st = cut.sleeve.style, f = cut.sleeve.full ?? 0, { to } = L, sl = {
      fitted: { wide: () => 1.16 + 0.12 * f, full: 1, long: 1.02, cap: -0.01, band: 0 }, loose: { wide: (v) => 1.24 + 0.4 * f + 0.14 * v, full: 1, long: 1.03, cap: -0.01, band: 0, start: () => 0.4 },
      puff: { wide: () => 1.7 + 1.5 * f, full: 1.6 + f, long: 1.08, cap: 0.03 + 0.06 * f, band: 0.05, s: 0.0072, pleat: 0.028 }, bell: { wide: (v) => 1.12 + (1.2 + 3.4 * f) * soft(0.5, 1, v) ** 1.5, full: 1, long: 1.04, cap: -0.01, band: 0, start: (v) => 0.3 + 0.5 * v },
      bishop: { wide: (v) => 1.2 + (0.35 + 1.1 * f) * soft(0.45, 0.9, v), full: 1, long: 1.07 + 0.09 * f, cap: -0.01, band: 0.04 } }[st];
    if (st !== 'puff') N.melt = 10;
    if (sl) for (const k of [0, 1]) sleeve(S, N, k, { snug: base + 0.0055, ...sl, to });
    fall(rig, S, N, { off: base, stiff: stiff * (st === 'puff' ? 0.9 : 1), puff: st === 'puff' ? 2.4 : 0, swing: st === 'puff' ? 0.2 : st === 'bell' ? 0.7 : 0, time: 1.3 });
    if (cut.shirt) {
      const inner = { ...neck, deep: neck.deep * 0.78, wide: neck.wide * 0.9, back: neck.back * 0.8 }, cv = neckline(N.tape, neck), short = to < 1.5, U = bodice(S, { off: 0.0075, ease: 1.03, hem: () => Y.waist, neck: inner, hold: true });
      if (short) { for (const k of [0, 1]) sleeve(S, U, k, { to: 1.94, wide: (v) => 1.2 + 0.8 * soft(max(0.5, to / 1.94), 0.92, v), full: 1.04, long: 1.15, band: 0.04 }); fall(rig, S, U, { stiff: 0.2 }); } else lie(S, U);
      add(cloth(U, { hide: (x, y, z, t) => (t === undefined ? cv(x, y, z) > 0.02 : t < to - 0.06) }), 'shirt'); for (const c of U.more || []) add(cloth(lie(S, c)), 'shirt');
    }
    add(cloth(N, cor ? { hide: cor.over } : {}), 'main'); for (const c of N.more || []) add(cloth(lie(S, c)), 'main');
    if (cor) { add(cor.geo(), 'corset'); bits(lacing(S, cor.at, { from: cor.low + 0.05, to: cor.high - 0.016, half: () => 0.03, times: 7 })); }
    if (cut.lace && neck.style === 'v' && !cor) { const d = neck.deep, half = (y) => 0.017 + (neck.wide - 0.022) * max(0, (y - (Y.neck - d + 0.02)) / d); bits(lacing(S, (x, y, z) => [N.tape.body(x, y, z), base + 0.011, 0, 0, 0, 1], { from: Y.neck - d * 0.97, to: Y.neck - d * 0.45, half, times: 3 })); }
    if (cut.belt) { const b = belt(S, { y: L.beltY, off: base + (tunic ? 0.031 : kind === 'dress' ? 0.034 : 0.026) }); add(b.geo(), 'belt'); bits(buckle(S, b.at, L.beltY - 0.006)); }
  }
  const { skirt } = cut, full = skirt?.full ?? 0;
  if (tunic) skirts.push({ mat: 'tail', ...sewSkirt(rig, S, { top: L.skirtTop, long: L.long, full: 1.2 + 0.4 * full, foot: 1.75 + 0.9 * full, off: 0.021, clear: 0.04, over: 0.03, stiff, pad: 0.05 }) });
  else if (skirt) {
    const long = L.long, far = long / (Y.waist - 0.022), pt = cut.corset ? 0.069 : point ? 0.055 : 0, flare = (0.05 + 0.16 * full) * mix(0.55, 1, far), foot = max((1.5 + 2.1 * full) * mix(0.72, 1, far), 1.12 * 2 * Math.PI * (0.16 + flare)), split = !!skirt.split;
    if (split) skirts.push({ mat: 'under', ...sewSkirt(rig, S, { top: L.skirtTop - 0.011, long: max(0.2, long - 0.064), full: 1.3, foot: min(1.9, foot), clear: 0.02, stiff: 0.45, off: 0.01, point: max(0, pt - 0.005), pad: 0.036, show: (v) => 0.3 + 0.35 * v, under: (v) => 0.004 + 0.5 * flare * v * v }) });
    skirts.push({ mat: 'skirt', ...sewSkirt(rig, S, { top: L.skirtTop, long, full: 1.25 + 0.95 * full, foot, stiff, off: kind === 'skirt' ? 0.019 : 0.013, point: pt, open: split ? [0.16, 0.6] : null, clear: split ? 0.042 : 0.026, pad: split ? 0.08 : 0.04, under: (v) => 0.012 + 0.018 * soft(0, 0.15, v) + flare * v ** 1.5 }) });
    if (kind === 'skirt') add(belt(S, { y: L.skirtTop - 0.004, high: 0.03, off: 0.0235 }).geo(), 'band');
  }
  if (kind === 'trousers') { add(trousers(S, { to: L.leg, off: 0.0105, ease: 0.004 + 0.034 * cut.leg.wide, tuck: !!cut.tuck && L.leg === cut.tuck }).geo(), 'main'); add(belt(S, { y: Y.waist - 0.036, high: 0.034, off: 0.0165 }).geo(), 'band'); }
  return { meshes, small, skirts };
}
// everything in it that can be handed over instead of copied
export const buffersOf = (g) => { const l = new Set(), go = (x) => { if (ArrayBuffer.isView(x)) l.add(x.buffer); else if (x && typeof x === 'object') Object.values(x).forEach(go); }; go(g); return [...l]; };
