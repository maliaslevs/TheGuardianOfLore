import React, { useState } from 'react';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import SliderInput from '@/components/SliderInput';
import { SYSTEM_CAN_ORBIT } from '@/lib/orbitRules';
import { CENTER_TYPES } from '@/lib/systemCenter';
import { satellitesOf } from '@/lib/moveBody';
import { Textarea } from '@/components/ui/textarea';

export default function SolarSystemModal({ universeId, entry = null, galaxies = [], universeBodies = [], onClose, onSave }) {
  const [name, setName] = useState(entry?.name || '');
  const [description, setDescription] = useState(entry?.description || '');
  const [galaxyId, setGalaxyId] = useState(entry?.galaxy_id || '');
  const [parentBodyId, setParentBodyId] = useState(entry?.parent_body_id || '');
  const [orbitRadius, setOrbitRadius] = useState(entry?.orbit_radius ?? 100);
  const [orbitSpeed, setOrbitSpeed] = useState(entry?.orbit_speed ?? 0.05);
  const [selectedSunId, setSelectedSunId] = useState('');
  const [labelColor, setLabelColor] = useState(entry?.label_color || '#ffffff');
  const [saving, setSaving] = useState(false);

  // a new system can be built round a star that is out in the universe on its own
  const suns = entry ? [] : (universeBodies || []).filter((b) => CENTER_TYPES.includes(b.planet_type) && !b.system_id);
  const sun = suns.find((s) => s.id === selectedSunId);
  const along = sun ? satellitesOf(sun, universeBodies).length : 0;
  const parents = universeBodies.filter((b) => SYSTEM_CAN_ORBIT.includes(b.planet_type) && b.id !== selectedSunId);
  const hasOrbit = !!entry || !!parentBodyId;

  const handleSunSelect = (sunId) => {
    setSelectedSunId(sunId);
    const sun = suns.find((s) => s.id === sunId);
    if (sun) setName(`${sun.name} System`);
    if (parentBodyId === sunId) setParentBodyId('');
  };

  const handleSubmit = async () => {
    if (!name.trim()) return;
    setSaving(true);
    try {
      if (onSave) {
        await onSave({
          name, description,
          galaxy_id: galaxyId, // empty: in no galaxy
          parent_body_id: parentBodyId,
          ...(hasOrbit ? { orbit_radius: orbitRadius, orbit_speed: orbitSpeed } : {}),
          label_color: labelColor,
        }, sun);
      }
      if (onClose) onClose();
    } catch (err) {
      console.error(err);
    }
    setSaving(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="relative z-10 w-full max-w-md rounded-2xl border p-6 shadow-2xl"
        style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-2xl font-bold" style={{ color: 'hsl(var(--card-foreground))' }}>
            {entry ? 'Edit Solar System' : 'Create Solar System'}
          </h2>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="h-5 w-5" />
          </Button>
        </div>
        <div className="space-y-4">
          {suns.length > 0 && (
            <div>
              <Label htmlFor="system-sun">Central Sun</Label>
              <select
                id="system-sun"
                value={selectedSunId}
                onChange={(e) => handleSunSelect(e.target.value)}
                className="mt-1 w-full rounded-md border bg-transparent px-3 py-2 text-sm"
                style={{ borderColor: 'hsl(var(--input))', color: 'hsl(var(--foreground))' }}
              >
                <option value="">— None yet —</option>
                {suns.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
              <p className="mt-1 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
                {sun ? `${sun.name}${along ? ` and the ${along === 1 ? 'body' : `${along} bodies`} going around it` : ''} will move into the new system, with ${sun.name} at its center.` : 'A star that is in no solar system yet. It moves into the new system and becomes its center.'}
              </p>
            </div>
          )}
          <div>
            <Label>Name</Label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Helios System, Outer Reaches..."
              className="mt-1"
              autoFocus
            />
          </div>
          <div>
            <Label>Description</Label>
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="A brief description of this solar system..."
              className="mt-1"
              rows={3}
            />
          </div>
          {galaxies.length > 0 && (
            <div>
              <Label>Galaxy</Label>
              <select
                value={galaxyId}
                onChange={(e) => setGalaxyId(e.target.value)}
                className="mt-1 w-full rounded-md border bg-transparent px-3 py-2 text-sm"
                style={{ borderColor: 'hsl(var(--input))', color: 'hsl(var(--foreground))' }}
              >
                <option value="">— Independent (no galaxy) —</option>
                {galaxies.map((g) => (
                  <option key={g.id} value={g.id}>{g.name}</option>
                ))}
              </select>
            </div>
          )}
          {(parents.length > 0 || parentBodyId) && (
            <div>
              <Label>Orbits Around</Label>
              <select
                value={parentBodyId}
                onChange={(e) => setParentBodyId(e.target.value)}
                className="mt-1 w-full rounded-md border bg-transparent px-3 py-2 text-sm"
                style={{ borderColor: 'hsl(var(--input))', color: 'hsl(var(--foreground))' }}
              >
                <option value="">{galaxyId ? `Center of ${galaxies.find((g) => g.id === galaxyId)?.name || 'its galaxy'}` : 'Center of the universe'}</option>
                {parents.map((b) => (
                  <option key={b.id} value={b.id}>{b.name} ({b.planet_type?.replace(/_/g, ' ')})</option>
                ))}
              </select>
              <p className="mt-1 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
                It can also go around a star, black hole, pulsar, quasar or nebula that is in no solar system.
              </p>
            </div>
          )}
          {hasOrbit && (
            <div className="grid grid-cols-2 gap-4">
              <SliderInput label="Orbit Radius" value={orbitRadius} min={20} max={1000} step={1} onChange={setOrbitRadius} />
              <SliderInput label="Orbit Speed" value={orbitSpeed} min={-0.5} max={0.5} step={0.01} decimals={2} onChange={setOrbitSpeed} />
              <p className="col-span-2 -mt-2 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>Speed 0 keeps it still; below 0 it goes backwards. Systems too close to each other are spread apart in the view.</p>
            </div>
          )}
          <div>
            <Label>Label Text Color</Label>
            <div className="mt-2 flex flex-wrap gap-2">
              {['#ffffff', '#7C3AED', '#06B6D4', '#F59E0B', '#EF4444', '#10B981', '#EC4899', '#3B82F6'].map((c) => (
                <button key={c} onClick={() => setLabelColor(c)} className="h-8 w-8 rounded-full border-2"
                  style={{ background: c, borderColor: labelColor === c ? 'hsl(var(--foreground))' : 'transparent' }} />
              ))}
              <input type="color" value={labelColor} onChange={(e) => setLabelColor(e.target.value)} className="h-8 w-8 cursor-pointer rounded-full border-2 border-transparent bg-transparent" />
            </div>
          </div>
        </div>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSubmit} disabled={saving || !name.trim()}>
            {entry ? (saving ? 'Saving…' : 'Save') : saving ? 'Creating...' : 'Create System'}
          </Button>
        </div>
      </div>
    </div>
  );
}