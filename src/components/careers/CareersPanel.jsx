import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, Plus, Loader2, Layers, RotateCcw, Trash2, Copy, Briefcase, X } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import ConfirmDialog from '@/components/ConfirmDialog';
import CareerEditor from '@/components/careers/CareerEditor';
import CareerCard, { CareerAction, CareerSection } from '@/components/careers/CareerCard';
import CareerGroupManager from '@/components/careers/CareerGroupManager';
import {
  loadCareers, loadOrSeedCareers, addDefaultCareers, DEFAULT_GROUPS, sortGroups, sortCareers,
  parseList, careerText, kindLabel, norm,
} from '@/lib/careers';
import { formatAmount, currencyLabel } from '@/lib/tradePrices';

const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

const muted = { color: 'hsl(var(--muted-foreground))' };
const fg = { color: 'hsl(var(--foreground))' };
const field = { borderColor: 'hsl(var(--border))', background: 'hsl(var(--card))', color: 'hsl(var(--foreground))' };
const chip = (on) => (on
  ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }
  : { background: 'hsl(var(--muted))', color: 'hsl(var(--muted-foreground))' });

// Resource Bank › Careers: the planet's career atlas, every part of it editable.
export default function CareersPanel({ world, goods }) {
  const [groups, setGroups] = useState([]);
  const [careers, setCareers] = useState([]);
  const [shared, setShared] = useState([]); // careers from other planets that apply here
  const [allGroups, setAllGroups] = useState([]);
  const [planets, setPlanets] = useState([]);
  const [cards, setCards] = useState([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [kind, setKind] = useState('all');
  const [groupFilter, setGroupFilter] = useState('all');
  const [showHidden, setShowHidden] = useState(false);
  const [editing, setEditing] = useState(null); // { career?, groupId? }
  const [managing, setManaging] = useState(false);
  const [deleting, setDeleting] = useState(null);
  const [restoring, setRestoring] = useState(false);
  const [note, setNote] = useState('');
  const [params, setParams] = useSearchParams();

  const setData = (d) => { setGroups(d.groups); setCareers(d.careers); setShared(d.shared || []); setAllGroups(d.allGroups || d.groups); };
  const planetName = (id) => planets.find((p) => p.id === id)?.name || 'another planet';

  const reload = async () => {
    const [d, lore] = await Promise.all([loadCareers(world.id, world.universe_id), base44.entities.LoreEntry.filter({ world_id: world.id }).catch(() => null)]);
    setData(d);
    if (lore) setCards(lore);
  };

  useEffect(() => {
    if (!world?.id) return;
    let live = true;
    setLoading(true);
    loadOrSeedCareers(world)
      .then((d) => { if (live) setData(d); })
      .catch((e) => console.error(e))
      .finally(() => live && setLoading(false));
    base44.entities.LoreEntry.filter({ world_id: world.id }).then((x) => live && setCards(x)).catch(() => {});
    if (world.universe_id) base44.entities.World.filter({ universe_id: world.universe_id }).then((ws) => live && setPlanets(ws.filter((w) => !w.is_pocket_universe || w.id === world.id))).catch(() => {});
    return () => { live = false; };
  }, [world?.id]);

  // ?career=<id> (from a character's Career field) opens that career
  const wanted = params.get('career');
  useEffect(() => {
    if (!wanted || loading) return;
    const c = careers.find((x) => x.id === wanted) || shared.find((x) => x.id === wanted);
    if (c) setEditing({ career: c });
    const next = new URLSearchParams(params); next.delete('career'); setParams(next, { replace: true });
  }, [wanted, loading]); // eslint-disable-line

  const sortedGroups = useMemo(() => sortGroups(groups), [groups]);
  const groupName = (id) => allGroups.find((g) => g.id === id)?.name || groups.find((g) => g.id === id)?.name || '';
  // A career from another planet sits in this planet's group of the same name,
  // or in a section named after its own group.
  const placed = useMemo(() => [...careers.map((c) => ({ ...c, _group: c.group_id || '' })), ...shared.map((c) => {
    const src = allGroups.find((g) => g.id === c.group_id);
    const mine = src && groups.find((g) => norm(g.name) === norm(src.name));
    return { ...c, _shared: true, _group: mine ? mine.id : src ? `shared:${src.name}` : '' };
  })], [careers, shared, groups, allGroups]);
  const kinds = useMemo(() => {
    const extra = [...new Set(careers.map((c) => c.kind).filter((k) => k && k !== 'real' && k !== 'fictional'))];
    return ['real', 'fictional', ...extra.sort()];
  }, [careers]);

  const visible = useMemo(() => {
    const s = norm(q);
    return placed.filter((c) => (showHidden || !c.hidden)
      && (kind === 'all' || (kind === '' ? !c.kind : c.kind === kind))
      && (groupFilter === 'all' || c._group === groupFilter)
      && (!s || careerText(c, groupName(c.group_id)).includes(s)));
  }, [placed, q, kind, groupFilter, showHidden]); // eslint-disable-line

  const sections = useMemo(() => {
    const known = new Set(groups.map((g) => g.id));
    const list = sortedGroups.filter((g) => showHidden || !g.hidden).map((g) => ({ g, items: sortCareers(visible.filter((c) => c._group === g.id)) }));
    const foreign = [...new Set(visible.map((c) => c._group).filter((x) => x.startsWith('shared:')))];
    foreign.forEach((key) => {
      const src = allGroups.find((g) => `shared:${g.name}` === key);
      list.push({ g: { id: key, name: key.slice(7), icon: src?.icon || '', description: src?.description || '', color: src?.color || '' }, items: sortCareers(visible.filter((c) => c._group === key)) });
    });
    const loose = sortCareers(visible.filter((c) => !c._group || (!known.has(c._group) && !c._group.startsWith('shared:'))));
    if (loose.length) list.push({ g: { id: '', name: 'Ungrouped', description: 'Careers not in any group yet.' }, items: loose });
    return list.filter((x) => x.items.length || (!q && kind === 'all' && groupFilter === x.g.id));
  }, [sortedGroups, visible, showHidden, q, kind, groupFilter, allGroups]); // eslint-disable-line

  const shown = sections.reduce((n, s) => n + s.items.length, 0);
  const missingDefaults = useMemo(() => {
    const have = new Set(careers.flatMap((c) => [norm(c.name), norm(c.default_key)]));
    return DEFAULT_GROUPS.reduce((n, g) => n + g.careers.filter((c) => !have.has(norm(c.name))).length, 0);
  }, [careers]);

  const currencies = goods.filter((g) => g.category === 'currency');
  const pay = (c) => {
    if (c.wage_amount == null || c.wage_amount === '') return '';
    const cur = currencies.find((x) => x.id === c.wage_currency_id);
    return `${formatAmount(c.wage_amount)} ${currencyLabel(cur)}${c.wage_period ? ` ${c.wage_period}` : ''}`;
  };
  const nextOrder = (gid) => careers.filter((c) => (c.group_id || '') === (gid || '')).reduce((m, c) => Math.max(m, c.sort_order ?? 0), -1) + 1;

  const restore = async () => {
    setRestoring(true);
    try {
      const added = await addDefaultCareers(world, { groups, careers });
      await reload();
      setNote(added ? `Added ${plural(added, 'built-in career')} back.` : 'Every built-in career is already here.');
    } catch (e) { console.error(e); }
    setRestoring(false);
  };

  const duplicate = async (c) => {
    const { id, created_date, updated_date, created_by, default_key, _group, _shared, ...rest } = c; // eslint-disable-line no-unused-vars
    const made = await base44.entities.Career.create({ ...rest, name: `${c.name} (copy)`, sort_order: (c.sort_order ?? 0) + 0.5, default_key: '' });
    await reload();
    setEditing({ career: made });
  };

  const unshare = async (c) => {
    await base44.entities.Career.update(c.id, { planet_ids: JSON.stringify(parseList(c.planet_ids).filter((x) => x !== world.id)) });
    setShared((p) => p.filter((x) => x.id !== c.id));
  };

  const remove = async () => {
    const c = deleting;
    setDeleting(null);
    await base44.entities.Career.delete(c.id);
    setCareers((p) => p.filter((x) => x.id !== c.id));
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-6 w-6 animate-spin" style={muted} />
        <span className="ml-2 text-sm" style={muted}>Loading careers…</span>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold" style={fg}>Careers</h2>
          <p className="text-sm" style={muted}>
            {plural(careers.length, 'career')} in {plural(groups.length, 'job group')} on {world?.name || 'this world'}. Open any career to change everything about it.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {missingDefaults > 0 && (
            <button onClick={restore} disabled={restoring} title="Add back built-in careers this world no longer has"
              className="flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium disabled:opacity-50" style={field}>
              {restoring ? <Loader2 className="h-4 w-4 animate-spin" /> : <RotateCcw className="h-4 w-4" />} Restore {missingDefaults} built-in
            </button>
          )}
          <button onClick={() => setManaging(true)} className="flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium" style={field}>
            <Layers className="h-4 w-4" /> Job groups
          </button>
          <button onClick={() => setEditing({ groupId: groupFilter !== 'all' ? groupFilter : '' })}
            className="flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium" style={{ background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }}>
            <Plus className="h-4 w-4" /> Add career
          </button>
        </div>
      </div>
      {note && <p className="mb-3 text-xs" style={{ color: 'hsl(var(--primary))' }}>{note}</p>}

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2" style={muted} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search careers, duties, skills…"
            className="w-72 rounded-lg border py-2 pl-9 pr-3 text-sm" style={field} />
        </div>
        <div className="flex flex-wrap gap-1">
          {['all', ...kinds].map((k) => (
            <button key={k} onClick={() => setKind(k)} className="rounded-lg px-3 py-1.5 text-xs font-medium" style={chip(kind === k)}>
              {k === 'all' ? 'All kinds' : kindLabel(k)}
            </button>
          ))}
        </div>
        <label className="flex items-center gap-1.5 text-xs" style={muted}>
          <input type="checkbox" checked={showHidden} onChange={(e) => setShowHidden(e.target.checked)} /> Show hidden
        </label>
      </div>

      <div className="mb-5 flex flex-wrap gap-1">
        <button onClick={() => setGroupFilter('all')} className="rounded-full px-3 py-1 text-xs font-medium" style={chip(groupFilter === 'all')}>All groups</button>
        {sortedGroups.filter((g) => showHidden || !g.hidden).map((g) => (
          <button key={g.id} onClick={() => setGroupFilter(groupFilter === g.id ? 'all' : g.id)}
            className="rounded-full px-3 py-1 text-xs font-medium" style={chip(groupFilter === g.id)}>
            {g.icon ? `${g.icon} ` : ''}{g.name}
          </button>
        ))}
      </div>

      {q && <p className="mb-3 text-xs" style={muted}>{plural(shown, 'career')} {shown === 1 ? 'matches' : 'match'} “{q}”.</p>}

      {careers.length === 0 ? (
        <div className="rounded-xl border border-dashed p-10 text-center" style={{ borderColor: 'hsl(var(--border))' }}>
          <Briefcase className="mx-auto mb-2 h-8 w-8" style={muted} />
          <p className="mb-3 text-sm" style={muted}>No careers on this world yet.</p>
          <button onClick={restore} disabled={restoring} className="rounded-lg px-4 py-2 text-sm font-medium" style={{ background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }}>
            Add the built-in career atlas
          </button>
        </div>
      ) : shown === 0 && sections.length === 0 ? (
        <p className="py-10 text-center text-sm" style={muted}>No career matches. Try a shorter word or another filter.</p>
      ) : (
        <div className="space-y-8">
          {sections.map(({ g, items }) => (
              <CareerSection key={g.id || 'loose'} group={g} count={items.length} onAdd={() => setEditing({ groupId: g.id.startsWith('shared:') ? `name:${g.name}` : g.id })}>
                {items.map((c) => (
                  <CareerCard key={c.id} career={c} tint={g.color} pay={pay(c)} onOpen={() => setEditing({ career: c })}
                    note={c._shared ? `🪐 From ${planetName(c.world_id)}` : parseList(c.planet_ids).length ? `🪐 Also on ${parseList(c.planet_ids).map(planetName).join(', ')}` : ''}
                    actions={c._shared ? (
                      <CareerAction icon={X} title={`Stop showing it on ${world?.name || 'this planet'}`} onClick={() => unshare(c)} />
                    ) : (<>
                      <CareerAction icon={Copy} title="Duplicate" onClick={() => duplicate(c)} />
                      <CareerAction icon={Trash2} title="Delete" danger onClick={() => setDeleting(c)} />
                    </>)} />
                ))}
              </CareerSection>
          ))}
        </div>
      )}

      {editing && (
        <CareerEditor
          key={editing.career?.id || 'new'}
          career={editing.career}
          defaultGroupId={editing.groupId}
          nextOrder={nextOrder(editing.groupId)}
          world={world} groups={sortedGroups} allGroups={allGroups} planets={planets} cards={cards} goods={goods}
          onClose={() => setEditing(null)}
          onSaved={reload}
          onDuplicate={editing.career?._shared ? null : (c) => { setEditing(null); duplicate(c); }}
        />
      )}
      {managing && (
        <CareerGroupManager world={world} groups={groups} careers={careers} onClose={() => setManaging(false)} onChanged={reload} />
      )}
      {deleting && (
        <ConfirmDialog title="Delete career?" message={`“${deleting.name}” will be deleted from ${world?.name || 'this world'}. To keep it out of sight instead, open it and tick Hide.`}
          onConfirm={remove} onCancel={() => setDeleting(null)} />
      )}
    </div>
  );
}
