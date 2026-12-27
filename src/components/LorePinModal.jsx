import React from 'react';
import CardThumb from '@/components/lore/CardThumb';
import { sanitizeHtml } from '@/lib/sanitizeHtml';

export default function LorePinTooltip({ pin, entry, onExpand, onClose }) {
  if (!entry) return null;

  return (
    <div className="absolute z-40 w-64 -translate-x-1/2 -translate-y-full rounded-lg border shadow-xl"
      style={{ left: `${pin.xPercent}%`, top: `${pin.yPercent}%`, background: 'hsl(var(--popover))', borderColor: 'hsl(var(--border))' }}>
      <div className="p-3">
        <CardThumb entry={entry} className="mb-2 h-24 w-full rounded" />
        <div className="flex items-center gap-2">
          <span className="rounded-full px-2 py-0.5 text-xs" style={{ background: 'hsl(var(--muted))', color: 'hsl(var(--muted-foreground))' }}>
            {entry.category}
          </span>
        </div>
        <h4 className="mt-1 text-sm font-bold" style={{ color: 'hsl(var(--popover-foreground))' }}>{entry.title}</h4>
        {entry.structured_fields && (
          <p className="mt-1 text-xs opacity-70" style={{ color: 'hsl(var(--popover-foreground))' }}>
            {(() => { try { return Object.values(JSON.parse(entry.structured_fields)).slice(0, 2).join(' • '); } catch { return ''; } })()}
          </p>
        )}
        <button onClick={onExpand} className="mt-2 w-full rounded-md py-1.5 text-xs font-medium"
          style={{ background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }}>
          View Full Entry
        </button>
      </div>
    </div>
  );
}

export function LorePinModal({ entry, onClose, onEdit }) {
  if (!entry) return null;
  const fields = (() => { try { return entry.structured_fields ? JSON.parse(entry.structured_fields) : {}; } catch { return {}; } })();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative z-10 max-h-[80vh] w-full max-w-lg overflow-y-auto rounded-xl border shadow-2xl"
        style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}>
        <CardThumb entry={entry} className="h-40 w-full" />
        <div className="p-6">
          <div className="mb-2 flex items-center justify-between">
            <span className="rounded-full px-3 py-1 text-xs font-medium" style={{ background: 'hsl(var(--muted))', color: 'hsl(var(--muted-foreground))' }}>
              {entry.custom_category || entry.category}
            </span>
            <button onClick={onClose} className="text-sm opacity-60 hover:opacity-100">✕</button>
          </div>
          <h2 className="mb-4 text-2xl font-bold" style={{ color: 'hsl(var(--card-foreground))' }}>{entry.title}</h2>
          {Object.keys(fields).length > 0 && (
            <div className="mb-4 grid grid-cols-2 gap-2 rounded-lg p-3" style={{ background: 'hsl(var(--muted))' }}>
              {Object.entries(fields).map(([k, v]) => (
                <div key={k}>
                  <span className="text-xs font-medium opacity-60" style={{ color: 'hsl(var(--muted-foreground))' }}>{k}</span>
                  <p className="text-sm" style={{ color: 'hsl(var(--card-foreground))' }}>{String(v)}</p>
                </div>
              ))}
            </div>
          )}
          {entry.body && (
            <div className="prose prose-sm max-w-none" dangerouslySetInnerHTML={{ __html: sanitizeHtml(entry.body) }} />
          )}
          {onEdit && (
            <button onClick={onEdit} className="mt-4 rounded-md px-4 py-2 text-sm font-medium"
              style={{ background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }}>
              Edit Entry
            </button>
          )}
        </div>
      </div>
    </div>
  );
}