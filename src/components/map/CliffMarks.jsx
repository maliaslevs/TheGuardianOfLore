import React, { useMemo } from 'react';
import { bilinearSample } from '@/lib/noise';
import { cavesOf, goodCave } from '@/lib/landscape/caveList';
import { goodCliff } from '@/lib/landscape/cliffs';

// The cliffs of the 3D map, marked on the flat one as printed maps do: a line along the edge with short ticks
// pointing down the drop. The marks keep their size on the screen. Where a cliff was smoothed away since, none are drawn.
//   lines: [[x, y, x, y, …], …] in map units · terrain: the land as it is drawn · step: changes when the land did
const LEAST = 0.0025, GAP = 5, TICK = 5, MOST = 6000; // GAP, TICK: in screen pixels
export function cliffMarks(lines, { heightmap, cols, rows }, W, H, zoom, sea) {
  const at = (x, y) => Math.max(sea - 0.01, bilinearSample(heightmap, cols, rows, Math.max(0, Math.min(cols - 1, (x / W) * (cols - 1))), Math.max(0, Math.min(rows - 1, (y / H) * (rows - 1))))), look = (3 * W) / (cols - 1);
  let edge = '', ticks = '', n = 0; const f = (v) => v.toFixed(3);
  for (const l of lines) {
    let left = 0, pen = false;
    for (let i = 2; i < l.length; i += 2) {
      const ax = l[i - 2], ay = l[i - 1], dx = l[i] - ax, dy = l[i + 1] - ay, len = Math.hypot(dx, dy); if (!len) continue;
      const nx = -dy / len, ny = dx / len, gap = Math.max(GAP / zoom, W / 4000);
      const mx = ax + dx / 2, my = ay + dy / 2, fall = at(mx - nx * look, my - ny * look) - at(mx + nx * look, my + ny * look); // above 0: down on the right of the line
      if (Math.abs(fall) < LEAST) { pen = false; continue; }
      if (!pen) { edge += `M${f(ax)},${f(ay)}`; pen = true; } edge += `L${f(l[i])},${f(l[i + 1])}`;
      const way = (Math.sign(fall) * TICK) / zoom; let d = left;
      for (; d < len && n < MOST; d += gap, n++) { const x = ax + (dx * d) / len, y = ay + (dy * d) / len; ticks += `M${f(x)},${f(y)}l${f(nx * way)},${f(ny * way)}`; }
      left = Math.max(0, d - len);
    }
  }
  return { edge, ticks };
}

export default function CliffMarks({ lines, terrain, width, height, zoom, seaLevel, step }) {
  const level = 2 ** (Math.round(Math.log2(zoom) * 2) / 2); // (worked out again only when the zoom has clearly changed)
  const marks = useMemo(() => (terrain && lines.length ? cliffMarks(lines.filter(goodCliff), terrain, width, height, level, seaLevel) : null), [lines, terrain, width, height, level, seaLevel, step]);
  if (!marks?.edge) return null;
  return (
    <svg data-cliffs className="pointer-events-none absolute inset-0" width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={{ overflow: 'visible' }} aria-hidden="true">
      <path d={marks.edge} fill="none" stroke="#3b2a1c" strokeOpacity={0.85} strokeWidth={1.8} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      <path d={marks.ticks} fill="none" stroke="#3b2a1c" strokeOpacity={0.7} strokeWidth={1.1} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

// The lakes that lie above the sea, as the 3D map keeps them (see landscape/lakes)
export function LakeMarks({ lakes, width, height }) {
  const d = useMemo(() => lakes.map(({ line }) => { let p = ''; for (let i = 0; i < line.length; i += 2) p += `${i ? 'L' : 'M'}${line[i].toFixed(4)},${line[i + 1].toFixed(4)}`; return `${p}Z`; }).join(''), [lakes]);
  return (
    <svg data-lakes className="pointer-events-none absolute inset-0" width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={{ overflow: 'visible' }} aria-hidden="true">
      <path d={d} fill="#5b97bd" fillOpacity={0.95} stroke="#2f5d7c" strokeWidth={1.2} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

// The caves dug on the 3D map: how far they run under the ground, faintly, and a dark arch at the first way in.
//   caves: [[x, y, r, h, v], …] as kept with the map (see landscape/caves)
export function CaveMarks({ caves, width, height, zoom }) {
  const list = useMemo(() => { const good = caves.filter(goodCave).map(([x, y, r, h, v]) => ({ x, z: y, r, y: h * width, v: v * width })); return cavesOf(good); }, [caves, width]);
  if (!list.length) return null; const k = 1 / zoom, least = 1.2 * k;
  return (
    <svg data-caves className="pointer-events-none absolute inset-0" width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={{ overflow: 'visible' }} aria-hidden="true">
      <g opacity={0.28} fill="#1d1510">{list.map((c) => c.filter((b) => b.r > least).map((b, i) => <circle key={`${i}-${b.x}`} cx={b.x} cy={b.z} r={b.r} />))}</g>
      {list.map(([m]) => <path key={`${m.x},${m.z}`} transform={`translate(${m.x} ${m.z}) scale(${k})`} d="M-6 4.5V0a6 6 0 0 1 12 0v4.5z" fill="#1d1510" stroke="#f1e6cd" strokeWidth={1.4} strokeLinejoin="round" />)}
    </svg>
  );
}
