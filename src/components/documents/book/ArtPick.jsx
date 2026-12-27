import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { drawBorder, drawCap, drawOrnament, drawPaper, drawTitle } from '@/lib/book/art';
import { ornamentOf } from '@/lib/book/settings';

const INK = '#5a3f22';
const DRAW = {
  border: [54, 74, (x, id) => { x.scale(0.225, 0.225); drawBorder(x, id === 'around' ? 'line' : id, 240, 329, 22, INK, 2.2); if (id === 'around') { x.fillStyle = '#fff'; x.fillRect(0, 0, 96, 110); x.fillRect(150, 230, 90, 99); drawOrnament(x, 'sprig', 52, 52, 34, INK); drawOrnament(x, 'sprig', 188, 277, 34, INK); } }],
  ornament: [84, 30, (x, id) => { const o = ornamentOf(id); if (!o) return; if (o.em) drawOrnament(x, id, 42, 15, Math.min(24, 76 / o.wide), INK); else { x.fillStyle = INK; x.textAlign = 'center'; x.font = '15px Georgia, serif'; x.fillText(o.text, 42, 20); } }],
  title: [84, 38, (x, id) => { x.font = '13px Georgia, serif'; x.textAlign = 'center'; if (id) drawTitle(x, id, 20, 10, 44, 16, INK, 14); x.fillStyle = id === 'banner' ? '#fff' : '#222'; x.fillText('Title', 42, 23); }],
  cap: [42, 42, (x, id) => { if (id) drawCap(x, { style: id, x: 3, y: 3, s: 36, text: 'A', family: 'Georgia, serif' }, INK, '#fff'); else { x.fillStyle = INK; x.font = '40px Georgia, serif'; x.textAlign = 'center'; x.fillText('A', 21, 35); } }],
  paper: [54, 74, (x, id) => { x.scale(0.225, 0.225); x.fillStyle = '#f1e4c6'; x.fillRect(0, 0, 240, 329); drawPaper(x, id, 0, 0, 240, 329, false, 3); }],
};

function Art({ kind, id }) {
  const ref = useRef(null), [w, h, draw] = DRAW[kind];
  useEffect(() => {
    const c = ref.current, k = Math.min(3, window.devicePixelRatio || 1) * 1.2;
    c.width = w * k; c.height = h * k;
    const x = c.getContext('2d');
    x.scale(k, k);
    draw(x, id);
  }, [kind, id, w, h, draw]);
  return <canvas ref={ref} aria-hidden="true" className="rounded-sm bg-white" style={{ width: w, height: h }} />;
}

// Choosing something drawn (a border, an ornament…) from small pictures of it.
export default function ArtPick({ kind, label, value, options, onChange }) {
  const [open, setOpen] = useState(false);
  const now = options.find(([id]) => id === value)?.[1] || 'None', line = { borderColor: 'hsl(var(--sidebar-border))' };
  return (
    <div className="text-[11px]" style={{ color: 'hsl(var(--muted-foreground))' }}>
      <div className="flex items-center justify-between gap-2"><span>{label}</span>
        <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-label={`${label}: ${now}`} className="flex w-36 items-center gap-1 rounded-md border px-1.5 py-1 text-left text-xs" style={{ ...line, color: 'hsl(var(--foreground))' }}>
          <span className="min-w-0 flex-1 truncate">{now}</span><ChevronDown className={`h-3 w-3 shrink-0 ${open ? 'rotate-180' : ''}`} />
        </button>
      </div>
      {open && (
        <div className="mt-1.5 flex max-h-72 flex-wrap gap-1.5 overflow-y-auto rounded-md border p-1.5" style={line}>
          {options.map(([id, name]) => (
            <button key={id} type="button" onClick={() => onChange(id)} aria-pressed={id === value} title={name} className="flex flex-col items-center gap-0.5 rounded-md border p-1 hover:bg-[hsl(var(--muted))]"
              style={{ borderColor: id === value ? 'hsl(var(--primary))' : 'transparent', boxShadow: id === value ? '0 0 0 1px hsl(var(--primary))' : 'none', width: DRAW[kind][0] + 14 }}>
              <Art kind={kind} id={id} /><span className="w-full break-words text-center text-[10px] leading-tight">{name}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
