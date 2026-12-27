import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { X, Pencil, BookOpen, Globe2, Gauge } from 'lucide-react';
import PlanetEconomySection from '@/components/PlanetEconomySection';
import RegistryNameTag from '@/components/RegistryNameTag';
import { planetSwatchCss } from '@/lib/planetStyle';
import { canHaveRing } from '@/lib/bodyRules';

const TYPE_LABELS = {
  habitable_planet: 'Habitable Planet',
  sun: 'Star / Sun',
  moon: 'Moon',
  gas_giant: 'Gas Giant',
  dead_planet: 'Dead Planet',
  asteroid: 'Asteroid',
  comet: 'Comet',
  black_hole: 'Black Hole',
  quasar: 'Quasar',
  nebula: 'Nebula',
  pulsar: 'Pulsar',
  wormhole: 'Wormhole',
  space_station: 'Space Station',
};

function DetailRow({ label, value }) {
  if (value === undefined || value === null || value === '') return null;
  return (
    <div className="flex items-center justify-between gap-3 border-b py-1.5" style={{ borderColor: 'hsl(var(--border))' }}>
      <span className="text-xs uppercase tracking-wider opacity-50" style={{ color: 'hsl(var(--foreground))' }}>{label}</span>
      <span className="text-sm font-medium text-right" style={{ color: 'hsl(var(--foreground))' }}>{value}</span>
    </div>
  );
}

export default function PlanetDetailsCard({ world, parentName, systemName, registryName, evolutionLevel, isCenter: still, onClose, onEdit, onUpdateWorld }) {
  const navigate = useNavigate();
  const [orbitSpeed, setOrbitSpeed] = useState(world.orbit_speed ?? 0.3);
  if (!world) return null;
  const ringed = canHaveRing(world.planet_type);
  const shownName = world.has_local_name === false && registryName ? registryName : world.name;

  return (
    <div className="pointer-events-auto absolute right-6 bottom-6 z-20 w-80 rounded-xl p-5 backdrop-blur-xl shadow-2xl"
      style={{ background: 'hsl(var(--popover))', border: '1px solid hsl(var(--border))' }}>
      <div className="mb-3 flex items-start justify-between gap-2">
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 shrink-0 rounded-full border-2"
            style={{ background: planetSwatchCss(world, '#7C3AED'), borderColor: 'hsl(var(--border))' }} />
          <div>
            <h3 className="text-lg font-bold leading-tight" style={{ color: 'hsl(var(--popover-foreground))' }}>{shownName}</h3>
            <p className="text-xs opacity-60" style={{ color: 'hsl(var(--muted-foreground))' }}>
              {TYPE_LABELS[world.planet_type] || world.planet_type}
            </p>
            <RegistryNameTag designation={registryName} shownName={shownName} />
          </div>
        </div>
        <button onClick={onClose} className="rounded-md p-1 hover:bg-[hsl(var(--muted))]" style={{ color: 'hsl(var(--muted-foreground))' }}>
          <X className="h-4 w-4" />
        </button>
      </div>

      {world.description && (
        <p className="mb-3 text-sm leading-relaxed" style={{ color: 'hsl(var(--muted-foreground))' }}>{world.description}</p>
      )}

      {evolutionLevel && (
        <div className="mb-3 flex items-center gap-2">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold text-white" style={{ background: evolutionLevel.color }}>
            {evolutionLevel.level}
          </div>
          <div>
            <p className="text-xs uppercase tracking-wider opacity-50" style={{ color: 'hsl(var(--foreground))' }}>Civilization Level</p>
            <p className="text-sm font-medium" style={{ color: 'hsl(var(--foreground))' }}>{evolutionLevel.name}</p>
          </div>
        </div>
      )}

      <div className="mb-4">
        <DetailRow label="Orbits Around" value={still ? `Nothing: it is the center of ${systemName || 'its system'}` : parentName || (world.parent_id ? 'Parent body' : world.system_id ? `Center of ${systemName || 'its system'}` : 'Center of the universe')} />
        <DetailRow label="Size" value={world.planet_size != null ? `${world.planet_size}×` : undefined} />
        {!still && <DetailRow label="Orbit Radius" value={world.orbit_radius != null ? world.orbit_radius.toFixed(1) : undefined} />}
        {!still && <DetailRow label="Orbit Speed" value={world.orbit_speed != null ? `${world.orbit_speed.toFixed(2)}${world.orbit_speed < 0 ? ' (backwards)' : ''}` : undefined} />}
        {ringed && <DetailRow label="Has Ring" value={world.has_ring ? 'Yes' : 'No'} />}
        {ringed && world.has_ring && (
          <DetailRow label="Ring Radius" value={world.ring_radius != null ? `${world.ring_radius}×` : undefined} />
        )}
      </div>

      {onUpdateWorld && !still && (
        <div className="mb-4 rounded-lg border p-3" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--muted))' }}>
          <div className="mb-1.5 flex items-center gap-1.5 text-xs font-medium" style={{ color: 'hsl(var(--popover-foreground))' }}>
            <Gauge className="h-3.5 w-3.5" style={{ color: 'hsl(var(--primary))' }} />
            Orbit Speed {orbitSpeed < 0 && <span className="font-normal opacity-60">(backwards)</span>}
            <span className="ml-auto tabular-nums opacity-60">{orbitSpeed.toFixed(2)}</span>
          </div>
          <input
            type="range"
            min="-3"
            aria-label="Orbit speed"
            max="3"
            step="0.01"
            value={orbitSpeed}
            onChange={(e) => {
              const v = parseFloat(e.target.value);
              setOrbitSpeed(v);
              onUpdateWorld(world.id, { orbit_speed: v });
            }}
            className="w-full accent-[hsl(var(--primary))]"
          />
        </div>
      )}

      <PlanetEconomySection world={world} />

      <div className="flex gap-2">
        <Button size="sm" variant="outline" className="flex-1 gap-1" onClick={() => navigate(`/world/${world.id}/lore`)}>
          <BookOpen className="h-3.5 w-3.5" /> Lore
        </Button>
        <Button size="sm" variant="outline" className="flex-1 gap-1" onClick={() => navigate(`/world/${world.id}`)}>
          <Globe2 className="h-3.5 w-3.5" /> World Hub
        </Button>
        <Button size="sm" className="flex-1 gap-1" onClick={() => onEdit(world)}>
          <Pencil className="h-3.5 w-3.5" /> Edit
        </Button>
      </div>
    </div>
  );
}