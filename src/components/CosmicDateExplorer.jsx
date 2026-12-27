import React from 'react';
import { Link } from 'react-router-dom';
import { X, Sparkles, ArrowUpRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { formatUniversalStardate } from '@/lib/universalStardate';

// Where the planets stood when an event happened. The event's own stardate
// decides, so it stays right when the event or its era is moved.
export default function CosmicDateExplorer({ event, stardate, universe, universeId, onClose }) {
  const small = { color: 'hsl(var(--muted-foreground))' }, text = { color: 'hsl(var(--card-foreground))' };
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div role="dialog" aria-label="Cosmic date" className="relative z-10 w-full max-w-sm rounded-2xl border p-5 shadow-2xl" style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}>
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg" style={{ background: 'hsl(var(--primary))' }}>
              <Sparkles className="h-4 w-4" style={{ color: 'hsl(var(--primary-foreground))' }} />
            </div>
            <h2 className="text-sm font-bold" style={text}>Cosmic Date</h2>
          </div>
          <button onClick={onClose} aria-label="Close" className="rounded p-1 hover:bg-[hsl(var(--muted))]" style={small}>
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="space-y-3">
          <div>
            <p className="text-xs uppercase tracking-wider opacity-50" style={small}>Event</p>
            <p className="text-sm font-medium" style={text}>{event.title}</p>
          </div>
          <div>
            <p className="text-xs uppercase tracking-wider opacity-50" style={small}>Stardate</p>
            <p className="text-sm tabular-nums" style={text}>{formatUniversalStardate(stardate, universe)}</p>
          </div>
          <p className="rounded-lg border p-3 text-xs" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--muted))', ...small }}>
            See where every planet, moon and star stood at the moment this event happened.
          </p>
          <Button asChild variant="outline" size="sm" className="w-full gap-2">
            <Link to={`/universe/${universeId}?view=space&event=${event.id}`}><ArrowUpRight className="h-3.5 w-3.5" /> View in Universe</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
