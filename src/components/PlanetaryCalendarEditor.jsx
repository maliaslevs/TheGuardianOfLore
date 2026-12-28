import React, { useState, useEffect } from 'react';
import { Globe2, Sparkles, X, RotateCcw, Calculator, Sun, Clock, Star, CloudSun, AlertTriangle, Plus, Trash2 } from 'lucide-react';
import ConfirmDialog from '@/components/ConfirmDialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { base44 } from '@/api/base44Client';
import { refreshPaces } from '@/lib/worldTimeStore';
import { calculateSolarDay, calculateDaysPerYear, describeTilt, generateMonths, hasSeasons, redistributeMonths, resizeMonths, stardateToDate, formatStarDate } from '@/lib/planetaryCalendar';
import EraManager from '@/components/EraManager';
import NumberBox from '@/components/NumberBox';
import { formatNumber, formatDecimal } from '@/lib/formatNumber';
import { getCurrentStardate } from '@/lib/universalStardate';
import { getStarCalendar } from '@/lib/calendars';
import { LOOKS, LOOK_LIST, guessLook } from '@/lib/seasons';

export default function PlanetaryCalendarEditor({ worldId, universeId, existingCalendar, onClose, onSaved }) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [siderealDay, setSiderealDay] = useState(existingCalendar?.sidereal_day_hours || 24);
  const [orbitalPeriod, setOrbitalPeriod] = useState(existingCalendar?.orbital_period_days || 366);
  const [axialTilt, setAxialTilt] = useState(existingCalendar?.axial_tilt_degrees ?? 23.5);
  const [planetRadius, setPlanetRadius] = useState(existingCalendar?.planet_radius_km || 6371);
  const [retrograde, setRetrograde] = useState(existingCalendar?.retrograde || false);
  const [calendarName, setCalendarName] = useState(existingCalendar?.name || '');
  const [epochName, setEpochName] = useState(existingCalendar?.epoch_name || '');
  const [monthCount, setMonthCount] = useState(() => {
    if (existingCalendar?.months) {
      try { return JSON.parse(existingCalendar.months).length; } catch {}
    }
    return 8;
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
  const [epochStardate, setEpochStardate] = useState(existingCalendar?.epoch_stardate ?? 0);
  const [universe, setUniverse] = useState(null);
  const [starCalendar, setStarCalendar] = useState(null);
  const [seasons, setSeasons] = useState(() => {
    if (existingCalendar?.seasons) {
      try { const p = JSON.parse(existingCalendar.seasons); if (Array.isArray(p) && p.length) return p; } catch {}
    }
    return [
      { name: 'Spring', color: '#4ade80' },
      { name: 'Summer', color: '#fbbf24' },
      { name: 'Autumn', color: '#f97316' },
      { name: 'Winter', color: '#60a5fa' },
    ];
  });
  const [showOrbitFix, setShowOrbitFix] = useState(false);
  const seasonNames = hasSeasons(axialTilt) ? seasons.map(s => s.name) : null;
  const taken = React.useRef([]); // months taken off by a smaller number, in case it goes up again

  useEffect(() => {
    if (!universeId) return;
    base44.entities.Universe.get(universeId).then(setUniverse).catch(() => {});
    getStarCalendar(universeId).then(setStarCalendar).catch(() => {});
    base44.entities.Era.filter({ universe_id: universeId }).then(setEras).catch(() => {});
  }, [universeId]);

  // Computed values
  const solarDay = calculateSolarDay(siderealDay, orbitalPeriod, retrograde);
  const daysPerYear = calculateDaysPerYear(orbitalPeriod, retrograde);
  const equatorialSpeed = planetRadius && siderealDay ? (2 * Math.PI * planetRadius) / (siderealDay * 3600) : 0; // km/s

  // Auto-sync month days whenever the calculated days-per-year changes
  // (i.e. when orbital physics change). Preserves custom month names for
  // existing calendars; generates fresh months for new ones.
  // Skipped on open: re-spreading days there overwrote the month lengths the
  // user had saved, so the calendar never stayed as configured.
  const physicsDaysRef = React.useRef(daysPerYear);
  // The planet itself says how it turns and how big it is; the calendar only keeps a copy.
  useEffect(() => {
    if (!worldId) return undefined;
    let on = true;
    base44.entities.World.get(worldId).then((w) => {
      if (!on || !w) return;
      const day = w.sidereal_day_hours || siderealDay, orbit = w.orbital_period_days || orbitalPeriod, back = w.retrograde_rotation ?? retrograde;
      if (existingCalendar) physicsDaysRef.current = calculateDaysPerYear(orbit, back); // leave the saved months alone
      setSiderealDay(day); setOrbitalPeriod(orbit); setRetrograde(back);
      setPlanetRadius(w.planet_radius_km || planetRadius);
      if (w.axial_tilt_degrees || existingCalendar) setAxialTilt(w.axial_tilt_degrees ?? axialTilt);
    }).catch(() => {});
    return () => { on = false; };
  }, [worldId]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (daysPerYear <= 0) return;
    if (existingCalendar && physicsDaysRef.current === daysPerYear) return;
    physicsDaysRef.current = daysPerYear;
    setMonths(prev => {
      if (prev.length === 0) {
        return generateMonths(daysPerYear, monthCount, 'planetary', seasonNames);
      }
      return redistributeMonths(prev, daysPerYear);
    });
  }, [daysPerYear]); // eslint-disable-line react-hooks/exhaustive-deps

  const regenerateMonths = () => {
    setMonths(generateMonths(daysPerYear || 365, monthCount, 'planetary', seasonNames));
  };

  // The names already there stay; months are added or taken off at the end.
  const changeMonthCount = (count) => {
    setMonthCount(count);
    if (months.length > taken.current.length) taken.current = months;
    setMonths(resizeMonths(months, count, daysPerYear || 365, 'planetary', seasonNames, taken.current));
  };

  const handleMonthNameChange = (idx, newName) => {
    setMonths(prev => prev.map((m, i) => i === idx ? { ...m, name: newName } : m));
  };

  const handleMonthDaysChange = (idx, newDays) => {
    setMonths(prev => prev.map((m, i) => i === idx ? { ...m, days: Math.max(1, Number(newDays) || 1) } : m));
  };

  const handleSyncMonths = () => {
    setMonths(prev => redistributeMonths(prev, daysPerYear || 365)); // names and seasons stay
  };

  const handleMonthSeasonChange = (idx, season) => {
    setMonths(prev => prev.map((m, i) => i === idx ? { ...m, season } : m));
  };

  const handleSeasonNameChange = (idx, newName) => {
    const oldName = seasons[idx]?.name;
    setSeasons(prev => prev.map((s, i) => i === idx ? { ...s, name: newName } : s));
    if (oldName && oldName !== newName) {
      setMonths(prev => prev.map(m => m.season === oldName ? { ...m, season: newName } : m));
    }
  };

  const handleSeasonColorChange = (idx, color) => {
    setSeasons(prev => prev.map((s, i) => i === idx ? { ...s, color } : s));
  };

  // how it looks on the land, once the planet's clock is on; '' leaves it to its name
  const handleSeasonLookChange = (idx, look) => {
    setSeasons(prev => prev.map((s, i) => { if (i !== idx) return s; const { look: _, ...rest } = s; return look ? { ...rest, look } : rest; }));
  };

  const addSeason = () => {
    setSeasons(prev => [...prev, { name: `Season ${prev.length + 1}`, color: '#a78bfa' }]);
  };

  const removeSeason = (idx) => {
    const oldName = seasons[idx]?.name;
    setSeasons(prev => prev.filter((_, i) => i !== idx));
    if (oldName) {
      setMonths(prev => prev.map(m => m.season === oldName ? { ...m, season: '' } : m));
    }
  };

  const handleSave = async (applyFix = false, force = false) => {
    const totalDaysNow = months.reduce((s, m) => s + m.days, 0);
    if (!applyFix && !force && daysPerYear > 0 && totalDaysNow !== Math.round(daysPerYear)) {
      setShowOrbitFix(true);
      return;
    }
    setSaving(true);
    try {
      let orbitalPeriodToSave = orbitalPeriod;
      if (applyFix) {
        orbitalPeriodToSave = retrograde ? Math.max(1.1, totalDaysNow - 1) : totalDaysNow + 1;
        setOrbitalPeriod(orbitalPeriodToSave);
      }
      const solarDayToSave = calculateSolarDay(siderealDay, orbitalPeriodToSave, retrograde);
      const payload = {
        universe_id: universeId,
        world_id: worldId,
        scope: 'world',
        name: calendarName.trim() || 'Planetary Calendar',
        epoch_name: epochName.trim(),
        epoch_year: 0,
        epoch_stardate: Number(epochStardate) || 0,
        months: JSON.stringify(months),
        days_per_year: totalDaysNow,
        sidereal_day_hours: siderealDay,
        orbital_period_days: orbitalPeriodToSave,
        axial_tilt_degrees: axialTilt,
        planet_radius_km: planetRadius,
        retrograde,
        solar_day_hours: solarDayToSave,
        seasons: JSON.stringify(seasons),
      };

      // Also save orbital properties to the World entity
      await base44.entities.World.update(worldId, {
        sidereal_day_hours: siderealDay,
        orbital_period_days: orbitalPeriodToSave,
        axial_tilt_degrees: axialTilt,
        planet_radius_km: planetRadius,
        retrograde_rotation: retrograde,
      });

      let saved;
      if (existingCalendar?.id) {
        saved = await base44.entities.Calendar.update(existingCalendar.id, payload);
      } else {
        saved = await base44.entities.Calendar.create(payload);
      }
      await refreshPaces();
      setShowOrbitFix(false);
      if (onSaved) onSaved(saved);
      if (onClose) onClose();
    } catch (err) {
      console.error(err);
    }
    setSaving(false);
  };

  const totalDays = months.reduce((s, m) => s + m.days, 0);

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/70" onClick={onClose} />
      <div className="relative z-10 flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border shadow-2xl"
        style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}>

        {/* Header */}
        <div className="flex items-center justify-between border-b px-6 py-4"
          style={{ borderColor: 'hsl(var(--border))', background: 'linear-gradient(135deg, hsl(200 70% 15%), hsl(160 70% 10%))' }}>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl" style={{ background: 'hsl(var(--primary))' }}>
              <Globe2 className="h-5 w-5" style={{ color: 'hsl(var(--primary-foreground))' }} />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white">{existingCalendar ? 'Edit' : 'Create'} Planetary Calendar</h2>
              <p className="text-xs text-white/60">Derived from orbital physics — scientifically accurate day & year lengths</p>
            </div>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose} className="text-white/60 hover:text-white">
            <X className="h-5 w-5" />
          </Button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-6">
          {/* Orbital Properties */}
          <section>
            <h3 className="mb-3 flex items-center gap-1.5 text-sm font-bold" style={{ color: 'hsl(var(--foreground))' }}>
              <Sun className="h-4 w-4" /> Orbital Properties
            </h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Sidereal Day (hours)</Label>
                <Input type="number" step="0.001" min="0.1" value={siderealDay} onChange={e => setSiderealDay(Number(e.target.value) || 0)} className="mt-1" />
                <p className="mt-0.5 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>One full rotation relative to stars</p>
              </div>
              <div>
                <Label>Orbital Period (sidereal days)</Label>
                <Input type="number" step="0.001" min="1.1" value={orbitalPeriod} onChange={e => setOrbitalPeriod(Number(e.target.value) || 0)} className="mt-1" />
                <p className="mt-0.5 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>How long its year is. How fast it moves in the universe view is Orbit Speed, in the planet's Orbit settings.</p>
              </div>
              <div>
                <Label>Axial Tilt (degrees)</Label>
                <Input type="number" step="0.1" min="0" max="180" value={axialTilt} onChange={e => setAxialTilt(Number(e.target.value) || 0)} className="mt-1" />
                <p className="mt-0.5 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>{describeTilt(axialTilt)}</p>
              </div>
              <div>
                <Label>Planet Radius (km)</Label>
                <Input type="number" step="1" min="100" value={planetRadius} onChange={e => setPlanetRadius(Number(e.target.value) || 0)} className="mt-1" />
                <p className="mt-0.5 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>Also sets the scale of its maps</p>
              </div>
            </div>
            <div className="mt-3 flex items-center gap-3">
              <button
                onClick={() => setRetrograde(!retrograde)}
                className="relative h-6 w-11 shrink-0 rounded-full transition-colors"
                style={{ background: retrograde ? 'hsl(var(--primary))' : 'hsl(var(--muted))' }}
              >
                <span className="absolute top-0.5 h-5 w-5 rounded-full bg-white transition-transform"
                  style={{ left: retrograde ? '22px' : '2px' }} />
              </button>
              <div>
                <Label className="cursor-pointer" onClick={() => setRetrograde(!retrograde)}>Retrograde Rotation</Label>
                <p className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>Rotation opposite to orbital direction (e.g. Venus)</p>
              </div>
            </div>
          </section>

          {/* Calculated Results */}
          <section className="rounded-xl border p-4" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--muted))' }}>
            <h3 className="mb-3 flex items-center gap-1.5 text-sm font-bold" style={{ color: 'hsl(var(--foreground))' }}>
              <Calculator className="h-4 w-4" /> Calculated Values
            </h3>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-lg p-2" style={{ background: 'hsl(var(--card))' }}>
                <p className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>Solar Day</p>
                <p className="text-sm font-bold tabular-nums" style={{ color: 'hsl(var(--foreground))' }}>{solarDay > 0 ? `${formatDecimal(solarDay, 3)}h` : '—'}</p>
              </div>
              <div className="rounded-lg p-2" style={{ background: 'hsl(var(--card))' }}>
                <p className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>Days / Year</p>
                <p className="text-sm font-bold tabular-nums" style={{ color: 'hsl(var(--foreground))' }}>{daysPerYear > 0 ? formatDecimal(daysPerYear, 2) : '—'}</p>
              </div>
              <div className="rounded-lg p-2" style={{ background: 'hsl(var(--card))' }}>
                <p className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>Year Length</p>
                <p className="text-sm font-bold tabular-nums" style={{ color: 'hsl(var(--foreground))' }}>{solarDay > 0 ? `${formatDecimal(daysPerYear * solarDay / 24, 1)}d` : '—'}</p>
              </div>
              <div className="rounded-lg p-2" style={{ background: 'hsl(var(--card))' }}>
                <p className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>Eq. Speed</p>
                <p className="text-sm font-bold tabular-nums" style={{ color: 'hsl(var(--foreground))' }}>{equatorialSpeed > 0 ? `${formatDecimal(equatorialSpeed, 2)} km/s` : '—'}</p>
              </div>
            </div>
            <p className="mt-2 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
              Solar day = (T × S) / (T {retrograde ? '+' : '−'} 1) where T = orbital period in sidereal days, S = sidereal day in hours.
              {' '}Days per year = T {retrograde ? '+' : '−'} 1 (solar days per orbit).
            </p>
          </section>

          {/* Calendar Config */}
          <section>
            <h3 className="mb-3 text-sm font-bold" style={{ color: 'hsl(var(--foreground))' }}>Calendar Configuration</h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Calendar Name</Label>
                <Input value={calendarName} onChange={e => setCalendarName(e.target.value)} className="mt-1" placeholder="e.g. Aetheris Reckoning" />
              </div>
              <div>
                <Label>Epoch Label</Label>
                <Input value={epochName} onChange={e => setEpochName(e.target.value)} className="mt-1" placeholder="e.g. AF (After Founding)" />
              </div>
            </div>
            <div className="mt-3">
              <Label>Number of Months</Label>
              <NumberBox aria-label="Number of months" min={2} max={30} step={1} value={monthCount} onChange={n => changeMonthCount(Math.round(n))} className="mt-1" />
              <p className="mt-0.5 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>Months are added or taken off at the end, and the days shared out again. The names stay.</p>
            </div>
          </section>

          {/* Stardate Anchor */}
          <section className="rounded-xl border p-4" style={{ borderColor: 'hsl(var(--primary))', background: 'hsl(var(--primary) / 0.05)' }}>
            <h3 className="mb-2 flex items-center gap-1.5 text-sm font-bold" style={{ color: 'hsl(var(--foreground))' }}>
              <Star className="h-4 w-4" style={{ color: 'hsl(var(--primary))' }} /> Stardate Anchor
            </h3>
            <p className="mb-3 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
              The universal stardate at which this calendar's Year 0, Month 1, Day 1 begins.
              This anchors the planetary timeline to the universal timeline.
            </p>
            <div className="flex items-center gap-2">
              <Input type="number" step="0.01" value={epochStardate} onChange={e => setEpochStardate(Number(e.target.value) || 0)} className="tabular-nums" placeholder="0" />
              <Button variant="outline" size="sm" onClick={() => setEpochStardate(Number(getCurrentStardate(universe).toFixed(2)))} className="shrink-0 whitespace-nowrap">
                Use Current
              </Button>
            </div>
            {starCalendar && (() => {
              const anchorDate = stardateToDate(Number(epochStardate) || 0, starCalendar);
              return (
                <p className="mt-2 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
                  ≈ Star-date: {formatStarDate(anchorDate.year, anchorDate.month, anchorDate.day, starCalendar)}
                </p>
              );
            })()}
          </section>

          {/* Seasons */}
          <section>
            <div className="mb-2 flex items-center justify-between">
              <Label className="flex items-center gap-1.5">
                <CloudSun className="h-3.5 w-3.5" /> Seasons
              </Label>
              <Button variant="outline" size="sm" onClick={addSeason} className="gap-1">
                <Plus className="h-3 w-3" /> Add Season
              </Button>
            </div>
            <p className="mb-2 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
              Define your world's seasons, then assign each month to a season below. “On the land” is what a season does to the 3D map and the view from windows while the planet's clock is on.
            </p>
            <div className="space-y-1.5">
              {seasons.map((s, i) => (
                <div key={i} className="flex items-center gap-2">
                  <input type="color" value={s.color} onChange={e => handleSeasonColorChange(i, e.target.value)}
                    className="h-8 w-10 shrink-0 cursor-pointer rounded border p-0" style={{ borderColor: 'hsl(var(--border))', background: 'transparent' }} />
                  <Input value={s.name} onChange={e => handleSeasonNameChange(i, e.target.value)} aria-label={`Name of season ${i + 1}`} className="flex-1 h-8 min-w-0 text-sm" />
                  <select value={s.look && LOOKS[s.look] ? s.look : ''} onChange={e => handleSeasonLookChange(i, e.target.value)} aria-label={`${s.name} on the land`} title="On the land"
                    className="h-8 w-52 shrink rounded-md border px-1 text-xs" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--background))', color: 'hsl(var(--foreground))' }}>
                    <option value="">Automatic: {LOOKS[guessLook(s.name, i, seasons.length)].name.split(':')[0].toLowerCase()}</option>
                    {LOOK_LIST.map(([k, label]) => <option key={k} value={k}>{label}</option>)}
                  </select>
                  <button onClick={() => removeSeason(i)} className="rounded-md p-1.5 hover:bg-[hsl(var(--muted))]" title="Remove season">
                    <X className="h-3.5 w-3.5" style={{ color: 'hsl(var(--destructive))' }} />
                  </button>
                </div>
              ))}
              {seasons.length === 0 && (
                <p className="text-xs italic" style={{ color: 'hsl(var(--muted-foreground))' }}>No seasons defined — months will have no season assignment.</p>
              )}
            </div>
          </section>

          {/* Month Editor */}
          <section>
            <div className="mb-2 flex items-center justify-between">
              <Label className="flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5" /> Planetary Months
              </Label>
              <Button variant="outline" size="sm" onClick={regenerateMonths} className="gap-1">
                <RotateCcw className="h-3 w-3" /> New names
              </Button>
            </div>
            <div className="space-y-1.5 rounded-lg border p-2" style={{ borderColor: 'hsl(var(--border))' }}>
              {months.map((m, i) => (
                <div key={i} className="flex items-center gap-2">
                  <span className="w-6 text-xs text-right tabular-nums" style={{ color: 'hsl(var(--muted-foreground))' }}>{i + 1}</span>
                  <Input value={m.name} onChange={e => handleMonthNameChange(i, e.target.value)} className="flex-1 h-8 text-sm" />
                  <Input type="number" min="1" value={m.days} onChange={e => handleMonthDaysChange(i, e.target.value)} className="w-16 h-8 text-sm text-center" />
                  <span className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>days</span>
                  <select value={m.season || ''} onChange={e => handleMonthSeasonChange(i, e.target.value)}
                    className="h-8 rounded-md border px-1 text-xs"
                    style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--background))', color: 'hsl(var(--foreground))' }}>
                    <option value="">—</option>
                    {seasons.map((s, si) => <option key={si} value={s.name}>{s.name}</option>)}
                  </select>
                </div>
              ))}
            </div>
            <div className="mt-1.5 flex items-center justify-between text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
              <span>Total: {formatNumber(totalDays)} days {totalDays !== Math.round(daysPerYear) && <span className="text-amber-500">— expected {formatNumber(Math.round(daysPerYear))}</span>}</span>
              {totalDays !== Math.round(daysPerYear) && (
                <button onClick={handleSyncMonths} className="font-medium underline" style={{ color: 'hsl(var(--primary))' }}>Sync to {formatNumber(Math.round(daysPerYear))}</button>
              )}
            </div>
          </section>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t px-6 py-4" style={{ borderColor: 'hsl(var(--border))' }}>
          <Button variant="outline" size="sm" onClick={() => setShowEraManager(true)} className="gap-2">
            <Clock className="h-4 w-4" /> Manage Eras
          </Button>
          <div className="flex gap-2">
            {existingCalendar && (
              <Button variant="outline" onClick={() => setConfirmDelete(true)} className="gap-2" style={{ color: 'hsl(var(--destructive))' }}>
                <Trash2 className="h-4 w-4" /> Delete
              </Button>
            )}
            <Button variant="outline" onClick={onClose}>Cancel</Button>
            <Button onClick={() => handleSave()} disabled={saving || months.length === 0} className="gap-2">
              <Globe2 className="h-4 w-4" /> {saving ? 'Saving...' : (existingCalendar ? 'Save Calendar' : 'Create Calendar')}
            </Button>
          </div>
        </div>
      </div>

      {confirmDelete && (
        <ConfirmDialog title="Delete this calendar?"
          message="The planet's calendar is removed. Timeline events keep their stardates. This cannot be undone."
          onCancel={() => setConfirmDelete(false)}
          onConfirm={async () => { await base44.entities.Calendar.delete(existingCalendar.id); setConfirmDelete(false); onSaved?.(null); }} />
      )}

      {showOrbitFix && (() => {
        const totalDaysNow = months.reduce((s, m) => s + m.days, 0);
        const expected = Math.round(daysPerYear);
        const fixedOrbital = retrograde ? Math.max(1.1, totalDaysNow - 1) : totalDaysNow + 1;
        return (
          <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black/70" onClick={() => setShowOrbitFix(false)} />
            <div className="relative z-10 w-full max-w-md rounded-2xl border p-6 shadow-2xl" style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}>
              <div className="mb-3 flex items-center gap-2">
                <AlertTriangle className="h-5 w-5" style={{ color: '#fbbf24' }} />
                <h3 className="text-lg font-bold" style={{ color: 'hsl(var(--foreground))' }}>Calendar & Orbit Mismatch</h3>
              </div>
              <p className="mb-4 text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>
                Your calendar has <span className="font-semibold" style={{ color: 'hsl(var(--foreground))' }}>{formatNumber(totalDaysNow)} days</span>,
                but the orbital pattern produces <span className="font-semibold" style={{ color: 'hsl(var(--foreground))' }}>{formatNumber(expected)} days</span>.
                Autocorrect the orbital period to <span className="font-semibold" style={{ color: 'hsl(var(--foreground))' }}>{formatDecimal(fixedOrbital, 2)} sidereal days</span> so the planet's orbit matches your calendar?
              </p>
              <div className="flex flex-wrap justify-end gap-2">
                <Button variant="ghost" onClick={() => setShowOrbitFix(false)}>Cancel</Button>
                <Button variant="outline" onClick={() => handleSave(false, true)}>Save Anyway</Button>
                <Button onClick={() => handleSave(true, false)} className="gap-2">
                  <RotateCcw className="h-4 w-4" /> Autocorrect & Save
                </Button>
              </div>
            </div>
          </div>
        );
      })()}

      {showEraManager && (
        <EraManager
          universeId={universeId}
          worldId={worldId}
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