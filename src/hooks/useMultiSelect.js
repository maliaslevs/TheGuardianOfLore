import { useCallback, useRef, useState } from 'react';

// Selecting several items: click to add or remove one, Shift-click to add
// everything between the last one clicked and this one (pass the ids in the
// order they are shown).
export default function useMultiSelect() {
  const [selected, setSelected] = useState(() => new Set());
  const anchor = useRef(null);
  const toggle = useCallback((id, ev, order) => {
    const a = anchor.current; // read now: the state update below runs later
    anchor.current = id;
    setSelected((prev) => {
      const next = new Set(prev);
      if (ev?.shiftKey && a != null && order && order.includes(a) && order.includes(id)) {
        const [i, j] = [order.indexOf(a), order.indexOf(id)].sort((x, y) => x - y);
        const on = !prev.has(id) || prev.has(a);
        order.slice(i, j + 1).forEach((x) => (on ? next.add(x) : next.delete(x)));
      } else if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);
  const selectAll = useCallback((ids) => setSelected((prev) => new Set([...prev, ...ids])), []);
  const clear = useCallback(() => { setSelected(new Set()); anchor.current = null; }, []);
  const drop = useCallback((ids) => setSelected((prev) => new Set([...prev].filter((x) => !ids.includes(x)))), []);
  return { selected, setSelected, toggle, selectAll, clear, drop, has: (id) => selected.has(id), count: selected.size };
}

// Does this click ask to select rather than open? (⌘/Ctrl- or Shift-click)
export const isSelectClick = (ev) => !!(ev && (ev.shiftKey || ev.metaKey || ev.ctrlKey));
