import React from 'react';

// Floating islands hovering over this map: each shows as its shadow, with
// its name and level; clicking one opens it.
//   islands: [{ id, name, level, cx, cy, rx, ry, angle }] in this map's units
export default function SkyIslandMarkers({ islands = [], width: W, height: H, zoom = 1, onOpen }) {
  if (!islands.length) return null;
  const k = 1 / zoom;
  return (
    <svg className="pointer-events-none absolute inset-0" width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ overflow: 'visible' }}>
      {islands.map((s) => (
        <g key={s.id}>
          <ellipse cx={s.cx} cy={s.cy} rx={s.rx} ry={s.ry} transform={`rotate(${s.angle} ${s.cx} ${s.cy})`}
            fill="rgba(10,16,30,0.22)" stroke="rgba(255,255,255,0.8)" strokeWidth={1.5 * k} strokeDasharray={`${6 * k} ${4 * k}`} />
          <g transform={`translate(${s.cx} ${s.cy}) scale(${k})`} style={{ pointerEvents: 'auto', cursor: onOpen ? 'pointer' : 'default' }}
            onClick={() => onOpen?.(s.id)} onMouseDown={(e) => e.stopPropagation()}>
            <title>{`${s.name} floats overhead (${s.level})${onOpen ? ' · click to open it' : ''}`}</title>
            <rect x={-70} y={-13} width={140} height={26} rx={13} fill="rgba(10,14,26,0.82)" />
            <path d="M-58 4 a5 5 0 0 1 2 -9.6 a7 7 0 0 1 13.2 -1.4 a5 5 0 0 1 3.8 11 z" fill="#e6eefb" />
            <text x={-34} y={-1} fill="#fff" fontSize={11} fontWeight="600" style={{ fontFamily: 'system-ui, sans-serif' }}>
              {s.name.length > 16 ? `${s.name.slice(0, 15)}…` : s.name}
            </text>
            <text x={-34} y={10} fill="rgba(220,230,245,0.8)" fontSize={8.5} style={{ fontFamily: 'system-ui, sans-serif' }}>{s.level}</text>
          </g>
        </g>
      ))}
    </svg>
  );
}
