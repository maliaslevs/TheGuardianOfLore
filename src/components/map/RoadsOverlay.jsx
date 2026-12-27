import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, X, Undo2, Mountain } from 'lucide-react';
import { curveRoad, fine, movedPoint, neatRoad, onRoad, pulledPoint, roadBends, roadCurve, roadD, roadLook, ROAD_STYLES } from '@/lib/roadPath';
import RoadCurve, { useNextCurve } from '@/components/map/RoadCurve';
import { parseList } from '@/hooks/useRoads';

const pts = (r) => { try { const p = JSON.parse(r.points || '[]'); return Array.isArray(p) ? p : []; } catch { return []; } };

/**
 * Roads and trade routes over the 2D map, inside the zoomed map container.
 * editing: the Roads tab is open. tool 'select' picks a road to reshape,
 * 'draw' adds a road point by point (following the terrain if asked),
 * 'pick' toggles roads in or out of the trade route being edited.
 */
export default function RoadsOverlay({
  roads, routes, width, height, zoom = 1, themeId = 'atlas', showRoutes = true, vehicleIcon = '🐎', speed = 0.3,
  editing = false, tool = 'select', selectedRoadId = null, onSelectRoad, onRoadEdit,
  drawStyle = 'dirt', followTerrain = true, onToggleFollow, onRoadDrawn, onCancelDraw, getPath, snapTo,
  pickedIds = [], onTogglePick, pickRoute = null, onDonePick,
  suggestions = [], onAcceptSuggestion, onIgnoreSuggestion,
  panHandlers = {}, barTarget = null,
}) {
  const svgRef = useRef(null);
  const [draft, setDraft] = useState([]); // drawing: committed points
  const [hover, setHover] = useState(null);
  const [drag, setDrag] = useState(null); // { id, index, pts }
  const held = useRef(null); // the same, up to date between two drawings
  const [picked, setPicked] = useState(null); // the point of the selected road touched last
  const next = useNextCurve(drawStyle);
  const [tick, setTick] = useState(0);
  const pathEls = useRef({});

  // Gentle animation of goods moving along trade routes.
  const animate = showRoutes && routes.length > 0;
  useEffect(() => {
    if (!animate) return undefined;
    let raf, last = 0;
    const loop = (t) => { if (t - last > 50) { setTick(t / 1000); last = t; } raf = requestAnimationFrame(loop); };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [animate]);

  useEffect(() => { if (tool !== 'draw') { setDraft([]); setHover(null); } }, [tool]);
  useEffect(() => { setPicked(null); }, [selectedRoadId, tool]);

  const toMap = (e) => {
    const r = svgRef.current.getBoundingClientRect();
    return [(e.clientX - r.left) * (width / r.width), (e.clientY - r.top) * (height / r.height)];
  };
  const snap = (p) => (snapTo ? snapTo(p, 12 / zoom) || p : p);

  // ---- drawing ----
  const addPoint = (e) => {
    const p = snap(toMap(e));
    setDraft((d) => {
      if (!d.length) return [[fine(p[0]), fine(p[1])]];
      const last = d[d.length - 1];
      // Canals are dug straight; roads can follow the terrain.
      const seg = followTerrain && getPath && !ROAD_STYLES[drawStyle]?.straight ? getPath(last, p, drawStyle) : null;
      const add = seg && seg.length > 1 ? seg.slice(1) : [[fine(p[0]), fine(p[1])]];
      return [...d, ...add];
    });
  };
  const curved = (list) => (next.own === null ? list : curveRoad(list, next.own)); // the road being drawn, as curved as asked for
  const finishDraw = () => {
    // a double-click adds the same point twice; drop near-duplicates (near for the eye: close by, a road may be that short)
    const clean = draft.filter((p, i) => i === 0 || Math.hypot(p[0] - draft[i - 1][0], p[1] - draft[i - 1][1]) > Math.min(0.8, 3 / zoom));
    if (clean.length >= 2) onRoadDrawn?.(curved(clean));
    setDraft([]);
  };

  useEffect(() => {
    if (!editing) return undefined;
    const onKey = (e) => {
      if (['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName) || e.target.isContentEditable) return;
      if (tool === 'draw') {
        if (e.key === 'Enter') finishDraw();
        else if (e.key === 'Escape') { setDraft([]); onCancelDraw?.(); }
        else if (e.key === 'Backspace') { e.preventDefault(); setDraft((d) => d.slice(0, -1)); }
      } else if (tool === 'pick') {
        if (e.key === 'Escape' || e.key === 'Enter') onDonePick?.();
      } else if (e.key === 'Escape') onSelectRoad?.(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // ---- reshaping the selected road ----
  const startDrag = (e, id, index, list) => {
    e.stopPropagation(); e.preventDefault();
    if (e.button !== 0) return;
    setPicked(index); held.current = { id, index, pts: list, moved: false }; setDrag(held.current);
  };
  useEffect(() => {
    if (!drag) return undefined;
    const move = (e) => {
      const p = snap(toMap(e));
      const d = held.current; if (!d) return;
      held.current = { ...d, moved: true, pts: d.pts.map((q, i) => (i === d.index ? movedPoint(q, [fine(p[0]), fine(p[1])]) : q)) }; setDrag(held.current);
    };
    const up = () => { const d = held.current; held.current = null; setDrag(null); if (d?.moved) onRoadEdit?.(d.id, d.pts); };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    return () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); };
  }, [!!drag, zoom]);

  const removePoint = (road, list, i) => { if (list.length > 2) onRoadEdit?.(road.id, list.filter((_, k) => k !== i)); setPicked(null); };

  const roadPts = (r) => (drag?.id === r.id ? drag.pts : pts(r));
  const routeByRoad = new Map();
  if (showRoutes) for (const t of routes) for (const id of parseList(t.road_ids)) {
    if (!routeByRoad.has(id)) routeByRoad.set(id, []);
    routeByRoad.get(id).push(t);
  }

  const k = 1 / Math.max(1, zoom * 0.6); // lines thin out a little as you zoom in
  const sel = roads.find((r) => r.id === selectedRoadId);
  const selPts = sel ? roadPts(sel) : [];
  const live = tool === 'draw' && draft.length ? curved([...draft, ...(hover ? [hover] : [])]) : null;
  const selStraight = !!ROAD_STYLES[sel?.style]?.straight, inner = picked !== null && picked > 0 && picked < selPts.length - 1;
  const bendTo = (c, i, trying) => onRoadEdit?.(sel.id, neatRoad(curveRoad(selPts, c, i)), trying);
  const hit = editing && tool !== 'draw';
  const picking = tool === 'pick';

  return (
    <>
      <svg ref={svgRef} className="absolute inset-0" width={width} height={height} viewBox={`0 0 ${width} ${height}`}
        style={{ pointerEvents: 'none', zIndex: 11, overflow: 'visible' }}>
        {/* trade routes glow under their roads */}
        {roads.map((r) => (routeByRoad.get(r.id) || []).map((t, j) => (
          <path key={`g${r.id}${t.id}`} d={roadD(roadPts(r), ROAD_STYLES[r.style]?.straight)} fill="none" stroke={t.color || '#f59e0b'}
            strokeOpacity={0.45} strokeWidth={(7 + j * 4) * (r.width || 1) * k} strokeLinecap="round" strokeLinejoin="round" />
        )))}
        {/* picking: roads in the route being edited */}
        {picking && roads.map((r) => pickedIds.includes(r.id) && (
          <path key={`p${r.id}`} d={roadD(roadPts(r), ROAD_STYLES[r.style]?.straight)} fill="none" stroke={pickRoute?.color || '#f59e0b'}
            strokeOpacity={0.85} strokeWidth={9 * (r.width || 1) * k} strokeLinecap="round" strokeLinejoin="round" />
        ))}
        {roads.map((r) => {
          const p = roadPts(r);
          if (p.length < 2) return null;
          const look = roadLook(r.style, themeId);
          const w = look.width * (r.width || 1) * k;
          // Canals are dug in straight reaches; roads curve through their points.
          const d = roadD(p, ROAD_STYLES[r.style]?.straight);
          return (
            <g key={r.id}>
              {look.casing && <path d={d} fill="none" stroke={look.casing} strokeWidth={w + 2 * k} strokeLinecap="round" strokeLinejoin="round" />}
              <path d={d} fill="none" stroke={look.color} strokeWidth={w} strokeDasharray={look.dash ? look.dash.split(' ').map((n) => Number(n) * k * Math.max(1, r.width || 1)).join(' ') : undefined}
                strokeLinecap="round" strokeLinejoin="round" ref={(el) => { pathEls.current[r.id] = el; }} id={`road-${r.id}`} />
              {r.name && (zoom >= 1.6 || r.id === selectedRoadId) && (
                <text fontSize={9 * k} fill={themeId === 'ancient' ? '#4a3018' : '#111827'} stroke={themeId === 'ancient' ? '#ecdcb4' : '#ffffff'} strokeWidth={2.5 * k} paintOrder="stroke"
                  fontFamily={themeId === 'ancient' ? '"IM Fell English SC", Georgia, serif' : 'inherit'} dy={-3 * k}>
                  <textPath href={`#road-${r.id}`} startOffset="50%" textAnchor="middle">{r.name}</textPath>
                </text>
              )}
              {hit && (
                <path d={d} fill="none" stroke="transparent" strokeWidth={Math.max(10, 12 / zoom)} style={{ pointerEvents: 'stroke', cursor: 'pointer' }}
                  onClick={(e) => { e.stopPropagation(); if (picking) onTogglePick?.(r.id); else onSelectRoad?.(r.id); }}
                  {...(picking ? {} : panHandlers)} />
              )}
            </g>
          );
        })}
        {/* goods travelling along each route */}
        {showRoutes && routes.map((t, ti) => parseList(t.road_ids).map((id, j) => {
          const el = pathEls.current[id];
          if (!el?.getTotalLength) return null;
          const len = el.getTotalLength();
          if (!len) return null;
          const phase = ((tick * speed * 40) / len + ti * 0.29 + j * 0.17) % 1;
          const pt = el.getPointAtLength(len * phase);
          return <text key={`v${t.id}${id}`} x={pt.x} y={pt.y} fontSize={13 * k} textAnchor="middle" dominantBaseline="middle">{vehicleIcon}</text>;
        }))}
        {/* suggested routes (not saved until accepted) */}
        {suggestions.map((s) => {
          const mx = (s.from[0] + s.to[0]) / 2, my = (s.from[1] + s.to[1]) / 2;
          return (
            <g key={s.key}>
              <line x1={s.from[0]} y1={s.from[1]} x2={s.to[0]} y2={s.to[1]} stroke="#f59e0b" strokeWidth={2 * k} strokeDasharray={`${5 * k} ${4 * k}`} />
              <g transform={`translate(${mx},${my}) scale(${1 / zoom})`} style={{ pointerEvents: 'all' }}>
                <rect x={-26} y={-11} width={52} height={22} rx={11} fill="rgba(17,24,39,0.9)" />
                <g style={{ cursor: 'pointer' }} onClick={() => onAcceptSuggestion?.(s)}>
                  <title>{`Accept: a road and trade route from ${s.fromName} to ${s.toName}`}</title>
                  <circle cx={-12} cy={0} r={9} fill="#16a34a" />
                  <path d="M-16,0 l3,3 l6,-6" stroke="#fff" strokeWidth={2} fill="none" />
                </g>
                <g style={{ cursor: 'pointer' }} onClick={() => onIgnoreSuggestion?.(s)}>
                  <title>Ignore this suggestion</title>
                  <circle cx={12} cy={0} r={9} fill="#6b7280" />
                  <path d="M8,-4 l8,8 M16,-4 l-8,8" stroke="#fff" strokeWidth={2} />
                </g>
              </g>
            </g>
          );
        })}
        {/* the road being drawn */}
        {live && (
          <>
            <path d={roadD(live, ROAD_STYLES[drawStyle]?.straight)} fill="none" stroke="#fde047" strokeWidth={2.5 * k} strokeDasharray={`${6 * k} ${4 * k}`} strokeLinecap="round" />
            {draft.length > 0 && <circle cx={draft[0][0]} cy={draft[0][1]} r={4 / zoom} fill="#fde047" stroke="#111827" strokeWidth={1 / zoom} />}
          </>
        )}
        {/* handles for the selected road */}
        {editing && tool === 'select' && sel && selPts.length >= 2 && (
          <g>
            {selPts.slice(0, -1).map((p, i) => {
              const q = selPts[i + 1], way = roadBends(selPts, selStraight), [mx, my] = way.pts.length === selPts.length ? onRoad(way, i, 0.5) : [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
              if (Math.hypot(q[0] - p[0], q[1] - p[1]) * zoom < 18) return null; // too short to need a bend handle
              return (
                <circle key={`m${i}`} cx={mx} cy={my} r={3.5 / zoom} fill="rgba(17,24,39,0.75)" stroke="#fde047" strokeWidth={1 / zoom}
                  style={{ pointerEvents: 'all', cursor: 'copy' }}
                  onPointerDown={(e) => startDrag(e, sel.id, i + 1, [...selPts.slice(0, i + 1), pulledPoint(selPts, i + 1, [fine(mx), fine(my)], selStraight), ...selPts.slice(i + 1)])}>
                  <title>Drag to curve the road here</title>
                </circle>
              );
            })}
            {selPts.map((p, i) => (
              <circle key={`v${i}`} cx={p[0]} cy={p[1]} r={(i === 0 || i === selPts.length - 1 ? 5 : 4) / zoom} fill={picked === i ? '#fde047' : '#ffffff'} stroke="#111827" strokeWidth={1.5 / zoom}
                style={{ pointerEvents: 'all', cursor: 'move' }}
                onPointerDown={(e) => startDrag(e, sel.id, i, selPts)}
                onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); removePoint(sel, selPts, i); }}>
                <title>Drag to move · right-click to remove</title>
              </circle>
            ))}
          </g>
        )}
      </svg>
      {/* click catcher while drawing */}
      {editing && tool === 'draw' && (
        <div className="absolute inset-0" style={{ zIndex: 13, cursor: 'crosshair' }}
          onClick={addPoint} onDoubleClick={(e) => { e.preventDefault(); finishDraw(); }}
          onPointerMove={(e) => setHover(snap(toMap(e)))} onPointerLeave={() => setHover(null)}
          onWheel={panHandlers.onWheel} />
      )}
      {editing && barTarget && createPortal(
        <div className="absolute left-1/2 top-3 z-20 flex w-max max-w-[calc(100%-13rem)] -translate-x-1/2 flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded-2xl px-3 py-1 text-xs"
          style={{ background: 'rgba(10,10,20,0.85)', color: 'rgba(230,235,245,0.95)' }} onMouseDown={(e) => e.stopPropagation()}>
          {tool === 'draw' ? (
            <>
              <span>Drawing a {ROAD_STYLES[drawStyle]?.label.toLowerCase()} · click to add points · double-click or Enter to finish</span>
              {!ROAD_STYLES[drawStyle]?.straight && <button onClick={onToggleFollow} title="Follow the terrain between your clicks (gentle slopes, around water)"
                className="flex items-center gap-1 rounded-full px-2 py-0.5"
                style={followTerrain ? { background: 'rgba(34,211,238,0.25)', color: '#a5f3fc' } : { color: 'rgba(230,235,245,0.6)' }}>
                <Mountain className="h-3 w-3" /> Follow terrain
              </button>}
              <RoadCurve compact value={next.shown} onChange={next.set} />
              <button onClick={() => setDraft((d) => d.slice(0, -1))} disabled={!draft.length} className="rounded-full p-0.5 hover:bg-white/20 disabled:opacity-30" title="Undo last point"><Undo2 className="h-3 w-3" /></button>
              <button onClick={finishDraw} disabled={draft.length < 2} className="rounded-full p-0.5 hover:bg-white/20 disabled:opacity-30" title="Finish road"><Check className="h-3 w-3" /></button>
              <button onClick={() => { setDraft([]); onCancelDraw?.(); }} className="rounded-full p-0.5 hover:bg-white/20" title="Cancel"><X className="h-3 w-3" /></button>
            </>
          ) : picking ? (
            <>
              <span>Click roads to add them to <b>{pickRoute?.name || 'the route'}</b> or take them out</span>
              <button onClick={onDonePick} className="flex items-center gap-1 rounded-full px-2 py-0.5 hover:bg-white/20"><Check className="h-3 w-3" /> Done</button>
            </>
          ) : sel ? (
            <>
              <span>Editing <b>{sel.name || 'road'}</b> · drag a point to move it, a small dot to curve the road · right-click removes</span>
              {selPts.length > 2 && <RoadCurve compact label="Whole road" value={roadCurve(selPts, selStraight)} onChange={(c) => bendTo(c, null, true)} onDone={(c) => bendTo(c, null)} />}
              {inner && <RoadCurve compact label="This point" value={roadCurve(selPts, selStraight, picked)} onChange={(c) => bendTo(c, picked, true)} onDone={(c) => bendTo(c, picked)} />}
              <button onClick={() => onSelectRoad?.(null)} className="rounded-full p-0.5 hover:bg-white/20" title="Done"><X className="h-3 w-3" /></button>
            </>
          ) : (
            <span>Click a road to reshape it, or draw a new one from the sidebar</span>
          )}
        </div>, barTarget)}
    </>
  );
}
