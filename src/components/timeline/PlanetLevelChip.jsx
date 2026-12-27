import React from 'react';
import { ChevronsUp } from 'lucide-react';

export default function PlanetLevelChip({ level, marking = false }) {
  if (!level) return null;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium ${marking ? '' : 'opacity-70'}`}
      style={{
        borderColor: marking ? level.color : 'hsl(var(--border))',
        background: marking ? `${level.color}1a` : 'transparent',
        color: marking ? level.color : 'hsl(var(--muted-foreground))',
      }}
      title={marking ? `This event advances the planet to ${level.name}` : `Planet level at this point: ${level.name}`}
    >
      {marking && <ChevronsUp className="h-3 w-3" />}
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: level.color }} />
      {level.name}
    </span>
  );
}