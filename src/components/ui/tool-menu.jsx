import React from 'react';
import { ChevronDown } from 'lucide-react';
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';

// A named button that opens a list of tools or choices, the same on every screen.
//   items: [{ label, icon, hint (a line under it), run, on (true or false: a switch, and the menu stays open), chosen, disabled, danger, keys } | { title } | '-' | false]
//   active: one of its tools is in use · trigger: a button of your own instead
export default function ToolMenu({ label, icon: Icon, title, items, active, disabled, align = 'start', className = '', style, trigger }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild disabled={disabled}>
        {trigger || (
          <button type="button" title={title || label} className={`flex h-8 shrink-0 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium disabled:opacity-40 ${active ? '' : 'hover:bg-[hsl(var(--muted))]'} ${className}`}
            style={active ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' } : style}>
            {Icon && <Icon className="h-4 w-4" />} {label} <ChevronDown className="h-3 w-3 opacity-60" />
          </button>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align={align} className="max-h-[70vh] w-max min-w-44 max-w-72 overflow-y-auto">
        {items.filter(Boolean).map((x, i) => {
          if (x === '-') return <DropdownMenuSeparator key={i} />;
          if (x.title) return <DropdownMenuLabel key={x.title} className="py-1 text-[11px] font-semibold opacity-60">{x.title}</DropdownMenuLabel>;
          const text = <span className="min-w-0 flex-1">{x.label}{x.hint && <span className="block text-[11px] leading-snug opacity-60">{x.hint}</span>}</span>, keys = x.keys && <span className="pl-3 text-[11px] opacity-60">{x.keys}</span>;
          if (x.on !== undefined) return <DropdownMenuCheckboxItem key={x.label} checked={x.on} disabled={x.disabled} onSelect={(e) => e.preventDefault()} onCheckedChange={x.run}>{text}{keys}</DropdownMenuCheckboxItem>;
          return <DropdownMenuItem key={x.label} disabled={x.disabled} onSelect={x.run} aria-current={x.chosen || undefined} style={x.chosen ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' } : x.danger ? { color: 'hsl(var(--destructive))' } : undefined}>{x.icon && <x.icon />}{text}{keys}</DropdownMenuItem>;
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
