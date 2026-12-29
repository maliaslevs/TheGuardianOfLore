import React, { useRef, useState } from 'react';
import { Eye, GitBranch, Paintbrush, RotateCcw } from 'lucide-react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';

// What can be done with a door of the hall, or whatever else was right-clicked there, right where the pointer is.
//   about: { title, text, from, kids, go, icon, u } · colour: { now, own, set(hue or null) } for a closed door
export default function DoorMenu({ at, about, colour, onEnter, onView, onBranch, onClose }) {
  const [open, setOpen] = useState(true), hue = useRef(null), picking = useRef(false), Icon = about.icon;
  const shut = (o) => { if (o) return; setOpen(false); if (!picking.current) onClose(); };
  const pick = () => { picking.current = true; const el = hue.current; try { el.showPicker(); } catch { el.click(); } };
  return (
    <div className="absolute z-30" style={{ left: at.x, top: at.y }}>
      {colour && <input ref={hue} type="color" tabIndex={-1} aria-label="Colour of this door" defaultValue={colour.now} onChange={(e) => colour.set(e.target.value)} onBlur={onClose} className="pointer-events-none absolute h-px w-px opacity-0" />}
      <DropdownMenu open={open} onOpenChange={shut} modal={false}>
        <DropdownMenuTrigger asChild><span aria-hidden="true" className="block h-px w-px" /></DropdownMenuTrigger>
        <DropdownMenuContent align="start" sideOffset={2} className="w-max min-w-44 max-w-72" onCloseAutoFocus={(e) => e.preventDefault()} onContextMenu={(e) => e.preventDefault()}>
          <DropdownMenuLabel className="py-1"><span className="block text-sm">{about.title}</span>{about.text && <span className="line-clamp-3 text-[11px] font-normal leading-snug opacity-70">{about.text}</span>}{[about.from, about.kids].filter(Boolean).map((x) => <span key={x} className="block text-[11px] font-normal leading-snug opacity-70">{x}</span>)}</DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={onEnter}><Icon /> {about.u ? 'Enter' : about.go}</DropdownMenuItem>
          {about.u && <DropdownMenuItem onSelect={onView}><Eye /><span>View<span className="block text-[11px] leading-snug opacity-60">Choose the scene behind this door</span></span></DropdownMenuItem>}
          {about.u && <DropdownMenuItem onSelect={onBranch}><GitBranch /><span>Branch<span className="block text-[11px] leading-snug opacity-60">Begin another universe from this one</span></span></DropdownMenuItem>}
          {colour && <DropdownMenuItem onSelect={pick}><Paintbrush /> Door colour</DropdownMenuItem>}
          {colour?.own && <DropdownMenuItem onSelect={() => colour.set(null)}><RotateCcw /> Undo colour</DropdownMenuItem>}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
