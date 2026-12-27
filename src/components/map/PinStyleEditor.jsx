import React, { useEffect, useMemo, useRef, useState } from 'react';
import debounce from 'lodash/debounce';
import { Switch } from '@/components/ui/switch';
import { PIN_SYMBOLS, pinLook } from '@/lib/pinStyles';
import FontSelect from '@/components/map/FontSelect';
import { LANDFORM_SIZE } from '@/lib/landforms';

const Label = ({ children }) => (
  <label className="text-xs font-medium uppercase tracking-wider" style={{ color: 'hsl(var(--muted-foreground))' }}>{children}</label>
);

const toHex = (c, fallback) => (c && c.startsWith('#') ? c : fallback);

// Look of a single pin: colours, label font, symbol, size, border and territory outline.
export default function PinStyleEditor({ pin, onUpdatePin }) {
  const [draft, setDraft] = useState({});
  const updateRef = useRef(onUpdatePin);
  updateRef.current = onUpdatePin;
  const pendingRef = useRef({});
  // One save per pause, carrying every field changed since the last one.
  const save = useMemo(() => debounce((id) => {
    const updates = pendingRef.current; pendingRef.current = {};
    updateRef.current(id, updates);
  }, 350), []);
  // Finish the last pin's save before showing another pin.
  useEffect(() => { setDraft({}); return () => save.flush(); }, [pin.id, save]);
  const set = (key, value) => {
    setDraft(d => ({ ...d, [key]: value }));
    pendingRef.current[key] = value;
    save(pin.id);
  };
  const p = { ...pin, ...draft };
  const lf = !!pin.landform || !!pin.portal_to; // landforms and portals are pictures: only their label font and size apply
  const look = pinLook(p);

  const colorRow = (key, label, fallback) => (
    <div className="flex items-center justify-between gap-2">
      <span className="text-sm" style={{ color: 'hsl(var(--card-foreground))' }}>{label}</span>
      <input type="color" value={toHex(p[key], fallback)} onChange={e => set(key, e.target.value)}
        className="h-7 w-10 cursor-pointer rounded border-0 bg-transparent" />
    </div>
  );

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <Label>{lf ? 'Label & size' : 'Pin Style'}</Label>
        {!lf && (p.color || p.label_color || p.label_text_color || p.font) && (
          <button type="button" className="text-xs underline" style={{ color: 'hsl(var(--muted-foreground))' }}
            title="Clear this pin's own colours and font so it follows the map style"
            onClick={() => { set('color', ''); set('label_color', ''); set('label_text_color', ''); set('font', ''); }}>
            Match map style
          </button>
        )}
      </div>
      {!lf && colorRow('color', 'Pin color', '#0ea5e9')}
      {!lf && colorRow('label_color', 'Label background', '#a855f7')}
      {!lf && colorRow('label_text_color', 'Text & symbol color', '#ffffff')}

      <div>
        <span className="text-sm" style={{ color: 'hsl(var(--card-foreground))' }}>Font</span>
        <FontSelect value={look.font} onChange={v => set('font', v)} className="mt-1" />
      </div>

      {!lf && <div>
        <span className="text-sm" style={{ color: 'hsl(var(--card-foreground))' }}>Symbol</span>
        <div className="mt-1 grid grid-cols-8 gap-1">
          {Object.entries(PIN_SYMBOLS).map(([key, Icon]) => {
            const active = (p.symbol || 'dot') === key;
            return (
              <button key={key} type="button" title={key === 'crystal' ? 'teleportation crystal' : key} onClick={() => set('symbol', key)}
                className="flex h-8 items-center justify-center rounded-md border"
                style={active
                  ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))', borderColor: 'hsl(var(--primary))' }
                  : { borderColor: 'hsl(var(--border))', color: 'hsl(var(--muted-foreground))' }}>
                {Icon ? <Icon className="h-4 w-4" /> : <span className="h-3 w-3 rounded-full" style={{ background: 'currentColor' }} />}
              </button>
            );
          })}
        </div>
      </div>}

      <div>
        <div className="flex justify-between text-sm" style={{ color: 'hsl(var(--card-foreground))' }}>
          <span>Size</span><span className="opacity-60">{look.size.toFixed(1)}×</span>
        </div>
        <input type="range" min={lf ? LANDFORM_SIZE.min : 0.6} max={lf ? LANDFORM_SIZE.max : 2.5} step="0.1" value={look.size} onChange={e => set('size', Number(e.target.value))} className="w-full" />
      </div>

      {!lf && <>
      <div className="flex items-center justify-between">
        <span className="text-sm" style={{ color: 'hsl(var(--card-foreground))' }}>White border</span>
        <Switch checked={look.ring} onCheckedChange={v => set('show_ring', v)} />
      </div>
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm" style={{ color: 'hsl(var(--card-foreground))' }}>
          Territory outline
          {!p.linked_map_id && <span className="block text-xs opacity-60">Link a sub-map to outline its area</span>}
        </span>
        <Switch checked={!!p.show_outline} disabled={!p.linked_map_id} onCheckedChange={v => set('show_outline', v)} />
      </div>
      </>}
    </div>
  );
}