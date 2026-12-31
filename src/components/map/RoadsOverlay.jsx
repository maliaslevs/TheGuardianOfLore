import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, X, Undo2, Mountain } from 'lucide-react';
import { curveRoad, fine, isArea, isRing, neatRoad, onRoad, onlyWays, pulledPoint, roadBends, roadCurve, roadD, roadLook, ROAD_STYLES } from '@/lib/roadPath';
import { jointAt, moveJoint, ringMoved, ringWithout, snapRoad } from '@/lib/roadLinks';
import { darker, surfaceOf } from '@/lib/roadSurface';
import { wallKind } from '@/lib/wallKinds';
import { formatDistance } from '@/lib/mapScale';
import RoadCurve, { useNextCurve } from '@/components/map/RoadCurve';
import { undoKey } from '@/components/map/UndoRoads';
import { parseList } from '@/hooks/useRoads';

const pts = (r) => { try { const p = JSON.parse(r.points || '[]'); return Array.isArray(p) ? p : []; } catch { return []; } };

/**
 * Roads and trade routes over the 2D map, inside the zoomed map container.
 * editing: the Roads tab is open. tool 'select' picks a road to reshape,
 * 'draw' adds a road point by point (following the terrain if asked),
 * 'ring' makes a roundabout where one clicks, 'fill' paves what roads enclose there,
 * 'pick' toggles roads in or out of the trade route being edited.
 */
// A ring told from its lowest point and sunwise, so that a name in the middle of it stands upright at the top
const upright = (ring) => { let l = ring.slice(0, -1); if (l.reduce((n, a, i) => { const b = l[(i + 1) % l.length]; return n + a[0] * b[1] - b[0] * a[1]; }, 0) < 0) l = l.reverse(); const at = l.reduce((m, q, i) => (q[1] > l[m][1] ? i : m), 0); l = [...l.slice(at), ...l.slice(0, at)]; return [...l, l[0]]; };

export default function RoadsOverlay({
  roads: laid, walls = [], everything = false, routes, width, height, zoom = 1, together = true, onTogether, onRoundabout, onFill, places = [], kmPerUnit = 0, units = 'mi', themeId = 'atlas', showRoutes = true, vehicleIcon = '🐎', speed = 0.3,
  editing = false, tool = 'select', selectedRoadId = null, onSelectRoad, onRoadEdit,
  drawStyle = 'dirt', followTerrain = true, onToggleFollow, onRoadDrawn, onCancelDraw, getPath,
  pickedIds = [], onTogglePick, pickRoute = null, onDonePick,
  history = null, stepper = null, onDrafting, suggestions = [], onAcceptSuggestion, onIgnoreSuggestion,
  panHandlers = {}, barTarget = null,
}) {
  const svgRef = useRef(null), roads = useMemo(() => onlyWays(laid), [laid]), squares = useMemo(() => laid.filter(isArea), [laid]), [ringDots, setRingDots] = useState(36); // (squares lie under the roads round them)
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

  useEffect(() => { if (tool !== 'draw') { setDraft([]); setHover(null); } }, [tool]); const placing = tool === 'ring' || tool === 'fill';
  useEffect(() => { setPicked(null); }, [selectedRoadId, tool]);

  const toMap = (e) => {
    const r = svgRef.current.getBoundingClientRect();
    return [(e.clientX - r.left) * (width / r.width), (e.clientY - r.top) * (height / r.height)];
  };
  // onto a place, a point of a road or anywhere along one: that is how roads are joined
  const snap = (p, skip = [], more = []) => snapRoad(roads, p, 12 / zoom, { skip, more: [...places, ...more] }) || p;
  const ownStart = draft.length > 2 ? [draft[0]] : [];

  // ---- drawing ----
  const addPoint = (e) => {
    const p = snap(toMap(e), [], ownStart);
    if (ownStart.length && Math.hypot(p[0] - draft[0][0], p[1] - draft[0][1]) < 1e-9) { onRoadDrawn?.(curved([...draft, [...draft[0]]])); setDraft([]); return; } // (round, back to where it began)
    setDraft((d) => {
      if (!d.length) return [[fine(p[0]), fine(p[1])]];
      const last = d[d.length - 1];
      // Canals are dug straight; roads can follow the terrain.
      const seg = followTerrain && getPath && !ROAD_STYLES[drawStyle]?.straight ? getPath(last, p, drawStyle) : null;
      const add = seg && seg.length > 1 ? seg.slice(1) : [[fine(p[0]), fine(p[1])]];
      return [...d, ...add];
    });
  };
  const place = (e) => { const p = toMap(e); if (tool === 'ring') onRoundabout?.(snap(p), ringDots / zoom); else onFill?.(p, zoom); };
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
      if (undoKey(e)) return; // (see below)
      if (tool === 'draw') {
        if (e.key === 'Enter') finishDraw();
        else if (e.key === 'Escape') { setDraft([]); onCancelDraw?.(); }
        else if (e.key === 'Backspace') { e.preventDefault(); setDraft((d) => d.slice(0, -1)); }
      } else if (placing) { if (e.key === 'Escape') onCancelDraw?.(); }
      else if (tool === 'pick') {
        if (e.key === 'Escape' || e.key === 'Enter') onDonePick?.();
      } else if (e.key === 'Escape') onSelectRoad?.(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // stepper: a ref that is given the way back (-1) and forth (1), for the buttons in the toolbar · onDrafting(whether a road is being drawn)
  // ⌘Z here is for the roads, not for the land: while one is being drawn it takes its last point back
  const own = useRef(null), stepBack = stepper || own; stepBack.current = (way) => { if (tool === 'draw' && draft.length) { if (way < 0) setDraft((d) => d.slice(0, -1)); } else if (!held.current) { setPicked(null); if (way < 0) history?.undo(); else history?.redo(); } };
  useEffect(() => {
    if (!editing || !history) return undefined; const key = (e) => { const way = undoKey(e); if (!way || document.querySelector('[role="dialog"][data-state="open"], [role="alertdialog"]')) return; e.preventDefault(); e.stopPropagation(); stepBack.current(way); };
    window.addEventListener('keydown', key, true); return () => window.removeEventListener('keydown', key, true);
  }, [editing, !!history]);

  useEffect(() => { onDrafting?.(draft.length > 0); return () => onDrafting?.(false); }, [draft.length > 0]);

  // ---- reshaping the selected road ----
  const startDrag = (e, id, index, list) => {
    e.stopPropagation(); e.preventDefault();
    if (e.button !== 0) return;
    const joint = together && index < selPts.length && list === selPts ? jointAt(roads.filter((r) => r.id !== id), list[index]) : []; // the roads that meet it there come along
    setPicked(index); held.current = { id, index, pts: list, moved: false, joint, base: roads, others: [] }; setDrag(held.current);
  };
  useEffect(() => {
    if (!drag) return undefined;
    const move = (e) => {
      const d = held.current; if (!d) return; const q = snap(toMap(e), [d.id, ...d.joint.map((j) => j.id)]), p = [fine(q[0]), fine(q[1])];
      held.current = { ...d, moved: true, pts: ringMoved(d.pts, d.index, p), others: moveJoint(d.base, d.joint, p) }; setDrag(held.current); onRoadEdit?.(d.id, held.current.pts, true, held.current.others);
    };
    const up = () => { const d = held.current; held.current = null; setDrag(null); if (d?.moved) onRoadEdit?.(d.id, d.pts, false, d.others); };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    return () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); };
  }, [!!drag, zoom]);

  const removePoint = (road, list, i) => { if (list.length > 2) onRoadEdit?.(road.id, ringWithout(list, i)); setPicked(null); };

  const roadPts = (r) => (drag?.id === r.id ? drag.pts : pts(r));
  // Roads come into view as one comes nearer: a lane between two houses would only be a speck on a whole land. Those being worked on always show.
  const lengths = useMemo(() => new Map(roads.map((r) => { const p = pts(r), xs = p.map((q) => q[0]), ys = p.map((q) => q[1]); return [r.id, p.length ? Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) : 0]; })), [roads]);
  const seen = (size) => { if (editing || everything) return 1; const t = Math.max(0, Math.min(1, (size * zoom - 12) / 22)); return t * t * (3 - 2 * t); };
  const routeByRoad = new Map();
  if (showRoutes) for (const t of routes) for (const id of parseList(t.road_ids)) {
    if (!routeByRoad.has(id)) routeByRoad.set(id, []);
    routeByRoad.get(id).push(t);
  }

  const k = 1 / Math.max(1, zoom * 0.6); // lines thin out a little as you zoom in
  const sel = roads.find((r) => r.id === selectedRoadId);
  const selPts = sel ? roadPts(sel) : [];
  const selSquare = squares.find((r) => r.id === selectedRoadId), selRing = isRing(selPts), met = sel && picked !== null && selPts[picked] ? jointAt(roads, selPts[picked]).filter((j) => j.id !== sel.id).length : 0;
  const live = tool === 'draw' && draft.length ? curved([...draft, ...(hover ? [hover] : [])]) : null;
  const selStraight = !!ROAD_STYLES[sel?.style]?.straight, inner = picked !== null && picked < selPts.length && (selRing || (picked > 0 && picked < selPts.length - 1));
  const bendTo = (c, i, trying) => onRoadEdit?.(sel.id, neatRoad(curveRoad(selPts, c, i)), trying);
  const hit = editing && tool !== 'draw' && !placing;
  const picking = tool === 'pick';

  return (
    <>
      <svg ref={svgRef} className="absolute inset-0" width={width} height={height} viewBox={`0 0 ${width} ${height}`}
        style={{ pointerEvents: 'none', zIndex: 11, overflow: 'visible' }}>
        {squares.map((r) => {
          const p = pts(r), o = seen(Math.sqrt(p.reduce((n, a, i) => { const b = p[(i + 1) % p.length]; return n + a[0] * b[1] - b[0] * a[1]; }, 0) ** 2) ** 0.5 * 1.4); if (p.length < 3 || o < 0.02) return null; const skin = surfaceOf(r), d = `M${p.map((q) => `${q[0]},${q[1]}`).join('L')}Z`;
          return <path key={r.id} d={d} fill={themeId === 'ancient' ? '#c9ad78' : skin.c} fillOpacity={0.92 * o} stroke={r.id === selectedRoadId ? '#fde047' : darker(themeId === 'ancient' ? '#c9ad78' : skin.c, 0.7)} strokeOpacity={o} strokeWidth={(r.id === selectedRoadId ? 2.5 : 0.8) * k}
            style={hit && !picking ? { pointerEvents: 'all', cursor: 'pointer' } : undefined} onClick={hit && !picking ? (e) => { e.stopPropagation(); onSelectRoad?.(r.id); } : undefined} {...(hit && !picking ? panHandlers : {})}>{r.name && <title>{r.name}</title>}</path>;
        })}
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
        {/* all edges first, then all roads: so crossings lie open */}
        {['edge', 'way'].map((part) => roads.map((r) => {
          const p = roadPts(r);
          if (p.length < 2) return null;
          const paved = r.style === 'paved' && (r.surface || r.color) && themeId !== 'ancient' && surfaceOf(r), look = paved ? { ...roadLook(r.style, themeId), color: paved.c, casing: darker(paved.c, 0.45) } : roadLook(r.style, themeId), o = r.style === 'sea' || routeByRoad.has(r.id) || picking ? 1 : seen(lengths.get(r.id) || 0); if (o < 0.02) return null;
          const w = look.width * (r.width || 1) * k;
          // Canals are dug in straight reaches; roads curve through their points.
          const d = roadD(p, ROAD_STYLES[r.style]?.straight);
          return (
            part === 'edge' ? look.casing && <path key={`e${r.id}`} opacity={o} d={d} fill="none" stroke={look.casing} strokeWidth={w + 2 * k} strokeLinecap="round" strokeLinejoin="round" /> : <g key={r.id} opacity={o}>
              <path d={d} fill="none" stroke={look.color} strokeWidth={w} strokeDasharray={look.dash ? look.dash.split(' ').map((n) => Number(n) * k * Math.max(1, r.width || 1)).join(' ') : undefined}
                strokeLinecap="round" strokeLinejoin="round" ref={(el) => { pathEls.current[r.id] = el; }} id={`road-${r.id}`} />
              {isRing(p) && r.name && <path id={`ring-${r.id}`} d={roadD(upright(p), false)} fill="none" />}
              {r.name && (zoom >= 1.6 || r.id === selectedRoadId) && (
                <text fontSize={9 * k} fill={themeId === 'ancient' ? '#4a3018' : '#111827'} stroke={themeId === 'ancient' ? '#ecdcb4' : '#ffffff'} strokeWidth={2.5 * k} paintOrder="stroke"
                  fontFamily={themeId === 'ancient' ? '"IM Fell English SC", Georgia, serif' : 'inherit'} dy={-3 * k}>
                  <textPath href={`#${isRing(p) ? 'ring' : 'road'}-${r.id}`} startOffset="50%" textAnchor="middle">{r.name}</textPath>
                </text>
              )}
              {hit && (
                <path d={d} fill="none" stroke="transparent" strokeWidth={Math.max(10, 12 / zoom)} style={{ pointerEvents: 'stroke', cursor: 'pointer' }}
                  onClick={(e) => { e.stopPropagation(); if (picking) onTogglePick?.(r.id); else onSelectRoad?.(r.id); }}
                  {...(picking ? {} : panHandlers)} />
              )}
            </g>
          );
        }))}
        {/* great walls and fences: drawn on the 3D map */}
        {walls.map((r) => {
          const p = pts(r); if (p.length < 2) return null; const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]), w = wallKind(r), o = seen(Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys))); if (o < 0.02) return null;
          const d = roadD(p), T = (w.far ? 3 : 1.6) * k, ink = themeId === 'ancient' ? '#4a3018' : darker(w.c, 0.45), id = `wall-${r.id}`;
          return <g key={r.id} opacity={o}><path d={d} fill="none" stroke={ink} strokeWidth={T + 1.4 * k} strokeLinejoin="round" />{w.far && <path d={d} fill="none" stroke={ink} strokeWidth={T + 3.4 * k} strokeDasharray={`${1.6 * k} ${4.4 * k}`} />}<path id={id} d={d} fill="none" stroke={themeId === 'ancient' ? '#c9ad78' : w.c} strokeWidth={T} strokeLinejoin="round" /><title>{r.name || w.label}</title>
            {r.name && (zoom >= 1.6 || everything) && <text fontSize={9 * k} fill={themeId === 'ancient' ? '#4a3018' : '#111827'} stroke={themeId === 'ancient' ? '#ecdcb4' : '#ffffff'} strokeWidth={2.5 * k} paintOrder="stroke" fontFamily={themeId === 'ancient' ? '"IM Fell English SC", Georgia, serif' : 'inherit'} dy={-4 * k}><textPath href={`#${id}`} startOffset="50%" textAnchor="middle">{r.name}</textPath></text>}</g>;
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
            {(selRing ? selPts.slice(0, -1) : selPts).map((p, i) => (
              <circle key={`v${i}`} cx={p[0]} cy={p[1]} r={(i === 0 || i === selPts.length - 1 ? 5 : 4) / zoom} fill={picked === i ? '#fde047' : jointAt(roads, p).length > 1 ? '#7dd3fc' : '#ffffff'} stroke="#111827" strokeWidth={1.5 / zoom}
                style={{ pointerEvents: 'all', cursor: 'move' }}
                onPointerDown={(e) => startDrag(e, sel.id, i, selPts)}
                onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); removePoint(sel, selPts, i); }}>
                <title>{jointAt(roads, p).length > 1 ? 'Roads meet here · drag to move · right-click to remove' : 'Drag to move, onto another road to join it · right-click to remove'}</title>
              </circle>
            ))}
          </g>
        )}
      </svg>
      {editing && placing && (
        <div className="absolute inset-0" style={{ zIndex: 13, cursor: tool === 'ring' ? 'crosshair' : 'cell' }} onClick={place} onPointerMove={(e) => setHover(snap(toMap(e)))} onPointerLeave={() => setHover(null)} onWheel={panHandlers.onWheel}>
          {tool === 'ring' && hover && <svg className="pointer-events-none absolute inset-0" width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={{ overflow: 'visible' }}><circle cx={hover[0]} cy={hover[1]} r={ringDots / zoom} fill="rgba(253,224,71,.15)" stroke="#fde047" strokeWidth={2 / zoom} /><circle cx={hover[0]} cy={hover[1]} r={2.5 / zoom} fill="#fde047" /></svg>}
        </div>
      )}
      {/* click catcher while drawing */}
      {editing && tool === 'draw' && (
        <div className="absolute inset-0" style={{ zIndex: 13, cursor: 'crosshair' }}
          onClick={addPoint} onDoubleClick={(e) => { e.preventDefault(); finishDraw(); }}
          onPointerMove={(e) => setHover(snap(toMap(e), [], ownStart))} onPointerLeave={() => setHover(null)}
          onWheel={panHandlers.onWheel} />
      )}
      {editing && barTarget && createPortal(
        <div className="absolute left-1/2 top-3 z-20 flex w-max max-w-[calc(100%-13rem)] -translate-x-1/2 flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded-2xl px-3 py-1 text-xs"
          style={{ background: 'rgba(10,10,20,0.85)', color: 'rgba(230,235,245,0.95)' }} onMouseDown={(e) => e.stopPropagation()}>
          {tool === 'draw' ? (
            <>
              <span>Drawing a {ROAD_STYLES[drawStyle]?.label.toLowerCase()} · click to add points · near another road it joins on · double-click or Enter to finish</span>
              {!ROAD_STYLES[drawStyle]?.straight && <button onClick={onToggleFollow} title="Follow the terrain between your clicks (gentle slopes, around water)"
                className="flex items-center gap-1 rounded-full px-2 py-0.5"
                style={followTerrain ? { background: 'rgba(34,211,238,0.25)', color: '#a5f3fc' } : { color: 'rgba(230,235,245,0.6)' }}>
                <Mountain className="h-3 w-3" /> Follow terrain
              </button>}
              <RoadCurve compact value={next.shown} onChange={next.set} />
              <button onClick={() => setDraft((d) => d.slice(0, -1))} disabled={!draft.length} className="rounded-full p-0.5 hover:bg-white/20 disabled:opacity-30" title="Undo last point" aria-label="Undo last point"><Undo2 className="h-3 w-3" /></button>
              <button onClick={finishDraw} disabled={draft.length < 2} className="rounded-full p-0.5 hover:bg-white/20 disabled:opacity-30" title="Finish road"><Check className="h-3 w-3" /></button>
              <button onClick={() => { setDraft([]); onCancelDraw?.(); }} className="rounded-full p-0.5 hover:bg-white/20" title="Cancel"><X className="h-3 w-3" /></button>
            </>
          ) : placing ? (
            <>
              <span>{tool === 'ring' ? 'Click a crossing, or the spot for its middle: the roads that meet there will end on the roundabout' : 'Click between roads that go all the way round a place, to pave it'}</span>
              {tool === 'ring' && <label className="flex items-center gap-1.5">Size<input type="range" min={10} max={160} value={ringDots} onChange={(e) => setRingDots(Number(e.target.value))} className="w-20 accent-[hsl(var(--primary))]" />{kmPerUnit > 0 && <span className="tabular-nums">{formatDistance(((ringDots * 2) / zoom) * kmPerUnit, units)}</span>}</label>}
              <button onClick={() => onCancelDraw?.()} className="rounded-full p-0.5 hover:bg-white/20" title="Cancel"><X className="h-3 w-3" /></button>
            </>
          ) : picking ? (
            <>
              <span>Click roads to add them to <b>{pickRoute?.name || 'the route'}</b> or take them out</span>
              <button onClick={onDonePick} className="flex items-center gap-1 rounded-full px-2 py-0.5 hover:bg-white/20"><Check className="h-3 w-3" /> Done</button>
            </>
          ) : sel ? (
            <>
              <span>Editing <b>{sel.name || 'road'}</b> · drag a point to move it, a small dot to curve the road · right-click removes</span>
              {met > 0 && <span style={{ color: '#7dd3fc' }}>{met === 1 ? 'Another road meets it here' : `${met} other roads meet it here`}</span>}
              {onTogether && <label className="flex items-center gap-1"><input type="checkbox" checked={together} onChange={(e) => onTogether(e.target.checked)} /> Joined roads move together</label>}
              {selPts.length > 2 && <RoadCurve compact label="Whole road" value={roadCurve(selPts, selStraight)} onChange={(c) => bendTo(c, null, true)} onDone={(c) => bendTo(c, null)} />}
              {inner && <RoadCurve compact label="This point" value={roadCurve(selPts, selStraight, picked)} onChange={(c) => bendTo(c, picked, true)} onDone={(c) => bendTo(c, picked)} />}
              <button onClick={() => onSelectRoad?.(null)} className="rounded-full p-0.5 hover:bg-white/20" title="Done"><X className="h-3 w-3" /></button>
            </>
          ) : selSquare ? (
            <><span>Editing <b>{selSquare.name || 'a paved square'}</b> · choose its surface on the left · it keeps to the roads round it</span><button onClick={() => onSelectRoad?.(null)} className="rounded-full p-0.5 hover:bg-white/20" title="Done"><X className="h-3 w-3" /></button></>
          ) : (
            <span>Click a road to reshape it, or draw a new one from the sidebar</span>
          )}
        </div>, barTarget)}
    </>
  );
}
