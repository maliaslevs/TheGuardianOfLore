// Other people's cards into a library of one's own
import { base44 } from '@/api/base44Client';
import { asEntry } from './pack';

// items: [{ card, by, make }]: make() → the card with pictures of its own (from a file) · → { made: new lore cards, failed: how many }
export async function bringIn(items, world) {
  const made = []; let failed = 0;
  for (const x of items) try { const card = x.make ? await x.make() : x.card; made.push(await base44.entities.LoreEntry.create(asEntry(card, world, x.by))); } catch (err) { console.error(err); failed += 1; }
  return { made, failed };
}
