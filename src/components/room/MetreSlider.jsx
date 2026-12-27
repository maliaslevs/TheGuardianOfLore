import React, { useEffect, useRef, useState } from 'react';

// A size in metres. The room is built again once the slider has been let go
// (the browser's own "change"), and a few key presses in a row count as one change.
// onLive: told of every step while it is still being moved
export default function MetreSlider({ label, value, min, max, step, say, onLive, onChange }) {
  const [v, setV] = useState(value); useEffect(() => { setV(value); }, [value]);
  const ref = useRef(null), latest = useRef(); latest.current = { value, onChange };
  useEffect(() => {
    const el = ref.current; if (!el) return undefined; let timer = 0;
    const commit = () => { clearTimeout(timer); timer = 0; const n = Number(el.value), { value: now, onChange: tell } = latest.current; if (n !== now) tell(n); };
    const done = () => { clearTimeout(timer); timer = setTimeout(commit, 350); };
    el.addEventListener('change', done);
    return () => { el.removeEventListener('change', done); if (timer) commit(); }; // (closed before it was sent: it still counts)
  }, []);
  return <label className="block"><span className="flex justify-between"><span>{label}</span><span className="opacity-70">{say(v)}</span></span><input ref={ref} type="range" min={min} max={max} step={step} value={v} onChange={(e) => { setV(Number(e.target.value)); onLive?.(Number(e.target.value)); }} className="mt-1 w-full" /></label>;
}