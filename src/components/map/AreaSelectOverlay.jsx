import React, { useState } from 'react';
import { X, PenLine, Hexagon } from 'lucide-react';
import { parsePoints } from '@/lib/territoryTexture';
import { pointInPolygon } from '@/lib/borderSnap';
import TerritoryDrawOverlay from '@/components/map/TerritoryDrawOverlay';

const polyArea = (p) => Math.abs(p.reduce((a, [x, y], i) => { const [x2, y2] = p[(i + 1) % p.length]; return a + x * y2 - x2 * y; }, 0)) / 2;
const pill = { background: 'rgba(10,10,20,0.85)', color: 'rgba(230,235,245,0.95)' };

// Choose what a new sub-map is cut from: draw its outline like a kingdom
// border (points snap to coasts and rivers), or click an existing kingdom to
// use its borders. The land outside the outline is faded on the sub-map.
export default function AreaSelectOverlay({ width, height, zoom = 1, label, territories = [], getSnapper = null, onWheel, onSelectOutline, onSelectTerritory, onCancel }) {
  const shapes = territories.map((t) => ({ t, pts: parsePoints(t.points) })).filter((s) => s.pts.length >= 3);
  const canPick = !!onSelectTerritory && shapes.length > 0;
  const [mode, setMode] = useState('draw'); // 'draw' | 'pick'
  const [hoverId, setHoverId] = useState(null);

  const switchBtn = canPick && (
    <button onClick={(e) => { e.stopPropagation(); setMode((m) => (m === 'draw' ? 'pick' : 'draw')); }}
      className="flex items-center gap-1 rounded-full px-2 py-0.5 hover:bg-white/20"
      title={mode === 'draw' ? 'Use an existing kingdom or region instead' : 'Draw the outline yourself'}>
      {mode === 'draw' ? <><Hexagon className="h-3 w-3" /> Use a kingdom</> : <><PenLine className="h-3 w-3" /> Draw outline</>}
    </button>
  );

  if (mode === 'draw') {
    return (
      <TerritoryDrawOverlay width={width} height={height} zoom={zoom} getSnapper={getSnapper} onWheel={onWheel}
        hint={`Draw the outline of the new ${label}`} extra={switchBtn}
        onFinish={onSelectOutline} onCancel={onCancel} />
    );
  }

  // The smallest territory under the point, so a duchy inside a kingdom can be picked.
  const territoryAt = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    const p = [(e.clientX - r.left) * (width / r.width), (e.clientY - r.top) * (height / r.height)];
    return shapes.filter((s) => pointInPolygon(p, s.pts)).sort((a, b) => polyArea(a.pts) - polyArea(b.pts))[0] || null;
  };
  return (
    <div className="absolute inset-0 z-20" style={{ cursor: 'pointer', background: 'rgba(5,10,20,0.25)' }}
      onPointerMove={(e) => setHoverId(territoryAt(e)?.t.id || null)}
      onPointerLeave={() => setHoverId(null)}
      onClick={(e) => { const hit = territoryAt(e); if (hit) onSelectTerritory(hit.t); }}
      onWheel={onWheel}>
      <svg className="pointer-events-none absolute inset-0" width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
        {shapes.map(({ t, pts }) => (
          <polygon key={t.id} points={pts.map((p) => p.join(',')).join(' ')}
            fill={hoverId === t.id ? 'rgba(251,191,36,0.28)' : 'transparent'}
            stroke={hoverId === t.id ? '#fbbf24' : 'rgba(251,191,36,0.45)'} strokeWidth={hoverId === t.id ? 3 : 1.5} strokeDasharray={hoverId === t.id ? undefined : '5 4'} />
        ))}
      </svg>
      <div onClick={(e) => e.stopPropagation()} className="absolute left-1/2 top-3 flex -translate-x-1/2 items-center gap-2 rounded-full px-3 py-1 text-xs" style={pill}>
        Click a kingdom or region to use its borders for the new {label}{hoverId && <b className="ml-1">· {shapes.find((s) => s.t.id === hoverId)?.t.name}</b>}
        {switchBtn}
        <button onClick={onCancel} className="rounded-full p-0.5 hover:bg-white/20" title="Cancel"><X className="h-3 w-3" /></button>
      </div>
    </div>
  );
}
