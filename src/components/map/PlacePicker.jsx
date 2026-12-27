import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, MapPin, Search, Sparkles } from 'lucide-react';
import LandformGlyph from '@/components/map/LandformGlyph';
import { LANDFORMS, LANDFORM_GROUPS, landformById } from '@/lib/landforms';

const muted = { color: 'hsl(var(--muted-foreground))' };

// Pins mode: what a click places, a lore pin or a landform stamp (searchable,
// with a picture of each landform in the map's style).
export default function PlacePicker({ value = 'pin', onChange, themeId = 'atlas' }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const boxRef = useRef(null);
  const searchRef = useRef(null);
  const current = value === 'pin' || value === 'portal' ? null : landformById(value);
  const portal = value === 'portal';

  useEffect(() => {
    if (!open) return undefined;
    setTimeout(() => searchRef.current?.focus(), 0);
    const away = (e) => { if (!boxRef.current?.contains(e.target)) setOpen(false); };
    window.addEventListener('pointerdown', away);
    return () => window.removeEventListener('pointerdown', away);
  }, [open]);

  const groups = useMemo(() => {
    const term = q.trim().toLowerCase();
    return LANDFORM_GROUPS.map((g) => [g, LANDFORMS.filter((l) => l.group === g && (!term || l.name.toLowerCase().includes(term)))])
      .filter(([, list]) => list.length);
  }, [q]);
  const showPin = !q.trim() || 'lore pin'.includes(q.trim().toLowerCase());
  const showPortal = !q.trim() || 'portal pocket universe'.includes(q.trim().toLowerCase());
  const pick = (v) => { onChange(v); setOpen(false); setQ(''); };
  const first = showPin ? 'pin' : showPortal ? 'portal' : groups[0]?.[1]?.[0]?.id;

  return (
    <div className="relative rounded-lg p-1" ref={boxRef} style={{ background: 'hsl(var(--muted))' }}>
      {/* Same tray and selected-tool colours as the Sculpt tools. */}
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open} title="What a click places"
        className="flex h-8 items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 text-xs font-medium"
        style={{ background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }}>
        <span className="text-[10px] uppercase tracking-wider opacity-75">Place</span>
        {current ? <LandformGlyph type={current.id} themeId={themeId} size={16} /> : portal ? <Sparkles className="h-4 w-4" /> : <MapPin className="h-4 w-4" />}
        {current ? current.name : portal ? 'Portal' : 'Lore pin'}
        <ChevronDown className="h-3.5 w-3.5 opacity-75" />
      </button>
      {open && (
        <div className="absolute left-0 top-full z-40 mt-1 w-72 overflow-hidden rounded-lg border shadow-xl"
          style={{ background: 'hsl(var(--popover))', borderColor: 'hsl(var(--border))', color: 'hsl(var(--popover-foreground))' }}>
          <div className="flex items-center gap-2 border-b px-2" style={{ borderColor: 'hsl(var(--border))' }}>
            <Search className="h-3.5 w-3.5 shrink-0" style={muted} />
            <input ref={searchRef} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search landforms…"
              onKeyDown={(e) => { if (e.key === 'Enter' && first) pick(first); if (e.key === 'Escape') setOpen(false); }}
              className="h-9 w-full bg-transparent text-sm outline-none" style={{ color: 'hsl(var(--popover-foreground))' }} />
          </div>
          <div className="max-h-80 overflow-y-auto p-1">
            {showPin && (
              <button onClick={() => pick('pin')} className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-[hsl(var(--muted))]"
                style={value === 'pin' ? { background: 'hsl(var(--muted))' } : {}}>
                <span className="flex h-6 w-6 items-center justify-center"><MapPin className="h-4 w-4" style={{ color: 'hsl(var(--primary))' }} /></span>
                Lore pin <span className="ml-auto text-[10px]" style={muted}>a named place</span>
              </button>
            )}
            {showPortal && (
              <button onClick={() => pick('portal')} className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-[hsl(var(--muted))]"
                style={portal ? { background: 'hsl(var(--muted))' } : {}}>
                <span className="flex h-6 w-6 items-center justify-center"><Sparkles className="h-4 w-4" style={{ color: 'hsl(var(--primary))' }} /></span>
                Portal <span className="ml-auto text-[10px]" style={muted}>to a pocket universe</span>
              </button>
            )}
            {groups.map(([g, list]) => (
              <div key={g}>
                <p className="px-2 pb-0.5 pt-2 text-[10px] font-semibold uppercase tracking-wider" style={muted}>{g}</p>
                {list.map((l) => (
                  <button key={l.id} onClick={() => pick(l.id)} className="flex w-full items-center gap-2 rounded-md px-2 py-1 text-left text-sm hover:bg-[hsl(var(--muted))]"
                    style={value === l.id ? { background: 'hsl(var(--muted))' } : {}}>
                    <LandformGlyph type={l.id} state={l.defaultState === 'dormant' ? 'active' : l.defaultState} themeId={themeId} size={24} />
                    <span className="min-w-0 flex-1 truncate">{l.name}</span>
                    {!l.card && <span className="text-[10px]" style={muted} title="Scenery: no lore card unless you make one">scenery</span>}
                  </button>
                ))}
              </div>
            ))}
            {!showPin && !showPortal && groups.length === 0 && <p className="px-2 py-3 text-xs" style={muted}>Nothing matches “{q}”.</p>}
          </div>
        </div>
      )}
    </div>
  );
}
