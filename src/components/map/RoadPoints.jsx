import React, { useRef } from 'react';

const ROAD = { label: (h) => (h.between ? `Curve the road between points ${h.i} and ${h.i + 1}` : `Point ${h.i + 1} of the road`), pull: 'Drag to curve the road here', point: 'Drag to move · right-click to remove' };
export const WALL = { label: (h) => (h.between ? `Bend the wall after point ${h.i}` : `Point ${h.i + 1} of the wall`), pull: 'Drag to bend the wall here', point: 'Drag to move · right-click to take it away' };
export const BORDER = { label: (h) => (h.between ? `Add a corner after corner ${h.i}` : `Corner ${h.i + 1} of the border`), pull: 'Drag to add a corner', point: 'Drag to move · right-click to take it away' };

// The points of a road, or the corners of a border, on the 3D map: drag one to move it, drag a small dot between two to curve the road there.
//   handles: [{ key, i, at, between }] · tags: where the map looks for what it has to place (key → element) · chosen: the point touched last
//   onMove(handle, event, begun) → the point that is being moved now · onDrop(): it was let go · words: what they are called (ROAD or BORDER)
export default function RoadPoints({ handles, tags, chosen, drawing, onChoose, onMove, onDrop, onRemove, onFinish, onWheel, words = ROAD }) {
  const drag = useRef(null);
  const down = (e, h) => { if (e.button) return; e.preventDefault(); e.stopPropagation(); e.currentTarget.focus({ preventScroll: true }); e.currentTarget.setPointerCapture(e.pointerId); drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, h, begun: false }; if (!h.between) onChoose(h.i); };
  const move = (e) => { const d = drag.current; if (!d || d.id !== e.pointerId || (!d.begun && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 4)) return; if (onMove(d.h, e.nativeEvent, d.begun) !== null) d.begun = true; };
  const up = (e) => { const d = drag.current; if (!d || d.id !== e.pointerId) return; drag.current = null; if (d.begun) onDrop(); };
  return handles.map((h) => (
    <button key={h.key} type="button" data-road-point ref={(n) => { if (n) tags.current.set(h.key, n); else tags.current.delete(h.key); }} className="group pointer-events-auto absolute left-0 top-0 touch-none" style={{ visibility: 'hidden', width: 0, height: 0, zIndex: h.between ? 1 : 2, cursor: h.between ? 'copy' : 'move' }}
      aria-label={words.label(h)} title={h.between ? words.pull : drawing ? 'Drag to move · double-click to finish' : words.point}
      onPointerDown={(e) => down(e, h)} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onWheel={onWheel}
      onDoubleClick={(e) => { e.stopPropagation(); if (drawing) onFinish(); }} onContextMenu={(e) => { e.preventDefault(); if (!h.between) onRemove(h.i); }}
      onKeyDown={(e) => { if (!h.between && (e.key === 'Delete' || e.key === 'Backspace')) { e.preventDefault(); e.stopPropagation(); onRemove(h.i); } }}>
      <span className="absolute flex h-7 w-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center">
        <span className={`block rounded-full transition-transform group-hover:scale-125 ${h.between ? 'h-2.5 w-2.5' : 'h-4 w-4'}`} style={h.between ? { background: 'rgba(17,24,39,.8)', border: '1.5px solid #fde047' } : { background: chosen === h.i ? '#fde047' : '#fff', border: '2px solid #111827', boxShadow: '0 1px 4px rgba(0,0,0,.5)' }} />
      </span>
    </button>
  ));
}
