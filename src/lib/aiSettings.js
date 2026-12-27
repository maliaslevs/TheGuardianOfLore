// The signed-in user's AI settings (off by default) and a hook to read them.
import { useAuth } from '@/lib/AuthContext';
import { aiSettingsOf } from '@/lib/llm';

export function useAISettings() {
  const { user } = useAuth();
  return aiSettingsOf(user);
}

export const useAIEnabled = () => useAISettings().enabled;

// The extra helpers, each with its own switch in AI Settings (all off until turned on).
export const AI_EXTRAS = [
  { id: 'librarian_acts', label: 'Librarian can make changes', text: 'Ask the Librarian to make a card, link two cards or fill in a detail. It uses only what you tell it or have written, shows you each change first, and does nothing until you press the button.' },
  { id: 'character_chat', label: 'Talk to your characters', text: 'A “Talk to them” button on character cards. They answer in their own voice from what is on their card. It is only for play: nothing said is saved as lore.' },
  { id: 'continuity', label: 'Continuity checker', text: 'A “Check continuity” button on documents and PDFs. It reads your chapter and lists anything that disagrees with your lore. It never changes your text.' },
];
export function useAIExtra(id) {
  const s = useAISettings();
  return !!(s.enabled && s.extras?.[id]);
}
