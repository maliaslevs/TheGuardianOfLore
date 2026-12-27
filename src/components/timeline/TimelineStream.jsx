import React, { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { Copy, Pencil, Star, Trash2 } from 'lucide-react';

const STEP = 146, CARD = 264; // cards take turns above and below the line, so each may be wider than its step
const muted = { color: 'hsl(var(--muted-foreground))' };

// Every event along one line, filling the space it is given: cards sit just above
// and just below the line, each on its own pin. The mouse wheel moves along it.
//   items: [{ event, color, place, to, date, localDate }]
export default function TimelineStream({ items, onEdit, onCosmic, onCopy, onDelete }) {
  const box = useRef(null);
  useEffect(() => {
    const el = box.current; if (!el) return undefined;
    const wheel = (e) => { // up and down goes along the line, unless there are taller cards to scroll to
      if (e.ctrlKey || e.shiftKey || Math.abs(e.deltaX) >= Math.abs(e.deltaY) || el.scrollHeight > el.clientHeight + 1 || el.scrollWidth <= el.clientWidth) return;
      e.preventDefault(); el.scrollLeft += e.deltaY * (e.deltaMode === 1 ? 16 : 1);
    };
    el.addEventListener('wheel', wheel, { passive: false }); return () => el.removeEventListener('wheel', wheel);
  }, []);
  const tools = (ev) => [['Cosmic date', Star, () => onCosmic(ev)], ['Edit', Pencil, () => onEdit(ev)], ['Copy', Copy, () => onCopy(ev)], ['Delete', Trash2, () => onDelete(ev)]];

  return (
    <div ref={box} tabIndex={0} role="region" aria-label="Events in order" className="min-h-0 flex-1 overflow-auto outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))]">
      <div className="relative grid min-h-full py-3" style={{ gridAutoFlow: 'column', gridAutoColumns: STEP, gridTemplateRows: 'minmax(max-content, 1fr) auto minmax(max-content, 1fr)', width: 'max-content', minWidth: '100%', paddingInline: (CARD - STEP) / 2 + 16 }}>
        <div className="self-center" style={{ gridRow: 2, gridColumn: `1 / span ${items.length}`, marginInline: -((CARD - STEP) / 2 + 16), height: 2, background: 'hsl(var(--border))' }} />
        {items.map(({ event: ev, color, place, to, date, localDate }, i) => {
          const above = i % 2 === 0, words = (
            <>
              <h3 className="text-sm font-bold leading-tight" style={{ color: 'hsl(var(--card-foreground))' }}>{ev.title}</h3>
              {ev.description && <p className="mt-1 line-clamp-4 text-xs" style={muted}>{ev.description}</p>}
              <p className="mt-2 text-[10px] font-bold tabular-nums" style={{ color: 'hsl(var(--primary))' }}>{date}</p>
              {localDate && <p className="text-[10px]" style={muted}>{localDate}</p>}
            </>
          );
          return (
            <React.Fragment key={ev.id}>
              <div className={`flex flex-col items-center ${above ? 'self-end' : 'self-start'}`} style={{ gridRow: above ? 1 : 3, gridColumn: i + 1, width: CARD, marginInline: (STEP - CARD) / 2 }}>
                {!above && <div className="h-5 w-0.5" style={{ background: color }} />}
                <article className="w-full rounded-xl border p-3 shadow-sm transition-shadow hover:shadow-md" style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}>
                  <div className="mb-1 flex items-center gap-1.5">
                    <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: color }} />
                    <span className="min-w-0 flex-1 truncate text-[10px] uppercase tracking-wider" style={muted}>{place}</span>
                    {tools(ev).map(([label, Icon, go]) => (
                      <button key={label} type="button" onClick={go} title={label} aria-label={`${label}: ${ev.title}`} className="rounded p-0.5 hover:bg-[hsl(var(--muted))]" style={label === 'Delete' ? { color: 'hsl(var(--destructive))' } : muted}><Icon className="h-3 w-3" /></button>
                    ))}
                  </div>
                  {to ? <Link to={to} className="block">{words}</Link> : <button type="button" onClick={() => onEdit(ev)} className="block w-full text-left">{words}</button>}
                </article>
                {above && <div className="h-5 w-0.5" style={{ background: color }} />}
              </div>
              <div className="z-10 h-4 w-4 self-center justify-self-center rounded-full border-2" style={{ gridRow: 2, gridColumn: i + 1, background: 'hsl(var(--card))', borderColor: color }} />
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
}
