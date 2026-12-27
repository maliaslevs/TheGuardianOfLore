import React, { Suspense, lazy, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { clashingBiome, readPlants } from '@/lib/biomes';
import { confirmDialog } from '@/lib/dialogs';
import { PATTERNS, DEFAULT_PATTERN_SIZE, patternCss } from '@/lib/biomePatterns';

const BiomePlants = lazy(() => import('@/components/map/BiomePlants')); // (it draws trees, so it is only fetched when needed)
const TEXTURES = [
  { value: 0.05, label: 'Smooth' },
  { value: 0.18, label: 'Grainy' },
  { value: 0.4, label: 'Rough' },
  { value: 0.6, label: 'Very rough' },
];
const nearestTexture = (r) => TEXTURES.reduce((a, b) => (Math.abs(b.value - r) < Math.abs(a.value - r) ? b : a)).value;

// Asks before deleting a custom biome, and whether to erase what was painted
// with it. Resolves null when cancelled, else { erase }.
export async function askDeleteBiome(biome, canRecolour) {
  if (!(await confirmDialog({ title: `Delete the biome “${biome.name}”?`, message: 'It will no longer be in the paint menu.', danger: true }))) return null;
  const erase = canRecolour && await confirmDialog({
    title: `Erase the areas painted with “${biome.name}”?`,
    message: 'Erase them on every planet, map and era, or keep the colour there (it becomes a plain custom colour).',
    confirmLabel: 'Erase them', cancelLabel: 'Keep the colour', danger: true,
  });
  return { erase: !!erase };
}

// Create or edit a custom biome (shared by every planet in the universe).
// On one of the app's own biomes, only what grows there can be changed.
export default function BiomeEditor({ biome, biomes, onSave, onDelete, onClose, canRecolour = false }) {
  const [name, setName] = useState(biome?.name || '');
  const [color, setColor] = useState(biome?.color || '#ff8ad8');
  const [allowSnow, setAllowSnow] = useState(biome?.allow_snow !== false);
  const [roughness, setRoughness] = useState(nearestTexture(biome?.roughness ?? 0.18));
  const [description, setDescription] = useState(biome?.description || '');
  const [pattern, setPattern] = useState(biome?.pattern || 'none');
  const [secondary, setSecondary] = useState(biome?.secondary_color || '#ffffff');
  const [patternSize, setPatternSize] = useState(biome?.pattern_size || DEFAULT_PATTERN_SIZE);
  const [plants, setPlants] = useState(() => readPlants(biome?.plants)), builtin = !!biome?.builtin;
  const [saving, setSaving] = useState(false);
  const clash = !builtin && clashingBiome(color, biomes, biome?.id);
  const muted = { color: 'hsl(var(--muted-foreground))' };

  const save = async () => {
    setSaving(true);
    try {
      const grows = plants ? JSON.stringify(plants) : '';
      await onSave(builtin ? { plants: grows } : {
        name: name.trim(), color, allow_snow: allowSnow, roughness, description: description.trim(),
        pattern, secondary_color: pattern === 'none' ? '' : secondary, pattern_size: patternSize, plants: grows,
      });
      onClose();
    }
    finally { setSaving(false); }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="flex max-h-[90vh] flex-col sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{builtin ? `What grows on ${biome.name}` : biome ? 'Edit biome' : 'New biome'}</DialogTitle>
          <DialogDescription>{builtin ? 'This changes the biome on every planet in this universe.' : 'Custom biomes can be painted on every planet in this universe.'}</DialogDescription>
        </DialogHeader>
        <div className="-mx-1 min-h-0 flex-1 space-y-4 overflow-y-auto px-1 py-1">
          {!builtin && <>
          <div className="space-y-1.5">
            <Label htmlFor="bio-name">Name</Label>
            <Input id="bio-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Candy Land" autoFocus />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="bio-color">Paint colour</Label>
            <div className="flex items-center gap-2">
              <input id="bio-color" type="color" value={color} onChange={(e) => setColor(e.target.value)} className="h-9 w-12 cursor-pointer rounded border-0 bg-transparent p-0" />
              <span className="text-xs" style={clash ? { color: 'hsl(var(--destructive))' } : muted}>
                {clash ? `Too close to "${clash.name}". Each biome needs its own colour so the map can tell them apart.`
                  : biome ? (canRecolour ? 'Areas already painted with this biome change colour too, on every planet.' : 'Changing the colour won\'t recolour areas already painted.') : 'Each biome has its own colour.'}
              </span>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Pattern</Label>
            <p className="text-xs" style={muted}>Lay a second colour over the paint colour, like candy-cane stripes or a checkerboard field.</p>
            <div className="grid grid-cols-4 gap-1.5">
              {PATTERNS.map((p) => (
                <button key={p.id} type="button" onClick={() => setPattern(p.id)} title={p.name}
                  className="flex flex-col items-center gap-1 rounded-md p-1.5 text-[10px] font-medium"
                  style={pattern === p.id ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' } : { background: 'hsl(var(--muted))', color: 'hsl(var(--foreground))' }}>
                  <span className="h-6 w-full rounded border" style={{ background: patternCss({ color, secondary_color: secondary, pattern: p.id }, 8), borderColor: 'hsl(var(--border))' }} />
                  {p.name}
                </button>
              ))}
            </div>
            {pattern !== 'none' && (
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <label className="flex items-center gap-2 text-xs" style={muted}>
                  Second colour
                  <input type="color" value={secondary} onChange={(e) => setSecondary(e.target.value)} className="h-8 w-10 cursor-pointer rounded border-0 bg-transparent p-0" />
                </label>
                <label className="flex flex-1 items-center gap-2 text-xs" style={muted} title="How big one repeat of the pattern is on the map">
                  Size
                  <input type="range" min="2" max="40" step="1" value={patternSize} onChange={(e) => setPatternSize(Number(e.target.value))} className="min-w-0 flex-1" />
                  <span className="w-6 tabular-nums">{patternSize}</span>
                </label>
              </div>
            )}
          </div>
          <div className="space-y-1.5">
            <Label>Surface texture</Label>
            <div className="flex flex-wrap gap-1">
              {TEXTURES.map((t) => (
                <button key={t.value} type="button" onClick={() => setRoughness(t.value)} className="rounded-md px-2.5 py-1 text-xs font-medium"
                  style={roughness === t.value ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' } : { background: 'hsl(var(--muted))', color: 'hsl(var(--foreground))' }}>
                  {t.label}
                </button>
              ))}
            </div>
          </div>
          <div className="flex items-center justify-between gap-3">
            <div>
              <Label htmlFor="bio-snow">Snow on high peaks</Label>
              <p className="text-xs" style={muted}>Turn off for biomes that never freeze, like lava fields.</p>
            </div>
            <Switch id="bio-snow" checked={allowSnow} onCheckedChange={setAllowSnow} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="bio-desc">Description (optional)</Label>
            <Input id="bio-desc" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What lives here?" />
          </div>
          </>}
          <div className="space-y-1.5">
            {!builtin && <Label>Trees and bushes</Label>}
            <Suspense fallback={<p className="text-xs" style={muted}>Fetching the trees…</p>}><BiomePlants value={plants} onChange={setPlants} builtin={builtin} /></Suspense>
          </div>
        </div>
        <DialogFooter className="gap-2 sm:justify-between">
          {biome && !builtin && onDelete ? (
            <Button variant="ghost" onClick={async () => {
              const ans = await askDeleteBiome(biome, canRecolour);
              if (!ans) return;
              onClose();
              await onDelete(ans.erase);
            }}
              style={{ color: 'hsl(var(--destructive))' }}>Delete</Button>
          ) : <span />}
          <div className="flex gap-2">
            <Button variant="outline" onClick={onClose}>Cancel</Button>
            <Button onClick={save} disabled={saving || (!builtin && (!name.trim() || !!clash))}>{saving ? 'Saving…' : 'Save'}</Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
