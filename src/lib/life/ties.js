// How people feel about each other: −1 (enemies) to 1 (inseparable). Kept with each of the two, the strongest few.
const MOST = 10;
export const tieOf = (p, id) => p.ties[id] || 0;
export const TIES = [[0.75, 'close friends'], [0.4, 'friends'], [0.12, 'on good terms'], [-0.12, 'acquaintances'], [-0.4, 'not fond of each other'], [-9, 'at odds']];
export const tieWord = (v) => TIES.find(([least]) => v >= least)[1];
const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return ((h >>> 0) % 1000) / 1000; };
// how well two get on by nature, about −0.4 … 1: always the same for the same two
export const suits = (a, b) => { const same = a.traits.filter((t) => b.traits.includes(t)).length, h = hash([a.id, b.id].sort().join('|')); return h * 1.15 - 0.3 + same * 0.18 + (a.kin?.includes(b.id) || b.kin?.includes(a.id) ? 0.35 : 0); };
const put = (p, id, v) => { p.ties[id] = Math.round(Math.max(-1, Math.min(1, v)) * 1000) / 1000; const all = Object.entries(p.ties); if (all.length > MOST) delete p.ties[all.sort((x, y) => Math.abs(x[1]) - Math.abs(y[1])).find(([k]) => k !== id)[0]]; };
// They talk for some hours. → 'friends' | 'close' | 'odds' when something has changed between them
export function talk(a, b, hours) {
  const was = (tieOf(a, b.id) + tieOf(b, a.id)) / 2, to = suits(a, b), now = was + (to - was) * Math.min(1, hours * 0.07); put(a, b.id, now); put(b, a.id, now);
  return was < 0.4 && now >= 0.4 ? 'friends' : was < 0.75 && now >= 0.75 ? 'close' : was > -0.25 && now <= -0.25 ? 'odds' : null;
}
export const TOPICS = ['the weather', 'the harvest', 'old times', 'the price of bread', 'a strange dream', 'the neighbours', 'the road out of town', 'music', 'a good recipe', 'the stars'];
