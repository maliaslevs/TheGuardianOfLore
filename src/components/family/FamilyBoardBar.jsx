import React from 'react';
import { LayoutGrid, ChevronDown, Check, Plus, Pencil, Trash2, UserPlus, Wand2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';

// Board switcher plus the actions for the board that is open.
export default function FamilyBoardBar({ boards, board, onSwitch, onNew, onRename, onDelete, onAddMembers, onArrange, children }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b px-3 py-2" style={{ borderColor: 'hsl(var(--border))' }}>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button className="flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium"
            style={{ borderColor: 'hsl(var(--border))', color: 'hsl(var(--foreground))' }}>
            <LayoutGrid className="h-3.5 w-3.5" />
            <span className="max-w-[180px] truncate">{board?.name || 'Family board'}</span>
            <ChevronDown className="h-3 w-3 opacity-60" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-60">
          <DropdownMenuLabel className="text-xs">Saved boards{boards.length ? ` (${boards.length})` : ''}</DropdownMenuLabel>
          {boards.map((b) => (
            <DropdownMenuItem key={b.id} onClick={() => onSwitch(b.id)} className="gap-2 text-xs">
              <LayoutGrid className="h-3.5 w-3.5" />
              <span className="flex-1 truncate">{b.name}</span>
              {b.id === board?.id && <Check className="h-3.5 w-3.5" />}
            </DropdownMenuItem>
          ))}
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={onNew} className="gap-2 text-xs"><Plus className="h-3.5 w-3.5" /> New board</DropdownMenuItem>
          <DropdownMenuItem onClick={onRename} className="gap-2 text-xs"><Pencil className="h-3.5 w-3.5" /> Rename this board</DropdownMenuItem>
          <DropdownMenuItem onClick={onDelete} className="gap-2 text-xs" style={{ color: 'hsl(var(--destructive))' }}>
            <Trash2 className="h-3.5 w-3.5" /> Delete this board
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <div className="min-w-0 flex-1 overflow-hidden">{children}</div>

      <div className="flex items-center gap-2">
        <Button size="sm" variant="outline" className="gap-1" onClick={onAddMembers} title="Put more characters on this board">
          <UserPlus className="h-3.5 w-3.5" /> Members
        </Button>
        <Button size="sm" variant="outline" className="gap-1" onClick={onArrange} title="Lay the board out by generation, families side by side">
          <Wand2 className="h-3.5 w-3.5" /> Arrange
        </Button>
      </div>
    </div>
  );
}