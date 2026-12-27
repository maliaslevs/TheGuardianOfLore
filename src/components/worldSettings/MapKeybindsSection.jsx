import React, { useState } from 'react';
import { Keyboard, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import SectionHeader from './SectionHeader';
import KeybindRow from './KeybindRow';
import { MAP_ACTIONS, DEFAULT_BINDS } from '@/lib/mapKeybinds';
import useMapKeybinds, { saveMapKeybinds } from '@/hooks/useMapKeybinds';

const GROUPS = [...new Set(MAP_ACTIONS.map(a => a.group))];

export default function MapKeybindsSection() {
  const binds = useMapKeybinds();
  const [listening, setListening] = useState(null);

  // A key can only do one thing, so taking it clears it from any other action.
  const setCombo = (id, combo) => {
    const next = { ...binds };
    if (combo) Object.keys(next).forEach(k => { if (next[k] === combo) next[k] = ''; });
    next[id] = combo;
    setListening(null);
    saveMapKeybinds(next);
  };

  return (
    <>
      <SectionHeader icon={Keyboard} title="Map Keybinds" desc="Keyboard shortcuts for the Map Studio. Click a key to change it. They apply to all your worlds." />
      <div className="mb-4 flex justify-end">
        <Button variant="outline" size="sm" onClick={() => saveMapKeybinds({ ...DEFAULT_BINDS })}>
          <RotateCcw className="h-3.5 w-3.5" /> Reset to defaults
        </Button>
      </div>
      <div className="space-y-5">
        {GROUPS.map(group => (
          <div key={group}>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide" style={{ color: 'hsl(var(--muted-foreground))' }}>{group}</h3>
            <div className="divide-y rounded-lg border" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--card))' }}>
              {MAP_ACTIONS.filter(a => a.group === group).map(a => (
                <KeybindRow key={a.id} label={a.label} combo={binds[a.id]} listening={listening === a.id}
                  onListen={() => setListening(a.id)} onSet={(c) => setCombo(a.id, c)} onCancel={() => setListening(null)} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </>
  );
}