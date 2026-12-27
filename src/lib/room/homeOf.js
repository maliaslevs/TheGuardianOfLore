import { base44 } from '@/api/base44Client';
import { newestDesign } from '@/hooks/useRoomDesign';
import { parseDesign } from '@/lib/room/design';
import { universeOf } from '@/lib/room/officeRef';

// The planet a page is about, or the universe in its place: the rooms of its control room belong to no planet.
export async function homeOf(id) {
  const of = universeOf(id); if (!of) return base44.entities.World.get(id);
  const u = await base44.entities.Universe.get(of), { annex } = parseDesign(newestDesign('Universe', u));
  return { id, name: u.name, universe_id: u.id, universe: u, office_room: annex ? JSON.stringify(annex) : '' };
}
