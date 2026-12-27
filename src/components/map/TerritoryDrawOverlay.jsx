import React, { useEffect, useRef, useState } from 'react';
import { X, Undo2, Check } from 'lucide-react';

// Click to place border points; click the first point (or Finish / Enter) to close the outline.
// With `getSnapper`, points snap to the coastline, rivers and other borders' corners.
export default function TerritoryDrawOverlay({ width, height, zoom = 1, onFinish, onCancel, getSnapper = null, onWheel, hint = 'Click to place border points', extra = null }) {
  const ref = useRef(null);
  const snapperRef = useRef(null);
  useEffect(() => { snapperRef.current = getSnapper ? getSnapper() : null; }, [!!getSnapper]);
  const [pts, setPts] = useState([]);
  const [hover, setHover] = useState(null);

  const pos = (e) => {
    const r = ref.current.getBoundingClientRect();
    let p = [(e.clientX - r.left) * (width / r.width), (e.clientY - r.top) * (height / r.height)];
    const hit = snapperRef.current?.(p, 12 / zoom);
    if (hit) p = hit.point;
    return [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10];
  };
  const finish = () => { if (pts.length >= 3) onFinish(pts); };

  useEffect(() => {
    const onKey = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
      if (e.key === 'Escape') onCancel();
      else if (e.key === 'Enter') finish();
      else if (e.key === 'Backspace') setPts((p) => p.slice(0, -1));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const onClick = (e) => {
    const p = pos(e);
    if (pts.length >= 3 && Math.hypot(p[0] - pts[0][0], p[1] - pts[0][1]) < 12) { onFinish(pts); return; }
    setPts([...pts, p]);
  };

  const line = [...pts, ...(hover ? [hover] : [])].map((p) => p.join(',')).join(' ');
  return (
    <div ref={ref} className="absolute inset-0 z-20" style={{ cursor: 'crosshair' }}
      onClick={onClick} onWheel={onWheel} onPointerMove={(e) => setHover(pos(e))} onPointerLeave={() => setHover(null)}>
      <svg className="pointer-events-none absolute inset-0" width={width} height={height}>
        {pts.length > 0 && <polyline points={line} fill="rgba(251,191,36,0.15)" stroke="#fbbf24" strokeWidth={2} strokeDasharray="6 4" />}
        {pts.map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r={i === 0 && pts.length >= 3 ? 6 : 3.5} fill={i === 0 ? '#fbbf24' : '#fff'} stroke="#000" strokeWidth={1} />)}
      </svg>
      <div onClick={(e) => e.stopPropagation()}
        className="absolute left-1/2 top-3 flex -translate-x-1/2 items-center gap-2 rounded-full px-3 py-1 text-xs"
        style={{ background: 'rgba(10,10,20,0.85)', color: 'rgba(230,235,245,0.95)' }}>
        {hint} · click the first point to close{getSnapper ? ' · snaps to coasts & rivers' : ''}
        {extra}
        <button onClick={() => setPts((p) => p.slice(0, -1))} disabled={!pts.length} className="rounded-full p-0.5 hover:bg-white/20 disabled:opacity-30" title="Undo last point"><Undo2 className="h-3 w-3" /></button>
        <button onClick={finish} disabled={pts.length < 3} className="rounded-full p-0.5 hover:bg-white/20 disabled:opacity-30" title="Finish border"><Check className="h-3 w-3" /></button>
        <button onClick={onCancel} className="rounded-full p-0.5 hover:bg-white/20" title="Cancel"><X className="h-3 w-3" /></button>
      </div>
    </div>
  );
}