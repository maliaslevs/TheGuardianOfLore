import React, { useId, useMemo, useRef } from 'react';
import { Ban } from 'lucide-react';
import useModelShelf from '@/hooks/useModelShelf';
import usePictures, { useRested } from '@/hooks/usePictureDesk';
import { lookId } from '@/lib/models/shelf';
import { FieldLabel } from './OptionChips';

const NOTHING = new Set(['none', 'bald', 'bare']);
// what of someone is seen in the small pictures: their own colours, on a plain figure
const seen = (a) => ({ skin: a.skin, eyes: a.eyes, hairColor: a.hairColor, hairTip: a.hairTip, hornColor: a.hornColor, primary: a.primary, secondary: a.secondary, metal: a.metal, features: Math.round(a.features * 4) / 4 });

// Choices as small pictures. look(option, seen): what someone wearing it looks like, laid over a plain figure in their own colours ·
// near: which part of them to show (see NEAR in lib/models/bench.js) · part: as in OptionChips
export default function PictureTiles({ label, options: every, value, onChange, look, near = 'face', behind = false, part = '', cols = 4, empty = NOTHING, off = null, a }) {
  const { shelf } = useModelShelf(), id = useId(), base = useRested(seen(a)), last = useRef({}), gone = (o) => (part ? shelf.off.has(lookId(part, o.id)) : off?.(o, shelf)), options = every.filter((o) => o.id === value || !gone(o));
  const ids = options.map((o) => o.id).join(), items = useMemo(() => options.filter((o) => !empty?.has(o.id)).map((o) => { const l = { ...base, ...look(o, base) }; return { id: `tile:${near}:${JSON.stringify(l)}`, of: o.id, label: o.label, kind: 'tile', look: l, near, behind }; }), [ids, base, near]);
  const picture = usePictures(id, items), wide = { 2: 'grid-cols-2', 3: 'grid-cols-3', 4: 'grid-cols-4' }[cols];
  return (
    <div role="group" aria-label={label}>
      {label && <FieldLabel>{label}</FieldLabel>}
      <div className={`grid gap-1.5 ${wide}`}>
        {options.map((o) => {
          const item = items.find((x) => x.of === o.id), url = item && picture(item), on = o.id === value; if (url) last.current[o.id] = url; const shown = url || last.current[o.id]; // (the old one stays until the new one is drawn)
          return (
            <button key={o.id} type="button" aria-pressed={on} onClick={() => onChange(o.id, o)}
              className={`group overflow-hidden rounded-lg border text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${on ? 'border-primary bg-primary/10 ring-2 ring-primary' : 'border-border bg-card hover:border-foreground/40'}`}>
              <span className="flex aspect-square items-center justify-center overflow-hidden bg-gradient-to-b from-[#8579b0] to-[#d0a9bb]">
                {shown ? <img src={shown} alt="" className="h-full w-full object-cover" /> : item ? (url === '' ? null : <span className="h-5 w-5 animate-pulse rounded-full bg-white/40 motion-reduce:animate-none" />) : <Ban className="h-5 w-5 text-white/80" />}
              </span>
              <span className={`block truncate px-1 py-1 text-[11px] leading-tight ${on ? 'font-semibold text-foreground' : 'text-muted-foreground'}`} title={o.label}>{o.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
