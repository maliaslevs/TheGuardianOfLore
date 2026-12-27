import React, { useMemo } from 'react';
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';
import { BookOpen, GripVertical, X } from 'lucide-react';
import { shelvesOf } from '@/lib/room/decor/bookcase';

const field = 'w-full rounded-md border border-white/20 bg-slate-900 px-2 py-1 text-white';

// The shelves of a bookcase you fill yourself: name each shelf, add books to it,
// and drag books along a shelf or onto another one.
export default function CaseBooks({ it, docs, onChange }) {
  const n = shelvesOf(it), byId = useMemo(() => new Map(docs.map((d) => [d.id, d])), [docs]);
  const bk = Array.from({ length: n }, (_, i) => (it.bk?.[i] || []).filter((id) => byId.has(id))), lb = Array.from({ length: n }, (_, i) => it.lb?.[i] || '');
  const inCase = new Set(bk.flat()), spare = docs.filter((d) => !inCase.has(d.id)).sort((a, b) => String(a.title || '').localeCompare(String(b.title || '')));
  const setBooks = (next) => onChange({ bk: next });
  const moved = ({ source: s, destination: t }) => {
    if (!t) return; const next = bk.map((l) => [...l]), [id] = next[Number(s.droppableId)].splice(s.index, 1); next[Number(t.droppableId)].splice(t.index, 0, id); setBooks(next);
  };
  const shelfName = (i) => (n === 1 ? 'The shelf' : i === 0 ? 'Top shelf' : i === n - 1 ? 'Bottom shelf' : `Shelf ${i + 1}`);

  return (
    <DragDropContext onDragEnd={moved}>
      <div className="space-y-2">
        {bk.map((list, i) => (
          <div key={i} className="rounded-md border border-white/15 p-1.5">
            <div className="mb-1 flex items-center gap-1.5"><span className="shrink-0 font-bold">{shelfName(i)}</span>
              <input value={lb[i]} maxLength={40} placeholder="Label (optional)" aria-label={`Label for ${shelfName(i).toLowerCase()}`} onChange={(e) => onChange({ lb: lb.map((x, j) => (j === i ? e.target.value : x)) })} className={field} /></div>
            <Droppable droppableId={String(i)}>
              {(p, snap) => (
                <ul ref={p.innerRef} {...p.droppableProps} className={`min-h-[28px] space-y-0.5 rounded ${snap.isDraggingOver ? 'bg-white/10' : ''}`}>
                  {list.map((id, k) => (
                    <Draggable key={id} draggableId={id} index={k}>
                      {(q) => (
                        <li ref={q.innerRef} {...q.draggableProps} className="flex items-center gap-1 rounded bg-slate-900/90 px-1 py-0.5">
                          <span {...q.dragHandleProps} title="Drag to move it" className="cursor-grab opacity-60"><GripVertical className="h-3.5 w-3.5" /></span>
                          <BookOpen className="h-3 w-3 shrink-0 opacity-60" /><span className="min-w-0 flex-1 truncate">{byId.get(id).title || 'Untitled'}</span>
                          <button onClick={() => setBooks(bk.map((l, j) => (j === i ? l.filter((x) => x !== id) : l)))} title="Take it off the shelf" aria-label="Take it off the shelf" className="rounded p-0.5 hover:bg-white/10"><X className="h-3 w-3" /></button>
                        </li>
                      )}
                    </Draggable>
                  ))}
                  {p.placeholder}
                  {!list.length && <li className="px-1 py-0.5 opacity-50">Empty</li>}
                </ul>
              )}
            </Droppable>
            <select value="" aria-label={`Add a book to ${shelfName(i).toLowerCase()}`} disabled={!spare.length} onChange={(e) => e.target.value && setBooks(bk.map((l, j) => (j === i ? [...l, e.target.value] : l)))} className={`${field} mt-1`}>
              <option value="">{spare.length ? '+ Add a book…' : 'Every document is here'}</option>
              {spare.map((d) => <option key={d.id} value={d.id}>{d.title || 'Untitled'}</option>)}
            </select>
          </div>
        ))}
        <p className="opacity-70">A crowded shelf gets thinner books. Books here leave the documents bookcase.</p>
      </div>
    </DragDropContext>
  );
}