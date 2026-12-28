import React from 'react';
import useModelShelf from '@/hooks/useModelShelf';
import { lookId } from '@/lib/models/shelf';

export function FieldLabel({ children }) {
  return <p className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{children}</p>;
}

// part: which part of a character these are, if they are in the Multiversal Library's 3D Models: those archived there are left out, but never the chosen one
export default function OptionChips({ label, options: every, value, onChange, part = '' }) {
  const { shelf } = useModelShelf(), options = part ? every.filter((o) => o.id === value || !shelf.off.has(lookId(part, o.id))) : every;
  return (
    <div>
      {label && <FieldLabel>{label}</FieldLabel>}
      <div className="flex flex-wrap gap-1.5">
        {options.map((o) => (
          <button key={o.id} type="button" aria-pressed={value === o.id} onClick={() => onChange(o.id)}
            className={`rounded-md border px-2.5 py-1 text-xs transition-colors ${value === o.id ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card text-foreground hover:bg-muted'}`}>
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}