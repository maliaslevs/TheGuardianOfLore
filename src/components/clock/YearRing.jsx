import React, { useRef } from 'react';

// The year as a ring, in the colours the calendar gives its seasons, with a hand on today. Drag it round to another day.
//   year: from yearOf (lib/seasons) · now: from the clock · onDay(day of the year), or null when it can't be moved
const R = 62, W = 13, C = 80, spot = (k, r) => { const a = k * Math.PI * 2 - Math.PI / 2; return [C + Math.cos(a) * r, C + Math.sin(a) * r]; };
const arc = (a, b, r) => { const [x0, y0] = spot(a, r), [x1, y1] = spot(b, r); return `M${x0.toFixed(2)},${y0.toFixed(2)}A${r},${r} 0 ${b - a > 0.5 ? 1 : 0} 1 ${x1.toFixed(2)},${y1.toFixed(2)}`; };
export default function YearRing({ year, now, onDay }) {
  const el = useRef(null), Y = year.days, k = (now.day + now.share) / Y, day = now.sun.day, s = now.sun.along;
  const drag = (e) => { if (!onDay || (e.type === 'pointermove' && !e.currentTarget.hasPointerCapture?.(e.pointerId))) return; if (e.type === 'pointerdown') e.currentTarget.setPointerCapture?.(e.pointerId); const b = el.current.getBoundingClientRect(), x = e.clientX - b.left - b.width / 2, y = e.clientY - b.top - b.height / 2; onDay(Math.floor((((Math.atan2(y, x) + Math.PI / 2) / (Math.PI * 2) + 1) % 1) * Y)); };
  const [hx, hy] = spot(k, R + W * 0.85), [h2x, h2y] = spot(k, R - W * 0.85);
  return (
    <svg ref={el} viewBox="0 0 160 160" className="h-40 w-40 shrink-0 touch-none select-none" style={{ cursor: onDay ? 'pointer' : 'default' }} aria-hidden="true" onPointerDown={drag} onPointerMove={drag}>
      <circle cx={C} cy={C} r={R} fill="none" stroke="hsl(var(--muted))" strokeWidth={W} />
      {year.runs.map((r) => r.season && (r.days >= Y ? <circle key={r.start} cx={C} cy={C} r={R} fill="none" stroke={r.season.color} strokeWidth={W} /> : <path key={r.start} d={arc(r.start / Y, (r.start + r.days) / Y, R)} fill="none" stroke={r.season.color} strokeWidth={W} />))}
      {year.months.length > 1 && year.months.map((m, i) => { const [a, b] = spot(m.start / Y, R - W / 2), [c, d] = spot(m.start / Y, R + W / 2); return <line key={i} x1={a} y1={b} x2={c} y2={d} stroke="hsl(var(--popover))" strokeWidth={1.5} />; })}
      {/* the sky just now: the sun or the moon on its way over */}
      <defs><linearGradient id="gol-ring-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={now.sky.top} /><stop offset="1" stopColor={now.sky.low} /></linearGradient><clipPath id="gol-ring-in"><circle cx={C} cy={C} r={R - W} /></clipPath></defs>
      <g clipPath="url(#gol-ring-in)"><rect x="0" y="0" width="160" height="160" fill="url(#gol-ring-sky)" />
        {now.sky.stars > 0.4 && [[52, 60], [70, 48], [98, 52], [110, 68], [60, 78], [86, 64]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="0.9" fill="#fff" opacity={now.sky.stars} />)}
        <circle cx={C + Math.cos(Math.PI * s) * 38} cy={106 - Math.sin(Math.PI * s) * 56} r={day ? 7 : 5.5} fill={day ? '#ffe9a8' : '#e6ecff'} /><rect x="0" y="107" width="160" height="60" fill={now.season?.color || '#5f7f57'} /><rect x="0" y="107" width="160" height="60" fill="#10160f" opacity={0.28 + now.sky.night * 0.4} />
      </g>
      <text x={C} y={124} textAnchor="middle" fontSize="13" fontWeight="700" fill="#fff" style={{ fontVariantNumeric: 'tabular-nums' }}>{now.time}</text>
      <line x1={hx} y1={hy} x2={h2x} y2={h2y} stroke="hsl(var(--popover))" strokeWidth={7} strokeLinecap="round" /><line x1={hx} y1={hy} x2={h2x} y2={h2y} stroke="hsl(var(--popover-foreground))" strokeWidth={3.5} strokeLinecap="round" />
    </svg>
  );
}
