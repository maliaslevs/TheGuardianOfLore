import React, { useState } from 'react';
import { Check, ChevronsUpDown, X } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';

// Searchable planet picker. `planets`: [{ id, name }]. Single: `value` is an id;
// multi: `value` is an array of ids. `exclude`: ids not offered. `extra`: other
// choices listed first, [{ id, name }]. `note(planet)`: small text after a name.
export default function PlanetSelect({ planets, value, onChange, multi = false, exclude = [], extra = [], note = null, placeholder = 'Choose a planet…', id }) {
  const [open, setOpen] = useState(false);
  const chosen = multi ? value : (value ? [value] : []);
  const other = extra.find((x) => x.id === value);
  const name = (pid) => planets.find((p) => p.id === pid)?.name || 'Unknown planet';
  const offered = planets.filter((p) => !exclude.includes(p.id)).sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  const pick = (pid) => {
    if (multi) onChange(chosen.includes(pid) ? chosen.filter((x) => x !== pid) : [...chosen, pid]);
    else { onChange(pid); setOpen(false); }
  };
  return (
    <div>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button id={id} type="button" role="combobox" aria-expanded={open}
            className="flex w-full items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-sm"
            style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--background))', color: 'hsl(var(--foreground))' }}>
            <span className="truncate" style={!multi && value ? undefined : { color: 'hsl(var(--muted-foreground))' }}>
              {other ? other.name : !multi && value ? `🪐 ${name(value)}` : multi && chosen.length ? `${chosen.length} chosen — add more…` : placeholder}
            </span>
            <ChevronsUpDown className="h-4 w-4 shrink-0 opacity-50" />
          </button>
        </PopoverTrigger>
        <PopoverContent className="w-[--radix-popover-trigger-width] min-w-[240px] p-0" align="start">
          <Command>
            <CommandInput placeholder="Search planets…" />
            <CommandList>
              <CommandEmpty>No planet by that name.</CommandEmpty>
              <CommandGroup>
                {extra.map((x) => (
                  <CommandItem key={x.id} value={x.name} onSelect={() => pick(x.id)}>
                    <Check className="mr-2 h-4 w-4" style={{ opacity: chosen.includes(x.id) ? 1 : 0 }} />
                    {x.name}
                  </CommandItem>
                ))}
                {offered.map((p) => (
                  <CommandItem key={p.id} value={`${p.name} ${p.id}`} onSelect={() => pick(p.id)}>
                    <Check className="mr-2 h-4 w-4" style={{ opacity: chosen.includes(p.id) ? 1 : 0 }} />
                    🪐 {p.name}
                    {note?.(p) && <span className="ml-auto pl-2 text-[10px] opacity-70">{note(p)}</span>}
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
      {multi && chosen.length > 0 && (
        <div className="mt-1.5 flex flex-wrap gap-1">
          {chosen.map((pid) => (
            <span key={pid} className="flex items-center gap-1 rounded-full px-2 py-0.5 text-xs" style={{ background: 'hsl(var(--muted))', color: 'hsl(var(--foreground))' }}>
              🪐 {name(pid)}
              <button type="button" title="Remove" onClick={() => onChange(chosen.filter((x) => x !== pid))}><X className="h-3 w-3" style={{ color: 'hsl(var(--muted-foreground))' }} /></button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
