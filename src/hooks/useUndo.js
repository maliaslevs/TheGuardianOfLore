import { useCallback, useRef, useState } from 'react';

// A value that remembers what it was: → { value, set, undo, redo, canUndo, canRedo }
//   set(patch or fn, tag)  changes with the same tag, or to the same fields within a moment,
//                          are undone together (a slider that is dragged, a joint that is pulled)
const MOMENT = 700, MOST = 100;
export default function useUndo(start) {
  const [s, setS] = useState(() => ({ now: typeof start === 'function' ? start() : start, past: [], next: [] })), last = useRef({ tag: null, at: 0 });
  const set = useCallback((patch, tag = null) => {
    const key = tag ?? (typeof patch === 'function' ? null : Object.keys(patch).sort().join()), t = Date.now(), joined = key !== null && last.current.tag === key && (tag !== null || t - last.current.at < MOMENT); last.current = { tag: key, at: t };
    setS((o) => ({ now: typeof patch === 'function' ? patch(o.now) : { ...o.now, ...patch }, past: joined ? o.past : [...o.past, o.now].slice(-MOST), next: [] }));
  }, []);
  const undo = useCallback(() => { last.current.tag = null; setS((o) => (o.past.length ? { now: o.past.at(-1), past: o.past.slice(0, -1), next: [o.now, ...o.next] } : o)); }, []);
  const redo = useCallback(() => { last.current.tag = null; setS((o) => (o.next.length ? { now: o.next[0], past: [...o.past, o.now], next: o.next.slice(1) } : o)); }, []);
  return { value: s.now, set, undo, redo, canUndo: s.past.length > 0, canRedo: s.next.length > 0 };
}
