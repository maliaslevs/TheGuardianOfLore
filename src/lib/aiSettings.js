// The signed-in user's AI settings (off by default) and a hook to read them.
import { useAuth } from '@/lib/AuthContext';
import { useSyncExternalStore } from 'react';
import { base44 } from '@/api/base44Client';
import { aiSettingsOf } from '@/lib/llm';

export function useAISettings() {
  const { user } = useAuth();
  const now = useSyncExternalStore(hear, () => newer);
  return now && now.from === user?.ai_settings ? aiSettingsOf({ ai_settings: now.settings }) : aiSettingsOf(user);
}

// Changes some settings from where they are needed, without loading the whole app afresh as AI Settings does.
let newer = null; // { from: the settings it stands in for until the user is loaded again, settings }
const hearing = new Set(), hear = (f) => { hearing.add(f); return () => hearing.delete(f); };
export async function changeAISettings(user, change) {
  const now = (await base44.auth.me())?.ai_settings || {}, settings = { ...now, ...change(aiSettingsOf({ ai_settings: now })) };
  await base44.auth.updateMe({ ai_settings: settings });
  newer = { from: user?.ai_settings, settings };
  hearing.forEach((f) => f());
}

export const useAIEnabled = () => useAISettings().enabled;

// The extra helpers, each with its own switch in AI Settings (all off until turned on).
export const AI_EXTRAS = [
  { id: 'librarian_acts', label: 'Librarian can make changes', text: 'Ask the Librarian to make a card, link two cards, fill in a detail, or tie the time of one world to another’s. It can also change words in your documents and cells in your spreadsheets. It uses only what you tell it or have written, shows you each change first, and does nothing until you press the button.' },
  { id: 'character_chat', label: 'Talk to your characters', text: 'A “Talk to them” button on character cards. They answer in their own voice from what is on their card. It is only for play: nothing said is saved as lore.' },
  { id: 'continuity', label: 'Continuity checker', text: 'A “Check continuity” button on documents and PDFs. It reads your chapter and lists anything that disagrees with your lore. It never changes your text.' },
  { id: 'misleads', label: 'Mislead checker', text: 'For novels: plan what readers should wrongly believe, and the Librarian reads your books to see whether you lead them there fairly, without being heavy-handed or giving it away, up to the book where the truth comes out. It never changes your text.' },
];
export function useAIExtra(id) {
  const s = useAISettings();
  return !!(s.enabled && s.extras?.[id]);
}
