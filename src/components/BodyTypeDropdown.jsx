import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, Circle } from 'lucide-react';
import { PLANET_TYPES } from '@/lib/planetTextures';

const TYPE_ICONS = {
  habitable_planet: ({ className }) => <Circle className={className} />,
  sun: ({ className }) => <Circle className={className} />,
  moon: ({ className }) => <Circle className={className} />,
  gas_giant: ({ className }) => <Circle className={className} />,
  dead_planet: ({ className }) => <Circle className={className} />,
  asteroid: ({ className }) => <Circle className={className} />,
  comet: ({ className }) => <Circle className={className} />,
  black_hole: ({ className }) => <Circle className={className} />,
  quasar: ({ className }) => <Circle className={className} />,
  nebula: ({ className }) => <Circle className={className} />,
  pulsar: ({ className }) => <Circle className={className} />,
  wormhole: ({ className }) => <Circle className={className} />,
  space_station: ({ className }) => <Circle className={className} />,
};

import {
  Sun, Moon, Globe2, Mountain, Sparkles, Zap, Cloud, Radio, Orbit, Cpu,
} from 'lucide-react';

TYPE_ICONS.habitable_planet = Globe2;
TYPE_ICONS.sun = Sun;
TYPE_ICONS.moon = Moon;
TYPE_ICONS.gas_giant = Circle;
TYPE_ICONS.dead_planet = Mountain;
TYPE_ICONS.asteroid = Mountain;
TYPE_ICONS.comet = Sparkles;
TYPE_ICONS.black_hole = Orbit;
TYPE_ICONS.quasar = Zap;
TYPE_ICONS.nebula = Cloud;
TYPE_ICONS.pulsar = Radio;
TYPE_ICONS.wormhole = Orbit;
TYPE_ICONS.space_station = Cpu;

export default function BodyTypeDropdown({ value, onChange }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const handler = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', handler);
    return () => document.removeEventListener('pointerdown', handler);
  }, []);

  const selected = PLANET_TYPES.find((p) => p.value === value);
  const SelectedIcon = selected ? (TYPE_ICONS[selected.value] || Circle) : Circle;

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="flex w-full items-center gap-3 rounded-lg border p-3 text-left transition-colors"
        style={{
          borderColor: 'hsl(var(--primary))',
          background: 'hsl(var(--muted) / 0.5)',
          backdropFilter: 'blur(8px)',
        }}
      >
        <SelectedIcon className="h-5 w-5 shrink-0" style={{ color: 'hsl(var(--primary))' }} />
        <div className="flex-1">
          <div className="text-sm font-medium" style={{ color: 'hsl(var(--foreground))' }}>{selected?.label}</div>
          <div className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>{selected?.desc}</div>
        </div>
        <ChevronDown className="h-4 w-4 shrink-0 transition-transform" style={{ transform: open ? 'rotate(180deg)' : 'rotate(0deg)', color: 'hsl(var(--muted-foreground))' }} />
      </button>

      {open && (
        <div className="absolute z-50 mt-1 max-h-64 w-full overflow-y-auto rounded-lg border shadow-xl"
          style={{ background: 'hsl(var(--popover) / 0.82)', borderColor: 'hsl(var(--border))', backdropFilter: 'blur(12px)' }}>
          {PLANET_TYPES.map((pt) => {
            const Icon = TYPE_ICONS[pt.value] || Circle;
            const active = value === pt.value;
            return (
              <button
                key={pt.value}
                type="button"
                onClick={() => { onChange(pt.value); setOpen(false); }}
                className="flex w-full items-center gap-3 border-b p-3 text-left transition-colors last:border-b-0"
                style={{
                  borderColor: 'hsl(var(--border))',
                  background: active ? 'hsl(var(--muted) / 0.5)' : 'transparent',
                }}
              >
                <Icon className="h-5 w-5 shrink-0" style={{ color: active ? 'hsl(var(--primary))' : 'hsl(var(--muted-foreground))' }} />
                <div>
                  <div className="text-sm font-medium" style={{ color: 'hsl(var(--foreground))' }}>{pt.label}</div>
                  <div className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>{pt.desc}</div>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}