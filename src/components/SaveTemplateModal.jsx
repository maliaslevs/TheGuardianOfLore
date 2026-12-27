import React, { useState, useEffect } from 'react';
import { X, Save, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { base44 } from '@/api/base44Client';

export default function SaveTemplateModal({ worldId, universeId, onClose, onSaved }) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [world, setWorld] = useState(null);
  const [eras, setEras] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    loadData();
  }, [worldId]);

  const loadData = async () => {
    try {
      const w = await base44.entities.World.get(worldId);
      setWorld(w);
      setName(`${w.name} Template`);
      const worldEras = await base44.entities.Era.filter({ universe_id: universeId, world_id: worldId });
      setEras(worldEras);
    } catch (err) {
      console.error(err);
    }
    setLoading(false);
  };

  const handleSave = async () => {
    if (!name.trim()) return;
    setSaving(true);
    try {
      const eraData = eras
        .sort((a, b) => (a.order_index || 0) - (b.order_index || 0))
        .map(e => ({ name: e.name, order_index: e.order_index || 0, color: e.color || '#7C3AED', abbreviation: e.abbreviation || '', start_stardate: e.start_stardate ?? null }));
      await base44.entities.WorldTemplate.create({
        universe_id: universeId,
        name: name.trim(),
        description: description.trim(),
        planet_type: world.planet_type || 'habitable_planet',
        theme: world.theme || 'inherit',
        accent_color: world.accent_color || '',
        enable_map: world.enable_map !== false,
        enable_lore: world.enable_lore !== false,
        enable_timeline: world.enable_timeline !== false,
        enable_taxonomy: world.enable_taxonomy !== false,
        enable_economy: world.enable_economy !== false,
        enable_trade: world.enable_trade !== false,
        theme_colors: world.theme_colors || '',
        eras: JSON.stringify(eraData),
      });
      if (onSaved) onSaved();
      if (onClose) onClose();
    } catch (err) {
      console.error(err);
    }
    setSaving(false);
  };

  if (loading) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center">
        <div className="absolute inset-0 bg-black/60" onClick={onClose} />
        <Loader2 className="relative h-8 w-8 animate-spin text-white" />
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="relative z-10 flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden rounded-2xl border shadow-2xl"
        style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}>
        <div className="flex items-center justify-between border-b px-6 py-4" style={{ borderColor: 'hsl(var(--border))' }}>
          <h2 className="text-xl font-bold" style={{ color: 'hsl(var(--card-foreground))' }}>Save as Template</h2>
          <Button variant="ghost" size="icon" onClick={onClose}><X className="h-5 w-5" /></Button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-6">
          <p className="text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>
            Save this world's feature toggles, theme, and {eras.length} era{eras.length !== 1 ? 's' : ''} as a reusable template.
          </p>

          <div>
            <Label>Template Name</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Fantasy Kingdom, Sci-Fi Colony..." className="mt-1" autoFocus />
          </div>

          <div>
            <Label>Description (optional)</Label>
            <Textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What is this template for?" className="mt-1" rows={2} />
          </div>

          <div className="rounded-lg border p-4 space-y-1" style={{ borderColor: 'hsl(var(--border))' }}>
            <div className="mb-2 text-sm font-medium" style={{ color: 'hsl(var(--foreground))' }}>Included in Template</div>
            {[
              { label: 'Map Studio', enabled: world.enable_map !== false },
              { label: 'Lore Library', enabled: world.enable_lore !== false },
              { label: 'Timeline', enabled: world.enable_timeline !== false },
              { label: 'Taxonomy', enabled: world.enable_taxonomy !== false },
              { label: 'Resource Bank', enabled: world.enable_economy !== false },
              { label: 'Trade', enabled: world.enable_trade !== false },
              { label: 'Theme', value: world.theme || 'inherit' },
              { label: 'Eras', value: `${eras.length} era${eras.length !== 1 ? 's' : ''}` },
            ].map((item) => (
              <div key={item.label} className="flex items-center justify-between text-sm">
                <span style={{ color: 'hsl(var(--muted-foreground))' }}>{item.label}</span>
                <span className="font-medium" style={{ color: 'hsl(var(--foreground))' }}>
                  {item.enabled !== undefined ? (item.enabled ? 'On' : 'Off') : item.value}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="flex justify-end gap-2 border-t px-6 py-4" style={{ borderColor: 'hsl(var(--border))' }}>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSave} disabled={saving || !name.trim()} className="gap-1">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            {saving ? 'Saving...' : 'Save Template'}
          </Button>
        </div>
      </div>
    </div>
  );
}