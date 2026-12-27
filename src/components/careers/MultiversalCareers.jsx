import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Loader2, Plus, X, Briefcase, ChevronDown, ChevronRight, Trash2 } from 'lucide-react';
import ConfirmDialog from '@/components/ConfirmDialog';
import MultiversalCareerCard from '@/components/careers/MultiversalCareerCard';
import { base44 } from '@/api/base44Client';
import CareerEditor from '@/components/careers/CareerEditor';
import CareerCard, { CareerAction, CareerSection } from '@/components/careers/CareerCard';
import PlanetChips from '@/components/universe/PlanetChips';
import { formatAmount, currencyLabel } from '@/lib/tradePrices';
import PlanetSelect from '@/components/careers/PlanetSelect';
import { fetchAll, addDefaultCareers, careerText, kindLabel, norm, parseList, sortGroups, DEFAULT_CAREER_COUNT } from '@/lib/careers';

const muted = { color: 'hsl(var(--muted-foreground))' };
const fg = { color: 'hsl(var(--foreground))' };
const chip = (on) => (on
  ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }
  : { background: 'hsl(var(--muted))', color: 'hsl(var(--muted-foreground))' });
const field = { borderColor: 'hsl(var(--border))', background: 'hsl(var(--card))', color: 'hsl(var(--foreground))' };
const NOWHERE = { id: '', universe_id: '', name: '' };
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

// The Library's Economy › Careers: every planet's careers, sorted by category
// (job group), each opening the same editor as the planet's Resource Bank.
// Also the careers that belong to no planet or universe (world_id '').
// With `lib` (see UniverseLibrary) it's one universe's, laid out like a planet's
// Careers, and the planet is the one chosen in the left column.
export default function MultiversalCareers({ universes, worlds, universeId = '', lib = null }) {
  const navigate = useNavigate();
  const [careers, setCareers] = useState([]);
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [kind, setKind] = useState('all');
  const [ownPlanet, setPlanetFilter] = useState('');
  const planetFilter = lib ? lib.planet : ownPlanet;
  const [cat, setCat] = useState('all');
  const [editing, setEditing] = useState(null); // { career, world, cards, goods }
  const [seeding, setSeeding] = useState('');
  const [currencies, setCurrencies] = useState([]);
  const [expanded, setExpanded] = useState('');
  const [collapsed, setCollapsed] = useState({});
  const [removing, setRemoving] = useState(null); // { name, copies, universe }
  const [loadError, setLoadError] = useState('');

  const load = async () => {
    // careers of no universe are listed whichever universe is chosen
    const where = universeId ? { universe_id: { $in: [universeId, ''] } } : null;
    let c, g;
    try {
      [c, g] = await Promise.all([fetchAll(base44.entities.Career, where, 'name'), fetchAll(base44.entities.CareerGroup, where, 'sort_order')]);
      setLoadError('');
    } catch (e) {
      console.error(e);
      setLoadError('The careers could not be loaded. Reload the page to try again; nothing was deleted.');
      return;
    }
    setCareers(c); setGroups(g);
    base44.entities.TradeGood.filter({ category: 'currency' }).then(setCurrencies).catch(() => {});
  };
  useEffect(() => { setLoading(true); setPlanetFilter(''); load().finally(() => setLoading(false)); }, [universeId]); // eslint-disable-line

  const planets = useMemo(() => worlds
    .filter((w) => !w.is_pocket_universe && (!universeId || w.universe_id === universeId) && w.enable_economy !== false)
    .sort((a, b) => (a.name || '').localeCompare(b.name || '')), [worlds, universeId]);

  const s = norm(q);
  const groupName = (id) => groups.find((g) => g.id === id)?.name || '';
  const visible = useMemo(() => careers.filter((c) => !c.hidden
    && (kind === 'all' || c.kind === kind)
    && (!s || careerText(c, groupName(c.group_id)).includes(s))), [careers, groups, s, kind]); // eslint-disable-line

  // Careers by category (job group name), across the planets in view: one card
  // per career name in each universe, naming every planet it is on.
  const onPlanet = (c, wid) => c.world_id === wid || parseList(c.planet_ids).includes(wid);
  const loose = (c) => !c.world_id && !parseList(c.planet_ids).length;
  const inScope = useMemo(() => visible.filter((c) => (planetFilter === 'none' ? loose(c) : planetFilter ? onPlanet(c, planetFilter) : loose(c) || planets.some((w) => onPlanet(c, w.id)))), [visible, planets, planetFilter]); // eslint-disable-line
  const categories = useMemo(() => {
    const order = {};
    groups.forEach((g) => { const k = norm(g.name); order[k] = Math.min(order[k] ?? 1e9, g.sort_order ?? 0); });
    const map = new Map();
    for (const c of inScope) {
      const g = groups.find((x) => x.id === c.group_id);
      const key = g ? norm(g.name) : '';
      if (!map.has(key)) map.set(key, { key, name: g?.name || 'Ungrouped', icon: g?.icon || '', byName: new Map() });
      const cat = map.get(key);
      const nk = `${c.universe_id}:${norm(c.name)}`;
      if (!cat.byName.has(nk)) cat.byName.set(nk, { key: nk, first: c, copies: [] });
      cat.byName.get(nk).copies.push(c);
    }
    return [...map.values()]
      .map((cat) => ({ ...cat, items: [...cat.byName.values()].sort((a, b) => a.first.name.localeCompare(b.first.name)) }))
      .sort((a, b) => (a.key === '' ? 1 : b.key === '' ? -1 : (order[a.key] ?? 1e9) - (order[b.key] ?? 1e9) || a.name.localeCompare(b.name)));
  }, [inScope, groups]);
  const total = categories.reduce((n, c) => n + c.items.length, 0);
  const stocked = useMemo(() => new Set(careers.map((c) => c.world_id)), [careers]);
  const picked = planets.find((w) => w.id === planetFilter);
  const canSeed = picked && !stocked.has(picked.id) && !loadError;
  const planetLabel = (wid) => worlds.find((w) => w.id === wid)?.name || 'Unknown planet';
  const uniName = (uid) => universes.find((u) => u.id === uid)?.name || '';

  const startEdit = async (career, copies = [career]) => {
    if (!career.world_id) { setEditing({ career, copies, world: NOWHERE, cards: [], goods: currencies }); return; }
    const world = worlds.find((w) => w.id === career.world_id);
    if (!world) return;
    const [cards, goods] = await Promise.all([
      base44.entities.LoreEntry.filter({ world_id: world.id }).catch(() => []),
      base44.entities.TradeGood.filter({ universe_id: world.universe_id }).catch(() => []),
    ]);
    setEditing({ career, copies, world, cards, goods: goods.filter((g) => !g.world_id || g.world_id === world.id) });
  };

  // a new career starts on the planet being looked at, or on none
  const startAdd = async () => {
    if (!picked) { setEditing({ career: null, world: NOWHERE, cards: [], goods: currencies }); return; }
    const [cards, goods] = await Promise.all([
      base44.entities.LoreEntry.filter({ world_id: picked.id }).catch(() => []),
      base44.entities.TradeGood.filter({ universe_id: picked.universe_id }).catch(() => []),
    ]);
    setEditing({ career: null, world: picked, cards, goods: goods.filter((g) => !g.world_id || g.world_id === picked.id) });
  };

  const seed = async (w) => {
    setSeeding(w.id);
    try {
      await addDefaultCareers(w, { groups: groups.filter((g) => g.world_id === w.id), careers: careers.filter((c) => c.world_id === w.id) });
      await base44.entities.World.update(w.id, { careers_seeded: true });
      await load();
    } catch (e) { console.error(e); setLoadError(`The careers could not be added to ${w.name}. Reload and try again.`); }
    setSeeding('');
  };

  if (loading) {
    return <div className="flex items-center justify-center py-20"><Loader2 className="h-6 w-6 animate-spin" style={muted} /><span className="ml-2 text-sm" style={muted}>Loading careers…</span></div>;
  }

  const planetsOf = (copies) => {
    const ids = [...new Set(copies.flatMap((x) => [x.world_id, ...parseList(x.planet_ids)]))].filter((wid) => planets.some((p) => p.id === wid));
    return ids.map((wid) => ({ id: wid, name: planetLabel(wid), own: copies.find((x) => x.world_id === wid) || null }));
  };
  const dialogs = (
    <>
      {removing && (
        <ConfirmDialog title="Remove career?"
          message={`“${removing.name}” will be removed from ${removing.copies.length === 1 ? (removing.copies[0].world_id ? planetLabel(removing.copies[0].world_id) : 'the Library') : `all ${removing.copies.length} planets that have their own copy`}${removing.universe ? ` in ${removing.universe}` : ''}. To keep it out of sight instead, edit it and tick Hide.`}
          confirmLabel="Remove"
          onCancel={() => setRemoving(null)}
          onConfirm={async () => {
            const r = removing; setRemoving(null);
            for (const x of r.copies) await base44.entities.Career.delete(x.id).catch((e) => console.error(e));
            load();
          }} />
      )}

      {editing && (
        <CareerEditor
          key={editing.career?.id || 'new'}
          career={editing.career}
          world={editing.world}
          allowNone
          groups={sortGroups(groups.filter((g) => (g.world_id || '') === editing.world.id))}
          allGroups={editing.world.id ? groups.filter((g) => !g.world_id || g.universe_id === editing.world.universe_id) : groups}
          planets={worlds.filter((w) => !w.is_pocket_universe && (!editing.world.id || w.universe_id === editing.world.universe_id))
            .map((w) => (!editing.world.id && universes.length > 1 ? { ...w, name: `${w.name} (${uniName(w.universe_id)})` } : w))}
          nextOrder={editing.career ? 0 : careers.reduce((m, c) => ((c.world_id || '') === editing.world.id ? Math.max(m, c.sort_order ?? 0) : m), -1) + 1}
          cards={editing.cards}
          goods={editing.goods}
          onClose={() => setEditing(null)}
          onSaved={async (data) => {
            // the same career on its other planets changes too (each keeps its own planet and group)
            const others = (editing.copies || []).filter((x) => x.id !== editing.career?.id);
            if (data && others.length) {
              const same = { ...data };
              ['universe_id', 'world_id', 'planet_ids', 'group_id'].forEach((k) => delete same[k]);
              await base44.entities.Career.bulkUpdate(others.map((x) => ({ id: x.id, ...same }))).catch((e) => console.error(e));
            }
            load();
          }}
        />
      )}
    </>
  );

  if (lib) {
    const pay = (c) => (c.wage_amount == null || c.wage_amount === '' ? '' : `${formatAmount(c.wage_amount)} ${currencyLabel(currencies.find((x) => x.id === c.wage_currency_id))}${c.wage_period ? ` ${c.wage_period}` : ''}`);
    const group = categories.some((c) => c.key === cat) ? cat : 'all'; // the planet chosen may not have it
    const sections = categories.filter((c) => group === 'all' || c.key === group);
    return (
      <div>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold" style={fg}>Careers</h2>
            <p className="text-sm" style={muted}>{plural(total, 'career')} in {plural(categories.length, 'job group')}{picked ? ` on ${picked.name}` : ''}. Open any career to change everything about it.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {canSeed && (
              <button onClick={() => seed(picked)} disabled={!!seeding} className="flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium disabled:opacity-50" style={field}>
                {seeding ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />} {seeding ? 'Adding…' : `Add the ${DEFAULT_CAREER_COUNT} built-in careers`}
              </button>
            )}
            <button onClick={startAdd} className="flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium" style={chip(true)}><Plus className="h-4 w-4" /> Add career</button>
          </div>
        </div>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2" style={muted} />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search careers, duties, skills…" className="w-72 rounded-lg border py-2 pl-9 pr-3 text-sm" style={field} />
          </div>
          <div className="flex flex-wrap gap-1">
            {['all', 'real', 'fictional'].map((k) => (
              <button key={k} onClick={() => setKind(k)} className="rounded-lg px-3 py-1.5 text-xs font-medium" style={chip(kind === k)}>{k === 'all' ? 'All kinds' : kindLabel(k)}</button>
            ))}
          </div>
        </div>
        <div className="mb-5 flex flex-wrap gap-1">
          <button onClick={() => setCat('all')} className="rounded-full px-3 py-1 text-xs font-medium" style={chip(group === 'all')}>All groups</button>
          {categories.map((c) => (
            <button key={c.key || 'none'} onClick={() => setCat(group === c.key ? 'all' : c.key)} className="rounded-full px-3 py-1 text-xs font-medium" style={chip(group === c.key)}>{c.icon ? `${c.icon} ` : ''}{c.name}</button>
          ))}
        </div>
        {loadError && <div className="mb-5 rounded-xl border p-3 text-sm" style={{ borderColor: 'hsl(var(--destructive))', color: 'hsl(var(--destructive))' }}>{loadError}</div>}
        {!sections.length ? (
          <div className="rounded-xl border border-dashed p-10 text-center" style={{ borderColor: 'hsl(var(--border))' }}>
            <Briefcase className="mx-auto mb-2 h-8 w-8" style={muted} />
            <p className="text-sm" style={muted}>{inScope.length || s ? 'No career matches. Try a shorter word or another filter.' : canSeed ? `No careers on ${picked.name} yet. Add the built-in ones, or one of your own, with the buttons above.` : 'No careers yet. Choose a planet on the left to add the built-in ones, or press Add career.'}</p>
          </div>
        ) : (
          <div className="space-y-8">
            {sections.map((c) => (
              <CareerSection key={c.key || 'none'} group={c} count={c.items.length}>
                {c.items.map(({ key, first, copies }) => {
                  const places = planetsOf(copies);
                  return (
                    <CareerCard key={key} career={first} pay={pay(first)} onOpen={() => startEdit(first, copies)}
                      note={planetFilter ? '' : places.length ? <PlanetChips places={places} className="mt-1" onOpen={(wid) => { const own = places.find((p) => p.id === wid)?.own; navigate(`/world/${wid}/economy?tab=careers${own ? `&career=${own.id}` : ''}`); }} /> : 'Not on any planet'}
                      actions={<CareerAction icon={Trash2} title="Remove career" danger onClick={() => setRemoving({ name: first.name, copies, universe: uniName(first.universe_id) })} />} />
                  );
                })}
              </CareerSection>
            ))}
          </div>
        )}
        {dialogs}
      </div>
    );
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative flex-1 sm:max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2" style={muted} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search careers, duties, skills…"
            className="w-full rounded-lg border py-2 pl-9 pr-3 text-sm" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--card))', ...fg }} />
        </div>
        <div className="flex items-center gap-1 sm:w-60">
          <div className="flex-1"><PlanetSelect id="careers-planet-filter" planets={planets} value={planetFilter} onChange={setPlanetFilter} placeholder="All planets"
            extra={[{ id: 'none', name: 'No planet or universe' }]} note={(p) => (stocked.has(p.id) ? '' : 'no careers yet')} /></div>
          {planetFilter && <button onClick={() => setPlanetFilter('')} title="Show all planets" className="rounded p-1 hover:bg-[hsl(var(--muted))]" style={muted}><X className="h-4 w-4" /></button>}
        </div>
        {canSeed && (
          <button onClick={() => seed(picked)} disabled={!!seeding} className="flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-medium disabled:opacity-50" style={chip(true)}>
            {seeding ? <Loader2 className="h-3 w-3 animate-spin" /> : <Plus className="h-3 w-3" />} {seeding ? 'Adding…' : `Add the ${DEFAULT_CAREER_COUNT} built-in careers`}
          </button>
        )}
        {['all', 'real', 'fictional'].map((k) => (
          <button key={k} onClick={() => setKind(k)} className="rounded-lg px-3 py-1.5 text-xs font-medium" style={chip(kind === k)}>
            {k === 'all' ? 'All kinds' : kindLabel(k)}
          </button>
        ))}
        <span className="text-xs" style={muted}>{plural(total, 'career')} in {`${categories.length} ${categories.length === 1 ? 'category' : 'categories'}`}{s ? ` match “${q}”` : ''}</span>
        <button onClick={startAdd} className="ml-auto flex items-center gap-1 rounded-lg px-3 py-2 text-sm font-medium" style={chip(true)}>
          <Plus className="h-4 w-4" /> Add career
        </button>
      </div>

      <div className="mb-5 flex flex-wrap gap-1">
        <button onClick={() => setCat('all')} className="rounded-full px-3 py-1 text-xs font-medium" style={chip(cat === 'all')}>All categories</button>
        {categories.map((c) => (
          <button key={c.key || 'none'} onClick={() => setCat(cat === c.key ? 'all' : c.key)} className="rounded-full px-3 py-1 text-xs font-medium" style={chip(cat === c.key)}>
            {c.icon ? `${c.icon} ` : ''}{c.name} <span className="opacity-70">{c.items.length}</span>
          </button>
        ))}
      </div>

      {loadError && (
        <div className="mb-5 rounded-xl border p-3 text-sm" style={{ borderColor: 'hsl(var(--destructive))', color: 'hsl(var(--destructive))' }}>{loadError}</div>
      )}

      {categories.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed py-24" style={{ borderColor: 'hsl(var(--border))' }}>
          <Briefcase className="mb-4 h-14 w-14 opacity-20" />
          <h2 className="text-lg font-semibold" style={muted}>{canSeed ? `No careers on ${picked.name} yet` : careers.length ? 'No career matches' : 'No careers yet'}</h2>
          <p className="mt-1 text-sm" style={muted}>{canSeed ? 'Add the built-in careers or one of your own with the buttons above.' : careers.length ? 'Try a shorter word or another filter.' : 'Choose a planet above to add the built-in careers, or press Add career.'}</p>
        </div>
      ) : (
        <div className="space-y-6">
          {categories.filter((c) => cat === 'all' || c.key === cat).map((c) => {
            const shut = collapsed[c.key];
            return (
              <section key={c.key || 'none'} className="overflow-hidden rounded-xl border" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--card))' }}>
                <button onClick={() => setCollapsed((p) => ({ ...p, [c.key]: !shut }))}
                  className="flex w-full items-center gap-2 px-5 py-3 text-left transition-colors hover:bg-[hsl(var(--muted))]">
                  {shut ? <ChevronRight className="h-4 w-4" style={{ color: 'hsl(var(--primary))' }} /> : <ChevronDown className="h-4 w-4" style={{ color: 'hsl(var(--primary))' }} />}
                  {c.icon && <span className="text-lg">{c.icon}</span>}
                  <h2 className="text-lg font-bold" style={fg}>{c.name}</h2>
                  <span className="rounded-full px-2 py-0.5 text-xs" style={{ background: 'hsl(var(--muted))', ...muted }}>{c.items.length}</span>
                </button>
                {!shut && (
                  <div className="grid grid-cols-1 gap-4 border-t p-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" style={{ borderColor: 'hsl(var(--border))' }}>
                    {c.items.map(({ key, first, copies }) => {
                      const places = planetsOf(copies);
                      return (
                        <MultiversalCareerCard key={key} career={first} copies={copies} places={places}
                          currencies={currencies} accent="hsl(var(--primary))"
                          expanded={expanded === key} onToggle={() => setExpanded(expanded === key ? '' : key)}
                          onEdit={() => startEdit(first, copies)}
                          onRemove={() => setRemoving({ name: first.name, copies, universe: uniName(first.universe_id) })} />
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}

      {dialogs}
    </div>
  );
}
