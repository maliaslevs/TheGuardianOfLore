// Everything somebody can choose to do. A new thing to do is one more line here.
//   at: the kinds of place it is done in · in: they are indoors meanwhile · long: [least, most] hours · tags: what sort of thing it is (see TRAITS)
//   gives: what it does for each need in an hour · when(hour): how fitting the time is, 0–1 · open: out in the weather
//   pose: how they hold themselves (see lib/landscape/folkPoses.js) · user: can be asked of somebody
const between = (h, a, b, soft = 0.75) => { const d = Math.max(a - h, h - b); return d <= 0 ? 1 : Math.max(0, 1 - d / soft); };
export const ACTS = {
  sleep: { name: 'Sleeping', ask: 'Go to bed', icon: '💤', at: ['home'], in: true, long: [1, 11], tags: [], gives: { rest: 0.125, food: 0.045 }, pose: 'idle' },
  eat: { name: 'Eating', ask: 'Have a meal', icon: '🍲', at: ['home', 'tavern'], in: true, long: [0.5, 0.8], tags: [], gives: { food: 1.3, fun: 0.05 }, when: (h) => Math.max(between(h, 6.5, 8.5), between(h, 12, 13.5), between(h, 18, 19.5)), pose: 'idle' },
  tavern: { name: 'At the tavern', ask: 'Go to the tavern', icon: '🍺', at: ['tavern'], in: true, long: [1, 2.5], tags: ['people', 'drink'], gives: { company: 0.35, fun: 0.4, food: 0.1, rest: -0.01 }, when: (h) => between(h, 17.5, 23, 1.5), pose: 'idle' },
  chat: { name: 'Out for a chat', ask: 'Find someone to talk to', icon: '💬', at: ['square', 'market'], long: [0.6, 1.6], tags: ['people'], gives: { company: 0.25, fun: 0.12 }, when: (h) => between(h, 8, 21, 1.5), open: true, pose: 'stand' },
  stroll: { name: 'Taking a walk', ask: 'Go for a walk', icon: '🚶', at: ['street'], long: [0.3, 0.7], tags: ['roam', 'alone'], gives: { fun: 0.45, company: 0.04 }, when: (h) => between(h, 7, 21, 1.5), open: true, pose: 'look' },
  shop: { name: 'At the market', ask: 'Go to the market', icon: '🧺', at: ['market', 'shop'], long: [0.4, 0.9], tags: ['people'], gives: { fun: 0.3, company: 0.15 }, when: (h) => between(h, 9, 17), open: true, pose: 'look' },
  pray: { name: 'At prayer', ask: 'Go and pray', icon: '🕯️', at: ['temple'], in: true, long: [0.5, 1], tags: ['faith', 'alone'], gives: { fun: 0.2, rest: 0.04, company: 0.05 }, when: (h) => Math.max(between(h, 7, 9), between(h, 17, 19)) * 0.8 + 0.2, pose: 'idle' },
  read: { name: 'Reading at home', ask: 'Stay in with a book', icon: '📖', at: ['home'], in: true, long: [0.8, 1.8], tags: ['book', 'alone', 'idle'], gives: { fun: 0.32, rest: 0.03 }, when: (h) => between(h, 9, 23), pose: 'idle' },
  sit: { name: 'Resting outside', ask: 'Sit and rest', icon: '🌤️', at: ['porch'], long: [0.5, 1.2], tags: ['idle', 'alone'], gives: { rest: 0.05, fun: 0.2 }, when: (h) => between(h, 9, 21), open: true, pose: 'sit' },
  play: { name: 'Playing', ask: 'Go and play', icon: '🪁', at: ['square', 'street'], long: [0.7, 2], tags: ['people', 'roam'], gives: { fun: 0.6, company: 0.3, rest: -0.02 }, when: (h) => between(h, 8, 19), open: true, pose: 'play', only: 'child' },
  visit: { name: 'Visiting a friend', ask: 'Visit a friend', icon: '🏡', at: ['friend'], in: true, long: [0.8, 2], tags: ['people'], gives: { company: 0.45, fun: 0.2 }, when: (h) => between(h, 13, 21), pose: 'idle' },
  pet: { name: 'With the animals', ask: 'Visit the animals', icon: '🐑', at: ['pen'], long: [0.4, 0.9], tags: ['beasts', 'alone'], gives: { fun: 0.45, company: 0.08 }, when: (h) => between(h, 8, 19), open: true, pose: 'look' },
  angle: { name: 'Fishing', ask: 'Go fishing', icon: '🎣', at: ['shore'], long: [0.9, 2.2], tags: ['alone', 'roam', 'idle'], gives: { fun: 0.38, rest: 0.01 }, when: (h) => Math.max(between(h, 5.5, 9.5), between(h, 15.5, 20)), open: true, pose: 'fish' },
  work: { name: 'At work', ask: 'Get to work', icon: '⚒️', at: ['work'], long: [1, 2.5], tags: ['work'], gives: { fun: -0.02, rest: -0.006 }, pose: 'craft' },
  trek: { name: 'Away trading', icon: '🛒', at: ['here'], in: true, long: [1, 1], tags: [], gives: {}, open: true, pose: 'stand', hidden: true }, // (until their business is done: see trade.js)
  swim: { name: 'Swimming', icon: '🧜', at: ['here'], long: [1, 1], tags: [], gives: {}, open: true, pose: 'stand', hidden: true }, // (those with a tail and no legs live in the water: see lib/character/merfolk.js)
  wait: { name: 'Waiting', icon: '⏳', at: ['here'], long: [0.2, 0.4], tags: [], gives: {}, open: true, pose: 'stand', hidden: true },
};
export const ASKED = Object.entries(ACTS).filter(([, a]) => a.ask).map(([k, a]) => [k, a.ask]);

// Habits somebody has been given: "when this, then that". They weigh more than whims, less than hunger or sleep.
//   { w: 'time', a, b (hours), do } · { w: 'rain', do } · { w: 'low', n: a need, do } · { w: 'season', s: a season, a, b, do }
export const WHENS = { time: 'Every day', rain: 'When it rains', low: 'When feeling low on', season: 'In a season' };
export const holds = (r, p, env) => (r.w === 'rain' ? env.rain > 0.35 : r.w === 'low' ? p.needs[r.n] < 0.4 : (r.w !== 'season' || r.s === env.season) && (r.a <= r.b ? env.hour >= r.a && env.hour < r.b : env.hour >= r.a || env.hour < r.b));
