import React, { useState } from 'react';
import { Droplet } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useTheme } from '@/lib/ThemeContext';
import useWorldSave from '@/hooks/useWorldSave';
import SectionHeader from './SectionHeader';
import SaveBar from './SaveBar';

export default function AccentSection({ world, onWorldChange }) {
  const [accent, setAccent] = useState(world.accent_color || '');
  const { setCustomAccent } = useTheme();
  const { save, saving, saved } = useWorldSave(world, onWorldChange);

  return (
    <>
      <SectionHeader icon={Droplet} title="Main Color" desc="The color of this planet’s buttons, links and highlights, in place of its theme’s." />
      <div className="flex items-center gap-3 rounded-xl border p-4" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--card))' }}>
        <input type="color" value={accent || '#7C3AED'} onChange={(e) => { setAccent(e.target.value); setCustomAccent(e.target.value); }} className="h-10 w-16 cursor-pointer rounded" />
        <span className="text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>{accent ? accent.toUpperCase() : 'Using the theme’s main color'}</span>
        {accent && <Button variant="ghost" size="sm" onClick={() => { setAccent(''); setCustomAccent(null); }}>Reset</Button>}
      </div>
      <SaveBar onSave={() => save({ accent_color: accent })} saving={saving} saved={saved} />
    </>
  );
}