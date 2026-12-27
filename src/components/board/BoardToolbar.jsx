import React, { useState } from 'react';
import { StickyNote, Heading, BookOpen, Clock, ZoomIn, ZoomOut, Maximize, Image as ImageIcon, Link2, Map as MapIcon, Columns3, Plus, FileText, Table2, Brush, Network, PersonStanding } from 'lucide-react';

export const ELEMENTS = {
  note: [StickyNote, 'Note', 'Free text: ideas, notes, questions'],
  heading: [Heading, 'Heading', 'A large title to label part of the board'],
  lore: [BookOpen, 'Lore card', 'Cards from any planet in this universe'],
  image: [ImageIcon, 'Picture', 'From your Images library, or upload one'],
  figure: [PersonStanding, '3D figure', 'A character, a creature or a thing in 3D, to pose and turn'],
  link: [Link2, 'Link', 'A website, with a note'],
  map: [MapIcon, 'Map', 'A snapshot of one of this planet\'s maps'],
  event: [Clock, 'Event', 'Events from the timeline'],
  pdf: [FileText, 'Document', 'From this planet\'s Documents, or upload one'],
  table: [Table2, 'Table', 'Rows and columns you can colour and highlight'],
  column: [Columns3, 'Column', 'A box that groups the cards inside it'],
};

// The list of elements you can add, as a menu.
export function AddElementMenu({ kinds, onAdd, style, className = '' }) {
  return (
    <div onPointerDown={(e) => e.stopPropagation()} onDoubleClick={(e) => e.stopPropagation()}
      className={`z-30 w-72 overflow-hidden rounded-xl border border-border bg-card p-1 shadow-xl ${className}`} style={style}>
      {kinds.map((k) => {
        const [Icon, label, desc] = ELEMENTS[k];
        return (
          <button key={k} onClick={() => onAdd(k)} className="flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2 text-left hover:bg-muted">
            <Icon className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            <span>
              <span className="block text-sm font-medium text-card-foreground">{label}</span>
              <span className="block text-[11px] text-muted-foreground">{desc}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

export default function BoardToolbar({ onAdd, zoom, onZoom, onReset, kinds = ['note', 'heading', 'lore', 'event'], onDraw = null, drawing = false, onFamilyLinks = null }) {
  const [open, setOpen] = useState(false);
  return (
    <div onPointerDown={(e) => e.stopPropagation()} onDoubleClick={(e) => e.stopPropagation()}
      className="absolute left-3 top-3 z-20 flex items-center gap-1 rounded-lg border border-border bg-card p-1 shadow-md">
      <div className="relative">
        <button onClick={() => setOpen((o) => !o)} title="Add an element (or double-click the board)"
          className="flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground">
          <Plus className="h-4 w-4" /> Add element
        </button>
        {open && (
          <>
            <div className="fixed inset-0 z-20" onClick={() => setOpen(false)} />
            <AddElementMenu kinds={kinds} onAdd={(k) => { setOpen(false); onAdd(k); }} className="absolute left-0 top-full mt-1" />
          </>
        )}
      </div>
      {onDraw && (
        <button onClick={onDraw} title="Draw on the board: pen, highlighter, lines, arrows and shapes"
          className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold ${drawing ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted hover:text-foreground'}`}>
          <Brush className="h-4 w-4" /> Draw
        </button>
      )}
      {onFamilyLinks && (
        <button onClick={onFamilyLinks} title="Draw labelled arrows between the character cards on this board: parents, partners, siblings and every other relationship they have"
          className="flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold text-muted-foreground hover:bg-muted hover:text-foreground">
          <Network className="h-4 w-4" /> Auto-link family
        </button>
      )}
      <div className="mx-1 h-5 w-px bg-border" />
      <button onClick={() => onZoom(0.85)} className="rounded p-1.5 text-muted-foreground hover:bg-muted" title="Zoom out"><ZoomOut className="h-4 w-4" /></button>
      <span className="w-10 text-center text-xs tabular-nums text-muted-foreground">{Math.round(zoom * 100)}%</span>
      <button onClick={() => onZoom(1.15)} className="rounded p-1.5 text-muted-foreground hover:bg-muted" title="Zoom in"><ZoomIn className="h-4 w-4" /></button>
      <button onClick={onReset} className="rounded p-1.5 text-muted-foreground hover:bg-muted" title="Reset view"><Maximize className="h-4 w-4" /></button>
    </div>
  );
}
