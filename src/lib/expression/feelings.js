import { moodOf } from '@/lib/life/needs';
import { tieOf } from '@/lib/life/ties';

// What a feeling does to a face, over what that face usually looks like. Five movements make every expression, so that
// any two can be mixed and one goes over into another; whoever draws a face (a modelled one, the small ones of a crowd,
// an uploaded model's own) only has to know these five:
//   smile: the corners of the mouth, up or down · inner: the brows, up by the nose (worried) or down (cross) · lift: both brows
//   open: the mouth · lid: how much wider (above 0) or narrower the eyes are
export const FEELINGS = {
  calm: {}, happy: { smile: 0.5, lift: 0.16, lid: -0.06 }, merry: { smile: 0.72, lift: 0.32, open: 0.2, lid: -0.1 }, fond: { smile: 0.42, inner: 0.25, lift: 0.1, lid: -0.08 },
  sad: { smile: -0.85, inner: 0.95, lid: -0.1 }, worried: { smile: -0.6, inner: 0.9, lift: 0.25 }, afraid: { smile: -0.5, inner: 0.8, lift: 0.7, open: 0.22, lid: 0.12 }, angry: { smile: -0.85, inner: -1, lift: -0.3, lid: -0.1 },
  surprised: { smile: -0.1, lift: 0.95, open: 0.42, lid: 0.14 }, tired: { smile: -0.35, inner: 0.25, lid: -0.36 }, bored: { smile: -0.45, lift: 0.1, lid: -0.34 }, busy: { smile: -0.2, inner: -0.4, lid: -0.08 },
};
export const MOVES = ['smile', 'inner', 'lift', 'open', 'lid'];
export const CALM = Object.freeze({ smile: 0, inner: 0, lift: 0, open: 0, lid: 0 });
// [[a feeling, how strongly 0–1], …] → the five movements
export function mixed(list) { const out = { ...CALM }; for (const [id, k] of list) for (const m of MOVES) out[m] += (FEELINGS[id]?.[m] || 0) * k; return out; }

// What somebody of a town feels just now, from how their life goes (see lib/life): nothing of it is kept
export function feelOf(p) {
  const a = p.act, n = p.needs, there = !!a?.there; if (there && a.k === 'sleep') return CALM; const list = [];
  if (there && p.chat && !a.task) { const tie = tieOf(p, p.chat.id); list.push(tie <= -0.25 ? ['angry', 0.75] : tie >= 0.75 ? ['merry', 0.8] : tie >= 0.4 ? ['happy', 0.9] : ['happy', 0.45]); }
  else if (there && a.k === 'play') list.push(['merry', 0.9]); else if (there && (a.task || a.k === 'work')) list.push(['busy', 0.7]);
  const low = n.rest < 0.2 ? 'tired' : n.food < 0.18 ? 'worried' : n.company < 0.18 ? 'sad' : n.fun < 0.18 ? 'bored' : ''; if (low) list.push([low, list.length ? 0.45 : 0.85]);
  else if (!list.length) { const m = moodOf(p); if (m > 0.7) list.push(['happy', 0.6]); else if (m < 0.4) list.push(['sad', 0.45]); }
  return mixed(list);
}
