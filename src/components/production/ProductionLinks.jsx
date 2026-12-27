import React from 'react';

// Curved links between the two columns, highlighted around the hovered node.
export default function ProductionLinks({ links, inY, outY, x0, x1, height, hovered, colorFor }) {
  const mid = (x0 + x1) / 2;
  return (
    <svg className="pointer-events-none absolute inset-0" width="100%" height={height}>
      {links.map((l, i) => {
        const y0 = inY.get(l.from), y1 = outY.get(l.to);
        if (y0 === undefined || y1 === undefined) return null;
        const on = hovered && (hovered === l.from || hovered === l.to);
        const off = hovered && !on;
        const color = colorFor(l);
        return (
          <g key={i} opacity={off ? 0.08 : on ? 1 : 0.45}>
            <path d={`M${x0},${y0} C${mid},${y0} ${mid},${y1} ${x1},${y1}`} fill="none" stroke={color} strokeWidth={on ? 2.5 : 1.5} />
            {on && l.quantity && (
              <text x={mid} y={(y0 + y1) / 2 - 4} textAnchor="middle" fontSize="10" fill={color}>{l.quantity}</text>
            )}
          </g>
        );
      })}
    </svg>
  );
}