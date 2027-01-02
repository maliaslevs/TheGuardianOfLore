import { useSyncExternalStore } from 'react';

// What was said with the Lore Librarian, kept apart from the pages: a question goes on being answered when its cloud
// is closed or another page is opened, and the answer is there when the Librarian is called again anywhere in that universe.
// It lasts until the app is closed or loaded again.
//   messages: see LoreLibrarian · made: cards made from here · pulled: ids of cards copied from other universes
//   run: the question being answered, or null { id, at: when it was asked, text, from: the page it was asked on, status, who, name, local, guess: see howLong.js, halt: an AbortController }
//   unread: an answer came while nobody was looking
const NONE = Object.freeze({ messages: [], made: [], pulled: [], run: null, unread: false });
const all = new Map(), hearing = new Set(), bells = new Set(), seers = new Set(), watching = new Map(), openers = new Map();
let wanted = null; // a conversation to open as soon as a page has a Librarian for it: { key, until }

const hear = (f) => { hearing.add(f); return () => hearing.delete(f); };
export const conversation = (key) => all.get(key) || NONE;
export const conversationKey = ({ universeId, worldId, hall }) => (hall ? 'hall' : universeId ? `universe:${universeId}` : worldId ? `world:${worldId}` : 'all');
export function changeConversation(key, change) { all.set(key, { ...conversation(key), ...change(conversation(key)) }); hearing.forEach((f) => f()); }
export const useConversation = (key) => useSyncExternalStore(hear, () => conversation(key));

/** While its words are on screen. → a function for when they no longer are */
export function watch(key) {
  watching.set(key, (watching.get(key) || 0) + 1); seers.forEach((f) => f(key)); if (conversation(key).unread) changeConversation(key, () => ({ unread: false }));
  return () => { watching.set(key, watching.get(key) - 1); };
}
/** The last thing said about a question: it is no longer being answered. */
export function answered(key, id, message) {
  const { run } = conversation(key); if (run?.id !== id) return; // (stopped)
  const unread = !(watching.get(key) > 0);
  changeConversation(key, (c) => ({ messages: [...c.messages, message], run: null, unread }));
  if (unread) bells.forEach((f) => f({ key, run, message }));
}
export function stopAsking(key) {
  const { run } = conversation(key); if (!run) return;
  run.halt.abort(); changeConversation(key, (c) => ({ messages: [...c.messages, { role: 'assistant', of: run.of, at: Date.now(), text: 'I stopped. Ask me again whenever you like.' }], run: null }));
}
/** f({ key, run, message }) when an answer comes while its conversation isn't on screen */
export const onAnswer = (f) => { bells.add(f); return () => bells.delete(f); };
/** f(key) when a conversation comes on screen */
export const onSeen = (f) => { seers.add(f); return () => seers.delete(f); };

/** A Librarian on the page that can be opened from elsewhere. → a function for when it is gone */
export function canOpen(key, open) {
  openers.set(key, open); if (wanted?.key === key) { if (Date.now() < wanted.until) open(); wanted = null; }
  return () => { if (openers.get(key) === open) openers.delete(key); };
}
/** Shows a conversation: here when this page has a Librarian for it, otherwise on the page it was asked on. go(path) */
export function showConversation(key, from, go) {
  const open = openers.get(key); if (open) { open(); return; }
  wanted = { key, until: Date.now() + 30000 }; go(from);
}
