import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { Star, Play, Pause, Flag } from 'lucide-react';
import { getCurrentStardate, formatUniversalStardate } from '@/lib/universalStardate';

export default function StardateControl({ universe, frozenStardate, onJumpToStardate, onResumeLive }) {
  const [inputValue, setInputValue] = useState('');
  const [savingDefault, setSavingDefault] = useState(false);
  const [liveStardate, setLiveStardate] = useState(getCurrentStardate(universe));

  useEffect(() => {
    const interval = setInterval(() => setLiveStardate(getCurrentStardate(universe)), 500);
    return () => clearInterval(interval);
  }, [universe]);

  const displayStardate = frozenStardate != null ? frozenStardate : liveStardate;
  const isFrozen = frozenStardate != null;

  const handleJump = () => {
    const val = Number(inputValue);
    if (!isNaN(val)) onJumpToStardate(val);
  };

  const handleSetDefault = async () => {
    setSavingDefault(true);
    try {
      await base44.entities.Universe.update(universe.id, { default_event_stardate: displayStardate });
    } catch (err) { console.error(err); }
    setSavingDefault(false);
  };

  return (
    <div className="mb-3 rounded-lg border p-2.5" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--muted))' }}>
      <div className="mb-1.5 flex items-center gap-1.5 text-xs font-medium" style={{ color: 'hsl(var(--sidebar-foreground))' }}>
        <Star className="h-3.5 w-3.5" style={{ color: 'hsl(var(--primary))' }} />
        Stardate
        <span className="ml-auto text-[10px] opacity-50">{isFrozen ? 'Frozen' : 'Live'}</span>
      </div>
      <p className="mb-2 text-sm font-bold tabular-nums" style={{ color: 'hsl(var(--primary))' }}>
        {formatUniversalStardate(displayStardate, universe)}
      </p>
      <div className="flex gap-1">
        <input
          type="number"
          step="0.01"
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleJump(); } }}
          placeholder={displayStardate.toFixed(2)}
          className="w-full rounded-md border bg-transparent px-2 py-1 text-xs tabular-nums outline-none focus:ring-1"
          style={{ borderColor: 'hsl(var(--border))', color: 'hsl(var(--foreground))' }}
        />
        <button
          onClick={handleJump}
          disabled={!inputValue}
          className="shrink-0 rounded-md border px-2 py-1 text-xs font-medium transition-colors hover:bg-[hsl(var(--accent))]"
          style={{ borderColor: 'hsl(var(--border))', color: 'hsl(var(--sidebar-foreground))' }}
          title="Jump to stardate"
        >
          <Pause className="h-3 w-3" />
        </button>
        {isFrozen && (
          <button
            onClick={onResumeLive}
            className="shrink-0 rounded-md border px-2 py-1 text-xs font-medium transition-colors hover:bg-[hsl(var(--accent))]"
            style={{ borderColor: 'hsl(var(--border))', color: 'hsl(var(--sidebar-foreground))' }}
            title="Resume live time"
          >
            <Play className="h-3 w-3" />
          </button>
        )}
      </div>
      <button
        onClick={handleSetDefault}
        disabled={savingDefault}
        className="mt-1.5 flex w-full items-center justify-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors hover:bg-[hsl(var(--accent))]"
        style={{ borderColor: 'hsl(var(--border))', color: 'hsl(var(--sidebar-foreground))' }}
        title="New events will default to this stardate"
      >
        <Flag className="h-3 w-3" />
        {savingDefault ? 'Saving...' : 'Set as event default'}
      </button>
    </div>
  );
}