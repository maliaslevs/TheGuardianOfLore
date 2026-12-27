import React, { useEffect, useRef, useState } from 'react';
import { Clock, Moon, Sun } from 'lucide-react';
import { useClockNow } from '@/hooks/useWorldClock';
import ClockPanel from './ClockPanel';

// A small clock with the time, the date and the season; a click opens all of it.
//   className, style: of the button · panel: { className, style } of what opens
export default function ClockChip({ world, clock, calendar, reload, className = '', style, panel = {}, children }) {
  const now = useClockNow(clock, 500), [open, setOpen] = useState(false), box = useRef(null);
  useEffect(() => {
    if (!open) return undefined; const key = (e) => { if (e.key === 'Escape' && !document.querySelector('[role="dialog"]')) { e.stopPropagation(); setOpen(false); } }, out = (e) => { if (box.current && !box.current.contains(e.target) && e.target.closest?.('canvas') === null && !e.target.closest?.('.fixed')) setOpen(false); };
    window.addEventListener('keydown', key, true); document.addEventListener('pointerdown', out); return () => { window.removeEventListener('keydown', key, true); document.removeEventListener('pointerdown', out); };
  }, [open]);
  if (!clock) return null; const Icon = !now ? Clock : now.sun.day ? Sun : Moon;
  return (
    <div className="relative" ref={box}>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} title={now ? `${now.when}${now.season ? ` · ${now.season.name}` : ''}` : `A clock for ${world?.name || 'this planet'}, with its seasons`} className={className} style={style}>
        <Icon className="h-4 w-4 shrink-0" />{now ? <><span className="tabular-nums">{now.time}</span>{now.date && <span className="hidden sm:inline">{now.date.day} {clock.year.months[now.date.month - 1]?.name}</span>}{now.season && <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full border" style={{ background: now.season.color, borderColor: 'rgba(127,127,127,.5)' }} />{now.season.name}</span>}</> : 'Clock'}
      </button>
      {open && <div className={panel.className} style={panel.style}><ClockPanel world={world} clock={clock} calendar={calendar} reload={reload}>{children}</ClockPanel></div>}
    </div>
  );
}
