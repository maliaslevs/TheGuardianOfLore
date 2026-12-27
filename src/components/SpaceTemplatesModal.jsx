import React, { useEffect, useMemo, useRef, useState } from 'react';
import { X, Upload, Download, Trash2, Plus, Save, Atom, AlertTriangle, AlertOctagon, Info, CheckCircle2, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  KINDS, KIND_LABELS, listTemplates, deleteTemplate, downloadTemplate, importTemplateFile, saveFromUniverse,
  placeArrangement, placePlanet, summarize, applyRealismFixes,
} from '@/lib/spaceTemplates';
import { checkRealism, semiMajorAxisAU, isStar, habitableZoneAU } from '@/lib/astro';
import { confirmDialog } from '@/lib/dialogs';

const muted = { color: 'hsl(var(--muted-foreground))' };
const fg = { color: 'hsl(var(--foreground))' };
const selectStyle = { borderColor: 'hsl(var(--input))', color: 'hsl(var(--foreground))', background: 'hsl(var(--background))' };
const Select = (props) => <select {...props} className="w-full rounded-md border px-3 py-2 text-sm" style={selectStyle} />;

const TABS = [...KINDS, 'realism'];
const TAB_LABELS = { ...KIND_LABELS, realism: 'Realism Check' };

export default function SpaceTemplatesModal({ universeId, initialTab = 'system', worlds, solarSystems, galaxies, onClose, onChanged }) {
  const [tab, setTab] = useState(initialTab);
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState(null);
  const [placing, setPlacing] = useState(null);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef(null);

  const reload = async () => {
    setLoading(true);
    try { setTemplates(await listTemplates()); } catch (err) { setMessage({ error: true, text: err.message }); }
    setLoading(false);
  };
  useEffect(() => { reload(); }, []);

  const flash = (text, error = false) => setMessage({ text, error });

  const onImport = async (e) => {
    const files = [...e.target.files];
    e.target.value = '';
    const done = [];
    for (const f of files) {
      try { done.push(await importTemplateFile(f, universeId)); }
      catch (err) { flash(err.message, true); }
    }
    if (done.length) {
      flash(`Imported ${done.join(', ')}.`);
      await reload();
    }
  };

  const shown = templates.filter((t) => t.kind === tab);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative z-10 flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border shadow-2xl"
        style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}>
        <div className="flex items-center justify-between border-b px-6 py-4" style={{ borderColor: 'hsl(var(--border))' }}>
          <div>
            <h2 className="text-xl font-bold" style={fg}>Space Templates</h2>
            <p className="text-xs" style={muted}>Real astronomy built in. Orbits follow Kepler's laws; sizes and distances are compressed so everything fits on screen.</p>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose}><X className="h-5 w-5" /></Button>
        </div>

        <div className="flex flex-wrap items-center gap-1 border-b px-6 py-2" style={{ borderColor: 'hsl(var(--border))' }}>
          {TABS.map((k) => (
            <button key={k} onClick={() => { setTab(k); setPlacing(null); setMessage(null); }}
              className="rounded-md px-3 py-1.5 text-sm font-medium"
              style={tab === k ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' } : muted}>
              {k === 'realism' && <Atom className="mr-1 inline h-3.5 w-3.5" />}{TAB_LABELS[k]}
            </button>
          ))}
          {tab !== 'realism' && (
            <div className="ml-auto flex gap-2">
              <input ref={fileRef} type="file" accept=".json,application/json" multiple className="hidden" onChange={onImport} />
              <Button size="sm" variant="outline" className="gap-1.5" onClick={() => fileRef.current?.click()}>
                <Upload className="h-3.5 w-3.5" /> Import file
              </Button>
              <Button size="sm" variant="outline" className="gap-1.5" onClick={() => { setPlacing({ save: true }); setMessage(null); }}>
                <Save className="h-3.5 w-3.5" /> Save from this universe
              </Button>
            </div>
          )}
        </div>

        {message && (
          <div className="mx-6 mt-3 rounded-md px-3 py-2 text-sm"
            style={{ background: message.error ? 'hsl(var(--destructive) / 0.15)' : 'hsl(var(--primary) / 0.12)', color: message.error ? 'hsl(var(--destructive))' : 'hsl(var(--foreground))' }}>
            {message.text}
          </div>
        )}

        <div className="flex-1 overflow-y-auto px-6 py-4">
          {tab === 'realism' ? (
            <RealismPanel universeId={universeId} worlds={worlds} onChanged={onChanged} flash={flash} />
          ) : placing?.save ? (
            <SaveForm kind={tab} worlds={worlds} solarSystems={solarSystems} galaxies={galaxies}
              busy={saving} onCancel={() => setPlacing(null)}
              onSave={async (payload) => {
                setSaving(true);
                try {
                  await saveFromUniverse(payload.kind, universeId, payload.sourceId, payload);
                  flash(`Saved "${payload.name}" to your templates.`);
                  setPlacing(null);
                  await reload();
                } catch (err) { flash(err.message, true); }
                setSaving(false);
              }} />
          ) : placing?.template ? (
            <PlaceForm template={placing.template} worlds={worlds} solarSystems={solarSystems} galaxies={galaxies}
              busy={saving} onCancel={() => setPlacing(null)}
              onPlace={async (opts) => {
                setSaving(true);
                try {
                  const t = placing.template;
                  if (t.kind === 'planet') await placePlanet(t, universeId, opts);
                  else await placeArrangement(t, universeId, opts);
                  await onChanged?.();
                  flash(`Added "${opts.name || t.name}" to this universe.`);
                  setPlacing(null);
                } catch (err) { flash(err.message, true); }
                setSaving(false);
              }} />
          ) : loading ? (
            <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin opacity-50" /></div>
          ) : shown.length === 0 ? (
            <p className="py-12 text-center text-sm" style={muted}>No {KIND_LABELS[tab].toLowerCase()} templates yet.</p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {shown.map((t) => (
                <div key={t.id} className="flex flex-col rounded-xl border p-4" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--background))' }}>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-semibold" style={fg}>{t.name}</h3>
                    <span className="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide"
                      style={t.real ? { background: 'hsl(var(--primary) / 0.15)', color: 'hsl(var(--primary))' } : { background: 'hsl(var(--muted))', ...muted }}>
                      {t.real ? 'Real data' : t.builtin ? 'Built-in' : 'Yours'}
                    </span>
                  </div>
                  <p className="mt-1 text-xs" style={muted}>{summarize(t)}</p>
                  <p className="mt-2 line-clamp-4 flex-1 text-sm" style={fg}>{t.description}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button size="sm" className="gap-1.5" onClick={() => { setPlacing({ template: t }); setMessage(null); }}>
                      <Plus className="h-3.5 w-3.5" /> Add to universe
                    </Button>
                    <Button size="sm" variant="outline" className="gap-1.5" onClick={() => downloadTemplate(t)}>
                      <Download className="h-3.5 w-3.5" /> Export
                    </Button>
                    {!t.builtin && (
                      <Button size="sm" variant="ghost" className="gap-1.5" onClick={async () => {
                        if (!(await confirmDialog({ title: `Delete the template “${t.name}”?`, message: 'Anything already added to a universe stays.', danger: true }))) return;
                        await deleteTemplate(t);
                        await reload();
                      }}>
                        <Trash2 className="h-3.5 w-3.5" /> Delete
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ---------- add a template to the universe ----------

function PlaceForm({ template, worlds, galaxies, busy, onCancel, onPlace }) {
  const stars = worlds.filter((w) => w.planet_type === 'sun');
  const root = template.data.worlds.find((w) => !w.parent_id) || template.data.worlds[0];
  const [name, setName] = useState((template.kind === 'galaxy' ? template.data.galaxies[0]?.name : template.kind === 'system' ? template.data.systems[0]?.name : root?.name) || template.name);
  const [starId, setStarId] = useState(stars[0]?.id || '');
  const [galaxyId, setGalaxyId] = useState('');
  const [distance, setDistance] = useState(semiMajorAxisAU(root) ? String(Number(semiMajorAxisAU(root).toPrecision(4))) : '1');

  const star = stars.find((s) => s.id === starId);
  const hz = star ? habitableZoneAU(star) : null;

  return (
    <div className="mx-auto max-w-lg space-y-4">
      <h3 className="text-lg font-semibold" style={fg}>Add "{template.name}"</h3>

      {(
        <div className="space-y-1.5">
          <Label>Name</Label>
          <Input value={name} onChange={(e) => setName(e.target.value)} />
        </div>
      )}

      {template.kind === 'system' && (
        <div className="space-y-1.5">
          <Label>Galaxy</Label>
          <Select value={galaxyId} onChange={(e) => setGalaxyId(e.target.value)}>
            <option value="">No galaxy (free-floating)</option>
            {galaxies.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
          </Select>
        </div>
      )}

      {template.kind === 'planet' && (
        stars.length === 0 ? (
          <p className="text-sm" style={muted}>This universe has no stars yet. Add a Solar System template first, or create a star, then place planets around it.</p>
        ) : (
          <>
            <div className="space-y-1.5">
              <Label>Orbits which star?</Label>
              <Select value={starId} onChange={(e) => setStarId(e.target.value)}>
                {stars.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Distance from the star (AU, where Earth–Sun = 1)</Label>
              <Input type="number" min="0.001" step="any" value={distance} onChange={(e) => setDistance(e.target.value)} />
              {hz && (
                <p className="text-xs" style={muted}>
                  {star.name}'s habitable zone (where liquid water can exist): {hz.inner.toPrecision(3)}–{hz.outer.toPrecision(3)} AU.
                  The year length is recalculated from this distance and the star's mass.
                </p>
              )}
            </div>
          </>
        )
      )}

      {template.kind === 'galaxy' && (
        <p className="text-sm" style={muted}>The galaxy and everything inside it will be added to this universe.</p>
      )}

      <div className="flex gap-2 pt-2">
        <Button variant="outline" onClick={onCancel} disabled={busy}>Back</Button>
        <Button disabled={busy || (template.kind === 'planet' && (!starId || !(Number(distance) > 0)))}
          onClick={() => onPlace({ name: name.trim(), starId, galaxyId, distanceAU: Number(distance) })}>
          {busy ? 'Adding…' : 'Add to universe'}
        </Button>
      </div>
    </div>
  );
}

// ---------- save something from this universe as a template ----------

function SaveForm({ kind, worlds, solarSystems, galaxies, busy, onCancel, onSave }) {
  const options = kind === 'planet'
    ? worlds.filter((w) => !isStar(w.planet_type) && w.planet_type !== 'moon')
    : kind === 'system' ? solarSystems : galaxies;
  const [sourceId, setSourceId] = useState(options[0]?.id || '');
  const [name, setName] = useState(options[0]?.name || '');
  const [description, setDescription] = useState('');
  const singular = { planet: 'planet', system: 'solar system', galaxy: 'galaxy' }[kind];

  if (!options.length) {
    return (
      <div className="mx-auto max-w-lg space-y-4">
        <p className="text-sm" style={muted}>This universe has no {singular} to save yet.</p>
        <Button variant="outline" onClick={onCancel}>Back</Button>
      </div>
    );
  }

  const save = () => onSave({ kind, sourceId, name: name.trim() || 'Untitled', description: description.trim() });

  return (
    <div className="mx-auto max-w-lg space-y-4">
      <h3 className="text-lg font-semibold" style={fg}>Save a {singular} as a template</h3>
      <div className="space-y-1.5">
        <Label>Which {singular}?</Label>
        <Select value={sourceId} onChange={(e) => { setSourceId(e.target.value); setName(options.find((o) => o.id === e.target.value)?.name || ''); }}>
          {options.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
        </Select>
        {kind === 'planet' && <p className="text-xs" style={muted}>Its moons and anything orbiting it are included.</p>}
      </div>
      <div className="space-y-1.5">
        <Label>Template name</Label>
        <Input value={name} onChange={(e) => setName(e.target.value)} />
      </div>
      <div className="space-y-1.5">
        <Label>Description (optional)</Label>
        <Input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What makes it special?" />
      </div>
      <div className="flex gap-2 pt-2">
        <Button variant="outline" onClick={onCancel} disabled={busy}>Back</Button>
        <Button onClick={save} disabled={busy || !sourceId}>{busy ? 'Saving…' : 'Save template'}</Button>
      </div>
    </div>
  );
}

// ---------- realism check ----------

const LEVELS = {
  error: { icon: AlertOctagon, color: 'hsl(var(--destructive))', label: 'Impossible' },
  warning: { icon: AlertTriangle, color: '#F59E0B', label: 'Unstable or unlikely' },
  info: { icon: Info, color: 'hsl(var(--muted-foreground))', label: 'Worth knowing' },
};

function RealismPanel({ universeId, worlds, onChanged, flash }) {
  const { issues, fixes } = useMemo(() => checkRealism(worlds), [worlds]);
  const [busy, setBusy] = useState(false);

  const apply = async () => {
    setBusy(true);
    try {
      const n = await applyRealismFixes(universeId);
      await onChanged?.();
      flash(`Updated ${n} bod${n === 1 ? 'y' : 'ies'} to follow Kepler's laws.`);
    } catch (err) { flash(err.message, true); }
    setBusy(false);
  };

  return (
    <div className="space-y-5">
      <div className="rounded-lg border p-4 text-sm" style={{ borderColor: 'hsl(var(--border))', ...fg }}>
        <p className="font-semibold">Rules this checks</p>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-xs" style={muted}>
          <li><b>Kepler's third law:</b> a body's year depends only on its distance and the mass it orbits. Farther out means slower, in an exact ratio.</li>
          <li><b>What can orbit what:</b> moons orbit planets, planets orbit stars, and a star only orbits something more massive.</li>
          <li><b>Hill sphere:</b> moons must stay close enough that their planet, not the star, holds on to them.</li>
          <li><b>Roche limit:</b> a moon too close to its planet gets pulled apart into a ring.</li>
          <li><b>Orbital spacing:</b> planets packed too closely disturb each other until orbits cross.</li>
          <li><b>Habitable zone:</b> where a star's warmth allows liquid surface water.</li>
        </ul>
      </div>

      {worlds.length === 0 ? (
        <p className="text-sm" style={muted}>This universe has no celestial bodies yet.</p>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-3">
            {issues.length === 0 && fixes.length === 0 ? (
              <p className="flex items-center gap-2 text-sm" style={fg}><CheckCircle2 className="h-4 w-4 text-green-500" /> Everything in this universe follows the rules.</p>
            ) : (
              <p className="text-sm" style={fg}>{issues.length} note{issues.length === 1 ? '' : 's'} · {fixes.length} orbit{fixes.length === 1 ? '' : 's'} can be corrected automatically</p>
            )}
            {fixes.length > 0 && (
              <Button size="sm" onClick={apply} disabled={busy} className="gap-1.5">
                {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Atom className="h-3.5 w-3.5" />}
                Fix orbit speeds and years ({fixes.length})
              </Button>
            )}
          </div>
          {fixes.length > 0 && (
            <p className="text-xs" style={muted}>Fixing only changes orbit speeds and year lengths. Distances, sizes and everything you've written stay the same.</p>
          )}

          <div className="space-y-2">
            {issues.map((i, n) => {
              const L = LEVELS[i.level];
              const Icon = L.icon;
              return (
                <div key={n} className="flex gap-3 rounded-lg border p-3" style={{ borderColor: 'hsl(var(--border))' }}>
                  <Icon className="mt-0.5 h-4 w-4 shrink-0" style={{ color: L.color }} />
                  <div className="text-sm" style={fg}>
                    <span className="mr-2 text-[10px] font-semibold uppercase tracking-wide" style={{ color: L.color }}>{L.label}</span>
                    <b>{i.body}</b> {i.message}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
