import React from 'react';
import { MoreVertical, Star, CalendarPlus, Pencil, Copy, Trash2, Paperclip } from 'lucide-react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import HoverTip from '@/components/HoverTip';

const ITEMS = [
  { key: 'cosmic', icon: Star, label: 'View Cosmic Date', tip: 'See where every celestial body was at this moment' },
  { key: 'startFrom', icon: CalendarPlus, label: 'New Event From This Date', tip: 'Create a new event starting on this date' },
  { key: 'edit', icon: Pencil, label: 'Edit Event', tip: 'Change this event’s details' },
  { key: 'duplicate', icon: Copy, label: 'Duplicate Event', tip: 'Make a copy of this event' },
  { key: 'pdf', icon: Paperclip, label: 'Attach document', tip: 'Link documents from this planet’s Documents to this event', needs: 'pdf' },
];

export default function EventActionsMenu({ onAction, extras = [] }) {
  return (
    <DropdownMenu>
      <HoverTip label="Event options">
        <DropdownMenuTrigger asChild>
          <button className="rounded p-1 hover:bg-[hsl(var(--muted))]" style={{ color: 'hsl(var(--muted-foreground))' }}>
            <MoreVertical className="h-4 w-4" />
          </button>
        </DropdownMenuTrigger>
      </HoverTip>
      <DropdownMenuContent align="end" className="w-56">
        {ITEMS.filter((it) => !it.needs || extras.includes(it.needs)).map(({ key, icon: Icon, label, tip }) => (
          <DropdownMenuItem key={key} onClick={() => onAction(key)} title={tip} className="gap-2 text-xs">
            <Icon className="h-3.5 w-3.5" /> {label}
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => onAction('delete')} title="Permanently delete this event" className="gap-2 text-xs text-destructive focus:text-destructive">
          <Trash2 className="h-3.5 w-3.5" /> Delete Event
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}