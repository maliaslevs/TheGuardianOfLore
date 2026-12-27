// What people need, each from 0 (badly) to 1 (all is well), and the characters they can have.
// Everything in lib/life is plain numbers and words: no pictures, no page, no server. The same facts can
// drive people in a town seen from above, in a room later, or none on show at all.
//   falls: how much of it is used up in an hour awake
export const NEEDS = {
  food: { name: 'Food', falls: 0.075, low: 'hungry' },
  rest: { name: 'Rest', falls: 0.042, low: 'tired' },
  company: { name: 'Company', falls: 0.045, low: 'lonely' },
  fun: { name: 'Fun', falls: 0.05, low: 'bored' },
};
export const NEED_KEYS = Object.keys(NEEDS);

// Each trait bends how much somebody likes a thing: acts (see acts.js) by their tags.
export const TRAITS = {
  busy: { name: 'Hard-working', likes: { work: 0.5 } }, easy: { name: 'Easygoing', likes: { work: -0.3, idle: 0.3 } },
  warm: { name: 'Sociable', likes: { people: 0.45 }, falls: { company: 1.4 } }, quiet: { name: 'Quiet', likes: { people: -0.3, alone: 0.35 }, falls: { company: 0.55 } },
  devout: { name: 'Devout', likes: { faith: 0.7 } }, curious: { name: 'Curious', likes: { roam: 0.4, book: 0.45 } },
  merry: { name: 'Merry', likes: { drink: 0.5 }, falls: { fun: 1.3 } }, gentle: { name: 'Good with animals', likes: { beasts: 0.5 } },
  early: { name: 'Early riser', shift: -1.25 }, late: { name: 'Night owl', shift: 1.75 },
};
const AGAINST = [['busy', 'easy'], ['warm', 'quiet'], ['early', 'late']];
export const withTrait = (list, t) => (list.includes(t) ? list.filter((q) => q !== t) : [...list.filter((q) => !AGAINST.some((p) => p.includes(q) && p.includes(t))), t].slice(-3));
export const likes = (p, tags) => (p.traits || []).reduce((n, t) => n + tags.reduce((m, k) => m + (TRAITS[t]?.likes?.[k] || 0), 0), 0);
export const fallOf = (p, k) => (p.traits || []).reduce((n, t) => n * (TRAITS[t]?.falls?.[k] ?? 1), NEEDS[k].falls);
export const shiftOf = (p) => (p.traits || []).reduce((n, t) => n + (TRAITS[t]?.shift || 0), 0);
// how somebody feels, 0–1, and in a word
export const moodOf = (p) => { const v = NEED_KEYS.map((k) => p.needs[k]); return Math.max(0, Math.min(1, (v.reduce((a, b) => a + b, 0) / v.length) * 0.6 + Math.min(...v) * 0.4)); };
export const moodWord = (p) => { const m = moodOf(p), low = NEED_KEYS.reduce((a, b) => (p.needs[b] < p.needs[a] ? b : a)); return p.needs[low] < 0.2 ? NEEDS[low].low : m > 0.7 ? 'happy' : m > 0.45 ? 'content' : 'a little low'; };
