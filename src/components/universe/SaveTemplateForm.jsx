import React from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

// Form for saving a galaxy or a single solar system as a reusable arrangement template.
export default function SaveTemplateForm({ kind, setKind, sourceId, setSourceId, name, setName, desc, setDesc, galaxies, systems }) {
  const options = kind === 'galaxy' ? galaxies : systems;
  const kindBtn = (k, label) => (
    <button type="button" onClick={() => { setKind(k); setSourceId(''); }}
      className="flex-1 rounded-md border px-3 py-2 text-sm font-medium transition-colors"
      style={kind === k
        ? { borderColor: 'hsl(var(--primary))', background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }
        : { borderColor: 'hsl(var(--border))', color: 'hsl(var(--muted-foreground))' }}>
      {label}
    </button>
  );
  return (
    <div className="space-y-5">
      <div className="flex gap-2">{kindBtn('galaxy', 'Galaxy')}{kindBtn('system', 'Solar System')}</div>
      <div>
        <Label>{kind === 'galaxy' ? 'Galaxy to Save' : 'Solar System to Save'}</Label>
        <p className="mt-1 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
          {kind === 'galaxy'
            ? 'Captures the galaxy with its nested galaxies, solar systems and bodies.'
            : 'Captures the system with its stars, planets and moons.'}
          {' '}Only the arrangement is saved: types, sizes, colors and orbits. No lore, timelines or history.
        </p>
        <select value={sourceId} onChange={(e) => setSourceId(e.target.value)}
          className="mt-2 w-full rounded-md border bg-transparent px-3 py-2 text-sm"
          style={{ borderColor: 'hsl(var(--input))', color: 'hsl(var(--foreground))' }}>
          <option value="">— Select —</option>
          {options.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
        </select>
      </div>
      <div>
        <Label>Template Name</Label>
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Spiral Empire, Binary Star System..." className="mt-1" />
      </div>
      <div>
        <Label>Description (optional)</Label>
        <Textarea value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="A brief description of this template..." className="mt-1" rows={2} />
      </div>
    </div>
  );
}