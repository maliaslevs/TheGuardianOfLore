import React from 'react';
import { Label } from '@/components/ui/label';
import { Check } from 'lucide-react';

// Toggleable chips for linking a lore entry to other records (spells, rituals, map pins).
export default function LinkChipPicker({ label, items, value, onChange, emptyText }) {
  const toggle = (id) => onChange(value.includes(id) ? value.filter(v => v !== id) : [...value, id]);
  return (
    <div>
      <Label>{label}</Label>
      {items.length === 0 ? (
        <p className="mt-1 text-xs italic" style={{ color: 'hsl(var(--muted-foreground))' }}>{emptyText}</p>
      ) : (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {items.map(it => {
            const on = value.includes(it.id);
            return (
              <button key={it.id} type="button" onClick={() => toggle(it.id)}
                className="flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs"
                style={on ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))', borderColor: 'hsl(var(--primary))' }
                  : { borderColor: 'hsl(var(--border))', color: 'hsl(var(--foreground))' }}>
                {on && <Check className="h-3 w-3" />}
                {it.name}
                {it.sub && <span className="opacity-60">· {it.sub}</span>}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}