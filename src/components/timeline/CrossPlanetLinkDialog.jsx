import React, { useState } from 'react';
import { X, Sparkles, Check, Link2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { formatUniversalStardate } from '@/lib/universalStardate';
import { findCrossPlanetMentions, createCrossLink } from '@/lib/crossPlanetLinks';
import { getWorldCalendarMap } from '@/lib/calendars';

export default function CrossPlanetLinkDialog({ world, universe, events, allWorlds, onClose, onCreated }) {
  const [status, setStatus] = useState('idle');
  const [matches, setMatches] = useState([]);
  const [created, setCreated] = useState(0);
  const [error, setError] = useState('');
  const others = allWorlds.filter((w) => w.id !== world.id);
  const chosen = matches.filter((m) => m.checked);

  const scan = async () => {
    setStatus('scanning');
    setError('');
    try {
      const found = await findCrossPlanetMentions({ events, planets: others });
      setMatches(found.map((f) => ({ ...f, key: `${f.event.id}:${f.planet.id}`, checked: true })));
      setStatus('review');
    } catch (err) {
      console.error(err);
      setError('The AI scan did not finish. Try again.');
      setStatus('idle');
    }
  };

  const apply = async () => {
    setStatus('creating');
    try {
      const calendars = await getWorldCalendarMap(world.universe_id);
      let count = 0;
      for (const m of chosen) {
        const made = await createCrossLink({ sourceWorld: world, sourceEvent: m.event, targetWorld: m.planet, calendars, universe });
        if (made) count += 1;
      }
      setCreated(count);
      setStatus('done');
      onCreated();
    } catch (err) {
      console.error(err);
      setError('Some links could not be created.');
      setStatus('review');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="relative z-10 flex max-h-[80vh] w-full max-w-lg flex-col rounded-2xl border p-6 shadow-2xl"
        style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}>
        <div className="mb-3 flex items-start justify-between gap-4">
          <div>
            <h2 className="flex items-center gap-2 text-xl font-bold" style={{ color: 'hsl(var(--card-foreground))' }}>
              <Sparkles className="h-4 w-4" /> Link Other Planets
            </h2>
            <p className="mt-1 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
              Finds {world.name} events that name another planet and places a copy on that planet's timeline at the same stardate.
            </p>
          </div>
          <button onClick={onClose} className="opacity-50 hover:opacity-100" style={{ color: 'hsl(var(--foreground))' }}>
            <X className="h-4 w-4" />
          </button>
        </div>

        {error && <p className="mb-2 text-xs" style={{ color: 'hsl(var(--destructive))' }}>{error}</p>}

        {status === 'idle' || status === 'scanning' ? (
          <div className="py-8 text-center">
            <p className="mb-4 text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>
              {others.length === 0
                ? 'This universe has no other planets to link to yet.'
                : `${events.length} events will be checked against ${others.length} other planet${others.length === 1 ? '' : 's'}.`}
            </p>
            <Button onClick={scan} disabled={status === 'scanning' || others.length === 0} className="gap-2">
              <Sparkles className="h-4 w-4" />
              {status === 'scanning' ? 'Scanning events...' : 'Scan Events'}
            </Button>
          </div>
        ) : null}

        {(status === 'review' || status === 'creating') && (
          <>
            <div className="flex-1 overflow-y-auto pr-1">
              {matches.length === 0 ? (
                <p className="py-8 text-center text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>
                  No events name another planet.
                </p>
              ) : matches.map((m) => (
                <button key={m.key}
                  onClick={() => setMatches((prev) => prev.map((x) => (x.key === m.key ? { ...x, checked: !x.checked } : x)))}
                  className="mb-1.5 flex w-full items-start gap-2.5 rounded-lg border p-2.5 text-left"
                  style={{ borderColor: m.checked ? 'hsl(var(--primary))' : 'hsl(var(--border))', background: 'hsl(var(--muted))' }}>
                  <div className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border-2"
                    style={{ borderColor: m.checked ? 'hsl(var(--primary))' : 'hsl(var(--border))', background: m.checked ? 'hsl(var(--primary))' : 'transparent' }}>
                    {m.checked && <Check className="h-2.5 w-2.5" style={{ color: 'hsl(var(--primary-foreground))' }} />}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold" style={{ color: 'hsl(var(--foreground))' }}>{m.event.title}</div>
                    <div className="mt-0.5 flex items-center gap-1 text-xs" style={{ color: 'hsl(var(--primary))' }}>
                      <Link2 className="h-3 w-3" /> {m.planet.name}
                    </div>
                    <div className="mt-0.5 text-[10px] tabular-nums" style={{ color: 'hsl(var(--muted-foreground))' }}>
                      {formatUniversalStardate(m.event.universal_stardate, universe)}
                      {m.quote ? ` — "${m.quote}"` : ''}
                    </div>
                  </div>
                </button>
              ))}
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <Button variant="outline" onClick={onClose}>Cancel</Button>
              <Button onClick={apply} disabled={status === 'creating' || chosen.length === 0}>
                {status === 'creating' ? 'Linking...' : `Create ${chosen.length} Link${chosen.length === 1 ? '' : 's'}`}
              </Button>
            </div>
          </>
        )}

        {status === 'done' && (
          <div className="py-8 text-center">
            <p className="text-sm" style={{ color: 'hsl(var(--foreground))' }}>
              {created === 0
                ? 'Those events were already linked — nothing new to add.'
                : `${created} event${created === 1 ? '' : 's'} copied onto other planets' timelines.`}
            </p>
            <Button onClick={onClose} className="mt-4">Done</Button>
          </div>
        )}
      </div>
    </div>
  );
}