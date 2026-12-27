import { parseLoreDate } from '@/lib/loreDates';
import { dateToEraStardate, eraAt } from '@/lib/eraStardate';

// When a place exists, and so which eras its pins show in. A place is there in
// every era from the one its Founding Date falls in to the one its Fall Date
// falls in, both of them included: a city that falls halfway through an era
// was still there in it.
const START = /^(founding|founded|established|built|birth|start|creation|formed)/i;
const END = /(destr|fall|fell|abandon|ruin|collapse|end|death|gone|lost)/i;
const fieldsOf = (entry) => { try { return JSON.parse(entry?.structured_fields || '{}') || {}; } catch { return {}; } };

// A card's own dates, and the fields they are written in: { founded, fell, foundedKey, fellKey }
export function cardDates(entry) {
  const out = { founded: '', fell: '', foundedKey: 'Founding Date', fellKey: 'Fall Date' };
  let start = false, end = false;
  for (const [k, v] of Object.entries(fieldsOf(entry))) {
    if (!v || (!/date/i.test(k) && !parseLoreDate(v))) continue;
    if (!start && START.test(k)) { start = true; out.founded = v; out.foundedKey = k; }
    else if (!end && END.test(k)) { end = true; out.fell = v; out.fellKey = k; }
  }
  return out;
}

// Finds the era of a date. timeline: see eraOrder.js · worldId: the planet of
// the map · resolve(planetId) → { calendar, eras } of a planet.
// Returns { at: its place in the timeline (-1: before every era), stardate }, or null when nothing tells.
export function eraFinder({ timeline, worldId, resolve }) {
  const { sorted } = timeline, timed = sorted.some((e) => e.start_stardate != null && e.start_stardate !== '');
  return (value) => {
    const d = parseLoreDate(value);
    if (!d || !sorted.length) return null;
    const ctx = resolve?.(d.planetId || worldId) || {}, called = (list) => (d.era ? (list || []).filter((e) => e.name === d.era || e.abbreviation === d.era) : []);
    const theirs = called(ctx.eras), written = theirs.find((e) => e.world_id) || theirs[0] || null;
    const stardate = ctx.calendar && (written || !d.era) ? dateToEraStardate(d.year, d.month, d.day, written, ctx.calendar) : null;
    // the era it names, when this planet has it
    const same = called(sorted), here = same.find((e) => e.id === written?.id) || same.find((e) => e.world_id === worldId) || same[0];
    if (here) return { at: timeline.index(here.id), stardate };
    // no era written, or one of another planet: the era that was running here at that moment
    if (stardate === null || !timed) return null;
    return { at: timeline.index(eraAt(sorted, stardate, resolve?.(worldId)?.calendar || ctx.calendar, worldId)?.id), stardate };
  };
}

// { from, until } as era ids ('' = always / still there; until = the first era without it),
// and wrong: true when it would have fallen before it was founded.
// A date decides its own end; where there is none, the era chosen by hand does.
export function placeSpan({ founded, fell, fromEra = '', untilEra = '' }, timeline, find) {
  const a = find(founded), b = find(fell), { sorted, index } = timeline;
  const from = a ? sorted[a.at]?.id || '' : fromEra || '', until = b ? sorted[b.at + 1]?.id || '' : untilEra || '';
  const wrong = a && b ? (a.stardate !== null && b.stardate !== null ? b.stardate < a.stardate : b.at < a.at) : !!until && index(until) >= 0 && index(until) <= index(from);
  return { from, until: wrong ? '' : until, wrong }; // (it stays on the map, so the mistake can be found and put right)
}

// The dates that count for a pin. A place card's own dates come first, as its
// pin is the place. A pin of another card (a character's birthplace, a battle)
// goes by its own dates first, then the card's.
export function pinDates(pin, card) {
  const c = card?.dates || {}, own = card && !card.place;
  return {
    founded: (own ? pin.founded_date || c.founded : c.founded || pin.founded_date) || '',
    fell: (own ? pin.fall_date || c.fell : c.fell || pin.fall_date) || '',
    fromEra: pin.founded_era_id || '', untilEra: pin.until_era_id || '',
  };
}
