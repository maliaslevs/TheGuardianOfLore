import React from 'react';
import { Check } from 'lucide-react';

// A tick box on a card for selecting it: shown on hover, and always once
// anything is selected. Put it inside a `group relative` element.
export default function SelectBox({ checked, onToggle, show = false, className = 'left-2 top-2', title = 'Select (Shift-click to select a range)' }) {
  return (
    <button type="button" title={title} aria-label={title} aria-pressed={checked}
      onClick={(e) => { e.preventDefault(); e.stopPropagation(); onToggle(e); }}
      className={`absolute z-20 flex h-6 w-6 items-center justify-center rounded-md border-2 transition-opacity ${className} ${checked || show ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}
      style={{ borderColor: 'hsl(var(--primary))', background: checked ? 'hsl(var(--primary))' : 'hsl(var(--card) / 0.85)' }}>
      {checked && <Check className="h-4 w-4" style={{ color: 'hsl(var(--primary-foreground))' }} />}
    </button>
  );
}
