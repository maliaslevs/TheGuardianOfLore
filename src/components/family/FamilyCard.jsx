import React, { useEffect, useRef, useState } from 'react';
import { cardPicture } from '@/lib/cardPicture';
import CardThumb from '@/components/lore/CardThumb';
import { Trash2, Palette, Users, ExternalLink, UserPlus } from 'lucide-react';
import BoardColorSwatches from '@/components/board/BoardColorSwatches';
import BoardNoteContent from '@/components/board/BoardNoteContent';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from '@/components/ui/dropdown-menu';
import { BOARD_CARD_W } from '@/lib/familyBoardLayout';

const WIDTHS = { character: BOARD_CARD_W, note: 280, heading: 220 };

// One card on the family board: a character, a note, or a heading.
export default function FamilyCard({ card, entry, worldName, zoom, dimmed, hovered, onHover, onLeave, onMove, onDrop, onUpdate, onRemove, onStartLink, onOpen, onAddRelative, onSize }) {
  const ref = useRef(null);
  const drag = useRef(null);
  const moved = useRef(false);
  const [showColors, setShowColors] = useState(false);

  useEffect(() => {
    const el = ref.current;
    const ro = new ResizeObserver(() => onSize(card.id, el.offsetWidth, el.offsetHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, [card.id]);

  const down = (e) => {
    e.stopPropagation();
    if (e.button !== 0 || e.target.closest('input,textarea,button,a')) return;
    drag.current = { sx: e.clientX, sy: e.clientY, ox: card.x, oy: card.y };
    moved.current = false;
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const move = (e) => {
    const d = drag.current;
    if (!d) return;
    moved.current = true;
    onMove(card.id, d.ox + (e.clientX - d.sx) / zoom, d.oy + (e.clientY - d.sy) / zoom);
  };
  const up = () => {
    if (drag.current && moved.current) onDrop(card.id);
    drag.current = null;
  };

  const isHeading = card.kind === 'heading';
  const isCharacter = card.kind === 'character';
  const accent = card.color ? (isHeading ? { color: card.color } : { borderColor: card.color }) : {};

  return (
    <div ref={ref} data-card-id={card.id} onPointerDown={down} onPointerMove={move} onPointerUp={up}
      onMouseEnter={onHover} onMouseLeave={onLeave}
      onDoubleClick={() => isCharacter && entry && onOpen?.(entry)}
      className={`group absolute cursor-grab select-none active:cursor-grabbing ${isHeading ? 'py-2' : 'rounded-xl border bg-card shadow-md'}`}
      style={{
        left: card.x,
        top: card.y,
        width: WIDTHS[card.kind] || 260,
        opacity: dimmed ? 0.3 : 1,
        touchAction: 'none',
        borderColor: hovered ? 'hsl(var(--primary))' : undefined,
        ...accent,
      }}>
      {showColors && (
        <div className="absolute -top-10 left-0 z-10">
          <BoardColorSwatches value={card.color} onChange={(c) => { onUpdate(card.id, { color: c }); setShowColors(false); }} />
        </div>
      )}

      {isCharacter ? (
        <div className="flex h-[68px] items-center gap-2 px-3">
          {cardPicture(entry)
            ? <CardThumb entry={entry} className="h-9 w-9 rounded-full" />
            : <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full" style={{ background: 'hsl(var(--muted))' }}><Users className="h-4 w-4 opacity-60" /></div>}
          <div className="min-w-0">
            <span className={`${worldName ? 'line-clamp-1' : 'line-clamp-2'} text-sm font-semibold leading-tight`} style={{ color: 'hsl(var(--card-foreground))' }}>{entry?.title || 'Missing character'}</span>
            {worldName && <span className="mt-0.5 block truncate text-[10px] font-medium uppercase tracking-wide" style={{ color: 'hsl(var(--primary))' }}>{worldName}</span>}
          </div>
        </div>
      ) : (
        <BoardNoteContent card={card} onSave={(patch) => onUpdate(card.id, patch)} />
      )}

      <div className="absolute -right-3 top-1 z-10 flex flex-col gap-1 opacity-0 group-hover:opacity-100">
        <button onClick={() => setShowColors((s) => !s)} title="Card color"
          className="flex h-7 w-7 items-center justify-center rounded-full border border-border bg-card text-muted-foreground shadow">
          <Palette className="h-3.5 w-3.5" />
        </button>
        {isCharacter && entry && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button title="Add a parent, sibling or cousin"
                className="flex h-7 w-7 items-center justify-center rounded-full border border-border bg-card text-muted-foreground shadow">
                <UserPlus className="h-3.5 w-3.5" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent side="right" align="start" className="w-36">
              <DropdownMenuItem onSelect={() => onAddRelative?.('parent')}>Add parent</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => onAddRelative?.('sibling')}>Add sibling</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => onAddRelative?.('cousin')}>Add cousin</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
        {isCharacter && entry && (
          <button onClick={() => onOpen?.(entry)} title="Open this entry"
            className="flex h-7 w-7 items-center justify-center rounded-full border border-border bg-card text-muted-foreground shadow">
            <ExternalLink className="h-3.5 w-3.5" />
          </button>
        )}
        <button onClick={() => onRemove(card.id)} title="Remove card from this board"
          className="flex h-7 w-7 items-center justify-center rounded-full border border-border bg-card text-destructive shadow">
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>

      <button onPointerDown={(e) => { e.stopPropagation(); onStartLink(card.id, e); }} title="Drag onto another card to connect them"
        className="absolute -right-2.5 top-1/2 hidden h-5 w-5 -translate-y-1/2 cursor-crosshair rounded-full border-2 border-card bg-orange-500 shadow group-hover:block" />
    </div>
  );
}