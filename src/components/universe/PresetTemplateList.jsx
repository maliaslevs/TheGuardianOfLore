import React, { useState } from 'react';
import { Globe2, Orbit, Rocket } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PRESET_GROUPS, presetSummary } from '@/lib/universePresets';

// Built-in arrangements the user can drop into the universe in one click.
export default function PresetTemplateList({ galaxies, applyingId, onApply }) {
  const [galaxyId, setGalaxyId] = useState('');
  const muted = { color: 'hsl(var(--muted-foreground))' };

  return (
    <div className="space-y-6">
      {galaxies.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span style={muted}>Place systems and arrangements in:</span>
          <select value={galaxyId} onChange={(e) => setGalaxyId(e.target.value)}
            className="rounded-md border bg-transparent px-2 py-1 text-sm"
            style={{ borderColor: 'hsl(var(--input))', color: 'hsl(var(--foreground))' }}>
            <option value="">No galaxy (open space)</option>
            {galaxies.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
        </div>
      )}
      {PRESET_GROUPS.map((group) => (
        <section key={group.key}>
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider" style={muted}>{group.label}</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            {group.presets.map((p) => {
              const s = presetSummary(p.build());
              const key = `${group.key}:${p.id}`;
              return (
                <div key={key} className="flex flex-col rounded-xl border p-4" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--popover))' }}>
                  <h4 className="font-bold" style={{ color: 'hsl(var(--card-foreground))' }}>{p.name}</h4>
                  <p className="mt-1 flex-1 text-sm" style={muted}>{p.description}</p>
                  <div className="mt-2 flex flex-wrap gap-3 text-xs" style={muted}>
                    {s.galaxy_count > 0 && <span className="flex items-center gap-1"><Globe2 className="h-3 w-3" /> {s.galaxy_count}</span>}
                    <span className="flex items-center gap-1"><Orbit className="h-3 w-3" /> {s.system_count}</span>
                    <span className="flex items-center gap-1"><Rocket className="h-3 w-3" /> {s.world_count} bodies</span>
                  </div>
                  <Button size="sm" className="mt-3 self-start" disabled={!!applyingId}
                    onClick={() => onApply(key, p.build(), group.placeInGalaxy ? galaxyId : '')}>
                    {applyingId === key ? 'Adding...' : 'Add to Universe'}
                  </Button>
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}