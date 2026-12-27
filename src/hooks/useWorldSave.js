import { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { toast } from '@/components/ui/use-toast';
import { syncPlanetaryCalendarFromWorld } from '@/lib/calendarSync';

// Saves a partial update to a world and flashes a "Saved" state.
export default function useWorldSave(world, onWorldChange) {
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const save = async (patch) => {
    setSaving(true);
    let updated;
    try { updated = await base44.entities.World.update(world.id, patch); } catch (err) {
      console.error(err); setSaving(false);
      toast({ title: 'Settings not saved', description: 'Please check your connection and try again.', variant: 'destructive' }); return false;
    }
    onWorldChange({ ...world, ...updated });
    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
    syncPlanetaryCalendarFromWorld(world.id).catch(() => {});
    return true;
  };
  return { save, saving, saved };
}