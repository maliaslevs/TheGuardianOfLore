import { ringAround, simpler } from '@/lib/placeBorders';
import { footprint } from '@/lib/landscape/buildingArt';
import { TOWN_M, settlementModel } from '@/lib/landscape/settlement';
import { serializeTownDoc } from './townDoc';
import { streetLine, streetsOf } from './streets';

// A border for a place that has none yet, round everything on its map. → { edge, at }: `at` is the
// spot that already stands on its pin, so the place does not shift on the 3D map.
export function borderRound(map, doc, buildings, kind) {
  const W = map.width || 800, H = map.height || 600, spots = [
    ...buildings.map(({ pin, map: m }) => { const f = footprint(m, pin.building_look); return { x: pin.x, y: pin.y, r: Math.hypot(f.width, f.depth) / 2 / TOWN_M + 24 }; }),
    ...doc.stamps.filter((s) => s.stampId !== 'label').map((s) => ({ x: s.x, y: s.y, r: s.size * 0.6 + 16 })),
    ...streetsOf(doc).flatMap((s) => streetLine(s).filter((_, i) => i % 3 === 0).map(([x, y]) => ({ x, y, r: s.w / 2 + 10 }))),
    ...doc.strokes.filter((s) => s.t !== 'water').flatMap((s) => Array.from({ length: s.p.length >> 1 }, (_, i) => ({ x: s.p[i * 2], y: s.p[i * 2 + 1], r: s.s / 2 + 8 }))),
  ];
  const ring = spots.length ? ringAround(spots) : Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2 + 0.2; return [W / 2 + Math.cos(a) * W * 0.36, H / 2 + Math.sin(a) * H * 0.36]; });
  const edge = simpler(ring.map(([x, y]) => [Math.max(6, Math.min(W - 6, x)), Math.max(6, Math.min(H - 6, y))]), 5).map((p) => p.map(Math.round));
  const m = settlementModel({ ...map, canvas_data: serializeTownDoc(doc) }, kind, buildings.map(({ pin }) => ({ x: pin.x, y: pin.y, r: 6 / TOWN_M / 1.6 }))), at = m.drawn || buildings.length ? m.middle.map((v) => Math.round(v * 100) / 100) : [W / 2, H / 2]; Object.values(m.geo).forEach((g) => g.dispose());
  return { edge, at };
}
