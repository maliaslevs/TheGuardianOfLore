import React, { useState } from 'react';
import { Check, ChevronsUpDown } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { cn } from '@/lib/utils';

// Searchable planet picker for date fields, so a long list of worlds stays quick to use.
export default function PlanetSelect({ value, planets, currentWorldId, onChange }) {
  const [open, setOpen] = useState(false);
  const current = value || currentWorldId;
  const selected = planets.find((p) => p.id === current);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          role="combobox"
          aria-expanded={open}
          className="flex h-9 w-full items-center justify-between rounded-md border bg-transparent px-2 text-sm"
          style={{ borderColor: 'hsl(var(--input))', color: 'hsl(var(--foreground))' }}
        >
          <span className="truncate">
            {selected ? `${selected.name}${selected.id === currentWorldId ? ' (this planet)' : ''}` : 'Select planet…'}
          </span>
          <ChevronsUpDown className="ml-1 h-3.5 w-3.5 shrink-0 opacity-50" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[var(--radix-popover-trigger-width)] p-0">
        <Command>
          <CommandInput placeholder="Search planets…" />
          <CommandList>
            <CommandEmpty>No planet found.</CommandEmpty>
            <CommandGroup>
              {planets.map((p) => (
                <CommandItem
                  key={p.id}
                  value={p.id}
                  keywords={[p.name]}
                  onSelect={() => { onChange(p.id); setOpen(false); }}
                >
                  <Check className={cn('h-4 w-4', p.id === current ? 'opacity-100' : 'opacity-0')} />
                  <span className="truncate">{p.name}{p.id === currentWorldId ? ' (this planet)' : ''}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}