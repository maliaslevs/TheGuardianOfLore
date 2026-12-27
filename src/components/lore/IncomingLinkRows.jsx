import React from 'react';
import { Link } from 'react-router-dom';
import { CornerDownRight } from 'lucide-react';

// Read-only rows for cards that link to this one from their own side.
export default function IncomingLinkRows({ rows, worldId, worlds = [] }) {
  if (!rows.length) return null;
  return (
    <div className="space-y-2">
      {rows.map(({ entry: r, label }) => (
        <Link key={r.id} to={`/world/${r.world_id}/lore/${r.id}`} title={`${r.title} links to this entry`}
          className="flex items-center gap-2 rounded-lg border p-2 transition-colors hover:bg-[hsl(var(--muted))]"
          style={{ borderColor: 'hsl(var(--border))' }}>
          <CornerDownRight className="h-3.5 w-3.5 shrink-0" style={{ color: 'hsl(var(--muted-foreground))' }} />
          <div className="flex min-w-0 flex-1 items-center gap-1.5 text-sm">
            <span className="text-xs font-medium capitalize" style={{ color: 'hsl(var(--muted-foreground))' }}>{label}</span>
            <span className="truncate font-medium" style={{ color: 'hsl(var(--card-foreground))' }}>{r.title}</span>
          </div>
          {r.world_id !== worldId && (
            <span className="rounded-full px-1.5 py-0.5 text-[10px]" style={{ background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }}>
              {worlds.find(w => w.id === r.world_id)?.name || 'Other planet'}
            </span>
          )}
          <span className="rounded-full px-2 py-0.5 text-xs capitalize" style={{ background: 'hsl(var(--muted))', color: 'hsl(var(--muted-foreground))' }}>{r.category}</span>
        </Link>
      ))}
    </div>
  );
}