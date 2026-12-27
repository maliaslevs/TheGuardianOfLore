import React from 'react';
import { Trash2 } from 'lucide-react';
import { parseDrawing, drawingPath, strokeColor, strokeWidth, bounds, DRAW_COLORS, DRAW_WIDTHS } from '@/lib/boardDrawing';

const DRAG_START = 3;

// The drawings on a board (inside the zoomed layer), plus the stroke being drawn.
// Outside draw mode a drawing can be clicked to select it, dragged to move it,
// and recoloured, made thicker or thinner, or deleted from its little toolbar.
export default function BoardDrawings({ drawings, live, zoom, interactive, selectedId, onSelect, onMove, onDrop }) {
  return (
    <>
      {drawings.map((c) => {
        const d = parseDrawing(c.drawing_data);
        if (!d) return null;
        const path = drawingPath(d);
        const w = strokeWidth(d);
        const selected = c.id === selectedId;
        const press = (e) => {
          if (e.button !== 0) return;
          e.stopPropagation();
          onSelect(c.id);
          const s = { sx: e.clientX, sy: e.clientY, ox: c.x, oy: c.y, moving: false };
          const mv = (ev) => {
            if (!s.moving && Math.hypot(ev.clientX - s.sx, ev.clientY - s.sy) < DRAG_START) return;
            s.moving = true;
            onMove(c.id, s.ox + (ev.clientX - s.sx) / zoom, s.oy + (ev.clientY - s.sy) / zoom);
          };
          const up = () => {
            window.removeEventListener('pointermove', mv);
            window.removeEventListener('pointerup', up);
            if (s.moving) onDrop(c.id);
          };
          window.addEventListener('pointermove', mv);
          window.addEventListener('pointerup', up);
        };
        const bb = selected ? bounds(d.points) : null;
        const pad = w / 2 + 6;
        return (
          <React.Fragment key={c.id}>
            <svg data-drawing-id={c.id} className="absolute overflow-visible" width="1" height="1" style={{ left: c.x, top: c.y, pointerEvents: 'none' }}>
              <path d={path} fill="none" stroke={strokeColor(d.color)} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round"
                opacity={d.tool === 'highlighter' ? 0.38 : 1} />
              {interactive && (
                <path d={path} fill="none" stroke="transparent" strokeWidth={w + 14 / zoom} strokeLinecap="round" strokeLinejoin="round"
                  style={{ pointerEvents: 'stroke', cursor: 'move' }} onPointerDown={press} />
              )}
              {selected && (
                <rect x={bb.x - pad} y={bb.y - pad} width={bb.w + pad * 2} height={bb.h + pad * 2} fill="none"
                  stroke="hsl(var(--primary))" strokeWidth={1.5 / zoom} strokeDasharray={`${6 / zoom} ${4 / zoom}`} />
              )}
            </svg>
          </React.Fragment>
        );
      })}
      {live && (
        <svg className="pointer-events-none absolute left-0 top-0 overflow-visible" width="1" height="1">
          <path d={drawingPath(live)} fill="none" stroke={strokeColor(live.color)} strokeWidth={strokeWidth(live)}
            strokeLinecap="round" strokeLinejoin="round" opacity={live.tool === 'highlighter' ? 0.38 : 1} />
        </svg>
      )}
    </>
  );
}

// The style bar for the selected drawing, placed in screen space (outside the
// zoomed layer) so it keeps a fixed size and stays inside the board.
export function DrawingStyleBar({ card, view, boardWidth, onUpdate, onRemove }) {
  const d = parseDrawing(card?.drawing_data);
  if (!d) return null;
  const bb = bounds(d.points);
  const pad = strokeWidth(d) / 2 + 6;
  const BAR_W = 430; // about the width of the bar
  const left = Math.max(8, Math.min(view.x + (card.x + bb.x - pad) * view.zoom, boardWidth - BAR_W - 8));
  const topEdge = view.y + (card.y + bb.y - pad) * view.zoom;
  const below = topEdge < 120; // no room above (under the toolbars): show it underneath
  const top = below ? view.y + (card.y + bb.y + bb.h + pad) * view.zoom + 8 : topEdge - 8;
  return (
    <div data-no-drag onPointerDown={(e) => e.stopPropagation()}
      className="absolute z-30 flex items-center gap-1 rounded-full border border-border bg-card px-1.5 py-1 shadow-lg"
      style={{ left, top, transform: below ? undefined : 'translateY(-100%)', fontFamily: 'ui-sans-serif, system-ui, sans-serif' }}>
      {DRAW_COLORS.map((col) => (
        <button key={col} title={col === 'auto' ? 'Board text colour' : col} onClick={() => onUpdate(card.id, { ...d, color: col })}
          className="h-5 w-5 rounded-full border-2"
          style={{
            background: col === 'auto' ? 'linear-gradient(135deg, hsl(var(--foreground)) 50%, hsl(var(--muted)) 50%)' : col,
            borderColor: (d.color || 'auto') === col ? 'hsl(var(--primary))' : 'hsl(var(--border))',
          }} />
      ))}
      <span className="mx-0.5 h-4 w-px bg-border" />
      {DRAW_WIDTHS.map(([label, wd]) => (
        <button key={label} title={label} onClick={() => onUpdate(card.id, { ...d, width: wd })}
          className={`flex h-6 w-6 items-center justify-center rounded-full ${d.width === wd ? 'bg-muted' : ''}`}>
          <span className="rounded-full bg-foreground" style={{ width: 4 + wd, height: Math.max(2, wd) }} />
        </button>
      ))}
      <span className="mx-0.5 h-4 w-px bg-border" />
      <button title="Delete (or press Delete)" onClick={() => onRemove(card.id)} className="flex h-6 w-6 items-center justify-center rounded-full text-destructive hover:bg-muted">
        <Trash2 className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
