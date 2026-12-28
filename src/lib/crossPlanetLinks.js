import { base44 } from '@/api/base44Client';
import { invokeLLM } from '@/lib/llm';
import { eraStardateToDate } from '@/lib/eraStardate';
import { moveStardate } from '@/lib/worldTime';
const clip = (s, n = 300) => (s || '').slice(0, n);

// The era a stardate falls in, for a planet whose eras may start at any point
const eraForStardate = (eras, stardate) => {
  const withStart = (eras || []).filter((e) => e.start_stardate != null);
  const passed = withStart.filter((e) => Number(e.start_stardate) <= Number(stardate));
  if (passed.length) return passed[passed.length - 1];
  return withStart[0] || (eras || [])[0] || null;
};

// Ask the AI which of this planet's events name another planet
export async function findCrossPlanetMentions({ events, planets }) {
  if (!events.length || !planets.length) return [];
  const list = events.map((e) => `- "${e.title.trim()}": ${clip(e.description, 240)}`).join('\n');
  const res = await invokeLLM({
    prompt: `You are indexing the chronology of a fictional universe.

Other planets that exist in this universe: ${planets.map((p) => p.name).join(', ')}.

Chronology entries:
${list}

Find every entry whose title or description explicitly refers to one of those other planets BY NAME. The planet's name must appear in the entry text — never guess from context alone. If an entry names two planets, return it once for each.

Return the entry title exactly as written, the planet name exactly as listed, and the phrase that mentions it.`,
    response_json_schema: {
      type: 'object',
      properties: {
        matches: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              event_title: { type: 'string' },
              planet_name: { type: 'string' },
              quote: { type: 'string' },
            },
            required: ['event_title', 'planet_name'],
          },
        },
      },
      required: ['matches'],
    },
  });

  const byTitle = new Map(events.map((e) => [e.title.trim().toLowerCase(), e]));
  const byName = new Map(planets.map((p) => [p.name.trim().toLowerCase(), p]));
  const seen = new Set();
  return (res.matches || []).reduce((out, m) => {
    const event = byTitle.get((m.event_title || '').trim().toLowerCase());
    const planet = byName.get((m.planet_name || '').trim().toLowerCase());
    if (!event || !planet) return out;
    const key = `${event.id}:${planet.id}`;
    if (seen.has(key)) return out;
    seen.add(key);
    out.push({ event, planet, quote: m.quote || '' });
    return out;
  }, []);
}

// Copy the event onto the target planet's timeline at the same stardate,
// translated into that planet's own era and calendar
export async function createCrossLink({ sourceWorld, sourceEvent, targetWorld, calendars, universe }) {
  // (planets tied to other worlds each count star dates at their own pace)
  const at = moveStardate(sourceEvent.universal_stardate, universe, sourceWorld, targetWorld);
  const existing = await base44.entities.TimelineEvent.filter({
    world_id: targetWorld.id,
    title: sourceEvent.title,
  });
  const already = existing.some((e) => Number(e.universal_stardate) === Number(at));
  if (already) return null;

  const allEras = await base44.entities.Era.filter({ universe_id: sourceWorld.universe_id });
  const eras = allEras
    .filter((e) => !e.world_id || e.world_id === targetWorld.id)
    .sort((a, b) => (a.order_index || 0) - (b.order_index || 0));
  const era = eraForStardate(eras, at);
  const calendar = calendars[targetWorld.id] || null;
  const date = calendar
    ? eraStardateToDate(at, era, calendar)
    : { year: sourceEvent.year ?? 0, month: sourceEvent.month ?? 1, day: sourceEvent.day ?? 1 };

  return base44.entities.TimelineEvent.create({
    universe_id: sourceWorld.universe_id,
    world_id: targetWorld.id,
    title: sourceEvent.title,
    description: `Linked from ${sourceWorld.name}: ${sourceEvent.description || sourceEvent.title}`,
    era_id: era?.id || '',
    year: date.year,
    month: date.month,
    day: date.day,
    universal_stardate: at,
    level_id: '',
    cross_link_id: sourceEvent.id,
  });
}