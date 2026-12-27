import React from 'react';

const INK = '#4a3018';
const PAPER = '#ead9b3';

// Compass rose and title cartouche drawn on the map in the Ancient theme
// (in map units, so they scale with the map like the rest of the drawing).
export default function AncientMapDecor({ width, height, title }) {
  const r = Math.min(width, height) * 0.075;
  const cx = width - r * 1.6, cy = r * 1.6;
  const pts = (n, R, rr) => Array.from({ length: n * 2 }, (_, i) => {
    const a = (Math.PI / n) * i - Math.PI / 2, rad = i % 2 ? rr : R;
    return `${cx + Math.cos(a) * rad},${cy + Math.sin(a) * rad}`;
  }).join(' ');
  const cw = Math.min(width * 0.32, 260), ch = cw * 0.42, bx = width * 0.05, by = height - ch - height * 0.06;
  return (
    <svg className="pointer-events-none absolute inset-0" width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
      <g stroke={INK} fill="none" strokeLinejoin="round">
        <circle cx={cx} cy={cy} r={r * 0.92} strokeWidth={1} />
        <circle cx={cx} cy={cy} r={r * 0.78} strokeWidth={0.6} />
        <polygon points={pts(8, r * 0.7, r * 0.18)} fill={PAPER} strokeWidth={0.8} />
        <polygon points={pts(4, r * 1.05, r * 0.16)} fill={PAPER} strokeWidth={1} />
        {[0, 1, 2, 3].map((i) => {
          const a = (Math.PI / 2) * i - Math.PI / 2;
          return <polygon key={i} fill={INK} stroke="none"
            points={`${cx},${cy} ${cx + Math.cos(a) * r * 1.05},${cy + Math.sin(a) * r * 1.05} ${cx + Math.cos(a + 0.5) * r * 0.16},${cy + Math.sin(a + 0.5) * r * 0.16}`} />;
        })}
        <circle cx={cx} cy={cy} r={r * 0.06} fill={INK} />
      </g>
      {[['N', 0, -1], ['E', 1, 0], ['S', 0, 1], ['W', -1, 0]].map(([l, dx, dy]) => (
        <text key={l} x={cx + dx * r * 1.32} y={cy + dy * r * 1.32} textAnchor="middle" dominantBaseline="middle"
          fontFamily='"IM Fell English SC", Georgia, serif' fontSize={r * 0.34} fill={INK}>{l}</text>
      ))}
      {title && (
        <g>
          <path d={`M${bx},${by + ch * 0.12} Q${bx - ch * 0.12},${by + ch / 2} ${bx},${by + ch * 0.88}
                    L${bx + cw},${by + ch * 0.88} Q${bx + cw + ch * 0.12},${by + ch / 2} ${bx + cw},${by + ch * 0.12} Z`}
            fill={PAPER} fillOpacity={0.92} stroke={INK} strokeWidth={1.4} />
          <path d={`M${bx + 6},${by + ch * 0.2} L${bx + cw - 6},${by + ch * 0.2} M${bx + 6},${by + ch * 0.8} L${bx + cw - 6},${by + ch * 0.8}`}
            stroke={INK} strokeWidth={0.6} />
          <circle cx={bx - ch * 0.06} cy={by + ch / 2} r={ch * 0.07} fill="none" stroke={INK} strokeWidth={1} />
          <circle cx={bx + cw + ch * 0.06} cy={by + ch / 2} r={ch * 0.07} fill="none" stroke={INK} strokeWidth={1} />
          <text x={bx + cw / 2} y={by + ch / 2} textAnchor="middle" dominantBaseline="middle"
            fontFamily='"IM Fell English SC", Georgia, serif' fontSize={Math.min(ch * 0.34, (cw * 1.5) / Math.max(4, title.length))} fill={INK}
            letterSpacing="0.08em">{title}</text>
        </g>
      )}
    </svg>
  );
}
