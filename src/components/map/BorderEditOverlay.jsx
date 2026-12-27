import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Trash2, X, Type, Check, RotateCcw } from 'lucide-react';
import { splineD } from '@/lib/curvedText';
import { parsePoints } from '@/lib/territoryTexture';
import { round1 } from '@/lib/borderSnap';

const SNAP_PX = 12; // snap reach in screen pixels

// Borders mode: click a border to select it, drag its points, click a "+" on
// an edge to add a point, right-click (or select + Delete) to remove one.
// Points snap to the coastline, rivers and other borders' corners.
export default function BorderEditOverlay({ territories, width, height, zoom = 1, selectedId, onSelect, onChange, getSnapper, snapOn, onToggleSnap, onDrawNew, onNamePath, panHandlers = {}, barTarget = null }) {
  const svgRef = useRef(null);
  const [drag, setDrag] = useState(null); // { id, index, pts, snapped }
  const [activePt, setActivePt] = useState(null);
  const snapperRef = useRef(null);
  const selected = territories.find((t) => t.id === selectedId);
  const selPts = drag?.id === selectedId ? drag.pts : selected ? parsePoints(selected.points) : [];

  const [nameDraw, setNameDraw] = useState(null); // points of a name path being drawn
  const [nameHover, setNameHover] = useState(null);
  useEffect(() => { setActivePt(null); setNameDraw(null); }, [selectedId]);
  const finishName = () => {
    const pts = (nameDraw || []).filter((p, i, a) => i === 0 || Math.hypot(p[0] - a[i - 1][0], p[1] - a[i - 1][1]) > 0.8);
    if (pts.length >= 2 && selected) onNamePath?.(selected.id, pts);
    setNameDraw(null);
  };

  const toMap = (e) => {
    const r = svgRef.current.getBoundingClientRect();
    return [(e.clientX - r.left) * (width / r.width), (e.clientY - r.top) * (height / r.height)];
  };

  const snap = (p) => {
    if (!snapOn || !snapperRef.current) return { point: p, kind: null };
    const hit = snapperRef.current(p, SNAP_PX / zoom);
    return hit || { point: p, kind: null };
  };

  const startDrag = (e, index, pts) => {
    e.stopPropagation();
    e.preventDefault();
    if (e.button !== 0) return;
    snapperRef.current = snapOn ? getSnapper?.(selectedId) : null;
    setActivePt(index);
    setDrag({ id: selectedId, index, pts, snapped: null, moved: false });
  };

  useEffect(() => {
    if (!drag) return;
    const move = (e) => {
      const { point, kind } = snap(toMap(e));
      setDrag((d) => d && { ...d, moved: true, snapped: kind ? point : null, pts: d.pts.map((p, i) => (i === d.index ? [round1(point[0]), round1(point[1])] : p)) });
    };
    const up = () => {
      setDrag((d) => {
        if (d?.moved) onChange(d.id, d.pts);
        return null;
      });
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    return () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); };
  }, [!!drag, snapOn, zoom]);

  const removePoint = (index) => {
    if (selPts.length <= 3) return;
    onChange(selectedId, selPts.filter((_, i) => i !== index));
    setActivePt(null);
  };

  useEffect(() => {
    const onKey = (e) => {
      if (['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName) || e.target.isContentEditable) return;
      if (nameDraw) {
        if (e.key === 'Enter') finishName();
        else if (e.key === 'Escape') setNameDraw(null);
        else if (e.key === 'Backspace') { e.preventDefault(); setNameDraw((d) => d.slice(0, -1)); }
        return;
      }
      if (e.key === 'Escape') { onSelect(null); return; }
      if ((e.key === 'Delete' || e.key === 'Backspace') && activePt != null && selected) { e.preventDefault(); removePoint(activePt); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const r = 5 / zoom;
  return (
    <>
      <svg ref={svgRef} className="absolute inset-0" width={width} height={height} viewBox={`0 0 ${width} ${height}`}
        style={{ pointerEvents: 'none', zIndex: 12, overflow: 'visible' }}>
        {territories.map((t) => {
          const pts = t.id === selectedId ? selPts : parsePoints(t.points);
          if (pts.length < 3) return null;
          const sel = t.id === selectedId;
          return (
            <polygon key={t.id} points={pts.map((p) => p.join(',')).join(' ')}
              fill={sel ? t.color : 'transparent'} fillOpacity={sel ? 0.18 : 0}
              stroke={sel ? '#fde047' : 'transparent'} strokeWidth={sel ? 2 / zoom : 0}
              style={{ pointerEvents: 'all', cursor: 'pointer' }}
              onClick={() => onSelect(t.id)}
              {...panHandlers} />
          );
        })}
        {selected && selPts.length >= 3 && (
          <g>
            {selPts.map((p, i) => {
              const q = selPts[(i + 1) % selPts.length];
              const mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2;
              return (
                <g key={`m${i}`} style={{ pointerEvents: 'all', cursor: 'copy' }}
                  onPointerDown={(e) => {
                    const next = [...selPts.slice(0, i + 1), [round1(mx), round1(my)], ...selPts.slice(i + 1)];
                    startDrag(e, i + 1, next);
                  }}>
                  <title>Drag to add a point here</title>
                  <circle cx={mx} cy={my} r={r * 0.8} fill="rgba(17,24,39,0.75)" stroke="#fde047" strokeWidth={1 / zoom} />
                  <path d={`M${mx - r * 0.45},${my}H${mx + r * 0.45}M${mx},${my - r * 0.45}V${my + r * 0.45}`} stroke="#fde047" strokeWidth={1.2 / zoom} />
                </g>
              );
            })}
            {selPts.map((p, i) => (
              <circle key={`v${i}`} cx={p[0]} cy={p[1]} r={i === activePt ? r * 1.3 : r}
                fill={i === activePt ? '#fde047' : '#ffffff'} stroke="#111827" strokeWidth={1.5 / zoom}
                style={{ pointerEvents: 'all', cursor: 'move' }}
                onPointerDown={(e) => startDrag(e, i, selPts)}
                onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); removePoint(i); }}>
                <title>Drag to move · right-click to remove</title>
              </circle>
            ))}
            {selected.label_path && !nameDraw && (() => {
              try { const np = JSON.parse(selected.label_path); return <path d={splineD(np)} fill="none" stroke="#a78bfa" strokeWidth={1.5 / zoom} strokeDasharray={`${4 / zoom} ${3 / zoom}`} />; } catch { return null; }
            })()}
            {drag?.snapped && (
              <circle cx={drag.snapped[0]} cy={drag.snapped[1]} r={r * 2} fill="none" stroke="#22d3ee" strokeWidth={2 / zoom} />
            )}
          </g>
        )}
      </svg>
      {nameDraw && (
        <>
          <svg className="pointer-events-none absolute inset-0" width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={{ zIndex: 14, overflow: 'visible' }}>
            {(nameDraw.length > 0) && <path d={splineD([...nameDraw, ...(nameHover ? [nameHover] : [])])} fill="none" stroke="#a78bfa" strokeWidth={2.5 / zoom} strokeDasharray={`${6 / zoom} ${4 / zoom}`} />}
            {nameDraw.map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r={3.5 / zoom} fill="#a78bfa" stroke="#111827" strokeWidth={1 / zoom} />)}
          </svg>
          <div className="absolute inset-0" style={{ zIndex: 15, cursor: 'crosshair' }}
            onClick={(e) => { const p = snap(toMap(e)).point; setNameDraw((d) => [...d, [round1(p[0]), round1(p[1])]]); }}
            onDoubleClick={(e) => { e.preventDefault(); finishName(); }}
            onPointerMove={(e) => setNameHover(snap(toMap(e)).point)}
            onWheel={panHandlers.onWheel} />
        </>
      )}
      {barTarget && createPortal(<div className="absolute left-1/2 top-3 z-20 flex -translate-x-1/2 items-center gap-2 rounded-full px-3 py-1 text-xs"
        style={{ background: 'rgba(10,10,20,0.85)', color: 'rgba(230,235,245,0.95)' }}
        onMouseDown={(e) => e.stopPropagation()}>
        {nameDraw ? (
          <>
            <span>Draw the line <b>{selected?.name}</b> follows · click points (they snap to coasts and borders) · double-click or Enter to finish</span>
            <button onClick={finishName} disabled={nameDraw.length < 2} className="rounded-full p-0.5 hover:bg-white/20 disabled:opacity-30" title="Finish"><Check className="h-3 w-3" /></button>
            <button onClick={() => setNameDraw(null)} className="rounded-full p-0.5 hover:bg-white/20" title="Cancel"><X className="h-3 w-3" /></button>
          </>
        ) : selected
          ? <span>Editing <b>{selected.name}</b> · drag points, + adds, right-click removes</span>
          : <span>Click a border to edit its points</span>}
        {selected && !nameDraw && onNamePath && (
          <>
            <button onClick={() => { snapperRef.current = snapOn ? getSnapper?.(null) : null; setNameDraw([]); }}
              className="flex items-center gap-1 rounded-full px-2 py-0.5 hover:bg-white/20" title="Place the name by hand along a curve (it can follow a border or coastline)">
              <Type className="h-3 w-3" /> Place name
            </button>
            {selected.label_path && (
              <button onClick={() => onNamePath(selected.id, null)} className="flex items-center gap-1 rounded-full px-2 py-0.5 hover:bg-white/20" title="Put the name back in the middle, placed automatically">
                <RotateCcw className="h-3 w-3" /> Auto name
              </button>
            )}
          </>
        )}
        {selected && activePt != null && selPts.length > 3 && (
          <button onClick={() => removePoint(activePt)} className="rounded-full p-0.5 hover:bg-white/20" title="Remove the selected point">
            <Trash2 className="h-3 w-3" />
          </button>
        )}
        {selected && (
          <button onClick={() => onSelect(null)} className="rounded-full p-0.5 hover:bg-white/20" title="Done">
            <X className="h-3 w-3" />
          </button>
        )}
      </div>, barTarget)}
    </>
  );
}
