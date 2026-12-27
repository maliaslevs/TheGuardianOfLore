import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Orbit, Paintbrush, Plus, Search, Settings, TrendingUp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import RegistryNameTag from '@/components/RegistryNameTag';
import WorldEditorModal from '@/components/WorldEditorModal';
import { displayName } from '@/lib/registryNames';
import { bodyColor } from '@/lib/planetTextures';
import { canHaveLevel } from '@/lib/bodyRules';

const fg = { color: 'hsl(var(--foreground))' }, soft = { color: 'hsl(var(--muted-foreground))' }, line = { borderColor: 'hsl(var(--border))' };

// Every body in the universe by solar system, each opening its settings, appearance, orbit or level.
export default function RegistryPlanets({ universeId, worlds, systems, levels, names, onChanged }) {
  const [find, setFind] = useState('');
  const [open, setOpen] = useState(null); // { world, section }; world null = a new one
  const groups = useMemo(() => {
    const q = find.trim().toLowerCase(), hit = (w) => !q || `${displayName(w, names)} ${names[w.id] || ''} ${(w.planet_type || '').replace(/_/g, ' ')}`.toLowerCase().includes(q), sort = (l) => l.filter(hit).sort((a, b) => (a.planet_type === 'sun' ? -1 : 0) - (b.planet_type === 'sun' ? -1 : 0) || (a.orbit_radius || 0) - (b.orbit_radius || 0));
    return [...systems.map((s) => [s.name || 'Unnamed system', sort(worlds.filter((w) => w.system_id === s.id))]), ['Not in a solar system', sort(worlds.filter((w) => !systems.some((s) => s.id === w.system_id)))]].filter(([, l]) => l.length);
  }, [worlds, systems, find, names]);
  const w = open?.world, sys = w ? w.system_id : systems[0]?.id;

  return (
    <>
      <div className="mb-5 flex gap-2">
        <div className="relative flex-1"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2" style={soft} /><Input value={find} onChange={(e) => setFind(e.target.value)} placeholder="Find a planet, moon or star…" aria-label="Find a body" className="pl-9" /></div>
        <Button className="gap-2" onClick={() => setOpen({ world: null, section: 'settings' })}><Plus className="h-4 w-4" /> Add body</Button>
      </div>
      {groups.map(([title, list]) => (
        <section key={title} className="mb-6">
          <h2 className="mb-2 text-sm font-semibold" style={soft}>{title}</h2>
          <ul className="divide-y rounded-xl border" style={{ ...line, background: 'hsl(var(--card))' }}>
            {list.map((b) => {
              const civ = canHaveLevel(b), level = levels.find((l) => l.id === b.evolution_level_id), round = b.parent_id && worlds.find((x) => x.id === b.parent_id), name = displayName(b, names);
              return (
                <li key={b.id} className="flex flex-wrap items-center gap-3 px-4 py-3" style={line}>
                  <span className="h-8 w-8 shrink-0 rounded-full" style={{ background: `radial-gradient(circle at 32% 30%, rgba(255,255,255,.45), transparent 45%), ${bodyColor(b)}` }} />
                  <div className="min-w-[10rem] flex-1">
                    <Link to={`/world/${b.id}`} className="font-medium hover:underline" style={fg}>{name}</Link>
                    <RegistryNameTag designation={names[b.id]} shownName={name} className="text-[10px]" />
                    <p className="text-xs" style={soft}><span className="capitalize">{(b.planet_type || 'habitable_planet').replace(/_/g, ' ')}</span>{round ? ` · orbits ${displayName(round, names)}` : ''}{level ? ` · Level ${level.level}: ${level.name}` : ''}</p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {[['settings', 'Settings', Settings], ['appearance', 'Appearance', Paintbrush], ['orbit', 'Orbit', Orbit], ...(civ ? [['level', 'Level', TrendingUp]] : [])].map(([k, label, Icon]) => (
                      <Button key={k} variant="outline" size="sm" className="gap-1.5" aria-label={`${label} of ${name}`} onClick={() => setOpen({ world: b, section: k })}><Icon className="h-3.5 w-3.5" /> {label}</Button>
                    ))}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      {!groups.length && <p className="rounded-xl border-2 border-dashed p-10 text-center text-sm" style={{ ...line, ...soft }}>{find ? 'Nothing here has that name.' : 'This universe has no planets yet. Add the first one above.'}</p>}
      {open && (
        <WorldEditorModal key={w?.id || 'new'} entry={w || undefined} section={open.section} universeId={universeId} systemId={sys || null} availableSystems={systems}
          availableParents={worlds.filter((x) => x.id !== w?.id)} onClose={() => setOpen(null)} onSave={() => { setOpen(null); onChanged(); }} />
      )}
    </>
  );
}
