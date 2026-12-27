import React, { useState, useEffect, useRef } from 'react';
import MentionText from '@/components/mentions/MentionText';
import { useSaver } from '@/lib/saveHub';

// Editable text for note and heading cards — double-click to edit, click away to save.
export default function BoardNoteContent({ card, onSave, universeId = null, editTick = 0 }) {
  const [editing, setEditing] = useState(!card.title && !card.body);
  const [title, setTitle] = useState(card.title || '');
  const [body, setBody] = useState(card.body || '');
  const isHeading = card.kind === 'heading';
  const saved = useRef({ title: card.title || '', body: card.body || '' });
  // the card's pencil button opens it for editing
  useEffect(() => { if (editTick) setEditing(true); }, [editTick]);

  // Autosave shortly after typing stops, so text is never lost
  useEffect(() => {
    if (title === saved.current.title && body === saved.current.body) return;
    const t = setTimeout(() => { saved.current = { title, body }; onSave({ title, body }); }, 600);
    return () => clearTimeout(t);
  }, [title, body]);

  const flush = () => {
    if (title === saved.current.title && body === saved.current.body) return;
    saved.current = { title, body };
    onSave({ title, body });
  };
  const flushNow = useRef(flush); flushNow.current = flush;
  useEffect(() => () => flushNow.current(), []); // leaving the board in the middle of a sentence
  useSaver({ busy: () => title !== saved.current.title || body !== saved.current.body, flush });
  const finish = (e) => {
    if (e.currentTarget.contains(e.relatedTarget)) return;
    flush();
    setEditing(false);
  };
  // Enter on the title (or Escape anywhere) closes the editor; Enter in the body adds a line
  const keys = (e) => {
    if (e.key === 'Escape' || (e.key === 'Enter' && e.target.tagName === 'INPUT')) { e.preventDefault(); flush(); setEditing(false); }
  };

  if (editing) {
    return (
      <div onBlur={finish} onKeyDown={keys} onPointerDown={(e) => e.stopPropagation()} className={isHeading ? 'p-1' : 'space-y-2 p-4'}>
        <input autoFocus value={title} size={isHeading ? Math.max(8, title.length + 1) : undefined} onChange={(e) => setTitle(e.target.value)} placeholder={isHeading ? 'Heading' : 'Title (e.g. Year 1 of the Gods\' Age)'}
          className={`board-title w-full bg-transparent outline-none placeholder:text-muted-foreground ${isHeading ? 'text-center font-heading text-2xl font-bold text-foreground' : 'text-sm font-bold italic text-card-foreground'}`} />
        {!isHeading && (
          <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={5} placeholder="Write what happened…"
            className="w-full resize-y bg-transparent text-sm leading-relaxed text-card-foreground outline-none placeholder:text-muted-foreground" />
        )}
      </div>
    );
  }

  if (isHeading) {
    return <h2 onDoubleClick={() => setEditing(true)} style={card.color ? { color: card.color } : undefined} className="board-title whitespace-pre-wrap px-2 text-center font-heading text-2xl font-bold leading-tight text-foreground">{card.title || 'Heading'}</h2>;
  }
  return (
    <div onDoubleClick={() => setEditing(true)} className="p-4">
      {card.title && <p className="board-title mb-2 text-sm font-bold italic text-card-foreground">{card.title}</p>}
      <p className="whitespace-pre-wrap text-sm leading-relaxed text-card-foreground">{card.body ? <MentionText text={card.body} universeId={universeId} /> : <span className="text-muted-foreground">Double-click to write…</span>}</p>
    </div>
  );
}