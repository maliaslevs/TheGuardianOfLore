import React, { useState, useEffect, useRef } from 'react';
import { Star, Sparkles, X, RotateCcw, Clock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { base44 } from '@/api/base44Client';
import { refreshPaces } from '@/lib/worldTimeStore';
import { generateMonths, resizeMonths } from '@/lib/planetaryCalendar';
import EraManager from '@/components/EraManager';
import NumberBox from '@/components/NumberBox';
import { formatNumber } from '@/lib/formatNumber';

export default function StarDateSetupModal({ universeId, existingCalendar, onClose, onCreated }) {
  const [name, setName] = useState(existingCalendar?.name || 'Galactic Standard');
  const [epochName, setEpochName] = useState(existingCalendar?.epoch_name || 'AE');
  const [daysPerYear, setDaysPerYear] = useState(Math.round(existingCalendar?.days_per_year || 360));
  const [monthCount, setMonthCount] = useState(() => {
    if (existingCalendar?.months) {
      try { return JSON.parse(existingCalendar.months).length; } catch {}
    }
    return 12;
  });
  const [months, setMonths] = useState(() => {
    if (existingCalendar?.months) {
      try { return JSON.parse(existingCalendar.months); } catch {}
    }
    return [];
  });
  const [saving, setSaving] = useState(false);
  const [eras, setEras] = useState([]);
  const [showEraManager, setShowEraManager] = useState(false);

  useEffect(() => {
    if (months.length === 0) regenerateMonths();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Both numbers count at once: the days are shared out again and the names stay.
  const taken = useRef([]); // months taken off by a smaller number, in case it goes up again
  const reshape = (count, days) => {
    setMonthCount(count); setDaysPerYear(days);
    if (months.length > taken.current.length) taken.current = months;
    setMonths(resizeMonths(months, count, days, 'star', null, taken.current));
  };

  useEffect(() => {
    if (!universeId) return;
    base44.entities.Era.filter({ universe_id: universeId }).then(setEras).catch(() => {});
  }, [universeId]);

  const regenerateMonths = () => {
    setMonths(generateMonths(daysPerYear, monthCount, 'star'));
  };

  const handleMonthNameChange = (idx, newName) => {
    setMonths(prev => prev.map((m, i) => i === idx ? { ...m, name: newName } : m));
  };

  const handleMonthDaysChange = (idx, newDays) => {
    setMonths(prev => prev.map((m, i) => i === idx ? { ...m, days: Math.max(1, Number(newDays) || 1) } : m));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const totalDays = months.reduce((s, m) => s + m.days, 0);
      const payload = {
        universe_id: universeId,
        scope: 'universe',
        name: name.trim() || 'Galactic Standard',
        epoch_name: epochName.trim(),
        epoch_year: existingCalendar?.epoch_year || 0,
        months: JSON.stringify(months),
        days_per_year: totalDays,
        solar_day_hours: 24,
      };
      let calendar;
      if (existingCalendar?.id) {
        calendar = await base44.entities.Calendar.update(existingCalendar.id, payload);
      } else {
        calendar = await base44.entities.Calendar.create(payload);
      }
      await refreshPaces();
      if (onCreated) onCreated(calendar);
      if (onClose) onClose();
    } catch (err) {
      console.error(err);
    }
    setSaving(false);
  };

  const totalDays = months.reduce((s, m) => s + m.days, 0);

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/70" />
      <div className="relative z-10 flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border shadow-2xl"
        style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}>
        {/* Header */}
        <div className="flex items-center justify-between border-b px-6 py-4"
          style={{ borderColor: 'hsl(var(--border))', background: 'linear-gradient(135deg, hsl(263 70% 15%), hsl(220 70% 10%))' }}>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl" style={{ background: 'hsl(var(--primary))' }}>
              <Star className="h-5 w-5" style={{ color: 'hsl(var(--primary-foreground))' }} />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white">{existingCalendar ? 'Edit' : 'Create'} Star-date Calendar</h2>
              <p className="text-xs text-white/60">Define the intergalactic standard for charting time across your universe</p>
            </div>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose} className="text-white/60 hover:text-white">
            <X className="h-5 w-5" />
          </Button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-6">
          {/* Basic Config */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Calendar Name</Label>
              <Input value={name} onChange={e => setName(e.target.value)} className="mt-1" placeholder="Galactic Standard" />
            </div>
            <div>
              <Label>Epoch Label</Label>
              <Input value={epochName} onChange={e => setEpochName(e.target.value)} className="mt-1" placeholder="AE, BFC, etc." />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Days Per Year</Label>
              <NumberBox aria-label="Days per year" min={Math.max(10, monthCount)} max={100000} step={1} value={daysPerYear} onChange={n => reshape(monthCount, Math.round(n))} className="mt-1" />
            </div>
            <div>
              <Label>Number of Months</Label>
              <NumberBox aria-label="Number of months" min={2} max={30} step={1} value={monthCount} onChange={n => reshape(Math.round(n), daysPerYear)} className="mt-1" />
            </div>
          </div>

          {/* Month Editor */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <Label className="flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5" /> Star-date Months
              </Label>
              <Button variant="outline" size="sm" onClick={regenerateMonths} className="gap-1">
                <RotateCcw className="h-3 w-3" /> Regenerate Names
              </Button>
            </div>
            <div className="max-h-56 space-y-1.5 overflow-y-auto rounded-lg border p-2" style={{ borderColor: 'hsl(var(--border))' }}>
              {months.map((m, i) => (
                <div key={i} className="flex items-center gap-2">
                  <span className="w-6 text-xs text-right tabular-nums" style={{ color: 'hsl(var(--muted-foreground))' }}>{i + 1}</span>
                  <Input value={m.name} onChange={e => handleMonthNameChange(i, e.target.value)} className="flex-1 h-8 text-sm" />
                  <Input type="number" min="1" value={m.days} onChange={e => handleMonthDaysChange(i, e.target.value)} className="w-16 h-8 text-sm text-center" />
                  <span className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>days</span>
                </div>
              ))}
            </div>
            <p className="mt-1.5 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
              Total: {formatNumber(totalDays)} days per year {totalDays !== daysPerYear && <span>(the months you set decide the length of the year)</span>}
            </p>
          </div>

          {/* Info Box */}
          <div className="rounded-lg border p-3 text-xs" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--muted))', color: 'hsl(var(--muted-foreground))' }}>
            <p className="font-medium mb-1" style={{ color: 'hsl(var(--foreground))' }}>How Star-dates Work</p>
            <p>The Star-date is your universe's universal time standard. All timeline events are stored as Star-dates. Each planet with a calendar will also display its local planetary date alongside the Star-date.</p>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t px-6 py-4" style={{ borderColor: 'hsl(var(--border))' }}>
          <Button variant="outline" size="sm" onClick={() => setShowEraManager(true)} className="gap-2">
            <Clock className="h-4 w-4" /> Manage Eras
          </Button>
          <div className="flex gap-2">
            <Button variant="outline" onClick={onClose}>Skip for Now</Button>
            <Button onClick={handleSave} disabled={saving || !name.trim()} className="gap-2">
              <Star className="h-4 w-4" /> {saving ? 'Saving...' : (existingCalendar ? 'Save Changes' : 'Create Star-date Calendar')}
            </Button>
          </div>
        </div>
      </div>

      {showEraManager && (
        <EraManager
          universeId={universeId}
          eras={eras}
          onClose={() => setShowEraManager(false)}
          onUpdate={() => {
            base44.entities.Era.filter({ universe_id: universeId }).then(setEras).catch(() => {});
          }}
        />
      )}
    </div>
  );
}