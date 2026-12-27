import React, { useState } from 'react';
import { Palette, Check } from 'lucide-react';
import { MAP_THEMES, THEME_IDS, themeFor } from '@/lib/mapThemes';

// Floating "map style" picker over the map: this map's own style, or the planet default.
export default function MapThemePicker({ mapTheme, planetTheme, onChange, children }) {
  const [open, setOpen] = useState(false);
  const current = themeFor(mapTheme || planetTheme);
  const panel = { background: 'hsl(var(--popover))', border: '1px solid hsl(var(--border))', color: 'hsl(var(--popover-foreground))' };
  const muted = { color: 'hsl(var(--muted-foreground))' };
  const choose = (v) => { setOpen(false); onChange(v); };
  return (
    <div className="relative">
      <button onClick={() => setOpen((o) => !o)} className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium shadow backdrop-blur-md" style={panel}
        title="Map style">
        <Palette className="h-3.5 w-3.5" /> {current.label}
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div className="absolute left-0 top-full z-20 mt-1 w-64 overflow-hidden rounded-lg shadow-xl" style={panel}>
            <button onClick={() => choose('')} className="flex w-full items-start gap-2 px-3 py-2 text-left hover:bg-[hsl(var(--muted))]">
              <Check className="mt-0.5 h-3.5 w-3.5 shrink-0" style={{ opacity: mapTheme ? 0 : 1 }} />
              <span><span className="block text-xs font-medium">Planet default ({themeFor(planetTheme).label})</span>
                <span className="block text-[11px]" style={muted}>Change it in Map Studio Settings</span></span>
            </button>
            <div className="border-t" style={{ borderColor: 'hsl(var(--border))' }} />
            {THEME_IDS.map((id) => (
              <button key={id} onClick={() => choose(id)} className="flex w-full items-start gap-2 px-3 py-2 text-left hover:bg-[hsl(var(--muted))]">
                <Check className="mt-0.5 h-3.5 w-3.5 shrink-0" style={{ opacity: mapTheme === id ? 1 : 0 }} />
                <span><span className="block text-xs font-medium">{MAP_THEMES[id].label}</span>
                  <span className="block text-[11px]" style={muted}>{MAP_THEMES[id].description}</span></span>
              </button>
            ))}
            {children && <div className="border-t px-3 py-2" style={{ borderColor: 'hsl(var(--border))' }}>{children}</div>}
          </div>
        </>
      )}
    </div>
  );
}
