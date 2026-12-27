import React, { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import MapKeybindsSection from '@/components/worldSettings/MapKeybindsSection';
import MyHeight from '@/components/room/MyHeight';
import useMapSettings, { saveMapSettings } from '@/hooks/useMapSettings';
import { KM_PER_MILE, EARTH_RADIUS_KM } from '@/lib/mapScale';
import { MAP_THEMES, THEME_IDS } from '@/lib/mapThemes';
import { Button } from '@/components/ui/button';
import { BookMarked } from 'lucide-react';
import { backfillLocationCards } from '@/lib/backfillLocationCards';

const PRESETS = [
  { name: 'Moon', km: 1737 },
  { name: 'Mars', km: 3390 },
  { name: 'Earth', km: EARTH_RADIUS_KM },
  { name: 'Super-Earth', km: 10000 },
];

// Map Studio settings: distance units (per user), the planet's size (per
// planet, which sets every map's scale) and keyboard shortcuts.
// Gives existing pins and kingdom borders on this planet their own location cards.
function LoreCardsSection({ world, onDone }) {
  const [scan, setScan] = useState(null); // { borders, pins, created, linked } or 'error'
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null);
  const muted = { color: 'hsl(var(--muted-foreground))' };
  useEffect(() => {
    if (!world?.id) return;
    let live = true;
    setScan(null); setDone(null);
    backfillLocationCards(world.id, world.universe_id, { dryRun: true })
      .then((r) => { if (live) setScan(r); })
      .catch((err) => { console.error(err); if (live) setScan('error'); });
    return () => { live = false; };
  }, [world?.id]);
  const run = async () => {
    setBusy(true);
    try {
      const r = await backfillLocationCards(world.id, world.universe_id);
      setDone(r); setScan({ borders: 0, pins: 0, created: 0, linked: 0 });
      onDone?.();
    } catch (err) { console.error(err); setDone('error'); }
    setBusy(false);
  };
  const todo = scan && scan !== 'error' ? scan.borders + scan.pins : 0;
  return (
    <section className="space-y-2">
      <Label>Lore cards</Label>
      <p className="text-xs" style={muted}>
        New pins and borders get a location card automatically. This gives the ones made before that their cards too.
        A location card that already has the same name is linked rather than duplicated.
      </p>
      {scan === null && <p className="text-xs" style={muted}>Checking this planet's maps…</p>}
      {scan === 'error' && <p className="text-xs" style={{ color: 'hsl(var(--destructive))' }}>Could not check the maps. Try again later.</p>}
      {scan && scan !== 'error' && todo === 0 && !done && <p className="text-xs" style={muted}>Every pin and border on this planet already has a card.</p>}
      {scan && scan !== 'error' && todo > 0 && (
        <>
          <p className="text-xs" style={{ color: 'hsl(var(--foreground))' }}>
            {scan.pins} pin{scan.pins === 1 ? '' : 's'} and {scan.borders} border{scan.borders === 1 ? '' : 's'} without a card:
            {' '}{scan.created} new card{scan.created === 1 ? '' : 's'} will be made{scan.linked ? `, ${scan.linked} linked to existing cards` : ''}.
          </p>
          <Button size="sm" onClick={run} disabled={busy} className="gap-1">
            <BookMarked className="h-3.5 w-3.5" /> {busy ? 'Creating cards…' : 'Create lore cards'}
          </Button>
        </>
      )}
      {done && done !== 'error' && (
        <p className="text-xs" style={{ color: 'hsl(var(--foreground))' }}>
          Done: {done.created} card{done.created === 1 ? '' : 's'} made, {done.linked} linked. Biomes fill in when each map is opened.
        </p>
      )}
      {done === 'error' && <p className="text-xs" style={{ color: 'hsl(var(--destructive))' }}>Something went wrong partway. Run it again to finish the rest.</p>}
    </section>
  );
}

export default function MapStudioSettings({ open, onOpenChange, world, onSaveRadius, onSaveTheme, onCardsCreated }) {
  const { units } = useMapSettings();
  const radiusKm = world?.planet_radius_km || EARTH_RADIUS_KM;
  const toUnit = (km) => (units === 'km' ? km : km / KM_PER_MILE);
  const [radius, setRadius] = useState('');
  useEffect(() => { if (open) setRadius(String(Math.round(toUnit(radiusKm)))); }, [open, units, radiusKm]); // eslint-disable-line react-hooks/exhaustive-deps

  const muted = { color: 'hsl(var(--muted-foreground))' };
  const commitRadius = (value) => {
    const n = Number(value);
    if (!(n > 0)) return;
    const km = units === 'km' ? n : n * KM_PER_MILE;
    if (Math.abs(km - radiusKm) > 0.5) onSaveRadius(Math.round(km));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Map Studio Settings</DialogTitle>
          <DialogDescription>Units, your height and shortcuts follow your account; the planet's size belongs to {world?.name || 'this planet'}.</DialogDescription>
        </DialogHeader>

        <div className="space-y-6 py-1">
          <section className="space-y-2">
            <Label>Distance units</Label>
            <div className="flex gap-1">
              {[['mi', 'Miles'], ['km', 'Kilometres']].map(([v, label]) => (
                <button key={v} onClick={() => saveMapSettings({ units: v })} className="rounded-md px-3 py-1.5 text-sm font-medium"
                  style={units === v ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' } : { background: 'hsl(var(--muted))', color: 'hsl(var(--foreground))' }}>
                  {label}
                </button>
              ))}
            </div>
          </section>

          <section aria-label="Your height" className="max-w-sm text-sm"><MyHeight /></section>

          <section className="space-y-2">
            <Label>Default map style for {world?.name || 'this planet'}</Label>
            <div className="grid gap-2 sm:grid-cols-2">
              {THEME_IDS.map((tid) => {
                const active = (world?.map_theme || 'atlas') === tid;
                return (
                  <button key={tid} onClick={() => onSaveTheme(tid)} className="rounded-lg border p-2.5 text-left"
                    style={{ borderColor: active ? 'hsl(var(--primary))' : 'hsl(var(--border))', background: active ? 'hsl(var(--primary) / 0.1)' : 'transparent' }}>
                    <span className="block text-sm font-medium" style={{ color: 'hsl(var(--foreground))' }}>{MAP_THEMES[tid].label}</span>
                    <span className="block text-xs" style={muted}>{MAP_THEMES[tid].description}</span>
                  </button>
                );
              })}
            </div>
            <p className="text-xs" style={muted}>Used by the globe and by every flat map that doesn't pick its own style (the style button on each map). The 3D map always shows the land in its natural colours.</p>
          </section>

          <section className="space-y-2">
            <Label htmlFor="planet-radius">Planet radius ({units === 'km' ? 'km' : 'miles'})</Label>
            <div className="flex flex-wrap items-center gap-2">
              <Input id="planet-radius" type="number" min="1" className="w-36" value={radius}
                onChange={(e) => setRadius(e.target.value)} onBlur={(e) => commitRadius(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') commitRadius(e.currentTarget.value); }} />
              {PRESETS.map((p) => (
                <button key={p.name} onClick={() => { setRadius(String(Math.round(toUnit(p.km)))); onSaveRadius(p.km); }}
                  className="rounded-md px-2 py-1 text-xs" style={{ background: 'hsl(var(--muted))', color: 'hsl(var(--foreground))' }}>
                  {p.name}
                </button>
              ))}
            </div>
            <p className="text-xs" style={muted}>
              Every map's scale comes from this and from how large each landmass is on the globe: make a landmass bigger in
              Globe → Arrange and its distances grow to match. Sub-maps take their scale from the area of the map they cover.
            </p>
          </section>

          {open && <LoreCardsSection world={world} onDone={onCardsCreated} />}

          <section className="space-y-2">
            <MapKeybindsSection />
          </section>
        </div>
      </DialogContent>
    </Dialog>
  );
}
