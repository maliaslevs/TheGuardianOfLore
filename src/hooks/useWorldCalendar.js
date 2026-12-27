import { useEffect, useState } from 'react';
import { getWorldCalendar, getStarCalendar } from '@/lib/calendars';

// The planet's own calendar. When the planet has none yet, the universe's
// star calendar is used instead, so dates can always be entered.
export default function useWorldCalendar(worldId, universeId) {
  const [calendar, setCalendar] = useState(null);
  useEffect(() => {
    let active = true;
    const load = async () => {
      const planet = worldId ? await getWorldCalendar(worldId) : null;
      const cal = planet || (universeId ? await getStarCalendar(universeId) : null);
      if (active) setCalendar(cal);
    };
    load();
    return () => { active = false; };
  }, [worldId, universeId]);
  return calendar;
}