import React, { useEffect, useRef, useState } from 'react';
import { Pipette, Wand2 } from 'lucide-react';

const INKS = [['Gold', '#e8c468'], ['Silver', '#cfd6dd'], ['Copper', '#d08a5a'], ['White', '#ffffff'], ['Cream', '#f3e6c4'], ['Black', '#151515'], ['Red', '#c0392b'], ['Green', '#3f9b62'], ['Blue', '#4a90d9'], ['Violet', '#a77be0']];

// The colour of a document's title on its spine, in the bookcases of the 3D rooms.
//   value: a hex colour, or '' for the one chosen by itself · onChange(value) · dark: it lies on a dark panel
export default function SpineTitleColor({ value = '', onChange, dark = false }) {
  const [own, setOwn] = useState(value), wait = useRef(null), tell = useRef(onChange); tell.current = onChange;
  useEffect(() => { if (!wait.current) setOwn(value); }, [value]);
  const flush = () => { const w = wait.current; if (!w) return; clearTimeout(w.t); wait.current = null; tell.current(w.v); };
  useEffect(() => flush, []);
  const pick = (v) => { if (wait.current) { clearTimeout(wait.current.t); wait.current = null; } setOwn(v); tell.current(v); };
  const slide = (v) => { setOwn(v); if (wait.current) clearTimeout(wait.current.t); wait.current = { v, t: setTimeout(flush, 250) }; }; // (the picker reports every step of a drag)
  const custom = !!own && !INKS.some(([, c]) => c === own), rim = dark ? 'rgba(255,255,255,.35)' : 'hsl(var(--border))', on = dark ? '#fff' : 'hsl(var(--foreground))', edge = (is) => ({ boxShadow: is ? `0 0 0 2px ${on}` : `0 0 0 1px ${rim}` });
  return (
    <div className="flex flex-wrap items-center gap-2 p-0.5" role="group" aria-label="Colour of the title on the spine">
      <button type="button" onClick={() => pick('')} aria-pressed={!own} title="Automatic: whichever reads best on the cover" className="flex h-5 items-center gap-1 rounded-full px-2 text-[11px]" style={edge(!own)}><Wand2 className="h-3 w-3" /> Automatic</button>
      {INKS.map(([name, c]) => <button key={c} type="button" onClick={() => pick(c)} aria-pressed={own === c} aria-label={name} title={name} className="h-5 w-5 rounded-full" style={{ background: c, ...edge(own === c) }} />)}
      <label title="Any colour" className="relative flex h-5 w-5 cursor-pointer items-center justify-center rounded-full focus-within:ring-2" style={{ background: custom ? own : 'transparent', ...edge(custom) }}>
        {!custom && <Pipette className="h-3 w-3" />}<input type="color" aria-label="Any colour" value={/^#[0-9a-f]{6}$/i.test(own) ? own : '#e8c468'} onChange={(e) => slide(e.target.value)} onBlur={flush} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
      </label>
    </div>
  );
}
