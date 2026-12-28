import React, { useRef, useEffect, useState } from 'react';
import { Camera, CopyPlus, Loader2, Palette, Pencil, PersonStanding, Trash2, Type, X } from 'lucide-react';
import BoardColorSwatches from '@/components/board/BoardColorSwatches';
import BoardCardContent from '@/components/board/BoardCardContent';
import BoardNoteContent from '@/components/board/BoardNoteContent';
import BoardExtraContent from '@/components/board/BoardExtraContent';
import BoardTable from '@/components/board/BoardTable';
import FigureFace from '@/components/board/figures/FigureFace';
import FontSelect from '@/components/map/FontSelect';
import { hexToHsl } from '@/lib/ThemeContext';
import { ensureFont } from '@/lib/fonts';
import { cardLook } from '@/lib/boardThemes';
import { CATEGORY_COLORS } from '@/components/LoreCard';
import { hasLook } from '@/lib/character/species';

const WIDTHS = { note: 320, heading: 220, lore: 260, event: 260, image: 280, link: 280, map: 320, pdf: 220, column: 340, figure: 300 };
const RESIZABLE = new Set(['note', 'image', 'link', 'map', 'pdf', 'column', 'figure']);
const EDITABLE = new Set(['note', 'heading', 'image', 'link', 'column', 'table', 'figure']);
const ROUND = 'flex h-7 w-7 items-center justify-center rounded-full border border-border bg-card text-muted-foreground shadow hover:text-foreground';
const DRAG_START = 4; // pixels the pointer must move before a press becomes a drag

// `nested`: the card sits inside a column (stacked, as wide as the column).
// `children`: for a column, the cards inside it.
// `figures`: what can be done with 3D scenes (see hooks/useBoardFigures.js) · `staging`: this one is being posed.
// `names`: the lore cards on this board, by id · `onAgain`, `onFigure`: add a card like this scene, or a scene with this character
export default function BoardCard({
  card, zoom, lore, event, map, doc, universe, worldId, onMove, onDrop, onSize, onUpdate, onRemove, onStartLink, look = null,
  nested = false, onDetach = null, children = null, dropIndex = null, isDropTarget = false, onBodyScroll = null,
  figures = null, staging = false, names = null, onAgain = null, onFigure = null,
}) {
  const ref = useRef(null);
  const [panel, setPanel] = useState(null); // 'colors' | 'text' | null
  const [editTick, setEditTick] = useState(0); // bumped to open the card's text for editing

  useEffect(() => {
    const el = ref.current;
    const ro = new ResizeObserver(() => onSize(card.id, el.offsetWidth, el.offsetHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, [card.id]); // eslint-disable-line

  // An open panel closes when you press anywhere outside this card.
  useEffect(() => {
    if (!panel) return;
    const away = (e) => { if (!ref.current?.contains(e.target) && !e.target.closest?.('[data-font-menu]')) setPanel(null); };
    window.addEventListener('pointerdown', away, true);
    return () => window.removeEventListener('pointerdown', away, true);
  }, [panel]);

  useEffect(() => { if (card.title_font) ensureFont(card.title_font); if (card.body_font) ensureFont(card.body_font); }, [card.title_font, card.body_font]);

  // Pressing a card doesn't grab it straight away: it only starts moving once
  // the pointer has travelled a few pixels, so clicks and double-clicks reach
  // the card's text (to edit it) and a plain click never moves or re-saves it.
  const down = (e) => {
    e.stopPropagation();
    if (staging || e.button !== 0 || e.target.closest('input,textarea,select,button,a,[data-no-drag]')) return;
    const start = { sx: e.clientX, sy: e.clientY, ox: card.x, oy: card.y, moving: false };
    const mv = (ev) => {
      if (!start.moving) {
        if (Math.hypot(ev.clientX - start.sx, ev.clientY - start.sy) < DRAG_START) return;
        start.moving = true;
        // a card inside a column comes out onto the board where it is now
        if (nested && onDetach) { const p = onDetach(card.id, ref.current.getBoundingClientRect()); start.ox = p.x; start.oy = p.y; }
      }
      onMove(card.id, start.ox + (ev.clientX - start.sx) / zoom, start.oy + (ev.clientY - start.sy) / zoom, ev);
    };
    const up = (ev) => {
      window.removeEventListener('pointermove', mv);
      window.removeEventListener('pointerup', up);
      if (start.moving) onDrop(card.id, ev);
    };
    window.addEventListener('pointermove', mv);
    window.addEventListener('pointerup', up);
  };

  // Resize from the bottom-right corner; columns also from their right and bottom edges.
  // mode: 'both' | 'width' | 'height'
  const resize = useRef(null);
  const startResize = (mode = 'both') => (e) => {
    e.stopPropagation(); e.preventDefault();
    const el = ref.current;
    resize.current = { sx: e.clientX, sy: e.clientY, w: el.offsetWidth, h: el.offsetHeight };
    const mv = (ev) => {
      const r = resize.current;
      if (!r) return;
      const w = mode === 'height' ? r.w : Math.max(card.kind === 'column' ? 200 : 160, Math.round(r.w + (ev.clientX - r.sx) / zoom));
      const h = mode === 'width' ? r.h : Math.max(140, Math.round(r.h + (ev.clientY - r.sy) / zoom));
      el.style.width = `${w}px`;
      if (card.kind === 'column') el.style.height = `${h}px`;
      r.last = { w, h };
    };
    const up = () => {
      window.removeEventListener('pointermove', mv);
      window.removeEventListener('pointerup', up);
      const last = resize.current?.last;
      resize.current = null;
      if (last) onUpdate(card.id, card.kind === 'column' ? { width: last.w, height: last.h } : { width: last.w });
    };
    window.addEventListener('pointermove', mv);
    window.addEventListener('pointerup', up);
  };

  const isHeading = card.kind === 'heading';
  const isColumn = card.kind === 'column';
  const accent = card.color
    ? (isHeading ? { color: card.color } : { borderColor: card.color, borderTopWidth: 4 })
    : {};
  // Per-card text style: a body font, a title font and a text colour.
  const textStyle = {
    ...(card.body_font ? { fontFamily: card.body_font } : {}),
    ...(card.title_font ? { '--title-font': card.title_font } : {}),
    ...(/^#[0-9a-f]{6}$/i.test(card.text_color || '') ? {
      '--card-foreground': hexToHsl(card.text_color), '--foreground': hexToHsl(card.text_color),
    } : {}),
  };
  const save = (patch) => onUpdate(card.id, patch);
  // The board theme's look for this kind of card, then the card's own fill.
  const kindLook = cardLook(look, card.kind);
  const fill = (() => {
    if (/^#[0-9a-f]{6}$/i.test(card.bg_color || '')) return card.bg_color;
    if (card.kind !== 'lore') return null;
    // lore cards: the board's background a shade lighter (or the theme's fill),
    // tinted by the card's category if the theme says so
    const base = kindLook.background || 'color-mix(in srgb, hsl(var(--muted)) 88%, white)';
    const cat = look?.loreByCategory && lore && CATEGORY_COLORS[lore.category];
    return cat ? `color-mix(in srgb, ${cat} 24%, ${base})` : base;
  })();

  return (
    <div ref={ref} data-card-id={card.id} data-column={isColumn ? card.id : undefined} data-title-font={card.title_font ? '' : undefined} onPointerDown={down}
      className={`${isColumn ? 'group/col' : 'group/card'} ${nested ? 'relative' : 'absolute'} cursor-grab select-none active:cursor-grabbing ${isHeading ? 'py-2' : isColumn ? 'flex flex-col rounded-xl border-2 border-dashed border-border' : 'rounded-lg border border-border bg-card shadow-md'}`}
      style={{
        ...(nested ? { width: '100%' } : { left: card.x, top: card.y, width: card.width || (isHeading || card.kind === 'table' ? 'max-content' : WIDTHS[card.kind] || 260) }),
        ...(card.kind === 'table' && !nested ? { minWidth: 220 } : {}),
        ...(isHeading && !nested ? { minWidth: 160, maxWidth: 900 } : {}),
        ...(isColumn ? {
          height: card.height || 480, background: 'hsl(var(--card) / 0.45)',
          borderColor: isDropTarget ? 'hsl(var(--primary))' : card.color || 'hsl(var(--muted-foreground) / 0.55)',
          ...(isDropTarget ? { borderStyle: 'solid', boxShadow: '0 0 0 3px hsl(var(--primary) / 0.25)' } : {}),
        } : {}),
        ...kindLook,
        ...(fill ? { background: fill } : {}),
        ...(isColumn && isDropTarget ? { borderColor: 'hsl(var(--primary))' } : {}),
        ...accent, ...textStyle, ...(staging ? { rotate: 'none' } : {}),
      }}>

      {/* hover actions */}
      <div data-no-drag className={`absolute -top-3.5 right-2 z-10 items-center gap-1 ${staging ? 'hidden' : panel ? 'flex' : isColumn ? 'hidden group-hover/col:flex' : 'hidden group-hover/card:flex'}`}>
        {card.kind === 'figure' && figures && (
          <>
            <button onClick={() => figures.open(card.id)} title="Turn and pose" className={ROUND}><PersonStanding className="h-3.5 w-3.5" /></button>
            {onAgain && <button onClick={() => onAgain(card)} title="Another pose: the same scene once more, on a card of its own" className={ROUND}><CopyPlus className="h-3.5 w-3.5" /></button>}
            <button onClick={() => figures.toImages(card)} disabled={figures.busy.includes(card.id)} title="Save a picture of it to your Images" className={ROUND}>{figures.busy.includes(card.id) ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Camera className="h-3.5 w-3.5" />}</button>
          </>
        )}
        {card.kind === 'lore' && hasLook(lore) && onFigure && <button onClick={() => onFigure(card, lore)} title={`Put ${lore.title} on the board in 3D, to pose`} className={ROUND}><PersonStanding className="h-3.5 w-3.5" /></button>}
        {EDITABLE.has(card.kind) && (
          <button onClick={() => setEditTick((t) => t + 1)} title="Edit text (or double-click it)"
            className="flex h-7 w-7 items-center justify-center rounded-full border border-border bg-card text-muted-foreground shadow hover:text-foreground"><Pencil className="h-3.5 w-3.5" /></button>
        )}
        <button onClick={() => setPanel((p) => (p === 'text' ? null : 'text'))} title="Fonts and text colour"
          className="flex h-7 w-7 items-center justify-center rounded-full border border-border bg-card text-muted-foreground shadow hover:text-foreground"><Type className="h-3.5 w-3.5" /></button>
        <button onClick={() => setPanel((p) => (p === 'colors' ? null : 'colors'))} title="Card colour"
          className="flex h-7 w-7 items-center justify-center rounded-full border border-border bg-card text-muted-foreground shadow hover:text-foreground"><Palette className="h-3.5 w-3.5" /></button>
        <button onClick={() => onRemove(card.id)} title="Remove card"
          className="flex h-7 w-7 items-center justify-center rounded-full border border-border bg-card text-destructive shadow"><Trash2 className="h-3.5 w-3.5" /></button>
      </div>

      {panel === 'colors' && (
        <div data-no-drag className="absolute bottom-full left-0 z-20 mb-4 space-y-1.5 rounded-lg border border-border bg-card p-2 text-[11px] shadow-xl" onPointerDown={(e) => e.stopPropagation()}>
          <div className="flex items-center justify-between gap-2 text-muted-foreground">
            <span>{isHeading ? 'Colour' : 'Edge colour'}</span>
            {card.color && <button onClick={() => save({ color: '' })} className="underline">reset</button>}
          </div>
          <BoardColorSwatches value={card.color} onChange={(c) => save({ color: c })} />
          {!isHeading && (
            <>
              <div className="flex items-center justify-between gap-2 pt-1 text-muted-foreground">
                <span>Fill</span>
                {card.bg_color && <button onClick={() => save({ bg_color: '' })} className="underline">reset</button>}
              </div>
              <BoardColorSwatches value={card.bg_color} onChange={(c) => save({ bg_color: c })} />
            </>
          )}
        </div>
      )}
      {panel === 'text' && (
        <div data-no-drag className="absolute bottom-full left-0 z-20 mb-4 w-64 space-y-2 rounded-lg border border-border bg-card p-3 text-xs shadow-xl"
          style={{ fontFamily: 'ui-sans-serif, system-ui, sans-serif' }} onPointerDown={(e) => e.stopPropagation()}>
          <div className="flex items-center justify-between">
            <span className="font-semibold text-card-foreground">Text style</span>
            <button onClick={() => setPanel(null)} className="text-muted-foreground"><X className="h-3.5 w-3.5" /></button>
          </div>
          <label className="block text-muted-foreground">Title font
            <FontSelect value={card.title_font || ''} onChange={(v) => save({ title_font: v })} allowDefault="Board font" className="mt-0.5 text-xs" />
          </label>
          <label className="block text-muted-foreground">Text font
            <FontSelect value={card.body_font || ''} onChange={(v) => save({ body_font: v })} allowDefault="Board font" className="mt-0.5 text-xs" />
          </label>
          <label className="flex items-center justify-between text-muted-foreground">Text colour
            <span className="flex items-center gap-1">
              <input type="color" value={card.text_color || '#ffffff'} onChange={(e) => save({ text_color: e.target.value })} className="h-6 w-8 cursor-pointer rounded border-0 bg-transparent p-0" />
              {card.text_color && <button onClick={() => save({ text_color: '' })} className="underline">reset</button>}
            </span>
          </label>
        </div>
      )}

      {card.kind === 'table' ? (
        <div>
          <BoardExtraContent card={{ ...card, kind: 'table-title' }} onSave={save} editTick={editTick} />
          <BoardTable card={card} onSave={save} scroll={nested} />
        </div>
      ) : card.kind === 'note' || isHeading
        ? <BoardNoteContent card={card} universeId={universe?.id} onSave={save} editTick={editTick} />
        : card.kind === 'figure'
          ? <>
              <FigureFace card={card} lore={names || undefined} staging={staging} onOpen={figures?.open} />
              <BoardExtraContent card={{ ...card, kind: 'caption' }} onSave={save} editTick={editTick} />
            </>
        : ['image', 'link', 'map', 'pdf', 'column'].includes(card.kind)
          ? <BoardExtraContent card={card} map={map} doc={doc} worldId={worldId} onSave={save} editTick={editTick} />
          : <BoardCardContent card={card} lore={lore} event={event} universe={universe} />}
      {isColumn && (
        <div data-col-body={card.id} onScroll={onBodyScroll || undefined} className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-3 pb-3 pt-4">
          <div className="flex flex-col gap-4">
            {React.Children.toArray(children).map((child, i) => (
              <React.Fragment key={child.key}>
                {dropIndex === i && <div className="h-1 rounded-full bg-primary" />}
                {child}
              </React.Fragment>
            ))}
            {dropIndex != null && dropIndex >= React.Children.count(children) && <div className="h-1 rounded-full bg-primary" />}
          </div>
          {!React.Children.count(children) && dropIndex == null && (
            <p className="mt-2 rounded-lg border border-dashed border-border px-3 py-6 text-center text-[11px] text-muted-foreground">Drag cards in here to stack them in this column</p>
          )}
        </div>
      )}
      {RESIZABLE.has(card.kind) && !nested && !staging && (
        <div data-no-drag onPointerDown={startResize('both')} title="Drag to resize"
          className={`absolute -bottom-1.5 -right-1.5 z-10 hidden h-4 w-4 cursor-nwse-resize rounded-sm border-2 border-card bg-primary shadow ${isColumn ? 'group-hover/col:block' : 'group-hover/card:block'}`} />
      )}
      {isColumn && (
        <>
          <div data-no-drag onPointerDown={startResize('width')} title="Drag to make the column wider or narrower"
            className="absolute -right-1.5 bottom-4 top-9 z-10 w-3 cursor-ew-resize">
            <div className="mx-auto hidden h-full w-1 rounded-full bg-primary/70 group-hover/col:block" />
          </div>
          <div data-no-drag onPointerDown={startResize('height')} title="Drag to make the column longer or shorter"
            className="absolute -bottom-1.5 left-4 right-4 z-10 h-3 cursor-ns-resize">
            <div className="my-auto mt-1 hidden h-1 w-full rounded-full bg-primary/70 group-hover/col:block" />
          </div>
        </>
      )}
      {!staging && <button onPointerDown={(e) => { e.stopPropagation(); onStartLink(card.id, e); }} title="Drag to another card to draw an arrow"
        className={`absolute -right-2.5 z-20 hidden h-5 w-5 cursor-crosshair ${isColumn ? 'top-2' : 'top-1/2 -translate-y-1/2'} rounded-full border-2 border-card bg-orange-500 shadow ${isColumn ? 'group-hover/col:block' : 'group-hover/card:block'}`} />}
    </div>
  );
}
