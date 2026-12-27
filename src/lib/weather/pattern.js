import { hash } from '@/lib/landscape/land';

// A weather pattern: weather someone has thought up themselves, or had a coding AI write down for them. It is only ever a list
// of numbers and names, never code, so a pattern from anywhere is safe to bring in. This is the groundwork for a "weather lord"
// (see the update log): the format, a careful reader for it, and which weather it gives at a moment. room/weather.js plays one
// where a room's design has weather: 'own' and weather_pattern. Nothing in the app offers that to people yet.
export const FORMAT = 'guardian-weather', VERSION = 1, MOST_SPELLS = 40, LONGEST = 60000; // LONGEST: letters in a file
export const FALLS = ['rain', 'snow', 'leaves', 'petals', 'ash'];
// What a spell of weather can say: [its name in a pattern, its name in room/weather.js, most, what it means]. The least is 0 for all.
const PARTS = [
  ['clouds', 'cover', 1, 'how much of the sky is clouded over'], ['grey', 'grey', 1, 'how much colour the clouds take from the daylight'], ['dust', 'dust', 1, 'brown dust or ash in the air'],
  ['dark', 'dark', 1, 'how heavy and dark the clouds are'], ['mist', 'mist', 1, '1 is a thick fog'], ['wind', 'wind', 1, '1 is a gale'], ['lightning', 'strikes', 12, 'strikes a minute'],
  ['shooting_stars', 'stars', 120, 'how many a minute, seen from space'], ['glow', 'glow', 1, 'glowing lights in the water, seen under the sea'], ['snow_on_ground', 'lies', 1, 'how white the land is'],
];
const MUCH = 5, SPELL_KEYS = ['name', 'minutes', 'often', 'falling', ...PARTS.map(([k]) => k)], KEYS = ['format', 'version', 'name', 'about', 'order', 'spells'];
const isThing = (v) => !!v && typeof v === 'object' && !Array.isArray(v), line = (v, n) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, n) : '');

// from: a pattern as text (also as an AI tends to answer, inside a ``` block) or as an object
// → { pattern, problems }: pattern is null if it can't be used; problems are sentences to show to the person, also about what was put right
export function readPattern(from) {
  const problems = [], fail = (why) => ({ pattern: null, problems: [...problems, why] }); let p = from;
  if (typeof from === 'string') { if (from.length > LONGEST) return fail('This is too long to be a weather pattern.'); const text = from.match(/```[a-z]*\s*([\s\S]*?)```/i)?.[1] ?? from; try { p = JSON.parse(text); } catch { return fail('This is not a weather pattern: it could not be read as JSON.'); } }
  if (!isThing(p) || p.format !== FORMAT) return fail(`This is not a weather pattern: it should say "format": "${FORMAT}".`);
  if (!Number.isInteger(p.version) || p.version < 1) return fail('The version of this pattern is missing.'); if (p.version > VERSION) return fail('This pattern was made for a newer version of the app.');
  if (!Array.isArray(p.spells) || !p.spells.length) return fail('This pattern has no spells of weather in it.');
  const number = (v, least, most, usual, what) => { if (v === undefined || v === null) return usual; if (typeof v !== 'number' || !Number.isFinite(v)) { problems.push(`${what} is not a number, so it was left out.`); return usual; } const n = Math.min(most, Math.max(least, v)); if (n !== v) problems.push(`${what} was ${v}; it can be ${least} to ${most}, so it is now ${n}.`); return n; };
  const others = (o, known, what) => { const x = Object.keys(o).filter((k) => !known.includes(k)); if (x.length) problems.push(`${what} has something this version does not know, which was left out: ${x.slice(0, 5).map((k) => k.slice(0, 30)).join(', ')}.`); };
  others(p, KEYS, 'The pattern'); if (p.spells.length > MOST_SPELLS) problems.push(`Only the first ${MOST_SPELLS} spells were kept.`);
  if (p.order !== undefined && p.order !== 'in turn' && p.order !== 'mixed') problems.push('The order can be "in turn" or "mixed"; it is now "mixed".');
  const spells = []; p.spells.slice(0, MOST_SPELLS).forEach((q, i) => {
    if (!isThing(q)) { problems.push(`Spell ${i + 1} could not be read, so it was left out.`); return; } const name = line(q.name, 60) || `Spell ${i + 1}`; others(q, SPELL_KEYS, name);
    const s = { name, minutes: number(q.minutes, 1, 240, 7, `${name}: minutes`), often: Math.round(number(q.often, 1, 10, 1, `${name}: often`)) };
    for (const [k, , most] of PARTS) { const v = number(q[k], 0, most, 0, `${name}: ${k}`); if (v) s[k] = v; }
    if (q.falling !== undefined && q.falling !== null) { if (!isThing(q.falling) || !FALLS.includes(q.falling.what)) problems.push(`${name}: what falls can be ${FALLS.join(', ')}, so it was left out.`); else { const much = number(q.falling.much, 0, MUCH, 1, `${name}: how much falls`); if (much) s.falling = { what: q.falling.what, much }; } }
    spells.push(s);
  });
  if (!spells.length) return fail('None of the spells in this pattern could be read.');
  return { pattern: { format: FORMAT, version: VERSION, name: line(p.name, 80) || 'Weather of my own', about: line(p.about, 600), order: p.order === 'in turn' ? 'in turn' : 'mixed', spells }, problems };
}

// Which spell it is at a moment (seconds since any fixed time): the same for everyone, however often it is asked.
// Every spell comes as often as it says in each round; when mixed, each round has an order of its own.
export function spellAt(pattern, seconds) {
  const round = pattern.spells.flatMap((s) => Array(s.often).fill(s)), long = round.reduce((n, s) => n + s.minutes * 60, 0), n = Math.floor(seconds / long); let t = seconds - n * long;
  if (pattern.order === 'mixed') { const dice = round.map((_, i) => hash(((n % 100000) + 100000) % 100000, i + 31)), at = round.map((_, i) => i).sort((a, b) => dice[a] - dice[b] || a - b); for (const i of at) { t -= round[i].minutes * 60; if (t < 0) return round[i]; } return round[at[at.length - 1]]; }
  for (const s of round) { t -= s.minutes * 60; if (t < 0) return s; } return round[round.length - 1];
}
// a spell in the terms of room/weather.js
export const lookOf = (s) => ({ ...Object.fromEntries(PARTS.map(([k, to]) => [to, s[k] || 0])), ...(s.falling ? { fall: [s.falling.what, s.falling.much] } : null) });

const EXAMPLE = { format: FORMAT, version: VERSION, name: 'Ember season', about: 'Hot still days, then the mountain wakes.', order: 'in turn', spells: [
  { name: 'Still heat', minutes: 10, often: 2, clouds: 0.1, dust: 0.2 }, { name: 'The mountain wakes', minutes: 4, clouds: 0.9, grey: 0.5, dark: 0.7, dust: 0.6, wind: 0.6, lightning: 5, falling: { what: 'ash', much: 1.5 } } ] };
// What to hand a coding AI, with the person's own words about the weather they see. Made from the same lists as the reader, so the two agree.
export const briefFor = (vision = '') => `Write a weather pattern for a worldbuilding app. Answer with one JSON object and nothing else: no comments and no code.

The weather I imagine:
${vision.trim() || '(describe it here)'}

The object has:
- "format": "${FORMAT}", "version": ${VERSION}
- "name" and "about": short plain text
- "order": "in turn" (spells follow each other as listed) or "mixed" (a different order each round)
- "spells": 1 to ${MOST_SPELLS} spells of weather, each with:
  - "name": short plain text
  - "minutes": how long it lasts in real time, 1 to 240
  - "often": how many times it comes in each round, a whole number from 1 to 10
  - "falling": { "what": one of ${FALLS.map((f) => `"${f}"`).join(', ')}, "much": 0 to ${MUCH} (1 is a good deal of rain, snow or ash; leaves and petals need 3 or 4) }, or leave it out
${PARTS.map(([k, , most, says]) => `  - "${k}": 0 to ${most}: ${says}`).join('\n')}
Leave out anything that is 0. Weather fades from one spell into the next by itself.

An example:
${JSON.stringify(EXAMPLE, null, 2)}`;
