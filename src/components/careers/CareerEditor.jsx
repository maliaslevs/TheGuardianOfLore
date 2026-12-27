import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { X, Loader2, Plus, Trash2, ArrowUp, ArrowDown, Copy } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import GoodImageField from '@/components/GoodImageField';
import { splitValues } from '@/lib/loreFieldOptions';
import PlanetSelect from '@/components/careers/PlanetSelect';
import { fetchAll, DEFAULT_GROUPS, norm, parseList, STATUS_OPTIONS, DANGER_OPTIONS, PERIOD_OPTIONS, kindLabel } from '@/lib/careers';

const box = { borderColor: 'hsl(var(--border))', background: 'hsl(var(--background))', color: 'hsl(var(--foreground))' };
const muted = { color: 'hsl(var(--muted-foreground))' };
const inputCls = 'w-full rounded-lg border px-3 py-2 text-sm';

function Label({ children, hint }) {
  return (
    <label className="mb-1 block text-xs font-medium" style={muted}>
      {children}{hint && <span className="ml-1 font-normal opacity-70">{hint}</span>}
    </label>
  );
}

function Section({ title, children }) {
  return (
    <section className="space-y-3 border-t pt-4" style={{ borderColor: 'hsl(var(--border))' }}>
      <h3 className="text-sm font-semibold" style={{ color: 'hsl(var(--card-foreground))' }}>{title}</h3>
      {children}
    </section>
  );
}

const move = (arr, i, d) => {
  const j = i + d;
  if (j < 0 || j >= arr.length) return arr;
  const next = [...arr];
  [next[i], next[j]] = [next[j], next[i]];
  return next;
};

function RowButtons({ i, n, onMove, onRemove }) {
  return (
    <div className="flex shrink-0 items-center">
      <button type="button" title="Move up" disabled={i === 0} onClick={() => onMove(i, -1)} className="rounded p-1 disabled:opacity-30 hover:bg-[hsl(var(--muted))]" style={muted}><ArrowUp className="h-3.5 w-3.5" /></button>
      <button type="button" title="Move down" disabled={i === n - 1} onClick={() => onMove(i, 1)} className="rounded p-1 disabled:opacity-30 hover:bg-[hsl(var(--muted))]" style={muted}><ArrowDown className="h-3.5 w-3.5" /></button>
      <button type="button" title="Remove" onClick={() => onRemove(i)} className="rounded p-1 hover:bg-[hsl(var(--muted))]" style={{ color: 'hsl(var(--destructive))' }}><Trash2 className="h-3.5 w-3.5" /></button>
    </div>
  );
}

// a list of short texts (duties, skills, tools, tags)
function TextList({ items, onChange, placeholder, addLabel }) {
  return (
    <div className="space-y-1.5">
      {items.map((t, i) => (
        <div key={i} className="flex items-center gap-1">
          <input value={t} onChange={(e) => onChange(items.map((x, k) => (k === i ? e.target.value : x)))}
            placeholder={placeholder} className={inputCls} style={box} />
          <RowButtons i={i} n={items.length} onMove={(a, d) => onChange(move(items, a, d))} onRemove={(a) => onChange(items.filter((_, k) => k !== a))} />
        </div>
      ))}
      <button type="button" onClick={() => onChange([...items, ''])}
        className="flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium hover:bg-[hsl(var(--muted))]" style={{ color: 'hsl(var(--primary))' }}>
        <Plus className="h-3 w-3" /> {addLabel}
      </button>
    </div>
  );
}

// pick records (lore cards, resources) by id
function LinkPicker({ ids, onChange, options, empty }) {
  const [adding, setAdding] = useState('');
  const chosen = ids.map((id) => options.find((o) => o.id === id)).filter(Boolean);
  const left = options.filter((o) => !ids.includes(o.id));
  return (
    <div>
      <div className="mb-1.5 flex flex-wrap gap-1">
        {chosen.map((o) => (
          <span key={o.id} className="flex items-center gap-1 rounded-full px-2 py-0.5 text-xs" style={{ background: 'hsl(var(--muted))', color: 'hsl(var(--foreground))' }}>
            {o.label}
            <button type="button" title="Remove" onClick={() => onChange(ids.filter((x) => x !== o.id))}><X className="h-3 w-3" style={muted} /></button>
          </span>
        ))}
      </div>
      {options.length === 0 ? (
        <p className="text-[11px]" style={muted}>{empty}</p>
      ) : left.length > 0 && (
        <select value={adding} onChange={(e) => { if (e.target.value) onChange([...ids, e.target.value]); setAdding(''); }}
          className={inputCls} style={box}>
          <option value="">Add…</option>
          {left.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
        </select>
      )}
    </div>
  );
}

function Suggest({ id, value, onChange, options, placeholder }) {
  return (
    <>
      <input list={id} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className={inputCls} style={box} />
      <datalist id={id}>{options.map((o) => <option key={o} value={o} />)}</datalist>
    </>
  );
}

const NOWHERE = { id: '', universe_id: '', name: '' };
const isNum = (v) => v !== '' && v != null && Number.isFinite(Number(v));

export default function CareerEditor({ career, world, groups, allGroups = null, planets = null, allowNone = false, cards, goods, defaultGroupId, nextOrder = 0, onClose, onSaved, onDuplicate }) {
  const c = career || {};
  const [f, setF] = useState(() => ({
    name: c.name || '',
    world_id: c.world_id || world.id,
    planet_ids: parseList(c.planet_ids),
    group_id: c.group_id ?? defaultGroupId ?? '',
    kind: c.kind || '',
    icon: c.icon || '',
    image_url: c.image_url || '',
    description: c.description || '',
    duties: parseList(c.duties),
    skills: parseList(c.skills),
    tools: parseList(c.tools),
    training: c.training || '',
    workplace: c.workplace || '',
    social_status: c.social_status || '',
    danger: c.danger || '',
    ranks: parseList(c.ranks),
    wage_amount: c.wage_amount ?? '',
    wage_currency_id: c.wage_currency_id || '',
    wage_period: c.wage_period || '',
    resource_ids: parseList(c.resource_ids),
    location_ids: parseList(c.location_ids),
    faction_ids: parseList(c.faction_ids),
    species_ids: parseList(c.species_ids),
    people_ids: parseList(c.people_ids),
    tags: parseList(c.tags),
    custom_fields: parseList(c.custom_fields),
    notes: c.notes || '',
    hidden: !!c.hidden,
  }));
  const set = (k) => (v) => setF((p) => ({ ...p, [k]: v }));
  // the universe's planets and job groups (only this planet's when not given)
  const planetList = planets?.length ? planets : [world];
  const groupPool = allGroups?.length ? allGroups : groups;
  // a career can also belong to no planet or universe (world_id '')
  const home = f.world_id ? planetList.find((p) => p.id === f.world_id) || world : NOWHERE;
  const homeGroups = groupPool.filter((g) => (g.world_id || '') === f.world_id).sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
  const pendingGroup = f.group_id.startsWith('name:') ? f.group_id.slice(5) : '';
  // moving the career to another planet keeps its job group by name
  const changePlanet = (pid) => setF((p) => {
    if (pid === p.world_id) return p;
    const was = p.group_id.startsWith('name:') ? p.group_id.slice(5) : groupPool.find((g) => g.id === p.group_id)?.name;
    const same = was && groupPool.find((g) => (g.world_id || '') === pid && norm(g.name) === norm(was));
    const uni = planetList.find((x) => x.id === pid)?.universe_id;
    return { ...p, world_id: pid, planet_ids: pid ? p.planet_ids.filter((x) => x !== pid && planetList.find((w) => w.id === x)?.universe_id === uni) : [], group_id: same ? same.id : was ? `name:${was}` : '' };
  });
  // with no planet there may be no job groups yet: offer every category by name
  const offeredNames = f.world_id ? [] : [...new Map([...DEFAULT_GROUPS, ...groupPool].map((g) => [norm(g.name), g])).values()]
    .filter((g) => g.name !== pendingGroup && !homeGroups.some((h) => norm(h.name) === norm(g.name)));
  const [saving, setSaving] = useState(false);

  const opts = useMemo(() => {
    const of = (cat) => cards.filter((x) => x.category === cat).map((x) => ({ id: x.id, label: x.title || 'Untitled' })).sort((a, b) => a.label.localeCompare(b.label));
    return {
      locations: of('location'), factions: of('faction'), species: of('species'), people: of('character'),
      goods: goods.filter((g) => g.category !== 'currency').map((g) => ({ id: g.id, label: `${g.icon ? `${g.icon} ` : ''}${g.name}` })).sort((a, b) => a.label.localeCompare(b.label)),
      currencies: goods.filter((g) => g.category === 'currency'),
    };
  }, [cards, goods]);

  // characters whose Career field names this career (by its saved name)
  // on every planet the career applies to (the page only has the cards of this one)
  const [others, setOthers] = useState([]);
  const loadOthers = async () => {
    const ids = [...new Set([c.world_id, ...parseList(c.planet_ids)])].filter((x) => x && x !== world.id);
    return c.name && ids.length ? fetchAll(base44.entities.LoreEntry, { category: 'character', world_id: { $in: ids } }) : [];
  };
  useEffect(() => { let on = true; loadOthers().then((l) => { if (on) setOthers(l); }).catch((err) => console.error(err)); return () => { on = false; }; }, [c.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const holdersIn = (list) => {
    if (!c.name) return [];
    const n = c.name.trim().toLowerCase();
    return list.filter((x) => {
      let sf = {};
      try { sf = typeof x.structured_fields === 'string' ? JSON.parse(x.structured_fields || '{}') : x.structured_fields || {}; } catch { sf = {}; }
      return splitValues(sf.Career).some((v) => v.trim().toLowerCase() === n);
    }).sort((a, b) => (a.title || '').localeCompare(b.title || ''));
  };
  const mine = cards.filter((x) => x.category === 'character' && x.world_id === world.id);
  const holders = useMemo(() => holdersIn([...mine, ...others]), [cards, others, c.name, world.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const save = async () => {
    if (!f.name.trim()) return;
    setSaving(true);
    const clean = (a) => a.map((s) => String(s).trim()).filter(Boolean);
    const data = {
      universe_id: f.world_id ? home.universe_id || world.universe_id || '' : '',
      world_id: f.world_id ? home.id : '',
      planet_ids: JSON.stringify(f.planet_ids.filter((x) => x && x !== home.id)),
      name: f.name.trim(),
      group_id: f.group_id || '',
      kind: f.kind.trim(),
      icon: f.icon.trim(),
      image_url: f.image_url || '',
      description: f.description.trim(),
      duties: JSON.stringify(clean(f.duties)),
      skills: JSON.stringify(clean(f.skills)),
      tools: JSON.stringify(clean(f.tools)),
      training: f.training.trim(),
      workplace: f.workplace.trim(),
      social_status: f.social_status.trim(),
      danger: f.danger.trim(),
      ranks: JSON.stringify(f.ranks.filter((r) => r.title?.trim() || r.description?.trim()).map((r) => ({ title: (r.title || '').trim(), description: (r.description || '').trim(), wage: isNum(r.wage) ? Number(r.wage) : null }))),
      wage_amount: isNum(f.wage_amount) ? Number(f.wage_amount) : null,
      wage_currency_id: f.wage_currency_id,
      wage_period: f.wage_period.trim(),
      resource_ids: JSON.stringify(f.resource_ids),
      location_ids: JSON.stringify(f.location_ids),
      faction_ids: JSON.stringify(f.faction_ids),
      species_ids: JSON.stringify(f.species_ids),
      people_ids: JSON.stringify(f.people_ids),
      tags: JSON.stringify(clean(f.tags)),
      custom_fields: JSON.stringify(f.custom_fields.filter((x) => x.label?.trim() || x.value?.trim()).map((x) => ({ label: (x.label || '').trim(), value: (x.value || '').trim() }))),
      notes: f.notes.trim(),
      hidden: f.hidden,
    };
    try {
      if (pendingGroup) { // the job group doesn't exist on the chosen planet yet: make it there
        const di = DEFAULT_GROUPS.findIndex((g) => norm(g.name) === norm(pendingGroup));
        const src = groupPool.find((g) => norm(g.name) === norm(pendingGroup)) || DEFAULT_GROUPS[di];
        const made = await base44.entities.CareerGroup.create({
          universe_id: data.universe_id, world_id: data.world_id, name: pendingGroup, description: src?.description || '', icon: src?.icon || '', color: src?.color || '',
          // off-planet groups keep the category's usual place in the Library
          sort_order: f.world_id ? homeGroups.reduce((m, g) => Math.max(m, g.sort_order ?? 0), -1) + 1 : src?.sort_order ?? (di >= 0 ? di : 1000),
          hidden: false, default_key: src?.default_key || (di >= 0 ? src.name : ''),
        });
        data.group_id = made.id;
      }
      if (c.id) {
        await base44.entities.Career.update(c.id, data);
        // a renamed career stays picked on the characters that had it
        if (c.name && data.name !== c.name) {
          const was = c.name.trim().toLowerCase();
          for (const h of holdersIn([...mine, ...(await loadOthers())])) {
            let sf = {};
            try { sf = typeof h.structured_fields === 'string' ? JSON.parse(h.structured_fields || '{}') : { ...(h.structured_fields || {}) }; } catch { sf = {}; }
            sf.Career = splitValues(sf.Career).map((v) => (v.trim().toLowerCase() === was ? data.name : v)).join(', ');
            await base44.entities.LoreEntry.update(h.id, { structured_fields: JSON.stringify(sf) });
          }
        }
      }
      else await base44.entities.Career.create({ ...data, sort_order: nextOrder });
      onSaved?.(data);
      onClose();
    } catch (err) { console.error(err); }
    setSaving(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="relative z-10 max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border p-6 shadow-2xl"
        style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}>
        <div className="mb-4 flex items-center justify-between gap-2">
          <h2 className="text-xl font-bold" style={{ color: 'hsl(var(--card-foreground))' }}>{c.id ? 'Edit career' : 'Add career'}</h2>
          <div className="flex items-center gap-1">
            {c.id && onDuplicate && (
              <button onClick={() => onDuplicate(c)} title="Make a copy" className="flex items-center gap-1 rounded-md px-2 py-1 text-xs hover:bg-[hsl(var(--muted))]" style={muted}>
                <Copy className="h-3.5 w-3.5" /> Duplicate
              </button>
            )}
            <button onClick={onClose} className="rounded-md p-1 hover:bg-[hsl(var(--muted))]"><X className="h-5 w-5" style={muted} /></button>
          </div>
        </div>

        <div className="space-y-4">
          <div className="flex gap-3">
            <div className="w-16">
              <Label>Icon</Label>
              <input value={f.icon} onChange={(e) => set('icon')(e.target.value)} maxLength={4} className="w-full rounded-lg border px-2 py-2 text-center text-xl" style={box} />
            </div>
            <div className="flex-1">
              <Label>Career name</Label>
              <input value={f.name} onChange={(e) => set('name')(e.target.value)} placeholder="e.g. Lighthouse keeper" autoFocus className={inputCls} style={box} />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <Label hint="(where this career is from)">Planet</Label>
              <PlanetSelect id="career-planet" planets={planetList} extra={allowNone ? [{ id: 'none', name: 'No planet or universe' }] : []}
                value={f.world_id || 'none'} onChange={(v) => changePlanet(v === 'none' ? '' : v)} />
            </div>
            <div>
              <Label hint="(other planets it applies to)">Also on</Label>
              {f.world_id
                ? <PlanetSelect id="career-also" multi planets={planetList.filter((p) => p.universe_id === home.universe_id)} value={f.planet_ids} onChange={set('planet_ids')} exclude={[f.world_id]} placeholder="Choose planets…" />
                : <p className="py-2 text-xs" style={muted}>Choose a planet first to add others.</p>}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <Label>Job group</Label>
              <select value={f.group_id} onChange={(e) => set('group_id')(e.target.value)} className={inputCls} style={box}>
                <option value="">— Ungrouped —</option>
                {pendingGroup && <option value={f.group_id}>{pendingGroup}{f.world_id ? ` (new on ${home.name})` : ''}</option>}
                {homeGroups.map((g) => <option key={g.id} value={g.id}>{g.icon ? `${g.icon} ` : ''}{g.name}</option>)}
                {offeredNames.map((g) => <option key={g.name} value={`name:${g.name}`}>{g.icon ? `${g.icon} ` : ''}{g.name}</option>)}
              </select>
            </div>
            <div>
              <Label hint="(real, fictional or your own label)">Kind</Label>
              <Suggest id="career-kind" value={f.kind} onChange={set('kind')} options={['real', 'fictional']} placeholder="real, fictional…" />
            </div>
          </div>

          <GoodImageField url={f.image_url} onChange={set('image_url')} icon={f.icon || '💼'} meta={{ universe_id: world.universe_id || '', world_id: world.id }} />

          <div>
            <Label>Job description</Label>
            <textarea value={f.description} onChange={(e) => set('description')(e.target.value)} rows={3}
              placeholder="What the job is and why it matters" className={inputCls} style={box} />
          </div>

          <Section title="Duties">
            <TextList items={f.duties} onChange={set('duties')} placeholder="e.g. Trims the lamp wick every evening" addLabel="Add duty" />
          </Section>

          <Section title="Skills, tools and training">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div><Label>Skills</Label><TextList items={f.skills} onChange={set('skills')} placeholder="Skill" addLabel="Add skill" /></div>
              <div><Label>Tools and equipment</Label><TextList items={f.tools} onChange={set('tools')} placeholder="Tool" addLabel="Add tool" /></div>
            </div>
            <div>
              <Label>Training and how to enter</Label>
              <textarea value={f.training} onChange={(e) => set('training')(e.target.value)} rows={2} placeholder="Apprenticeship, school, licence, initiation…" className={inputCls} style={box} />
            </div>
          </Section>

          <Section title="Working life">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div><Label>Workplace</Label><input value={f.workplace} onChange={(e) => set('workplace')(e.target.value)} placeholder="Where the work happens" className={inputCls} style={box} /></div>
              <div><Label>Social standing</Label><Suggest id="career-status" value={f.social_status} onChange={set('social_status')} options={STATUS_OPTIONS} placeholder="Common" /></div>
              <div><Label>Danger</Label><Suggest id="career-danger" value={f.danger} onChange={set('danger')} options={DANGER_OPTIONS} placeholder="Safe" /></div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div><Label>Typical pay</Label><input type="number" min="0" step="any" value={f.wage_amount} onChange={(e) => set('wage_amount')(e.target.value)} placeholder="—" className={inputCls} style={box} /></div>
              <div>
                <Label>Currency</Label>
                <select value={f.wage_currency_id} onChange={(e) => set('wage_currency_id')(e.target.value)} className={inputCls} style={box}>
                  <option value="">Base value</option>
                  {opts.currencies.map((g) => <option key={g.id} value={g.id}>{g.icon ? `${g.icon} ` : ''}{g.name}</option>)}
                </select>
              </div>
              <div><Label>Paid</Label><Suggest id="career-period" value={f.wage_period} onChange={set('wage_period')} options={PERIOD_OPTIONS} placeholder="per day" /></div>
            </div>
          </Section>

          <Section title="Ranks and career ladder">
            <div className="space-y-2">
              {f.ranks.map((r, i) => (
                <div key={i} className="flex items-start gap-1">
                  <div className="grid flex-1 grid-cols-1 gap-1.5 sm:grid-cols-[1fr_2fr_90px]">
                    <input value={r.title || ''} onChange={(e) => set('ranks')(f.ranks.map((x, k) => (k === i ? { ...x, title: e.target.value } : x)))} placeholder={`Rank ${i + 1}, e.g. Apprentice`} className={inputCls} style={box} />
                    <input value={r.description || ''} onChange={(e) => set('ranks')(f.ranks.map((x, k) => (k === i ? { ...x, description: e.target.value } : x)))} placeholder="What changes at this rank" className={inputCls} style={box} />
                    <input type="number" min="0" step="any" value={r.wage ?? ''} onChange={(e) => set('ranks')(f.ranks.map((x, k) => (k === i ? { ...x, wage: e.target.value } : x)))} placeholder="Pay" className={inputCls} style={box} />
                  </div>
                  <RowButtons i={i} n={f.ranks.length} onMove={(a, d) => set('ranks')(move(f.ranks, a, d))} onRemove={(a) => set('ranks')(f.ranks.filter((_, k) => k !== a))} />
                </div>
              ))}
              <button type="button" onClick={() => set('ranks')([...f.ranks, { title: '', description: '', wage: '' }])}
                className="flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium hover:bg-[hsl(var(--muted))]" style={{ color: 'hsl(var(--primary))' }}>
                <Plus className="h-3 w-3" /> Add rank
              </button>
            </div>
          </Section>

          <Section title="Links to your world">
            {!world.id ? <p className="text-xs" style={muted}>These link to a planet’s own cards. Give the career a planet, save, and open it again to add them.</p> : <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div><Label>Resources it makes or uses</Label><LinkPicker ids={f.resource_ids} onChange={set('resource_ids')} options={opts.goods} empty="No resources yet." /></div>
              <div><Label>Where it is practised</Label><LinkPicker ids={f.location_ids} onChange={set('location_ids')} options={opts.locations} empty="No location cards yet." /></div>
              <div><Label>Guilds, orders and factions</Label><LinkPicker ids={f.faction_ids} onChange={set('faction_ids')} options={opts.factions} empty="No faction cards yet." /></div>
              <div><Label>Species known for it</Label><LinkPicker ids={f.species_ids} onChange={set('species_ids')} options={opts.species} empty="No species cards yet." /></div>
              <div className="sm:col-span-2"><Label>Notable people</Label><LinkPicker ids={f.people_ids} onChange={set('people_ids')} options={opts.people} empty="No character cards yet." /></div>
              {c.id && (
                <div className="sm:col-span-2">
                  <Label hint="(characters whose Career field names it)">Characters with this career</Label>
                  {holders.length ? (
                    <div className="flex flex-wrap gap-1">
                      {holders.map((h) => (
                        <Link key={h.id} to={`/world/${world.id}/lore/${h.id}`} className="rounded-full px-2 py-0.5 text-xs" style={{ background: 'hsl(var(--muted))', color: 'hsl(var(--primary))' }}>{h.title}</Link>
                      ))}
                    </div>
                  ) : <p className="text-[11px]" style={muted}>None yet. Pick this career in a character card’s Career field.</p>}
                </div>
              )}
            </div>}
          </Section>

          <Section title="Fields of your own">
            <div className="space-y-1.5">
              {f.custom_fields.map((x, i) => (
                <div key={i} className="flex items-center gap-1">
                  <div className="grid flex-1 grid-cols-[1fr_2fr] gap-1.5">
                    <input value={x.label || ''} onChange={(e) => set('custom_fields')(f.custom_fields.map((y, k) => (k === i ? { ...y, label: e.target.value } : y)))} placeholder="Field, e.g. Uniform" className={inputCls} style={box} />
                    <input value={x.value || ''} onChange={(e) => set('custom_fields')(f.custom_fields.map((y, k) => (k === i ? { ...y, value: e.target.value } : y)))} placeholder="Value" className={inputCls} style={box} />
                  </div>
                  <RowButtons i={i} n={f.custom_fields.length} onMove={(a, d) => set('custom_fields')(move(f.custom_fields, a, d))} onRemove={(a) => set('custom_fields')(f.custom_fields.filter((_, k) => k !== a))} />
                </div>
              ))}
              <button type="button" onClick={() => set('custom_fields')([...f.custom_fields, { label: '', value: '' }])}
                className="flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium hover:bg-[hsl(var(--muted))]" style={{ color: 'hsl(var(--primary))' }}>
                <Plus className="h-3 w-3" /> Add field
              </button>
            </div>
            <div><Label>Tags</Label><TextList items={f.tags} onChange={set('tags')} placeholder="Tag" addLabel="Add tag" /></div>
            <div>
              <Label>Notes</Label>
              <textarea value={f.notes} onChange={(e) => set('notes')(e.target.value)} rows={3} placeholder="Anything else" className={inputCls} style={box} />
            </div>
            <label className="flex items-center gap-2 text-sm" style={{ color: 'hsl(var(--foreground))' }}>
              <input type="checkbox" checked={f.hidden} onChange={(e) => set('hidden')(e.target.checked)} />
              Hide this career from the list (keep it, but out of sight)
            </label>
          </Section>

          <div className="flex items-center justify-between gap-2 pt-2">
            <span className="text-xs" style={muted}>{f.kind ? kindLabel(f.kind) : ''}</span>
            <div className="flex gap-2">
              <button onClick={onClose} className="rounded-lg px-4 py-2 text-sm hover:bg-[hsl(var(--muted))]" style={muted}>Cancel</button>
              <button onClick={save} disabled={!f.name.trim() || saving}
                className="flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium disabled:opacity-50"
                style={{ background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }}>
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                {c.id ? 'Save' : 'Create'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
