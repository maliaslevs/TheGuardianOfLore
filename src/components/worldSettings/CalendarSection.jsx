import React, { useEffect, useState } from 'react';
import { Calendar, Pencil, Sun, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import PlanetaryCalendarEditor from '@/components/PlanetaryCalendarEditor';
import { getWorldCalendar } from '@/lib/calendars';
import ClockPanel from '@/components/clock/ClockPanel';
import useWorldClock from '@/hooks/useWorldClock';
import SectionHeader from './SectionHeader';

export default function CalendarSection({ world }) {
  const [calendar, setCalendar] = useState(undefined);
  const [editing, setEditing] = useState(false);
  const time = useWorldClock(world), again = time.reload;
  const reload = async () => { setCalendar(await getWorldCalendar(world.id)); again(); };
  useEffect(() => { reload(); }, [world.id]);

  return (
    <>
      <SectionHeader icon={Calendar} title="Planetary Calendar"
        desc="Create a scientifically-derived calendar based on this planet's orbital properties (rotation period, orbit, axial tilt, and size). Generates accurate solar day and year lengths with procedurally generated, editable months." />
      <div className="rounded-xl border p-4" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--card))' }}>
        {calendar === undefined ? (
          <Loader2 className="h-4 w-4 animate-spin opacity-50" />
        ) : calendar ? (
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-bold" style={{ color: 'hsl(var(--card-foreground))' }}>{calendar.name}</h3>
              <p className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
                {calendar.epoch_name && `${calendar.epoch_name} · `}
                {calendar.days_per_year ? `${Math.round(calendar.days_per_year)} days/year` : ''}
                {calendar.solar_day_hours ? ` · ${calendar.solar_day_hours.toFixed(2)}h solar day` : ''}
              </p>
            </div>
            <Button variant="outline" size="sm" onClick={() => setEditing(true)} className="gap-1"><Pencil className="h-3 w-3" /> Edit</Button>
          </div>
        ) : (
          <div className="flex items-center justify-between">
            <p className="text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>No calendar configured for this planet yet.</p>
            <Button onClick={() => setEditing(true)} className="gap-2"><Sun className="h-4 w-4" /> Create Calendar</Button>
          </div>
        )}
      </div>
      {time.clock && <div className="mt-4 max-w-md rounded-xl border p-4 text-xs" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--card))', color: 'hsl(var(--card-foreground))' }}>
        <ClockPanel world={world} {...time} reload={reload} />
      </div>}
      {editing && (
        <PlanetaryCalendarEditor worldId={world.id} universeId={world.universe_id} existingCalendar={calendar}
          onClose={() => setEditing(false)} onSaved={async () => { setEditing(false); await reload(); }} />
      )}
    </>
  );
}