import React from 'react';
import { Link } from 'react-router-dom';
import { Check } from 'lucide-react';
import CardThumb from '@/components/lore/CardThumb';
import SelectBox from '@/components/SelectBox';
import { isSelectClick } from '@/hooks/useMultiSelect';

// A lore card as one line of a list. `selected` is only passed while selecting
// (true/false). `to` is its page; without one, `onOpen` opens it. `note` is
// small text after its category (the planet it's on), `actions` its own buttons.
export default function LoreRow({ entry: e, to, onOpen, selected, onToggle, note = '', actions = null }) {
  const text = (
    <div className="min-w-0 flex-1">
      <h3 className="font-medium" style={{ color: 'hsl(var(--foreground))' }}>{e.title}</h3>
      <span className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}><span className="capitalize">{e.custom_category || e.category}</span>{note && ` · ${note}`}</span>
    </div>
  );
  if (selected !== undefined) {
    return (
      <button type="button" onClick={onToggle} className="flex w-full items-center gap-4 rounded-lg border p-3 text-left hover:bg-[hsl(var(--muted))]"
        style={{ borderColor: selected ? 'hsl(var(--primary))' : 'hsl(var(--border))' }}>
        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded border-2" style={{ borderColor: 'hsl(var(--primary))', background: selected ? 'hsl(var(--primary))' : 'transparent' }}>
          {selected && <Check className="h-3.5 w-3.5" style={{ color: 'hsl(var(--primary-foreground))' }} />}
        </span>
        {text}
      </button>
    );
  }
  return (
    <Link to={to || '#'} onClick={(ev) => { if (isSelectClick(ev)) { ev.preventDefault(); onToggle(ev); } else if (!to) { ev.preventDefault(); onOpen(); } }}
      className="group relative flex items-center gap-4 rounded-lg border p-3 hover:bg-[hsl(var(--muted))]" style={{ borderColor: 'hsl(var(--border))' }}>
      <SelectBox checked={false} onToggle={onToggle} className="right-3 top-1/2 -translate-y-1/2" />
      <CardThumb entry={e} className="h-12 w-12 rounded-lg" />
      {text}
      {actions && <span className="mr-8 flex shrink-0 gap-1 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">{actions}</span>}
    </Link>
  );
}
