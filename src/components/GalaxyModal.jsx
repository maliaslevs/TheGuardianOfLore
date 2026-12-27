import React, { useState } from 'react';
import { X, Trash2, AlertTriangle, Dice5 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import SliderInput from '@/components/SliderInput';
import { Textarea } from '@/components/ui/textarea';
import { generateGalaxyName } from '@/lib/bodyNameGenerator';

const GALAXY_COLORS = ['#7C3AED', '#06B6D4', '#F59E0B', '#EC4899', '#3B82F6', '#10B981', '#EF4444', '#8B5CF6'];
const SECONDARY_COLORS = ['#1E1B4B', '#0C4A6E', '#451A03', '#831843', '#172554', '#064E3B', '#7F1D1D', '#3B0764'];

export default function GalaxyModal({ entry, availableGalaxies = [], onClose, onSave, onDelete }) {
  const [name, setName] = useState(entry?.name || generateGalaxyName());
  const [description, setDescription] = useState(entry?.description || '');
  const [color, setColor] = useState(entry?.color || GALAXY_COLORS[0]);
  const [gasColorSecondary, setGasColorSecondary] = useState(entry?.gas_color_secondary || SECONDARY_COLORS[0]);
  const [gasSize, setGasSize] = useState(entry?.gas_size ?? 40);
  const [gasDensity, setGasDensity] = useState(entry?.gas_density ?? 0.6);
  const [gasTurbulence, setGasTurbulence] = useState(entry?.gas_turbulence ?? 0.5);
  const [orbitRadius, setOrbitRadius] = useState(entry?.orbit_radius ?? 300);
  const [orbitSpeed, setOrbitSpeed] = useState(entry?.orbit_speed ?? 0.01);
  const [orbitOffset, setOrbitOffset] = useState(entry?.orbit_offset ?? 0);
  const [parentGalaxyId, setParentGalaxyId] = useState(entry?.parent_galaxy_id || '');
  const [labelColor, setLabelColor] = useState(entry?.label_color || '#ffffff');
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const isEdit = !!entry;

  const handleSubmit = async () => {
    if (!name.trim()) return;
    setSaving(true);
    try {
      if (onSave) {
        await onSave({
          name,
          description,
          color,
          gas_color_secondary: gasColorSecondary,
          gas_size: gasSize,
          gas_density: gasDensity,
          gas_turbulence: gasTurbulence,
          orbit_radius: orbitRadius,
          orbit_speed: orbitSpeed,
          orbit_offset: orbitOffset,
          parent_galaxy_id: parentGalaxyId || null,
          label_color: labelColor,
        });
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
      <div className="relative z-10 flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border shadow-2xl"
        style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}>
        <div className="flex items-center justify-between border-b px-6 py-4" style={{ borderColor: 'hsl(var(--border))' }}>
          <h2 className="text-2xl font-bold" style={{ color: 'hsl(var(--card-foreground))' }}>
            {isEdit ? 'Edit Galaxy' : 'Create Galaxy'}
          </h2>
          <Button variant="ghost" size="icon" onClick={onClose}><X className="h-5 w-5" /></Button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto p-6">
          {/* Basic Info */}
          <div className="space-y-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'hsl(var(--muted-foreground))' }}>General</h3>
            <div>
              <Label>Name</Label>
              <div className="mt-1 flex gap-2">
                <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Andromeda, The Spiral..." autoFocus />
                <Button variant="outline" size="icon" className="shrink-0" onClick={() => setName(generateGalaxyName())} title="Generate name">
                  <Dice5 className="h-4 w-4" />
                </Button>
              </div>
            </div>
            <div>
              <Label>Description</Label>
              <Textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="A brief description..." className="mt-1" rows={2} />
            </div>
          </div>

          {/* Gas Cloud Appearance */}
          <div className="space-y-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'hsl(var(--muted-foreground))' }}>Gas Cloud Appearance</h3>
            <div>
              <Label>Primary Gas Color</Label>
              <div className="mt-2 flex flex-wrap gap-2">
                {GALAXY_COLORS.map((c) => (
                  <button key={c} onClick={() => setColor(c)} className="h-8 w-8 rounded-full border-2"
                    style={{ background: c, borderColor: color === c ? 'hsl(var(--foreground))' : 'transparent' }} />
                ))}
                <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="h-8 w-8 cursor-pointer rounded-full border-2 border-transparent bg-transparent" />
              </div>
            </div>
            <div>
              <Label>Secondary Gas Color</Label>
              <div className="mt-2 flex flex-wrap gap-2">
                {SECONDARY_COLORS.map((c) => (
                  <button key={c} onClick={() => setGasColorSecondary(c)} className="h-8 w-8 rounded-full border-2"
                    style={{ background: c, borderColor: gasColorSecondary === c ? 'hsl(var(--foreground))' : 'transparent' }} />
                ))}
                <input type="color" value={gasColorSecondary} onChange={(e) => setGasColorSecondary(e.target.value)} className="h-8 w-8 cursor-pointer rounded-full border-2 border-transparent bg-transparent" />
              </div>
            </div>
            <SliderInput label="Cloud Size" value={gasSize} min={10} max={120} step={5} onChange={setGasSize} />
            <SliderInput label="Density" value={gasDensity} min={0.1} max={1.5} step={0.05} decimals={2} onChange={setGasDensity} />
            <SliderInput label="Turbulence" value={gasTurbulence} min={0} max={1} step={0.05} decimals={2} onChange={setGasTurbulence} />
          </div>

          {/* Label Color */}
          <div className="space-y-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'hsl(var(--muted-foreground))' }}>Label Text Color</h3>
            <div className="flex flex-wrap gap-2">
              {['#ffffff', '#7C3AED', '#06B6D4', '#F59E0B', '#EF4444', '#10B981', '#EC4899', '#3B82F6'].map((c) => (
                <button key={c} onClick={() => setLabelColor(c)} className="h-8 w-8 rounded-full border-2"
                  style={{ background: c, borderColor: labelColor === c ? 'hsl(var(--foreground))' : 'transparent' }} />
              ))}
              <input type="color" value={labelColor} onChange={(e) => setLabelColor(e.target.value)} className="h-8 w-8 cursor-pointer rounded-full border-2 border-transparent bg-transparent" />
            </div>
          </div>

          {/* Orbital Properties */}
          <div className="space-y-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'hsl(var(--muted-foreground))' }}>Orbital Properties</h3>
            {availableGalaxies.filter((g) => g.id !== entry?.id).length > 0 && (
              <div>
                <Label>Orbits Around</Label>
                <select
                  value={parentGalaxyId}
                  onChange={(e) => setParentGalaxyId(e.target.value)}
                  className="mt-1 w-full rounded-md border bg-transparent px-3 py-2 text-sm"
                  style={{ borderColor: 'hsl(var(--border))', color: 'hsl(var(--foreground))' }}
                >
                  <option value="">Center of the Universe</option>
                  {availableGalaxies.filter((g) => g.id !== entry?.id).map((g) => (
                    <option key={g.id} value={g.id}>{g.name}</option>
                  ))}
                </select>
                <p className="mt-1 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
                  This galaxy will orbit around the selected parent, or the universe center if none selected.
                </p>
              </div>
            )}
            <div className="grid grid-cols-2 gap-4">
              <SliderInput label="Orbit Radius" value={orbitRadius} min={0} max={1000} step={10} onChange={setOrbitRadius} />
              <SliderInput label="Orbit Speed" value={orbitSpeed} min={0} max={0.1} step={0.001} decimals={3} onChange={setOrbitSpeed} />
            </div>
            <SliderInput label="Orbit Offset" value={orbitOffset} min={0} max={6.28} step={0.01} decimals={2} onChange={setOrbitOffset} />
          </div>
        </div>

        {confirmDelete ? (
          <div className="flex items-center justify-between gap-3 border-t px-6 py-4" style={{ borderColor: 'hsl(var(--border))' }}>
            <div className="flex items-center gap-2 text-sm" style={{ color: 'hsl(var(--destructive))' }}>
              <AlertTriangle className="h-4 w-4" />
              <span>Delete "{name}"? Systems inside will become independent.</span>
            </div>
            <div className="flex gap-2">
              <Button variant="ghost" size="sm" onClick={() => setConfirmDelete(false)}>Cancel</Button>
              <Button variant="destructive" size="sm" onClick={() => { if (onDelete) onDelete(entry.id); }} disabled={saving}>
                {saving ? 'Deleting...' : 'Delete'}
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex justify-between gap-2 border-t px-6 py-4" style={{ borderColor: 'hsl(var(--border))' }}>
            {isEdit && onDelete ? (
              <Button variant="ghost" size="sm" className="gap-1 text-destructive" onClick={() => setConfirmDelete(true)}>
                <Trash2 className="h-3.5 w-3.5" /> Delete
              </Button>
            ) : <div />}
            <div className="flex gap-2">
              <Button variant="outline" onClick={onClose}>Cancel</Button>
              <Button onClick={handleSubmit} disabled={saving || !name.trim()}>{saving ? 'Saving...' : isEdit ? 'Save Changes' : 'Create Galaxy'}</Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}