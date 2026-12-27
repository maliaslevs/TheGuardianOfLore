import React from 'react';

export function FieldLabel({ children }) {
  return <p className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{children}</p>;
}

export default function OptionChips({ label, options, value, onChange }) {
  return (
    <div>
      {label && <FieldLabel>{label}</FieldLabel>}
      <div className="flex flex-wrap gap-1.5">
        {options.map((o) => (
          <button key={o.id} type="button" onClick={() => onChange(o.id)}
            className={`rounded-md border px-2.5 py-1 text-xs transition-colors ${value === o.id ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card text-foreground hover:bg-muted'}`}>
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}