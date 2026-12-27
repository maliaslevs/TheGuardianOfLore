import React from 'react';
import { Palette, Check } from 'lucide-react';

const COLOR_FIELDS = [
  { key: 'bg', label: 'Background' },
  { key: 'surface', label: 'Surface / Cards' },
  { key: 'primary', label: 'Primary' },
  { key: 'accent', label: 'Accent' },
  { key: 'text', label: 'Text' },
];

export default function CustomThemeBuilder({ colors, onChange }) {
  return (
    <div className="rounded-xl border-2 p-5" style={{ borderColor: 'hsl(var(--primary))', background: 'hsl(var(--card))' }}>
      <div className="mb-4 flex items-center gap-2">
        <Palette className="h-5 w-5" style={{ color: 'hsl(var(--primary))' }} />
        <h3 className="font-bold" style={{ color: 'hsl(var(--card-foreground))' }}>Custom Theme Builder</h3>
        <span className="ml-auto flex items-center gap-1 text-xs" style={{ color: 'hsl(var(--primary))' }}>
          <Check className="h-3 w-3" /> Active
        </span>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {COLOR_FIELDS.map(({ key, label }) => (
          <div key={key}>
            <label className="text-xs font-medium" style={{ color: 'hsl(var(--muted-foreground))' }}>{label}</label>
            <div className="mt-1 flex items-center gap-2">
              <input
                type="color"
                value={colors[key]}
                onChange={e => onChange({ ...colors, [key]: e.target.value })}
                className="h-9 w-12 cursor-pointer rounded-md border"
                style={{ borderColor: 'hsl(var(--border))' }}
              />
              <span className="text-xs font-mono" style={{ color: 'hsl(var(--muted-foreground))' }}>{colors[key]}</span>
            </div>
          </div>
        ))}
      </div>
      <div className="mt-4 h-12 rounded-lg" style={{ background: 'hsl(var(--background))' }}>
        <div className="flex h-full items-center justify-center gap-3">
          <span className="rounded-full px-3 py-1 text-xs font-medium" style={{ background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }}>Primary</span>
          <span className="rounded-full px-3 py-1 text-xs font-medium" style={{ background: 'hsl(var(--accent))', color: 'hsl(var(--accent-foreground))' }}>Accent</span>
          <span className="text-xs" style={{ color: 'hsl(var(--foreground))' }}>Text</span>
        </div>
      </div>
    </div>
  );
}