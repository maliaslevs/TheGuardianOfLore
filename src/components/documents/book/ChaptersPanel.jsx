import React, { useEffect, useMemo, useState } from 'react';
import { DragDropContext, Draggable, Droppable } from '@hello-pangea/dnd';
import { GripVertical, MoreHorizontal, Plus, Scissors, Sparkles, Undo2 } from 'lucide-react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { confirmDialog } from '@/lib/dialogs';
import { addAfter, duplicate, findTitles, joinBefore, listChapters, moved, reach, remove, rename, reorder, sectionToChapter, setPart, withId } from '@/lib/book/chapters';
import { bookOf, numberChapters } from '@/lib/book/settings';

const muted = { color: 'hsl(var(--muted-foreground))' };
const fg = { color: 'hsl(var(--foreground))' };
const line = { borderColor: 'hsl(var(--sidebar-border))' };
const field = 'w-full rounded-md border bg-transparent px-1.5 py-1 text-xs outline-none focus:ring-1';
const STATUS = [['', 'No status', 'transparent'], ['idea', 'Idea', '#9b8cf0'], ['draft', 'Draft', '#e0a53a'], ['revise', 'Revising', '#4a9fe0'], ['done', 'Done', '#4bb36a']];
const count = (n) => (n >= 10000 ? `${Math.round(n / 1000)}k` : n.toLocaleString());

// The chapters of a written document (its Heading 1s): go to one, rename,
// drag into another order with all their text, add, join, copy and delete.
// onBody(html) changes the text; `undo` is the text before the last such change.
export default function ChaptersPanel({ body, onBody, undo, onUndo, ps, setPage, layout, current, onJump, onSplit, onColour }) {
  const book = bookOf(ps);
  const [shown, setShown] = useState(body);        // read a moment after typing stops
  useEffect(() => { const t = setTimeout(() => setShown(body), 350); return () => clearTimeout(t); }, [body]);
  const { front, chapters, likely } = useMemo(() => listChapters(shown), [shown]);
  const list = useMemo(() => numberChapters({ ...book, chapter_label: book.chapter_label || 'digit' }, chapters), [chapters, book.chapters, book.chapter_label, book.chapter_word, book.part_word]);
  const [naming, setNaming] = useState(-1);
  const [opened, setOpened] = useState(-1);        // the one whose notes are shown
  const [sections, setSections] = useState(false);
  const total = front + chapters.reduce((n, c) => n + c.words, 0);

  // Everything works on the newest text; if that differs from what is listed, the list catches up first.
  const act = (fn) => { const now = listChapters(body).chapters; if (now.length !== chapters.length) { setShown(body); return; } const next = fn(body); if (next !== body) { onBody(next); setShown(next); } };
  const about = (i, patch) => {
    const { html, id } = withId(body, i);
    if (html !== body) { onBody(html, true); setShown(html); }
    setPage((p) => ({ book: { ...(p.book || {}), chapters: { ...(p.book?.chapters || {}), [id]: { ...(p.book?.chapters?.[id] || {}), ...patch } } } }));
  };
  const drop = ({ source, destination }) => { if (destination && destination.index !== source.index) act((b) => reorder(b, moved(chapters, source.index, destination.index))); };
  const step = (i, by) => {
    const [a, b] = reach(chapters, i), to = by < 0 ? a - 1 : b + 1;
    if (to < 0 || to >= chapters.length) return;
    let target = to;
    if (chapters[i].part && by < 0) while (target > 0 && !chapters[target].part) target--; // over the whole part before it
    act((html) => reorder(html, moved(chapters, i, target)));
  };
  const del = async (c) => {
    if (!(await confirmDialog({ title: `Delete “${c.title}”?`, message: c.part ? 'The part’s title and any text right under it are removed. Its chapters stay.' : `Its ${c.words.toLocaleString()} words are removed too. Undo, above the chapters, brings it back until you type something else.`, confirmLabel: 'Delete', danger: true }))) return;
    act((b) => remove(b, c.i));
    setOpened(-1);
  };
  const add = (i, part) => { act((b) => addAfter(b, i, part ? 'New part' : 'New chapter', part)); setTimeout(() => setNaming(i < 0 ? 0 : i + 1), 150); }; // (after the editor has taken it in, and the cursor with it)
  const btn = 'flex items-center justify-center gap-1 rounded-md border px-2 py-1.5 text-xs hover:bg-[hsl(var(--muted))]';

  return (
    <div className="space-y-2" data-panel="chapters">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-semibold uppercase tracking-wider" style={muted}>Chapters</p>
        {undo && <button type="button" onClick={onUndo} className="flex items-center gap-1 rounded px-1 text-[11px] underline" style={fg}><Undo2 className="h-3 w-3" /> Undo</button>}
      </div>
      {likely > 0 && (
        <button type="button" onClick={() => act(findTitles)} className={`${btn} w-full text-left`} style={{ ...fg, ...line }}>
          <Sparkles className="h-3.5 w-3.5 shrink-0" /> Turn {likely} line{likely > 1 ? 's' : ''} that look{likely > 1 ? '' : 's'} like {likely > 1 ? 'titles' : 'a title'} into chapters
        </button>
      )}
      {!list.length ? <p className="text-[11px]" style={muted}>None yet. Add one, or make a line in your text Heading 1.</p> : (
        <DragDropContext onDragEnd={drop}>
          <Droppable droppableId="chapters">
            {(area) => (
              <ul ref={area.innerRef} {...area.droppableProps} className="max-h-[45vh] overflow-y-auto rounded-md border py-0.5" style={line}>
                {front > 0 && <li><button type="button" onClick={() => onJump(-1)} className="w-full truncate px-2 py-1 text-left text-[11px] italic" style={muted}>Before the first chapter</button></li>}
                {list.map((c) => {
                  const kept = book.chapters?.[c.id] || {}, state = STATUS.find(([v]) => v === (kept.status || '')) || STATUS[0], page = layout?.chapters?.[c.i]?.page;
                  return (
                    <Draggable key={`${c.i}:${c.id}`} draggableId={`c${c.i}`} index={c.i} isDragDisabled={naming === c.i}>
                      {(d, snap) => (
                        <li ref={d.innerRef} {...d.draggableProps} className="text-xs" style={{ ...d.draggableProps.style, ...fg, background: snap.isDragging ? 'hsl(var(--card))' : current === c.i ? 'hsl(var(--muted))' : 'transparent' }}>
                          <div className={`flex items-center gap-1 pr-1 ${c.part || !list.some((x) => x.part && x.i < c.i) ? '' : 'pl-3'}`}>
                            <span {...d.dragHandleProps} title="Drag to move it" aria-label={`Move ${c.title}`} className="cursor-grab px-0.5 py-1.5" style={muted}><GripVertical className="h-3.5 w-3.5" /></span>
                            {state[0] && <span title={state[1]} className="h-2 w-2 shrink-0 rounded-full" style={{ background: state[2] }} />}
                            {naming === c.i ? (
                              <input autoFocus defaultValue={c.title} aria-label="Chapter title" className={field} style={line} onFocus={(e) => e.target.select()}
                                onBlur={(e) => { const v = e.target.value.trim(); setNaming(-1); if (v && v !== c.title) act((b) => rename(b, c.i, v)); }}
                                onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') { e.currentTarget.value = c.title; e.currentTarget.blur(); } }} />
                            ) : (
                              <button type="button" onClick={() => onJump(c.i)} onDoubleClick={() => setNaming(c.i)} title={`${c.title}\nClick to go there, double-click to rename`} className={`min-w-0 flex-1 truncate py-1.5 text-left ${c.part ? 'font-bold' : ''}`}>
                                {c.n > 0 && <span style={muted}>{c.part ? `${book.part_word || 'Part'} ${c.n}: ` : `${c.n}. `}</span>}{c.title}
                              </button>
                            )}
                            <span className="shrink-0 text-[10px] tabular-nums" style={muted} title={page !== undefined ? `Page ${page + 1} · ${c.words.toLocaleString()} words` : `${c.words.toLocaleString()} words`}>{page !== undefined ? `p. ${page + 1}` : count(c.words)}</span>
                            <DropdownMenu>
                              <DropdownMenuTrigger aria-label={`More for ${c.title}`} className="rounded p-1 hover:bg-[hsl(var(--muted))]" style={muted}><MoreHorizontal className="h-3.5 w-3.5" /></DropdownMenuTrigger>
                              <DropdownMenuContent align="end" onCloseAutoFocus={(e) => e.preventDefault()}>
                                <DropdownMenuItem onSelect={() => setTimeout(() => setNaming(c.i))}>Rename</DropdownMenuItem>
                                <DropdownMenuItem onSelect={() => setOpened(opened === c.i ? -1 : c.i)}>Status and notes</DropdownMenuItem>
                                <DropdownMenuItem onSelect={() => onColour(c.i)}>Colours of {c.part ? 'its pages' : 'this chapter'}</DropdownMenuItem>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem disabled={c.i === 0} onSelect={() => step(c.i, -1)}>Move up</DropdownMenuItem>
                                <DropdownMenuItem disabled={reach(chapters, c.i)[1] === chapters.length - 1} onSelect={() => step(c.i, 1)}>Move down</DropdownMenuItem>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem onSelect={() => setTimeout(() => add(c.i, false))}>Add a chapter after it</DropdownMenuItem>
                                {!c.part && <DropdownMenuItem onSelect={() => act((b) => duplicate(b, c.i))}>Make a copy</DropdownMenuItem>}
                                {!c.part && c.i > 0 && <DropdownMenuItem onSelect={() => act((b) => joinBefore(b, c.i))}>Join to the chapter before</DropdownMenuItem>}
                                <DropdownMenuItem onSelect={() => act((b) => setPart(b, c.i, !c.part))}>{c.part ? 'Make it a chapter' : 'Make it a part of the book'}</DropdownMenuItem>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem className="text-red-500" onSelect={() => setTimeout(() => del(c))}>Delete</DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </div>
                          {opened === c.i && (
                            <div className="space-y-1.5 px-2 pb-2">
                              <select value={kept.status || ''} onChange={(e) => about(c.i, { status: e.target.value })} aria-label="Status" className={field} style={{ ...line, background: 'hsl(var(--sidebar-background))' }}>{STATUS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
                              <textarea key={c.id} defaultValue={kept.note || ''} rows={3} placeholder="What happens here? (never printed)" onBlur={(e) => { if (e.target.value !== (kept.note || '')) about(c.i, { note: e.target.value }); }} className={`${field} resize-y`} style={line} />
                              <label className="flex items-center gap-2 text-[11px]" style={muted}><input type="checkbox" checked={c.n > 0} onChange={(e) => about(c.i, { numbered: e.target.checked })} /> Counts in the chapter numbers</label>
                            </div>
                          )}
                          {sections && c.sections.map((s, k) => (
                            <div key={k} className="flex items-center gap-1 pl-7 pr-1 text-[11px]" style={muted}>
                              <button type="button" onClick={() => onJump(c.i, k)} className="min-w-0 flex-1 truncate py-0.5 text-left">{s}</button>
                              <button type="button" onClick={() => act((b) => sectionToChapter(b, c.i, k))} title="Make this section a chapter of its own" className="rounded px-1 underline">Make chapter</button>
                            </div>
                          ))}
                        </li>
                      )}
                    </Draggable>
                  );
                })}
                {area.placeholder}
              </ul>
            )}
          </Droppable>
        </DragDropContext>
      )}
      {list.some((c) => c.sections.length) && <label className="flex items-center gap-2 text-[11px]" style={muted}><input type="checkbox" checked={sections} onChange={(e) => setSections(e.target.checked)} /> Show sections (Heading 2)</label>}
      <div className="flex gap-1">
        <button type="button" onClick={() => add(list.length - 1, false)} className={`${btn} flex-1`} style={{ ...fg, ...line }}><Plus className="h-3.5 w-3.5" /> Chapter</button>
        <button type="button" onClick={() => add(list.length - 1, true)} className={`${btn} flex-1`} style={{ ...fg, ...line }}><Plus className="h-3.5 w-3.5" /> Part</button>
      </div>
      {onSplit && <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={onSplit} className={`${btn} w-full`} style={{ ...fg, ...line }}><Scissors className="h-3.5 w-3.5" /> Start a chapter at the cursor</button>}
      <p className="text-[11px]" style={muted}>{list.filter((c) => !c.part).length} chapter{list.filter((c) => !c.part).length === 1 ? '' : 's'} · {total.toLocaleString()} words</p>
    </div>
  );
}
