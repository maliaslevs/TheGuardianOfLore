import { useId, useRef, useState } from 'react';

// Drag-to-reorder for any list or wrapping grid: grab an item's handle and
// drag it over another item to move it there.
//   const sort = useDragSort({ onMove, onDrop });
//   <div {...sort.item(i)} style={sort.style(i)}> <DragHandle {...sort.handle(i)} /> … </div>
// onMove(from, to) moves the item as it is dragged (for lists held in local
// state); onDrop(from, to) is called once when it is let go, with where it
// started and where it ended (for lists saved one change at a time).
export function moveItem(list, from, to) {
  const next = [...list];
  const [x] = next.splice(from, 1);
  next.splice(to, 0, x);
  return next;
}

export default function useDragSort({ onMove = null, onDrop = null } = {}) {
  const group = useId();
  const st = useRef(null);
  const [drag, setDrag] = useState(null);
  const end = () => {
    const s = st.current;
    st.current = null;
    setDrag(null);
    if (s && s.at !== s.from) onDrop?.(s.from, s.at);
  };
  const handle = (i) => ({
    onPointerDown: (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      e.currentTarget.setPointerCapture?.(e.pointerId);
      st.current = { from: i, at: i };
      setDrag({ from: i, at: i });
    },
    onPointerMove: (e) => {
      const s = st.current;
      if (!s) return;
      const el = document.elementFromPoint(e.clientX, e.clientY)?.closest(`[data-sort-group="${group}"]`);
      if (!el) return;
      const to = Number(el.getAttribute('data-sort-index'));
      if (!Number.isFinite(to) || to === s.at) return;
      onMove?.(s.at, to);
      s.at = to;
      setDrag({ ...s });
    },
    onPointerUp: end,
    onPointerCancel: end,
    onClick: (e) => e.stopPropagation(),
    style: { cursor: drag ? 'grabbing' : 'grab', touchAction: 'none' },
    title: 'Drag to reorder',
    'aria-label': 'Drag to reorder',
  });
  const item = (i) => ({ 'data-sort-group': group, 'data-sort-index': i });
  // the item being dragged fades; with drop-only lists, the place it will land is outlined
  const style = (i) => {
    if (!drag) return undefined;
    if (onMove) return drag.at === i ? { opacity: 0.55 } : undefined;
    if (drag.from === i) return { opacity: 0.55 };
    if (drag.at === i) return { boxShadow: '0 0 0 2px hsl(var(--primary))' };
    return undefined;
  };
  return { handle, item, style, dragging: !!drag };
}
