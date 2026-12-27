import React, { useEffect, useRef, useState } from 'react';
import { BookOpen } from 'lucide-react';
import DragHandle from '@/components/DragHandle';
import useDragSort, { moveItem } from '@/hooks/useDragSort';

// The shelf's books in the Go to menu: click one to open it, drag its grip to
// move it to another place on the shelf, or choose the shelf it stands on.
//   shelves: [{ i, name }] of the documents bookcase · pins: { id: shelf } · elsewhere: books in a bookcase of your own
export default function ShelfBookList({ docs, onOpen, onReorder, shelves = [], pins = {}, onPin, elsewhere }) {
  const [list, setList] = useState(docs);
  const latest = useRef(docs); latest.current = list;
  useEffect(() => { setList(docs); }, [docs]);
  const sort = useDragSort({ onMove: (from, to) => setList((l) => moveItem(l, from, to)), onDrop: () => onReorder(latest.current) });
  return (
    <ul className="mb-1 ml-3 max-h-64 overflow-y-auto border-l border-white/20 pl-1">
      {list.map((d, i) => (
        <li key={d.id} {...sort.item(i)} style={sort.style(i)} className="flex items-center rounded hover:bg-white/10">
          <DragHandle {...sort.handle(i)} size="h-3 w-3" className="ml-0.5 p-0.5 text-white/50 hover:text-white" />
          <button onClick={() => onOpen(d.id)} className="flex min-w-0 flex-1 items-center gap-1.5 px-1.5 py-1 text-left text-xs">
            <BookOpen className="h-3 w-3 shrink-0 opacity-70" /><span className="truncate">{d.title || 'Untitled'}</span>
          </button>
          {elsewhere?.has(d.id) ? <span className="shrink-0 pr-1 text-[10px] opacity-60" title="It stands in a bookcase you added">other case</span>
            : shelves.length > 1 && (
              <select value={pins[d.id] ?? ''} onChange={(e) => onPin(d.id, e.target.value === '' ? undefined : Number(e.target.value))} title="Which shelf it stands on" aria-label={`Shelf for ${d.title || 'Untitled'}`} className="w-16 shrink-0 rounded border border-white/20 bg-slate-900 px-0.5 py-0.5 text-[10px] text-white">
                <option value="">Any shelf</option>
                {shelves.map((s) => <option key={s.i} value={s.i}>{s.name}</option>)}
              </select>
            )}
        </li>
      ))}
    </ul>
  );
}