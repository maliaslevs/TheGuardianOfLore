import { base44 } from '@/api/base44Client';

// The planets' positions kept with an event go when the event goes.
export async function deleteEventSnapshots(eventIds) {
  await Promise.all([eventIds].flat().filter(Boolean).map(async (id) => {
    const kept = await base44.entities.CelestialSnapshot.filter({ event_id: id });
    await Promise.all(kept.map((s) => base44.entities.CelestialSnapshot.delete(s.id)));
  })).catch((err) => console.error('Cosmic dates not deleted', err));
}
