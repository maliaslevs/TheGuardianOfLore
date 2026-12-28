import { longName, planTie, sayNumber, saySpan, sayYears } from '@/lib/worldTime';
import { dropTie, loadTimes, saveTie } from '@/lib/worldTimeStore';

// What the Lore Librarian knows of time across planets and universes. An AI is poor at sums, so it
// does none: it is told how the places compare, it asks the app to work a date out (`reckon`),
// and it proposes a tie, which the app works out and shows before the writer presses the button.

const text = (v) => String(v ?? '').trim(), low = (v) => text(v).toLowerCase(), bare = (v) => low(v).replace(/^(the )?(planet|world|moon|universe|multiverse|pocket universe)( of)? /, '').replace(/ (universe|multiverse)$/, '').replace(/^the /, '');
const num = (v) => { const n = typeof v === 'string' ? Number(v.replace(/[,\s]/g, '')) : v; return v === '' || v == null || !Number.isFinite(n) ? null : n; };

/** The places a name can stand for, the likeliest first. More than one: only the writer can say. */
export function findPlaces(times, name, universeId) {
  const want = text(name), m = want.match(/^(.*?)\s*\(([^()]*)\)$/), all = times.places.filter((p) => !times.isAlias(p.id));
  const near = (p) => p.universe.id === universeId, hits = (test) => all.filter(test);
  let l = hits((p) => low(longName(p, times)) === low(want));
  if (!l.length && m) { const u = bare(m[2]); l = /whole universe/i.test(m[2]) ? hits((p) => p.kind === 'universe' && bare(p.name) === bare(m[1])) : hits((p) => p.kind === 'world' && bare(p.name) === bare(m[1]) && bare(p.universe.name) === u); }
  if (!l.length || /universe/i.test(want)) { const u = /universe/i.test(want) && !m ? hits((p) => p.kind === 'universe' && (low(p.name) === low(want) || bare(p.name) === bare(want))) : []; if (u.length) l = u; }
  if (!l.length) l = hits((p) => p.kind === 'world' && bare(p.name) === bare(want));
  if (!l.length) l = hits((p) => p.kind === 'universe' && bare(p.name) === bare(want));
  const here = l.filter(near); return here.length ? here : l;
}
/** One place by its name, or an error in words for the writer. */
export function onePlace(times, name, universeId) {
  const l = findPlaces(times, name, universeId);
  if (!l.length) throw new Error(`There is no planet or universe called “${text(name)}”.`);
  if (l.length > 1) throw new Error(`More than one place is called “${text(name)}”: ${l.slice(0, 6).map((p) => (p.kind === 'universe' ? longName(p) : `${p.name} (${p.universe.name})`)).join(', ')}. Ask again with the universe’s name in brackets.`);
  return l[0];
}

/** { year, month, day, era } as the AI gives them → a moment, or null when no year was given. */
export function readDate(times, place, d) {
  const year = num(d?.year); if (year === null || (year === 0 && !num(d.day) && (!text(d.month) || num(d.month) === 0))) return null; // (an AI that has to fill in every box writes 0 in those it doesn't use)
  const id = place.id, epoch = low(place.cal?.epoch_name), word = low(d.era).replace(/\./g, ''), eras = place.eras, months = place.year.months;
  const find = (w) => eras.find((e) => low(e.name) === w || low(e.abbreviation) === w) || eras.find((e) => w.length > 3 && low(e.name).includes(w));
  const ours = epoch === 'ce' || epoch === 'ad' || eras.some((e) => /^(ce|ad)$/.test(low(e.abbreviation)));
  let era = null, y = year;
  if (word) {
    if (ours && /^(bce?|before christ)$/.test(word)) y = 1 - Math.abs(year); // 1 BCE is the year before 1 CE
    else { era = find(ours && word === 'ad' ? 'ce' : word) || null; if (!era && word !== epoch && !(ours && /^(ad|ce)$/.test(word))) throw new Error(`${place.name} has no era called “${text(d.era)}”.`); }
  } else era = times.eraAt(id, times.now(id)); // no era said: years as they are counted there today
  const m = num(d.month) || (months.findIndex((x) => low(x.name) === low(d.month)) + 1 || months.findIndex((x) => low(d.month).length > 2 && low(x.name).startsWith(low(d.month))) + 1), month = m || 1, day = num(d.day) || 1;
  if (months.length && (month < 1 || month > months.length)) throw new Error(`${place.name} has ${months.length} months, so there is no month “${text(d.month)}”.`);
  const most = months.length ? months[month - 1].days : place.year.days; if (day < 1 || day > most) throw new Error(`${months.length ? months[month - 1].name : 'A year'} on ${place.name} has ${most} days, so there is no day ${day}.`);
  return times.fromDate(id, { year: y, month, day, era });
}

// "1 year on A = 100 years on B", the way round that is easier to read
export function rateWords(times, a, b) {
  const n = times.years(a.id, b.id, 1), A = longName(a, times), B = longName(b, times);
  if (n === null) return `time stands still on ${A}, so it can’t be compared with ${B}`; if (n === 0) return `time stands still on ${B}`;
  return n >= 1 ? `1 year on ${A} = ${sayYears(n)} on ${B}` : `1 year on ${B} = ${sayYears(times.years(b.id, a.id, 1))} on ${A}`;
}
export function tieWords(times, p) {
  const q = p.tie && times.get(p.tie.to); if (!q) return p.tie ? 'It was tied to a place that is no longer there, so it keeps its own time.' : '';
  return `${sayYears(p.tie.years)} pass${sayNumber(p.tie.years) === '1' ? 'es' : ''} here for every ${sayYears(p.tie.per)} on ${longName(q, times)}. It was ${times.say(p.id, p.tie.here)} here when it was ${times.say(q.id, p.tie.there)} there.`;
}

// The years and dates in a question that names two places are worked out beforehand, so that an AI that can't ask for it has them too
function beforehand(times, places, question) {
  const [a, b] = places, out = []; if (!b) return out;
  const amounts = [...question.matchAll(/(\d[\d,]*(?:\.\d+)?)\s+(?:[a-z]+\s+)?years?\b/gi)].map((m) => num(m[1])).filter((n) => n > 0).slice(0, 2);
  for (const n of amounts) for (const [x, y] of [[a, b], [b, a]]) { const k = times.years(x.id, y.id, n); if (k !== null) out.push(`${sayYears(n)} on ${longName(x, times)} = ${saySpan(y, k)} on ${longName(y, times)}.`); }
  for (const [x, y] of [[a, b], [b, a]]) for (const { name } of x.year.months) {
    const w = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), hit = question.match(new RegExp(`(\\d{1,3})(?:st|nd|rd|th)?(?: of)? ${w},? (?:year )?(\\d[\\d,]*)( bce?\\b)?`, 'i')), other = hit ? null : question.match(new RegExp(`\\b${w} (\\d{1,3})(?:st|nd|rd|th)?,? (?:year )?(\\d[\\d,]*)( bce?\\b)?`, 'i')), m = hit || other; if (!m) continue;
    try { const at = readDate(times, x, { day: m[1], month: name, year: m[2], era: text(m[3]) }), there = times.convert(x.id, at, y.id); if (there) out.push(`When it is ${times.say(x.id, at)} on ${longName(x, times)}, it is ${times.say(y.id, there)} on ${longName(y, times)}.`); } catch { /* not a date there */ }
  }
  return out.slice(0, 8);
}

const ABOUT = /\b(years?|time|dates?|days?|months?|centur\w+|decades?|millenni\w+|calendar|clock|ages?|older|younger|old|pass(es|ed)?|faster|slower|now|today|ti(e|es|ed)|universes?|multiverses?|eras?|when|long)\b/i;
/** The part of the prompt about time. '' when there is nothing to say about it. */
export function timeText(times, { question = '', universeId, worldId, most = 5000 } = {}) {
  if (!times) return '';
  const all = times.places.filter((p) => !times.isAlias(p.id)), tied = all.filter((p) => p.tie), q = low(question); if (all.length < 2 || !(tied.length || ABOUT.test(question))) return '';
  const said = (p) => p.name.length > 2 && q.includes(low(p.name)), here = times.get(worldId) || times.get(universeId), mark = (p) => (p.id === here?.id ? 8 : 0) + (said(p) ? 6 : 0) + (p.tie ? 4 : 0) + (p.yearFrom === 'calendar' ? 2 : 0) + (p.kind === 'universe' ? 1.5 : 0) + (p.universe.id === universeId ? 1 : 0);
  const list = [...all].sort((a, b) => mark(b) - mark(a)); let out = '', n = 0;
  for (const p of list) {
    const line = `- ${longName(p, times)}${p.kind === 'world' ? `, in the universe ${p.universe.name}` : ''}: now ${times.say(p.id, times.now(p.id))}.${here && p.id !== here.id ? ` ${rateWords(times, here, p)}.` : ''}${p.tie ? ` TIED: ${tieWords(times, p)}` : ''}\n`;
    if (out.length + line.length > most) break; out += line; n += 1;
  }
  // the places it names, in the order it names them; the one being worked on stands in for a second
  const asked = list.filter((p, i) => said(p) && list.findIndex((o) => low(o.name) === low(p.name)) === i).sort((a, b) => q.lastIndexOf(low(a.name)) - q.lastIndexOf(low(b.name))).slice(-2), sums = beforehand(times, asked.length === 1 && here && here.id !== asked[0].id ? [...asked, here] : asked, question);
  const rest = list.slice(n), names = rest.map((p) => longName(p, times)).join(', ');
  return `=== TIME ACROSS WORLDS (worked out by the app, right now) ===\nEvery planet and universe the writer has can be compared, in any universe. A place that is not tied keeps its own time.\n${out}${rest.length ? `Also: ${names.length > 1500 ? `${names.slice(0, 1500)}…` : names}\n` : ''}${sums.length ? `Worked out for this question: ${sums.join(' ')}\n` : ''}Never work out dates or years yourself. If the figures above don't answer the question, ask the app: fill in the list "reckon" of your reply, and the answer comes back to you before the writer sees anything. Each entry has place = where the time is known, to = where you want to know it, and either years = a number of years on place, or year (with month, day and era) = a date on place; leave the others out to ask what day it is now on each. For example "reckon": [{"place": "${list[0].name}", "to": "${list[1].name}", "years": 40}]. Never write such an entry in "answer": that is only for plain words to the writer. Use the names as they are written above.`;
}

export const RECKON_SCHEMA = {
  type: 'array', description: 'Dates or numbers of years on one planet or universe that the app must work out for another before you can answer',
  items: { type: 'object', properties: { place: { type: 'string' }, to: { type: 'string' }, years: { type: 'number' }, year: { type: 'number' }, month: { type: 'string' }, day: { type: 'number' }, era: { type: 'string' } } },
};
export const readReckon = (list) => (Array.isArray(list) ? list : []).filter((r) => r && text(r.place) && text(r.to)).slice(0, 8)
  .map((r) => ({ place: text(r.place), to: text(r.to), years: num(r.years) === num(r.year) ? null : num(r.years), year: num(r.year), month: text(r.month), day: num(r.day), era: text(r.era) }));

/** What the AI asked to have worked out, in words. */
export function reckon(times, asked, universeId) {
  return asked.map((r) => {
    try {
      const a = onePlace(times, r.place, universeId), b = onePlace(times, r.to, universeId), A = longName(a, times), B = longName(b, times), n = r.years, at = n && !r.year ? null : readDate(times, a, r);
      const on = (m, lead) => { const there = times.convert(a.id, m, b.id); return there ? `${lead} ${times.say(a.id, m)} on ${A}, it ${lead === 'When it is' ? 'is' : 'will be'} ${times.say(b.id, there)} on ${B}.` : `Time stands still on one of the two, so ${times.say(a.id, m)} on ${A} has no date on ${B}.`; };
      if (n) {
        const k = times.years(a.id, b.id, Math.abs(n)), from = at || times.now(a.id), whole = Math.trunc(n), rest = (n - whole) * a.yearSecs, end = times.add(a.id, a.yearFrom === 'orbit' ? times.add(a.id, from, whole * a.yearSecs) : { y: from.y + whole, s: from.s }, rest);
        return `${sayYears(Math.abs(n))} on ${A} ${k === null ? `can’t be counted on ${B}, because time stands still on ${A}` : `= ${saySpan(b, k)} on ${B}`}. ${on(from, 'When it is')} ${sayYears(Math.abs(n))} ${n < 0 ? 'earlier' : 'later'}: ${times.say(a.id, end)} on ${A}, ${times.say(b.id, times.convert(a.id, end, b.id))} on ${B}.`;
      }
      return `${on(at || times.now(a.id), 'When it is')} ${rateWords(times, a, b)}.`;
    } catch (err) { return `${r.place} → ${r.to}: ${err.message}`; }
  });
}

export const TIME_ACTS = `- "set_time": sets how fast time passes on one planet or universe compared with another, in any universe; from then on the app keeps track of it by itself. card = the planet or universe whose time is set (never Earth, if Earth is one of the two), to = the one it is compared with, years_on_card = how many years pass on card, while years_on_to = how many pass on to. "One year on Earth is a hundred years on Xan" is written in the list "changes" as {"do": "set_time", "card": "Xan", "to": "Earth", "years_on_card": 100, "years_on_to": 1}. In "answer" you only say, in plain words, that it is ready to approve. Only if the writer says which date on one falls together with which date on the other, give date_on_card and date_on_to, each with year, month, day and era; otherwise leave them empty, and today on one is joined to today on the other. Use the names as written under TIME ACROSS WORLDS. Never guess the numbers: ask for them.
- "free_time": card = a place whose tie should end, so it keeps its own time again.
`;

const WORDS = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, fifteen: 15, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90, half: 0.5 };
const TIMES = { dozen: 12, hundred: 100, thousand: 1e3, million: 1e6, billion: 1e9 };
// "a hundred", "2.5 million", "1,000" → a number, or null
export function readNumber(words) {
  let n = null; for (const w of low(words).split(/[\s-]+/)) { const d = /^\d/.test(w) ? num(w) : null; if (d !== null) n = (n || 0) + d; else if (w in WORDS) n = (n || 0) + WORDS[w]; else if (w in TIMES) n = (n || 1) * TIMES[w]; else if (w !== 'and' && w !== 'every' && w !== 'each') return null; }
  return n;
}
const NUMBER = `(?:\\d[\\d,]*(?:\\.\\d+)?|${[...Object.keys(WORDS), ...Object.keys(TIMES)].join('|')})`;
// how many years the writer says on a place: "a hundred years pass on Xan" → 100
function yearsSaid(said, name) {
  const at = name.replace(/\s*\([^()]*\)$/, '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), m = [...said.matchAll(new RegExp(`((?:${NUMBER}[\\s-]+)+)(?:\\w+ )?years?(?: (?:will |should |would )?(?:pass(?:es)?|goes by|go by))? (?:on|in|at|for) (?:the )?(?:planet |world |universe )?${at}(?![\\p{L}\\p{N}])`, 'giu'))].pop();
  return m ? readNumber(m[1].trim()) : null;
}
/** A small AI mixes up which number goes with which world, and fills in dates nobody gave. What the writer said counts. said: all they said */
export function asSaid(act, said) {
  if (act.do !== 'set_time') return act;
  const mine = yearsSaid(said, act.card), other = yearsSaid(said, act.to), numbers = new Set((said.match(/\d[\d,]*(?![\d,.]|\s*(?:\w+ )?years?\b)/g) || []).map(num)), dated = (d) => (d && num(d.year) !== null && numbers.has(Math.abs(num(d.year))) ? d : null);
  const date_on_card = dated(act.date_on_card), date_on_to = dated(act.date_on_to);
  return { ...act, ...(mine > 0 && other > 0 && { years_on_card: mine, years_on_to: other }), date_on_card, date_on_to };
}

/** A proposed change of time, worked out but not saved: { plan } or { drop }, or an error in words. */
export function planTimeAct(act, times, universeId) {
  if (!times) throw new Error('The time of your worlds could not be read. Press Refresh at the top and ask again.');
  const place = onePlace(times, act.card, universeId);
  if (act.do === 'free_time') { if (!place.tie) throw new Error(`${longName(place, times)} isn’t tied to another place.`); return { drop: place }; }
  const to = onePlace(times, act.to, universeId), here = readDate(times, place, act.date_on_card), there = readDate(times, to, act.date_on_to);
  return { plan: planTie(times, { place: place.id, to: to.id, years: act.years_on_card, per: act.years_on_to, here, there }) };
}

/** What a tie would do, in lines for the writer. */
export function planWords({ place: a, to: b, tie, before, times, swapped }) {
  const old = before && times.get(before.to), A = longName(a, times), B = longName(b, times);
  return [
    `They line up like this: ${times.say(b.id, tie.there)} on ${B} is ${times.say(a.id, tie.here)} on ${A}.`,
    `Ten years later on ${B}, ${sayYears((10 * tie.years) / tie.per)} have passed on ${A}. Today it is ${times.say(a.id, times.now(a.id))} there.`,
    a.kind === 'universe' ? `Every planet in ${a.name} that has no tie of its own goes along.` : '',
    swapped ? `${B}’s time already hangs on ${A}’s, or the other way would go round in a circle, so ${A} is the one that follows ${B}.` : '',
    before ? `This takes the place of its tie to ${old ? longName(old, times) : 'a place that is gone'}.` : '',
  ].filter(Boolean);
}

/** Carries out set_time or free_time once the writer has approved it. The records are read afresh first. */
export async function applyTimeAct(act, universeId) {
  const times = await loadTimes(), { plan, drop } = planTimeAct(act, times, universeId), place = plan?.place || drop;
  const done = plan ? await saveTie(plan) : await dropTie(times, drop.id);
  return { card: { id: place.id, title: place.name, href: `/multiverse/time?place=${place.id}`, open: 'See time across worlds' }, note: plan ? 'The app keeps track of it from here on. Ask me at any time what day it is there.' : 'It keeps its own time again.', undo: done.undo };
}
