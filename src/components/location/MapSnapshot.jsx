import React from 'react';
import { parsePoints } from '@/lib/territoryTexture';

// A cut of a map's saved snapshot, centred on a pin or framed round a border,
// with the pin or border drawn over it. A map with no snapshot yet shows the
// pin or border on a plain ground.
const ASPECT = 16 / 9;

export default function MapSnapshot({ map, pin = null, border = null, className = '' }) {
  const W = map?.width || 800, H = map?.height || 600;
  const poly = border ? parsePoints(border.points) : [];
  let fx = W / 2, fy = H / 2, vw = W;
  if (poly.length >= 3) {
    const xs = poly.map((p) => p[0]), ys = poly.map((p) => p[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    fx = (x0 + x1) / 2; fy = (y0 + y1) / 2;
    vw = Math.max((x1 - x0) * 1.35, (y1 - y0) * 1.35 * ASPECT, W / 8);
  } else if (pin) {
    fx = pin.x; fy = pin.y; vw = W / 3.5;
  }
  vw = Math.min(vw, W);
  const vh = vw / ASPECT;
  const sx = W > vw ? Math.max(0, Math.min(W - vw, fx - vw / 2)) : (W - vw) / 2;
  const sy = H > vh ? Math.max(0, Math.min(H - vh, fy - vh / 2)) : (H - vh) / 2;
  const box = { left: `${(-sx / vw) * 100}%`, top: `${(-sy / vh) * 100}%`, width: `${(W / vw) * 100}%`, height: `${(H / vh) * 100}%` };
  const r = vw * 0.022;
  const colour = border?.color || pin?.color || '#e11d48';

  return (
    <div className={`relative w-full overflow-hidden ${className}`} style={{ aspectRatio: `${ASPECT}`, background: 'hsl(var(--muted))' }}>
      {map?.preview_url && <img src={map.preview_url} alt="" draggable={false} className="absolute max-w-none select-none" style={box} />}
      <svg className="pointer-events-none absolute" style={box} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
        {poly.length >= 3 && (
          <polygon points={poly.map((p) => p.join(',')).join(' ')} fill={colour} fillOpacity="0.22" stroke={colour} strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
        )}
        {pin && (
          <g>
            <circle cx={pin.x} cy={pin.y} r={r * 1.9} fill={colour} fillOpacity="0.25" />
            <circle cx={pin.x} cy={pin.y} r={r} fill={colour} stroke="#fff" strokeWidth="2" vectorEffect="non-scaling-stroke" />
          </g>
        )}
      </svg>
      {!map?.preview_url && (
        <span className="absolute bottom-1 right-2 text-[10px]" style={{ color: 'hsl(var(--muted-foreground))' }}>Open the map once to save its picture</span>
      )}
    </div>
  );
}
