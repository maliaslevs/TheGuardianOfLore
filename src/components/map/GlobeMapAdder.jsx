import React from 'react';
import { Plus, Mountain, Sparkles } from 'lucide-react';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

// Globe arrange view: put a hidden map back on the globe, or create a new one.
export default function GlobeMapAdder({ hiddenMaps = [], onAdd, onCreate }) {
  return (
    <div className="absolute bottom-4 left-4 z-10">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button className="flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium shadow-lg"
            style={{ background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }}>
            <Plus className="h-3.5 w-3.5" /> Add Map
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" side="top" className="w-56">
          <DropdownMenuLabel className="text-xs">Hidden maps</DropdownMenuLabel>
          {hiddenMaps.length === 0 ? (
            <div className="px-2 py-1.5 text-xs opacity-60">Every map is already on the globe</div>
          ) : hiddenMaps.map(m => (
            <DropdownMenuItem key={m.id} onSelect={() => onAdd(m)} className="gap-2">
              <Mountain /> <span className="truncate">{m.name}</span>
            </DropdownMenuItem>
          ))}
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => onCreate()} className="gap-2">
            <Sparkles /> Create new map
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}