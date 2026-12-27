import React, { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { lockedNote } from '@/lib/evolutionDefaults';
import { Lock, ToggleRight, Map as MapIcon, BookOpen, Clock, Network, Coins, ArrowLeftRight } from 'lucide-react';
import { Label } from '@/components/ui/label';
import useWorldSave from '@/hooks/useWorldSave';
import SectionHeader from './SectionHeader';
import SaveBar from './SaveBar';

const FEATURES = [
  { key: 'enable_map', label: 'Map Studio', icon: MapIcon, desc: 'Procedural and painted world maps' },
  { key: 'enable_lore', label: 'Lore Library', icon: BookOpen, desc: 'Characters, locations, factions, and more' },
  { key: 'enable_timeline', label: 'Timeline', icon: Clock, desc: 'Chronological events for this planet' },
  { key: 'enable_taxonomy', label: 'Taxonomy', icon: Network, desc: 'Biological classifications' },
  { key: 'enable_economy', label: 'Resource Bank', icon: Coins, desc: 'Resources, trade goods, currencies, and commodities' },
  { key: 'enable_trade', label: 'Trade', icon: ArrowLeftRight, desc: 'Trade routes to and from this planet, on its maps and in the universe view. Turn off for worlds before trade.' },
];

export default function FeaturesSection({ world, onWorldChange }) {
  const [features, setFeatures] = useState(() => Object.fromEntries(FEATURES.map(({ key }) => [key, world[key] !== false])));
  const [level, setLevel] = useState(undefined); // undefined until known
  useEffect(() => {
    let on = true;
    const id = world.evolution_level_id;
    (id ? base44.entities.EvolutionLevel.filter({ universe_id: world.universe_id }).then((l) => l.find((x) => x.id === id) || null) : Promise.resolve(null))
      .then((l) => { if (on) setLevel(l); }).catch(() => {});
    return () => { on = false; };
  }, [world.evolution_level_id, world.universe_id]);
  const { save, saving, saved } = useWorldSave(world, onWorldChange);

  return (
    <>
      <SectionHeader icon={ToggleRight} title="Features" desc="Toggle which tools are available in this world's hub." />
      <div className="space-y-2">
        {FEATURES.map(({ key, label, icon: Icon, desc }) => (
          <div key={key} className="flex items-center justify-between rounded-lg border p-3" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--card))' }}>
            <div className="flex items-center gap-3">
              <Icon className="h-5 w-5 opacity-60" style={{ color: 'hsl(var(--foreground))' }} />
              <div>
                <Label className="font-medium">{label}</Label>
                <p className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>{desc}</p>
                {features[key] && level !== undefined && lockedNote(key.slice(7), level) && (
                  <p className="mt-0.5 flex items-center gap-1 text-xs font-medium" style={{ color: 'hsl(var(--primary))' }}><Lock className="h-3 w-3 shrink-0" /> {lockedNote(key.slice(7), level)} Set it under Civilization Level.</p>
                )}
              </div>
            </div>
            <button type="button" onClick={() => setFeatures((p) => ({ ...p, [key]: !p[key] }))}
              className="relative h-6 w-11 shrink-0 rounded-full transition-colors" style={{ background: features[key] ? 'hsl(var(--primary))' : 'hsl(var(--muted))' }}>
              <span className="absolute top-0.5 h-5 w-5 rounded-full bg-white transition-transform" style={{ left: features[key] ? '22px' : '2px' }} />
            </button>
          </div>
        ))}
      </div>
      <SaveBar onSave={() => save(features)} saving={saving} saved={saved} />
    </>
  );
}