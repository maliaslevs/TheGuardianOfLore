import React, { useEffect, useState } from 'react';
import { hueNow, swatchesOf } from '@/lib/room/decor/hues';

const FEW = 8, SHOWN = 6; // with more colours than FEW, the ones that show least are folded away until they are changed

// A swatch for every colour of a piece of furniture or decor, whatever it is: they are read from the piece itself.
//   it: the piece · skin: the paint of the room · stir: what makes its shapes change (they are read again) · onHue(parts, hex or undefined, which)
export default function PieceColours({ decor, it, skin, stir, onHue , spot = 'room' }) {
  const [all, setAll] = useState(false), [, again] = useState(0);
  useEffect(() => { const t = requestAnimationFrame(() => again((n) => n + 1)); return () => cancelAnimationFrame(t); }, [it, stir]); // (the piece may be built just after this is drawn)
  const rows = swatchesOf(decor.hues(it)), mine = rows.filter((r) => hueNow(it, r, skin)), fold = rows.length > FEW, list = fold && !all ? rows.filter((r, i) => i < SHOWN || mine.includes(r)) : rows;
  if (!rows.length) return null;
  return (
    <div role="group" aria-label="Colours" className="space-y-1.5">
      {list.map((r) => { const own = hueNow(it, r, skin); return (
        <label key={r.id} className="flex items-center justify-between gap-2"><span className="min-w-0">{r.label}</span>
          <span className="flex shrink-0 items-center gap-1.5">{own ? <button type="button" className="underline opacity-80 hover:opacity-100" onClick={() => onHue(r.parts, undefined, r.id)}>{r.follows && spot === 'room' ? 'Match room' : 'Usual colour'}</button> : <span className="opacity-60">{r.follows && spot === 'room' ? 'matches room' : 'usual colour'}</span>}
            <input type="color" aria-label={r.label} value={own || r.hex} onChange={(e) => onHue(r.parts, e.target.value, r.id)} className="h-7 w-12 cursor-pointer rounded border border-white/20 bg-transparent" /></span>
        </label>); })}
      {((fold && (all || list.length < rows.length)) || mine.length > 1) && <div className="flex flex-wrap justify-between gap-x-3 gap-y-1">
        {fold && (all || list.length < rows.length) && <button type="button" aria-expanded={all} className="underline opacity-80 hover:opacity-100" onClick={() => setAll(!all)}>{all ? 'Fewer colours' : `More colours (${rows.length - list.length})`}</button>}
        {mine.length > 1 && <button type="button" className="underline opacity-80 hover:opacity-100" onClick={() => onHue(rows.flatMap((r) => r.parts), undefined, 'all')}>Reset all colours</button>}</div>}
    </div>
  );
}
