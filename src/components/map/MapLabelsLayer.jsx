import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, X } from 'lucide-react';
import { readable, splineD, splinePoints, arcControls, estimateWidth, applyCase, pathLength } from '@/lib/curvedText';
import { ensureFont } from '@/lib/fonts';

const parsePts = (s) => { try { const p = s ? JSON.parse(s) : []; return Array.isArray(p) ? p : []; } catch { return []; } };
const r1 = (n) => Math.round(n * 10) / 10;
const DEFAULT_FONT = 'Georgia, "Times New Roman", serif';

// The control points of a label's line: its own (shaped by hand), else an arc
// through its spot built from its curve and rotation. The text runs along a
// smooth curve through these points.
export function labelControls(l, dx = 0, dy = 0) {
  const own = parsePts(l.path);
  if (own.length >= 2) return own.map(([x, y]) => [x + dx, y + dy]);
  const text = applyCase(l.text, l.text_case);
  const w = Math.max(estimateWidth(text, l.size || 16, l.spacing ?? 0.1) * 1.2, (l.size || 16) * 2);
  return arcControls((l.x || 0) + dx, (l.y || 0) + dy, w, l.curve || 0, l.rotation || 0);
}

/**
 * Free text labels on a flat map, inside the zoomed map container.
 * editing: the Labels tab is open. tool 'select' picks and drags labels,
 * 'add' places a new one where you click, 'path' draws the line the selected
 * label follows (snapping to coasts, rivers and borders).
 */
export default function MapLabelsLayer({
  labels, width, height, zoom = 1, editing = false, tool = 'select', selectedId = null,
  onSelect, onAdd, onUpdate, onToolDone, getSnapper, panHandlers = {}, barTarget = null,
  onOpen = null, onRename = null, previews = [], onPreview = null, // previews: suggested labels, not on the map yet
}) {
  const svgRef = useRef(null);
  const [drag, setDrag] = useState(null); // { id, sx, sy, dx, dy }
  const [handle, setHandle] = useState(null); // { id, index, pts } while a line point is dragged
  const [draft, setDraft] = useState([]);
  const [hover, setHover] = useState(null);
  const snapperRef = useRef(null);

  useEffect(() => { labels.forEach((l) => l.font && ensureFont(l.font)); }, [labels]);
  useEffect(() => {
    setDraft([]); setHover(null);
    snapperRef.current = tool === 'path' && getSnapper ? getSnapper(null) : null;
  }, [tool, selectedId]); // eslint-disable-line

  const toMap = (e) => {
    const r = svgRef.current.getBoundingClientRect();
    return [(e.clientX - r.left) * (width / r.width), (e.clientY - r.top) * (height / r.height)];
  };
  const snap = (p) => snapperRef.current?.(p, 12 / zoom)?.point || p;

  // Dragging a label moves it (and the path it follows).
  const startDrag = (e, l) => {
    if (!editing || tool !== 'select' || e.button !== 0) return;
    e.stopPropagation(); e.preventDefault();
    onSelect?.(l.id);
    const p = toMap(e);
    setDrag({ id: l.id, sx: p[0], sy: p[1], dx: 0, dy: 0 });
  };
  useEffect(() => {
    if (!drag) return undefined;
    const move = (e) => { const p = toMap(e); setDrag((d) => d && { ...d, dx: p[0] - d.sx, dy: p[1] - d.sy }); };
    const up = () => setDrag((d) => {
      if (d && Math.hypot(d.dx, d.dy) > 0.5) {
        const l = labels.find((x) => x.id === d.id);
        if (l) {
          const path = parsePts(l.path);
          onUpdate?.(l.id, {
            x: r1((l.x || 0) + d.dx), y: r1((l.y || 0) + d.dy),
            ...(path.length ? { path: JSON.stringify(path.map(([x, y]) => [r1(x + d.dx), r1(y + d.dy)])) } : {}),
          });
        }
      }
      return null;
    });
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    return () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); };
  }, [!!drag]); // eslint-disable-line

  // Shaping the line: drag a point, drag a "+" to add one, right-click a point to remove it.
  const startHandle = (e, l, index, pts) => {
    e.stopPropagation(); e.preventDefault();
    if (e.button !== 0) return;
    snapperRef.current = getSnapper ? getSnapper(null) : null; // points snap to coasts, rivers and borders
    setHandle({ id: l.id, index, pts, moved: false });
  };
  useEffect(() => {
    if (!handle) return undefined;
    const move = (e) => {
      const p = snap(toMap(e));
      setHandle((h) => h && { ...h, moved: true, pts: h.pts.map((q, i) => (i === h.index ? [r1(p[0]), r1(p[1])] : q)) });
    };
    const up = () => setHandle((h) => {
      if (h?.moved) commitLine(h.id, h.pts);
      return null;
    });
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    return () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); };
  }, [!!handle]); // eslint-disable-line
  const commitLine = (id, pts) => {
    const mid = splinePoints(pts, 4);
    const c = mid[Math.floor(mid.length / 2)];
    onUpdate?.(id, { path: JSON.stringify(pts), x: r1(c[0]), y: r1(c[1]) });
  };

  const finishPath = () => {
    const pts = draft.filter((p, i) => i === 0 || Math.hypot(p[0] - draft[i - 1][0], p[1] - draft[i - 1][1]) > 0.8);
    if (pts.length >= 2 && selectedId) {
      const mid = pts[Math.floor(pts.length / 2)];
      onUpdate?.(selectedId, { path: JSON.stringify(pts), x: mid[0], y: mid[1] });
    }
    setDraft([]);
    onToolDone?.();
  };
  useEffect(() => {
    if (!editing) return undefined;
    const onKey = (e) => {
      if (['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName) || e.target.isContentEditable) return;
      if (tool === 'path') {
        if (e.key === 'Enter') finishPath();
        else if (e.key === 'Escape') { setDraft([]); onToolDone?.(); }
        else if (e.key === 'Backspace') { e.preventDefault(); setDraft((d) => d.slice(0, -1)); }
      } else if (tool === 'add' && e.key === 'Escape') onToolDone?.();
      else if (e.key === 'Escape') onSelect?.(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const sel = labels.find((l) => l.id === selectedId);
  return (
    <>
      <svg ref={svgRef} className="absolute inset-0" width={width} height={height} viewBox={`0 0 ${width} ${height}`}
        style={{ pointerEvents: 'none', zIndex: 12, overflow: 'visible' }}>
        {previews.map((l) => {
          const d = splineD(readable(parsePts(l.path)));
          return (
            <g key={l.id} data-preview={l.id} style={{ pointerEvents: 'stroke', cursor: 'pointer' }} onPointerEnter={() => onPreview?.(l.id)} onPointerLeave={() => onPreview?.(null)}>
              <path d={d} fill="none" stroke={l.focus ? 'rgba(167,139,250,0.55)' : 'transparent'} strokeWidth={l.size * 1.5} strokeLinecap="round" />
              <path id={`mapsuggest-${l.id}`} d={d} fill="none" stroke="#a78bfa" strokeWidth={1 / zoom} strokeDasharray={`${4 / zoom} ${3 / zoom}`} />
              <text fontSize={l.size} fontFamily={l.font || DEFAULT_FONT} fontStyle={l.italic ? 'italic' : 'normal'} fill={l.color} stroke={l.halo_color || '#ffffff'} strokeWidth={Math.max(1.2, l.size * 0.18)} strokeLinejoin="round" paintOrder="stroke" letterSpacing={`${l.spacing}em`} opacity={l.focus ? 1 : 0.72} dominantBaseline="middle">
                <textPath href={`#mapsuggest-${l.id}`} startOffset="50%" textAnchor="middle">{l.text}</textPath>
              </text>
            </g>
          );
        })}
        {labels.map((l) => {
          const off = drag?.id === l.id ? [drag.dx, drag.dy] : [0, 0];
          const ctrl = handle?.id === l.id ? handle.pts : labelControls(l, off[0], off[1]);
          const pts = splinePoints(readable(ctrl));
          const text = applyCase(l.text, l.text_case);
          let size = l.size || 16;
          // text on a drawn path never runs off its ends
          size = Math.min(size, pathLength(pts) / Math.max(1, text.length * (0.58 + (l.spacing ?? 0.1))));
          const isSel = editing && l.id === selectedId;
          return (
            <g key={l.id}>
              <path id={`maplabel-${l.id}`} d={splineD(readable(ctrl))} fill="none"
                stroke={isSel ? '#a78bfa' : 'none'} strokeWidth={1.2 / zoom} strokeDasharray={`${4 / zoom} ${3 / zoom}`} />
              {/* a wide, invisible click area along the whole line, so a label is easy to grab */}
              {((editing && tool === 'select') || (!editing && onOpen)) && (
                <path d={splineD(readable(ctrl))} fill="none" stroke="transparent" strokeWidth={Math.max(size * 1.4, 14 / zoom)} strokeLinecap="round"
                  style={{ pointerEvents: 'stroke', cursor: editing ? 'move' : 'pointer' }}
                  onPointerDown={editing ? (e) => startDrag(e, l) : undefined}
                  onClick={(e) => { e.stopPropagation(); if (editing) onSelect?.(l.id); else onOpen?.(l.id); }}
                  onDoubleClick={(e) => { e.stopPropagation(); if (editing) onRename?.(l); }}>
                  <title>{editing ? `${l.text} · drag to move, double-click to edit the text` : `${l.text} · click to edit this label`}</title>
                </path>
              )}
              <text fontSize={size} fontFamily={l.font || DEFAULT_FONT} fontStyle={l.italic ? 'italic' : 'normal'}
                fill={l.color || '#1f2937'} stroke={l.halo !== false ? (l.halo_color || '#ffffff') : 'none'}
                strokeWidth={l.halo !== false ? Math.max(1.2, size * 0.18) : 0} strokeLinejoin="round" paintOrder="stroke"
                letterSpacing={`${l.spacing ?? 0.1}em`} opacity={l.opacity ?? 1} dominantBaseline="middle"
                style={editing && tool === 'select' ? { pointerEvents: 'all', cursor: 'move' } : undefined}
                onPointerDown={(e) => startDrag(e, l)}
                onClick={(e) => { if (editing) { e.stopPropagation(); onSelect?.(l.id); } }}
                onDoubleClick={(e) => { if (editing) { e.stopPropagation(); onRename?.(l); } }}>
                <textPath href={`#maplabel-${l.id}`} startOffset="50%" textAnchor="middle">{text}</textPath>
              </text>
            </g>
          );
        })}
        {editing && tool === 'select' && sel && (() => {
          // the selected label's line: its points and "+" handles between them
          const ctrl = handle?.id === sel.id ? handle.pts : labelControls(sel);
          const mids = splinePoints(ctrl, 2).filter((_, i) => i % 2 === 1);
          const r = 3.2 / zoom;
          return (
            <g>
              {mids.map((m, i) => (
                <g key={`m${i}`} style={{ pointerEvents: 'all', cursor: 'copy' }}
                  onPointerDown={(e) => startHandle(e, sel, i + 1, [...ctrl.slice(0, i + 1), [r1(m[0]), r1(m[1])], ...ctrl.slice(i + 1)])}>
                  <title>Drag to add a bend here</title>
                  <circle cx={m[0]} cy={m[1]} r={r * 0.8} fill="rgba(17,24,39,0.8)" stroke="#a78bfa" strokeWidth={1 / zoom} />
                  <path d={`M${m[0] - r * 0.45},${m[1]}H${m[0] + r * 0.45}M${m[0]},${m[1] - r * 0.45}V${m[1] + r * 0.45}`} stroke="#a78bfa" strokeWidth={1.2 / zoom} />
                </g>
              ))}
              {ctrl.map((p, i) => (
                <circle key={`p${i}`} cx={p[0]} cy={p[1]} r={r} fill="rgba(167,139,250,0.35)" stroke="#a78bfa" strokeWidth={1.6 / zoom}
                  style={{ pointerEvents: 'all', cursor: 'move' }}
                  onPointerDown={(e) => startHandle(e, sel, i, ctrl)}
                  onDoubleClick={(e) => { e.stopPropagation(); onRename?.(sel); }}
                  onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); if (ctrl.length > 2) commitLine(sel.id, ctrl.filter((_, k) => k !== i)); }}>
                  <title>Drag to shape the line · right-click to remove this point</title>
                </circle>
              ))}
            </g>
          );
        })()}
        {tool === 'path' && draft.length > 0 && (
          <>
            <path d={splineD([...draft, ...(hover ? [hover] : [])])} fill="none" stroke="#a78bfa" strokeWidth={2.5 / zoom} strokeDasharray={`${6 / zoom} ${4 / zoom}`} />
            {draft.map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r={3.5 / zoom} fill="#a78bfa" stroke="#111827" strokeWidth={1 / zoom} />)}
          </>
        )}
      </svg>
      {editing && (tool === 'add' || tool === 'path') && (
        <div className="absolute inset-0" style={{ zIndex: 13, cursor: tool === 'add' ? 'text' : 'crosshair' }}
          onClick={(e) => {
            const p = toMap(e);
            if (tool === 'add') { onAdd?.(r1(p[0]), r1(p[1])); return; }
            const q = snap(p);
            setDraft((d) => [...d, [r1(q[0]), r1(q[1])]]);
          }}
          onDoubleClick={(e) => { e.preventDefault(); if (tool === 'path') finishPath(); }}
          onPointerMove={(e) => { if (tool === 'path') setHover(snap(toMap(e))); }}
          onWheel={panHandlers.onWheel} />
      )}
      {editing && barTarget && createPortal(
        <div className="absolute left-1/2 top-3 z-20 flex -translate-x-1/2 items-center gap-2 rounded-full px-3 py-1 text-xs"
          style={{ background: 'rgba(10,10,20,0.85)', color: 'rgba(230,235,245,0.95)' }} onMouseDown={(e) => e.stopPropagation()}>
          {tool === 'add' ? (
            <><span>Click the map where the label goes</span>
              <button onClick={onToolDone} className="rounded-full p-0.5 hover:bg-white/20" title="Cancel"><X className="h-3 w-3" /></button></>
          ) : tool === 'path' ? (
            <><span>Draw the line <b>{sel?.text}</b> follows · click points (they snap to coasts, rivers and borders) · double-click or Enter to finish</span>
              <button onClick={finishPath} disabled={draft.length < 2} className="rounded-full p-0.5 hover:bg-white/20 disabled:opacity-30" title="Finish"><Check className="h-3 w-3" /></button>
              <button onClick={() => { setDraft([]); onToolDone?.(); }} className="rounded-full p-0.5 hover:bg-white/20" title="Cancel"><X className="h-3 w-3" /></button></>
          ) : sel ? (
            <span>Drag <b>{sel.text}</b> to move it · drag the purple points to shape its line, + adds a bend, right-click removes one</span>
          ) : (
            <span>Click a label to edit it, or add one from the sidebar</span>
          )}
        </div>, barTarget)}
    </>
  );
}
