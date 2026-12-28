import { useRef, useState } from 'react';
import { dateToEraStardate, eraStardateToDate, eraAt, eraSpan } from '@/lib/eraStardate';

// The beginning of the day a star date is in: a new event is dated today, also in the evening.
const dayOf = (at, calendar) => { if (!calendar) return at; const L = (Number(calendar.solar_day_hours) || 24) * 3600, from = Number(calendar.epoch_stardate) || 0; return Number((from + Math.floor((Number(at) - from) / L + 1e-6) * L).toFixed(2)); };

// The date of an event being written: its era, its date in that era and its
// universal stardate, kept in step with each other.
//
// Changing the era never throws the date away. A date set by hand (or saved
// before) stays the same moment when that moment is in the new era; if not,
// it stays the same year, month and day; and only when the era is too short
// for that does it go to the era's first day. Going back to the first era
// brings the first date back.
export default function useEventDate({ event, eras, calendar, now, worldId = null }) {
  const saved = !!event?.id;
  const [state, setState] = useState(() => {
    const written = eras.find((e) => e.id === event?.era_id) || null;
    // An event saved without a stardate keeps its date instead of jumping to "now"
    const stardate = event?.universal_stardate ?? (saved && calendar
      ? dateToEraStardate(event.year ?? 0, event.month ?? 1, event.day ?? 1, written, calendar) : dayOf(now ?? 0, calendar));
    // a new event starts in the era its date falls in; a saved one with no era keeps none
    const era = written || (saved ? null : eraAt(eras, stardate, calendar, worldId));
    const date = saved || !calendar ? { year: event?.year ?? 0, month: event?.month ?? 1, day: event?.day ?? 1 } : eraStardateToDate(stardate, era, calendar);
    return { eraId: event?.era_id || era?.id || '', stardate, ...date, note: '' };
  });
  // the date as the person last set it, and the era they set it in
  const kept = useRef(saved || event?.universal_stardate != null ? state : null);
  const set = (next) => { const s = { ...state, note: '', ...next }; kept.current = s; setState(s); };
  const eraOf = (id) => eras.find((e) => e.id === id) || null;

  const setStardate = (val) => set({ stardate: val, ...(calendar ? eraStardateToDate(Number(val) || 0, eraOf(state.eraId), calendar) : {}) });
  const setDate = (year, month, day) => set({ year, month, day, ...(calendar ? { stardate: dateToEraStardate(year, month, day, eraOf(state.eraId), calendar) } : {}) });
  // era: the era record, or null for no era (a new era may not be in `eras` yet)
  const setEra = (era) => {
    const k = kept.current, eraId = era?.id || '';
    if (k && eraId === k.eraId) { setState({ ...k, note: '' }); return; }
    if (!calendar) { setState({ ...state, eraId, note: '' }); return; }
    const at = Number((k || state).stardate) || 0;
    const same = (note) => ({ eraId, stardate: (k || state).stardate, ...eraStardateToDate(at, era, calendar), note });
    if (!era || era.start_stardate == null || era.start_stardate === '') { setState(same('')); return; }
    const { start, end } = eraSpan(era, eras, calendar), first = { eraId, stardate: dateToEraStardate(0, 1, 1, era, calendar), year: 0, month: 1, day: 1 };
    if (!k) { setState({ ...first, note: '' }); return; }
    if (at >= start - 0.005 && at < end) { setState(same(`Same moment, now counted from the start of ${era.name}.`)); return; }
    const moved = dateToEraStardate(k.year, k.month, k.day, era, calendar);
    if (moved >= start - 0.005 && moved < end) setState({ eraId, stardate: moved, year: k.year, month: k.month, day: k.day, note: `Same year, month and day, in ${era.name}.` });
    else setState({ ...first, note: `The old date doesn’t fit in ${era.name}, so this is its first day. Choose the old era again to get the date back.` });
  };
  return { ...state, setStardate, setDate, setEra };
}
