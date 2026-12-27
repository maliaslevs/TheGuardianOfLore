import React from 'react';
import { Link } from 'react-router-dom';
import { Search } from 'lucide-react';
import { Input } from '@/components/ui/input';
import AppRail, { RailHeading, RailLink } from '@/components/AppRail';
import BackLink from '@/components/BackLink';
import LoadingTale from '@/components/LoadingTale';
import { SECTIONS } from '@/components/universe/sections';

const muted = { color: 'hsl(var(--muted-foreground))' };

// A page of a universe's own library, laid out like its planets' pages. `lib` is
// what UniverseLibrary knows (the universe, its planets, the planet chosen);
// `count` says how many things are listed ("12 boards"), `counts` how many each
// planet has ({ [planet id, or 'none']: number }, or null when not known),
// `rail` is the section's own list for the left column, `tools` its buttons, and
// `where` replaces the words saying which planets are listed.
export default function UniverseFrame({ lib, count, counts = null, rail = null, tools = null, where: other = '', tight = false, scroll = {}, children }) {
  const { universe, planet, planetName, habitable } = lib;
  const at = SECTIONS.find((s) => s.id === lib.section);
  const where = other || (planet === 'none' ? 'not on any planet' : planet ? `on ${planetName(planet)}` : `everything in ${universe.name}, from every planet`);
  const own = at.own && habitable.some((w) => w.id === planet) ? at.own(planet) : '';
  return (
    <div className="flex h-screen" style={{ background: 'var(--bg-gradient, hsl(var(--background)))' }}>
      <AppRail footer={SECTIONS.map((s) => <RailLink key={s.id} icon={s.icon} label={s.title} to={lib.to(s.id)} active={s.id === lib.section} replace />)}>
        <BackLink fallback={`/universe/${universe.id}/home`} fallbackLabel={universe.name} />
        <h2 className="mb-4 mt-1 font-bold" style={{ color: 'hsl(var(--foreground))' }}>{at.title}</h2>
        <PlanetFilter lib={lib} counts={counts} />
        {own && <Link to={own} className="-mt-3 mb-5 block truncate text-xs hover:underline" style={{ color: 'hsl(var(--primary))' }}>Open {planetName(planet)}’s {at.title} →</Link>}
        {rail}
      </AppRail>

      <main {...scroll} className={`ml-60 flex-1 overflow-y-auto ${tight ? 'p-6' : ''}`}>
        <div className={`mx-auto max-w-6xl ${tight ? '' : 'p-8'}`}>
          <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className={`whitespace-nowrap font-bold ${tight ? 'text-2xl' : 'text-3xl'}`} style={{ color: 'hsl(var(--foreground))' }}>{at.title}</h1>
              <p className="text-sm" style={muted}>{count ? `${count} · ${where}` : `${where[0].toUpperCase()}${where.slice(1)}`}</p>
            </div>
            {tools && <div className="flex flex-wrap items-center gap-2">{tools}</div>}
          </header>
          {children}
        </div>
      </main>
    </div>
  );
}

// Which planet to look at: the ones you can live on, and any other with something here.
function PlanetFilter({ lib, counts }) {
  const { worlds, habitable, planet, setPlanet } = lib;
  const n = (id) => (counts ? ` (${counts[id] || 0})` : '');
  const list = worlds.filter((w) => counts?.[w.id] || w.id === planet || habitable.includes(w));
  return (
    <label className="mb-5 block">
      <RailHeading>Planet</RailHeading>
      <select value={planet} onChange={(e) => setPlanet(e.target.value)} className="w-full rounded-lg border px-3 py-2 text-sm"
        style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--card))', color: 'hsl(var(--foreground))' }}>
        <option value="">All planets</option>
        {list.map((w) => <option key={w.id} value={w.id}>{w.name}{n(w.id)}</option>)}
        {(!counts || counts.none || planet === 'none') && <option value="none">Not on any planet{n('none')}</option>}
      </select>
    </label>
  );
}

// The search box beside a section's buttons.
export const FrameSearch = ({ value, onChange, placeholder }) => (
  <div className="relative">
    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 opacity-40" />
    <Input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="w-56 pl-9" />
  </div>
);

export const FrameLoading = () => (
  <div className="flex justify-center py-24"><LoadingTale /></div>
);

// Shown when a section has nothing to list.
export const FrameEmpty = ({ icon: Icon, children }) => (
  <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed py-24 text-center" style={{ borderColor: 'hsl(var(--border))' }}>
    <Icon className="mb-4 h-12 w-12 opacity-20" />
    <div className="max-w-md px-4 text-sm" style={muted}>{children}</div>
  </div>
);
