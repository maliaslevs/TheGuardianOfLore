import React, { useEffect, useRef, useState } from 'react';
import { BookOpen, Palette } from 'lucide-react';
import DragHandle from '@/components/DragHandle';
import SpineTitleColor from '@/components/documents/SpineTitleColor';
import useDragSort, { moveItem } from '@/hooks/useDragSort';

// The shelf's books in the Go to menu: click one to open it, drag its grip to
// move it to another place on the shelf, choose the shelf it stands on, or
// the colour of the title on its spine.
//   shelves: [{ i, name }] of the documents bookcase · pins: { id: shelf } · elsewhere: books in a bookcase of your own
export default function ShelfBookList({ docs, onOpen, onReorder, shelves = [], pins = {}, onPin, onInk, elsewhere }) {
  const [list, setList] = useState(docs);
  const [tint, setTint] = useState(null); // the book whose title is being coloured
  const latest = useRef(docs); latest.current = list;
  useEffect(() => { setList(docs); }, [docs]);
  const sort = useDragSort({ onMove: (from, to) => setList((l) => moveItem(l, from, to)), onDrop: () => onReorder(latest.current) });
  return (
    <ul className="mb-1 ml-3 max-h-64 overflow-y-auto border-l border-white/20 pl-1">
      {list.map((d, i) => (
        <li key={d.id} {...sort.item(i)} style={sort.style(i)} className="rounded hover:bg-white/10"><div className="flex items-center">
          <DragHandle {...sort.handle(i)} size="h-3 w-3" className="ml-0.5 p-0.5 text-white/50 hover:text-white" />
          <button onClick={() => onOpen(d.id)} className="flex min-w-0 flex-1 items-center gap-1.5 px-1.5 py-1 text-left text-xs">
            <BookOpen className="h-3 w-3 shrink-0 opacity-70" /><span className="truncate">{d.title || 'Untitled'}</span>
          </button>
          {onInk && <button onClick={() => setTint((t) => (t === d.id ? null : d.id))} aria-expanded={tint === d.id} title="Colour of the title on its spine" aria-label={`Colour of the title on the spine of ${d.title || 'Untitled'}`} className="shrink-0 rounded p-1 hover:bg-white/15"><Palette className="h-3 w-3" style={d.title_color ? { color: d.title_color, filter: 'drop-shadow(0 0 1px #fff)' } : undefined} /></button>}
          {elsewhere?.has(d.id) ? <span className="shrink-0 pr-1 text-[10px] opacity-60" title="It stands in a bookcase you added">other case</span>
            : shelves.length > 1 && (
              <select value={pins[d.id] ?? ''} onChange={(e) => onPin(d.id, e.target.value === '' ? undefined : Number(e.target.value))} title="Which shelf it stands on" aria-label={`Shelf for ${d.title || 'Untitled'}`} className="w-16 shrink-0 rounded border border-white/20 bg-slate-900 px-0.5 py-0.5 text-[10px] text-white">
                <option value="">Any shelf</option>
                {shelves.map((s) => <option key={s.i} value={s.i}>{s.name}</option>)}
              </select>
            )}
          </div>
          {tint === d.id && <div className="px-1.5 pb-2 pt-1"><SpineTitleColor dark value={d.title_color || ''} onChange={(c) => onInk(d.id, c)} /></div>}
        </li>
      ))}
    </ul>
  );
}