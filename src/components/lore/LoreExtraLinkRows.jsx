import React from 'react';
import { Link } from 'react-router-dom';

// Linked timeline events, map pins and spells/rituals, styled like the other linked entries.
export default function LoreExtraLinkRows({ rows }) {
  return rows.map(r => (
    <Link key={r.key} to={r.to} className="flex items-center gap-3 rounded-lg border p-3 hover:bg-[hsl(var(--muted))] transition-colors" style={{ borderColor: 'hsl(var(--border))' }}>
      <div className="h-3 w-3 rounded-full flex-shrink-0" style={{ background: r.color }} />
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-medium" style={{ color: 'hsl(var(--muted-foreground))' }}>{r.label}</span>
          <h4 className="font-medium truncate" style={{ color: 'hsl(var(--foreground))' }}>{r.title}</h4>
        </div>
        {r.note && <p className="text-xs italic mt-0.5 truncate" style={{ color: 'hsl(var(--muted-foreground))' }}>{r.note}</p>}
      </div>
      <span className="text-xs capitalize rounded-full px-2 py-0.5 flex-shrink-0" style={{ background: 'hsl(var(--muted))', color: 'hsl(var(--muted-foreground))' }}>{r.tag}</span>
    </Link>
  ));
}