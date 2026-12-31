import React from 'react';
import { Download, Trash2, X, Copy, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';

// Toolbar shown while selecting lore entries: export them to a text file, or delete them.
export default function LoreExportBar({ selectedCount, visibleCount, onSelectAll, onClear, onExport, onDelete, onMigrate, onShare, onCancel }) {
  return (
    <div className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border p-3"
      style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--primary) / 0.5)' }}>
      <span className="text-sm font-medium" style={{ color: 'hsl(var(--card-foreground))' }}>
        {selectedCount} selected
      </span>
      <span className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>Click entries to select them; Shift-click to select a range</span>
      <div className="ml-auto flex flex-wrap items-center gap-2">
        <Button variant="ghost" size="sm" onClick={onSelectAll} disabled={visibleCount === 0}>Select all ({visibleCount})</Button>
        <Button variant="ghost" size="sm" onClick={onClear} disabled={selectedCount === 0}>Clear</Button>
        <Button size="sm" variant="outline" onClick={onExport} disabled={selectedCount === 0} className="gap-1">
          <Download className="h-4 w-4" /> Export to Text File
        </Button>
        {onMigrate && (
          <Button size="sm" variant="outline" onClick={onMigrate} disabled={selectedCount === 0} className="gap-1">
            <Copy className="h-4 w-4" /> Copy to another planet
          </Button>
        )}
        {onShare && (
          <Button size="sm" variant="outline" onClick={onShare} disabled={selectedCount === 0} className="gap-1">
            <Users className="h-4 w-4" /> Share
          </Button>
        )}
        {onDelete && (
          <Button size="sm" variant="destructive" onClick={onDelete} disabled={selectedCount === 0} className="gap-1">
            <Trash2 className="h-4 w-4" /> Delete
          </Button>
        )}
        <Button variant="ghost" size="icon" onClick={onCancel} title="Done selecting"><X className="h-4 w-4" /></Button>
      </div>
    </div>
  );
}
