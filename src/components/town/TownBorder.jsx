import React, { useState } from 'react';

// A town's border on its own map: the land outside is dimmed. While editing, corners can be
// dragged, added (the small dots between them) and taken away (double-click).
//   walled: a wall or fence stands on it, which shows it well enough
export default function TownBorder({ edge, W, H, zoom = 1, editing = false, walled = false, onChange }) {
  const [drag, setDrag] = useState(null), pts = drag?.pts || edge, line = pts.map((p) => p.join(',')).join(' ');
  const start = (e, i, from = pts) => {
    if (e.button) return; e.stopPropagation(); e.preventDefault(); const svg = e.currentTarget.ownerSVGElement, r = svg.getBoundingClientRect(); let now = from, moved = from !== pts; setDrag({ pts: now });
    const go = (ev) => { moved = true; now = now.map((p, k) => (k === i ? [Math.round(Math.max(4, Math.min(W - 4, ((ev.clientX - r.left) / r.width) * W))), Math.round(Math.max(4, Math.min(H - 4, ((ev.clientY - r.top) / r.height) * H)))] : p)); setDrag({ pts: now }); };
    const end = () => { window.removeEventListener('pointermove', go); window.removeEventListener('pointerup', end); setDrag(null); if (moved) onChange(now); }; window.addEventListener('pointermove', go); window.addEventListener('pointerup', end);
  };
  return (
    <svg className="pointer-events-none absolute inset-0" width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
      <path fillRule="evenodd" fill="rgba(8,12,22,0.42)" d={`M0,0H${W}V${H}H0Z M${pts.map((p) => p.join(',')).join('L')}Z`} />
      {!walled && <><polygon points={line} fill="none" stroke="rgba(20,16,8,0.45)" strokeWidth={5 / zoom} strokeLinejoin="round" /><polygon points={line} fill="none" stroke="#fff1c9" strokeWidth={2.5 / zoom} strokeLinejoin="round" /></>}
      {editing && pts.map((p, i) => { const n = pts[(i + 1) % pts.length], m = [Math.round((p[0] + n[0]) / 2), Math.round((p[1] + n[1]) / 2)]; return (
        <g key={i} className="pointer-events-auto" style={{ cursor: 'move' }}>
          {!drag && <circle cx={m[0]} cy={m[1]} r={5 / zoom} fill="#fff1c9" opacity={0.75} onPointerDown={(e) => start(e, i + 1, [...pts.slice(0, i + 1), m, ...pts.slice(i + 1)])}><title>Drag to add a corner</title></circle>}
          <circle cx={p[0]} cy={p[1]} r={8 / zoom} fill="hsl(var(--primary))" stroke="#fff" strokeWidth={2 / zoom} onPointerDown={(e) => start(e, i)} onDoubleClick={() => pts.length > 3 && onChange(pts.filter((_, k) => k !== i))}><title>Drag to move · double-click to take away</title></circle>
        </g>); })}
    </svg>);
}
