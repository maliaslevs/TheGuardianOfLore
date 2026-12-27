import { deleteLoreCards, mapPresence } from '@/lib/loreDelete';
import { confirmDialog } from '@/lib/dialogs';

// Asks, then deletes lore cards: their pins, borders, board cards and timeline
// events go too. Returns the ids that were deleted (none if the user said no).
export async function confirmLoreDelete(list) {
  if (!list.length) return new Set();
  const { pins, borders } = await mapPresence(list.map((e) => e.id));
  const onMaps = pins + borders ? ` ${list.length === 1 ? 'Its' : 'Their'} ${pins ? `${pins} map pin${pins === 1 ? '' : 's'}` : ''}${pins && borders ? ' and ' : ''}${borders ? `${borders} kingdom border${borders === 1 ? '' : 's'}` : ''} go too.` : '';
  const ok = await confirmDialog({
    title: list.length === 1 ? `Delete “${list[0].title}”?` : `Delete ${list.length} lore cards?`,
    message: `This permanently deletes ${list.length === 1 ? 'this card, with its cards on boards and any timeline events made from it' : 'these cards, with their cards on boards and any timeline events made from them'}. It can't be undone.${onMaps}`,
    danger: true,
  });
  return new Set(ok ? await deleteLoreCards(list) : []);
}
